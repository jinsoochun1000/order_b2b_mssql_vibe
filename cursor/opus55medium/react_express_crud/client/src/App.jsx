import { useState } from 'react'
import Login from './pages/Login.jsx'
import OrderNew from './pages/OrderNew.jsx'
import OrderList from './pages/OrderList.jsx'
import OrderEdit from './pages/OrderEdit.jsx'
import './App.css'

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'))
  // page: 'list' | 'new' | 'edit'
  const [page, setPage] = useState('list')
  const [editOrdNo, setEditOrdNo] = useState(null)

  const handleLogin = ({ token, user }) => {
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(user))
    setUser(user)
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  if (!user) return <Login onLogin={handleLogin} />

  return (
    <div className="container">
      <header>
        <h1>인터넷 주문</h1>
        <nav>
          <button className={page === 'new' ? 'active' : ''} onClick={() => setPage('new')}>주문하기</button>
          <button className={page === 'list' ? 'active' : ''} onClick={() => setPage('list')}>주문목록</button>
        </nav>
        <div className="user">
          {user.custNm} / {user.userNm}
          <button onClick={handleLogout}>로그아웃</button>
        </div>
      </header>

      <main>
        {page === 'new' && <OrderNew onDone={() => setPage('list')} />}
        {page === 'list' && (
          <OrderList onEdit={(ordNo) => { setEditOrdNo(ordNo); setPage('edit') }} />
        )}
        {page === 'edit' && <OrderEdit ordNo={editOrdNo} onDone={() => setPage('list')} />}
      </main>
    </div>
  )
}
