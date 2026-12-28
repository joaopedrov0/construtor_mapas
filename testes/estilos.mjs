// Estilos do mapa e contorno da prévia, no Chrome instalado. Antes: npm run dev. Uso: node testes/estilos.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (await b.newContext({ viewport: { width: 1440, height: 860 } })).newPage(),
  erros = [],
  ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true });
p.on('pageerror', (e) => erros.push(e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE|Textura/.test(m.text())) erros.push(m.text());
});
p.setDefaultTimeout(8000);
const foto = (n) => p.waitForTimeout(350).then(() => p.screenshot({ path: S + n + '.png' }));
const ir = await ajuda(p);
try {
  const t0 = Date.now();
  await p.goto('http://localhost:5180/construcao.html', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.usar.getState().versao > 1);
  console.log('carregou em', Date.now() - t0, 'ms');
  await foto('est_1_cima');
  assert.equal(await est(() => window.usar.getState().p.estilo), 'realista');
  assert.equal(
    await est(() =>
      window.usar.getState().p.andares[0].objetos.some((o) => o.tipo.startsWith('glb:Realista/')),
    ),
    true,
  );
  ok('exemplo abre no estilo realista');
  await ir('Inclinada');
  await foto('est_2_inclinada');
  await ir.hora('Noite');
  await foto('est_3_noite');
  await ir.hora('Dia');
  await ir('Prédio inteiro');
  await bt('Enquadrar').click();
  await foto('est_4_fora');
  await ir('Só este andar');
  await bt('Enquadrar').click();
  const nomes = async () =>
    (await p.locator('.paleta button').evaluateAll((l) => l.map((b) => b.title))).join('|');
  await p.keyboard.press('m');
  await bt('Ver todas').click();
  const so = await nomes();
  assert.ok(/Realista/.test(so) && !/KayKit/.test(so), so);
  await foto('est_5_paleta');
  await ir.menu(true);
  await p.getByLabel('Mostrar também o outro estilo').check();
  await ir.menu(false);
  await p.locator('.paleta button[title*=KayKit]').first().waitFor();
  assert.ok(/Realista/.test(await nomes()));
  await bt('Comida e louça').click();
  await foto('est_6_todos');
  await ir.menu(true);
  await p.getByLabel('Mostrar também o outro estilo').uncheck();
  await ir.menu(false);
  ok('cada estilo mostra só as peças dele, e os dois juntos quando pedido');
  // contorno da prévia na altura do apoio
  const alt = async (x, y) => {
    await p.mouse.move(
      ...(await est(
        ([x, y]) => {
          const m = window.motor,
            r = m.tela.getBoundingClientRect(),
            h = m.p.andares[0].objetos.filter((o) => Math.hypot(o.x - x, o.y - y) < 0.01).length
              ? 0.78
              : 0,
            v = m.alvo
              .clone()
              .set(x * 1.5, m.alvo.y + h, y * 1.5)
              .project(m.cam);
          return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height];
        },
        [x, y],
      )),
    );
    await p.waitForTimeout(200);
    return est(() => {
      const g = window.motor.previa.children,
        l = g.find((o) => o.isLine),
        o = g.find((o) => o.isMesh);
      return [l.geometry.attributes.position.getY(0), o.position.y];
    });
  };
  await ir.recolhe();
  await p.waitForTimeout(300);
  let [l, o] = await alt(4.5, 3.5);
  await foto('est_7_mesa');
  assert.ok(o > 0.7 && Math.abs(l - o) < 0.1, `${l} ${o}`);
  [l, o] = await alt(2, 4.5);
  assert.ok(o < 0.1 && Math.abs(l - o) < 0.1, `${l} ${o}`);
  ok('contorno acompanha o objeto na mesa e no chão');
  await p.keyboard.press('s');
  await ir('Estilizado');
  await ir.menu(true);
  const n = await p.getByText(/(itens do mapa são|item do mapa é) de outro estilo/).textContent();
  console.log(n);
  await ir('Converter para estilizado');
  await ir('De cima');
  await foto('est_8_estilizado');
  assert.equal(
    await est(() =>
      window.usar.getState().p.andares[0].objetos.some((o) => /Realista|real:/.test(o.tipo)),
    ),
    false,
  );
  await ir('Realista');
  await ir('Converter para realista');
  console.log(await p.locator('.aviso').textContent());
  await p.keyboard.press('Control+z');
  assert.equal(
    await est(() =>
      window.usar.getState().p.andares[0].objetos.some((o) => /Realista/.test(o.tipo)),
    ),
    false,
  );
  ok('converte o mapa nos dois sentidos e desfaz');
  await ir('Novo');
  assert.equal(await est(() => window.usar.getState().p.terreno), 'realista/grama');
  assert.deepEqual(erros, []);
  ok('projeto novo é realista; nenhum erro no console');
} catch (e) {
  console.log('FALHOU:', e.message.slice(0, 700), erros.slice(0, 5));
  await p.screenshot({ path: S + 'falha.png' });
  process.exitCode = 1;
} finally {
  await b.close();
}
