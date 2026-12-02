# 인터넷 주문 시스템 (B2B Internet Order CRUD System)

React + Express.js + MS-SQL 기반의 기업간(B2B) 인터넷 주문 시스템 CRUD 학습용 풀스택 프로젝트입니다.

---

## 1. 프로젝트 개요 및 기술 스택

### 기술 스택 (Tech Stack)
- **Front-End**: React 18 (Vite, Axios, Lucide-react, Vanilla Modern CSS)
- **Back-End**: Express.js (Node.js)
- **인증 (Auth)**: JWT (JSON Web Token) Bearer 토큰 인증
- **DBMS**: Microsoft SQL Server (MS-SQL)
- **DB 라이브러리**: `mssql` (Connection Pool 및 트랜잭션 관리)

### MS-SQL 데이터베이스 접속 정보
- **IP (Server)**: `127.0.0.1` (포트 1433)
- **데이터베이스 (DB)**: `DBH1`
- **사용자 ID (ID)**: `USERH1`
- **비밀번호 (PW)**: `server/.env`의 `DB_PASSWORD`에 설정 (`.env.example` 참고)

---

## 2. 주요 기능 및 CRUD 매핑

| 업무 기능 | CRUD | HTTP Method & URL | 상세 설명 |
| :--- | :---: | :--- | :--- |
| **로그인 / 인증** | R | `POST /api/auth/login` | 거래처 계정 확인 후 JWT 발급 |
| **내 정보 조회** | R | `GET /api/auth/me` | JWT 토큰을 통한 로그인 사용자/거래처 정보 확인 |
| **상품 목록 조회** | R | `GET /api/items` | 주문 가능한 상품 목록 (카테고리, 단가, 재고) |
| **주문하기 (등록)** | **Create** | `POST /api/orders` | 상품선택, 수량입력, 비고 입력 후 트랜잭션 기반 주문서 등록 (`TB_ORD`, `TB_ORD_DTL`) |
| **주문목록 조회** | **Read** | `GET /api/orders` | 로그인한 거래처의 주문 내역 및 상태, 요약 조회 |
| **주문상세 조회** | **Read** | `GET /api/orders/:ordNo` | 특정 주문의 기본정보 및 상세 품목 리스트 조회 |
| **주문수정 (수량수정)** | **Update** | `PUT /api/orders/:ordNo` | 품목별 수량 수정, 품목 추가/삭제, 비고 수정 및 재계산 등록 |
| **주문취소 (주문삭제)** | **Delete** | `DELETE /api/orders/:ordNo`<br>`PATCH /api/orders/:ordNo/cancel` | 주문상태를 `CANCELLED`로 변경 (소프트 삭제) 또는 영구 물리 삭제 (`?hard=true`) |

---

## 3. 데이터베이스 테이블 구조

### 1) TB_CUST (거래처 마스터)
| 컬럼명 | 데이터 타입 | 설명 | 제약조건 |
| :--- | :--- | :--- | :--- |
| `CUST_CD` | VARCHAR(20) | 거래처코드 | PK |
| `CUST_NM` | NVARCHAR(100) | 거래처 상호명 | NOT NULL |
| `BIZ_NO` | VARCHAR(20) | 사업자등록번호 | NULL |
| `REP_NM` | NVARCHAR(50) | 대표자명 | NULL |
| `TEL_NO` | VARCHAR(20) | 대표 전화번호 | NULL |
| `ADDR` | NVARCHAR(200) | 기본 주소지 | NULL |
| `USE_YN` | CHAR(1) | 사용여부 (Y/N) | DEFAULT 'Y' |
| `REG_DT` | DATETIME | 등록일시 | DEFAULT GETDATE() |

