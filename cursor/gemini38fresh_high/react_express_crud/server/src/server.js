const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { getPool } = require('./config/db');
const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');
const orderRoutes = require('./routes/orders');

const app = express();
const PORT = process.env.PORT || 5000;

// 미들웨어 설정
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// 헬스체크 및 API 안내
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    message: '인터넷 주문 시스템 백엔드 API 정상 가동 중'
  });
});

// 라우트 등록
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/orders', orderRoutes);

// 404 핸들러
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `요청하신 경로 [${req.method}] ${req.originalUrl} 를 찾을 수 없습니다.`
  });
});

// 전역 에러 핸들러
app.use((err, req, res, next) => {
  console.error('[Global Error]', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || '서버 오류가 발생했습니다.'
  });
});

// 서버 실행 및 DB 연결 초기화
async function startServer() {
  try {
    // DB 연결 테스트
    await getPool();
    app.listen(PORT, () => {
      console.log(`===============================================`);
      console.log(`🚀 인터넷 주문 시스템 Express 서버 시작`);
      console.log(`📡 포트: http://localhost:${PORT}`);
      console.log(`🔑 인증 API: /api/auth/login, /api/auth/me`);
      console.log(`📦 상품 API: /api/items`);
      console.log(`🛒 주문 API: /api/orders (CRUD 지원)`);
      console.log(`===============================================`);
    });
  } catch (err) {
    console.error('서버 기동 실패:', err);
    process.exit(1);
  }
}

startServer();
