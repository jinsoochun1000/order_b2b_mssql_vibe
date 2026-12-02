# 인터넷주문사이트 CRUD 학습 소스

React + Express + JWT + MS-SQL 학습용 최소 구성.

## 가정 (CLAUDE.md 1항: 명시)
- 테이블 컬럼은 요청에 없어서 학습용 표준 컬럼으로 가정함. 실제 스키마와 다르면 `db/01_schema.sql` + `backend/routes/*.js`의 컬럼명만 맞추면 됨.
  - `TB_CUST(CUST_CD, CUST_NM, TEL, ADDR)`
  - `TB_CUST_AUTH(CUST_CD, USER_ID, USER_PW)` — 비밀번호는 bcrypt 해시
  - `TB_ITEM(ITEM_CD, ITEM_NM, PRICE, STOCK)`
  - `TB_ORD(ORD_NO IDENTITY, CUST_CD, ORD_DT, STATUS)` — STATUS: ORD / CANCEL
  - `TB_ORD_DTL(ORD_NO, SEQ_NO, ITEM_CD, QTY, PRICE)`
- 주문삭제 = 하드 DELETE가 아니라 `STATUS='CANCEL'` 소프트 삭제(주문취소)로 구현. 목록에서 CANCEL 제외.
- 주문수정 = 상세 통째 교체(수량수정) — 학습용 단순화.
- 프론트는 단일상품 주문 UI (멀티상품은 `items` 배열로 확장 가능).

## 구조

```text
db/01_schema.sql        DDL + 샘플상품
backend/                Express API (포트 4000)
  server.js             엔트리
  db.js                 mssql 풀
  middleware/auth.js    JWT 검증
  routes/auth.js        로그인/회원가입
  routes/items.js       상품목록
  routes/orders.js      주문 CRUD
  seed.js               test/1234 계정 생성
frontend/               React+Vite (포트 5173, /api 프록시)
  src/api.js            JWT 헤더 헬퍼
  src/pages/Login.jsx   로그인
  src/pages/Orders.jsx  주문하기/목록/수정/취소
  src/App.jsx
```

## 실행

```powershell
# 1) DB: SSMS에서 DBH1 선택 후 db/01_schema.sql 실행

# 2) 백엔드
cd backend
cp .env.example .env   # 윈도우: copy .env.example .env
npm install
node seed.js           # test / 1234 생성
npm run dev            # http://localhost:4000/health

# 3) 프론트 (새 터미널)
cd frontend
npm install
npm run dev            # http://localhost:5173
```

## API

| 기능 | 메서드 | URL | 인증 |
|---|---|---|---|
| 로그인 | POST | /api/auth/login | X |
| 상품선택용 | GET | /api/items | X (필요시 auth 추가) |
| 주문등록 | POST | /api/orders | O |
| 주문목록 | GET | /api/orders | O |
| 변경등록 | PUT | /api/orders/:ordNo | O |
| 주문취소 | DELETE | /api/orders/:ordNo | O |

로그인 후 토큰을 `Authorization: Bearer <token>` 으로 전송. 프론트 `src/api.js`가 자동 처리.
