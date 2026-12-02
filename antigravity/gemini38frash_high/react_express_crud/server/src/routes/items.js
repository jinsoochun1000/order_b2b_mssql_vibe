const express = require('express');
const router = express.Router();
const { getPool, isUsingMSSQL, mockData, sql } = require('../db');
const authenticateToken = require('../middleware/auth');

// 상품 목록 조회 (로그인 사용자 전용 또는 공개)
router.get('/', authenticateToken, async (req, res) => {
    const { category, search } = req.query;

    try {
        const pool = await getPool();

        if (pool && isUsingMSSQL()) {
            let query = `
                SELECT 
                    ITEM_CD, ITEM_NM, CATEGORY, UNIT, PRICE, STOCK_QTY, IMG_URL, USE_YN, REG_DT
                FROM TB_ITEM
                WHERE USE_YN = 'Y'
            `;
            const request = pool.request();

            if (category) {
                query += ` AND CATEGORY = @category`;
                request.input('category', sql.NVarChar(50), category);
            }
            if (search) {
                query += ` AND (ITEM_NM LIKE '%' + @search + '%' OR ITEM_CD LIKE '%' + @search + '%')`;
                request.input('search', sql.NVarChar(100), search);
            }
            query += ` ORDER BY ITEM_CD ASC`;

            const result = await request.query(query);
            return res.json({
                success: true,
                items: result.recordset,
                total: result.recordset.length,
                dbSource: 'MS-SQL'
            });
        } else {
            // Mock Data 필터링
            let items = mockData.TB_ITEM.filter(item => item.USE_YN === 'Y');
            if (category) {
                items = items.filter(item => item.CATEGORY === category);
            }
            if (search) {
                const s = search.toLowerCase();
                items = items.filter(item => 
                    item.ITEM_NM.toLowerCase().includes(s) || 
                    item.ITEM_CD.toLowerCase().includes(s)
                );
            }
            return res.json({
                success: true,
                items,
                total: items.length,
                dbSource: 'In-Memory (Mock)'
            });
        }
    } catch (err) {
        console.error('상품 목록 조회 에러:', err);
        res.status(500).json({ success: false, message: '상품 목록을 불러오는 중 오류가 발생했습니다.' });
    }
});

// 단일 상품 조회
router.get('/:itemCd', authenticateToken, async (req, res) => {
    const { itemCd } = req.params;
    try {
        const pool = await getPool();

        if (pool && isUsingMSSQL()) {
            const result = await pool.request()
                .input('itemCd', sql.VarChar(20), itemCd)
                .query(`SELECT * FROM TB_ITEM WHERE ITEM_CD = @itemCd`);
            
            if (result.recordset.length === 0) {
                return res.status(404).json({ success: false, message: '해당 상품을 찾을 수 없습니다.' });
            }
            res.json({ success: true, item: result.recordset[0] });
        } else {
            const item = mockData.TB_ITEM.find(i => i.ITEM_CD === itemCd);
            if (!item) {
                return res.status(404).json({ success: false, message: '해당 상품을 찾을 수 없습니다.' });
            }
            res.json({ success: true, item });
        }
    } catch (err) {
        console.error('상품 단건 조회 에러:', err);
        res.status(500).json({ success: false, message: '상품 정보 조회 중 오류가 발생했습니다.' });
    }
});

module.exports = router;
