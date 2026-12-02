/* =====================================================================
   인터넷주문사이트 DB - 테이블 생성 DDL
   DBMS   : Microsoft SQL Server 2016 이상
   테이블 : TB_CUST(거래처), TB_ITEM(상품), TB_ORD(주문), TB_ORD_DTL(주문상세)
   ===================================================================== */

SET NOCOUNT ON;
GO

/* ---------------------------------------------------------------------
   기존 테이블 삭제 (FK 참조 순서: 자식 -> 부모)
   --------------------------------------------------------------------- */
DROP TABLE IF EXISTS dbo.TB_ORD_DTL;
DROP TABLE IF EXISTS dbo.TB_ORD;
DROP TABLE IF EXISTS dbo.TB_ITEM;
DROP TABLE IF EXISTS dbo.TB_CUST;
GO

/* =====================================================================
   1. TB_CUST : 거래처
   ===================================================================== */
CREATE TABLE dbo.TB_CUST (
    CUST_ID     VARCHAR(20)     NOT NULL,                   -- 거래처ID
    CUST_NM     NVARCHAR(100)   NOT NULL,                   -- 거래처명
    CUST_GB     CHAR(2)         NOT NULL CONSTRAINT DF_TB_CUST_CUST_GB DEFAULT ('01'), -- 거래처구분 (01:개인, 02:법인)
    BIZ_NO      VARCHAR(12)     NULL,                       -- 사업자등록번호
    CEO_NM      NVARCHAR(50)    NULL,                       -- 대표자명
    TEL_NO      VARCHAR(20)     NULL,                       -- 전화번호
    EMAIL       VARCHAR(100)    NULL,                       -- 이메일
    ZIP_CD      VARCHAR(10)     NULL,                       -- 우편번호
    ADDR        NVARCHAR(200)   NULL,                       -- 주소
    ADDR_DTL    NVARCHAR(200)   NULL,                       -- 상세주소
    USE_YN      CHAR(1)         NOT NULL CONSTRAINT DF_TB_CUST_USE_YN DEFAULT ('Y'), -- 사용여부
    REG_ID      VARCHAR(20)     NULL,                       -- 등록자
    REG_DT      DATETIME2(0)    NOT NULL CONSTRAINT DF_TB_CUST_REG_DT DEFAULT (SYSDATETIME()), -- 등록일시
    UPD_ID      VARCHAR(20)     NULL,                       -- 수정자
    UPD_DT      DATETIME2(0)    NULL,                       -- 수정일시
    CONSTRAINT PK_TB_CUST PRIMARY KEY CLUSTERED (CUST_ID),
    CONSTRAINT CK_TB_CUST_CUST_GB CHECK (CUST_GB IN ('01', '02')),
    CONSTRAINT CK_TB_CUST_USE_YN  CHECK (USE_YN IN ('Y', 'N'))
);
GO

CREATE INDEX IX_TB_CUST_CUST_NM ON dbo.TB_CUST (CUST_NM);
GO

/* =====================================================================
   2. TB_ITEM : 상품
   ===================================================================== */
CREATE TABLE dbo.TB_ITEM (
    ITEM_CD     VARCHAR(20)     NOT NULL,                   -- 상품코드
    ITEM_NM     NVARCHAR(200)   NOT NULL,                   -- 상품명
    CATE_CD     VARCHAR(10)     NULL,                       -- 카테고리코드
    ITEM_SPEC   NVARCHAR(200)   NULL,                       -- 규격
    UNIT        NVARCHAR(10)    NULL,                       -- 단위
    UNIT_PRICE  DECIMAL(15, 2)  NOT NULL CONSTRAINT DF_TB_ITEM_UNIT_PRICE DEFAULT (0), -- 판매단가
    STOCK_QTY   INT             NOT NULL CONSTRAINT DF_TB_ITEM_STOCK_QTY  DEFAULT (0), -- 재고수량
    ITEM_DESC   NVARCHAR(MAX)   NULL,                       -- 상품설명
    USE_YN      CHAR(1)         NOT NULL CONSTRAINT DF_TB_ITEM_USE_YN DEFAULT ('Y'), -- 사용(판매)여부
    REG_ID      VARCHAR(20)     NULL,                       -- 등록자
    REG_DT      DATETIME2(0)    NOT NULL CONSTRAINT DF_TB_ITEM_REG_DT DEFAULT (SYSDATETIME()), -- 등록일시
    UPD_ID      VARCHAR(20)     NULL,                       -- 수정자
    UPD_DT      DATETIME2(0)    NULL,                       -- 수정일시
    CONSTRAINT PK_TB_ITEM PRIMARY KEY CLUSTERED (ITEM_CD),
    CONSTRAINT CK_TB_ITEM_UNIT_PRICE CHECK (UNIT_PRICE >= 0),
    CONSTRAINT CK_TB_ITEM_STOCK_QTY  CHECK (STOCK_QTY >= 0),
    CONSTRAINT CK_TB_ITEM_USE_YN     CHECK (USE_YN IN ('Y', 'N'))
);
GO

