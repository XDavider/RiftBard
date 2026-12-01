import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carga backend/.env sin importar desde qué carpeta se ejecute el script
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const { default: pool } = await import('../db.js');

const TABLES_IN_ORDER = [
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

async function tableExists(tableName) {
  const res = await pool.query(
    `SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = $1
    ) AS exists`,
    [tableName]
  );
  return Boolean(res.rows[0]?.exists);
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('❌ Falta DATABASE_URL en backend/.env');
    process.exit(1);
  }

  const backupsDir = path.resolve(__dirname, '../backups');
  fs.mkdirSync(backupsDir, { recursive: true });

  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outArg = process.argv[2];
  const outPath = outArg
    ? path.resolve(process.cwd(), outArg)
    : path.join(backupsDir, `backup_${stamp}.json`);

  console.log('📦 Conectando a la base de datos para exportar backup...');
  const dump = {
    createdAt: now.toISOString(),
    tables: {}
  };

  try {
    for (const table of TABLES_IN_ORDER) {
      if (!(await tableExists(table))) continue;
      const { rows } = await pool.query(`SELECT * FROM public.${table}`);
      dump.tables[table] = rows;
      console.log(`   ✓ ${table}: ${rows.length} filas`);
    }

    fs.writeFileSync(outPath, JSON.stringify(dump, null, 2), 'utf8');
    console.log(`\n✅ Backup guardado correctamente en:\n   ${outPath}`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('❌ Error creando backup:', err.message);
  process.exit(1);
});
