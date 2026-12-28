// Tonalidade de pedras e madeiras, pelo painel. Antes: npm run dev. Uso: node testes/tons.mjs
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
  foto = (n) => p.waitForTimeout(500).then(() => p.screenshot({ path: S + n + '.png' })),
  P = () => est(() => window.usar.getState().p),
  por = (d) => est((d) => window.usar.getState().por(d), d);
// cor média do piso no mapa exportado
const cor = () =>
  est(() => {
    const c = window.motor.fotografar({
        id: 'z',
        nome: 'z',
        andar: window.usar.getState().p.andares[0].id,
        x: 1,
        y: 1,
        w: 2,
        h: 2,
        pxPorQuadrado: 60,
        grade: false,
      }),
      k = document.createElement('canvas');
    k.width = k.height = 1;
    const g = k.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, 0, 0, 1, 1);
    return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
  });
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await est(() =>
    window.usar.getState().mudar((p) => {
      const cel = {},
        f = (id, nome, ar) => ({
          id,
          nome,
          altura: 3,
          celulas: { ...cel },
          arestas: ar,
          formas: [],
          escadas: [],
          objetos: [],
        });
      for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) cel[`${x},${y}`] = 'sala';
      return {
        ...p,
        ambientes: [
          { id: 'sala', nome: 'Sala', piso: 'realista/lajes', parede: 'realista/castelo' },
        ],
        cobertura: { forma: 'duas', angulo: 40 },
        andares: [
          {
            ...f('a0', 'Térreo', {
              'h,2,5': 'porta',
              'h,4,5': 'janela',
              'v,6,2': 'janela',
              'v,6,3': 'janela',
            }),
            escadas: [
              {
                id: 'e',
                pontos: [
                  { x: 7.5, y: 4.5 },
                  { x: 7.5, y: 1.5 },
                ],
                largura: 1.5,
                ate: 1.5,
              },
            ],
          },
          f('a1', '1º andar', { 'h,1,5': 'janela', 'h,4,5': 'janela', 'v,6,2': 'janela' }),
        ],
      };
    }),
  );
  await p.waitForTimeout(400);
  const antes = await cor();
  await por({ ferramenta: 'retangulo', ambiente: 'sala' });
  const aside = p.locator('aside');
  await aside.getByRole('button', { name: 'Tom do piso: Avermelhada' }).click();
  await p.waitForTimeout(200);
  const dep = await cor();
  console.log('     piso:', antes.join(), '->', dep.join());
  assert.ok(dep[0] - dep[2] > antes[0] - antes[2] + 25);
  ok('o piso muda de tom na tela e no mapa exportado');
  await aside
    .getByRole('group', { name: 'O que ajustar' })
    .getByRole('button', { name: 'Paredes' })
    .click();
  await aside.getByRole('button', { name: 'Tom das paredes: Arenito' }).click();
  assert.equal((await P()).ambientes[0].tomParede, '#b59b72');
  ok('paredes');
  await bt('Inclinada').click();
  await foto('t1_inclinada');
  await p.keyboard.press('p');
  await por({ ferramenta: 'porta' });
  await aside.getByRole('button', { name: 'Tom da madeira: Preta' }).click();
  await aside.getByRole('button', { name: 'Tom da moldura: Grafite' }).click();
  await bt('Pintar todas as portas do mapa').click();
  await por({ ferramenta: 'janela' });
  await aside.getByRole('button', { name: 'Tom da moldura: Calcário' }).click();
  await bt('Pintar todas as janelas do mapa').click();
  let q = await P();
  assert.deepEqual(q.andares[0].modelos['h,2,5'], { madeira: '#2b2523', pedra: '#55585c' });
  assert.deepEqual(
    q.andares.map((a) => Object.values(a.modelos).filter((m) => m.pedra === '#cdc6b4').length),
    [3, 3],
  );
  ok('todas as portas e janelas do mapa de uma vez');
  await por({ ferramenta: 'selecionar', escada: 'e' });
  await aside.getByRole('button', { name: 'Tom da pedra: Azulada' }).click();
  assert.equal((await P()).andares[0].escadas[0].cor, '#566577');
  ok('escada selecionada');
  await p.keyboard.press('y');
  await aside.getByRole('button', { name: 'Tom das telhas: Barro' }).click();
  assert.equal((await P()).tomTelhado, '#a1522f');
  await foto('t2_fora');
  ok('telhas');
  await ir.hora('Noite');
  await foto('t3_noite');
  await ir.hora('Dia');
  await p.keyboard.press('y');
  await aside.getByLabel('Tom das telhas: outra cor').fill('#3f7a58');
  await p.waitForTimeout(300);
  assert.equal((await P()).tomTelhado, '#3f7a58');
  await p.keyboard.press('Escape');
  await aside.getByRole('button', { name: 'Tom das telhas: original' }).click();
  assert.equal((await P()).tomTelhado, undefined);
  ok('outra cor, e volta à original');
  await por({ ferramenta: 'retangulo', ambiente: 'sala', isolar: true });
  await aside
    .getByRole('group', { name: 'O que ajustar' })
    .getByRole('button', { name: 'Piso' })
    .click();
  await aside.locator('.amostras button').nth(0).click();
  q = await P();
  assert.notEqual(q.ambientes[0].piso, 'realista/lajes');
  assert.equal(q.ambientes[0].tomPiso, undefined);
  assert.equal(await aside.getByRole('button', { name: 'Tom do piso: Carvalho' }).count(), 1);
  ok('trocar o material volta à cor original e sugere tons de madeira');
  await foto('t4_painel');
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  assert.equal((await P()).ambientes[0].tomParede, '#b59b72');
  assert.deepEqual(erros, []);
  ok('volta depois de recarregar, sem erros no console');
} catch (e) {
  console.log('FALHOU: ' + (e.stack ?? e.message).slice(0, 700), erros);
  await foto('t_falha');
  process.exitCode = 1;
} finally {
  await b.close();
}
