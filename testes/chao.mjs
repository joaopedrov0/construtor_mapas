// Tonalidade do chão, dos caminhos e da água, com e sem relevo. Antes: npm run dev. Uso: node testes/chao.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(),
  erros = [];
p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.text());
});
p.setDefaultTimeout(6000);
const ir = await ajuda(p),
  ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  aside = p.locator('aside'),
  foto = (n) => p.waitForTimeout(400).then(() => p.screenshot({ path: S + n + '.png' })),
  P = () => est(() => window.usar.getState().p),
  por = (d) => est((d) => window.usar.getState().por(d), d);
// cor média de um pedaço do mapa exportado, em quadrados
const cor = async (x, y, andar = 0) => {
    await p.waitForTimeout(150);
    return est(
      ([x, y, andar]) => {
        const c = window.motor.fotografar({
            id: 'z',
            nome: 'z',
            andar: window.usar.getState().p.andares[andar].id,
            x,
            y,
            w: 1,
            h: 1,
            pxPorQuadrado: 64,
            grade: false,
          }),
          k = document.createElement('canvas');
        k.width = k.height = 64;
        const g = k.getContext('2d');
        g.drawImage(c, 0, 0);
        const d = g.getImageData(0, 0, 64, 64).data,
          r = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) r[j] += d[i + j] / 4096;
        return r.map(Math.round);
      },
      [x, y, andar],
    );
  },
  longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await est(() =>
    window.usar.getState().mudar((p) => {
      const cel = {};
      for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) cel[`${x},${y}`] = 's';
      const linha = (id, y, mat) => ({
        id,
        mat,
        largura: 2,
        pontos: [
          { x: -8, y },
          { x: 12, y },
        ],
      });
      return {
        ...p,
        ambientes: [{ id: 's', nome: 'Sala', piso: 'realista/lajes', parede: 'realista/castelo' }],
        andares: [{ ...p.andares[0], celulas: cel }],
        caminhos: [linha('c', 5, 'realista/terra'), linha('r', 9, 'agua')],
      };
    }),
  );
  await ir('Copiar para cima');
  await p.keyboard.press('PageDown');
  await p.waitForTimeout(400);
  const chao = [6, -4],
    trilha = [6, 4],
    rio = [6, 8],
    a = [await cor(...chao), await cor(...trilha), await cor(...rio)];
  await ir.tipo('Natureza', 'Chão');
  await aside.getByRole('button', { name: 'Tom do chão: Seca' }).click();
  const g = await cor(...chao);
  console.log('     chão:', a[0].join(), '->', g.join());
  assert.ok(longe(a[0], g) > 20 && g[0] > g[2] + 25);
  assert.ok(longe(a[1], await cor(...trilha)) < 4);
  ok('chão muda de tom e o caminho não');
  await por({ ferramenta: 'selecionar', caminho: 'c' });
  await aside.getByRole('button', { name: 'Tom do caminho: Vermelha' }).click();
  const t = await cor(...trilha);
  assert.ok(t[0] - t[2] > a[1][0] - a[1][2] + 15, t.join());
  await por({ caminho: 'r' });
  await aside.getByRole('button', { name: 'Tom da água: Sangue' }).click();
  const r = await cor(...rio);
  assert.ok(r[0] > r[2] + 25, r.join());
  ok('caminho e rio, cada um com o seu');
  await por({ inclinada: true, caminho: null });
  await foto('h1_plano');
  const claro = await cor(...chao),
    escuro = await cor(...chao, 1);
  assert.ok(escuro[0] < claro[0] - 20 && escuro[0] > escuro[2]);
  ok('visto do andar de cima, o chão escurece com o mesmo tom');
  await est(async () => {
    const { Pincelada } = await import('/src/relevo.ts'),
      r = new Pincelada({}, { altura: 5, tamanho: 6, encosta: 0.8, modo: 'altura' }).passar(
        { x: 9, y: -3 },
        { x: 9, y: 9 },
      );
    window.usar
      .getState()
      .mudar((p) => ({ ...p, andares: p.andares.map((a, i) => (i ? a : { ...a, relevo: r })) }));
  });
  await p.waitForTimeout(300);
  assert.ok(longe(g, await cor(-5, -4)) < 25);
  assert.ok(longe(t, await cor(-5, 4)) < 25);
  await foto('h2_relevo');
  ok('com relevo, os tons continuam iguais');
  await ir.tipo('Natureza', 'Chão', 'Rocha');
  await p.locator('.bandeja').getByRole('button', { name: 'Rocha' }).click();
  assert.equal((await P()).tomTerreno, undefined);
  await aside.getByRole('button', { name: 'Tom do chão: Azulada' }).click();
  await foto('h3_rocha');
  await p.locator('.bandeja').getByRole('button', { name: /Vazio/ }).click();
  assert.equal(await aside.getByRole('group', { name: 'Tom do chão' }).count(), 0);
  await p.keyboard.press('Control+z');
  ok('trocar o terreno volta à cor original; o vazio não tem tom');
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  const q = await P();
  assert.deepEqual(
    [q.tomTerreno, ...q.caminhos.map((c) => c.cor)],
    ['#566577', '#96532f', '#7d2f26'],
  );
  assert.deepEqual(erros, []);
  ok('volta depois de recarregar, sem erros no console');
} catch (e) {
  console.log('FALHOU: ' + (e.stack ?? e.message).slice(0, 700), erros);
  await foto('h_falha');
  process.exitCode = 1;
} finally {
  await b.close();
}
