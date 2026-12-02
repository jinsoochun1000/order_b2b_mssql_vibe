import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { HttpError, identifier, quantity } from './domain.js';

const jwtOptions = { algorithm: 'HS256', issuer: 'order-api', audience: 'order-web' };
const dummyHash = bcrypt.hashSync('unused-password-for-timing', 12);
export function createApp({ repository, config }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(express.json({ limit: '16kb' }));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.post(
    '/api/auth/login',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { message: '로그인 시도가 너무 많습니다. 잠시 후 다시 시도하세요.' },
    }),
    async (req, res) => {
      const customerId = identifier(req.body?.customerId);
      const password = req.body?.password;
      if (
        typeof password !== 'string' ||
        password.length < 1 ||
        Buffer.byteLength(password, 'utf8') > 72
      )
        throw new HttpError(400, '비밀번호 형식이 올바르지 않습니다.');
      const customer = await repository.findLogin(customerId);
      const valid = await bcrypt.compare(password, customer?.passwordHash || dummyHash);
      if (!customer || !valid)
        throw new HttpError(401, '거래처 ID 또는 비밀번호가 올바르지 않습니다.');
      const token = jwt.sign({}, config.jwtSecret, {
        ...jwtOptions,
        subject: customer.id,
        expiresIn: config.jwtExpiresIn,
      });
      res.json({ token, customer: { id: customer.id, name: customer.name } });
    },
  );
  app.use('/api', async (req, _res, next) => {
    const match = /^Bearer (\S+)$/.exec(req.headers.authorization || '');
    if (!match) throw new HttpError(401, '로그인이 필요합니다.');
    let payload;
    try {
      payload = jwt.verify(match[1], config.jwtSecret, {
        algorithms: ['HS256'],
        issuer: jwtOptions.issuer,
        audience: jwtOptions.audience,
      });
    } catch {
      throw new HttpError(401, '로그인이 만료되었습니다. 다시 로그인하세요.');
    }
    if (typeof payload.sub !== 'string') throw new HttpError(401, '유효하지 않은 인증 정보입니다.');
    const customer = await repository.customer(payload.sub);
    if (!customer) throw new HttpError(401, '사용할 수 없는 거래처 계정입니다.');
    req.customerId = customer.id;
    next();
  });
  app.get('/api/items', async (_req, res) => res.json(await repository.items()));
  app.get('/api/orders', async (req, res) => res.json(await repository.orders(req.customerId)));
  app.post('/api/orders', async (req, res) => {
    const itemId = identifier(req.body?.itemId);
    const qty = quantity(req.body?.quantity);
    res.status(201).json(await repository.createOrder(req.customerId, itemId, qty));
  });
  app.put('/api/orders/:id', async (req, res) => {
    const orderId = identifier(req.params.id, 30);
    const lines = req.body?.lines;
    if (
      !Array.isArray(lines) ||
      !lines.length ||
      lines.length > 100 ||
      new Set(lines.map((line) => line?.seq)).size !== lines.length
    )
      throw new HttpError(400, '주문 상세 목록이 올바르지 않습니다.');
    for (const line of lines) {
      if (!Number.isInteger(line?.seq) || line.seq < 1)
        throw new HttpError(400, '주문 순번이 올바르지 않습니다.');
      quantity(line.quantity);
    }
    await repository.updateOrder(req.customerId, orderId, lines);
    res.status(204).end();
  });
  app.delete('/api/orders/:id', async (req, res) => {
    await repository.cancelOrder(req.customerId, identifier(req.params.id, 30));
    res.status(204).end();
  });
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'API를 찾을 수 없습니다.')));
  const dist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (_req, res) => res.sendFile(`${dist}/index.html`));
  }
  app.use((error, _req, res, _next) => {
    if (error.type === 'entity.parse.failed')
      return res.status(400).json({ message: 'JSON 형식이 올바르지 않습니다.' });
    if (error.type === 'entity.too.large')
      return res.status(413).json({ message: '요청 데이터가 너무 큽니다.' });
    const status = error instanceof HttpError ? error.status : 500;
    if (status === 500) console.error('API error:', error.code || error.name);
    res
      .status(status)
      .json({
        message:
          status === 500
            ? '서버에서 요청을 처리하지 못했습니다. 잠시 후 다시 시도하세요.'
            : error.message,
      });
  });
  return app;
}