CREATE INDEX IX_TB_ITEM_ITEM_NM ON dbo.TB_ITEM (ITEM_NM);
CREATE INDEX IX_TB_ITEM_CATE_CD ON dbo.TB_ITEM (CATE_CD);
GO

/* =====================================================================
   3. TB_ORD : 주문
   ===================================================================== */
CREATE TABLE dbo.TB_ORD (
    ORD_NO      VARCHAR(20)     NOT NULL,                   -- 주문번호
    ORD_DT      DATETIME2(0)    NOT NULL CONSTRAINT DF_TB_ORD_ORD_DT DEFAULT (SYSDATETIME()), -- 주문일시
    CUST_ID     VARCHAR(20)     NOT NULL,                   -- 거래처ID
    ORD_STAT    CHAR(2)         NOT NULL CONSTRAINT DF_TB_ORD_ORD_STAT DEFAULT ('10'), -- 주문상태 (10:주문접수, 20:결제완료, 30:배송중, 40:배송완료, 90:주문취소)
    TOT_AMT     DECIMAL(15, 2)  NOT NULL CONSTRAINT DF_TB_ORD_TOT_AMT DEFAULT (0), -- 총주문금액
    PAY_METHOD  CHAR(2)         NULL,                       -- 결제수단 (01:카드, 02:계좌이체, 03:무통장입금)
    RCV_NM      NVARCHAR(50)    NULL,                       -- 수령인명
    RCV_TEL_NO  VARCHAR(20)     NULL,                       -- 수령인연락처
    DLV_ZIP_CD  VARCHAR(10)     NULL,                       -- 배송지우편번호
    DLV_ADDR    NVARCHAR(200)   NULL,                       -- 배송지주소
    DLV_ADDR_DTL NVARCHAR(200)  NULL,                       -- 배송지상세주소
    REMARK      NVARCHAR(500)   NULL,                       -- 비고(배송요청사항)
    REG_ID      VARCHAR(20)     NULL,                       -- 등록자
    REG_DT      DATETIME2(0)    NOT NULL CONSTRAINT DF_TB_ORD_REG_DT DEFAULT (SYSDATETIME()), -- 등록일시
    UPD_ID      VARCHAR(20)     NULL,                       -- 수정자
    UPD_DT      DATETIME2(0)    NULL,                       -- 수정일시
    CONSTRAINT PK_TB_ORD PRIMARY KEY CLUSTERED (ORD_NO),
    CONSTRAINT FK_TB_ORD_CUST_ID FOREIGN KEY (CUST_ID) REFERENCES dbo.TB_CUST (CUST_ID),
    CONSTRAINT CK_TB_ORD_ORD_STAT   CHECK (ORD_STAT IN ('10', '20', '30', '40', '90')),
    CONSTRAINT CK_TB_ORD_PAY_METHOD CHECK (PAY_METHOD IS NULL OR PAY_METHOD IN ('01', '02', '03')),
    CONSTRAINT CK_TB_ORD_TOT_AMT    CHECK (TOT_AMT >= 0)
);
GO

