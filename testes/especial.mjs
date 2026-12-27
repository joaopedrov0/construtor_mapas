// Destruição, telhados orientais, ilha no céu e fundo do mar. Antes: npm run dev. Uso: node testes/especial.mjs [dano|onde]; sem nada, os dois ao mesmo tempo
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const parte = process.argv[2];
if (!parte) {
  const c = await Promise.all(
    ['dano', 'onde'].map(
      (n) =>
        new Promise((f) =>
          spawn(process.execPath, [process.argv[1], n], { stdio: 'inherit' }).on('exit', f),
        ),
    ),
  );
  process.exit(c.some(Boolean) ? 1 : 0);
}
const S = 'testes/saida/es_',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (
    await b.newContext({ viewport: { width: 1400, height: 900 }, acceptDownloads: true })
  ).newPage(),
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
  r = () =>
    est(() => {
      const { danos, onde, telhado, vida } = usarCidade.getState().r;
      return { danos, onde, telhado, vida };
    }),
  foto = async (n) => {
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${S}${n}.png` });
  };
const pronto = async () => {
    await p.waitForTimeout(250);
    await p.waitForFunction(
      () => usarCidade.getState().carregando === '' && motorCidade.obra && !motorCidade.erguendo,
      null,
      { timeout: 30000 },
    );
    await p.waitForTimeout(150);
  },
  ms = (n) =>
    est(() => {
      const m = motorCidade,
        gl = m.r.getContext(),
        px = new Uint8Array(4),
        l = [];
      for (let i = 0; i < 30; i++) {
        const t = performance.now();
        m.desenhar();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        l.push(performance.now() - t);
      }
      return l.sort((a, b) => a - b)[15];
    }).then((v) => {
      console.log(`     ${n}: ${v.toFixed(1)} ms por quadro`);
      assert.ok(v < 33, n + ' lento');
    });
const planta = async (n) =>
  writeFileSync(
    `${S}${n}.jpg`,
    Buffer.from(
      (await est(() => motorCidade.fotografar(1400, true, {}).toDataURL('image/jpeg', 0.85))).split(
        ',',
      )[1],
      'base64',
    ),
  );
try {
  await p.goto('http://localhost:5180/cidade.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.usarCidade?.getState().carregando === '', null, {
    timeout: 30000,
  });
  await pronto();
  if (parte === 'dano') {
    await est(() => {
      motorCidade.cam.dist = 620;
      motorCidade.pedir();
    });
    const g0 = await est(() => motorCidade.nGente);
    await nav('Destruição').click();
    await bt('Ataque').click();
    await p.getByLabel('Força').fill('1');
    await p.mouse.move(560, 380);
    await p.mouse.down();
    await p.mouse.move(860, 420, { steps: 10 });
    await p.mouse.up();
    const a = await r(),
      n = await est(() => motorCidade.ruina.contagem);
    assert.ok(a.danos.length > 3 && n.pedras > 100 && n.focos > 40, JSON.stringify(n));
    assert.ok((await est(() => motorCidade.nGente)) < g0);
    await foto('ataque');
    await ms('incêndio');
    ok('pincel destrói, queima e afasta as pessoas: ' + JSON.stringify(n));
    await bt('Desfazer').click();
    assert.equal((await r()).danos, undefined);
    assert.deepEqual(await est(() => motorCidade.ruina.contagem), { pedras: 0, focos: 0 });
    assert.equal(await est(() => motorCidade.nGente), g0);
    await bt('Refazer').click();
    assert.deepEqual((await r()).danos, a.danos);
    ok('um arrasto é um passo só do desfazer');
    await bt('Reconstruir').click();
    await p.mouse.move(560, 380);
    await p.mouse.down();
    await p.mouse.move(700, 398, { steps: 6 });
    await p.mouse.up();
    const m = await est(() => motorCidade.ruina.contagem);
    assert.ok(m.focos < n.focos, JSON.stringify(m));
    await foto('refeito');
    await bt('Reconstruir tudo').click();
    assert.equal((await r()).danos, undefined);
    await bt('Desfazer').click();
    ok('reconstruir uma parte ou tudo');
    const dif = await est(() => {
      const f = () => {
          const c = motorCidade.fotografar(1200, true, {});
          return c.getContext('2d').getImageData(0, 0, 1200, 1200).data;
        },
        a = f(),
        b = f();
      let d = 0;
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 3) d++;
      return d;
    });
    assert.ok(dif < 100, 'foto instável ' + dif);
    await est(() => usarCidade.setState((s) => ({ r: { ...s.r, hora: 22 } })));
    await planta('ataque_planta');
    ok('a imagem exportada tem o incêndio');
    const antes = await r();
    await p.waitForTimeout(1200);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.usarCidade?.getState().carregando === '', null, {
      timeout: 30000,
    });
    await pronto();
    assert.deepEqual((await r()).danos, antes.danos);
    assert.ok((await est(() => motorCidade.ruina.contagem)).pedras > 50);
    ok('volta depois de recarregar');
  } else {
    await nav('Ambiente').click();
    await bt('Telhados orientais').click();
    await pronto();
    assert.equal((await r()).telhado, 'oriental');
    await est(() => {
      motorCidade.cam.dist = 330;
      motorCidade.cam.x = 560;
      motorCidade.cam.y = 420;
      motorCidade.pedir();
    });
    await nav('Selecionar').click();
    await foto('oriental');
    await ms('telhados orientais');
    const id = await est(() => {
      const m = usarCidade.getState().r.marcos.find((m) => m.tipo === 'castelo');
      usarCidade.setState({ sel: { tipo: 'marco', id: m.id } });
      return m.id;
    });
    await p.getByLabel('Telhados').selectOption({ label: 'Comuns' });
    assert.equal(
      await est((id) => usarCidade.getState().r.marcos.find((m) => m.id === id).telhado, id),
      'comum',
    );
    await foto('misto');
    await est(() =>
      usarCidade.setState({
        sel: {
          tipo: 'bairro',
          id: String(usarCidade.getState().r.bairros.find((b) => b.tipo === 'comum').n),
        },
      }),
    );
    await p.getByLabel('Telhados').selectOption({ label: 'Comuns' });
    assert.equal(
      await est(() => usarCidade.getState().r.bairros.find((b) => b.tipo === 'comum').telhado),
      'comum',
    );
    ok('telhados da cidade, de um lugar e de um bairro');
    await nav('Ambiente').click();
    await bt('Ilha no céu').click();
    await pronto();
    await est(() => motorCidade.enquadrar());
    assert.equal((await r()).onde, 'ceu');
    await nav('Selecionar').click();
    await foto('ceu');
    await ms('ilha no céu');
    await planta('ceu_planta');
    ok('ilha no céu');
    await nav('Ambiente').click();
    await bt('Fundo do mar').click();
    await pronto();
    const v = await r();
    assert.equal(v.onde, 'mar');
    assert.ok(v.vida.peixes > 0);
    await nav('Selecionar').click();
    await foto('mar');
    await ms('fundo do mar');
    await est(() => {
      motorCidade.cam.dist = 260;
      motorCidade.cam.queda = 22;
      motorCidade.pedir();
    });
    await foto('mar_perto');
    await planta('mar_planta');
    ok('fundo do mar, com peixes');
    await bt('Desfazer').click();
    await pronto();
    assert.equal((await r()).onde, 'ceu');
    await nav('Ambiente').click();
    await bt('Em terra').click();
    await pronto();
    assert.equal((await r()).onde, undefined);
    assert.equal(await est(() => motorCidade.lugar.grupo.children.length), 0);
    await est(() => motorCidade.enquadrar());
    await foto('terra');
    ok('volta para a terra');
  }
  assert.deepEqual(erros, []);
  ok('sem erros no console');
} catch (e) {
  await p.screenshot({ path: `${S}falha_${parte}.png` }).catch(() => {});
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
