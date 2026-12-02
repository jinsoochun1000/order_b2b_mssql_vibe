import { Router } from 'express';
import { poolPromise, sql } from '../db.js';

const router = Router();

const isValidQty = (q) => Number.isInteger(q) && q > 0;

function todayYmd() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}${mm}${dd}`;
}

// 로그인한 거래처의 주문 헤더 조회 (없으면 null)
async function findOrder(request, ordNo, custCd) {
  const result = await request
    .input('ordNo', sql.VarChar(30), ordNo)
    .input('custCd', sql.VarChar(20), custCd)
    .query(`
      SELECT ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID, REG_DT, UPD_DT
        FROM TB_ORD
       WHERE ORD_NO = @ordNo AND CUST_CD = @custCd`);
  return result.recordset[0] || null;
}

// ─────────────────────────────────────────────
// READ: 주문목록  GET /api/orders
// ─────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .query(`
        SELECT O.ORD_NO, O.ORD_DT, O.ORD_STATUS, O.TOTAL_QTY, O.TOTAL_AMT, O.REMARK, O.REG_DT, O.UPD_DT,
               (SELECT TOP 1 D.ITEM_NM FROM TB_ORD_DTL D WHERE D.ORD_NO = O.ORD_NO ORDER BY D.ORD_SEQ) AS FIRST_ITEM_NM,
               (SELECT COUNT(*) FROM TB_ORD_DTL D WHERE D.ORD_NO = O.ORD_NO) AS ITEM_CNT
          FROM TB_ORD O
         WHERE O.CUST_CD = @custCd
         ORDER BY O.REG_DT DESC`);
    res.json(result.recordset);
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────
// READ: 주문상세  GET /api/orders/:ordNo
// ─────────────────────────────────────────────
router.get('/:ordNo', async (req, res, next) => {
  try {
    const pool = await poolPromise;
    const order = await findOrder(pool.request(), req.params.ordNo, req.user.custCd);
    if (!order) return res.status(404).json({ message: '주문을 찾을 수 없습니다.' });

    const dtl = await pool.request()
      .input('ordNo', sql.VarChar(30), order.ORD_NO)
      .query(`
        SELECT ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT
          FROM TB_ORD_DTL
         WHERE ORD_NO = @ordNo
         ORDER BY ORD_SEQ`);
    res.json({ ...order, details: dtl.recordset });
  } catch (err) {
    next(err);
  }
});

// ─────────────────────────────────────────────
// CREATE: 주문하기  POST /api/orders
// body: { items: [{ itemCd, qty }], remark }
// ─────────────────────────────────────────────
router.post('/', async (req, res, next) => {
  const { items, remark } = req.body;
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: '주문할 상품을 선택하세요.' });
  }
  if (!items.every((i) => i.itemCd && isValidQty(i.qty))) {
    return res.status(400).json({ message: '수량은 1 이상의 정수여야 합니다.' });
  }
  if (new Set(items.map((i) => i.itemCd)).size !== items.length) {
    return res.status(400).json({ message: '같은 상품이 중복되었습니다.' });
  }

  const pool = await poolPromise;
  const tx = new sql.Transaction(pool);
  try {
    await tx.begin();

    // 단가는 클라이언트 값을 믿지 않고 DB에서 가져온다
    const itemRes = await new sql.Request(tx).query(
      `SELECT ITEM_CD, ITEM_NM, PRICE FROM TB_ITEM WHERE USE_YN = 'Y'`);
    const itemMap = new Map(itemRes.recordset.map((r) => [r.ITEM_CD, r]));
    const unknown = items.find((i) => !itemMap.has(i.itemCd));
    if (unknown) {
      await tx.rollback();
      return res.status(400).json({ message: `존재하지 않는 상품입니다: ${unknown.itemCd}` });
    }

    const lines = items.map((i, idx) => {
      const item = itemMap.get(i.itemCd);
      return { seq: idx + 1, itemCd: item.ITEM_CD, itemNm: item.ITEM_NM,
               price: item.PRICE, qty: i.qty, amt: item.PRICE * i.qty };
    });
    const totalQty = lines.reduce((s, l) => s + l.qty, 0);
    const totalAmt = lines.reduce((s, l) => s + l.amt, 0);

    // 주문번호 채번: ORD{yyyymmdd}-{순번}  (UPDLOCK 으로 동시 채번 방지)
    const ordDt = todayYmd();
    const seqRes = await new sql.Request(tx)
      .input('prefix', sql.VarChar(30), `ORD${ordDt}-%`)
      .query(`
        SELECT ISNULL(MAX(CAST(SUBSTRING(ORD_NO, 13, 10) AS INT)), 0) + 1 AS NEXT_NO
          FROM TB_ORD WITH (UPDLOCK, HOLDLOCK)
         WHERE ORD_NO LIKE @prefix`);
    const ordNo = `ORD${ordDt}-${String(seqRes.recordset[0].NEXT_NO).padStart(4, '0')}`;

    await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('ordDt', sql.VarChar(8), ordDt)
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .input('totalQty', sql.Int, totalQty)
      .input('totalAmt', sql.Decimal(18, 0), totalAmt)
      .input('remark', sql.NVarChar(500), remark || null)
      .input('regId', sql.VarChar(50), req.user.userId)
      .query(`
        INSERT INTO TB_ORD (ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID, REG_DT, UPD_DT)
        VALUES (@ordNo, @ordDt, @custCd, 'ORDERED', @totalQty, @totalAmt, @remark, @regId, GETDATE(), GETDATE())`);

    for (const l of lines) {
      await new sql.Request(tx)
        .input('ordNo', sql.VarChar(30), ordNo)
        .input('seq', sql.Int, l.seq)
        .input('itemCd', sql.VarChar(20), l.itemCd)
        .input('itemNm', sql.NVarChar(100), l.itemNm)
        .input('price', sql.Decimal(18, 0), l.price)
        .input('qty', sql.Int, l.qty)
        .input('amt', sql.Decimal(18, 0), l.amt)
        .query(`
          INSERT INTO TB_ORD_DTL (ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT)
          VALUES (@ordNo, @seq, @itemCd, @itemNm, @price, @qty, @amt)`);
    }

    await tx.commit();
    res.status(201).json({ ordNo });
  } catch (err) {
    await tx.rollback().catch(() => {});
    next(err);
  }
});

// ─────────────────────────────────────────────
// UPDATE: 주문수정(수량변경)  PUT /api/orders/:ordNo
// body: { lines: [{ ordSeq, qty }], remark }
// ─────────────────────────────────────────────
router.put('/:ordNo', async (req, res, next) => {
  const { lines, remark } = req.body;
  if (!Array.isArray(lines) || lines.length === 0) {
    return res.status(400).json({ message: '변경할 주문상세가 없습니다.' });
  }
  if (!lines.every((l) => Number.isInteger(l.ordSeq) && isValidQty(l.qty))) {
    return res.status(400).json({ message: '수량은 1 이상의 정수여야 합니다.' });
  }

  const pool = await poolPromise;
  const tx = new sql.Transaction(pool);
  try {
    await tx.begin();

    const order = await findOrder(new sql.Request(tx), req.params.ordNo, req.user.custCd);
    if (!order) {
      await tx.rollback();
      return res.status(404).json({ message: '주문을 찾을 수 없습니다.' });
    }
    if (order.ORD_STATUS !== 'ORDERED') {
      await tx.rollback();
      return res.status(409).json({ message: '주문 상태에서만 수정할 수 있습니다.' });
    }

    for (const l of lines) {
      // 금액은 저장된 단가 기준으로 다시 계산
      await new sql.Request(tx)
        .input('ordNo', sql.VarChar(30), order.ORD_NO)
        .input('seq', sql.Int, l.ordSeq)
        .input('qty', sql.Int, l.qty)
        .query(`
          UPDATE TB_ORD_DTL
             SET ORD_QTY = @qty, ORD_AMT = UNIT_PRICE * @qty
           WHERE ORD_NO = @ordNo AND ORD_SEQ = @seq`);
    }

    // 헤더 합계는 상세 합으로 재계산
    await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), order.ORD_NO)
      .input('remark', sql.NVarChar(500), remark || null)
      .query(`
        UPDATE TB_ORD
           SET TOTAL_QTY = (SELECT SUM(ORD_QTY) FROM TB_ORD_DTL WHERE ORD_NO = @ordNo),
               TOTAL_AMT = (SELECT SUM(ORD_AMT) FROM TB_ORD_DTL WHERE ORD_NO = @ordNo),
               REMARK = @remark,
               UPD_DT = GETDATE()
         WHERE ORD_NO = @ordNo`);

    await tx.commit();
    res.json({ ordNo: order.ORD_NO });
  } catch (err) {
    await tx.rollback().catch(() => {});
    next(err);
  }
});

// ─────────────────────────────────────────────
// DELETE: 주문취소  DELETE /api/orders/:ordNo
// 실제 삭제하지 않고 상태를 CANCELLED 로 변경
// ─────────────────────────────────────────────
router.delete('/:ordNo', async (req, res, next) => {
  try {
    const pool = await poolPromise;
    const order = await findOrder(pool.request(), req.params.ordNo, req.user.custCd);
    if (!order) return res.status(404).json({ message: '주문을 찾을 수 없습니다.' });
    if (order.ORD_STATUS !== 'ORDERED') {
      return res.status(409).json({ message: '이미 취소되었거나 취소할 수 없는 주문입니다.' });
    }

    await pool.request()
      .input('ordNo', sql.VarChar(30), order.ORD_NO)
      .query(`UPDATE TB_ORD SET ORD_STATUS = 'CANCELLED', UPD_DT = GETDATE() WHERE ORD_NO = @ordNo`);
    res.json({ ordNo: order.ORD_NO });
  } catch (err) {
    next(err);
  }
});

export default router;
