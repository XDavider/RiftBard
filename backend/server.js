import express from 'express';
import cors from 'cors';
import pool from './db.js';
import { syncCards, previewSyncCards, applySyncChanges } from './seed.js';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- IN-MEMORY RESPONSE CACHE (reduces Supabase egress) ---
// Data is kept for a very long time and only reloaded when it actually changes:
//  - Same instance: write endpoints / card sync invalidate the cache immediately.
//  - Other serverless instances: a tiny "version" query (a few bytes, not hundreds of KB)
//    detects changes made elsewhere. It runs at most once every VERSION_CHECK_MS per key.
const CARDS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (static until a new expansion / sync)
const USER_DATA_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (invalidated on every write)
const MARKET_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days (backed by lightweight version check)
const VERSION_CHECK_MS = 30 * 1000;
const MARKET_VERSION_CHECK_MS = 10 * 1000;
const responseCache = new Map(); // key -> { expires, promise, version, checkedAt }

// Lightweight fingerprints of the underlying data
async function cardsVersion() {
  const r = await pool.query('SELECT count(*)::text AS v FROM cards');
  return r.rows[0].v;
}

const RESET_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateResetCode() {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    raw += RESET_CODE_ALPHABET[bytes[i] % RESET_CODE_ALPHABET.length];
  }
  return `RB-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

function hashResetCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

async function userDataVersion(userId) {
  const r = await pool.query(`
    SELECT
      (SELECT count(*) FROM cards)::text AS cards,
      (SELECT count(*)::text || ':' || COALESCE(max(updated_at)::text, '') || ':' || COALESCE(sum(normal_count + foil_count), 0)::text FROM user_collection WHERE user_id = $1) AS collection,
      (SELECT count(*)::text || ':' || COALESCE(max(updated_at)::text, '') || ':' || COALESCE(sum(sale_total), 0)::text FROM user_manual_sales WHERE user_id = $1) AS sales,
      (SELECT count(*)::text || ':' || COALESCE(max(created_at)::text, '') || ':' || COALESCE(sum(quantity), 0)::text FROM user_wishlist WHERE user_id = $1) AS wishlist,
      (SELECT COALESCE(auto_sell_surplus::text, 'false') || ':' || COALESCE(keep_foil_priority::text, 'true') || ':' || COALESCE(is_public::text, 'true') || ':' || COALESCE(display_name, '') || ':' || COALESCE(discord_handle, '') || ':' || COALESCE(contact_notes, '') || ':' || COALESCE(avatar_url, '') FROM users WHERE id = $1) AS prefs
  `, [userId]);
  return JSON.stringify(r.rows[0]);
}

async function marketVersion() {
  const r = await pool.query(`
    SELECT
      (SELECT count(*)::text || ':' || COALESCE(max(updated_at)::text, '') FROM users) AS users,
      (SELECT count(*)::text || ':' || COALESCE(max(joined_at)::text, '') FROM community_members) AS members,
      (SELECT count(*)::text || ':' || COALESCE(max(updated_at)::text, '') || ':' || COALESCE(sum(normal_count + foil_count), 0)::text FROM user_collection) AS cols,
      (SELECT count(*)::text || ':' || COALESCE(max(updated_at)::text, '') || ':' || COALESCE(sum(sale_total), 0)::text FROM user_manual_sales) AS sales,
      (SELECT count(*)::text || ':' || COALESCE(max(created_at)::text, '') || ':' || COALESCE(sum(quantity), 0)::text FROM user_wishlist) AS wish
  `);
  return JSON.stringify(r.rows[0]);
}

async function decksVersion(userId) {
  const r = await pool.query(`
    SELECT
      (SELECT count(*)::text || ':' || COALESCE(max(updated_at)::text, '') || ':' || COALESCE(bool_or(favorite)::text, '') FROM decks WHERE user_id = $1) AS decks,
      (SELECT count(*)::text || ':' || COALESCE(max(updated_at)::text, '') || ':' || COALESCE(sum(normal_count + foil_count), 0)::text FROM user_collection WHERE user_id = $1) AS collection
  `, [userId]);
  return JSON.stringify(r.rows[0]);
}

async function safeVersion(versionFn) {
  if (!versionFn) return null;
  try {
    return await versionFn();
  } catch {
    return null;
  }
}

async function cached(key, ttlMs, loader, versionFn, versionCheckMs = VERSION_CHECK_MS, forceCheck = false) {
  const now = Date.now();
  const hit = responseCache.get(key);

  if (hit && hit.expires > now) {
    if (!versionFn || (!forceCheck && now - hit.checkedAt < versionCheckMs)) return hit.promise;
    try {
      const current = await versionFn();
      if (current === hit.version) {
        hit.checkedAt = Date.now();
        return hit.promise;
      }
    } catch {
      // Version check failed (e.g. DB hiccup): keep serving the cached copy
      return hit.promise;
    }
  }

  // Capture version BEFORE loading so changes made during the load trigger a reload next time
  const version = await safeVersion(versionFn);
  const promise = loader();
  const entry = { expires: Date.now() + ttlMs, promise, version, checkedAt: Date.now() };
  if (responseCache.size >= 500 && !responseCache.has(key)) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.set(key, entry);
  try {
    return await promise;
  } catch (err) {
    // Never keep failed loads in cache
    if (responseCache.get(key) === entry) responseCache.delete(key);
    throw err;
  }
}

// Call after any write to collection / manual sales / wishlist
function invalidateUserData(userId) {
  if (!userId) return;
  for (const prefix of ['collection', 'wishlist', 'manualSales', 'publicSale', 'decks', 'prefs']) {
    responseCache.delete(`${prefix}:${userId}`);
  }
}

function invalidateMarketCache() {
  for (const k of responseCache.keys()) {
    if (k.startsWith('market:')) responseCache.delete(k);
  }
}

function invalidateDecks(userId) {
  if (!userId) return;
  responseCache.delete(`decks:${userId}`);
  const prefix = `deck:${userId}:`;
  for (const k of responseCache.keys()) {
    if (k.startsWith(prefix)) responseCache.delete(k);
  }
}

// Call after card catalog sync (cards changed => everything derived from them is stale)
function invalidateAllCache() {
  responseCache.clear();
}

const app = express();

// Whitelist-based CORS configuration
const ALLOWED_ORIGIN_REGEX = /^https:\/\/(rift-?bard|riftbounddb)(-[a-z0-9-]+)?\.vercel\.app$/;
const LOCAL_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const LAN_ORIGIN_REGEX = /^http:\/\/(192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$/;
const corsOptions = {
  origin: (origin, callback) => {
    // Permit requests without origin (cURL, mobile webview, same-origin/internal proxy)
    if (!origin) return callback(null, true);
    if (
      LOCAL_ORIGIN_REGEX.test(origin) ||
      LAN_ORIGIN_REGEX.test(origin) ||
      origin === 'https://riftbard.vercel.app' ||
      ALLOWED_ORIGIN_REGEX.test(origin) ||
      (process.env.FRONTEND_URL && origin === process.env.FRONTEND_URL)
    ) {
      return callback(null, true);
    }
    return callback(new Error('Bloqueado por política CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));

// URL normalization middleware for Vercel Serverless & proxies:
// If Vercel rewrites without the '/api' prefix, prepend '/api' so all registered routes match seamlessly.
app.use((req, res, next) => {
  if (!req.url.startsWith('/api') && !req.url.startsWith('/api/')) {
    req.url = '/api' + (req.url.startsWith('/') ? req.url : '/' + req.url);
  }
  next();
});

// GET /api/health
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', server: 'RiftBard Vault API', timestamp: Date.now() });
});

const PORT = process.env.PORT || 3001;

// --- CARETAKER'S VAULT SECURITY ---
const VAULT_USERNAME = (process.env.VAULT_USERNAME || 'XDavider').trim().toLowerCase();
const VAULT_SECRET = process.env.VAULT_PASSWORD;
// Require explicit secret in production; in local dev fall back to an ephemeral random secret (never a hardcoded string)
const CONFIGURED_TOKEN_SECRET = process.env.JWT_SECRET || (VAULT_SECRET ? VAULT_SECRET + '_vault_salt_secure' : null);
if (!CONFIGURED_TOKEN_SECRET) {
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    throw new Error('CRITICAL: JWT_SECRET (o VAULT_PASSWORD) debe estar configurado en producción.');
  }
  console.warn('⚠️ [RiftBard] JWT_SECRET no configurado; usando secreto efímero solo para desarrollo local.');
}
const TOKEN_SECRET = CONFIGURED_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

// Rate limiting against login brute-force attacks (in-memory per client IP)
const loginAttempts = new Map();
const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

function checkLoginRateLimit(ip) {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (!record) return { blocked: false };
  if (record.blockedUntil && record.blockedUntil > now) {
    const minutesLeft = Math.ceil((record.blockedUntil - now) / 60000);
    return { blocked: true, minutesLeft };
  }
  if (now - record.firstAttempt > LOGIN_WINDOW_MS) {
    loginAttempts.delete(ip);
    return { blocked: false };
  }
  return { blocked: false };
}

function recordLoginFailure(ip) {
  const now = Date.now();
  const record = loginAttempts.get(ip) || { count: 0, firstAttempt: now, blockedUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_LOGIN_ATTEMPTS) {
    record.blockedUntil = now + LOGIN_WINDOW_MS;
  }
  loginAttempts.set(ip, record);
}

function clearLoginAttempts(ip) {
  loginAttempts.delete(ip);
}

// Password hashing helpers (scrypt with per-user salt, plus sha256 legacy upgrade)
const DEFAULT_PASSWORD_HASH = '7084ce5c836661e05415575f7fa1c2ce3ce6a5cc28f30560392329fee5329e94';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function timingSafeHexEqual(a, b) {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPassword(inputPassword, storedHash, username = '') {
  if (!inputPassword || !storedHash) return { valid: false, needsUpgrade: false };
  const trimmed = String(inputPassword).trim();

  if (storedHash.startsWith('scrypt:')) {
    const [, salt, hash] = storedHash.split(':');
    if (!salt || !hash) return { valid: false, needsUpgrade: false };
    const derived = crypto.scryptSync(trimmed, salt, 64).toString('hex');
    return { valid: timingSafeHexEqual(derived, hash), needsUpgrade: false };
  }

  if (storedHash.startsWith('sha256:')) {
    const expected = storedHash.slice('sha256:'.length);
    const inputHash = crypto.createHash('sha256').update(trimmed).digest('hex');
    if (timingSafeHexEqual(inputHash, expected)) {
      return { valid: true, needsUpgrade: true };
    }
  }

  // Fallback compatibility for owner VAULT_PASSWORD env var
  if (VAULT_SECRET && username.trim().toLowerCase() === VAULT_USERNAME && trimmed === String(VAULT_SECRET).trim()) {
    return { valid: true, needsUpgrade: true };
  }

  return { valid: false, needsUpgrade: false };
}

function isAdminUser(user) {
  return Boolean(user && (user.role === 'admin' || user.role === 'owner'));
}

function generateToken(payload = {}) {
  const tokenPayload = {
    auth: true,
    iat: Date.now(),
    exp: Date.now() + 90 * 24 * 60 * 60 * 1000, // 90 days
    ...payload
  };
  const payloadBase64 = Buffer.from(JSON.stringify(tokenPayload)).toString('base64url');
  const signature = crypto.createHmac('sha256', TOKEN_SECRET).update(payloadBase64).digest('base64url');
  return `${payloadBase64}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadBase64, signature] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(payloadBase64).digest('base64url');
  const sigBuf = Buffer.from(signature, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

// POST /api/auth/register (One-time invite-only registration; auto-joins Riftbound A Coruña)
app.post('/api/auth/register', async (req, res) => {
  const ip = getClientIp(req);
  const rateLimit = checkLoginRateLimit(ip);
  if (rateLimit.blocked) {
    return res.status(429).json({
      success: false,
      error: `Demasiados intentos. Inténtalo de nuevo en ${rateLimit.minutesLeft} minuto(s).`
    });
  }

  const { username, display_name, password, invite_code, discord_handle = '' } = req.body || {};
  const cleanUsername = String(username || '').trim();
  const cleanDisplay = String(display_name || cleanUsername).trim();
  const cleanInvite = String(invite_code || '').trim();
  const cleanPassword = String(password || '').trim();

  if (!/^[a-zA-Z0-9_-]{3,30}$/.test(cleanUsername)) {
    return res.status(400).json({
      success: false,
      error: 'El usuario debe tener entre 3 y 30 caracteres (letras, números, - o _).'
    });
  }
  if (cleanPassword.length < 6) {
    return res.status(400).json({
      success: false,
      error: 'La contraseña debe tener al menos 6 caracteres.'
    });
  }
  if (!cleanInvite) {
    return res.status(400).json({
      success: false,
      error: 'El código de invitación es obligatorio.'
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const inviteRes = await client.query(
      'SELECT id, code, label, used_at FROM registration_invites WHERE UPPER(code) = UPPER($1) LIMIT 1 FOR UPDATE',
      [cleanInvite]
    );
    if (inviteRes.rows.length === 0 || inviteRes.rows[0].used_at !== null) {
      await client.query('ROLLBACK');
      recordLoginFailure(ip);
      return res.status(403).json({ success: false, error: 'Código de invitación inválido o ya utilizado.' });
    }
    const invite = inviteRes.rows[0];

    const existingUser = await client.query(
      'SELECT 1 FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
      [cleanUsername]
    );
    if (existingUser.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ success: false, error: 'Ese nombre de usuario ya está en uso.' });
    }

    const randomLegendRes = await client.query(
      `SELECT image_url FROM cards
       WHERE LOWER(card_type) = 'legend'
         AND image_url IS NOT NULL
         AND id NOT LIKE 'tcg:%'
         AND name !~* '\\((Metal|Signature)\\)'
       ORDER BY random()
       LIMIT 1`
    );
    const defaultAvatarUrl = randomLegendRes.rows[0]?.image_url || '';

    const passwordHash = hashPassword(cleanPassword);
    const userRes = await client.query(
      `INSERT INTO users (username, display_name, password_hash, role, discord_handle, informacion, avatar_url)
       VALUES ($1, $2, $3, 'user', $4, $5, $6)
       RETURNING id, username, display_name, role, discord_handle, avatar_url`,
      [cleanUsername, cleanDisplay, passwordHash, String(discord_handle || '').trim(), invite.label, defaultAvatarUrl]
    );
    const newUser = userRes.rows[0];

    await client.query(
      `UPDATE registration_invites
       SET used_by = $1, used_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [newUser.id, invite.id]
    );

    // Auto-join Riftbound A Coruña community on registration
    const corunaRes = await client.query(
      `SELECT id FROM communities
       WHERE slug = 'riftbound-a-coruna' OR LOWER(name) = LOWER('Riftbound A Coruña')
       LIMIT 1`
    );
    if (corunaRes.rows.length > 0) {
      await client.query(
        `INSERT INTO community_members (community_id, user_id, role)
         VALUES ($1, $2, 'member')
         ON CONFLICT (community_id, user_id) DO NOTHING`,
        [corunaRes.rows[0].id, newUser.id]
      );
    }

    await client.query('COMMIT');
    clearLoginAttempts(ip);
    invalidateMarketCache();

    const token = generateToken({
      userId: newUser.id,
      role: newUser.role,
      username: newUser.username
    });

    res.status(201).json({
      success: true,
      token,
      userId: newUser.id,
      role: newUser.role,
      username: newUser.username,
      displayName: newUser.display_name
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error registering user:', err);
    res.status(500).json({ success: false, error: 'Error interno al crear la cuenta.' });
  } finally {
    client.release();
  }
});

// POST /api/auth/login (Multi-user Login)
app.post('/api/auth/login', async (req, res) => {
  const ip = getClientIp(req);
  const rateLimit = checkLoginRateLimit(ip);
  if (rateLimit.blocked) {
    return res.status(429).json({
      success: false,
      error: `Demasiados intentos fallidos. Inténtalo de nuevo en ${rateLimit.minutesLeft} minuto(s).`
    });
  }

  const { username, password } = req.body || {};
  const cleanUsername = String(username || '').trim();
  const cleanPassword = String(password || '').trim();

  if (!cleanUsername || !cleanPassword) {
    return res.status(401).json({ success: false, error: 'Usuario o contraseña incorrectos' });
  }

  try {
    const userRes = await pool.query(
      `SELECT id, username, display_name, password_hash, role, discord_handle
       FROM users
       WHERE LOWER(username) = LOWER($1)
       LIMIT 1`,
      [cleanUsername]
    );

    if (userRes.rows.length === 0) {
      recordLoginFailure(ip);
      return res.status(401).json({ success: false, error: 'Usuario o contraseña incorrectos' });
    }

    const user = userRes.rows[0];
    const check = verifyPassword(cleanPassword, user.password_hash, user.username);

    if (!check.valid) {
      recordLoginFailure(ip);
      return res.status(401).json({ success: false, error: 'Usuario o contraseña incorrectos' });
    }

    if (check.needsUpgrade) {
      const upgraded = hashPassword(cleanPassword);
      await pool.query('UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [upgraded, user.id]);
    }

    clearLoginAttempts(ip);
    const token = generateToken({
      userId: user.id,
      role: user.role,
      username: user.username
    });
    res.json({
      success: true,
      token,
      userId: user.id,
      role: user.role,
      username: user.username,
      displayName: user.display_name
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, error: 'Error interno en el servidor' });
  }
});

// POST /api/auth/reset-password (Consume admin-generated temporary reset code)
app.post('/api/auth/reset-password', async (req, res) => {
  const ip = getClientIp(req);
  const rateLimit = checkLoginRateLimit(ip);
  if (rateLimit.blocked) {
    return res.status(429).json({
      success: false,
      error: `Demasiados intentos fallidos. Inténtalo de nuevo en ${rateLimit.minutesLeft} minuto(s).`
    });
  }

  const { username, code, newPassword } = req.body || {};
  const cleanUsername = String(username || '').trim();
  const cleanCode = String(code || '').trim().toUpperCase();
  const cleanPassword = String(newPassword || '').trim();

  if (!cleanUsername || !cleanCode) {
    return res.status(400).json({ success: false, error: 'Introduce tu usuario y el código temporal.' });
  }
  if (cleanPassword.length < 6) {
    return res.status(400).json({ success: false, error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userRes = await client.query(
      `SELECT id, username, display_name, role
       FROM users
       WHERE LOWER(username) = LOWER($1)
       LIMIT 1`,
      [cleanUsername]
    );

    if (userRes.rows.length === 0) {
      await client.query('ROLLBACK');
      recordLoginFailure(ip);
      return res.status(400).json({ success: false, error: 'Usuario o código temporal inválido o caducado.' });
    }

    const user = userRes.rows[0];
    const tokenRes = await client.query(
      `SELECT id, token_hash
       FROM password_reset_tokens
       WHERE user_id = $1
         AND used_at IS NULL
         AND expires_at > CURRENT_TIMESTAMP
       ORDER BY created_at DESC
       LIMIT 5`,
      [user.id]
    );

    const inputHash = hashResetCode(cleanCode);
    const matched = tokenRes.rows.find((row) => timingSafeHexEqual(inputHash, row.token_hash));

    if (!matched) {
      await client.query('ROLLBACK');
      recordLoginFailure(ip);
      return res.status(400).json({ success: false, error: 'Usuario o código temporal inválido o caducado.' });
    }

    const newHash = hashPassword(cleanPassword);
    await client.query(
      'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [newHash, user.id]
    );
    await client.query(
      'UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND used_at IS NULL',
      [user.id]
    );

    await client.query('COMMIT');
    clearLoginAttempts(ip);

    const token = generateToken({
      userId: user.id,
      role: user.role,
      username: user.username
    });

    res.json({
      success: true,
      token,
      userId: user.id,
      role: user.role,
      username: user.username,
      displayName: user.display_name
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error resetting password:', err);
    res.status(500).json({ success: false, error: 'Error interno al restablecer la contraseña.' });
  } finally {
    client.release();
  }
});

// POST /api/auth/guest (Guest Access: creates isolated guest session)
app.post('/api/auth/guest', (req, res) => {
  const token = generateToken({ role: 'guest', username: 'Invitado' });
  res.json({ success: true, token, role: 'guest', username: 'Invitado' });
});

// GET /api/auth/verify
app.get('/api/auth/verify', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const payload = verifyToken(token);

  if (payload) {
    return res.json({
      valid: true,
      userId: payload.userId || null,
      role: payload.role || 'user',
      username: payload.username || 'Invitado'
    });
  }
  res.status(401).json({ valid: false, error: 'Token inválido o expirado' });
});

// Vault Auth Protection Middleware: intercepts all subsequent /api routes
app.use((req, res, next) => {
  if (
    req.path.startsWith('/api/auth') ||
    req.path === '/api/health' ||
    req.path.startsWith('/api/public') ||
    req.path.startsWith('/api/u/')
  ) {
    return next();
  }

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const user = verifyToken(token);

  if (!user) {
    return res.status(401).json({ error: 'Unauthorized: Bóveda bloqueada' });
  }

  if (user.role !== 'guest' && !user.userId) {
    return res.status(401).json({ error: 'Sesión obsoleta. Vuelve a iniciar sesión.' });
  }

  req.user = user;
  next();
});

// GET /api/me - Current user profile
app.get('/api/me', async (req, res) => {
  if (req.user.role === 'guest') {
    return res.json({ role: 'guest', username: 'Invitado', displayName: 'Invitado' });
  }
  try {
    const r = await pool.query(
      'SELECT id, username, display_name, role, discord_handle, contact_notes, is_public, auto_sell_surplus, keep_foil_priority, avatar_url, created_at FROM users WHERE id = $1',
      [req.user.userId]
    );
    if (r.rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    const u = r.rows[0];
    res.json({
      id: u.id,
      username: u.username,
      displayName: u.display_name,
      role: u.role,
      discordHandle: u.discord_handle || '',
      contactNotes: u.contact_notes || '',
      isPublic: u.is_public,
      autoSellSurplus: Boolean(u.auto_sell_surplus),
      keepFoilPriority: u.keep_foil_priority !== false,
      avatarUrl: u.avatar_url || '',
      createdAt: u.created_at
    });
  } catch (err) {
    console.error('Error fetching profile:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Validate external image URLs against SSRF (blocks non-HTTPS, localhost, and private/metadata IP ranges)
function isSafeExternalHttpsUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '::1' ||
      host === '[::1]' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^0\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

// PATCH /api/me - Update own profile
app.patch('/api/me', async (req, res) => {
  if (req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const { display_name, discord_handle, contact_notes, is_public, auto_sell_surplus, keep_foil_priority, avatar_url } = req.body || {};
  let cleanAvatarUrl = null;
  if (avatar_url !== undefined) {
    const rawAvatar = String(avatar_url || '').trim();
    if (rawAvatar === '') {
      cleanAvatarUrl = '';
    } else if (rawAvatar.length <= 1000 && isSafeExternalHttpsUrl(rawAvatar)) {
      const supabaseUrl = (process.env.SUPABASE_URL || 'https://yzfdzunzhzbcoebmepvf.supabase.co').replace(/\/+$/, '');
      const isOwnStorage = rawAvatar.startsWith(`${supabaseUrl}/storage/v1/object/public/`);
      if (!isOwnStorage) {
        const cardImgCheck = await pool.query('SELECT 1 FROM cards WHERE image_url = $1 LIMIT 1', [rawAvatar]);
        if (cardImgCheck.rows.length === 0) {
          return res.status(400).json({ error: 'El avatar debe corresponder a una carta válida del catálogo.' });
        }
      }
      cleanAvatarUrl = rawAvatar;
    } else {
      return res.status(400).json({ error: 'URL de avatar inválida.' });
    }
  }
  try {
    const r = await pool.query(
      `UPDATE users
       SET display_name = COALESCE($1, display_name),
           discord_handle = COALESCE($2, discord_handle),
           contact_notes = COALESCE($3, contact_notes),
           is_public = COALESCE($4, is_public),
           auto_sell_surplus = COALESCE($5, auto_sell_surplus),
           keep_foil_priority = COALESCE($6, keep_foil_priority),
           avatar_url = COALESCE($7, avatar_url),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING id, username, display_name, role, discord_handle, contact_notes, is_public, auto_sell_surplus, keep_foil_priority, avatar_url`,
      [
        display_name !== undefined ? String(display_name).trim() : null,
        discord_handle !== undefined ? String(discord_handle).trim() : null,
        contact_notes !== undefined ? String(contact_notes).trim() : null,
        is_public !== undefined ? Boolean(is_public) : null,
        auto_sell_surplus !== undefined ? Boolean(auto_sell_surplus) : null,
        keep_foil_priority !== undefined ? Boolean(keep_foil_priority) : null,
        cleanAvatarUrl,
        req.user.userId
      ]
    );
    invalidateUserData(req.user.userId);
    if (r.rows[0]?.username) {
      responseCache.delete(`publicUser:${r.rows[0].username.toLowerCase()}`);
    }
    invalidateMarketCache();
    res.json(r.rows[0]);
  } catch (err) {
    console.error('Error updating profile:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/me/password - Change own password while authenticated
app.post('/api/me/password', async (req, res) => {
  if (req.user.role === 'guest') {
    return res.status(403).json({ success: false, error: 'Acción no permitida en modo invitado' });
  }
  const { currentPassword, newPassword } = req.body || {};
  const cleanCurrent = String(currentPassword || '').trim();
  const cleanNew = String(newPassword || '').trim();

  if (!cleanCurrent || !cleanNew) {
    return res.status(400).json({ success: false, error: 'Introduce tu contraseña actual y la nueva.' });
  }
  if (cleanNew.length < 6) {
    return res.status(400).json({ success: false, error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
  }

  try {
    const userRes = await pool.query(
      'SELECT id, username, password_hash FROM users WHERE id = $1 LIMIT 1',
      [req.user.userId]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Usuario no encontrado' });
    }
    const user = userRes.rows[0];
    const check = verifyPassword(cleanCurrent, user.password_hash, user.username);
    if (!check.valid) {
      return res.status(401).json({ success: false, error: 'La contraseña actual no es correcta.' });
    }

    const updatedHash = hashPassword(cleanNew);
    await pool.query(
      'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
      [updatedHash, user.id]
    );
    res.json({ success: true, message: 'Contraseña actualizada correctamente.' });
  } catch (err) {
    console.error('Error changing password:', err);
    res.status(500).json({ success: false, error: 'Error interno al cambiar la contraseña.' });
  }
});

// POST /api/admin/users/:identifier/reset-token - Generate a 30-min one-time reset code (Admin only)
app.post('/api/admin/users/:identifier/reset-token', async (req, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, error: 'Solo el administrador puede generar códigos de recuperación.' });
  }
  const cleanIdentifier = String(req.params.identifier || '').trim();
  if (!cleanIdentifier) {
    return res.status(400).json({ success: false, error: 'Indica el usuario o ID.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userRes = await client.query(
      `SELECT id, username, display_name
       FROM users
       WHERE id::text = $1 OR LOWER(username) = LOWER($1)
       LIMIT 1`,
      [cleanIdentifier]
    );
    if (userRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, error: `No existe ningún usuario "${cleanIdentifier}".` });
    }

    const targetUser = userRes.rows[0];
    const code = generateResetCode();
    const tokenHash = hashResetCode(code);

    // Invalidate previous unused codes for this user so only the latest is active
    await client.query(
      'UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND used_at IS NULL',
      [targetUser.id]
    );

    const insertRes = await client.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, created_by, expires_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP + INTERVAL '30 minutes')
       RETURNING expires_at`,
      [targetUser.id, tokenHash, req.user.userId]
    );

    await client.query('COMMIT');
    res.json({
      success: true,
      userId: targetUser.id,
      username: targetUser.username,
      displayName: targetUser.display_name,
      code,
      expiresAt: insertRes.rows[0].expires_at
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error generating reset token:', err);
    res.status(500).json({ success: false, error: 'Error interno al generar el código de recuperación.' });
  } finally {
    client.release();
  }
});

// GET /api/admin/invites - List one-time registration invites (Admin only)
app.get('/api/admin/invites', async (req, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, error: 'Solo el administrador puede ver las invitaciones.' });
  }
  try {
    const r = await pool.query(`
      SELECT ri.id, ri.code, ri.label, ri.created_at, ri.used_at,
             u.username AS used_by_username, u.display_name AS used_by_display_name
      FROM registration_invites ri
      LEFT JOIN users u ON u.id = ri.used_by
      ORDER BY ri.used_at IS NOT NULL ASC, ri.created_at DESC
      LIMIT 100
    `);
    res.json(r.rows);
  } catch (err) {
    console.error('Error listing invites:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/admin/invites - Generate a one-time registration invite (Admin only)
app.post('/api/admin/invites', async (req, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, error: 'Solo el administrador puede generar invitaciones.' });
  }
  const cleanLabel = String(req.body?.label || '').trim();
  if (!cleanLabel) {
    return res.status(400).json({ success: false, error: 'Indica un nombre para la invitación (ej. JAVIER ZAPA).' });
  }

  try {
    const code = generateResetCode();
    const r = await pool.query(
      `INSERT INTO registration_invites (code, label, created_by)
       VALUES ($1, $2, $3)
       RETURNING id, code, label, created_at, used_at`,
      [code, cleanLabel, req.user.userId]
    );
    res.status(201).json({ success: true, invite: r.rows[0] });
  } catch (err) {
    console.error('Error creating invite:', err);
    res.status(500).json({ success: false, error: 'Error interno al generar la invitación.' });
  }
});

// DELETE /api/admin/invites/:id - Revoke an unused registration invite (Admin only)
app.delete('/api/admin/invites/:id', async (req, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, error: 'Solo el administrador puede eliminar invitaciones.' });
  }
  try {
    const r = await pool.query(
      'DELETE FROM registration_invites WHERE id = $1 AND used_at IS NULL RETURNING id',
      [req.params.id]
    );
    if (r.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Invitación no encontrada o ya utilizada.' });
    }
    res.json({ success: true });
  } catch (err) {
    console.error('Error deleting invite:', err);
    res.status(500).json({ success: false, error: 'Error interno al eliminar la invitación.' });
  }
});

