// Névoa baixa nos editores de região e de cidade. Antes: npm run dev. Uso: node testes/nevoa.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu'],
});
const erros = [];
const ok = (t) => console.log('ok  ' + t);
const EDITORES = {
  regiao: { usar: 'usarRegiao', motor: 'motorRegiao', campo: 'terreno' },
  cidade: { usar: 'usarCidade', motor: 'motorCidade', campo: 'chao' },
};
async function testar(nome, e) {
  const p = await (await b.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
  p.setDefaultTimeout(9000);
  p.on('pageerror', (x) => erros.push(`${nome}: ${x.message}`));
  p.on('console', (m) => {
    if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(`${nome}: ${m.text()}`);
  });
  const bt = (n) => p.getByRole('button', { name: n, exact: true }),
    est = (f, a = e) => p.evaluate(f, a),
    nevoa = () => est((e) => window[e.usar].getState().r.nevoa ?? null);
  await p.goto(`http://localhost:5180/${nome}.html`);
  await p.waitForFunction(
    (e) => window[e.usar]?.getState().carregando === '' && window[e.motor].quadros > 1,
    e,
    { timeout: 30000 },
  );
  // sem nada se mexendo, para comparar imagens
  await est((e) => {
    const s = window[e.usar].getState();
    s.por({ andando: false });
    s.mudar((r) => ({ ...r, vida: undefined }));
  });
  /** Cor média da foto em três pontos: o mais alto do mapa, o mais baixo em terra e o vale ao lado do alto. */
  const cores = () =>
    est((e) => {
      const m = window[e.motor],
        c = window[e.campo],
        n = 40,
        l = [];
      for (let i = 4; i < n - 4; i++)
        for (let j = 4; j < n - 4; j++) {
          const x = (i / n) * c.lado,
            y = (j / n) * c.lado;
          l.push([c.em(x, y), i / n, j / n]);
        }
      l.sort((a, b) => a[0] - b[0]);
      const W = 640,
        f = m.fotografar(W, true, { nomes: false, grade: false }),
        g = f.getContext('2d'),
        media = (q) => {
          const s = [0, 0, 0];
          for (const [, x, y] of q) {
            const d = g.getImageData(x * W - 2, y * W - 2, 4, 4).data;
            for (let k = 0; k < d.length; k += 4) for (let t = 0; t < 3; t++) s[t] += d[k + t];
          }
          return s.map((v) => v / (q.length * 16));
        };
      return { alto: media(l.slice(-6)), baixo: media(l.filter((q) => q[0] > 0).slice(0, 120)) };
    });
  const longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  const limpo = await cores();
  await p.getByRole('navigation', { name: 'Ferramentas' }).getByText('Ambiente').click();
  await bt('Vida e clima').click();
  assert.equal(await p.getByLabel('Altura da névoa').count(), 0);
  await p.getByLabel('Névoa baixa').fill('0.8');
  assert.equal((await nevoa()).quanto, 0.8);
  const com = await cores();
  assert(longe(com.baixo, limpo.baixo) > 25, `baixo mudou ${longe(com.baixo, limpo.baixo)}`);
  ok(`${nome}: a névoa cobre as partes baixas (${longe(com.baixo, limpo.baixo).toFixed(0)})`);
  if (nome === 'regiao') {
    assert(longe(com.alto, limpo.alto) < longe(com.baixo, limpo.baixo) * 0.3);
    ok('regiao: o alto das montanhas fica de fora');
  }

  await p.getByLabel('Altura da névoa').fill('0.9');
  await p.getByLabel('Cor da névoa').fill('#20c040');
  const verde = await cores();
  assert(verde.baixo[1] - verde.baixo[0] > com.baixo[1] - com.baixo[0] + 15, 'a cor não pegou');
  assert.deepEqual(await nevoa(), { quanto: 0.8, altura: 0.9, cor: '#20c040' });
  ok(`${nome}: altura e cor próprias`);

  const [baixa] = await Promise.all([p.waitForEvent('download'), bt('Salvar').click()]),
    dados = fs.readFileSync(await baixa.path(), 'utf8');
  assert.deepEqual(JSON.parse(dados).nevoa, { quanto: 0.8, altura: 0.9, cor: '#20c040' });
  ok(`${nome}: vai no arquivo`);

  const vivo = () => est((e) => window[e.motor].nevoa.vivo);
  assert(await vivo());
  await est((e) => window[e.usar].getState().mudar((r) => ({ ...r, onde: 'mar' })));
  assert.equal(await vivo(), false);
  await est((e) => window[e.usar].getState().mudar((r) => ({ ...r, onde: undefined })));
  assert(await vivo());
  ok(`${nome}: some no fundo do mar e volta em terra`);
  await est((e) => {
    const s = window[e.usar].getState();
    s.por({ andando: true });
  });
  const q0 = await est((e) => window[e.motor].quadros);
  await p.waitForFunction(([e, q]) => window[e.motor].quadros > q + 6, [e, q0]);
  await est((e) => window[e.usar].getState().mudar((r) => ({ ...r, nevoa: undefined })));
  assert.equal(await vivo(), false);
  ok(`${nome}: anda sozinha e some por inteiro quando desligada`);
}
try {
  await Promise.all(Object.entries(EDITORES).map(([n, e]) => testar(n, e)));
  assert.deepEqual(erros, []);
  ok('sem erros no console');
} catch (e) {
  console.log('FALHOU ' + e.message, erros);
  process.exitCode = 1;
}
await b.close();
