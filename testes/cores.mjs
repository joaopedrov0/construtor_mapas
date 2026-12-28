// Cores do cenário nos editores de regiões, mundo e construções. Antes: npm run dev. Uso: node testes/cores.mjs [regiao|mundo|construcao]; sem nada, os três ao mesmo tempo
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
import { spawn } from 'node:child_process';
const parte = process.argv[2];
if (!parte) {
  const c = await Promise.all(
    ['regiao', 'mundo', 'construcao'].map(
      (n) =>
        new Promise((f) =>
          spawn(process.execPath, [process.argv[1], n], { stdio: 'inherit' }).on('exit', f),
        ),
    ),
  );
  process.exit(c.some(Boolean) ? 1 : 0);
}
const S = 'testes/saida/co_',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  cx = await b.newContext({ viewport: { width: 1400, height: 900 } }),
  p = await cx.newPage(),
  erros = [];
p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE|GL_/.test(m.text())) erros.push(m.text());
});
p.setDefaultTimeout(8000);
const ir = await ajuda(p),
  ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  nav = (n) =>
    p
      .getByRole('navigation', { name: 'Ferramentas' })
      .getByRole('button', { name: n, exact: true }),
  foto = async (n) => {
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${S}${n}.png` });
  };
const media = (c) =>
  est((c) => {
    const t = eval(c),
      d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data,
      m = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) m[j] += d[i + j];
    return m.map((v) => Math.round((v / d.length) * 4));
  }, c);
try {
  if (parte === 'regiao') {
    await p.goto('http://localhost:5180/regiao.html', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(
      () => window.usarRegiao?.getState().carregando === '' && motorRegiao.quadros > 1,
      null,
      { timeout: 30000 },
    );
    await p.waitForTimeout(1000);
    await nav('Ambiente').click();
    await bt('Cores').click();
    const r = () => est(() => usarRegiao.getState().r.cores),
      RG = 'motorRegiao.fotografar(1024, true, {})';
    let rg0 = [0, 0, 0];
    for (let i = 0; i < 20 && rg0[1] < 60; i++) {
      await p.waitForTimeout(400);
      rg0 = await media(RG);
    } /* as texturas chegam depois */
    for (const n of ['Lava', 'Neve', 'Encantada', 'Outono']) {
      await bt(n).click();
      assert.equal(await bt(n).getAttribute('aria-pressed'), 'true');
      await foto('rg_' + n);
    }
    await bt('Lava').click();
    const rg1 = await media(RG);
    console.log('     região:', rg0.join(), '->', rg1.join());
    assert.ok(rg1[0] - rg1[2] > rg0[0] - rg0[2] + 15);
    ok('região: conjuntos mudam o mapa e a imagem exportada');
    await p.getByLabel('Cor: água').fill('#aa3355');
    assert.equal((await r()).agua, '#aa3355');
    await bt('Água: voltar à cor natural').click();
    assert.equal((await r()).agua, undefined);
    await bt('Natural').click();
    assert.equal(await r(), undefined);
    assert.deepEqual(await media(RG), rg0);
    await bt('Desfazer').click();
    assert.ok(await r());
    ok('região: cor própria, voltar e desfazer');
  }
  if (parte === 'mundo') {
    await p.goto('http://localhost:5180/mundo.html', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(
      () => window.usarMundo?.getState().carregando === '' && motorMundo.quadros > 1,
      null,
      { timeout: 30000 },
    );
    await nav('Aparência').click();
    const m = () => est(() => usarMundo.getState().r.cores),
      MU = 'motorMundo.fotografar(300, {})',
      mu0 = await media(MU);
    for (const n of ['Lava', 'Neve', 'Encantada']) {
      await bt(n).click();
      await foto('mu_' + n);
    }
    await bt('Atlas colorido').click();
    await bt('Lava').click();
    await foto('mu_atlas_Lava');
    const mu1 = await media(MU);
    console.log('     mundo:', mu0.join(), '->', mu1.join());
    assert.ok(mu1[0] - mu1[2] > mu0[0] - mu0[2] + 40);
    assert.equal(await p.getByLabel('Brilho da água').count(), 0);
    await bt('Só tinta').click();
    assert.equal(await p.getByLabel('Cor: mar e rios').count(), 0);
    await bt('Pergaminho').click();
    await bt('Natural').click();
    assert.equal(await m(), undefined);
    assert.deepEqual(await media(MU), mu0);
    ok('mundo: conjuntos nos dois estilos, só tinta sem cores');
  }
  if (parte === 'construcao') {
    await p.goto('http://localhost:5180/construcao.html', {
      waitUntil: 'networkidle',
      timeout: 25000,
    });
    await ir('Novo');
    await est(() =>
      usar.getState().mudar((p) => {
        const cel = {},
          o = (id, tipo, x, y) => ({ id, tipo, x, y, giro: 0, escala: 1 }),
          G = 'glb:Realista/';
        for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) cel[`${x},${y}`] = 's';
        return {
          ...p,
          ambientes: [
            { id: 's', nome: 'Sala', piso: 'realista/lajes', parede: 'realista/castelo' },
          ],
          caminhos: [
            {
              id: 'r',
              mat: 'agua',
              largura: 3,
              pontos: [
                { x: -8, y: 9 },
                { x: 0, y: 8 },
                { x: 8, y: 9 },
                { x: 15, y: 6 },
              ],
            },
            {
              id: 't',
              mat: 'realista/terra',
              largura: 1.5,
              pontos: [
                { x: 2.5, y: 4 },
                { x: 3, y: 6 },
                { x: -6, y: 5 },
              ],
            },
          ],
          andares: [
            {
              ...p.andares[0],
              celulas: cel,
              arestas: { 'h,2,4': 'porta', 'h,4,4': 'janela' },
              objetos: [
                o('a', G + 'carvalho.glb', 9, 2),
                o('b', G + 'pinheiro.glb', -4, 1),
                o('c', 'arvore', -4, 12),
                o('d', G + 'arbusto.glb', 6, 5),
                o('e', G + 'flores_rosas.glb', 7, 4),
                o('f', G + 'sebe.glb', 11, 9),
              ],
            },
          ],
        };
      }),
    );
    await ir('Prédio inteiro');
    await est(() => motor.enquadrar?.());
    await ir.tipo('Ambiente', 'Cores');
    await foto('ca_Natural');
    const P = () =>
      est(() => {
        const { tomTerreno, cores } = usar.getState().p;
        return JSON.parse(JSON.stringify({ tomTerreno, cores }));
      });
    for (const n of ['Neve', 'Outono', 'Encantada', 'Lava']) {
      await bt(n).click();
      await foto('ca_' + n);
    }
    const q = await P();
    assert.equal(q.tomTerreno, '#4d4541');
    assert.equal(q.cores.brilho, 1);
    assert.equal(q.cores.grama, undefined);
    assert.equal(await bt('Lava').getAttribute('aria-pressed'), 'true');
    ok('construção: conjuntos prontos');
    await ir.hora('Noite');
    await foto('ca_LavaNoite');
    await ir('Só este andar');
    await foto('ca_LavaPlanta');
    await ir.tipo('Ambiente', 'Cores');
    await p.getByLabel('Cor: rios e lagos').fill('#22cc88');
    await p.waitForFunction(() => usar.getState().p.cores?.agua === '#22cc88');
    await foto('ca_Verde');
    await bt('Natural').click();
    assert.deepEqual(await P(), {});
    await bt('Desfazer').click();
    assert.equal((await P()).cores.agua, '#22cc88');
    ok('construção: água acesa à noite, cor própria, voltar e desfazer');
  }
  assert.deepEqual(erros, []);
  ok('sem erros no console');
} catch (e) {
  await p.screenshot({ path: S + parte + '_falha.png' }).catch(() => {});
  console.log('FALHOU', e.message, erros.slice(0, 3));
  process.exitCode = 1;
} finally {
  await b.close();
}
