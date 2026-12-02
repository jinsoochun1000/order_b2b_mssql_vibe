-- ===================================================
-- 인터넷 주문 시스템 MS-SQL 데이터베이스 스키마 및 초기 데이터
-- 데이터베이스: DBH1
-- ===================================================

USE DBH1;
GO

-- 1. 기존 테이블 삭제 (외래키 역순)
IF OBJECT_ID('TB_ORD_DTL', 'U') IS NOT NULL DROP TABLE TB_ORD_DTL;
IF OBJECT_ID('TB_ORD', 'U') IS NOT NULL DROP TABLE TB_ORD;
IF OBJECT_ID('TB_ITEM', 'U') IS NOT NULL DROP TABLE TB_ITEM;
IF OBJECT_ID('TB_CUST_AUTH', 'U') IS NOT NULL DROP TABLE TB_CUST_AUTH;
IF OBJECT_ID('TB_CUST', 'U') IS NOT NULL DROP TABLE TB_CUST;
GO

-- 2. 거래처 테이블 (TB_CUST)
CREATE TABLE TB_CUST (
    CUST_CD     VARCHAR(20)     NOT NULL,                   -- 거래처코드 (PK)
    CUST_NM     NVARCHAR(100)   NOT NULL,                   -- 거래처명
    BIZ_NO      VARCHAR(20)     NULL,                       -- 사업자등록번호
    REP_NM      NVARCHAR(50)    NULL,                       -- 대표자명
    TEL_NO      VARCHAR(20)     NULL,                       -- 연락처
    ADDR        NVARCHAR(200)   NULL,                       -- 사업장 주소
    USE_YN      CHAR(1)         NOT NULL DEFAULT 'Y',       -- 사용여부 (Y/N)
    REG_DT      DATETIME        NOT NULL DEFAULT GETDATE(), -- 등록일시
    CONSTRAINT PK_TB_CUST PRIMARY KEY CLUSTERED (CUST_CD)
);
GO

-- 3. 거래처 로그인 인증 테이블 (TB_CUST_AUTH)
CREATE TABLE TB_CUST_AUTH (
    USER_ID     VARCHAR(50)     NOT NULL,                   -- 로그인 ID (PK)
    CUST_CD     VARCHAR(20)     NOT NULL,                   -- 거래처코드 (FK)
    USER_PW     VARCHAR(200)    NOT NULL,                   -- 로그인 비밀번호
    USER_NM     NVARCHAR(50)    NOT NULL,                   -- 담당자 성명
    USE_YN      CHAR(1)         NOT NULL DEFAULT 'Y',       -- 계정 사용여부
    REG_DT      DATETIME        NOT NULL DEFAULT GETDATE(),
    CONSTRAINT PK_TB_CUST_AUTH PRIMARY KEY CLUSTERED (USER_ID),
    CONSTRAINT FK_TB_CUST_AUTH_CUST FOREIGN KEY (CUST_CD) REFERENCES TB_CUST(CUST_CD)
);
GO

-- 4. 상품 테이블 (TB_ITEM)
CREATE TABLE TB_ITEM (
    ITEM_CD     VARCHAR(20)     NOT NULL,                   -- 상품코드 (PK)
    ITEM_NM     NVARCHAR(100)   NOT NULL,                   -- 상품명
    CATEGORY    NVARCHAR(50)    NULL,                       -- 카테고리
    UNIT        NVARCHAR(20)    NOT NULL DEFAULT 'EA',      -- 단위
    PRICE       DECIMAL(18, 0)  NOT NULL DEFAULT 0,         -- 판매단가 (원)
    STOCK_QTY   INT             NOT NULL DEFAULT 100,       -- 현재 재고수량
    IMG_URL     NVARCHAR(500)   NULL,                       -- 상품 대표 이미지 URL
    USE_YN      CHAR(1)         NOT NULL DEFAULT 'Y',       -- 판매여부 (Y/N)
    REG_DT      DATETIME        NOT NULL DEFAULT GETDATE(),
    CONSTRAINT PK_TB_ITEM PRIMARY KEY CLUSTERED (ITEM_CD)
);
GO

-- 5. 주문 마스터 테이블 (TB_ORD)
CREATE TABLE TB_ORD (
    ORD_NO      VARCHAR(30)     NOT NULL,                   -- 주문번호 (PK)
    ORD_DT      VARCHAR(8)      NOT NULL,                   -- 주문일자 (YYYYMMDD)
    CUST_CD     VARCHAR(20)     NOT NULL,                   -- 거래처코드 (FK)
    ORD_STATUS  VARCHAR(20)     NOT NULL DEFAULT 'ORDERED', -- 주문상태 (ORDERED, CANCELLED, COMPLETED)
    TOTAL_QTY   INT             NOT NULL DEFAULT 0,         -- 주문 총수량
    TOTAL_AMT   DECIMAL(18, 0)  NOT NULL DEFAULT 0,         -- 주문 총금액
    REMARK      NVARCHAR(500)   NULL,                       -- 주문 요청사항/비고
    REG_ID      VARCHAR(50)     NOT NULL,                   -- 주문자 ID
    REG_DT      DATETIME        NOT NULL DEFAULT GETDATE(), -- 등록일시
    UPD_DT      DATETIME        NOT NULL DEFAULT GETDATE(), -- 최종수정일시
    CONSTRAINT PK_TB_ORD PRIMARY KEY CLUSTERED (ORD_NO),
    CONSTRAINT FK_TB_ORD_CUST FOREIGN KEY (CUST_CD) REFERENCES TB_CUST(CUST_CD)
);
GO

