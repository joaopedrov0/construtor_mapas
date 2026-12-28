// Duas casas em alturas diferentes, ponte entre elas e a câmera livre, pelo mouse. Antes: npm run dev. Uso: node testes/casas.mjs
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
  foto = (n) => p.waitForTimeout(500).then(() => p.screenshot({ path: S + n + '.png' })),
  S_ = () =>
    est(() => {
      const { p, isolar, interior, inclinada, livre, dupla, andar } = window.usar.getState();
      return { p, isolar, interior, inclinada, livre, dupla, andar };
    });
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
const clica = async (x, y, v) => {
    const q = await px(x, y, v);
    await p.mouse.move(...q);
    await p.mouse.click(...q);
    await p.waitForTimeout(80);
  },
  cam = () =>
    est(() => {
      const m = window.motor;
      return { giro: m.giro, az: m.az, inc: m.inc, x: m.alvo.x };
    }),
  vista = (z) =>
    est((z) => {
      for (const m of [window.planta, window.motor])
        if (m) {
          m.enquadrar();
          m.zoom *= z;
          m.desenhar();
        }
    }, z);
const arrasta = async (botao, dx, dy) => {
  await p.mouse.move(560, 460);
  await p.mouse.down({ button: botao });
  await p.mouse.move(560 + dx, 460 + dy, { steps: 5 });
  await p.mouse.up({ button: botao });
};
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  // casa A em um morro de 6 m, casa B na planície, vale entre elas
  await est(async () => {
    const { Pincelada } = await import('/src/relevo.ts'),
      s = window.usar.getState(),
      passa = (r, d, a, b) => new Pincelada(r, { modo: 'altura', ...d }).passar(a, b);
    let r = passa({}, { altura: 6, tamanho: 13, encosta: 4 }, { x: 3, y: 3 }, { x: 3, y: 3 });
    r = passa(r, { altura: 2.5, tamanho: 10, encosta: 4 }, { x: 19, y: 3 }, { x: 19, y: 3 });
    r = passa(r, { altura: -3, tamanho: 2, encosta: 3 }, { x: 11, y: -12 }, { x: 11, y: 16 });
    s.mudar((p) => {
      const amb = 'sala',
        cel = {};
      for (let y = 0; y < 5; y++) {
        for (let x = 0; x < 6; x++) cel[`${x},${y}`] = amb;
        for (let x = 16; x < 21; x++) cel[`${x},${y}`] = amb;
      }
      const o = (id, tipo, x, y) => ({ id, tipo, x, y, giro: 0, escala: 1 }),
        jan = {
          'h,1,0': 'janela',
          'h,3,5': 'janela',
          'h,17,5': 'janela',
          'v,21,2': 'janela',
          'v,6,2': 'porta',
          'v,16,2': 'porta',
        };
      return {
        ...p,
        ambientes: [
          { id: amb, nome: 'Sala', piso: 'realista/madeira', parede: 'realista/castelo' },
        ],
        andares: [
          {
            ...p.andares[0],
            relevo: r,
            celulas: cel,
            arestas: jan,
            objetos: [
              o('ta', 'tocha', 3, 0.2),
              o('tb', 'tocha', 18, 0.2),
              o('m', 'mesa', 2, 3),
              o('n', 'mesa', 19, 3),
            ],
            escadas: [
              {
                id: 'e',
                pontos: [
                  { x: 0.6, y: 4.5 },
                  { x: 0.6, y: 1.5 },
                ],
                largura: 1,
                ate: 'andar',
              },
            ],
          },
        ],
      };
    });
  });
  await ir('Copiar para cima');
  await p.keyboard.press('PageDown');
  const nivel = (x, y) => est(([x, y]) => window.motor.solo(x, y), [x, y]);
  assert.deepEqual([await nivel(3, 2), await nivel(18, 2)], [6, 2.5]);
  ok('cada casa no próprio nível');
  // ponte da porta de uma até a porta da outra
  await bt('Inclinada').click();
  await vista(1.1);
  await p.keyboard.press('t');
  await bt('Ponte de madeira').click();
  await clica(6.3, 2.5);
  await clica(15.7, 2.5);
  await p.keyboard.press('Enter');
  const ponte = (await S_()).p.caminhos[0];
  assert.deepEqual(
    ponte.pontos.map((q) => [q.x, Math.round(q.y * 2) / 2]),
    [
      [6, 2.5],
      [16, 2.5],
    ],
  );
  assert.ok((await nivel(6.1, 2.5)) > 6 && (await nivel(15.9, 2.5)) < 3.1);
  ok('ponte encosta nas duas casas e liga os dois pisos');
  await p.keyboard.press('Escape');
  await p.keyboard.press('s');
  await foto('c1_inclinada');
  await clica(2, 3);
  assert.equal(await est(() => window.usar.getState().objeto), 'm');
  await clica(19, 3);
  assert.equal(await est(() => window.usar.getState().objeto), 'n');
  await p.keyboard.press('Escape');
  ok('clique acha móveis nas duas alturas');
  await p.keyboard.press('PageUp');
  await est(() =>
    window.usar.getState().por({ pecas: { ...window.usar.getState().pecas, movel: 'mesa' } }),
  );
  await p.keyboard.press('m');
  await clica(4, 2.5);
  await clica(18, 2.5);
  const a1 = (await S_()).p.andares[1].objetos
    .slice(-2)
    .map((o) => [Math.round(o.x), Math.round(o.y)]);
  assert.ok(Math.abs(a1[0][0] - 4) <= 1 && Math.abs(a1[1][0] - 18) <= 1, JSON.stringify(a1));
  await p.keyboard.press('Escape');
  await foto('c2_andar1');
  ok('no andar de cima, o clique cai na casa certa');
  await p.keyboard.press('PageDown');
  await bt('Por fora').click();
  await foto('c3_fora');
  await ir.hora('Noite');
  await foto('c4_fora_noite');
  await bt('Interior').click();
  await foto('c5_interior_noite');
  await bt('Inclinada').click();
  await foto('c6_noite');
  await ir.hora('Dia');
  // estrutura de uma casa só
  await p.keyboard.press('q');
  const casa = p.getByLabel('Casa', { exact: true });
  await casa.selectOption('0');
  await p.locator('aside').getByRole('button', { name: 'Fundação fechada' }).click();
  assert.ok(Object.values((await S_()).p.andares[0].sustentos).every((v) => v === 'muro'));
  assert.equal((await S_()).p.andares[0].sustento, undefined);
  await foto('c7_estrutura');
  ok('estrutura diferente em cada casa');
  await p.keyboard.press('s');
  // câmera
  let c = await cam();
  assert.ok(Math.abs(c.az - Math.PI / 5) < 1e-6 && Math.abs(c.inc - 0.733) < 0.001);
  await arrasta('right', 60, 60);
  let d = await cam();
  assert.equal(d.az, c.az);
  assert.equal(d.inc, c.inc);
  assert.notEqual(d.x, c.x);
  ok('inclinada: ângulo fixo, e o botão direito move');
  await bt('Livre').click();
  let s = await S_();
  assert.deepEqual([s.livre, s.isolar, s.inclinada], [true, true, true]);
  await arrasta('right', 90, -70);
  d = await cam();
  assert.ok(Math.abs(d.az - c.az) > 0.5 && d.inc > c.inc + 0.2, JSON.stringify(d));
  const x0 = d.x;
  await arrasta('middle', 60, 0);
  d = await cam();
  assert.notEqual(d.x, x0);
  await foto('c8_livre');
  await clica(2, 3);
  assert.equal(await est(() => window.usar.getState().objeto), 'm');
  ok('livre: gira, inclina, move com o botão do meio e continua editável');
  const l = await cam();
  await p
    .getByRole('group', { name: 'O que mostrar' })
    .getByRole('button', { name: 'Por fora' })
    .click();
  s = await S_();
  assert.deepEqual([s.livre, s.isolar, s.interior], [true, false, false]);
  assert.equal((await cam()).inc, l.inc);
  await foto('c9_livre_fora');
  await bt('Inclinada').click();
  d = await cam();
  assert.ok(Math.abs(d.az - Math.PI / 5) < 1e-6 && Math.abs(d.inc - 0.733) < 0.001);
  await bt('Livre').click();
  d = await cam();
  assert.ok(Math.abs(d.giro - l.giro) < 1e-6 && Math.abs(d.inc - l.inc) < 1e-6);
  ok('sair da livre volta à isométrica, e ela lembra o ângulo');
  await bt('Planta').click();
  assert.equal((await cam()).az, 0);
  await bt('Inclinada').click();
  await bt('Lado a lado').click();
  await p.waitForTimeout(300);
  await bt('Girar para a direita').click();
  assert.equal(
    await est(() => window.motor.giro === window.planta.giro && window.motor.giro !== 0),
    true,
  );
  await bt('Voltar o giro').click();
  assert.deepEqual(await est(() => [window.planta.az, window.motor.giro]), [0, 0]);
  await foto('c10_lado');
  ok('lado a lado gira junto e volta');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  console.log('FALHOU: ' + (e.stack ?? e.message).slice(0, 700), erros);
  await foto('c_falha');
  process.exitCode = 1;
} finally {
  await b.close();
}
