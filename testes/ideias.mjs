// Medidas no cursor, mesa redonda, árvores da região e paleta de casas. Antes: npm run dev. Uso: node testes/ideias.mjs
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
const bt = (n) => p.getByRole('button', { name: n, exact: true }),
  foto = (n) => p.screenshot({ path: `testes/saida/id_${n}.png` });
const media = () =>
  est(() => {
    const c = motorCidade.casas[1].instanceColor.array,
      s = [0, 0, 0];
    for (let i = 0; i < c.length; i++) s[i % 3] += (c[i] / c.length) * 3;
    return s;
  });
try {
  // ---- construção
  await p.goto('http://localhost:5180/construcao.html');
  await p.waitForFunction(() => window.usar && !usar.getState().carregando, null, {
    timeout: 30000,
  });
  await est(() => {
    const s = usar.getState();
    s.mudar((q) => ({
      ...q,
      ambientes: [],
      caminhos: [],
      andares: [
        {
          ...q.andares[0],
          celulas: {},
          arestas: {},
          formas: [],
          escadas: [],
          objetos: [],
          relevo: undefined,
        },
      ],
    }));
    s.por({
      andar: 0,
      dupla: false,
      inclinada: false,
      isolar: true,
      ferramenta: 'retangulo',
      ambiente: null,
    });
    motor.enquadrar();
    motor.alvo.set(12, 0, 6);
    motor.zoom = 40;
    motor.desenhar();
  });
  await p.waitForTimeout(400);
  const em = (x, y) =>
      est(
        ([x, y]) => {
          const t = document.querySelector('[data-testid="tela"]').getBoundingClientRect();
          let m = [0, 0],
            d = 1e9;
          for (let j = 40; j < t.height; j += 5)
            for (let i = 0; i < t.width; i += 5) {
              const q = motor.ponto(t.left + i, t.top + j, 0);
              if (q) {
                const e = Math.hypot(q.x - x, q.y - y);
                if (e < d) {
                  d = e;
                  m = [t.left + i, t.top + j];
                }
              }
            }
          return m;
        },
        [x, y],
      ),
    nota = p.locator('.medida');
  const a = await em(2.5, -1.5),
    z = await em(9.5, 2.5);
  await p.mouse.move(...a);
  await p.mouse.down();
  await p.mouse.move(...z, { steps: 4 });
  assert.match(await nota.textContent(), /^8 × 5 .* 12 × 7,5 m$/);
  const q = await nota.boundingBox();
  assert.ok(Math.hypot(q.x - z[0], q.y - z[1]) < 45, JSON.stringify([q, z]));
  await foto('medida');
  await p.mouse.up();
  await p.mouse.move(z[0] + 40, z[1]);
  assert.equal(await nota.textContent(), '');
  ok('o tamanho do retângulo aparece ao lado do cursor e some ao soltar');
  await est(() => {
    const s = usar.getState(),
      an = s.p.andares[0];
    s.mudar((q) => ({
      ...q,
      andares: [
        {
          ...an,
          objetos: [
            {
              id: 'm',
              tipo:
                Object.keys(window.catalogo ?? {}).find((k) => /mesa_redonda_grande/.test(k)) ??
                'Realista/mesa_redonda_grande',
              x: 5,
              y: 1,
              giro: 0,
              escala: 1,
            },
          ],
        },
      ],
    }));
  });
  await p
    .getByRole('button', { name: /^Mobília/ })
    .first()
    .click();
  await p.getByText('Mesas', { exact: true }).first().click();
  await p
    .getByRole('button', { name: /Mesa redonda grande/ })
    .first()
    .click();
  await p.mouse.move(...(await em(4, 0)));
  await p.mouse.down();
  await p.mouse.up();
  await p.waitForTimeout(500);
  const o = await est(() => usar.getState().p.andares[0].objetos.at(-1));
  assert.match(o.tipo, /mesa_redonda_grande/);
  await est((t) => {
    const s = usar.getState(),
      an = s.p.andares[0];
    s.mudar((q) => ({
      ...q,
      andares: [{ ...an, objetos: [{ id: 'm', tipo: t, x: 5, y: 1, giro: 0, escala: 1 }] }],
    }));
    s.por({ inclinada: true, ferramenta: 'selecionar', objeto: null });
    motor.enquadrar();
  }, o.tipo);
  await p.waitForTimeout(900);
  await foto('mesa');
  await est(() => {
    motor.alvo.set(7.5, 0, 1.5);
    motor.zoom = 6;
    motor.desenhar();
  });
  await p.waitForTimeout(400);
  await foto('mesa2');
  ok('mesa redonda grande está em Mobília › Mesas');
  // ---- região
  await p.goto('http://localhost:5180/regiao.html');
  await p.waitForFunction(
    () => window.usarRegiao?.getState().carregando === '' && motorRegiao.quadros > 1,
    null,
    { timeout: 30000 },
  );
  const n = () => est(() => motorRegiao.arvores.map((l) => l.count)),
    n0 = await n();
  assert.ok(n0[0] > 50 && n0[1] > 50, String(n0));
  await p
    .getByRole('button', { name: /^Climas/ })
    .first()
    .click();
  await bt('Floresta').click();
  await bt('Só copas redondas').click();
  await p.waitForTimeout(400);
  assert.equal((await n())[0], 0);
  await foto('copas');
  await bt('Só pinheiros').click();
  await p.waitForTimeout(400);
  assert.equal((await n())[1], 0);
  await bt('Árvores misturadas').click();
  await p.waitForTimeout(400);
  assert.deepEqual(await n(), n0);
  ok('a região aceita só copas, só pinheiros ou os dois');
  await est(() => {
    const m = usarRegiao
      .getState()
      .r.marcos.find((q) => q.tipo === 'capital' || q.tipo === 'cidade');
    Object.assign(motorRegiao.cam, { x: m.x, y: m.y, dist: 11 });
    motorRegiao.pedir();
  });
  await p
    .getByRole('button', { name: /^(Cena|Ambiente)/ })
    .first()
    .click();
  await bt('Cores').click();
  await p.waitForTimeout(400);
  await foto('reg0');
  await bt('Branco e azul').click();
  await p.waitForTimeout(600);
  assert.deepEqual(await est(() => usarRegiao.getState().r.tons), {
    parede: '#f1efe8',
    telhado: '#2f6fa8',
  });
  await foto('reg1');
  ok('paleta de casas e telhados na região');
  // ---- cidade
  await p.goto('http://localhost:5180/cidade.html');
  await p.waitForFunction(
    () => window.usarCidade?.getState().carregando === '' && motorCidade.quadros > 1,
    null,
    { timeout: 30000 },
  );
  await p.waitForFunction(() => !usarCidade.getState().erguendo);
  await est(() => {
    motorCidade.cam.dist = 330;
    motorCidade.pedir();
  });
  await p
    .getByRole('button', { name: /^Ambiente/ })
    .first()
    .click();
  await bt('Cores').click();
  await p.waitForTimeout(500);
  await foto('cid0');
  const m0 = await media();
  await bt('Branco e azul').click();
  await p.waitForTimeout(700);
  await foto('cid1');
  const m1 = await media();
  assert.ok(m1[2] - m1[0] > m0[2] - m0[0] + 0.1, JSON.stringify([m0, m1]));
  const n1 = await est(() => usarCidade.getState().r.bairros.find((b) => b.tipo === 'comercial').n);
  await est(
    (n) => usarCidade.getState().por({ f: 'selecionar', sel: { tipo: 'bairro', id: String(n) } }),
    n1,
  );
  await p.locator('aside').getByLabel('Cor do telhado').fill('#c02020');
  await p.waitForTimeout(600);
  assert.deepEqual(
    await est((n) => usarCidade.getState().r.bairros.find((b) => b.n === n).tons, n1),
    { telhado: '#c02020' },
  );
  await foto('cid2');
  await p.locator('aside').getByRole('button', { name: 'Telhados: voltar à cor de antes' }).click();
  assert.equal(
    await est((n) => usarCidade.getState().r.bairros.find((b) => b.n === n).tons, n1),
    undefined,
  );
  ok('paleta na cidade, com cor própria em um bairro');
  const tons = () =>
      est(() => {
        const c = motorCidade.casas[1].instanceColor.array,
          l = [];
        for (let i = 0; i < c.length; i += 3)
          l.push(Math.cbrt(c[i] * 0.2 + c[i + 1] * 0.7 + c[i + 2] * 0.1));
        const m = l.reduce((a, b) => a + b) / l.length;
        return Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / l.length) / m;
      }),
    d6 = await tons();
  await est(() => usarCidade.getState().mudar((r) => ({ ...r, tons: { ...r.tons, varia: 0 } })));
  await p.waitForTimeout(500);
  const d0 = await tons();
  assert.ok(d6 > 0.08 && d6 > d0 * 2, JSON.stringify([d6, d0]));
  ok('as casas têm a mesma cor em tonalidades diferentes');
  await est(() =>
    usarCidade.getState().mudar((r) => ({ ...r, tons: { parede: '#ece3d0', telhado: '#b5562f' } })),
  );
  await est(() => usarCidade.getState().por({ sel: null }));
  await p.waitForTimeout(500);
  await foto('cid3');
  const arv = () => est(() => motorCidade.arvores.map((l) => l.count)),
    a0 = await arv();
  await p
    .getByRole('button', { name: /^Terreno/ })
    .first()
    .click();
  await bt('Mata').click();
  await bt('Só pinheiros').click();
  await p.waitForTimeout(400);
  assert.deepEqual(await arv(), [a0[0] + a0[1], 0]);
  await est(() => {
    motorCidade.cam.dist = 900;
    motorCidade.pedir();
  });
  await p.waitForTimeout(500);
  await foto('cid4');
  await bt('Só copas redondas').click();
  await p.waitForTimeout(400);
  assert.deepEqual(await arv(), [0, a0[0] + a0[1]]);
  ok('a cidade aceita só copas, só pinheiros ou os dois');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await foto('falha');
  console.log('FALHOU', e.message.slice(0, 700), erros.slice(0, 3));
  process.exitCode = 1;
} finally {
  await b.close();
}
