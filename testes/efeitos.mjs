// Névoa, grama e filtros: aparência, painel, exportação e custo por quadro. Antes: npm run dev. Uso (sozinho, para medir direito): node testes/efeitos.mjs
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
  if (m.type() === 'error' || /THREE|GL_|WebGL/.test(m.text())) erros.push(m.text().slice(0, 600));
});
p.setDefaultTimeout(6000);
const ir = await ajuda(p),
  ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  aside = p.locator('aside'),
  P = () => est(() => window.usar.getState().p),
  foto = (n) => p.waitForTimeout(250).then(() => p.screenshot({ path: S + n + '.png' })),
  ef = (e) =>
    est((e) => window.usar.getState().mudar((p) => ({ ...p, efeitos: e })), e).then(() =>
      p.waitForTimeout(200),
    );
const cor = (x, y, w = 1, h = 1, px = 64, andar = 0) =>
    est(
      ([x, y, w, h, px, andar]) => {
        const c = window.motor.fotografar({
            id: 'z',
            nome: 'z',
            andar: window.usar.getState().p.andares[andar].id,
            x,
            y,
            w,
            h,
            pxPorQuadrado: px,
            grade: false,
          }),
          d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data,
          r = [0, 0, 0];
        let v = 0;
        const n = d.length / 4;
        for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) r[j] += d[i + j] / n;
        const m = (r[0] + r[1] + r[2]) / 3;
        for (let i = 0; i < d.length; i += 4) v += ((d[i] + d[i + 1] + d[i + 2]) / 3 - m) ** 2 / n;
        return [...r.map(Math.round), Math.round(Math.sqrt(v) * 10) / 10];
      },
      [x, y, w, h, px, andar],
    ),
  longe = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const ms = () =>
  est(async () => {
    const m = window.motor,
      gl = m.r.getContext(),
      px = new Uint8Array(4),
      l = [];
    for (let i = 0; i < 90; i++) {
      const t = performance.now();
      m.quadro();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      l.push(performance.now() - t);
    }
    return Math.round(l.sort((a, b) => a - b)[45] * 100) / 100;
  });
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await est(() =>
    window.usar.getState().mudar((p) => {
      const cel = {};
      for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) cel[`${x},${y}`] = 's';
      const o = (i, tipo, x, y, giro = 0) => ({ id: 'o' + i, tipo, x, y, giro, escala: 1 }),
        arv = [
          [-3, -2],
          [10, -2],
          [11, 3],
          [-4, 4],
          [13, 0],
          [2, -4],
          [-6, 1],
          [7, -5],
        ].map(([x, y], i) => o(i, 'glb:Realista/carvalho.glb', x, y, i * 50));
      return {
        ...p,
        ambientes: [{ id: 's', nome: 'Sala', piso: 'realista/tabuas', parede: 'realista/castelo' }],
        andares: [
          {
            ...p.andares[0],
            celulas: cel,
            arestas: { 'h,3,5': 'porta', 'h,1,5': 'janela', 'h,5,5': 'janela', 'v,7,2': 'janela' },
            objetos: [...arv, o(90, 'tocha', 2.5, 5.15, 180), o(91, 'mesa', 3.5, 2.5)].filter(
              (q) => true,
            ),
          },
        ],
        caminhos: [
          {
            id: 'c',
            mat: 'realista/terra',
            largura: 1.5,
            pontos: [
              { x: 3.5, y: 5 },
              { x: 3.5, y: 8 },
              { x: 14, y: 9 },
            ],
          },
          {
            id: 'r',
            mat: 'agua',
            largura: 3,
            pontos: [
              { x: -12, y: 12 },
              { x: 4, y: 13 },
              { x: 18, y: 11 },
            ],
          },
        ],
      };
    }),
  );
  await p.waitForTimeout(600);
  await bt('Enquadrar tudo')
    .click()
    .catch(() => {});
  const fora = [-3, 8],
    dentro = [2, 1],
    via = [3, 6],
    a = { f: await cor(...fora), d: await cor(...dentro), v: await cor(...via) };
  // painel
  await ir.tipo('Ambiente', 'Vida e clima');
  const barra = async (n, v) => {
    await p.getByLabel(n, { exact: true }).fill(String(v));
    await p.waitForTimeout(200);
  };
  await barra('Névoa em volta', 60);
  assert.equal((await P()).efeitos.nevoa, 0.6);
  const n = await cor(...fora);
  console.log('     fora:', a.f.join(), '-> com névoa', n.join());
  assert.ok(longe(a.f, n) > 25);
  assert.ok(longe(a.d, await cor(...dentro)) < 2);
  ok('névoa cobre o lado de fora e não entra na casa');
  await barra('Névoa em volta', 0);
  assert.equal((await P()).efeitos, undefined);
  await ir.tipo('Natureza', 'Chão');
  await barra('Altura da grama', 60);
  const g = await cor(...fora);
  console.log('     grama:', a.f.join(), '->', g.join());
  assert.ok(g[3] > a.f[3] * 1.4);
  assert.ok(longe(a.d, await cor(...dentro)) < 2);
  assert.ok(longe(a.v, await cor(3.2, 6.2, 1, 1)) < 12);
  ok('grama alta só na grama: nem na casa, nem no caminho');
  await barra('Altura da grama', 0);
  await ir.tipo('Ambiente', 'Filtro da imagem');
  await bt('Preto e branco').click();
  const c = await cor(...dentro);
  assert.ok(Math.abs(c[0] - c[2]) < 2);
  assert.ok(longe(a.d, c) > 10);
  await barra('Força do filtro', 50);
  const c2 = await cor(...dentro);
  assert.ok(longe(a.d, c2) < longe(a.d, c));
  await bt('Nenhum').click();
  assert.equal((await P()).efeitos, undefined);
  ok('filtro de cor no mapa exportado, com força ajustável');
  await barra('Granulado', 80);
  assert.ok((await cor(...dentro))[3] > a.d[3] + 3);
  await barra('Granulado', 0);
  await barra('Bordas escuras', 100);
  const inteira = await cor(-10, -10, 1, 1);
  assert.ok(inteira[1] < a.f[1]);
  await bt('Tirar todos os efeitos').click();
  ok('granulado e bordas escuras');
  // emenda das partes em imagens grandes: igual à de uma imagem que começa em outro ponto
  await ef({ filtro: 'antigo' });
  const emenda = await est(() => {
    const an = window.usar.getState().p.andares[0].id,
      f = (x, w) =>
        window.motor.fotografar({
          id: 'z',
          nome: 'z',
          andar: an,
          x,
          y: 0,
          w,
          h: 2,
          pxPorQuadrado: 128,
          grade: false,
        }),
      A = f(-8, 20).getContext('2d').getImageData(2030, 0, 36, 256).data,
      B = f(4, 8)
        .getContext('2d')
        .getImageData(2030 - 12 * 128, 0, 36, 256).data;
    let s = 0;
    for (let i = 0; i < A.length; i++) s += Math.abs(A[i] - B[i]);
    return s / A.length;
  });
  console.log('     diferença na emenda:', emenda.toFixed(2));
  assert.ok(emenda < 6);
  ok('imagens grandes saem sem emenda');
  await ir.fecha();
  await bt('Inclinada').click();
  await p.keyboard.press('Escape');
  const T = {};
  const casos = [
    ['sem', undefined],
    ['nevoa', { nevoa: 0.5 }],
    ['grama', { grama: 0.5 }],
    ['quente', { filtro: 'quente' }],
    ['frio', { filtro: 'frio' }],
    ['sombrio', { filtro: 'sombrio' }],
    ['encantado', { filtro: 'encantado' }],
    ['sepia', { filtro: 'sepia' }],
    ['antigo', { filtro: 'antigo' }],
    ['tudo', { nevoa: 0.4, grama: 0.5, filtro: 'sombrio', grao: 0.3, vinheta: 0.5 }],
  ];
  for (const [k, e] of casos) {
    await ef(e);
    T[k] = await ms();
    await foto('e_' + k);
  }
  console.log('     ms por quadro:', JSON.stringify(T));
  assert.ok(T.tudo < 16);
  ok('sobra tempo para 60 quadros por segundo, com tudo ligado');
  await ir.hora('Noite');
  await ef({ nevoa: 0.6, grama: 0.4 });
  await foto('e_noite');
  await ir.hora('Dia');
  await bt('Planta').click();
  await ef({ nevoa: 0.5, grama: 0.5 });
  await foto('e_planta');
  await bt('Inclinada').click();
  await est(async () => {
    const { Pincelada } = await import('/src/relevo.ts'),
      r = new Pincelada({}, { altura: 5, tamanho: 6, encosta: 2, modo: 'altura' }).passar(
        { x: 14, y: -8 },
        { x: -8, y: -10 },
      );
    window.usar
      .getState()
      .mudar((p) => ({ ...p, andares: p.andares.map((a) => ({ ...a, relevo: r })) }));
  });
  await est(() => {
    const m = window.motor;
    m.zoom = 20;
    m.alvo.x = 8;
    m.alvo.z = -6;
    m.desenhar();
  });
  await ef({ grama: 0.7 });
  await foto('e_relevo');
  await est(() => {
    const m = window.motor;
    m.zoom = 9;
    m.alvo.x = 5;
    m.alvo.z = 9;
    m.desenhar();
  });
  await foto('e_perto');
  await ef({ nevoa: 0.5, grama: 0.5 });
  await est(() => {
    window.motor.enquadrar();
  });
  console.log('     com relevo:', await ms(), 'ms');
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  assert.deepEqual((await P()).efeitos, { nevoa: 0.5, grama: 0.5 });
  assert.deepEqual(erros, []);
  ok('volta depois de recarregar, sem erros no console');
} catch (e) {
  console.log('FALHOU: ' + (e.stack ?? e.message).slice(0, 700), erros.slice(0, 3));
  await foto('e_falha');
  process.exitCode = 1;
} finally {
  await b.close();
}
