// Lago redondo, beiral, telhado do cômodo, seleção de cômodos e aviso de carregamento. Antes: npm run dev. Uso: node testes/retoques.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(),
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
  aside = p.locator('aside'),
  foto = (n) => p.screenshot({ path: S + 'rt_' + n + '.png' });
const xy = (x, y, h = 0) =>
    p.evaluate(
      ([x, y, h]) => {
        const m = window.motor,
          r = m.tela.getBoundingClientRect(),
          v = m.alvo
            .clone()
            .set(x * 1.5, h, y * 1.5)
            .project(m.cam);
        return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
      },
      [x, y, h],
    ),
  clica = async (...q) => {
    await p.mouse.move(...(await xy(...q)));
    await p.mouse.click(...(await xy(...q)));
    await p.waitForTimeout(80);
  };
const amb = () =>
  est(() => {
    const s = window.usar.getState();
    return s.p.ambientes.find((a) => a.id === s.ambiente)?.nome ?? null;
  });
/** Duas salas lado a lado, em um andar só: A (0 a 4) e B (5 a 9). */
const casa = (o) =>
  p.evaluate((o) => {
    const s = window.usar.getState();
    s.mudar((q) => {
      const [A, B] = q.ambientes,
        cel = {};
      for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) cel[`${x},${y}`] = x < 5 ? 'A' : 'B';
      return {
        ...q,
        ambientes: [
          { ...A, id: 'A', nome: 'Sala A', aberto: undefined, cobertura: undefined },
          { ...B, id: 'B', nome: 'Sala B', aberto: undefined, cobertura: undefined },
        ],
        cobertura: { forma: 'quatro' },
        caminhos: [],
        noTelhado: [],
        capturas: [],
        andares: [
          {
            ...q.andares[0],
            celulas: cel,
            formas: [],
            arestas: {},
            escadas: [],
            modelos: {},
            niveis: {},
            relevo: undefined,
            objetos: o,
          },
        ],
      };
    });
    s.por({ andar: 0, ambiente: null });
    window.motor.enquadrar();
  }, o);
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'domcontentloaded',
    timeout: 25000,
  });
  await p.locator('.carregando').waitFor({ timeout: 15000 });
  await p.locator('.carregando').waitFor({ state: 'detached', timeout: 20000 });
  ok('aviso ao abrir o editor, até o mapa aparecer');
  const arq = await est(() => JSON.stringify({ ...window.usar.getState().p, nome: 'Aberto' })),
    visto = p.locator('.carregando p').textContent();
  await p
    .locator('input[accept=".json"]')
    .setInputFiles({ name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(arq) });
  assert.equal(await visto, 'Abrindo o mapa…');
  await p.locator('.carregando').waitFor({ state: 'detached', timeout: 15000 });
  assert.equal(await est(() => window.usar.getState().p.nome), 'Aberto');
  await p
    .locator('input[accept=".json"]')
    .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{') });
  await p.getByText('não é um JSON válido').waitFor();
  await p.locator('.carregando').waitFor({ state: 'detached' });
  ok('aviso ao abrir um arquivo; some também quando o arquivo está errado');

  await casa([{ id: 't', tipo: 'glb:Realista/tapete_azul.glb', x: 2.5, y: 3, giro: 0, escala: 1 }]);
  await ir('Planta');
  await ir.recolhe();
  await est(() => window.motor.enquadrar());
  await clica(1, 5.4);
  assert.equal(await amb(), 'Sala A');
  await foto('comodo');
  await bt('Fechar ajustes').click();
  assert.equal(await aside.getByText('Ambientes').count(), 0);
  await clica(1.2, 5.4);
  await aside.getByText('Ambientes').waitFor();
  ok('clicar de novo no cômodo reabre o painel fechado');
  await clica(7, 3);
  await clica(2.5, 3);
  assert.equal(await est(() => window.usar.getState().objeto), 't');
  await clica(2.5, 3);
  assert.equal(await amb(), 'Sala A');
  assert.equal(await est(() => window.usar.getState().objeto), null);
  ok('o segundo clique em uma peça passa para o cômodo');
  await ir('Inclinada');
  await est(() => {
    window.usar.getState().por({ ambiente: null });
    window.motor.enquadrar();
  });
  const parede = await est(() => {
    const m = window.motor,
      r = m.tela.getBoundingClientRect(),
      n = {};
    for (let x = 0; x < 10; x += 0.5)
      for (const [X, Y] of [
        [x + 0.25, 0],
        [x + 0.25, 6],
      ])
        for (const h of [0.6, 1.2])
          for (const d of [0.16, -0.16]) {
            const v = m.alvo
                .clone()
                .set(X * 1.5, h, Y * 1.5 + d)
                .project(m.cam),
              c = m.comodoEm(
                r.left + ((v.x + 1) / 2) * r.width,
                r.top + ((1 - v.y) / 2) * r.height,
              );
            if (c) {
              const k = `${X < 5 ? 'A' : 'B'}${c.amb}`;
              n[k] = (n[k] ?? 0) + 1;
            }
          }
    return n;
  });
  console.log('     paredes:', JSON.stringify(parede));
  assert.ok(parede.AA > 5 && parede.BB > 5);
  const [mx, my] = await est(() => {
    const m = window.motor,
      r = m.tela.getBoundingClientRect();
    for (const X of [1.5, 2.5, 3.5])
      for (const [Y, d] of [
        [0, 0.16],
        [6, 0.16],
        [0, -0.16],
      ]) {
        const v = m.alvo
            .clone()
            .set(X * 1.5, 1, Y * 1.5 + d)
            .project(m.cam),
          q = [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
        if (m.comodoEm(...q)?.amb === 'A') return q;
      }
    return [0, 0];
  });
  await p.mouse.click(mx, my);
  assert.equal(await amb(), 'Sala A');
  await foto('parede');
  ok('clicar na parede seleciona o cômodo dela');

  await ir('Por fora');
  await p.waitForTimeout(300);
  const alto = () =>
    est(() => {
      const g = window.motor.conteudo.children.filter((m) => m.name.startsWith('telhado'));
      let x = Infinity;
      for (const m of g) {
        m.geometry.computeBoundingBox();
        x = Math.min(x, m.geometry.boundingBox.min.x);
      }
      return -x;
    });
  assert.equal(await aside.getByText('Ambientes').count(), 0);
  const noTeto = async (x, y) => {
    const q = await est(
      ([x, y]) => {
        const m = window.motor,
          r = m.tela.getBoundingClientRect();
        for (let h = 7; h > 2; h -= 0.05) {
          const v = m.alvo
              .clone()
              .set(x * 1.5, h, y * 1.5)
              .project(m.cam),
            c = [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height],
            t = m.toque(...c);
          if (t?.telha && Math.hypot(t.p.x - x * 1.5, t.p.z - y * 1.5) < 0.15) return c;
        }
        return null;
      },
      [x, y],
    );
    assert.ok(q, 'telhado fora da tela');
    await p.mouse.click(...q);
    await p.waitForTimeout(80);
  };
  await noTeto(7.5, 4);
  assert.equal(await amb(), 'Sala B');
  await aside.getByRole('button', { name: 'Telhado', exact: true }).click();
  await foto('fora');
  await aside.getByLabel('Sem telhado').check();
  assert.equal(await est(() => window.usar.getState().p.ambientes[1].aberto), true);
  await aside.getByLabel('Sem telhado').uncheck();
  await aside.getByLabel('Telhado diferente do prédio').waitFor();
  ok('por fora, clicar no telhado seleciona o cômodo e a aba Telhado liga e desliga');
  await ir.tipo('Construção', 'Telhado');
  const antes = await alto();
  await aside.getByLabel('Beiral').first().fill('80');
  await aside.getByLabel('Beiral').first().press('Enter');
  await p.waitForTimeout(200);
  const depois = await alto();
  console.log('     beiral:', antes.toFixed(2), depois.toFixed(2));
  assert.ok(Math.abs(depois - antes - 0.57) < 0.02);
  await aside.getByLabel('Cômodo', { exact: true }).selectOption({ label: 'Sala A' });
  await aside.getByLabel('Sem telhado').check();
  assert.equal(await est(() => window.usar.getState().p.ambientes[0].aberto), true);
  await foto('beiral');
  await aside.getByLabel('Sem telhado').uncheck();
  ok('beiral ajustável; ter ou não telhado também na seção de telhados');

  await ir('Planta');
  await ir.tipo('Natureza', 'Água', 'Lago redondo');
  await est(() => {
    const m = window.motor;
    m.zoom *= 2.2;
    m.posicionar?.();
    m.atualizar(m.p, m.v);
  });
  await ir.recolhe();
  const [a, c] = [await xy(16, 3), await xy(19, 3)];
  await p.mouse.move(...a);
  await p.mouse.down();
  await p.mouse.move((a[0] + c[0]) / 2, a[1]);
  await p.mouse.move(...c);
  await foto('lago_previa');
  await p.mouse.up();
  await p.waitForTimeout(200);
  const l = await est(() => window.usar.getState().p.caminhos[0]);
  assert.equal(l.redondo, 6);
  assert.equal(l.largura, 6);
  assert.equal(l.pontos.length, 1);
  await aside.getByLabel('Comprimento').fill('3');
  await aside.getByLabel('Comprimento').press('Enter');
  assert.equal(await est(() => window.usar.getState().p.caminhos[0].redondo), 3);
  await foto('lago');
  await p.keyboard.press('s');
  await clica(16, 6);
  assert.equal(await est(() => window.usar.getState().caminho), null);
  await clica(18, 3);
  assert.equal(await est(() => window.usar.getState().caminho), l.id);
  await p.keyboard.press('Delete');
  assert.equal(await est(() => window.usar.getState().p.caminhos.length), 0);
  ok('lago redondo: arrastar, deixar oval, selecionar e remover');
  await ir.tipo('Natureza', 'Água', 'Rio');
  assert.equal(await est(() => window.usar.getState().trilha.redondo), undefined);
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await foto('falha');
  console.log('FALHOU: ' + (e.stack ?? e.message).slice(0, 900), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
