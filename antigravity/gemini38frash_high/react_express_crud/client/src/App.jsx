import React, { useState, useEffect } from 'react';
import { api, getStoredUser, getToken, removeToken } from './api';
import LoginScreen from './components/LoginScreen';
import Navbar from './components/Navbar';
import OrderCreate from './components/OrderCreate';
import OrderList from './components/OrderList';
import OrderDetailModal from './components/OrderDetailModal';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState(getStoredUser());
  const [activeTab, setActiveTab] = useState('create'); // 'create' | 'list'
  const [editingOrdNo, setEditingOrdNo] = useState(null);
  const [toast, setToast] = useState(null);
  const [dbSource, setDbSource] = useState('MS-SQL DBH1');

  // 토스트 메시지 함수
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  useEffect(() => {
    // 세션 검증
    if (getToken()) {
      api.getMe()
        .then(res => {
          setUser(res.user);
          if (res.dbSource) setDbSource(res.dbSource);
        })
        .catch(() => {
          removeToken();
          setUser(null);
        });
    }

    // 토큰 만료 이벤트 리스너
    const handleAuthExpired = () => {
      setUser(null);
      showToast('인증 세션이 만료되었습니다. 다시 로그인해주세요.', 'error');
    };
    window.addEventListener('auth-expired', handleAuthExpired);
    return () => window.removeEventListener('auth-expired', handleAuthExpired);
  }, []);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    showToast(`${userData.userNm}님, 환영합니다!`);
  };

  const handleLogout = () => {
    removeToken();
    setUser(null);
    showToast('정상적으로 로그아웃되었습니다.');
  };

  if (!user) {
    return (
      <>
        <LoginScreen onLoginSuccess={handleLoginSuccess} />
        {toast && (
          <div className="toast-msg" style={{ background: toast.type === 'error' ? '#ef4444' : '#0f172a' }}>
            {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} color="#22c55e" />}
            <span>{toast.message}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="app-container">
      {/* 상단 네비게이션 */}
      <Navbar
        user={user}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogout}
        dbSource={dbSource}
      />

      {/* 메인 컨텐츠 영역 */}
      <main className="main-content">
        {activeTab === 'create' ? (
          <OrderCreate
            user={user}
            onOrderCreated={() => setActiveTab('list')}
            showToast={showToast}
          />
        ) : (
          <OrderList
            user={user}
            onEditOrder={(ordNo) => setEditingOrdNo(ordNo)}
            showToast={showToast}
          />
        )}
      </main>

      {/* 주문 상세 및 수량수정 모달 */}
      {editingOrdNo && (
        <OrderDetailModal
          ordNo={editingOrdNo}
          onClose={() => setEditingOrdNo(null)}
          onUpdated={() => {
            // 목록 탭 활성화 유지
            setActiveTab('list');
          }}
          showToast={showToast}
        />
      )}

      {/* 플로팅 토스트 알림 */}
      {toast && (
        <div className="toast-msg" style={{ background: toast.type === 'error' ? '#ef4444' : '#0f172a' }}>
          {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} color="#22c55e" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
