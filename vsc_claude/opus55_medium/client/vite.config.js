import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // /api 요청을 Express 서버로 전달
    proxy: { '/api': 'http://localhost:3001' },
  },
});
