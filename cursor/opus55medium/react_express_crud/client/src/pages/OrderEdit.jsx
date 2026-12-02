import { useEffect, useState } from 'react'
import { api, won, fmtDate } from '../api.js'

// 주문수정: 수량수정 -> 변경등록
export default function OrderEdit({ ordNo, onDone }) {
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api(`/orders/${ordNo}`).then(setOrder).catch((err) => setError(err.message))
  }, [ordNo])

  if (!order) return <p className="error">{error}</p>

  const editable = order.ORD_STATUS === 'ORDERED'
  const totalQty = order.details.reduce((s, d) => s + d.ORD_QTY, 0)
  const totalAmt = order.details.reduce((s, d) => s + d.UNIT_PRICE * d.ORD_QTY, 0)

  const changeQty = (seq, value) => {
    const q = Math.max(1, parseInt(value, 10) || 1)
    setOrder({ ...order, details: order.details.map((d) => (d.ORD_SEQ === seq ? { ...d, ORD_QTY: q } : d)) })
  }

  const handleSave = async () => {
    try {
      await api(`/orders/${ordNo}`, {
        method: 'PUT',
        body: { items: order.details.map((d) => ({ ordSeq: d.ORD_SEQ, qty: d.ORD_QTY })), remark: order.REMARK },
      })
      alert('변경 내용이 등록되었습니다.')
      onDone()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <h2>{editable ? '주문수정' : '주문상세'} - {order.ORD_NO}</h2>
      <p>주문일자 {fmtDate(order.ORD_DT)} / 등록자 {order.REG_ID}</p>
      <table>
        <thead>
          <tr><th>순번</th><th>상품</th><th>단가</th><th>수량</th><th>금액</th></tr>
        </thead>
        <tbody>
          {order.details.map((d) => (
            <tr key={d.ORD_SEQ}>
              <td>{d.ORD_SEQ}</td>
              <td className="left">{d.ITEM_NM}<br /><small>{d.ITEM_CD}</small></td>
              <td className="right">{won(d.UNIT_PRICE)}</td>
              <td>
                {editable
                  ? <input type="number" min="1" value={d.ORD_QTY} onChange={(e) => changeQty(d.ORD_SEQ, e.target.value)} />
                  : d.ORD_QTY}
              </td>
              <td className="right">{won(d.UNIT_PRICE * d.ORD_QTY)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="summary">
        <input
          placeholder="요청사항" value={order.REMARK || ''} disabled={!editable}
          onChange={(e) => setOrder({ ...order, REMARK: e.target.value })}
        />
        <strong>총 {totalQty}개 / {won(totalAmt)}</strong>
        <button onClick={onDone}>목록</button>
        {editable && <button className="primary" onClick={handleSave}>변경 등록</button>}
      </div>
      {error && <p className="error">{error}</p>}
    </section>
  )
}