### 2) TB_CUST_AUTH (거래처 로그인 인증)
| 컬럼명 | 데이터 타입 | 설명 | 제약조건 |
| :--- | :--- | :--- | :--- |
| `USER_ID` | VARCHAR(50) | 로그인 사용자 ID | PK |
| `CUST_CD` | VARCHAR(20) | 소속 거래처코드 | FK (TB_CUST.CUST_CD) |
| `USER_PW` | VARCHAR(200) | 로그인 비밀번호 | NOT NULL |
| `USER_NM` | NVARCHAR(50) | 담당자 성명 | NOT NULL |
| `USE_YN` | CHAR(1) | 계정 사용여부 (Y/N) | DEFAULT 'Y' |
| `REG_DT` | DATETIME | 등록일시 | DEFAULT GETDATE() |

### 3) TB_ITEM (상품 마스터)
| 컬럼명 | 데이터 타입 | 설명 | 제약조건 |
| :--- | :--- | :--- | :--- |
| `ITEM_CD` | VARCHAR(20) | 상품코드 | PK |
| `ITEM_NM` | NVARCHAR(100) | 상품명 | NOT NULL |
| `CATEGORY` | NVARCHAR(50) | 카테고리 | NULL |
| `UNIT` | NVARCHAR(20) | 기본단위 (EA, BOX 등) | DEFAULT 'EA' |
| `PRICE` | DECIMAL(18, 0) | 판매단가 | DEFAULT 0 |
| `STOCK_QTY` | INT | 재고수량 | DEFAULT 100 |
| `IMG_URL` | NVARCHAR(500) | 상품 이미지 URL | NULL |
| `USE_YN` | CHAR(1) | 판매여부 (Y/N) | DEFAULT 'Y' |
| `REG_DT` | DATETIME | 등록일시 | DEFAULT GETDATE() |

### 4) TB_ORD (주문 헤더)
| 컬럼명 | 데이터 타입 | 설명 | 제약조건 |
| :--- | :--- | :--- | :--- |
| `ORD_NO` | VARCHAR(30) | 주문번호 (예: ORD20260927-1234) | PK |
| `ORD_DT` | VARCHAR(8) | 주문일자 (YYYYMMDD) | NOT NULL |
| `CUST_CD` | VARCHAR(20) | 주문 거래처코드 | FK (TB_CUST.CUST_CD) |
| `ORD_STATUS` | VARCHAR(20) | 상태 (ORDERED, CANCELLED) | DEFAULT 'ORDERED' |
| `TOTAL_QTY` | INT | 총 주문수량 | NOT NULL |
| `TOTAL_AMT` | DECIMAL(18, 0) | 총 주문금액 | NOT NULL |
| `REMARK` | NVARCHAR(500) | 주문 요청사항/비고 | NULL |
| `REG_ID` | VARCHAR(50) | 주문 등록자 ID | NOT NULL |
| `REG_DT` | DATETIME | 등록일시 | DEFAULT GETDATE() |
| `UPD_DT` | DATETIME | 최종수정일시 | DEFAULT GETDATE() |

### 5) TB_ORD_DTL (주문 품목 상세)
| 컬럼명 | 데이터 타입 | 설명 | 제약조건 |
| :--- | :--- | :--- | :--- |
| `ORD_NO` | VARCHAR(30) | 주문번호 | PK, FK (ON DELETE CASCADE) |
| `ORD_SEQ` | INT | 품목 순번 (1, 2, 3...) | PK |
| `ITEM_CD` | VARCHAR(20) | 상품코드 | FK (TB_ITEM.ITEM_CD) |
| `ITEM_NM` | NVARCHAR(100) | 주문시점 상품명 (스냅샷) | NOT NULL |
| `UNIT_PRICE` | DECIMAL(18, 0) | 주문시점 단가 | NOT NULL |
| `ORD_QTY` | INT | 주문 수량 | NOT NULL |
| `ORD_AMT` | DECIMAL(18, 0) | 품목 주문금액 (단가 * 수량) | NOT NULL |

---

## 4. 디렉터리 구조

