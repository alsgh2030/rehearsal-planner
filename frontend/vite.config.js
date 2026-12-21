import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      // 개발 중에는 React의 /api 요청을 FastAPI로 전달합니다.
      '/api': 'http://127.0.0.1:8000',
    },
  },
})
