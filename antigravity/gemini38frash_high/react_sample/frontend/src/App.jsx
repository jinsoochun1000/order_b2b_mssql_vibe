import React, { useState, useEffect, useMemo } from 'react';

// 상태 코드 한글 매핑 맵
const STATUS_MAP = {
  '10': '주문접수',
  '20': '결제완료',
  '30': '배송준비',
  '40': '배송중',
  '50': '배송완료',
  '90': '주문취소'
};

// 원화 포맷터
const formatCurrency = (val) => {
  if (val === null || val === undefined || isNaN(Number(val))) return '0원';
  return Number(val).toLocaleString('ko-KR') + '원';
};

// 날짜 포맷터 (YYYYMMDD 문자열 또는 ISO 날짜 지원)
const formatDate = (val) => {
  if (!val) return '-';
  const str = String(val).trim();
  // YYYYMMDD 형태인 경우 (예: 20260927)
  if (/^\d{8}$/.test(str)) {
    return `${str.substring(0, 4)}-${str.substring(4, 6)}-${str.substring(6, 8)}`;
  }
  const d = new Date(val);
  if (isNaN(d.getTime())) return str;
  return d.toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
};


export default function App() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dataSource, setDataSource] = useState('');
  const [warningMsg, setWarningMsg] = useState('');
  const [showQuery, setShowQuery] = useState(false);
  const [copied, setCopied] = useState(false);

  // 검색 및 필터 상태
  const [searchKeyword, setSearchKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('default');

  const SQL_QUERY_TEXT = `-- 8. 샘플 조회 쿼리 (주문 내역 조인 조회)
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
ORDER BY O.ORD_NO DESC, D.ORD_SEQ ASC;`;

  // 데이터 조회
  const fetchOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/orders');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      if (data.success) {
        setOrders(data.data || []);
        setDataSource(data.source || 'database');
        setWarningMsg(data.warning || '');
      } else {
        throw new Error(data.message || '데이터를 불러오지 못했습니다.');
      }
    } catch (err) {
      console.error('Fetch error:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  // 쿼리 복사 함수
  const copyQueryToClipboard = () => {
    navigator.clipboard.writeText(SQL_QUERY_TEXT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 필터링 및 정렬 연산
  const filteredOrders = useMemo(() => {
    return orders.filter(item => {
      // 상태 필터 (코드 또는 라벨 매칭)
      if (statusFilter !== 'ALL') {
        const itemLabel = getStatusLabel(item['주문상태']);
        if (itemLabel !== statusFilter && item['주문상태'] !== statusFilter) {
          return false;
        }
      }
      // 검색어 필터
      if (searchKeyword.trim() !== '') {
        const kw = searchKeyword.toLowerCase();
        const ordNo = String(item['주문번호'] || '').toLowerCase();
        const custNm = String(item['주문고객/거래처'] || '').toLowerCase();
        const itemNm = String(item['상품명'] || '').toLowerCase();
        const itemCd = String(item['상품코드'] || '').toLowerCase();
        return ordNo.includes(kw) || custNm.includes(kw) || itemNm.includes(kw) || itemCd.includes(kw);
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'amtDesc') return (b['상세합계금액'] || 0) - (a['상세합계금액'] || 0);
      if (sortBy === 'amtAsc') return (a['상세합계금액'] || 0) - (b['상세합계금액'] || 0);
      if (sortBy === 'qtyDesc') return (b['수량'] || 0) - (a['수량'] || 0);
      return 0; // 기본은 서버 쿼리 정렬 유지
    });
  }, [orders, searchKeyword, statusFilter, sortBy]);

  // 통계 지표 계산
  const metrics = useMemo(() => {
    const totalDetails = orders.length;
    const uniqueOrders = new Set(orders.map(o => o['주문번호'])).size;
    
    // 유니크한 주문들의 총 결제금액 합산
    const uniquePayMap = new Map();
    orders.forEach(o => {
      if (!uniquePayMap.has(o['주문번호'])) {
        uniquePayMap.set(o['주문번호'], Number(o['총결제금액'] || 0));
      }
    });
    const totalPayAmount = Array.from(uniquePayMap.values()).reduce((sum, val) => sum + val, 0);
    const avgOrderAmount = uniqueOrders > 0 ? Math.round(totalPayAmount / uniqueOrders) : 0;

    return { totalDetails, uniqueOrders, totalPayAmount, avgOrderAmount };
  }, [orders]);

  // 주문 상태 텍스트 변환 헬퍼 (코드 -> 명칭)
  const getStatusLabel = (status) => {
    const key = String(status || '').trim();
    return STATUS_MAP[key] || status || '-';
  };

  // 주문 상태 뱃지 클래스
  const getStatusBadgeClass = (status) => {
    const label = getStatusLabel(status);
    switch (label) {
      case '주문접수': return 'status-tag 주문접수';
      case '결제완료': return 'status-tag 결제완료';
      case '배송준비': return 'status-tag 배송준비';
      case '배송중': return 'status-tag 배송중';
      case '배송완료': return 'status-tag 배송완료';
      case '주문취소': return 'status-tag 주문취소';
      default: return 'status-tag 기본';
    }
  };

  return (
    <div className="app-container">
      {/* 상단 헤더 */}
      <header className="app-header">
        <div className="header-title-wrap">
          <div className="header-icon">🗄️</div>
          <div>
            <h1 className="header-title">MS-SQL 주문 내역 조회 대시보드</h1>
            <p className="header-subtitle">React + Express.js + MS-SQL (mssql) 실시간 연동</p>
          </div>
        </div>

        <div className="header-actions">
          {/* DB 상태 표시 */}
          <div className={`db-status-badge ${dataSource || 'mock_fallback'}`}>
            <span className="status-dot"></span>
            {dataSource === 'database' ? 'MS-SQL 라이브 연결' : '샘플 목업 모드'}
          </div>

          <button 
            type="button" 
            className="btn" 
            onClick={() => setShowQuery(!showQuery)}
            id="toggle-sql-btn"
          >
            {showQuery ? 'SQL 닫기 ▲' : '실행 쿼리 보기 📜'}
          </button>

          <button 
            type="button" 
            className="btn btn-primary" 
            onClick={fetchOrders} 
            disabled={loading}
            id="refresh-btn"
          >
            {loading ? '조회 중...' : '새로고침 🔄'}
          </button>
        </div>
      </header>

      {/* 쿼리 뷰어 드로어 */}
      {showQuery && (
        <div className="query-box-container">
          <div className="query-box-header">
            <span className="query-title">🔍 실행된 MS-SQL 조인 쿼리문 (dbo.TB_ORD ⋈ dbo.TB_CUST ⋈ dbo.TB_ORD_DTL)</span>
            <button type="button" className="btn" style={{ padding: '4px 10px', fontSize: '12px' }} onClick={copyQueryToClipboard}>
              {copied ? '복사 완료! ✅' : '쿼리 복사 📋'}
            </button>
          </div>
          <pre className="sql-code">{SQL_QUERY_TEXT}</pre>
        </div>
      )}

      {/* 상단 요약 메트릭 카드 */}
      <section className="metrics-grid">
        <div className="metric-card">
          <div className="metric-icon-box purple">🧾</div>
          <div className="metric-content">
            <span className="metric-label">총 주문 건수 (고유)</span>
            <span className="metric-value">{metrics.uniqueOrders.toLocaleString()} 건</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box blue">📦</div>
          <div className="metric-content">
            <span className="metric-label">총 주문 상품 상세 항목</span>
            <span className="metric-value">{metrics.totalDetails.toLocaleString()} 개</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box green">💳</div>
          <div className="metric-content">
            <span className="metric-label">총 결제 합계금액</span>
            <span className="metric-value">{formatCurrency(metrics.totalPayAmount)}</span>
          </div>
        </div>

        <div className="metric-card">
          <div className="metric-icon-box amber">📈</div>
          <div className="metric-content">
            <span className="metric-label">주문당 평균 결제금액</span>
            <span className="metric-value">{formatCurrency(metrics.avgOrderAmount)}</span>
          </div>
        </div>
      </section>

      {/* 경고/알림 배너 (DB 미연결 시 친절 안내) */}
      {warningMsg && (
        <div className="notice-box warning">
          <span>⚠️</span>
          <div>
            <strong>알림:</strong> {warningMsg} <br />
            <small style={{ color: '#cbd5e1' }}>
              실제 MS-SQL 서버에 연결하려면 <code>backend/.env</code> 파일에 접속 정보를 설정하세요.
            </small>
          </div>
        </div>
      )}

      {/* 검색 & 필터 컨트롤 바 */}
      <section className="control-bar" style={{ marginTop: warningMsg ? '16px' : '0' }}>
        <div className="search-input-wrap">
          <span className="search-icon">🔎</span>
          <input
            id="order-search-input"
            type="text"
            className="search-input"
            placeholder="주문번호, 고객명, 상품명, 상품코드 검색..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
          />
        </div>

        <div className="filter-group">
          <select 
            id="status-select-filter"
            className="select-box"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">모든 주문상태</option>
            <option value="주문접수">주문접수</option>
            <option value="결제완료">결제완료</option>
            <option value="배송준비">배송준비</option>
            <option value="배송중">배송중</option>
            <option value="배송완료">배송완료</option>
            <option value="주문취소">주문취소</option>
          </select>

          <select 
            id="sort-select"
            className="select-box"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="default">기본 정렬 (최신 주문순)</option>
            <option value="amtDesc">상세금액 높은순</option>
            <option value="amtAsc">상세금액 낮은순</option>
            <option value="qtyDesc">주문수량 많은순</option>
          </select>
        </div>
      </section>

      {/* 데이터 테이블 */}
      <section className="table-container">
        {loading ? (
          <div className="state-container">
            <div className="spinner"></div>
            <div className="state-title">데이터를 불러오는 중입니다...</div>
            <div className="state-desc">MS-SQL 서버 쿼리를 실행하고 있습니다.</div>
          </div>
        ) : error ? (
          <div className="state-container">
            <div className="state-title" style={{ color: '#ef4444' }}>조회 오류 발생</div>
            <div className="state-desc">{error}</div>
            <button type="button" className="btn btn-primary" onClick={fetchOrders} style={{ marginTop: '16px' }}>
              다시 시도
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="state-container">
            <div className="state-title">조회된 주문 내역이 없습니다.</div>
            <div className="state-desc">검색어 또는 필터 조건을 변경해 보세요.</div>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>주문번호</th>
                  <th>주문일자</th>
                  <th>주문고객/거래처</th>
                  <th className="text-center">주문상태</th>
                  <th className="text-center">순번</th>
                  <th>상품코드</th>
                  <th>상품명</th>
                  <th className="text-right">단가</th>
                  <th className="text-center">수량</th>
                  <th className="text-right">상세합계금액</th>
                  <th className="text-right">총결제금액</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((item, idx) => (
                  <tr key={`${item['주문번호']}-${item['순번']}-${idx}`}>
                    <td>
                      <span className="order-no-badge font-mono">{item['주문번호']}</span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '13px' }}>
                      {formatDate(item['주문일자'])}
                    </td>
                    <td style={{ fontWeight: 500 }}>
                      {item['주문고객/거래처']}
                    </td>
                    <td className="text-center">
                      <span className={getStatusBadgeClass(item['주문상태'])}>
                        {getStatusLabel(item['주문상태'])}
                      </span>
                    </td>
                    <td className="text-center font-mono" style={{ color: 'var(--text-muted)' }}>
                      {item['순번']}
                    </td>
                    <td>
                      <code className="font-mono" style={{ color: '#38bdf8', fontSize: '13px' }}>
                        {item['상품코드']}
                      </code>
                    </td>
                    <td style={{ fontWeight: 500 }}>
                      {item['상품명']}
                    </td>
                    <td className="text-right font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {formatCurrency(item['단가'])}
                    </td>
                    <td className="text-center font-mono" style={{ fontWeight: 600 }}>
                      {item['수량']}
                    </td>
                    <td className="text-right font-mono price-text">
                      {formatCurrency(item['상세합계금액'])}
                    </td>
                    <td className="text-right font-mono total-pay-text">
                      {formatCurrency(item['총결제금액'])}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 하단 안내 가이드 */}
      <footer style={{ marginTop: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
        <p>
          Backend API: <code>/api/orders</code> | DB Query: <code>dbo.TB_ORD</code> JOIN <code>dbo.TB_CUST</code> JOIN <code>dbo.TB_ORD_DTL</code>
        </p>
      </footer>
    </div>
  );
}
