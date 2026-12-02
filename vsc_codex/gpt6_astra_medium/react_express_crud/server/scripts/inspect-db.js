import sql from 'mssql';
import { getConfig } from '../src/config.js';
const pool = await new sql.ConnectionPool(getConfig().db).connect();
try {
  const result = await pool.request().query(`
    SELECT t.name AS table_name,c.name AS column_name,d.definition FROM sys.default_constraints d
    JOIN sys.tables t ON t.object_id=d.parent_object_id
    JOIN sys.columns c ON c.object_id=t.object_id AND c.column_id=d.parent_column_id
    WHERE t.name IN ('TB_CUST','TB_ITEM','TB_ORD','TB_ORD_DTL');
    SELECT OBJECT_NAME(parent_object_id) AS table_name,name,definition FROM sys.check_constraints;
    SELECT name FROM sys.tables;
    SELECT TOP 5 CUST_ID,CUST_TYPE,USE_YN FROM dbo.TB_CUST;
    SELECT TOP 5 ITEM_CD,SALE_PRICE,STOCK_QTY,ITEM_STATUS,TAX_YN,USE_YN FROM dbo.TB_ITEM;
    SELECT DISTINCT ORD_STATUS,PAY_STATUS FROM dbo.TB_ORD;
    SELECT DISTINCT ITEM_STATUS FROM dbo.TB_ORD_DTL;
    SELECT OBJECT_NAME(parent_id) AS table_name,name FROM sys.triggers;
  `);
  console.log(JSON.stringify(result.recordsets, null, 2));
} finally {
  await pool.close();
}
