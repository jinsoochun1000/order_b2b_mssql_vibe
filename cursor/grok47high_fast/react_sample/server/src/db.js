import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config();

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`환경 변수 ${name} 가 없습니다. server/.env 를 확인하세요.`);
  }
  return value;
}

const config = {
  server: required('DB_SERVER'),
  port: Number(process.env.DB_PORT || 1433),
  database: required('DB_DATABASE'),
  user: required('DB_USER'),
  password: required('DB_PASSWORD'),
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    enableArithAbort: true,
  },
  connectionTimeout: 15000,
  requestTimeout: 30000,
};

let poolPromise;

export function getPool() {
  if (!poolPromise) {
    poolPromise = sql.connect(config).catch((error) => {
      poolPromise = undefined;
      throw error;
    });
  }
  return poolPromise;
}

export const ORDER_LIST_QUERY = `
SELECT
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
INNER JOIN dbo.TB_CUST C
    ON O.CUST_ID = C.CUST_ID
INNER JOIN dbo.TB_ORD_DTL D
    ON O.ORD_NO = D.ORD_NO
ORDER BY O.ORD_NO DESC, D.ORD_SEQ ASC;
`;
