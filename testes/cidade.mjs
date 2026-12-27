// Editor de cidades: bairros, ruas, muralha, lugares, horário, movimento, arquivo e ligação com região e construções. Antes: npm run dev. Uso: node testes/cidade.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  cx = await b.newContext({ viewport: { width: 1400, height: 900 }, reducedMotion: 'reduce' }),
  p = await cx.newPage(),
  erros = [];
const vigia = (q) => {
  q.on('pageerror', (e) => erros.push('pagina: ' + e.message));
  q.on('console', (m) => {
    if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.text().slice(0, 600));
  });
  q.setDefaultTimeout(8000);
};
vigia(p);
const ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  nav = (n) =>
    p
      .getByRole('navigation', { name: 'Ferramentas' })
      .getByRole('button', { name: n, exact: true }),
  aside = p.locator('aside'),
  bandeja = p.locator('.bandeja'),
  r = () => est(() => JSON.parse(JSON.stringify(usarCidade.getState().r))),
  pronto = (q = p) =>
    q.waitForFunction(
      () =>
        window.usarCidade?.getState().carregando === '' &&
        motorCidade.obra &&
        motorCidade.quadros > 1 &&
        !motorCidade.erguendo,
      null,
      { timeout: 40000 },
    );
// espera a tela pedir as casas (140 ms) e o trabalho em segundo plano acabar
const ergue = async () => {
    await p.waitForTimeout(260);
    await pronto();
  },
  obra = () =>
    est(() => {
      const o = motorCidade.obra;
      return {
        casas: o.casas.length,
        vielas: o.vielas.length,
        portoes: o.portoes.length,
        pontes: o.pontes.length,
        torres: o.torres.length,
      };
    }),
  xy = (x, y) =>
    est(
      ([x, y]) => {
        const q = motorCidade.naTela({ x, y });
        return [q.x, q.y];
      },
      [x, y],
    ),
  clica = async (x, y) => p.mouse.click(...(await xy(x, y)));
const arrasta = async (...l) => {
    const q = [];
    for (const [x, y] of l) q.push(await xy(x, y));
    await p.mouse.move(...q[0]);
    await p.mouse.down();
    for (const z of q.slice(1)) await p.mouse.move(...z, { steps: 8 });
    await p.mouse.up();
  },
  foto = (n) => p.screenshot({ path: `${S}cd_${n}.png` }),
  hora = (h) =>
    est((h) => {
      const s = usarCidade.getState();
      s.por({ r: { ...s.r, hora: h } });
    }, h);
