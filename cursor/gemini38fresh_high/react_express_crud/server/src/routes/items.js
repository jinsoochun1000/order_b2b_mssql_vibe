const express = require('express');
const router = express.Router();
const { sql, getPool } = require('../config/db');
const authenticateToken = require('../middleware/auth');

// GET /api/items - 상품 목록 조회 (로그인 사용자 전용)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { category, search } = req.query;
    const pool = await getPool();
    const request = pool.request();

    let query = `
      SELECT 
        ITEM_CD,
        ITEM_NM,
        CATEGORY,
        UNIT,
        PRICE,
        STOCK_QTY,
        IMG_URL,
        USE_YN,
        REG_DT
      FROM TB_ITEM
      WHERE USE_YN = 'Y'
    `;

    if (category) {
      request.input('category', sql.NVarChar(50), category);
      query += ` AND CATEGORY = @category`;
    }

    if (search) {
      request.input('search', sql.NVarChar(100), `%${search.trim()}%`);
      query += ` AND (ITEM_NM LIKE @search OR ITEM_CD LIKE @search)`;
    }

    query += ` ORDER BY ITEM_CD ASC`;

    const result = await request.query(query);

    return res.json({
      success: true,
      data: result.recordset
    });
  } catch (err) {
    console.error('상품 목록 조회 에러:', err);
    return res.status(500).json({
      success: false,
      message: '상품 목록을 불러오는 중 오류가 발생했습니다.',
      error: err.message
    });
  }
});

// GET /api/items/:itemCd - 상품 단건 상세 조회
router.get('/:itemCd', authenticateToken, async (req, res) => {
  try {
    const { itemCd } = req.params;
    const pool = await getPool();
    const result = await pool.request()
      .input('itemCd', sql.VarChar(20), itemCd)
      .query(`
        SELECT 
          ITEM_CD,
          ITEM_NM,
          CATEGORY,
          UNIT,
          PRICE,
          STOCK_QTY,
          IMG_URL,
          USE_YN,
          REG_DT
        FROM TB_ITEM
        WHERE ITEM_CD = @itemCd
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        message: '상품 정보를 찾을 수 없습니다.'
      });
    }

    return res.json({
      success: true,
      data: result.recordset[0]
    });
  } catch (err) {
    console.error('상품 상세 조회 에러:', err);
    return res.status(500).json({
      success: false,
      message: '상품 상세 정보를 불러오는 중 오류가 발생했습니다.',
      error: err.message
    });
  }
});

module.exports = router;
