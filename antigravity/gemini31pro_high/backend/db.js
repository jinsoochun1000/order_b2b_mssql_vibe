const sql = require('mssql');
require('dotenv').config();

if (!process.env.DB_PASSWORD) {
    throw new Error('환경변수 DB_PASSWORD가 필요합니다. backend/.env를 확인하세요 (.env.example 참고).');
}

const config = {
    user: process.env.DB_USER || 'USERH1',
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || '127.0.0.1',
    database: process.env.DB_DATABASE || 'DBH1',
    options: {
        encrypt: false, // For local dev
        trustServerCertificate: true // Trust self-signed certs
    }
};

const poolPromise = new sql.ConnectionPool(config)
    .connect()
    .then(pool => {
        console.log('Connected to MSSQL');
        return pool;
    })
    .catch(err => console.log('Database Connection Failed! Bad Config: ', err));

module.exports = {
    sql, poolPromise
};
