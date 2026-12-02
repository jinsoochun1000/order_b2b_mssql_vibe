# 인터넷 주문 CRUD 학습 프로젝트

React + Express.js + JWT + Microsoft SQL Server로 구현한 거래처 전용 주문 사이트입니다. **실제 DBH1의 기존 테이블 구조를 조회하여 맞춘 소스**입니다.

## 바로 실행

필요 환경: Node.js 22.12 이상, SQL Server TCP 접속 가능 환경.

현재 작업 폴더에는 의존성 설치와 `server/.env` 설정, `TB_CUST_AUTH` 생성이 완료되어 있습니다.

```powershell
npm run dev
```

- 개발 화면: http://127.0.0.1:5173 (사용 중이면 Vite 터미널에 표시된 포트 확인)
- API: http://127.0.0.1:3101/api/health
- 학습용 로그인: **CUST003 / StudyOrder!2026**

DB의 `USERH1`은 SQL Server 접속 계정이며, 화면에 로그인하는 거래처 계정과 다릅니다. 화면 새로고침 시에는 다시 로그인합니다.

빌드 결과를 Express에서 직접 제공하려면:

```powershell
npm run build
npm start
```

접속: http://127.0.0.1:3101

## 다른 환경에서 설치

```powershell
npm ci
Copy-Item server/.env.example server/.env
```

`server/.env`에 DB 비밀번호와 임의의 JWT 서명 키를 설정합니다. 현재 로컬 설정은 `127.0.0.1:1433 / DBH1 / USERH1`입니다. 실제 비밀번호는 Git 제외 파일인 `.env`에만 저장했습니다.

JWT 키 생성:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64'))"
```

출력을 `JWT_SECRET`에 넣습니다. `PORT`를 변경하면 `client/vite.config.js`의 프록시 대상 포트도 변경하세요.

기존 활성 거래처에 최초 로그인 계정을 생성합니다. 아래 예시는 학습용 비밀번호입니다.

```powershell
$env:SETUP_CUSTOMER_ID = 'CUST003'
$env:SETUP_PASSWORD = 'StudyOrder!2026'
node server/scripts/setup-auth.js
Remove-Item Env:SETUP_CUSTOMER_ID
Remove-Item Env:SETUP_PASSWORD
```

이 스크립트는 `database/001-auth.sql`을 실행하고 bcrypt 해시를 등록합니다. 기존 계정의 비밀번호는 덮어쓰지 않습니다. TB_CUST에 없는 ID는 등록하지 않습니다. DB 계정에 CREATE TABLE 권한이 없으면 관리자가 SQL을 먼저 실행해야 합니다.

## 기능

- 거래처 ID/비밀번호 로그인, JWT 발급 및 인증
- 판매 중인 상품 조회·검색, 상품 선택·수량 입력·주문 등록
- 로그인한 거래처의 최근 주문 200건 조회, 상태 필터와 요약
- 접수(`10`)·미결제(`WAIT`) 주문의 상세별 수량 수정
- 주문취소: 마스터/상세 상태를 `90`으로 바꾸는 **논리 삭제**
- 주문 시 재고 차감, 수량 변경 시 차이 반영, 취소 시 재고 복원
- 모바일 대응, 처리 중 버튼 잠금, 오류·완료 안내, 취소 확인 창

## 소스 읽는 순서

1. `client/src/App.jsx`: 로그인, 상품 선택, 주문 목록, 수정·취소 화면
2. `client/src/api.js`: 공통 fetch 요청 및 메모리 JWT 관리
3. `server/src/app.js`: 로그인·인증 미들웨어와 API 라우팅
4. `server/src/domain.js`: 수량·금액·주문 상태 검증
5. `server/src/repository.js`: 파라미터 SQL, 트랜잭션, 재고 및 금액 갱신
6. `database/001-auth.sql`: 기존 거래처와 인증 테이블 연결

```text
React 화면
  → /api 요청 + Authorization: Bearer JWT
  → Express JWT 검증 + 활성 거래처 확인
  → 입력값 검증 + JWT의 고객 ID 적용
  → Repository의 파라미터 SQL / 트랜잭션
  → SQL Server DBH1
