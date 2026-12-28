// Variações de porta e janela pelo painel, no Chrome instalado. Antes: npm run dev. Uso: node testes/variacoes.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
import fs from 'node:fs';
const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (
    await b.newContext({ viewport: { width: 1440, height: 860 }, acceptDownloads: true })
  ).newPage(),
  erros = [],
  ok = (t) => console.log('ok  ' + t),
  est = (f) => p.evaluate(f),
  bt = (n) => p.getByRole('button', { name: n, exact: true });
p.on('pageerror', (e) => erros.push(e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE|Textura/.test(m.text())) erros.push(m.text());
});
p.setDefaultTimeout(6000);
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
    ),
  clica = async (x, y) => p.mouse.click(...(await px(x, y))),
  an = () => est(() => window.usar.getState().p.andares[0]);
const ir = await ajuda(p);
try {
  await p.goto('http://localhost:5180/construcao.html', { waitUntil: 'networkidle' });
  await ir('Novo');
  await p.keyboard.press('r');
  await p.mouse.move(...(await px(0.5, 0.5)));
  await p.mouse.down();
  await p.mouse.move(...(await px(7.5, 5.5)), { steps: 5 });
  await p.mouse.up();
  await p.keyboard.press('d');
  await clica(1.5, 6);
  assert.equal((await an()).arestas['h,1,6'], 'porta');
  await p.getByLabel('Aberta').check();
  await clica(1.5, 6);
  assert.deepEqual((await an()).modelos['h,1,6'], { aberta: true });
  ok('clicar com outro modelo troca a porta pronta');
  await p.keyboard.press('g');
  await p.mouse.move(...(await px(1.5, 6)));
  await p.waitForTimeout(200);
  assert.equal(await est(() => window.motor.previa.children.filter((o) => o.isLine).length), 1);
  await p.screenshot({ path: 'testes/saida/var_previa.png' });
  await clica(1.5, 6);
  assert.deepEqual((await an()).modelos['h,1,6'], { aberta: true, giro: 1 });
  ok('G muda o lado, com prévia da folha');
  await bt('Dupla').click();
  await p.getByLabel('Aberta').uncheck();
  await clica(3.5, 6);
  await clica(4.5, 6);
  await p.getByLabel('Aberta').check();
  await clica(4.5, 6);
  let a = await an();
  assert.deepEqual(
    [a.modelos['h,3,6'], a.modelos['h,4,6']],
    [
      { tipo: 'dupla', aberta: true },
      { tipo: 'dupla', aberta: true },
    ],
  );
  ok('duas duplas viram um portão que abre inteiro');
  await bt('Grade').click();
  await p.getByLabel('Erguida').uncheck();
  await clica(6.5, 6);
  await p.keyboard.press('j');
  await bt('Seteira').click();
  await clica(0, 2.5);
  await bt('Com grade').click();
  await clica(0, 4.5);
  a = await an();
  assert.deepEqual(
    [a.modelos['h,6,6'], a.modelos['v,0,2'], a.modelos['v,0,4']],
    [{ tipo: 'grade' }, { tipo: 'seteira' }, { tipo: 'grade' }],
  );
  await p.screenshot({ path: 'testes/saida/var_painel.png' });
  ok('grade, seteira e janela com grade');
  await p.keyboard.press('Control+z');
  assert.equal((await an()).modelos['v,0,4'], undefined);
  await p.keyboard.press('Control+y');
  const antes = JSON.stringify(await an());
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  assert.equal(JSON.stringify(await an()), antes);
  ok('desfazer e recarregar mantêm as variações');
  await p.keyboard.press('f');
  await p.mouse.move(...(await px(-0.5, -0.5)));
  await p.mouse.down();
  await p.mouse.move(...(await px(8.5, 7.5)), { steps: 5 });
  await p.mouse.up();
  const cap = p.locator('.cap').first();
  await cap.locator('summary').click();
  const [d] = await Promise.all([
    p.waitForEvent('download'),
    cap.getByRole('button', { name: 'UVTT', exact: true }).click(),
  ]);
  await d.saveAs('testes/saida/var.uvtt');
  const u = JSON.parse(fs.readFileSync('testes/saida/var.uvtt', 'utf8'));
  assert.equal(u.portals.length, 5);
  assert.equal(u.portals.filter((q) => q.closed).length, 0);
  const larg = u.portals
    .map((q) => Math.hypot(q.bounds[1].x - q.bounds[0].x, q.bounds[1].y - q.bounds[0].y).toFixed(1))
    .sort();
  assert.deepEqual(larg, ['0.2', '1.0', '1.0', '1.0', '2.0']);
  assert.deepEqual(erros, []);
  ok('UVTT com o portão de 2 quadrados e a fresta; nenhum erro no console');
} catch (e) {
  console.log('FALHOU:', e.message.slice(0, 600), erros.slice(0, 4));
  await p.screenshot({ path: 'testes/saida/falha.png' });
  process.exitCode = 1;
} finally {
  await b.close();
}
