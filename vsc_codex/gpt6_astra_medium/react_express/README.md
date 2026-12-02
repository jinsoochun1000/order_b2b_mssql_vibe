# DBH1 주문 내역 조회

React + Express.js + MS-SQL로 구성한 조회 전용 애플리케이션입니다. 제공한 주문/고객/주문상세 조인 쿼리를 `server/orders.sql`에 그대로 반영했습니다.

## 실행

Node.js 22.12 이상이 필요합니다.

```powershell
npm install
npm run dev
```

- 화면: http://127.0.0.1:5173
- API: http://127.0.0.1:3001/api/orders
- 종료: 터미널에서 Ctrl+C

현재 `.env`에는 요청한 로컬 DB 연결 정보가 설정되어 있습니다. `.env`는 Git 추적에서 제외됩니다. 새 환경에서는 `.env.example`을 `.env`로 복사하고 비밀번호를 설정하세요. DB 정보는 서버에서만 읽으며 React 번들에 포함하지 않습니다.

## 빌드 후 실행

```powershell
npm run build
npm start
```

http://127.0.0.1:3001 에서 Express가 빌드한 화면과 API를 함께 제공합니다. 기본적으로 로컬 인터페이스에만 바인딩됩니다.

## DB 연결 설정

`.env`에서 호스트, 포트(기본 1433), DB, 계정 및 암호를 설정합니다. SQL Server의 TCP/IP 및 SQL 인증이 활성화되어 있어야 하며, 계정에 DBH1의 `dbo.TB_ORD`, `dbo.TB_CUST`, `dbo.TB_ORD_DTL` SELECT 권한이 필요합니다. 명명된 인스턴스 또는 다른 포트를 사용한다면 실제 TCP 포트로 `DB_PORT`를 변경하세요.

로컬 자체 서명 인증서 연결을 위해 `DB_TRUST_SERVER_CERTIFICATE=true`가 설정되어 있습니다. 신뢰할 수 있는 인증서를 사용하는 환경에서는 false로 변경하세요. DB 연결 실패 시 SQL Server 서비스, TCP 포트, 인증 정보와 조회 권한을 확인하고 화면에서 다시 시도할 수 있습니다.

## 화면과 API

- 요청 쿼리의 11개 컬럼 표시, 주문번호 내림차순/순번 오름차순 유지
- 주문번호, 고객, 상품코드, 상품명 검색 및 50행 단위 화면 페이지 이동
- 로딩, 빈 결과, 오류 안내와 새로고침
- `/api/orders` 응답: `{ rows, count, fetchedAt }`
- 총결제금액은 상세 행마다 반복되므로 별도 합산하지 않습니다.
- 쿼리 전체 결과를 받아 브라우저에서 검색/페이지 이동합니다. 대용량 데이터에는 서버 페이지 조회를 추가해야 합니다.
- 주문일자는 DB 날짜의 앞 10자리로 표시합니다. 상태는 DB 원래 값을 표시합니다.

## 검증

```powershell
npm test
npm run build
```

API 테스트는 주입한 테스트 데이터를 사용하므로 실제 DB 연결과 별개입니다.

구현 참고: [Vite proxy](https://vite.dev/config/server-options#server-proxy), [node-mssql](https://github.com/tediousjs/node-mssql).
