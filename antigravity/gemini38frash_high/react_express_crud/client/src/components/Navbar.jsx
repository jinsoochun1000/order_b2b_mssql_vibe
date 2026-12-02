import React from 'react';
import { ShoppingCart, ListOrdered, LogOut, Building, User, Database } from 'lucide-react';

export default function Navbar({ user, activeTab, setActiveTab, onLogout, cartCount, dbSource }) {
  return (
    <header className="navbar">
      <div className="nav-inner">
        {/* 브랜드 로고 및 타이틀 */}
        <div className="nav-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '1.4rem' }}>📦</span>
            <span style={{ letterSpacing: '-0.5px' }}>B2B 인터넷 발주시스템</span>
          </div>
          <span className="brand-badge">MS-SQL DBH1</span>
        </div>

        {/* 탭 네비게이션 */}
        <nav className="nav-tabs">
          <button
            className={`tab-btn ${activeTab === 'create' ? 'active' : ''}`}
            onClick={() => setActiveTab('create')}
          >
            <ShoppingCart size={17} />
            <span>신규 주문하기</span>
            {cartCount > 0 && (
              <span style={{
                background: '#ef4444',
                color: 'white',
                fontSize: '0.7rem',
                padding: '0.1rem 0.45rem',
                borderRadius: '9999px',
                fontWeight: 700
              }}>
                {cartCount}
              </span>
            )}
          </button>

          <button
            className={`tab-btn ${activeTab === 'list' ? 'active' : ''}`}
            onClick={() => setActiveTab('list')}
          >
            <ListOrdered size={17} />
            <span>주문 내역 관리</span>
          </button>
        </nav>

        {/* 사용자 정보 및 로그아웃 */}
        <div className="nav-user">
          <div className="db-status-pill">
            <span className="db-dot"></span>
            <span>{dbSource || 'MS-SQL 연결됨'}</span>
          </div>

          <div className="user-info-box">
            <div className="cust-name" title={user?.custCd}>
              {user?.custNm || '거래처명'}
            </div>
            <div className="user-name">
              {user?.userNm || '담당자'} ({user?.userId})
            </div>
          </div>

          <button
            className="logout-btn"
            onClick={onLogout}
            title="안전하게 로그아웃합니다."
          >
            <LogOut size={15} />
            <span>로그아웃</span>
          </button>
        </div>
      </div>
    </header>
  );
}
