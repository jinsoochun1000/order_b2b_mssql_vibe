import dotenv from 'dotenv';
import { createApp } from './app.js';
import { readOrders, closePool } from './db.js';

dotenv.config({ path: new URL('../.env', import.meta.url), quiet: true });
for (const key of ['DB_NAME', 'DB_USER', 'DB_PASSWORD']) {
  if (!process.env[key]) throw new Error(`필수 환경변수가 없습니다: ${key}`);
}
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3001);
const server = createApp(readOrders).listen(port, host, () => {
  console.log(`주문 조회 서버: http://${host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    server.close(async () => {
      await closePool().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  });
}
