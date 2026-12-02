SELECT
    O.ORD_NO     AS [주문번호],
    O.ORD_DT     AS [주문일자],
    C.CUST_NM    AS [주문고객/거래처],
    O.ORD_STATUS AS [주문상태],
    D.ORD_SEQ    AS [순번],
    D.ITEM_CD    AS [상품코드],
    D.ITEM_NM    AS [상품명],
    D.SALE_PRICE AS [단가],
    D.ORD_QTY    AS [수량],
    D.ORD_AMT    AS [상세합계금액],
    O.PAY_AMT    AS [총결제금액]
FROM dbo.TB_ORD O
INNER JOIN dbo.TB_CUST C ON O.CUST_ID = C.CUST_ID
INNER JOIN dbo.TB_ORD_DTL D ON O.ORD_NO = D.ORD_NO
ORDER BY O.ORD_NO DESC, D.ORD_SEQ ASC;
