// Móveis encostando em paredes diagonais e curvas, pelo mouse. Antes: npm run dev. Uso: node testes/encosto.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await b.newPage({ viewport: { width: 1440, height: 860 } }),
  erros = [];
p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.type() + ': ' + m.text());
});
p.setDefaultTimeout(6000);
const ok = (t) => console.log('ok  ' + t),
  px = (x, y) =>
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
    ),
  vai = async (x, y) => p.mouse.move(...(await px(x, y)), { steps: 3 }),
  clica = async (x, y) => {
    await vai(x, y);
    await p.mouse.down();
    await p.mouse.up();
  };
const obs = () => p.evaluate(() => window.usar.getState().p.andares[0].objetos),
  longe = (o) => Math.hypot(o.x - 5, o.y - 5),
  perto = (a, g) => assert.ok(Math.abs(((a - g + 540) % 360) - 180) <= 3, `${a} deveria ser ${g}`);
try {
  await p.goto('http://localhost:5180/construcao.html', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.usar.getState().versao > 0);
  await p.evaluate(async () => {
    const { circulo, novoAndar } = await import('/src/modelo.ts'),
      s = window.usar.getState(),
      am = s.p.ambientes[0].id;
    s.mudar((q) => ({
      ...q,
      andares: [
        {
          ...novoAndar('Térreo'),
          id: q.andares[0].id,
          formas: [
            {
              id: 'torre',
              pontos: circulo({ x: 5, y: 5 }, 4),
              fechada: true,
              amb: am,
              aberturas: [],
            },
          ],
        },
      ],
    }));
    s.por({
      andar: 0,
      objeto: null,
      ferramenta: 'movel',
      modo: 'um',
      giro: 0,
      pecas: { ...s.pecas, movel: 'glb:Realista/estante_livros.glb' },
    });
  });
  await p.getByRole('button', { name: 'Enquadrar', exact: true }).click();
  await p.waitForTimeout(900);
  const D = Math.SQRT1_2;
  await clica(5, 1.4);
  await clica(5 + 3.6 * D, 5 + 3.6 * D);
  await clica(5, 8.6);
  await clica(1.4, 5);
  let l = await obs();
  assert.equal(l.length, 4);
  perto(l[0].giro, 0);
  perto(l[1].giro, 135);
  perto(l[2].giro, 180);
  perto(l[3].giro, 270);
  for (const o of l) assert.ok(longe(o) > 3.2 && longe(o) < 3.8, 'distância ' + longe(o));
  ok('estante vira de costas para a parede em volta da torre');
  await vai(5 + 3.6 * D, 5 - 3.6 * D);
  await p.keyboard.press('g');
  const giro = await p.evaluate(() => window.usar.getState().giro);
  await clica(5 + 3.6 * D, 5 - 3.6 * D);
  l = await obs();
  perto(l[4].giro, 45 + giro);
  ok('G vira o móvel a partir da parede (' + giro + ' graus)');
  await p.waitForTimeout(400);
  await p.screenshot({ path: S + 'ec_torre.png' });
  await p.keyboard.press('s');
  const arrasta = async (a, d) => {
      await vai(...a);
      await p.mouse.down();
      await p.mouse.move(...(await px(...d)), { steps: 12 });
      await p.mouse.up();
    },
    o = l[0];
  await arrasta([o.x, o.y], [5 - 3.4 * D, 5 - 3.4 * D]);
  l = await obs();
  const q = l.find((k) => k.id === o.id);
  perto(q.giro, 315);
  assert.ok(longe(q) > 3.2 && longe(q) < 3.8);
  ok('arrastar ao longo da curva mantém as costas na parede');
  await arrasta([q.x, q.y], [5, 5]);
  l = await obs();
  const c = l.find((k) => k.id === o.id);
  assert.equal(c.giro % 90, 0);
  assert.ok(longe(c) < 0.8);
  ok('no meio da sala, volta ao alinhamento da malha');
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  assert.deepEqual(
    (await obs()).find((k) => k.id === o.id),
    o,
  );
  ok('desfazer volta ao lugar');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  await p.screenshot({ path: S + 'ec_falha.png' });
  console.log('FALHOU', e.message.slice(0, 600), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
