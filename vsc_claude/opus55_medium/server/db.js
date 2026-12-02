import sql from 'mssql';

const config = {
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: { encrypt: false, trustServerCertificate: true },
};

// 앱 전체에서 하나의 커넥션 풀을 공유
export const poolPromise = new sql.ConnectionPool(config).connect();
export { sql };
