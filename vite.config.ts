import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Khi chạy local, mọi request /api được chuyển sang backend NestJS (cổng 3000).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } },
  },
});
