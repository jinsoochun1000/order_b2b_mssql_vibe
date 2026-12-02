# MS-SQL 쇼핑몰 주문 내역 조회 풀스택 샘플

MS-SQL 데이터베이스의 주문 테이블(`TB_ORD`), 고객 테이블(`TB_CUST`), 주문상세 테이블(`TB_ORD_DTL`)을 조인하여 조회하고 프론트엔드 React 화면에 출력하는 풀스택 프로젝트입니다.

---

## 🛠 아키텍처 및 기술 스택

- **Front-End**: React 18 (Vite, Vanilla CSS 기반 모던 대시보드 UI)
- **Back-End**: Express.js (Node.js)
- **Database Driver**: `mssql` (Node.js 공식 MS-SQL 클라이언트 패키지)
- **Database**: Microsoft SQL Server

---

## 📂 프로젝트 폴더 구조

```text
react_sample/
├── backend/                  # Express.js 백엔드 서버
│   ├── .env                  # DB 접속 및 서버 환경설정
│   ├── .env.example          # 환경설정 템플릿
│   ├── db.js                 # MS-SQL 커넥션 풀 및 쿼리 실행 모듈 (Mock Fallback 지원)
│   ├── server.js             # Express API 엔드포인트 (/api/orders)
│   └── package.json
│
├── frontend/                 # React 프론트엔드 앱
│   ├── src/
│   │   ├── App.jsx           # 주문 내역 대시보드 메인 컴포넌트
│   │   ├── index.css         # 모던 다크 테마 디자인 시스템 (반응형, 글래스모피즘)
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js        # API 프록시 설정 (5000번 백엔드 포트 포워딩)
│   └── package.json
│
├── package.json              # 루트 스크립트 모음
└── README.md                 # 본 가이드 문서
```

---

## 📜 실행 대상 MS-SQL 쿼리문

```sql
SELECT 
    O.ORD_NO            AS [주문번호],
    O.ORD_DT            AS [주문일자],
    C.CUST_NM           AS [주문고객/거래처],
    O.ORD_STATUS        AS [주문상태],
    D.ORD_SEQ           AS [순번],
    D.ITEM_CD           AS [상품코드],
    D.ITEM_NM           AS [상품명],
    D.SALE_PRICE        AS [단가],
    D.ORD_QTY           AS [수량],
    D.ORD_AMT           AS [상세합계금액],
    O.PAY_AMT           AS [총결제금액]
FROM dbo.TB_ORD O
INNER JOIN dbo.TB_CUST C 
    ON O.CUST_ID = C.CUST_ID
INNER JOIN dbo.TB_ORD_DTL D 
    ON O.ORD_NO = D.ORD_NO
ORDER BY O.ORD_NO DESC, D.ORD_SEQ ASC;
```

---

## ⚙️ 설정 방법 (MS-SQL 연결)

`backend/.env` 파일에서 운영 중인 MS-SQL 서버 접속 정보를 입력합니다:

```env
# MS-SQL 데이터베이스 접속 정보
DB_USER=sa
DB_PASSWORD=your_password_here
DB_SERVER=localhost
DB_DATABASE=INTERNET_ORDER
DB_PORT=1433
DB_ENCRYPT=false
DB_TRUST_SERVER_CERTIFICATE=true

# 서버 포트
PORT=5000

# MS-SQL 접속 불가 시에도 테스트 가능하도록 샘플 데이터 자동 반환 여부
FALLBACK_TO_MOCK=true
```

> 💡 **참고**: `FALLBACK_TO_MOCK=true`로 설정되어 있으면 실제 MS-SQL 서버가 기동 중이지 않더라도 화면 및 API 테스트를 즉시 수행할 수 있습니다. 실제 DB가 연결되면 자동으로 실시간 DB 데이터를 조회합니다.

---

## 🚀 실행 방법

### 1. 패키지 설치
각 폴더로 이동하여 필요한 패키지를 설치합니다:

```bash
# 백엔드 의존성 설치
cd backend
npm install

# 프론트엔드 의존성 설치
cd ../frontend
npm install
```

### 2. 서버 및 클라이언트 실행

**터미널 1 (Express 백엔드)**:
```bash
cd backend
npm run dev
# 또는 node server.js
```
👉 백엔드 API 실행: `http://localhost:5000/api/orders`

**터미널 2 (React 프론트엔드)**:
```bash
cd frontend
npm run dev
```
👉 웹 브라우저 접속: `http://localhost:3000`

---

## ✨ 주요 기능
1. **실시간 MS-SQL 쿼리 연동**: 조인 쿼리 결과를 깔끔한 테이블 그리드로 렌더링
2. **지표 요약 통계 카드**: 고유 주문 건수, 총 상세 품목 수, 총 결제 금액, 주문당 평균 금액 자동 집계
3. **검색 및 필터링**: 주문번호, 고객명, 상품명, 상품코드 실시간 검색 및 주문상태 드롭다운 필터
4. **정렬 기능**: 상세금액 높은순, 낮은순, 주문수량순 빠른 정렬
5. **SQL 쿼리 뷰어**: 사용 중인 실제 조인 쿼리문을 화면에서 즉시 확인 및 원클릭 복사
6. **DB 연결 인디케이터**: 실제 MS-SQL 라이브 연결 여부 상태 뱃지 제공
