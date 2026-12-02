-- ============================================================================
-- 인터넷 주문 시스템 MS-SQL DDL 및 샘플 데이터 스크립트
-- 대상 테이블 (테이블명 변경 반영):
--   1. TB_CUST    : 거래처/고객 마스터 (기존 TB_CUSTOM)
--   2. TB_ITEM    : 상품 마스터       (기존 TB_GOODS)
--   3. TB_ORD     : 주문 마스터       (기존 TB_ORDER)
--   4. TB_ORD_DTL : 주문 상세         (기존 TB_ORDER_DTL)
-- 작성일자: 2026-09-27
-- DBMS: MS-SQL Server
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. 기존 테이블 삭제 (외래키 종속성 역순)
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.TB_ORD_DTL', 'U') IS NOT NULL DROP TABLE dbo.TB_ORD_DTL;
IF OBJECT_ID('dbo.TB_ORD', 'U')     IS NOT NULL DROP TABLE dbo.TB_ORD;
IF OBJECT_ID('dbo.TB_ITEM', 'U')    IS NOT NULL DROP TABLE dbo.TB_ITEM;
IF OBJECT_ID('dbo.TB_CUST', 'U')    IS NOT NULL DROP TABLE dbo.TB_CUST;
GO

-- ----------------------------------------------------------------------------
-- 1. TB_CUST (거래처/고객 마스터)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.TB_CUST (
    CUST_ID         VARCHAR(20)         NOT NULL,                 -- 거래처/고객 코드 (PK)
    CUST_NM         NVARCHAR(100)       NOT NULL,                 -- 거래처명 / 고객명
    CUST_TYPE       VARCHAR(10)         NOT NULL DEFAULT 'BIZ',   -- 고객 구분 ('BIZ': 사업자, 'IND': 개인)
    BIZ_NO          VARCHAR(20)         NULL,                     -- 사업자등록번호 / 식별번호
    CEO_NM          NVARCHAR(50)        NULL,                     -- 대표자명
    TEL_NO          VARCHAR(20)         NULL,                     -- 전화번호
    HP_NO           VARCHAR(20)         NULL,                     -- 휴대전화번호
    EMAIL           VARCHAR(100)        NULL,                     -- 이메일
    ZIP_CODE        VARCHAR(10)         NULL,                     -- 우편번호
    ADDR_BASIC      NVARCHAR(200)       NULL,                     -- 기본주소
    ADDR_DETAIL     NVARCHAR(200)       NULL,                     -- 상세주소
    CREDIT_LIMIT    DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 여신한도액
    USE_YN          CHAR(1)             NOT NULL DEFAULT 'Y',     -- 사용여부 (Y/N)
    REG_DT          DATETIME2(0)        NOT NULL DEFAULT GETDATE(),-- 등록일시
    REG_USER_ID     VARCHAR(20)         NULL,                     -- 등록자ID
    MOD_DT          DATETIME2(0)        NULL,                     -- 수정일시
    MOD_USER_ID     VARCHAR(20)         NULL,                     -- 수정자ID

    CONSTRAINT PK_TB_CUST PRIMARY KEY CLUSTERED (CUST_ID),
    CONSTRAINT CK_TB_CUST_USE_YN CHECK (USE_YN IN ('Y', 'N')),
    CONSTRAINT CK_TB_CUST_TYPE CHECK (CUST_TYPE IN ('BIZ', 'IND'))
);
GO

