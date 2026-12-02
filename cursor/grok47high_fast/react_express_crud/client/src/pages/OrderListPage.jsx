import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import { formatWon, formatYmd, statusLabel } from '../format';

export default function OrderListPage() {
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [message, setMessage] = useState(location.state?.message || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  function load() {
    setLoading(true);
    setError('');
    api('/api/orders')
      .then((data) => setOrders(data.orders))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  async function cancelOrder(order) {
    const ok = window.confirm(`${order.ordNo} 주문을 취소할까요? 주문과 상세가 삭제됩니다.`);
    if (!ok) return;
    setError('');
    setMessage('');
    try {
      await api(`/api/orders/${encodeURIComponent(order.ordNo)}`, { method: 'DELETE' });
      setMessage(`${order.ordNo} 주문을 취소했습니다.`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>주문목록</h1>
          <p className="muted">로그인한 거래처의 주문만 표시합니다.</p>
        </div>
        <Link className="button" to="/orders/new">주문하기</Link>
      </div>
      {message ? <p className="banner">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      {loading ? <p className="muted">불러오는 중</p> : null}
      {!loading && orders.length === 0 ? <p className="card empty">등록된 주문이 없습니다.</p> : null}
      {orders.map((order) => (
        <article className="card order" key={order.ordNo}>
          <header>
            <div>
              <h2>{order.ordNo}</h2>
              <p className="muted">
                {formatYmd(order.ordDt)} · {statusLabel(order.ordStatus)} · 수량 {order.totalQty.toLocaleString('ko-KR')}
              </p>
              {order.remark ? <p>{order.remark}</p> : null}
            </div>
            <div className="order-actions">
              <strong>{formatWon(order.totalAmt)}</strong>
              <Link to={`/orders/${encodeURIComponent(order.ordNo)}/edit`}>수량수정</Link>
              <button type="button" className="danger" onClick={() => cancelOrder(order)}>주문취소</button>
            </div>
          </header>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>순번</th>
                  <th>상품</th>
                  <th className="num">단가</th>
                  <th className="num">수량</th>
                  <th className="num">금액</th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((line) => (
                  <tr key={line.ordSeq}>
                    <td>{line.ordSeq}</td>
                    <td>
                      {line.itemNm}
                      <div className="code">{line.itemCd}</div>
                    </td>
                    <td className="num">{formatWon(line.unitPrice)}</td>
                    <td className="num">{line.ordQty.toLocaleString('ko-KR')}</td>
                    <td className="num">{formatWon(line.ordAmt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      ))}
    </section>
  );
}
