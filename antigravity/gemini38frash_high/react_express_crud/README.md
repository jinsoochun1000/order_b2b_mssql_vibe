# 🛒 인터넷 주문 관리 시스템 (React + Express + MS-SQL + JWT)

MS-SQL 기반 B2B 인터넷 주문/발주 시스템의 전체 CRUD 및 인증 흐름을 학습할 수 있는 풀스택 참조 프로젝트입니다.

---

## 🏗️ 시스템 아키텍처 & 기술 스택

- **Front-End**: React (Vite), Modern Vanilla CSS Design System, Lucide Icons
- **Back-End**: Node.js, Express.js
- **Database**: MS-SQL (Microsoft SQL Server)
  - IP: `127.0.0.1`
  - Port: `1433`
  - Database: `DBH1`
  - User / PW: `USERH1` / (server/.env 의 `DB_PASSWORD`에 설정)
  - *(스마트 인메모리 폴백 모드 지원: MS-SQL 미연결 시에도 학습 중단 없이 자동 Mock 동작)*
- **Authentication**: JWT (JSON Web Token) 기반 Bearer Token 인증

---

## 🗄️ 데이터베이스 스키마 (주요 5대 테이블)

DDL 및 초기 데이터 적재 스크립트: [`server/sql/schema.sql`](file:///c:/Data/source/db_ddl/internet_order/antigravity/gemini38frash_high/react_express_crud/server/sql/schema.sql)

| 테이블명 | 테이블 설명 | 주요 컬럼 | 비고 |
| :--- | :--- | :--- | :--- |
| **`TB_CUST`** | 거래처 마스터 | `CUST_CD` (PK), `CUST_NM`, `BIZ_NO`, `REP_NM`, `TEL_NO`, `ADDR` | 거래처 기본 정보 |
| **`TB_CUST_AUTH`** | 거래처 로그인 인증 | `USER_ID` (PK), `CUST_CD` (FK), `USER_PW`, `USER_NM`, `USE_YN` | 거래처 담당자 계정 및 비밀번호 |
| **`TB_ITEM`** | 상품 마스터 | `ITEM_CD` (PK), `ITEM_NM`, `CATEGORY`, `UNIT`, `PRICE`, `STOCK_QTY`, `IMG_URL` | 판매 상품 및 단가 정보 |
| **`TB_ORD`** | 주문 마스터 | `ORD_NO` (PK), `ORD_DT`, `CUST_CD` (FK), `ORD_STATUS`, `TOTAL_QTY`, `TOTAL_AMT`, `REMARK` | 주문 일자, 상태, 총합계 |
| **`TB_ORD_DTL`** | 주문 상세 내역 | `ORD_NO` (FK), `ORD_SEQ` (PK), `ITEM_CD` (FK), `ITEM_NM`, `UNIT_PRICE`, `ORD_QTY`, `ORD_AMT` | 주문 당시 상품명/단가 스냅샷 및 수량 |

---

## 📂 프로젝트 디렉터리 구조

```text
react_express_crud/
├── README.md                 # 프로젝트 가이드 문서
├── server/                   # Express 백엔드 API
│   ├── .env                  # DB 연결 및 포트, JWT 시크릿 설정
│   ├── package.json
│   ├── sql/
│   │   └── schema.sql        # MS-SQL 스키마 DDL 및 초기 데이터
│   └── src/
│       ├── index.js          # Express 서버 진입점 (포트: 5000)
│       ├── db.js             # MS-SQL 풀 커넥터 & 폴백 지원 모듈
│       ├── initDb.js         # MS-SQL 테이블 자동 생성/마이그레이션 스크립트
│       ├── testCrud.js       # 전체 CRUD E2E 자동 검증 스크립트
│       ├── middleware/
│       │   └── auth.js       # JWT 인증 검증 미들웨어
│       └── routes/
│           ├── auth.js       # 거래처 로그인 (/api/auth/login)
│           ├── items.js      # 상품 목록 조회 (/api/items)
│           └── orders.js     # 주문 CRUD 핵심 로직 (/api/orders)
│
└── client/                   # React 프론트엔드 (Vite)
    ├── index.html            # 웹폰트(Pretendard, Outfit) 및 메타태그
    ├── package.json
    ├── vite.config.js        # 포트: 3000, 백엔드 API Proxy (/api -> :5000)
    └── src/
        ├── index.css         # 모던 카드, 글래스모피즘, 반응형 디자인 시스템
        ├── api.js            # JWT 헤더 자동 첨부 API 클라이언트
        ├── App.jsx           # 전체 앱 상태 조율 및 토스트 알림
        └── components/
            ├── LoginScreen.jsx       # 로그인 화면 (빠른 원클릭 데모 로그인 제공)
            ├── Navbar.jsx            # 상단 헤더, DB 연결 뱃지, 탭 전환
            ├── OrderCreate.jsx       # 1) 주문하기 (상품선택, 수량입력, 실시간 합계, 등록)
            ├── OrderList.jsx         # 2) 주문목록 (상태별 필터, 통계 요약, 작업 버튼)
            └── OrderDetailModal.jsx  # 3) 주문수정 (수량변경, 금액 재계산) & 4) 주문취소
```

---

## 🔌 API 엔드포인트 명세

| Method | Endpoint | 설명 | 인증 필요 |
| :--- | :--- | :--- | :---: |
| `POST` | `/api/auth/login` | 거래처 로그인 및 JWT 토큰 발급 | X |
| `GET` | `/api/auth/demo-accounts` | 학습용 데모 계정 목록 조회 | X |
| `GET` | `/api/auth/me` | 현재 로그인된 사용자 및 거래처 정보 조회 | O |
| `GET` | `/api/items` | 전체 상품 목록 조회 (카테고리, 검색어 필터) | O |
| `POST` | `/api/orders` | **[주문하기]** 마스터(TB_ORD) + 상세(TB_ORD_DTL) 트랜잭션 등록 | O |
| `GET` | `/api/orders` | **[주문목록]** 내 거래처 주문 내역 및 상태 조회 | O |
| `GET` | `/api/orders/:ordNo` | **[주문상세]** 특정 주문 마스터 및 상세 품목 목록 조회 | O |
| `PUT` | `/api/orders/:ordNo` | **[주문수정]** 품목별 수량 수정 및 총액/수량 자동 재계산 | O |
| `DELETE`| `/api/orders/:ordNo` | **[주문취소/삭제]** 주문 취소(상태 CANCELLED) 또는 완전 삭제 | O |

---

## 🚀 실행 방법

### 1. 백엔드 서버 실행
```bash
cd server
npm install
npm run init-db   # MS-SQL 테이블 생성 및 초기 샘플 데이터 적재
npm run dev       # nodemon으로 포트 5000에서 실행
```

### 2. 프론트엔드 클라이언트 실행
```bash
cd client
npm install
npm run dev       # 포트 3000에서 웹 애플리케이션 시작
```

브라우저에서 `http://localhost:3000`에 접속하여 바로 사용하실 수 있습니다.

---

## 🔑 학습용 테스트 로그인 계정

로그인 화면에 원클릭 자동 로그인 버튼이 제공되며, 아래 계정으로 직접 입력하여 로그인할 수도 있습니다:

| 사용자 ID | 비밀번호 | 거래처명 (`TB_CUST`) | 담당자 성명 |
| :--- | :---: | :--- | :--- |
| `order_user1` | `1234` | (주)한국글로벌마켓 | 홍길동 과장 |
| `order_user2` | `1234` | (주)미래상사 | 김철수 대리 |
| `order_user3` | `1234` | 드림오피스 물류센터 | 이영희 팀장 |

---

## 🧪 E2E 자동 검증 테스트 실행
```bash
cd server
node src/testCrud.js
```
모든 로그인, 상품 조회, 주문 등록, 주문 목록, 주문 수정(수량 변경), 주문 취소 시나리오가 콘솔에서 MS-SQL 트랜잭션과 함께 자동 검증됩니다.
