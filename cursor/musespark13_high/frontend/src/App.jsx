import React, { useEffect, useState } from 'react';
import { api, getToken } from './api.js';
import Login from './pages/Login.jsx';
import { OrderForm, OrderList } from './pages/Orders.jsx';

export default function App() {
  const [loggedIn, setLoggedIn] = useState(!!getToken());
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);

  const load = async () => {
    try {
      setItems(await api('/api/items'));
    } catch { /* 로그인 전에는 빈값 */ }
    try {
      setOrders(await api('/api/orders'));
    } catch { /* 로그인 전에는 빈값 */ }
  };

  useEffect(() => { if (loggedIn) load(); }, [loggedIn]);

  const logout = () => {
    localStorage.removeItem('token');
    setLoggedIn(false);
    setOrders([]);
  };

  if (!loggedIn) return <div style={{ padding: 16 }}><Login onLogin={() => setLoggedIn(true)} /></div>;

  return (
    <div style={{ padding: 16, maxWidth: 640 }}>
      <h2>인터넷주문사이트 (학습용)</h2>
      <button onClick={logout}>로그아웃</button>
      <hr />
      <OrderForm items={items} onDone={load} />
      <OrderList orders={orders} onReload={load} />
    </div>
  );
}
