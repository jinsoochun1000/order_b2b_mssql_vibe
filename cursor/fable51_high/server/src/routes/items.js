// 상품 API (주문 화면의 상품 선택용)
//   GET /api/items  -> 사용중(USE_YN='Y') 상품 목록
const express = require('express');
const { getPool } = require('../db');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT ITEM_CD, ITEM_NM, CATEGORY, UNIT, PRICE, STOCK_QTY
        FROM TB_ITEM
       WHERE USE_YN = 'Y'
       ORDER BY CATEGORY, ITEM_CD
    `);
    res.json(result.recordset);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
