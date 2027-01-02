import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/xadrez-caotico/',
  plugins: [react()],
  build: {
    rollupOptions: {
      // o jogo e as páginas públicas dos termos e da privacidade (src/paginas/documento.ts); os caminhos são da
      // raiz do projeto, de onde o build roda (sem os tipos do Node aqui, nada de __dirname)
      input: {
        main: 'index.html',
        termos: 'termos.html',
        privacidade: 'privacidade.html',
      },
    },
  },
})
