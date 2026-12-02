// 상품 조회 (주문하기의 상품선택용)
const express = require('express');
const { getPool } = require('../db');

const router = express.Router();

// GET /api/items
router.get('/', async (req, res) => {
  try {
    const pool = await getPool();
    const r = await pool.request().query('SELECT ITEM_CD AS itemCd, ITEM_NM AS itemNm, PRICE AS price, STOCK AS stock FROM TB_ITEM ORDER BY ITEM_CD');
    res.json(r.recordset);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: '상품 조회 실패' });
  }
});

module.exports = router;
