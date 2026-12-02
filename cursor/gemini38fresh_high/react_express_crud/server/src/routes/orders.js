const express = require('express');
const router = express.Router();
const { sql, getPool } = require('../config/db');
const authenticateToken = require('../middleware/auth');

// YYYYMMDD 포맷 날짜 생성 유틸 함수
function getTodayString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

// 고유 주문번호 생성 (ORD + YYYYMMDD + - + 4자리 랜덤 숫자)
function generateOrderNo() {
  const dateStr = getTodayString();
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `ORD${dateStr}-${rand}`;
}

// =============================================================================
// 1. GET /api/orders - 주문 목록 조회
// =============================================================================
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status, search } = req.query;
    const pool = await getPool();
    const request = pool.request();

    request.input('custCd', sql.VarChar(20), req.user.custCd);

    let query = `
      SELECT 
        O.ORD_NO,
        O.ORD_DT,
        O.CUST_CD,
        C.CUST_NM,
        O.ORD_STATUS,
        O.TOTAL_QTY,
        O.TOTAL_AMT,
        O.REMARK,
        O.REG_ID,
        O.REG_DT,
        O.UPD_DT,
        (
          SELECT COUNT(1) 
          FROM TB_ORD_DTL D 
          WHERE D.ORD_NO = O.ORD_NO
        ) AS ITEM_COUNT,
        (
          SELECT TOP 1 D.ITEM_NM 
          FROM TB_ORD_DTL D 
          WHERE D.ORD_NO = O.ORD_NO 
          ORDER BY D.ORD_SEQ ASC
        ) AS FIRST_ITEM_NM
      FROM TB_ORD O
      INNER JOIN TB_CUST C ON O.CUST_CD = C.CUST_CD
      WHERE O.CUST_CD = @custCd
    `;

    if (status) {
      request.input('status', sql.VarChar(20), status);
      query += ` AND O.ORD_STATUS = @status`;
    }

    if (search) {
      request.input('search', sql.NVarChar(100), `%${search.trim()}%`);
      query += ` AND (O.ORD_NO LIKE @search OR O.REMARK LIKE @search)`;
    }

    query += ` ORDER BY O.REG_DT DESC, O.ORD_NO DESC`;

    const result = await request.query(query);

    return res.json({
      success: true,
      data: result.recordset
    });
  } catch (err) {
    console.error('주문 목록 조회 에러:', err);
    return res.status(500).json({
      success: false,
      message: '주문 목록을 불러오는 중 오류가 발생했습니다.',
      error: err.message
    });
  }
});

// =============================================================================
// 2. GET /api/orders/:ordNo - 주문 단건 상세 조회 (헤더 + 상세 품목)
// =============================================================================
router.get('/:ordNo', authenticateToken, async (req, res) => {
  const { ordNo } = req.params;

  try {
    const pool = await getPool();

    // 1) 헤더 조회
    const headerResult = await pool.request()
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .query(`
        SELECT 
          O.ORD_NO,
          O.ORD_DT,
          O.CUST_CD,
          C.CUST_NM,
          C.BIZ_NO,
          C.REP_NM,
          C.TEL_NO,
          C.ADDR,
          O.ORD_STATUS,
          O.TOTAL_QTY,
          O.TOTAL_AMT,
          O.REMARK,
          O.REG_ID,
          O.REG_DT,
          O.UPD_DT
        FROM TB_ORD O
        INNER JOIN TB_CUST C ON O.CUST_CD = C.CUST_CD
        WHERE O.ORD_NO = @ordNo AND O.CUST_CD = @custCd
      `);

    if (headerResult.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        message: '해당 주문을 찾을 수 없거나 접근 권한이 없습니다.'
      });
    }

    // 2) 상세 품목 조회
    const detailResult = await pool.request()
      .input('ordNo', sql.VarChar(30), ordNo)
      .query(`
        SELECT 
          D.ORD_NO,
          D.ORD_SEQ,
          D.ITEM_CD,
          D.ITEM_NM,
          D.UNIT_PRICE,
          D.ORD_QTY,
          D.ORD_AMT,
          I.CATEGORY,
          I.UNIT,
          I.IMG_URL,
          I.STOCK_QTY
        FROM TB_ORD_DTL D
        LEFT JOIN TB_ITEM I ON D.ITEM_CD = I.ITEM_CD
        WHERE D.ORD_NO = @ordNo
        ORDER BY D.ORD_SEQ ASC
      `);

    return res.json({
      success: true,
      data: {
        order: headerResult.recordset[0],
        items: detailResult.recordset
      }
    });
  } catch (err) {
    console.error('주문 상세 조회 에러:', err);
    return res.status(500).json({
      success: false,
      message: '주문 상세 정보를 조회하는 중 오류가 발생했습니다.',
      error: err.message
    });
  }
});

