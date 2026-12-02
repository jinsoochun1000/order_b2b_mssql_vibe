require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { getPool } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// 라우트 등록
app.use('/api/auth', require('./routes/auth'));
app.use('/api/items', require('./routes/items'));
app.use('/api/orders', require('./routes/orders'));

app.get('/api/health', (req, res) => res.json({ ok: true }));

// 404
app.use((req, res) => res.status(404).json({ message: 'Not Found' }));

// 공통 에러 핸들러 (라우트에서 next(err) 로 전달된 에러 처리)
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? '서버 오류가 발생했습니다.' : err.message });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`[server] http://localhost:${port}`);
  getPool().catch((err) => console.error('[db] connection failed:', err.message));
});
