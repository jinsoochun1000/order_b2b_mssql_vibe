import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api, fmt } from '../api';

// 주문하기(/orders/new) 와 주문수정(/orders/:ordNo/edit) 을 하나의 폼으로 처리
export default function OrderForm() {
  const { ordNo } = useParams();
  const isEdit = Boolean(ordNo);
  const navigate = useNavigate();

  const [items, setItems] = useState([]);       // 상품 목록
  const [cart, setCart] = useState({});         // { [itemCd]: qty }
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // 초기 로딩: 상품 목록 + (수정이면) 기존 주문
  useEffect(() => {
    (async () => {
      try {
        const itemList = await api.items();
        setItems(itemList);

        if (isEdit) {
          const order = await api.order(ordNo);
          if (order.ORD_STATUS !== 'ORDERED') {
            setError('취소된 주문은 수정할 수 없습니다.');
          }
          setRemark(order.REMARK || '');
          setCart(Object.fromEntries(order.details.map((d) => [d.ITEM_CD, d.ORD_QTY])));
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [ordNo, isEdit]);

  const setQty = (itemCd, value) => {
    const qty = Math.max(0, Math.floor(Number(value) || 0));
    setCart((prev) => {
      const next = { ...prev };
      if (qty === 0) delete next[itemCd];
      else next[itemCd] = qty;
      return next;
    });
  };

  // 선택된 상품 라인 + 합계
  const lines = useMemo(
    () =>
      items
        .filter((it) => cart[it.ITEM_CD])
        .map((it) => ({ ...it, qty: cart[it.ITEM_CD], amt: Number(it.PRICE) * cart[it.ITEM_CD] })),
    [items, cart]
  );
  const totalQty = lines.reduce((s, l) => s + l.qty, 0);
  const totalAmt = lines.reduce((s, l) => s + l.amt, 0);

  const submit = async (e) => {
    e.preventDefault();
    if (lines.length === 0) return setError('주문 상품을 1개 이상 선택하세요.');

    setError('');
    setSaving(true);
    try {
      const payload = { remark, items: lines.map((l) => ({ itemCd: l.ITEM_CD, qty: l.qty })) };
      if (isEdit) {
        await api.updateOrder(ordNo, payload);
        alert('주문이 수정되었습니다.');
      } else {
        const r = await api.createOrder(payload);
        alert(`주문이 등록되었습니다.\n주문번호: ${r.ordNo}`);
      }
      navigate('/orders');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p>불러오는 중...</p>;

  return (
    <form onSubmit={submit}>
      <div className="page-head">
        <h2>{isEdit ? `주문수정 - ${ordNo}` : '주문하기'}</h2>
        <Link to="/orders" className="btn">목록</Link>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="form-grid">
        {/* 1) 상품 선택 & 수량 입력 */}
        <div className="card">
          <h3>상품 선택</h3>
          <table className="table">
            <thead>
              <tr>
                <th>분류</th>
                <th>상품코드</th>
                <th>상품명</th>
                <th>단위</th>
                <th className="num">단가</th>
                <th className="num">재고</th>
                <th className="num">수량</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.ITEM_CD} className={cart[it.ITEM_CD] ? 'row-selected' : ''}>
                  <td>{it.CATEGORY}</td>
                  <td>{it.ITEM_CD}</td>
                  <td>{it.ITEM_NM}</td>
                  <td>{it.UNIT}</td>
                  <td className="num">{fmt.won(it.PRICE)}</td>
                  <td className="num">{it.STOCK_QTY}</td>
                  <td className="num">
                    <input
                      type="number"
                      min="0"
                      className="qty"
                      value={cart[it.ITEM_CD] || ''}
                      placeholder="0"
                      onChange={(e) => setQty(it.ITEM_CD, e.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 2) 주문 요약 & 등록 */}
        <div className="card summary">
          <h3>주문 내역</h3>
          {lines.length === 0 ? (
            <p className="empty">선택된 상품이 없습니다.</p>
          ) : (
            <ul className="lines">
              {lines.map((l) => (
                <li key={l.ITEM_CD}>
                  <span className="nm">{l.ITEM_NM}</span>
                  <span className="calc">{fmt.won(l.PRICE)} × {l.qty} = <b>{fmt.won(l.amt)}</b></span>
                  <button type="button" className="link" onClick={() => setQty(l.ITEM_CD, 0)}>삭제</button>
                </li>
              ))}
            </ul>
          )}

          <div className="totals">
            <div><span>총 수량</span><b>{totalQty}</b></div>
            <div><span>총 금액</span><b>{fmt.won(totalAmt)}</b></div>
          </div>

          <label>
            비고
            <textarea rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} maxLength={500} />
          </label>

          <button className="btn btn-primary btn-block" disabled={saving || lines.length === 0}>
            {saving ? '저장 중...' : isEdit ? '변경등록' : '주문등록'}
          </button>
        </div>
      </div>
    </form>
  );
}
