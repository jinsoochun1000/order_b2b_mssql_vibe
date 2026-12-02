import React, { useState } from 'react';
import { api } from '../api.js';

export default function Login({ onLogin }) {
  const [userId, setUserId] = useState('test');
  const [password, setPassword] = useState('1234');

  const login = async (e) => {
    e.preventDefault();
    try {
      const data = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ userId, password }),
      });
      localStorage.setItem('token', data.token);
      onLogin?.();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <form onSubmit={login} style={{ border: '1px solid #ccc', padding: 12, marginBottom: 16 }}>
      <h3>로그인 (JWT)</h3>
      <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="아이디" />{' '}
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="비밀번호" />{' '}
      <button type="submit">로그인</button>
    </form>
  );
}
