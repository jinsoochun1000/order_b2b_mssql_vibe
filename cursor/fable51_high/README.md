# 인터넷주문 CRUD 학습 소스 (React + Express + JWT + MS-SQL)

거래처 사용자가 로그인하여 상품을 주문하고, 주문을 조회/수정/취소하는 학습용 프로젝트입니다.

| 기능 | 화면 | API |
|---|---|---|
| 로그인 (JWT 발급) | `/login` | `POST /api/auth/login` |
| 주문하기 (상품선택, 수량입력, 등록) | `/orders/new` | `POST /api/orders` |
| 주문목록 (+상세 펼치기) | `/orders` | `GET /api/orders`, `GET /api/orders/:ordNo` |
| 주문수정 (수량수정, 변경등록) | `/orders/:ordNo/edit` | `PUT /api/orders/:ordNo` |
| 주문삭제 (주문취소) | 목록의 [취소] 버튼 | `DELETE /api/orders/:ordNo` |

## 폴더 구조

```
server/                 Express API (포트 3000)
  src/index.js          앱 진입점, 라우트/에러핸들러 등록
  src/db.js             mssql 커넥션 풀
  src/middleware/auth.js  JWT 검증 미들웨어
  src/routes/auth.js    로그인 / 내정보
  src/routes/items.js   상품 목록
  src/routes/orders.js  주문 CRUD (트랜잭션)
  .env                  DB / JWT 설정
client/                 React + Vite (포트 5173, /api 는 3000으로 프록시)
  src/api.js            fetch 래퍼, 토큰 보관, 포맷 유틸
  src/App.jsx           라우팅 + 인증 가드 + 레이아웃
  src/pages/Login.jsx
  src/pages/OrderList.jsx
  src/pages/OrderForm.jsx   주문하기/주문수정 공용 폼
```

## 실행

DB(`127.0.0.1` / `DBH1`)에 `TB_CUST`, `TB_CUST_AUTH`, `TB_ITEM`, `TB_ORD`, `TB_ORD_DTL` 테이블과 샘플 데이터가 있어야 합니다.

```bash
# 1) 서버
cd server
npm install
npm run dev          # http://localhost:3000

# 2) 클라이언트 (다른 터미널)
cd client
npm install
npm run dev          # http://localhost:5173
```

샘플 계정: `order_user1` ~ `order_user3` / 비밀번호 `1234`

## 동작 규칙

- 모든 주문 API는 JWT 필수. 토큰의 `custCd`(거래처)로 조회 범위를 제한하므로 다른 거래처의 주문은 보이지 않음 (404).
- 주문번호: `ORD{YYYYMMDD}-{일련번호}`. 트랜잭션 안에서 `UPDLOCK, HOLDLOCK`으로 당일 MAX+1 채번.
- 단가/상품명은 클라이언트 값을 신뢰하지 않고 `TB_ITEM`에서 조회하여 `TB_ORD_DTL`에 스냅샷 저장.
- 주문수정: `ORDERED` 상태만 가능. 상세라인을 전체 삭제 후 재등록하고 헤더 합계를 갱신 (하나의 트랜잭션).
- 주문삭제: 물리 삭제 대신 `ORD_STATUS = 'CANCELLED'` 로 변경. 취소된 주문은 수정/재취소 불가.
- 비밀번호: 저장값이 bcrypt 해시(`$2...`)이면 해시 비교, 아니면 평문 비교 (샘플 데이터가 평문이라 둘 다 지원).
