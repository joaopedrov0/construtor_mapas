// Mede quanto o padrão dos terrenos se repete e o custo de desenhar. Antes: npm run dev. Uso: node testes/repeticao.mjs [nome da foto]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
const S = 'testes/saida/',
  N = process.argv[2] ?? 'r',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: [
      '--use-angle=d3d11',
      '--enable-gpu',
      '--disable-gpu-vsync',
      '--disable-frame-rate-limit',
    ],
  }),
  p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(),
  erros = [];
p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.text());
});
p.setDefaultTimeout(6000);
const ir = await ajuda(p),
  est = (f, a) => p.evaluate(f, a),
  LISTA = JSON.parse(fs.readFileSync('conjuntos/Realista/materiais.json', 'utf8'))
    .filter((m) => m.usos.includes('terreno'))
    .map((m) => [
      'realista/' + m.id,
      m.id === 'calcamento' ? 2 : m.tamanho,
    ]) /* o calçamento é costurado a partir de uma foto de 2 m */
    .concat([
      ['grama', 3],
      ['rocha', 3],
    ]);
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  const r = {};
  for (const [t, tam] of LISTA) {
    await est(
      (t) =>
        window.usar
          .getState()
          .mudar((p) => ({ ...p, terreno: t, sol: { ...p.sol, ligado: false } })),
      t,
    );
    await p.waitForTimeout(150);
    await est(async () => {
      await (await import('/src/texturas.ts')).prontas();
    });
    await p.waitForLoadState('networkidle');
    await p.waitForTimeout(250);
    const [v, url] = await est(async (tam) => {
      const P = 24,
        M = 30,
        c = window.motor.fotografar({
          id: 'z',
          nome: 'z',
          andar: window.usar.getState().p.andares[0].id,
          x: -15,
          y: -15,
          w: M,
          h: M,
          pxPorQuadrado: P,
          grade: false,
        }),
        k = document.createElement('canvas');
      k.width = k.height = P * M;
      const g = k.getContext('2d', { willReadFrequently: true });
      g.drawImage(c, 0, 0);
      const d = g.getImageData(0, 0, P * M, P * M).data,
        W = P * M,
        L = new Float32Array(W * W);
      for (let i = 0; i < W * W; i++)
        L[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
      const lag = Math.round((tam / 1.5) * P),
        corr = (dx, dy) => {
          let a = 0,
            b = 0,
            ab = 0,
            aa = 0,
            bb = 0,
            n = 0;
          for (let y = 0; y < W - dy; y++)
            for (let x = 0; x < W - dx; x++) {
              const u = L[y * W + x],
                v = L[(y + dy) * W + x + dx];
              a += u;
              b += v;
              ab += u * v;
              aa += u * u;
              bb += v * v;
              n++;
            }
          return (
            (ab / n - ((a / n) * b) / n) /
            Math.sqrt((aa / n - (a / n) ** 2) * (bb / n - (b / n) ** 2) || 1)
          );
        };
      let s = 0;
      const m = L.reduce((q, v) => q + v, 0) / L.length;
      for (const v of L) s += (v - m) ** 2;
      return [
        {
          repete: [
            [1, 0],
            [0, 1],
          ].reduce((s, [a, b]) => {
            const c = (k) => corr(Math.round(lag * k) * a, Math.round(lag * k) * b);
            return s + (c(1) - (c(0.8) + c(1.2)) / 2) / 2;
          }, 0) /* só o que passa da semelhança natural entre pontos próximos */,
          brilho: m,
          contraste: Math.sqrt(s / L.length),
        },
        k.toDataURL('image/jpeg', 0.85),
      ];
    }, tam);
    r[t] = v;
    fs.writeFileSync(
      `${S}${N}_${t.replace('/', '_')}.jpg`,
      Buffer.from(url.split(',')[1], 'base64'),
    );
    console.log(
      `     ${t}: repetição ${v.repete.toFixed(2)}, brilho ${v.brilho.toFixed(0)}, contraste ${v.contraste.toFixed(1)}`,
    );
  }
  // custo: tela cheia de chão, plano e com relevo
  const fps = () =>
    est(async () => {
      const m = window.motor,
        gl = m.r.getContext(),
        px = new Uint8Array(4);
      m.zoom = 40;
      let n = 0;
      const t0 = performance.now();
      while (performance.now() - t0 < 2500) {
        m.quadro();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        n++;
      }
      return Math.round(((performance.now() - t0) / n) * 100) / 100;
    });
  await est(() => window.usar.getState().mudar((p) => ({ ...p, terreno: 'realista/grama' })));
  await p.waitForTimeout(400);
  const plano = await fps();
  await est(async () => {
    const { Pincelada } = await import('/src/relevo.ts');
    window.usar.getState().mudar((p) => {
      let r = {};
      for (let i = -4; i <= 4; i++)
        r = new Pincelada(r, {
          altura: i % 2 ? 5 : -3,
          tamanho: 3,
          encosta: 2,
          modo: 'altura',
        }).passar({ x: i * 6, y: -25 }, { x: i * 6, y: 25 });
      return { ...p, andares: p.andares.map((a) => ({ ...a, relevo: r })) };
    });
    window.usar.getState().por({ inclinada: true });
  });
  await p.waitForTimeout(500);
  const morro = await fps();
  console.log(`     por quadro: plano ${plano} ms, relevo ${morro} ms`);
  await p.screenshot({ path: `${S}${N}_relevo.png` });
  if (!process.argv[2]) {
    for (const [t, v] of Object.entries(r))
      assert.ok(v.repete < 0.3, `${t} ainda se repete: ${v.repete}`);
    console.log('ok  nenhum terreno mostra repetição');
    assert.ok(plano < 16 && morro < 16);
    console.log('ok  sobra tempo para 60 quadros por segundo');
  }
  assert.deepEqual(erros, []);
  console.log('ok  nenhum erro no console');
} catch (e) {
  console.log('FALHOU: ' + (e.stack ?? e.message).slice(0, 600), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
