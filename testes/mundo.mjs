// Editor de mundo: pincéis, países, linhas, nomes, régua, desfazer, arquivo e ligação com regiões. Antes: npm run dev. Uso: node testes/mundo.mjs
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
    if (m.type() === 'error' || /THREE|WebGL|GL_/.test(m.text())) erros.push(m.text());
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
  ban = p.locator('.bandeja'),
  op = (n) => ban.getByRole('button', { name: n, exact: true }),
  r = () => est(() => usarMundo.getState().r),
  pronto = () =>
    p.waitForFunction(
      () => window.usarMundo?.getState().carregando === '' && motorMundo.quadros > 1,
      null,
      { timeout: 30000 },
    );
const xy = (x, y) =>
    est(
      ([x, y]) => {
        const q = motorMundo.naTela({ x, y });
        return [q.x, q.y];
      },
      [x, y],
    ),
  clica = async (x, y) => p.mouse.click(...(await xy(x, y))),
  arrasta = async (...l) => {
    const q = [];
    for (const [x, y] of l) q.push(await xy(x, y));
    await p.mouse.move(...q[0]);
    await p.mouse.down();
    for (const z of q.slice(1)) await p.mouse.move(...z, { steps: 10 });
    await p.mouse.up();
  },
  foto = (n) => p.screenshot({ path: `${S}mu_${n}.png` });
const terra = (x, y) => est(([x, y]) => papel.terra(x, y), [x, y]),
  camada = (c, x, y) => est(([c, x, y]) => papel.camada(c, x, y), [c, x, y]),
  pais = (x, y) => est(([x, y]) => papel.pais(x, y), [x, y]),
  n = (q) => est((q) => motorMundo.simbolos.filter((s) => s.n === q).length, q);
