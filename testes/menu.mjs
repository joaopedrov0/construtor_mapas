// Menu inicial: cartões, prévias, mapa em andamento, ida e volta entre as páginas. Antes: npm run dev. Uso: node testes/menu.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const SITE = 'http://localhost:5180/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  cx = await b.newContext({ viewport: { width: 1440, height: 900 } }),
  p = await cx.newPage(),
  erros = [],
  ok = (t) => console.log('ok  ' + t);
p.setDefaultTimeout(8000);
p.on('pageerror', (e) => erros.push(e.message));
p.on('console', (m) => {
  if (m.type() === 'error') erros.push(m.text());
});
const cartao = (nome) => p.locator('li a', { has: p.locator('strong', { hasText: nome }) }),
  editor = (usar) =>
    p.waitForFunction((u) => window[u] && !window[u].getState().carregando, usar, {
      timeout: 40000,
    });
try {
  const pedidos = [];
  p.on('request', (r) => pedidos.push(r.url()));
  await p.goto(SITE, { waitUntil: 'networkidle' });
  assert.equal(await p.locator('li a').count(), 5);
  assert.ok(await p.evaluate(() => [...document.images].every((i) => i.naturalWidth === 1200)));
  assert.equal(await p.locator('em:visible').count(), 0);
  assert.ok(!pedidos.some((u) => /three|\.glb|App\.tsx/.test(u)));
  assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
  ok('cinco cartões com prévia, em uma tela só e sem carregar os editores');
  await cartao('Construções').click();
  await p.waitForURL('**/construcao.html');
  await editor('usar');
  await p.getByLabel('Nome do projeto').fill('Taverna do <b>Javali</b>');
  await p.waitForTimeout(1200);
  await p.getByRole('button', { name: 'Menu do projeto', exact: true }).click();
  await p.getByRole('link', { name: 'Menu inicial', exact: true }).click();
  await p.waitForURL('**/index.html');
  await cartao('Construções').getByText('Em andamento: Taverna do <b>Javali</b>').waitFor();
  assert.equal(await p.locator('em:visible').count(), 1);
  ok('a construção em andamento aparece no cartão');
  await cartao('Regiões').click();
  await p.waitForURL('**/regiao.html');
  await editor('usarRegiao');
  await p.getByLabel('Nome da região').fill('Vale Alto');
  await p.waitForTimeout(2500);
  await p.getByRole('button', { name: 'Menu do mapa', exact: true }).click();
  await p.getByRole('link', { name: 'Menu inicial', exact: true }).click();
  await cartao('Regiões').getByText('Em andamento: Vale Alto').waitFor();
  ok('a região também');
  await p.goto(SITE + 'index.html?trazer');
  await p.waitForURL('**/construcao.html*');
  ok('o endereço antigo leva ao editor de construções');
  // o editor guarda o mapa ao sair: só dá para estragar a partir do menu
  await p.goto(SITE);
  await p.evaluate(() => localStorage.setItem('construtor-mapas:projeto', '{quebrado'));
  await p.reload();
  await cartao('Regiões').getByText('Em andamento: Vale Alto').waitFor();
  assert.equal(await cartao('Construções').locator('em:visible').count(), 0);
  ok('um mapa ilegível não atrapalha os outros cartões');
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.screenshot({ path: 'testes/saida/menu_celular.png', fullPage: true });
  const cel = await b.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    }),
    m = await cel.newPage(),
    baixou = [];
  m.setDefaultTimeout(8000);
  m.on('pageerror', (e) => erros.push(e.message));
  m.on('request', (r) => baixou.push(r.url()));
  const aviso = m.getByRole('dialog', { name: 'Pouco testado no celular' });
  await m.goto(SITE);
  assert.equal(await aviso.count(), 0);
  for (const e of ['construcao', 'cidade', 'regiao', 'mundo', 'mesa']) {
    await m.goto(`${SITE}${e}.html`);
    await aviso.waitFor();
  }
  await m.screenshot({ path: 'testes/saida/menu_aviso.png' });
  assert.ok(!baixou.some((u) => /App\.tsx/.test(u)));
  await m.getByRole('link', { name: 'Voltar ao menu' }).tap();
  await m.waitForURL('**/index.html');
  await m.goto(SITE + 'mesa.html');
  await m.getByRole('button', { name: 'Abrir mesmo assim' }).tap();
  await m.getByRole('button', { name: 'Usar o exemplo' }).waitFor({ timeout: 30000 });
  await m.reload();
  await m.getByRole('button', { name: 'Usar o exemplo' }).waitFor({ timeout: 30000 });
  assert.equal(await aviso.count(), 0);
  await cel.close();
  ok('no celular, cada editor avisa antes de carregar, e só até a pessoa aceitar');
  assert.deepEqual(erros, []);
  ok('cabe no celular, sem erros');
} catch (e) {
  console.log('FALHOU', e.message, erros);
  await p.screenshot({ path: 'testes/saida/menu_falhou.png' });
  process.exitCode = 1;
}
await b.close();
