import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';

const columns = ['주문번호', '주문일자', '주문고객/거래처', '주문상태', '순번', '상품코드', '상품명', '단가', '수량', '상세합계금액', '총결제금액'];
const numeric = new Set(['순번', '단가', '수량', '상세합계금액', '총결제금액']);
const numberFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 });
const pageSize = 50;

function formatValue(key, value) {
  if (value === null || value === undefined) return '—';
  if (key === '주문일자') return String(value).slice(0, 10);
  if (numeric.has(key)) return numberFormat.format(value);
  return String(value);
}

function App() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fetchedAt, setFetchedAt] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError('');
      try {
        const response = await fetch('/api/orders', { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || '조회에 실패했습니다.');
        setRows(data.rows);
        setFetchedAt(data.fetchedAt);
        setPage(1);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message === 'Failed to fetch' ? '서버에 연결할 수 없습니다. Express 서버 실행 상태를 확인해 주세요.' : err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    load();
    return () => controller.abort();
  }, [reload]);

  const filtered = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase();
    return rows.filter(row => ['주문번호', '주문고객/거래처', '상품코드', '상품명'].some(key => String(row[key] ?? '').toLocaleLowerCase().includes(keyword)));
  }, [rows, search]);
  const orderCount = useMemo(() => new Set(rows.map(row => row['주문번호'])).size, [rows]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="app">
      <aside className="sidebar"><a className="brand" href="/">O<span>ORDER DESK</span></a><div className="workspace">DBH1 WORKSPACE</div><div className="nav-active">▤ <span>주문 내역</span></div><div className="sidebar-bottom">주문 데이터 조회 시스템</div></aside>
      <main>
        <header><div className="breadcrumb">주문 관리 <span>/</span> 주문 내역</div><span className="db-tag">MS-SQL · DBH1</span></header>
        <section className="heading"><div><p className="eyebrow">ORDER HISTORY</p><h1>주문 내역 조회</h1><p className="description">고객별 주문과 상품 상세 내역을 한눈에 확인하세요.</p></div><button className="primary" disabled={loading} onClick={() => setReload(value => value + 1)}>{loading ? '조회 중…' : '↻ 새로고침'}</button></section>
        <section className="stats" aria-label="조회 요약"><div><span>전체 주문</span><strong>{fetchedAt ? numberFormat.format(orderCount) : '—'}<small>건</small></strong></div><div><span>주문 상세</span><strong>{fetchedAt ? numberFormat.format(rows.length) : '—'}<small>건</small></strong></div><div><span>마지막 조회</span><strong className="time">{fetchedAt ? new Date(fetchedAt).toLocaleTimeString('ko-KR') : '—'}</strong></div></section>
        {error && <div className="error" role="alert">{error}{fetchedAt && ' 현재 목록은 이전 조회 결과입니다.'} <button onClick={() => setReload(value => value + 1)} disabled={loading}>다시 시도</button></div>}
        <section className="table-card">
          <div className="toolbar"><div><h2>주문 상세 목록</h2><span>조회 결과 {numberFormat.format(filtered.length)}건</span></div><label className="search"><span>검색</span><input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="주문번호, 고객, 상품 검색" /></label></div>
          <div className="table-scroll" aria-busy={loading}>
            <table><caption>주문번호 내림차순, 상세 순번 오름차순 주문 내역</caption><thead><tr>{columns.map(key => <th key={key} className={numeric.has(key) ? 'numeric' : ''}>{key}</th>)}</tr></thead><tbody>
              {visible.map((row, index) => <tr key={`${row['주문번호']}-${row['순번']}-${index}`}>{columns.map(key => <td key={key} className={numeric.has(key) ? 'numeric' : ''}>{key === '주문상태' ? <span className="status">{formatValue(key, row[key])}</span> : formatValue(key, row[key])}</td>)}</tr>)}
              {visible.length === 0 && <tr><td colSpan={columns.length} className="empty" role="status">{loading ? '주문 내역을 불러오고 있습니다…' : error ? 'DB 연결 후 다시 조회해 주세요.' : search ? '검색 조건에 맞는 주문이 없습니다.' : '등록된 주문 내역이 없습니다.'}</td></tr>}
            </tbody></table>
          </div>
          <footer><span>총결제금액은 주문 단위 금액으로, 각 상세 행에 반복 표시됩니다.</span><div className="pagination"><button disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>이전</button><span>{currentPage} / {pageCount}</span><button disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>다음</button></div></footer>
        </section>
        <p className="footnote">주문번호 최신순 · 상세 순번순 · 페이지당 50건</p>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