// POST /api/sync & POST /api/sync-cards (Admin only)
const handleSyncCards = async (req, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, error: 'Solo el administrador puede sincronizar el catálogo global.' });
  }
  try {
    console.log('Received card synchronization request from client...');
    const result = await syncCards(false);
    invalidateAllCache();
    res.json({
      success: true,
      message: `¡Base de datos sincronizada con éxito con RiftHunt! (${result.count} cartas)`,
      count: result.count
    });
  } catch (err) {
    console.error('Error during card sync:', err);
    res.status(500).json({ success: false, error: err.message || 'Error durante la sincronización' });
  }
};

app.post('/api/sync', handleSyncCards);
app.post('/api/sync-cards', handleSyncCards);

// POST /api/sync/preview - Dry-run diff against RiftHunt API (Admin only)
app.post('/api/sync/preview', async (req, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, error: 'Solo el administrador puede sincronizar el catálogo global.' });
  }
  try {
    const preview = await previewSyncCards();
    res.json({ success: true, ...preview });
  } catch (err) {
    console.error('Error during card sync preview:', err);
    res.status(500).json({ success: false, error: err.message || 'Error al obtener la vista previa de sincronización' });
  }
});

// POST /api/sync/apply - Apply selected new/updated/obsolete card changes (Admin only)
app.post('/api/sync/apply', async (req, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, error: 'Solo el administrador puede sincronizar el catálogo global.' });
  }
  try {
    const { upsertIds = [], deleteIds = [] } = req.body || {};
    if (!Array.isArray(upsertIds) || !Array.isArray(deleteIds)) {
      return res.status(400).json({ success: false, error: 'Formato inválido: upsertIds y deleteIds deben ser arrays.' });
    }
    const result = await applySyncChanges({ upsertIds, deleteIds });
    invalidateAllCache();
    res.json({
      success: true,
      message: `Sincronización selectiva aplicada: ${result.upsertedCount} añadidas/actualizadas, ${result.deletedCount} eliminadas.`,
      ...result
    });
  } catch (err) {
    console.error('Error applying selective sync:', err);
    res.status(500).json({ success: false, error: err.message || 'Error al aplicar los cambios seleccionados' });
  }
});