// =============================================================================
// 3. POST /api/orders - 주문하기 (상품선택, 수량입력, 등록)
// =============================================================================
router.post('/', authenticateToken, async (req, res) => {
  const { items, remark } = req.body;

  // 유효성 검사
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      success: false,
      message: '주문할 상품을 1개 이상 선택해주세요.'
    });
  }

  for (const item of items) {
    if (!item.itemCd || !item.ordQty || Number(item.ordQty) <= 0) {
      return res.status(400).json({
        success: false,
        message: '유효한 상품 코드와 1개 이상의 수량을 입력해야 합니다.'
      });
    }
  }

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    // 1) 상품 정보 및 가격 재검증 (DB에서 직접 조회하여 위변조 방지)
    const itemCodes = items.map(it => it.itemCd);
    const itemCheckReq = new sql.Request(transaction);

    // SQL 인젝션 방지 파라미터 매핑
    itemCodes.forEach((cd, idx) => {
      itemCheckReq.input(`cd${idx}`, sql.VarChar(20), cd);
    });
    const inClause = itemCodes.map((_, idx) => `@cd${idx}`).join(',');

    const itemsDbRes = await itemCheckReq.query(`
      SELECT ITEM_CD, ITEM_NM, PRICE, STOCK_QTY, USE_YN
      FROM TB_ITEM
      WHERE ITEM_CD IN (${inClause})
    `);

    const dbItemMap = {};
    itemsDbRes.recordset.forEach(it => {
      dbItemMap[it.ITEM_CD] = it;
    });

    // 주문 품목 데이터 구성 및 합계 계산
    let totalQty = 0;
    let totalAmt = 0;
    const orderDetails = [];

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const dbItem = dbItemMap[it.itemCd];

      if (!dbItem) {
        throw new Error(`상품코드 [${it.itemCd}]가 존재하지 않습니다.`);
      }
      if (dbItem.USE_YN !== 'Y') {
        throw new Error(`상품 [${dbItem.ITEM_NM}]은 현재 판매가 중단된 상품입니다.`);
      }

      const ordQty = parseInt(it.ordQty, 10);
      const unitPrice = parseFloat(dbItem.PRICE);
      const ordAmt = unitPrice * ordQty;

      totalQty += ordQty;
      totalAmt += ordAmt;

      orderDetails.push({
        ordSeq: i + 1,
        itemCd: dbItem.ITEM_CD,
        itemNm: dbItem.ITEM_NM,
        unitPrice,
        ordQty,
        ordAmt
      });
    }

    // 2) 주문 헤더 등록 (TB_ORD)
    const ordNo = generateOrderNo();
    const ordDt = getTodayString();
    const custCd = req.user.custCd;
    const regId = req.user.userId;

    const ordReq = new sql.Request(transaction);
    ordReq.input('ordNo', sql.VarChar(30), ordNo);
    ordReq.input('ordDt', sql.VarChar(8), ordDt);
    ordReq.input('custCd', sql.VarChar(20), custCd);
    ordReq.input('ordStatus', sql.VarChar(20), 'ORDERED');
    ordReq.input('totalQty', sql.Int, totalQty);
    ordReq.input('totalAmt', sql.Decimal(18, 0), totalAmt);
    ordReq.input('remark', sql.NVarChar(500), remark || null);
    ordReq.input('regId', sql.VarChar(50), regId);

    await ordReq.query(`
      INSERT INTO TB_ORD (
        ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID, REG_DT, UPD_DT
      ) VALUES (
        @ordNo, @ordDt, @custCd, @ordStatus, @totalQty, @totalAmt, @remark, @regId, GETDATE(), GETDATE()
      )
    `);

    // 3) 주문 상세 등록 (TB_ORD_DTL)
    for (const dtl of orderDetails) {
      const dtlReq = new sql.Request(transaction);
      dtlReq.input('ordNo', sql.VarChar(30), ordNo);
      dtlReq.input('ordSeq', sql.Int, dtl.ordSeq);
      dtlReq.input('itemCd', sql.VarChar(20), dtl.itemCd);
      dtlReq.input('itemNm', sql.NVarChar(100), dtl.itemNm);
      dtlReq.input('unitPrice', sql.Decimal(18, 0), dtl.unitPrice);
      dtlReq.input('ordQty', sql.Int, dtl.ordQty);
      dtlReq.input('ordAmt', sql.Decimal(18, 0), dtl.ordAmt);

      await dtlReq.query(`
        INSERT INTO TB_ORD_DTL (
          ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT
        ) VALUES (
          @ordNo, @ordSeq, @itemCd, @itemNm, @unitPrice, @ordQty, @ordAmt
        )
      `);
    }

    await transaction.commit();

    return res.status(201).json({
      success: true,
      message: '주문이 성공적으로 등록되었습니다.',
      ordNo,
      totalQty,
      totalAmt
    });
  } catch (err) {
    if (transaction._acquiredConfig) {
      await transaction.rollback();
    }
    console.error('주문 등록 트랜잭션 에러:', err);
    return res.status(400).json({
      success: false,
      message: err.message || '주문 등록에 실패하였습니다.'
    });
  }
});

