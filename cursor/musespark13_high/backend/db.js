// DB 연결 (mssql 커넥션풀 단일 공유)
const sql = require('mssql');
require('dotenv').config();

for (const key of ['DB_PASS', 'JWT_SECRET']) {
  if (!process.env[key]) {
    throw new Error(`환경변수 ${key}가 필요합니다. backend/.env를 확인하세요 (.env.example 참고).`);
  }
}

const config = {
  server: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 1433),
  database: process.env.DB_NAME || 'DBH1',
  user: process.env.DB_USER || 'USERH1',
  password: process.env.DB_PASS,
  options: { encrypt: false, trustServerCertificate: true },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
};

let pool = null;

async function getPool() {
  if (pool && pool.connected) return pool;
  pool = await sql.connect(config);
  return pool;
}

module.exports = { sql, getPool };
