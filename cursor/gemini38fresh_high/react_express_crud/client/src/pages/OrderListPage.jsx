import React, { useState, useEffect } from 'react';
import { 
  ListOrdered, Search, RefreshCw, Eye, Edit3, Trash2, 
  Ban, CheckCircle2, AlertTriangle, ArrowUpDown, PlusCircle 
} from 'lucide-react';
import { orderApi } from '../api/client';
import OrderEditModal from '../components/OrderEditModal';
import OrderDetailModal from '../components/OrderDetailModal';

export default function OrderListPage({ onNavigateToCreate, showToast, targetOrdNo }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // 모달 제어 상태
  const [selectedOrdNoForDetail, setSelectedOrdNoForDetail] = useState(targetOrdNo || null);
  const [selectedOrdNoForEdit, setSelectedOrdNoForEdit] = useState(null);

  // 주문 목록 조회 (R: Read)
  const fetchOrders = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter !== 'ALL') {
        params.status = statusFilter;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const res = await orderApi.getOrders(params);
      if (res.data.success) {
        setOrders(res.data.data);
      }
    } catch (err) {
      console.error('주문 목록 조회 실패:', err);
      showToast?.('주문 목록을 불러오지 못했습니다.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter]);

  // 주문취소 처리 (D: Delete -> Status update to CANCELLED)
  const handleCancelOrder = async (ordNo) => {
    if (!window.confirm(`주문 [${ordNo}]을 정말 취소하시겠습니까?\n취소 후에는 주문 수정이 불가합니다.`)) {
      return;
    }

    try {
      const res = await orderApi.cancelOrder(ordNo);
      if (res.data.success) {
        showToast?.(`주문(${ordNo})이 정상적으로 취소되었습니다.`);
        fetchOrders();
      }
    } catch (err) {
      console.error('주문 취소 실패:', err);
      alert(err.response?.data?.message || '주문 취소 중 오류가 발생했습니다.');
    }
  };

  // 영구 삭제 처리 (D: Hard Delete)
  const handleHardDeleteOrder = async (ordNo) => {
    if (!window.confirm(`[주의] 주문 [${ordNo}] 데이터를 데이터베이스에서 완전히 삭제하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`)) {
      return;
    }

    try {
      const res = await orderApi.deleteOrder(ordNo, true);
      if (res.data.success) {
        showToast?.(`주문(${ordNo})이 영구 삭제되었습니다.`);
        fetchOrders();
      }
    } catch (err) {
      console.error('주문 영구삭제 실패:', err);
      alert(err.response?.data?.message || '주문 영구 삭제 실패');
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchOrders();
  };

  return (
    <div className="order-list-page">
      <div className="section-header">
        <div>
          <h2 className="section-title">주문 목록 (조회, 수정, 취소)</h2>
          <p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: 4 }}>
            등록된 주문의 상태를 확인하고, 수량 수정 및 취소(삭제) 처리를 수행할 수 있습니다.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onNavigateToCreate}
        >
          <PlusCircle size={15} />
          <span>신규 주문하기</span>
        </button>
      </div>

      <div className="table-card">
        {/* 툴바 (필터 & 검색) */}
        <div className="table-toolbar">
          <div className="filter-group">
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>상태:</span>
            <button
              type="button"
              className={`filter-chip ${statusFilter === 'ALL' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ALL')}
            >
              전체 ({orders.length})
            </button>
            <button
              type="button"
              className={`filter-chip ${statusFilter === 'ORDERED' ? 'active' : ''}`}
              onClick={() => setStatusFilter('ORDERED')}
            >
              주문접수
            </button>
            <button
              type="button"
              className={`filter-chip ${statusFilter === 'CANCELLED' ? 'active' : ''}`}
              onClick={() => setStatusFilter('CANCELLED')}
            >
              주문취소
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 6 }}>
              <input
                type="text"
                className="form-input"
                placeholder="주문번호/요청사항 검색"
                style={{ width: 200, padding: '6px 10px', fontSize: '0.85rem' }}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="btn btn-secondary btn-sm">
                <Search size={14} />
              </button>
            </form>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={fetchOrders}
              title="새로고침"
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
            </button>
          </div>
        </div>

        {/* 테이블 목록 */}
        <div className="table-responsive">
          <table className="order-table">
            <thead>
              <tr>
                <th style={{ width: 150 }}>주문번호</th>
                <th style={{ width: 110 }}>주문일자</th>
                <th>주문 품목 요약</th>
                <th style={{ width: 80, textAlign: 'center' }}>총수량</th>
                <th style={{ width: 120, textAlign: 'right' }}>총주문금액</th>
                <th style={{ width: 95, textAlign: 'center' }}>주문상태</th>
                <th>요청사항(REMARK)</th>
                <th style={{ width: 160, textAlign: 'center' }}>관리 (수정/취소)</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '40px' }}>
                    주문 목록을 불러오는 중입니다...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '48px 20px', color: '#94a3b8' }}>
                    <ListOrdered size={36} style={{ margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
                    <p>등록된 주문 내역이 없습니다.</p>
                  </td>
                </tr>
              ) : (
                orders.map((ord) => {
                  const isOrdered = ord.ORD_STATUS === 'ORDERED';
                  const summaryText = ord.ITEM_COUNT > 1
                    ? `${ord.FIRST_ITEM_NM} 외 ${ord.ITEM_COUNT - 1}건`
                    : ord.FIRST_ITEM_NM || `${ord.ITEM_COUNT}개 품목`;

                  return (
                    <tr key={ord.ORD_NO}>
                      {/* 주문번호 (클릭 시 상세 모달) */}
                      <td>
                        <span
                          className="order-no-cell"
                          onClick={() => setSelectedOrdNoForDetail(ord.ORD_NO)}
                          title="상세보기 클릭"
                        >
                          {ord.ORD_NO}
                        </span>
                      </td>

                      {/* 주문일자 */}
                      <td>
                        <div style={{ fontWeight: 600 }}>{ord.ORD_DT}</div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                          {new Date(ord.REG_DT).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>

                      {/* 품목 요약 */}
                      <td>
                        <div
                          style={{ fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}
                          onClick={() => setSelectedOrdNoForDetail(ord.ORD_NO)}
                        >
                          {summaryText}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                          거래처: {ord.CUST_NM} | 등록자: {ord.REG_ID}
                        </div>
                      </td>

                      {/* 총 수량 */}
                      <td style={{ textAlign: 'center', fontWeight: 600 }}>
                        {ord.TOTAL_QTY}개
                      </td>

                      {/* 총 주문금액 */}
                      <td style={{ textAlign: 'right', fontWeight: 800, color: '#1e293b' }}>
                        {Number(ord.TOTAL_AMT).toLocaleString()}원
                      </td>

                      {/* 주문상태 배지 */}
                      <td style={{ textAlign: 'center' }}>
                        <span className={`badge badge-${ord.ORD_STATUS.toLowerCase()}`}>
                          {ord.ORD_STATUS === 'ORDERED' ? '주문접수' : ord.ORD_STATUS === 'CANCELLED' ? '주문취소' : ord.ORD_STATUS}
                        </span>
                      </td>

                      {/* 비고/요청사항 */}
                      <td style={{ color: '#475569', fontSize: '0.82rem' }} title={ord.REMARK}>
                        {ord.REMARK ? (
                          ord.REMARK.length > 25 ? `${ord.REMARK.slice(0, 25)}...` : ord.REMARK
                        ) : (
                          <span style={{ color: '#cbd5e1' }}>-</span>
                        )}
                      </td>

                      {/* 수정 및 취소(삭제) 액션 버튼 */}
                      <td style={{ textAlign: 'center' }}>
                        <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                          {/* 상세 조회 아이콘 */}
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '4px 7px' }}
                            onClick={() => setSelectedOrdNoForDetail(ord.ORD_NO)}
                            title="주문상세 보기"
                          >
                            <Eye size={14} />
                          </button>

                          {/* 주문수정: 수량수정 및 품목수정 (ORDERED 상태만 가능) */}
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            style={{ padding: '4px 8px' }}
                            disabled={!isOrdered}
                            onClick={() => setSelectedOrdNoForEdit(ord.ORD_NO)}
                            title={isOrdered ? '수량수정 / 변경등록' : '취소된 주문은 수정 불가'}
                          >
                            <Edit3 size={13} />
                            <span>수정</span>
                          </button>

                          {/* 주문삭제 : 주문취소 버튼 */}
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm"
                            style={{ padding: '4px 8px' }}
                            disabled={!isOrdered}
                            onClick={() => handleCancelOrder(ord.ORD_NO)}
                            title={isOrdered ? '주문 취소' : '이미 취소된 주문'}
                          >
                            <Ban size={13} />
                            <span>취소</span>
                          </button>

                          {/* DB 완전삭제 (관리자용 편의) */}
                          <button
                            type="button"
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#cbd5e1',
                              cursor: 'pointer',
                              padding: 3
                            }}
                            onClick={() => handleHardDeleteOrder(ord.ORD_NO)}
                            title="DB 완전 삭제"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 주문 상세 모달 */}
      {selectedOrdNoForDetail && (
        <OrderDetailModal
          ordNo={selectedOrdNoForDetail}
          onClose={() => setSelectedOrdNoForDetail(null)}
          onEditClick={(ordNo) => {
            setSelectedOrdNoForDetail(null);
            setSelectedOrdNoForEdit(ordNo);
          }}
          onCancelClick={(ordNo) => {
            handleCancelOrder(ordNo);
          }}
        />
      )}

      {/* 주문 수정 모달 (수량수정, 변경등록) */}
      {selectedOrdNoForEdit && (
        <OrderEditModal
          ordNo={selectedOrdNoForEdit}
          onClose={() => setSelectedOrdNoForEdit(null)}
          onUpdated={() => {
            fetchOrders();
          }}
          showToast={showToast}
        />
      )}
    </div>
  );
}
