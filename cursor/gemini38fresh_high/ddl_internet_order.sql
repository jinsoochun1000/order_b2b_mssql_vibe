/*******************************************************************************
 * 인터넷주문사이트 데이터베이스 DDL 및 샘플 데이터
 * DBMS : MS-SQL (SQL Server)
 * 
 * 테이블 목록:
 *   1. TB_CUST    : 거래처 (고객 마스터)
 *   2. TB_ITEM    : 상품 (상품 마스터)
 *   3. TB_ORD     : 주문 (주문 기본 헤더)
 *   4. TB_ORD_DTL : 주문상세 (주문 품목 상세)
 *******************************************************************************/

-- =============================================================================
-- 0. 기존 테이블 삭제 (외래키 종속성 역순)
-- =============================================================================
IF OBJECT_ID('dbo.TB_ORD_DTL', 'U') IS NOT NULL DROP TABLE dbo.TB_ORD_DTL;
IF OBJECT_ID('dbo.TB_ORD', 'U')     IS NOT NULL DROP TABLE dbo.TB_ORD;
IF OBJECT_ID('dbo.TB_ITEM', 'U')    IS NOT NULL DROP TABLE dbo.TB_ITEM;
IF OBJECT_ID('dbo.TB_CUST', 'U')    IS NOT NULL DROP TABLE dbo.TB_CUST;
GO

-- =============================================================================
-- 1. TB_CUST (거래처)
-- =============================================================================
CREATE TABLE dbo.TB_CUST (
    CUST_ID         VARCHAR(20)     NOT NULL,               -- 거래처ID(코드)
    CUST_NM         NVARCHAR(100)   NOT NULL,               -- 거래처명/상호명
    CUST_TYPE       VARCHAR(10)     NOT NULL DEFAULT 'B2B', -- 거래처구분 (B2B:기업, B2C:개인 등)
    BIZ_NO          VARCHAR(12)     NULL,                   -- 사업자등록번호 (xxx-xx-xxxxx)
    CEO_NM          NVARCHAR(50)    NULL,                   -- 대표자명
    TEL_NO          VARCHAR(20)     NULL,                   -- 전화번호
    MOBILE_NO       VARCHAR(20)     NULL,                   -- 대표휴대폰번호
    EMAIL           VARCHAR(100)    NULL,                   -- 담당자 이메일
    POST_NO         VARCHAR(6)      NULL,                   -- 우편번호
    ADDR            NVARCHAR(200)   NULL,                   -- 기본주소
    ADDR_DTL        NVARCHAR(200)   NULL,                   -- 상세주소
    CREDIT_LIMIT    DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 여신한도금액
    USE_YN          CHAR(1)         NOT NULL DEFAULT 'Y',   -- 사용여부 (Y/N)
    REMARK          NVARCHAR(500)   NULL,                   -- 비고
    REG_ID          VARCHAR(30)     NOT NULL DEFAULT 'SYSTEM', -- 등록자ID
    REG_DT          DATETIME2       NOT NULL DEFAULT SYSDATETIME(), -- 등록일시
    MOD_ID          VARCHAR(30)     NULL,                   -- 수정자ID
    MOD_DT          DATETIME2       NULL,                   -- 수정일시

    CONSTRAINT PK_TB_CUST PRIMARY KEY CLUSTERED (CUST_ID),
    CONSTRAINT CK_TB_CUST_USE_YN CHECK (USE_YN IN ('Y', 'N'))
);
GO

-- 인덱스 생성
CREATE NONCLUSTERED INDEX IX_TB_CUST_NM ON dbo.TB_CUST (CUST_NM);
CREATE NONCLUSTERED INDEX IX_TB_CUST_BIZ_NO ON dbo.TB_CUST (BIZ_NO);
GO