-- ----------------------------------------------------------------------------
-- 2. TB_ITEM (상품 마스터)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.TB_ITEM (
    ITEM_CD         VARCHAR(20)         NOT NULL,                 -- 상품코드 (PK)
    ITEM_NM         NVARCHAR(150)       NOT NULL,                 -- 상품명
    CATE_CD         VARCHAR(20)         NULL,                     -- 카테고리/분류코드
    SUPPLIER_ID     VARCHAR(20)         NULL,                     -- 공급업체(거래처) 코드 (FK)
    STANDARD        NVARCHAR(100)       NULL,                     -- 규격 / 단위 (예: BOX, EA)
    COST_PRICE      DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 매입원가
    SALE_PRICE      DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 판매단가
    STOCK_QTY       INT                 NOT NULL DEFAULT 0,       -- 현재재고수량
    ITEM_STATUS     VARCHAR(10)         NOT NULL DEFAULT 'SALE',  -- 상품상태 ('SALE':판매중, 'SOLDOUT':품절, 'STOP':판매중지)
    TAX_YN          CHAR(1)             NOT NULL DEFAULT 'Y',     -- 과세여부 ('Y':과세, 'N':면세)
    USE_YN          CHAR(1)             NOT NULL DEFAULT 'Y',     -- 사용여부 (Y/N)
    REG_DT          DATETIME2(0)        NOT NULL DEFAULT GETDATE(),-- 등록일시
    REG_USER_ID     VARCHAR(20)         NULL,                     -- 등록자ID
    MOD_DT          DATETIME2(0)        NULL,                     -- 수정일시
    MOD_USER_ID     VARCHAR(20)         NULL,                     -- 수정자ID

    CONSTRAINT PK_TB_ITEM PRIMARY KEY CLUSTERED (ITEM_CD),
    CONSTRAINT CK_TB_ITEM_USE_YN CHECK (USE_YN IN ('Y', 'N')),
    CONSTRAINT CK_TB_ITEM_TAX_YN CHECK (TAX_YN IN ('Y', 'N')),
    CONSTRAINT CK_TB_ITEM_STATUS CHECK (ITEM_STATUS IN ('SALE', 'SOLDOUT', 'STOP')),
    CONSTRAINT FK_TB_ITEM_SUPPLIER FOREIGN KEY (SUPPLIER_ID) REFERENCES dbo.TB_CUST (CUST_ID)
);
GO

-- ----------------------------------------------------------------------------
-- 3. TB_ORD (주문 마스터)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.TB_ORD (
    ORD_NO          VARCHAR(30)         NOT NULL,                 -- 주문번호 (PK: e.g. ORD202609270001)
    ORD_DT          VARCHAR(8)          NOT NULL,                 -- 주문일자 (YYYYMMDD)
    ORD_TIME        VARCHAR(6)          NOT NULL,                 -- 주문시간 (HHMMSS)
    CUST_ID         VARCHAR(20)         NOT NULL,                 -- 발주거래처/주문고객ID (FK)
    ORD_STATUS      VARCHAR(10)         NOT NULL DEFAULT '10',    -- 주문상태 (10:주문접수, 20:결제완료, 30:배송준비, 40:배송중, 50:완료, 90:취소)
    TOTAL_QTY       INT                 NOT NULL DEFAULT 0,       -- 총 주문수량
    SUPPLY_AMT      DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 공급가액
    TAX_AMT         DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 부가세액
    TOTAL_AMT       DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 합계금액 (공급가액 + 세액)
    DISCOUNT_AMT    DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 할인금액
    DELIVERY_FEE    DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 배송비
    PAY_AMT         DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 최종결제금액 (합계-할인+배송비)
    PAY_METHOD      VARCHAR(20)         NULL,                     -- 결제수단 ('CARD', 'BANK', 'VIRTUAL', 'CREDIT')
    PAY_STATUS      VARCHAR(10)         NOT NULL DEFAULT 'WAIT',  -- 결제상태 ('WAIT':대기, 'PAID':완료, 'CANCEL':취소)
    RCV_NM          NVARCHAR(50)        NULL,                     -- 수령인명
    RCV_TEL_NO      VARCHAR(20)         NULL,                     -- 수령인 연락처
    RCV_ZIP_CODE    VARCHAR(10)         NULL,                     -- 배송지 우편번호
    RCV_ADDR_BASIC  NVARCHAR(200)       NULL,                     -- 배송지 기본주소
    RCV_ADDR_DETAIL NVARCHAR(200)       NULL,                     -- 배송지 상세주소
    ORD_MEMO        NVARCHAR(500)       NULL,                     -- 배송메모 / 요청사항
    REG_DT          DATETIME2(0)        NOT NULL DEFAULT GETDATE(),-- 등록일시
    REG_USER_ID     VARCHAR(20)         NULL,                     -- 등록자ID
    MOD_DT          DATETIME2(0)        NULL,                     -- 수정일시
    MOD_USER_ID     VARCHAR(20)         NULL,                     -- 수정자ID

    CONSTRAINT PK_TB_ORD PRIMARY KEY CLUSTERED (ORD_NO),
    CONSTRAINT FK_TB_ORD_CUST FOREIGN KEY (CUST_ID) REFERENCES dbo.TB_CUST (CUST_ID)
);
GO

