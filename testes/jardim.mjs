// Jardim, caminhos e cercas. Antes: npm run dev. Uso: node testes/jardim.mjs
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
const arestas = async (t) =>
  Object.values((await P()).andares[0].arestas).filter((q) => q === t).length;
const ir = await ajuda(p);
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await p.keyboard.press('r');
  await arrasta([0.5, 0.5], [4.5, 3.5]);
  await bt('Enquadrar').click();
  await est(() => {
    const m = window.motor;
    m.zoom = 34;
    m.desenhar();
  });
  await p.waitForTimeout(300);
  await p.keyboard.press('a');
  await toca(-1.3, 1.2);
  await toca(-1.6, 3.1);
  const o = (await P()).andares[0].objetos;
  assert.equal(o.length, 2);
  assert.ok(o.every((q) => q.tipo.includes('carvalho')));
  assert.ok(o[0].giro !== o[1].giro || o[0].escala !== o[1].escala);
  assert.ok(Math.abs(o[0].x + 1.3) < 0.05);
  ok('árvores nascem onde se clica, cada uma diferente');
  await p.keyboard.press('Escape');
  await p.keyboard.press('s');
  await toca(-1.3, 1.2);
  assert.equal(await est(() => window.usar.getState().objeto), o[0].id);
  await p.keyboard.press('Delete');
  assert.equal((await P()).andares[0].objetos.length, 1);
  ok('árvore se seleciona pelo tronco e se remove');
  await p.keyboard.press('t');
  for (const q of [
    [2.5, 4.3],
    [3, 5],
    [5, 5.6],
  ])
    await toca(...q);
  await p.keyboard.press('Enter');
  let c = (await P()).caminhos;
  assert.equal(c.length, 1);
  assert.equal(c[0].pontos.length, 3);
  await p.keyboard.press('s');
  await p.evaluate((id) => window.usar.getState().por({ caminho: id }), c[0].id);
  await p.locator('aside').getByRole('button', { name: 'Rio ou lago', exact: true }).click();
  const l = p.getByLabel('Largura', { exact: true }).first();
  await l.fill('2');
  await l.press('Enter');
  c = (await P()).caminhos;
  assert.deepEqual([c[0].mat, c[0].largura], ['agua', 2]);
  assert.equal(
    await est(() => window.motor.conteudo.children.filter((m) => m.name === 'caminho').length),
    1,
  );
  ok('caminho traçado, alargado e virado em rio');
  await p.keyboard.press('s');
  await toca(6.4, 1);
  assert.equal(await est(() => window.usar.getState().caminho), null);
  await toca(3, 5);
  assert.equal(await est(() => window.usar.getState().caminho), c[0].id);
  await p.keyboard.press('Delete');
  assert.equal((await P()).caminhos.length, 0);
  await p.keyboard.press('Control+z');
  assert.equal((await P()).caminhos.length, 1);
  ok('caminho se seleciona, remove e desfaz');
  await p.keyboard.press('b');
  await puxa([-2, -1], [6, -1]);
  assert.equal(await arestas('baixa'), 8);
  await puxa([-2, -1], [6, -1]);
  assert.equal(await arestas('baixa'), 0);
  await puxa([-2, -1], [-2, 3]);
  assert.equal(await arestas('baixa'), 4);
  await puxa([-2, -1], [-2, 5]);
  assert.equal(await arestas('baixa'), 6);
  ok('cerca inteira arrastando, e completa o que falta');
  await p.keyboard.press('w');
  await toca(2.5, 2.02);
  assert.equal(await arestas('parede'), 1);
  await toca(2.5, 2.02);
  assert.equal(await arestas('parede'), 0);
  ok('clique simples ainda põe e tira um trecho');
  await ir('Prédio inteiro');
  await ir('Inclinada');
  await bt('Enquadrar').click();
  await p.waitForTimeout(500);
  await foto('d1_jardim');
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  const r = await P();
  assert.deepEqual([r.caminhos.length, r.andares[0].objetos.length], [1, 1]);
  ok('jardim volta depois de recarregar');
  const carga = await est(async () => {
    const s = window.usar.getState(),
      tipo = s.p.andares[0].objetos[0].tipo;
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
  console.log('carga: 300 carvalhos: ' + carga + ' quadros/s');
  assert.ok(carga > 30);
  ok('floresta de 300 árvores fluida');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await p.screenshot({ path: S + 'd_falha.png' });
  console.log('FALHOU', e.message.slice(0, 900), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
