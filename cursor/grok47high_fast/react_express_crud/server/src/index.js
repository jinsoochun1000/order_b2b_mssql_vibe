const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const { getPool } = require('./db');
const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');
const orderRoutes = require('./routes/orders');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/orders', orderRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  return res.status(500).json({ message: '서버 오류가 발생했습니다.' });
});

async function main() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET이 필요합니다.');
  if (!process.env.DB_NAME || !process.env.DB_USER) throw new Error('DB 접속 정보가 필요합니다.');
  await getPool();
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () => {
    console.log(`API http://localhost:${port}`);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
