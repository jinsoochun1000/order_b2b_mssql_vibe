import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, Trash2, Save, AlertCircle, RefreshCw } from 'lucide-react';
import { orderApi, itemApi } from '../api/client';

export default function OrderEditModal({ ordNo, onClose, onUpdated, showToast }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [orderHeader, setOrderHeader] = useState(null);
  const [items, setItems] = useState([]);
  const [remark, setRemark] = useState('');
  const [availableItems, setAvailableItems] = useState([]);
  const [selectedAddItemCd, setSelectedAddItemCd] = useState('');

  // 1. 주문 상세 조회 및 수정용 상태 초기화
  useEffect(() => {
    const fetchOrderDetail = async () => {
      try {
        setLoading(true);
        const [ordRes, itemRes] = await Promise.all([
          orderApi.getOrder(ordNo),
          itemApi.getItems()
        ]);

        if (ordRes.data.success) {
          const { order, items: dtlItems } = ordRes.data.data;
          setOrderHeader(order);
          setRemark(order.REMARK || '');
          setItems(dtlItems.map(it => ({
            ordSeq: it.ORD_SEQ,
            itemCd: it.ITEM_CD,
            itemNm: it.ITEM_NM,
            unitPrice: Number(it.UNIT_PRICE),
            ordQty: Number(it.ORD_QTY),
            category: it.CATEGORY,
            unit: it.UNIT
          })));
        }

        if (itemRes.data.success) {
          setAvailableItems(itemRes.data.data);
        }
      } catch (err) {
        console.error('주문 정보 조회 실패:', err);
        alert('주문 상세 정보를 불러오지 못했습니다.');
        onClose();
      } finally {
        setLoading(false);
      }
    };

    fetchOrderDetail();
  }, [ordNo]);

  // 수량 증감 처리
  const handleQtyChange = (itemCd, delta) => {
    setItems(prev => prev.map(it => {
      if (it.itemCd === itemCd) {
        const nextQty = Math.max(1, it.ordQty + delta);
        return { ...it, ordQty: nextQty };
      }
      return it;
    }));
  };

  // 수량 직접 입력 처리
  const handleDirectQtyChange = (itemCd, val) => {
    const num = Math.max(1, parseInt(val, 10) || 1);
    setItems(prev => prev.map(it => {
      if (it.itemCd === itemCd) {
        return { ...it, ordQty: num };
      }
      return it;
    }));
  };

  // 품목 삭제
  const handleRemoveItem = (itemCd) => {
    if (items.length <= 1) {
      alert('최소 1개 이상의 품목이 유지되어야 합니다.');
      return;
    }
    setItems(prev => prev.filter(it => it.itemCd !== itemCd));
  };

  // 신규 품목 추가
  const handleAddNewItem = () => {
    if (!selectedAddItemCd) return;
    const exists = items.find(it => it.itemCd === selectedAddItemCd);
    if (exists) {
      handleQtyChange(selectedAddItemCd, 1);
      setSelectedAddItemCd('');
      return;
    }

    const targetItem = availableItems.find(it => it.ITEM_CD === selectedAddItemCd);
    if (!targetItem) return;

    setItems(prev => [
      ...prev,
      {
        ordSeq: prev.length + 1,
        itemCd: targetItem.ITEM_CD,
        itemNm: targetItem.ITEM_NM,
        unitPrice: Number(targetItem.PRICE),
        ordQty: 1,
        category: targetItem.CATEGORY,
        unit: targetItem.UNIT
      }
    ]);
    setSelectedAddItemCd('');
  };

  // 실시간 합계 계산
  const totalQty = items.reduce((sum, it) => sum + it.ordQty, 0);
  const totalAmt = items.reduce((sum, it) => sum + (it.unitPrice * it.ordQty), 0);

  // 2. 변경등록 (PUT /api/orders/:ordNo)
  const handleSave = async () => {
    if (items.length === 0) {
      alert('주문 품목을 1개 이상 지정해야 합니다.');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        items: items.map(it => ({
          itemCd: it.itemCd,
          ordQty: it.ordQty
        })),
        remark: remark.trim()
      };

      const res = await orderApi.updateOrder(ordNo, payload);
      if (res.data.success) {
        showToast?.(`주문(${ordNo})의 수량 및 품목이 성공적으로 변경등록되었습니다.`);
        onUpdated();
        onClose();
      }
    } catch (err) {
      console.error('주문 수정 실패:', err);
      alert(err.response?.data?.message || '주문 수정 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">주문 수정 (수량수정 & 변경등록)</h3>
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 2 }}>
              주문번호: <strong>{ordNo}</strong>
            </p>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {loading ? (
            <div className="empty-box">주문 상세 정보를 조회 중입니다...</div>
          ) : (
            <>
              {/* 기본 정보 바 */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 12,
                backgroundColor: '#f8fafc',
                padding: '12px 16px',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                marginBottom: 18,
                fontSize: '0.85rem'
              }}>
                <div>
                  <span style={{ color: '#64748b' }}>거래처: </span>
                  <strong>{orderHeader?.CUST_NM}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>주문일자: </span>
                  <strong>{orderHeader?.ORD_DT}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>주문상태: </span>
                  <span className={`badge badge-${orderHeader?.ORD_STATUS.toLowerCase()}`}>
                    {orderHeader?.ORD_STATUS === 'ORDERED' ? '주문접수' : orderHeader?.ORD_STATUS}
                  </span>
                </div>
              </div>

              {/* 품목 추가 셀렉트 박스 */}
              <div style={{
                display: 'flex',
                gap: 8,
                marginBottom: 14,
                alignItems: 'center'
              }}>
                <select
                  className="form-input"
                  style={{ flex: 1, padding: '7px 10px', fontSize: '0.85rem' }}
                  value={selectedAddItemCd}
                  onChange={(e) => setSelectedAddItemCd(e.target.value)}
                >
                  <option value="">+ 추가할 상품 선택</option>
                  {availableItems.map(it => (
                    <option key={it.ITEM_CD} value={it.ITEM_CD}>
                      [{it.ITEM_CD}] {it.ITEM_NM} ({Number(it.PRICE).toLocaleString()}원)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!selectedAddItemCd}
                  onClick={handleAddNewItem}
                >
                  <Plus size={14} />
                  <span>품목 추가</span>
                </button>
              </div>

              {/* 주문 품목 테이블 */}
              <div className="table-responsive" style={{ border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 16 }}>
                <table className="order-table" style={{ fontSize: '0.84rem' }}>
                  <thead>
                    <tr>
                      <th style={{ width: 40 }}>순번</th>
                      <th>상품명</th>
                      <th style={{ textAlign: 'right', width: 95 }}>단가</th>
                      <th style={{ textAlign: 'center', width: 140 }}>수량 수정</th>
                      <th style={{ textAlign: 'right', width: 105 }}>소계</th>
                      <th style={{ textAlign: 'center', width: 50 }}>삭제</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it, idx) => (
                      <tr key={it.itemCd}>
                        <td style={{ textAlign: 'center', color: '#94a3b8' }}>{idx + 1}</td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{it.itemNm}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{it.itemCd}</div>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {it.unitPrice.toLocaleString()}원
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <div className="qty-input-group" style={{ margin: '0 auto', width: 96, height: 28 }}>
                            <button
                              type="button"
                              className="qty-btn"
                              style={{ height: 28, width: 26 }}
                              onClick={() => handleQtyChange(it.itemCd, -1)}
                            >
                              <Minus size={11} />
                            </button>
                            <input
                              type="number"
                              className="qty-field"
                              style={{ height: 28 }}
                              min="1"
                              value={it.ordQty}
                              onChange={(e) => handleDirectQtyChange(it.itemCd, e.target.value)}
                            />
                            <button
                              type="button"
                              className="qty-btn"
                              style={{ height: 28, width: 26 }}
                              onClick={() => handleQtyChange(it.itemCd, 1)}
                            >
                              <Plus size={11} />
                            </button>
                          </div>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>
                          {(it.unitPrice * it.ordQty).toLocaleString()}원
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}
                            onClick={() => handleRemoveItem(it.itemCd)}
                            title="삭제"
                          >
                            <Trash2 size={15} color="#ef4444" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 요청사항 수정 */}
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>주문 요청사항 (REMARK)</label>
                <textarea
                  className="form-input"
                  rows="2"
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  placeholder="요청사항을 입력하세요"
                  style={{ resize: 'none', fontSize: '0.85rem' }}
                />
              </div>

              {/* 합계 요약 박스 */}
              <div style={{
                backgroundColor: '#eff6ff',
                padding: '14px 18px',
                borderRadius: 8,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                border: '1px solid #bfdbfe'
              }}>
                <span style={{ fontSize: '0.9rem', color: '#1e40af', fontWeight: 600 }}>
                  수정 후 총 합계: {items.length}개 품목 / 총 {totalQty}개
                </span>
                <span style={{ fontSize: '1.2rem', color: '#1e3a8a', fontWeight: 800 }}>
                  {totalAmt.toLocaleString()} 원
                </span>
              </div>
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
            취소
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving || loading || items.length === 0}
          >
            <Save size={16} />
            <span>{saving ? '변경등록 처리 중...' : '변경등록 (저장)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
