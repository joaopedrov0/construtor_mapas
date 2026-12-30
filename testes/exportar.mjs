// Exportar um andar que nunca foi aberto, com as texturas chegando devagar. Antes: npm run dev. Uso: node testes/exportar.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu'],
});
const ok = (t) => console.log('ok  ' + t);
/** Página nova, com um andar de cima cujo piso ainda não foi pedido. */
async function abrir() {
  const p = await (await b.newContext({ acceptDownloads: true })).newPage();
  p.setDefaultTimeout(20000);
  await p.goto('http://localhost:5180/construcao.html');
  await p.waitForFunction(() => window.usar && window.motor);
  await p.waitForTimeout(1500);
  await p.route('**/*.jpg*', async (r) => {
    await new Promise((f) => setTimeout(f, 800));
    await r.continue();
  });
  await p.evaluate(async () => {
    const { novoProjeto, novoAndar, pintar } = await import('/src/modelo.ts');
    const cel = Array.from({ length: 36 }, (_, i) => [i % 6, Math.floor(i / 6)]);
    const q = novoProjeto(),
      amb = { id: 'z', nome: 'z', piso: 'realista/espinha', parede: 'pedra' },
      a = novoAndar('T', 3),
      c = pintar(novoAndar('1', 3), cel, 'z');
    window.usar.setState({
      p: {
        ...q,
        ambientes: [...q.ambientes, amb],
        andares: [a, c],
        capturas: [
          { id: 'k', nome: 'cima', andar: c.id, x: 0, y: 0, w: 6, h: 6, pxPorQuadrado: 50 },
        ],
      },
    });
  });
  return p;
}
/** Exporta, lê o arquivo e devolve a cor média e a variação do meio da imagem. */
async function exportar(p, como) {
  const [d] = await Promise.all([
      p.waitForEvent('download'),
      p.evaluate(async (como) => {
        const m = await import('/src/exportar.ts'),
          q = window.usar.getState().p;
        await m[como](window.motor, q, q.capturas[0]);
      }, como),
    ]),
    arq = fs.readFileSync(await d.path()),
    u = como === 'exportarUvtt' ? JSON.parse(arq.toString('utf8')).image : arq.toString('base64');
  return p.evaluate(async (u) => {
    const i = new Image();
    i.src = 'data:image/png;base64,' + u;
    await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height }),
      g = c.getContext('2d');
    g.drawImage(i, 0, 0);
    return [...g.getImageData(60, 60, i.width - 120, i.height - 120).data];
  }, u);
}
const diferenca = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length;
try {
  await Promise.all(
    ['exportarPng', 'exportarUvtt'].map(async (como) => {
      const p = await abrir(),
        um = await exportar(p, como);
      await p.waitForTimeout(1500);
      const dois = await exportar(p, como),
        d = diferenca(um, dois);
      assert.ok(new Set(dois).size > 20, 'o piso de teste devia ter desenho');
      assert.ok(d < 0.5, `${como}: a primeira imagem difere da segunda em ${d.toFixed(1)}`);
      ok(`${como}: a primeira imagem já sai com o piso certo`);
    }),
  );
} catch (e) {
  console.log('FALHOU ' + e.message);
  process.exitCode = 1;
}
await b.close();
