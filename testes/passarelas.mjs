// Pontes entre andares, pelo mouse. Antes: npm run dev. Uso: node testes/passarelas.mjs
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
const ir = await ajuda(p),
  ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  foto = (n) => p.waitForTimeout(400).then(() => p.screenshot({ path: S + n + '.png' })),
  P = () => est(() => window.usar.getState().p),
  U = (k) => est((k) => window.usar.getState()[k], k);
const px = (x, y, v = 'motor') =>
  est(
    ([v, x, y]) => {
      const m = window[v],
        r = m.tela.getBoundingClientRect();
      m.posicionar();
      m.cam.updateMatrixWorld();
      const q = m.alvo
        .clone()
        .set(x * 1.5, m.alvo.y + m.solo(x, y), y * 1.5)
        .project(m.cam);
      return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height];
    },
    [v, x, y],
  );
const passa = async (x, y, v) => p.mouse.move(...(await px(x, y, v))),
  clica = async (x, y, v) => {
    const q = await px(x, y, v);
    await p.mouse.move(...q);
    await p.mouse.click(...q);
    await p.waitForTimeout(80);
  },
  vista = (z) =>
    est((z) => {
      for (const m of [window.planta, window.motor])
        if (m) {
          m.enquadrar();
          m.zoom *= z;
          m.desenhar();
        }
    }, z),
  andar = (n) => est((n) => window.usar.getState().por({ andar: n }), n);
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await est(() => {
    const s = window.usar.getState();
    s.mudar((p) => {
      const cel = {},
        jan = {};
      for (let y = 0; y < 5; y++) {
        for (let x = 0; x < 5; x++) cel[`${x},${y}`] = 'sala';
        for (let x = 15; x < 20; x++) cel[`${x},${y}`] = 'sala';
      }
      for (const k of ['h,1,5', 'h,3,5', 'h,16,5', 'h,18,5']) jan[k] = 'janela';
      const f = (id, nome, ar = {}) => ({
        id,
        nome,
        altura: 3,
        celulas: { ...cel },
        arestas: { ...jan, ...ar },
        formas: [],
        escadas: [],
        objetos: [{ id: 't' + id, tipo: 'tocha', x: 2.5, y: 0.2, giro: 0, escala: 1 }],
      });
      return {
        ...p,
        ambientes: [
          { id: 'sala', nome: 'Sala', piso: 'realista/madeira', parede: 'realista/castelo' },
        ],
        andares: [
          f('a0', 'Térreo', { 'v,5,3': 'porta' }),
          f('a1', '1º andar', { 'v,5,1': 'porta', 'v,15,1': 'porta' }),
          f('a2', '2º andar', { 'v,15,3': 'aberto' }),
        ],
      };
    });
  });
  await bt('Inclinada').click();
  await vista(1.1);
  await p.keyboard.press('t');
  await bt('Ponte de madeira').click();
  // passarela entre as torres, no 1º andar: termina sozinha ao encostar
  await andar(1);
  await clica(5.4, 1.5);
  await clica(14.7, 1.5);
  let cs = (await P()).caminhos;
  assert.equal(cs.length, 1);
  assert.deepEqual(
    [cs[0].de, cs[0].ate, cs[0].pontos[0].x, cs[0].pontos[1].x],
    ['a1', 'a1', 5, 15],
  );
  assert.equal(await U('caminho'), cs[0].id);
  ok('passarela no 1º andar, terminada ao encostar na outra torre');
  await foto('w1_passarela');
  // do térreo ao 2º andar, trocando de andar no meio do traço
  await p.locator('aside').getByRole('button', { name: 'Traçar outro' }).click();
  await bt('Ponte de pedra').click();
  await andar(0);
  await clica(5.3, 3.5);
  await andar(2);
  await passa(14.6, 3.5);
  await p.waitForTimeout(80);
  const nota = await p.locator('.medida').textContent();
  assert.match(nota, /Do Térreo ao 2º andar · sobe 6 m em 10 quadrados/);
  await foto('w2_tracando');
  await clica(14.6, 3.5);
  cs = (await P()).caminhos;
  assert.equal(cs.length, 2);
  assert.deepEqual([cs[1].de ?? 'a0', cs[1].ate], ['a0', 'a2']);
  assert.equal(cs[1].pontos[1].x, 15);
  ok('ponte do térreo ao 2º andar, encostada em uma passagem aberta: ' + nota);
  await foto('w3_entre_andares');
  // trocar o andar de uma ponta no painel
  const ate = p.getByLabel('Termina em');
  await ate.selectOption('a1');
  assert.equal((await P()).caminhos[1].ate, 'a1');
  await ate.selectOption('a0');
  assert.equal((await P()).caminhos[1].ate, undefined);
  await ate.selectOption('a2');
  ok('o painel troca o andar de cada ponta');
  // a ponte abre a parede sozinha
  {
    const a = (await P()).andares;
    assert.equal(a[2].arestas['v,15,3'], 'aberto');
    assert.equal(a[0].arestas['v,5,3'], 'porta');
    const conta = async () =>
        (await P()).andares.map((q) => JSON.stringify([q.arestas, q.modelos ?? {}])).join(),
      antes = await conta();
    await p.locator('aside').getByRole('button', { name: 'Traçar outro' }).click();
    const g = p.getByRole('group', { name: 'Passagem nas pontas' });
    await andar(1);
    await clica(5.3, 4.5);
    await andar(2);
    await clica(14.7, 4.5);
    let q = (await P()).andares;
    assert.deepEqual(
      [q[1].arestas['v,5,4'], q[2].arestas['v,15,4'], (await P()).caminhos.length],
      ['porta', 'porta', 3],
    );
    await foto('w13_portas');
    await p.keyboard.press('Control+z');
    assert.equal(await conta(), antes);
    assert.equal((await P()).caminhos.length, 2);
    await g.getByRole('button', { name: 'Vão livre' }).click();
    await clica(14.7, 4.5);
    await andar(1);
    await clica(5.3, 4.5);
    q = (await P()).andares;
    assert.deepEqual([q[1].arestas['v,5,4'], q[2].arestas['v,15,4']], ['aberto', 'aberto']);
    await p.keyboard.press('Control+z');
    await g.getByRole('button', { name: 'Nada' }).click();
    await clica(5.3, 4.5);
    await clica(14.7, 4.5);
    assert.equal(await conta(), antes);
    await bt('Porta nas pontas').click();
    assert.equal((await P()).andares[1].arestas['v,15,4'], 'porta');
    await p.keyboard.press('Control+z');
    await p.keyboard.press('Control+z');
    assert.equal(await conta(), antes);
    assert.equal((await P()).caminhos.length, 2);
    await g.getByRole('button', { name: 'Porta' }).click();
    ok('a ponte abre porta ou vão nas pontas, respeita o que já existe, e desfazer volta tudo');
    await p.keyboard.press('Escape');
    await p.keyboard.press('s');
    await p.keyboard.press('t');
  }
  // no ar não pode
  await andar(1);
  await clica(10, 7);
  assert.match(await U('aviso'), /precisa sair da construção/);
  await clica(5.3, 4.5);
  await clica(9, 6.5);
  await p.keyboard.press('Enter');
  assert.equal((await P()).caminhos.length, 2);
  assert.match(await U('aviso'), /precisa encostar/);
  await p.keyboard.press('Escape');
  ok('ponta solta no ar é recusada com aviso');
  // selecionar e pôr objeto na passarela
  await p.keyboard.press('s');
  await clica(10, 1.5);
  assert.equal(await U('caminho'), cs[0].id);
  await andar(0);
  await clica(10, 1.5);
  assert.notEqual(await U('caminho'), cs[0].id);
  await andar(1);
  ok('a passarela é selecionada no andar dela, e não no chão embaixo');
  await est(() =>
    window.usar.getState().por({ pecas: { ...window.usar.getState().pecas, movel: 'mesa' } }),
  );
  await p.keyboard.press('m');
  await clica(10, 1.5);
  let l = (await P()).andares[1].objetos;
  assert.equal(l.length, 2);
  assert.ok(
    (await est(() => {
      const s = window.usar.getState(),
        a = s.p.andares[1];
      return window.motor.apoio(a, a.objetos.at(-1));
    })) > 0.1,
  );
  await clica(10, 7);
  assert.equal((await P()).andares[1].objetos.length, 2);
  assert.match(await U('aviso'), /Não há piso/);
  await p.keyboard.press('Escape');
  await p.keyboard.press('s');
  await foto('w4_objeto');
  ok('objeto apoia na passarela, mas não no ar');
  for (const [v, n] of [
    ['Por fora', 'w5_fora'],
    ['Interior', 'w6_interior'],
    ['Planta', 'w7_planta1'],
  ]) {
    await bt(v).click();
    await foto(n);
  }
  await andar(0);
  await foto('w8_planta0');
  await bt('Livre').click();
  await p
    .getByRole('group', { name: 'O que mostrar' })
    .getByRole('button', { name: 'Por fora' })
    .click();
  await est(() => {
    const m = window.motor;
    m.inc = 1.2;
    m.giro = -0.45;
    m.enquadrar();
    m.zoom = 15;
    m.alvo.x = 15;
    m.alvo.z = -4;
    m.desenhar();
  });
  await foto('w11_perto');
  await ir.hora('Noite');
  await foto('w12_noite');
  await ir.hora('Dia');
  await bt('Planta').click();
  await andar(2);
  await foto('w9_planta2');
  // lado a lado: começa em uma vista e termina na outra
  await andar(1);
  await bt('Inclinada').click();
  await bt('Lado a lado').click();
  await p.waitForTimeout(300);
  await p.keyboard.press('t');
  await bt('Ponte de madeira').click();
  await clica(5.3, 4.5, 'planta');
  await andar(2);
  await ir.fecha();
  await vista(1.6);
  await clica(14.7, 4.5);
  cs = (await P()).caminhos;
  assert.equal(cs.length, 3);
  assert.deepEqual([cs[2].de, cs[2].ate], ['a1', 'a2']);
  await foto('w10_lado');
  ok('lado a lado: uma ponta em cada vista');
  // tirar um andar leva as pontes dele; desfazer traz de volta
  await bt('Editar andar').click();
  await bt('Remover 2º andar').click();
  assert.equal((await P()).caminhos.length, 1);
  await p.keyboard.press('Control+z');
  assert.equal((await P()).caminhos.length, 3);
  ok('remover um andar tira as pontes que chegam nele, e desfazer devolve');
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  assert.deepEqual(
    (await P()).caminhos.map((c) => [c.de, c.ate]),
    cs.map((c) => [c.de, c.ate]),
  );
  assert.deepEqual(erros, []);
  ok('volta depois de recarregar, sem erros no console');
} catch (e) {
  console.log('FALHOU: ' + (e.stack ?? e.message).slice(0, 700), erros);
  await foto('w_falha');
  process.exitCode = 1;
} finally {
  await b.close();
}
