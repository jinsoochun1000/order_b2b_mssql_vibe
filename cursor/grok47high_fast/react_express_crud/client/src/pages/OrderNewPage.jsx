import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { formatWon } from '../format';

export default function OrderNewPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [qty, setQty] = useState({});
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let ignore = false;
    api('/api/items')
      .then((data) => {
        if (!ignore) setItems(data.items);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, []);

  const selected = useMemo(
    () => items
      .map((item) => ({ ...item, ordQty: Number(qty[item.itemCd] || 0) }))
      .filter((item) => Number.isInteger(item.ordQty) && item.ordQty > 0),
    [items, qty],
  );
  const totalQty = selected.reduce((sum, item) => sum + item.ordQty, 0);
  const totalAmt = selected.reduce((sum, item) => sum + item.ordQty * item.price, 0);

  function changeQty(itemCd, value) {
    setQty((current) => ({ ...current, [itemCd]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (selected.length === 0) {
      setError('수량을 입력한 상품이 없습니다.');
      return;
    }
    setPending(true);
    try {
      const data = await api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          remark,
          lines: selected.map((item) => ({ itemCd: item.itemCd, ordQty: item.ordQty })),
        }),
      });
      navigate('/orders', {
        state: { message: `주문 ${data.order.ordNo} 을 등록했습니다.` },
      });
    } catch (err) {
      setError(err.message);
      setPending(false);
    }
  }

  const groups = [];
  for (const item of items) {
    const name = item.category || '기타';
    const group = groups.find((entry) => entry.name === name);
    if (group) group.items.push(item);
    else groups.push({ name, items: [item] });
  }

  return (
    <form onSubmit={submit}>
      <div className="page-head">
        <div>
          <h1>주문하기</h1>
          <p className="muted">상품을 고르고 수량을 입력한 뒤 등록합니다. 단가는 등록 시점의 상품가격입니다.</p>
        </div>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {groups.map((group) => (
        <section className="card" key={group.name}>
          <h2>{group.name}</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>상품</th>
                  <th>단위</th>
                  <th className="num">단가</th>
                  <th className="num">재고</th>
                  <th className="num">수량</th>
                </tr>
              </thead>
              <tbody>
                {group.items.map((item) => (
                  <tr key={item.itemCd}>
                    <td>
                      <strong>{item.itemNm}</strong>
                      <div className="code">{item.itemCd}</div>
                    </td>
                    <td>{item.unit}</td>
                    <td className="num">{formatWon(item.price)}</td>
                    <td className="num">{item.stockQty.toLocaleString('ko-KR')}</td>
                    <td className="num">
                      <input
                        className="qty"
                        type="number"
                        min="0"
                        max="9999"
                        step="1"
                        inputMode="numeric"
                        aria-label={`${item.itemNm} 수량`}
                        value={qty[item.itemCd] ?? ''}
                        onChange={(event) => changeQty(item.itemCd, event.target.value)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section className="card summary">
        <label>
          비고
          <textarea
            maxLength={500}
            rows={3}
            value={remark}
            onChange={(event) => setRemark(event.target.value)}
            placeholder="배송 요청이 있으면 입력하세요."
          />
        </label>
        <div className="summary-row">
          <span>선택 {selected.length}종 · 수량 {totalQty.toLocaleString('ko-KR')}</span>
          <strong>{formatWon(totalAmt)}</strong>
          <button type="submit" disabled={pending || totalQty === 0}>
            {pending ? '등록 중' : '등록'}
          </button>
        </div>
      </section>
    </form>
  );
}
