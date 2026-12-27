// Editor de regiões: pincéis, linhas, lugares, régua, desfazer, arquivo e ligação com construções. Antes: npm run dev. Uso: node testes/regiao.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  cx = await b.newContext({ viewport: { width: 1400, height: 900 } }),
  p = await cx.newPage(),
  erros = [];
const vigia = (q) => {
  q.on('pageerror', (e) => erros.push('pagina: ' + e.message));
  q.on('console', (m) => {
    if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.text());
  });
};
vigia(p);
p.setDefaultTimeout(8000);
const ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  nav = (n) =>
    p
      .getByRole('navigation', { name: 'Ferramentas' })
      .getByRole('button', { name: n, exact: true }),
  aside = p.locator('aside'),
  r = () => est(() => usarRegiao.getState().r),
  pronto = () =>
    p.waitForFunction(
      () => window.usarRegiao?.getState().carregando === '' && motorRegiao.quadros > 1,
      null,
      { timeout: 30000 },
    );
const xy = async (x, y) =>
    est(
      ([x, y]) => {
        const q = motorRegiao.naTela({ x, y });
        return [q.x, q.y];
      },
      [x, y],
    ),
  clica = async (x, y, o) => {
    const q = await xy(x, y);
    await p.mouse.click(...q, o);
  },
  alto = (x, y) => est(([x, y]) => terreno.em(x, y), [x, y]),
  clima = (c, x, y) => est(([c, x, y]) => terreno.clima(c, x, y), [c, x, y]);
const arrasta = async (...l) => {
    const q = [];
    for (const [x, y] of l) q.push(await xy(x, y));
    await p.mouse.move(...q[0]);
    await p.mouse.down();
    for (const z of q.slice(1)) await p.mouse.move(...z, { steps: 10 });
    await p.mouse.up();
  },
  foto = (n) => p.screenshot({ path: `${S}rg_${n}.png` });
