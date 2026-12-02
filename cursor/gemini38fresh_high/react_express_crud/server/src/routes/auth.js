const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { sql, getPool } = require('../config/db');
const authenticateToken = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { userId, userPw } = req.body;

  if (!userId || !userPw) {
    return res.status(400).json({
      success: false,
      message: '아이디와 비밀번호를 모두 입력해주세요.'
    });
  }

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('userId', sql.VarChar(50), userId.trim())
      .query(`
        SELECT 
          A.USER_ID,
          A.CUST_CD,
          A.USER_PW,
          A.USER_NM,
          A.USE_YN AS AUTH_USE_YN,
          C.CUST_NM,
          C.BIZ_NO,
          C.REP_NM,
          C.TEL_NO,
          C.ADDR,
          C.USE_YN AS CUST_USE_YN
        FROM TB_CUST_AUTH A
        INNER JOIN TB_CUST C ON A.CUST_CD = C.CUST_CD
        WHERE A.USER_ID = @userId
      `);

    if (result.recordset.length === 0) {
      return res.status(401).json({
        success: false,
        message: '존재하지 않는 사용자 아이디입니다.'
      });
    }

    const user = result.recordset[0];

    // 사용 여부 체크
    if (user.AUTH_USE_YN !== 'Y' || user.CUST_USE_YN !== 'Y') {
      return res.status(403).json({
        success: false,
        message: '사용 중지된 거래처 또는 계정입니다. 관리자에게 문의하세요.'
      });
    }

    // 비밀번호 검증 (학습용 샘플 DB는 평문 1234 등으로 저장됨)
    if (user.USER_PW !== userPw.trim()) {
      return res.status(401).json({
        success: false,
        message: '비밀번호가 일치하지 않습니다.'
      });
    }

    // JWT 토큰 발급
    const secret = process.env.JWT_SECRET;
    const expiresIn = process.env.JWT_EXPIRES_IN || '24h';
    const payload = {
      userId: user.USER_ID,
      custCd: user.CUST_CD,
      custNm: user.CUST_NM,
      userNm: user.USER_NM
    };

    const token = jwt.sign(payload, secret, { expiresIn });

    return res.json({
      success: true,
      message: '로그인에 성공하였습니다.',
      token,
      user: {
        userId: user.USER_ID,
        custCd: user.CUST_CD,
        custNm: user.CUST_NM,
        userNm: user.USER_NM,
        bizNo: user.BIZ_NO,
        repNm: user.REP_NM,
        telNo: user.TEL_NO,
        addr: user.ADDR
      }
    });
  } catch (err) {
    console.error('로그인 에러:', err);
    return res.status(500).json({
      success: false,
      message: '서버 내부 오류가 발생했습니다.',
      error: err.message
    });
  }
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('userId', sql.VarChar(50), req.user.userId)
      .query(`
        SELECT 
          A.USER_ID,
          A.CUST_CD,
          A.USER_NM,
          C.CUST_NM,
          C.BIZ_NO,
          C.REP_NM,
          C.TEL_NO,
          C.ADDR
        FROM TB_CUST_AUTH A
        INNER JOIN TB_CUST C ON A.CUST_CD = C.CUST_CD
        WHERE A.USER_ID = @userId
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({
        success: false,
        message: '사용자 정보를 찾을 수 없습니다.'
      });
    }

    return res.json({
      success: true,
      user: result.recordset[0]
    });
  } catch (err) {
    console.error('사용자 조회 에러:', err);
    return res.status(500).json({
      success: false,
      message: '서버 내부 오류가 발생했습니다.',
      error: err.message
    });
  }
});

module.exports = router;
