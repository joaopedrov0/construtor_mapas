// Escada traçada, altura do piso, paredes baixas e varanda, pelo mouse. Antes: npm run dev. Uso: node testes/niveis.mjs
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
const an = () =>
    est(() => {
      const s = window.usar.getState();
      return s.p.andares[s.andar];
    }),
  noPainel = (n) => p.locator('aside').getByRole('button', { name: n, exact: true });
const ir = await ajuda(p);
try {
  await p.goto('http://localhost:5180/construcao.html', { waitUntil: 'networkidle' });
  await ir('Novo');
  await p.keyboard.press('r');
  await arrasta([0.5, 0.5], [9.5, 7.5]);
  await bt('Enquadrar').click();
  await p.waitForTimeout(300);
  await p.keyboard.press('n');
  await arrasta([6.5, 0.5], [9.5, 3.5]);
  let a = await an();
  assert.equal(Object.keys(a.niveis).length, 16);
  assert.equal(a.niveis['6,0'], 0.5);
  ok('área levantada em 50 cm');
  await arrasta([6.5, 0.5], [9.5, 3.5]);
  assert.equal(Object.keys((await an()).niveis).length, 0);
  await p.keyboard.press('Control+z');
  assert.equal(Object.keys((await an()).niveis).length, 16);
  ok('repetir devolve ao nível, e desfazer funciona');
  await p.keyboard.press('e');
  await clica(4, 2);
  await clica(6, 2);
  await p.mouse.move(...(await px(6, 2)));
  await p
    .locator('.medida')
    .getByText(/sobe 0,5 m/)
    .waitFor();
  await clica(6, 2);
  assert.equal((await an()).escadas.length, 1);
  await noPainel('Traçar outra').waitFor();
  await p.getByText(/Sobe 0,5 m em 3 degraus/).waitFor();
  ok('escada curta para sozinha no piso alto');
  await noPainel('Traçar outra').click();
  for (const q of [
    [0.5, 7.5],
    [0.5, 3.5],
    [3.5, 3.5],
  ])
    await clica(...q);
  await foto('n1_tracando');
  await p.keyboard.press('Enter');
  a = await an();
  assert.equal(a.escadas.length, 2);
  assert.equal(a.escadas[1].pontos.length, 3);
  const passos = async () =>
      +(await p.getByText(/^Sobe .* degraus/).innerText()).match(/em (\d+) degraus/)[1],
    p3 = await passos();
  ok('escada com curva traçada em três cliques');
  await ir.altura(6);
  assert.ok((await passos()) > p3);
  await ir.altura(3);
  assert.equal(await passos(), p3);
  ok('andar mais alto ganha degraus, sem esticar');
  await noPainel('Curva').click();
  const larg = p.getByLabel('Largura', { exact: true });
  await larg.fill('1.5');
  await larg.press('Enter');
  a = await an();
  assert.deepEqual([a.escadas[1].cantos, a.escadas[1].largura], ['curva', 1.5]);
  ok('forma e largura mudam depois de pronta');
  await noPainel('Traçar outra').click();
  await noPainel('Caracol').click();
  await p.keyboard.press('g');
  await clica(4, 6);
  await clica(5, 6);
  a = await an();
  assert.deepEqual([a.escadas.length, a.escadas[2].caracol], [3, -1]);
  await p.keyboard.press('Delete');
  assert.equal((await an()).escadas.length, 2);
  ok('caracol em dois cliques, G inverte, Delete remove');
  await p.keyboard.press('s');
  await clica(5, 2);
  await p.getByText('Escada selecionada').waitFor();
  await p.keyboard.press('x');
  await clica(5, 2);
  assert.equal((await an()).escadas.length, 1);
  ok('selecionar e apagar escada com um clique');
  await ir('Copiar para cima');
  await p.keyboard.press('e');
  await noPainel('Patamar').click();
  await clica(12, 5);
  await clica(12, 1);
  await p.keyboard.press('Enter');
  await p.getByText('A escada passa por um lugar sem piso.').waitFor();
  assert.equal((await an()).escadas.length, 0);
  ok('no andar de cima, recusa escada no ar');
  await p.keyboard.press('r');
  await bt('+ Novo').click();
  await arrasta([10.5, 2.5], [12.5, 5.5]);
  await p.locator('aside').getByRole('button', { name: 'Telhado', exact: true }).click();
  await p.getByLabel('Sem telhado (varanda, terraço)').check();
  await p.keyboard.press('b');
  await ir.tipo('Construção', 'Cercas e muretas', /^Cerca/);
  await p.getByRole('button', { name: /^Cercar Ambiente/ }).click();
  a = await an();
  assert.equal(Object.values(a.arestas).filter((t) => t === 'baixa').length, 10);
  assert.ok(Object.values(a.modelos).every((m) => m.tipo === 'madeira'));
  ok('varanda cercada de uma vez');
  await ir.tipo('Construção', 'Cercas e muretas', 'Mureta');
  await ir.recolhe();
  await clica(13, 3.5);
  a = await an();
  assert.equal(a.arestas['v,13,3'], 'baixa');
  assert.equal(a.modelos['v,13,3'], undefined);
  await clica(13, 3.5);
  assert.equal((await an()).arestas['v,13,3'], undefined);
  await clica(13, 3.5);
  await p.keyboard.press('d');
  await clica(10, 3.5);
  await bt('Enquadrar').click();
  await foto('n2_varanda');
  ok('trecho trocado por mureta, e porta para a varanda');
  // parede no caminho: avisa antes e depois de concluir, e some quando vira porta
  await p.evaluate(() => {
    const s = window.usar.getState(),
      cel = {};
    for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) cel[`${x},${y}`] = s.p.ambientes[0].id;
    const a = s.p.andares[0];
    window.antes = s.p;
    s.por({ andar: 0 });
    s.mudar((p) => ({
      ...p,
      andares: [
        {
          ...a,
          celulas: cel,
          niveis: {},
          escadas: [],
          arestas: Object.fromEntries([0, 1, 2, 3, 4, 5].map((y) => [`v,5,${y}`, 'parede'])),
          modelos: {},
        },
      ],
    }));
  });
  await bt('Enquadrar').click();
  await p.keyboard.press('e');
  if (await noPainel('Traçar outra').count()) await noPainel('Traçar outra').click();
  await noPainel('Patamar').click();
  await clica(1.5, 2.5);
  await p.mouse.move(...(await px(8.5, 2.5)));
  await p
    .locator('.medida')
    .getByText(/atravessa uma parede/)
    .waitFor();
  await foto('n4_parede');
  await clica(8.5, 2.5);
  await p.keyboard.press('Enter');
  await p
    .locator('.aviso')
    .getByText(/^A escada atravessa uma parede/)
    .waitFor();
  await p.locator('aside [role=alert]').waitFor();
  await foto('n5_parede');
  await p.evaluate(() =>
    window.usar.getState().mudar((p) => ({
      ...p,
      andares: p.andares.map((a) => ({
        ...a,
        arestas: { ...a.arestas, 'v,5,1': 'porta', 'v,5,2': 'porta', 'v,5,3': 'porta' },
      })),
    })),
  );
  await p.locator('aside [role=alert]').waitFor({ state: 'detached' });
  await p.evaluate(() => window.usar.getState().mudar(() => window.antes));
  ok('escada que atravessa parede avisa no traçado, ao concluir e no painel');
  await p.waitForTimeout(700);
  await p.reload({ waitUntil: 'networkidle' });
  assert.deepEqual(
    await est(() => {
      const s = window.usar.getState().p;
      return [
        s.andares[0].escadas.length,
        Object.keys(s.andares[0].niveis).length,
        s.ambientes[1].aberto,
      ];
    }),
    [1, 16, true],
  );
  ok('tudo volta depois de recarregar');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await p.screenshot({ path: S + 'n_falha.png' });
  console.log('FALHOU', e.message.slice(0, 900), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