```
react_express_crud/
├── server/                       # Express.js 백엔드
│   ├── .env                      # 환경설정 (포트, DB접속정보, JWT 시크릿)
│   ├── package.json
│   ├── sql/
│   │   └── schema.sql            # 테이블 DDL 및 샘플 데이터 SQL
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js             # MS-SQL Connection Pool 설정
│   │   ├── middleware/
│   │   │   └── auth.js           # JWT 토큰 검증 미들웨어
│   │   ├── routes/
│   │   │   ├── auth.js           # 로그인 (/api/auth/login, /me)
│   │   │   ├── items.js          # 상품 조회 (/api/items)
│   │   │   └── orders.js         # 주문 CRUD API (/api/orders)
│   │   └── server.js             # Express 서버 시작 및 라우팅
│   └── test-crud-e2e.js          # 백엔드 CRUD E2E 자동화 검증 스크립트
├── client/                       # React 프론트엔드 (Vite)
│   ├── index.html
│   ├── vite.config.js            # 프록시 설정 (/api -> http://localhost:5000)
│   ├── package.json
│   └── src/
│       ├── api/
│       │   └── client.js         # Axios 인터셉터 및 API 호출 함수 모음
│       ├── context/
│       │   └── AuthContext.jsx   # 전역 로그인/인증 상태 관리
│       ├── components/
│       │   ├── Navbar.jsx        # 상단 네비게이션 & 거래처/사용자 정보 표시
│       │   ├── OrderEditModal.jsx# 주문수정 팝업 (수량수정, 변경등록)
│       │   └── OrderDetailModal.jsx # 주문상세 명세서 조회 팝업
│       ├── pages/
│       │   ├── LoginPage.jsx     # 로그인 화면 (원클릭 테스트 계정 포함)
│       │   ├── OrderCreatePage.jsx # 주문하기 화면 (상품선택, 수량입력, 등록)
│       │   └── OrderListPage.jsx # 주문목록 화면 (상태필터, 수정, 취소)
│       ├── App.jsx               # 메인 레이아웃 및 탭 전환
│       ├── index.css             # 모던 B2B 엔터프라이즈 스타일시트
│       └── main.jsx
└── README.md
```

---

## 5. 실행 방법

### 1) 백엔드 서버 실행
```bash
cd server
npm install
npm run dev
# 또는 npm start
# http://localhost:5000 에서 실행됩니다.
```

### 2) 프론트엔드 클라이언트 실행
새 터미널 창을 열고:
```bash
cd client
npm install
npm run dev
# http://localhost:3000 에서 실행됩니다.
```

### 3) 브라우저 접속 및 테스트
- 브라우저로 `http://localhost:3000` 접속
- 학습용 테스트 계정:
  - **계정 1**: `order_user1` / 비밀번호: `1234` ((주)한국글로벌마켓 / 홍길동 과장)
  - **계정 2**: `order_user2` / 비밀번호: `1234` ((주)미래상사 / 김철수 대리)
  - **계정 3**: `order_user3` / 비밀번호: `1234` (드림오피스 물류센터 / 이영희 팀장)
  *(로그인 화면에 원클릭 자동 로그인 버튼이 준비되어 있습니다.)*

---

## 6. E2E 통합 테스트 실행
백엔드 API 및 실제 MS-SQL DB(DBH1)에 대한 모든 CRUD 동작을 한 번에 검증할 수 있는 스크립트가 준비되어 있습니다:
```bash
node server/test-crud-e2e.js
```
**검증 항목**:
1. `POST /api/auth/login` : 로그인 및 JWT 발급
2. `GET /api/items` : 상품 8개 목록 조회
3. `POST /api/orders` : 주문 헤더 및 상세 트랜잭션 등록 (Create)
4. `GET /api/orders` : 주문 목록 조회 (Read)
5. `GET /api/orders/:ordNo` : 주문 단건 상세 조회 (Read)
6. `PUT /api/orders/:ordNo` : 수량 수정 및 변경등록 (Update)
7. `DELETE /api/orders/:ordNo` : 주문취소 처리 (Delete / Soft Delete)
8. `DELETE /api/orders/:ordNo?hard=true` : 테스트 데이터 정리
