const fs = require('fs');
const path = require('path');
const { getPool, sql } = require('./db');

async function initDatabase() {
    try {
        console.log('[InitDB] MS-SQL 데이터베이스 테이블 초기화 시작...');
        const pool = await getPool();
        if (!pool) {
            console.error('[InitDB] MS-SQL 연결 풀을 얻지 못했습니다.');
            process.exit(1);
        }

        // 테이블 존재 여부 확인
        const checkQuery = `
            SELECT TABLE_NAME 
            FROM INFORMATION_SCHEMA.TABLES 
            WHERE TABLE_NAME IN ('TB_CUST', 'TB_CUST_AUTH', 'TB_ITEM', 'TB_ORD', 'TB_ORD_DTL')
        `;
        const res = await pool.request().query(checkQuery);
        const existingTables = res.recordset.map(r => r.TABLE_NAME);
        console.log('[InitDB] 현재 존재하는 테이블:', existingTables);

        // schema.sql 읽기
        const schemaPath = path.join(__dirname, '../sql/schema.sql');
        const schemaSql = fs.readFileSync(schemaPath, 'utf8');

        // GO 단위로 분할하여 실행 (sqlcmd 스타일 대응)
        const batches = schemaSql
            .split(/^GO\s*$/gmi)
            .map(b => b.trim())
            .filter(b => b.length > 0 && !b.toUpperCase().startsWith('USE '));

        for (const batch of batches) {
            try {
                await pool.request().batch(batch);
            } catch (batchErr) {
                console.warn('[InitDB Batch Warning]:', batchErr.message);
            }
        }

        console.log('[InitDB] 테이블 생성 및 초기 샘플 데이터 적재 완료!');

        // 데이터 건수 확인
        const custCount = await pool.request().query('SELECT COUNT(1) AS CNT FROM TB_CUST');
        const itemCount = await pool.request().query('SELECT COUNT(1) AS CNT FROM TB_ITEM');
        const ordCount = await pool.request().query('SELECT COUNT(1) AS CNT FROM TB_ORD');

        console.log(`[InitDB] 확인 결과: 거래처(${custCount.recordset[0].CNT}건), 상품(${itemCount.recordset[0].CNT}건), 주문(${ordCount.recordset[0].CNT}건)`);
        process.exit(0);
    } catch (err) {
        console.error('[InitDB Error]:', err);
        process.exit(1);
    }
}

initDatabase();
