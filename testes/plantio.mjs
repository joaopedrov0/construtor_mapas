// Plantio em área e linha, caminhos ligados, escada cercada, janela dupla e cômodo alto, pelo mouse. Antes: npm run dev. Uso: node testes/plantio.mjs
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
  // plantio
  await p.keyboard.press('a');
  await zoom(46);
  await bt('Linha').click();
  await ir.tipo('Natureza', 'Plantas');
  await p.locator('.paleta').getByRole('button', { name: 'Cerca viva', exact: true }).click();
  await clica('planta', -4, -5);
  await clica('planta', 9, -5);
  await clica('planta', 9, 4);
  await p.keyboard.press('Enter');
  const l = (await an()).objetos;
  assert.ok(l.length > 9, 'cercas ' + l.length);
  ok('cerca viva em linha');
  await bt('Área').click();
  await ir.tipo('Natureza', 'Árvores');
  await p.locator('.paleta').getByRole('button', { name: 'Carvalho' }).click();
  await p.getByLabel('Densidade').fill('90');
  await puxa('planta', [-5.5, -3.5], [-0.5, 5.5]);
  const t = (await an()).objetos.length;
  assert.ok(t > l.length + 5, 'árvores ' + (t - l.length));
  await foto('o9_plantio');
  await p.keyboard.press('Control+z');
  assert.equal((await an()).objetos.length, l.length);
  await p.keyboard.press('Control+y');
  ok('área florestada, e um desfazer tira tudo');
  // caminhos
  await p.keyboard.press('t');
  await clica('planta', 11, -3);
  await clica('planta', 11, 5);
  await p.keyboard.press('Enter');
  await clica('planta', 11.2, 2);
  await clica('planta', 13, 2);
  await p.keyboard.press('Enter');
  const cs = await est(() => window.usar.getState().p.caminhos);
  assert.equal(cs.length, 2);
  assert.equal(cs[1].pontos[0].x, cs[0].pontos[0].x);
  ok('caminho começa em cima de outro e se liga a ele');
  // escada, abertura e cerca
  await ir('Novo');
  await p.keyboard.press('r');
  await puxa('planta', [1.5, 1.5], [7.5, 7.5]);
  await p.keyboard.press('e');
  await clica('planta', 3.5, 7.5);
  await clica('planta', 3.5, 3.5);
  await p.keyboard.press('Enter');
  await bt('Enquadrar').click();
  await zoom(17);
  await foto('o10_escada');
  await ir('Copiar para cima');
  await bt('Térreo').click();
  await p.keyboard.press('s');
  await clica('planta', 3.5, 6);
  await aside.getByRole('button', { name: 'Cercar a abertura de cima' }).click();
  await bt('1º andar').click();
  await zoom(17);
  await foto('o11_cercada');
  const e = Object.values((await an()).arestas);
  assert.ok(e.length > 4 && e.every((k) => k === 'baixa'));
  ok('abertura cercada com um botão');
  await p.keyboard.press('j');
  await aside.getByRole('button', { name: 'Dupla', exact: true }).click();
  await clica('planta', 4.5, 8);
  await clica('planta', 5.5, 8);
  await clica('planta', 2.5, 8);
  await zoom(12);
  await foto('o12_janelas');
  ok('janelas duplas');
  await p.keyboard.press('PageDown');
  await p.keyboard.press('r');
  await zoom(30);
  await aside.getByRole('button', { name: '+ Novo' }).click();
  await puxa('planta', [8.5, 1.5], [11.5, 5.5]);
  await aside.getByRole('button', { name: 'Geral', exact: true }).click();
  await aside.getByLabel('Altura própria, diferente do andar').check();
  assert.equal(await est(() => window.usar.getState().p.ambientes[1].altura), 4);
  await bt('Lado a lado').click();
  await p.keyboard.press('s');
  await bt('Fechar ajustes')
    .click()
    .catch(() => {});
  await bt('Livre').click();
  await bt('Ver mais de lado').click();
  await bt('Ver mais de lado').click();
  await bt('Enquadrar').click();
  await foto('o14_escada');
  await p
    .getByRole('group', { name: 'Vista', exact: true })
    .getByRole('button', { name: 'Por fora' })
    .click();
  await bt('Enquadrar').click();
  await foto('o13_altura');
  ok('cômodo com altura própria');
  assert.deepEqual(erros, []);
  console.log('sem erros');
} catch (e) {
  console.log('FALHOU: ' + e.message, erros);
  await foto('o_falha2');
  process.exitCode = 1;
} finally {
  await b.close();
}