try {
  await p.goto('http://localhost:5180/cidade.html', {
    waitUntil: 'domcontentloaded',
    timeout: 25000,
  });
  await pronto();
  await ergue();
  let o = await obra();
  assert.ok(o.casas > 1000 && o.portoes > 2 && o.torres > 8, JSON.stringify(o));
  ok('abre com o exemplo erguido');
  await p.keyboard.press('x');
  assert.equal(await est(() => usarCidade.getState().f), 'apagar');
  await p.keyboard.press('s');
  assert.equal(await est(() => usarCidade.getState().f), 'selecionar');
  await bt('Menu do mapa').click();
  assert.ok(
    await bt('Sortear cidade').evaluate((e) => {
      const s = getComputedStyle(e);
      return s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== s.color;
    }),
  );
  await foto('menu');
  await bt('Menu do mapa').click();
  ok('S seleciona, X apaga, e o botão de sortear aparece');
  for (const planta of [true, false]) {
    await bt(planta ? 'De cima' : 'Inclinada').click();
    const e = await est(() => {
      let m = 0;
      for (let i = 0; i < 40; i++) {
        const x = 300 + (i % 8) * 70,
          y = 500 + Math.floor(i / 8) * 60,
          t = motorCidade.naTela({ x, y }),
          q = motorCidade.tocar(t.x, t.y);
        m = Math.max(m, q ? Math.hypot(q.x - x, q.y - y) : 999);
      }
      return m;
    });
    assert.ok(e < 4, `erro ${e}`);
  }
  ok('o clique acerta o ponto do mapa nas duas vistas');
  await nav('Horário').click();
  const conta = async (n) => {
      await bt(n).click();
      return est(() => motorCidade.nGente);
    },
    g = [await conta('Madrugada'), await conta('Manhã'), await conta('Noite')];
  assert.ok(g[0] < g[2] && g[2] < g[1] && g[0] > 0, String(g));
  await bt('Mapa de movimento').click();
  await foto('movimento');
  assert.equal(await est(() => motorCidade.u.uCalor.value), 1);
  await bt('Mapa de movimento').click();
  const h0 = (await r()).hora;
  await bt('Passar o dia').click();
  await p.waitForTimeout(700);
  await bt('Parar o relógio').click();
  assert.ok((await r()).hora > h0 + 0.2);
  ok('a gente na rua muda com a hora, e o relógio anda');

  await bt('Menu do mapa').click();
  await bt('Vila: 600 m').click();
  await bt('Começar vazia').click();
  await p.waitForFunction(() => usarCidade.getState().r.lado === 600);
  await ergue();
  assert.equal((await obra()).casas, 0);
  await bt('De cima').click();
  await est(() => motorCidade.enquadrar());
  await nav('Bairros').click();
  await bandeja.getByRole('button', { name: 'Moradias', exact: true }).click();
  await arrasta([250, 220], [350, 220], [350, 320], [250, 320]);
  await ergue();
  o = await obra();
  assert.ok(o.casas > 60 && o.vielas > 2, JSON.stringify(o));
  await bt('Desfazer').click();
  await ergue();
  assert.equal((await obra()).casas, 0);
  await bt('Refazer').click();
  await ergue();
  assert.equal((await obra()).casas, o.casas);
  ok('pintar um bairro ergue casas e vielas; desfazer e refazer');
  await nav('Ruas').click();
  await clica(120, 270);
  await clica(300, 270);
  await clica(480, 270);
  await p.keyboard.press('Enter');
  await bandeja.getByRole('button', { name: 'Muralha', exact: true }).click();
  await clica(180, 120);
  await clica(180, 360);
  await p.keyboard.press('Enter');
  await bandeja.getByRole('button', { name: 'Rio', exact: true }).click();
  await clica(440, 60);
  await p.mouse.dblclick(...(await xy(440, 370)));
  await ergue();
  o = await obra();
  assert.equal((await r()).vias.length, 3);
  assert.equal(o.portoes, 1);
  assert.equal(o.pontes, 1);
  await foto('vila');
  {
    const z = await est(() => {
      const q = motorCidade.obra.pontes[0];
      return [
        q.z[0] - chao.em(q.a.x, q.a.y),
        q.z.at(-1) - chao.em(q.b.x, q.b.y),
        Math.max(...q.z.map((v, i) => (i ? Math.abs(v - q.z[i - 1]) : 0))),
      ];
    });
    assert.ok(z[0] < 0.8 && z[1] < 0.8 && z[2] < 0.8, String(z));
  }
  ok('rua, muralha com portão e rio com ponte nivelada com as margens');
  await nav('Apagar').click();
  const casa = await est(() => {
    const c = motorCidade.obra.casas.find((c) => Math.abs(c.y - 270) > 25);
    return [c.x, c.y];
  });
  await clica(...casa);
  await ergue();
  assert.equal(await est(([x, y]) => motorCidade.casaEm({ x, y }), casa), null);
  ok('uma casa apagada não volta');
  await nav('Ruas').click();
  const nv = (await obra()).vielas;
  await bt('Fixar vielas automáticas').click();
  await ergue();
  assert.equal((await r()).vias.length, 3 + nv);
  await bt('Desfazer').click();
  await ergue();
  ok('vielas automáticas viram ruas editáveis');

  await nav('Lugares').click();
  await bandeja.getByRole('button', { name: 'Taverna', exact: true }).click();
  await clica(330, 262);
  await p.getByLabel('Nome do lugar').fill('O Grifo');
  for (const t of [
    'castelo',
    'palacio',
    'quartel',
    'mercado',
    'guilda',
    'ferreiro',
    'casa',
    'arena',
    'doca',
    'moinho',
    'fonte',
    'templo',
    'biblioteca',
    'torre',
    'cemiterio',
    'area',
    'taverna',
  ])
    await aside.getByLabel('Tipo').selectOption(t);
  assert.equal((await r()).marcos[0].tipo, 'taverna');
  await hora(22);
  await aside.getByLabel('Anotação da noite').fill('Patrulha da guarda');
  await aside.locator('.agora').getByText('22h: lotado').waitFor();
  await aside.locator('.agora').getByText('Patrulha da guarda').waitFor();
  await aside.getByLabel('Noite', { exact: true }).fill('0.1');
  await aside.getByText('22h: quase vazio').waitFor();
  await bt('Voltar ao movimento comum').click();
  await aside.getByText('22h: lotado').waitFor();
  await foto('taverna');
  ok('lugar com movimento e anotação por período');
  await nav('Selecionar').click();
  const m0 = (await r()).marcos[0];
  await arrasta([m0.x, m0.y], [m0.x + 40, m0.y - 60]);
  const m1 = (await r()).marcos[0];
  assert.ok(Math.hypot(m1.x - m0.x - 40, m1.y - m0.y + 60) < 3);
  await p.keyboard.press('Escape');
  const casa2 = await est(() => {
    const c = motorCidade.obra.casas.find((c) => c.y > 300);
    return [c.x, c.y];
  });
  await clica(...casa2);
  await p.getByLabel('Nome do bairro').fill('Vila Nova');
  await aside.getByLabel('Tipo').selectOption('comercial');
  await ergue();
  assert.ok(await est(() => motorCidade.obra.casas.every((c) => c.tipo === 'comercial')));
  ok('arrastar lugar, selecionar e trocar o tipo do bairro');
  await nav('Régua').click();
  await clica(100, 90);
  await clica(400, 90);
  await p.mouse.move(...(await xy(400, 90)));
  await p.waitForTimeout(80);
  assert.match(
    await est(() => motorCidade.extras.tracado.rotulo),
    /^(299|300|301) m · 4 minutos a pé$/,
  );
  ok('régua mede distância e tempo a pé');
  await nav('Terreno').click();
  const alt = await est(() => chao.em(120, 120));
  await arrasta([118, 118], [122, 122]);
  assert.ok((await est(() => chao.em(120, 120))) > alt + 0.3);
  await bandeja.getByRole('button', { name: 'Mata', exact: true }).click();
  await arrasta([500, 110], [530, 130]);
  assert.ok((await est(() => chao.mata(515, 120))) > 0.5);
  ok('relevo e mata');

  await nav('Ambiente').click();
  await bt('Cores').click();
  await bt('Lava').click();
  assert.equal(await est(() => motorCidade.u.uBrilho.value), 1);
  await foto('lava');
  await bt('Água: voltar à cor natural').click();
  assert.equal((await r()).cores.agua, undefined);
  await p.getByLabel('Cor: grama').fill('#aa3355');
  assert.equal((await r()).cores.grama, '#aa3355');
  assert.ok(
    await est(() => motorCidade.u.uTom.value[0].w === 1 && motorCidade.u.uTom.value[4].w === 0),
  );
  await bt('Natural').click();
  assert.equal((await r()).cores, undefined);
  await bt('Pântano').click();
  ok('cores prontas, cor própria e água que brilha');
  await bt('Aparência').click();
  await bt('Quadrados').click();
  await bt('Pergaminho').click();
  await nav('Exportar').click();
  await p.getByLabel('Tamanho do mapa').selectOption('2048');
  const baixas = [];
  const pega = (d) => baixas.push(d);
  p.on('download', pega);
  await bt('Um PNG por período').click();
  await p.waitForFunction(() => usarCidade.getState().aviso === '', null, { timeout: 25000 });
  await p.waitForTimeout(300);
  p.off('download', pega);
  assert.equal(new Set(baixas.map((d) => d.suggestedFilename())).size, 4);
  const png = fs.readFileSync(await baixas[3].path());
  assert.equal(png.readUInt32BE(16), 2048);
  fs.writeFileSync(S + 'cd_mapa.png', png);
  assert.equal((await r()).hora, 22);
  ok('quatro PNGs, um por período');
  const antes = await r();
  let [d] = await Promise.all([p.waitForEvent('download'), bt('Salvar').click()]);
  assert.match(d.suggestedFilename(), /\.cidade\.json$/);
  const arq = fs.readFileSync(await d.path());
  await bt('Menu do mapa').click();
  await bt('Exemplo').click();
  await p.waitForFunction(() => usarCidade.getState().r.lado === 1200);
  const abre = (n, t) =>
    p
      .locator('input[accept=".json"]')
      .first()
      .setInputFiles({ name: n, mimeType: 'application/json', buffer: Buffer.from(t) });
  await abre('c.json', arq);
  await p.waitForFunction(() => usarCidade.getState().r.lado === 600);
  assert.deepEqual(await r(), antes);
  await abre('x.json', '{"tipo":"regiao"}');
  await p.getByText('Este arquivo é de uma região').waitFor();
  ok('salvar, abrir e recusar outros mapas');
  await p.waitForTimeout(1000);
  await p.reload();
  await pronto();
  assert.deepEqual(await r(), antes);
  ok('recarregar a página mantém tudo');

  const q = await cx.newPage();
  vigia(q);
  await q.goto('http://localhost:5180/regiao.html', { waitUntil: 'domcontentloaded' });
  await q.waitForFunction(
    () => window.usarRegiao?.getState().carregando === '' && motorRegiao.quadros > 1,
    null,
    { timeout: 30000 },
  );
  const nome = await q.evaluate(() => {
    const s = usarRegiao.getState(),
      m = s.r.marcos.find((m) => m.tipo === 'porto' || m.tipo === 'cidade');
    s.por({ sel: { tipo: 'marco', id: m.id } });
    return m.nome;
  });
  await q.getByRole('button', { name: 'Criar cidade daqui', exact: true }).click();
  const abrir = q.getByRole('button', { name: 'Abrir cidade', exact: true });
  await abrir.waitFor({ timeout: 15000 });
  await q.screenshot({ path: S + 'cd_regiao.png' });
  const [z] = await Promise.all([cx.waitForEvent('page'), abrir.click()]);
  vigia(z);
  await z
    .getByRole('dialog')
    .getByRole('button', { name: 'Abrir', exact: true })
    .click({ timeout: 30000 });
  await z.waitForFunction((n) => usarCidade.getState().r.nome === n, nome, { timeout: 15000 });
  await z.waitForTimeout(300);
  await pronto(z);
  assert.ok((await z.evaluate(() => motorCidade.obra.casas.length)) > 200);
  await z.screenshot({ path: S + 'cd_criada.png' });
  await z.close();
  await q.close();
  ok('cidade criada de um lugar da região abre no editor');
  await p.bringToFront();
  await p.setViewportSize({ width: 1000, height: 700 });
  await nav('Bairros').click();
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
