const { sql, getPool } = require('./src/config/db');
const jwt = require('jsonwebtoken');

async function testBackend() {
  console.log('Testing DB and Auth...');
  const pool = await getPool();
  
  // 1. Check TB_CUST_AUTH
  const resAuth = await pool.request()
    .input('userId', sql.VarChar(50), 'order_user1')
    .query('SELECT * FROM TB_CUST_AUTH WHERE USER_ID = @userId');
  console.log('User found:', resAuth.recordset[0]);

  // 2. Check TB_ITEM
  const resItem = await pool.request().query('SELECT COUNT(1) AS CNT FROM TB_ITEM');
  console.log('Total items in DB:', resItem.recordset[0].CNT);

  // 3. Check TB_ORD
  const resOrd = await pool.request().query('SELECT COUNT(1) AS CNT FROM TB_ORD');
  console.log('Total orders in DB:', resOrd.recordset[0].CNT);

  // 4. Test JWT generation and verification
  const token = jwt.sign(
    { userId: 'order_user1', custCd: 'CUST001', custNm: '(주)한국글로벌마켓', userNm: '홍길동 과장' },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  console.log('JWT test verified for:', decoded.userId);

  console.log('All backend tests PASSED!');
  process.exit(0);
}

testBackend().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
