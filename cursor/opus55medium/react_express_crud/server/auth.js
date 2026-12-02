const express = require('express');
const jwt = require('jsonwebtoken');
const { sql, poolPromise } = require('./db');

const router = express.Router();

// POST /api/auth/login  { userId, password } -> { token, user }
router.post('/login', async (req, res) => {
  const { userId, password } = req.body;
  if (!userId || !password) return res.status(400).json({ message: '아이디와 비밀번호를 입력하세요.' });

  const pool = await poolPromise;
  const result = await pool.request()
    .input('userId', sql.VarChar(50), userId)
    .query(`
      SELECT A.USER_ID, A.USER_PW, A.USER_NM, A.CUST_CD, C.CUST_NM
        FROM TB_CUST_AUTH A
        JOIN TB_CUST C ON C.CUST_CD = A.CUST_CD
       WHERE A.USER_ID = @userId AND A.USE_YN = 'Y' AND C.USE_YN = 'Y'`);

  const row = result.recordset[0];
  // 학습용 샘플 데이터는 비밀번호가 평문으로 저장되어 있음
  if (!row || row.USER_PW !== password) {
    return res.status(401).json({ message: '아이디 또는 비밀번호가 올바르지 않습니다.' });
  }

  const user = { userId: row.USER_ID, userNm: row.USER_NM, custCd: row.CUST_CD, custNm: row.CUST_NM };
  const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });
  res.json({ token, user });
});

// Authorization: Bearer <token> 검증 미들웨어
function verifyToken(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ message: '로그인이 필요합니다.' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: '인증이 만료되었거나 올바르지 않습니다.' });
  }
}

module.exports = { router, verifyToken };
