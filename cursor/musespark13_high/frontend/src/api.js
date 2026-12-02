// API 헬퍼: JWT를 Authorization 헤더에 자동 첨부
const BASE = '';

export function getToken() {
  return localStorage.getItem('token');
}

export async function api(path, options = {}) {
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || '요청 실패');
  return data;
}
