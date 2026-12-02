/*
================================================================================
 인터넷주문사이트 샘플 DDL
 DBMS     : Microsoft SQL Server 2016 이상
 대상     : TB_CUST, TB_ITEM, TB_ORD, TB_ORD_DTL
 금액단위 : 원(KRW), DECIMAL(18, 0)
 실행     : 원하는 데이터베이스에서 본 스크립트 전체를 실행한다.
================================================================================
*/

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
GO

/* -----------------------------------------------------------------------------
   재실행을 위해 자식 테이블부터 제거
----------------------------------------------------------------------------- */
IF OBJECT_ID(N'dbo.TB_ORD_DTL', N'U') IS NOT NULL DROP TABLE dbo.TB_ORD_DTL;
IF OBJECT_ID(N'dbo.TB_ORD',     N'U') IS NOT NULL DROP TABLE dbo.TB_ORD;
IF OBJECT_ID(N'dbo.TB_ITEM',     N'U') IS NOT NULL DROP TABLE dbo.TB_ITEM;
IF OBJECT_ID(N'dbo.TB_CUST',    N'U') IS NOT NULL DROP TABLE dbo.TB_CUST;
GO

/* =============================================================================
   TB_CUST  거래처
   인터넷주문 주체. C = 고객(매출), S = 공급처(매입)
============================================================================= */
CREATE TABLE dbo.TB_CUST (
    CUSTOM_CD     VARCHAR(20)    NOT NULL,                 -- 거래처코드
    CUSTOM_NM     NVARCHAR(100)  NOT NULL,                 -- 거래처명
    CUSTOM_TYPE   CHAR(1)        NOT NULL,                 -- 거래처유형 (C:고객, S:공급처)
    BIZ_REG_NO    VARCHAR(12)    NULL,                     -- 사업자등록번호 (000-00-00000)
    CEO_NM        NVARCHAR(50)   NULL,                     -- 대표자명
    TEL_NO        VARCHAR(20)    NULL,                     -- 전화번호
    MOBILE_NO     VARCHAR(20)    NULL,                     -- 휴대전화번호
    EMAIL         VARCHAR(100)   NULL,                     -- 이메일
    ZIP_CD        VARCHAR(10)    NULL,                     -- 우편번호
    ADDR          NVARCHAR(200)  NULL,                     -- 주소
    ADDR_DTL      NVARCHAR(200)  NULL,                     -- 상세주소
    USE_YN        CHAR(1)        NOT NULL CONSTRAINT DF_TB_CUST_USE_YN DEFAULT ('Y'), -- 사용여부
    REMARK        NVARCHAR(500)  NULL,                     -- 비고
    REG_USER_ID   VARCHAR(30)    NOT NULL,                 -- 등록자
    REG_DT        DATETIME2(0)   NOT NULL CONSTRAINT DF_TB_CUST_REG_DT DEFAULT (SYSDATETIME()), -- 등록일시
    UPD_USER_ID   VARCHAR(30)    NULL,                     -- 수정자
    UPD_DT        DATETIME2(0)   NULL,                     -- 수정일시
    CONSTRAINT PK_TB_CUST PRIMARY KEY CLUSTERED (CUSTOM_CD),
    CONSTRAINT CK_TB_CUST_TYPE CHECK (CUSTOM_TYPE IN ('C', 'S')),
    CONSTRAINT CK_TB_CUST_USE_YN CHECK (USE_YN IN ('Y', 'N'))
);
GO

CREATE UNIQUE INDEX UX_TB_CUST_BIZ_REG_NO
    ON dbo.TB_CUST (BIZ_REG_NO)
    WHERE BIZ_REG_NO IS NOT NULL;
GO

CREATE INDEX IX_TB_CUST_NM
    ON dbo.TB_CUST (CUSTOM_NM);
GO