// POST /api/upload/custom-image - Upload compressed custom card/product image to Supabase Storage (Admin only)
app.post('/api/upload/custom-image', async (req, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, error: 'Solo el administrador puede subir imágenes.' });
  }
  try {
    const { dataUrl, filename = 'custom.webp' } = req.body || {};
    const match = String(dataUrl || '').match(/^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return res.status(400).json({ success: false, error: 'Formato de imagen inválido. Usa WebP, JPEG o PNG.' });
    }
    const mimeType = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 512 * 1024) {
      return res.status(400).json({ success: false, error: 'La imagen comprimida supera el límite de 512 KB.' });
    }

    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = (process.env.SUPABASE_URL || 'https://yzfdzunzhzbcoebmepvf.supabase.co').replace(/\/+$/, '');
    if (!serviceKey) {
      return res.json({ success: true, url: dataUrl, fallback: true });
    }

    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/jpeg' ? 'jpg' : 'webp';
    const safeBase = String(filename || 'custom').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || 'custom';
    const objectPath = `${Date.now()}-${safeBase}.${ext}`;

    const uploadRes = await fetch(`${supabaseUrl}/storage/v1/object/custom-cards/${objectPath}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        'Content-Type': mimeType,
        'x-upsert': 'true',
        'cache-control': 'max-age=31536000'
      },
      body: buffer
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      console.error('Supabase Storage upload failed:', uploadRes.status, errText);
      return res.status(502).json({ success: false, error: 'Error al subir la imagen a Supabase Storage.' });
    }

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/custom-cards/${objectPath}`;
    res.json({ success: true, url: publicUrl, sizeBytes: buffer.length });
  } catch (err) {
    console.error('Error uploading custom image:', err);
    res.status(500).json({ success: false, error: 'Error interno al procesar la imagen.' });
  }
});

