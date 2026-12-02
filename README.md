# order_b2b_mssql_vibe — 개발자 가이드

**같은 요구사항(MS-SQL 기반 B2B 인터넷 주문 시스템)을 여러 AI 코딩 도구·모델로 각각 구현한 결과물**을 모아 둔 비교·학습용 저장소입니다.
하위 폴더마다 독립된 프로젝트이므로 **루트에서 한 번에 실행하는 스크립트는 없습니다.** 각 프로젝트 폴더로 들어가 따로 설치·실행합니다.

- 공통 스택: **React (Vite) + Express.js + `mssql` 드라이버 + Microsoft SQL Server**, CRUD 과제는 **JWT** 인증 추가
- 대상 DB: `127.0.0.1:1433` / DB `DBH1` / SQL 로그인 `USERH1`
- 언어: JavaScript (TypeScript 미사용), Node.js 20 이상 권장(`gpt6_astra_medium`은 22.12 이상 필수)

---

## 1. 폴더 구조와 명명 규칙

```
<AI 도구>/<모델명>_<추론 강도>/
```

| 1단계 폴더 | 의미 |
| --- | --- |
| `antigravity/` | Google Antigravity IDE로 생성 |
| `cursor/` | Cursor IDE로 생성 |
| `vsc_claude/` | VS Code + Claude Code로 생성 |
| `vsc_codex/` | VS Code + Codex로 생성 |

2단계 폴더명은 `모델_추론강도`입니다(예: `opus55_medium`, `gemini38fresh_high`). `frash`/`fresh` 표기는 원본 폴더명을 그대로 둔 것입니다.

```
.
├── antigravity/
│   ├── gemini31pro_high/          # DDL + CRUD (backend/, frontend/)
│   └── gemini38frash_high/        # DDL + react_sample(조회) + react_express_crud
├── cursor/
│   ├── fable51_high/              # CRUD (server/, client/)
│   ├── gemini38fresh_high/        # DDL + react_express_crud
│   ├── grok47high_fast/           # DDL + react_sample(조회) + react_express_crud
│   ├── musespark13_high/          # CRUD (자체 스키마, backend/, frontend/, db/)
│   └── opus55medium/              # DDL·샘플데이터 + react_express_crud
├── vsc_claude/
│   └── opus55_medium/             # CRUD (server/, client/)
└── vsc_codex/
    └── gpt6_astra_medium/         # DDL·샘플데이터 + react_express(조회) + react_express_crud
```

---

## 2. 과제 단계

저장소에는 세 종류의 산출물이 섞여 있습니다. 폴더 이름으로 구분합니다.

| 단계 | 산출물 위치 | 내용 |
| --- | --- | --- |
| ① DDL 설계 | 각 모델 폴더 루트의 `*.sql` | `TB_CUST`, `TB_ITEM`, `TB_ORD`, `TB_ORD_DTL` 테이블 설계 + 샘플 데이터. **모델마다 컬럼 설계가 다릅니다.** |
| ② 주문 조회 | `react_sample/`, `react_express/` | 주문·고객·주문상세 조인 쿼리 1개를 실행해 표로 보여주는 조회 전용 앱(인증 없음) |
| ③ 주문 CRUD | `react_express_crud/` 또는 `server`·`client` 쌍 | 거래처 로그인(JWT) → 주문하기 / 주문목록 / 주문수정(수량) / 주문취소 |

③ CRUD 과제의 공통 화면 요구사항:

1. 로그인 (거래처 계정, JWT 발급)
2. 주문하기 — 상품 선택, 수량 입력, 등록
3. 주문목록
4. 주문수정 — 수량 수정, 변경등록
5. 주문삭제 — 주문취소

---

## 3. 프로젝트 목록

