import sql from 'mssql';
import bcrypt from 'bcryptjs';
import { readFile } from 'node:fs/promises';
import { getConfig } from '../src/config.js';

const customerId = process.env.SETUP_CUSTOMER_ID;
const password = process.env.SETUP_PASSWORD;
if (
  !customerId ||
  customerId.length > 20 ||
  !password ||
  password.length < 10 ||
  Buffer.byteLength(password, 'utf8') > 72
) {
  throw new Error(
    'SETUP_CUSTOMER_ID와 SETUP_PASSWORD(10자 이상, UTF-8 72바이트 이하)를 설정하세요.',
  );
}
const pool = await new sql.ConnectionPool(getConfig().db).connect();
try {
  await pool
    .request()
    .batch(await readFile(new URL('../../database/001-auth.sql', import.meta.url), 'utf8'));
  const customer = await pool
    .request()
    .input('id', sql.VarChar(20), customerId)
    .query("SELECT CUST_ID FROM dbo.TB_CUST WHERE CUST_ID=@id AND USE_YN='Y'");
  if (!customer.recordset.length)
    throw new Error('활성 거래처가 존재하지 않습니다. 기존 CUST_ID를 지정하세요.');
  const hash = await bcrypt.hash(password, 12);
  const result = await pool
    .request()
    .input('id', sql.VarChar(20), customerId)
    .input('hash', sql.VarChar(60), hash).query(`
    INSERT dbo.TB_CUST_AUTH (CUST_ID,PASSWORD_HASH)
    SELECT @id,@hash WHERE NOT EXISTS (SELECT 1 FROM dbo.TB_CUST_AUTH WHERE CUST_ID=@id);
  `);
  console.log(
    result.rowsAffected[0]
      ? `${customerId} 로그인 계정 생성 완료`
      : `${customerId} 계정은 이미 존재합니다. 비밀번호를 변경하지 않았습니다.`,
  );
} finally {
  await pool.close();
}
