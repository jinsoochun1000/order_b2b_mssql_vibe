import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from './app.js';

async function withServer(readOrders, run) {
  const server = createApp(readOrders).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

test('조회 결과와 한글 컬럼 및 행 순서를 그대로 반환한다', async () => {
  const rows = [{ 주문번호: 'ORD002', 순번: 1, 상품명: '샘플 상품' }, { 주문번호: 'ORD001', 순번: 1 }];
  await withServer(async () => rows, async (base) => {
    const response = await fetch(`${base}/api/orders`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const data = await response.json();
    assert.deepEqual(data.rows, rows);
    assert.equal(data.count, 2);
    assert.ok(Number.isFinite(Date.parse(data.fetchedAt)));
  });
});

test('조회 결과가 없으면 빈 목록을 반환한다', async () => {
  await withServer(async () => [], async (base) => {
    const data = await (await fetch(`${base}/api/orders`)).json();
    assert.deepEqual(data.rows, []);
    assert.equal(data.count, 0);
  });
});

test('DB 오류 세부정보를 노출하지 않고 재시도할 수 있다', async () => {
  let calls = 0;
  await withServer(async () => {
    if (calls++ === 0) throw new Error('private connection details');
    return [];
  }, async (base) => {
    const response = await fetch(`${base}/api/orders`);
    assert.equal(response.status, 503);
    assert.ok(!(await response.text()).includes('private connection details'));
    assert.equal((await fetch(`${base}/api/orders`)).status, 200);
  });
});
