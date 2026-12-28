// Relevo e objetos em cima da ponte. Antes: npm run dev. Uso: node testes/relevo.mjs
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
const P = () => est(() => window.usar.getState().p),
  noChao = (x, y) =>
    p.evaluate(
      ([x, y]) => {
        const m = window.motor,
          V = m.alvo.constructor;
        m.posicionar();
        m.cam.updateMatrixWorld();
        const v = new V(x * 1.5, 0, y * 1.5).project(m.cam),
          b = m.tela.getBoundingClientRect();
        return [b.left + ((v.x + 1) / 2) * b.width, b.top + ((1 - v.y) / 2) * b.height];
      },
      [x, y],
    ),
  toca = async (x, y) => {
    const [a, b] = await noChao(x, y);
    await p.mouse.move(a, b);
    await p.mouse.click(a, b);
    await p.waitForTimeout(80);
  },
  puxa = async (a, b) => {
    await p.mouse.move(...(await noChao(...a)));
    await p.mouse.down();
    await p.mouse.move(...(await noChao((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)));
    await p.mouse.move(...(await noChao(...b)));
    await p.mouse.up();
    await p.waitForTimeout(80);
  };
// cor média de um pedaço do mapa exportado, em quadrados
const cor = (nome, x, y) =>
  p.evaluate(
    ([x, y]) => {
      const c = window.motor.fotografar({
          id: 'z',
          nome: 'z',
          andar: window.usar.getState().p.andares[0].id,
          x: -4,
          y: -4,
          w: 12,
          h: 14,
          pxPorQuadrado: 50,
          grade: false,
        }),
        k = document.createElement('canvas');
      k.width = c.width;
      k.height = c.height;
      const g = k.getContext('2d');
      g.drawImage(c, 0, 0);
      const e = c.width / 12,
        d = g.getImageData((x + 4) * e - 8, (y + 4) * e - 8, 16, 16).data,
        r = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) r[j] += d[i + j] / 256;
      return r;
    },
    [x, y],
  );
const alt = (x, y) => p.evaluate(([x, y]) => window.motor.solo(x, y), [x, y]),
  longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  vista = () =>
    est(() => {
      const m = window.motor;
      m.zoom = 34;
      m.alvo.x = 6;
      m.alvo.z = 9;
      m.desenhar();
    });
// ponto do terreno -> pixel, contando a altura
const naAltura = (x, y) =>
  p.evaluate(
    ([x, y]) => {
      const m = window.motor,
        V = m.alvo.constructor;
      m.posicionar();
      m.cam.updateMatrixWorld();
      const v = new V(x * 1.5, m.solo(x, y), y * 1.5).project(m.cam),
        b = m.tela.getBoundingClientRect();
      return [b.left + ((v.x + 1) / 2) * b.width, b.top + ((1 - v.y) / 2) * b.height];
    },
    [x, y],
  );
