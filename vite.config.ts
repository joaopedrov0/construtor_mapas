import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
// seis páginas: o menu inicial, os editores de construções, de cidades, de regiões e de mundo, e a mesa de jogo
// base relativa: serve em qualquer endereço, inclusive no subendereço do GitHub Pages
export default defineConfig({
  base: './',
  plugins: [react()],
  // Os geradores de mapa são pesados: com o computador ocupado, passam dos 5 s de fábrica.
  test: { testTimeout: 30_000 },
  build: {
    rollupOptions: {
      input: {
        index: 'index.html',
        construcao: 'construcao.html',
        regiao: 'regiao.html',
        mundo: 'mundo.html',
        cidade: 'cidade.html',
        mesa: 'mesa.html',
      },
    },
  },
});
