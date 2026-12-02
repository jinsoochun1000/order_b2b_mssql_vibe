const express = require('express');
const router = express.Router();
const { getPool, isUsingMSSQL, mockData, sql } = require('../db');
const authenticateToken = require('../middleware/auth');

// 주문번호 생성 유틸리티 함수 (예: ORD20260927-10423)
function generateOrderNo() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `ORD${yyyy}${mm}${dd}-${rand}`;
}

// -------------------------------------------------------------
// 1. 주문 등록 (POST /api/orders)
// -------------------------------------------------------------
router.post('/', authenticateToken, async (req, res) => {
    const { items, remark } = req.body;
    const { userId, custCd } = req.user;

    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
            success: false,
            message: '주문할 상품을 최소 1개 이상 선택해주세요.'
        });
    }

    // 유효성 검사
    for (const it of items) {
        if (!it.itemCd || !it.qty || Number(it.qty) <= 0) {
            return res.status(400).json({
                success: false,
                message: '모든 상품의 주문 수량은 1개 이상이어야 합니다.'
            });
        }
    }

    try {
        const pool = await getPool();
        const ordNo = generateOrderNo();
        const ordDt = new Date().toISOString().slice(0, 10).replace(/-/g, '');

        if (pool && isUsingMSSQL()) {
            // MS-SQL 트랜잭션 시작
            const transaction = new sql.Transaction(pool);
            await transaction.begin();

            try {
                // 1) 상품 정보 및 단가 조회
                const itemCds = items.map(i => `'${i.itemCd}'`).join(',');
                const itemQuery = `SELECT ITEM_CD, ITEM_NM, PRICE FROM TB_ITEM WHERE ITEM_CD IN (${itemCds})`;
                const itemResult = await transaction.request().query(itemQuery);
                const itemMap = new Map();
                itemResult.recordset.forEach(row => itemMap.set(row.ITEM_CD, row));

                let totalQty = 0;
                let totalAmt = 0;
                const dtlRecords = [];

                for (let i = 0; i < items.length; i++) {
                    const item = items[i];
                    const itemInfo = itemMap.get(item.itemCd);
                    if (!itemInfo) {
                        throw new Error(`존재하지 않는 상품코드입니다: ${item.itemCd}`);
                    }
                    const qty = parseInt(item.qty, 10);
                    const unitPrice = parseFloat(itemInfo.PRICE);
                    const ordAmt = unitPrice * qty;

                    totalQty += qty;
                    totalAmt += ordAmt;

                    dtlRecords.push({
                        ordNo,
                        ordSeq: i + 1,
                        itemCd: item.itemCd,
                        itemNm: itemInfo.ITEM_NM,
                        unitPrice,
                        ordQty: qty,
                        ordAmt
                    });
                }

                // 2) TB_ORD 주문 마스터 등록
                const ordInsertQuery = `
                    INSERT INTO TB_ORD (ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID, REG_DT, UPD_DT)
                    VALUES (@ordNo, @ordDt, @custCd, 'ORDERED', @totalQty, @totalAmt, @remark, @regId, GETDATE(), GETDATE())
                `;
                const ordReq = transaction.request()
                    .input('ordNo', sql.VarChar(30), ordNo)
                    .input('ordDt', sql.VarChar(8), ordDt)
                    .input('custCd', sql.VarChar(20), custCd)
                    .input('totalQty', sql.Int, totalQty)
                    .input('totalAmt', sql.Decimal(18, 0), totalAmt)
                    .input('remark', sql.NVarChar(500), remark || null)
                    .input('regId', sql.VarChar(50), userId);

                await ordReq.query(ordInsertQuery);

                // 3) TB_ORD_DTL 주문 상세 리스트 등록
                for (const dtl of dtlRecords) {
                    const dtlInsertQuery = `
                        INSERT INTO TB_ORD_DTL (ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT)
                        VALUES (@ordNo, @ordSeq, @itemCd, @itemNm, @unitPrice, @ordQty, @ordAmt)
                    `;
                    await transaction.request()
                        .input('ordNo', sql.VarChar(30), dtl.ordNo)
                        .input('ordSeq', sql.Int, dtl.ordSeq)
                        .input('itemCd', sql.VarChar(20), dtl.itemCd)
                        .input('itemNm', sql.NVarChar(100), dtl.itemNm)
                        .input('unitPrice', sql.Decimal(18, 0), dtl.unitPrice)
                        .input('ordQty', sql.Int, dtl.ordQty)
                        .input('ordAmt', sql.Decimal(18, 0), dtl.ordAmt)
                        .query(dtlInsertQuery);
                }

                await transaction.commit();

                return res.status(201).json({
                    success: true,
                    message: '주문이 성공적으로 등록되었습니다.',
                    ordNo,
                    totalQty,
                    totalAmt,
                    dbSource: 'MS-SQL'
                });
            } catch (txErr) {
                await transaction.rollback();
                throw txErr;
            }
        } else {
            // In-Memory Fallback 처리
            let totalQty = 0;
            let totalAmt = 0;
            const dtlRecords = [];

            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                const itemInfo = mockData.TB_ITEM.find(m => m.ITEM_CD === item.itemCd);
                if (!itemInfo) {
                    return res.status(400).json({ success: false, message: `상품 없음: ${item.itemCd}` });
                }
                const qty = parseInt(item.qty, 10);
                const unitPrice = itemInfo.PRICE;
                const ordAmt = unitPrice * qty;

                totalQty += qty;
                totalAmt += ordAmt;

                dtlRecords.push({
                    ORD_NO: ordNo,
                    ORD_SEQ: i + 1,
                    ITEM_CD: item.itemCd,
                    ITEM_NM: itemInfo.ITEM_NM,
                    UNIT_PRICE: unitPrice,
                    ORD_QTY: qty,
                    ORD_AMT: ordAmt
                });
            }

            const newOrd = {
                ORD_NO: ordNo,
                ORD_DT: ordDt,
                CUST_CD: custCd,
                ORD_STATUS: 'ORDERED',
                TOTAL_QTY: totalQty,
                TOTAL_AMT: totalAmt,
                REMARK: remark || '',
                REG_ID: userId,
                REG_DT: new Date(),
                UPD_DT: new Date()
            };

            mockData.TB_ORD.unshift(newOrd);
            mockData.TB_ORD_DTL.push(...dtlRecords);

            return res.status(201).json({
                success: true,
                message: '주문이 성공적으로 등록되었습니다 (인메모리).',
                ordNo,
                totalQty,
                totalAmt,
                dbSource: 'In-Memory (Mock)'
            });
        }
    } catch (err) {
        console.error('주문 등록 오류:', err);
        res.status(500).json({ success: false, message: '주문 등록 처리 중 오류가 발생했습니다: ' + err.message });
    }
});

