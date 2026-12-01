import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carga backend/.env sin importar desde qué carpeta se ejecute el script
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { default: pool } = await import('../db.js');

const INSERT_ORDER = [
  'cards',
  'users',
  'communities',
  'community_members',
  'user_collection',
  'user_manual_sales',
  'user_wishlist',
  'decks',
  'deck_cards'
];

function findLatestBackup(backupsDir) {
  if (!fs.existsSync(backupsDir)) return null;
  const files = fs
    .readdirSync(backupsDir)
    .filter((f) => f.startsWith('backup_') && f.endsWith('.json'))
    .map((f) => {
      const fullPath = path.join(backupsDir, f);
      return { fullPath, mtime: fs.statSync(fullPath).mtimeMs };
    })
    .sort((a, b) => b.mtime - a.mtime);
  return files.length > 0 ? files[0].fullPath : null;
}

async function ensureBaseSchema(client) {
  const schemaPath = path.resolve(__dirname, '../schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  // Ejecutar schema.sql primero (sin la línea de RLS de user_wishlist, que aún no existe)
  const baseSchemaWithoutWishlistRls = schemaSql.replace(
    /ALTER\s+TABLE\s+user_wishlist\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY\s*;/i,
    ''
  );
  await client.query(baseSchemaWithoutWishlistRls);

  // Ahora que `cards` ya existe, crear `user_wishlist` y activar su RLS
  await client.query(`
    CREATE TABLE IF NOT EXISTS user_wishlist (
      card_id VARCHAR(255) PRIMARY KEY REFERENCES cards(id) ON UPDATE CASCADE ON DELETE CASCADE,
      quantity INTEGER DEFAULT 1,
      notes TEXT DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
    ALTER TABLE user_wishlist ENABLE ROW LEVEL SECURITY;
  `);
}

async function insertRows(client, table, rows) {
  if (!rows || rows.length === 0) return;

  const columns = Object.keys(rows[0]);
  const colList = columns.map((c) => `"${c}"`).join(', ');
  const batchSize = 250;

  for (let i = 0; i < rows.length; i += batchSize) {
    const chunk = rows.slice(i, i + batchSize);
    const values = [];
    const placeholders = chunk.map((row, rowIdx) => {
      const rowPlaceholders = columns.map((col, colIdx) => {
        values.push(row[col]);
        return `$${rowIdx * columns.length + colIdx + 1}`;
      });
      return `(${rowPlaceholders.join(', ')})`;
    });

    await client.query(
      `INSERT INTO public."${table}" (${colList}) VALUES ${placeholders.join(', ')}`,
      values
    );
  }
}

async function main() {
  const dbUrl = process.env.DATABASE_URL || '';
  if (!dbUrl) {
    console.error('❌ Falta DATABASE_URL en backend/.env');
    process.exit(1);
  }

  const forceRemote = process.argv.includes('--force-remote');
  const isLocal = /localhost|127\.0\.0\.1/i.test(dbUrl);
  if (!isLocal && !forceRemote) {
    console.error(
      '🛑 SEGURIDAD: DATABASE_URL no apunta a localhost/127.0.0.1.\n' +
      '   Cambia DATABASE_URL en backend/.env a tu Postgres local antes de restaurar,\n' +
      '   o pasa --force-remote si realmente quieres sobrescribir la base remota.'
    );
    process.exit(1);
  }

  const fileArg = process.argv.slice(2).find((a) => !a.startsWith('--'));
  const backupsDir = path.resolve(__dirname, '../backups');
  const backupPath = fileArg
    ? path.resolve(process.cwd(), fileArg)
    : findLatestBackup(backupsDir);

  if (!backupPath || !fs.existsSync(backupPath)) {
    console.error('❌ No se encontró ningún archivo de backup en backend/backups/.');
    process.exit(1);
  }

  const dump = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  const tables = dump.tables || {};

  console.log(`📥 Restaurando desde: ${backupPath}`);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await ensureBaseSchema(client);

    // Limpiar tablas existentes en orden inverso antes de insertar
    const existingTables = [];
    for (const table of [...INSERT_ORDER].reverse()) {
      const res = await client.query(
        `SELECT EXISTS (
          SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = $1
        ) AS exists`,
        [table]
      );
      if (res.rows[0]?.exists && Array.isArray(tables[table])) {
        existingTables.push(`public."${table}"`);
      }
    }

    if (existingTables.length > 0) {
      await client.query(`TRUNCATE TABLE ${existingTables.join(', ')} CASCADE`);
    }

    for (const table of INSERT_ORDER) {
      const rows = tables[table];
      if (!Array.isArray(rows) || rows.length === 0) continue;
      await insertRows(client, table, rows);
      console.log(`   ✓ ${table}: ${rows.length} filas restauradas`);
    }

    await client.query('COMMIT');
    console.log('\n✅ Restauración completada con éxito.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error restaurando backup (ROLLBACK aplicado):', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
