import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { getPool, ORDER_LIST_QUERY } from './db.js';

dotenv.config();

const app = express();
const port = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/orders', async (_req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(ORDER_LIST_QUERY);
    res.json({ rows: result.recordset });
  } catch (error) {
    console.error('주문 조회 실패:', error);
    res.status(500).json({
      message: '주문 내역을 조회하지 못했습니다.',
      detail: error.message,
    });
  }
});

app.listen(port, () => {
  console.log(`API http://127.0.0.1:${port}`);
});
