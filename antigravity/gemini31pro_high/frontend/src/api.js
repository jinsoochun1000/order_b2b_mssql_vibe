import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

const api = axios.create({
    baseURL: API_URL,
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

export const login = (custId, password) => api.post('/auth/login', { custId, password });

export const getItems = () => api.get('/items');

export const getOrders = () => api.get('/orders');
export const createOrder = (orderData) => api.post('/orders', orderData);
export const updateOrder = (ordNo, orderData) => api.put(`/orders/${ordNo}`, orderData);
export const deleteOrder = (ordNo) => api.delete(`/orders/${ordNo}`);

export default api;