// -------------------------------------------------------------
// 2. 주문 목록 조회 (GET /api/orders)
// -------------------------------------------------------------
router.get('/', authenticateToken, async (req, res) => {
    const { status, startDate, endDate } = req.query;
    const { custCd } = req.user;

    try {
        const pool = await getPool();

        if (pool && isUsingMSSQL()) {
            let query = `
                SELECT 
                    O.ORD_NO, O.ORD_DT, O.CUST_CD, O.ORD_STATUS, O.TOTAL_QTY, O.TOTAL_AMT, 
                    O.REMARK, O.REG_ID, O.REG_DT, O.UPD_DT,
                    C.CUST_NM,
                    (SELECT COUNT(1) FROM TB_ORD_DTL D WHERE D.ORD_NO = O.ORD_NO) AS ITEM_COUNT,
                    (SELECT TOP 1 D.ITEM_NM FROM TB_ORD_DTL D WHERE D.ORD_NO = O.ORD_NO ORDER BY D.ORD_SEQ ASC) AS FIRST_ITEM_NM
                FROM TB_ORD O
                INNER JOIN TB_CUST C ON O.CUST_CD = C.CUST_CD
                WHERE O.CUST_CD = @custCd
            `;

            const request = pool.request().input('custCd', sql.VarChar(20), custCd);

            if (status) {
                query += ` AND O.ORD_STATUS = @status`;
                request.input('status', sql.VarChar(20), status);
            }
            if (startDate) {
                query += ` AND O.ORD_DT >= @startDate`;
                request.input('startDate', sql.VarChar(8), startDate.replace(/-/g, ''));
            }
            if (endDate) {
                query += ` AND O.ORD_DT <= @endDate`;
                request.input('endDate', sql.VarChar(8), endDate.replace(/-/g, ''));
            }

            query += ` ORDER BY O.REG_DT DESC`;

            const result = await request.query(query);

            const orders = result.recordset.map(row => ({
                ordNo: row.ORD_NO,
                ordDt: row.ORD_DT,
                custCd: row.CUST_CD,
                custNm: row.CUST_NM,
                ordStatus: row.ORD_STATUS,
                totalQty: row.TOTAL_QTY,
                totalAmt: row.TOTAL_AMT,
                remark: row.REMARK,
                regId: row.REG_ID,
                regDt: row.REG_DT,
                updDt: row.UPD_DT,
                itemSummary: row.ITEM_COUNT > 1 
                    ? `${row.FIRST_ITEM_NM} 외 ${row.ITEM_COUNT - 1}건` 
                    : (row.FIRST_ITEM_NM || '상품 없음')
            }));

            return res.json({ success: true, orders, total: orders.length, dbSource: 'MS-SQL' });
        } else {
            // 인메모리 필터링
            let orders = mockData.TB_ORD.filter(o => o.CUST_CD === custCd);

            if (status) {
                orders = orders.filter(o => o.ORD_STATUS === status);
            }
            if (startDate) {
                const s = startDate.replace(/-/g, '');
                orders = orders.filter(o => o.ORD_DT >= s);
            }
            if (endDate) {
                const e = endDate.replace(/-/g, '');
                orders = orders.filter(o => o.ORD_DT <= e);
            }

            const cust = mockData.TB_CUST.find(c => c.CUST_CD === custCd);

            const resultOrders = orders.map(o => {
                const dtls = mockData.TB_ORD_DTL.filter(d => d.ORD_NO === o.ORD_NO);
                const firstItem = dtls[0];
                const itemSummary = dtls.length > 1
                    ? `${firstItem?.ITEM_NM || ''} 외 ${dtls.length - 1}건`
                    : (firstItem?.ITEM_NM || '품목 없음');

                return {
                    ordNo: o.ORD_NO,
                    ordDt: o.ORD_DT,
                    custCd: o.CUST_CD,
                    custNm: cust ? cust.CUST_NM : '',
                    ordStatus: o.ORD_STATUS,
                    totalQty: o.TOTAL_QTY,
                    totalAmt: o.TOTAL_AMT,
                    remark: o.REMARK,
                    regId: o.REG_ID,
                    regDt: o.REG_DT,
                    updDt: o.UPD_DT,
                    itemSummary
                };
            });

            return res.json({ success: true, orders: resultOrders, total: resultOrders.length, dbSource: 'In-Memory (Mock)' });
        }
    } catch (err) {
        console.error('주문 목록 조회 오류:', err);
        res.status(500).json({ success: false, message: '주문 목록을 가져오는 중 오류가 발생했습니다.' });
    }
});

