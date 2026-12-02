// 주문 CRUD
// C: POST /api/orders { items: [{itemCd, qty}] }
// R: GET  /api/orders (내 주문목록)
// U: PUT  /api/orders/:ordNo { items: [{itemCd, qty}] } — 수량수정
// D: DELETE /api/orders/:ordNo — 주문취소(STATUS='CANCEL')
const express = require('express');
const { getPool, sql } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

// 목록
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const r = await pool.request()
      .input('CUST_CD', sql.VarChar(20), req.user.custCd)
      .query(`
        SELECT O.ORD_NO AS ordNo, O.ORD_DT AS ordDt, O.STATUS AS status,
               D.SEQ_NO AS seqNo, D.ITEM_CD AS itemCd, I.ITEM_NM AS itemNm,
               D.QTY AS qty, D.PRICE AS price
        FROM TB_ORD O
        LEFT JOIN TB_ORD_DTL D ON D.ORD_NO = O.ORD_NO
        LEFT JOIN TB_ITEM I ON I.ITEM_CD = D.ITEM_CD
        WHERE O.CUST_CD = @CUST_CD AND O.STATUS <> 'CANCEL'
        ORDER BY O.ORD_NO DESC, D.SEQ_NO`);
    // 헤더+상세 그룹핑
    const map = new Map();
    for (const row of r.recordset) {
      if (!map.has(row.ordNo)) map.set(row.ordNo, { ordNo: row.ordNo, ordDt: row.ordDt, status: row.status, items: [] });
      if (row.seqNo != null) map.get(row.ordNo).items.push({ seqNo: row.seqNo, itemCd: row.itemCd, itemNm: row.itemNm, qty: row.qty, price: row.price });
    }
    res.json([...map.values()]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: '주문목록 조회 실패' });
  }
});

// 등록
router.post('/', async (req, res) => {
  const { items } = req.body; // [{itemCd, qty}]
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ message: '상품을 1건 이상 선택하세요.' });
  try {
    const pool = await getPool();
    // 단가 스냅샷 조회
    const codes = items.map((i) => i.itemCd);
    const priceReq = pool.request();
    codes.forEach((c, i) => priceReq.input(`C${i}`, sql.VarChar(20), c));
    const pr = await priceReq.query(`SELECT ITEM_CD, PRICE FROM TB_ITEM WHERE ITEM_CD IN (${codes.map((_, i) => `@C${i}`).join(',')})`);
    const priceMap = new Map(pr.recordset.map((r) => [r.ITEM_CD, r.PRICE]));

    const tx = pool.transaction();
    await tx.begin();
    try {
      const ordReq = tx.request().input('CUST_CD', sql.VarChar(20), req.user.custCd);
      const ordRs = await ordReq.query(`INSERT INTO TB_ORD(CUST_CD) OUTPUT INSERTED.ORD_NO VALUES(@CUST_CD)`);
      const ordNo = ordRs.recordset[0].ORD_NO;
      let seq = 1;
      for (const it of items) {
        const qty = Number(it.qty);
        if (!it.itemCd || !(qty > 0)) throw new Error('수량은 1 이상 입력');
        if (!priceMap.has(it.itemCd)) throw new Error(`상품 없음: ${it.itemCd}`);
        await tx.request()
          .input('ORD_NO', sql.Int, ordNo)
          .input('SEQ_NO', sql.Int, seq++)
          .input('ITEM_CD', sql.VarChar(20), it.itemCd)
          .input('QTY', sql.Int, qty)
          .input('PRICE', sql.Int, priceMap.get(it.itemCd))
          .query('INSERT INTO TB_ORD_DTL(ORD_NO, SEQ_NO, ITEM_CD, QTY, PRICE) VALUES(@ORD_NO, @SEQ_NO, @ITEM_CD, @QTY, @PRICE)');
      }
      await tx.commit();
      res.status(201).json({ ordNo });
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  } catch (e) {
    console.error(e);
    res.status(400).json({ message: e.message || '주문등록 실패' });
  }
});

// 수정 (수량수정 → 상세 통째로 교체, 학습용으로 단순화)
router.put('/:ordNo', async (req, res) => {
  const ordNo = Number(req.params.ordNo);
  const { items } = req.body;
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ message: '상품을 1건 이상 입력하세요.' });
  try {
    const pool = await getPool();
    const tx = pool.transaction();
    await tx.begin();
    try {
      // 본인 주문 + 취소건 아님 확인
      const chk = await tx.request()
        .input('ORD_NO', sql.Int, ordNo)
        .input('CUST_CD', sql.VarChar(20), req.user.custCd)
        .query(`SELECT 1 FROM TB_ORD WHERE ORD_NO=@ORD_NO AND CUST_CD=@CUST_CD AND STATUS<>'CANCEL'`);
      if (chk.recordset.length === 0) throw new Error('수정할 주문이 없습니다.');

      await tx.request().input('ORD_NO', sql.Int, ordNo)
        .query('DELETE FROM TB_ORD_DTL WHERE ORD_NO=@ORD_NO');

      // 단가는 TB_ITEM 재조회 (학습용 단순화)
      const pool2 = await getPool();
      const p2 = pool2.request();
      items.forEach((it, i) => p2.input(`C${i}`, sql.VarChar(20), it.itemCd));
      const pr = await p2.query(`SELECT ITEM_CD, PRICE FROM TB_ITEM WHERE ITEM_CD IN (${items.map((_, i) => `@C${i}`).join(',')})`);
      const priceMap = new Map(pr.recordset.map((r) => [r.ITEM_CD, r.PRICE]));

      let seq = 1;
      for (const it of items) {
        const qty = Number(it.qty);
        if (!it.itemCd || !(qty > 0)) throw new Error('수량은 1 이상 입력');
        await tx.request()
          .input('ORD_NO', sql.Int, ordNo)
          .input('SEQ_NO', sql.Int, seq++)
          .input('ITEM_CD', sql.VarChar(20), it.itemCd)
          .input('QTY', sql.Int, qty)
          .input('PRICE', sql.Int, priceMap.get(it.itemCd) ?? 0)
          .query('INSERT INTO TB_ORD_DTL(ORD_NO, SEQ_NO, ITEM_CD, QTY, PRICE) VALUES(@ORD_NO, @SEQ_NO, @ITEM_CD, @QTY, @PRICE)');
      }
      await tx.commit();
      res.json({ ordNo });
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  } catch (e) {
    console.error(e);
    res.status(400).json({ message: e.message || '주문수정 실패' });
  }
});

// 삭제 → 주문취소 (소프트 삭제)
router.delete('/:ordNo', async (req, res) => {
  const ordNo = Number(req.params.ordNo);
  try {
    const pool = await getPool();
    const r = await pool.request()
      .input('ORD_NO', sql.Int, ordNo)
      .input('CUST_CD', sql.VarChar(20), req.user.custCd)
      .query(`UPDATE TB_ORD SET STATUS='CANCEL' WHERE ORD_NO=@ORD_NO AND CUST_CD=@CUST_CD AND STATUS<>'CANCEL'`);
    if (r.rowsAffected[0] === 0) return res.status(404).json({ message: '취소할 주문이 없습니다.' });
    res.json({ ordNo, status: 'CANCEL' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: '주문취소 실패' });
  }
});

module.exports = router;