// POST /api/cards/custom - Add a custom card or non-card product (Admin only)
app.post('/api/cards/custom', async (req, res) => {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ success: false, error: 'Solo el administrador puede añadir cartas o productos personalizados.' });
  }
  try {
    const {
      name,
      set_name = 'Personalizado',
      card_type = 'Producto',
      energy_cost = null,
      element = '',
      rarity = 'Promo',
      ability_text = '',
      image_url = '',
      normal_count = 1,
      foil_count = 0
    } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, error: 'El nombre es obligatorio.' });
    }

    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cleanName = String(name).trim();
    const cleanCost = energy_cost !== null && energy_cost !== '' && !isNaN(Number(energy_cost)) ? Number(energy_cost) : null;
    const nCount = Math.max(0, parseInt(normal_count, 10) || 0);
    const fCount = Math.max(0, parseInt(foil_count, 10) || 0);

    const insertCardRes = await pool.query(
      `INSERT INTO cards (id, name, set_name, card_type, energy_cost, element, rarity, ability_text, image_url, card_code, tags)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [
        id,
        cleanName,
        String(set_name || 'Personalizado').trim(),
        String(card_type || 'Producto').trim(),
        cleanCost,
        String(element || '').trim(),
        String(rarity || 'Promo').trim(),
        String(ability_text || '').trim(),
        String(image_url || '').trim(),
        id.toUpperCase(),
        card_type === 'Producto' ? 'product,custom' : 'custom'
      ]
    );

    if (nCount > 0 || fCount > 0) {
      await pool.query(
        `INSERT INTO user_collection (user_id, card_id, normal_count, foil_count)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, card_id) DO UPDATE SET
           normal_count = EXCLUDED.normal_count,
           foil_count = EXCLUDED.foil_count`,
        [req.user.userId, id, nCount, fCount]
      );
    }

    invalidateAllCache();
    res.json({
      success: true,
      card: insertCardRes.rows[0],
      collection: { normal_count: nCount, foil_count: fCount }
    });
  } catch (err) {
    console.error('Error creating custom card/product:', err);
    res.status(500).json({ success: false, error: err.message || 'Error al guardar el elemento.' });
  }
});

// GET /api/bootstrap - Single startup payload to avoid parallel cold-start fan-out
app.get('/api/bootstrap', async (req, res) => {
  const isGuest = req.user && req.user.role === 'guest';
  const authUser = {
    userId: req.user?.userId || null,
    username: req.user?.username || 'Invitado',
    role: req.user?.role || 'user'
  };
  try {
    const currentCardsVersion = await cached('cards:version', CARDS_TTL_MS, cardsVersion, cardsVersion);
    const clientCardsVersion = typeof req.query.cardsVersion === 'string' ? req.query.cardsVersion : '';
    const skipCards = Boolean(clientCardsVersion && clientCardsVersion === currentCardsVersion);

    const cardsPromise = skipCards
      ? Promise.resolve(null)
      : cached('cards:all', CARDS_TTL_MS, async () => {
        const r = await pool.query('SELECT * FROM cards ORDER BY name ASC');
        return r.rows;
      }, cardsVersion);

    if (isGuest) {
      const cards = await cardsPromise;
      return res.json({
        user: authUser,
        cards,
        cardsCached: skipCards,
        cardsVersion: currentCardsVersion,
        collection: [],
        manualSales: {},
        wishlist: []
      });
    }

    const userId = req.user.userId;
    const versionFn = () => userDataVersion(userId);
    const [cards, collection, manualSales, wishlist, saleSettings] = await Promise.all([
      cardsPromise,
      cached(`collection:${userId}`, USER_DATA_TTL_MS, async () => {
        const result = await pool.query(`
          SELECT card_id AS id, normal_count, foil_count
          FROM user_collection
          WHERE user_id = $1 AND (normal_count > 0 OR foil_count > 0)
        `, [userId]);
        return result.rows;
      }, versionFn),
      cached(`manualSales:${userId}`, USER_DATA_TTL_MS, async () => {
        const result = await pool.query(
          'SELECT card_id, on_sale, sale_total, featured FROM user_manual_sales WHERE user_id = $1',
          [userId]
        );
        const m = {};
        result.rows.forEach(r => {
          m[r.card_id] = { onSale: r.on_sale, saleTotal: r.sale_total, featured: Boolean(r.featured) };
        });
        return m;
      }, versionFn),
      cached(`wishlist:${userId}`, USER_DATA_TTL_MS, async () => {
        const result = await pool.query(`
          SELECT card_id AS id, COALESCE(quantity, 1) AS quantity, notes, created_at AS desired_at
          FROM user_wishlist
          WHERE user_id = $1
          ORDER BY created_at DESC
        `, [userId]);
        return result.rows;
      }, versionFn),
      cached(`prefs:${userId}`, USER_DATA_TTL_MS, async () => {
        const prefsRow = await pool.query('SELECT auto_sell_surplus, keep_foil_priority FROM users WHERE id = $1', [userId]);
        const userPrefs = prefsRow.rows[0] || {};
        return {
          autoSellSurplus: Boolean(userPrefs.auto_sell_surplus),
          keepFoilPriority: userPrefs.keep_foil_priority !== false
        };
      }, versionFn)
    ]);

    res.json({
      user: authUser,
      cards,
      cardsCached: skipCards,
      cardsVersion: currentCardsVersion,
      collection,
      manualSales,
      wishlist,
      saleSettings
    });
  } catch (err) {
    console.error('Error in /api/bootstrap:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/tags
app.get('/api/tags', async (req, res) => {
  try {
    const sortedTags = await cached('tags', CARDS_TTL_MS, async () => {
      const result = await pool.query('SELECT tags FROM cards WHERE tags IS NOT NULL AND tags != \'\'');
      const allTags = new Set();
      result.rows.forEach(row => {
        row.tags.split(',').forEach(t => allTags.add(t.trim()));
      });
      return Array.from(allTags).sort();
    }, cardsVersion);
    res.json(sortedTags);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/cards
app.get('/api/cards', async (req, res) => {
  try {
    const { type, cost, rarity, search, domain, tag } = req.query;

    // Full unfiltered catalog is the heavy, static payload: serve it from memory
    if (!type && !cost && !rarity && !search && !domain && !tag) {
      const allCards = await cached('cards:all', CARDS_TTL_MS, async () => {
        const r = await pool.query('SELECT * FROM cards ORDER BY name ASC');
        return r.rows;
      }, cardsVersion);
      res.set('Cache-Control', 'private, max-age=300, stale-while-revalidate=3600');
      return res.json(allCards);
    }

    let query = 'SELECT * FROM cards WHERE 1=1';
    let values = [];
    let count = 1;

    if (type) {
      const typeArray = type.split(',').map(t => `%${t.trim()}%`);
      query += ` AND (`;
      for (let i = 0; i < typeArray.length; i++) {
        if (i > 0) query += ` OR `;
        query += `card_type ILIKE $${count}`;
        values.push(typeArray[i]);
        count++;
      }
      query += `)`;
    }
    if (cost) {
      query += ` AND energy_cost = $${count}`;
      values.push(parseInt(cost));
      count++;
    }
    if (rarity) {
      query += ` AND rarity ILIKE $${count}`;
      values.push(`%${rarity}%`);
      count++;
    }
    if (search) {
      query += ` AND name ILIKE $${count}`;
      values.push(`%${search}%`);
      count++;
    }
    if (domain) {
      const domainArray = domain.split(',').map(d => `%${d.trim()}%`);
      query += ` AND (`;
      for (let i = 0; i < domainArray.length; i++) {
        if (i > 0) query += ` OR `;
        query += `element ILIKE $${count}`;
        values.push(domainArray[i]);
        count++;
      }
      query += `)`;
    }
    if (tag) {
      const tagArray = tag.split(',').map(t => `%${t.trim()}%`);
      query += ` AND (`;
      for (let i = 0; i < tagArray.length; i++) {
        if (i > 0) query += ` OR `;
        query += `tags ILIKE $${count}`;
        values.push(tagArray[i]);
        count++;
      }
      query += `)`;
    }

    query += ' ORDER BY name ASC';

    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/collection
app.get('/api/collection', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.json([]);
  }
  const userId = req.user.userId;
  try {
    const rows = await cached(`collection:${userId}`, USER_DATA_TTL_MS, async () => {
      const result = await pool.query(`
        SELECT card_id AS id, normal_count, foil_count
        FROM user_collection
        WHERE user_id = $1 AND (normal_count > 0 OR foil_count > 0)
      `, [userId]);
      return result.rows;
    }, () => userDataVersion(userId));
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/collection/update
app.post('/api/collection/update', async (req, res) => {
  const { card_id, normal_count, foil_count } = req.body;

  if (!card_id) {
    return res.status(400).json({ error: 'card_id is required' });
  }

  if (req.user && req.user.role === 'guest') {
    return res.json({ success: true, guest: true, card_id, normal_count, foil_count });
  }

  try {
    let finalNormal = Math.max(0, parseInt(normal_count, 10) || 0);
    let finalFoil = Math.max(0, parseInt(foil_count, 10) || 0);

    const cardRes = await pool.query('SELECT rarity, card_type FROM cards WHERE id = $1', [card_id]);
    if (cardRes.rows.length > 0) {
      const r = (cardRes.rows[0].rarity || '').toLowerCase();
      const t = (cardRes.rows[0].card_type || '').toLowerCase();
      const isAlwaysFoil = r === 'rare' || r === 'epic' || r === 'legendary' || r === 'legend' || r === 'showcase' || r === 'promo' || t === 'legend';
      if (isAlwaysFoil) {
        finalFoil = finalFoil + finalNormal;
        finalNormal = 0;
      }
    }

    const userId = req.user.userId;
    const query = `
      INSERT INTO user_collection (user_id, card_id, normal_count, foil_count, updated_at)
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
      ON CONFLICT (user_id, card_id) DO UPDATE SET
        normal_count = EXCLUDED.normal_count,
        foil_count = EXCLUDED.foil_count,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *;
    `;
    const result = await pool.query(query, [userId, card_id, finalNormal, finalFoil]);
    invalidateUserData(userId);
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/collection/batch
app.post('/api/collection/batch', async (req, res) => {
  const { items } = req.body;
  if (!items || !Array.isArray(items)) {
    return res.status(400).json({ error: 'items array is required' });
  }

  if (req.user && req.user.role === 'guest') {
    return res.json({ success: true, guest: true, count: items.length });
  }

  const userId = req.user.userId;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const item of items) {
      const { card_id, normal_count, foil_count } = item;
      if (!card_id) continue;

      let finalNormal = normal_count || 0;
      let finalFoil = foil_count || 0;

      const cardRes = await client.query('SELECT rarity, card_type FROM cards WHERE id = $1', [card_id]);
      if (cardRes.rows.length > 0) {
        const r = (cardRes.rows[0].rarity || '').toLowerCase();
        const t = (cardRes.rows[0].card_type || '').toLowerCase();
        const isAlwaysFoil = r === 'rare' || r === 'epic' || r === 'legendary' || r === 'legend' || r === 'showcase' || r === 'promo' || t === 'legend';
        if (isAlwaysFoil) {
          finalFoil = finalFoil + finalNormal;
          finalNormal = 0;
        }
      }

      const query = `
        INSERT INTO user_collection (user_id, card_id, normal_count, foil_count, updated_at)
        VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
        ON CONFLICT (user_id, card_id) DO UPDATE SET
          normal_count = EXCLUDED.normal_count,
          foil_count = EXCLUDED.foil_count,
          updated_at = CURRENT_TIMESTAMP
      `;
      await client.query(query, [userId, card_id, finalNormal, finalFoil]);
    }

    await client.query('COMMIT');
    invalidateUserData(userId);
    res.json({ success: true, count: items.length });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    client.release();
  }
});

// POST /api/collection/import-cardmarket (Authenticated: bulk import from Cardmarket CSV)
app.post('/api/collection/import-cardmarket', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }

  const userId = req.user.userId;
  const { mode = 'add', items } = req.body || {};
  const importMode = mode === 'sync' ? 'sync' : 'add';

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items array is required and cannot be empty' });
  }
  if (items.length > 5000) {
    return res.status(400).json({ error: 'Máximo 5000 cartas únicas por importación' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const rawIds = [...new Set(items.map(i => i?.card_id).filter(Boolean))];
    if (rawIds.length === 0) {
      await client.query('COMMIT');
      return res.status(400).json({ error: 'No valid card_id found in items' });
    }

    const cardsRes = await client.query(
      'SELECT id, rarity, card_type FROM cards WHERE id = ANY($1::varchar[])',
      [rawIds]
    );
    const metaById = new Map();
    for (const row of cardsRes.rows) {
      const r = (row.rarity || '').toLowerCase();
      const t = (row.card_type || '').toLowerCase();
      const isAlwaysFoil = r === 'rare' || r === 'epic' || r === 'legendary' || r === 'legend' || r === 'showcase' || r === 'promo' || t === 'legend';
      metaById.set(row.id, { isAlwaysFoil });
    }

    const cardIds = [];
    const normals = [];
    const foils = [];
    const saleTotals = [];

    for (const item of items) {
      const meta = item?.card_id ? metaById.get(item.card_id) : null;
      if (!meta) continue;

      const n = Math.max(0, parseInt(item.normal_count, 10) || 0);
      const f = Math.max(0, parseInt(item.foil_count, 10) || 0);
      if (n + f <= 0) continue;

      const finalNormal = meta.isAlwaysFoil ? 0 : n;
      const finalFoil = meta.isAlwaysFoil ? (n + f) : f;
      const finalSale = Math.max(1, parseInt(item.sale_total, 10) || (finalNormal + finalFoil));

      cardIds.push(item.card_id);
      normals.push(finalNormal);
      foils.push(finalFoil);
      saleTotals.push(finalSale);
    }

    if (cardIds.length === 0) {
      await client.query('COMMIT');
      return res.status(400).json({ error: 'No valid cards matched in database' });
    }

    let updatedCollection = [];
    let updatedSales = [];
    let removedCardIds = [];

    if (importMode === 'sync') {
      const colRes = await client.query(`
        INSERT INTO user_collection (user_id, card_id, normal_count, foil_count, updated_at)
        SELECT $1::uuid, u.card_id, u.normal_count, u.foil_count, CURRENT_TIMESTAMP
        FROM unnest($2::varchar[], $3::int[], $4::int[]) AS u(card_id, normal_count, foil_count)
        ON CONFLICT (user_id, card_id) DO UPDATE SET
          normal_count = EXCLUDED.normal_count,
          foil_count = EXCLUDED.foil_count,
          updated_at = CURRENT_TIMESTAMP
        WHERE user_collection.normal_count IS DISTINCT FROM EXCLUDED.normal_count
           OR user_collection.foil_count IS DISTINCT FROM EXCLUDED.foil_count
        RETURNING card_id, normal_count, foil_count
      `, [userId, cardIds, normals, foils]);
      updatedCollection = colRes.rows;

      const delColRes = await client.query(`
        DELETE FROM user_collection
        WHERE user_id = $1::uuid AND card_id != ALL($2::varchar[])
        RETURNING card_id
      `, [userId, cardIds]);
      removedCardIds = delColRes.rows.map(r => r.card_id);

      const saleRes = await client.query(`
        INSERT INTO user_manual_sales (user_id, card_id, on_sale, sale_total, featured, updated_at)
        SELECT $1::uuid, u.card_id, true, u.sale_total, false, CURRENT_TIMESTAMP
        FROM unnest($2::varchar[], $3::int[]) AS u(card_id, sale_total)
        ON CONFLICT (user_id, card_id) DO UPDATE SET
          on_sale = true,
          sale_total = EXCLUDED.sale_total,
          updated_at = CURRENT_TIMESTAMP
        WHERE user_manual_sales.on_sale IS DISTINCT FROM true
           OR user_manual_sales.sale_total IS DISTINCT FROM EXCLUDED.sale_total
        RETURNING card_id, on_sale, sale_total, featured
      `, [userId, cardIds, saleTotals]);
      updatedSales = saleRes.rows;

      await client.query(`
        DELETE FROM user_manual_sales
        WHERE user_id = $1::uuid AND card_id != ALL($2::varchar[])
      `, [userId, cardIds]);
    } else {
      const colRes = await client.query(`
        INSERT INTO user_collection (user_id, card_id, normal_count, foil_count, updated_at)
        SELECT $1::uuid, u.card_id, u.normal_count, u.foil_count, CURRENT_TIMESTAMP
        FROM unnest($2::varchar[], $3::int[], $4::int[]) AS u(card_id, normal_count, foil_count)
        ON CONFLICT (user_id, card_id) DO UPDATE SET
          normal_count = user_collection.normal_count + EXCLUDED.normal_count,
          foil_count = user_collection.foil_count + EXCLUDED.foil_count,
          updated_at = CURRENT_TIMESTAMP
        RETURNING card_id, normal_count, foil_count
      `, [userId, cardIds, normals, foils]);
      updatedCollection = colRes.rows;

      const saleRes = await client.query(`
        INSERT INTO user_manual_sales (user_id, card_id, on_sale, sale_total, featured, updated_at)
        SELECT $1::uuid, u.card_id, true, u.sale_total, false, CURRENT_TIMESTAMP
        FROM unnest($2::varchar[], $3::int[]) AS u(card_id, sale_total)
        ON CONFLICT (user_id, card_id) DO UPDATE SET
          on_sale = true,
          sale_total = CASE
            WHEN user_manual_sales.on_sale THEN user_manual_sales.sale_total + EXCLUDED.sale_total
            ELSE EXCLUDED.sale_total
          END,
          updated_at = CURRENT_TIMESTAMP
        RETURNING card_id, on_sale, sale_total, featured
      `, [userId, cardIds, saleTotals]);
      updatedSales = saleRes.rows;
    }

    await client.query(
      `UPDATE users
       SET auto_sell_surplus = false, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1::uuid AND auto_sell_surplus IS DISTINCT FROM false`,
      [userId]
    );

    await client.query('COMMIT');
    invalidateUserData(userId);
    invalidateMarketCache();

    res.json({
      success: true,
      mode: importMode,
      importedCount: cardIds.length,
      deletedCount: removedCardIds.length,
      updatedCollection,
      updatedSales,
      removedCardIds,
      autoSellSurplus: false
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error importing Cardmarket CSV:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    client.release();
  }
});

// GET /api/sales/manual (Authenticated: get saved manual sales for current user)
app.get('/api/sales/manual', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.json({});
  }
  const userId = req.user.userId;
  try {
    const map = await cached(`manualSales:${userId}`, USER_DATA_TTL_MS, async () => {
      const result = await pool.query(
        'SELECT card_id, on_sale, sale_total, featured FROM user_manual_sales WHERE user_id = $1',
        [userId]
      );
      const m = {};
      result.rows.forEach(r => {
        m[r.card_id] = { onSale: r.on_sale, saleTotal: r.sale_total, featured: Boolean(r.featured) };
      });
      return m;
    }, () => userDataVersion(userId));
    res.json(map);
  } catch (err) {
    console.error('Error fetching manual sales:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/sales/manual (Authenticated: upsert manual sale setting)
app.post('/api/sales/manual', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  const { card_id, on_sale, sale_total, featured } = req.body;
  if (!card_id) {
    return res.status(400).json({ error: 'card_id is required' });
  }
  try {
    const cardExists = await pool.query('SELECT 1 FROM cards WHERE id = $1', [card_id]);
    if (cardExists.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found in database' });
    }

    const isFeatured = featured !== undefined ? Boolean(featured) : false;
    const query = `
      INSERT INTO user_manual_sales (user_id, card_id, on_sale, sale_total, featured, updated_at)
      VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
      ON CONFLICT (user_id, card_id) DO UPDATE SET
        on_sale = EXCLUDED.on_sale,
        sale_total = EXCLUDED.sale_total,
        featured = EXCLUDED.featured,
        updated_at = CURRENT_TIMESTAMP
      RETURNING *;
    `;
    const result = await pool.query(query, [userId, card_id, Boolean(on_sale), Math.max(1, parseInt(sale_total) || 1), isFeatured]);
    invalidateUserData(userId);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error saving manual sale:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/sales/manual/batch (Authenticated: batch sync manual sales)
app.post('/api/sales/manual/batch', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  const { sales } = req.body;
  if (!sales || typeof sales !== 'object') {
    return res.status(400).json({ error: 'sales object is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const rawEntries = Object.entries(sales).filter(([id]) => Boolean(id));
    if (rawEntries.length === 0) {
      await client.query('COMMIT');
      return res.json({ success: true, count: 0 });
    }

    const ids = rawEntries.map(([id]) => id);
    const existingCardsRes = await client.query('SELECT id FROM cards WHERE id = ANY($1)', [ids]);
    const validCardIdSet = new Set(existingCardsRes.rows.map(r => r.id));

    const cardIds = [];
    const onSales = [];
    const saleTotals = [];
    const featureds = [];
    for (const [card_id, data] of rawEntries) {
      if (!validCardIdSet.has(card_id)) continue;
      cardIds.push(card_id);
      onSales.push(Boolean(data.onSale ?? data.on_sale));
      saleTotals.push(Math.max(1, parseInt(data.saleTotal ?? data.sale_total) || 1));
      featureds.push(Boolean(data.featured));
    }

    if (cardIds.length > 0) {
      await client.query(`
        INSERT INTO user_manual_sales (user_id, card_id, on_sale, sale_total, featured, updated_at)
        SELECT $1::uuid, u.card_id, u.on_sale, u.sale_total, u.featured, CURRENT_TIMESTAMP
        FROM unnest($2::varchar[], $3::boolean[], $4::int[], $5::boolean[]) AS u(card_id, on_sale, sale_total, featured)
        ON CONFLICT (user_id, card_id) DO UPDATE SET
          on_sale = EXCLUDED.on_sale,
          sale_total = EXCLUDED.sale_total,
          featured = EXCLUDED.featured,
          updated_at = CURRENT_TIMESTAMP
      `, [userId, cardIds, onSales, saleTotals, featureds]);
    }
    const upsertedCount = cardIds.length;
    await client.query('COMMIT');
    invalidateUserData(userId);
    res.json({ success: true, count: upsertedCount });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error batch updating manual sales:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    client.release();
  }
});

// GET /api/public/cards (Public: read-only card catalog list/search)
app.get('/api/public/cards', async (req, res) => {
  try {
    const { search } = req.query;
    let query = 'SELECT id, name, card_type, rarity, element, energy_cost, image_url, card_code, set_name FROM cards';
    const values = [];
    if (search && search.trim()) {
      query += ' WHERE name ILIKE $1 OR card_code ILIKE $1';
      values.push(`%${search.trim()}%`);
    }
    query += ' ORDER BY name ASC LIMIT 500';
    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching public cards:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/wishlist
app.get('/api/wishlist', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.json([]);
  }
  const userId = req.user.userId;
  try {
    const rows = await cached(`wishlist:${userId}`, USER_DATA_TTL_MS, async () => {
      const result = await pool.query(`
        SELECT card_id AS id, COALESCE(quantity, 1) AS quantity, notes, created_at AS desired_at
        FROM user_wishlist
        WHERE user_id = $1
        ORDER BY created_at DESC
      `, [userId]);
      return result.rows;
    }, () => userDataVersion(userId));
    res.json(rows);
  } catch (err) {
    console.error('Error fetching wishlist:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/wishlist (Authenticated: add or remove card from wishlist, or set quantity)
app.post('/api/wishlist', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  const { card_id, desired = true, quantity = 1, notes = '' } = req.body;
  const parsedQty = Math.max(0, parseInt(quantity, 10) || 0);
  if (!card_id) {
    return res.status(400).json({ error: 'card_id is required' });
  }
  try {
    if (desired === false || parsedQty === 0) {
      await pool.query('DELETE FROM user_wishlist WHERE user_id = $1 AND card_id = $2', [userId, card_id]);
      invalidateUserData(userId);
      return res.json({ success: true, card_id, desired: false, quantity: 0 });
    } else {
      const qty = Math.max(1, parsedQty || 1);
      await pool.query(`
        INSERT INTO user_wishlist (user_id, card_id, quantity, notes, created_at)
        VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
        ON CONFLICT (user_id, card_id) DO UPDATE SET 
          quantity = EXCLUDED.quantity,
          notes = EXCLUDED.notes
      `, [userId, card_id, qty, notes]);
      invalidateUserData(userId);
      const cardRes = await pool.query('SELECT * FROM cards WHERE id = $1', [card_id]);
      return res.json({ success: true, card_id, desired: true, quantity: qty, card: cardRes.rows[0] });
    }
  } catch (err) {
    console.error('Error modifying wishlist:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Shared helper to compute which cards a user has on sale (manual + optional auto-surplus)
function computeUserSaleItems(cardsRows, manualSalesMap, saleSettings = {}) {
  const { autoSellSurplus = false, keepFoilPriority = true } = saleSettings;
  const cardsOnSale = [];
  let totalCopies = 0;
  let totalNormal = 0;
  let totalFoil = 0;

  cardsRows.forEach(c => {
    const r = (c.rarity || '').toLowerCase();
    const t = (c.card_type || '').toLowerCase();

    // Common runes are strictly excluded
    if (t === 'rune' && r === 'common') return;

    const setName = (c.set_name || '').toLowerCase();
    const isPromo = setName.includes('promotional') || setName.includes('promo') || r === 'promo';
    const isAlwaysFoil = r === 'rare' || r === 'epic' || r === 'legendary' || r === 'legend' || r === 'showcase' || r === 'promo' || t === 'legend';
    const isAuto = autoSellSurplus && !isPromo && (r === 'common' || r === 'uncommon');
    const normalCount = isAlwaysFoil ? 0 : (c.normal_count || 0);
    const foilCount = isAlwaysFoil ? ((c.foil_count || 0) + (c.normal_count || 0)) : (c.foil_count || 0);
    const totalOwned = normalCount + foilCount;
    if (totalOwned === 0) return;

    const targetKeep = t === 'battlefield' ? 1 : 3;
    const splitSaleCopies = (qty) => {
      if (keepFoilPriority) {
        const saleNormal = Math.min(normalCount, qty);
        return { saleNormal, saleFoil: qty - saleNormal };
      }
      const saleFoil = Math.min(foilCount, qty);
      return { saleNormal: qty - saleFoil, saleFoil };
    };

    if (isAuto) {
      if (totalOwned > targetKeep) {
        const surplus = totalOwned - targetKeep;
        const { saleNormal, saleFoil } = splitSaleCopies(surplus);
        cardsOnSale.push({
          id: c.id,
          name: c.name,
          set_name: c.set_name,
          card_type: c.card_type,
          energy_cost: c.energy_cost,
          element: c.element,
          rarity: c.rarity,
          ability_text: c.ability_text,
          image_url: c.image_url,
          card_code: c.card_code,
          tags: c.tags,
          isAuto: true,
          featured: Boolean(manualSalesMap[c.id]?.featured),
          saleTotal: surplus,
          saleNormal,
          saleFoil,
          totalOwned
        });
        totalCopies += surplus;
        totalNormal += saleNormal;
        totalFoil += saleFoil;
      }
    } else {
      const manual = manualSalesMap[c.id];
      if (manual && manual.onSale && manual.saleTotal > 0) {
        const effectiveSaleQty = Math.max(1, Math.min(totalOwned, manual.saleTotal));
        const { saleNormal, saleFoil } = splitSaleCopies(effectiveSaleQty);
        cardsOnSale.push({
          id: c.id,
          name: c.name,
          set_name: c.set_name,
          card_type: c.card_type,
          energy_cost: c.energy_cost,
          element: c.element,
          rarity: c.rarity,
          ability_text: c.ability_text,
          image_url: c.image_url,
          card_code: c.card_code,
          tags: c.tags,
          isAuto: false,
          featured: Boolean(manualSalesMap[c.id]?.featured),
          saleTotal: effectiveSaleQty,
          saleNormal,
          saleFoil,
          totalOwned
        });
        totalCopies += effectiveSaleQty;
        totalNormal += saleNormal;
        totalFoil += saleFoil;
      }
    }
  });

  return { cardsOnSale, totalCopies, totalNormal, totalFoil };
}

// Build public sale & wishlist payload for a given user row
async function buildPublicSalePayload(userRow) {
  const userId = userRow.id;
  const cardsRes = await pool.query(`
    SELECT c.*, uc.normal_count, uc.foil_count 
    FROM cards c
    INNER JOIN user_collection uc ON c.id = uc.card_id
    WHERE uc.user_id = $1 AND (uc.normal_count > 0 OR uc.foil_count > 0)
    ORDER BY c.name ASC
  `, [userId]);

  const manualSalesMap = {};
  try {
    const manualRes = await pool.query(
      'SELECT card_id, on_sale, sale_total, featured FROM user_manual_sales WHERE user_id = $1',
      [userId]
    );
    manualRes.rows.forEach(r => {
      manualSalesMap[r.card_id] = { onSale: r.on_sale, saleTotal: r.sale_total, featured: Boolean(r.featured) };
    });
  } catch (err) {
    console.warn('Could not read user_manual_sales table:', err.message);
  }

  const saleSettings = {
    autoSellSurplus: Boolean(userRow.auto_sell_surplus),
    keepFoilPriority: userRow.keep_foil_priority !== false
  };
  const { cardsOnSale, totalCopies, totalNormal, totalFoil } = computeUserSaleItems(cardsRes.rows, manualSalesMap, saleSettings);

  let wishlistCards = [];
  try {
    const wishRes = await pool.query(`
      SELECT c.*, COALESCE(w.quantity, 1) as quantity, w.notes, w.created_at as desired_at
      FROM user_wishlist w
      JOIN cards c ON w.card_id = c.id
      WHERE w.user_id = $1
      ORDER BY w.created_at DESC
    `, [userId]);
    wishlistCards = wishRes.rows;
  } catch (err) {
    console.warn('Could not read user_wishlist table:', err.message);
  }

  const isMainOwner = userRow.username.toLowerCase() === 'xdavider';
  return {
    owner: {
      username: userRow.username,
      displayName: isMainOwner && userRow.display_name === 'XDavider' ? 'David Bermúdez' : userRow.display_name,
      discord: userRow.discord_handle || '',
      contactNotes: userRow.contact_notes || '',
      avatarUrl: userRow.avatar_url || '',
      ...(isMainOwner ? {
        instagram: 'david_de_dora',
        instagramUrl: 'https://www.instagram.com/david_de_dora/',
        linkedinUrl: 'https://www.linkedin.com/in/david-bermudez-445785403',
        githubUrl: 'https://github.com/David-BermudezFP'
      } : {})
    },
    stats: {
      totalCopies,
      normalCopies: totalNormal,
      foilCopies: totalFoil,
      uniqueCards: cardsOnSale.length,
      featuredCards: cardsOnSale.filter(c => c.featured).length,
      desiredCards: wishlistCards.length,
      desiredCopies: wishlistCards.reduce((acc, c) => acc + (parseInt(c.quantity, 10) || 1), 0),
      updatedAt: new Date().toISOString()
    },
    cards: cardsOnSale,
    wishlist: wishlistCards
  };
}

// GET /api/public/sale (Legacy default -> XDavider) and /api/public/sale/:username (Per-user public showcase)
async function handlePublicSale(req, res) {
  const targetUsername = (req.params.username || 'XDavider').trim();
  const isPruebas = targetUsername.toLowerCase() === 'pruebas';
  if (isPruebas) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const viewer = verifyToken(token);
    if (!isAdminUser(viewer)) {
      return res.status(404).json({ error: 'Perfil público no encontrado' });
    }
  }
  try {
    const userRow = await cached(
      `publicUser:${targetUsername.toLowerCase()}`,
      60 * 1000,
      async () => {
        const userRes = await pool.query(
          'SELECT id, username, display_name, discord_handle, contact_notes, is_public, auto_sell_surplus, keep_foil_priority, avatar_url FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
          [targetUsername]
        );
        return userRes.rows[0] || null;
      }
    );
    if (!userRow || !userRow.is_public) {
      return res.status(404).json({ error: 'Perfil público no encontrado' });
    }
    const payload = await cached(
      `publicSale:${userRow.id}`,
      USER_DATA_TTL_MS,
      () => buildPublicSalePayload(userRow),
      () => userDataVersion(userRow.id)
    );
    if (isPruebas) {
      res.setHeader('Cache-Control', 'private, no-store');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=120, stale-while-revalidate=600');
    }
    res.json(payload);
  } catch (err) {
    console.error('Error fetching public sale:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
}

app.get('/api/public/sale', handlePublicSale);
app.get('/api/public/sale/:username', handlePublicSale);

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// GET /u/:username (rewritten to /api/u/:username) - Dynamic Open Graph HTML for WhatsApp & social crawlers
async function handlePublicSaleOg(req, res) {
  const targetUsername = (req.params.username || '').trim();
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = (req.headers['x-forwarded-host'] || req.headers.host || 'riftbard.vercel.app').split(',')[0].trim();
  const origin = `${proto}://${host}`;

  let ogTitle = "RiftBard - Caretaker's Vault | Bóveda & Mazos";
  let ogDescription = 'Gestor completo de colección y constructor de mazos para Riftbound TCG. Explora el catálogo completo, sinergias y estadísticas.';
  let canonicalUsername = targetUsername;
  let userAvatarUrl = '';

  if (targetUsername && targetUsername.toLowerCase() !== 'pruebas') {
    try {
      const userRes = await pool.query(
        'SELECT id, username, display_name, discord_handle, contact_notes, is_public, auto_sell_surplus, keep_foil_priority, avatar_url FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
        [targetUsername]
      );
      if (userRes.rows.length > 0 && userRes.rows[0].is_public) {
        const userRow = userRes.rows[0];
        canonicalUsername = userRow.username;
        userAvatarUrl = userRow.avatar_url || '';
        const isMainOwner = userRow.username.toLowerCase() === 'xdavider';
        const displayName = (isMainOwner && userRow.display_name === 'XDavider'
          ? 'David Bermúdez'
          : userRow.display_name) || userRow.username;

        let statsText = '';
        try {
          const payload = await cached(
            `publicSale:${userRow.id}`,
            USER_DATA_TTL_MS,
            () => buildPublicSalePayload(userRow),
            () => userDataVersion(userRow.id)
          );
          const totalCopies = payload?.stats?.totalCopies || 0;
          const uniqueCards = payload?.stats?.uniqueCards || 0;
          if (totalCopies > 0) {
            statsText = ` Explora ${totalCopies} ${totalCopies === 1 ? 'carta' : 'cartas'} (${uniqueCards} ${uniqueCards === 1 ? 'única' : 'únicas'}) disponibles para compra o cambio.`;
          }
        } catch {
          // Non-fatal: still render user-specific OG title/description
        }

        ogTitle = `Cartas a la venta de ${displayName} | RiftBard`;
        ogDescription = `Catálogo público de cartas a la venta de ${displayName} (@${userRow.username}) en RiftBard.${statsText}`;
      }
    } catch (err) {
      console.error('Error building public sale OG tags:', err);
    }
  }

  const pageUrl = `${origin}/u/${encodeURIComponent(canonicalUsername)}`;
  const avatarVersion = userAvatarUrl
    ? crypto.createHash('md5').update(userAvatarUrl).digest('hex').slice(0, 8)
    : '';
  const imageUrl = userAvatarUrl
    ? `${origin}/api/u/${encodeURIComponent(canonicalUsername)}/og-image.jpg?v=${avatarVersion}`
    : `${origin}/riftbard-og.png`;
  const imageType = userAvatarUrl ? 'image/jpeg' : 'image/png';
  const safeTitle = escapeHtml(ogTitle);
  const safeDesc = escapeHtml(ogDescription);
  const safeUrl = escapeHtml(pageUrl);
  const safeImage = escapeHtml(imageUrl);

  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${safeUrl}" />
    <meta property="og:site_name" content="RiftBard" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:image" content="${safeImage}" />
    <meta property="og:image:secure_url" content="${safeImage}" />
    <meta property="og:image:type" content="${imageType}" />
    <meta property="og:image:width" content="512" />
    <meta property="og:image:height" content="512" />
    <meta property="og:image:alt" content="${safeTitle}" />
    <link rel="image_src" href="${safeImage}" />
    <meta itemprop="name" content="${safeTitle}" />
    <meta itemprop="description" content="${safeDesc}" />
    <meta itemprop="image" content="${safeImage}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:url" content="${safeUrl}" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImage}" />
  </head>
  <body>
    <p>${safeTitle}</p>
  </body>
