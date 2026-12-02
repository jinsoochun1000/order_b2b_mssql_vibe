import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRouter from './routes/auth.js';
import itemsRouter from './routes/items.js';
import ordersRouter from './routes/orders.js';
import { authRequired } from './middleware/auth.js';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRouter);                       // 로그인 (인증 불필요)
app.use('/api/items', authRequired, itemsRouter);       // 상품 목록
app.use('/api/orders', authRequired, ordersRouter);     // 주문 CRUD

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: '서버 오류가 발생했습니다.' });
});

const port = process.env.PORT || 3001;
app.listen(port, () => console.log(`API server listening on http://localhost:${port}`));
