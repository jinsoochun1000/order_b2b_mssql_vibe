import React, { useState, useEffect } from 'react';
import { X, Package, Building2, Calendar, FileText, CheckCircle2, Ban } from 'lucide-react';
import { orderApi } from '../api/client';

export default function OrderDetailModal({ ordNo, onClose, onEditClick, onCancelClick }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        setLoading(true);
        const res = await orderApi.getOrder(ordNo);
        if (res.data.success) {
          setData(res.data.data);
        }
      } catch (err) {
        console.error('주문 상세 조회 에러:', err);
        alert('주문 상세 정보를 불러오지 못했습니다.');
        onClose();
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
  }, [ordNo]);

  if (loading || !data) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
          <div className="modal-body" style={{ textAlign: 'center', padding: '40px' }}>
            주문 정보를 불러오는 중입니다...
          </div>
        </div>
      </div>
    );
  }

  const { order, items } = data;
  const isCancellable = order.ORD_STATUS === 'ORDERED';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-dialog" style={{ maxWidth: 700 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">주문 상세 명세서</h3>
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 2 }}>
              주문번호: <strong>{order.ORD_NO}</strong>
            </p>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          {/* 상태 및 헤더 정보 */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: 16,
            backgroundColor: '#f8fafc',
            padding: 16,
            borderRadius: 8,
            border: '1px solid #e2e8f0',
            marginBottom: 20,
            fontSize: '0.86rem'
          }}>
            <div>
              <div style={{ color: '#64748b', marginBottom: 2 }}>주문거래처</div>
              <strong style={{ fontSize: '0.95rem' }}>{order.CUST_NM}</strong>
              <div style={{ color: '#64748b', fontSize: '0.78rem', marginTop: 2 }}>
                사업자번호: {order.BIZ_NO || '-'} | 대표: {order.REP_NM || '-'}
              </div>
            </div>

            <div>
              <div style={{ color: '#64748b', marginBottom: 2 }}>주문일시 / 상태</div>
              <div>
                <strong>{order.ORD_DT}</strong> ({new Date(order.REG_DT).toLocaleString()})
              </div>
              <div style={{ marginTop: 4 }}>
                <span className={`badge badge-${order.ORD_STATUS.toLowerCase()}`}>
                  {order.ORD_STATUS === 'ORDERED' ? '주문접수 (정상)' : order.ORD_STATUS === 'CANCELLED' ? '주문취소' : order.ORD_STATUS}
                </span>
              </div>
            </div>

            <div style={{ gridColumn: 'span 2' }}>
              <div style={{ color: '#64748b', marginBottom: 2 }}>배송지 및 연락처</div>
              <div>{order.ADDR || '기본 주소 등록 없음'}</div>
              <div style={{ color: '#64748b', fontSize: '0.8rem', marginTop: 2 }}>
                연락처: {order.TEL_NO || '-'} | 주문자 ID: {order.REG_ID}
              </div>
            </div>

            {order.REMARK && (
              <div style={{ gridColumn: 'span 2', backgroundColor: '#fff', padding: '8px 12px', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>주문 요청사항: </span>
                <span>{order.REMARK}</span>
              </div>
            )}
          </div>

          {/* 상세 품목 목록 */}
          <h4 style={{ fontSize: '0.92rem', fontWeight: 700, marginBottom: 10, color: '#1e293b' }}>
            주문 품목 내역 ({items.length}건)
          </h4>

          <div className="table-responsive" style={{ border: '1px solid #e2e8f0', borderRadius: 8, marginBottom: 16 }}>
            <table className="order-table" style={{ fontSize: '0.84rem' }}>
              <thead>
                <tr>
                  <th style={{ width: 40, textAlign: 'center' }}>No</th>
                  <th>상품코드 / 품목명</th>
                  <th style={{ width: 70, textAlign: 'center' }}>단위</th>
                  <th style={{ width: 90, textAlign: 'right' }}>단가</th>
                  <th style={{ width: 60, textAlign: 'center' }}>수량</th>
                  <th style={{ width: 100, textAlign: 'right' }}>금액</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, idx) => (
                  <tr key={it.ORD_SEQ}>
                    <td style={{ textAlign: 'center', color: '#94a3b8' }}>{it.ORD_SEQ}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{it.ITEM_NM}</div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{it.ITEM_CD}</div>
                    </td>
                    <td style={{ textAlign: 'center', color: '#64748b' }}>{it.UNIT || 'EA'}</td>
                    <td style={{ textAlign: 'right' }}>{Number(it.UNIT_PRICE).toLocaleString()}원</td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{it.ORD_QTY}</td>
                    <td style={{ textAlign: 'right', fontWeight: 700 }}>{Number(it.ORD_AMT).toLocaleString()}원</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 최종 결제 금액 요약 */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 18px',
            backgroundColor: '#f1f5f9',
            borderRadius: 8
          }}>
            <span style={{ fontSize: '0.9rem', color: '#475569', fontWeight: 600 }}>
              총 주문수량: {order.TOTAL_QTY}개
            </span>
            <div>
              <span style={{ fontSize: '0.9rem', color: '#64748b', marginRight: 8 }}>총 결제금액:</span>
              <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#2563eb' }}>
                {Number(order.TOTAL_PAY_AMT || order.TOTAL_AMT).toLocaleString()} 원
              </span>
            </div>
          </div>
        </div>

        <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
          <div>
            {isCancellable && (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                onClick={() => {
                  onClose();
                  onCancelClick?.(order.ORD_NO);
                }}
              >
                <Ban size={14} />
                <span>주문취소</span>
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {isCancellable && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onClose();
                  onEditClick?.(order.ORD_NO);
                }}
              >
                수량 수정하기
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              닫기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
