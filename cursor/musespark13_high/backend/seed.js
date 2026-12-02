// 학습용 시드: test / 1234 계정 생성 (C001)
const bcrypt = require('bcryptjs');
const { getPool, sql } = require('./db');

(async () => {
  const pool = await getPool();
  await pool.request()
    .input('CUST_CD', sql.VarChar(20), 'C001')
    .input('CUST_NM', sql.NVarChar(100), '서울상사')
    .query(`IF NOT EXISTS (SELECT 1 FROM TB_CUST WHERE CUST_CD=@CUST_CD)
            INSERT INTO TB_CUST(CUST_CD, CUST_NM) VALUES(@CUST_CD, @CUST_NM)`);
  const hash = await bcrypt.hash('1234', 10);
  await pool.request().query(`IF EXISTS (SELECT 1 FROM TB_CUST_AUTH WHERE USER_ID='test')
    DELETE FROM TB_CUST_AUTH WHERE USER_ID='test'`);
  await pool.request()
    .input('CUST_CD', sql.VarChar(20), 'C001')
    .input('USER_ID', sql.VarChar(50), 'test')
    .input('USER_PW', sql.VarChar(200), hash)
    .query('INSERT INTO TB_CUST_AUTH(CUST_CD, USER_ID, USER_PW) VALUES(@CUST_CD, @USER_ID, @USER_PW)');
  console.log('seed done: test / 1234');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
