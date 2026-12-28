// Telhados e vista de interior. Antes: npm run dev. Uso: node testes/telhados.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  c = await b.newContext({ viewport: { width: 1440, height: 860 }, acceptDownloads: true }),
  p = await c.newPage(),
  erros = [];
p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.type() + ': ' + m.text());
});
p.setDefaultTimeout(6000);
const ok = (t) => console.log('ok  ' + t),
  foto = (n) => p.waitForTimeout(250).then(() => p.screenshot({ path: S + n + '.png' })),
  est = (f) => p.evaluate(f),
  bt = (n, r = p) => r.getByRole('button', { name: n, exact: true });
// quadrado -> pixel da tela
const px = (x, y) =>
  p.evaluate(
    ([x, y]) => {
      const m = window.motor,
        r = m.tela.getBoundingClientRect(),
        v = m.alvo
          .clone()
          .set(x * 1.5, m.alvo.y, y * 1.5)
          .project(m.cam);
      return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
    },
    [x, y],
  );
const clica = async (x, y) => {
    await p.mouse.click(...(await px(x, y)));
  },
  arrasta = async (a, d) => {
    await p.mouse.move(...(await px(...a)));
    await p.mouse.down();
    await p.mouse.move(...(await px(...d)), { steps: 6 });
    await p.mouse.up();
  };
const baixa = async (f) => {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), f()]);
  const n = S + d.suggestedFilename();
  await d.saveAs(n);
  return n;
};
const tam = (n) => {
  const q = fs.readFileSync(n);
  return [q.readUInt32BE(16), q.readUInt32BE(20)];
};
const topo = () => est(() => window.motor.topo),
  malhas = () =>
    est(
      () => window.motor.conteudo.children.filter((m) => m.visible && m.material.colorWrite).length,
    ),
  noPainel = (n) => p.locator('aside').getByRole('button', { name: n, exact: true });
const ultima = async () => {
  const [d] = await Promise.all([
    p.waitForEvent('download', { timeout: 30000 }),
    noPainel('Salvar esta vista em PNG').click(),
  ]);
  const n = S + d.suggestedFilename();
  await d.saveAs(n);
  return n;
};
const ir = await ajuda(p);
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await p.keyboard.press('r');
  await arrasta([0.5, 0.5], [7.5, 5.5]);
  await ir('Copiar para cima');
  await ir('Prédio inteiro');
  await ir('Inclinada');
  await bt('Enquadrar').click();
  const q = await topo();
  assert.ok(q > 7.5);
  await p.keyboard.press('y');
  await noPainel('Reto').click();
  const r = await topo();
  assert.ok(r < 6.5);
  ok('mapa novo já tem quatro águas, e dá para voltar ao reto');
  await noPainel('Duas águas').click();
  const d = await topo();
  const inc = p.getByLabel('Inclinação', { exact: true });
  await inc.fill('60');
  await inc.press('Enter');
  assert.ok((await topo()) > d + 2);
  await noPainel('Virar a cumeeira').click();
  assert.equal(await est(() => window.usar.getState().p.cobertura.cruza), true);
  assert.ok((await topo()) > d + 4);
  ok('inclinação e cumeeira mudam o telhado');
  await p.keyboard.press('Control+z');
  assert.equal(await est(() => window.usar.getState().p.cobertura.cruza), undefined);
  ok('desfazer vale para o telhado');
  await p.getByLabel('Telhado diferente do prédio').check();
  await p.locator('aside').getByRole('button', { name: 'Pontudo', exact: true }).last().click();
  assert.deepEqual(
    await est(() => {
      const s = window.usar.getState().p;
      return [s.ambientes[0].cobertura.forma, s.cobertura.forma];
    }),
    ['cone', 'duas'],
  );
  await p.getByLabel('Telhado diferente do prédio').uncheck();
  assert.equal(await est(() => window.usar.getState().p.ambientes[0].cobertura), undefined);
  ok('ambiente com telhado próprio');
  await bt('Interior').click();
  await p.waitForTimeout(300);
  assert.ok(Math.abs((await topo()) - 9) < 0.5);
  await p.getByLabel('Separar andares').fill('8');
  assert.ok(Math.abs((await topo()) - 14) < 0.5);
  ok('interior sem telhado, com andares separados');
  await p.getByLabel('Mostrar até').selectOption({ label: 'Térreo' });
  await p.waitForTimeout(200);
  assert.ok((await topo()) < 3.5);
  await p.getByLabel('Mostrar até').selectOption('');
  ok('mostrar só até um andar');
  const centro = () =>
    est(() => {
      const m = window.motor;
      m.posicionar();
      m.cam.updateMatrixWorld();
      const v = m.alvo
        .clone()
        .set(6, m.topo / 2, 4.5)
        .project(m.cam);
      return [v.x, v.y];
    });
  await bt('Enquadrar').click();
  const c0 = await centro(),
    lado = await malhas();
  await bt('Girar para a direita').click();
  await bt('Girar para a direita').click();
  await bt('Girar para a direita').click();
  await p.waitForTimeout(300);
  assert.ok((await malhas()) >= lado - 3);
  const c1 = await centro(),
    meio = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
  assert.ok(meio < 0.05, 'saiu do centro: ' + meio);
  await ir.hora('Noite');
  await foto('i1_interior');
  ok('gira e escurece sem perder andares');
  assert.equal(
    await est(() => {
      const L = window.motor;
      return L.r.getRenderTarget() === null;
    }),
    true,
  );
  const n = await ultima();
  assert.equal(tam(n)[0], 3840);
  ok('vista salva em PNG de 3840 pixels');
  await p.keyboard.press('r');
  assert.deepEqual(
    await est(() => {
      const s = window.usar.getState();
      return [s.isolar, s.ferramenta];
    }),
    [true, 'retangulo'],
  );
  ok('escolher uma ferramenta volta à edição');
  await ir('Exemplo');
  await ir('Prédio inteiro');
  await p.waitForTimeout(400);
  assert.ok((await topo()) > 11);
  await p.waitForTimeout(600);
  await p.reload({ waitUntil: 'networkidle' });
  assert.equal(await est(() => window.usar.getState().p.cobertura.forma), 'quatro');
  ok('telhado volta depois de recarregar');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await p.screenshot({ path: S + 'i_falha.png' });
  console.log('FALHOU', e.message.slice(0, 900), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
