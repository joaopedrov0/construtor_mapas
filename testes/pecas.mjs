// Teste de ponta a ponta no Chrome instalado. Antes: npm run dev. Uso: node testes/pecas.mjs [pasta com .glb de verdade]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { mesaGlb } from './glb.mjs';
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
  const an = () => est(() => window.usar.getState().p.andares[0]),
    arq = (name, buffer) => ({
      name,
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(buffer),
    }),
    manda = async (...f) => {
      await p.getByTestId('glb').setInputFiles(f);
      await p.waitForFunction(() => !/Importando/.test(window.usar.getState().aviso ?? ''));
      return est(() => window.usar.getState().aviso);
    },
    sel = () => p.locator('section', { hasText: 'Ajustes da peça' }),
    num = async (r, v) => {
      const c = sel().getByLabel(r, { exact: true });
      await c.fill(String(v));
      await c.press('Enter');
    },
    medida = (t) => sel().getByText(t).waitFor();
  const abre = async (g) => {
    await g.goto('http://localhost:5180/construcao.html', { waitUntil: 'networkidle' });
    await g.waitForFunction(() => window.usar.getState().versao > 0);
  };
  await abre(p);
  await ir('Novo');
  await ir('Estilizado');
  await p.keyboard.press('r');
  await arrasta([0.5, 0.5], [7.5, 5.5]);
  await p.keyboard.press('m');
  let a = await manda(arq('mesa_azul.glb', mesaGlb({ textura: 2048 })), arq('ruim.glb', 'oi'));
  assert.match(a, /1 peça pronta/);
  assert.match(a, /ruim\.glb: não é um arquivo GLB/);
  const tipo = await est(() => window.usar.getState().pecas.movel);
  assert.match(tipo, /^glb:[0-9a-f]{16}$/);
  await medida('200 × 100 × 80 cm · 24 triângulos');
  ok('importa a boa, explica a ruim, e já seleciona a peça');
  await clica(2, 2);
  await clica(5, 2);
  await p.keyboard.press('o');
  await clica(2.2, 2.1);
  let o = (await an()).objetos;
  assert.deepEqual(
    o.map((q) => q.tipo),
    [tipo, tipo, 'prato'],
  );
  await p.keyboard.press('m');
  await foto('p1_importada');
  const cor = await est(async () => {
    const m = window.motor,
      c = m.fotografar({
        id: '',
        nome: '',
        andar: window.usar.getState().p.andares[0].id,
        x: 4,
        y: 1,
        w: 2,
        h: 2,
        pxPorQuadrado: 100,
        grade: false,
        sombraOcultos: true,
      }),
      d = c.getContext('2d').getImageData(100, 100, 1, 1).data;
    return [...d].slice(0, 3);
  });
  assert.ok(cor[2] > cor[0] * 1.8, 'tampo azul: ' + cor);
  ok('textura aparece na foto (' + cor + ')');
  await num('Largura', 150);
  await medida('150 × 75 × 60 cm');
  await sel().getByRole('button', { name: 'Virar a frente' }).click();
  await medida('75 × 150 × 60 cm');
  await num('Alcance da luz', 4);
  await num('Apoio para objetos', 50);
  await sel().getByLabel('Conjunto').fill('Taverna');
  await sel().getByLabel('Conjunto').press('Enter');
  await p.getByRole('button', { name: 'Taverna', exact: true }).waitFor();
  ok('tamanho, frente, luz, apoio e conjunto');
  await p.keyboard.press('s');
  await clica(5, 2);
  await bt('Mais ajustes').click();
  await p.getByLabel('Trocar as 2 iguais do projeto').check();
  await p.getByLabel('Trocar por').selectOption('mesa');
  assert.deepEqual(
    (await an()).objetos.map((q) => q.tipo),
    ['mesa', 'mesa', 'prato'],
  );
  await p.keyboard.press('Control+z');
  assert.equal((await an()).objetos[0].tipo, tipo);
  ok('trocar todas as iguais, e desfazer');
  await p.keyboard.press('m');
  assert.equal(await sel().getByRole('button', { name: 'Excluir peça' }).isDisabled(), true);
  const cj = await baixa(() => sel().getByRole('button', { name: 'Salvar conjunto' }).click());
  ok('peça em uso não pode ser excluída; conjunto salvo');
  const antes = await est(() => JSON.stringify(window.usar.getState().p)),
    proj = await baixa(() => p.keyboard.press('Control+s'));
  await p.waitForTimeout(500);
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForFunction(() => window.usar.getState().versao > 0);
  assert.equal(await est(() => JSON.stringify(window.usar.getState().p)), antes);
  await p.keyboard.press('m');
  await est((t) => {
    const s = window.usar.getState();
    s.por({ pecas: { ...s.pecas, movel: t } });
  });
  await p.evaluate((t) => {
    const s = window.usar.getState();
    s.por({ pecas: { ...s.pecas, movel: t } });
  }, tipo);
  await medida('75 × 150 × 60 cm');
  ok('recarregar mantém a peça e os ajustes');
  const c2 = await b.newContext({ viewport: { width: 1440, height: 860 } }),
    q = await c2.newPage();
  q.on('pageerror', (e) => erros.push('outro: ' + e.message));
  await abre(q);
  await q.locator("input[type=file][accept='.json']").setInputFiles(proj);
  await q.waitForFunction(() => window.usar.getState().p.andares[0].objetos.length === 3);
  assert.equal(await q.evaluate(() => JSON.stringify(window.usar.getState().p)), antes);
  await q.keyboard.press('m');
  await q.getByRole('button', { name: 'Mesa azul' }).waitFor();
  await c2.close();
  ok('o arquivo do projeto leva a peça para outro navegador');
  const c3 = await b.newContext(),
    r = await c3.newPage();
  await abre(r);
  await r.keyboard.press('m');
  const dt = await r.evaluateHandle(
    (t) => {
      const d = new DataTransfer();
      d.items.add(new File([t], 'x.conjunto.json'));
      return d;
    },
    fs.readFileSync(cj, 'utf8'),
  );
  await r.dispatchEvent('canvas', 'drop', { dataTransfer: dt });
  await r.getByRole('button', { name: 'Taverna', exact: true }).waitFor();
  await c3.close();
  ok('conjunto solto na janela é importado');
  await est(() => {
    const s = window.usar.getState();
    s.mudar((p) => ({ ...p, andares: p.andares.map((a) => ({ ...a, objetos: [] })) }));
  });
  await sel().getByRole('button', { name: 'Excluir peça' }).click();
  await p.getByRole('button', { name: 'Taverna', exact: true }).waitFor({ state: 'detached' });
  await p.keyboard.press('Control+z');
  assert.equal((await an()).objetos.length, 3);
  await foto('p2_ausente');
  ok('excluir a peça e desfazer deixa um marcador, sem quebrar');
  await manda(arq('mesa_a.glb', mesaGlb()), arq('mesa_b.glb', mesaGlb({ escala: 2 })));
  await medida('400 × 200 × 160 cm · 24 triângulos');
  await num('Largura', 200);
  await sel().getByRole('button', { name: 'Usar esta escala no conjunto' }).click();
  await p.getByText('1 peça acompanhou esta escala.').waitFor();
  await p.getByRole('button', { name: 'Mesa a', exact: true }).click();
  await medida('100 × 50 × 40 cm · 24 triângulos');
  ok('uma escala para o conjunto inteiro');
  const pasta = process.argv[2];
  if (pasta) {
    const fsr = fs
      .readdirSync(pasta)
      .filter((n) => n.endsWith('.glb'))
      .map((n) => path.join(pasta, n));
    await p.getByTestId('glb').setInputFiles(fsr);
    await p.waitForFunction(() => /prontas/.test(window.usar.getState().aviso ?? ''), null, {
      timeout: 30000,
    });
    console.log('reais:', await est(() => window.usar.getState().aviso));
    await foto('p3_paleta_real');
    await est(async () => {
      const { CATALOGO } = await import('/src/catalogo.ts'),
        T = (n) =>
          Object.keys(CATALOGO).find((k) => CATALOGO[k].nome === n && !CATALOGO[k].ausente),
        cel = {},
        am = window.usar.getState().p.andares[0].celulas['0,0'];
      for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) cel[x + ',' + y] = am;
      const l = [
        ['Table long', 5, 4, 90],
        ['Chair', 4.3, 2.9, 0],
        ['Chair', 5.6, 2.9, 0],
        ['Stool', 4.4, 5.1, 180],
        ['Plate food A', 4.4, 3.8, 0],
        ['Candle triple', 5.2, 4, 0],
        ['Bottle A green', 5.8, 3.7, 0],
        ['Shelf large', 8, 0.3, 0],
        ['Bed decorated', 1.2, 1.4, 0],
        ['Barrel large', 10, 7, 0],
        ['Keg', 8.6, 7, 0],
        ['Crates stacked', 1.1, 6.8, 20],
        ['Pillar', 2.8, 3, 0],
        ['Column', 8, 3, 0],
        ['Torch mounted', 5, 0.3, 0],
      ].map(([n, x, y, giro], i) => ({ id: 'r' + i, tipo: T(n), x, y, giro, escala: 1 }));
      const s = window.usar.getState();
      s.mudar((p) => ({
        ...p,
        sol: { ...p.sol, periodo: 'noite' },
        andares: [{ ...p.andares[0], celulas: cel, objetos: l }],
      }));
      s.por({ ferramenta: 'selecionar', inclinada: true });
      window.motor.enquadrar();
    });
    await p.waitForTimeout(300);
    await foto('p5_reais');
    await ir.hora('Dia');
    await foto('p6_reais_dia');
    await ir('De cima');
    await p.keyboard.press('m');
    const nomes = await p.locator('.paleta button').evaluateAll((l) => l.map((e) => e.title));
    console.log(nomes.slice(0, 20).join(', '));
    fs.writeFileSync(
      S + 'reais.json',
      JSON.stringify(
        await p.evaluate(async () => {
          const { CATALOGO } = await import('/src/catalogo.ts');
          return Object.fromEntries(
            Object.entries(CATALOGO)
              .filter(([t, d]) => t.startsWith('glb:') && !d.ausente)
              .map(([t, d]) => [
                d.nome,
                [t, d.grupo, +d.larg.toFixed(2), +d.prof.toFixed(2), +d.alt.toFixed(2)],
              ]),
          );
        }),
      ),
    );
    console.log(
      'carga:',
      await est(async () => {
        const s = window.usar.getState(),
          { CATALOGO } = await import('/src/catalogo.ts'),
          t = Object.keys(CATALOGO).filter((k) => k.startsWith('glb:') && !CATALOGO[k].ausente),
          l = Array.from({ length: 1000 }, (_, i) => ({
            id: 'c' + i,
            tipo: t[i % t.length],
            x: (i % 40) * 2,
            y: Math.floor(i / 40) * 2,
            giro: (i * 37) % 360,
            escala: 1,
          }));
        s.mudar((p) => ({ ...p, andares: [{ ...p.andares[0], objetos: l }] }));
        await new Promise((r) => setTimeout(r, 500));
        window.motor.enquadrar();
        const t0 = performance.now();
        let k = 0;
        await new Promise((f) => {
          const g = () => {
            window.motor.mover(1, 0);
            ++k < 60 ? requestAnimationFrame(g) : f();
          };
          g();
        });
        return `1000 peças importadas: montar ${window.motor.tempoMontagem.toFixed(0)} ms, ${(60000 / (performance.now() - t0)).toFixed(0)} quadros/s, ${window.motor.r.info.render.triangles} triângulos`;
      }),
    );
    await foto('p4_carga');
  }
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  console.log('FALHOU:', e.message.slice(0, 900));
  console.log('erros:', erros);
  await p.screenshot({ path: S + 'falha_pecas.png' });
  process.exitCode = 1;
} finally {
  await b.close();
}
