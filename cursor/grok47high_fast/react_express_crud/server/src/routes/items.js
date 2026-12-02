const express = require('express');
const { getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT ITEM_CD, ITEM_NM, CATEGORY, UNIT, PRICE, STOCK_QTY, IMG_URL
      FROM TB_ITEM
      WHERE USE_YN = 'Y'
      ORDER BY CATEGORY, ITEM_NM
    `);

    const items = result.recordset.map((row) => ({
      itemCd: row.ITEM_CD,
      itemNm: row.ITEM_NM,
      category: row.CATEGORY,
      unit: row.UNIT,
      price: Number(row.PRICE),
      stockQty: Number(row.STOCK_QTY),
      imgUrl: row.IMG_URL,
    }));

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