// -------------------------------------------------------------
// 3. 주문 상세 조회 (GET /api/orders/:ordNo)
// -------------------------------------------------------------
router.get('/:ordNo', authenticateToken, async (req, res) => {
    const { ordNo } = req.params;
    const { custCd } = req.user;

    try {
        const pool = await getPool();

        if (pool && isUsingMSSQL()) {
            // 주문 마스터 조회
            const masterResult = await pool.request()
                .input('ordNo', sql.VarChar(30), ordNo)
                .input('custCd', sql.VarChar(20), custCd)
                .query(`
                    SELECT O.*, C.CUST_NM, C.TEL_NO, C.ADDR
                    FROM TB_ORD O
                    INNER JOIN TB_CUST C ON O.CUST_CD = C.CUST_CD
                    WHERE O.ORD_NO = @ordNo AND O.CUST_CD = @custCd
                `);

            if (masterResult.recordset.length === 0) {
                return res.status(404).json({ success: false, message: '해당 주문을 찾을 수 없습니다.' });
            }

            const master = masterResult.recordset[0];

            // 주문 상세 품목 조회
            const dtlResult = await pool.request()
                .input('ordNo', sql.VarChar(30), ordNo)
                .query(`
                    SELECT D.*, I.IMG_URL, I.STOCK_QTY, I.UNIT
                    FROM TB_ORD_DTL D
                    LEFT JOIN TB_ITEM I ON D.ITEM_CD = I.ITEM_CD
                    WHERE D.ORD_NO = @ordNo
                    ORDER BY D.ORD_SEQ ASC
                `);

            return res.json({
                success: true,
                order: {
                    ordNo: master.ORD_NO,
                    ordDt: master.ORD_DT,
                    custCd: master.CUST_CD,
                    custNm: master.CUST_NM,
                    telNo: master.TEL_NO,
                    addr: master.ADDR,
                    ordStatus: master.ORD_STATUS,
                    totalQty: master.TOTAL_QTY,
                    totalAmt: master.TOTAL_AMT,
                    remark: master.REMARK,
                    regId: master.REG_ID,
                    regDt: master.REG_DT,
                    updDt: master.UPD_DT,
                    items: dtlResult.recordset.map(d => ({
                        ordSeq: d.ORD_SEQ,
                        itemCd: d.ITEM_CD,
                        itemNm: d.ITEM_NM,
                        unitPrice: d.UNIT_PRICE,
                        ordQty: d.ORD_QTY,
                        ordAmt: d.ORD_AMT,
                        imgUrl: d.IMG_URL,
                        stockQty: d.STOCK_QTY,
                        unit: d.UNIT
                    }))
                },
                dbSource: 'MS-SQL'
            });
        } else {
            const master = mockData.TB_ORD.find(o => o.ORD_NO === ordNo && o.CUST_CD === custCd);
            if (!master) {
                return res.status(404).json({ success: false, message: '해당 주문을 찾을 수 없습니다.' });
            }

            const cust = mockData.TB_CUST.find(c => c.CUST_CD === custCd);
            const dtls = mockData.TB_ORD_DTL.filter(d => d.ORD_NO === ordNo).sort((a, b) => a.ORD_SEQ - b.ORD_SEQ);

            const items = dtls.map(d => {
                const itemInfo = mockData.TB_ITEM.find(i => i.ITEM_CD === d.ITEM_CD);
                return {
                    ordSeq: d.ORD_SEQ,
                    itemCd: d.ITEM_CD,
                    itemNm: d.ITEM_NM,
                    unitPrice: d.UNIT_PRICE,
                    ordQty: d.ORD_QTY,
                    ordAmt: d.ORD_AMT,
                    imgUrl: itemInfo?.IMG_URL || '',
                    stockQty: itemInfo?.STOCK_QTY || 0,
                    unit: itemInfo?.UNIT || 'EA'
                };
            });

            return res.json({
                success: true,
                order: {
                    ordNo: master.ORD_NO,
                    ordDt: master.ORD_DT,
                    custCd: master.CUST_CD,
                    custNm: cust ? cust.CUST_NM : '',
                    telNo: cust ? cust.TEL_NO : '',
                    addr: cust ? cust.ADDR : '',
                    ordStatus: master.ORD_STATUS,
                    totalQty: master.TOTAL_QTY,
                    totalAmt: master.TOTAL_AMT,
                    remark: master.REMARK,
                    regId: master.REG_ID,
                    regDt: master.REG_DT,
                    updDt: master.UPD_DT,
                    items
                },
                dbSource: 'In-Memory (Mock)'
            });
        }
    } catch (err) {
        console.error('주문 상세 조회 오류:', err);
        res.status(500).json({ success: false, message: '주문 상세 정보 조회 중 오류가 발생했습니다.' });
    }
});