-- 테이블 및 컬럼 코멘트 등록 (MS-SQL Extended Properties)
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'거래처(고객) 마스터' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_CUST';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'거래처ID(고유코드)' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_CUST', @level2type=N'COLUMN',@level2name=N'CUST_ID';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'거래처명(상호)' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_CUST', @level2type=N'COLUMN',@level2name=N'CUST_NM';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'거래처구분(B2B/B2C 등)' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_CUST', @level2type=N'COLUMN',@level2name=N'CUST_TYPE';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'사업자등록번호' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_CUST', @level2type=N'COLUMN',@level2name=N'BIZ_NO';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'사용여부(Y/N)' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_CUST', @level2type=N'COLUMN',@level2name=N'USE_YN';
GO

-- =============================================================================
-- 2. TB_ITEM (상품)
-- =============================================================================
CREATE TABLE dbo.TB_ITEM (
    ITEM_CD         VARCHAR(20)     NOT NULL,               -- 상품코드
    ITEM_NM         NVARCHAR(150)   NOT NULL,               -- 상품명
    ITEM_CATE       VARCHAR(20)     NULL,                   -- 상품분류코드
    ITEM_SPEC       NVARCHAR(100)   NULL,                   -- 규격/옵션
    ITEM_UNIT       NVARCHAR(20)    NOT NULL DEFAULT N'EA', -- 기본단위 (EA, BOX, SET 등)
    SUPPLY_PRICE    DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 공급원가
    SALE_PRICE      DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 표준판매가
    TAX_TYPE        VARCHAR(10)     NOT NULL DEFAULT 'TAX', -- 과세구분 (TAX:과세, FREE:면세)
    STOCK_QTY       INT             NOT NULL DEFAULT 0,     -- 현재재고수량
    SAFETY_STOCK    INT             NOT NULL DEFAULT 0,     -- 안전재고수량
    ITEM_STAT       VARCHAR(10)     NOT NULL DEFAULT '10',  -- 상품상태 (10:판매중, 20:일시품절, 90:단종)
    USE_YN          CHAR(1)         NOT NULL DEFAULT 'Y',   -- 사용여부 (Y/N)
    REMARK          NVARCHAR(500)   NULL,                   -- 상품설명 및 비고
    REG_ID          VARCHAR(30)     NOT NULL DEFAULT 'SYSTEM', -- 등록자ID
    REG_DT          DATETIME2       NOT NULL DEFAULT SYSDATETIME(), -- 등록일시
    MOD_ID          VARCHAR(30)     NULL,                   -- 수정자ID
    MOD_DT          DATETIME2       NULL,                   -- 수정일시

    CONSTRAINT PK_TB_ITEM PRIMARY KEY CLUSTERED (ITEM_CD),
    CONSTRAINT CK_TB_ITEM_USE_YN CHECK (USE_YN IN ('Y', 'N')),
    CONSTRAINT CK_TB_ITEM_PRICES CHECK (SUPPLY_PRICE >= 0 AND SALE_PRICE >= 0)
);
GO

-- 인덱스 생성
CREATE NONCLUSTERED INDEX IX_TB_ITEM_NM ON dbo.TB_ITEM (ITEM_NM);
CREATE NONCLUSTERED INDEX IX_TB_ITEM_CATE ON dbo.TB_ITEM (ITEM_CATE);
GO

-- 테이블 및 컬럼 코멘트 등록
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'상품 마스터' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ITEM';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'상품코드' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ITEM', @level2type=N'COLUMN',@level2name=N'ITEM_CD';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'상품명' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ITEM', @level2type=N'COLUMN',@level2name=N'ITEM_NM';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'표준판매가' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ITEM', @level2type=N'COLUMN',@level2name=N'SALE_PRICE';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'재고수량' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ITEM', @level2type=N'COLUMN',@level2name=N'STOCK_QTY';
GO

