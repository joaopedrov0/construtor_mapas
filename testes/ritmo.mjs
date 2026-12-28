// Placas fracas: resolução menor só em movimento, e a tinta do mundo que se desloca com o mapa. Antes: npm run dev. Uso: node testes/ritmo.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  ok = (t) => console.log('ok  ' + t),
  EDITORES = [
    ['construcao.html', 'motor', 'usar'],
    ['regiao.html', 'motorRegiao', 'usarRegiao'],
    ['cidade.html', 'motorCidade', 'usarCidade'],
    ['mundo.html', 'motorMundo', 'usarMundo'],
  ];
const abrir = async ([url, M, S]) => {
  const p = await (
      await b.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' })
    ).newPage(),
    erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error' || /THREE|GL_|WebGL/.test(m.text())) erros.push(m.text());
  });
  await p.goto('http://localhost:5180/' + url);
  await p.waitForFunction(
    ([M, S]) => window[M] && !window[S].getState().carregando && !window[S].getState().erguendo,
    [M, S],
    { timeout: 30000 },
  );
  await p.waitForTimeout(1500);
  return { p, erros };
};
const arrastar = (p, M, nivel) =>
  p.evaluate(
    async ([M, nivel]) => {
      const m = window[M],
        r = M === 'motor' ? window.palco.ritmo : m.ritmo,
        largura = () =>
          M === 'motor'
            ? window.palco.r.domElement.width
            : m.gl
              ? m.tela.width
              : m.r.info.memory.textures;
      r.fixo = nivel;
      for (let i = 0; i < 8; i++) {
        m.mover(2, 1);
        await new Promise((f) => requestAnimationFrame(f));
      }
      return largura();
    },
    [M, nivel],
  );
const foto = async (p) => (await p.screenshot()).toString('base64');
const igual = (p, a, b) =>
  p.evaluate(
    async ([a, b]) => {
      const [A, B] = await Promise.all(
        [a, b].map(async (d) => {
          const im = await createImageBitmap(
              await (await fetch('data:image/png;base64,' + d)).blob(),
            ),
            c = new OffscreenCanvas(im.width, im.height).getContext('2d');
          c.drawImage(im, 0, 0);
          return c.getImageData(0, 0, im.width, im.height).data;
        }),
      );
      let n = 0;
      for (let i = 0; i < A.length; i += 4) n += Math.abs(A[i] - B[i]) > 8;
      return n / (A.length / 4);
    },
    [a, b],
  );
try {
  await Promise.all(
    [EDITORES.slice(0, 2), EDITORES.slice(2)].map(async (l) => {
      for (const e of l) {
        const M = e[1],
          { p, erros } = await abrir(e);
        const cheia = await arrastar(p, M, 0);
        await p.waitForTimeout(500);
        const antes = await foto(p),
          leve = await arrastar(p, M, 2);
        if (M === 'motor' || M === 'motorMundo') assert.ok(leve < cheia * 0.6, `${leve} ${cheia}`);
        const movendo = await foto(p);
        await p.waitForTimeout(700);
        // de volta ao mesmo lugar: a imagem parada é a mesma de quem nunca perdeu resolução
        await p.evaluate((M) => window[M].mover(-16, -8), M);
        await p.waitForTimeout(900);
        const depois = await foto(p),
          d = await igual(p, antes, depois),
          v = await igual(p, antes, movendo);
        assert.ok(v > 0.02, 'não se mexeu');
        assert.ok(d < 0.002, `${M}: ${d}`);
        assert.deepEqual(erros, []);
        ok(`${M}: menos pontos em movimento, imagem inteira ao parar`);
        await engasgo(p, M);
        if (M === 'motorMundo') await tinta(p);
        await p.close();
      }
    }),
  );
} finally {
  await b.close();
}
async function tinta(p) {
  const r = await p.evaluate(async () => {
    const m = window.motorMundo,
      q = (f) => new Promise((ok) => setTimeout(ok, f)),
      cima = () => m.cima.getContext('2d').getImageData(0, 0, m.cima.width, m.cima.height).data,
      dif = (a, b) => {
        let n = 0;
        for (let i = 3; i < a.length; i += 4) n += Math.abs(a[i] - b[i]) > 40;
        return n / (a.length / 4);
      },
      nova = () => {
        m.tinta.chave = [];
        m.desenhar();
      };
    m.ritmo.fixo = 0;
    m.zoom(0.4, 600, 400);
    await q(400);
    nova();
    let vezes = 0;
    const pena = m.pena.bind(m);
    m.pena = (...a) => (vezes++, pena(...a));
    for (let i = 0; i < 10; i++) {
      m.mover(5, 3);
      m.desenhar();
    }
    const reuso = vezes,
      a = cima(),
      cA = JSON.stringify(
        m.caixas
          .map((c) => [c.id, Math.round(c.x0), Math.round(c.y0)])
          .filter((c) => c[1] > 0 && c[1] < 1200 && c[2] > 0 && c[2] < 800),
      );
    nova();
    const cB = JSON.stringify(
        m.caixas
          .map((c) => [c.id, Math.round(c.x0), Math.round(c.y0)])
          .filter((c) => c[1] > 0 && c[1] < 1200 && c[2] > 0 && c[2] < 800),
      ),
      desloca = dif(a, cima());
    vezes = 0;
    for (let i = 0; i < 6; i++) {
      m.zoom(0.97, 600, 400);
      m.desenhar();
    }
    const noZoom = vezes;
    await q(500);
    const z = cima();
    nova();
    vezes = 0;
    m.mover(900, 0);
    m.desenhar();
    return { reuso, desloca, caixas: cA === cB, noZoom, zoom: dif(z, cima()) || 0, longe: vezes };
  });
  console.log('     tinta:', JSON.stringify({ ...r, zoom: undefined }));
  assert.equal(r.reuso, 0);
  assert.ok(r.desloca < 0.004);
  assert.ok(r.caixas);
  assert.equal(r.longe, 1);
  ok('arrastar o mundo só desloca símbolos e nomes, e o clique acompanha');
}
/** Um engasgo passageiro pode baixar a resolução uma vez, mas não em todo movimento dali em diante. */
async function engasgo(p, M) {
  const r = await p.evaluate(async (M) => {
    const m = window[M],
      r = M === 'motor' ? window.palco.ritmo : m.ritmo,
      anda = async () => {
        for (let i = 0; i < 20; i++) {
          m.mover(i % 2 ? 2 : -2, 0);
          await new Promise((f) => requestAnimationFrame(f));
        }
      };
    r.fixo = null;
    for (let i = 0; i < 10; i++) r.medidor.anotar(80);
    const baixou = r.medidor.nivel;
    await anda();
    await new Promise((f) => setTimeout(f, 900));
    const partes = [],
      c = r.comecar.bind(r);
    r.comecar = () => {
      const e = c();
      partes.push(e);
      return e;
    };
    await anda();
    await new Promise((f) => setTimeout(f, 400));
    return { baixou, depois: r.medidor.nivel, menor: Math.min(...partes), quadros: partes.length };
  }, M);
  assert.ok(r.baixou > 0 && r.quadros > 5);
  assert.deepEqual([r.depois, r.menor], [0, 1], M);
  ok(`${M}: depois de um engasgo, a imagem volta a ficar inteira também em movimento`);
}
