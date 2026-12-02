import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmt } from '../api';

export default function OrderList() {
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null); // 상세 펼친 주문
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setOrders(await api.orders());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleDetail = async (ordNo) => {
    if (selected?.ORD_NO === ordNo) return setSelected(null);
    try {
      setSelected(await api.order(ordNo));
    } catch (err) {
      setError(err.message);
    }
  };

  const cancel = async (ordNo) => {
    if (!window.confirm(`주문 ${ordNo} 을(를) 취소하시겠습니까?`)) return;
    try {
      await api.cancelOrder(ordNo);
      setSelected(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <section>
      <div className="page-head">
        <h2>주문목록</h2>
        <Link to="/orders/new" className="btn btn-primary">+ 주문하기</Link>
      </div>

      {error && <p className="error">{error}</p>}
      {loading ? (
        <p>불러오는 중...</p>
      ) : orders.length === 0 ? (
        <p className="empty">주문 내역이 없습니다.</p>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>주문번호</th>
              <th>주문일</th>
              <th>상태</th>
              <th className="num">품목수</th>
              <th className="num">총수량</th>
              <th className="num">총금액</th>
              <th>비고</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <Fragment key={o.ORD_NO}>
                <tr className={o.ORD_STATUS === 'CANCELLED' ? 'row-cancelled' : ''}>
                  <td>
                    <button className="link" onClick={() => toggleDetail(o.ORD_NO)}>{o.ORD_NO}</button>
                  </td>
                  <td>{fmt.date(o.ORD_DT)}</td>
                  <td><span className={`badge ${o.ORD_STATUS.toLowerCase()}`}>{fmt.status(o.ORD_STATUS)}</span></td>
                  <td className="num">{o.LINE_CNT}</td>
                  <td className="num">{o.TOTAL_QTY}</td>
                  <td className="num">{fmt.won(o.TOTAL_AMT)}</td>
                  <td>{o.REMARK}</td>
                  <td className="actions">
                    {o.ORD_STATUS === 'ORDERED' && (
                      <>
                        <Link to={`/orders/${encodeURIComponent(o.ORD_NO)}/edit`} className="btn btn-sm">수정</Link>
                        <button className="btn btn-sm btn-danger" onClick={() => cancel(o.ORD_NO)}>취소</button>
                      </>
                    )}
                  </td>
                </tr>
                {selected?.ORD_NO === o.ORD_NO && (
                  <tr className="detail-row">
                    <td colSpan={8}>
                      <table className="table inner">
                        <thead>
                          <tr>
                            <th>순번</th>
                            <th>상품코드</th>
                            <th>상품명</th>
                            <th className="num">단가</th>
                            <th className="num">수량</th>
                            <th className="num">금액</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selected.details.map((d) => (
                            <tr key={d.ORD_SEQ}>
                              <td>{d.ORD_SEQ}</td>
                              <td>{d.ITEM_CD}</td>
                              <td>{d.ITEM_NM}</td>
                              <td className="num">{fmt.won(d.UNIT_PRICE)}</td>
                              <td className="num">{d.ORD_QTY}</td>
                              <td className="num">{fmt.won(d.ORD_AMT)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
