// Relevo com sustentação, giro das duas vistas, plantio, cores, busca e painéis, pelo mouse. Antes: npm run dev. Uso: node testes/obra.mjs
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
const ir = await ajuda(p, true),
  ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  foto = (n) => p.waitForTimeout(350).then(() => p.screenshot({ path: S + n + '.png' })),
  an = (i) =>
    est((i) => {
      const s = window.usar.getState();
      return s.p.andares[i ?? s.andar];
    }, i),
  aside = p.locator('aside');
const px = (v, x, y) =>
  est(
    ([v, x, y]) => {
      const m = window[v],
        r = m.tela.getBoundingClientRect();
      m.posicionar();
      m.cam.updateMatrixWorld();
      const q = m.alvo
        .clone()
        .set(x * 1.5, m.alvo.y + m.solo(x, y), y * 1.5)
        .project(m.cam);
      return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height];
    },
    [v, x, y],
  );
const clica = async (v, x, y) => {
    const q = await px(v, x, y);
    await p.mouse.move(...q);
    await p.mouse.click(...q);
    await p.waitForTimeout(60);
  },
  puxa = async (v, a, d) => {
    await p.mouse.move(...(await px(v, ...a)));
    await p.mouse.down();
    await p.mouse.move(...(await px(v, ...d)), { steps: 6 });
    await p.mouse.up();
    await p.waitForTimeout(80);
  };
