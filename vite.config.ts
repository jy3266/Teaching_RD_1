import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// GitHub Pages 는 https://<user>.github.io/<repo>/ 아래에 서비스되므로
// 프로덕션 빌드에서만 저장소 이름을 base 로 붙인다.
// 다른 곳(Vercel, Netlify, 루트 도메인)에 올릴 때는 VITE_BASE=/ 로 덮어쓴다.
const GITHUB_PAGES_BASE = '/Teaching_RD_1/'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  base: process.env.VITE_BASE ?? (mode === 'production' ? GITHUB_PAGES_BASE : '/'),
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
}))
