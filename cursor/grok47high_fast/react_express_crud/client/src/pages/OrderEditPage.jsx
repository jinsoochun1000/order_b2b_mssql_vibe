import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { formatWon, formatYmd } from '../format';

export default function OrderEditPage() {
  const { ordNo } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [qty, setQty] = useState({});
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let ignore = false;
    api(`/api/orders/${encodeURIComponent(ordNo)}`)
      .then((data) => {
        if (ignore) return;
        setOrder(data.order);
        const next = {};
        for (const line of data.order.lines) next[line.ordSeq] = String(line.ordQty);
        setQty(next);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [ordNo]);

  const lines = order?.lines.map((line) => ({
    ...line,
    ordQty: Number(qty[line.ordSeq] || 0),
  })) || [];
  const totalQty = lines.reduce((sum, line) => sum + (Number.isInteger(line.ordQty) ? line.ordQty : 0), 0);
  const totalAmt = lines.reduce(
    (sum, line) => sum + (Number.isInteger(line.ordQty) ? line.ordQty * line.unitPrice : 0),
    0,
  );

  async function submit(event) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const data = await api(`/api/orders/${encodeURIComponent(ordNo)}`, {
        method: 'PUT',
        body: JSON.stringify({
          lines: lines.map((line) => ({ ordSeq: line.ordSeq, ordQty: Number(qty[line.ordSeq]) })),
        }),
      });
      navigate('/orders', {
        state: { message: `주문 ${data.order.ordNo} 수량을 변경했습니다.` },
      });
    } catch (err) {
      setError(err.message);
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="page-head">
        <div>
          <h1>주문수정</h1>
          <p className="muted">수량을 바꾼 뒤 변경등록합니다. 단가는 주문 당시 금액을 유지합니다.</p>
        </div>
        <Link to="/orders">목록으로</Link>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {!order && !error ? <p className="muted">불러오는 중</p> : null}
      {order ? (
        <section className="card">
          <h2>{order.ordNo}</h2>
          <p className="muted">{formatYmd(order.ordDt)}{order.remark ? ` · ${order.remark}` : ''}</p>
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
                {lines.map((line) => (
                  <tr key={line.ordSeq}>
                    <td>{line.ordSeq}</td>
                    <td>
                      {line.itemNm}
                      <div className="code">{line.itemCd}</div>
                    </td>
                    <td className="num">{formatWon(line.unitPrice)}</td>
                    <td className="num">
                      <input
                        className="qty"
                        type="number"
                        min="1"
                        max="9999"
                        step="1"
                        inputMode="numeric"
                        aria-label={`${line.itemNm} 수량`}
                        value={qty[line.ordSeq] ?? ''}
                        onChange={(event) => setQty((current) => ({
                          ...current,
                          [line.ordSeq]: event.target.value,
                        }))}
                      />
                    </td>
                    <td className="num">
                      {Number.isInteger(line.ordQty) ? formatWon(line.unitPrice * line.ordQty) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="summary-row">
            <span>수량 {totalQty.toLocaleString('ko-KR')}</span>
            <strong>{formatWon(totalAmt)}</strong>
            <button type="submit" disabled={pending}>변경등록</button>
          </div>
        </section>
      ) : null}
    </form>
  );
}
