import sql from 'mssql';
import { getConfig } from './config.js';
import { createApp } from './app.js';
import { createRepository } from './repository.js';

try {
  const config = getConfig();
  const pool = await new sql.ConnectionPool(config.db).connect();
  pool.on('error', (error) => console.error('DB pool error:', error.code));
  const app = createApp({ repository: createRepository(pool), config });
  const server = app.listen(config.port, '127.0.0.1', async (error) => {
    if (error) {
      console.error('서버 시작 실패:', error.code);
      await pool.close();
      process.exitCode = 1;
      return;
    }
    console.log(`주문 서버: http://127.0.0.1:${config.port}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.on(signal, () => {
      server.close(async () => {
        await pool.close();
        process.exit(0);
      });
    });
} catch (error) {
  console.error('서버 시작 실패:', error.code || error.message);
  process.exitCode = 1;
}
