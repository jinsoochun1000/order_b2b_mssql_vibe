const express = require('express');
const { sql, poolPromise } = require('./db');

const router = express.Router();

const isValidQty = (q) => Number.isInteger(q) && q > 0;

// 트랜잭션 헬퍼: 오류 시 롤백
async function withTransaction(work) {
  const pool = await poolPromise;
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const result = await work(tx);
    await tx.commit();
    return result;
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

// 주문상세 합계로 주문헤더의 TOTAL_QTY / TOTAL_AMT 갱신
async function updateTotals(tx, ordNo, remark) {
  await new sql.Request(tx)
    .input('ordNo', sql.VarChar(30), ordNo)
    .input('remark', sql.NVarChar(500), remark ?? null)
    .query(`
      UPDATE O
         SET TOTAL_QTY = D.QTY, TOTAL_AMT = D.AMT, UPD_DT = GETDATE(),
             REMARK = COALESCE(@remark, O.REMARK)
        FROM TB_ORD O
       CROSS APPLY (SELECT ISNULL(SUM(ORD_QTY), 0) QTY, ISNULL(SUM(ORD_AMT), 0) AMT
                      FROM TB_ORD_DTL WHERE ORD_NO = O.ORD_NO) D
       WHERE O.ORD_NO = @ordNo`);
}

// 로그인한 거래처의 주문헤더 조회 (없으면 null)
async function findOrder(request, ordNo, custCd) {
  const result = await request
    .input('ordNo', sql.VarChar(30), ordNo)
    .input('custCd', sql.VarChar(20), custCd)
    .query(`SELECT * FROM TB_ORD WHERE ORD_NO = @ordNo AND CUST_CD = @custCd`);
  return result.recordset[0] || null;
}

// GET /api/orders : 주문목록 (로그인 거래처 기준)
router.get('/', async (req, res) => {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('custCd', sql.VarChar(20), req.user.custCd)
    .query(`
      SELECT ORD_NO, ORD_DT, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID, REG_DT, UPD_DT
        FROM TB_ORD
       WHERE CUST_CD = @custCd
       ORDER BY REG_DT DESC`);
  res.json(result.recordset);
});

// GET /api/orders/:ordNo : 주문 헤더 + 상세
router.get('/:ordNo', async (req, res) => {
  const pool = await poolPromise;
  const order = await findOrder(pool.request(), req.params.ordNo, req.user.custCd);
  if (!order) return res.status(404).json({ message: '주문을 찾을 수 없습니다.' });

  const details = await pool.request()
    .input('ordNo', sql.VarChar(30), order.ORD_NO)
    .query(`SELECT ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT
              FROM TB_ORD_DTL WHERE ORD_NO = @ordNo ORDER BY ORD_SEQ`);
  res.json({ ...order, details: details.recordset });
});

// POST /api/orders : 주문하기  { items: [{ itemCd, qty }], remark }
router.post('/', async (req, res) => {
  const { items, remark } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: '주문할 상품을 선택하세요.' });
  }
  if (!items.every((i) => i.itemCd && isValidQty(i.qty))) {
    return res.status(400).json({ message: '수량은 1 이상의 정수여야 합니다.' });
  }

  const ordNo = await withTransaction(async (tx) => {
    // 주문번호: ORDyyyymmdd-0001 형식, 당일 최대 번호 + 1 (동시 채번 방지를 위해 잠금)
    const noResult = await new sql.Request(tx).query(`
      DECLARE @prefix VARCHAR(12) = 'ORD' + CONVERT(VARCHAR(8), GETDATE(), 112) + '-';
      SELECT @prefix + RIGHT('0000' + CAST(ISNULL(MAX(TRY_CAST(SUBSTRING(ORD_NO, 13, 10) AS INT)), 0) + 1 AS VARCHAR(10)), 4) AS ORD_NO
        FROM TB_ORD WITH (UPDLOCK, HOLDLOCK)
       WHERE ORD_NO LIKE @prefix + '%'`);
    const newOrdNo = noResult.recordset[0].ORD_NO;

    await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), newOrdNo)
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .input('remark', sql.NVarChar(500), remark || null)
      .input('regId', sql.VarChar(50), req.user.userId)
      .query(`
        INSERT INTO TB_ORD (ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, REMARK, REG_ID)
        VALUES (@ordNo, CONVERT(VARCHAR(8), GETDATE(), 112), @custCd, 'ORDERED', @remark, @regId)`);

    // 단가/상품명은 클라이언트 값이 아닌 TB_ITEM 기준으로 저장
    for (const [idx, item] of items.entries()) {
      const inserted = await new sql.Request(tx)
        .input('ordNo', sql.VarChar(30), newOrdNo)
        .input('seq', sql.Int, idx + 1)
        .input('itemCd', sql.VarChar(20), item.itemCd)
        .input('qty', sql.Int, item.qty)
        .query(`
          INSERT INTO TB_ORD_DTL (ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT)
          SELECT @ordNo, @seq, ITEM_CD, ITEM_NM, PRICE, @qty, PRICE * @qty
            FROM TB_ITEM WHERE ITEM_CD = @itemCd AND USE_YN = 'Y'`);
      if (inserted.rowsAffected[0] === 0) {
        const err = new Error(`주문할 수 없는 상품입니다: ${item.itemCd}`);
        err.status = 400;
        throw err;
      }
    }

    await updateTotals(tx, newOrdNo);
    return newOrdNo;
  });

  res.status(201).json({ ordNo });
});

// PUT /api/orders/:ordNo : 주문수정(수량)  { items: [{ ordSeq, qty }], remark }
router.put('/:ordNo', async (req, res) => {
  const { items, remark } = req.body;
  if (!Array.isArray(items) || !items.every((i) => Number.isInteger(i.ordSeq) && isValidQty(i.qty))) {
    return res.status(400).json({ message: '수량은 1 이상의 정수여야 합니다.' });
  }

  await withTransaction(async (tx) => {
    const order = await findOrder(new sql.Request(tx), req.params.ordNo, req.user.custCd);
    if (!order) throw Object.assign(new Error('주문을 찾을 수 없습니다.'), { status: 404 });
    if (order.ORD_STATUS !== 'ORDERED') {
      throw Object.assign(new Error('주문완료 상태에서만 수정할 수 있습니다.'), { status: 409 });
    }

    for (const item of items) {
      await new sql.Request(tx)
        .input('ordNo', sql.VarChar(30), order.ORD_NO)
        .input('seq', sql.Int, item.ordSeq)
        .input('qty', sql.Int, item.qty)
        .query(`UPDATE TB_ORD_DTL SET ORD_QTY = @qty, ORD_AMT = UNIT_PRICE * @qty
                 WHERE ORD_NO = @ordNo AND ORD_SEQ = @seq`);
    }
    await updateTotals(tx, order.ORD_NO, remark);
  });

  res.json({ ordNo: req.params.ordNo });
});

// DELETE /api/orders/:ordNo : 주문취소 (상태를 CANCELLED 로 변경)
router.delete('/:ordNo', async (req, res) => {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('ordNo', sql.VarChar(30), req.params.ordNo)
    .input('custCd', sql.VarChar(20), req.user.custCd)
    .query(`UPDATE TB_ORD SET ORD_STATUS = 'CANCELLED', UPD_DT = GETDATE()
             WHERE ORD_NO = @ordNo AND CUST_CD = @custCd AND ORD_STATUS = 'ORDERED'`);
  if (result.rowsAffected[0] === 0) {
    return res.status(409).json({ message: '취소할 수 없는 주문입니다.' });
  }
  res.json({ ordNo: req.params.ordNo });
});

module.exports = router;
