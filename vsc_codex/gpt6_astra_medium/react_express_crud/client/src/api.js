// JWT는 메모리에만 보관합니다. 새로고침하면 다시 로그인합니다.
let accessToken = null;
export function setToken(token) {
  accessToken = token;
}

export async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...options.headers,
    },
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    if (response.status === 401 && accessToken) window.dispatchEvent(new Event('session-expired'));
    throw new Error(data?.message || '요청을 처리하지 못했습니다.');
  }
  return data;
}
