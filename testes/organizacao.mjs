/** Toda categoria e todo tipo da barra abrem algo; atalho, busca e bandeja concordam; nada se sobrepõe. */
import { chromium } from 'playwright-core';
import assert from 'node:assert';
import { ajuda } from './ajuda.mjs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(),
  erros = [],
  ok = (t) => console.log('ok  ' + t);
p.on('pageerror', (e) => erros.push(e.message));
p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
try {
  const ir = await ajuda(p),
    est = (f, a) => p.evaluate(f, a),
    bt = (n) => p.getByRole('button', { name: n, exact: true }),
    nav = p.getByRole('navigation', { name: 'Ferramentas' }),
    tipos = p.locator('.tipos button'),
    onde = async () =>
      [
        await p.locator('.regra b').textContent(),
        await p.locator('.tipos button[aria-pressed="true"]').textContent(),
      ].join('/'),
    foto = (n) => p.screenshot({ path: S + n + '.png' });
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Exemplo');
  await p.waitForTimeout(500);
  const caixas = () =>
      est(() => {
        const r = (q) => document.querySelector(q)?.getBoundingClientRect(),
          a = r('aside'),
          t = r('.bandeja'),
          n = r('nav'),
          h = r('header'),
          toca = (x, y) =>
            !!x &&
            !!y &&
            x.left < y.right - 1 &&
            y.left < x.right - 1 &&
            x.top < y.bottom - 1 &&
            y.top < x.bottom - 1;
        return {
          painel: toca(a, t),
          barra: toca(a, n) || toca(t, n),
          topo: t.top < h.bottom + 40,
          corta: [...document.querySelectorAll('.bandeja button')]
            .filter((q) => q.scrollWidth > q.clientWidth + 2)
            .map((q) => q.textContent),
          alto: t.height,
        };
      }),
    visto = [],
    altos = [];
  for (const c of ['Construção', 'Mobília', 'Natureza', 'Ambiente', 'Exportar']) {
    await nav.getByRole('button', { name: c }).click();
    const n = Math.max(1, await tipos.count());
    for (let i = 0; i < n; i++) {
      if (await tipos.count()) await tipos.nth(i).click();
      const t = (await tipos.count()) ? await tipos.nth(i).textContent() : c;
      assert.ok(
        await p.locator('.bandeja :is(.fila button, .controles input, .opcoes button)').count(),
        t + ' vazio',
      );
      const k = await caixas();
      assert.deepEqual([k.painel, k.barra, k.topo, k.corta], [false, false, false, []], t);
      visto.push(`${c}/${t}`);
      altos.push(Math.round(k.alto));
      await foto('org_' + visto.length);
    }
  }
  assert.equal(new Set(visto).size, visto.length);
  assert.ok(visto.includes('Construção/Caminhos e pontes') && visto.includes('Natureza/Água'));
  console.log('     ' + visto.join(', '), '| altura', Math.min(...altos), 'a', Math.max(...altos));
  ok('todo tipo abre, sem sobrepor painel e barra');
  for (const [k, l] of [
    ['r', 'Construção/Cômodos'],
    ['b', 'Construção/Cercas e muretas'],
    ['k', 'Construção/Colunas'],
    ['y', 'Construção/Telhado'],
    ['q', 'Natureza/Relevo'],
    ['t', 'Natureza/Água'],
  ]) {
    await p.keyboard.press(k);
    assert.equal(await onde(), l, k);
  }
  await ir.tipo('Construção', 'Caminhos e pontes', 'Ponte de pedra');
  await p.keyboard.press('s');
  await p.keyboard.press('t');
  assert.equal(await onde(), 'Construção/Caminhos e pontes');
  ok('atalhos abrem o tipo certo, e T volta ao último traçado');
  await ir.tipo('Mobília', 'Camas');
  await p.locator('.paleta button').nth(1).click();
  const cama = await est(() => window.usar.getState().pecas.movel);
  await bt('Mesas').click();
  await bt('Camas').click();
  assert.equal(await est(() => window.usar.getState().pecas.movel), cama);
  ok('cada tipo lembra a última peça');
  await p.getByLabel('Buscar peça').fill('livro');
  await p.locator('.paleta button').last().click();
  assert.ok((await p.locator('.paleta h3').count()) > 0);
  assert.equal(await p.getByLabel('Buscar peça').inputValue(), 'livro');
  await bt('Tapetes').click();
  assert.equal(await p.getByLabel('Buscar peça').inputValue(), '');
  ok('busca olha a categoria inteira');
  await p.keyboard.press('Control+k');
  await p.getByLabel('O que você procura?').fill('ponte de madeira');
  await p.keyboard.press('Enter');
  assert.equal(await onde(), 'Construção/Caminhos e pontes');
  assert.equal(await est(() => window.usar.getState().trilha.mat), 'ponte_madeira');
  ok('busca geral leva ao lugar certo');
  await ir('Novo');
  const ponto = p.locator('.pendente');
  assert.equal(await ponto.count(), 0);
  await ir.tipo('Natureza', 'Chão', 'Rocha');
  assert.equal(await ponto.count(), 1);
  await p.waitForTimeout(600);
  await p.reload({ waitUntil: 'networkidle' });
  assert.equal(await ponto.count(), 1);
  const [arq] = await Promise.all([p.waitForEvent('download'), bt('Salvar').click()]);
  assert.match(arq.suggestedFilename(), /construcao\.json$/);
  assert.equal(await ponto.count(), 0);
  await ir.menu(true);
  await p.getByText('licença MIT').waitFor();
  await foto('org_sobre');
  await ir.menu(false);
  ok('avisa o que ainda não foi baixado, e mostra os créditos');
  await ir('Exemplo');
  await ir.tipo('Construção', 'Caminhos e pontes', 'Ponte de madeira');
  await ir.recolhe();
  assert.equal(await tipos.count(), 0);
  assert.match(await p.locator('.bandeja').textContent(), /Construção.*Ponte de madeira/);
  await foto('org_curta');
  await p.keyboard.press('w');
  assert.equal(await tipos.count(), 0);
  await nav.getByRole('button', { name: 'Construção' }).click();
  assert.equal(await onde(), 'Construção/Paredes');
  ok('bandeja recolhe e abre sem trocar de ferramenta');
  await bt('Por fora').click();
  await ir.tipo('Ambiente', 'Vida e clima');
  const antes = await est(() =>
    JSON.stringify([window.usar.getState().isolar, window.usar.getState().p]),
  );
  assert.equal(await est(() => window.usar.getState().isolar), false);
  await p.mouse.click(700, 420);
  await bt('Interior').click();
  assert.equal(await onde(), 'Ambiente/Vida e clima');
  await bt('Por fora').click();
  assert.equal(
    await est(() => JSON.stringify([window.usar.getState().isolar, window.usar.getState().p])),
    antes,
  );
  ok('clima ajusta em qualquer vista, e clicar não muda o mapa');
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    await ir.tipo('Construção', 'Cômodos');
    await p.waitForTimeout(300);
    const k = await caixas();
    assert.deepEqual([k.painel, k.barra], [false, false], w + 'x' + h);
    await foto('org_' + w);
  }
  assert.deepEqual(erros, []);
  ok('cabe em telas menores e maiores, sem erros');
} catch (e) {
  console.log('FALHOU', e.message);
  process.exitCode = 1;
  await p.screenshot({ path: S + 'org_erro.png' });
} finally {
  await b.close();
}
