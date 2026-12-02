const express = require('express');
const cors = require('cors');
require('dotenv').config();

if (!process.env.JWT_SECRET) {
    throw new Error('환경변수 JWT_SECRET이 필요합니다. server/.env를 확인하세요 (.env.example 참고).');
}

const { getPool, isUsingMSSQL } = require('./db');
const authRoutes = require('./routes/auth');
const itemsRoutes = require('./routes/items');
const ordersRoutes = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 5000;

// 미들웨어
app.use(cors());
app.use(express.json());

// API 라우터 등록
app.use('/api/auth', authRoutes);
app.use('/api/items', itemsRoutes);
app.use('/api/orders', ordersRoutes);

// 헬스체크 및 시스템 상태 API
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date(),
        dbSource: isUsingMSSQL() ? 'MS-SQL (127.0.0.1:1433/DBH1)' : 'In-Memory (Mock Mode)'
    });
});

// 루트 라우트
app.get('/', (req, res) => {
    res.send(`
        <h1>🚀 인터넷 주문 시스템 API 서버 (Express + MS-SQL)</h1>
        <p>상태: 정상 실행 중</p>
        <p>DB 모드: <strong>${isUsingMSSQL() ? 'MS-SQL DBH1' : '인메모리 모드 (MS-SQL 연결 대기 중)'}</strong></p>
        <ul>
            <li>POST /api/auth/login : 거래처 로그인 (JWT 발급)</li>
            <li>GET /api/auth/demo-accounts : 테스트 계정 목록</li>
            <li>GET /api/items : 상품 목록 조회</li>
            <li>POST /api/orders : 주문 등록 (마스터 + 상세)</li>
            <li>GET /api/orders : 주문 목록 조회</li>
            <li>GET /api/orders/:ordNo : 주문 상세 조회</li>
            <li>PUT /api/orders/:ordNo : 주문 수정 (수량 수정)</li>
            <li>DELETE /api/orders/:ordNo : 주문 취소/삭제</li>
        </ul>
    `);
});

// 서버 실행
app.listen(PORT, async () => {
    console.log(`=======================================================`);
    console.log(`🚀 [Server] Express 주문 서버가 포트 ${PORT}에서 실행 중입니다.`);
    console.log(`🌐 API 엔드포인트: http://localhost:${PORT}`);
    console.log(`=======================================================`);

    // DB 연결 시도
    await getPool();
});
