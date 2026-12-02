// 주문 CRUD API (모두 JWT 필요, 로그인한 거래처(CUST_CD)의 주문만 접근 가능)
//   GET    /api/orders          주문목록
//   GET    /api/orders/:ordNo   주문상세 (헤더 + 상세라인)
//   POST   /api/orders          주문하기  { remark, items: [{ itemCd, qty }] }
//   PUT    /api/orders/:ordNo   주문수정  { remark, items: [{ itemCd, qty }] }
//   DELETE /api/orders/:ordNo   주문취소  (ORD_STATUS -> 'CANCELLED')
const express = require('express');
const { sql, getPool } = require('../db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

const STATUS = { ORDERED: 'ORDERED', CANCELLED: 'CANCELLED' };

// ---------- 공통 유틸 ----------

// 요청 본문의 items 검증 -> [{ itemCd, qty }] (qty는 1 이상의 정수)
function parseItems(body) {
  const items = Array.isArray(body?.items) ? body.items : [];
  if (items.length === 0) throw httpError(400, '주문 상품을 1개 이상 선택하세요.');

  const seen = new Set();
  return items.map((it) => {
    const itemCd = String(it.itemCd || '').trim();
    const qty = Number(it.qty);
    if (!itemCd) throw httpError(400, '상품코드가 없습니다.');
    if (!Number.isInteger(qty) || qty < 1) throw httpError(400, `수량은 1 이상의 정수여야 합니다. (${itemCd})`);
    if (seen.has(itemCd)) throw httpError(400, `동일 상품이 중복되었습니다. (${itemCd})`);
    seen.add(itemCd);
    return { itemCd, qty };
  });
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function yyyymmdd(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

// 상품 단가/명칭을 DB에서 조회하여 주문라인 계산 (클라이언트가 보낸 가격은 신뢰하지 않음)
async function buildLines(tx, items) {
  const lines = [];
  for (const [i, it] of items.entries()) {
    const r = await new sql.Request(tx)
      .input('itemCd', sql.VarChar(20), it.itemCd)
      .query(`SELECT ITEM_CD, ITEM_NM, PRICE FROM TB_ITEM WHERE ITEM_CD = @itemCd AND USE_YN = 'Y'`);
    const item = r.recordset[0];
    if (!item) throw httpError(400, `존재하지 않거나 판매중지된 상품입니다. (${it.itemCd})`);

    lines.push({
      ordSeq: i + 1,
      itemCd: item.ITEM_CD,
      itemNm: item.ITEM_NM,
      unitPrice: Number(item.PRICE),
      ordQty: it.qty,
      ordAmt: Number(item.PRICE) * it.qty,
    });
  }
  return lines;
}

async function insertLines(tx, ordNo, lines) {
  for (const l of lines) {
    await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('ordSeq', sql.Int, l.ordSeq)
      .input('itemCd', sql.VarChar(20), l.itemCd)
      .input('itemNm', sql.NVarChar(100), l.itemNm)
      .input('unitPrice', sql.Decimal(18, 0), l.unitPrice)
      .input('ordQty', sql.Int, l.ordQty)
      .input('ordAmt', sql.Decimal(18, 0), l.ordAmt)
      .query(`
        INSERT INTO TB_ORD_DTL (ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT)
        VALUES (@ordNo, @ordSeq, @itemCd, @itemNm, @unitPrice, @ordQty, @ordAmt)
      `);
  }
}

function sumTotals(lines) {
  return {
    totalQty: lines.reduce((s, l) => s + l.ordQty, 0),
    totalAmt: lines.reduce((s, l) => s + l.ordAmt, 0),
  };
}

// 주문번호 생성: ORD{YYYYMMDD}-{일련번호}  (트랜잭션 내에서 잠금 후 MAX+1)
async function nextOrdNo(tx) {
  const prefix = `ORD${yyyymmdd()}-`;
  const r = await new sql.Request(tx)
    .input('prefix', sql.VarChar(30), prefix)
    .query(`
      SELECT ISNULL(MAX(TRY_CAST(SUBSTRING(ORD_NO, LEN(@prefix) + 1, 30) AS INT)), 0) + 1 AS NEXT_SEQ
        FROM TB_ORD WITH (UPDLOCK, HOLDLOCK)
       WHERE ORD_NO LIKE @prefix + '%'
    `);
  return prefix + String(r.recordset[0].NEXT_SEQ).padStart(3, '0');
}

// 로그인 거래처의 주문 헤더 1건 조회 (없으면 404)
async function findOrder(reqOrTx, ordNo, custCd) {
  const r = await new sql.Request(reqOrTx)
    .input('ordNo', sql.VarChar(30), ordNo)
    .input('custCd', sql.VarChar(20), custCd)
    .query(`
      SELECT ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID, REG_DT, UPD_DT
        FROM TB_ORD
       WHERE ORD_NO = @ordNo AND CUST_CD = @custCd
    `);
  const order = r.recordset[0];
  if (!order) throw httpError(404, '주문을 찾을 수 없습니다.');
  return order;
}

// ---------- 라우트 ----------

// 주문목록
router.get('/', async (req, res, next) => {
  try {
    const pool = await getPool();
    const r = await pool
      .request()
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .query(`
        SELECT O.ORD_NO, O.ORD_DT, O.ORD_STATUS, O.TOTAL_QTY, O.TOTAL_AMT, O.REMARK,
               O.REG_ID, O.REG_DT, O.UPD_DT,
               (SELECT COUNT(*) FROM TB_ORD_DTL D WHERE D.ORD_NO = O.ORD_NO) AS LINE_CNT
          FROM TB_ORD O
         WHERE O.CUST_CD = @custCd
         ORDER BY O.REG_DT DESC, O.ORD_NO DESC
      `);
    res.json(r.recordset);
  } catch (err) {
    next(err);
  }
});

// 주문상세
router.get('/:ordNo', async (req, res, next) => {
  try {
    const pool = await getPool();
    const order = await findOrder(pool, req.params.ordNo, req.user.custCd);
    const d = await pool
      .request()
      .input('ordNo', sql.VarChar(30), order.ORD_NO)
      .query(`
        SELECT ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT
          FROM TB_ORD_DTL
         WHERE ORD_NO = @ordNo
         ORDER BY ORD_SEQ
      `);
    res.json({ ...order, details: d.recordset });
  } catch (err) {
    next(err);
  }
});

// 주문하기
router.post('/', async (req, res, next) => {
  let tx;
  try {
    const items = parseItems(req.body);
    const remark = req.body.remark ? String(req.body.remark).slice(0, 500) : null;

    tx = new sql.Transaction(await getPool());
    await tx.begin();

    const ordNo = await nextOrdNo(tx);
    const lines = await buildLines(tx, items);
    const { totalQty, totalAmt } = sumTotals(lines);

    await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('ordDt', sql.VarChar(8), yyyymmdd())
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .input('status', sql.VarChar(20), STATUS.ORDERED)
      .input('totalQty', sql.Int, totalQty)
      .input('totalAmt', sql.Decimal(18, 0), totalAmt)
      .input('remark', sql.NVarChar(500), remark)
      .input('regId', sql.VarChar(50), req.user.userId)
      .query(`
        INSERT INTO TB_ORD (ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID)
        VALUES (@ordNo, @ordDt, @custCd, @status, @totalQty, @totalAmt, @remark, @regId)
      `);

    await insertLines(tx, ordNo, lines);
    await tx.commit();

    res.status(201).json({ ordNo, totalQty, totalAmt });
  } catch (err) {
    if (tx) await tx.rollback().catch(() => {});
    next(err);
  }
});

// 주문수정 (ORDERED 상태만 가능, 상세라인 전체 교체)
router.put('/:ordNo', async (req, res, next) => {
  let tx;
  try {
    const items = parseItems(req.body);
    const remark = req.body.remark ? String(req.body.remark).slice(0, 500) : null;

    tx = new sql.Transaction(await getPool());
    await tx.begin();

    const order = await findOrder(tx, req.params.ordNo, req.user.custCd);
    if (order.ORD_STATUS !== STATUS.ORDERED) {
      throw httpError(400, '취소된 주문은 수정할 수 없습니다.');
    }

    const lines = await buildLines(tx, items);
    const { totalQty, totalAmt } = sumTotals(lines);

    await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), order.ORD_NO)
      .query(`DELETE FROM TB_ORD_DTL WHERE ORD_NO = @ordNo`);
    await insertLines(tx, order.ORD_NO, lines);

    await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), order.ORD_NO)
      .input('totalQty', sql.Int, totalQty)
      .input('totalAmt', sql.Decimal(18, 0), totalAmt)
      .input('remark', sql.NVarChar(500), remark)
      .query(`
        UPDATE TB_ORD
           SET TOTAL_QTY = @totalQty, TOTAL_AMT = @totalAmt, REMARK = @remark, UPD_DT = GETDATE()
         WHERE ORD_NO = @ordNo
      `);

    await tx.commit();
    res.json({ ordNo: order.ORD_NO, totalQty, totalAmt });
  } catch (err) {
    if (tx) await tx.rollback().catch(() => {});
    next(err);
  }
});

// 주문취소 (물리 삭제 대신 상태 변경)
router.delete('/:ordNo', async (req, res, next) => {
  try {
    const pool = await getPool();
    const order = await findOrder(pool, req.params.ordNo, req.user.custCd);
    if (order.ORD_STATUS !== STATUS.ORDERED) {
      throw httpError(400, '이미 취소된 주문입니다.');
    }

    await pool
      .request()
      .input('ordNo', sql.VarChar(30), order.ORD_NO)
      .input('status', sql.VarChar(20), STATUS.CANCELLED)
      .query(`UPDATE TB_ORD SET ORD_STATUS = @status, UPD_DT = GETDATE() WHERE ORD_NO = @ordNo`);

    res.json({ ordNo: order.ORD_NO, ordStatus: STATUS.CANCELLED });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
