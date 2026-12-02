# 인터넷 주문 CRUD

거래처 계정으로 로그인한 뒤 상품을 주문하고, 목록에서 수량을 바꾸거나 주문을 취소하는 학습용 소스입니다.

- 화면: React (Vite)
- API: Express
- 인증: JWT (`Authorization: Bearer`)
- DB: MS-SQL `DBH1` (`127.0.0.1`)

주문취소는 `TB_ORD` 행을 삭제합니다. `TB_ORD_DTL.ORD_NO` 외래키가 `ON DELETE CASCADE`라서 상세도 함께 삭제됩니다. 재고(`STOCK_QTY`)는 조회만 하고 차감하지 않습니다.

## 실행

서버와 화면을 각각 실행합니다.

```powershell
cd server
npm install
npm run dev
```

```powershell
cd client
npm install
npm run dev
```

브라우저에서 http://localhost:5173 을 엽니다. 화면의 `/api` 요청은 Vite가 `http://localhost:4000` 으로 전달합니다.

DB 접속 정보와 JWT 비밀키는 `server/.env` 에 있습니다. 예시 키 이름은 `server/.env.example` 을 보면 됩니다.

## 샘플 로그인

| 아이디 | 비밀번호 | 거래처 |
| --- | --- | --- |
| order_user1 | 1234 | (주)한국글로벌마켓 |
| order_user2 | 1234 | (주)미래상사 |
| order_user3 | 1234 | 드림오피스 물류센터 |

비밀번호는 `TB_CUST_AUTH.USER_PW` 에 저장된 값과 비교합니다. 현재 샘플은 평문 `1234` 입니다. 로그인한 거래처의 주문만 조회, 수정, 삭제할 수 있습니다.

## 화면

1. 주문하기: 판매 중(`USE_YN = 'Y'`) 상품에 수량을 입력하고 등록합니다.
2. 주문목록: 주문 헤더와 상세를 함께 봅니다.
3. 주문수정: 기존 줄의 수량만 바꾸고 변경등록합니다. 단가는 주문 당시 `UNIT_PRICE` 를 유지합니다.
4. 주문취소: 해당 주문을 삭제합니다.

## API

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | `/api/auth/login` | 로그인, JWT 발급 |
| GET | `/api/auth/me` | 토큰의 로그인 정보 |
| GET | `/api/items` | 판매 중 상품 |
| GET | `/api/orders` | 내 주문 목록 |
| GET | `/api/orders/:ordNo` | 내 주문 1건 |
| POST | `/api/orders` | 주문 등록 |
| PUT | `/api/orders/:ordNo` | 수량 변경 |
| DELETE | `/api/orders/:ordNo` | 주문 취소(삭제) |

주문번호는 `ORD` + `YYYYMMDD` + `-` + 일련 3자리입니다. 예: `ORD20260927-001`.

등록 본문 예:

```json
{
  "remark": "오전 배송",
  "lines": [{ "itemCd": "ITEM-A03", "ordQty": 2 }]
}
```

수량 변경 본문 예:

```json
{
  "lines": [
    { "ordSeq": 1, "ordQty": 2 },
    { "ordSeq": 2, "ordQty": 1 }
  ]
}
```

## 테이블

| 테이블 | 역할 | 이 앱에서 쓰는 열 |
| --- | --- | --- |
| TB_CUST | 거래처 | CUST_CD, CUST_NM, USE_YN |
| TB_CUST_AUTH | 로그인 | USER_ID, CUST_CD, USER_PW, USER_NM, USE_YN |
| TB_ITEM | 상품 | ITEM_CD, ITEM_NM, CATEGORY, UNIT, PRICE, STOCK_QTY, USE_YN |
| TB_ORD | 주문 | ORD_NO, ORD_DT, CUST_CD, ORD_STATUS, TOTAL_QTY, TOTAL_AMT, REMARK, REG_ID |
| TB_ORD_DTL | 주문상세 | ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, UNIT_PRICE, ORD_QTY, ORD_AMT |

`ORD_STATUS` 는 등록 시 `ORDERED` 입니다. `TOTAL_QTY` 는 상세 수량의 합, `TOTAL_AMT` 는 상세 금액의 합입니다.
