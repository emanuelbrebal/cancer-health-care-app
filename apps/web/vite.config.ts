import { fileURLToPath, URL } from 'node:url'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Sem proxy: o cookie de sessão tem Path=/auth/web e precisa ver o caminho real da API.
// Em dev, localhost:5173 e localhost:3000 são o mesmo "site", então SameSite=Strict funciona.
export default defineConfig(({ command, mode }) => {
  // Sem VITE_API_URL o build de produção apontaria em silêncio para http://localhost:3000
  // (fallback de src/services/http.ts). Falha cedo em vez de publicar um painel quebrado.
  if (command === 'build' && mode === 'production' && !loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), '').VITE_API_URL) {
    throw new Error('Defina VITE_API_URL (apps/web/.env ou variável de ambiente) antes do build de produção.')
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: { port: 5173 },
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
    },
  }
})
