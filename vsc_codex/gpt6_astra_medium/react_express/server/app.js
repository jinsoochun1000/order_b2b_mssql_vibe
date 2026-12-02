import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function createApp(readOrders) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/orders', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const rows = await readOrders();
      res.json({ rows, count: rows.length, fetchedAt: new Date().toISOString() });
    } catch (error) {
      console.error('Order query failed:', error.code || error.name);
      res.status(503).json({
        message: '주문 내역을 조회하지 못했습니다. SQL Server 실행 상태와 서버의 DB 접속 설정을 확인해 주세요.',
      });
    }
  });
  app.use('/api', (_req, res) => res.status(404).json({ message: '존재하지 않는 API입니다.' }));

  const dist = fileURLToPath(new URL('../dist/', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/', (_req, res) => res.sendFile(`${dist}/index.html`));
  }
  return app;
}
