import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, won } from '../api.js';

// 주문수정: 수량수정 → 변경등록
export default function OrderEdit() {
  const { ordNo } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [qty, setQty] = useState({});          // { ORD_SEQ: 수량 }
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/orders/${ordNo}`)
      .then((o) => {
        setOrder(o);
        setQty(Object.fromEntries(o.details.map((d) => [d.ORD_SEQ, d.ORD_QTY])));
        setRemark(o.REMARK || '');
      })
      .catch((e) => setError(e.message));
  }, [ordNo]);

  if (!order) return error ? <p className="error">{error}</p> : <p>불러오는 중...</p>;

  const totalAmt = order.details.reduce((s, d) => s + d.UNIT_PRICE * (Number(qty[d.ORD_SEQ]) || 0), 0);

  const onSubmit = async () => {
    setError('');
    const body = {
      lines: order.details.map((d) => ({ ordSeq: d.ORD_SEQ, qty: Number(qty[d.ORD_SEQ]) })),
      remark,
    };
    try {
      await api(`/orders/${ordNo}`, { method: 'PUT', body });
      alert('주문이 변경되었습니다.');
      navigate('/orders');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2>주문수정 - {order.ORD_NO}</h2>
      <table>
        <thead>
          <tr><th>순번</th><th>상품코드</th><th>상품명</th><th>단가</th><th>수량</th><th>금액</th></tr>
        </thead>
        <tbody>
          {order.details.map((d) => (
            <tr key={d.ORD_SEQ}>
              <td>{d.ORD_SEQ}</td>
              <td>{d.ITEM_CD}</td>
              <td className="left">{d.ITEM_NM}</td>
              <td className="num">{won(d.UNIT_PRICE)}</td>
              <td>
                <input type="number" min="1" value={qty[d.ORD_SEQ]}
                       onChange={(e) => setQty({ ...qty, [d.ORD_SEQ]: e.target.value })} />
              </td>
              <td className="num">{won(d.UNIT_PRICE * (Number(qty[d.ORD_SEQ]) || 0))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="form-row">
        <label>비고 <input value={remark} onChange={(e) => setRemark(e.target.value)} /></label>
        <span>합계: <b>{won(totalAmt)}</b> 원</span>
        <button onClick={onSubmit}>변경 등록</button>
        <button className="secondary" onClick={() => navigate('/orders')}>목록</button>
      </div>
      {error && <p className="error">{error}</p>}
    </>
  );
}
