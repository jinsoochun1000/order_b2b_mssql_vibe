require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { router: authRouter, verifyToken } = require('./auth');
const itemsRouter = require('./items');
const ordersRouter = require('./orders');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/items', verifyToken, itemsRouter);
app.use('/api/orders', verifyToken, ordersRouter);

// Express 5 는 async 핸들러의 예외를 이 에러 핸들러로 전달함
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : '서버 오류가 발생했습니다.' });
});

const port = process.env.PORT || 4100;
app.listen(port, (err) => {
  if (err) throw err; // 예: 포트 사용 중(EADDRINUSE)
  console.log(`API server: http://localhost:${port}`);
});
