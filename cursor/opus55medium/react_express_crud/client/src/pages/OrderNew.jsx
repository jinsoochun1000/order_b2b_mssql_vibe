import { useEffect, useState } from 'react'
import { api, won } from '../api.js'

// 주문하기: 상품선택 -> 수량입력 -> 등록
export default function OrderNew({ onDone }) {
  const [items, setItems] = useState([])
  const [qty, setQty] = useState({}) // { [ITEM_CD]: 수량 }
  const [remark, setRemark] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    api('/items').then(setItems).catch((err) => setError(err.message))
  }, [])

  const selected = items.filter((i) => qty[i.ITEM_CD] > 0)
  const totalAmt = selected.reduce((sum, i) => sum + i.PRICE * qty[i.ITEM_CD], 0)

  const handleSubmit = async () => {
    if (selected.length === 0) return setError('상품을 선택하고 수량을 입력하세요.')
    try {
      const { ordNo } = await api('/orders', {
        method: 'POST',
        body: { items: selected.map((i) => ({ itemCd: i.ITEM_CD, qty: qty[i.ITEM_CD] })), remark },
      })
      alert(`주문이 등록되었습니다. (${ordNo})`)
      onDone()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <h2>주문하기</h2>
      <table>
        <thead>
          <tr><th></th><th>상품</th><th>분류</th><th>단가</th><th>재고</th><th>수량</th><th>금액</th></tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const q = qty[i.ITEM_CD] || 0
            return (
              <tr key={i.ITEM_CD} className={q > 0 ? 'selected' : ''}>
                <td>{i.IMG_URL && <img src={i.IMG_URL} alt="" />}</td>
                <td className="left">{i.ITEM_NM}<br /><small>{i.ITEM_CD}</small></td>
                <td>{i.CATEGORY}</td>
                <td className="right">{won(i.PRICE)}</td>
                <td className="right">{i.STOCK_QTY}{i.UNIT}</td>
                <td>
                  <input
                    type="number" min="0" value={q}
                    onChange={(e) => setQty({ ...qty, [i.ITEM_CD]: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                  />
                </td>
                <td className="right">{q > 0 ? won(i.PRICE * q) : '-'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="summary">
        <input placeholder="요청사항 (선택)" value={remark} onChange={(e) => setRemark(e.target.value)} />
        <strong>선택 {selected.length}건 / 합계 {won(totalAmt)}</strong>
        <button className="primary" onClick={handleSubmit}>주문 등록</button>
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  )
}
