import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 개발 중 /api 요청은 Express 서버(3000)로 프록시 -> CORS/포트 문제 없이 개발
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
