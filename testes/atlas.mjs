// Editor de mundo, segunda parte: decalque e traçado, formato do papel, peças soltas, serras, nomes, climas novos, estilos e escala. Antes: npm run dev. Uso: node testes/atlas.mjs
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
  foto = (n) => p.screenshot({ path: `${S}at_${n}.png` });
const camada = (c, x, y) => est(([c, x, y]) => papel.camada(c, x, y), [c, x, y]),
  pintado = (x, y) =>
    est(([x, y]) => [...papel.d.slice(papel.i(x, y) * 4, papel.i(x, y) * 4 + 4)], [x, y]),
  n = (q) => est((q) => motorMundo.simbolos.filter((s) => s.n === q).length, q),
  barra = (nome, v) =>
    p.getByLabel(nome, { exact: true }).evaluate((e, v) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, String(v));
      e.dispatchEvent(new Event('input', { bubbles: true }));
    }, v),
  altura = () => est(() => papel.t.length / 1200);
try {
  await p.goto('http://localhost:5180/mundo.html', {
    waitUntil: 'domcontentloaded',
    timeout: 25000,
  });
  await pronto();
  await bt('Menu do mapa').click();
  await bt('Papel vazio').click();
  // um mapa 4:3 de mentira: mar azul, ilha verde com deserto, neve e um nome escrito
  const img = await est(() => {
    const k = Object.assign(document.createElement('canvas'), { width: 1000, height: 750 }),
      c = k.getContext('2d');
    c.fillStyle = '#28505f';
    c.fillRect(0, 0, 1000, 750);
    for (const [cor, x, y, r] of [
      ['#9aa052', 400, 380, 260],
      ['#d9a850', 500, 460, 90],
      ['#fafcfd', 330, 220, 70],
      ['#c0562b', 270, 420, 60],
    ]) {
      c.fillStyle = cor;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
    c.fillStyle = '#15120f';
    c.font = 'bold 40px Georgia';
    c.fillText('NOME', 380, 340);
    return k.toDataURL('image/png').split(',')[1];
  });
  await nav('Decalque').click();
  await p.getByLabel('Imagem de fundo').setInputFiles({
    name: 'm.png',
    mimeType: 'image/png',
    buffer: Buffer.from(img, 'base64'),
  });
  await p.getByLabel('Mostrar a imagem').waitFor();
  assert.equal(await altura(), 900);
  let f = (await r()).fundo;
  assert.deepEqual([Math.round(f.w), f.x, f.y], [1500, 0, 0]);
  await foto('decalque');
  ok('imagem 4:3 por baixo; o papel vazio toma a forma dela');
  await bt('Traçar costa e climas da imagem').click();
  const cor6 = ban.getByRole('group', { name: 'Climas' }).locator('select');
  await cor6.first().waitFor();
  const escolhas = await cor6.evaluateAll((l) => l.map((e) => e.value));
  assert.ok(escolhas.includes('neve') && escolhas.includes('deserto'));
  const laranja = await est(async () => {
    const l = [...document.querySelectorAll('.bandeja [aria-label="Climas"] select')],
      cor = (e) => e.closest('label').querySelector('i').style.background.match(/\d+/g).map(Number);
    return l.findIndex((e) => Math.hypot(...cor(e).map((v, i) => v - [192, 86, 43][i])) < 30);
  });
  assert.ok(laranja >= 0);
  await cor6.nth(laranja).selectOption('cor');
  await bt('Traçar').click();
  await p.waitForFunction(() => papel.terra(600, 700));
  assert.equal(await est(() => papel.terra(1300, 200)), false);
  assert.ok(await est(() => papel.terra(630, 490)), 'as letras viram terra');
  assert.ok((await camada('deserto', 750, 690)) > 0.8);
  assert.ok((await camada('neve', 495, 330)) > 0.8);
  const [vr, vg, , va] = await pintado(405, 630);
  assert.ok(vr > 150 && vg < 120 && va > 200, 'cor própria');
  await foto('tracado');
  await bt('Desfazer').click();
  assert.equal(await est(() => papel.terra(600, 700)), false);
  await bt('Refazer').click();
  ok('traçado automático: costa, climas, cor própria e letras ignoradas; desfaz');

  await nav('Lugares').click();
  await op('Vila').click();
  await clica(600, 700);
  await nav('Medidas').click();
  const y0 = (await r()).marcos[0].y;
  await op('3:2').click();
  assert.equal(await altura(), 800);
  assert.ok(Math.abs((await r()).marcos[0].y - (y0 - 62.5)) < 1);
  assert.ok(await est(() => papel.terra(600, 637)));
  await bt('Desfazer').click();
  assert.equal(await altura(), 900);
  assert.ok(await est(() => papel.terra(600, 700)));
  await nav('Exportar').click();
  await p.getByLabel('Tamanho', { exact: true }).selectOption('2048');
  let [d] = await Promise.all([p.waitForEvent('download'), bt('Baixar PNG').click()]);
  const png = fs.readFileSync(await d.path());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [2048, 1536]);
  fs.writeFileSync(S + 'at_mapa.png', png);
  ok('formato do papel: muda, leva os lugares junto, desfaz e sai no PNG');

  await nav('Decalque').click();
  await p.getByLabel('Mostrar a imagem').click();
  await nav('Lugares').click();
  await op('Montanha').click();
  await barra('Tamanho ao colocar', 2);
  for (const x of [520, 550, 580]) await clica(x, 560);
  await op('Vulcão').click();
  await clica(420, 640);
  await barra('Tamanho ao colocar', 1);
  await op('Pinheiro').click();
  for (const x of [640, 650, 660]) await clica(x, 420);
  const soltas = (await r()).marcos.filter((q) => q.tipo !== 'vila');
  assert.deepEqual(
    soltas.map((q) => [q.tipo, q.tamanho, q.nome]),
    [...Array(3).fill(['montanha', 2, '']), ['vulcao', 2, ''], ...Array(3).fill(['pinho', 1, ''])],
  );
  await nav('Selecionar').click();
  await clica(420, 640);
  await aside.getByText('Vulcão').waitFor();
  assert.equal(await aside.getByLabel('Nome do lugar').count(), 0);
  await barra('Tamanho', 3);
  await p.keyboard.press('Escape');
  assert.equal((await r()).marcos.find((q) => q.tipo === 'vulcao').tamanho, 3);
  ok('montanhas, vulcão e árvores uma a uma, com o tamanho escolhido');
  const m0 = await n('montanha');
  await nav('Rios e vias').click();
  await op('Serra').click();
  await clica(760, 380);
  await clica(860, 500);
  await clica(850, 640);
  await p.keyboard.press('Enter');
  assert.ok((await n('montanha')) - m0 >= 10, 'picos na serra');
  const picos = await n('montanha');
  await barra('Largura', 2);
  await p.waitForFunction(
    (v) => motorMundo.simbolos.filter((s) => s.n === 'montanha').length < v,
    picos,
  );
  await nav('Selecionar').click();
  await clica(860, 500);
  await aside.getByText('Serra', { exact: true }).waitFor();
  ok('serra em linha');

  await nav('Climas').click();
  for (const [t, c, x] of [
    ['Devastada', 'devastada', 640],
    ['Vulcânica', 'vulcanica', 820],
  ]) {
    await op(t).click();
    await arrasta([x, 330], [x + 60, 340]);
    assert.ok((await camada(c, x + 30, 335)) > 0.5, t);
  }
  assert.ok((await n('galho')) > 0);
  await op('Cor própria').click();
  await p.getByLabel('Cor da terra').fill('#7a4fa0');
  await arrasta([700, 280], [720, 290]);
  assert.ok((await pintado(710, 285))[3] > 180);
  await op('Tirar cor').click();
  await arrasta([700, 280], [720, 290]);
  assert.ok((await pintado(710, 285))[3] < 60);
  await op('Vulcânica').click();
  await nav('Terra').click();
  await op('Montanhas').click();
  await arrasta([810, 330], [890, 345]);
  assert.ok((await n('escura')) + (await n('vulcao')) > 0);
  ok('terra devastada, vulcânica e cor própria');

  await nav('Lugares').click();
  await op('Cidade').click();
  await clica(640, 700);
  await p.getByLabel('Nome do lugar').fill('Pedra\nNegra');
  await p.getByLabel('Estilo do lugar').selectOption('vulcanica');
  await bt('Outro desenho').click();
  await p.getByLabel('Cor do nome', { exact: true }).fill('#ffe9a0');
  await barra('Transparência', 0.3);
  await barra('Tamanho', 4);
  let c = (await r()).marcos.at(-1);
  assert.deepEqual(
    [c.nome, c.tema, c.v, c.cor, c.opac, c.tamanho],
    ['Pedra\nNegra', 'vulcanica', 1, '#ffe9a0', 0.7, 4],
  );
  const alto = await est((id) => {
    const q = motorMundo.caixas.find((k) => k.id === id);
    return (q.y1 - q.y0) / (q.x1 - q.x0);
  }, c.id);
  assert.ok(alto > 0.5, `nome em duas linhas: ${alto}`);
  ok('nome com cor, transparência e duas linhas; cidade com estilo, desenho e tamanho');

  await nav('Selecionar').click();
  const x0 = 60,
    yr = 1125 - 42;
  await arrasta([x0, yr], [1000, 300]);
  let g = (await r()).regua;
  assert.ok(Math.abs(g.x - 984) < 4 && Math.abs(g.y - 298) < 6, JSON.stringify(g));
  await bt('Desfazer').click();
  assert.equal((await r()).regua, undefined);
  await bt('Refazer').click();
  ok('barra de escala arrastada');
  await nav('Aparência').click();
  for (const [e, id] of [
    ['Pergaminho', 'pergaminho'],
    ['Só tinta', 'tinta'],
    ['Atlas colorido', 'atlas'],
    ['Pintado', 'pintado'],
  ]) {
    await bt(e).click();
    await p.waitForTimeout(150);
    await foto(id);
  }
  assert.equal((await r()).estilo, 'pintado');
  ok('estilo pintado');

  const antes = await r(),
    soma = () =>
      est(() => ['t', 'a', 'b', 'c', 'd'].map((k) => papel[k].reduce((a, b) => a + b, 0))),
    s0 = await soma();
  [d] = await Promise.all([p.waitForEvent('download'), bt('Salvar').click()]);
  const arq = fs.readFileSync(await d.path());
  await p.reload();
  await pronto();
  assert.deepEqual([await altura(), await soma()], [900, s0]);
  assert.deepEqual(await r(), antes);
  await bt('Menu do mapa').click();
  await bt('Papel vazio').click();
  await p
    .locator('input[accept=".json"]')
    .first()
    .setInputFiles({ name: 'm.json', mimeType: 'application/json', buffer: arq });
  await p.waitForFunction(() => usarMundo.getState().r.marcos.length > 0);
  assert.deepEqual(await r(), antes);
  assert.deepEqual([await altura(), await soma()], [900, s0]);
  ok(`salvo, recarregado e reaberto igual (${Math.round(arq.length / 1024)} KB)`);
  // estilo Pintado: o fundo do mar não pode depender só da distância até a costa
  const mar = await p.evaluate(async () => {
    const e = usarMundo.getState(),
      velho = e.r.estilo;
    usarMundo.setState({ r: { ...e.r, estilo: 'pintado' } });
    await new Promise((f) => setTimeout(f, 500));
    const k = motorMundo.fotografar(1500, { nomes: false }),
      c = document.createElement('canvas');
    c.width = k.width;
    c.height = k.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(k, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data,
      faixa = [];
    // primeira terra em volta do ponto, medida em 32 direções
    const longe = (u, w) => {
      for (let r = 5; r <= 45; r += 5)
        for (let a = 0; a < 32; a++)
          if (papel.terra(u + Math.cos(a / 5.09) * r, w + Math.sin(a / 5.09) * r)) return r;
      return 99;
    };
    for (let w = 20; w < c.height - 20; w += 6)
      for (let u = 20; u < c.width - 20; u += 6) {
        if (papel.terra(u, w) || longe(u, w) !== 40) continue;
        const o = (w * c.width + u) * 4;
        faixa.push(d[o] + d[o + 1] + d[o + 2]);
      }
    faixa.sort((a, b) => a - b);
    usarMundo.setState({ r: { ...usarMundo.getState().r, estilo: velho } });
    return [
      faixa.length,
      faixa[Math.floor(faixa.length * 0.1)],
      faixa[Math.floor(faixa.length * 0.9)],
    ];
  });
  assert.ok(mar[0] > 50 && mar[2] - mar[1] > 40, `mar liso: ${mar}`);
  ok(`mar pintado irregular à mesma distância da costa (${mar[1]} a ${mar[2]})`);
  await bt('Ver como globo').click();
  await p.waitForTimeout(400);
  await foto('globo');
  assert.deepEqual(erros, []);
  ok('globo e nenhum erro');
} catch (e) {
  await foto('erro').catch(() => 0);
  console.log('FALHOU', e.message, erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
