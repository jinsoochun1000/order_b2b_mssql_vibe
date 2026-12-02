// JWT 토큰 저장/조회 + fetch 래퍼

export const getToken = () => localStorage.getItem('token');
export const getUser = () => JSON.parse(localStorage.getItem('user') || 'null');

export function saveLogin({ token, user }) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

export function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && path !== '/auth/login') {
    logout();
    window.location.href = '/login';
  }
  if (!res.ok) throw new Error(data.message || `요청 실패 (${res.status})`);
  return data;
}

export const won = (n) => Number(n).toLocaleString('ko-KR');