CREATE INDEX IX_TB_ORD_CUST_ID ON dbo.TB_ORD (CUST_ID, ORD_DT DESC);
CREATE INDEX IX_TB_ORD_ORD_DT  ON dbo.TB_ORD (ORD_DT DESC);
GO

/* =====================================================================
   4. TB_ORD_DTL : 주문상세
   ===================================================================== */
CREATE TABLE dbo.TB_ORD_DTL (
    ORD_NO      VARCHAR(20)     NOT NULL,                   -- 주문번호
    ORD_SEQ     INT             NOT NULL,                   -- 주문순번
    ITEM_CD     VARCHAR(20)     NOT NULL,                   -- 상품코드
    ORD_QTY     INT             NOT NULL,                   -- 주문수량
    UNIT_PRICE  DECIMAL(15, 2)  NOT NULL,                   -- 주문단가 (주문 시점 단가)
    ORD_AMT     AS (CAST(ORD_QTY * UNIT_PRICE AS DECIMAL(15, 2))) PERSISTED, -- 주문금액 (수량 * 단가)
    REG_ID      VARCHAR(20)     NULL,                       -- 등록자
    REG_DT      DATETIME2(0)    NOT NULL CONSTRAINT DF_TB_ORD_DTL_REG_DT DEFAULT (SYSDATETIME()), -- 등록일시
    UPD_ID      VARCHAR(20)     NULL,                       -- 수정자
    UPD_DT      DATETIME2(0)    NULL,                       -- 수정일시
    CONSTRAINT PK_TB_ORD_DTL PRIMARY KEY CLUSTERED (ORD_NO, ORD_SEQ),
    CONSTRAINT FK_TB_ORD_DTL_ORD_NO  FOREIGN KEY (ORD_NO)  REFERENCES dbo.TB_ORD (ORD_NO) ON DELETE CASCADE,
    CONSTRAINT FK_TB_ORD_DTL_ITEM_CD FOREIGN KEY (ITEM_CD) REFERENCES dbo.TB_ITEM (ITEM_CD),
    CONSTRAINT CK_TB_ORD_DTL_ORD_QTY    CHECK (ORD_QTY > 0),
    CONSTRAINT CK_TB_ORD_DTL_UNIT_PRICE CHECK (UNIT_PRICE >= 0)
);
GO

CREATE INDEX IX_TB_ORD_DTL_ITEM_CD ON dbo.TB_ORD_DTL (ITEM_CD);
GO

/* =====================================================================
   테이블 / 컬럼 설명 (MS_Description 확장 속성)
   ===================================================================== */
DECLARE @desc TABLE (TBL SYSNAME, COL SYSNAME NULL, TXT NVARCHAR(200));

INSERT INTO @desc (TBL, COL, TXT) VALUES
 ('TB_CUST', NULL,        N'거래처')
,('TB_CUST', 'CUST_ID',   N'거래처ID')
,('TB_CUST', 'CUST_NM',   N'거래처명')
,('TB_CUST', 'CUST_GB',   N'거래처구분 (01:개인, 02:법인)')
,('TB_CUST', 'BIZ_NO',    N'사업자등록번호')
,('TB_CUST', 'CEO_NM',    N'대표자명')
,('TB_CUST', 'TEL_NO',    N'전화번호')
,('TB_CUST', 'EMAIL',     N'이메일')
,('TB_CUST', 'ZIP_CD',    N'우편번호')
,('TB_CUST', 'ADDR',      N'주소')
,('TB_CUST', 'ADDR_DTL',  N'상세주소')
,('TB_CUST', 'USE_YN',    N'사용여부 (Y/N)')
,('TB_CUST', 'REG_ID',    N'등록자')
,('TB_CUST', 'REG_DT',    N'등록일시')
,('TB_CUST', 'UPD_ID',    N'수정자')
,('TB_CUST', 'UPD_DT',    N'수정일시')

