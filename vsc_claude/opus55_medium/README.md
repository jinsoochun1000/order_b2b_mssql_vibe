# 인터넷 주문사이트 CRUD 학습 소스

React(Vite) + Express.js + JWT + MS-SQL

## 실행

```bash
# 1) API 서버 (http://localhost:3001)
cd server
npm install
npm run dev

# 2) 클라이언트 (http://localhost:5173)
cd client
npm install
npm run dev
```

DB 접속정보와 JWT 비밀키는 `server/.env` 에 있습니다.
테스트 계정: `order_user1` / `1234` (order_user2, order_user3 동일)

## 구조

```
server/
  index.js              Express 앱, 라우터 연결
  db.js                 MS-SQL 커넥션 풀
  middleware/auth.js    JWT 검증 (Authorization: Bearer <token>)
  routes/auth.js        로그인 → JWT 발급
  routes/items.js       상품 목록
  routes/orders.js      주문 CRUD
client/src/
  api.js                토큰 저장 + fetch 래퍼
  App.jsx               라우팅, 로그인 체크
  pages/Login.jsx       로그인
  pages/OrderNew.jsx    주문하기 (상품선택, 수량입력, 등록)
  pages/OrderList.jsx   주문목록 + 주문취소
  pages/OrderEdit.jsx   주문수정 (수량수정, 변경등록)
```

## API

| 기능 | Method | URL | Body |
|---|---|---|---|
| 로그인 | POST | /api/auth/login | `{ userId, password }` |
| 상품목록 | GET | /api/items | |
| 주문목록 | GET | /api/orders | |
| 주문상세 | GET | /api/orders/:ordNo | |
| 주문하기 | POST | /api/orders | `{ items: [{ itemCd, qty }], remark }` |
| 주문수정 | PUT | /api/orders/:ordNo | `{ lines: [{ ordSeq, qty }], remark }` |
| 주문취소 | DELETE | /api/orders/:ordNo | |

## 규칙

- 로그인한 거래처(CUST_CD)의 주문만 조회/수정/취소할 수 있습니다.
- 주문번호: `ORD{yyyymmdd}-{4자리 순번}`
- 단가·금액·합계는 서버에서 DB 단가로 계산합니다.
- 주문취소는 행 삭제가 아니라 `ORD_STATUS = 'CANCELLED'` 로 변경합니다.
- 수정/취소는 `ORDERED` 상태에서만 가능합니다.
- 비밀번호는 DB에 평문으로 저장되어 있어 평문 비교합니다. (실무에서는 bcrypt 해시 사용)
