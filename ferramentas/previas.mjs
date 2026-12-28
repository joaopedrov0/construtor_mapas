// Prévias do menu inicial: o mapa de exemplo de cada editor, sem os painéis. Antes: npm run dev. Uso: node ferramentas/previas.mjs [nomes]
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const SITE = 'http://localhost:5180/',
  SAI = 'src/menu/',
  ESPERA = 60000;
const bt = (p, n) => p.getByRole('button', { name: n, exact: true });
const pronto = (p, s, m) =>
  p.waitForFunction(
    ([s, m]) => {
      const e = window[s]?.getState();
      return !!window[m] && !e.carregando && !e.erguendo;
    },
    [s, m],
    { timeout: ESPERA },
  );
/** Aproxima com a roda do mouse naquele ponto da tela. */
const roda = async (p, x, y, vezes) => {
  await p.mouse.move(x, y);
  for (let i = 0; i < vezes; i++) {
    await p.mouse.wheel(0, -100);
    await p.waitForTimeout(120);
  }
};
/** Move o mapa com o botão direito. */
const arrasta = async (p, dx, dy) => {
  await p.mouse.move(600, 375);
  await p.mouse.down({ button: 'right' });
  await p.mouse.move(600 + dx, 375 + dy, { steps: 6 });
  await p.mouse.up({ button: 'right' });
};
/** Prepara cada mapa e aproxima até ele encher o quadro. */
const MAPAS = {
  construcao: async (p) => {
    await pronto(p, 'usar', 'motor');
    await bt(p, 'Interior').click();
    await p.waitForTimeout(1500);
    await roda(p, 600, 375, 3);
    await arrasta(p, 330, 95);
  },
  cidade: async (p) => {
    await pronto(p, 'usarCidade', 'motorCidade');
    await p.evaluate(() => {
      const s = window.usarCidade;
      s.setState({ r: { ...s.getState().r, hora: 17 } });
      window.motorCidade.zoom(0.42, innerWidth / 2, innerHeight / 2);
    });
  },
  regiao: async (p) => {
    await pronto(p, 'usarRegiao', 'motorRegiao');
    await p.evaluate(() => window.motorRegiao.zoom(0.62, innerWidth / 2, innerHeight / 2));
  },
  mundo: async (p) => {
    await pronto(p, 'usarMundo', 'motorMundo');
    await p.evaluate(() => window.motorMundo.zoom(0.7, innerWidth / 2, innerHeight / 2));
  },
  mesa: async (p) => {
    await bt(p, 'Usar o exemplo').click();
    await p.waitForTimeout(1500);
    await p.locator('.carregando').waitFor({ state: 'detached', timeout: ESPERA });
    const nav = p.getByRole('navigation', { name: 'Pôr no mapa' });
    for (const [tipo, x, y] of [
      ['Personagem', 0.42, 0.5],
      ['Personagem', 0.47, 0.6],
    ]) {
      await nav.getByRole('button', { name: tipo }).click();
      await p.mouse.click(x * 1200, y * 750);
      await p.waitForTimeout(400);
    }
    await p.keyboard.press('Escape');
    await roda(p, 330, 430, 3);
    await p.mouse.move(5, 5);
  },
};
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu'],
});
for (const nome of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(MAPAS)) {
  const p = await (
    await b.newContext({ viewport: { width: 1200, height: 750 }, reducedMotion: 'reduce' })
  ).newPage();
  await p.addInitScript(() => {
    localStorage.setItem('construtor-mapas:vista', JSON.stringify({ dupla: false, divisao: 50 }));
  });
  p.on('pageerror', (e) => console.log(nome, e.message));
  const casa = await p.goto(`${SITE}${nome}.html`);
  if (!casa.ok()) throw new Error(`${nome}: ${casa.status()}`);
  await MAPAS[nome](p);
  await p.addStyleTag({
    content: 'header, footer, aside, .placa, .bandeja, .barra { visibility: hidden !important }',
  });
  await p.waitForTimeout(3500);
  const foto = (await p.screenshot()).toString('base64');
  const webp = await p.evaluate(async (d) => {
    const i = new Image();
    i.src = 'data:image/png;base64,' + d;
    await i.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [1200, 750];
    c.getContext('2d').drawImage(i, 0, 0);
    return c.toDataURL('image/webp', 0.82).split(',')[1];
  }, foto);
  fs.writeFileSync(`${SAI}${nome}.webp`, Buffer.from(webp, 'base64'));
  console.log(nome, Math.round((webp.length * 0.75) / 1024), 'KB');
  await p.context().close();
}
await b.close();
