// API 호출 공통 모듈
// - JWT 토큰은 localStorage에 보관하고 모든 요청의 Authorization 헤더에 넣는다.
// - 401 응답이면 토큰을 지우고 로그인 화면으로 보낸다.
const TOKEN_KEY = 'token';
const USER_KEY = 'user';

export const auth = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  getUser: () => JSON.parse(localStorage.getItem(USER_KEY) || 'null'),
  save(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
};

async function request(method, url, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = auth.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (res.status === 401 && !url.endsWith('/login')) {
    auth.clear();
    window.location.href = '/login';
    throw new Error('로그인이 필요합니다.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || `요청 실패 (${res.status})`);
  return data;
}

export const api = {
  login: (userId, password) => request('POST', '/api/auth/login', { userId, password }),
  items: () => request('GET', '/api/items'),
  orders: () => request('GET', '/api/orders'),
  order: (ordNo) => request('GET', `/api/orders/${encodeURIComponent(ordNo)}`),
  createOrder: (payload) => request('POST', '/api/orders', payload),
  updateOrder: (ordNo, payload) => request('PUT', `/api/orders/${encodeURIComponent(ordNo)}`, payload),
  cancelOrder: (ordNo) => request('DELETE', `/api/orders/${encodeURIComponent(ordNo)}`),
};

export const fmt = {
  won: (n) => Number(n || 0).toLocaleString('ko-KR') + '원',
  date: (yyyymmdd) =>
    yyyymmdd && yyyymmdd.length === 8
      ? `${yyyymmdd.slice(0, 4)}-${yyyymmdd.slice(4, 6)}-${yyyymmdd.slice(6, 8)}`
      : yyyymmdd,
  status: (s) => ({ ORDERED: '주문완료', CANCELLED: '주문취소' }[s] || s),
};
