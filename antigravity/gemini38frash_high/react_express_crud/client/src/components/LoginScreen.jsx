import React, { useState, useEffect } from 'react';
import { api, setToken, setStoredUser } from '../api';
import { ShoppingBag, Lock, User, ArrowRight, Database } from 'lucide-react';

export default function LoginScreen({ onLoginSuccess }) {
  const [userId, setUserId] = useState('order_user1');
  const [password, setPassword] = useState('1234');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [dbSource, setDbSource] = useState('확인 중...');

  useEffect(() => {
    // 데모 계정 및 헬스체크 로드
    api.getDemoAccounts()
      .then(res => setDemoAccounts(res.accounts || []))
      .catch(() => {});

    api.getHealth()
      .then(res => setDbSource(res.dbSource))
      .catch(() => setDbSource('서버 오프라인'));
  }, []);

  const handleLogin = async (e) => {
    e?.preventDefault();
    if (!userId || !password) {
      setErrorMsg('아이디와 비밀번호를 입력해주세요.');
      return;
    }
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await api.login(userId, password);
      setToken(res.token);
      setStoredUser(res.user);
      onLoginSuccess(res.user);
    } catch (err) {
      setErrorMsg(err.message || '로그인에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (acc) => {
    setUserId(acc.userId);
    setPassword(acc.password);
    // 자동 로그인 트리거
    setLoading(true);
    setErrorMsg('');
    api.login(acc.userId, acc.password)
      .then(res => {
        setToken(res.token);
        setStoredUser(res.user);
        onLoginSuccess(res.user);
      })
      .catch(err => {
        setErrorMsg(err.message);
      })
      .finally(() => setLoading(false));
  };

  return (
    <div className="login-screen-wrap">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">
            <ShoppingBag size={28} />
          </div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.35rem' }}>
            B2B 인터넷 주문 시스템
          </h1>
          <p style={{ fontSize: '0.85rem', color: '#64748b' }}>
            거래처 전용 온라인 수주 및 발주 포털
          </p>
          <div style={{ marginTop: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', background: '#f1f5f9', padding: '0.2rem 0.6rem', borderRadius: '9999px', fontSize: '0.75rem', color: '#475569' }}>
            <Database size={13} color="#2563eb" />
            <span>{dbSource}</span>
          </div>
        </div>

        {errorMsg && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '0.75rem', borderRadius: '8px', fontSize: '0.85rem', marginBottom: '1.25rem', textAlign: 'center' }}>
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label className="form-label">거래처 담당자 아이디</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="form-input"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="아이디를 입력하세요"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">비밀번호</label>
            <input
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호"
              required
            />
          </div>

          <button
            type="submit"
            className="login-btn"
            disabled={loading}
          >
            {loading ? '인증 처리 중...' : '거래처 로그인'}
          </button>
        </form>

        {demoAccounts.length > 0 && (
          <div className="demo-account-box">
            <div className="demo-account-title">⚡ 빠른 학습용 테스트 계정 (클릭 시 즉시 로그인)</div>
            <div className="demo-btns-grid">
              {demoAccounts.map(acc => (
                <button
                  key={acc.userId}
                  type="button"
                  className="demo-btn"
                  onClick={() => handleQuickLogin(acc)}
                  disabled={loading}
                >
                  <span style={{ fontWeight: 600 }}>{acc.custNm}</span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#64748b' }}>
                    {acc.userNm} <ArrowRight size={13} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
