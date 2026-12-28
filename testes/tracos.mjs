// Muralhas e cavernas no editor de construções. Antes: npm run dev. Uso: node testes/tracos.mjs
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
  foto = async (n) => {
    await p.waitForTimeout(700);
    await p.screenshot({ path: `testes/saida/tr_${n}.png` });
  };
const limpa = () =>
  est(() => {
    const s = usar.getState();
    s.mudar((q) => ({
      ...q,
      ambientes: [],
      caminhos: [
        {
          id: 'c',
          pontos: [
            { x: 8, y: -7 },
            { x: 8.5, y: 0 },
            { x: 8, y: 8 },
          ],
          largura: 2,
          mat: 'realista/terra',
        },
      ],
      andares: [
        {
          ...q.andares[0],
          altura: 5,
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
      livre: false,
      isolar: true,
      ferramenta: 'selecionar',
      ambiente: null,
    });
    motor.enquadrar();
    motor.alvo.set(15, 0, 4);
    motor.zoom = 46;
    motor.desenhar();
  });
const em = (x, y) =>
    est(
      ([x, y]) => {
        const t = document.querySelector('[data-testid="tela"]').getBoundingClientRect();
        let m = [0, 0],
          d = 1e9;
        for (let j = 0; j < t.height; j += 4)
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
        return m;
      },
      [x, y],
    ),
  clica = async (x, y) => p.mouse.click(...(await em(x, y))),
  ver = (d, zoom, alvo) =>
    est(
      ([d, z, a]) => {
        usar.getState().por({ ferramenta: 'selecionar', ...d });
        motor.enquadrar();
        if (a) motor.alvo.set(...a);
        if (z) motor.zoom = z;
        motor.desenhar();
      },
      [d, zoom, alvo],
    );
try {
  await p.goto('http://localhost:5180/construcao.html');
  await p.waitForFunction(() => window.usar && !usar.getState().carregando, null, {
    timeout: 30000,
  });
  await limpa();
  await p.waitForTimeout(500);
  await p
    .getByRole('button', { name: /^Construção/ })
    .first()
    .click();
  await bt('Muralhas').click();
  await clica(1, 0);
  await clica(16, 0);
  await p.mouse.move(...(await em(16, 5)));
  await foto('previa');
  await clica(16, 5);
  await p.keyboard.press('Enter');
  const r = await est(() => {
    const q = usar.getState().p;
    return {
      n: q.andares.length,
      amb: q.ambientes.map((a) => a.nome),
      vaos: q.andares[0].formas.flatMap((f) => f.aberturas).length,
    };
  });
  assert.deepEqual(r, { n: 2, amb: ['Muralha', 'Passeio da muralha'], vaos: 4 });
  ok('traçar a muralha cria galeria, passeio e a passagem do caminho');
  await ver({}, 34, [12, 0, 3]);
  await foto('planta');
  await ver({ inclinada: true }, 26, [12, 0, 3]);
  await foto('incl');
  await ver({ inclinada: true, isolar: false }, 26, [12, 2, 3]);
  await foto('fora');
  await ver({ inclinada: true, isolar: false, interior: true });
  await foto('interior');
  await est(() => usar.getState().mudar((q) => ({ ...q, caminhos: [] })));
  assert.equal(
    await est(() => usar.getState().p.andares[0].formas.flatMap((f) => f.aberturas).length),
    0,
  );
  ok('sem o caminho, a passagem se fecha');
  await ver({
    isolar: true,
    interior: false,
    inclinada: false,
    ambiente: await est(() => usar.getState().p.ambientes[0].id),
  });
  await bt('Geral').click();
  await bt('Remover a muralha inteira').click();
  assert.equal(
    await est(
      () =>
        usar.getState().p.ambientes.length +
        usar.getState().p.andares.flatMap((a) => a.formas).length,
    ),
    0,
  );
  ok('remove a muralha de todos os andares');
  await limpa();
  await est(() => usar.getState().mudar((q) => ({ ...q, caminhos: [] })));
  await p
    .getByRole('button', { name: /^Natureza/ })
    .first()
    .click();
  await bt('Cavernas').click();
  const arrasta = async (a, z) => {
    await p.mouse.move(...(await em(...a)));
    await p.mouse.down();
    await p.mouse.move(...(await em(...z)), { steps: 4 });
  };
  await arrasta([1, -6], [11, 1]);
  await foto('cprev');
  await p.mouse.up();
  await bt('Túnel').click();
  await clica(8, -3);
  await clica(14, -2);
  await clica(18, 3);
  await p.keyboard.press('Enter');
  await bt('Salão').click();
  await arrasta([15, 1], [22, 7]);
  await p.mouse.up();
  assert.deepEqual(
    await est(() => {
      const q = usar.getState().p;
      return [q.ambientes.map((a) => a.nome), q.andares[0].formas.length];
    }),
    [['Caverna'], 3],
  );
  ok('salões e túnel viram uma caverna só');
  await ver({}, 30, [17, 0, 1]);
  await foto('cplanta');
  await ver({ inclinada: true }, 26, [17, 0, 1]);
  await foto('cincl');
  await ver({ inclinada: true, isolar: false }, 26, [17, 0, 1]);
  await foto('cfora');
  await est(() => {
    const s = usar.getState();
    const m = (f) => Math.max(...f.pontos.map((q) => q.x));
    s.por({ isolar: true, ferramenta: 'aberto' });
  });
  await est(() => {
    const s = usar.getState(),
      a = s.p.andares[0],
      T = (f) =>
        f.pontos.map((q, i) => {
          const r = f.pontos[(i + 1) % f.pontos.length];
          return Math.hypot(r.x - q.x, r.y - q.y);
        }),
      f0 = a.formas[0];
    let k = 0,
      soma = 0,
      melhor = -1e9;
    T(f0).forEach((l, i) => {
      const q = f0.pontos[i],
        v = q.y - Math.abs(q.x - 6);
      if (v > melhor) {
        melhor = v;
        k = soma;
      }
      soma += l;
    });
    const peca = (id, tipo, x, y) => ({ id, tipo, x, y, giro: 40, escala: 1 }),
      t = Object.keys(window.catalogo ?? {});
    s.mudar((q) => ({
      ...q,
      andares: [
        {
          ...a,
          formas: a.formas.map((f, i) =>
            i ? f : { ...f, aberturas: [-0.5, 0.5].map((d) => ({ s: k + d, tipo: 'aberto' })) },
          ),
          objetos: [
            peca('a', 'glb:Realista/estalagmites.glb', 3.5, -3.5),
            peca('b', 'glb:Realista/estalagmite_grande.glb', 7, -4.5),
            peca('c', 'glb:Realista/estalagmites.glb', 8.5, -1.5),
            peca('d', 'glb:Realista/mesa_redonda_grande.glb', 5, -2),
          ],
        },
      ],
    }));
  });
  await ver({ inclinada: true, isolar: false }, 22, [9, 0, 0]);
  await foto('centrada');
  await ver({ inclinada: true, isolar: true }, 16, [8, 0, -3]);
  await foto('cdentro');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await foto('falha');
  console.log('FALHOU', e.message.slice(0, 700), erros.slice(0, 3));
  process.exitCode = 1;
} finally {
  await b.close();
}