| 경로 | 단계 | API 포트 | Web 포트 | 모듈 | Express / React | 스키마 | 주문취소 방식 | 자동 테스트 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [antigravity/gemini31pro_high](antigravity/gemini31pro_high/) | ①③ | 5000 | 5173(기본) | CJS | 5 / 19 | 별도(불일치, §8 참고) | 물리 삭제 | 없음 |
| [antigravity/gemini38frash_high/react_sample](antigravity/gemini38frash_high/react_sample/) | ② | 5000 | 3000 | CJS | 4 / 18 | B | — | `test_connection.js` |
| [antigravity/gemini38frash_high/react_express_crud](antigravity/gemini38frash_high/react_express_crud/) | ③ | 5000 | 3000 | CJS | 5 / 19 | A | 상태 `CANCELLED` 또는 물리 삭제 | `src/testCrud.js` |
| [cursor/fable51_high](cursor/fable51_high/) | ③ | 3000 | 5173 | CJS | 4 / 18 | A | 상태 `CANCELLED` | 없음 |
| [cursor/gemini38fresh_high/react_express_crud](cursor/gemini38fresh_high/react_express_crud/) | ③ | 5000 | 3000 | CJS | 4 / 18 | A | `CANCELLED`, `?hard=true`면 물리 삭제 | `test-crud-e2e.js`, `test-api.js` |
| [cursor/grok47high_fast/react_sample](cursor/grok47high_fast/react_sample/) | ② | 3001 | 5173 | ESM | 4 / 19 | B | — | 없음 |
| [cursor/grok47high_fast/react_express_crud](cursor/grok47high_fast/react_express_crud/) | ③ | 4000 | 5173 | CJS | 4 / 19 | A | 물리 삭제(`ON DELETE CASCADE`) | 없음 |
| [cursor/musespark13_high](cursor/musespark13_high/) | ③ | 4000 | 5173 | CJS | 4 / 18 | 자체(`db/01_schema.sql`) | 상태 `CANCEL` | 없음 |
| [cursor/opus55medium/react_express_crud](cursor/opus55medium/react_express_crud/) | ③ | 4100 | 5173(기본) | CJS | 5 / 19 | A | 상태 `CANCELLED` | 없음 |
| [vsc_claude/opus55_medium](vsc_claude/opus55_medium/) | ③ | 3001 | 5173 | ESM | 4 / 18 | A | 상태 `CANCELLED` | 없음 |
| [vsc_codex/gpt6_astra_medium/react_express](vsc_codex/gpt6_astra_medium/react_express/) | ② | 3001 | 5173 | ESM | 5 / 19 | B | — | `npm test` |
| [vsc_codex/gpt6_astra_medium/react_express_crud](vsc_codex/gpt6_astra_medium/react_express_crud/) | ③ | 3101 | 5173 | ESM | 5 / 19 | B + `TB_CUST_AUTH` | 상태 `90`(논리 삭제) + 재고 복원 | `npm test`, `verify-db.js` |

- 모든 프론트엔드는 Vite 개발 서버의 `/api` 프록시로 API에 접근합니다(예외: `gemini31pro_high`는 `http://localhost:5000/api`를 직접 호출).
- **포트가 겹치는 프로젝트가 있습니다**(3000, 3001, 5000, 5173). 여러 프로젝트를 동시에 띄울 때는 `.env`의 `PORT`와 `vite.config.js`의 프록시 대상을 함께 바꿉니다.
- 프로젝트 자체 README가 있으면 그쪽이 더 자세합니다. README가 없는 곳: `gemini31pro_high`, `cursor/opus55medium`, `grok47high_fast/react_sample`.

---

## 4. 데이터베이스 스키마

테이블 이름(`TB_CUST`, `TB_CUST_AUTH`, `TB_ITEM`, `TB_ORD`, `TB_ORD_DTL`)은 같지만 **컬럼 구성이 다른 두 계열**이 있습니다. 같은 `DBH1`에 두 계열을 동시에 둘 수 없으므로, 실행할 프로젝트에 맞춰 DB를 준비합니다.

### 스키마 A — CRUD 학습용 (대부분의 ③ 프로젝트)

정의: [cursor/gemini38fresh_high/react_express_crud/server/sql/schema.sql](cursor/gemini38fresh_high/react_express_crud/server/sql/schema.sql) (antigravity 쪽 동명 파일과 동일)

