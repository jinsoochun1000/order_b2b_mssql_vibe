import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Eye, Edit3, XCircle, Trash2, Calendar, FileText, TrendingUp, AlertTriangle } from 'lucide-react';

export default function OrderList({ user, onEditOrder, showToast }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await api.getOrders({ status: statusFilter });
      setOrders(res.orders || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  // 주문 취소 처리
  const handleCancelOrder = async (ordNo) => {
    if (!window.confirm(`주문번호 [${ordNo}]을 취소하시겠습니까?`)) {
      return;
    }

    try {
      const res = await api.cancelOrder(ordNo);
      showToast(res.message);
      fetchOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // 주문 완전 영구 삭제 (하드 딜리트)
  const handleDeletePermanent = async (ordNo) => {
    if (!window.confirm(`⚠️ 경고: 주문번호 [${ordNo}] 및 상세 내역(TB_ORD_DTL)을 데이터베이스에서 완전히 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)) {
      return;
    }

    try {
      const res = await api.deleteOrderPermanent(ordNo);
      showToast(res.message);
      fetchOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  // 통계 계산
  const totalCount = orders.length;
  const orderedCount = orders.filter(o => o.ordStatus === 'ORDERED').length;
  const cancelledCount = orders.filter(o => o.ordStatus === 'CANCELLED').length;
  const totalAmountSum = orders
    .filter(o => o.ordStatus !== 'CANCELLED')
    .reduce((sum, o) => sum + Number(o.totalAmt), 0);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'ORDERED':
        return <span className="status-badge ORDERED">● 주문완료</span>;
      case 'CANCELLED':
        return <span className="status-badge CANCELLED">✕ 주문취소</span>;
      case 'COMPLETED':
        return <span className="status-badge COMPLETED">✔ 배송완료</span>;
      default:
        return <span className="status-badge">{status}</span>;
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) {
      // YYYYMMDD 포맷 대응
      if (dateStr.length === 8) {
        return `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)}`;
      }
      return dateStr;
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  return (
    <div>
      {/* 상단 통계 요약 카드 */}
      <div className="stat-cards-grid">
        <div className="stat-card">
          <div>
            <div className="stat-title">전체 주문 건수</div>
            <div className="stat-value">{totalCount} <span style={{ fontSize: '1rem', fontWeight: 500 }}>건</span></div>
          </div>
          <div className="stat-icon blue">
            <FileText size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-title">정상 접수 / 대기</div>
            <div className="stat-value" style={{ color: '#2563eb' }}>{orderedCount} <span style={{ fontSize: '1rem', fontWeight: 500 }}>건</span></div>
          </div>
          <div className="stat-icon emerald">
            <TrendingUp size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-title">취소된 주문</div>
            <div className="stat-value" style={{ color: '#dc2626' }}>{cancelledCount} <span style={{ fontSize: '1rem', fontWeight: 500 }}>건</span></div>
          </div>
          <div className="stat-icon amber">
            <AlertTriangle size={22} />
          </div>
        </div>

        <div className="stat-card">
          <div>
            <div className="stat-title">총 유효 발주금액</div>
            <div className="stat-value">{totalAmountSum.toLocaleString()} <span style={{ fontSize: '1rem', fontWeight: 500 }}>원</span></div>
          </div>
          <div className="stat-icon purple">
            <span>₩</span>
          </div>
        </div>
      </div>

      {/* 상태 필터 및 새로고침 */}
      <div className="filter-bar" style={{ marginBottom: '1.25rem' }}>
        <div className="category-chips">
          <button
            className={`chip-btn ${statusFilter === '' ? 'active' : ''}`}
            onClick={() => setStatusFilter('')}
          >
            전체 내역 ({orders.length})
          </button>
          <button
            className={`chip-btn ${statusFilter === 'ORDERED' ? 'active' : ''}`}
            onClick={() => setStatusFilter('ORDERED')}
          >
            주문완료
          </button>
          <button
            className={`chip-btn ${statusFilter === 'CANCELLED' ? 'active' : ''}`}
            onClick={() => setStatusFilter('CANCELLED')}
          >
            취소내역
          </button>
        </div>

        <button
          className="action-btn"
          onClick={fetchOrders}
          style={{ padding: '0.45rem 1rem' }}
        >
          🔄 새로고침
        </button>
      </div>

      {/* 주문 목록 테이블 */}
      <div className="orders-table-card">
        {loading ? (
          <div style={{ padding: '4rem', textAlign: 'center', color: '#64748b' }}>
            주문 목록을 불러오는 중입니다...
          </div>
        ) : orders.length === 0 ? (
          <div style={{ padding: '4rem', textAlign: 'center', color: '#64748b' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>📋</div>
            <p style={{ fontWeight: 600, color: '#334155' }}>조회된 주문 내역이 없습니다.</p>
            <p style={{ fontSize: '0.85rem' }}>신규 주문하기 탭에서 첫 주문을 생성해보세요.</p>
          </div>
        ) : (
          <table className="orders-table">
            <thead>
              <tr>
                <th>주문번호</th>
                <th>주문일시</th>
                <th>주문 품목 요약</th>
                <th style={{ textAlign: 'center' }}>총 수량</th>
                <th style={{ textAlign: 'right' }}>총 주문금액</th>
                <th style={{ textAlign: 'center' }}>진행상태</th>
                <th style={{ textAlign: 'center' }}>관리 작업</th>
              </tr>
            </thead>
            <tbody>
              {orders.map(order => (
                <tr key={order.ordNo}>
                  <td>
                    <span style={{ fontWeight: 800, color: '#2563eb', letterSpacing: '0.3px' }}>
                      {order.ordNo}
                    </span>
                    {order.remark && (
                      <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                        비고: {order.remark}
                      </div>
                    )}
                  </td>
                  <td style={{ color: '#475569', fontSize: '0.875rem' }}>
                    {formatDate(order.regDt || order.ordDt)}
                  </td>
                  <td>
                    <span style={{ fontWeight: 600, color: '#0f172a' }}>
                      {order.itemSummary}
                    </span>
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>
                    {order.totalQty.toLocaleString()} EA
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 800, color: '#0f172a', fontSize: '1rem' }}>
                    {Number(order.totalAmt).toLocaleString()} 원
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {getStatusBadge(order.ordStatus)}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <div className="action-btns-group" style={{ justifyContent: 'center' }}>
                      {/* 상세 및 수량수정 버튼 */}
                      <button
                        className="action-btn edit"
                        onClick={() => onEditOrder(order.ordNo)}
                        title="주문 상세 확인 및 수량 변경"
                      >
                        <Edit3 size={14} />
                        <span>{order.ordStatus === 'ORDERED' ? '수량수정' : '상세보기'}</span>
                      </button>

                      {/* 주문 취소 버튼 */}
                      {order.ordStatus === 'ORDERED' ? (
                        <button
                          className="action-btn cancel"
                          onClick={() => handleCancelOrder(order.ordNo)}
                          title="주문 취소"
                        >
                          <XCircle size={14} />
                          <span>주문취소</span>
                        </button>
                      ) : (
                        <button
                          className="action-btn"
                          style={{ color: '#94a3b8' }}
                          onClick={() => handleDeletePermanent(order.ordNo)}
                          title="데이터베이스 영구 삭제"
                        >
                          <Trash2 size={14} />
                          <span>완전삭제</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