/* =============================================================================
   TB_ITEM  상품
   SALE_PRICE 는 부가세 별도 공급단가
============================================================================= */
CREATE TABLE dbo.TB_ITEM (
    GOODS_CD      VARCHAR(20)    NOT NULL,                 -- 상품코드
    GOODS_NM      NVARCHAR(200)  NOT NULL,                 -- 상품명
    GOODS_SPEC    NVARCHAR(100)  NULL,                     -- 규격
    UNIT_NM       NVARCHAR(20)   NULL,                     -- 단위
    SALE_PRICE    DECIMAL(18, 0) NOT NULL,                 -- 판매단가 (공급가, 원)
    TAX_YN        CHAR(1)        NOT NULL CONSTRAINT DF_TB_ITEM_TAX_YN DEFAULT ('Y'), -- 과세여부
    USE_YN        CHAR(1)        NOT NULL CONSTRAINT DF_TB_ITEM_USE_YN DEFAULT ('Y'), -- 사용여부
    REMARK        NVARCHAR(500)  NULL,                     -- 비고
    REG_USER_ID   VARCHAR(30)    NOT NULL,                 -- 등록자
    REG_DT        DATETIME2(0)   NOT NULL CONSTRAINT DF_TB_ITEM_REG_DT DEFAULT (SYSDATETIME()), -- 등록일시
    UPD_USER_ID   VARCHAR(30)    NULL,                     -- 수정자
    UPD_DT        DATETIME2(0)   NULL,                     -- 수정일시
    CONSTRAINT PK_TB_ITEM PRIMARY KEY CLUSTERED (GOODS_CD),
    CONSTRAINT CK_TB_ITEM_SALE_PRICE CHECK (SALE_PRICE >= 0),
    CONSTRAINT CK_TB_ITEM_TAX_YN CHECK (TAX_YN IN ('Y', 'N')),
    CONSTRAINT CK_TB_ITEM_USE_YN CHECK (USE_YN IN ('Y', 'N'))
);
GO

CREATE INDEX IX_TB_ITEM_NM
    ON dbo.TB_ITEM (GOODS_NM);
GO

/* =============================================================================
   TB_ORD  주문
   주문상태 ORDER_STAT
     10 주문접수 / 20 결제완료 / 30 배송중 / 40 배송완료 / 90 주문취소
   결제구분 PAY_TYPE
     CARD 카드 / BANK 계좌이체 / VBANK 가상계좌 / CASH 현금
   금액은 상세 합계를 헤더에 보관한다. 주문 시점 금액을 유지하기 위해 상품단가를 다시 읽지 않는다.
============================================================================= */
CREATE TABLE dbo.TB_ORD (
    ORDER_NO        VARCHAR(20)    NOT NULL,               -- 주문번호
    ORDER_DT        DATE           NOT NULL,               -- 주문일자
    CUSTOM_CD       VARCHAR(20)    NOT NULL,               -- 거래처코드
    ORDER_STAT      CHAR(2)        NOT NULL CONSTRAINT DF_TB_ORD_STAT DEFAULT ('10'), -- 주문상태
    ORDER_NM        NVARCHAR(50)   NOT NULL,               -- 주문자명
    ORDER_TEL       VARCHAR(20)    NULL,                   -- 주문자연락처
    PAY_TYPE        VARCHAR(10)    NULL,                   -- 결제구분
    DELIV_NM        NVARCHAR(50)   NULL,                   -- 수령인
    DELIV_TEL       VARCHAR(20)    NULL,                   -- 수령인연락처
    DELIV_ZIP_CD    VARCHAR(10)    NULL,                   -- 배송우편번호
    DELIV_ADDR      NVARCHAR(200)  NULL,                   -- 배송주소
    DELIV_ADDR_DTL  NVARCHAR(200)  NULL,                   -- 배송상세주소
    SUPPLY_AMT      DECIMAL(18, 0) NOT NULL,               -- 공급가액 합계
    VAT_AMT         DECIMAL(18, 0) NOT NULL,               -- 부가세 합계
    TOT_AMT         DECIMAL(18, 0) NOT NULL,               -- 총주문금액
    REMARK          NVARCHAR(500)  NULL,                   -- 비고
    REG_USER_ID     VARCHAR(30)    NOT NULL,               -- 등록자
    REG_DT          DATETIME2(0)   NOT NULL CONSTRAINT DF_TB_ORD_REG_DT DEFAULT (SYSDATETIME()), -- 등록일시
    UPD_USER_ID     VARCHAR(30)    NULL,                   -- 수정자
    UPD_DT          DATETIME2(0)   NULL,                   -- 수정일시
    CONSTRAINT PK_TB_ORD PRIMARY KEY CLUSTERED (ORDER_NO),
    CONSTRAINT FK_TB_ORD_CUST FOREIGN KEY (CUSTOM_CD)
        REFERENCES dbo.TB_CUST (CUSTOM_CD),
    CONSTRAINT CK_TB_ORD_STAT CHECK (ORDER_STAT IN ('10', '20', '30', '40', '90')),
    CONSTRAINT CK_TB_ORD_PAY_TYPE CHECK (PAY_TYPE IS NULL OR PAY_TYPE IN ('CARD', 'BANK', 'VBANK', 'CASH')),
    CONSTRAINT CK_TB_ORD_AMT CHECK (
        SUPPLY_AMT >= 0
        AND VAT_AMT >= 0
        AND TOT_AMT >= 0
        AND TOT_AMT = SUPPLY_AMT + VAT_AMT
    )
);
GO

