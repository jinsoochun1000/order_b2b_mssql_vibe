const express = require('express');
const { poolPromise } = require('./db');

const router = express.Router();

// GET /api/items : 주문 가능한 상품 목록
router.get('/', async (req, res) => {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT ITEM_CD, ITEM_NM, CATEGORY, UNIT, PRICE, STOCK_QTY, IMG_URL
      FROM TB_ITEM
     WHERE USE_YN = 'Y'
     ORDER BY ITEM_CD`);
  res.json(result.recordset);
});

module.exports = router;
