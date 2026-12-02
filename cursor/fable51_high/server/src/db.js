// MS-SQL 연결 풀 (mssql 패키지)
// - 앱 전체에서 하나의 커넥션 풀을 공유한다.
// - getPool()로 풀을 얻고 pool.request()로 쿼리를 실행한다.
const sql = require('mssql');

const config = {
  server: process.env.DB_SERVER,
  port: Number(process.env.DB_PORT || 1433),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: false,              // 로컬 개발용. 운영에서는 true 권장
    trustServerCertificate: true,
  },
  pool: { max: 10, min: 0, idleTimeoutMillis: 30000 },
};

let poolPromise;

function getPool() {
  if (!poolPromise) {
    poolPromise = new sql.ConnectionPool(config)
      .connect()
      .then((pool) => {
        console.log(`[db] connected to ${config.server}/${config.database}`);
        return pool;
      })
      .catch((err) => {
        poolPromise = undefined; // 실패 시 다음 요청에서 재시도
        throw err;
      });
  }
  return poolPromise;
}

module.exports = { sql, getPool };
