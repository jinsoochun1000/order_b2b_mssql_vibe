import React, { useState } from 'react';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import Navbar from './components/Navbar';
import OrderCreatePage from './pages/OrderCreatePage';
import OrderListPage from './pages/OrderListPage';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default function App() {
  const { isAuthenticated, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('create'); // 'create' | 'list'
  const [targetOrdNo, setTargetOrdNo] = useState(null);

  // 토스트 알림 상태
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3200);
  };

  // 신규 주문 완료 시 목록 탭으로 이동하고 해당 주문 모달 자동 오픈
  const handleOrderCreated = (newOrdNo) => {
    setTargetOrdNo(newOrdNo);
    setActiveTab('list');
  };

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        color: '#64748b'
      }}>
        인증 상태 확인 중...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div className="app-container">
      {/* 상단 네비게이션 헤더 */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* 메인 콘텐츠 영역 */}
      <main className="main-content">
        {activeTab === 'create' ? (
          <OrderCreatePage
            onOrderCreated={handleOrderCreated}
            showToast={showToast}
          />
        ) : (
          <OrderListPage
            onNavigateToCreate={() => setActiveTab('create')}
            showToast={showToast}
            targetOrdNo={targetOrdNo}
          />
        )}
      </main>

      {/* 전역 토스트 알림 */}
      {toast && (
        <div className="toast-notice" style={{
          backgroundColor: toast.type === 'error' ? '#991b1b' : '#0f172a'
        }}>
          {toast.type === 'error' ? (
            <AlertCircle size={18} color="#fca5a5" />
          ) : (
            <CheckCircle2 size={18} color="#4ade80" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