</html>`;

  res.removeHeader('Vary');
  res.removeHeader('Access-Control-Allow-Credentials');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  res.status(200).send(html);
}

const MAX_OG_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB cap

async function buildPublicSaleOgImageBuffer(avatarUrl, logoPath) {
  if (!isSafeExternalHttpsUrl(avatarUrl)) {
    throw new Error('Blocked unsafe avatar URL');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  let avatarBuf;
  try {
    const imgRes = await fetch(avatarUrl, { signal: controller.signal, redirect: 'follow' });
    if (!imgRes.ok) throw new Error(`Avatar fetch failed: ${imgRes.status}`);
    if (imgRes.url && !isSafeExternalHttpsUrl(imgRes.url)) {
      throw new Error('Blocked unsafe avatar redirect');
    }
    const contentLength = parseInt(imgRes.headers.get('content-length') || '0', 10);
    if (contentLength > MAX_OG_AVATAR_BYTES) {
      throw new Error('Avatar image exceeds max allowed size');
    }
    avatarBuf = Buffer.from(await imgRes.arrayBuffer());
    if (avatarBuf.length > MAX_OG_AVATAR_BYTES) {
      throw new Error('Avatar image exceeds max allowed size');
    }
  } finally {
    clearTimeout(timer);
  }

  const meta = await sharp(avatarBuf).metadata();
  let basePipeline = sharp(avatarBuf);
  if (meta.width && meta.height && meta.height > meta.width * 1.1) {
    const cropSize = Math.round(meta.width * 0.78);
    const left = Math.max(0, Math.round((meta.width - cropSize) / 2));
    const top = Math.min(Math.max(0, Math.round(meta.height * 0.08)), Math.max(0, meta.height - cropSize));
    basePipeline = basePipeline.extract({ left, top, width: cropSize, height: cropSize });
  }
  const baseSquare = await basePipeline
    .resize(512, 512, { fit: 'cover', position: 'top' })
    .png()
    .toBuffer();

  const badgeSize = 132;
  const logoSize = 108;
  const margin = 18;
  const badgeSvg = Buffer.from(
    `<svg width="${badgeSize}" height="${badgeSize}" xmlns="http://www.w3.org/2000/svg">
      <rect x="0" y="0" width="${badgeSize}" height="${badgeSize}" rx="26" ry="26" fill="rgba(15, 23, 42, 0.82)" stroke="rgba(255,255,255,0.22)" stroke-width="3"/>
    </svg>`
  );
  const logoResized = await sharp(logoPath)
    .resize(logoSize, logoSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  return sharp(baseSquare)
    .composite([
      { input: badgeSvg, left: 512 - badgeSize - margin, top: 512 - badgeSize - margin },
      {
        input: logoResized,
        left: 512 - badgeSize - margin + Math.round((badgeSize - logoSize) / 2),
        top: 512 - badgeSize - margin + Math.round((badgeSize - logoSize) / 2)
      }
    ])
    .jpeg({ quality: 86, progressive: false })
    .toBuffer();
}

async function handlePublicSaleOgImage(req, res) {
  const targetUsername = (req.params.username || '').trim();
  const fallbackPath = path.join(__dirname, 'assets', 'riftbard-og.png');
  const logoPath = path.join(__dirname, 'assets', 'riftbard.png');

  res.removeHeader('Vary');
  res.removeHeader('Access-Control-Allow-Credentials');
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (!targetUsername || targetUsername.toLowerCase() === 'pruebas') {
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400');
    return res.sendFile(fallbackPath);
  }

  try {
    const compositeBuf = await cached(
      `ogImage:${targetUsername.toLowerCase()}`,
      USER_DATA_TTL_MS,
      async () => {
        const userRes = await pool.query(
          'SELECT avatar_url, is_public FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
          [targetUsername]
        );
        if (userRes.rows.length === 0 || !userRes.rows[0].is_public || !userRes.rows[0].avatar_url) {
          return null;
        }
        return buildPublicSaleOgImageBuffer(userRes.rows[0].avatar_url, logoPath);
      },
      async () => {
        const r = await pool.query(
          'SELECT COALESCE(avatar_url, \'\') || \':\' || COALESCE(is_public::text, \'false\') AS v FROM users WHERE LOWER(username) = LOWER($1) LIMIT 1',
          [targetUsername]
        );
        return r.rows[0]?.v || 'missing';
      }
    );

    if (!compositeBuf) {
      res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
      return res.sendFile(fallbackPath);
    }

    const hasVersion = Boolean(req.query && req.query.v);
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Content-Length', String(compositeBuf.length));
    res.setHeader(
      'Cache-Control',
      hasVersion
        ? 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400'
        : 'public, max-age=300, s-maxage=86400, stale-while-revalidate=86400'
    );
    if (req.method === 'HEAD') {
      return res.status(200).end();
    }
    return res.status(200).send(compositeBuf);
  } catch (err) {
    console.error('Error generating OG composite image:', err);
    return res.sendFile(fallbackPath);
  }
}

app.get('/api/u/:username/og-image.jpg', handlePublicSaleOgImage);
app.get('/api/u/:username/og-image.png', handlePublicSaleOgImage);

app.get('/api/u/:username', handlePublicSaleOg);

// GET /api/decks
app.get('/api/decks', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    // Guest decks are per-user session and never expose owner decks
    return res.json([]);
  }
  const userId = req.user.userId;
  try {
    const rows = await cached(`decks:${userId}`, USER_DATA_TTL_MS, async () => {
      const result = await pool.query(`
      SELECT d.*, 
             l.image_url as legend_image,
             l.name as legend_name,
             c.image_url as champion_image,
             (
               SELECT jsonb_object_agg(sub.element, sub.count)
               FROM (
                 SELECT rc.element, SUM(dc.quantity) as count
                 FROM deck_cards dc 
                 JOIN cards rc ON dc.card_id = rc.id 
                 WHERE dc.deck_id = d.id AND rc.card_type ILIKE '%Rune%'
                 GROUP BY rc.element
               ) sub
             ) as rune_counts,
             (
               SELECT json_agg(DISTINCT rc.element) 
               FROM deck_cards dc 
               JOIN cards rc ON dc.card_id = rc.id 
               WHERE dc.deck_id = d.id AND rc.card_type ILIKE '%Rune%'
             ) as rune_domains,
             (
               SELECT json_agg(rc.card)
               FROM (
                 SELECT json_build_object('image_url', inner_c.image_url, 'quantity', inner_dc.quantity) as card
                 FROM deck_cards inner_dc
                 JOIN cards inner_c ON inner_dc.card_id = inner_c.id
                 WHERE inner_dc.deck_id = d.id AND inner_dc.section = 'main'
                 ORDER BY 
                   CASE WHEN inner_c.card_type IN ('Spell', 'Gear') AND (inner_c.element LIKE '%,%' OR inner_c.card_type ILIKE '%signature%' OR inner_c.name ILIKE '%signature%') THEN 1 ELSE 2 END,
                   CASE WHEN inner_c.card_type = 'Unit' AND inner_c.energy_cost = 2 THEN 1 ELSE 2 END,
                   CASE inner_c.rarity 
                     WHEN 'Legendary' THEN 1 
                     WHEN 'Epic' THEN 2 
                     WHEN 'Rare' THEN 3 
                     WHEN 'Common' THEN 4 
                     ELSE 5 
                   END,
                   inner_c.energy_cost DESC
               ) as rc
             ) as random_cards,
             (
               SELECT json_agg(rc.card)
               FROM (
                 SELECT json_build_object('image_url', inner_c.image_url, 'quantity', inner_dc.quantity) as card
                 FROM deck_cards inner_dc
                 JOIN cards inner_c ON inner_dc.card_id = inner_c.id
                 WHERE inner_dc.deck_id = d.id AND inner_dc.section = 'battlefield'
               ) as rc
             ) as battlefields,
              (
                SELECT json_agg(cl.item)
                FROM (
                  SELECT json_build_object(
                    'name', inner_c.name,
                    'energy_cost', inner_c.energy_cost,
                    'card_type', inner_c.card_type,
                    'element', inner_c.element,
                    'image_url', inner_c.image_url,
                    'quantity', inner_dc.quantity,
                    'section', inner_dc.section
                  ) as item
                  FROM deck_cards inner_dc
                  JOIN cards inner_c ON inner_dc.card_id = inner_c.id
                  WHERE inner_dc.deck_id = d.id AND inner_dc.section NOT IN ('rune', 'battlefield')
                  ORDER BY 
                    CASE LOWER(inner_c.card_type)
                      WHEN 'unit' THEN 1
                      WHEN 'spell' THEN 2
                      WHEN 'gear' THEN 3
                      ELSE 4
                    END,
                    COALESCE(inner_c.energy_cost, 99) ASC,
                    inner_c.name ASC
                ) cl
              ) as card_list,
             (
               SELECT COALESCE(SUM(dc.quantity), 0)
               FROM deck_cards dc
               JOIN cards rc ON dc.card_id = rc.id
               WHERE dc.deck_id = d.id AND rc.card_type NOT ILIKE '%Rune%'
             ) as total_cards,
             (
               SELECT COALESCE(SUM(LEAST(dc.quantity, COALESCE(col.normal_count, 0) + COALESCE(col.foil_count, 0))), 0)
               FROM deck_cards dc
               JOIN cards rc ON dc.card_id = rc.id
               LEFT JOIN user_collection col ON dc.card_id = col.card_id AND col.user_id = d.user_id
               WHERE dc.deck_id = d.id AND rc.card_type NOT ILIKE '%Rune%'
             ) as owned_cards,
             (
               SELECT COALESCE(SUM(dc.quantity), 0)
               FROM deck_cards dc
               WHERE dc.deck_id = d.id AND dc.section IN ('main', 'champion')
             ) as main_total_cards,
             (
               SELECT COALESCE(SUM(LEAST(dc.quantity, COALESCE(col.normal_count, 0) + COALESCE(col.foil_count, 0))), 0)
               FROM deck_cards dc
               LEFT JOIN user_collection col ON dc.card_id = col.card_id AND col.user_id = d.user_id
               WHERE dc.deck_id = d.id AND dc.section IN ('main', 'champion')
             ) as main_owned_cards,
             (
               SELECT COALESCE(SUM(dc.quantity), 0)
               FROM deck_cards dc
               WHERE dc.deck_id = d.id AND dc.section = 'sideboard'
             ) as sideboard_total_cards,
             (
               SELECT COALESCE(SUM(LEAST(dc.quantity, COALESCE(col.normal_count, 0) + COALESCE(col.foil_count, 0))), 0)
               FROM deck_cards dc
               LEFT JOIN user_collection col ON dc.card_id = col.card_id AND col.user_id = d.user_id
               WHERE dc.deck_id = d.id AND dc.section = 'sideboard'
             ) as sideboard_owned_cards
      FROM decks d 
      LEFT JOIN cards l ON d.legend_id = l.id
      LEFT JOIN cards c ON d.champion_id = c.id
      WHERE d.user_id = $1
      ORDER BY COALESCE(d.favorite, false) DESC, COALESCE(d.position, 0) ASC, d.created_at DESC
    `, [userId]);
      return result.rows;
    }, () => decksVersion(userId));
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/decks/:id
app.get('/api/decks/:id', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(404).json({ error: 'Deck not found' });
  }
  const userId = req.user.userId;
  try {
    const { id } = req.params;
    const payload = await cached(`deck:${userId}:${id}`, USER_DATA_TTL_MS, async () => {
      const deckRes = await pool.query('SELECT * FROM decks WHERE id = $1 AND user_id = $2', [id, userId]);
      if (deckRes.rows.length === 0) return null;

      const cardsRes = await pool.query(`
        SELECT dc.*, c.name, c.set_name, c.card_type, c.energy_cost, c.element, c.rarity, c.image_url, c.card_code 
        FROM deck_cards dc
        JOIN cards c ON dc.card_id = c.id
        WHERE dc.deck_id = $1
      `, [id]);

      return {
        ...deckRes.rows[0],
        cards: cardsRes.rows
      };
    }, () => decksVersion(userId));

    if (!payload) return res.status(404).json({ error: 'Deck not found' });
    res.json(payload);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/decks
app.post('/api/decks', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado. Inicia sesión para modificar mazos.' });
  }
  const userId = req.user.userId;
  const { id, name, description, legend_id, champion_id, cards } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    let deckId = id;
    if (deckId) {
      const upd = await client.query(
        'UPDATE decks SET name = $1, description = $2, legend_id = $3, champion_id = $4, updated_at = CURRENT_TIMESTAMP WHERE id = $5 AND user_id = $6 RETURNING id',
        [name, description || null, legend_id, champion_id, deckId, userId]
      );
      if (upd.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Deck not found or unauthorized' });
      }
      await client.query('DELETE FROM deck_cards WHERE deck_id = $1', [deckId]);
    } else {
      const insertRes = await client.query(
        'INSERT INTO decks (user_id, name, description, legend_id, champion_id) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [userId, name, description || null, legend_id, champion_id]
      );
      deckId = insertRes.rows[0].id;
    }

    if (Array.isArray(cards) && cards.length > 0) {
      await client.query(
        `INSERT INTO deck_cards (deck_id, card_id, section, quantity)
         SELECT $1::uuid, u.card_id, u.section, u.quantity
         FROM unnest($2::varchar[], $3::varchar[], $4::int[]) AS u(card_id, section, quantity)`,
        [
          deckId,
          cards.map(c => c.card_id),
          cards.map(c => c.section),
          cards.map(c => c.quantity)
        ]
      );
    }

    await client.query('COMMIT');
    invalidateDecks(userId);
    res.json({ success: true, id: deckId });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    client.release();
  }
});

// DELETE /api/decks/:id
app.delete('/api/decks/:id', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM decks WHERE id = $1 AND user_id = $2', [id, userId]);
    invalidateDecks(userId);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/decks/:id/favorite
app.post('/api/decks/:id/favorite', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  const { id } = req.params;
  const { favorite } = req.body;
  try {
    await pool.query('UPDATE decks SET favorite = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND user_id = $3', [favorite, id, userId]);
    invalidateDecks(userId);
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/decks/reorder
app.post('/api/decks/reorder', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  const { deckIds } = req.body;
  if (!deckIds || !Array.isArray(deckIds)) {
    return res.status(400).json({ error: 'deckIds array is required' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (let i = 0; i < deckIds.length; i++) {
      await client.query('UPDATE decks SET position = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND user_id = $3', [i, deckIds[i], userId]);
    }
    await client.query('COMMIT');
    invalidateDecks(userId);
    res.json({ success: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    client.release();
  }
});

// ============================================================================
// COMUNIDADES LOCALES Y RASTREADOR DE MERCADO
// ============================================================================

function slugifyCommunity(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || `comunidad-${Date.now()}`;
}

function generateInviteCode(name) {
  const prefix = slugifyCommunity(name).replace(/-/g, '').slice(0, 6).toUpperCase() || 'RB';
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `RB-${prefix}-${rand}`;
}

// GET /api/communities - Communities the current user belongs to
app.get('/api/communities', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.json([]);
  }
  const userId = req.user.userId;
  const viewerIsAdmin = isAdminUser(req.user);
  try {
    const result = await pool.query(`
      SELECT c.id, c.name, c.slug, c.description, c.city, c.invite_code, c.created_at,
             cm.role AS my_role, cm.joined_at,
             (SELECT count(*)::int
              FROM community_members m
              JOIN users mu ON mu.id = m.user_id
              WHERE m.community_id = c.id
                AND ($2::boolean OR LOWER(mu.username) <> 'pruebas')) AS member_count
      FROM communities c
      JOIN community_members cm ON cm.community_id = c.id
      WHERE cm.user_id = $1
      ORDER BY cm.joined_at ASC
    `, [userId, viewerIsAdmin]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching communities:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/communities - Create a new local community
app.post('/api/communities', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  const { name, city = '', description = '', invite_code } = req.body || {};
  const cleanName = String(name || '').trim();
  if (cleanName.length < 3) {
    return res.status(400).json({ error: 'El nombre de la comunidad debe tener al menos 3 caracteres.' });
  }

  const baseSlug = slugifyCommunity(cleanName);
  const slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
  const cleanInvite = String(invite_code || generateInviteCode(cleanName)).trim().toUpperCase();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const commRes = await client.query(
      `INSERT INTO communities (name, slug, description, city, invite_code, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [cleanName, slug, String(description || '').trim(), String(city || '').trim(), cleanInvite, userId]
    );
    const community = commRes.rows[0];
    await client.query(
      `INSERT INTO community_members (community_id, user_id, role) VALUES ($1, $2, 'owner')`,
      [community.id, userId]
    );
    await client.query('COMMIT');
    res.status(201).json({ ...community, my_role: 'owner', member_count: 1 });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Ese código de invitación ya existe. Elige otro.' });
    }
    console.error('Error creating community:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  } finally {
    client.release();
  }
});

