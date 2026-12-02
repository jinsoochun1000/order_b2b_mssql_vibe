const sql = require('mssql');
require('dotenv').config();

const config = {
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD || '',
  server: process.env.DB_SERVER || 'localhost',
  database: process.env.DB_DATABASE || 'INTERNET_ORDER',
  port: parseInt(process.env.DB_PORT, 10) || 1433,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    enableArithAbort: true,
    connectTimeout: 5000,
    requestTimeout: 10000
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
        console.log('✅ MS-SQL 데이터베이스에 성공적으로 연결되었습니다.');
        return pool;
      })
      .catch(err => {
        console.error('❌ MS-SQL 연결 실패:', err.message);
        poolPromise = null; // 재시도를 위해 초기화
        throw err;
      });
  }
  return poolPromise;
}

// 샘플 목업 데이터 (DB 미연결 또는 테스트용)
const MOCK_ORDERS = [
  {
    주문번호: "ORD-20260927-0001",
    주문일자: "2026-09-27 14:20:30",
    "주문고객/거래처": "홍길동 (개인고객)",
    주문상태: "배송완료",
    순번: 1,
    상품코드: "PRD-ELC-001",
    상품명: "무선 노이즈캔슬링 헤드폰 Pro",
    단가: 289000,
    수량: 1,
    상세합계금액: 289000,
    총결제금액: 348000
  },
  {
    주문번호: "ORD-20260927-0001",
    주문일자: "2026-09-27 14:20:30",
    "주문고객/거래처": "홍길동 (개인고객)",
    주문상태: "배송완료",
    순번: 2,
    상품코드: "PRD-ACC-015",
    상품명: "고속 무선 충전 거치대",
    단가: 59000,
    수량: 1,
    상세합계금액: 59000,
    총결제금액: 348000
  },
  {
    주문번호: "ORD-20260927-0002",
    주문일자: "2026-09-27 15:45:10",
    "주문고객/거래처": "(주)알파솔루션",
    주문상태: "배송중",
    순번: 1,
    상품코드: "PRD-MON-027",
    상품명: "4K UHD 27인치 전문가용 모니터",
    단가: 540000,
    수량: 3,
    상세합계금액: 1620000,
    총결제금액: 1620000
  },
  {
    주문번호: "ORD-20260926-0009",
    주문일자: "2026-09-26 18:02:44",
    "주문고객/거래처": "이영희 (개인고객)",
    주문상태: "결제완료",
    순번: 1,
    상품코드: "PRD-KEY-108",
    상품명: "인체공학 기계식 키보드 (적축)",
    단가: 145000,
    수량: 1,
    상세합계금액: 145000,
    총결제금액: 175000
  },
  {
    주문번호: "ORD-20260926-0009",
    주문일자: "2026-09-26 18:02:44",
    "주문고객/거래처": "이영희 (개인고객)",
    주문상태: "결제완료",
    순번: 2,
    상품코드: "PRD-MOU-003",
    상품명: "무소음 무선 버티컬 마우스",
    단가: 30000,
    수량: 1,
    상세합계금액: 30000,
    총결제금액: 175000
  },
  {
    주문번호: "ORD-20260925-0014",
    주문일자: "2026-09-25 10:11:05",
    "주문고객/거래처": "테크노파크 협동조합",
    주문상태: "주문접수",
    순번: 1,
    상품코드: "PRD-DSK-002",
    상품명: "전동 높낮이 조절 모션데스크 1600",
    단가: 420000,
    수량: 2,
    상세합계금액: 840000,
    총결제금액: 840000
  }
];

// 요청된 SQL 쿼리문
const ORDER_LIST_QUERY = `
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

async function executeOrderQuery() {
  try {
    const pool = await getPool();
    const result = await pool.request().query(ORDER_LIST_QUERY);
    return {
      success: true,
      source: 'database',
      count: result.recordset.length,
      data: result.recordset
    };
  } catch (error) {
    if (process.env.FALLBACK_TO_MOCK === 'true') {
      console.warn('⚠️ MS-SQL 접속 불가로 인해 모의(Mock) 샘플 데이터로 대체 응답합니다.');
      return {
        success: true,
        source: 'mock_fallback',
        warning: `실제 DB 연결 실패 (${error.message}). 테스트용 목업 데이터를 표시합니다.`,
        count: MOCK_ORDERS.length,
        data: MOCK_ORDERS
      };
    }
    throw error;
  }
}

module.exports = {
  getPool,
  executeOrderQuery,
  ORDER_LIST_QUERY
};
