import { Link, useNavigate } from 'react-router-dom';

const Navbar = () => {
    const navigate = useNavigate();
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    if (!token) return null;

    return (
        <nav className="navbar">
            <div className="navbar-brand">
                <h1>OrderPro</h1>
            </div>
            <div className="navbar-menu">
                <Link to="/orders" className="nav-link">주문목록</Link>
                <Link to="/orders/new" className="nav-link">주문하기</Link>
            </div>
            <div className="navbar-user">
                <span>{user.custNm} 님 환영합니다</span>
                <button onClick={handleLogout} className="btn-logout">로그아웃</button>
            </div>
        </nav>
    );
};

export default Navbar;
