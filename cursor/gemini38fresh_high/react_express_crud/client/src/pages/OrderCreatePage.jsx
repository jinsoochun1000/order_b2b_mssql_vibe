import React, { useState, useEffect } from 'react';
import { 
  ShoppingCart, Plus, Minus, Trash2, CheckCircle2, 
  Package, Search, AlertCircle, Send, ArrowRight
} from 'lucide-react';
import { itemApi, orderApi } from '../api/client';

export default function OrderCreatePage({ onOrderCreated, showToast }) {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // 각 상품별 임시 선택 수량 맵: { [itemCd]: number }
  const [itemQuantities, setItemQuantities] = useState({});

  // 주문서 장바구니 목록: [{ itemCd, itemNm, price, unit, qty, imgUrl }]
  const [cartItems, setCartItems] = useState([]);
  const [remark, setRemark] = useState('');

  // 1. 상품 목록 불러오기
  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await itemApi.getItems();
      if (res.data.success) {
        const data = res.data.data;
        setItems(data);

        // 카테고리 추출
        const cats = Array.from(new Set(data.map(i => i.CATEGORY).filter(Boolean)));
        setCategories(cats);

        // 기본 수량 1로 초기화
        const initialQty = {};
        data.forEach(it => {
          initialQty[it.ITEM_CD] = 1;
        });
        setItemQuantities(initialQty);
      }
    } catch (err) {
      console.error('상품 조회 오류:', err);
      showToast?.('상품 목록을 불러오지 못했습니다.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  // 카드 내 수량 변경
  const handleQtyChange = (itemCd, val) => {
    const num = Math.max(1, parseInt(val, 10) || 1);
    setItemQuantities(prev => ({ ...prev, [itemCd]: num }));
  };

  // 장바구니에 품목 추가 (상품선택 -> 수량입력 -> 주문서 추가)
  const handleAddToCart = (item) => {
    const qty = itemQuantities[item.ITEM_CD] || 1;
    setCartItems(prev => {
      const existing = prev.find(p => p.itemCd === item.ITEM_CD);
      if (existing) {
        return prev.map(p => 
          p.itemCd === item.ITEM_CD 
            ? { ...p, qty: p.qty + qty } 
            : p
        );
      } else {
        return [
          ...prev, 
          {
            itemCd: item.ITEM_CD,
            itemNm: item.ITEM_NM,
            price: Number(item.PRICE),
            unit: item.UNIT,
            qty: qty,
            imgUrl: item.IMG_URL
          }
        ];
      }
    });

    showToast?.(`[${item.ITEM_NM}] ${qty}개가 주문서에 추가되었습니다.`);
  };

  // 장바구니 내 품목 수량 직접 증감
  const handleCartQtyUpdate = (itemCd, delta) => {
    setCartItems(prev => prev.map(it => {
      if (it.itemCd === itemCd) {
        const nextQty = Math.max(1, it.qty + delta);
        return { ...it, qty: nextQty };
      }
      return it;
    }));
  };

  // 장바구니 품목 제거
  const handleRemoveFromCart = (itemCd) => {
    setCartItems(prev => prev.filter(it => it.itemCd !== itemCd));
  };

  // 장바구니 전체 비우기
  const handleClearCart = () => {
    setCartItems([]);
  };

  // 총 수량 및 총 금액 계산
  const totalQty = cartItems.reduce((sum, it) => sum + it.qty, 0);
  const totalAmt = cartItems.reduce((sum, it) => sum + (it.price * it.qty), 0);

  // 3. 주문 등록 제출 (C: Create)
  const handleSubmitOrder = async () => {
    if (cartItems.length === 0) {
      alert('주문할 상품을 1개 이상 선택해주세요.');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        items: cartItems.map(it => ({
          itemCd: it.itemCd,
          ordQty: it.qty
        })),
        remark: remark.trim()
      };

      const res = await orderApi.createOrder(payload);
      if (res.data.success) {
        showToast?.(`주문이 완료되었습니다! (주문번호: ${res.data.ordNo})`);
        setCartItems([]);
        setRemark('');
        // 주문 목록으로 화면 전환
        if (onOrderCreated) {
          onOrderCreated(res.data.ordNo);
        }
      }
    } catch (err) {
      console.error('주문 등록 오류:', err);
      alert(err.response?.data?.message || '주문 등록 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  // 상품 필터링
  const filteredItems = items.filter(it => {
    const matchCat = selectedCategory === 'ALL' || it.CATEGORY === selectedCategory;
    const matchQuery = !searchQuery.trim() || 
      it.ITEM_NM.toLowerCase().includes(searchQuery.toLowerCase()) ||
      it.ITEM_CD.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchQuery;
  });

  return (
    <div className="order-create-page">
      <div className="section-header">
        <div>
          <h2 className="section-title">주문하기 (상품선택 & 수량입력)</h2>
          <p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: 4 }}>
            원하시는 상품과 수량을 지정하여 주문서에 담은 후 등록하십시오.
          </p>
        </div>
      </div>

      <div className="order-create-grid">
        {/* 좌측: 상품 선택 영역 */}
        <div className="items-section">
          {/* 카테고리 필터 칩 */}
          <div className="category-filter-bar">
            <button
              className={`filter-chip ${selectedCategory === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedCategory('ALL')}
            >
              전체 품목
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                className={`filter-chip ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* 검색창 */}
          <div style={{ position: 'relative', marginBottom: 16 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: 11, color: '#94a3b8' }} />
            <input
              type="text"
              className="form-input"
              placeholder="상품명 또는 상품코드로 검색..."
              style={{ paddingLeft: 36 }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {loading ? (
            <div className="empty-box">상품 데이터를 불러오는 중입니다...</div>
          ) : filteredItems.length === 0 ? (
            <div className="empty-box">
              <Package size={40} className="empty-icon" />
              <p>조건에 맞는 상품이 없습니다.</p>
            </div>
          ) : (
            <div className="item-cards-grid">
              {filteredItems.map(item => {
                const currentQty = itemQuantities[item.ITEM_CD] || 1;
                return (
                  <div key={item.ITEM_CD} className="item-card">
                    <div className="item-img-wrap">
                      <img
                        src={item.IMG_URL || 'https://via.placeholder.com/300x200?text=Product'}
                        alt={item.ITEM_NM}
                        className="item-img"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = 'https://images.unsplash.com/photo-1581291518857-4e27b48ff24e?w=500&auto=format&fit=crop';
                        }}
                      />
                    </div>
                    <div className="item-body">
                      <div className="item-header-meta">
                        <span className="item-cd">{item.ITEM_CD}</span>
                        {item.CATEGORY && (
                          <span className="badge badge-category">{item.CATEGORY}</span>
                        )}
                      </div>
                      <h3 className="item-title" title={item.ITEM_NM}>
                        {item.ITEM_NM}
                      </h3>

                      <div className="item-pricing">
                        <div>
                          <span className="item-price">
                            {Number(item.PRICE).toLocaleString()}원
                          </span>
                          <span className="item-unit">/ {item.UNIT}</span>
                        </div>
                        <div className="item-stock">
                          재고: {item.STOCK_QTY} {item.UNIT}
                        </div>
                      </div>

                      {/* 수량 선택 및 담기 버튼 */}
                      <div className="item-actions">
                        <div className="qty-input-group">
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() => handleQtyChange(item.ITEM_CD, currentQty - 1)}
                          >
                            <Minus size={13} />
                          </button>
                          <input
                            type="number"
                            className="qty-field"
                            min="1"
                            max={item.STOCK_QTY}
                            value={currentQty}
                            onChange={(e) => handleQtyChange(item.ITEM_CD, e.target.value)}
                          />
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() => handleQtyChange(item.ITEM_CD, currentQty + 1)}
                          >
                            <Plus size={13} />
                          </button>
                        </div>

                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1 }}
                          onClick={() => handleAddToCart(item)}
                        >
                          <ShoppingCart size={14} />
                          <span>주문 담기</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 우측: 주문서 요약 (장바구니 및 등록) */}
        <div className="summary-panel">
          <div className="summary-title">
            <span>주문서 작성 ({cartItems.length}개 품목)</span>
            {cartItems.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleClearCart}
                style={{ fontSize: '0.75rem', padding: '3px 8px' }}
              >
                비우기
              </button>
            )}
          </div>

          {cartItems.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '40px 10px',
              color: '#94a3b8',
              backgroundColor: '#f8fafc',
              borderRadius: 8,
              border: '1px dashed #cbd5e1',
              marginBottom: 16
            }}>
              <ShoppingCart size={32} style={{ margin: '0 auto 8px', display: 'block', opacity: 0.5 }} />
              <p style={{ fontSize: '0.85rem' }}>선택된 상품이 없습니다.</p>
              <p style={{ fontSize: '0.75rem', marginTop: 4 }}>좌측에서 상품과 수량을 선택해 담아주세요.</p>
            </div>
          ) : (
            <div className="cart-items-list">
              {cartItems.map(it => (
                <div key={it.itemCd} className="cart-item-row">
                  <div className="cart-item-info">
                    <div className="cart-item-name" title={it.itemNm}>
                      {it.itemNm}
                    </div>
                    <div className="cart-item-meta">
                      {it.price.toLocaleString()}원 × {it.qty} = {(it.price * it.qty).toLocaleString()}원
                    </div>
                  </div>

                  <div className="cart-item-calc">
                    <div className="qty-input-group" style={{ width: 80, height: 26 }}>
                      <button
                        type="button"
                        className="qty-btn"
                        style={{ height: 26, width: 24 }}
                        onClick={() => handleCartQtyUpdate(it.itemCd, -1)}
                      >
                        <Minus size={11} />
                      </button>
                      <span className="qty-field" style={{ height: 26, lineHeight: '26px', fontSize: '0.8rem' }}>
                        {it.qty}
                      </span>
                      <button
                        type="button"
                        className="qty-btn"
                        style={{ height: 26, width: 24 }}
                        onClick={() => handleCartQtyUpdate(it.itemCd, 1)}
                      >
                        <Plus size={11} />
                      </button>
                    </div>

                    <button
                      type="button"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#94a3b8',
                        cursor: 'pointer',
                        padding: 4
                      }}
                      onClick={() => handleRemoveFromCart(it.itemCd)}
                      title="품목 삭제"
                    >
                      <Trash2 size={15} color="#ef4444" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 요청사항 입력란 */}
          <div className="form-group" style={{ marginBottom: 14 }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>
              주문 요청사항 (REMARK)
            </label>
            <textarea
              className="form-input"
              rows="2"
              placeholder="예: 배송 전 연락 바랍니다, 안전 포장 요청"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              style={{ resize: 'none', fontSize: '0.85rem' }}
            />
          </div>

          {/* 합계 요약 */}
          <div className="summary-totals">
            <div className="total-row">
              <span>총 품목 수</span>
              <strong>{cartItems.length} 개</strong>
            </div>
            <div className="total-row">
              <span>총 주문 수량</span>
              <strong>{totalQty} 개</strong>
            </div>
            <div className="total-row grand">
              <span>최종 주문 금액</span>
              <span>{totalAmt.toLocaleString()} 원</span>
            </div>
          </div>

          {/* 최종 주문 등록 버튼 */}
          <button
            type="button"
            className="btn btn-primary btn-lg"
            style={{ width: '100%' }}
            disabled={cartItems.length === 0 || submitting}
            onClick={handleSubmitOrder}
          >
            <Send size={18} />
            <span>{submitting ? '주문 등록 처리 중...' : '주문 등록하기'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