-- ----------------------------------------------------------------------------
-- 4. TB_ORD_DTL (주문 상세)
-- ----------------------------------------------------------------------------
CREATE TABLE dbo.TB_ORD_DTL (
    ORD_NO          VARCHAR(30)         NOT NULL,                 -- 주문번호 (PK, FK)
    ORD_SEQ         INT                 NOT NULL,                 -- 주문일련번호 (PK: 1, 2, 3...)
    ITEM_CD         VARCHAR(20)         NOT NULL,                 -- 상품코드 (FK)
    ITEM_NM         NVARCHAR(150)       NOT NULL,                 -- 주문당시 상품명(스냅샷)
    SALE_PRICE      DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 주문당시 단가
    ORD_QTY         INT                 NOT NULL DEFAULT 1,       -- 주문수량
    SUPPLY_AMT      DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 공급가액 (단가 * 수량 등)
    TAX_AMT         DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 세액
    ORD_AMT         DECIMAL(18, 0)      NOT NULL DEFAULT 0,       -- 품목별 합계금액
    ITEM_STATUS     VARCHAR(10)         NOT NULL DEFAULT '10',    -- 품목진행상태 (10:접수, 20:출고준비, 30:출고완료, 90:취소)
    REG_DT          DATETIME2(0)        NOT NULL DEFAULT GETDATE(),-- 등록일시
    REG_USER_ID     VARCHAR(20)         NULL,                     -- 등록자ID

    CONSTRAINT PK_TB_ORD_DTL PRIMARY KEY CLUSTERED (ORD_NO, ORD_SEQ),
    CONSTRAINT FK_TB_ORD_DTL_ORD FOREIGN KEY (ORD_NO) REFERENCES dbo.TB_ORD (ORD_NO) ON DELETE CASCADE,
    CONSTRAINT FK_TB_ORD_DTL_ITEM FOREIGN KEY (ITEM_CD) REFERENCES dbo.TB_ITEM (ITEM_CD)
);
GO

-- ----------------------------------------------------------------------------
-- 5. 인덱스 (조회 성능 최적화)
-- ----------------------------------------------------------------------------
-- 주문일자 + 상태 인덱스 (기간별/상태별 주문 조회)
CREATE NONCLUSTERED INDEX IX_TB_ORD_ORD_DT_STATUS 
ON dbo.TB_ORD (ORD_DT DESC, ORD_STATUS);

-- 거래처별 주문내역 조회 인덱스
CREATE NONCLUSTERED INDEX IX_TB_ORD_CUST_ID 
ON dbo.TB_ORD (CUST_ID, ORD_DT DESC);

-- 주문상세 상품별 조회 인덱스 (상품별 주문 통계/이력)
CREATE NONCLUSTERED INDEX IX_TB_ORD_DTL_ITEM_CD 
ON dbo.TB_ORD_DTL (ITEM_CD);
GO

-- ----------------------------------------------------------------------------
-- 6. MS-SQL 테이블 및 컬럼 코멘트 (Extended Properties)
-- ----------------------------------------------------------------------------
-- TB_CUST 코멘트
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'거래처/고객 마스터 테이블', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_CUST';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'거래처코드(PK)', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_CUST', @level2type=N'COLUMN', @level2name=N'CUST_ID';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'거래처/고객명', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_CUST', @level2type=N'COLUMN', @level2name=N'CUST_NM';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'사업자등록번호', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_CUST', @level2type=N'COLUMN', @level2name=N'BIZ_NO';

