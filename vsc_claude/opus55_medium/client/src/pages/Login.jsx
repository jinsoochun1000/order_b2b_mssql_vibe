import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, saveLogin } from '../api.js';

export default function Login() {
  const navigate = useNavigate();
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await api('/auth/login', { method: 'POST', body: { userId, password } });
      saveLogin(data);
      navigate('/orders');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form className="login" onSubmit={onSubmit}>
      <h2>거래처 로그인</h2>
      <input placeholder="아이디" value={userId} onChange={(e) => setUserId(e.target.value)} />
      <input type="password" placeholder="비밀번호" value={password}
             onChange={(e) => setPassword(e.target.value)} />
      {error && <p className="error">{error}</p>}
      <button type="submit">로그인</button>
    </form>
  );
}
