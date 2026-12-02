import React from 'react';
import { ShoppingCart, ListOrdered, LogOut, Building2, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ activeTab, setActiveTab }) {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <div className="navbar-inner">
        {/* 브랜드 로고 */}
        <div className="nav-brand">
          <div className="brand-icon">
            <ShoppingCart size={20} />
          </div>
          <span>B2B 인터넷주문시스템</span>
        </div>

        {/* 탭 네비게이션 */}
        <nav className="nav-tabs">
          <button
            className={`nav-tab-btn ${activeTab === 'create' ? 'active' : ''}`}
            onClick={() => setActiveTab('create')}
          >
            <ShoppingCart size={18} />
            <span>주문하기</span>
          </button>
          <button
            className={`nav-tab-btn ${activeTab === 'list' ? 'active' : ''}`}
            onClick={() => setActiveTab('list')}
          >
            <ListOrdered size={18} />
            <span>주문목록</span>
          </button>
        </nav>

        {/* 사용자 정보 및 로그아웃 */}
        <div className="nav-user">
          <div className="user-badge">
            <span className="company">
              <Building2 size={13} style={{ display: 'inline', marginRight: 4, verticalAlign: 'middle' }} />
              {user?.custNm || '거래처'} ({user?.custCd})
            </span>
            <span className="role">
              <User size={12} style={{ display: 'inline', marginRight: 3, verticalAlign: 'middle' }} />
              {user?.userNm || user?.userId}
            </span>
          </div>

          <button className="btn-logout" onClick={logout} title="로그아웃">
            <LogOut size={15} />
            <span>로그아웃</span>
          </button>
        </div>
      </div>
    </header>
  );
}