| 테이블 | 주요 컬럼 |
| --- | --- |
| `TB_CUST` (거래처) | `CUST_CD` PK, `CUST_NM`, `BIZ_NO`, `REP_NM`, `TEL_NO`, `ADDR`, `USE_YN` |
| `TB_CUST_AUTH` (로그인) | `USER_ID` PK, `CUST_CD` FK, `USER_PW`(평문), `USER_NM`, `USE_YN` |
| `TB_ITEM` (상품) | `ITEM_CD` PK, `ITEM_NM`, `CATEGORY`, `UNIT`, `PRICE`, `STOCK_QTY`, `USE_YN` |
| `TB_ORD` (주문 헤더) | `ORD_NO` PK, `ORD_DT`(YYYYMMDD), `CUST_CD` FK, `ORD_STATUS`(`ORDERED`/`CANCELLED`), `TOTAL_QTY`, `TOTAL_AMT`, `REMARK`, `REG_ID` |
| `TB_ORD_DTL` (주문 상세) | (`ORD_NO`, `ORD_SEQ`) PK, `ITEM_CD`, `ITEM_NM`·`UNIT_PRICE`(주문 시점 스냅샷), `ORD_QTY`, `ORD_AMT` — `ON DELETE CASCADE` |

샘플 계정: `order_user1` ~ `order_user3` / 비밀번호 `1234`

> ⚠️ 이 스크립트는 **기존 5개 테이블을 `DROP` 후 재생성**합니다. `antigravity/gemini38frash_high/react_express_crud`의 `npm run init-db`도 같은 파일을 실행합니다. 학습용 DB에서만 실행하세요.

### 스키마 B — 운영형 DBH1 (② 조회 앱, `gpt6_astra_medium` CRUD)

`TB_CUST.CUST_ID`, `TB_ORD.ORD_STATUS`(`10` 접수 … `90` 취소)·`PAY_STATUS`·`SUPPLY_AMT`·`TAX_AMT`·`PAY_AMT`, `TB_ORD_DTL.SALE_PRICE` 등을 쓰는 구조입니다. ② 조회 앱들이 실행하는 쿼리:

```sql
SELECT O.ORD_NO, O.ORD_DT, C.CUST_NM, O.ORD_STATUS,
       D.ORD_SEQ, D.ITEM_CD, D.ITEM_NM, D.SALE_PRICE, D.ORD_QTY, D.ORD_AMT, O.PAY_AMT
FROM dbo.TB_ORD O
JOIN dbo.TB_CUST C    ON O.CUST_ID = C.CUST_ID
JOIN dbo.TB_ORD_DTL D ON O.ORD_NO  = D.ORD_NO
ORDER BY O.ORD_NO DESC, D.ORD_SEQ;
```

`gpt6_astra_medium/react_express_crud`는 기존 테이블을 바꾸지 않고 [database/001-auth.sql](vsc_codex/gpt6_astra_medium/react_express_crud/database/001-auth.sql)로 `TB_CUST_AUTH(CUST_ID, PASSWORD_HASH)`만 추가합니다(bcrypt). 계정은 `server/scripts/setup-auth.js`로 만듭니다.

### ① 단계 DDL 파일

각 모델 폴더 루트의 `*.sql`은 모델이 독자적으로 설계한 DDL이라 컬럼명이 서로 다릅니다(`CUST_CD`/`CUST_ID`/`CUSTOM_CD`, `ORD_STATUS`/`ORD_STAT` 등). 앱 실행용이 아니라 설계 결과 비교용으로 보면 됩니다.

| 파일 | 비고 |
| --- | --- |
| `antigravity/gemini31pro_high/internet_order_ddl.sql` | 최소 구성 |
| `antigravity/gemini38frash_high/ddl_internet_order.sql` | 스키마 B에 가장 가까움 |
| `cursor/gemini38fresh_high/ddl_internet_order.sql` | 확장 속성(컬럼 설명) 포함 |
| `cursor/grok47high_fast/internet_order.sql` | CHECK 제약 다수 |
| `cursor/opus55medium/01_create_tables.sql`, `02_insert_sample_data.sql` | DDL·데이터 분리 |
| `vsc_codex/gpt6_astra_medium/01_create_tables.sql`, `02_sample_data.sql` | DDL·데이터 분리, UTC 저장 |

---

## 5. 빠른 시작

### 사전 준비

1. Node.js 20+ (`gpt6_astra_medium`은 22.12+)
2. SQL Server: TCP/IP 활성화, 1433 포트, **SQL Server 인증** 사용
3. DB `DBH1`과 로그인 `USERH1` 생성, 실행할 프로젝트에 맞는 스키마(§4) 적용

