// Ponte livre da cidade e cruzamentos. Antes: npm run dev. Uso: node testes/cruzar.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (await b.newContext({ viewport: { width: 1300, height: 820 } })).newPage(),
  erros = [],
  ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a);
p.setDefaultTimeout(8000);
p.on('pageerror', (e) => erros.push(e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE|GL_/.test(m.text())) erros.push(m.text().slice(0, 300));
});
const ergue = () =>
    p
      .waitForTimeout(300)
      .then(() => p.waitForFunction(() => !usarCidade.getState().erguendo))
      .then(() => p.waitForTimeout(500)),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  xy = (x, y, s = 0) =>
    est(
      ([x, y, s]) => {
        const m = motorCidade,
          c = document.querySelector('canvas[aria-label="Mapa da cidade"]').getBoundingClientRect(),
          q = m.naTela({ x, y }, s);
        return [c.left + q.x, c.top + q.y];
      },
      [x, y, s],
    ),
  clica = async (x, y, s) => p.mouse.click(...(await xy(x, y, s)));
try {
  await p.goto('http://localhost:5180/cidade.html');
  await p.waitForFunction(
    () => window.usarCidade?.getState().carregando === '' && motorCidade.quadros > 1,
    null,
    { timeout: 30000 },
  );
  await bt('Menu do mapa').click();
  await p
    .getByLabel(/Tamanho/)
    .first()
    .selectOption('600')
    .catch(() => {});
  await p.keyboard.press('Escape');
  await est(() => {
    const s = usarCidade.getState();
    chao.h.fill(4);
    chao.b?.fill?.(0);
    s.mudar((r) => ({ ...r, vias: [], marcos: [], bairros: [], vazios: [] }));
    motorCidade.chaoMudou();
    const l = chao.lado;
    Object.assign(motorCidade.cam, { x: l / 2, y: l / 2, dist: 260 });
    motorCidade.pedir();
  });
  await ergue();
  const M = await est(() => chao.lado / 2);
  await p.getByRole('button', { name: /^Ruas/ }).first().click();
  await bt('Ponte').click();
  await clica(M - 50, M);
  await clica(M + 50, M);
  await p.keyboard.press('Enter');
  await ergue();
  let v = await est(() => usarCidade.getState().r.vias);
  assert.deepEqual(
    v.map((q) => q.tipo),
    ['ponte'],
  );
  assert.equal(await est(() => motorCidade.obra.pontes.length), 1);
  ok('ponte traçada em terra firme');
  await p.getByLabel('Altura das pontas').fill('20');
  await ergue();
  assert.equal((await est(() => usarCidade.getState().r.vias))[0].alta, 20);
  assert.ok((await est(() => Math.min(...motorCidade.obra.pontes[0].z))) > 23);
  ok('altura das pontas ergue a ponte');
  await est(() => usarCidade.getState().por({ f: 'selecionar', sel: null }));
  await clica(M, M);
  assert.equal(await est(() => usarCidade.getState().sel?.tipo === 'via'), false);
  await clica(M, M, 22);
  assert.equal(await est(() => usarCidade.getState().sel?.id), v[0].id);
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'testes/saida/cr_alta.png' });
  ok('clique seleciona a ponte onde ela aparece, não embaixo dela');
  const de = await xy(M - 50, M, 21);
  await p.mouse.move(...de);
  await p.mouse.down();
  await p.mouse.move(de[0] - 30, de[1] + 20, { steps: 3 });
  await p.mouse.up();
  await ergue();
  v = await est(() => usarCidade.getState().r.vias);
  const [q0] = v[0].pontos;
  assert.ok(q0.x < M - 53 && q0.x > M - 70 && q0.y > M + 1 && q0.y < M + 20, JSON.stringify(q0));
  ok('a ponta amarela pode ser arrastada');
  await est(
    (M) =>
      usarCidade.getState().mudar((r) => ({
        ...r,
        hora: 10,
        vias: [
          {
            id: 'p',
            tipo: 'ponte',
            largura: 6,
            pontos: [
              { x: M - 50, y: M },
              { x: M + 50, y: M },
            ],
          },
          {
            id: 'q',
            tipo: 'ponte',
            largura: 6,
            pontos: [
              { x: M, y: M - 50 },
              { x: M, y: M + 50 },
            ],
          },
        ],
      })),
    M,
  );
  await ergue();
  await p.waitForTimeout(300);
  const z = await est(
    (M) =>
      motorCidade.obra.pontes.map(
        (q) =>
          q.z[
            q.p.reduce(
              (m, p, i) =>
                Math.hypot(p.x - M, p.y - M) < Math.hypot(q.p[m].x - M, q.p[m].y - M) ? i : m,
              0,
            )
          ],
      ),
    M,
  );
  assert.ok(Math.abs(z[0] - z[1]) < 0.15, String(z));
  await p.screenshot({ path: 'testes/saida/cr_cruz.png' });
  ok('duas pontes livres se juntam no cruzamento');
  // rampa: clicar na ponte alta onde ela aparece e depois no chão
  await est((M) => {
    usarCidade.getState().mudar((r) => ({
      ...r,
      vias: [
        {
          id: 'p',
          tipo: 'ponte',
          largura: 6,
          alta: 18,
          pontos: [
            { x: M - 50, y: M },
            { x: M + 50, y: M },
          ],
        },
      ],
    }));
    usarCidade.getState().por({ sel: null });
  }, M);
  await ergue();
  await p.getByRole('button', { name: /^Ruas/ }).first().click();
  await bt('Ponte').click();
  const topo = await est((M) => {
    const q = motorCidade.obra.pontes[0],
      i = Math.round(q.p.length / 2);
    return q.z[i] - chao.em(q.p[i].x, q.p[i].y);
  }, M);
  await clica(M, M, topo);
  await clica(M + 60, M - 60);
  await p.keyboard.press('Enter');
  await ergue();
  let r = await est(() => {
    const q = motorCidade.obra.pontes.find((o) => o.via !== 'p');
    return {
      z: [q.z[0], q.z.at(-1)],
      p: q.p[0],
      alto: motorCidade.obra.pontes.find((o) => o.via === 'p').z,
    };
  });
  assert.ok(Math.abs(r.p.y - M) < 2 && Math.abs(r.p.x - M) < 4, JSON.stringify(r.p));
  assert.ok(r.z[0] > 21 && r.z[1] < 4.3, String(r.z));
  await p.getByText('O começo está apoiado em outra ponte.').waitFor();
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'testes/saida/cr_rampa.png' });
  ok('uma ponte desce do meio de outra bem alta até o chão');
  await p.getByLabel('Uma altura para cada ponta').check();
  await p.getByLabel('Altura do fim').fill('8');
  await ergue();
  assert.ok(
    Math.abs(
      (await est(() => motorCidade.obra.pontes.find((o) => o.via !== 'p').z.at(-1))) - 12.12,
    ) < 0.1,
  );
  ok('cada ponta pode ter a sua altura');
  await p.goto('http://localhost:5180/construcao.html');
  await p.waitForFunction(() => window.usar && !usar.getState().carregando, null, {
    timeout: 30000,
  });
  await est(() => {
    const s = usar.getState(),
      cel = [
        [0, 0],
        [0, 1],
        [14, 0],
        [14, 1],
      ],
      a = s.p.andares[0],
      ans = [0, 1, 2].map((i) => ({
        ...a,
        id: 'n' + i,
        nome: i ? i + 'º andar' : 'Térreo',
        celulas: Object.fromEntries(cel.map((k) => [k.join(), 'x'])),
        arestas: {},
        escadas: [],
        formas: [],
        objetos: [],
        relevo: undefined,
      }));
    s.mudar((q) => ({
      ...q,
      ambientes: [{ id: 'x', nome: 'Torre', piso: 'realista/lajes', parede: 'realista/castelo' }],
      andares: ans,
      caminhos: [
        {
          id: 'a',
          mat: 'ponte_pedra',
          largura: 1.5,
          pontos: [
            { x: 1, y: 1 },
            { x: 14, y: 1 },
          ],
          de: 'n2',
          ate: 'n2',
        },
      ],
    }));
    s.por({
      andar: 0,
      dupla: false,
      inclinada: false,
      isolar: true,
      ferramenta: 'caminho',
      trilha: { ...s.trilha, mat: 'ponte_pedra', largura: 1.5, redondo: undefined },
    });
    motor.enquadrar();
  });
  await p.waitForTimeout(500);
  const noChao = (x, y) =>
    est(
      ([x, y]) => {
        const t = document.querySelector('[data-testid="tela"]').getBoundingClientRect();
        let m = [0, 0],
          d = 1e9;
        for (let j = 60; j < t.height; j += 4)
          for (let i = 0; i < t.width; i += 4) {
            const q = motor.ponto(t.left + i, t.top + j, 0);
            if (q) {
              const e = Math.hypot(q.x - x, q.y - y);
              if (e < d) {
                d = e;
                m = [t.left + i, t.top + j];
              }
            }
          }
        return [...m, d];
      },
      [x, y],
    );
  await est(() => {
    motor.alvo.set(10, 0, 0);
    motor.zoom = 36;
    motor.desenhar();
  });
  await p.waitForTimeout(200);
  let q = await noChao(7, -9);
  assert.ok(q[2] < 0.5, 'chão fora da tela ' + q);
  await p.mouse.click(q[0], q[1]);
  q = await noChao(7, 1.1);
  assert.ok(q[2] < 0.5);
  await p.mouse.move(q[0], q[1]);
  await p.waitForTimeout(150);
  await p.screenshot({ path: 'testes/saida/cr_dica.png' });
  const dica = await p.locator('.medida').textContent();
  await p.mouse.click(q[0], q[1]);
  await p.waitForTimeout(300);
  r = await est(() => usar.getState().p.caminhos);
  assert.equal(r.length, 2);
  assert.equal(r[1].ate, 'n2', dica);
  await est(() =>
    usar
      .getState()
      .por({ isolar: false, inclinada: true, ferramenta: 'selecionar', caminho: null }),
  );
  await p.waitForTimeout(700);
  await p.screenshot({ path: 'testes/saida/cr_torres.png' });
  ok('na construção, a ponte sai do térreo e encosta na passarela do 2º andar');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await p.screenshot({ path: 'testes/saida/cr_falha.png' });
  console.log('FALHOU', e.message.slice(0, 700), erros.slice(0, 3));
  process.exitCode = 1;
} finally {
  await b.close();
}
