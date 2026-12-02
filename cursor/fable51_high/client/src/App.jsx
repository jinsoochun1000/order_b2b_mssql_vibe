import { Routes, Route, Navigate, Link, useNavigate } from 'react-router-dom';
import { auth } from './api';
import Login from './pages/Login';
import OrderList from './pages/OrderList';
import OrderForm from './pages/OrderForm';

// 로그인 안 된 상태면 /login 으로 보내는 가드
function RequireAuth({ children }) {
  return auth.getToken() ? children : <Navigate to="/login" replace />;
}

function Layout({ children }) {
  const navigate = useNavigate();
  const user = auth.getUser();

  const logout = () => {
    auth.clear();
    navigate('/login');
  };

  return (
    <div className="container">
      <header className="topbar">
        <Link to="/orders" className="brand">인터넷주문</Link>
        <nav>
          <Link to="/orders">주문목록</Link>
          <Link to="/orders/new">주문하기</Link>
        </nav>
        <div className="userbox">
          {user && <span>{user.custNm} / {user.userNm}</span>}
          <button className="btn btn-sm" onClick={logout}>로그아웃</button>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/*"
        element={
          <RequireAuth>
            <Layout>
              <Routes>
                <Route path="/orders" element={<OrderList />} />
                <Route path="/orders/new" element={<OrderForm />} />
                <Route path="/orders/:ordNo/edit" element={<OrderForm />} />
                <Route path="*" element={<Navigate to="/orders" replace />} />
              </Routes>
            </Layout>
          </RequireAuth>
        }
      />
    </Routes>
  );
}
