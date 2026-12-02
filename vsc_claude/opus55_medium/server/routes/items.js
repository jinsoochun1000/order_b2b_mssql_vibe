import { Router } from 'express';
import { poolPromise } from '../db.js';

const router = Router();

// GET /api/items  사용중인 상품 목록
router.get('/', async (req, res, next) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query(`
      SELECT ITEM_CD, ITEM_NM, CATEGORY, UNIT, PRICE, STOCK_QTY
        FROM TB_ITEM
       WHERE USE_YN = 'Y'
       ORDER BY ITEM_CD`);
    res.json(result.recordset);
  } catch (err) {
    next(err);
  }
});

export default router;