-- TB_ITEM 코멘트
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'상품 마스터 테이블', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ITEM';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'상품코드(PK)', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ITEM', @level2type=N'COLUMN', @level2name=N'ITEM_CD';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'상품명', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ITEM', @level2type=N'COLUMN', @level2name=N'ITEM_NM';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'판매단가', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ITEM', @level2type=N'COLUMN', @level2name=N'SALE_PRICE';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'현재재고수량', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ITEM', @level2type=N'COLUMN', @level2name=N'STOCK_QTY';

-- TB_ORD 코멘트
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문 마스터 테이블', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문번호(PK)', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD', @level2type=N'COLUMN', @level2name=N'ORD_NO';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문일자(YYYYMMDD)', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD', @level2type=N'COLUMN', @level2name=N'ORD_DT';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문고객ID(FK)', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD', @level2type=N'COLUMN', @level2name=N'CUST_ID';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문상태코드(10:접수,20:결제,30:준비,40:배송,50:완료,90:취소)', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD', @level2type=N'COLUMN', @level2name=N'ORD_STATUS';

-- TB_ORD_DTL 코멘트
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문 상세 품목 테이블', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD_DTL';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문번호(PK,FK)', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD_DTL', @level2type=N'COLUMN', @level2name=N'ORD_NO';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문순번(PK)', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD_DTL', @level2type=N'COLUMN', @level2name=N'ORD_SEQ';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'상품코드(FK)', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD_DTL', @level2type=N'COLUMN', @level2name=N'ITEM_CD';
EXEC sys.sp_addextendedproperty @name=N'MS_Description', @value=N'주문수량', @level0type=N'SCHEMA', @level0name=N'dbo', @level1type=N'TABLE', @level1name=N'TB_ORD_DTL', @level2type=N'COLUMN', @level2name=N'ORD_QTY';
GO

-- ----------------------------------------------------------------------------
-- 7. 테스트용 샘플 데이터 (DML)
-- ----------------------------------------------------------------------------

-- [1] 거래처 샘플 데이터
INSERT INTO dbo.TB_CUST (CUST_ID, CUST_NM, CUST_TYPE, BIZ_NO, CEO_NM, TEL_NO, HP_NO, EMAIL, ZIP_CODE, ADDR_BASIC, ADDR_DETAIL, CREDIT_LIMIT, REG_USER_ID)
VALUES 
('CUST001', N'(주)한국물류', 'BIZ', '123-45-67890', N'홍길동', '02-1234-5678', '010-1111-2222', 'hkd@korealogis.com', '06234', N'서울특별시 강남구 테헤란로 123', N'5층 501호', 50000000, 'SYSTEM'),
('CUST002', N'미래유통상사', 'BIZ', '234-56-78901', N'이순신', '031-987-6543', '010-3333-4444', 'sunshin@mirae.co.kr', '13487', N'경기도 성남시 분당구 판교역로 456', N'2층', 30000000, 'SYSTEM'),
('CUST003', N'김영희 (개인사업자)', 'IND', '345-12-89012', N'김영희', '02-555-8888', '010-5555-6666', 'yh.kim@gmail.com', '04524', N'서울특별시 중구 세종대로 78', N'101호', 10000000, 'SYSTEM');

-- [2] 상품 샘플 데이터
INSERT INTO dbo.TB_ITEM (ITEM_CD, ITEM_NM, CATE_CD, SUPPLIER_ID, STANDARD, COST_PRICE, SALE_PRICE, STOCK_QTY, ITEM_STATUS, REG_USER_ID)
VALUES 
('ITEM001', N'프리미엄 복사용지 A4 (75g 2500매)', 'OFFICE', 'CUST001', N'1 BOX', 22000, 29000, 350, 'SALE', 'SYSTEM'),
('ITEM002', N'무선 버티컬 인체공학 마우스', 'DIGITAL', 'CUST002', N'1 EA', 18000, 32000, 120, 'SALE', 'SYSTEM'),
('ITEM003', N'친환경 종이컵 6.5온스 (1000개입)', 'FOOD', 'CUST001', N'1 BOX', 12000, 18500, 500, 'SALE', 'SYSTEM'),
('ITEM004', N'초고속 멀티 C타입 충전기 65W', 'DIGITAL', 'CUST002', N'1 EA', 24000, 39000, 45, 'SALE', 'SYSTEM');