const monta = (f, a) => est(`(${f})(window.usar.getState(), ${JSON.stringify(a ?? null)})`),
  zoom = (z) =>
    est((z) => {
      for (const m of [window.planta, window.motor])
        if (m) {
          m.zoom = z;
          m.desenhar();
        }
    }, z);
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await p.keyboard.press('r');
  await puxa('planta', [1.5, 1.5], [6.5, 5.5]);
  await bt('Enquadrar').click();
  // giro
  const cam = () => est(() => [window.planta, window.motor].map((m) => [m.giro, m.inc]));
  await bt('Girar para a direita').click();
  let c = await cam();
  assert.ok(Math.abs(c[0][0]) > 0.5);
  assert.equal(c[0][0], c[1][0]);
  {
    const [x, y] = [830, 620];
    await p.keyboard.down('Shift');
    await p.mouse.move(x, y);
    await p.mouse.down({ button: 'right' });
    await p.mouse.move(x + 60, y - 50, { steps: 5 });
    await p.mouse.up({ button: 'right' });
    await p.keyboard.up('Shift');
  }
  c = await cam();
  assert.equal(c[0][0], c[1][0]);
  assert.ok(Math.abs(c[1][1] - 0.733) < 0.001, 'a inclinada tem ângulo fixo: ' + c[1][1]);
  assert.equal(await bt('Ver mais de lado').count(), 0);
  assert.ok(Math.abs((await est(() => window.motor.az - window.planta.az)) - Math.PI / 5) < 1e-6);
  await foto('o1_girado');
  await p.keyboard.press('w');
  await clica('planta', 4, 3.5);
  assert.ok(Object.keys((await an()).arestas).length === 1);
  await p.keyboard.press('Control+z');
  ok('as duas vistas giram juntas, e dá para desenhar nelas giradas');
  await bt('Voltar o giro').click();
  c = await cam();
  assert.equal(c[0][0], 0);
  assert.ok(Math.abs(c[1][1] - 0.733) < 0.001);
  assert.ok(await bt('Voltar o giro').isDisabled());
  ok('voltar o giro');
  // painéis
  assert.equal(await aside.getByRole('group', { name: 'Piso' }).count(), 0);
  await ir.tipo('Construção', 'Cercas e muretas');
  for (const n of ['Mureta', 'Ameias', 'Cerca', 'Grade'])
    assert.ok(await p.locator('.bandeja').getByRole('button', { name: n }).first().isVisible(), n);
  await p
    .locator('.bandeja')
    .getByRole('button', { name: /^Cerca$/ })
    .click();
  assert.equal(await est(() => window.usar.getState().ferramenta), 'baixa');
  await foto('o2_paredes');
  ok('parede mostra os tipos de parede e nenhum piso');
  await bt('Novo andar').click();
  await aside.getByRole('heading', { name: 'Novo andar' }).waitFor();
  assert.equal(await aside.getByLabel('Nome', { exact: true }).count(), 0);
  await bt('Novo andar').click();
  await bt('Editar andar').click();
  assert.equal(await bt('Copiar para cima').count(), 0);
  await bt('Editar andar').click();
  ok('criar e editar andar separados');
  // relevo
  await monta(
    "s => s.mudar(p => { const r = {}; for (let i = -30; i < 50; i++) for (let j = -30; j < 50; j++) { const h = Math.round((8 - Math.hypot(i / 2 - 1, j / 2 - 1)) * 50) / 100; if (h > 0) r[i + ',' + j] = h; } return { ...p, andares: [{ ...p.andares[0], relevo: r }] }; })",
  );
  await zoom(26);
  await bt('Livre').click();
  await bt('Ver mais de lado').click();
  await bt('Ver mais de lado').click();
  await foto('o3_pedra');
  await p.keyboard.press('q');
  for (const [n, f] of [
    ['Estacas de madeira', 'o4_madeira'],
    ['Fundação fechada', 'o5_muro'],
  ]) {
    await aside.getByRole('button', { name: n }).click();
    await foto(f);
  }
  assert.equal((await an()).sustento, 'muro');
  await aside.getByRole('button', { name: 'Colunas de pedra' }).click();
  ok('colunas, estacas e fundação embaixo da construção');
  await clica('planta', 4, -3);
  assert.ok((await an()).relevo);
  await p.keyboard.press('Control+z');
  // cores e subcategorias
  await monta('s => s.mudar(p => ({ ...p, andares: [{ ...p.andares[0], relevo: undefined }] }))');
  await bt('Inclinada').click();
  await p.keyboard.press('m');
  const f = p.getByRole('group', { name: 'Tipos' }),
    pecas = p.locator('.paleta');
  await f.getByRole('button', { name: 'Camas' }).click();
  await p.waitForTimeout(200);
  await foto('o6_camas');
  await pecas.getByRole('button', { name: 'Cama de solteiro', exact: true }).click();
  await clica('planta', 2.5, 3);
  await pecas.getByRole('button', { name: 'Cama gótica' }).click();
  await clica('planta', 4.5, 3);
  await f.getByRole('button', { name: 'Assentos' }).click();
  await pecas.getByRole('button', { name: 'Sofá', exact: true }).click();
  await clica('planta', 5.5, 5);
  await p.keyboard.press('Escape');
  assert.equal((await an()).objetos.length, 3);
  await clica('planta', 4.5, 3);
  await bt('Cor da peça').click();
  await bt('Madeira: Pinho').click();
  await bt('Tecido: Azul').click();
  const cama = (await an()).objetos[1];
  assert.deepEqual([cama.madeira, cama.cor], ['#bd9560', '#2f4f86']);
  await clica('planta', 5.5, 5);
  await bt('Cor da peça').click();
  await bt('Tecido: Vermelho').click();
  await zoom(13);
  await foto('o7_cores');
  ok('subcategorias, e cor da madeira e do tecido em cada peça');
  // busca
  await p.keyboard.press('Control+k');
  await p.getByLabel('O que você procura?').fill('cerca viva');
  await foto('o8_busca');
  await p.keyboard.press('Enter');
  assert.ok(['linha', 'um'].includes(await est(() => window.usar.getState().modo)));
  assert.equal(await est(() => window.usar.getState().ferramenta), 'jardim');
  ok('busca leva à ferramenta');
  assert.deepEqual(erros, []);
  console.log('sem erros');
} catch (e) {
  console.log('FALHOU: ' + e.message, erros);
  await foto('o_falha');
  process.exitCode = 1;
} finally {
  await b.close();
}