try {
  await p.goto('http://localhost:5180/regiao.html', {
    waitUntil: 'domcontentloaded',
    timeout: 25000,
  });
  await pronto();
  assert.equal((await r()).marcos.length, 12);
  assert.ok((await est(() => motorRegiao.nArvores)) > 500);
  ok('abre com o exemplo');
  for (const planta of [true, false]) {
    await bt(planta ? 'De cima' : 'Inclinada').click();
    const e = await est(() => {
      let m = 0;
      for (let i = 0; i < 40; i++) {
        const x = 8 + (i % 8) * 6,
          y = 40 + Math.floor(i / 8) * 3,
          t = motorRegiao.naTela({ x, y }),
          q = motorRegiao.tocar(t.x, t.y);
        m = Math.max(m, q ? Math.hypot(q.x - x, q.y - y) : 99);
      }
      return m;
    });
    assert.ok(e < 0.4, `erro ${e}`);
  }
  ok('o clique acerta o ponto do mapa nas duas vistas');
  await bt('Menu do mapa').click();
  await bt('Média: 60 km').click();
  await bt('Começar com terra').click();
  assert.equal((await r()).marcos.length, 0);
  await bt('Desfazer').click();
  assert.equal((await r()).marcos.length, 12);
  await bt('Refazer').click();
  assert.equal((await r()).marcos.length, 0);
  ok('mapa novo pode ser desfeito');
  await bt('De cima').click();
  await est(() => motorRegiao.enquadrar());

  await nav('Terreno').click();
  const h0 = await alto(22, 25);
  await arrasta([15, 20], [22, 25], [30, 28]);
  const h1 = await est(() => terreno.h.reduce((a, b) => Math.max(a, b)));
  assert.ok(h1 > 1000, `pico ${h1}`);
  await bt('Desfazer').click();
  assert.equal(await alto(22, 25), h0);
  await bt('Refazer').click();
  assert.equal(await est(() => terreno.h.reduce((a, b) => Math.max(a, b))), h1);
  ok('montanhas com o mouse, desfazer e refazer');
  const bandeja = p.locator('.bandeja');
  await bandeja.getByRole('button', { name: 'Mar', exact: true }).click();
  await arrasta([8, 32], [14, 35]);
  assert.ok((await alto(11, 33.5)) < 0);
  await nav('Climas').click();
  await arrasta([40, 30], [48, 32]);
  assert.ok((await clima('floresta', 44, 31)) > 0.5);
  const n = await est(() => motorRegiao.nArvores);
  assert.ok(n > 60, `arvores ${n}`);
  await bandeja.getByRole('button', { name: 'Lago', exact: true }).click();
  await arrasta([44, 31], [45, 31]);
  assert.ok((await est(() => motorRegiao.nArvores)) < n);
  ok('mar, floresta e lago; árvores saem da água');
  await bandeja.getByRole('button', { name: 'Deserto', exact: true }).click();
  await p.keyboard.press(']');
  await arrasta([50, 20], [52, 24]);
  await foto('pincel');

  await nav('Lugares').click();
  await bandeja.getByRole('button', { name: 'Cidade', exact: true }).click();
  await clica(30, 35);
  await bandeja.getByRole('button', { name: 'Torre', exact: true }).click();
  await clica(50, 27);
  assert.equal((await r()).marcos.length, 2);
  await p.getByLabel('Nome do lugar').fill('Torre Alta');
  assert.equal((await r()).marcos[1].nome, 'Torre Alta');
  await p.getByLabel('Tipo').selectOption('templo');
  assert.equal((await r()).marcos[1].tipo, 'templo');
  for (const t of [
    'capital',
    'vila',
    'porto',
    'acampamento',
    'castelo',
    'farol',
    'mina',
    'ruina',
    'caverna',
    'covil',
    'pedras',
    'area',
  ])
    await p.getByLabel('Tipo').selectOption(t);
  await p.getByLabel('Tipo').selectOption('torre');
  ok('lugares com nome e troca de tipo');
  await nav('Rios e vias').click();
  await bandeja.getByRole('button', { name: 'Estrada', exact: true }).click();
  await clica(30.4, 35.4);
  await clica(40, 30);
  await clica(49.7, 27.3);
  await p.keyboard.press('Enter');
  let l = (await r()).linhas;
  assert.equal(l.length, 1);
  const [c, t] = (await r()).marcos;
  assert.deepEqual(
    [l[0].pontos[0], l[0].pontos[2]],
    [
      { x: c.x, y: c.y },
      { x: t.x, y: t.y },
    ],
  );
  await aside.getByText(/km · .*dia/).waitFor();
  ok('estrada encosta nas cidades e mostra os dias de viagem');
  await bandeja.getByRole('button', { name: 'Rio', exact: true }).click();
  await clica(24, 26);
  await clica(20, 30);
  const f = await xy(12, 33);
  await p.mouse.dblclick(...f);
  l = (await r()).linhas;
  assert.equal(l.length, 2);
  assert.equal(l[1].pontos.length, 3);
  ok('rio concluído com clique duplo');
  await clica(35, 20);
  await p.keyboard.press('Escape');
  assert.equal((await r()).linhas.length, 2);
  await nav('Régua').click();
  await clica(10, 10);
  await clica(40, 10);
  await p.mouse.move(...(await xy(40, 10)));
  await p.waitForTimeout(80);
  assert.match(await est(() => motorRegiao.extras.tracado.rotulo), /^(29,9|30|30,1) km · 1 dia$/);
  await foto('regua');
  ok('régua mede distância e dias');
  await nav('Selecionar').click();
  await arrasta([50, 27], [54, 31]);
  const m = (await r()).marcos[1];
  assert.ok(Math.hypot(m.x - 54, m.y - 31) < 0.6, JSON.stringify(m));
  await bt('Desfazer').click();
  assert.equal((await r()).marcos[1].x, t.x);
  ok('arrastar um lugar é um passo só do desfazer');
  await clica(40, 30);
  await arrasta([40, 30], [40, 33]);
  assert.ok(Math.abs((await r()).linhas[0].pontos[1].y - 33) < 0.5);
  await nav('Apagar').click();
  await clica(20, 30);
  assert.equal((await r()).linhas.length, 1);
  ok('ponto da estrada arrastado e rio apagado');

  await nav('Ambiente').click();
  await bt('Aparência').click();
  await bt('Pergaminho').click();
  await bt('Luz e relevo').click();
  await bt('Entardecer').click();
  await foto('ambiente');
  await bt('Voltar ao normal').click();
  await nav('Grade').click();
  await bt('Quadrados').click();
  await bt('De cima').click();
  assert.equal((await r()).grade.tipo, 'quadrado');
  await nav('Exportar').click();
  await p.getByLabel('Tamanho do mapa').selectOption('2048');
  let [d] = await Promise.all([p.waitForEvent('download'), bt('PNG do mapa inteiro').click()]);
  const png = fs.readFileSync(await d.path());
  assert.equal(png.readUInt32BE(16), 2048);
  assert.equal(png.readUInt32BE(20), 2048);
  fs.writeFileSync(S + 'rg_mapa.png', png);
  ok('filtros, grade e PNG');

  const antes = await r(),
    pico = await est(() => terreno.h.reduce((a, b) => Math.max(a, b)));
  [d] = await Promise.all([p.waitForEvent('download'), bt('Salvar').click()]);
  assert.match(d.suggestedFilename(), /\.regiao\.json$/);
  const arq = await d.path();
  await bt('Menu do mapa').click();
  await bt('Exemplo').click();
  assert.equal((await r()).marcos.length, 12);
  await p
    .locator('input[accept=".json"]')
    .first()
    .setInputFiles({ name: 'r.json', mimeType: 'application/json', buffer: fs.readFileSync(arq) });
  await p.waitForFunction(() => usarRegiao.getState().r.marcos.length === 2);
  assert.deepEqual(await r(), JSON.parse(JSON.stringify(antes)));
  assert.ok(Math.abs((await est(() => terreno.h.reduce((a, b) => Math.max(a, b)))) - pico) < 0.2);
  ok(`arquivo salvo e reaberto igual (${Math.round(fs.statSync(arq).size / 1024)} KB)`);
  await p
    .locator('input[accept=".json"]')
    .first()
    .setInputFiles({
      name: 'x.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"andares":[]}'),
    });
  await p.getByText('Este arquivo é de uma construção').waitFor();
  ok('arquivo de construção é recusado com explicação');
  const casa = JSON.stringify({
    ...JSON.parse(fs.readFileSync('mapas/quarto-da-emma-completo.json', 'utf8')),
    nome: 'Quarto na torre',
  });
  await nav('Selecionar').click();
  const q = (await r()).marcos[1];
  await clica(q.x, q.y);
  await aside
    .locator('input[type="file"]')
    .setInputFiles({ name: 'c.json', mimeType: 'application/json', buffer: Buffer.from(casa) });
  await aside.getByText('Quarto na torre').waitFor();
  await foto('lugar');
  const [o] = await Promise.all([cx.waitForEvent('page'), bt('Abrir construção').click()]);
  vigia(o);
  await o.getByRole('dialog').waitFor({ timeout: 30000 });
  const nome = () => o.evaluate(() => usar.getState().p.nome),
    velho = await nome();
  assert.notEqual(velho, 'Quarto na torre');
  await o.getByRole('dialog').getByRole('button', { name: 'Abrir', exact: true }).click();
  await o.waitForFunction(() => usar.getState().p.nome === 'Quarto na torre', null, {
    timeout: 15000,
  });
  await o.getByRole('button', { name: 'Desfazer', exact: true }).click();
  assert.equal(await nome(), velho);
  await o.close();
  ok('construção do lugar abre no outro editor, com confirmação e volta');
  await p.waitForTimeout(900);
  await p.reload();
  await pronto();
  assert.equal((await r()).marcos[1].mapa.nome, 'Quarto na torre');
  assert.ok(Math.abs((await est(() => terreno.h.reduce((a, b) => Math.max(a, b)))) - pico) < 0.2);
  ok('recarregar a página mantém tudo');
  await p.setViewportSize({ width: 1000, height: 700 });
  await nav('Terreno').click();
  await foto('estreita');
  assert.equal(await est(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(erros, []);
  ok('sem erros no console');
} catch (e) {
  await foto('falha');
  console.error('FALHOU', e.message, erros.slice(0, 4));
  process.exitCode = 1;
} finally {
  await b.close();
}
