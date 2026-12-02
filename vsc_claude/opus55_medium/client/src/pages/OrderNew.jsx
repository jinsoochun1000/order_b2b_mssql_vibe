import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, won } from '../api.js';

// 주문하기: 상품선택(체크) → 수량입력 → 등록
export default function OrderNew() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [qty, setQty] = useState({});          // { ITEM_CD: 수량 }
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/items').then(setItems).catch((e) => setError(e.message));
  }, []);

  const toggle = (itemCd) => {
    setQty((prev) => {
      const next = { ...prev };
      if (itemCd in next) delete next[itemCd];
      else next[itemCd] = 1;
      return next;
    });
  };

  const selected = items.filter((i) => i.ITEM_CD in qty);
  const totalAmt = selected.reduce((s, i) => s + i.PRICE * (Number(qty[i.ITEM_CD]) || 0), 0);

  const onSubmit = async () => {
    setError('');
    const body = {
      items: selected.map((i) => ({ itemCd: i.ITEM_CD, qty: Number(qty[i.ITEM_CD]) })),
      remark,
    };
    try {
      const { ordNo } = await api('/orders', { method: 'POST', body });
      alert(`주문이 등록되었습니다. (${ordNo})`);
      navigate('/orders');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <h2>주문하기</h2>
      <table>
        <thead>
          <tr><th>선택</th><th>상품코드</th><th>상품명</th><th>단위</th><th>단가</th><th>수량</th><th>금액</th></tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const checked = i.ITEM_CD in qty;
            return (
              <tr key={i.ITEM_CD}>
                <td><input type="checkbox" checked={checked} onChange={() => toggle(i.ITEM_CD)} /></td>
                <td>{i.ITEM_CD}</td>
                <td className="left">{i.ITEM_NM}</td>
                <td>{i.UNIT}</td>
                <td className="num">{won(i.PRICE)}</td>
                <td>
                  <input type="number" min="1" disabled={!checked} value={checked ? qty[i.ITEM_CD] : ''}
                         onChange={(e) => setQty({ ...qty, [i.ITEM_CD]: e.target.value })} />
                </td>
                <td className="num">{checked ? won(i.PRICE * (Number(qty[i.ITEM_CD]) || 0)) : ''}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="form-row">
        <label>비고 <input value={remark} onChange={(e) => setRemark(e.target.value)} /></label>
        <span>합계: <b>{won(totalAmt)}</b> 원</span>
        <button disabled={selected.length === 0} onClick={onSubmit}>주문 등록</button>
      </div>
      {error && <p className="error">{error}</p>}
    </>
  );
}
