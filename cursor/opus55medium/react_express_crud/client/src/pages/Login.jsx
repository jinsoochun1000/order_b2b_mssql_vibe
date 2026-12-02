import { useState } from 'react'
import { api } from '../api.js'

export default function Login({ onLogin }) {
  const [userId, setUserId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      onLogin(await api('/auth/login', { method: 'POST', body: { userId, password } }))
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <form className="login" onSubmit={handleSubmit}>
      <h1>거래처 로그인</h1>
      <input placeholder="아이디" value={userId} onChange={(e) => setUserId(e.target.value)} />
      <input type="password" placeholder="비밀번호" value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <p className="error">{error}</p>}
      <button type="submit">로그인</button>
    </form>
  )
}
