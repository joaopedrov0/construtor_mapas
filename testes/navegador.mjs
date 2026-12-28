// Teste de ponta a ponta no Chrome instalado. Antes: npm run dev. Uso: node testes/navegador.mjs
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  c = await b.newContext({ viewport: { width: 1440, height: 860 }, acceptDownloads: true }),
  p = await c.newPage(),
  erros = [];
p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.type() + ': ' + m.text());
});
p.setDefaultTimeout(6000);
const ok = (t) => console.log('ok  ' + t),
  foto = (n) => p.waitForTimeout(250).then(() => p.screenshot({ path: S + n + '.png' })),
  est = (f) => p.evaluate(f),
  bt = (n, r = p) => r.getByRole('button', { name: n, exact: true });
// quadrado -> pixel da tela
const px = (x, y) =>
  p.evaluate(
    ([x, y]) => {
      const m = window.motor,
        r = m.tela.getBoundingClientRect(),
        v = m.alvo
          .clone()
          .set(x * 1.5, m.alvo.y, y * 1.5)
          .project(m.cam);
      return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
    },
    [x, y],
  );
const clica = async (x, y) => {
    await p.mouse.click(...(await px(x, y)));
  },
  arrasta = async (a, d) => {
    await p.mouse.move(...(await px(...a)));
    await p.mouse.down();
    await p.mouse.move(...(await px(...d)), { steps: 6 });
    await p.mouse.up();
  };
