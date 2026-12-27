// Ordem de turnos na mesa, pelo mouse. Antes: npm run dev. Uso: node testes/turnos.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  cx = await b.newContext({ viewport: { width: 1440, height: 900 } }),
  erros = [];
const olha = (p) => {
    p.on('pageerror', (e) => erros.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.text());
    });
    p.setDefaultTimeout(9000);
    return p;
  },
  p = olha(await cx.newPage());
const ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  foto = (n, q = p) => q.waitForTimeout(500).then(() => q.screenshot({ path: S + n + '.png' })),
  M = () =>
    est(() => {
      const s = window.usarMesa.getState();
      return { ...s.mesa.combate, sel: s.sel, andar: s.andar, f: s.mesa.fichas };
    }),
  pronta = (q) =>
    q.waitForFunction(
      () => window.usarMesa?.getState().mesa && !window.usarMesa.getState().carregando,
      null,
      { timeout: 40000 },
    );
const px = (x, y) =>
  est(
    ([x, y]) => {
      const m = window.motorMesa,
        r = m.tela.getBoundingClientRect();
      m.posicionarJa();
      const h = m.solo(x, y),
        q = m.alvo
          .clone()
          .set(x * 1.5, m.alvo.y + h, y * 1.5)
          .project(m.cam);
      return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height];
    },
    [x, y],
  );
