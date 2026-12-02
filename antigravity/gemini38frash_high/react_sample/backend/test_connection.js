const sql = require('mssql');
require('dotenv').config();

const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    enableArithAbort: true,
    connectTimeout: 5000
  }
};

async function testConnection() {
  console.log(`📡 MS-SQL 접속 시도 중... [${config.server}:${config.port}, DB: ${config.database}, ID: ${config.user}]`);
  try {
    const pool = await sql.connect(config);
    console.log('✅ MS-SQL 데이터베이스 연결 성공!');
    
    // 테이블 존재 여부 및 데이터 카운트 조회
    const checkQuery = `
      SELECT 
        (SELECT COUNT(*) FROM dbo.TB_ORD) AS ORD_CNT,
        (SELECT COUNT(*) FROM dbo.TB_CUST) AS CUST_CNT,
        (SELECT COUNT(*) FROM dbo.TB_ORD_DTL) AS ORD_DTL_CNT;
    `;
    const countResult = await pool.request().query(checkQuery);
    console.log('📊 테이블 데이터 현황:', countResult.recordset[0]);

    // 주문 내역 조인 쿼리 테스트 (상위 3건)
    const sampleQuery = `
      SELECT TOP 3
          O.ORD_NO            AS [주문번호],
          O.ORD_DT            AS [주문일자],
          C.CUST_NM           AS [주문고객/거래처],
          O.ORD_STATUS        AS [주문상태],
          D.ORD_SEQ           AS [순번],
          D.ITEM_CD           AS [상품코드],
          D.ITEM_NM           AS [상품명],
          D.SALE_PRICE        AS [단가],
          D.ORD_QTY           AS [수량],
          D.ORD_AMT           AS [상세합계금액],
          O.PAY_AMT           AS [총결제금액]
      FROM dbo.TB_ORD O
      INNER JOIN dbo.TB_CUST C ON O.CUST_ID = C.CUST_ID
      INNER JOIN dbo.TB_ORD_DTL D ON O.ORD_NO = D.ORD_NO
      ORDER BY O.ORD_NO DESC, D.ORD_SEQ ASC;
    `;
    const sampleResult = await pool.request().query(sampleQuery);
    console.log(`📋 조인 쿼리 테스트 결과 (${sampleResult.recordset.length}건):`);
    console.log(JSON.stringify(sampleResult.recordset, null, 2));

    await pool.close();
    process.exit(0);
  } catch (err) {
    console.error('❌ 접속 또는 쿼리 실패:', err.message);
    process.exit(1);
  }
}

testConnection();
