// Chaminés, janelas de telhado e escadas na vista de interior. Antes: npm run dev. Uso: node testes/noTelhado.mjs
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
const lista = () => est(() => (window.usar.getState().p.noTelhado ?? []).map((q) => q.tipo)),
  malha = (n) =>
    p.evaluate((n) => window.motor.conteudo.children.filter((m) => m.name === n).length, n);
/** Pixel de um ponto do telhado, em quadrados. */
const noPixel = (x, y) =>
    p.evaluate(
      ([x, y]) => {
        const m = window.motor,
          V = m.alvo.constructor;
        m.posicionar();
        m.cam.updateMatrixWorld();
        const h = m.superficieEm(x, y),
          v = new V(x * 1.5, h, y * 1.5).project(m.cam),
          b = m.tela.getBoundingClientRect();
        return [b.left + ((v.x + 1) / 2) * b.width, b.top + ((1 - v.y) / 2) * b.height];
      },
      [x, y],
    ),
  toca = async (x, y) => {
    const [a, b] = await noPixel(x, y);
    await p.mouse.move(a, b);
    await p.mouse.click(a, b);
    await p.waitForTimeout(150);
  };
const ir = await ajuda(p);
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await p.keyboard.press('r');
  await arrasta([0.5, 0.5], [7.5, 5.5]);
  await p.keyboard.press('h');
  assert.deepEqual(
    await est(() => {
      const s = window.usar.getState();
      return [s.isolar, s.ferramenta];
    }),
    [false, 'chamine'],
  );
  await ir('De cima');
  await bt('Enquadrar').click();
  await p.waitForTimeout(300);
  ok('a ferramenta abre a vista de fora');
  await toca(3, 2);
  assert.deepEqual(await lista(), ['chamine']);
  await toca(3, 2);
  assert.deepEqual(await lista(), []);
  ok('clique põe a chaminé e outro clique tira');
  await p.keyboard.press('u');
  await toca(5, 1);
  assert.deepEqual(await lista(), ['janela']);
  await toca(4, 3);
  assert.deepEqual(await lista(), ['janela']);
  assert.ok((await est(() => window.usar.getState().aviso)).includes('inclinado'));
  ok('janela só entra onde cabe, com aviso');
  await ir('Inclinada');
  await bt('Enquadrar').click();
  await p.waitForTimeout(300);
  await toca(3, 5);
  assert.deepEqual(await lista(), ['janela', 'janela']);
  await p.keyboard.press('Control+z');
  assert.equal((await lista()).length, 1);
  ok('funciona na vista inclinada e com desfazer');
  await ir('Só este andar');
  assert.equal(await est(() => window.usar.getState().ferramenta), 'selecionar');
  ok('voltar ao andar larga a ferramenta de telhado');
  await ir('Exemplo');
  await est(() => window.usar.getState().mudar((q) => ({ ...q, noTelhado: [] })));
  await p.keyboard.press('h');
  await p.waitForTimeout(400);
  await p.getByRole('button', { name: 'Pôr chaminés sobre lareiras e fogões' }).click();
  assert.deepEqual(await lista(), ['chamine', 'chamine']);
  await p.getByRole('button', { name: 'Pôr chaminés sobre lareiras e fogões' }).click();
  assert.equal((await lista()).length, 2);
  ok('chaminés sobre lareira e fogão, sem repetir');
  await p.waitForTimeout(700);
  await p.reload({ waitUntil: 'networkidle' });
  assert.equal((await lista()).length, 2);
  ok('chaminés voltam depois de recarregar');
  await bt('Interior').click();
  await p.waitForTimeout(400);
  assert.deepEqual([await malha('raio-x'), await malha('ligação')], [1, 1]);
  await foto('t1_escadas');
  await p.getByLabel('Separar andares').fill('0');
  assert.deepEqual([await malha('raio-x'), await malha('ligação')], [1, 0]);
  await p.getByLabel('Mostrar escadas através dos pisos').uncheck();
  assert.equal(await malha('raio-x'), 0);
  ok('escadas através dos pisos, ligadas à abertura, e dá para desligar');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await p.screenshot({ path: S + 't_falha.png' });
  console.log('FALHOU', e.message.slice(0, 900), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