-- 6. 주문 상세 테이블 (TB_ORD_DTL)
CREATE TABLE TB_ORD_DTL (
    ORD_NO      VARCHAR(30)     NOT NULL,                   -- 주문번호 (FK)
    ORD_SEQ     INT             NOT NULL,                   -- 주문순번 (1, 2, 3...)
    ITEM_CD     VARCHAR(20)     NOT NULL,                   -- 상품코드 (FK)
    ITEM_NM     NVARCHAR(100)   NOT NULL,                   -- 주문 당시 상품명
    UNIT_PRICE  DECIMAL(18, 0)  NOT NULL DEFAULT 0,         -- 주문 당시 단가
    ORD_QTY     INT             NOT NULL DEFAULT 1,         -- 주문 수량
    ORD_AMT     DECIMAL(18, 0)  NOT NULL DEFAULT 0,         -- 주문 금액 (단가 * 수량)
    CONSTRAINT PK_TB_ORD_DTL PRIMARY KEY CLUSTERED (ORD_NO, ORD_SEQ),
    CONSTRAINT FK_TB_ORD_DTL_ORD FOREIGN KEY (ORD_NO) REFERENCES TB_ORD(ORD_NO) ON DELETE CASCADE,
    CONSTRAINT FK_TB_ORD_DTL_ITEM FOREIGN KEY (ITEM_CD) REFERENCES TB_ITEM(ITEM_CD)
);
GO

-- ===================================================
-- 초기 학습용 샘플 데이터 입력
-- ===================================================

-- 1) 거래처 샘플 데이터
INSERT INTO TB_CUST (CUST_CD, CUST_NM, BIZ_NO, REP_NM, TEL_NO, ADDR)
VALUES 
('CUST001', N'(주)한국글로벌마켓', '123-45-67890', N'홍길동', '02-555-1234', N'서울시 강남구 테헤란로 152'),
('CUST002', N'(주)미래상사', '234-56-78901', N'김철수', '031-777-5678', N'경기도 성남시 분당구 판교역로 235'),
('CUST003', N'드림오피스 물류센터', '345-67-89012', N'이영희', '051-888-9900', N'부산시 해운대구 센텀중앙로 48');

-- 2) 거래처 로그인 계정 (비밀번호: 1234)
INSERT INTO TB_CUST_AUTH (USER_ID, CUST_CD, USER_PW, USER_NM)
VALUES 
('order_user1', 'CUST001', '1234', N'홍길동 과장'),
('order_user2', 'CUST002', '1234', N'김철수 대리'),
('order_user3', 'CUST003', '1234', N'이영희 팀장');

-- 3) 상품 샘플 데이터
INSERT INTO TB_ITEM (ITEM_CD, ITEM_NM, CATEGORY, UNIT, PRICE, STOCK_QTY, IMG_URL)
VALUES 
('ITEM-A01', N'프리미엄 4K UHD 모니터 32인치', N'전자기기', 'EA', 450000, 50, 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=500&auto=format&fit=crop'),
('ITEM-A02', N'무선 기계식 저소음 적축 키보드', N'사무기기', 'EA', 128000, 120, 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=500&auto=format&fit=crop'),
('ITEM-A03', N'인체공학 무선 버티컬 마우스', N'사무기기', 'EA', 65000, 85, 'https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=500&auto=format&fit=crop'),
('ITEM-B01', N'초경량 마그네틱 노트북 거치대', N'사무용품', 'EA', 35000, 200, 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=500&auto=format&fit=crop'),
('ITEM-B02', N'친환경 복사용지 A4 80g (1BOX/2500매)', N'문구용품', 'BOX', 28000, 350, 'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=500&auto=format&fit=crop'),
('ITEM-C01', N'네스프레소 호환 커피캡슐 (100캡슐)', N'다과/음료', 'BOX', 54000, 95, 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=500&auto=format&fit=crop'),
('ITEM-C02', N'유기농 제주 녹차 티백 세트 (50입)', N'다과/음료', 'SET', 22000, 140, 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop'),
('ITEM-D01', N'스마트 고속 충전 멀티탭 6구 3M', N'생활가전', 'EA', 32000, 180, 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&auto=format&fit=crop');

-- 4) 샘플 초기 주문 데이터 1건 등록
INSERT INTO TB_ORD (ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID)
VALUES 
('ORD20260927-001', '20260927', 'CUST001', 'ORDERED', 3, 643000, N'긴급배송 부탁드립니다.', 'order_user1');

INSERT INTO TB_ORD_DTL (ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT)
VALUES 
('ORD20260927-001', 1, 'ITEM-A01', N'프리미엄 4K UHD 모니터 32인치', 450000, 1, 450000),
('ORD20260927-001', 2, 'ITEM-A02', N'무선 기계식 저소음 적축 키보드', 128000, 1, 128000),
('ORD20260927-001', 3, 'ITEM-A03', N'인체공학 무선 버티컬 마우스', 65000, 1, 65000);
GO
