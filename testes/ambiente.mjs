// Vida, clima, ilha no céu e fundo do mar nas construções e regiões. Antes: npm run dev. Uso: node testes/ambiente.mjs [construcao|regiao]; sem nada, um depois do outro
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const parte = process.argv[2];
if (!parte)
  process.exit(
    ['construcao', 'regiao']
      .map((n) => spawnSync(process.execPath, [process.argv[1], n], { stdio: 'inherit' }).status)
      .some(Boolean)
      ? 1
      : 0,
  );
const S = 'testes/saida/am_',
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
  foto = async (n) => {
    await p.waitForTimeout(350);
    await p.screenshot({ path: `${S}${parte}_${n}.png` });
  };
const tempo = (q, f) =>
  est(
    async ([q, f]) => {
      const m = eval(q),
        d = eval(f),
        gl = m.r.getContext(),
        px = new Uint8Array(4),
        l = [];
      for (let i = 0; i < 30; i++) {
        const t = performance.now();
        d(m);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        l.push(performance.now() - t);
      }
      return l.sort((a, b) => a - b)[15];
    },
    [q, f],
  );
try {
  if (parte === 'construcao') {
    const P = () => est(() => usar.getState().p),
      muda = (d) => est((d) => usar.getState().mudar((q) => ({ ...q, ...d })), d),
      por = (d) => est((d) => usar.getState().por(d), d),
      quadros = async () => {
        const a = await est(() => palco.quadros);
        await p.waitForTimeout(700);
        return (await est(() => palco.quadros)) - a;
      };
    await p.goto('http://localhost:5180/construcao.html', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.usar?.getState().carregando === null, null, {
      timeout: 40000,
    });
    await est(
      (c) => usar.getState().abrir(c),
      JSON.parse(fs.readFileSync('testes/dados/casa_ar.json', 'utf8')),
    );
    await p.waitForTimeout(2500);
    await por({ isolar: false, inclinada: true, dupla: false });
    await p.waitForTimeout(300);
    await est(() => motor.enquadrar());
    await p.waitForTimeout(300);
    assert.equal(await quadros(), 0);
    ok('sem efeitos, a tela fica parada');
    await p.getByRole('button', { name: 'Ambiente', exact: true }).click();
    await bt('Vida e clima').click();
    await p.getByLabel('Pássaros').fill('0.6');
    assert.deepEqual((await P()).vida, { passaros: 0.6 });
    assert.ok((await quadros()) > 5);
    await foto('painel');
    await p.getByLabel('Em movimento').uncheck();
    await p.waitForTimeout(200);
    assert.equal(await quadros(), 0);
    await p.getByLabel('Em movimento').check();
    await bt('Tirar tudo').click();
    assert.equal((await P()).vida, undefined);
    ok('painel: ligar, pausar e tirar');
    await bt('Onde fica').click();
    await bt('Ilha no céu').click();
    assert.equal((await P()).onde, 'ceu');
    await foto('ceu');
    const fora = () =>
      est(() => {
        const q = motor.p,
          r = motor.ilha.z * 0.478 * 0.9;
        return q.andares
          .flatMap((a) => a.objetos)
          .every((o) => Math.hypot(o.x * 1.5 - motor.ilha.x, o.y * 1.5 - motor.ilha.y) < r * 1.2);
      });
    assert.ok(await fora());
    const antes = await est(() => motor.ilha.z);
    await est(() =>
      usar.getState().mudar((q) => ({
        ...q,
        andares: q.andares.map((a, i) =>
          i
            ? a
            : {
                ...a,
                objetos: [
                  ...a.objetos,
                  { id: 'longe', tipo: 'arvore', x: 40, y: 3, giro: 0, escala: 1 },
                ],
              },
        ),
      })),
    );
    await p.waitForTimeout(300);
    assert.ok((await est(() => motor.ilha.z)) > antes);
    await bt('Desfazer').click();
    ok('ilha no céu cresce com o mapa');
    await bt('Fundo do mar').click();
    assert.equal((await P()).vida.peixes, 0.6);
    await foto('mar');
    assert.ok((await est(() => motor.vida.contagem)).peixes > 10);
    await bt('Desfazer').click();
    await bt('Desfazer').click();
    assert.equal((await P()).onde, undefined);
    await bt('Em terra').click();
    ok('fundo do mar já vem com peixes e pode ser desfeito');
    await muda({ vida: { peixes: 1 } });
    await p.waitForTimeout(300);
    assert.ok((await est(() => motor.vida.contagem)).peixes >= 3);
    await muda({ sol: { ...(await P()).sol, periodo: 'noite' }, vida: { vagalumes: 1 } });
    await p.waitForTimeout(300);
    assert.ok((await est(() => motor.vida.contagem)).vagalumes > 200);
    await foto('vagalumes');
    await muda({ sol: { ...(await P()).sol, periodo: 'dia' }, vida: undefined });
    ok('peixes no lago e vagalumes perto das árvores');
    // mapa de um andar: neve e folhas não entram nos cômodos, pássaros e nuvens não tapam nada
    const mapa = (v) =>
        est(async (v) => {
          usar.getState().mudar((q) => ({ ...q, vida: v }));
          await new Promise((f) => setTimeout(f, 300));
          const c = motor.fotografar({
              id: 'c',
              nome: 'c',
              andar: 't',
              x: -2,
              y: -2,
              w: 14,
              h: 10,
              pxPorQuadrado: 50,
              sombraOcultos: false,
              grade: false,
            }),
            d = c.getContext('2d'),
            media = (x, y, w, h) => {
              const q = d.getImageData(x, y, w, h).data,
                s = [0, 0, 0];
              for (let i = 0; i < q.length; i += 4) for (let k = 0; k < 3; k++) s[k] += q[i + k];
              return s.map((z) => z / (q.length / 4));
            };
          return {
            dentro: media(130, 130, 240, 300),
            fora: media(20, 320, 60, 60),
            todo: Array.from(d.getImageData(0, 0, c.width, c.height).data),
          };
        }, v),
      longe = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
    await por({ andando: false });
    const limpo = await mapa(undefined),
      neve = await mapa({ neve: 1, folhas: 1 }),
      n2 = await mapa({ neve: 1, folhas: 1 }),
      aves = await mapa({ passaros: 1, trovoes: 1 });
    assert.ok(longe(limpo.dentro, neve.dentro) < 2, `dentro ${limpo.dentro} ${neve.dentro}`);
    assert.ok(longe(limpo.fora, neve.fora) > 60);
    let dif = 0;
    for (let i = 0; i < neve.todo.length; i += 4)
      if (Math.abs(neve.todo[i] - n2.todo[i]) > 3) dif++;
    assert.ok(dif < 100, 'foto instável ' + dif);
    const vis = await est(() => {
      usar.getState().por({ isolar: true, inclinada: false });
      return new Promise((f) =>
        setTimeout(
          () => f(motor.vida.grupo.children.filter((m) => m.visible).map((m) => m.name)),
          300,
        ),
      );
    });
    assert.ok(!vis.some((n) => /passaros|nuvens|raios|clarao/.test(n)), vis.join());
    assert.ok(aves.dentro[0] <= limpo.dentro[0] + 3);
    ok('mapa do andar: neve só ao ar livre, nada tapa os cômodos, fotos iguais');
    await muda({ vida: { neve: 0.5 }, onde: 'ceu' });
    const [d] = await Promise.all([p.waitForEvent('download'), bt('Salvar').click()]),
      salvo = JSON.parse(fs.readFileSync(await d.path(), 'utf8'));
    assert.deepEqual(
      [salvo.onde ?? salvo.projeto?.onde, (salvo.vida ?? salvo.projeto?.vida)?.neve],
      ['ceu', 0.5],
    );
    ok('arquivo salvo guarda tudo');
    await por({ andando: true });
    await por({ isolar: false, inclinada: true });
    await muda({
      vida: {
        passaros: 1,
        peixes: 1,
        vagalumes: 1,
        nuvens: 0.5,
        trovoes: 0.3,
        neve: 0.5,
        folhas: 0.5,
      },
    });
    await p.waitForTimeout(600);
    await est(() => motor.enquadrar());
    await foto('tudo');
    const ms = await tempo('motor', 'm => m.quadro()');
    console.log('     construção com tudo: ' + ms.toFixed(1) + ' ms por quadro');
    assert.ok(ms < 33);
    ok('sobra tempo para 30 quadros por segundo');
  } else {
    const nav = (n) =>
        p
          .getByRole('navigation', { name: 'Ferramentas' })
          .getByRole('button', { name: n, exact: true }),
      R = () => est(() => usarRegiao.getState().r);
    await p.goto('http://localhost:5180/regiao.html', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(
      () => window.usarRegiao?.getState().carregando === '' && motorRegiao.quadros > 1,
      null,
      { timeout: 30000 },
    );
    await p.waitForTimeout(800);
    await nav('Ambiente').click();
    await bt('Aparência').click();
    await bt('Telhados orientais').click();
    assert.equal((await R()).telhado, 'oriental');
    assert.ok(await est(() => [...motorRegiao.marcos.values()].some((v) => v.ori && v.malha)));
    await foto('oriental');
    ok('telhados orientais na região');
    const arv = await est(() => motorRegiao.nArvores);
    await bt('Ilha no céu').click();
    await foto('ceu');
    const narv = await est(() => motorRegiao.nArvores);
    assert.ok(narv <= arv && narv > 100, `${narv} de ${arv}`);
    assert.ok(await est(() => [...motorRegiao.marcos.values()].every((v) => !v.fora || !v.malha)));
    const msC = await tempo('motorRegiao', 'm => m.desenhar()');
    ok('ilha no céu: nada sobra fora da beira');
    await bt('Fundo do mar').click();
    assert.equal((await R()).vida.peixes, 0.6);
    await foto('mar');
    const e = await est(() => {
      let m = 0;
      for (let i = 0; i < 40; i++) {
        const x = 8 + (i % 8) * 6,
          y = 34 + Math.floor(i / 8) * 4,
          t = motorRegiao.naTela({ x, y }),
          q = motorRegiao.tocar(t.x, t.y);
        m = Math.max(m, q ? Math.hypot(q.x - x, q.y - y) : 99);
      }
      return m;
    });
    assert.ok(e < 0.5, 'clique erra ' + e);
    const msM = await tempo('motorRegiao', 'm => m.desenhar()');
    ok('fundo do mar: o clique acerta o relevo do fundo');
    await bt('Desfazer').click();
    await bt('Desfazer').click();
    await bt('Desfazer').click();
    const r = await R();
    assert.deepEqual([r.onde, r.telhado, r.vida], [undefined, undefined, undefined]);
    await nav('Selecionar').click();
    await est(() =>
      usarRegiao.getState().por({
        sel: {
          tipo: 'marco',
          id: usarRegiao.getState().r.marcos.find((m) => m.tipo === 'capital').id,
        },
      }),
    );
    await p.locator('aside').getByLabel('Telhados').selectOption('oriental');
    assert.equal(await est(() => [...motorRegiao.marcos.values()].filter((v) => v.ori).length), 1);
    ok('desfazer e telhado de um lugar só');
    console.log(`     região: céu ${msC.toFixed(1)}, mar ${msM.toFixed(1)} ms por quadro`);
    assert.ok(Math.max(msC, msM) < 33);
    ok('sobra tempo para 30 quadros por segundo');
  }
  assert.deepEqual(erros, []);
  ok('sem erros no console');
} catch (e) {
  await p.screenshot({ path: S + parte + '_falha.png' }).catch(() => {});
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
