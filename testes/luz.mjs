// Teste de ponta a ponta no Chrome instalado. Antes: npm run dev. Uso: node testes/luz.mjs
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
const ir = await ajuda(p);
try {
  const hora = (n) => ir.hora(n),
    brilho = (n) =>
      p.evaluate(async (b) => {
        const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + b)).blob()),
          c = new OffscreenCanvas(i.width, i.height).getContext('2d');
        c.drawImage(i, 0, 0);
        return [
          i.width,
          i.height,
          Array.from({ length: 10 * 16 }, (_, k) => {
            const d = c.getImageData(
              (k % 16) * 140 + 60,
              Math.floor(k / 16) * 140 + 60,
              20,
              20,
            ).data;
            let s = 0;
            for (let q = 0; q < d.length; q += 4) s += d[q] + d[q + 1] + d[q + 2];
            return ((s / d.length) * 4) / 3;
          }),
        ];
      }, fs.readFileSync(n).toString('base64'));
  await p.goto('http://localhost:5180/construcao.html', { waitUntil: 'networkidle' });
  await foto('l1_dia');
  await ir('Inclinada');
  await est(() => {
    const m = window.motor;
    m.zoom = 5;
    m.alvo.x = 6.75;
    m.alvo.z = 5.6;
    const s = window.usar.getState();
    s.mudar((p) => ({
      ...p,
      andares: p.andares.map((a, i) =>
        i
          ? a
          : {
              ...a,
              objetos: [
                ...a.objetos,
                ...[
                  ['cadeira', 3.6, 4.9, 30],
                  ['banco', 4.6, 5, 0],
                  ['taca', 5.4, 4.7, 0],
                  ['livro', 5.7, 4.7, 40],
                  ['adaga', 5.5, 5, 70],
                  ['plantinha', 5.9, 5, 0],
                ].map(([tipo, x, y, giro], k) => ({ id: 's' + k, tipo, x, y, giro, escala: 1 })),
              ],
            },
      ),
    }));
  });
  await foto('l0_sombras');
  await p.keyboard.press('Control+z');
  await ir('De cima');
  await bt('Enquadrar').click();
  await hora('Entardecer');
  await foto('l2_tarde');
  await hora('Noite');
  await foto('l3_noite');
  await ir('Inclinada');
  await foto('l4_noite_inclinada');
  await bt(/^1º andar/).click();
  await foto('l5_biblioteca');
  await ir('Prédio inteiro');
  await bt('Enquadrar').click();
  await foto('l6_predio');
  await hora('Entardecer');
  await foto('l7_predio_tarde');
  await ir('Só este andar');
  await ir('De cima');
  await bt(/^Térreo/).click();
  ok('dia, entardecer e noite');
  await hora('Dia');
  await p.keyboard.press('f');
  const k = p.locator('.cap').nth(1);
  await k.locator('summary').click();
  let f = await baixa(() => bt('PNG', k).click());
  fs.copyFileSync(f, S + 'luz_dia.png');
  const [, , dia] = await brilho(f);
  await k.getByLabel('Hora do dia').selectOption('noite');
  f = await baixa(() => bt('PNG', k).click());
  fs.copyFileSync(f, S + 'luz_noite.png');
  const [, , noite] = await brilho(f);
  const q = (m, x, y) => m[(y + 1) * 16 + x + 1];
  assert.ok(q(noite, 11, 8) < q(dia, 11, 8) * 0.55, 'grama escura à noite');
  assert.ok(q(noite, 4, 1) > q(noite, 11, 8) * 1.6, 'perto da lareira é claro');
  assert.equal(await est(() => window.usar.getState().p.sol.periodo), 'dia');
  ok(
    `captura à noite com a tela de dia (grama ${q(dia, 11, 8).toFixed(0)} -> ${q(noite, 11, 8).toFixed(0)}, lareira ${q(noite, 4, 1).toFixed(0)})`,
  );
  f = await baixa(() => bt('UVTT', k).click());
  let u = JSON.parse(fs.readFileSync(f, 'utf8'));
  fs.writeFileSync(S + 'luz_uvtt.png', Buffer.from(u.image, 'base64'));
  const [, , neutra] = await brilho(S + 'luz_uvtt.png');
  assert.ok(q(neutra, 11, 8) > q(noite, 11, 8) * 1.8);
  assert.equal(u.lights.length, 9);
  await k.getByLabel('Pintar a luz também na imagem do .uvtt').check();
  f = await baixa(() => bt('UVTT', k).click());
  u = JSON.parse(fs.readFileSync(f, 'utf8'));
  assert.equal(u.lights.length, 0);
  assert.deepEqual(Buffer.from(u.image, 'base64'), fs.readFileSync(S + 'luz_noite.png'));
  ok('UVTT: imagem clara com luzes, ou imagem pintada sem luzes');
  await hora('Noite');
  await ir.tipo('Mobília', 'Luz e fogo');
  await p.getByRole('button', { name: 'Lustre' }).waitFor();
  await foto('l8_paleta');
  await p.keyboard.press('Escape');
  ok('paleta à noite');
  console.log(
    'carga:',
    await est(async () => {
      const s = window.usar.getState(),
        a = s.p.andares[0],
        l = [],
        cel = {},
        ar = {};
      for (let i = 0; i < 12; i++) {
        const dx = (i % 4) * 16,
          dy = ((i / 4) | 0) * 12;
        for (const o of a.objetos) l.push({ ...o, id: o.id + i, x: o.x + dx, y: o.y + dy });
        for (const c in a.celulas) {
          const [x, y] = c.split(',').map(Number);
          cel[x + dx + ',' + (y + dy)] = a.celulas[c];
        }
        for (const c in a.arestas) {
          const [o, x, y] = c.split(',');
          ar[`${o},${+x + dx},${+y + dy}`] = a.arestas[c];
        }
      }
      s.mudar((p) => ({ ...p, andares: [{ ...a, objetos: l, celulas: cel, arestas: ar }] }));
      await new Promise((r) => setTimeout(r, 400));
      const cheia = window.motor.tempoMontagem;
      s.mudar((p) => ({
        ...p,
        andares: p.andares.map((q) => ({
          ...q,
          objetos: q.objetos.map((o, i) => (i === 1 ? { ...o, x: o.x + 0.5 } : o)),
        })),
      }));
      await new Promise((r) => setTimeout(r, 300));
      window.motor.enquadrar();
      const t = performance.now();
      let k = 0;
      await new Promise((f) => {
        const g = () => {
          window.motor.mover(1, 0);
          ++k < 60 ? requestAnimationFrame(g) : f();
        };
        g();
      });
      return `${l.filter((o) => ['vela', 'tocha', 'lareira', 'forno', 'candelabro'].includes(o.tipo)).length} luzes, ${l.length} objetos: primeira montagem ${cheia.toFixed(0)} ms, depois ${window.motor.tempoMontagem.toFixed(0)} ms, ${(60000 / (performance.now() - t)).toFixed(0)} quadros/s`;
    }),
  );
  await foto('l9_carga');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  console.log('FALHOU:', e.message.slice(0, 900));
  console.log('erros:', erros);
  await p.screenshot({ path: S + 'falha_luz.png' });
  process.exitCode = 1;
} finally {
  await b.close();
}