const leva = async (a, z) => {
  await p.mouse.move(...(await px(...a)));
  await p.mouse.down();
  const q = await px(...z);
  await p.mouse.move(q[0] - 9, q[1]);
  await p.mouse.move(...q);
  const nota = await p.locator('.medida').textContent();
  await p.mouse.up();
  await p.waitForTimeout(900);
  return nota;
};
try {
  await p.goto('http://localhost:5180/mesa.html');
  await bt('Usar o exemplo').click();
  await pronta(p);
  await est(() => {
    const s = window.usarMesa.getState(),
      [t, c] = s.mesa.p.andares.map((a) => a.id),
      f = (id, nome, lado, cor, x, y, k = {}) => ({
        id,
        nome,
        lado,
        cor,
        x,
        y,
        tam: 1,
        andar: t,
        visao: 24,
        passo: 6,
        ...k,
      });
    window.usarMesa.setState({
      mesa: {
        ...s.mesa,
        fichas: [
          f('l', 'Lia Ventos', 'jogador', '#3f8fd6', 3.5, 5.5, { bonus: 2 }),
          f('b', 'Bram', 'jogador', '#4c9a5b', 4.5, 6.5),
          f('g', 'Goblin', 'inimigo', '#c8463c', 7.5, 5.5, { vida: 7, vidaMax: 7 }),
          f('o', 'Espião', 'inimigo', '#c8463c', 6.5, 3.5, { oculta: true }),
          f('x', 'Ogro', 'inimigo', '#c8463c', 4.5, 4.5, { andar: c }),
        ],
      },
    });
  });
  await bt('Rolar iniciativa e começar').click();
  let c = await M();
  assert.equal(c.ordem.length, 5);
  assert.equal(c.rodada, 1);
  for (const [n, v] of [
    ['Lia Ventos', 25],
    ['Goblin', 24],
    ['Espião', 23],
    ['Bram', 22],
    ['Ogro', 21],
  ]) {
    const i = p.getByLabel('Iniciativa de ' + n);
    await i.fill(String(v));
    await i.press('Enter');
  }
  c = await M();
  assert.equal(c.ordem.map((o) => o.id).join(''), 'lgobx');
  ok('rola a iniciativa, e trocar os números reordena');
  while ((await M()).vez !== 'l') await bt('Próxima vez').click();
  while ((await M()).rodada > 1) await bt('Voltar a vez').click();
  while ((await M()).vez !== 'l') await bt('Voltar a vez').click();
  await p.keyboard.press('Escape');
  await foto('t1_mestre');
  assert.equal(
    await p
      .locator('.faixa [aria-current] > button')
      .evaluate((e) => getComputedStyle(e).backgroundColor),
    'rgb(255, 194, 61)',
  );
  let nota = await leva([3.5, 5.5], [5.5, 5.5]);
  assert.match(nota, /Sobram 6 m nesta vez/);
  c = await M();
  assert.equal(c.andou, 2);
  await p.getByText('andou 3 m de 9 m').waitFor();
  nota = await leva([5.5, 5.5], [3.5, 6.5]);
  assert.match(nota, /Sobram 3 m/);
  await p.keyboard.press('Control+z');
  assert.equal((await M()).andou, 2);
  ok('conta o que a ficha da vez já andou: ' + nota.replace('\n', ' · '));
  const [j] = await Promise.all([cx.waitForEvent('page'), bt('Tela dos jogadores').click()]);
  olha(j);
  await j.setViewportSize({ width: 1280, height: 720 });
  await pronta(j);
  const J = () =>
    j.evaluate(() => ({
      nomes: [...document.querySelectorAll('.faixa li > *')].map((e) => e.title),
      vez: document.querySelector('.faixa [aria-current] span')?.textContent ?? '',
      andar: window.usarMesa.getState().andar,
      dados: JSON.stringify(window.usarMesa.getState().mesa),
      botoes: document.querySelectorAll('button').length,
    }));
  let q = await J();
  assert.deepEqual(q.nomes, ['Lia Ventos', 'Goblin', 'Bram']);
  assert.equal(q.vez, 'Lia Ventos');
  assert.equal(q.botoes, 0);
  assert.ok(!q.dados.includes('Espião'));
  await foto('t2_jogadores', j);
  ok('os jogadores só veem na ordem quem está à vista');
  await p.bringToFront();
  await p.locator('body').press('n');
  c = await M();
  assert.deepEqual([c.vez, c.andou, c.sel], ['g', 0, 'g']);
  await j.waitForTimeout(300);
  assert.equal((await J()).vez, 'Goblin');
  await p.locator('body').press('n');
  assert.equal((await M()).vez, 'o');
  await j.waitForTimeout(300);
  q = await J();
  assert.equal(q.vez, '');
  assert.ok(!q.dados.includes('"vez":"o"'));
  ok('N passa a vez, e a da ficha oculta não é revelada');
  await bt('Próxima vez').click();
  await bt('Próxima vez').click();
  c = await M();
  assert.deepEqual([c.vez, c.andar], ['x', 1]);
  await j.waitForTimeout(300);
  assert.equal((await J()).andar, 0);
  await bt('Próxima vez').click();
  c = await M();
  assert.deepEqual([c.vez, c.rodada, c.andar], ['l', 2, 0]);
  await p.getByText('Rodada 2').waitFor();
  ok('a vista vai ao andar da ficha, e a volta muda a rodada');
  await est(() => {
    const s = window.usarMesa.getState();
    window.usarMesa.setState({
      mesa: { ...s.mesa, fichas: s.mesa.fichas.map((f) => (f.id === 'g' ? { ...f, vida: 0 } : f)) },
    });
  });
  await bt('Próxima vez').click();
  assert.equal((await M()).vez, 'o');
  await p.locator('body').press('Delete');
  c = await M();
  assert.deepEqual([c.vez, c.ordem.length], ['b', 4]);
  ok('sem vida perde a vez; excluir a ficha da vez passa adiante');
  await p.keyboard.press('Escape');
  await bt('Tirar Ogro do combate').click();
  assert.equal((await M()).ordem.length, 3);
  await bt('Pôr Ogro no combate').click();
  assert.equal((await M()).ordem.length, 4);
  await foto('t3_lista');
  await p.waitForTimeout(700);
  await p.reload();
  await pronta(p);
  assert.equal((await M()).vez, 'b');
  ok('sair e entrar na ordem; recarregar mantém o combate');
  await p.setViewportSize({ width: 900, height: 760 });
  await foto('t4_estreita');
  await p.setViewportSize({ width: 1440, height: 900 });
  await bt('Encerrar combate').click();
  assert.equal((await M()).ordem, undefined);
  assert.equal(await p.locator('.faixa').count(), 0);
  await p.keyboard.press('Control+z');
  assert.equal((await M()).ordem.length, 4);
  assert.deepEqual(erros, []);
  ok('encerra o combate, sem erros no console');
} catch (e) {
  console.log('FALHOU', e.message, erros.slice(0, 4));
  await p.screenshot({ path: S + 't_falha.png' });
  process.exitCode = 1;
} finally {
  await b.close();
}
