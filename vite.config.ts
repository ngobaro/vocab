import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Khi chạy local, mọi request /api được chuyển sang backend NestJS (cổng 3000).
export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom', globals: false },
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:3000', changeOrigin: true } },
  },
});