CREATE INDEX IX_TB_ORD_CUST_DT
    ON dbo.TB_ORD (CUSTOM_CD, ORDER_DT);
GO

CREATE INDEX IX_TB_ORD_DT
    ON dbo.TB_ORD (ORDER_DT, ORDER_STAT);
GO

/* =============================================================================
   TB_ORD_DTL  주문상세
   PK = 주문번호 + 순번
   UNIT_PRICE / SUPPLY_AMT 는 부가세 별도. AMT = SUPPLY_AMT + VAT_AMT
============================================================================= */
CREATE TABLE dbo.TB_ORD_DTL (
    ORDER_NO      VARCHAR(20)    NOT NULL,                 -- 주문번호
    ORDER_SEQ     INT            NOT NULL,                 -- 주문순번
    GOODS_CD      VARCHAR(20)    NOT NULL,                 -- 상품코드
    QTY           DECIMAL(12, 2) NOT NULL,                 -- 수량
    UNIT_PRICE    DECIMAL(18, 0) NOT NULL,                 -- 단가 (공급가, 원)
    SUPPLY_AMT    DECIMAL(18, 0) NOT NULL,                 -- 공급가액
    VAT_AMT       DECIMAL(18, 0) NOT NULL,                 -- 부가세
    AMT           DECIMAL(18, 0) NOT NULL,                 -- 금액 (공급가액 + 부가세)
    REMARK        NVARCHAR(200)  NULL,                     -- 비고
    CONSTRAINT PK_TB_ORD_DTL PRIMARY KEY CLUSTERED (ORDER_NO, ORDER_SEQ),
    CONSTRAINT FK_TB_ORD_DTL_ORDER FOREIGN KEY (ORDER_NO)
        REFERENCES dbo.TB_ORD (ORDER_NO)
        ON DELETE CASCADE,
    CONSTRAINT FK_TB_ORD_DTL_ITEM FOREIGN KEY (GOODS_CD)
        REFERENCES dbo.TB_ITEM (GOODS_CD),
    CONSTRAINT CK_TB_ORD_DTL_SEQ CHECK (ORDER_SEQ > 0),
    CONSTRAINT CK_TB_ORD_DTL_QTY CHECK (QTY > 0),
    CONSTRAINT CK_TB_ORD_DTL_AMT CHECK (
        UNIT_PRICE >= 0
        AND SUPPLY_AMT >= 0
        AND VAT_AMT >= 0
        AND AMT >= 0
        AND AMT = SUPPLY_AMT + VAT_AMT
    )
);
GO

CREATE INDEX IX_TB_ORD_DTL_ITEM
    ON dbo.TB_ORD_DTL (GOODS_CD);
GO

/* =============================================================================
   확장 속성 (SSMS 설명)
============================================================================= */
EXEC sys.sp_addextendedproperty @name = N'MS_Description', @value = N'거래처',
    @level0type = N'SCHEMA', @level0name = N'dbo', @level1type = N'TABLE', @level1name = N'TB_CUST';
EXEC sys.sp_addextendedproperty @name = N'MS_Description', @value = N'상품',
    @level0type = N'SCHEMA', @level0name = N'dbo', @level1type = N'TABLE', @level1name = N'TB_ITEM';
EXEC sys.sp_addextendedproperty @name = N'MS_Description', @value = N'주문',
    @level0type = N'SCHEMA', @level0name = N'dbo', @level1type = N'TABLE', @level1name = N'TB_ORD';
EXEC sys.sp_addextendedproperty @name = N'MS_Description', @value = N'주문상세',
    @level0type = N'SCHEMA', @level0name = N'dbo', @level1type = N'TABLE', @level1name = N'TB_ORD_DTL';
GO