// -------------------------------------------------------------
// 4. 주문 수정 (PUT /api/orders/:ordNo) - 수량수정 및 비고 변경
// -------------------------------------------------------------
router.put('/:ordNo', authenticateToken, async (req, res) => {
    const { ordNo } = req.params;
    const { items, remark } = req.body;
    const { custCd } = req.user;

    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({
            success: false,
            message: '수정할 상품 목록이 올바르지 않습니다.'
        });
    }

    try {
        const pool = await getPool();

        if (pool && isUsingMSSQL()) {
            // 트랜잭션 처리
            const transaction = new sql.Transaction(pool);
            await transaction.begin();

            try {
                // 기존 주문 상태 확인
                const chkResult = await transaction.request()
                    .input('ordNo', sql.VarChar(30), ordNo)
                    .input('custCd', sql.VarChar(20), custCd)
                    .query(`SELECT ORD_STATUS FROM TB_ORD WHERE ORD_NO = @ordNo AND CUST_CD = @custCd`);

                if (chkResult.recordset.length === 0) {
                    throw new Error('주문을 찾을 수 없거나 수정 권한이 없습니다.');
                }

                const currentStatus = chkResult.recordset[0].ORD_STATUS;
                if (currentStatus === 'CANCELLED') {
                    throw new Error('이미 취소된 주문은 수정할 수 없습니다.');
                }

                // 기존 상세 품목의 단가 조회 (주문 당시 단가 유지)
                const origDtlsResult = await transaction.request()
                    .input('ordNo', sql.VarChar(30), ordNo)
                    .query(`SELECT ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE FROM TB_ORD_DTL WHERE ORD_NO = @ordNo`);

                const dtlPriceMap = new Map();
                origDtlsResult.recordset.forEach(row => {
                    dtlPriceMap.set(row.ITEM_CD, row);
                });

                let totalQty = 0;
                let totalAmt = 0;

                // 품목별 수량 및 금액 업데이트
                for (const item of items) {
                    const origItem = dtlPriceMap.get(item.itemCd);
                    if (!origItem) continue;

                    const newQty = parseInt(item.ordQty || item.qty, 10);
                    if (newQty <= 0) {
                        throw new Error(`상품(${origItem.ITEM_NM})의 수량은 1개 이상이어야 합니다.`);
                    }

                    const newAmt = origItem.UNIT_PRICE * newQty;
                    totalQty += newQty;
                    totalAmt += newAmt;

                    await transaction.request()
                        .input('ordNo', sql.VarChar(30), ordNo)
                        .input('itemCd', sql.VarChar(20), item.itemCd)
                        .input('ordQty', sql.Int, newQty)
                        .input('ordAmt', sql.Decimal(18, 0), newAmt)
                        .query(`
                            UPDATE TB_ORD_DTL 
                            SET ORD_QTY = @ordQty, ORD_AMT = @ordAmt 
                            WHERE ORD_NO = @ordNo AND ITEM_CD = @itemCd
                        `);
                }

                // TB_ORD 마스터 총수량, 총금액, 비고, 최종수정일시 업데이트
                await transaction.request()
                    .input('ordNo', sql.VarChar(30), ordNo)
                    .input('totalQty', sql.Int, totalQty)
                    .input('totalAmt', sql.Decimal(18, 0), totalAmt)
                    .input('remark', sql.NVarChar(500), remark || '')
                    .query(`
                        UPDATE TB_ORD 
                        SET TOTAL_QTY = @totalQty, TOTAL_AMT = @totalAmt, REMARK = @remark, UPD_DT = GETDATE()
                        WHERE ORD_NO = @ordNo
                    `);

                await transaction.commit();

                return res.json({
                    success: true,
                    message: '주문이 성공적으로 수정되었습니다.',
                    ordNo,
                    totalQty,
                    totalAmt,
                    dbSource: 'MS-SQL'
                });
            } catch (txErr) {
                await transaction.rollback();
                throw txErr;
            }
        } else {
            // 인메모리 수정
            const ord = mockData.TB_ORD.find(o => o.ORD_NO === ordNo && o.CUST_CD === custCd);
            if (!ord) {
                return res.status(404).json({ success: false, message: '주문을 찾을 수 없습니다.' });
            }

            if (ord.ORD_STATUS === 'CANCELLED') {
                return res.status(400).json({ success: false, message: '이미 취소된 주문은 수정할 수 없습니다.' });
            }

            let totalQty = 0;
            let totalAmt = 0;

            for (const item of items) {
                const qty = parseInt(item.ordQty || item.qty, 10);
                if (qty <= 0) {
                    return res.status(400).json({ success: false, message: '수량은 1개 이상이어야 합니다.' });
                }

                const dtl = mockData.TB_ORD_DTL.find(d => d.ORD_NO === ordNo && d.ITEM_CD === item.itemCd);
                if (dtl) {
                    dtl.ORD_QTY = qty;
                    dtl.ORD_AMT = dtl.UNIT_PRICE * qty;
                    totalQty += dtl.ORD_QTY;
                    totalAmt += dtl.ORD_AMT;
                }
            }

            ord.TOTAL_QTY = totalQty;
            ord.TOTAL_AMT = totalAmt;
            if (remark !== undefined) ord.REMARK = remark;
            ord.UPD_DT = new Date();

            return res.json({
                success: true,
                message: '주문이 성공적으로 수정되었습니다 (인메모리).',
                ordNo,
                totalQty,
                totalAmt,
                dbSource: 'In-Memory (Mock)'
            });
        }
    } catch (err) {
        console.error('주문 수정 오류:', err);
        res.status(500).json({ success: false, message: '주문 수정 처리 중 오류가 발생했습니다: ' + err.message });
    }
});

