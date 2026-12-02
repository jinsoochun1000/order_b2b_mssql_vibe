const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { executeOrderQuery, ORDER_LIST_QUERY } = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// 주문 내역 조회 API
app.get('/api/orders', async (req, res) => {
  try {
    const result = await executeOrderQuery();
    res.json(result);
  } catch (error) {
    console.error('API Error /api/orders:', error);
    res.status(500).json({
      success: false,
      message: '주문 목록 조회 중 오류가 발생했습니다.',
      error: error.message
    });
  }
});

// 사용된 SQL 쿼리문 조회 API
app.get('/api/query-info', (req, res) => {
  res.json({
    query: ORDER_LIST_QUERY.trim()
  });
});

// 헬스체크 API
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString()
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Express 서버가 http://localhost:${PORT} 포트에서 시작되었습니다.`);
  console.log(`👉 주문 조회 엔드포인트: http://localhost:${PORT}/api/orders`);
});
