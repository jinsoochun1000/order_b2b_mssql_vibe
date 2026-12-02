import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { X, Save, AlertCircle, Trash2, Plus, Minus } from 'lucide-react';

export default function OrderDetailModal({ ordNo, onClose, onUpdated, showToast }) {
  const [order, setOrder] = useState(null);
  const [items, setItems] = useState([]);
  const [remark, setRemark] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ordNo) return;
    setLoading(true);
    api.getOrder(ordNo)
      .then(res => {
        setOrder(res.order);
        setItems(res.order.items || []);
        setRemark(res.order.remark || '');
      })
      .catch(err => {
        showToast(err.message, 'error');
        onClose();
      })
      .finally(() => setLoading(false));
  }, [ordNo]);

  // 수량 변경 핸들러
  const handleQtyChange = (ordSeq, newQty) => {
    const val = parseInt(newQty, 10);
    if (isNaN(val) || val <= 0) return;

    setItems(prev => prev.map(item => {
      if (item.ordSeq === ordSeq) {
        return {
          ...item,
          ordQty: val,
          ordAmt: Number(item.unitPrice) * val
        };
      }
      return item;
    }));
  };

  // 재계산된 총합계
  const calculatedTotalQty = items.reduce((sum, item) => sum + (parseInt(item.ordQty, 10) || 0), 0);
  const calculatedTotalAmt = items.reduce((sum, item) => sum + (Number(item.ordAmt) || 0), 0);

  // 수정 저장 (PUT)
  const handleSave = async () => {
    if (items.some(i => !i.ordQty || i.ordQty <= 0)) {
      showToast('모든 품목의 수량은 1개 이상이어야 합니다.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        items: items.map(i => ({
          ordSeq: i.ordSeq,
          itemCd: i.itemCd,
          ordQty: i.ordQty
        })),
        remark
      };

      const res = await api.updateOrder(ordNo, payload);
      showToast(res.message);
      onUpdated();
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  // 주문 취소
  const handleCancel = async () => {
    if (!window.confirm(`주문번호 [${ordNo}]을 취소하시겠습니까?`)) {
      return;
    }
    setSaving(true);
    try {
      const res = await api.cancelOrder(ordNo);
      showToast(res.message);
      onUpdated();
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!ordNo) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        {/* 모달 헤더 */}
        <div className="modal-header">
          <div>
            <div style={{ fontSize: '0.8rem', color: '#2563eb', fontWeight: 700, letterSpacing: '0.5px' }}>
              주문 상세 및 수량수정
            </div>
            <div className="modal-title">{ordNo}</div>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* 모달 본문 */}
        <div className="modal-body">
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>
              주문 상세 데이터를 불러오는 중입니다...
            </div>
          ) : !order ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
              주문 정보를 찾을 수 없습니다.
            </div>
          ) : (
            <div>
              {/* 주문 메타정보 */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem', background: '#f8fafc', padding: '1rem', borderRadius: '10px', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                <div>
                  <span style={{ color: '#64748b' }}>거래처명: </span>
                  <strong style={{ color: '#0f172a' }}>{order.custNm} ({order.custCd})</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>주문일자: </span>
                  <strong style={{ color: '#0f172a' }}>{order.ordDt}</strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>진행상태: </span>
                  <strong style={{ color: order.ordStatus === 'CANCELLED' ? '#dc2626' : '#2563eb' }}>
                    {order.ordStatus === 'ORDERED' ? '주문완료' : order.ordStatus === 'CANCELLED' ? '주문취소' : order.ordStatus}
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#64748b' }}>주문등록자: </span>
                  <strong style={{ color: '#0f172a' }}>{order.regId}</strong>
                </div>
              </div>

              {/* 품목별 수량 수정 목록 */}
              <div style={{ marginBottom: '1rem', fontWeight: 700, fontSize: '0.95rem', color: '#0f172a' }}>
                주문 품목 및 수량 변경
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.5rem' }}>
                {items.map(item => (
                  <div key={item.ordSeq} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.85rem', border: '1px solid #e2e8f0', borderRadius: '10px', background: '#ffffff' }}>
                    <div style={{ flex: 1, paddingRight: '1rem' }}>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>{item.itemCd}</div>
                      <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>{item.itemNm}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>
                        단가: {Number(item.unitPrice).toLocaleString()}원 / {item.unit || 'EA'}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                      {/* 수량 변경 컨트롤 (취소된 주문은 수정 불가) */}
                      {order.ordStatus === 'ORDERED' ? (
                        <div className="qty-counter">
                          <button
                            className="qty-btn"
                            onClick={() => handleQtyChange(item.ordSeq, item.ordQty - 1)}
                            disabled={item.ordQty <= 1}
                          >
                            <Minus size={13} />
                          </button>
                          <input
                            type="number"
                            className="qty-input"
                            min="1"
                            value={item.ordQty}
                            onChange={(e) => handleQtyChange(item.ordSeq, e.target.value)}
                          />
                          <button
                            className="qty-btn"
                            onClick={() => handleQtyChange(item.ordSeq, item.ordQty + 1)}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      ) : (
                        <div style={{ fontWeight: 700, padding: '0.3rem 0.6rem', background: '#f1f5f9', borderRadius: '6px' }}>
                          {item.ordQty} EA
                        </div>
                      )}

                      <div style={{ minWidth: '95px', textAlign: 'right', fontWeight: 800, color: '#0f172a', fontSize: '0.95rem' }}>
                        {Number(item.ordAmt).toLocaleString()}원
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* 합계 요약 박스 */}
              <div className="cart-summary-box">
                <div className="summary-row">
                  <span>총 주문수량</span>
                  <span style={{ fontWeight: 700 }}>{calculatedTotalQty} EA</span>
                </div>
                <div className="summary-row total">
                  <span>최종 변경 합계금액</span>
                  <span>{calculatedTotalAmt.toLocaleString()} 원</span>
                </div>
              </div>

              {/* 요청사항/비고 */}
              <div style={{ marginTop: '1rem' }}>
                <label className="form-label">요청사항 / 비고 (REMARK)</label>
                <textarea
                  className="order-remark-input"
                  rows={2}
                  disabled={order.ordStatus !== 'ORDERED'}
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        {/* 모달 푸터 버튼들 */}
        <div className="modal-footer">
          {order?.ordStatus === 'ORDERED' && (
            <button
              className="action-btn cancel"
              onClick={handleCancel}
              disabled={saving}
              style={{ marginRight: 'auto' }}
            >
              <Trash2 size={14} />
              <span>주문 취소하기</span>
            </button>
          )}

          <button
            className="action-btn"
            onClick={onClose}
          >
            닫기
          </button>

          {order?.ordStatus === 'ORDERED' && (
            <button
              className="submit-order-btn"
              style={{ width: 'auto', padding: '0.55rem 1.25rem', fontSize: '0.9rem' }}
              onClick={handleSave}
              disabled={saving}
            >
              <Save size={15} style={{ display: 'inline', marginRight: '5px' }} />
              {saving ? '저장 중...' : '수량 변경 등록'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
