const crypto = require('crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const { sql, getPool } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function passwordMatches(input, stored) {
  const left = Buffer.from(String(input), 'utf8');
  const right = Buffer.from(String(stored ?? ''), 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

router.post('/login', async (req, res, next) => {
  try {
    const userId = String(req.body?.userId ?? '').trim();
    const password = String(req.body?.password ?? '');
    if (!userId || !password) {
      return res.status(400).json({ message: '아이디와 비밀번호를 입력하세요.' });
    }
    if (userId.length > 50) {
      return res.status(400).json({ message: '아이디가 올바르지 않습니다.' });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input('userId', sql.VarChar(50), userId)
      .query(`
        SELECT a.USER_ID, a.USER_PW, a.USER_NM, a.CUST_CD, c.CUST_NM
        FROM TB_CUST_AUTH a
        INNER JOIN TB_CUST c ON c.CUST_CD = a.CUST_CD
        WHERE a.USER_ID = @userId
          AND a.USE_YN = 'Y'
          AND c.USE_YN = 'Y'
      `);

    const row = result.recordset[0];
    if (!row || !passwordMatches(password, row.USER_PW)) {
      return res.status(401).json({ message: '아이디 또는 비밀번호가 올바르지 않습니다.' });
    }

    const user = {
      userId: row.USER_ID,
      userNm: row.USER_NM,
      custCd: row.CUST_CD,
      custNm: row.CUST_NM,
    };
    const token = jwt.sign(user, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    });

    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
