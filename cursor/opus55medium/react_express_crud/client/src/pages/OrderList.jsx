import { useEffect, useState } from 'react'
import { api, won, fmtDate } from '../api.js'

const STATUS_NM = { ORDERED: '주문완료', CANCELLED: '주문취소' }

// 주문목록 + 주문취소
export default function OrderList({ onEdit }) {
  const [orders, setOrders] = useState([])
  const [error, setError] = useState('')

  const load = () => api('/orders').then(setOrders).catch((err) => setError(err.message))

  useEffect(() => { load() }, [])

  const handleCancel = async (ordNo) => {
    if (!confirm(`주문 ${ordNo} 을(를) 취소하시겠습니까?`)) return
    try {
      await api(`/orders/${ordNo}`, { method: 'DELETE' })
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <h2>주문목록</h2>
      {error && <p className="error">{error}</p>}
      <table>
        <thead>
          <tr><th>주문번호</th><th>주문일자</th><th>상태</th><th>총수량</th><th>총금액</th><th>요청사항</th><th></th></tr>
        </thead>
        <tbody>
          {orders.length === 0 && <tr><td colSpan="7">주문 내역이 없습니다.</td></tr>}
          {orders.map((o) => (
            <tr key={o.ORD_NO}>
              <td>{o.ORD_NO}</td>
              <td>{fmtDate(o.ORD_DT)}</td>
              <td><span className={`status ${o.ORD_STATUS}`}>{STATUS_NM[o.ORD_STATUS] || o.ORD_STATUS}</span></td>
              <td className="right">{o.TOTAL_QTY}</td>
              <td className="right">{won(o.TOTAL_AMT)}</td>
              <td className="left">{o.REMARK}</td>
              <td>
                <button onClick={() => onEdit(o.ORD_NO)}>{o.ORD_STATUS === 'ORDERED' ? '수정' : '상세'}</button>
                {o.ORD_STATUS === 'ORDERED' && (
                  <button className="danger" onClick={() => handleCancel(o.ORD_NO)}>취소</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
