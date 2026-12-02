import { useCallback, useEffect, useState } from 'react';
import './App.css';

const COLUMNS = [
  { key: '주문번호', align: 'left' },
  { key: '주문일자', align: 'left', format: 'date' },
  { key: '주문고객/거래처', align: 'left' },
  { key: '주문상태', align: 'left' },
  { key: '순번', align: 'right', format: 'number' },
  { key: '상품코드', align: 'left' },
  { key: '상품명', align: 'left' },
  { key: '단가', align: 'right', format: 'money' },
  { key: '수량', align: 'right', format: 'number' },
  { key: '상세합계금액', align: 'right', format: 'money' },
  { key: '총결제금액', align: 'right', format: 'money' },
];

function formatDate(value) {
  if (value == null || value === '') return '';
  const text = String(value).trim();
  const compact = text.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return text;
  const hasTime = date.getHours() || date.getMinutes() || date.getSeconds();
  return hasTime ? date.toLocaleString('ko-KR') : date.toLocaleDateString('ko-KR');
}

function formatNumber(value) {
  if (value == null || value === '') return '';
  const number = Number(value);
  if (Number.isNaN(number)) return String(value);
  return number.toLocaleString('ko-KR');
}

function formatCell(column, value) {
  if (column.format === 'date') return formatDate(value);
  if (column.format === 'money' || column.format === 'number') return formatNumber(value);
  if (value == null) return '';
  return String(value);
}

export default function App() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/orders');
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.detail || body.message || '조회에 실패했습니다.');
      }
      setRows(Array.isArray(body.rows) ? body.rows : []);
    } catch (err) {
      setRows([]);
      setError(err.message || '조회에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const orderCount = new Set(rows.map((row) => row['주문번호'])).size;

  return (
    <main className="page">
      <header className="header">
        <div className="header-copy">
          <p className="eyebrow">DBH1 · 주문 조인 조회</p>
          <h1>주문 내역</h1>
          <p className="summary">
            {loading
              ? '조회 중입니다.'
              : error
                ? '조회 결과를 표시할 수 없습니다.'
                : `주문 ${orderCount.toLocaleString('ko-KR')}건 · 상세 ${rows.length.toLocaleString('ko-KR')}행`}
          </p>
        </div>
        <button type="button" onClick={loadOrders} disabled={loading}>
          {loading ? '조회 중' : '다시 조회'}
        </button>
      </header>

      {error ? <p className="banner" role="alert">{error}</p> : null}

      <section className="panel" aria-busy={loading}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column.key} className={column.align}>
                    {column.key}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {!loading && rows.length === 0 && !error ? (
                <tr>
                  <td className="empty" colSpan={COLUMNS.length}>
                    조회된 주문 내역이 없습니다.
                  </td>
                </tr>
              ) : null}
              {rows.map((row, index) => {
                const orderChanged = index === 0 || row['주문번호'] !== rows[index - 1]['주문번호'];
                return (
                  <tr key={`${row['주문번호']}-${row['순번']}-${index}`} className={orderChanged ? 'order-start' : undefined}>
                    {COLUMNS.map((column) => (
                      <td key={column.key} className={column.align}>
                        {formatCell(column, row[column.key])}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