// -------------------------------------------------------------
// 5. 주문 삭제 및 주문 취소 (DELETE /api/orders/:ordNo)
// -------------------------------------------------------------
router.delete('/:ordNo', authenticateToken, async (req, res) => {
    const { ordNo } = req.params;
    const { mode } = req.query; // 'hard' (물리삭제) or default 'cancel' (상태 취소로 변경)
    const { custCd } = req.user;

    try {
        const pool = await getPool();

        if (pool && isUsingMSSQL()) {
            // 주문 존재 및 권한 확인
            const chk = await pool.request()
                .input('ordNo', sql.VarChar(30), ordNo)
                .input('custCd', sql.VarChar(20), custCd)
                .query(`SELECT ORD_STATUS FROM TB_ORD WHERE ORD_NO = @ordNo AND CUST_CD = @custCd`);

            if (chk.recordset.length === 0) {
                return res.status(404).json({ success: false, message: '해당 주문을 찾을 수 없거나 권한이 없습니다.' });
            }

            if (mode === 'hard') {
                // 물리적 완전 삭제 (TB_ORD_DTL은 ON DELETE CASCADE로 자동 삭제)
                await pool.request()
                    .input('ordNo', sql.VarChar(30), ordNo)
                    .query(`DELETE FROM TB_ORD WHERE ORD_NO = @ordNo`);

                return res.json({
                    success: true,
                    message: `주문(${ordNo})이 데이터베이스에서 완전히 삭제되었습니다.`,
                    dbSource: 'MS-SQL'
                });
            } else {
                // 논리적 취소 (ORD_STATUS = 'CANCELLED')
                await pool.request()
                    .input('ordNo', sql.VarChar(30), ordNo)
                    .query(`UPDATE TB_ORD SET ORD_STATUS = 'CANCELLED', UPD_DT = GETDATE() WHERE ORD_NO = @ordNo`);

                return res.json({
                    success: true,
                    message: `주문(${ordNo})이 정상적으로 취소되었습니다.`,
                    dbSource: 'MS-SQL'
                });
            }
        } else {
            // 인메모리 삭제/취소
            const idx = mockData.TB_ORD.findIndex(o => o.ORD_NO === ordNo && o.CUST_CD === custCd);
            if (idx === -1) {
                return res.status(404).json({ success: false, message: '해당 주문을 찾을 수 없습니다.' });
            }

            if (mode === 'hard') {
                mockData.TB_ORD.splice(idx, 1);
                mockData.TB_ORD_DTL = mockData.TB_ORD_DTL.filter(d => d.ORD_NO !== ordNo);
                return res.json({
                    success: true,
                    message: `주문(${ordNo})이 완전히 삭제되었습니다.`,
                    dbSource: 'In-Memory (Mock)'
                });
            } else {
                mockData.TB_ORD[idx].ORD_STATUS = 'CANCELLED';
                mockData.TB_ORD[idx].UPD_DT = new Date();
                return res.json({
                    success: true,
                    message: `주문(${ordNo})이 정상적으로 취소되었습니다.`,
                    dbSource: 'In-Memory (Mock)'
                });
            }
        }
    } catch (err) {
        console.error('주문 취소/삭제 오류:', err);
        res.status(500).json({ success: false, message: '주문 취소/삭제 처리 중 오류가 발생했습니다: ' + err.message });
    }
});

module.exports = router;
