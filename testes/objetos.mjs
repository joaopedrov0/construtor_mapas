// Teste de ponta a ponta no Chrome instalado. Antes: npm run dev. Uso: node testes/objetos.mjs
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
  const an = () => est(() => window.usar.getState().p.andares[window.usar.getState().andar]),
    obj = async (t) => (await an()).objetos.filter((o) => o.tipo === t),
    perto = (a, b, e = 0.06) => assert.ok(Math.abs(a - b) <= e, `${a} longe de ${b}`);
  await p.goto('http://localhost:5180/construcao.html', { waitUntil: 'networkidle' });
  await foto('o1_exemplo_terreo');
  await ir('Inclinada');
  await foto('o2_exemplo_inclinada');
  await bt(/^1º andar/).click();
  await foto('o3_biblioteca_inclinada');
  await ir('De cima');
  await foto('o4_biblioteca');
  await bt(/^2º andar/).click();
  await foto('o5_quarto');
  await ir('Inclinada');
  await ir('Prédio inteiro');
  await bt('Enquadrar').click();
  await foto('o6_predio');
  await ir('De cima');
  ok('vistas do exemplo mobiliado');
  await ir('Novo');
  await ir('Estilizado');
  await ir('Só este andar');
  await p.keyboard.press('r');
  await arrasta([0.5, 0.5], [5.5, 5.5]);
  await p.keyboard.press('i');
  await arrasta([6, 3], [8, 3]);
  let a = await an();
  assert.equal(a.formas.length, 1);
  assert.equal(a.formas[0].amb, a.celulas['0,0']);
  ok('círculo se junta ao ambiente aberto');
  await bt('+ Novo').click();
  await p.keyboard.press('c');
  for (const q of [
    [0, 6],
    [4, 6],
    [2, 9],
    [0, 8],
    [0, 6],
  ])
    await clica(...q);
  a = await an();
  assert.equal(a.formas.length, 2);
  assert.equal(await est(() => window.usar.getState().p.ambientes.length), 2);
  ok('contorno com diagonais cria ambiente');
  await p.keyboard.press('c');
  for (const q of [
    [5, 6],
    [7, 8],
    [7, 6],
    [5, 8],
    [5, 6],
  ])
    await clica(...q);
  assert.equal((await an()).formas.length, 2);
  await p.getByText('O contorno cruza com ele mesmo').waitFor();
  ok('contorno cruzado é recusado');
  await p.keyboard.press('l');
  await clica(1, 1);
  await clica(3, 3);
  await clica(3, 3);
  a = await an();
  assert.equal(a.formas[2].fechada, false);
  await p.keyboard.press('d');
  await clica(2, 2);
  await clica(3, 7.5);
  a = await an();
  assert.equal(a.formas[2].aberturas[0].tipo, 'porta');
  assert.equal(a.formas[1].aberturas[0].tipo, 'porta');
  ok('parede livre e portas em diagonais');
  await p.keyboard.press('j');
  await clica(8, 3);
  assert.equal((await an()).formas[0].aberturas[0].tipo, 'janela');
  ok('janela na parede curva');
  await foto('o7_formas');
  await p.keyboard.press('m');
  await foto('o8_paleta');
  await clica(4.5, 4.5);
  await ir.tipo('Mobília', 'Armários e baús');
  await p.getByRole('button', { name: 'Estante de livros' }).click();
  await clica(4.4, 0.3);
  await p.keyboard.press('o');
  await clica(4.8, 4.4);
  await p.getByRole('button', { name: 'Taça', exact: true }).click();
  await clica(4.17, 4.61);
  await ir.tipo('Mobília', 'Livros');
  await p.getByRole('button', { name: 'Pilha de livros' }).click();
  await clica(2.33, 4.87);
  await p.keyboard.press('k');
  await clica(1.5, 4.5);
  let [m] = await obj('mesa'),
    [t] = await obj('taca'),
    [e] = await obj('estante');
  perto(m.x, 4.5);
  perto(e.y, 0.1 + 0.4 / 1.5 / 2, 0.001);
  perto(t.x, 4.17);
  perto(t.y, 4.61);
  assert.equal((await obj('coluna')).length, 1);
  ok('móveis na malha, estante encostada na parede, pequenos fora da malha');
  await p.keyboard.press('s');
  await arrasta([4.5, 4.7], [4.5, 3.2]);
  const [m2] = await obj('mesa'),
    [t2] = await obj('taca');
  perto(m2.y, 3, 0.51);
  assert.notEqual(m2.y, m.y);
  perto(t2.y - t.y, m2.y - m.y, 1e-6);
  await foto('o9_selecionado');
  ok('arrastar a mesa leva a taça');
  await p.keyboard.press('g');
  const [m3] = await obj('mesa'),
    [t3] = await obj('taca');
  assert.equal(m3.giro, 90);
  perto(Math.hypot(t3.x - m3.x, t3.y - m3.y), Math.hypot(t2.x - m2.x, t2.y - m2.y), 1e-6);
  await p.keyboard.press('Control+d');
  assert.equal((await obj('mesa')).length, 2);
  assert.equal((await obj('taca')).length, 2);
  await p.keyboard.press('Delete');
  assert.equal((await obj('mesa')).length, 1);
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  assert.equal((await obj('taca')).length, 1);
  ok('girar, duplicar, remover e desfazer');
  await ir('Inclinada');
  await p.waitForTimeout(150);
  const topo = await est(() => {
    const o = window.usar.getState().p.andares[0].objetos.find((q) => q.tipo === 'taca'),
      g = window.motor,
      r = g.tela.getBoundingClientRect(),
      v = g.alvo
        .clone()
        .set(o.x * 1.5, g.alvo.y + 0.9, o.y * 1.5)
        .project(g.cam);
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
  });
  await p.mouse.click(...topo);
  assert.equal(
    await est(() => {
      const s = window.usar.getState();
      return s.p.andares[0].objetos.find((o) => o.id === s.objeto)?.tipo;
    }),
    'taca',
  );
  await foto('o10_inclinada');
  ok('na vista inclinada, o clique acerta a taça em cima da mesa');
  await ir('De cima');
  await p.keyboard.press('x');
  await clica(1.5, 4.5);
  assert.equal((await obj('coluna')).length, 0);
  assert.ok((await an()).celulas['1,4']);
  await clica(1.5, 1.5);
  assert.equal((await an()).formas.length, 2);
  ok('apagar só o objeto, e só a parede livre');
  await ir('Andar vazio acima');
  await p.keyboard.press('m');
  await clica(3.5, 3.5);
  assert.equal((await an()).objetos.length, 0);
  await p.getByText('Não há piso nesse ponto do andar.').waitFor();
  await p.keyboard.press('Escape');
  ok('não deixa móvel flutuando em andar de cima');
  const g = await est(() => JSON.stringify(window.usar.getState().p));
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  assert.equal(await est(() => JSON.stringify(window.usar.getState().p)), g);
  ok('recarregar mantém formas e objetos');
  await ir('Exemplo');
  await p.keyboard.press('f');
  const k = p.locator('.cap').nth(1);
  await k.locator('summary').click();
  let f = await baixa(() => bt('UVTT', k).click());
  const u = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.equal(u.lights.length, 9);
  ok(
    `UVTT do térreo: ${u.line_of_sight.length} linhas, ${u.portals.length} aberturas, ${u.lights.length} luzes, ${u.objects_line_of_sight.length} móveis altos`,
  );
  console.log(
    'carga:',
    await est(async () => {
      const s = window.usar.getState(),
        a = s.p.andares[0],
        l = [];
      for (let i = 0; i < 20; i++)
        for (const o of a.objetos)
          l.push({ ...o, id: o.id + i, x: o.x + (i % 5) * 16, y: o.y + ((i / 5) | 0) * 12 });
      s.mudar((p) => ({ ...p, andares: [{ ...a, objetos: l }] }));
      await new Promise((r) => setTimeout(r, 400));
      window.motor.enquadrar();
      const t = performance.now();
      let k = 0;
      await new Promise((f) => {
        const g = () => {
          window.motor.mover(1, 0);
          ++k < 60 ? requestAnimationFrame(g) : f();
        };
        g();
      });
      return `${l.length} objetos: montar ${window.motor.tempoMontagem.toFixed(0)} ms, ${(60000 / (performance.now() - t)).toFixed(0)} quadros/s, ${window.motor.r.info.render.triangles} triângulos`;
    }),
  );
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  console.log('FALHOU:', e.message.slice(0, 900));
  console.log('erros:', erros);
  await p.screenshot({ path: S + 'falha_objetos.png' });
  process.exitCode = 1;
} finally {
  await b.close();
}
