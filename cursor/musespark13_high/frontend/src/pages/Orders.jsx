import React, { useEffect, useState } from 'react';
import { api } from './api.js';

// 주문하기: 상품선택 + 수량입력 + 등록
export function OrderForm({ items, onDone }) {
  const [itemCd, setItemCd] = useState('');
  const [qty, setQty] = useState(1);

  const submit = async (e) => {
    e.preventDefault();
    if (!itemCd) return alert('상품을 선택하세요.');
    if (!(Number(qty) > 0)) return alert('수량은 1 이상 입력하세요.');
    await api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ items: [{ itemCd, qty: Number(qty) }] }),
    });
    alert('주문등록 완료');
    setItemCd('');
    setQty(1);
    onDone?.();
  };

  return (
    <form onSubmit={submit} style={{ border: '1px solid #ccc', padding: 12, marginBottom: 16 }}>
      <h3>주문하기</h3>
      <select value={itemCd} onChange={(e) => setItemCd(e.target.value)}>
        <option value="">상품선택</option>
        {items.map((it) => (
          <option key={it.itemCd} value={it.itemCd}>
            {it.itemNm} ({it.price.toLocaleString()}원)
          </option>
        ))}
      </select>{' '}
      <input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} style={{ width: 80 }} />{' '}
      <button type="submit">등록</button>
    </form>
  );
}

// 주문목록 + 수정(수량수정/변경등록) + 삭제(주문취소)
export function OrderList({ orders, onReload }) {
  const [editing, setEditing] = useState({}); // { ordNo: qty }

  const saveEdit = async (ord) => {
    const qty = Number(editing[ord.ordNo]);
    if (!(qty > 0)) return alert('수량은 1 이상 입력하세요.');
    // 단일상품 주문 가정 (학습용). 멀티상품은 items 배열 그대로 보내면 됨.
    const items = ord.items.map((d) => ({ itemCd: d.itemCd, qty }));
    await api(`/api/orders/${ord.ordNo}`, { method: 'PUT', body: JSON.stringify({ items }) });
    alert('변경등록 완료');
    setEditing((p) => ({ ...p, [ord.ordNo]: undefined }));
    onReload?.();
  };

  const cancel = async (ordNo) => {
    if (!confirm(`${ordNo}번 주문을 취소할까요?`)) return;
    await api(`/api/orders/${ordNo}`, { method: 'DELETE' });
    alert('주문취소 완료');
    onReload?.();
  };

  if (orders.length === 0) return <p>주문내역 없음</p>;
  return (
    <div>
      <h3>주문목록</h3>
      {orders.map((ord) => (
        <div key={ord.ordNo} style={{ border: '1px solid #ddd', padding: 8, marginBottom: 8 }}>
          <b>주문번호 {ord.ordNo}</b> ({new Date(ord.ordDt).toLocaleString()})
          {ord.items.map((d) => (
            <div key={d.seqNo}>
              {d.itemNm} / {d.qty}개 / {d.price.toLocaleString()}원
            </div>
          ))}
          <div style={{ marginTop: 8 }}>
            수량수정:{' '}
            <input
              type="number"
              min="1"
              placeholder="수량"
              value={editing[ord.ordNo] ?? ord.items[0]?.qty ?? 1}
              onChange={(e) => setEditing((p) => ({ ...p, [ord.ordNo]: e.target.value }))}
              style={{ width: 80 }}
            />{' '}
            <button onClick={() => saveEdit(ord)}>변경등록</button>{' '}
            <button onClick={() => cancel(ord.ordNo)}>주문취소</button>
          </div>
        </div>
      ))}
    </div>
  );
}
