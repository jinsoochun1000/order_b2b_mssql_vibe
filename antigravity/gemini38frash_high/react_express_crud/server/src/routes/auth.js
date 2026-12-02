const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { getPool, isUsingMSSQL, mockData, sql } = require('../db');
const authenticateToken = require('../middleware/auth');

// 1. 거래처 로그인 API
router.post('/login', async (req, res) => {
    const { userId, password } = req.body;

    if (!userId || !password) {
        return res.status(400).json({
            success: false,
            message: '아이디와 비밀번호를 모두 입력해주세요.'
        });
    }

    try {
        const pool = await getPool();

        let userRecord = null;
        let custRecord = null;

        if (pool && isUsingMSSQL()) {
            // 실제 MS-SQL 조회 (TB_CUST_AUTH + TB_CUST JOIN)
            const query = `
                SELECT 
                    A.USER_ID, A.CUST_CD, A.USER_PW, A.USER_NM, A.USE_YN AS USER_USE_YN,
                    C.CUST_NM, C.BIZ_NO, C.REP_NM, C.TEL_NO, C.ADDR, C.USE_YN AS CUST_USE_YN
                FROM TB_CUST_AUTH A
                INNER JOIN TB_CUST C ON A.CUST_CD = C.CUST_CD
                WHERE A.USER_ID = @userId AND A.USE_YN = 'Y' AND C.USE_YN = 'Y'
            `;
            const result = await pool.request()
                .input('userId', sql.VarChar(50), userId)
                .query(query);

            if (result.recordset.length > 0) {
                const row = result.recordset[0];
                if (row.USER_PW === password) { // 학습 편의상 평문/단순비교 (필요시 bcrypt 지원)
                    userRecord = {
                        userId: row.USER_ID,
                        custCd: row.CUST_CD,
                        userNm: row.USER_NM,
                        custNm: row.CUST_NM,
                        bizNo: row.BIZ_NO,
                        repNm: row.REP_NM,
                        telNo: row.TEL_NO,
                        addr: row.ADDR
                    };
                }
            }
        } else {
            // 인메모리 Fallback 모드
            const auth = mockData.TB_CUST_AUTH.find(a => a.USER_ID === userId && a.USE_YN === 'Y');
            if (auth && auth.USER_PW === password) {
                const cust = mockData.TB_CUST.find(c => c.CUST_CD === auth.CUST_CD && c.USE_YN === 'Y');
                if (cust) {
                    userRecord = {
                        userId: auth.USER_ID,
                        custCd: auth.CUST_CD,
                        userNm: auth.USER_NM,
                        custNm: cust.CUST_NM,
                        bizNo: cust.BIZ_NO,
                        repNm: cust.REP_NM,
                        telNo: cust.TEL_NO,
                        addr: cust.ADDR
                    };
                }
            }
        }

        if (!userRecord) {
            return res.status(401).json({
                success: false,
                message: '아이디 또는 비밀번호가 일치하지 않습니다.'
            });
        }

        // JWT 토큰 발급 (유효기간: 12시간)
        const token = jwt.sign(
            {
                userId: userRecord.userId,
                custCd: userRecord.custCd,
                userNm: userRecord.userNm
            },
            process.env.JWT_SECRET,
            { expiresIn: '12h' }
        );

        res.json({
            success: true,
            message: `${userRecord.userNm}님, 반갑습니다!`,
            token,
            user: userRecord,
            dbSource: isUsingMSSQL() ? 'MS-SQL (127.0.0.1:1433/DBH1)' : 'In-Memory (Mock)'
        });
    } catch (err) {
        console.error('로그인 에러:', err);
        res.status(500).json({ success: false, message: '로그인 처리 중 서버 오류가 발생했습니다.' });
    }
});

// 2. 현재 로그인 정보 조회 API
router.get('/me', authenticateToken, async (req, res) => {
    try {
        const pool = await getPool();
        let userRecord = null;

        if (pool && isUsingMSSQL()) {
            const query = `
                SELECT 
                    A.USER_ID, A.CUST_CD, A.USER_NM,
                    C.CUST_NM, C.BIZ_NO, C.REP_NM, C.TEL_NO, C.ADDR
                FROM TB_CUST_AUTH A
                INNER JOIN TB_CUST C ON A.CUST_CD = C.CUST_CD
                WHERE A.USER_ID = @userId
            `;
            const result = await pool.request()
                .input('userId', sql.VarChar(50), req.user.userId)
                .query(query);

            if (result.recordset.length > 0) {
                const row = result.recordset[0];
                userRecord = {
                    userId: row.USER_ID,
                    custCd: row.CUST_CD,
                    userNm: row.USER_NM,
                    custNm: row.CUST_NM,
                    bizNo: row.BIZ_NO,
                    repNm: row.REP_NM,
                    telNo: row.TEL_NO,
                    addr: row.ADDR
                };
            }
        } else {
            const auth = mockData.TB_CUST_AUTH.find(a => a.USER_ID === req.user.userId);
            if (auth) {
                const cust = mockData.TB_CUST.find(c => c.CUST_CD === auth.CUST_CD);
                userRecord = {
                    userId: auth.USER_ID,
                    custCd: auth.CUST_CD,
                    userNm: auth.USER_NM,
                    custNm: cust ? cust.CUST_NM : '',
                    bizNo: cust ? cust.BIZ_NO : '',
                    repNm: cust ? cust.REP_NM : '',
                    telNo: cust ? cust.TEL_NO : '',
                    addr: cust ? cust.ADDR : ''
                };
            }
        }

        if (!userRecord) {
            return res.status(404).json({ success: false, message: '사용자 정보를 찾을 수 없습니다.' });
        }

        res.json({
            success: true,
            user: userRecord,
            dbSource: isUsingMSSQL() ? 'MS-SQL' : 'In-Memory (Mock)'
        });
    } catch (err) {
        console.error('사용자 조회 에러:', err);
        res.status(500).json({ success: false, message: '사용자 조회 중 오류가 발생했습니다.' });
    }
});

// 3. 테스트용 계정 목록 제공 API (학습용 편리한 로그인 지원)
router.get('/demo-accounts', (req, res) => {
    res.json({
        success: true,
        accounts: [
            { userId: 'order_user1', password: '1234', custNm: '(주)한국글로벌마켓', userNm: '홍길동 과장', custCd: 'CUST001' },
            { userId: 'order_user2', password: '1234', custNm: '(주)미래상사', userNm: '김철수 대리', custCd: 'CUST002' },
            { userId: 'order_user3', password: '1234', custNm: '드림오피스 물류센터', userNm: '이영희 팀장', custCd: 'CUST003' }
        ]
    });
});

module.exports = router;
