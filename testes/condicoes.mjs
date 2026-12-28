// Condições das fichas, pelo mouse. Antes: npm run dev. Uso: node testes/condicoes.mjs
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
  p = olha(await cx.newPage()),
  pronta = (q) =>
    q.waitForFunction(
      () => window.usarMesa?.getState().mesa && !window.usarMesa.getState().carregando,
      null,
      { timeout: 40000 },
    );
const ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  foto = (n, q = p) => q.waitForTimeout(500).then(() => q.screenshot({ path: S + n + '.png' })),
  F = (id) => est((id) => window.usarMesa.getState().mesa.fichas.find((f) => f.id === id), id),
  pega = (id) => est((id) => window.usarMesa.setState({ sel: id }), id),
  marcas = (nome, q = p) => q.locator('.nome-ficha', { hasText: nome }).locator('svg').count();
const px = (x, y) =>
  est(
    ([x, y]) => {
      const m = window.motorMesa,
        r = m.tela.getBoundingClientRect();
      m.posicionarJa();
      const q = m.alvo
        .clone()
        .set(x * 1.5, m.alvo.y + m.solo(x, y), y * 1.5)
        .project(m.cam);
      return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height];
    },
    [x, y],
  );
const vejo = () =>
  est(() => {
    const s = window.usarMesa.getState(),
      c = window.campoMesa(s.mesa.p);
    return (
      window.motorMesa.nevoa.mapa.image.data.reduce(
        (n, v, i) => n + (i % 4 === 0 && v > 128 ? 1 : 0),
        0,
      ) /
      c.k /
      c.k
    );
  });
try {
  await p.goto('http://localhost:5180/mesa.html');
  await bt('Usar o exemplo').click();
  await pronta(p);
  await est(() => {
    const s = window.usarMesa.getState(),
      t = s.mesa.p.andares[0].id,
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
          f('l', 'Lia Ventos', 'jogador', '#3f8fd6', 3.5, 5.5),
          f('g', 'Goblin', 'inimigo', '#c8463c', 7.5, 5.5, { vida: 7, vidaMax: 7 }),
        ],
      },
      sel: 'l',
    });
  });
  const pe = p.getByLabel('Pôr condição', { exact: true }),
    antes = await vejo();
  await pe.selectOption('Envenenado');
  assert.equal(await p.getByLabel('Duração de Envenenado').count(), 0);
  await pe.selectOption('outra');
  await p.getByLabel('Nome da condição').fill('Marcada');
  await p.getByLabel('Nome da condição').press('Enter');
  assert.deepEqual((await F('l')).condicoes, [{ nome: 'Envenenado' }, { nome: 'Marcada' }]);
  await p.waitForTimeout(200);
  assert.equal(await marcas('Lia Ventos'), 2);
  ok('põe condições prontas e uma própria, com símbolo na ficha');
  await pe.selectOption('Cego');
  await p.waitForTimeout(200);
  const cega = await vejo();
  assert.ok(cega < antes / 5, antes + ' ' + cega);
  await foto('c1_cega');
  await bt('Tirar Cego').click();
  await p.waitForTimeout(200);
  assert.ok(Math.abs((await vejo()) - antes) < 1);
  ok(`cega, enxerga ${cega.toFixed(0)} de ${antes.toFixed(0)} quadrados`);
  await pe.selectOption('Agarrado');
  await p.mouse.move(...(await px(3.5, 5.5)));
  await p.mouse.down();
  await p.mouse.move(...(await px(5, 5.5)));
  await p.mouse.move(...(await px(5.5, 5.5)));
  assert.match(await p.locator('.medida').textContent(), /Agarrado: não sai do lugar/);
  await foto('c2_agarrada');
  await p.keyboard.press('Escape');
  await p.mouse.up();
  assert.equal((await F('l')).x, 3.5);
  await pega('l');
  await bt('Tirar Agarrado').click();
  ok('avisa quando a ficha não deveria andar');
  await p.keyboard.press('Escape');
  await bt('Rolar iniciativa e começar').click();
  for (const [n, v] of [
    ['Lia Ventos', 20],
    ['Goblin', 10],
  ]) {
    const i = p.getByLabel('Iniciativa de ' + n);
    await i.fill(String(v));
    await i.press('Enter');
  }
  await est(() => {
    const s = window.usarMesa.getState();
    window.usarMesa.setState({
      mesa: { ...s.mesa, combate: { ...s.mesa.combate, vez: 'l', rodada: 1 } },
      sel: 'g',
    });
  });
  await pe.selectOption('Caído');
  await p.getByLabel('Duração de Caído').selectOption('1');
  await pe.selectOption('Paralisado');
  await p.getByLabel('Duração de Paralisado').selectOption('2');
  await foto('c3_duracao');
  await p.locator('body').press('n');
  assert.equal(await p.getByLabel('Duração de Caído').inputValue(), '1');
  await p.locator('body').press('n');
  await p.getByText('Acabou o efeito. Goblin: Caído.').waitFor();
  await pega('g');
  assert.equal(await p.getByLabel('Duração de Caído').count(), 0);
  assert.equal(await p.getByLabel('Duração de Paralisado').inputValue(), '1');
  await bt('Voltar a vez').click();
  assert.equal(await p.getByLabel('Duração de Caído').inputValue(), '1');
  ok('a duração acaba no fim da vez da ficha, e voltar a vez devolve');
  const [j] = await Promise.all([cx.waitForEvent('page'), bt('Tela dos jogadores').click()]);
  olha(j);
  await j.setViewportSize({ width: 1280, height: 720 });
  await pronta(j);
  await j.waitForTimeout(300);
  assert.equal(await marcas('Goblin', j), 2);
  await foto('c4_jogadores', j);
  await p.bringToFront();
  await p.keyboard.press('Escape');
  await foto('c5_lista');
  await bt('Encerrar combate').click();
  assert.equal((await F('g')).condicoes.length, 0);
  assert.equal((await F('l')).condicoes.length, 2);
  ok('os jogadores veem os símbolos; encerrar tira o que tinha prazo');
  await p.waitForTimeout(800);
  await p.reload();
  await pronta(p);
  assert.equal((await F('l')).condicoes[1].nome, 'Marcada');
  assert.deepEqual(erros, []);
  ok('recarregar mantém, sem erros no console');
} catch (e) {
  console.log('FALHOU', e.message, erros.slice(0, 4));
  await p.screenshot({ path: S + 'c_falha.png' });
  process.exitCode = 1;
} finally {
  await b.close();
}