// =============================================================================
// 4. PUT /api/orders/:ordNo - 주문수정 (수량수정, 품목변경, 변경등록)
// =============================================================================
router.put('/:ordNo', authenticateToken, async (req, res) => {
  const { ordNo } = req.params;
  const { items, remark } = req.body;

  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      success: false,
      message: '수정할 상품을 1개 이상 포함해야 합니다.'
    });
  }

  const pool = await getPool();
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    // 1) 주문 상태 및 거래처 권한 확인
    const checkReq = new sql.Request(transaction);
    checkReq.input('ordNo', sql.VarChar(30), ordNo);
    checkReq.input('custCd', sql.VarChar(20), req.user.custCd);

    const checkRes = await checkReq.query(`
      SELECT ORD_NO, ORD_STATUS, CUST_CD
      FROM TB_ORD
      WHERE ORD_NO = @ordNo AND CUST_CD = @custCd
    `);

    if (checkRes.recordset.length === 0) {
      throw new Error('주문을 찾을 수 없거나 수정 권한이 없습니다.');
    }

    const currentOrder = checkRes.recordset[0];
    if (currentOrder.ORD_STATUS === 'CANCELLED') {
      throw new Error('이미 취소된 주문은 수정할 수 없습니다.');
    }
    if (currentOrder.ORD_STATUS === 'COMPLETED') {
      throw new Error('처리 완료된 주문은 수정할 수 없습니다.');
    }

    // 2) 품목 재검증 및 재계산
    const itemCodes = items.map(it => it.itemCd);
    const itemReq = new sql.Request(transaction);
    itemCodes.forEach((cd, idx) => {
      itemReq.input(`cd${idx}`, sql.VarChar(20), cd);
    });
    const inClause = itemCodes.map((_, idx) => `@cd${idx}`).join(',');

    const itemsDbRes = await itemReq.query(`
      SELECT ITEM_CD, ITEM_NM, PRICE, USE_YN
      FROM TB_ITEM
      WHERE ITEM_CD IN (${inClause})
    `);

    const dbItemMap = {};
    itemsDbRes.recordset.forEach(it => {
      dbItemMap[it.ITEM_CD] = it;
    });

    let totalQty = 0;
    let totalAmt = 0;
    const orderDetails = [];

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const dbItem = dbItemMap[it.itemCd];
      if (!dbItem) {
        throw new Error(`상품코드 [${it.itemCd}]가 존재하지 않습니다.`);
      }

      const ordQty = parseInt(it.ordQty, 10);
      if (ordQty <= 0) {
        throw new Error('주문 수량은 1 이상이어야 합니다.');
      }
      const unitPrice = parseFloat(dbItem.PRICE);
      const ordAmt = unitPrice * ordQty;

      totalQty += ordQty;
      totalAmt += ordAmt;

      orderDetails.push({
        ordSeq: i + 1,
        itemCd: dbItem.ITEM_CD,
        itemNm: dbItem.ITEM_NM,
        unitPrice,
        ordQty,
        ordAmt
      });
    }

    // 3) 헤더 업데이트 (TB_ORD)
    const updOrdReq = new sql.Request(transaction);
    updOrdReq.input('ordNo', sql.VarChar(30), ordNo);
    updOrdReq.input('totalQty', sql.Int, totalQty);
    updOrdReq.input('totalAmt', sql.Decimal(18, 0), totalAmt);
    updOrdReq.input('remark', sql.NVarChar(500), remark !== undefined ? remark : null);

    await updOrdReq.query(`
      UPDATE TB_ORD
      SET 
        TOTAL_QTY = @totalQty,
        TOTAL_AMT = @totalAmt,
        REMARK = @remark,
        UPD_DT = GETDATE()
      WHERE ORD_NO = @ordNo
    `);

    // 4) 기존 상세 내역 삭제 후 재등록
    const delDtlReq = new sql.Request(transaction);
    delDtlReq.input('ordNo', sql.VarChar(30), ordNo);
    await delDtlReq.query(`DELETE FROM TB_ORD_DTL WHERE ORD_NO = @ordNo`);

    for (const dtl of orderDetails) {
      const insDtlReq = new sql.Request(transaction);
      insDtlReq.input('ordNo', sql.VarChar(30), ordNo);
      insDtlReq.input('ordSeq', sql.Int, dtl.ordSeq);
      insDtlReq.input('itemCd', sql.VarChar(20), dtl.itemCd);
      insDtlReq.input('itemNm', sql.NVarChar(100), dtl.itemNm);
      insDtlReq.input('unitPrice', sql.Decimal(18, 0), dtl.unitPrice);
      insDtlReq.input('ordQty', sql.Int, dtl.ordQty);
      insDtlReq.input('ordAmt', sql.Decimal(18, 0), dtl.ordAmt);

      await insDtlReq.query(`
        INSERT INTO TB_ORD_DTL (
          ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT
        ) VALUES (
          @ordNo, @ordSeq, @itemCd, @itemNm, @unitPrice, @ordQty, @ordAmt
        )
      `);
    }

    await transaction.commit();

    return res.json({
      success: true,
      message: '주문 정보가 성공적으로 변경등록되었습니다.',
      ordNo,
      totalQty,
      totalAmt
    });
  } catch (err) {
    if (transaction._acquiredConfig) {
      await transaction.rollback();
    }
    console.error('주문 수정 트랜잭션 에러:', err);
    return res.status(400).json({
      success: false,
      message: err.message || '주문 수정에 실패하였습니다.'
    });
  }
});

