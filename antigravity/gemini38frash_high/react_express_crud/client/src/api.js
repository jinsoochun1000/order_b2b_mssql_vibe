// API 호출 유틸리티 모듈

const API_BASE = '/api';

export const getToken = () => localStorage.getItem('token');
export const setToken = (token) => localStorage.setItem('token', token);
export const removeToken = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
};
export const getStoredUser = () => {
    try {
        const u = localStorage.getItem('user');
        return u ? JSON.parse(u) : null;
    } catch {
        return null;
    }
};
export const setStoredUser = (user) => localStorage.setItem('user', JSON.stringify(user));

async function request(endpoint, options = {}) {
    const token = getToken();
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...options.headers
    };

    const res = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
    });

    const data = await res.json();

    if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
            removeToken();
            // 인증 만료 이벤트 디스패치
            window.dispatchEvent(new Event('auth-expired'));
        }
        throw new Error(data.message || '요청 처리 중 오류가 발생했습니다.');
    }

    return data;
}

export const api = {
    // 인증
    login: (userId, password) => request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ userId, password })
    }),
    getMe: () => request('/auth/me'),
    getDemoAccounts: () => request('/auth/demo-accounts'),
    getHealth: () => request('/health'),

    // 상품
    getItems: (category, search) => {
        const params = new URLSearchParams();
        if (category) params.append('category', category);
        if (search) params.append('search', search);
        const q = params.toString();
        return request(`/items${q ? `?${q}` : ''}`);
    },

    // 주문
    getOrders: (params = {}) => {
        const q = new URLSearchParams();
        if (params.status) q.append('status', params.status);
        if (params.startDate) q.append('startDate', params.startDate);
        if (params.endDate) q.append('endDate', params.endDate);
        const queryStr = q.toString();
        return request(`/orders${queryStr ? `?${queryStr}` : ''}`);
    },
    getOrder: (ordNo) => request(`/orders/${ordNo}`),
    createOrder: (data) => request('/orders', {
        method: 'POST',
        body: JSON.stringify(data)
    }),
    updateOrder: (ordNo, data) => request(`/orders/${ordNo}`, {
        method: 'PUT',
        body: JSON.stringify(data)
    }),
    cancelOrder: (ordNo) => request(`/orders/${ordNo}`, {
        method: 'DELETE'
    }),
    deleteOrderPermanent: (ordNo) => request(`/orders/${ordNo}?mode=hard`, {
        method: 'DELETE'
    })
};