/* =============================================================================
   샘플 데이터
   단가·공급가액은 부가세 별도, 과세 상품 부가세는 공급가액의 10%
============================================================================= */
INSERT INTO dbo.TB_CUST (
    CUSTOM_CD, CUSTOM_NM, CUSTOM_TYPE, BIZ_REG_NO, CEO_NM,
    TEL_NO, MOBILE_NO, EMAIL, ZIP_CD, ADDR, ADDR_DTL, REG_USER_ID
) VALUES
    ('C0001', N'주식회사 한빛마트', 'C', '123-45-67890', N'박한빛',
     '02-1234-5678', '010-1111-2222', 'order@hanbit.example', '06236',
     N'서울특별시 강남구 테헤란로 123', N'한빛빌딩 5층', 'SYSTEM'),
    ('C0002', N'김서연', 'C', NULL, NULL,
     NULL, '010-3333-4444', 'seoyeon@example.com', '04524',
     N'서울특별시 중구 세종대로 110', N'101동 1203호', 'SYSTEM'),
    ('S0001', N'오피스라인', 'S', '234-56-78901', N'이공급',
     '031-555-0101', '010-5555-6666', 'sales@officeline.example', '13494',
     N'경기도 성남시 분당구 판교역로 166', N'물류센터', 'SYSTEM');

INSERT INTO dbo.TB_ITEM (
    GOODS_CD, GOODS_NM, GOODS_SPEC, UNIT_NM, SALE_PRICE, TAX_YN, REG_USER_ID
) VALUES
    ('G0001', N'무선 마우스',   N'블랙 / 2.4GHz', N'EA', 15000, 'Y', 'SYSTEM'),
    ('G0002', N'기계식 키보드', N'청축 / 텐키리스', N'EA', 89000, 'Y', 'SYSTEM'),
    ('G0003', N'USB-C 허브',    N'4포트',          N'EA', 12000, 'Y', 'SYSTEM');

/* 주문 202609270001 : 한빛마트, 결제완료
   마우스 2개  공급 30,000  부가세 3,000  금액 33,000
   키보드 1개  공급 89,000  부가세 8,900  금액 97,900
   합계        공급 119,000 부가세 11,900 금액 130,900
*/
INSERT INTO dbo.TB_ORD (
    ORDER_NO, ORDER_DT, CUSTOM_CD, ORDER_STAT, ORDER_NM, ORDER_TEL, PAY_TYPE,
    DELIV_NM, DELIV_TEL, DELIV_ZIP_CD, DELIV_ADDR, DELIV_ADDR_DTL,
    SUPPLY_AMT, VAT_AMT, TOT_AMT, REG_USER_ID
) VALUES (
    '202609270001', '2026-09-27', 'C0001', '20', N'박한빛', '010-1111-2222', 'CARD',
    N'한빛마트 물류팀', '02-1234-5678', '06236',
    N'서울특별시 강남구 테헤란로 123', N'지하 1층 하역장',
    119000, 11900, 130900, 'SYSTEM'
);

INSERT INTO dbo.TB_ORD_DTL (
    ORDER_NO, ORDER_SEQ, GOODS_CD, QTY, UNIT_PRICE, SUPPLY_AMT, VAT_AMT, AMT
) VALUES
    ('202609270001', 1, 'G0001', 2, 15000, 30000, 3000, 33000),
    ('202609270001', 2, 'G0002', 1, 89000, 89000, 8900, 97900);

/* 주문 202609270002 : 김서연, 주문접수
   허브 3개  공급 36,000  부가세 3,600  금액 39,600
*/
INSERT INTO dbo.TB_ORD (
    ORDER_NO, ORDER_DT, CUSTOM_CD, ORDER_STAT, ORDER_NM, ORDER_TEL, PAY_TYPE,
    DELIV_NM, DELIV_TEL, DELIV_ZIP_CD, DELIV_ADDR, DELIV_ADDR_DTL,
    SUPPLY_AMT, VAT_AMT, TOT_AMT, REG_USER_ID
) VALUES (
    '202609270002', '2026-09-27', 'C0002', '10', N'김서연', '010-3333-4444', 'VBANK',
    N'김서연', '010-3333-4444', '04524',
    N'서울특별시 중구 세종대로 110', N'101동 1203호',
    36000, 3600, 39600, 'SYSTEM'
);

INSERT INTO dbo.TB_ORD_DTL (
    ORDER_NO, ORDER_SEQ, GOODS_CD, QTY, UNIT_PRICE, SUPPLY_AMT, VAT_AMT, AMT
) VALUES
    ('202609270002', 1, 'G0003', 3, 12000, 36000, 3600, 39600);
GO
