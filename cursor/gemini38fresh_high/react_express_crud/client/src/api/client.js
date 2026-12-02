import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

// 요청 인터셉터: JWT 토큰 자동 첨부
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// 응답 인터셉터: 401 인증 만료 처리
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      // 필요 시 로그인 상태 초기화
      window.dispatchEvent(new Event('auth:logout'));
    }
    return Promise.reject(error);
  }
);

// 인증 관련 API
export const authApi = {
  login: (userId, userPw) => api.post('/auth/login', { userId, userPw }),
  getMe: () => api.get('/auth/me')
};

// 상품 관련 API
export const itemApi = {
  getItems: (params) => api.get('/items', { params }),
  getItem: (itemCd) => api.get(`/items/${itemCd}`)
};

// 주문 관련 API (CRUD)
export const orderApi = {
  // 주문목록 조회
  getOrders: (params) => api.get('/orders', { params }),
  // 주문단건 상세조회
  getOrder: (ordNo) => api.get(`/orders/${ordNo}`),
  // 주문등록 (C)
  createOrder: (orderData) => api.post('/orders', orderData),
  // 주문수정 (U) - 수량수정 및 변경등록
  updateOrder: (ordNo, orderData) => api.put(`/orders/${ordNo}`, orderData),
  // 주문삭제/취소 (D)
  deleteOrder: (ordNo, hard = false) => api.delete(`/orders/${ordNo}`, { params: { hard } }),
  cancelOrder: (ordNo) => api.patch(`/orders/${ordNo}/cancel`)
};

export default api;