,('TB_ITEM', NULL,        N'상품')
,('TB_ITEM', 'ITEM_CD',   N'상품코드')
,('TB_ITEM', 'ITEM_NM',   N'상품명')
,('TB_ITEM', 'CATE_CD',   N'카테고리코드')
,('TB_ITEM', 'ITEM_SPEC', N'규격')
,('TB_ITEM', 'UNIT',      N'단위')
,('TB_ITEM', 'UNIT_PRICE',N'판매단가')
,('TB_ITEM', 'STOCK_QTY', N'재고수량')
,('TB_ITEM', 'ITEM_DESC', N'상품설명')
,('TB_ITEM', 'USE_YN',    N'사용(판매)여부 (Y/N)')
,('TB_ITEM', 'REG_ID',    N'등록자')
,('TB_ITEM', 'REG_DT',    N'등록일시')
,('TB_ITEM', 'UPD_ID',    N'수정자')
,('TB_ITEM', 'UPD_DT',    N'수정일시')

,('TB_ORD', NULL,           N'주문')
,('TB_ORD', 'ORD_NO',       N'주문번호')
,('TB_ORD', 'ORD_DT',       N'주문일시')
,('TB_ORD', 'CUST_ID',      N'거래처ID')
,('TB_ORD', 'ORD_STAT',     N'주문상태 (10:주문접수, 20:결제완료, 30:배송중, 40:배송완료, 90:주문취소)')
,('TB_ORD', 'TOT_AMT',      N'총주문금액')
,('TB_ORD', 'PAY_METHOD',   N'결제수단 (01:카드, 02:계좌이체, 03:무통장입금)')
,('TB_ORD', 'RCV_NM',       N'수령인명')
,('TB_ORD', 'RCV_TEL_NO',   N'수령인연락처')
,('TB_ORD', 'DLV_ZIP_CD',   N'배송지우편번호')
,('TB_ORD', 'DLV_ADDR',     N'배송지주소')
,('TB_ORD', 'DLV_ADDR_DTL', N'배송지상세주소')
,('TB_ORD', 'REMARK',       N'비고(배송요청사항)')
,('TB_ORD', 'REG_ID',       N'등록자')
,('TB_ORD', 'REG_DT',       N'등록일시')
,('TB_ORD', 'UPD_ID',       N'수정자')
,('TB_ORD', 'UPD_DT',       N'수정일시')

,('TB_ORD_DTL', NULL,         N'주문상세')
,('TB_ORD_DTL', 'ORD_NO',     N'주문번호')
,('TB_ORD_DTL', 'ORD_SEQ',    N'주문순번')
,('TB_ORD_DTL', 'ITEM_CD',    N'상품코드')
,('TB_ORD_DTL', 'ORD_QTY',    N'주문수량')
,('TB_ORD_DTL', 'UNIT_PRICE', N'주문단가 (주문 시점 단가)')
,('TB_ORD_DTL', 'ORD_AMT',    N'주문금액 (수량 * 단가, 계산열)')
,('TB_ORD_DTL', 'REG_ID',     N'등록자')
,('TB_ORD_DTL', 'REG_DT',     N'등록일시')
,('TB_ORD_DTL', 'UPD_ID',     N'수정자')
,('TB_ORD_DTL', 'UPD_DT',     N'수정일시');

DECLARE @tbl SYSNAME, @col SYSNAME, @txt NVARCHAR(200);
DECLARE cur CURSOR LOCAL FAST_FORWARD FOR SELECT TBL, COL, TXT FROM @desc;
OPEN cur;
FETCH NEXT FROM cur INTO @tbl, @col, @txt;
WHILE @@FETCH_STATUS = 0
BEGIN
    IF @col IS NULL
        EXEC sys.sp_addextendedproperty
             @name = N'MS_Description', @value = @txt,
             @level0type = N'SCHEMA', @level0name = N'dbo',
             @level1type = N'TABLE',  @level1name = @tbl;
    ELSE
        EXEC sys.sp_addextendedproperty
             @name = N'MS_Description', @value = @txt,
             @level0type = N'SCHEMA', @level0name = N'dbo',
             @level1type = N'TABLE',  @level1name = @tbl,
             @level2type = N'COLUMN', @level2name = @col;

    FETCH NEXT FROM cur INTO @tbl, @col, @txt;
END
CLOSE cur;
DEALLOCATE cur;
GO