### 일반 실행 절차 (서버·클라이언트 분리형)

```powershell
# 1) API 서버
cd <프로젝트>/server          # 프로젝트에 따라 backend/
Copy-Item .env.example .env   # .env.example이 없으면 §6을 보고 직접 작성
npm install
npm run dev

# 2) 프론트엔드 (새 터미널)
cd <프로젝트>/client          # 프로젝트에 따라 frontend/
npm install
npm run dev
```

브라우저에서 표 §3의 Web 포트로 접속합니다.

### 루트 스크립트가 있는 프로젝트

| 프로젝트 | 명령 |
| --- | --- |
| `cursor/grok47high_fast/react_sample` | `npm run install:all` → `npm run dev` (concurrently로 동시 실행) |
| `antigravity/gemini38frash_high/react_sample` | `npm run install:all` → `npm run server` / `npm run client`, 또는 `run.bat` |
| `cursor/gemini38fresh_high/react_express_crud` | `npm run server` / `npm run client` (의존성은 각 폴더에서 설치) |
| `vsc_codex/gpt6_astra_medium/react_express` | 단일 패키지: `npm install` → `npm run dev` |
| `vsc_codex/gpt6_astra_medium/react_express_crud` | npm workspaces: `npm ci` → `npm run dev` |

---

## 6. 환경 변수 (`.env`)

`.env`는 `.gitignore`에 포함되어 저장소에 없습니다. 클론 후 반드시 만들어야 합니다. **프로젝트마다 변수 이름이 다르므로** 아래 표를 확인하세요.

| 프로젝트 | `.env` 위치 | DB 이름 변수 | DB 서버 변수 | 비밀번호 변수 | JWT 변수 | 비고 |
| --- | --- | --- | --- | --- | --- | --- |
| gemini31pro_high | `backend/` | `DB_DATABASE` | `DB_SERVER` | `DB_PASSWORD` | `JWT_SECRET` | 비밀번호·JWT 누락 시 기동 실패 |
| gemini38frash `react_sample` | `backend/` | `DB_DATABASE` | `DB_SERVER` | `DB_PASSWORD` | — | `FALLBACK_TO_MOCK` |
| gemini38frash `react_express_crud` | `server/` | `DB_NAME` | `DB_SERVER` | `DB_PASSWORD` | `JWT_SECRET` | 비밀번호·JWT 누락 시 기동 실패 |
| fable51_high | `server/` | `DB_NAME` | `DB_SERVER` | `DB_PASSWORD` | `JWT_SECRET`, `JWT_EXPIRES_IN` | |
| gemini38fresh | `server/` | `DB_NAME` | `DB_SERVER` | `DB_PASSWORD` | `JWT_SECRET`, `JWT_EXPIRES_IN` | 비밀번호·JWT 누락 시 기동 실패 |
| grok47 `react_sample` | `server/` | `DB_DATABASE` | `DB_SERVER` | `DB_PASSWORD` | — | 필수값 누락 시 기동 실패 |
| grok47 `react_express_crud` | `server/` | `DB_NAME` | `DB_SERVER` | `DB_PASSWORD` | `JWT_SECRET`, `JWT_EXPIRES_IN` | `JWT_SECRET` 없으면 기동 실패 |
| musespark13_high | `backend/` | `DB_NAME` | **`DB_HOST`** | **`DB_PASS`** | `JWT_SECRET` | 비밀번호·JWT 누락 시 기동 실패 |
| cursor/opus55medium | `server/` | `DB_DATABASE` | `DB_SERVER` | `DB_PASSWORD` | `JWT_SECRET`, `JWT_EXPIRES_IN` | 예시 파일 없음 |
| vsc_claude/opus55_medium | `server/` | `DB_DATABASE` | `DB_SERVER` | `DB_PASSWORD` | `JWT_SECRET`, `JWT_EXPIRES_IN` | 예시 파일 없음 |
| gpt6 `react_express` | 프로젝트 루트 | `DB_NAME` | `DB_SERVER` | `DB_PASSWORD` | — | `HOST`, `DB_ENCRYPT` 기본 true |
| gpt6 `react_express_crud` | `server/` | `DB_DATABASE` | `DB_SERVER` | `DB_PASSWORD` | `JWT_SECRET`(32자 이상), `JWT_EXPIRES_IN` | 검증 실패 시 기동 거부 |

