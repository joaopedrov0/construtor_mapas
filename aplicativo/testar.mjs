// Abre o aplicativo compilado de verdade, com dados em uma pasta temporária, e confere o que depende dele.
// Antes: npm run montar. Uso, na pasta aplicativo: node testar.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright-core';
const PORTA = 9333,
  VERSAO = 'https://api.github.com/repos/joaopedrov0/construtor_mapas/releases/latest',
  dados = fs.mkdtempSync(path.join(os.tmpdir(), 'construtor-teste-')),
  salvos = fs.mkdtempSync(path.join(os.tmpdir(), 'construtor-salvos-')),
  exe = path.resolve('src-tauri/target/release/construtor-mapas.exe'),
  ok = (t) => console.log('ok  ' + t),
  dorme = (ms) => new Promise((f) => setTimeout(f, ms)),
  abertos = [];
async function abrir() {
  const app = spawn(exe, [], {
    env: {
      ...process.env,
      WEBVIEW2_USER_DATA_FOLDER: dados,
      CONSTRUTOR_SALVAR_EM: salvos,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORTA}`,
    },
  });
  abertos.push(app);
  for (let i = 0; i < 60; i++) {
    try {
      const b = await chromium.connectOverCDP(`http://127.0.0.1:${PORTA}`);
      const cx = b.contexts()[0];
      while (!cx.pages().length) await dorme(100);
      return { app, b, cx, p: cx.pages()[0] };
    } catch {
      await dorme(250);
    }
  }
  throw new Error('o aplicativo não abriu');
}
/** A janela nova troca a página em branco pela dela, e a ligação antiga não a enxerga: liga de novo. */
async function janelaCom(endereco) {
  for (let i = 0; i < 40; i++) {
    const b = await chromium.connectOverCDP(`http://127.0.0.1:${PORTA}`),
      q = b
        .contexts()[0]
        .pages()
        .find((x) => endereco.test(x.url()));
    if (q) {
      vigiar(q);
      return q;
    }
    await b.close();
    await dorme(500);
  }
  throw new Error(`nenhuma janela em ${endereco}`);
}
const fechar = async ({ app, b }) => {
  const fim = new Promise((f) => app.once('exit', f));
  await b.close();
  app.kill();
  await fim;
  await dorme(1500);
};
let pagina;
const erros = [],
  fora = [];
const vigiar = (p) => {
  p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text());
  });
  p.on('request', (r) => {
    if (r.url() === VERSAO) return;
    if (!/^(https?:\/\/tauri\.localhost|http:\/\/ipc\.localhost|blob:|data:|about:)/.test(r.url()))
      fora.push(r.url());
  });
};
try {
  let j = await abrir(),
    { p } = j;
  pagina = p;
  vigiar(p);
  await p.waitForURL(/tauri\.localhost/);
  await p.reload();
  await p.locator('li a').first().waitFor();
  assert.equal(await p.locator('li a').count(), 5);
  await p.waitForFunction(() => [...document.images].every((i) => i.naturalWidth === 1200));
  assert.match(await p.locator('footer').innerText(), /neste computador/);
  ok('o menu abre com as prévias');
  const responder = (tag_name) =>
    p.route(VERSAO, (r) =>
      r.fulfill({ json: { tag_name }, headers: { 'access-control-allow-origin': '*' } }),
    );
  await responder('v99.0.0');
  await p.reload();
  assert.match(await p.locator('.versao').innerText(), /versão nova, a 99\.0\.0/);
  await p.screenshot({ path: '../testes/saida/app_versao.png' });
  await p.unroute(VERSAO);
  await responder('v0.0.1');
  await p.reload();
  await dorme(800);
  assert.equal(await p.locator('.versao').count(), 0);
  await p.unroute(VERSAO);
  ok('avisa só quando há versão mais nova');
  const editores = [
    ['cidade', 'usarCidade'],
    ['regiao', 'usarRegiao'],
    ['mundo', 'usarMundo'],
    ['construcao', 'usar'],
  ];
  for (const [e] of editores) {
    await p.goto(new URL(`./${e}.html`, p.url()).href);
    await p.locator('#raiz canvas').first().waitFor();
    await p.waitForFunction(() => !document.querySelector('.carregando'), null, { timeout: 60000 });
    await dorme(1200);
    await p.screenshot({ path: `../testes/saida/app_${e}.png` });
  }
  ok('os quatro editores abrem');
  await p.getByLabel('Nome do projeto').fill('Forte de Teste');
  await dorme(1500);
  await p.locator('body').press('Control+s');
  await p.locator('.pendente').waitFor({ state: 'detached' });
  const arquivo = path.join(salvos, 'Forte_de_Teste.construcao.json');
  assert.equal(JSON.parse(fs.readFileSync(arquivo, 'utf8')).nome, 'Forte de Teste');
  ok('salvar escreve o arquivo na pasta escolhida');
  await p.getByRole('button', { name: 'Menu do projeto', exact: true }).click();
  await p.getByRole('button', { name: 'Jogar nesta construção' }).click();
  const mesa = await janelaCom(/mesa\.html/);
  await mesa.getByRole('navigation', { name: 'Pôr no mapa' }).waitFor({ timeout: 40000 });
  await dorme(1000);
  await mesa.screenshot({ path: '../testes/saida/app_mesa.png' });
  ok('a construção passa para a mesa em outra janela');
  await mesa.evaluate(() => {
    const w = window.open('about:blank', '_blank');
    w.location.href = new URL('./mesa.html?jogadores', location.href).href;
  });
  const jogadores = await janelaCom(/jogadores/);
  await jogadores.locator('#raiz canvas').first().waitFor({ timeout: 40000 });
  ok('uma janela aberta em branco e depois endereçada também funciona');
  assert.deepEqual([erros, fora], [[], []]);
  ok('sem erros e sem nenhum pedido à internet');
  await fechar(j);
  j = await abrir();
  p = j.p;
  await p.getByText('Em andamento: Forte de Teste').waitFor();
  ok('o mapa continua lá depois de fechar e abrir');
  await fechar(j);
} catch (e) {
  console.log('FALHOU', e, erros, fora);
  for (const b of [pagina])
    if (b) console.log(b.url(), (await b.content().catch(String)).slice(0, 400));
  process.exitCode = 1;
} finally {
  for (const a of abertos) if (a.exitCode === null) a.kill();
  await dorme(1500);
  fs.rmSync(salvos, { recursive: true, force: true });
  fs.rmSync(dados, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
