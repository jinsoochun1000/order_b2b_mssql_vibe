import React, { useEffect, useState } from 'react';
import { api, setToken } from './api.js';

const won = (value) => `${Number(value).toLocaleString('ko-KR')}원`;
const statuses = { 10: '접수', 20: '결제', 30: '준비', 40: '배송', 50: '완료', 90: '취소' };
const dateLabel = (value) => `${value.slice(0, 4)}.${value.slice(4, 6)}.${value.slice(6, 8)}`;

function Login({ onLogin, notice }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError('');
    setBusy(true);
    try {
      const result = await api('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          customerId: data.get('customerId').trim(),
          password: data.get('password'),
        }),
      });
      setToken(result.token);
      onLogin(result.customer);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-layout">
      <section className="login-story">
        <div className="brand">
          <span className="brand-icon">O</span> 오더데스크
        </div>
        <div className="story-content">
          <span className="eyebrow">YOUR EVERYDAY ORDER DESK</span>
          <h1>
            필요한 상품을,
            <br />
            간편한 주문으로.
          </h1>
          <p>
            상품 선택부터 주문 관리까지.
            <br />
            거래처를 위한 주문 공간입니다.
          </p>
          <div className="story-rule" />
          <span className="story-foot">SELECT · ORDER · MANAGE</span>
        </div>
        <span className="login-footer">INTERNET ORDER SYSTEM</span>
      </section>
      <section className="login-panel">
        <form onSubmit={submit} className="login-form">
          <span className="eyebrow">WELCOME BACK</span>
          <h2>로그인</h2>
          <p className="muted">거래처 계정으로 주문을 시작하세요.</p>
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <label>
            거래처 ID
            <input
              name="customerId"
              autoComplete="username"
              placeholder="거래처 ID 입력"
              maxLength={20}
              required
              autoFocus
            />
          </label>
          <label>
            비밀번호
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="비밀번호 입력"
              required
            />
          </label>
          <button className="primary login-button" disabled={busy}>
            {busy ? '로그인 중…' : '로그인 →'}
          </button>
          <p className="login-help">
            등록된 거래처 계정이 필요합니다.
            <br />
            계정 정보는 관리자에게 문의하세요.
          </p>
        </form>
      </section>
    </main>
  );
}

export default function App() {
  const [customer, setCustomer] = useState(null);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const expire = () => {
      setToken(null);
      setCustomer(null);
      setNotice('로그인이 만료되었습니다. 다시 로그인하세요.');
    };
    window.addEventListener('session-expired', expire);
    return () => window.removeEventListener('session-expired', expire);
  }, []);
  if (!customer)
    return (
      <Login
        notice={notice}
        onLogin={(value) => {
          setNotice('');
          setCustomer(value);
        }}
      />
    );
  return (
    <Dashboard
      customer={customer}
      onLogout={() => {
        setToken(null);
        setCustomer(null);
        setNotice('');
      }}
    />
  );
}

