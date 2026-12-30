// Vida e clima nas cidades e regiões. Antes: npm run dev. Uso: node testes/vida.mjs [regiao|cidade]; sem nada, os dois ao mesmo tempo
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
const parte = process.argv[2];
if (!parte) {
  const c = await Promise.all(
    ['regiao', 'cidade'].map(
      (n) =>
        new Promise((f) =>
          spawn(process.execPath, [process.argv[1], n], { stdio: 'inherit' }).on('exit', f),
        ),
    ),
  );
  process.exit(c.some(Boolean) ? 1 : 0);
}
const S = 'testes/saida/vi_' + parte + '_',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(),
  erros = [];
p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE|GL_/.test(m.text())) erros.push(m.text());
});
p.setDefaultTimeout(8000);
const ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  nav = (n) =>
    p
      .getByRole('navigation', { name: 'Ferramentas' })
      .getByRole('button', { name: n, exact: true }),
  foto = async (n) => {
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${S}${n}.png` });
  };
const cid = parte === 'cidade',
  E = cid ? 'usarCidade' : 'usarRegiao',
  M = cid ? 'motorCidade' : 'motorRegiao',
  vida = (v) => est(([E, v]) => window[E].getState().mudar((r) => ({ ...r, vida: v })), [E, v]),
  cam = (c) =>
    est(
      ([M, c]) => {
        Object.assign(window[M].cam, c);
        window[M].pedir();
      },
      [M, c],
    ),
  quadros = async () => {
    const f = () => est((M) => window[M].quadros, M),
      a = await f();
    await p.waitForTimeout(700);
    return (await f()) - a;
  };
try {
  await p.goto(`http://localhost:5180/${parte}.html`, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(
    ([E, M]) => window[E]?.getState().carregando === '' && window[M].quadros > 1,
    [E, M],
    { timeout: 30000 },
  );
  await p.waitForTimeout(cid ? 3000 : 1200);
  if (!cid) assert.equal(await quadros(), 0);
  await nav('Ambiente').click();
  await bt('Vida e clima').click();
  // os sete efeitos e a névoa baixa
  assert.equal(await p.locator('.controles input[type=range]').count(), 8);
  await p.getByLabel('Pássaros').fill('0.6');
  assert.deepEqual(await est((E) => window[E].getState().r.vida, E), { passaros: 0.6 });
  await foto('painel');
  assert.ok((await quadros()) > 5);
  await p.getByLabel('Em movimento').uncheck();
  await p.waitForTimeout(200);
  if (!cid) assert.equal(await quadros(), 0);
  await p.getByLabel('Em movimento').check();
  await bt('Tirar tudo').click();
  assert.equal(await est((E) => window[E].getState().r.vida, E), undefined);
  await bt('Desfazer').click();
  assert.ok(await est((E) => window[E].getState().r.vida, E));
  ok('painel: ligar, pausar, tirar e desfazer');
  await nav('Selecionar').click();
  const L = await est((E) => window[E].getState().r.lado, E),
    noite = (v) =>
      est(
        ([E, cid, v]) =>
          window[E].getState().mudar((r) =>
            cid
              ? { ...r, hora: v ? 22 : 10 }
              : { ...r, cena: { ...r.cena, noite: v || undefined } },
          ),
        [E, cid, v],
      ),
    n = () => est((M) => window[M].vida.contagem, M);
  await vida({ passaros: 1, peixes: 1 });
  await foto('aves');
  await cam({ dist: L * 0.45, x: L * (cid ? 0.5 : 0.3), y: L * (cid ? 0.5 : 0.45) });
  await foto('aves_perto');
  const c = await n();
  assert.ok(c.passaros > 60 && c.peixes > 20, JSON.stringify(c));
  ok('pássaros e peixes: ' + JSON.stringify(c));
  await est((M) => window[M].enquadrar(), M);
  await vida({ nuvens: 0.6 });
  await foto('nuvens');
  await vida({ trovoes: 0.8 });
  await foto('trovoes');
  await vida({ neve: 1 });
  await foto('neve');
  await vida({ folhas: 1 });
  await foto('folhas');
  await noite(true);
  await vida({ vagalumes: 1 });
  await foto('vagalumes');
  await cam({ dist: L * 0.4 });
  await foto('vagalumes_perto');
  await est((M) => window[M].enquadrar(), M);
  if (!cid) {
    await noite(false);
    await nav('Lugares').click();
    await bt('Vórtice').click();
    await p.mouse.click(760, 330);
    await foto('vortice');
    await p.getByLabel('Cor do vórtice').fill('#22c0a0');
    await vida({ trovoes: 0.5 });
    await noite(true);
    await foto('vortice_noite');
    assert.equal(await est(() => usarRegiao.getState().r.marcos.at(-1).cor), '#22c0a0');
    ok('vórtice: colocar e mudar a cor');
  }
  await vida({
    passaros: 1,
    peixes: 1,
    vagalumes: 1,
    nuvens: 0.5,
    trovoes: 0.3,
    neve: 0.5,
    folhas: 0.5,
  });
  await noite(false);
  await p.waitForTimeout(500);
  const dif = await est(
    ([M]) => {
      const m = window[M],
        px = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data,
        a = px(m.fotografar(1600, true, {})),
        t0 = performance.now(),
        b = px(m.fotografar(1600, true, {}));
      let d = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 3) d++;
      return { d, ms: Math.round(performance.now() - t0) };
    },
    [M],
  );
  assert.ok(dif.d < 100, 'foto instável ' + dif.d);
  ok('imagem exportada com tudo ligado');
  await est(async (M) => {
    const c = window[M].fotografar(1600, true, {}),
      a = c.toDataURL('image/jpeg', 0.85);
    window.__f = a;
  }, M);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(
    S + 'export.jpg',
    Buffer.from((await est(() => window.__f)).split(',')[1], 'base64'),
  );
  const ms = await est(async (M) => {
    const m = window[M],
      gl = m.r.getContext(),
      px = new Uint8Array(4),
      l = [];
    for (let i = 0; i < 40; i++) {
      const t = performance.now();
      m.desenhar();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      l.push(performance.now() - t);
    }
    return l.sort((a, b) => a - b)[20];
  }, M);
  console.log('     ' + parte + ': ' + ms.toFixed(1) + ' ms por quadro');
  assert.ok(ms < 33);
  ok('sobra tempo para 30 quadros por segundo');
  assert.deepEqual(erros, []);
  ok('sem erros no console');
} catch (e) {
  await p.screenshot({ path: S + 'falha.png' }).catch(() => {});
  console.log(
    'FALHOU',
    parte,
    e.message,
    erros.slice(0, 2).map((e) => e.slice(0, 900)),
  );
  process.exitCode = 1;
} finally {
  await b.close();
}
