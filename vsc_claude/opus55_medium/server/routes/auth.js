import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { poolPromise, sql } from '../db.js';

const router = Router();

// POST /api/auth/login  { userId, password }
router.post('/login', async (req, res, next) => {
  try {
    const { userId, password } = req.body;
    if (!userId || !password) {
      return res.status(400).json({ message: '아이디와 비밀번호를 입력하세요.' });
    }

    const pool = await poolPromise;
    const result = await pool.request()
      .input('userId', sql.VarChar(50), userId)
      .query(`
        SELECT A.USER_ID, A.USER_PW, A.USER_NM, A.CUST_CD, C.CUST_NM
          FROM TB_CUST_AUTH A
          JOIN TB_CUST C ON C.CUST_CD = A.CUST_CD
         WHERE A.USER_ID = @userId
           AND A.USE_YN = 'Y'
           AND C.USE_YN = 'Y'`);

    const user = result.recordset[0];
    // 학습용: DB에 평문으로 저장되어 있어 그대로 비교한다. (실무에서는 bcrypt 해시 비교)
    if (!user || user.USER_PW !== password) {
      return res.status(401).json({ message: '아이디 또는 비밀번호가 올바르지 않습니다.' });
    }

    const payload = {
      userId: user.USER_ID,
      userNm: user.USER_NM,
      custCd: user.CUST_CD,
      custNm: user.CUST_NM,
    };
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '2h',
    });
    res.json({ token, user: payload });
  } catch (err) {
    next(err);
  }
});

export default router;
