import sql from 'mssql';
import { readFileSync } from 'node:fs';

const query = readFileSync(new URL('./orders.sql', import.meta.url), 'utf8');
let poolPromise;

function getPool() {
  if (!poolPromise) {
    const pool = new sql.ConnectionPool({
      server: process.env.DB_SERVER || '127.0.0.1',
      port: Number(process.env.DB_PORT || 1433),
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      options: {
        encrypt: process.env.DB_ENCRYPT !== 'false',
        trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true',
        useUTC: true,
      },
      connectionTimeout: 10000,
      requestTimeout: 30000,
      pool: { max: 5, min: 0, idleTimeoutMillis: 30000 },
    });
    pool.on('error', (error) => console.error('DB pool error:', error.code));
    poolPromise = pool.connect().catch(async (error) => {
      poolPromise = undefined;
      await pool.close().catch(() => {});
      throw error;
    });
  }
  return poolPromise;
}

export async function readOrders() {
  const pool = await getPool();
  const result = await pool.request().query(query);
  return result.recordset;
}

export async function closePool() {
  if (poolPromise) {
    const pool = await poolPromise;
    await pool.close();
    poolPromise = undefined;
  }
}