// =============================================================================
// 5. DELETE /api/orders/:ordNo - 주문삭제 / 주문취소
// =============================================================================
router.delete('/:ordNo', authenticateToken, async (req, res) => {
  const { ordNo } = req.params;
  const { hard } = req.query; // hard=true 면 테이블 완전 삭제, 기본은 취소(상태변경)

  try {
    const pool = await getPool();

    // 주문 및 권한 확인
    const checkRes = await pool.request()
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .query(`
        SELECT ORD_NO, ORD_STATUS, CUST_CD
        FROM TB_ORD
        WHERE ORD_NO = @ordNo AND CUST_CD = @custCd
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        message: '해당 주문을 찾을 수 없거나 권한이 없습니다.'
      });
    }

    const order = checkRes.recordset[0];

    if (hard === 'true') {
      // 완전 물리 삭제 (FK CASCADE 적용)
      await pool.request()
        .input('ordNo', sql.VarChar(30), ordNo)
        .query(`DELETE FROM TB_ORD WHERE ORD_NO = @ordNo`);

      return res.json({
        success: true,
        message: `주문(${ordNo})이 영구 삭제되었습니다.`
      });
    } else {
      // 주문 취소 처리 (상태 CANCELLED로 업데이트)
      if (order.ORD_STATUS === 'CANCELLED') {
        return res.status(400).json({
          success: false,
          message: '이미 취소된 주문입니다.'
        });
      }

      await pool.request()
        .input('ordNo', sql.VarChar(30), ordNo)
        .query(`
          UPDATE TB_ORD
          SET 
            ORD_STATUS = 'CANCELLED',
            UPD_DT = GETDATE()
          WHERE ORD_NO = @ordNo
        `);

      return res.json({
        success: true,
        message: `주문(${ordNo})이 취소 처리되었습니다.`
      });
    }
  } catch (err) {
    console.error('주문 취소/삭제 에러:', err);
    return res.status(500).json({
      success: false,
      message: '주문 취소/삭제 처리 중 오류가 발생했습니다.',
      error: err.message
    });
  }
});

// 주문 취소 전용 엔드포인트도 지원 (PATCH /api/orders/:ordNo/cancel)
router.patch('/:ordNo/cancel', authenticateToken, async (req, res) => {
  const { ordNo } = req.params;

  try {
    const pool = await getPool();

    const checkRes = await pool.request()
      .input('ordNo', sql.VarChar(30), ordNo)
      .input('custCd', sql.VarChar(20), req.user.custCd)
      .query(`
        SELECT ORD_NO, ORD_STATUS
        FROM TB_ORD
        WHERE ORD_NO = @ordNo AND CUST_CD = @custCd
      `);

    if (checkRes.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        message: '해당 주문을 찾을 수 없거나 권한이 없습니다.'
      });
    }

    if (checkRes.recordset[0].ORD_STATUS === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        message: '이미 취소된 주문입니다.'
      });
    }

    await pool.request()
      .input('ordNo', sql.VarChar(30), ordNo)
      .query(`
        UPDATE TB_ORD
        SET 
          ORD_STATUS = 'CANCELLED',
          UPD_DT = GETDATE()
        WHERE ORD_NO = @ordNo
      `);

    return res.json({
      success: true,
      message: `주문(${ordNo})이 성공적으로 취소되었습니다.`
    });
  } catch (err) {
    console.error('주문 취소 에러:', err);
    return res.status(500).json({
      success: false,
      message: '주문 취소 중 오류가 발생했습니다.',
      error: err.message
    });
  }
});

module.exports = router;
