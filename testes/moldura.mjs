// O que os editores de região, cidade e mundo têm em comum: atalhos, menu, câmera, ajustes de cada bandeja e fotos. Antes: npm run dev. Uso: node testes/moldura.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  erros = [],
  ok = (t) => console.log('ok  ' + t);
const EDITORES = {
  regiao: { M: 'Regiao', traca: 'Rios e vias', pinta: 'Terreno', oque: 'a região' },
  cidade: { M: 'Cidade', traca: 'Ruas', pinta: 'Terreno', oque: 'a cidade' },
  mundo: { M: 'Mundo', traca: 'Rios e vias', pinta: 'Terra', oque: 'o mundo' },
};
async function testar(e, { M, traca, pinta, oque }) {
  const cx = await b.newContext({
      viewport: { width: 1400, height: 900 },
      reducedMotion: 'reduce',
      acceptDownloads: true,
    }),
    p = await cx.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', (x) => erros.push(`${e}: ${x.message}`));
  p.on('console', (m) => {
    if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(`${e}: ${m.text()}`);
  });
  await p.goto(`http://localhost:5180/${e}.html`, {
    waitUntil: 'domcontentloaded',
    timeout: 25000,
  });
  await p.waitForFunction(
    ([s, m]) => window[s]?.getState().carregando === '' && window[m],
    ['usar' + M, 'motor' + M],
    { timeout: 40000 },
  );
  const s = (k) => p.evaluate(([n, q]) => window[n].getState()[q], ['usar' + M, k]),
    cam = () => p.evaluate((m) => ({ ...(window[m].cam ?? window[m].v) }), 'motor' + M),
    bt = (n, l = p) => l.getByRole('button', { name: n, exact: true }),
    nav = p.getByRole('navigation', { name: 'Ferramentas' }),
    bandeja = p.locator('.bandeja[role=region]'),
    tecla = (k) => p.keyboard.press(k),
    diz = (t) => ok(`${e}: ${t}`);

  // atalhos
  await tecla('r');
  assert.equal(await s('f'), 'regua');
  await p.mouse.click(600, 400);
  await p.mouse.click(700, 420);
  await p.mouse.click(760, 380);
  assert.equal((await s('traco')).length, 3);
  await tecla('Backspace');
  assert.equal((await s('traco')).length, 2);
  await tecla('Escape');
  assert.equal((await s('traco')).length, 0);
  await tecla('Escape');
  assert.equal(await s('f'), 'selecionar');
  await tecla('x');
  assert.equal(await s('f'), 'apagar');
  await tecla('s');
  assert.equal(await s('f'), 'selecionar');
  await bt(pinta, nav).click();
  const raio = (await s('pincel')).raio;
  await tecla(']');
  assert.ok((await s('pincel')).raio > raio);
  await tecla('[');
  assert.ok(Math.abs((await s('pincel')).raio - raio) < 2);
  diz('régua, apagar, selecionar e tamanho do pincel pelo teclado');

  // traço ponto a ponto
  await bt(traca, nav).click();
  await p.mouse.click(560, 330);
  await p.mouse.click(640, 300);
  await p.mouse.click(720, 340);
  await tecla('Control+z');
  assert.equal((await s('traco')).length, 2);
  await bt('Cancelar', bandeja).click();
  assert.equal((await s('traco')).length, 0);
  const antes = (await s('antes')).length;
  await p.mouse.click(560, 330);
  await p.mouse.click(660, 300);
  await tecla('Enter');
  assert.equal((await s('antes')).length, antes + 1);
  assert.ok(await s('sel'));
  const lado = p.locator('aside');
  await lado.getByPlaceholder('Sem nome').fill('Linha de teste');
  const largura = lado.getByRole('slider', { name: /^Largura/ });
  await largura.focus();
  await tecla('ArrowRight');
  await bt('Fechar ajustes').click();
  assert.equal(await lado.count(), 0);
  await tecla('Control+z');
  await tecla('Control+z');
  await tecla('Control+z');
  assert.equal((await s('antes')).length, antes);
  await tecla('Control+y');
  await tecla('Control+Shift+Z');
  await tecla('Control+y');
  assert.equal((await s('depois')).length, 0);
  diz('traço com voltar um ponto, cancelar, concluir e ajustes; desfazer e refazer pelo teclado');

  // digitar não aciona atalhos
  const nome = p.getByLabel(oque.replace(/^a /, 'Nome da ').replace(/^o /, 'Nome do '));
  await nome.fill('Mar de Sal');
  await nome.press('x');
  assert.notEqual(await s('f'), 'apagar');
  assert.equal((await s('r')).nome, 'Mar de Salx');
  await nome.fill('Mar de Sal');

  // bandeja e abas
  await bt(pinta, nav).click();
  await bt('Recolher bandeja').click();
  assert.equal(await bandeja.getByRole('slider').count(), 0);
  await bt(pinta, nav).click();
  assert.ok((await bandeja.getByRole('slider').count()) > 0);
  await bt(pinta, nav).click();
  assert.equal(await s('f'), 'selecionar');
  assert.equal(await bandeja.count(), 0);
  for (const a of await nav.getByRole('button').allTextContents()) {
    await bt(a, nav).click();
    assert.equal(await bt(a, nav).getAttribute('aria-pressed'), 'true', a);
  }
  await bt('Selecionar', nav).click();
  diz('escrever um nome não aciona atalhos; bandeja recolhe e cada aba abre');

  // menu
  await bt('Menu do mapa').click();
  const menu = p.locator('.menu');
  assert.equal(await menu.getByRole('link').count(), 4);
  await tecla('Escape');
  assert.equal(await menu.count(), 0);
  await bt('Menu do mapa').click();
  await p.mouse.click(700, 450);
  assert.equal(await menu.count(), 0);
  const [arq] = await Promise.all([p.waitForEvent('download'), tecla('Control+s')]);
  assert.equal(arq.suggestedFilename(), `Mar_de_Sal.${e}.json`);
  const caminho = await arq.path(),
    guardado = JSON.stringify(await s('r'));
  await p.waitForFunction((n) => !window[n].getState().pendente, 'usar' + M);
  // um arquivo estragado não troca o mapa
  const troca = (dados, n) =>
    p.locator('header input[type=file]').setInputFiles({
      name: n,
      mimeType: 'application/json',
      buffer: Buffer.from(dados),
    });
  await troca('{quebrado', 'a.json');
  await p.getByText('Este arquivo não é um mapa do Construtor.').waitFor();
  assert.equal(JSON.stringify(await s('r')), guardado);
  await troca(fs.readFileSync(caminho), 'b.json');
  await p.waitForFunction((n) => window[n].getState().antes.length > 0, 'usar' + M);
  assert.equal((await s('r')).nome, 'Mar de Sal');
  diz('menu fecha com Esc e clique fora; salvar, arquivo estragado e reabrir');

  // câmera
  const c0 = await cam();
  await p.mouse.move(700, 400);
  await p.mouse.wheel(0, -400);
  const c1 = await cam();
  assert.notDeepEqual(c1, c0);
  await p.mouse.down({ button: 'right' });
  await p.mouse.move(800, 460, { steps: 4 });
  await p.mouse.up({ button: 'right' });
  assert.notDeepEqual(await cam(), c1);
  if (e !== 'mundo') {
    await p.keyboard.down('Shift');
    await p.mouse.down({ button: 'right' });
    await p.mouse.move(700, 400, { steps: 4 });
    await p.mouse.up({ button: 'right' });
    await p.keyboard.up('Shift');
    assert.ok((await cam()).rumo !== 0);
    await bt('Voltar ao norte').click();
    assert.equal((await cam()).rumo, 0);
    await bt('Girar para a direita').click();
    assert.equal((await cam()).rumo, 45);
    await bt('Girar para a esquerda').click();
    await bt('De cima').click();
    await p.locator('.escala').waitFor();
    await bt('Inclinada').click();
    await p.waitForFunction(() => !document.querySelector('.escala'));
  } else {
    await bt('Aproximar').click();
    await bt('Afastar').click();
  }
  await bt('Enquadrar').click();
  diz('câmera: aproximar, mover, girar, norte e enquadrar');

  // cada controle da bandeja de aparência muda o mapa e volta
  for (const a of e === 'mundo' ? ['Aparência', 'Medidas'] : ['Ambiente']) {
    await bt(a, nav).click();
    const partes = await bandeja
      .getByRole('group', { name: 'O que ajustar' })
      .getByRole('button')
      .allTextContents();
    for (const q of partes.length ? partes : ['']) {
      if (q) await bt(q, bandeja).click();
      const l = bandeja.getByRole('slider'),
        n = await l.count();
      for (let i = 0; i < n; i++) {
        const r = JSON.stringify(await s('r'));
        await l.nth(i).focus();
        const v = await l.nth(i).inputValue();
        await tecla('ArrowRight');
        if ((await l.nth(i).inputValue()) === v) await tecla('ArrowLeft');
        await p.waitForTimeout(260);
        assert.notEqual(JSON.stringify(await s('r')), r, `${a} ${q} ${i}`);
      }
    }
  }
  diz('todos os controles de aparência mudam o mapa');

  // fotos
  await bt('Exportar', nav).click();
  await bandeja.getByRole('combobox').selectOption('2048');
  for (const m of await bandeja.getByRole('checkbox').all()) await m.click();
  const alvo = e === 'mundo' ? 'Baixar PNG' : 'PNG da vista atual',
    [foto] = await Promise.all([p.waitForEvent('download'), bt(alvo, bandeja).click()]),
    png = fs.readFileSync(await foto.path());
  assert.match(foto.suggestedFilename(), /^Mar_de_Sal.*-\d+x\d+\.png$/);
  assert.equal(png.subarray(1, 4).toString(), 'PNG');
  assert.ok(png.length > 100000);
  await p.waitForFunction((n) => !window[n].getState().aviso, 'usar' + M);
  diz(`foto exportada (${foto.suggestedFilename()})`);
  await cx.close();
}
try {
  const quais = process.argv.slice(2);
  for (const [e, o] of Object.entries(EDITORES))
    if (!quais.length || quais.includes(e)) await testar(e, o);
  assert.deepEqual(erros, []);
  ok('sem erros no console');
} catch (x) {
  console.log('FALHOU:', x.stack ?? x, erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
