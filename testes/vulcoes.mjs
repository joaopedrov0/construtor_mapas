// Vulcões nos editores de região e de cidade: erguer, desfazer, fumaça, lava e arquivo. Antes: npm run dev. Uso: node testes/vulcoes.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu'],
});
const erros = [];
const ok = (t) => console.log('ok  ' + t);
const EDITORES = {
  regiao: { usar: 'usarRegiao', motor: 'motorRegiao', campo: 'terreno', em: [40, 30], lava: 'c' },
  cidade: { usar: 'usarCidade', motor: 'motorCidade', campo: 'chao', em: [280, 300], lava: 'v' },
};
async function testar(nome, e) {
  const p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  p.setDefaultTimeout(9000);
  p.on('pageerror', (x) => erros.push(`${nome}: ${x.message}`));
  p.on('console', (m) => {
    if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(`${nome}: ${m.text()}`);
  });
  const bt = (n) => p.getByRole('button', { name: n, exact: true }),
    est = (f, a) => p.evaluate(f, a);
  const estado = () =>
    est(
      ([e, x, y]) => {
        const s = window[e.usar].getState(),
          c = window[e.campo],
          n = 513,
          k = 512 / c.lado,
          o = Math.round(y * k) * n + Math.round(x * k),
          can = c[e.lava].length / (n * n);
        return {
          vulcoes: s.r.marcos.filter((m) => m.tipo === 'vulcao'),
          sel: s.sel,
          h: c.em(x + c.lado * 0.02, y),
          lava: c[e.lava][o * can + 1],
          fumo: window[e.motor].vida.contagem.fumaca ?? 0,
        };
      },
      [e, ...e.em],
    );
  await p.goto(`http://localhost:5180/${nome}.html`);
  await p.waitForFunction(
    (e) => window[e.usar]?.getState().carregando === '' && window[e.motor].quadros > 1,
    e,
    { timeout: 30000 },
  );
  const antes = await estado();
  await p.getByRole('navigation', { name: 'Ferramentas' }).getByText('Lugares').click();
  await bt('Vulcão').click();
  await p.getByLabel('Altura do vulcão').press('ArrowRight');
  await bt('Recolher bandeja').click();
  const poe = async () => {
    const q = await est(
      ([e, x, y]) => {
        const v = window[e.motor].naTela({ x, y });
        return [v.x, v.y];
      },
      [e, ...e.em],
    );
    await p.mouse.click(...q);
  };
  await poe();
  await p.waitForFunction((e) => window[e.motor].vida.contagem.fumaca > 0, e);
  const feito = await estado();
  assert.equal(feito.vulcoes.length, 1);
  assert.equal(feito.sel.id, feito.vulcoes[0].id);
  assert(feito.h > antes.h + 30 && feito.lava > 200, JSON.stringify(feito));
  ok(`${nome}: um clique ergue a montanha, com lava e fumaça`);

  const quente = await est(async (e) => {
    const m = window[e.motor],
      s = window[e.usar].getState();
    s.por({ sel: null });
    const v = s.r.marcos.find((k) => k.tipo === 'vulcao');
    Object.assign(m.cam, { x: v.x, y: v.y, dist: window[e.campo].lado * 0.4 });
    if (e.usar === 'usarRegiao') s.mudar((r) => ({ ...r, cena: { ...r.cena, noite: true } }));
    else window[e.usar].setState((q) => ({ r: { ...q.r, hora: 0 } }));
    m.pedir();
    await new Promise((f) => setTimeout(f, 900));
    return true;
  }, e);
  assert(quente);
  const foto = await p.screenshot({ path: `testes/saida/vu_${nome}.png` });
  const laranja = await est(async (d) => {
    const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob()),
      c = new OffscreenCanvas(i.width, i.height).getContext('2d');
    c.drawImage(i, 0, 0);
    const q = c.getImageData(0, 60, 1000, 600).data;
    let n = 0;
    for (let k = 0; k < q.length; k += 4) if (q[k] > 200 && q[k + 2] < 90) n++;
    return n;
  }, foto.toString('base64'));
  assert(laranja > 800, `lava à noite: ${laranja}`);
  ok(`${nome}: a lava brilha à noite (${laranja} pontos)`);
  await est((e) => {
    const s = window[e.usar].getState();
    s.por({ f: 'selecionar', sel: { tipo: 'marco', id: s.r.marcos.at(-1).id } });
  }, e);
  await p.getByLabel('Fumaça', { exact: true }).fill('0');
  await p.waitForFunction((e) => !window[e.motor].vida.contagem.fumaca, e);
  ok(`${nome}: fumaça em zero deixa o vulcão adormecido`);

  await bt('Menu')
    .click()
    .catch(() => undefined);
  const [baixa] = await Promise.all([p.waitForEvent('download'), bt('Salvar').click()]);
  const dados = fs.readFileSync(await baixa.path());
  for (let i = 0; i < 9 && (await estado()).vulcoes.length; i++)
    await p.keyboard.press('Control+z');
  const volta = await estado();
  assert.deepEqual([volta.vulcoes.length, volta.lava, volta.h], [0, antes.lava, antes.h]);
  ok(`${nome}: desfazer tira a montanha e o lugar juntos`);
  await p
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'v.json', mimeType: 'application/json', buffer: dados });
  await p.waitForFunction(
    (e) => window[e.usar].getState().r.marcos.some((m) => m.tipo === 'vulcao'),
    e,
  );
  const lido = await estado();
  assert.equal(lido.lava, feito.lava);
  assert(Math.abs(lido.h - feito.h) < 1);
  ok(`${nome}: salvar e abrir guarda lava e montanha`);
}
const r = await Promise.allSettled(Object.entries(EDITORES).map(([n, e]) => testar(n, e)));
for (const q of r) if (q.status === 'rejected') console.log('FALHOU', q.reason.message);
if (erros.length) console.log('FALHOU: erros na página\n' + erros.slice(0, 5).join('\n'));
else ok('nenhum erro no console');
await b.close();
process.exitCode = erros.length || r.some((q) => q.status === 'rejected') ? 1 : 0;
