const sql = require('mssql');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

for (const key of ['DB_PASSWORD', 'JWT_SECRET']) {
  if (!process.env[key]) {
    throw new Error(`환경변수 ${key}가 필요합니다. server/.env를 확인하세요 (.env.example 참고).`);
  }
}

const config = {
  user: process.env.DB_USER || 'USERH1',
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER || '127.0.0.1',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  database: process.env.DB_NAME || 'DBH1',
  options: {
    encrypt: false,
    trustServerCertificate: true,
    enableArithAbort: true
  },
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

let poolPromise = null;

function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config)
      .connect()
      .then(pool => {
        console.log(`[DB] Connected to MS-SQL Server successfully (${config.server}:${config.port}/${config.database})`);
        return pool;
      })
      .catch(err => {
        console.error('[DB] Database Connection Failed:', err.message);
        poolPromise = null;
        throw err;
      });
  }
  return poolPromise;
}

module.exports = {
  sql,
  getPool
};
