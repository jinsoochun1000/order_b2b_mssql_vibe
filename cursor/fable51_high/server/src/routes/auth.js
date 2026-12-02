// 인증 API
//   POST /api/auth/login  { userId, password } -> { token, user }
//   GET  /api/auth/me     (JWT 필요)           -> { user }
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { sql, getPool } = require('../db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

// 저장된 비밀번호가 bcrypt 해시($2a$/$2b$)면 해시 비교, 아니면 평문 비교
// (학습용 샘플 데이터는 평문 '1234' 로 저장되어 있음)
async function verifyPassword(plain, stored) {
  if (typeof stored === 'string' && stored.startsWith('$2')) {
    return bcrypt.compare(plain, stored);
  }
  return plain === stored;
}

router.post('/login', async (req, res, next) => {
  try {
    const { userId, password } = req.body || {};
    if (!userId || !password) {
      return res.status(400).json({ message: '아이디와 비밀번호를 입력하세요.' });
    }

    const pool = await getPool();
    const result = await pool
      .request()
      .input('userId', sql.VarChar(50), userId)
      .query(`
        SELECT A.USER_ID, A.CUST_CD, A.USER_PW, A.USER_NM, C.CUST_NM
          FROM TB_CUST_AUTH A
          JOIN TB_CUST C ON C.CUST_CD = A.CUST_CD
         WHERE A.USER_ID = @userId
           AND A.USE_YN = 'Y'
           AND C.USE_YN = 'Y'
      `);

    const row = result.recordset[0];
    if (!row || !(await verifyPassword(password, row.USER_PW))) {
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

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authRequired, (req, res) => {
  const { userId, userNm, custCd, custNm } = req.user;
  res.json({ user: { userId, userNm, custCd, custNm } });
});

module.exports = router;
