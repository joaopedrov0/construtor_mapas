// Planta e outra vista lado a lado, pelo mouse, e o custo de desenhar as duas. Antes: npm run dev. Uso: node testes/duas.mjs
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
  if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.text());
});
p.setDefaultTimeout(6000);
const ir = await ajuda(p, true),
  ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  foto = (n) => p.waitForTimeout(250).then(() => p.screenshot({ path: S + n + '.png' })),
  S_ = () =>
    est(() => {
      const { p, andar, objeto, isolar, interior, inclinada, dupla, divisao, ferramenta } =
        window.usar.getState();
      return { p, andar, objeto, isolar, interior, inclinada, dupla, divisao, ferramenta };
    });
// quadrado -> pixel, na planta ou na vista principal
const px = (v, x, y) =>
  est(
    ([v, x, y]) => {
      const m = window[v],
        r = m.tela.getBoundingClientRect();
      m.posicionar();
      m.cam.updateMatrixWorld();
      const q = m.alvo
        .clone()
        .set(x * 1.5, m.alvo.y, y * 1.5)
        .project(m.cam);
      return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height];
    },
    [v, x, y],
  );
const clica = async (v, x, y) => {
    const q = await px(v, x, y);
    await p.mouse.move(...q);
    await p.mouse.click(...q);
    await p.waitForTimeout(80);
  },
  puxa = async (v, a, d) => {
    await p.mouse.move(...(await px(v, ...a)));
    await p.mouse.down();
    await p.mouse.move(...(await px(v, ...d)), { steps: 6 });
    await p.mouse.up();
    await p.waitForTimeout(80);
  };
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await foto('g1_exemplo');
  await ir('Novo');
  await p.keyboard.press('r');
  await puxa('planta', [0.5, 0.5], [5.5, 4.5]);
  assert.equal(Object.keys((await S_()).p.andares[0].celulas).length, 30);
  await bt('Enquadrar').click();
  await p.waitForTimeout(200);
  await p.keyboard.press('d');
  await clica('motor', 3.5, 5);
  assert.equal((await S_()).p.andares[0].arestas['h,3,5'], 'porta');
  ok('desenha na planta e abre porta na inclinada');
  await p.keyboard.press('m');
  {
    const q = await px('motor', 2, 2);
    await p.mouse.move(...q);
    await p.waitForTimeout(150);
    assert.deepEqual(
      await est(() => [
        window.motor.previa.children.length > 0,
        window.planta.previa.children.length > 0,
      ]),
      [true, true],
    );
  }
  await clica('motor', 2, 2);
  await p.keyboard.press('Escape');
  await p.keyboard.press('s');
  assert.equal((await S_()).p.andares[0].objetos.length, 1);
  ok('prévia nas duas vistas, e móvel posto pela inclinada');
  await clica('planta', 2, 2);
  let s = await S_();
  assert.ok(s.objeto);
  const acoes = p.getByRole('group', { name: /^Ações/ });
  await acoes.waitFor();
  await foto('g2_selecionado');
  await acoes.getByRole('button', { name: 'Girar 90 graus' }).click();
  assert.equal((await S_()).p.andares[0].objetos[0].giro, 90);
  await acoes.getByRole('button', { name: 'Duplicar peça' }).click();
  assert.equal((await S_()).p.andares[0].objetos.length, 2);
  await acoes.getByRole('button', { name: 'Remover peça' }).click();
  assert.equal((await S_()).p.andares[0].objetos.length, 1);
  assert.equal(await acoes.count(), 0);
  ok('ações ao lado do objeto');
  {
    const o = s.p.andares[0].objetos[0];
    await puxa('planta', [o.x, o.y], [o.x + 2, o.y + 1]);
    const d = (await S_()).p.andares[0].objetos[0];
    assert.ok(Math.abs(d.x - o.x - 2) < 0.6 && Math.abs(d.y - o.y - 1) < 0.6, d.x + ',' + d.y);
  }
  ok('arrastar na planta move o móvel');
  const camera = () =>
    est(() => [window.motor, window.planta].map((m) => [m.alvo.x, m.alvo.z, m.zoom]));
  let c0 = await camera();
  await p.mouse.move(...(await px('planta', 3, 6)));
  await p.mouse.down({ button: 'right' });
  await p.mouse.move(...(await px('planta', 5, 7)), { steps: 4 });
  await p.mouse.up({ button: 'right' });
  await p.mouse.move(...(await px('planta', 3, 3)));
  await p.mouse.wheel(0, -100);
  await p.waitForTimeout(150);
  let c1 = await camera();
  for (const j of [0, 1])
    assert.ok(Math.abs(c1[0][j] - c0[0][j] - c1[1][j] + c0[1][j]) < 1e-6 && c1[0][j] !== c0[0][j]);
  assert.ok(Math.abs(c1[0][2] / c0[0][2] - c1[1][2] / c0[1][2]) < 1e-6 && c1[0][2] < c0[0][2]);
  ok('mover e aproximar levam as duas vistas');
  await bt('Interior').click();
  s = await S_();
  assert.deepEqual([s.dupla, s.interior, s.isolar], [true, true, false]);
  await p.keyboard.press('w');
  await clica('planta', 2.5, 3);
  s = await S_();
  assert.deepEqual([s.interior, s.p.andares[0].arestas['h,2,3']], [true, 'parede']);
  ok('edita na planta sem sair do interior');
  await p.keyboard.press('h');
  s = await S_();
  assert.deepEqual([s.dupla, s.isolar, s.interior, s.ferramenta], [true, false, false, 'chamine']);
  await bt('Planta').click();
  s = await S_();
  assert.deepEqual(
    [s.dupla, s.isolar, s.inclinada, s.ferramenta],
    [false, true, false, 'selecionar'],
  );
  assert.equal(await est(() => window.planta), null);
  await bt('Lado a lado').click();
  s = await S_();
  assert.deepEqual([s.dupla, s.inclinada], [true, true]);
  await bt('Lado a lado').click();
  s = await S_();
  assert.deepEqual([s.dupla, s.inclinada], [false, true]);
  await bt('Lado a lado').click();
  ok('troca de vistas pelos botões');
  const div = p.getByRole('separator');
  {
    const q = await div.boundingBox();
    await p.mouse.move(q.x + 14, 300);
    await p.mouse.down();
    await p.mouse.move(q.x - 180, 300, { steps: 5 });
    await p.mouse.up();
  }
  s = await S_();
  assert.ok(s.divisao < 40 && s.divisao >= 25, '' + s.divisao);
  await div.press('ArrowRight');
  const d = (await S_()).divisao;
  assert.ok(d > s.divisao);
  await p.waitForTimeout(700);
  await p.reload({ waitUntil: 'networkidle' });
  s = await S_();
  assert.deepEqual([s.dupla, s.divisao], [true, d]);
  await foto('g3_divisoria');
  ok('divisória arrasta, anda pelo teclado e é lembrada');
  await p.setViewportSize({ width: 960, height: 640 });
  await foto('g4_pequena');
  assert.equal(await est(() => document.documentElement.scrollWidth > innerWidth), false);
  await p.setViewportSize({ width: 1440, height: 900 });
  ok('cabe em uma janela pequena');
  // custo: o mesmo mapa com uma vista e com duas, medindo o trabalho completo da placa
  await ir('Exemplo');
  await p.waitForTimeout(1500);
  const custo = () =>
    est(async () => {
      const g = window.palco.r.getContext(),
        u = new Uint8Array(4),
        fim = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, u);
      const t = [];
      for (let i = 0; i < 60; i++) {
        await new Promise(requestAnimationFrame);
        window.motor.alvo.x += 0.001;
        fim();
        const a = performance.now();
        window.palco.motores.forEach((m) => m.desenhar());
        await new Promise(requestAnimationFrame);
        fim();
        t.push(performance.now() - a);
      }
      t.sort((a, b) => a - b);
      let n = 0;
      const t0 = performance.now();
      while (performance.now() - t0 < 2000) {
        await new Promise(requestAnimationFrame);
        window.palco.motores.forEach((m) => m.desenhar());
        n++;
      }
      return { ms: +t[30].toFixed(1), qps: Math.round((n / (performance.now() - t0)) * 1000) };
    });
  const duas = await custo();
  await bt('Lado a lado').click();
  await p.waitForTimeout(600);
  const uma = await custo();
  console.log('custo no exemplo: uma vista', uma, 'duas vistas', duas);
  assert.ok(duas.qps > 30);
  ok('duas vistas fluidas');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await p.screenshot({ path: S + 'g_falha.png' });
  console.log('FALHOU', (e.stack ?? e.message).slice(0, 700), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