공통 변수 `DB_USER`, `DB_PORT`(기본 1433), `PORT`(기본값은 §3 API 포트)도 함께 설정합니다.

예시 파일이 없는 프로젝트용 템플릿(`cursor/opus55medium`, `vsc_claude/opus55_medium` 기준):

```env
PORT=3001
DB_SERVER=127.0.0.1
DB_DATABASE=DBH1
DB_USER=USERH1
DB_PASSWORD=<비밀번호>
JWT_SECRET=<임의의 긴 문자열>
JWT_EXPIRES_IN=8h
```

`JWT_EXPIRES_IN`이 비어 있으면 opus55 계열은 로그인 시 토큰 발급이 실패할 수 있으니 꼭 넣습니다.

---

## 7. 공통 API 규약 (③ CRUD)

세부 경로·본문 필드는 구현마다 조금씩 다르지만 골격은 같습니다.

| Method | Path | 설명 | 인증 |
| --- | --- | --- | :---: |
| `POST` | `/api/auth/login` | 로그인, `{ token, user }` 반환 | ✗ |
| `GET` | `/api/auth/me` | 토큰 사용자 정보(일부 구현) | ✓ |
| `GET` | `/api/items` | 판매 중 상품 목록 | ✓ (musespark는 ✗) |
| `GET` | `/api/orders` | 로그인 거래처의 주문 목록 | ✓ |
| `GET` | `/api/orders/:ordNo` | 주문 헤더 + 상세 | ✓ |
| `POST` | `/api/orders` | 주문 등록 | ✓ |
| `PUT` | `/api/orders/:ordNo` | 수량 수정(변경등록) | ✓ |
| `DELETE` | `/api/orders/:ordNo` | 주문취소 | ✓ |

인증 헤더는 `Authorization: Bearer <token>`입니다.

대부분의 구현이 공유하는 설계 원칙입니다(구현을 비교·평가할 때 기준으로 쓸 수 있습니다).

- **거래처 범위 제한**: 조회·수정·취소는 JWT의 거래처 코드로 `WHERE` 조건을 걸어 다른 거래처 주문에 접근할 수 없게 합니다.
- **서버 측 가격 계산**: 단가·상품명은 클라이언트 값을 믿지 않고 `TB_ITEM`에서 읽어 `TB_ORD_DTL`에 스냅샷으로 저장합니다.
- **트랜잭션**: 헤더·상세·합계 갱신을 `sql.Transaction` 하나로 묶습니다.
- **주문번호 채번**: `ORD{YYYYMMDD}-{일련번호}` 형식이 많고, 당일 `MAX+1`을 `UPDLOCK, HOLDLOCK`으로 잠가 중복을 막습니다(`gemini31pro_high`는 `ORD` + `Date.now()`, gpt6는 `WEB` + 임의 ID).
- **파라미터 바인딩**: 모든 외부 입력은 `request.input()`으로 바인딩합니다(문자열 연결 SQL 금지).
- **상태 제약**: 수정·취소는 `ORDERED`(또는 `10`) 상태에서만 허용하는 구현이 많습니다.

---

## 8. 프로젝트별 주의사항

