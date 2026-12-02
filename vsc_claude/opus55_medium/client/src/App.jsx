import { Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom';
import { getToken, getUser, logout } from './api.js';
import Login from './pages/Login.jsx';
import OrderList from './pages/OrderList.jsx';
import OrderNew from './pages/OrderNew.jsx';
import OrderEdit from './pages/OrderEdit.jsx';

// 토큰이 없으면 로그인 화면으로
function Private({ children }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

function Layout({ children }) {
  const navigate = useNavigate();
  const user = getUser();
  const onLogout = () => {
    logout();
    navigate('/login');
  };
  return (
    <>
      <header>
        <strong>인터넷 주문</strong>
        <nav>
          <NavLink to="/orders/new">주문하기</NavLink>
          <NavLink to="/orders" end>주문목록</NavLink>
        </nav>
        <span className="user">
          {user?.custNm} / {user?.userNm}
          <button onClick={onLogout}>로그아웃</button>
        </span>
      </header>
      <main>{children}</main>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/orders" element={<Private><Layout><OrderList /></Layout></Private>} />
      <Route path="/orders/new" element={<Private><Layout><OrderNew /></Layout></Private>} />
      <Route path="/orders/:ordNo/edit" element={<Private><Layout><OrderEdit /></Layout></Private>} />
      <Route path="*" element={<Navigate to="/orders" replace />} />
    </Routes>
  );
}