function Dashboard({ customer, onLogout }) {
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tab, setTab] = useState('new');
  const [itemId, setItemId] = useState('');
  const [qty, setQty] = useState(1);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(null);
  const [canceling, setCanceling] = useState(null);
  async function refresh() {
    const [newItems, newOrders] = await Promise.all([api('/items'), api('/orders')]);
    setItems(newItems);
    setOrders(newOrders);
  }
  useEffect(() => {
    let active = true;
    Promise.all([api('/items'), api('/orders')])
      .then(([nextItems, nextOrders]) => {
        if (active) {
          setItems(nextItems);
          setOrders(nextOrders);
        }
      })
      .catch((error) => {
        if (active) setError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function mutate(work, success) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await work();
      setEditing(null);
      setCanceling(null);
      setMessage(success);
      try {
        await refresh();
      } catch {
        setError('변경은 저장되었지만 목록을 새로 불러오지 못했습니다. 새로고침을 눌러주세요.');
      }
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  const selected = items.find((item) => item.id === itemId);
  const supply = (selected?.price || 0) * (Number(qty) || 0);
  const tax = selected?.taxable ? Math.round(supply * 0.1) : 0;
  const visibleItems = items.filter((item) =>
    `${item.name} ${item.id}`.toLowerCase().includes(search.toLowerCase()),
  );
  const visibleOrders = orders.filter(
    (order) =>
      filter === 'all' || (filter === 'active' ? order.status !== '90' : order.status === '90'),
  );
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">O</span> 오더데스크
        </div>
        <span className="nav-label">WORKSPACE</span>
        <nav aria-label="주문 메뉴">
          <button
            className={tab === 'new' ? 'nav-button active' : 'nav-button'}
            onClick={() => setTab('new')}
          >
            <span>＋</span> 주문하기 <span className="nav-arrow">↗</span>
          </button>
          <button
            className={tab === 'orders' ? 'nav-button active' : 'nav-button'}
            onClick={() => setTab('orders')}
          >
            <span>≡</span> 주문목록 <span className="nav-count">{orders.length}</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <span className="avatar">{customer.name.slice(0, 1)}</span>
          <div>
            <strong>{customer.name}</strong>
            <small>{customer.id}</small>
          </div>
          <button className="logout" onClick={onLogout} aria-label="로그아웃" title="로그아웃">
            ↪
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header className="topbar">
          <span>
            인터넷 주문{' '}
            <span className="breadcrumb">/ {tab === 'new' ? '주문하기' : '주문목록'}</span>
          </span>
          <span className="connection">
            <i /> 거래처 전용
          </span>
        </header>
        <div className="page-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">ORDER MANAGEMENT</span>
              <h1>{tab === 'new' ? '새로운 주문' : '주문목록'}</h1>
              <p className="muted">
                {tab === 'new'
                  ? '상품을 선택하고 필요한 수량을 주문하세요.'
                  : '주문 내역을 확인하고 수량 변경과 취소를 관리하세요.'}
              </p>
            </div>
            <button
              className="secondary"
              disabled={busy || loading}
              onClick={async () => {
                setLoading(true);
                setError('');
                try {
                  await refresh();
                } catch (e) {
                  setError(e.message);
                } finally {
                  setLoading(false);
                }
              }}
            >
              ↻ 새로고침
            </button>
          </div>
          <div aria-live="polite">{message && <p className="notice">✓ {message}</p>}</div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <section className="stats" aria-label="최근 200건 주문 요약">
            <div>
              <span>전체 주문</span>
              <strong>
                {orders.length}
                <small>건</small>
              </strong>
            </div>
            <div>
              <span>접수 중</span>
              <strong>
                {orders.filter((order) => order.status === '10').length}
                <small>건</small>
              </strong>
            </div>
            <div>
              <span>
                주문 금액 <small>취소 제외</small>
              </span>
              <strong className="amount-stat">
                {won(
                  orders
                    .filter((order) => order.status !== '90')
                    .reduce((total, order) => total + order.payable, 0),
                )}
              </strong>
            </div>
          </section>
          {loading ? (
            <div className="empty" role="status">
              데이터를 불러오는 중입니다…
            </div>
          ) : tab === 'new' ? (
            <div className="order-layout">
              <section>
                <div className="section-heading">
                  <h2>
                    상품 선택 <span className="count">{items.length}</span>
                  </h2>
                  <label className="search-label">
                    <span className="sr-only">상품 검색</span>
                    <input
                      type="search"
                      placeholder="상품명 또는 코드 검색"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </label>
                </div>
                <div className="product-grid">
                  {visibleItems.map((item, index) => (
                    <button
                      key={item.id}
                      className={`product-card ${item.id === itemId ? 'selected' : ''}`}
                      aria-pressed={item.id === itemId}
                      disabled={item.stock < 1 || busy}
                      onClick={() => {
                        setItemId(item.id);
                        setQty(1);
                      }}
                    >
                      <div className={`product-art art-${index % 4}`}>
                        <span className="product-code">{item.id}</span>
                        <span className="box-art" aria-hidden="true">
                          ◇
                        </span>
                        <span className="selection-dot">{item.id === itemId ? '✓' : '+'}</span>
                      </div>
                      <div className="product-info">
                        <span className="product-stock">
                          {item.stock > 0 ? `재고 ${item.stock.toLocaleString()}개` : '품절'}
                        </span>
                        <h3>{item.name}</h3>
                        <p>{item.specification || '기본 규격'}</p>
                        <div className="product-price">
                          {won(item.price)}
                          <small>{item.taxable ? '부가세 별도' : '면세'}</small>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
                {!visibleItems.length && <div className="empty">표시할 상품이 없습니다.</div>}
              </section>
              <form
                className="summary-card"
                onSubmit={(event) => {
                  event.preventDefault();
                  mutate(async () => {
                    await api('/orders', {
                      method: 'POST',
                      body: JSON.stringify({ itemId, quantity: Number(qty) }),
                    });
                    setItemId('');
                    setQty(1);
                    setTab('orders');
                  }, '주문이 등록되었습니다.');
                }}
              >
                <span className="eyebrow">ORDER SUMMARY</span>
                <h2>주문 정보</h2>
                <div className="summary-item">
                  <span>선택 상품</span>
                  <strong>{selected?.name || '상품을 선택해주세요'}</strong>
                </div>
                <label>
                  주문 수량
                  <div className="quantity-control">
                    <button
                      type="button"
                      disabled={!selected || busy || Number(qty) <= 1}
                      onClick={() => setQty(Number(qty) - 1)}
                      aria-label="수량 줄이기"
                    >
                      −
                    </button>
                    <input
                      aria-label="주문 수량"
                      type="number"
                      min="1"
                      max={Math.min(selected?.stock || 9999, 9999)}
                      step="1"
                      required
                      disabled={!selected || busy}
                      value={qty}
                      onChange={(event) => setQty(event.target.value)}
                    />
                    <button
                      type="button"
                      disabled={!selected || busy || Number(qty) >= Math.min(selected.stock, 9999)}
                      onClick={() => setQty(Number(qty) + 1)}
                      aria-label="수량 늘리기"
                    >
                      ＋
                    </button>
                  </div>
                </label>
                <dl className="totals">
                  <div>
                    <dt>공급가액</dt>
                    <dd>{won(supply)}</dd>
                  </div>
                  <div>
                    <dt>부가세</dt>
                    <dd>{won(tax)}</dd>
                  </div>
                  <div className="grand-total">
                    <dt>총 주문금액</dt>
                    <dd>{won(supply + tax)}</dd>
                  </div>
                </dl>
                <button className="primary" disabled={!selected || busy}>
                  {busy ? '처리 중…' : '주문 등록 →'}
                </button>
                <p className="summary-note">
                  접수 상태의 미결제 주문은
                  <br />
                  주문목록에서 변경·취소할 수 있습니다.
                </p>
              </form>
            </div>
          ) : (
            <section className="orders-section">
              <div className="section-heading">
                <h2>
                  주문 내역 <span className="count">{visibleOrders.length}</span>
                </h2>
                <label>
                  <span className="sr-only">주문 상태 필터</span>
                  <select value={filter} onChange={(event) => setFilter(event.target.value)}>
                    <option value="all">전체 상태</option>
                    <option value="active">취소 제외</option>
                    <option value="canceled">취소 주문</option>
                  </select>
                </label>
              </div>
              <p className="list-note">최근 200건 · 주문취소 이력도 함께 표시됩니다.</p>
              {!visibleOrders.length ? (
                <div className="empty">
                  <h3>주문 내역이 없습니다.</h3>
                  <p>새로운 주문을 등록해보세요.</p>
                  <button className="secondary" onClick={() => setTab('new')}>
                    주문하러 가기 →
                  </button>
                </div>
              ) : (
                <div className="order-list">
                  {visibleOrders.map((order) => (
                    <article className="order-card" key={order.id}>
                      <div className="order-card-top">
                        <div>
                          <span className={`badge ${order.status === '90' ? 'canceled' : ''}`}>
                            {statuses[order.status] || order.status}
                          </span>
                          <time>{dateLabel(order.date)}</time>
                          <span className="order-number">{order.id}</span>
                        </div>
                        <strong>{won(order.payable)}</strong>
                      </div>
                      <div className="order-lines">
                        {order.lines.map((line) => (
                          <div className="order-line" key={line.seq}>
                            <div>
                              <strong>{line.name}</strong>
                              <small>
                                {line.itemId} · 단가 {won(line.price)}
                              </small>
                            </div>
                            <span>{line.quantity.toLocaleString()}개</span>
                            <strong>{won(line.total)}</strong>
                          </div>
                        ))}
                      </div>
                      <div className="order-card-bottom">
                        <span>
                          공급가 {won(order.supply)} · 부가세 {won(order.tax)}
                          {order.deliveryFee > 0 ? ` · 배송비 ${won(order.deliveryFee)}` : ''}
                          {order.discount > 0 ? ` · 할인 ${won(order.discount)}` : ''}
                        </span>
                        {order.status === '10' && order.payStatus === 'WAIT' ? (
                          <div className="actions">
                            <button
                              className="secondary"
                              disabled={busy}
                              onClick={() => {
                                setError('');
                                setEditing({
                                  ...order,
                                  lines: order.lines.map((line) => ({ ...line })),
                                });
                              }}
                            >
                              수량 수정
                            </button>
                            <button
                              className="danger-text"
                              disabled={busy}
                              onClick={() => {
                                setError('');
                                setCanceling(order);
                              }}
                            >
                              주문취소
                            </button>
                          </div>
                        ) : (
                          <span>{order.status === '90' ? '취소된 주문입니다' : '변경 불가'}</span>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}
          <footer className="page-footer">
            ORDER DESK <span>간편하게 주문하고, 한눈에 관리하세요.</span>
          </footer>
        </div>
      </main>
      {editing && (
        <Modal title="주문 수량 수정" busy={busy} onClose={() => setEditing(null)}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              mutate(
                () =>
                  api(`/orders/${encodeURIComponent(editing.id)}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                      lines: editing.lines.map((line) => ({
                        seq: line.seq,
                        quantity: Number(line.quantity),
                      })),
                    }),
                  }),
                '주문 수량이 변경되었습니다.',
              );
            }}
          >
            <p className="muted">변경할 수량을 입력하고 등록하세요.</p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            {editing.lines.map((line, index) => (
              <label key={line.seq}>
                {line.name}
                <input
                  type="number"
                  min="1"
                  max="9999"
                  step="1"
                  required
                  disabled={busy}
                  value={line.quantity}
                  onChange={(event) =>
                    setEditing((current) => ({
                      ...current,
                      lines: current.lines.map((old, i) =>
                        i === index ? { ...old, quantity: event.target.value } : old,
                      ),
                    }))
                  }
                />
              </label>
            ))}
            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                닫기
              </button>
              <button className="primary" disabled={busy}>
                {busy ? '저장 중…' : '변경 등록'}
              </button>
            </div>
          </form>
        </Modal>
      )}
      {canceling && (
        <Modal title="주문을 취소할까요?" busy={busy} onClose={() => setCanceling(null)}>
          <p className="muted">
            {canceling.lines.map((line) => line.name).join(', ')}
            <br />
            취소한 주문은 되돌릴 수 없습니다.
          </p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button className="secondary" disabled={busy} onClick={() => setCanceling(null)}>
              돌아가기
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() =>
                mutate(
                  () => api(`/orders/${encodeURIComponent(canceling.id)}`, { method: 'DELETE' }),
                  '주문이 취소되었습니다.',
                )
              }
            >
              {busy ? '취소 중…' : '주문취소'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, children, busy, onClose }) {
  const [dialog] = useState(() => React.createRef());
  useEffect(() => {
    dialog.current.showModal();
  }, [dialog]);
  return (
    <dialog
      ref={dialog}
      className="modal"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      aria-labelledby="modal-title"
    >
      <h2 id="modal-title">{title}</h2>
      {children}
    </dialog>
  );
}
