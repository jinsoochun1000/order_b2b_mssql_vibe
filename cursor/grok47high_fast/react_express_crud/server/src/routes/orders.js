const express = require('express');
const { sql, getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

const money = sql.Decimal(18, 0);

function todayYmd() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}${month}${day}`;
}

function positiveInt(value) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 9999) return null;
  return number;
}

function mapLine(row) {
  return {
    ordSeq: Number(row.ORD_SEQ),
    itemCd: row.ITEM_CD,
    itemNm: row.ITEM_NM,
    unitPrice: Number(row.UNIT_PRICE),
    ordQty: Number(row.ORD_QTY),
    ordAmt: Number(row.ORD_AMT),
  };
}

function mapOrder(row, lines) {
  return {
    ordNo: row.ORD_NO,
    ordDt: row.ORD_DT,
    custCd: row.CUST_CD,
    ordStatus: row.ORD_STATUS,
    totalQty: Number(row.TOTAL_QTY),
    totalAmt: Number(row.TOTAL_AMT),
    remark: row.REMARK,
    regId: row.REG_ID,
    regDt: row.REG_DT,
    updDt: row.UPD_DT,
    lines,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const pool = await getPool();
    const request = pool.request().input('custCd', sql.VarChar(20), req.user.custCd);
    const headers = await request.query(`
      SELECT ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID, REG_DT, UPD_DT
      FROM TB_ORD
      WHERE CUST_CD = @custCd
      ORDER BY ORD_DT DESC, ORD_NO DESC
    `);
    const details = await pool
      .request()
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .query(`
        SELECT d.ORD_NO, d.ORD_SEQ, d.ITEM_CD, d.ITEM_NM, d.UNIT_PRICE, d.ORD_QTY, d.ORD_AMT
        FROM TB_ORD_DTL d
        INNER JOIN TB_ORD o ON o.ORD_NO = d.ORD_NO
        WHERE o.CUST_CD = @custCd
        ORDER BY d.ORD_NO, d.ORD_SEQ
      `);

    const linesByOrder = new Map();
    for (const row of details.recordset) {
      const list = linesByOrder.get(row.ORD_NO) || [];
      list.push(mapLine(row));
      linesByOrder.set(row.ORD_NO, list);
    }

    const orders = headers.recordset.map((row) => mapOrder(row, linesByOrder.get(row.ORD_NO) || []));
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

router.get('/:ordNo', async (req, res, next) => {
  try {
    const order = await findOwnOrder(req.params.ordNo, req.user.custCd);
    if (!order) return res.status(404).json({ message: '주문을 찾을 수 없습니다.' });
    return res.json({ order });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  const parsed = parseCreateBody(req.body);
  if (parsed.error) return res.status(400).json({ message: parsed.error });

  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  let started = false;
  try {
    await tx.begin();
    started = true;
    const ymd = todayYmd();
    const prefix = `ORD${ymd}-`;
    const seqRow = await new sql.Request(tx)
      .input('prefix', sql.VarChar(40), `${prefix}%`)
      .query(`
        SELECT MAX(ORD_NO) AS maxNo
        FROM TB_ORD WITH (UPDLOCK, HOLDLOCK)
        WHERE ORD_NO LIKE @prefix
      `);

    let seq = 1;
    const maxNo = seqRow.recordset[0]?.maxNo;
    if (maxNo && String(maxNo).startsWith(prefix)) {
      const current = Number.parseInt(String(maxNo).slice(prefix.length), 10);
      if (Number.isInteger(current)) seq = current + 1;
    }
    const ordNo = `${prefix}${String(seq).padStart(3, '0')}`;

    const itemRequest = new sql.Request(tx);
    const placeholders = parsed.lines.map((line, index) => {
      itemRequest.input(`item${index}`, sql.VarChar(20), line.itemCd);
      return `@item${index}`;
    });
    const itemRows = await itemRequest.query(`
      SELECT ITEM_CD, ITEM_NM, PRICE, USE_YN
      FROM TB_ITEM
      WHERE ITEM_CD IN (${placeholders.join(', ')})
    `);
    const items = new Map(itemRows.recordset.map((row) => [row.ITEM_CD, row]));

    const details = [];
    for (const line of parsed.lines) {
      const item = items.get(line.itemCd);
      if (!item || item.USE_YN !== 'Y') {
        await tx.rollback();
        return res.status(400).json({ message: `판매 중인 상품이 아닙니다. (${line.itemCd})` });
      }
      const unitPrice = Number(item.PRICE);
      details.push({
        itemCd: item.ITEM_CD,
        itemNm: item.ITEM_NM,
        unitPrice,
        ordQty: line.ordQty,
        ordAmt: unitPrice * line.ordQty,
      });
    }

    const totalQty = details.reduce((sum, line) => sum + line.ordQty, 0);
    const totalAmt = details.reduce((sum, line) => sum + line.ordAmt, 0);

    await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('ordDt', sql.VarChar(8), ymd)
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .input('totalQty', sql.Int, totalQty)
      .input('totalAmt', money, totalAmt)
      .input('remark', sql.NVarChar(500), parsed.remark)
      .input('regId', sql.VarChar(50), req.user.userId)
      .query(`
        INSERT INTO TB_ORD (
          ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID
        ) VALUES (
          @ordNo, @ordDt, @custCd, 'ORDERED', @totalQty, @totalAmt, @remark, @regId
        )
      `);

    for (let index = 0; index < details.length; index += 1) {
      const line = details[index];
      await new sql.Request(tx)
        .input('ordNo', sql.VarChar(30), ordNo)
        .input('ordSeq', sql.Int, index + 1)
        .input('itemCd', sql.VarChar(20), line.itemCd)
        .input('itemNm', sql.NVarChar(100), line.itemNm)
        .input('unitPrice', money, line.unitPrice)
        .input('ordQty', sql.Int, line.ordQty)
        .input('ordAmt', money, line.ordAmt)
        .query(`
          INSERT INTO TB_ORD_DTL (
            ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT
          ) VALUES (
            @ordNo, @ordSeq, @itemCd, @itemNm, @unitPrice, @ordQty, @ordAmt
          )
        `);
    }

    await tx.commit();
    started = false;
    return res.status(201).json({
      order: {
        ordNo,
        ordDt: ymd,
        custCd: req.user.custCd,
        ordStatus: 'ORDERED',
        totalQty,
        totalAmt,
        remark: parsed.remark,
        lines: details.map((line, index) => ({ ordSeq: index + 1, ...line })),
      },
    });
  } catch (err) {
    if (started) await tx.rollback().catch(() => {});
    return next(err);
  }
});

router.put('/:ordNo', async (req, res, next) => {
  const ordNo = String(req.params.ordNo || '');
  if (!ordNo || ordNo.length > 30) {
    return res.status(400).json({ message: '주문번호가 올바르지 않습니다.' });
  }

  const qtyBySeq = new Map();
  if (!Array.isArray(req.body?.lines) || req.body.lines.length === 0) {
    return res.status(400).json({ message: '수정할 수량을 입력하세요.' });
  }
  for (const line of req.body.lines) {
    const ordSeq = positiveInt(line.ordSeq);
    const ordQty = positiveInt(line.ordQty);
    if (!ordSeq || !ordQty) {
      return res.status(400).json({ message: '수량은 1 이상 9999 이하의 정수여야 합니다.' });
    }
    if (qtyBySeq.has(ordSeq)) {
      return res.status(400).json({ message: '주문순번이 중복되었습니다.' });
    }
    qtyBySeq.set(ordSeq, ordQty);
  }

  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  let started = false;
  try {
    await tx.begin();
    started = true;
    const header = await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .query(`
        SELECT ORD_NO
        FROM TB_ORD WITH (UPDLOCK, HOLDLOCK)
        WHERE ORD_NO = @ordNo AND CUST_CD = @custCd
      `);
    if (!header.recordset[0]) {
      await tx.rollback();
      return res.status(404).json({ message: '주문을 찾을 수 없습니다.' });
    }

    const existing = await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), ordNo)
      .query(`
        SELECT ORD_SEQ, UNIT_PRICE
        FROM TB_ORD_DTL
        WHERE ORD_NO = @ordNo
        ORDER BY ORD_SEQ
      `);

    if (existing.recordset.length !== qtyBySeq.size) {
      await tx.rollback();
      return res.status(400).json({ message: '기존 상품의 수량만 수정할 수 있습니다.' });
    }

    let totalQty = 0;
    let totalAmt = 0;
    for (const row of existing.recordset) {
      const ordSeq = Number(row.ORD_SEQ);
      if (!qtyBySeq.has(ordSeq)) {
        await tx.rollback();
        return res.status(400).json({ message: '기존 상품의 수량만 수정할 수 있습니다.' });
      }
      const ordQty = qtyBySeq.get(ordSeq);
      const unitPrice = Number(row.UNIT_PRICE);
      const ordAmt = unitPrice * ordQty;
      totalQty += ordQty;
      totalAmt += ordAmt;

      await new sql.Request(tx)
        .input('ordNo', sql.VarChar(30), ordNo)
        .input('ordSeq', sql.Int, ordSeq)
        .input('ordQty', sql.Int, ordQty)
        .input('ordAmt', money, ordAmt)
        .query(`
          UPDATE TB_ORD_DTL
          SET ORD_QTY = @ordQty, ORD_AMT = @ordAmt
          WHERE ORD_NO = @ordNo AND ORD_SEQ = @ordSeq
        `);
    }

    await new sql.Request(tx)
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('totalQty', sql.Int, totalQty)
      .input('totalAmt', money, totalAmt)
      .query(`
        UPDATE TB_ORD
        SET TOTAL_QTY = @totalQty, TOTAL_AMT = @totalAmt, UPD_DT = GETDATE()
        WHERE ORD_NO = @ordNo
      `);

    await tx.commit();
    started = false;
    const order = await findOwnOrder(ordNo, req.user.custCd);
    return res.json({ order });
  } catch (err) {
    if (started) await tx.rollback().catch(() => {});
    return next(err);
  }
});

router.delete('/:ordNo', async (req, res, next) => {
  try {
    const ordNo = String(req.params.ordNo || '');
    if (!ordNo || ordNo.length > 30) {
      return res.status(400).json({ message: '주문번호가 올바르지 않습니다.' });
    }

    const pool = await getPool();
    // TB_ORD_DTL.ORD_NO 외래키가 ON DELETE CASCADE 이므로 헤더만 삭제한다.
    const result = await pool
      .request()
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .query(`
        DELETE FROM TB_ORD
        WHERE ORD_NO = @ordNo AND CUST_CD = @custCd
      `);

    if (!result.rowsAffected[0]) {
      return res.status(404).json({ message: '주문을 찾을 수 없습니다.' });
    }
    return res.json({ ordNo, canceled: true });
  } catch (err) {
    return next(err);
  }
});

async function findOwnOrder(ordNo, custCd) {
  const pool = await getPool();
  const header = await pool
    .request()
    .input('ordNo', sql.VarChar(30), ordNo)
    .input('custCd', sql.VarChar(20), custCd)
    .query(`
      SELECT ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID, REG_DT, UPD_DT
      FROM TB_ORD
      WHERE ORD_NO = @ordNo AND CUST_CD = @custCd
    `);
  const row = header.recordset[0];
  if (!row) return null;

  const details = await pool
    .request()
    .input('ordNo', sql.VarChar(30), ordNo)
    .query(`
      SELECT ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT
      FROM TB_ORD_DTL
      WHERE ORD_NO = @ordNo
      ORDER BY ORD_SEQ
    `);
  return mapOrder(row, details.recordset.map(mapLine));
}

function parseCreateBody(body) {
  if (!Array.isArray(body?.lines) || body.lines.length === 0) {
    return { error: '주문할 상품을 한 개 이상 선택하세요.' };
  }
  if (body.lines.length > 50) {
    return { error: '한 번에 등록할 수 있는 상품은 50개까지입니다.' };
  }

  const lines = [];
  const seen = new Set();
  for (const row of body.lines) {
    const itemCd = String(row?.itemCd ?? '').trim();
    const ordQty = positiveInt(row?.ordQty);
    if (!itemCd || itemCd.length > 20) return { error: '상품코드가 올바르지 않습니다.' };
    if (!ordQty) return { error: '수량은 1 이상 9999 이하의 정수여야 합니다.' };
    if (seen.has(itemCd)) return { error: '같은 상품은 한 줄만 등록할 수 있습니다.' };
    seen.add(itemCd);
    lines.push({ itemCd, ordQty });
  }

  let remark = body.remark == null ? null : String(body.remark).trim();
  if (remark === '') remark = null;
  if (remark && remark.length > 500) return { error: '비고는 500자까지 입력할 수 있습니다.' };
  return { lines, remark };
}

module.exports = router;
