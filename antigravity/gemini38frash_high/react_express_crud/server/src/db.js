const sql = require('mssql');
require('dotenv').config();

if (!process.env.DB_PASSWORD) {
    throw new Error('환경변수 DB_PASSWORD가 필요합니다. server/.env를 확인하세요 (.env.example 참고).');
}

const dbConfig = {
    server: process.env.DB_SERVER || '127.0.0.1',
    port: parseInt(process.env.DB_PORT || '1433', 10),
    database: process.env.DB_NAME || 'DBH1',
    user: process.env.DB_USER || 'USERH1',
    password: process.env.DB_PASSWORD,
    options: {
        encrypt: false, // 로컬 환경 MS-SQL 개발용
        trustServerCertificate: true, // 자체 서명 인증서 신뢰
        enableArithAbort: true,
        connectTimeout: 5000,
        requestTimeout: 15000
    },
    pool: {
        max: 10,
        min: 0,
        idleTimeoutMillis: 30000
    }
};

let pool = null;
let isConnected = false;

// 인메모리 시뮬레이션 저장소 (MS-SQL 미구동 시 자동 폴백)
const mockData = {
    TB_CUST: [
        { CUST_CD: 'CUST001', CUST_NM: '(주)한국글로벌마켓', BIZ_NO: '123-45-67890', REP_NM: '홍길동', TEL_NO: '02-555-1234', ADDR: '서울시 강남구 테헤란로 152', USE_YN: 'Y' },
        { CUST_CD: 'CUST002', CUST_NM: '(주)미래상사', BIZ_NO: '234-56-78901', REP_NM: '김철수', TEL_NO: '031-777-5678', ADDR: '경기도 성남시 분당구 판교역로 235', USE_YN: 'Y' },
        { CUST_CD: 'CUST003', CUST_NM: '드림오피스 물류센터', BIZ_NO: '345-67-89012', REP_NM: '이영희', TEL_NO: '051-888-9900', ADDR: '부산시 해운대구 센텀중앙로 48', USE_YN: 'Y' }
    ],
    TB_CUST_AUTH: [
        { USER_ID: 'order_user1', CUST_CD: 'CUST001', USER_PW: '1234', USER_NM: '홍길동 과장', USE_YN: 'Y' },
        { USER_ID: 'order_user2', CUST_CD: 'CUST002', USER_PW: '1234', USER_NM: '김철수 대리', USE_YN: 'Y' },
        { USER_ID: 'order_user3', CUST_CD: 'CUST003', USER_PW: '1234', USER_NM: '이영희 팀장', USE_YN: 'Y' }
    ],
    TB_ITEM: [
        { ITEM_CD: 'ITEM-A01', ITEM_NM: '프리미엄 4K UHD 모니터 32인치', CATEGORY: '전자기기', UNIT: 'EA', PRICE: 450000, STOCK_QTY: 50, IMG_URL: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=500&auto=format&fit=crop', USE_YN: 'Y' },
        { ITEM_CD: 'ITEM-A02', ITEM_NM: '무선 기계식 저소음 적축 키보드', CATEGORY: '사무기기', UNIT: 'EA', PRICE: 128000, STOCK_QTY: 120, IMG_URL: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=500&auto=format&fit=crop', USE_YN: 'Y' },
        { ITEM_CD: 'ITEM-A03', ITEM_NM: '인체공학 무선 버티컬 마우스', CATEGORY: '사무기기', UNIT: 'EA', PRICE: 65000, STOCK_QTY: 85, IMG_URL: 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=500&auto=format&fit=crop', USE_YN: 'Y' },
        { ITEM_CD: 'ITEM-B01', ITEM_NM: '초경량 마그네틱 노트북 거치대', CATEGORY: '사무용품', UNIT: 'EA', PRICE: 35000, STOCK_QTY: 200, IMG_URL: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=500&auto=format&fit=crop', USE_YN: 'Y' },
        { ITEM_CD: 'ITEM-B02', ITEM_NM: '친환경 복사용지 A4 80g (1BOX/2500매)', CATEGORY: '문구용품', UNIT: 'BOX', PRICE: 28000, STOCK_QTY: 350, IMG_URL: 'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=500&auto=format&fit=crop', USE_YN: 'Y' },
        { ITEM_CD: 'ITEM-C01', ITEM_NM: '네스프레소 호환 커피캡슐 (100캡슐)', CATEGORY: '다과/음료', UNIT: 'BOX', PRICE: 54000, STOCK_QTY: 95, IMG_URL: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=500&auto=format&fit=crop', USE_YN: 'Y' },
        { ITEM_CD: 'ITEM-C02', ITEM_NM: '유기농 제주 녹차 티백 세트 (50입)', CATEGORY: '다과/음료', UNIT: 'SET', PRICE: 22000, STOCK_QTY: 140, IMG_URL: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop', USE_YN: 'Y' },
        { ITEM_CD: 'ITEM-D01', ITEM_NM: '스마트 고속 충전 멀티탭 6구 3M', CATEGORY: '생활가전', UNIT: 'EA', PRICE: 32000, STOCK_QTY: 180, IMG_URL: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&auto=format&fit=crop', USE_YN: 'Y' }
    ],
    TB_ORD: [
        {
            ORD_NO: 'ORD20260927-001',
            ORD_DT: '20260927',
            CUST_CD: 'CUST001',
            ORD_STATUS: 'ORDERED',
            TOTAL_QTY: 3,
            TOTAL_AMT: 643000,
            REMARK: '긴급배송 부탁드립니다.',
            REG_ID: 'order_user1',
            REG_DT: new Date(),
            UPD_DT: new Date()
        }
    ],
    TB_ORD_DTL: [
        { ORD_NO: 'ORD20260927-001', ORD_SEQ: 1, ITEM_CD: 'ITEM-A01', ITEM_NM: '프리미엄 4K UHD 모니터 32인치', UNIT_PRICE: 450000, ORD_QTY: 1, ORD_AMT: 450000 },
        { ORD_NO: 'ORD20260927-001', ORD_SEQ: 2, ITEM_CD: 'ITEM-A02', ITEM_NM: '무선 기계식 저소음 적축 키보드', UNIT_PRICE: 128000, ORD_QTY: 1, ORD_AMT: 128000 },
        { ORD_NO: 'ORD20260927-001', ORD_SEQ: 3, ITEM_CD: 'ITEM-A03', ITEM_NM: '인체공학 무선 버티컬 마우스', UNIT_PRICE: 65000, ORD_QTY: 1, ORD_AMT: 65000 }
    ]
};

async function getPool() {
    if (pool && isConnected) return pool;
    try {
        console.log(`[DB] MS-SQL 연결 시도 중 (${dbConfig.server}:${dbConfig.port}, DB: ${dbConfig.database})...`);
        pool = await sql.connect(dbConfig);
        isConnected = true;
        console.log(`[DB] MS-SQL (${dbConfig.server}:${dbConfig.port}/${dbConfig.database}) 연결 성공!`);
        return pool;
    } catch (err) {
        isConnected = false;
        console.warn(`[DB 주의] MS-SQL 서버에 연결할 수 없습니다 (${err.message}).`);
        console.warn(`[DB 안내] 학습 편의를 위해 인메모리(Memory Store) 모드로 자동 실행됩니다.`);
        return null;
    }
}

module.exports = {
    sql,
    dbConfig,
    getPool,
    isUsingMSSQL: () => isConnected,
    mockData
};
