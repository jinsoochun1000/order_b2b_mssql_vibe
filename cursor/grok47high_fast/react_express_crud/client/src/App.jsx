import { Navigate, NavLink, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { clearSession, getToken, getUser } from './api';
import LoginPage from './pages/LoginPage';
import OrderEditPage from './pages/OrderEditPage';
import OrderListPage from './pages/OrderListPage';
import OrderNewPage from './pages/OrderNewPage';

function Layout() {
  const navigate = useNavigate();
  const user = getUser();
  if (!getToken()) return <Navigate to="/login" replace />;

  function logout() {
    clearSession();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <strong>인터넷 주문</strong>
          <span>{user ? `${user.custNm} · ${user.userNm}` : ''}</span>
        </div>
        <nav>
          <NavLink to="/orders" end>주문목록</NavLink>
          <NavLink to="/orders/new">주문하기</NavLink>
          <button type="button" className="ghost" onClick={logout}>로그아웃</button>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/orders" replace />} />
        <Route path="/orders" element={<OrderListPage />} />
        <Route path="/orders/new" element={<OrderNewPage />} />
        <Route path="/orders/:ordNo/edit" element={<OrderEditPage />} />
      </Route>
    </Routes>
  );
}
