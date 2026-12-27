import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// cinco páginas: os editores de construções, de cidades, de regiões e de mundo, e a mesa de jogo
// base relativa: serve em qualquer endereço, inclusive no subendereço do GitHub Pages
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        regiao: 'regiao.html',
        mundo: 'mundo.html',
        cidade: 'cidade.html',
        mesa: 'mesa.html',
      },
    },
  },
});