-- =============================================================================
-- 3. TB_ORD (주문)
-- =============================================================================
CREATE TABLE dbo.TB_ORD (
    ORD_NO          VARCHAR(25)     NOT NULL,               -- 주문번호 (예: ORD-20260927-0001)
    ORD_DT          DATETIME2       NOT NULL DEFAULT SYSDATETIME(), -- 주문일시
    CUST_ID         VARCHAR(20)     NOT NULL,               -- 주문거래처ID (FK)
    ORD_STAT        VARCHAR(10)     NOT NULL DEFAULT '10',  -- 주문상태 (10:주문접수, 20:결제완료, 30:배송준비, 40:배송중, 50:배송완료, 90:주문취소)
    
    -- 금액 관련
    TOT_ITEM_AMT    DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 총상품금액
    TOT_DISC_AMT    DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 총할인금액
    DELIV_FEE       DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 배송비
    TOT_PAY_AMT     DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 최종결제(주문)금액

    -- 결제 관련
    PAY_METHOD      VARCHAR(20)     NULL,                   -- 결제수단 (CARD:카드, BANK:계좌이체, VIRTUAL:가상계좌, CREDIT:외상여신)
    PAY_STAT        VARCHAR(10)     NOT NULL DEFAULT '00',  -- 결제상태 (00:미결제, 10:결제완료, 90:결제취소)
    PAY_DT          DATETIME2       NULL,                   -- 결제일시

    -- 수령인 및 배송지 정보
    RCVR_NM         NVARCHAR(50)    NOT NULL,               -- 수령인명
    RCVR_TEL        VARCHAR(20)     NULL,                   -- 수령인연락처
    RCVR_MOBILE     VARCHAR(20)     NOT NULL,               -- 수령인휴대폰
    RCVR_POST_NO    VARCHAR(6)      NOT NULL,               -- 배송지우편번호
    RCVR_ADDR       NVARCHAR(200)   NOT NULL,               -- 배송지기본주소
    RCVR_ADDR_DTL   NVARCHAR(200)   NULL,                   -- 배송지상세주소
    DELIV_REQ_MSG   NVARCHAR(300)   NULL,                   -- 배송요청사항
    
    REG_ID          VARCHAR(30)     NOT NULL DEFAULT 'SYSTEM', -- 등록자ID
    REG_DT          DATETIME2       NOT NULL DEFAULT SYSDATETIME(), -- 등록일시
    MOD_ID          VARCHAR(30)     NULL,                   -- 수정자ID
    MOD_DT          DATETIME2       NULL,                   -- 수정일시

    CONSTRAINT PK_TB_ORD PRIMARY KEY CLUSTERED (ORD_NO),
    CONSTRAINT FK_TB_ORD_CUST FOREIGN KEY (CUST_ID) REFERENCES dbo.TB_CUST (CUST_ID)
);
GO

-- 인덱스 생성
CREATE NONCLUSTERED INDEX IX_TB_ORD_CUST_ID ON dbo.TB_ORD (CUST_ID);
CREATE NONCLUSTERED INDEX IX_TB_ORD_DT ON dbo.TB_ORD (ORD_DT DESC);
CREATE NONCLUSTERED INDEX IX_TB_ORD_STAT ON dbo.TB_ORD (ORD_STAT);
GO

-- 테이블 및 컬럼 코멘트 등록
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문 기본(헤더) 테이블' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문번호' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD', @level2type=N'COLUMN',@level2name=N'ORD_NO';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문일시' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD', @level2type=N'COLUMN',@level2name=N'ORD_DT';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문거래처ID' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD', @level2type=N'COLUMN',@level2name=N'CUST_ID';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문상태(10:접수,20:결제완료,30:준비,40:배송중,50:완료,90:취소)' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD', @level2type=N'COLUMN',@level2name=N'ORD_STAT';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'최종결제(주문)금액' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD', @level2type=N'COLUMN',@level2name=N'TOT_PAY_AMT';
GO

