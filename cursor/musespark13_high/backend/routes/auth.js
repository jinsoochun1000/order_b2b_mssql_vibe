// 인증 라우터: 로그인 / 회원가입(학습용)
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getPool, sql } = require('../db');

const router = express.Router();
const sign = (custCd, userId) =>
  jwt.sign({ custCd, userId }, process.env.JWT_SECRET, { expiresIn: '8h' });

// POST /api/auth/login { userId, password }
router.post('/login', async (req, res) => {
  const { userId, password } = req.body;
  if (!userId || !password) return res.status(400).json({ message: '아이디/비밀번호 입력' });
  try {
    const pool = await getPool();
    const r = await pool.request()
      .input('USER_ID', sql.VarChar(50), userId)
      .query('SELECT CUST_CD, USER_ID, USER_PW FROM TB_CUST_AUTH WHERE USER_ID = @USER_ID');
    if (r.recordset.length === 0) return res.status(401).json({ message: '아이디 또는 비밀번호 오류' });
    const row = r.recordset[0];
    const ok = await bcrypt.compare(password, row.USER_PW);
    if (!ok) return res.status(401).json({ message: '아이디 또는 비밀번호 오류' });
    res.json({ token: sign(row.CUST_CD, row.USER_ID), custCd: row.CUST_CD, userId: row.USER_ID });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: '로그인 실패' });
  }
});

// POST /api/auth/register { custCd, custNm, userId, password } — 학습용 간편가입
router.post('/register', async (req, res) => {
  const { custCd, custNm, userId, password } = req.body;
  if (!custCd || !userId || !password) return res.status(400).json({ message: 'custCd/userId/password 필수' });
  try {
    const pool = await getPool();
    const hash = await bcrypt.hash(password, 10);
    // 거래처 없으면 생성
    await pool.request()
      .input('CUST_CD', sql.VarChar(20), custCd)
      .input('CUST_NM', sql.NVarChar(100), custNm || custCd)
      .query(`IF NOT EXISTS (SELECT 1 FROM TB_CUST WHERE CUST_CD=@CUST_CD)
               INSERT INTO TB_CUST(CUST_CD, CUST_NM) VALUES(@CUST_CD, @CUST_NM)`);
    await pool.request()
      .input('CUST_CD', sql.VarChar(20), custCd)
      .input('USER_ID', sql.VarChar(50), userId)
      .input('USER_PW', sql.VarChar(200), hash)
      .query('INSERT INTO TB_CUST_AUTH(CUST_CD, USER_ID, USER_PW) VALUES(@CUST_CD, @USER_ID, @USER_PW)');
    res.json({ token: sign(custCd, userId) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: '회원가입 실패 (중복 ID/코드 확인)' });
  }
});

module.exports = router;