const ir = await ajuda(p);
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await p.keyboard.press('r');
  await arrasta([0.5, 0.5], [2.5, 2.5]);
  await vista();
  await p.waitForTimeout(300);
  await p.keyboard.press('q');
  await bt('Platô').click();
  await puxa([7, 1], [8, 1]);
  assert.ok(Math.abs((await alt(7.5, 1)) - 3) < 0.01);
  assert.equal(await alt(1.5, 1.5), 0);
  assert.equal(await alt(3.2, 1.5), 0);
  ok('platô pintado, construção continua plana');
  const n1 = await est(() => window.usar.getState().antes.length);
  await bt('Vala').click();
  await puxa([-3, 7], [11, 7]);
  assert.ok((await alt(5, 7)) < -2.9);
  assert.equal(await est(() => window.usar.getState().antes.length), n1 + 1);
  await p.keyboard.press('Control+z');
  assert.equal(await alt(5, 7), 0);
  await p.keyboard.press('Control+y');
  assert.ok((await alt(5, 7)) < -2.9);
  ok('vala é uma ação só no desfazer');
  await p.keyboard.press('t');
  await ir.tipo('Construção', 'Caminhos e pontes', 'Ponte de pedra');
  await ir.recolhe();
  for (const q of [
    [5, 3.9],
    [5, 10.1],
  ])
    await toca(...q);
  await p.keyboard.press('Enter');
  assert.equal((await P()).caminhos.length, 1);
  const h = await alt(5, 7);
  assert.ok(h > 0.8, '' + h);
  await est(() =>
    window.usar.getState().por({
      pecas: { ...window.usar.getState().pecas, movel: 'glb:Realista/treasure_chest.glb' },
    }),
  );
  await p.keyboard.press('m');
  await toca(5, 7);
  await toca(-1, 7);
  let o = (await P()).andares[0].objetos;
  assert.equal(o.length, 2);
  const ap = await est(() => {
    const a = window.usar.getState().p.andares[0];
    return a.objetos.map((q) => window.motor.apoio(a, q));
  });
  assert.ok(Math.abs(ap[0] - h) < 0.15 && ap[1] < -2.5, ap.join());
  ok('baú em cima da ponte, outro no fundo da vala');
  await p.keyboard.press('Escape');
  await p.keyboard.press('s');
  await ir('Inclinada');
  await vista();
  await p.waitForTimeout(500);
  for (const [i, q] of [
    [5, 7],
    [-1, 7],
  ].entries()) {
    const [a, b] = await naAltura(...q);
    await p.mouse.click(a, b - 4);
    await p.waitForTimeout(100);
    assert.equal(await est(() => window.usar.getState().objeto), o[i].id);
  }
  ok('na vista inclinada o clique acha cada um');
  {
    const [a, b] = await naAltura(-1, 7),
      [c, d] = await naAltura(8, 1);
    await p.mouse.move(a, b - 4);
    await p.mouse.down();
    await p.mouse.move((a + c) / 2, (b + d) / 2, { steps: 4 });
    await p.mouse.move(c, d - 4, { steps: 4 });
    await p.mouse.up();
    await p.waitForTimeout(200);
    o = (await P()).andares[0].objetos;
    const q = o[1];
    assert.ok(Math.hypot(q.x - 8, q.y - 1) < 1.2, q.x + ',' + q.y);
    assert.ok(
      (await est(() => {
        const a = window.usar.getState().p.andares[0];
        return window.motor.apoio(a, a.objetos[1]);
      })) > 2.5,
    );
  }
  ok('arrastar do fundo da vala para cima do platô');
  await foto('f1_relevo');
  await ir('De cima');
  await p.waitForTimeout(300);
  const plano = await cor('g', 1.5, -3),
    faces = [];
  for (let y = 3.6; y < 5; y += 0.2) faces.push(longe(plano, await cor('r', 7.5, y)));
  assert.ok(Math.max(...faces) > 20, faces.join());
  ok('barranco aparece no PNG');
  await p.keyboard.press('q');
  await p.getByLabel('Linhas de altura no mapa').check();
  assert.equal((await P()).curvas, true);
  await p.getByLabel('Linhas de altura no mapa').uncheck();
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  assert.ok(Math.abs((await alt(7.5, 1)) - 3) < 0.01);
  ok('volta depois de recarregar');
  await p.keyboard.press('q');
  await bt('Tirar todo o relevo').click();
  assert.equal((await P()).andares[0].relevo, undefined);
  assert.equal(await alt(7.5, 1), 0);
  ok('tirar todo o relevo');
  const carga = await est(async () => {
    const { Pincelada } = await import('/src/relevo.ts'),
      s = window.usar.getState(),
      q = new Pincelada({}, { altura: 4, tamanho: 30, encosta: 6, modo: 'altura' });
    for (let y = -40; y <= 40; y += 40) q.passar({ x: -40, y }, { x: 40, y });
    s.mudar((p) => ({ ...p, andares: p.andares.map((a, i) => (i ? a : { ...a, relevo: q.r })) }));
    s.por({ isolar: true, ferramenta: 'relevo' });
    await new Promise((f) => setTimeout(f, 600));
    const m = window.motor,
      a = new Pincelada(q.r, { altura: 0, tamanho: 4, encosta: 3, modo: 'altura' });
    m.enquadrar();
    m.zoom = 90;
    let t = performance.now();
    for (let i = 0; i < 10; i++) m.riscar(a.passar({ x: i, y: 0 }, { x: i + 1, y: 0 }));
    const pincel = (performance.now() - t) / 10;
    m.riscar(null);
    let n = 0;
    t = performance.now();
    await new Promise((f) => {
      const g = () => {
        m.alvo.x += 0.01;
        m.desenhar();
        n++;
        performance.now() - t < 2000 ? requestAnimationFrame(g) : f();
      };
      g();
    });
    return {
      pincel: Math.round(pincel),
      qps: Math.round((n / (performance.now() - t)) * 1000),
      kb: JSON.stringify(q.r).length >> 10,
      montar: Math.round(m.tempoMontagem),
    };
  });
  console.log('carga: relevo de 110 x 110 quadrados:', carga);
  assert.ok(carga.qps > 30 && carga.pincel < 200);
  ok('terreno grande continua fluido');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await p.screenshot({ path: S + 'f_falha.png' });
  console.log('FALHOU', (e.stack ?? e.message).slice(0, 900), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
