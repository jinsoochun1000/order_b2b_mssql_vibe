import sql from 'mssql';
import { randomUUID } from 'node:crypto';
import { HttpError, amounts, ensureEditable } from './domain.js';

// SQL의 값은 모두 input()으로 바인딩합니다. 테이블/컬럼 이름은 고정합니다.
export function createRepository(pool) {
  const request = (tx) => (tx ? new sql.Request(tx) : pool.request());
  const bind = (req, values) => {
    for (const [name, type, value] of values) req.input(name, type, value);
    return req;
  };
  const orderRequest = (tx, customerId, orderId) =>
    bind(request(tx), [
      ['customerId', sql.VarChar(20), customerId],
      ['orderId', sql.VarChar(30), orderId],
    ]);
  async function transaction(work) {
    const tx = new sql.Transaction(pool);
    let rolledBack = false;
    tx.on('rollback', () => {
      rolledBack = true;
    });
    await tx.begin();
    try {
      const value = await work(tx);
      await tx.commit();
      return value;
    } catch (error) {
      if (!rolledBack) await tx.rollback();
      throw error;
    }
  }
  async function lockOrder(tx, customerId, orderId) {
    const result = await orderRequest(tx, customerId, orderId).query(`
      SELECT * FROM dbo.TB_ORD WITH (UPDLOCK, HOLDLOCK)
      WHERE ORD_NO=@orderId AND CUST_ID=@customerId;
    `);
    const order = result.recordset[0];
    ensureEditable(order);
    return order;
  }
  async function adjustStock(tx, itemId, delta) {
    const result = await bind(request(tx), [
      ['itemId', sql.VarChar(20), itemId],
      ['delta', sql.Int, delta],
    ]).query(`
      UPDATE dbo.TB_ITEM SET STOCK_QTY=STOCK_QTY-@delta,MOD_DT=SYSDATETIME()
      WHERE ITEM_CD=@itemId AND STOCK_QTY>=@delta
        AND (@delta<=0 OR (USE_YN='Y' AND ITEM_STATUS='SALE'));
    `);
    if (result.rowsAffected[0] !== 1)
      throw new HttpError(409, '재고가 부족하거나 판매 중인 상품이 아닙니다.');
  }
  async function updateTotals(tx, customerId, orderId) {
    await orderRequest(tx, customerId, orderId).query(`
      UPDATE o SET TOTAL_QTY=d.qty,SUPPLY_AMT=d.supply,TAX_AMT=d.tax,TOTAL_AMT=d.total,
        PAY_AMT=d.total-o.DISCOUNT_AMT+o.DELIVERY_FEE,MOD_DT=SYSDATETIME(),MOD_USER_ID=@customerId
      FROM dbo.TB_ORD o CROSS APPLY (
        SELECT SUM(ORD_QTY) qty,SUM(SUPPLY_AMT) supply,SUM(TAX_AMT) tax,SUM(ORD_AMT) total
        FROM dbo.TB_ORD_DTL WHERE ORD_NO=@orderId
      ) d WHERE o.ORD_NO=@orderId AND o.CUST_ID=@customerId;
    `);
  }
  return {
    async findLogin(customerId) {
      const result = await request().input('customerId', sql.VarChar(20), customerId).query(`
        SELECT c.CUST_ID AS id,c.CUST_NM AS name,a.PASSWORD_HASH AS passwordHash
        FROM dbo.TB_CUST c JOIN dbo.TB_CUST_AUTH a ON a.CUST_ID=c.CUST_ID
        WHERE c.CUST_ID=@customerId AND c.USE_YN='Y';
      `);
      return result.recordset[0];
    },
    async customer(customerId) {
      const result = await request().input('customerId', sql.VarChar(20), customerId).query(`
        SELECT CUST_ID AS id,CUST_NM AS name FROM dbo.TB_CUST WHERE CUST_ID=@customerId AND USE_YN='Y';
      `);
      return result.recordset[0];
    },
    async items() {
      const result = await request().query(`
        SELECT ITEM_CD AS id,ITEM_NM AS name,STANDARD AS specification,SALE_PRICE AS price,
          STOCK_QTY AS stock,CASE WHEN TAX_YN='Y' THEN 1 ELSE 0 END AS taxable
        FROM dbo.TB_ITEM WHERE USE_YN='Y' AND ITEM_STATUS='SALE' ORDER BY ITEM_CD;
      `);
      return result.recordset;
    },
    async orders(customerId) {
      const result = await request().input('customerId', sql.VarChar(20), customerId).query(`
        SELECT TOP (200) ORD_NO AS id,ORD_DT AS date,ORD_STATUS AS status,PAY_STATUS AS payStatus,
          TOTAL_QTY AS quantity,SUPPLY_AMT AS supply,TAX_AMT AS tax,TOTAL_AMT AS total,
          PAY_AMT AS payable,DELIVERY_FEE AS deliveryFee,DISCOUNT_AMT AS discount
        FROM dbo.TB_ORD WHERE CUST_ID=@customerId ORDER BY REG_DT DESC,ORD_NO DESC;
        SELECT d.ORD_NO AS orderId,d.ORD_SEQ AS seq,d.ITEM_CD AS itemId,d.ITEM_NM AS name,
          d.SALE_PRICE AS price,d.ORD_QTY AS quantity,d.TAX_AMT AS tax,d.ORD_AMT AS total
        FROM dbo.TB_ORD_DTL d JOIN (
          SELECT TOP (200) ORD_NO FROM dbo.TB_ORD WHERE CUST_ID=@customerId ORDER BY REG_DT DESC,ORD_NO DESC
        ) o ON o.ORD_NO=d.ORD_NO ORDER BY d.ORD_NO,d.ORD_SEQ;
      `);
      return result.recordsets[0].map((order) => ({
        ...order,
        lines: result.recordsets[1].filter((line) => line.orderId === order.id),
      }));
    },
    async createOrder(customerId, itemId, qty) {
      return transaction(async (tx) => {
        // 동일 상품을 동시에 주문해도 조건부 UPDATE가 재고 초과 판매를 방지합니다.
        await adjustStock(tx, itemId, qty);
        const result = await request(tx).input('itemId', sql.VarChar(20), itemId).query(`
          SELECT ITEM_NM,SALE_PRICE,TAX_YN FROM dbo.TB_ITEM WHERE ITEM_CD=@itemId;
        `);
        const item = result.recordset[0];
        const money = amounts(item.SALE_PRICE, qty, item.TAX_YN === 'Y');
        const id = `WEB${randomUUID().replaceAll('-', '').slice(0, 27)}`;
        await bind(orderRequest(tx, customerId, id), [
          ['itemId', sql.VarChar(20), itemId],
          ['itemName', sql.NVarChar(150), item.ITEM_NM],
          ['price', sql.Decimal(18, 0), item.SALE_PRICE],
          ['qty', sql.Int, qty],
          ['supply', sql.Decimal(18, 0), money.supply],
          ['tax', sql.Decimal(18, 0), money.tax],
          ['total', sql.Decimal(18, 0), money.total],
        ]).query(`
          INSERT dbo.TB_ORD (ORD_NO,ORD_DT,ORD_TIME,CUST_ID,ORD_STATUS,TOTAL_QTY,SUPPLY_AMT,TAX_AMT,TOTAL_AMT,PAY_AMT,PAY_STATUS,REG_USER_ID)
          VALUES (@orderId,CONVERT(varchar(8),GETDATE(),112),REPLACE(CONVERT(varchar(8),GETDATE(),108),':',''),
            @customerId,'10',@qty,@supply,@tax,@total,@total,'WAIT',@customerId);
          INSERT dbo.TB_ORD_DTL (ORD_NO,ORD_SEQ,ITEM_CD,ITEM_NM,SALE_PRICE,ORD_QTY,SUPPLY_AMT,TAX_AMT,ORD_AMT,ITEM_STATUS,REG_USER_ID)
          VALUES (@orderId,1,@itemId,@itemName,@price,@qty,@supply,@tax,@total,'10',@customerId);
        `);
        return { id };
      });
    },
    async updateOrder(customerId, orderId, lines) {
      return transaction(async (tx) => {
        const order = await lockOrder(tx, customerId, orderId);
        const result = await request(tx).input('orderId', sql.VarChar(30), orderId).query(`
          SELECT d.ORD_SEQ,d.ITEM_CD,d.SALE_PRICE,d.ORD_QTY,i.TAX_YN FROM dbo.TB_ORD_DTL d
          JOIN dbo.TB_ITEM i ON i.ITEM_CD=d.ITEM_CD
          WHERE d.ORD_NO=@orderId ORDER BY d.ITEM_CD,d.ORD_SEQ;
        `);
        if (
          result.recordset.length !== lines.length ||
          result.recordset.some((row) => !lines.some((line) => line.seq === row.ORD_SEQ))
        ) {
          throw new HttpError(400, '주문의 모든 상세 수량을 전달해야 합니다.');
        }
        let newTotal = 0;
        for (const row of result.recordset) {
          const qty = lines.find((line) => line.seq === row.ORD_SEQ).quantity;
          await adjustStock(tx, row.ITEM_CD, qty - row.ORD_QTY);
          // 단가는 주문 당시 값을 유지하고 과세 여부는 상품 마스터를 따릅니다.
          const money = amounts(row.SALE_PRICE, qty, row.TAX_YN === 'Y');
          newTotal += money.total;
          await bind(request(tx), [
            ['orderId', sql.VarChar(30), orderId],
            ['seq', sql.Int, row.ORD_SEQ],
            ['qty', sql.Int, qty],
            ['supply', sql.Decimal(18, 0), money.supply],
            ['tax', sql.Decimal(18, 0), money.tax],
            ['total', sql.Decimal(18, 0), money.total],
          ]).query(
            `UPDATE dbo.TB_ORD_DTL SET ORD_QTY=@qty,SUPPLY_AMT=@supply,TAX_AMT=@tax,ORD_AMT=@total WHERE ORD_NO=@orderId AND ORD_SEQ=@seq;`,
          );
        }
        if (newTotal - order.DISCOUNT_AMT + order.DELIVERY_FEE < 0)
          throw new HttpError(409, '할인 금액보다 주문 금액이 작아 변경할 수 없습니다.');
        await updateTotals(tx, customerId, orderId);
      });
    },
    async cancelOrder(customerId, orderId) {
      return transaction(async (tx) => {
        await lockOrder(tx, customerId, orderId);
        const details = await request(tx).input('orderId', sql.VarChar(30), orderId).query(`
          SELECT ITEM_CD,ORD_QTY FROM dbo.TB_ORD_DTL WHERE ORD_NO=@orderId ORDER BY ITEM_CD,ORD_SEQ;
        `);
        for (const row of details.recordset) await adjustStock(tx, row.ITEM_CD, -row.ORD_QTY);
        // 주문취소는 이력을 보존하는 논리 삭제입니다. 재취소는 lockOrder에서 차단합니다.
        await orderRequest(tx, customerId, orderId).query(`
          UPDATE dbo.TB_ORD SET ORD_STATUS='90',MOD_DT=SYSDATETIME(),MOD_USER_ID=@customerId WHERE ORD_NO=@orderId AND CUST_ID=@customerId;
          UPDATE dbo.TB_ORD_DTL SET ITEM_STATUS='90' WHERE ORD_NO=@orderId;
        `);
      });
    },
  };
}