// POST /api/communities/join - Join an existing community with an invite code
app.post('/api/communities/join', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  const cleanInvite = String(req.body?.invite_code || '').trim();
  if (!cleanInvite) {
    return res.status(400).json({ error: 'Introduce un código de invitación.' });
  }

  try {
    const commRes = await pool.query(
      'SELECT * FROM communities WHERE UPPER(invite_code) = UPPER($1) LIMIT 1',
      [cleanInvite]
    );
    if (commRes.rows.length === 0) {
      return res.status(404).json({ error: 'No existe ninguna comunidad con ese código.' });
    }
    const community = commRes.rows[0];
    await pool.query(
      `INSERT INTO community_members (community_id, user_id, role)
       VALUES ($1, $2, 'member')
       ON CONFLICT (community_id, user_id) DO NOTHING`,
      [community.id, userId]
    );
    invalidateMarketCache();
    res.json({ success: true, community });
  } catch (err) {
    console.error('Error joining community:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// POST /api/communities/join-coruna - Quick-join Riftbound A Coruña community
app.post('/api/communities/join-coruna', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  try {
    const commRes = await pool.query(
      `SELECT * FROM communities
       WHERE slug = 'riftbound-a-coruna' OR LOWER(name) = LOWER('Riftbound A Coruña')
       LIMIT 1`
    );
    if (commRes.rows.length === 0) {
      return res.status(404).json({ error: 'No se encontró la comunidad Riftbound A Coruña.' });
    }
    const community = commRes.rows[0];
    await pool.query(
      `INSERT INTO community_members (community_id, user_id, role)
       VALUES ($1, $2, 'member')
       ON CONFLICT (community_id, user_id) DO NOTHING`,
      [community.id, userId]
    );
    invalidateMarketCache();
    res.json({ success: true, community });
  } catch (err) {
    console.error('Error quick-joining Riftbound A Coruña:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// DELETE /api/communities/:id/leave - Leave a community
app.delete('/api/communities/:id/leave', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Acción no permitida en modo invitado' });
  }
  const userId = req.user.userId;
  const { id } = req.params;
  try {
    await pool.query(
      'DELETE FROM community_members WHERE community_id = $1 AND user_id = $2',
      [id, userId]
    );
    invalidateMarketCache();
    res.json({ success: true });
  } catch (err) {
    console.error('Error leaving community:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Helper: peers who share at least one community with `userId` (optionally filtered by `communityId`)
async function getSharedCommunityPeers(userId, communityId = null, viewerIsAdmin = false) {
  const r = await pool.query(`
    SELECT u.id, u.username, u.display_name, u.discord_handle, u.contact_notes, u.is_public,
           u.auto_sell_surplus, u.keep_foil_priority, u.avatar_url,
           array_agg(DISTINCT c.name) AS shared_communities
    FROM community_members cm1
    JOIN community_members cm2 ON cm1.community_id = cm2.community_id
    JOIN communities c ON c.id = cm1.community_id
    JOIN users u ON u.id = cm2.user_id
    WHERE cm1.user_id = $1
      AND cm2.user_id <> $1
      AND ($2::uuid IS NULL OR cm1.community_id = $2::uuid)
      AND ($3::boolean OR LOWER(u.username) <> 'pruebas')
    GROUP BY u.id, u.username, u.display_name, u.discord_handle, u.contact_notes, u.is_public, u.auto_sell_surplus, u.keep_foil_priority, u.avatar_url
    ORDER BY u.display_name ASC
  `, [userId, communityId || null, Boolean(viewerIsAdmin)]);
  return r.rows;
}

// GET /api/market/members - Directory of members in shared communities
app.get('/api/market/members', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.json([]);
  }
  const userId = req.user.userId;
  const communityId = req.query.communityId || null;
  const forceCheck = req.query.refresh === '1';
  const viewerIsAdmin = isAdminUser(req.user);
  try {
    const membersPayload = await cached(
      `market:members:${userId}:${communityId || 'all'}:${viewerIsAdmin ? 'admin' : 'user'}`,
      MARKET_TTL_MS,
      async () => {
        const peers = await getSharedCommunityPeers(userId, communityId, viewerIsAdmin);
        if (peers.length === 0) return [];

        const peerIds = peers.map(p => p.id);
        const [wishCounts, peerCols, peerManuals] = await Promise.all([
          pool.query(
            'SELECT user_id, count(*)::int AS cnt FROM user_wishlist WHERE user_id = ANY($1::uuid[]) GROUP BY user_id',
            [peerIds]
          ),
          pool.query(
            `SELECT uc.user_id, c.id, c.rarity, c.card_type, c.set_name, uc.normal_count, uc.foil_count
             FROM user_collection uc
             JOIN cards c ON c.id = uc.card_id
             WHERE uc.user_id = ANY($1::uuid[]) AND (uc.normal_count > 0 OR uc.foil_count > 0)`,
            [peerIds]
          ),
          pool.query(
            'SELECT user_id, card_id, on_sale, sale_total, featured FROM user_manual_sales WHERE user_id = ANY($1::uuid[])',
            [peerIds]
          )
        ]);

        const wishMap = Object.fromEntries(wishCounts.rows.map(r => [r.user_id, r.cnt]));
        const colsByUser = new Map();
        for (const r of peerCols.rows) {
          if (!colsByUser.has(r.user_id)) colsByUser.set(r.user_id, []);
          colsByUser.get(r.user_id).push(r);
        }
        const manualsByUser = new Map();
        for (const r of peerManuals.rows) {
          if (!manualsByUser.has(r.user_id)) manualsByUser.set(r.user_id, {});
          manualsByUser.get(r.user_id)[r.card_id] = {
            onSale: r.on_sale,
            saleTotal: r.sale_total,
            featured: Boolean(r.featured)
          };
        }

        return peers.map(p => {
          const { cardsOnSale } = computeUserSaleItems(
            colsByUser.get(p.id) || [],
            manualsByUser.get(p.id) || {},
            { autoSellSurplus: Boolean(p.auto_sell_surplus), keepFoilPriority: p.keep_foil_priority !== false }
          );
          return {
            id: p.id,
            username: p.username,
            displayName: p.display_name,
            discordHandle: p.discord_handle || '',
            contactNotes: p.contact_notes || '',
            isPublic: p.is_public,
            avatarUrl: p.avatar_url || '',
            sharedCommunities: p.shared_communities,
            wishlistCount: wishMap[p.id] || 0,
            saleCount: cardsOnSale.length
          };
        });
      },
      marketVersion,
      MARKET_VERSION_CHECK_MS,
      forceCheck
    );

    res.json(membersPayload);
  } catch (err) {
    console.error('Error fetching market members:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/market/card/:cardId - Who sells and who wants this card in my communities
app.get('/api/market/card/:cardId', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.status(403).json({ error: 'Inicia sesión para consultar el mercado local' });
  }
  const userId = req.user.userId;
  const { cardId } = req.params;
  const communityId = req.query.communityId || null;

  try {
    const cardRes = await pool.query('SELECT * FROM cards WHERE id = $1', [cardId]);
    if (cardRes.rows.length === 0) {
      return res.status(404).json({ error: 'Carta no encontrada' });
    }
    const card = cardRes.rows[0];

    const peers = await getSharedCommunityPeers(userId, communityId, isAdminUser(req.user));
    if (peers.length === 0) {
      return res.json({ card, sellers: [], buyers: [] });
    }

    const peerMap = new Map(peers.map(p => [p.id, p]));
    const peerIds = peers.map(p => p.id);

    const [colRes, manualRes, wishRes] = await Promise.all([
      pool.query(
        'SELECT user_id, normal_count, foil_count FROM user_collection WHERE user_id = ANY($1::uuid[]) AND card_id = $2 AND (normal_count > 0 OR foil_count > 0)',
        [peerIds, cardId]
      ),
      pool.query(
        'SELECT user_id, on_sale, sale_total, featured FROM user_manual_sales WHERE user_id = ANY($1::uuid[]) AND card_id = $2',
        [peerIds, cardId]
      ),
      pool.query(
        'SELECT user_id, quantity, notes, created_at FROM user_wishlist WHERE user_id = ANY($1::uuid[]) AND card_id = $2',
        [peerIds, cardId]
      )
    ]);

    const manualByUser = new Map(manualRes.rows.map(r => [r.user_id, { onSale: r.on_sale, saleTotal: r.sale_total, featured: Boolean(r.featured) }]));

    const sellers = [];
    for (const row of colRes.rows) {
      const peer = peerMap.get(row.user_id);
      if (!peer) continue;
      const manual = manualByUser.get(row.user_id);
      const { cardsOnSale } = computeUserSaleItems(
        [{ ...card, normal_count: row.normal_count, foil_count: row.foil_count }],
        manual ? { [card.id]: manual } : {},
        { autoSellSurplus: Boolean(peer.auto_sell_surplus), keepFoilPriority: peer.keep_foil_priority !== false }
      );
      if (cardsOnSale.length > 0) {
        const item = cardsOnSale[0];
        sellers.push({
          userId: peer.id,
          username: peer.username,
          displayName: peer.display_name,
          discordHandle: peer.discord_handle || '',
          contactNotes: peer.contact_notes || '',
          sharedCommunities: peer.shared_communities,
          saleTotal: item.saleTotal,
          saleNormal: item.saleNormal,
          saleFoil: item.saleFoil,
          isAuto: item.isAuto,
          featured: item.featured
        });
      }
    }

    const buyers = wishRes.rows
      .map(w => {
        const peer = peerMap.get(w.user_id);
        if (!peer) return null;
        return {
          userId: peer.id,
          username: peer.username,
          displayName: peer.display_name,
          discordHandle: peer.discord_handle || '',
          contactNotes: peer.contact_notes || '',
          sharedCommunities: peer.shared_communities,
          quantity: w.quantity || 1,
          notes: w.notes || '',
          desiredAt: w.created_at
        };
      })
      .filter(Boolean);

    res.json({ card, sellers, buyers });
  } catch (err) {
    console.error('Error fetching market card info:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// GET /api/market/matches - Automatic cross-matches between my wishlist/sales and community peers
app.get('/api/market/matches', async (req, res) => {
  if (req.user && req.user.role === 'guest') {
    return res.json({ toBuy: [], toSell: [] });
  }
  const userId = req.user.userId;
  const communityId = req.query.communityId || null;
  const forceCheck = req.query.refresh === '1';
  const viewerIsAdmin = isAdminUser(req.user);

  try {
    const matchesPayload = await cached(
      `market:matches:${userId}:${communityId || 'all'}:${viewerIsAdmin ? 'admin' : 'user'}`,
      MARKET_TTL_MS,
      async () => {
        const peers = await getSharedCommunityPeers(userId, communityId, viewerIsAdmin);
        if (peers.length === 0) {
          return { toBuy: [], toSell: [] };
        }
        const peerMap = new Map(peers.map(p => [p.id, p]));
        const peerIds = peers.map(p => p.id);

        // 1) TO BUY: Cards in MY wishlist that peers have on sale
        const myWishRes = await pool.query(`
          SELECT c.*, w.quantity AS wanted_qty, w.notes AS wanted_notes
          FROM user_wishlist w
          JOIN cards c ON c.id = w.card_id
          WHERE w.user_id = $1
        `, [userId]);

        const toBuy = [];
        if (myWishRes.rows.length > 0) {
          const wantedIds = myWishRes.rows.map(r => r.id);
          const [peerCols, peerManuals] = await Promise.all([
            pool.query(
              'SELECT user_id, card_id, normal_count, foil_count FROM user_collection WHERE user_id = ANY($1::uuid[]) AND card_id = ANY($2::varchar[]) AND (normal_count > 0 OR foil_count > 0)',
              [peerIds, wantedIds]
            ),
            pool.query(
              'SELECT user_id, card_id, on_sale, sale_total, featured FROM user_manual_sales WHERE user_id = ANY($1::uuid[]) AND card_id = ANY($2::varchar[])',
              [peerIds, wantedIds]
            )
          ]);

          const cardById = new Map(myWishRes.rows.map(r => [r.id, r]));
          const manualByUserCard = new Map(
            peerManuals.rows.map(r => [`${r.user_id}:${r.card_id}`, { onSale: r.on_sale, saleTotal: r.sale_total, featured: Boolean(r.featured) }])
          );

          for (const col of peerCols.rows) {
            const peer = peerMap.get(col.user_id);
            const card = cardById.get(col.card_id);
            if (!peer || !card) continue;
            const manual = manualByUserCard.get(`${col.user_id}:${col.card_id}`);
            const { cardsOnSale } = computeUserSaleItems(
              [{ ...card, normal_count: col.normal_count, foil_count: col.foil_count }],
              manual ? { [card.id]: manual } : {},
              { autoSellSurplus: Boolean(peer.auto_sell_surplus), keepFoilPriority: peer.keep_foil_priority !== false }
            );
            if (cardsOnSale.length > 0) {
              const item = cardsOnSale[0];
              toBuy.push({
                card,
                wantedQty: card.wanted_qty || 1,
                wantedNotes: card.wanted_notes || '',
                seller: {
                  userId: peer.id,
                  username: peer.username,
                  displayName: peer.display_name,
                  discordHandle: peer.discord_handle || '',
                  sharedCommunities: peer.shared_communities,
                  saleTotal: item.saleTotal,
                  saleNormal: item.saleNormal,
                  saleFoil: item.saleFoil,
                  isAuto: item.isAuto
                }
              });
            }
          }
        }

        // 2) TO SELL: Cards I have on sale that peers have in their wishlist
        const [myCols, myManuals, myPrefsRes] = await Promise.all([
          pool.query(`
            SELECT c.*, uc.normal_count, uc.foil_count
            FROM user_collection uc
            JOIN cards c ON c.id = uc.card_id
            WHERE uc.user_id = $1 AND (uc.normal_count > 0 OR uc.foil_count > 0)
          `, [userId]),
          pool.query(
            'SELECT card_id, on_sale, sale_total, featured FROM user_manual_sales WHERE user_id = $1',
            [userId]
          ),
          pool.query('SELECT auto_sell_surplus, keep_foil_priority FROM users WHERE id = $1', [userId])
        ]);

        const myManualMap = {};
        myManuals.rows.forEach(r => {
          myManualMap[r.card_id] = { onSale: r.on_sale, saleTotal: r.sale_total, featured: Boolean(r.featured) };
        });
        const myPrefs = myPrefsRes.rows[0] || {};
        const { cardsOnSale: mySaleItems } = computeUserSaleItems(myCols.rows, myManualMap, {
          autoSellSurplus: Boolean(myPrefs.auto_sell_surplus),
          keepFoilPriority: myPrefs.keep_foil_priority !== false
        });

        const toSell = [];
        if (mySaleItems.length > 0) {
          const mySaleIds = mySaleItems.map(i => i.id);
          const mySaleById = new Map(mySaleItems.map(i => [i.id, i]));
          const peerWishRes = await pool.query(
            'SELECT user_id, card_id, quantity, notes FROM user_wishlist WHERE user_id = ANY($1::uuid[]) AND card_id = ANY($2::varchar[])',
            [peerIds, mySaleIds]
          );

          for (const w of peerWishRes.rows) {
            const peer = peerMap.get(w.user_id);
            const saleItem = mySaleById.get(w.card_id);
            if (!peer || !saleItem) continue;
            toSell.push({
              card: saleItem,
              mySaleTotal: saleItem.saleTotal,
              buyer: {
                userId: peer.id,
                username: peer.username,
                displayName: peer.display_name,
                discordHandle: peer.discord_handle || '',
                sharedCommunities: peer.shared_communities,
                wantedQty: w.quantity || 1,
                notes: w.notes || ''
              }
            });
          }
        }

        return { toBuy, toSell };
      },
      marketVersion,
      MARKET_VERSION_CHECK_MS,
      forceCheck
    );

    res.json(matchesPayload);
  } catch (err) {
    console.error('Error computing market matches:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Centralized Express error handler
app.use((err, req, res, next) => {
  if (err && err.message === 'Bloqueado por política CORS') {
    return res.status(403).json({ error: 'Acceso denegado por política CORS' });
  }
  console.error('Unhandled Server Error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

export default app;

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT} (0.0.0.0)`);
  });
}
