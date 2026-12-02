import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api, getToken, setSession } from '../api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState('order_user1');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  if (getToken()) return <Navigate to="/orders" replace />;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ userId, password }),
      });
      setSession(data.token, data.user);
      navigate('/orders', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="card login-card" onSubmit={submit}>
        <h1>인터넷 주문</h1>
        <p className="muted">거래처 계정으로 로그인한 뒤 주문을 등록합니다.</p>
        <label>
          아이디
          <input
            name="userId"
            autoComplete="username"
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
          />
        </label>
        <label>
          비밀번호
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button type="submit" disabled={pending}>{pending ? '확인 중' : '로그인'}</button>
        <p className="hint">샘플 계정 order_user1 / order_user2 / order_user3, 비밀번호 1234</p>
      </form>
    </div>
  );
}