-- [3] 주문 마스터 샘플 데이터
INSERT INTO dbo.TB_ORD (ORD_NO, ORD_DT, ORD_TIME, CUST_ID, ORD_STATUS, TOTAL_QTY, SUPPLY_AMT, TAX_AMT, TOTAL_AMT, DISCOUNT_AMT, DELIVERY_FEE, PAY_AMT, PAY_METHOD, PAY_STATUS, RCV_NM, RCV_TEL_NO, RCV_ZIP_CODE, RCV_ADDR_BASIC, RCV_ADDR_DETAIL, ORD_MEMO, REG_USER_ID)
VALUES 
('ORD202609270001', '20260927', '101530', 'CUST001', '20', 4, 112000, 11200, 123200, 3200, 3000, 123000, 'CARD', 'PAID', N'강감찬 팀장', '010-9999-8888', '06234', N'서울특별시 강남구 테헤란로 123', N'5층 자재과', N'경비실에 맡겨주세요.', 'CUST001'),
('ORD202609270002', '20260927', '142210', 'CUST003', '10', 1, 39000, 3900, 42900, 0, 3000, 45900, 'BANK', 'WAIT', N'김영희', '010-5555-6666', '04524', N'서울특별시 중구 세종대로 78', N'101호', N'배송 전 연락 부탁드립니다.', 'CUST003');

-- [4] 주문 상세 샘플 데이터
INSERT INTO dbo.TB_ORD_DTL (ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, SALE_PRICE, ORD_QTY, SUPPLY_AMT, TAX_AMT, ORD_AMT, ITEM_STATUS, REG_USER_ID)
VALUES 
('ORD202609270001', 1, 'ITEM001', N'프리미엄 복사용지 A4 (75g 2500매)', 29000, 2, 58000, 5800, 63800, '10', 'CUST001'),
('ORD202609270001', 2, 'ITEM002', N'무선 버티컬 인체공학 마우스', 32000, 1, 32000, 3200, 35200, '10', 'CUST001'),
('ORD202609270001', 3, 'ITEM003', N'친환경 종이컵 6.5온스 (1000개입)', 18500, 1, 18500, 1850, 20350, '10', 'CUST001'),
('ORD202609270002', 1, 'ITEM004', N'초고속 멀티 C타입 충전기 65W', 39000, 1, 39000, 3900, 42900, '10', 'CUST003');
GO

-- ----------------------------------------------------------------------------
-- 8. 샘플 조회 쿼리 (주문 내역 조인 조회)
-- ----------------------------------------------------------------------------
SELECT 
    O.ORD_NO            AS [주문번호],
    O.ORD_DT            AS [주문일자],
    C.CUST_NM           AS [주문고객/거래처],
    O.ORD_STATUS        AS [주문상태],
    D.ORD_SEQ           AS [순번],
    D.ITEM_CD           AS [상품코드],
    D.ITEM_NM           AS [상품명],
    D.SALE_PRICE        AS [단가],
    D.ORD_QTY           AS [수량],
    D.ORD_AMT           AS [상세합계금액],
    O.PAY_AMT           AS [총결제금액]
FROM dbo.TB_ORD O
INNER JOIN dbo.TB_CUST C 
    ON O.CUST_ID = C.CUST_ID
INNER JOIN dbo.TB_ORD_DTL D 
    ON O.ORD_NO = D.ORD_NO
ORDER BY O.ORD_NO DESC, D.ORD_SEQ ASC;
GO
