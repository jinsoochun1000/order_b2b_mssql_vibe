import React, { useState } from 'react';
import { ShoppingCart, LogIn, Lock, User, AlertCircle, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const [userId, setUserId] = useState('order_user1');
  const [userPw, setUserPw] = useState('1234');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!userId.trim() || !userPw.trim()) {
      setError('아이디와 비밀번호를 모두 입력해주세요.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await login(userId, userPw);
    } catch (err) {
      setError(err.response?.data?.message || err.message || '로그인에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (quickId, quickPw) => {
    setUserId(quickId);
    setUserPw(quickPw);
    setError('');
    // 즉시 로그인 시도
    setTimeout(async () => {
      try {
        setLoading(true);
        await login(quickId, quickPw);
      } catch (err) {
        setError(err.response?.data?.message || err.message || '로그인 실패');
      } finally {
        setLoading(false);
      }
    }, 50);
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="login-header">
          <div className="login-icon-box">
            <ShoppingCart size={28} />
          </div>
          <h1>인터넷 주문 시스템</h1>
          <p>React + Express.js + MS-SQL (DBH1) 학습 프로젝트</p>
        </div>

        {error && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            backgroundColor: '#fef2f2',
            color: '#b91c1c',
            padding: '10px 14px',
            borderRadius: 8,
            marginBottom: 16,
            fontSize: '0.86rem',
            border: '1px solid #fecaca'
          }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>사용자 아이디 (USER_ID)</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="form-input"
                placeholder="아이디를 입력하세요"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>비밀번호 (USER_PW)</label>
            <div style={{ position: 'relative' }}>
              <input
                type="password"
                className="form-input"
                placeholder="비밀번호를 입력하세요"
                value={userPw}
                onChange={(e) => setUserPw(e.target.value)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-lg"
            style={{ width: '100%', marginTop: 8 }}
            disabled={loading}
          >
            <LogIn size={18} />
            <span>{loading ? '로그인 처리 중...' : '거래처 로그인'}</span>
          </button>
        </form>

        {/* 빠른 학습용 계정 선택 */}
        <div className="demo-accounts">
          <div className="demo-accounts-title">
            <Sparkles size={14} color="#2563eb" />
            <span>학습용 샘플 계정 빠른 로그인 (원클릭)</span>
          </div>

          <div className="demo-btn-group">
            <button
              type="button"
              className="demo-btn"
              onClick={() => handleQuickLogin('order_user1', '1234')}
            >
              <div>
                <strong>order_user1</strong> (홍길동 과장)
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>(주)한국글로벌마켓 / CUST001</div>
              </div>
              <span style={{ color: '#2563eb', fontWeight: 600 }}>접속 →</span>
            </button>

            <button
              type="button"
              className="demo-btn"
              onClick={() => handleQuickLogin('order_user2', '1234')}
            >
              <div>
                <strong>order_user2</strong> (김철수 대리)
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>(주)미래상사 / CUST002</div>
              </div>
              <span style={{ color: '#2563eb', fontWeight: 600 }}>접속 →</span>
            </button>

            <button
              type="button"
              className="demo-btn"
              onClick={() => handleQuickLogin('order_user3', '1234')}
            >
              <div>
                <strong>order_user3</strong> (이영희 팀장)
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>드림오피스 물류센터 / CUST003</div>
              </div>
              <span style={{ color: '#2563eb', fontWeight: 600 }}>접속 →</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