```

## DB 매핑과 처리 규칙

| 테이블              | 주요 컬럼                                                                                         | 사용 용도                     |
| ------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------- |
| TB_CUST             | CUST_ID, CUST_NM, USE_YN                                                                          | 거래처 및 활성 여부           |
| TB_CUST_AUTH (추가) | CUST_ID, PASSWORD_HASH, REG_DT                                                                    | 거래처별 bcrypt 비밀번호 해시 |
| TB_ITEM             | ITEM_CD, ITEM_NM, SALE_PRICE, STOCK_QTY, TAX_YN, ITEM_STATUS, USE_YN                              | 판매 상품·가격·재고           |
| TB_ORD              | ORD_NO, CUST_ID, ORD_STATUS, PAY_STATUS, TOTAL_QTY, SUPPLY_AMT, TAX_AMT, TOTAL_AMT, PAY_AMT       | 주문 마스터                   |
| TB_ORD_DTL          | ORD_NO, ORD_SEQ, ITEM_CD, ITEM_NM, SALE_PRICE, ORD_QTY, SUPPLY_AMT, TAX_AMT, ORD_AMT, ITEM_STATUS | 주문 상세                     |

원래 네 테이블의 컬럼은 변경하지 않았습니다. TB_CUST에 로그인 관련 컬럼이 없어서 1:1 FK 관계의 TB_CUST_AUTH를 추가했습니다. 기존 상품·거래처·주문 데이터는 유지합니다.

신규 주문은 선택한 상품 한 건을 상세 순번 1로 등록합니다. 기존 다품목 주문은 상세별로 조회·수정·취소할 수 있습니다. 주문번호는 `WEB` 접두사와 임의 식별자로 생성됩니다.

- 기존 테이블 설명의 상태 코드: `10 접수 / 20 결제 / 30 준비 / 40 배송 / 50 완료 / 90 취소`
- 신규 주문 기본값: 접수 `10`, 결제대기 `WAIT`, 할인·배송비 0
- `SALE_PRICE`는 부가세 별도 단가입니다. 기존 샘플과 동일하게 `공급가 = 단가 × 수량`, 과세 상품은 `부가세 = 공급가 × 10%`를 원 단위 반올림합니다. 면세는 0원입니다.
- 수정 시 단가는 주문 당시 상세의 값을 유지합니다. 과세 여부는 현재 TB_ITEM.TAX_YN을 사용합니다. 과세 정책 변경 이력 저장은 이 학습 예제 범위에 포함하지 않습니다.
- `PAY_AMT = TOTAL_AMT - DISCOUNT_AMT + DELIVERY_FEE`. 기존 할인·배송비는 유지합니다.
- 재고는 주문 접수 때 확보하는 방식입니다. 기존 데이터도 같은 방식으로 재고가 반영되어 있다는 전제입니다.
- 주문취소는 주문 금액과 상세 내역을 보존하며 목록에 취소 상태로 남습니다. 이미 취소되거나 결제·배송이 진행된 주문은 변경할 수 없습니다.

SQL의 모든 외부 입력은 `mssql.Request.input()`으로 바인딩합니다. 주문 소유권은 JWT의 `sub`에 있는 거래처 ID로 확인합니다. 본문의 고객 ID나 가격은 신뢰하지 않습니다. 주문·상세·재고 작업은 함께 커밋 또는 롤백하고, 주문 행의 갱신 잠금과 재고 조건부 UPDATE로 중복 취소와 초과 판매를 방지합니다.

## API

로그인과 health를 제외한 모든 요청에 `Authorization: Bearer <token>`이 필요합니다.

| Method | URL             | 요청 / 동작                                                       |
| ------ | --------------- | ----------------------------------------------------------------- |
| GET    | /api/health     | 서버 상태                                                         |
| POST   | /api/auth/login | `{ "customerId": "CUST003", "password": "..." }`                  |
| GET    | /api/items      | 판매 중인 상품 배열                                               |
| GET    | /api/orders     | 본인 주문 배열, 각 주문에 `lines` 포함                            |
| POST   | /api/orders     | `{ "itemId": "ITEM001", "quantity": 2 }` → 201, `{ "id": "..." }` |
| PUT    | /api/orders/:id | `{ "lines": [{ "seq": 1, "quantity": 3 }] }` → 204                |
| DELETE | /api/orders/:id | 주문취소 → 204                                                    |

PUT은 해당 주문의 **모든 상세 순번과 수량**을 전달합니다. 수량은 1~9,999의 정수입니다. 오류는 `{ "message": "..." }` 형식입니다. 주요 상태 코드는 400(입력 오류), 401(인증 실패), 404(본인 주문 없음), 409(상태·재고 충돌), 429(로그인 시도 제한)입니다.

## 검증

```powershell
npm test
npm run build
node server/scripts/verify-db.js
```

- `npm test`: DB 없이 로그인, JWT 만료/위조, 고객 범위, 수량 검증, 금액 계산 등을 검증합니다.
- `verify-db.js`: `.env`의 **실제 DB에 임시 거래처·상품·주문을 생성**하여 CRUD, 타 고객 접근 차단, 재고 부족 롤백, 재취소 및 동시 주문을 검증합니다. 종료 시 생성한 식별자에 해당하는 데이터만 제거합니다. 학습용 DB에서 실행하세요.
- 브라우저 수동 확인: 로그인 → 상품 선택 → 수량 2 등록 → 주문목록에서 3으로 수정 → 취소 → 취소 상태 확인 → 로그아웃.

## 설정 및 학습 범위

JWT는 브라우저 메모리에만 보관하고 기본 1시간 후 만료합니다. 로그아웃은 클라이언트 토큰을 제거하며 서버 측 토큰 폐기 목록이나 refresh token은 구현하지 않았습니다. 로그인은 IP당 15분에 20회로 제한합니다. 회원가입, 실제 결제·환불, 배송 처리는 포함하지 않습니다.

로컬 학습용으로 HTTP와 SQL Server 로컬 인증서 설정을 사용하며 서버는 127.0.0.1에 바인딩합니다. 운영 배포 시 HTTPS, DB 인증서 검증, 환경별 비밀값과 계정 발급 정책을 별도로 적용하세요. 학습용 로그인 비밀번호를 운영에서 사용하지 마세요.

SQL 접속 오류는 SQL Server TCP/IP 설정, 1433 포트, SQL 인증 계정과 DB 권한을 확인하세요. `EADDRINUSE`는 해당 포트가 사용 중이라는 뜻입니다. 이 프로젝트는 기존 3001 포트 서비스와 충돌하지 않도록 3101을 사용합니다.

참고 문서: [React](https://react.dev/learn), [Express 오류 처리](https://expressjs.com/en/guide/error-handling/), [node-mssql](https://github.com/tediousjs/node-mssql), [Vite](https://vite.dev/guide/).