const baixa = async (f) => {
  const [d] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), f()]);
  const n = S + d.suggestedFilename();
  await d.saveAs(n);
  return n;
};
const tam = (n) => {
  const q = fs.readFileSync(n);
  return [q.readUInt32BE(16), q.readUInt32BE(20)];
};
const ir = await ajuda(p);
try {
  await p.goto('http://localhost:5180/construcao.html', { waitUntil: 'networkidle' });
  console.log(
    'gpu:',
    await est(() => {
      const g = window.motor.r.getContext(),
        e = g.getExtension('WEBGL_debug_renderer_info');
      return g.getParameter(e.UNMASKED_RENDERER_WEBGL);
    }),
  );
  await foto('1_terreo');
  await bt(/^1º andar/).click();
  await bt('Enquadrar').click();
  await foto('2_primeiro_andar');
  await ir('Inclinada');
  await bt('Enquadrar').click();
  await foto('3_inclinada_1o');
  await bt(/^Térreo/).click();
  await foto('4_inclinada_terreo');
  await ir('Prédio inteiro');
  await bt('Enquadrar').click();
  await foto('5_predio');
  await ir('De cima');
  await foto('6_predio_de_cima');
  ok('vistas');

  await ir('Novo');
  await ir('Estilizado');
  await ir('Só este andar');
  await p.keyboard.press('r');
  await arrasta([0.5, 0.5], [4.5, 3.5]);
  let r = await est(() => window.usar.getState());
  assert.equal(Object.keys(r.p.andares[0].celulas).length, 20);
  assert.equal(r.p.ambientes.length, 1);
  ok('retângulo criou ambiente de 5 × 4');
  await arrasta([5.5, 0.5], [6.5, 1.5]);
  r = await est(() => window.usar.getState());
  assert.equal(Object.keys(r.p.andares[0].celulas).length, 24);
  assert.equal(r.p.ambientes.length, 1);
  ok('novo retângulo amplia o mesmo ambiente');
  await p.getByRole('group', { name: 'Piso' }).getByRole('button', { name: 'Tapete' }).click();
  await p.locator('aside').getByRole('button', { name: 'Paredes', exact: true }).click();
  await p.getByRole('group', { name: 'Paredes' }).getByRole('button', { name: 'Tijolo' }).click();
  r = await est(() => window.usar.getState().p.ambientes[0]);
  assert.deepEqual([r.piso, r.parede], ['tapete', 'tijolo']);
  ok('troca de piso e paredes depois de desenhar');
  await bt('+ Novo').click();
  await p.keyboard.press('c');
  for (const q of [
    [0, 4],
    [5, 4],
    [5, 7],
    [3, 7],
    [3, 6],
    [0, 6],
    [0, 4],
  ])
    await clica(...q);
  r = await est(() => window.usar.getState().p);
  assert.equal(r.ambientes.length, 2);
  assert.equal(
    Object.values(r.andares[0].celulas).filter((v) => v === r.ambientes[1].id).length,
    12,
  );
  ok('contorno em L fechado no primeiro ponto');
  await p.keyboard.press('d');
  await clica(2.5, 4);
  await p.keyboard.press('j');
  await clica(2.5, 0);
  await clica(0, 5.5);
  await p.keyboard.press('w');
  await clica(3, 1.5);
  await clica(3, 0.5);
  r = await est(() => window.usar.getState().p.andares[0].arestas);
  assert.deepEqual(r, {
    'h,2,4': 'porta',
    'h,2,0': 'janela',
    'v,0,5': 'janela',
    'v,3,1': 'parede',
    'v,3,0': 'parede',
  });
  ok('porta, janela e divisória');
  await p.keyboard.press('e');
  await clica(0, 1.5);
  await clica(1, 1.5);
  await p.keyboard.press('Enter');
  assert.deepEqual(
    JSON.parse(
      await est(() =>
        JSON.stringify(window.usar.getState().p.andares[0].escadas.map((e) => e.pontos)),
      ),
    ),
    [
      [
        { x: 0, y: 1.5 },
        { x: 1, y: 1.5 },
      ],
    ],
  );
  await p.getByText(/Escada íngreme/).waitFor();
  ok('escada traçada, com aviso de íngreme');
  const n = await est(() => window.usar.getState().antes.length);
  await p.keyboard.press('Control+z');
  assert.equal(await est(() => window.usar.getState().p.andares[0].escadas.length), 0);
  await p.keyboard.press('Control+y');
  assert.equal(await est(() => window.usar.getState().p.andares[0].escadas.length), 1);
  assert.equal(await est(() => window.usar.getState().antes.length), n);
  ok('desfazer e refazer');
  await ir('Copiar para cima');
  await ir.altura(5.5);
  assert.equal(await est(() => window.usar.getState().p.andares[1].altura), 5.5);
  await bt('Enquadrar').click();
  await foto('7_copiado');
  await p.keyboard.press('PageDown');
  ok('andar copiado com altura própria');
  await p.keyboard.press('f');
  await arrasta([-0.5, -0.5], [7.5, 7.5]);
  assert.deepEqual(
    await est(() => {
      const k = window.usar.getState().p.capturas[0];
      return [k.x, k.y, k.w, k.h];
    }),
    [-1, -1, 9, 9],
  );
  await foto('8_editor');
  const cap = p.locator('.cap').first();
  await cap.locator('summary').click();
  let f = await baixa(() => bt('PNG', cap).click());
  assert.deepEqual(tam(f), [1260, 1260]);
  fs.copyFileSync(f, S + 'cap_sem_grade.png');
  await cap.getByLabel('Desenhar a grade no PNG').check();
  f = await baixa(() => bt('PNG', cap).click());
  fs.copyFileSync(f, S + 'cap_com_grade.png');
  assert.notDeepEqual(
    fs.readFileSync(S + 'cap_sem_grade.png'),
    fs.readFileSync(S + 'cap_com_grade.png'),
  );
  ok('PNG 9 × 9 a 140 px = 1260 × 1260, com e sem grade');
  f = await baixa(() => bt('UVTT', cap).click());
  const u = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.deepEqual(u.resolution, {
    map_origin: { x: 0, y: 0 },
    map_size: { x: 9, y: 9 },
    pixels_per_grid: 140,
  });
  assert.equal(u.portals.length, 3);
  assert.equal(u.portals.filter((q) => q.closed).length, 1);
  const im = Buffer.from(u.image, 'base64');
  assert.deepEqual([im.readUInt32BE(16), im.readUInt32BE(20)], [1260, 1260]);
  assert.deepEqual(im, fs.readFileSync(S + 'cap_sem_grade.png'));
  ok(`UVTT: ${u.line_of_sight.length} paredes, 3 aberturas, imagem sem grade`);
  f = await baixa(() => p.keyboard.press('Control+s'));
  const antes = await est(() => JSON.stringify(window.usar.getState().p));
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  assert.equal(await est(() => JSON.stringify(window.usar.getState().p)), antes);
  ok('recarregar a página mantém o projeto');
  await ir('Novo');
  await ir('Estilizado');
  await p.locator('input[type=file]').setInputFiles(f);
  await p.waitForFunction(() => window.usar.getState().p.capturas.length === 1);
  assert.equal(await est(() => JSON.stringify(window.usar.getState().p)), antes);
  await p
    .locator('input[type=file]')
    .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{oi') });
  await p.getByText('O arquivo não é um JSON válido.').waitFor();
  ok('salvar e abrir arquivo; arquivo ruim é recusado');

  await ir('Exemplo');
  await p.keyboard.press('f');
  const caps = await est(() => window.usar.getState().p.capturas.length);
  for (let i = 0; i < caps; i++) {
    const k = p.locator('.cap').nth(i);
    await k.locator('summary').click();
    f = await baixa(() => bt('PNG', k).click());
    fs.copyFileSync(f, S + 'exemplo_' + i + '.png');
  }
  ok('capturas do exemplo (' + tam(S + 'exemplo_0.png').join(' × ') + ' na maior, em blocos)');
  // carga: 10 mil quadrados com paredes, em 4 andares
  r = await est(async () => {
    const s = window.usar.getState(),
      am = s.p.ambientes,
      cel = {};
    for (let y = 0; y < 50; y++)
      for (let x = 0; x < 50; x++)
        cel[x + ',' + y] = am[(((x / 5) | 0) + ((y / 5) | 0)) % am.length].id;
    const an = [0, 1, 2, 3].map((i) => ({
      id: 'z' + i,
      nome: 'z' + i,
      altura: 3,
      celulas: cel,
      arestas: {},
      escadas: [],
      formas: [],
      objetos: [],
    }));
    s.abrir({ ...s.p, andares: an, capturas: [] });
    const q = [
        ['um andar', { andar: 3, isolar: true }],
        ['prédio inteiro', { isolar: false }],
      ],
      sai = [];
    for (const [n, v] of q) {
      window.usar.getState().por(v);
      window.motor.enquadrar();
      await new Promise((r) => setTimeout(r, 600));
      const t = performance.now();
      let k = 0;
      await new Promise((f) => {
        const g = () => {
          window.motor.mover(1, 0);
          ++k < 60 ? requestAnimationFrame(g) : f();
        };
        g();
      });
      sai.push(
        `${n}: montar ${window.motor.tempoMontagem.toFixed(0)} ms, ${(60000 / (performance.now() - t)).toFixed(0)} quadros/s, ${window.motor.r.info.render.triangles} triângulos`,
      );
    }
    return sai;
  });
  console.log('carga 10 mil quadrados:', r);
  await foto('9_carga');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  console.log('FALHOU:', e.message.slice(0, 900));
  console.log('erros:', erros);
  await p.screenshot({ path: S + 'falha.png' });
  process.exitCode = 1;
} finally {
  await b.close();
}
