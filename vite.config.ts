import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import aplicativo from './aplicativo/src-tauri/tauri.conf.json' with { type: 'json' };

/** No aplicativo instalável não há navegador: os avisos que falam dele mudam na montagem. */
const TROCAS: [RegExp, string][] = [
  [/neste navegador/g, 'neste computador'],
  [/deste navegador/g, 'do aplicativo'],
  [/Este navegador/g, 'Este computador'],
  [/\bo navegador\b/g, 'o aplicativo'],
  [/\bO navegador\b/g, 'O aplicativo'],
];
const trocar = (t: string) => TROCAS.reduce((s, [de, para]) => s.replace(de, para), t);
const textosDoAplicativo = (): Plugin => ({
  name: 'textos-do-aplicativo',
  enforce: 'pre',
  transform: (codigo, id) => (/[\\/]src[\\/].*\.tsx?$/.test(id) ? trocar(codigo) : null),
  transformIndexHtml: trocar,
});
// seis páginas: o menu inicial, os editores de construções, de cidades, de regiões e de mundo, e a mesa de jogo
// base relativa: serve em qualquer endereço, inclusive no subendereço do GitHub Pages
export default defineConfig(({ mode }) => ({
  base: './',
  define: { 'import.meta.env.VITE_VERSAO': JSON.stringify(aplicativo.version) },
  plugins: [react(), ...(mode === 'aplicativo' ? [textosDoAplicativo()] : [])],
  // A compilação do aplicativo troca milhares de arquivos: vigiá-los faz o servidor acumular memória até travar o computador.
  server: {
    watch: { ignored: ['**/aplicativo/src-tauri/target/**', '**/testes/saida/**', '**/dist/**'] },
  },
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
}));
