import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Search, Plus, Minus, Trash2, ShoppingBag, CheckCircle2, AlertCircle } from 'lucide-react';

export default function OrderCreate({ user, onOrderCreated, showToast }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');

  // 장바구니 상태: { [itemCd]: { item, qty } }
  const [cart, setCart] = useState({});
  const [remark, setRemark] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // 상품 목록 불러오기
  const fetchItems = async () => {
    setLoading(true);
    try {
      const res = await api.getItems(category, search);
      setItems(res.items || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [category]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchItems();
  };

  // 장바구니 추가
  const addToCart = (item) => {
    setCart(prev => {
      const current = prev[item.ITEM_CD];
      const newQty = current ? current.qty + 1 : 1;
      return {
        ...prev,
        [item.ITEM_CD]: {
          item,
          qty: newQty
        }
      };
    });
    showToast(`'${item.ITEM_NM}' 상품이 주문서에 추가되었습니다.`);
  };

  // 장바구니 수량 변경
  const updateCartQty = (itemCd, newQty) => {
    if (newQty <= 0) {
      removeFromCart(itemCd);
      return;
    }
    setCart(prev => ({
      ...prev,
      [itemCd]: {
        ...prev[itemCd],
        qty: parseInt(newQty, 10)
      }
    }));
  };

  // 장바구니 삭제
  const removeFromCart = (itemCd) => {
    setCart(prev => {
      const next = { ...prev };
      delete next[itemCd];
      return next;
    });
  };

  // 장바구니 비우기
  const clearCart = () => {
    setCart({});
  };

  // 합계 계산
  const cartEntries = Object.values(cart);
  const totalItemCount = cartEntries.length;
  const totalQty = cartEntries.reduce((sum, entry) => sum + entry.qty, 0);
  const totalAmt = cartEntries.reduce((sum, entry) => sum + (entry.item.PRICE * entry.qty), 0);

  // 주문 등록 제출
  const handleSubmitOrder = async () => {
    if (cartEntries.length === 0) {
      showToast('주문서에 상품을 최소 1개 이상 추가해주세요.', 'error');
      return;
    }

    if (!window.confirm(`총 ${totalQty}개 상품 (총 금액 ${totalAmt.toLocaleString()}원)을 주문 등록하시겠습니까?`)) {
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        items: cartEntries.map(e => ({
          itemCd: e.item.ITEM_CD,
          qty: e.qty
        })),
        remark
      };

      const res = await api.createOrder(payload);
      showToast(`주문번호 [${res.ordNo}] 성공적으로 등록되었습니다!`);
      clearCart();
      setRemark('');
      onOrderCreated(); // 주문목록 탭으로 이동
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = [
    { label: '전체 상품', value: '' },
    { label: '전자기기', value: '전자기기' },
    { label: '사무기기', value: '사무기기' },
    { label: '사무용품', value: '사무용품' },
    { label: '문구용품', value: '문구용품' },
    { label: '다과/음료', value: '다과/음료' },
    { label: '생활가전', value: '생활가전' }
  ];

  return (
    <div className="order-screen-grid">
      {/* 좌측: 상품 탐색 및 선택 영역 */}
      <div>
        {/* 필터 및 검색창 */}
        <div className="filter-bar">
          <div className="category-chips">
            {categories.map(c => (
              <button
                key={c.value}
                className={`chip-btn ${category === c.value ? 'active' : ''}`}
                onClick={() => setCategory(c.value)}
              >
                {c.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="search-input-wrap">
            <Search className="search-icon" size={17} />
            <input
              type="text"
              className="search-input"
              placeholder="상품명 또는 상품코드 검색..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </form>
        </div>

        {/* 상품 카드 목록 */}
        {loading ? (
          <div style={{ padding: '4rem', textAlign: 'center', color: '#64748b' }}>
            상품 목록을 불러오는 중입니다...
          </div>
        ) : items.length === 0 ? (
          <div style={{ padding: '4rem', textAlign: 'center', background: 'white', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
            <p style={{ color: '#64748b', fontSize: '1rem' }}>해당 조건의 상품이 존재하지 않습니다.</p>
          </div>
        ) : (
          <div className="items-grid">
            {items.map(item => {
              const inCart = cart[item.ITEM_CD];
              return (
                <div key={item.ITEM_CD} className="item-card">
                  <div className="item-img-wrap">
                    <img
                      src={item.IMG_URL || 'https://images.unsplash.com/photo-1586075010923-2dd4570fb338?w=500&auto=format&fit=crop'}
                      alt={item.ITEM_NM}
                      className="item-img"
                    />
                    <span className="category-tag">{item.CATEGORY || '일반'}</span>
                    <span className="stock-tag">재고 {item.STOCK_QTY}{item.UNIT}</span>
                  </div>

                  <div className="item-body">
                    <div className="item-code">{item.ITEM_CD}</div>
                    <div className="item-name" title={item.ITEM_NM}>{item.ITEM_NM}</div>

                    <div className="item-price-row">
                      <span className="unit-label">1 {item.UNIT} 당</span>
                      <span className="price-val">{Number(item.PRICE).toLocaleString()}원</span>
                    </div>

                    <button
                      className="add-cart-btn"
                      onClick={() => addToCart(item)}
                    >
                      <Plus size={16} />
                      <span>{inCart ? `담김 (${inCart.qty}) + 추가` : '주문서에 담기'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 우측: 주문서 및 결제요청 패널 */}
      <div className="cart-panel">
        <div className="cart-header">
          <div className="cart-title">
            <ShoppingBag size={20} color="#2563eb" />
            <span>신규 발주서</span>
            {totalItemCount > 0 && (
              <span style={{ fontSize: '0.85rem', color: '#2563eb', background: '#eff6ff', padding: '0.15rem 0.5rem', borderRadius: '9999px' }}>
                {totalItemCount}종
              </span>
            )}
          </div>
          {totalItemCount > 0 && (
            <button className="cart-clear-btn" onClick={clearCart}>
              모두 비우기
            </button>
          )}
        </div>

        {totalItemCount === 0 ? (
          <div className="cart-empty">
            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🛒</div>
            <p style={{ fontWeight: 600, color: '#334155', marginBottom: '0.25rem' }}>선택된 상품이 없습니다.</p>
            <p style={{ fontSize: '0.8rem' }}>좌측 목록에서 주문할 상품을 선택하여 주문서에 담아주세요.</p>
          </div>
        ) : (
          <>
            <div className="cart-items-list">
              {cartEntries.map(({ item, qty }) => (
                <div key={item.ITEM_CD} className="cart-item-row">
                  <div className="cart-item-top">
                    <div className="cart-item-name">{item.ITEM_NM}</div>
                    <button
                      className="cart-item-delete"
                      onClick={() => removeFromCart(item.ITEM_CD)}
                      title="주문서에서 제거"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <div className="cart-item-bottom">
                    <div className="qty-counter">
                      <button
                        className="qty-btn"
                        onClick={() => updateCartQty(item.ITEM_CD, qty - 1)}
                      >
                        <Minus size={13} />
                      </button>
                      <input
                        type="number"
                        className="qty-input"
                        min="1"
                        max="999"
                        value={qty}
                        onChange={(e) => updateCartQty(item.ITEM_CD, e.target.value)}
                      />
                      <button
                        className="qty-btn"
                        onClick={() => updateCartQty(item.ITEM_CD, qty + 1)}
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <div className="cart-item-subtotal">
                      {(item.PRICE * qty).toLocaleString()}원
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="cart-summary-box">
              <div className="summary-row">
                <span>총 주문 품목</span>
                <span style={{ fontWeight: 700 }}>{totalItemCount} 개 품목</span>
              </div>
              <div className="summary-row">
                <span>총 주문 수량</span>
                <span style={{ fontWeight: 700 }}>{totalQty.toLocaleString()} EA</span>
              </div>
              <div className="summary-row total">
                <span>최종 합계 금액</span>
                <span>{totalAmt.toLocaleString()} 원</span>
              </div>
            </div>

            <div style={{ marginBottom: '0.4rem', fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              주문 요청사항 및 비고 (REMARK)
            </div>
            <textarea
              className="order-remark-input"
              rows={2}
              placeholder="예: 긴급 출고 요청, 특정 배송처 기재 등"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
            />

            <button
              className="submit-order-btn"
              onClick={handleSubmitOrder}
              disabled={submitting}
            >
              {submitting ? '주문 등록 처리 중...' : `총 ${totalAmt.toLocaleString()}원 주문하기`}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