-- =============================================================================
-- 4. TB_ORD_DTL (주문상세)
-- =============================================================================
CREATE TABLE dbo.TB_ORD_DTL (
    ORD_NO          VARCHAR(25)     NOT NULL,               -- 주문번호 (PK, FK)
    ORD_SEQ         INT             NOT NULL,               -- 주문순번 (PK, 1, 2, 3...)
    ITEM_CD         VARCHAR(20)     NOT NULL,               -- 상품코드 (FK)
    ITEM_NM         NVARCHAR(150)   NOT NULL,               -- 주문시점 상품명(스냅샷)
    ORD_QTY         INT             NOT NULL DEFAULT 1,     -- 주문수량
    SALE_PRICE      DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 주문시점 단가
    ORD_AMT         DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 주문금액 (ORD_QTY * SALE_PRICE)
    DISC_AMT        DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 품목별 할인금액
    REAL_ORD_AMT    DECIMAL(18, 0)  NOT NULL DEFAULT 0,     -- 실금액 (ORD_AMT - DISC_AMT)
    ORD_DTL_STAT    VARCHAR(10)     NOT NULL DEFAULT '10',  -- 품목별 처리상태 (10:정상접수, 90:품목취소 등)
    REG_ID          VARCHAR(30)     NOT NULL DEFAULT 'SYSTEM', -- 등록자ID
    REG_DT          DATETIME2       NOT NULL DEFAULT SYSDATETIME(), -- 등록일시
    MOD_ID          VARCHAR(30)     NULL,                   -- 수정자ID
    MOD_DT          DATETIME2       NULL,                   -- 수정일시

    CONSTRAINT PK_TB_ORD_DTL PRIMARY KEY CLUSTERED (ORD_NO, ORD_SEQ),
    CONSTRAINT FK_TB_ORD_DTL_ORD FOREIGN KEY (ORD_NO) REFERENCES dbo.TB_ORD (ORD_NO) ON DELETE CASCADE,
    CONSTRAINT FK_TB_ORD_DTL_ITEM FOREIGN KEY (ITEM_CD) REFERENCES dbo.TB_ITEM (ITEM_CD),
    CONSTRAINT CK_TB_ORD_DTL_QTY CHECK (ORD_QTY > 0)
);
GO

-- 인덱스 생성
CREATE NONCLUSTERED INDEX IX_TB_ORD_DTL_ITEM ON dbo.TB_ORD_DTL (ITEM_CD);
GO

-- 테이블 및 컬럼 코멘트 등록
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문 품목 상세 테이블' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD_DTL';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문번호' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD_DTL', @level2type=N'COLUMN',@level2name=N'ORD_NO';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문상세순번' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD_DTL', @level2type=N'COLUMN',@level2name=N'ORD_SEQ';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'상품코드' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD_DTL', @level2type=N'COLUMN',@level2name=N'ITEM_CD';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문시점 상품명' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD_DTL', @level2type=N'COLUMN',@level2name=N'ITEM_NM';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문수량' , @level0type=N'SCHEMA',@level0name=N'dbo', @level1type=N'TABLE',@level1name=N'TB_ORD_DTL', @level2type=N'COLUMN',@level2name=N'ORD_QTY';
GO

-- =============================================================================
-- 5. 샘플 데이터 INSERT
-- =============================================================================

-- 5-1. 거래처 샘플 데이터
INSERT INTO dbo.TB_CUST (CUST_ID, CUST_NM, CUST_TYPE, BIZ_NO, CEO_NM, TEL_NO, MOBILE_NO, EMAIL, POST_NO, ADDR, ADDR_DTL, CREDIT_LIMIT, USE_YN)
VALUES 
('CUST001', N'(주)한빛유통', 'B2B', '123-45-67890', N'홍길동', '02-123-4567', '010-1111-2222', 'hanbit@example.com', '06234', N'서울특별시 강남구 테헤란로 123', N'한빛빌딩 4층', 50000000, 'Y'),
('CUST002', N'가람상사',     'B2B', '234-56-78901', N'김영희', '031-987-6543', '010-3333-4444', 'karam@example.com', '13487', N'경기도 성남시 분당구 판교로 55', N'201호', 30000000, 'Y'),
('CUST003', N'개인고객(이순신)', 'B2C', NULL,            N'이순신', NULL,          '010-5555-6666', 'sunshin@example.com', '04100', N'서울특별시 마포구 마포대로 10', N'101동 502호', 0, 'Y');
GO

