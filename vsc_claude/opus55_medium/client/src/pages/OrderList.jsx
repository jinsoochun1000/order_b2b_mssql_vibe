import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, won } from '../api.js';

const STATUS_NM = { ORDERED: '주문', CANCELLED: '취소' };

// 주문목록 + 주문취소
export default function OrderList() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');

  const load = () => api('/orders').then(setOrders).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const onCancel = async (ordNo) => {
    if (!confirm(`${ordNo} 주문을 취소하시겠습니까?`)) return;
    try {
      await api(`/orders/${ordNo}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2>주문목록</h2>
      {error && <p className="error">{error}</p>}
      <table>
        <thead>
          <tr><th>주문번호</th><th>주문일자</th><th>상품</th><th>총수량</th><th>총금액</th><th>상태</th><th>비고</th><th></th></tr>
        </thead>
        <tbody>
          {orders.length === 0 && <tr><td colSpan="8">주문 내역이 없습니다.</td></tr>}
          {orders.map((o) => (
            <tr key={o.ORD_NO} className={o.ORD_STATUS === 'CANCELLED' ? 'cancelled' : ''}>
              <td>{o.ORD_NO}</td>
              <td>{o.ORD_DT.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')}</td>
              <td className="left">
                {o.FIRST_ITEM_NM}{o.ITEM_CNT > 1 && ` 외 ${o.ITEM_CNT - 1}건`}
              </td>
              <td className="num">{won(o.TOTAL_QTY)}</td>
              <td className="num">{won(o.TOTAL_AMT)}</td>
              <td>{STATUS_NM[o.ORD_STATUS] || o.ORD_STATUS}</td>
              <td className="left">{o.REMARK}</td>
              <td>
                {o.ORD_STATUS === 'ORDERED' && (
                  <>
                    <Link to={`/orders/${o.ORD_NO}/edit`}>수정</Link>{' '}
                    <button className="danger" onClick={() => onCancel(o.ORD_NO)}>취소</button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