try {
  await p.goto('http://localhost:5180/mundo.html', {
    waitUntil: 'domcontentloaded',
    timeout: 25000,
  });
  await pronto();
  const ini = await r();
  assert.equal(ini.paises.length, 8);
  assert.ok(ini.marcos.length > 15);
  assert.ok((await n('montanha')) > 40);
  ok('abre com um mundo de exemplo');
  await bt('Menu do mapa').click();
  await bt('Arquipélago').click();
  await bt('Sortear mundo').click();
  await p.waitForFunction((v) => usarMundo.getState().r.nome !== v, ini.nome);
  await bt('Desfazer').click();
  assert.equal((await r()).nome, ini.nome);
  await bt('Menu do mapa').click();
  await bt('Papel vazio').click();
  assert.equal((await r()).marcos.length, 0);
  assert.equal(await terra(700, 400), false);
  ok('sortear, desfazer e começar do zero');

  await nav('Terra').click();
  await p.keyboard.press(']');
  await p.keyboard.press(']');
  await arrasta([350, 250], [600, 260], [600, 400], [380, 420]);
  await arrasta([380, 335], [600, 335]);
  await arrasta([1000, 250], [1150, 330]);
  assert.ok(await terra(600, 300));
  assert.ok(!(await terra(820, 300)));
  await bt('Desfazer').click();
  assert.ok(!(await terra(1080, 290)));
  await bt('Refazer').click();
  assert.ok(await terra(1080, 290));
  ok('continentes com o mouse, desfazer e refazer');
  await op('Montanhas').click();
  await arrasta([380, 240], [560, 250]);
  assert.ok((await n('montanha')) > 8);
  await nav('Climas').click();
  await arrasta([420, 400], [560, 400]);
  const arv = (await n('arvore')) + (await n('pinho'));
  assert.ok(arv > 40, `arvores ${arv}`);
  await op('Deserto').click();
  await arrasta([1050, 300], [1100, 310]);
  assert.ok((await camada('deserto', 1075, 305)) > 0.5);
  ok('montanhas, floresta e deserto');
  await nav('Países').click();
  await bt('Novo país').click();
  await p.getByLabel('Nome do país').fill('Valdor');
  await bt('Preencher área').click();
  await clica(600, 330);
  assert.equal(await pais(600, 330), 1);
  assert.equal(await pais(1080, 290), 0);
  await bt('Novo país').click();
  await bt('Pintar território').click();
  await arrasta([600, 260], [610, 400]);
  assert.equal(await pais(605, 330), 2);
  assert.equal(await pais(400, 330), 1);
  await foto('paises');
  await ban.getByRole('button', { name: 'Valdor', exact: true }).click();
  await bt('Escrever nome no mapa').click();
  let m = (await r()).marcos[0];
  assert.equal(m.nome, 'Valdor');
  assert.equal(await pais(m.x, m.y), 1);
  ok('países: preencher, pintar por cima e escrever o nome no território');
  await nav('Países').click();
  await ban.getByRole('button', { name: (await r()).paises[1].nome, exact: true }).click();
  await bt('Remover país').click();
  assert.equal(await pais(605, 330), 0);
  assert.equal((await r()).paises.length, 1);
  await bt('Desfazer').click();
  assert.equal(await pais(605, 330), 2);
  assert.equal((await r()).paises.length, 2);
  ok('remover país é um passo só do desfazer');

  await nav('Lugares').click();
  await op('Capital').click();
  await clica(400, 330);
  await op('Porto').click();
  await clica(1010, 260);
  await p.getByLabel('Nome do lugar').fill('Porto Longe');
  assert.equal((await r()).marcos.at(-1).nome, 'Porto Longe');
  await op('Título').click();
  await clica(800, 120);
  assert.equal((await r()).marcos.at(-1).tipo, 'titulo');
  for (const [t, x, y] of [
    ['Rosa dos ventos', 200, 160],
    ['Navio', 820, 300],
    ['Serpente', 820, 420],
    ['Fortaleza', 500, 300],
    ['Ruína', 460, 370],
    ['Maravilha', 1100, 340],
  ]) {
    await nav('Lugares').click();
    if (!(await ban.count())) await nav('Lugares').click();
    await op(t).click();
    await clica(x, y);
  }
  assert.equal((await r()).marcos.length, 10);
  ok('cidades, título e enfeites');
  await nav('Rios e vias').click();
  await op('Estrada').click();
  await clica(404, 334);
  await clica(480, 340);
  await clica(503, 302);
  await p.keyboard.press('Enter');
  let l = (await r()).linhas[0];
  assert.deepEqual(
    [l.pontos[0].x, l.pontos[2].x],
    (await r()).marcos.filter((q) => ['capital', 'fortaleza'].includes(q.tipo)).map((q) => q.x),
  );
  await aside.getByText(/km · .* por terra/).waitFor();
  await op('Rota marítima').click();
  await clica(1010, 260);
  await clica(830, 230);
  await p.mouse.dblclick(...(await xy(700, 250)));
  assert.equal((await r()).linhas.length, 2);
  await aside.getByText(/por mar/).waitFor();
  await op('Rio').click();
  await clica(470, 260);
  await clica(440, 330);
  await clica(440, 480);
  await p.keyboard.press('Enter');
  await op('Muralha').click();
  await clica(1050, 220);
  await clica(1060, 380);
  await p.keyboard.press('Enter');
  assert.equal((await r()).linhas.length, 4);
  ok('estrada encosta nas cidades; rota, rio e muralha');
  await nav('Régua').click();
  await clica(400, 300);
  await clica(650, 300);
  await p.mouse.move(...(await xy(650, 300)));
  await p.waitForTimeout(80);
  assert.match(
    await est(() => motorMundo.extras.tracado.rotulo),
    /^3\.3[34]\d km · 111 dias por terra · 22 dias por mar$/,
  );
  await foto('regua');
  await nav('Selecionar').click();
  await arrasta([820, 300], [860, 330]);
  m = (await r()).marcos.find((q) => q.tipo === 'navio');
  assert.ok(Math.hypot(m.x - 860, m.y - 330) < 3);
  await bt('Desfazer').click();
  assert.ok(Math.hypot((await r()).marcos.find((q) => q.tipo === 'navio').x - 820) < 2);
  ok('régua e arrastar');
  await clica(480, 340);
  await arrasta([480, 340], [470, 355]);
  assert.ok(Math.abs((await r()).linhas[0].pontos[1].y - 355) < 3);
  await nav('Apagar').click();
  await clica(1055, 300);
  assert.equal((await r()).linhas.length, 3);
  ok('ponto da estrada arrastado e muralha apagada');

  await nav('Aparência').click();
  for (const e of ['Só tinta', 'Atlas colorido']) await bt(e).click();
  assert.equal((await r()).estilo, 'atlas');
  await nav('Medidas').click();
  await op('Hexágonos').click();
  await foto('hex');
  await nav('Exportar').click();
  await p.getByLabel('Tamanho', { exact: true }).selectOption('2048');
  let [d] = await Promise.all([p.waitForEvent('download'), bt('Baixar PNG').click()]);
  const png = fs.readFileSync(await d.path());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2048, 1365]);
  fs.writeFileSync(S + 'mu_mapa.png', png);
  ok('estilos, grade e PNG');
  const antes = await r(),
    t0 = await est(() => papel.t.reduce((a, b) => a + b));
  [d] = await Promise.all([p.waitForEvent('download'), bt('Salvar').click()]);
  const arq = await d.path();
  await bt('Menu do mapa').click();
  await bt('Papel vazio').click();
  const entrada = p.locator('input[accept=".json"]').first();
  await entrada.setInputFiles({
    name: 'm.json',
    mimeType: 'application/json',
    buffer: fs.readFileSync(arq),
  });
  await p.waitForFunction(() => usarMundo.getState().r.marcos.length > 0);
  assert.deepEqual(await r(), antes);
  assert.equal(await est(() => papel.t.reduce((a, b) => a + b)), t0);
  await entrada.setInputFiles({
    name: 'x.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"tipo":"regiao"}'),
  });
  await p.getByText('Este arquivo é de uma região').waitFor();
  ok(`arquivo salvo e reaberto igual (${Math.round(fs.statSync(arq).size / 1024)} KB)`);

  const g = await cx.newPage();
  vigia(g);
  await g.goto('http://localhost:5180/regiao.html');
  await g.waitForFunction(() => window.usarRegiao?.getState().carregando === '', null, {
    timeout: 30000,
  });
  await g.evaluate(() =>
    usarRegiao.getState().mudar((r) => ({ ...r, nome: 'Arredores da capital' })),
  );
  await g.waitForTimeout(1300);
  await nav('Selecionar').click();
  await clica(400, 330);
  await bt('Usar a do editor').click();
  await aside.getByText('Arredores da capital').waitFor();
  await foto('lugar');
  await g.evaluate(() =>
    usarRegiao.getState().mudar((r) => ({ ...r, nome: 'Outra região', marcos: [] })),
  );
  await g.waitForTimeout(1300);
  await g.close();
  const [o] = await Promise.all([cx.waitForEvent('page'), bt('Abrir região').click()]);
  vigia(o);
  await o.getByRole('dialog').waitFor({ timeout: 30000 });
  assert.equal(await o.evaluate(() => usarRegiao.getState().r.nome), 'Outra região');
  await o.getByRole('dialog').getByRole('button', { name: 'Abrir', exact: true }).click();
  await o.waitForFunction(() => usarRegiao.getState().r.nome === 'Arredores da capital');
  assert.equal(await o.evaluate(() => usarRegiao.getState().r.marcos.length), 12);
  await o.getByRole('button', { name: 'Desfazer', exact: true }).click();
  assert.equal(await o.evaluate(() => usarRegiao.getState().r.nome), 'Outra região');
  await o.close();
  ok('região ligada a um lugar abre no outro editor, com confirmação e volta');
  await nav('Lugares').click();
  await op('Região').click();
  await clica(530, 330);
  m = (await r()).marcos.at(-1);
  assert.equal(m.tipo, 'regiao');
  await p.getByLabel('Nome do lugar').fill('Vale do Meio');
  await p.getByLabel('Tamanho do pedaço').selectOption('1250');
  await bt('Criar região daqui').click();
  await bt('Abrir região').waitFor();
  await foto('recorte');
  const [v] = await Promise.all([cx.waitForEvent('page'), bt('Abrir região').click()]);
  vigia(v);
  await v
    .getByRole('dialog')
    .getByRole('button', { name: 'Abrir', exact: true })
    .click({ timeout: 30000 });
  await v.waitForFunction(() => usarRegiao.getState().r.nome === 'Vale do Meio');
  const w = await v.evaluate(() => usarRegiao.getState().r);
  assert.equal(w.lado, 1250);
  assert.ok(w.linhas.some((l) => l.tipo === 'estrada'));
  assert.ok(w.marcos.some((q) => q.tipo === 'castelo'));
  await v.waitForTimeout(500);
  await v.screenshot({ path: S + 'mu_nascida.png' });
  await v.close();
  await bt('Remover').click();
  await bt('Desfazer').click();
  assert.equal((await r()).marcos.at(-1).mapa.nome, 'Vale do Meio');
  await bt('Desfazer').click();
  assert.equal((await r()).marcos.at(-1).mapa, undefined);
  while ((await r()).marcos.at(-1).tipo === 'regiao') await bt('Desfazer').click();
  ok('região criada de um pedaço do mundo');
  await bt('Ver como globo').click();
  await p.mouse.move(700, 400);
  await p.mouse.down();
  await p.mouse.move(500, 460, { steps: 4 });
  await p.mouse.up();
  const gi = await est(() => motorMundo.g.lon);
  assert.notEqual(gi, 0);
  await foto('globo');
  await nav('Exportar').click();
  [d] = await Promise.all([p.waitForEvent('download'), bt('Baixar PNG').click()]);
  const gp = fs.readFileSync(await d.path());
  assert.deepEqual([gp.readUInt32BE(16), gp.readUInt32BE(20)], [2048, 2048]);
  fs.writeFileSync(S + 'mu_globo_foto.png', gp);
  await nav('Selecionar').click();
  assert.equal(await est(() => usarMundo.getState().globo), true);
  const alvo = await est(() => {
      const q = motorMundo.tocar(620, 380);
      return [q.x, q.y];
    }),
    meio = async () =>
      est(() => {
        const q = motorMundo.tocar(motorMundo.larg / 2, motorMundo.altu / 2, true);
        return [q.x, q.y];
      });
  await p.mouse.dblclick(620, 380);
  assert.equal(await est(() => usarMundo.getState().globo), false);
  (await meio()).forEach((q, i) => assert.ok(Math.abs(q - alvo[i]) < 2));
  await p.keyboard.press('g');
  assert.equal(await est(() => motorMundo.globo), true);
  await nav('Terra').click();
  assert.equal(await est(() => motorMundo.globo), false);
  await nav('Selecionar').click();
  await bt('Enquadrar').click();
  ok('globo: girar, exportar e voltar ao plano');
  await p.waitForTimeout(900);
  await p.reload();
  await pronto();
  assert.equal(
    (await r()).marcos.find((q) => q.tipo === 'capital').mapa.nome,
    'Arredores da capital',
  );
  assert.equal(await est(() => papel.t.reduce((a, b) => a + b)), t0);
  ok('recarregar a página mantém tudo');
  await p.setViewportSize({ width: 1000, height: 700 });
  await nav('Países').click();
  await p.waitForTimeout(200);
  await foto('estreita');
  assert.equal(await est(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(erros, []);
  ok('sem erros no console');
} catch (e) {
  await foto('falha');
  console.error('FALHOU', e.message, e.stack?.match(/mundo\.mjs:\d+:\d+/)?.[0], erros.slice(0, 4));
  process.exitCode = 1;
} finally {
  await b.close();
}