-- 5-2. 상품 샘플 데이터
INSERT INTO dbo.TB_ITEM (ITEM_CD, ITEM_NM, ITEM_CATE, ITEM_SPEC, ITEM_UNIT, SUPPLY_PRICE, SALE_PRICE, STOCK_QTY, SAFETY_STOCK, ITEM_STAT, USE_YN)
VALUES
('ITM-001', N'무선 블루투스 마우스', 'DIGITAL', N'블랙 / 2.4GHz 무선', N'EA', 12000, 25000, 150, 20, '10', 'Y'),
('ITM-002', N'기계식 게이밍 키보드', 'DIGITAL', N'적축 / 한글각인',     N'EA', 45000, 89000, 80,  10, '10', 'Y'),
('ITM-003', N'27인치 FHD 모니터',     'DISPLAY', N'75Hz / IPS 패널',     N'EA', 110000, 185000, 35,  5,  '10', 'Y'),
('ITM-004', N'인체공학 사무용 의자', 'FURNITURE', N'메쉬소재 / 팔걸이조절', N'EA', 75000, 149000, 20,  5,  '10', 'Y');
GO

-- 5-3. 주문 샘플 데이터
INSERT INTO dbo.TB_ORD (ORD_NO, ORD_DT, CUST_ID, ORD_STAT, TOT_ITEM_AMT, TOT_DISC_AMT, DELIV_FEE, TOT_PAY_AMT, PAY_METHOD, PAY_STAT, PAY_DT, RCVR_NM, RCVR_TEL, RCVR_MOBILE, RCVR_POST_NO, RCVR_ADDR, RCVR_ADDR_DTL, DELIV_REQ_MSG)
VALUES
('ORD-20260927-0001', '2026-09-27 10:15:00', 'CUST001', '20', 497000, 10000, 0, 487000, 'CARD', '10', '2026-09-27 10:17:30', N'홍길동', '02-123-4567', '010-1111-2222', '06234', N'서울특별시 강남구 테헤란로 123', N'한빛빌딩 4층 물류팀', N'부재 시 경비실에 맡겨주세요.'),
('ORD-20260927-0002', '2026-09-27 14:30:25', 'CUST002', '10', 89000, 0, 3000, 92000, 'BANK', '00', NULL, N'박대리', '031-987-6543', '010-9999-8888', '13487', N'경기도 성남시 분당구 판교로 55', N'201호 구매과', N'배송 전 연락 바랍니다.');
GO

-- 5-4. 주문상세 샘플 데이터
INSERT INTO dbo.TB_ORD_DTL (ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, ORD_QTY, SALE_PRICE, ORD_AMT, DISC_AMT, REAL_ORD_AMT, ORD_DTL_STAT)
VALUES
-- 주문 1번 상세 (마우스 5개, 키보드 3개, 모니터 1개)
('ORD-20260927-0001', 1, 'ITM-001', N'무선 블루투스 마우스', 5, 25000, 125000, 5000, 120000, '10'),
('ORD-20260927-0001', 2, 'ITM-002', N'기계식 게이밍 키보드', 3, 89000, 267000, 5000, 262000, '10'),
('ORD-20260927-0001', 3, 'ITM-003', N'27인치 FHD 모니터',     1, 105000, 105000, 0,    105000, '10'),

-- 주문 2번 상세 (키보드 1개)
('ORD-20260927-0002', 1, 'ITM-002', N'기계식 게이밍 키보드', 1, 89000, 89000, 0, 89000, '10');
GO

-- =============================================================================
-- 6. 검증용 조회 쿼리 샘플
-- =============================================================================
/*
-- 1) 특정 주문의 전체 내역 (거래처정보 + 주문기본 + 주문품목상세)
SELECT 
    O.ORD_NO,
    O.ORD_DT,
    O.ORD_STAT,
    C.CUST_ID,
    C.CUST_NM,
    D.ORD_SEQ,
    D.ITEM_CD,
    D.ITEM_NM,
    D.ORD_QTY,
    D.SALE_PRICE,
    D.REAL_ORD_AMT,
    O.TOT_PAY_AMT
FROM dbo.TB_ORD O
INNER JOIN dbo.TB_CUST C ON O.CUST_ID = C.CUST_ID
INNER JOIN dbo.TB_ORD_DTL D ON O.ORD_NO = D.ORD_NO
ORDER BY O.ORD_NO DESC, D.ORD_SEQ ASC;
*/
