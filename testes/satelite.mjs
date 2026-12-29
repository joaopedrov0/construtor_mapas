// Editor de mundo, estilo Satélite: troca, peças que viram terreno, cidades, globo e arquivo. Antes: npm run dev. Uso: node testes/satelite.mjs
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
  foto = (n) => p.screenshot({ path: `${S}sat_${n}.png` });
// Média das cores em um quadrado do papel, tirada da imagem exportada sem nomes.
const media = (x, y, l = 10) =>
    est(
      ([x, y, l]) => {
        const k = motorMundo.fotografar(1500, { nomes: false }),
          d = k.getContext('2d').getImageData(x - l / 2, y - l / 2, l, l).data,
          s = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) s[c] += d[i + c];
        return s.map((v) => Math.round((v * 4) / d.length));
      },
      [x, y, l],
    ),
  longe = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i]))),
  marco = (d) =>
    est((d) => usarMundo.getState().mudar((r) => ({ ...r, marcos: [...r.marcos, d] })), d),
  inteiro = () => est(() => motorMundo.fotografar(700, { nomes: true }).toDataURL()),
  estilo = async (n) => {
    await nav('Aparência').click();
    await op(n).click();
    await p.waitForTimeout(300);
  };
try {
  await p.goto('http://localhost:5180/mundo.html');
  await pronto();
  const c = await est(() => usarMundo.getState().r.marcos.find((q) => q.tipo === 'capital')),
    antes = await inteiro();
  await estilo('Satélite');
  assert.equal((await r()).estilo, 'satelite');
  await foto('mapa');
  assert.notEqual(await inteiro(), antes);
  ok('trocado pela interface');

  // um campo limpo no meio do mar, para medir cada peça
  const [x, y] = [750, 200];
  await est(
    ([x, y]) => {
      papel.pintar('terra', x, y, 90, 1);
      papel.pintar('limpar', x, y, 90, 1);
      motorMundo.papelMudou();
    },
    [x, y],
  );
  const campo = await media(x, y);
  await marco({ id: 'cid', tipo: 'capital', x, y, nome: '' });
  const cidade = await media(x, y);
  assert.ok(longe(campo, cidade) > 25, `cidade apagada: ${campo} ${cidade}`);
  assert.ok(Math.max(...cidade) - Math.min(...cidade) < 45, `cidade colorida: ${cidade}`);
  ok(`capital virou mancha cinza (${campo} para ${cidade})`);
  const beira = await media(x + 17, y, 6);
  await ban.getByRole('slider', { name: 'Tamanho das cidades' }).fill('2.5');
  assert.equal((await r()).urbano, 2.5);
  assert.ok(longe(beira, await media(x + 17, y, 6)) > 15);
  ok('tamanho das cidades muda a mancha');

  await marco({ id: 'nav', tipo: 'navio', x: x - 50, y: y + 45, nome: '' });
  const semNavio = await media(x - 50, y + 45);
  await est(() =>
    usarMundo.getState().mudar((r) => ({ ...r, marcos: r.marcos.filter((q) => q.id !== 'nav') })),
  );
  assert.deepEqual(await media(x - 50, y + 45), semNavio);
  ok('navio não aparece');
  await marco({ id: 'vul', tipo: 'vulcao', x: x + 38, y: y - 22, nome: '', tamanho: 1.5 });
  const lava = await media(x + 38, y - 22, 4);
  assert.ok(lava[0] > lava[2] + 60, `cratera fria: ${lava}`);
  ok(`vulcão com cratera acesa (${lava})`);

  await ban.getByRole('slider', { name: 'Tamanho das cidades' }).fill('0.5');
  // cada passo do arraste não pode refazer o terreno
  const custo = await est(async () => {
    const t = [];
    for (let i = 0; i < 20; i++) {
      const a = performance.now();
      usarMundo.getState().mudar(
        (r) => ({
          ...r,
          marcos: r.marcos.map((q) => (q.id === 'vul' ? { ...q, x: q.x - 3 } : q)),
        }),
        'x',
      );
      t.push(performance.now() - a);
    }
    return t.sort((a, b) => a - b)[10];
  });
  assert.ok(custo < 25, `arraste pesado: ${custo}`);
  const novo = await media(x - 22, y - 22, 4);
  assert.ok(novo[0] > novo[2] + 60, `terreno atrasado na foto: ${novo}`);
  ok(`arraste leve (${custo.toFixed(1)} ms por passo) e imagem em dia`);

  await bt('Ver como globo').click();
  await p.waitForTimeout(500);
  await foto('globo');
  await bt('Ver como mapa')
    .click()
    .catch(() => bt('Ver como globo').click());
  const guardado = await r();
  const [d] = await Promise.all([p.waitForEvent('download'), bt('Salvar').click()]);
  assert.match(fs.readFileSync(await d.path(), 'utf8'), /"satelite"/);
  await p.reload();
  await pronto();
  assert.deepEqual(await r(), guardado);
  ok('globo, arquivo e página recarregada');
  await nav('Selecionar').click();
  await clica(c.x, c.y);
  assert.equal(await aside.getByText('Outro desenho').count(), 0);
  await estilo('Pergaminho');
  for (let i = 0; i < 60 && (await r()).estilo !== 'satelite'; i++) await bt('Desfazer').click();
  assert.deepEqual(erros, []);
  ok('volta aos outros estilos sem erro');
} catch (e) {
  await foto('erro').catch(() => 0);
  console.log('FALHOU', e.message, erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
