// 실제 DB 통합 검증: 고유한 테스트 데이터만 생성하고 finally에서 제거합니다.
import sql from 'mssql';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { getConfig } from '../src/config.js';
import { createRepository } from '../src/repository.js';

const pool = await new sql.ConnectionPool(getConfig().db).connect();
const repo = createRepository(pool);
const suffix = randomBytes(5).toString('hex');
const customerId = `TSTC${suffix}`;
const itemId = `TSTI${suffix}`;
const params = () =>
  pool
    .request()
    .input('customerId', sql.VarChar(20), customerId)
    .input('itemId', sql.VarChar(20), itemId);
try {
  await params().query(`
    INSERT dbo.TB_CUST (CUST_ID,CUST_NM) VALUES (@customerId,N'자동검증 임시 거래처');
    INSERT dbo.TB_ITEM (ITEM_CD,ITEM_NM,SALE_PRICE,STOCK_QTY) VALUES (@itemId,N'자동검증 임시 상품',1000,10);
  `);
  const stock = async () =>
    (await params().query('SELECT STOCK_QTY FROM dbo.TB_ITEM WHERE ITEM_CD=@itemId')).recordset[0]
      .STOCK_QTY;
  const created = await repo.createOrder(customerId, itemId, 2);
  assert.equal(await stock(), 8);
  let order = (await repo.orders(customerId))[0];
  assert.equal(order.total, 2200);
  await assert.rejects(
    repo.updateOrder('NO_SUCH_CUSTOMER', created.id, [{ seq: 1, quantity: 3 }]),
    { status: 404 },
  );
  await assert.rejects(repo.cancelOrder('NO_SUCH_CUSTOMER', created.id), { status: 404 });
  await repo.updateOrder(customerId, created.id, [{ seq: 1, quantity: 4 }]);
  assert.equal(await stock(), 6);
  order = (await repo.orders(customerId))[0];
  assert.equal(order.total, 4400);
  await assert.rejects(repo.updateOrder(customerId, created.id, [{ seq: 1, quantity: 11 }]), {
    status: 409,
  });
  assert.equal(await stock(), 6);
  assert.equal((await repo.orders(customerId))[0].quantity, 4);
  await repo.cancelOrder(customerId, created.id);
  assert.equal(await stock(), 10);
  assert.equal((await repo.orders(customerId))[0].status, '90');
  await assert.rejects(repo.cancelOrder(customerId, created.id), { status: 409 });
  assert.equal(await stock(), 10);
  // 동시에 재고보다 많은 주문이 들어와도 하나만 성공해야 합니다.
  const concurrent = await Promise.allSettled([
    repo.createOrder(customerId, itemId, 7),
    repo.createOrder(customerId, itemId, 7),
  ]);
  assert.equal(concurrent.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(await stock(), 3);
  console.log(
    'DB 통합 검증 통과: 등록, 조회, 수량 변경, 취소, 소유권, 재고 부족 롤백, 재취소, 동시 주문',
  );
} finally {
  try {
    await params().query(`
      DELETE d FROM dbo.TB_ORD_DTL d JOIN dbo.TB_ORD o ON o.ORD_NO=d.ORD_NO WHERE o.CUST_ID=@customerId;
      DELETE FROM dbo.TB_ORD WHERE CUST_ID=@customerId;
      DELETE FROM dbo.TB_ITEM WHERE ITEM_CD=@itemId;
      DELETE FROM dbo.TB_CUST WHERE CUST_ID=@customerId;
    `);
  } finally {
    await pool.close();
  }
}
