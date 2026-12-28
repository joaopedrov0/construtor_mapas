// Pontes e copas transparentes. Antes: npm run dev. Uso: node testes/pontes.mjs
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
const longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])),
  copas = async (v) => {
    await p.keyboard.press('a');
    const s = p.getByLabel('Copas das árvores');
    await s.fill(String(v));
    await p.waitForTimeout(250);
  };
const ir = await ajuda(p);
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await p.keyboard.press('r');
  await arrasta([0.5, 0.5], [2.5, 2.5]);
  await bt('Enquadrar').click();
  await est(() => {
    const m = window.motor;
    m.zoom = 24;
    m.alvo.x = 3;
    m.alvo.z = 6;
    m.desenhar();
  });
  await p.waitForTimeout(300);
  await p.keyboard.press('t');
  await bt('Ponte de pedra').click();
  await ir.recolhe();
  for (const q of [
    [5, 3],
    [5, 7],
  ])
    await toca(...q);
  await p.keyboard.press('Enter');
  await p.locator('aside').getByRole('button', { name: 'Traçar outro' }).click();
  await ir.tipo('Natureza', 'Água', 'Rio');
  await ir.recolhe();
  for (const q of [
    [-3, 5],
    [7.6, 5],
  ])
    await toca(...q);
  await p.keyboard.press('Enter');
  assert.deepEqual(
    (await P()).caminhos.map((c) => c.mat),
    ['ponte_pedra', 'agua'],
  );
  ok('ponte e rio traçados pelo painel');
  await p.keyboard.press('s');
  await toca(5, 5);
  const id = await est(() => window.usar.getState().caminho);
  assert.equal(id, (await P()).caminhos[0].id);
  await bt('Ponte de madeira').click();
  assert.equal((await P()).caminhos[0].mat, 'ponte_madeira');
  await toca(0, 5);
  assert.equal(await est(() => window.usar.getState().caminho), (await P()).caminhos[1].id);
  ok('clique distingue ponte e rio, e troca o modelo');
  const agua = await cor('agua', 0, 5),
    tabua = await cor('ponte', 5, 5);
  assert.ok(longe(agua, tabua) > 40, `${agua} ${tabua}`);
  ok('no mapa exportado a ponte cobre o rio');
  const grama = await cor('grama', -1.6, 8);
  await est(() => {
    const s = window.usar.getState(),
      t = 'glb:Realista/carvalho.glb';
    s.mudar((q) => ({
      ...q,
      andares: q.andares.map((a) => ({
        ...a,
        objetos: [{ id: 't', tipo: t, x: 0, y: 8, giro: 0, escala: 1 }],
      })),
    }));
    s.por({ objeto: null, caminho: null });
  });
  await p.waitForTimeout(700);
  const cheia = await cor('copa', -1.6, 8);
  await copas(30);
  const meia = await cor('copa', -1.6, 8);
  await copas(0);
  const nada = await cor('copa', -1.6, 8);
  console.log(
    '     grama, opaca, 30%, 0%:',
    [grama, cheia, meia, nada].map((c) => c.map(Math.round).join(',')).join(' | '),
  );
  assert.ok(
    longe(cheia, meia) > 8 && longe(meia, nada) > 3 && longe(cheia, nada) > longe(meia, nada),
  );
  ok('copas ficam transparentes no PNG');
  await copas(30);
  await foto('e1_copas');
  const vis = () =>
    est(() => window.motor.conteudo.children.filter((m) => m.renderOrder === 901).length);
  assert.ok((await vis()) > 0);
  await ir('Prédio inteiro');
  await p.waitForTimeout(400);
  assert.equal(await vis(), 0);
  ok('de fora do prédio a copa continua inteira');
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  const r = await P();
  assert.deepEqual([r.copas, r.caminhos.length], [0.3, 2]);
  ok('volta depois de recarregar');
  const carga = await est(async () => {
    const s = window.usar.getState(),
      tipo = 'glb:Realista/carvalho.glb';
    s.por({ isolar: true, inclinada: false });
    s.mudar((q) => ({
      ...q,
      andares: q.andares.map((a, i) =>
        i
          ? a
          : {
              ...a,
              objetos: Array.from({ length: 300 }, (_, k) => ({
                id: 'x' + k,
                tipo,
                x: (k % 20) * 3 - 25,
                y: Math.floor(k / 20) * 3 - 20,
                giro: (k * 37) % 360,
                escala: 1,
              })),
            },
      ),
    }));
    await new Promise((f) => setTimeout(f, 500));
    window.motor.enquadrar();
    window.motor.zoom = 90;
    let n = 0;
    const t0 = performance.now();
    await new Promise((f) => {
      const g = () => {
        window.motor.desenhar();
        n++;
        performance.now() - t0 < 2500 ? requestAnimationFrame(g) : f();
      };
      g();
    });
    return Math.round((n / (performance.now() - t0)) * 1000);
  });
  console.log('carga: 300 carvalhos transparentes: ' + carga + ' quadros/s');
  assert.ok(carga > 25);
  ok('floresta transparente fluida');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await p.screenshot({ path: S + 'e_falha.png' });
  console.log('FALHOU', e.message.slice(0, 900), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
