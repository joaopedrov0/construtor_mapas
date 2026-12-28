// Mesas sob medida: escolher o tamanho antes e depois de colocar, encostar, pôr coisas em cima. Antes: npm run dev. Uso: node testes/mesas.mjs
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
  foto = (n) => p.waitForTimeout(350).then(() => p.screenshot({ path: S + n + '.png' })),
  objs = () => p.evaluate(() => window.usar.getState().p.andares[0].objetos);
const clica = async (x, y) => {
  const q = await p.evaluate(
    ([x, y]) => {
      const m = window.motor,
        r = m.tela.getBoundingClientRect();
      m.posicionar();
      m.cam.updateMatrixWorld();
      const q = m.alvo
        .clone()
        .set(x * 1.5, m.alvo.y, y * 1.5)
        .project(m.cam);
      return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height];
    },
    [x, y],
  );
  await p.mouse.move(...q, { steps: 3 });
  await p.waitForTimeout(80);
  await p.mouse.click(...q);
};
const poe = async (rotulo, v) => {
  const c = p.getByLabel(rotulo, { exact: true }).first();
  await c.fill(String(v));
  await c.press('Enter');
};
try {
  await p.goto('http://localhost:5180/construcao.html', { waitUntil: 'networkidle' });
  await ir('Novo');
  await p.evaluate(() => {
    const s = window.usar.getState(),
      celulas = {};
    for (let x = 0; x < 12; x++)
      for (let y = 0; y < 8; y++) celulas[`${x},${y}`] = s.p.ambientes[0]?.id ?? 'a';
    s.mudar((p) => ({
      ...p,
      ambientes: p.ambientes.length
        ? p.ambientes
        : [{ id: 'a', nome: 'Salão', piso: 'madeira', parede: 'pedra', cor: '#888888' }],
      andares: p.andares.map((a) => ({ ...a, celulas })),
    }));
  });
  await ir('Realista');
  await ir('Só este andar');
  await p.getByRole('button', { name: 'Enquadrar', exact: true }).click();
  await ir.tipo('Mobília', 'Mesas', /^Mesa sob medida/);
  await poe('Comprimento', 6);
  await poe('Largura', 1.2);
  await foto('mesa1_bandeja');
  await clica(4, 2);
  let l = await objs();
  assert.deepEqual([l.length, l[0].medida], [1, [6, 1.2]]);
  ok('a mesa é colocada no tamanho escolhido');
  await ir.tipo('Mobília', 'Mesas', /^Mesa redonda sob medida/);
  await poe('Diâmetro', 3.5);
  await clica(4, 5.5);
  l = await objs();
  assert.deepEqual(l[1].medida, [3.5, 3.5]);
  ok('a redonda pede só o diâmetro');
  await ir.tipo('Mobília', 'Comida e louça');
  await p.locator('.fila button').first().click();
  for (const [x, y] of [
    [2.3, 2],
    [5.7, 2],
    [4.9, 5.5],
  ])
    await clica(x, y);
  l = await objs();
  assert.equal(l.length, 5);
  const alturas = await p.evaluate(() => {
    const a = window.usar.getState().p.andares[0];
    return a.objetos.slice(2).map((o) => window.motor.apoio(a, o));
  });
  for (const h of alturas) assert.ok(Math.abs(h - 0.78) < 0.02, String(h));
  ok('dá para pôr louça até a ponta das mesas');
  await p.keyboard.press('Escape');
  await p.evaluate((id) => {
    window.usar.getState().por({ ferramenta: 'selecionar', objeto: id });
  }, l[0].id);
  await p.getByRole('button', { name: 'Mais ajustes', exact: true }).click();
  assert.equal(await p.getByLabel('Tamanho', { exact: true }).count(), 0);
  await poe('Comprimento', 9);
  await foto('mesa2_painel');
  assert.deepEqual((await objs())[0].medida, [9, 1.2]);
  await p.keyboard.press('Control+z');
  assert.deepEqual((await objs())[0].medida, [6, 1.2]);
  ok('muda o tamanho depois de colocada, e o desfazer volta');
  await ir.fecha();
  await ir('Inclinada');
  await foto('mesa3_inclinada');
  await ir('Estilizado');
  await ir('Converter para estilizado');
  l = await objs();
  assert.deepEqual([l[0].tipo, l[0].medida], ['mesa_medida', [6, 1.2]]);
  await foto('mesa4_estilizada');
  ok('trocar o estilo do mapa mantém o tamanho');
  assert.deepEqual(erros, []);
  ok('sem erros');
} catch (e) {
  console.log('FALHOU', e.message, erros);
  await foto('mesa_falhou');
  process.exitCode = 1;
}
await b.close();
