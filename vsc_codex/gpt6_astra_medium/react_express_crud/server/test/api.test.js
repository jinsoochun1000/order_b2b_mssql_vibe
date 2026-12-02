import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { amounts, quantity, ensureEditable } from '../src/domain.js';

const config = { jwtSecret: 'test-secret-with-more-than-32-characters', jwtExpiresIn: '1h' };
const hash = bcrypt.hashSync('TestPassword!2026', 4);
const token = jwt.sign({}, config.jwtSecret, {
  subject: 'CUST001',
  algorithm: 'HS256',
  issuer: 'order-api',
  audience: 'order-web',
  expiresIn: '1h',
});
function fixture(overrides = {}) {
  const calls = [];
  const repository = {
    customer: async (id) => ({ id, name: '테스트 거래처' }),
    findLogin: async (id) =>
      id === 'CUST001' ? { id, name: '테스트 거래처', passwordHash: hash } : undefined,
    items: async () => [],
    orders: async (id) => {
      calls.push(id);
      return [];
    },
    createOrder: async (...args) => {
      calls.push(args);
      return { id: 'WEB123' };
    },
    updateOrder: async (...args) => {
      calls.push(args);
    },
    cancelOrder: async (...args) => {
      calls.push(args);
    },
    ...overrides,
  };
  return { app: createApp({ repository, config }), calls };
}
test('로그인 성공 시 검증 가능한 JWT 발급, 해시 미노출', async () => {
  const { app } = fixture();
  const res = await request(app)
    .post('/api/auth/login')
    .send({ customerId: 'CUST001', password: 'TestPassword!2026' })
    .expect(200);
  assert.equal(jwt.verify(res.body.token, config.jwtSecret).sub, 'CUST001');
  assert.deepEqual(Object.keys(res.body.customer).sort(), ['id', 'name']);
});
test('잘못된 비밀번호 및 미등록 계정 거부', async () => {
  const { app } = fixture();
  for (const customerId of ['CUST001', 'MISSING']) {
    await request(app).post('/api/auth/login').send({ customerId, password: 'wrong' }).expect(401);
  }
});
test('JWT 누락, 위조, 만료 및 다른 audience 거부', async () => {
  const { app } = fixture();
  await request(app).get('/api/orders').expect(401);
  const expired = jwt.sign({}, config.jwtSecret, {
    subject: 'CUST001',
    expiresIn: -1,
    issuer: 'order-api',
    audience: 'order-web',
  });
  const wrongAudience = jwt.sign({}, config.jwtSecret, {
    subject: 'CUST001',
    issuer: 'order-api',
    audience: 'other',
  });
  for (const bad of ['invalid', expired, wrongAudience])
    await request(app).get('/api/orders').auth(bad, { type: 'bearer' }).expect(401);
});
test('고객 범위는 요청 본문 대신 JWT에서 가져옴', async () => {
  const { app, calls } = fixture();
  await request(app)
    .post('/api/orders')
    .auth(token, { type: 'bearer' })
    .send({ itemId: 'ITEM001', quantity: 2, customerId: 'CUST002', price: 1 })
    .expect(201);
  assert.deepEqual(calls[0], ['CUST001', 'ITEM001', 2]);
});
test('수량 범위와 중복 상세 순번 검증', async () => {
  const { app, calls } = fixture();
  for (const value of [0, -1, 1.5, '2', null, 10000]) {
    await request(app)
      .post('/api/orders')
      .auth(token, { type: 'bearer' })
      .send({ itemId: 'ITEM001', quantity: value })
      .expect(400);
  }
  await request(app)
    .put('/api/orders/WEB123')
    .auth(token, { type: 'bearer' })
    .send({
      lines: [
        { seq: 1, quantity: 1 },
        { seq: 1, quantity: 2 },
      ],
    })
    .expect(400);
  assert.equal(calls.length, 0);
});
test('수정과 취소 라우트가 인증 고객 ID를 전달', async () => {
  const { app, calls } = fixture();
  await request(app)
    .put('/api/orders/WEB123')
    .auth(token, { type: 'bearer' })
    .send({ lines: [{ seq: 1, quantity: 3 }] })
    .expect(204);
  await request(app).delete('/api/orders/WEB123').auth(token, { type: 'bearer' }).expect(204);
  assert.equal(calls[0][0], 'CUST001');
  assert.deepEqual(calls[1], ['CUST001', 'WEB123']);
});
test('비활성 거래처는 유효한 토큰이 있어도 차단', async () => {
  const { app } = fixture({ customer: async () => undefined });
  await request(app).get('/api/items').auth(token, { type: 'bearer' }).expect(401);
});
test('DB 내부 오류를 응답에 노출하지 않음', async () => {
  const { app } = fixture({
    items: async () => {
      throw new Error('password=secret; SQL error');
    },
  });
  const response = await request(app).get('/api/items').auth(token, { type: 'bearer' }).expect(500);
  assert.ok(!response.text.includes('secret'));
});
test('부가세 계산과 주문 상태 검증', () => {
  assert.deepEqual(amounts(29000, 2, true), { supply: 58000, tax: 5800, total: 63800 });
  assert.deepEqual(amounts(18500, 3, false), { supply: 55500, tax: 0, total: 55500 });
  assert.throws(() => quantity(0));
  assert.throws(() => ensureEditable(undefined), { status: 404 });
  assert.throws(() => ensureEditable({ ORD_STATUS: '90', PAY_STATUS: 'WAIT' }), { status: 409 });
  assert.throws(() => ensureEditable({ ORD_STATUS: '10', PAY_STATUS: 'PAID' }), { status: 409 });
});
