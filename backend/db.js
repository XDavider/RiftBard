import pkg from 'pg';
const { Pool } = pkg;
import 'dotenv/config'; // Esto busca el archivo .env automáticamente en la carpeta donde se ejecuta el proceso

if (!process.env.DATABASE_URL) {
  console.warn('⚠️ [RiftBard] DATABASE_URL no está configurada en .env. Configura tus credenciales de Supabase o PostgreSQL.');
}

const isLocalDb =
  !process.env.DATABASE_URL ||
  /localhost|127\.0\.0\.1|sslmode=disable/i.test(process.env.DATABASE_URL);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX) || (process.env.VERCEL ? 2 : 5),
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
  ssl: isLocalDb
    ? false
    : {
        rejectUnauthorized: false // Permite conexiones seguras SSL con Supabase
      }
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle client:', err.message || err);
});

export default pool;