| 프로젝트 | 내용 |
| --- | --- |
| `antigravity/gemini31pro_high` | 코드가 `TB_CUST_AUTH.CUST_ID`, `PASSWORD`, `TB_ORD.CUST_ID`, `TB_ORD_DTL.QTY`를 참조하지만, 같은 폴더 DDL에는 `CUST_CD`·`ORD_QTY`를 쓰고 `TB_CUST_AUTH`가 없습니다. **스키마 A·B 어느 쪽에서도 그대로는 동작하지 않습니다.** 프론트는 Vite 프록시 없이 `localhost:5000`을 직접 호출합니다. |
| `antigravity/gemini38frash_high/*` | DB 연결 실패 시 **인메모리 Mock 데이터로 자동 대체**합니다. 화면이 떠도 실제 DB에 연결됐다고 단정하지 말고 서버 로그·DB 상태 뱃지를 확인하세요. `react_express_crud`는 DB 없이 Mock으로만 돌릴 때도 `.env`에 `DB_PASSWORD`(임의 값)와 `JWT_SECRET`이 있어야 기동됩니다. |
| `cursor/musespark13_high` | 다른 프로젝트와 다른 자체 스키마(`TB_ORD.ORD_NO IDENTITY`, `STATUS`, `SEQ_NO`, `QTY` 등)를 씁니다. `db/01_schema.sql` 실행 후 `node seed.js`로 `test / 1234`(bcrypt) 계정을 만듭니다. 주문 화면은 단일 상품 주문만 지원합니다. |
| `cursor/grok47high_fast/react_express_crud` | 주문취소가 **물리 삭제**입니다(상세는 CASCADE). 재고는 차감하지 않습니다. |
| `cursor/fable51_high` | `USER_PW`가 `$2`로 시작하면 bcrypt, 아니면 평문으로 비교합니다. API 포트 3000이 gemini38 계열 Web 포트와 겹칩니다. |
| `vsc_claude/opus55_medium`, `cursor/opus55medium` | README에 "`server/.env`에 있다"고 되어 있으나 저장소에는 없습니다. §6 템플릿으로 만드세요. |
| `vsc_codex/gpt6_astra_medium/react_express_crud` | 스키마 B 기반. 재고 차감·복원, 부가세 계산, 로그인 시도 제한(IP당 15분 20회), `helmet` 적용. `verify-db.js`는 **실제 DB에 임시 데이터를 만들고 지웁니다.** |

---

## 9. 테스트·검증

| 프로젝트 | 명령 | DB 필요 |
| --- | --- | :---: |
| gemini38frash `react_sample` | `cd backend && node test_connection.js` | ✓ |
| gemini38frash `react_express_crud` | `cd server && node src/testCrud.js` | ✓ (또는 Mock) |
| gemini38fresh `react_express_crud` | `node server/test-crud-e2e.js` (내부적으로 5099 포트 사용) | ✓ |
| gpt6 `react_express` | `npm test` (`node --test`, 주입 데이터) | ✗ |
| gpt6 `react_express_crud` | `npm test` (supertest) / `node server/scripts/verify-db.js` | ✗ / ✓ |

나머지 프로젝트는 자동 테스트가 없으므로 브라우저에서 수동 확인합니다:
로그인 → 상품 선택·수량 입력·등록 → 목록에서 확인 → 수량 수정 → 취소 → 상태 확인 → 다른 계정으로 로그인해 타 거래처 주문이 안 보이는지 확인.

---

## 10. 새 구현을 추가할 때

1. `<도구>/<모델>_<추론강도>/` 폴더를 만들고 그 안에서만 작업합니다(다른 구현 파일을 수정하지 않습니다).
2. 단계별 하위 폴더명은 기존 관례(`react_sample`, `react_express_crud`, `server`/`client`)를 따릅니다.
3. `.env`는 커밋하지 말고 `.env.example`을 함께 커밋합니다(루트 `.gitignore`가 `*.env`를 제외하고 `!*.env.example`만 허용).
4. `node_modules/`, `dist/`는 커밋하지 않습니다(이미 ignore됨). `package-lock.json`은 커밋합니다.
5. 프로젝트 README에 최소한 **실행 방법, 포트, 사용 스키마(A/B/자체), 테스트 계정, 주문취소 방식**을 적고, 이 문서 §3 표에 한 줄 추가합니다.

---

## 11. 보안 참고

이 저장소의 코드는 **로컬 학습용**입니다. 그대로 운영에 쓰지 마세요.

- 스키마 A 샘플은 비밀번호를 평문으로 저장·비교합니다. 운영에서는 bcrypt 등 해시를 사용합니다.
- 여러 구현이 `encrypt: false`, `trustServerCertificate: true`로 DB에 접속합니다.
- 일부 구현은 JWT를 `localStorage`에 보관하고, refresh token·토큰 폐기는 구현하지 않았습니다.
- DB 비밀번호와 JWT 비밀키는 코드·문서·`.env.example`에 두지 않고 `.env`에서만 읽습니다. 새 구현에서도 `process.env.X || '실제값'` 형태의 기본값을 쓰지 마세요.
