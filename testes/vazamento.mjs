// A luz de velas e tochas não atravessa paredes nem pisos. Antes: npm run dev. Uso: node testes/vazamento.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (await b.newContext({ viewport: { width: 1100, height: 800 } })).newPage(),
  erros = [];
p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.text());
});
p.setDefaultTimeout(6000);
const ir = await ajuda(p),
  ok = (t) => console.log('ok  ' + t),
  por = (d) => p.evaluate((d) => window.usar.getState().por(d), d);
const monta = (l0, l1 = []) =>
  p.evaluate(
    ([l0, l1]) => {
      const s = window.usar.getState(),
        cel = {},
        ids = s.p.ambientes.map((a) => a.id);
      for (let x = 0; x < 10; x++)
        for (let y = 0; y < 6; y++) cel[`${x},${y}`] = x < 5 ? ids[0] : ids[1];
      const o = ([tipo, x, y, giro = 0], i) => ({
          id: 'z' + i + tipo,
          tipo,
          x,
          y,
          giro,
          escala: 1,
        }),
        f = (q) => ({
          ...q,
          celulas: cel,
          formas: [],
          arestas: {},
          escadas: [],
          relevo: undefined,
        });
      s.mudar((p) => ({
        ...p,
        telhados: undefined,
        caminhos: [],
        noTelhado: [],
        andares: [
          { ...f(p.andares[0]), objetos: l0.map(o) },
          { ...f(p.andares[1]), objetos: l1.map(o) },
        ],
      }));
    },
    [l0, l1],
  );
/** Vermelho menos azul em volta de um ponto (quadrados e metros de altura): positivo = luz de fogo, negativo = luar. */
const calor = async (nome, pts) => {
  await p.waitForTimeout(400);
  const png = (await p.screenshot({ path: S + 'z_' + nome + '.png' })).toString('base64');
  return p.evaluate(
    async ([png, pts]) => {
      const i = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob()),
        g = new OffscreenCanvas(i.width, i.height).getContext('2d'),
        m = window.motor,
        r = m.tela.getBoundingClientRect();
      g.drawImage(i, 0, 0);
      return pts.map(([x, y, h]) => {
        const v = m.alvo
            .clone()
            .set(x * 1.5, h, y * 1.5)
            .project(m.cam),
          d = g.getImageData(
            r.left + ((v.x + 1) / 2) * r.width - 4,
            r.top + ((1 - v.y) / 2) * r.height - 4,
            9,
            9,
          ).data;
        let s = 0;
        for (let k = 0; k < d.length; k += 4) s += d[k] - d[k + 2];
        return Math.round(s / 81);
      });
    },
    [png, pts],
  );
};
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Inclinada');
  await ir.hora('Noite');
  await ir.recolhe();
  await por({ andar: 0 });
  const H = await p.evaluate(() => window.usar.getState().p.andares[0].altura);
  await monta([['candelabro', 5, 3, 90]]);
  let c = await calor('linha', [
    [4, 3.4, 0.02],
    [6.4, 3.4, 0.02],
  ]);
  assert.ok(c[0] > 15 && c[1] < 0, c.join());
  await monta([['candelabro', 5, 3, 270]]);
  c = await calor('linha2', [
    [3.6, 3.4, 0.02],
    [6, 3.4, 0.02],
  ]);
  assert.ok(c[0] < 0 && c[1] > 15, c.join());
  ok('peça na linha da parede ilumina só a sala da frente dela');
  // a estante encosta na parede do outro lado da sala acesa; girando a vista, as costas dela aparecem por cima da parede cortada
  const prof = await p.evaluate(
      async () => (await import('/src/catalogo.ts')).CATALOGO.estante.prof,
    ),
    x = 5.1 + prof / 3 + 0.01;
  await monta([
    ['lustre', 3.5, 1],
    ['lustre', 3.5, 3],
    ['estante', x, 3, 270],
  ]);
  const gira = p.getByRole('button', { name: 'Girar para a direita' });
  await gira.click();
  await gira.click();
  c = await calor('movel', [
    [5.11, 3, 1.6],
    [4, 3, 0.02],
    [7.5, 4, 0.02],
  ]);
  await gira.click();
  await gira.click();
  console.log('     costas da estante, sala acesa, sala escura:', c.join());
  assert.ok(c[0] < 25 && c[1] > 15 && c[2] < 0, c.join());
  ok('móvel encostado não pega a luz da sala vizinha');
  await ir('Interior');
  await p.getByLabel('Separar andares').fill('0');
  await monta([
    ['lustre', 2.5, 3],
    ['lareira', 7.5, 0.5],
  ]);
  c = await calor('andar_baixo', [
    [2.5, 3.5, H + 0.02],
    [7.5, 3, H + 0.02],
  ]);
  assert.ok(Math.max(...c) < 0, c.join());
  await monta(
    [],
    [
      ['lustre', 2.5, 3],
      ['lareira', 7.5, 0.5],
    ],
  );
  c = await calor('andar_cima', [
    [2, 4, H + 0.02],
    [7.5, 2.5, H + 0.02],
  ]);
  assert.ok(Math.min(...c) > 10, c.join());
  ok('com os andares juntos, cada piso recebe só a própria luz');
  // janelas: a luz sai para o chão, mas a face de fora da parede continua escura; no morro, nada desce pelos pilares
  const morro = (alto) =>
    p.evaluate((alto) => {
      const s = window.usar.getState(),
        id = s.p.ambientes[0].id,
        cel = {},
        relevo = {};
      for (let x = 0; x < 6; x++) for (let y = 0; y < 5; y++) cel[`${x},${y}`] = id;
      if (alto)
        for (let i = -40; i <= 2; i++) for (let j = -20; j <= 40; j++) relevo[`${i},${j}`] = alto;
      const luz = [
        ['tocha', 5.8, 1.2, 90],
        ['tocha', 5.8, 3.8, 90],
        ['lustre', 3, 2.5, 0],
      ].map(([tipo, x, y, giro], i) => ({ id: 'm' + i, tipo, x, y, giro, escala: 1 }));
      s.mudar((p) => ({
        ...p,
        telhados: undefined,
        cobertura: { forma: 'reto' },
        noTelhado: [],
        caminhos: [],
        andares: [
          {
            ...p.andares[0],
            celulas: cel,
            formas: [],
            escadas: [],
            modelos: {},
            arestas: { 'v,6,2': 'janela' },
            objetos: luz,
            relevo: alto ? relevo : undefined,
            sustento: 'pedra',
          },
        ],
      }));
      s.por({ andar: 0 });
    }, alto);
  await morro(0);
  await ir('Por fora');
  await p.evaluate(() => window.motor.enquadrar());
  c = await calor('janela_fora', [
    [6.11, 0.6, 1.4],
    [6.11, 1.5, 0.6],
    [6.11, 3.5, 0.6],
    [6.11, 4.4, 1.4],
  ]);
  console.log('     parede por fora:', c.join());
  assert.ok(Math.max(...c) < 5, c.join());
  ok('a parede da janela não brilha por fora');
  await morro(6);
  await p.evaluate(() => window.motor.enquadrar());
  await p.waitForTimeout(300);
  const y = await p.evaluate(() => {
    const m = window.motor;
    return Math.max(...m.luzes.filter((l) => l[1][2] >= 0).map((l) => l[2][1]));
  });
  assert.ok(y > 6, 'a casa subiu com o morro');
  const acende = (f) =>
      p.evaluate((f) => {
        const s = window.usar.getState();
        s.mudar((p) => ({ ...p, sol: { ...p.sol, forca: f } }));
      }, f),
    pts = [
      [3, 2.5, 9.2],
      [6, 5, 1],
      [6, 5, 2.5],
      [5, 5.3, 0.05],
      [6.6, 2.5, 0.05],
      [6.6, 4, 0.05],
    ];
  await acende(200);
  const com = await calor('morro_com', pts);
  await acende(0);
  const semLuz = await calor('morro_sem', pts);
  console.log('     embaixo da casa, com e sem velas:', com.join(), '|', semLuz.join());
  assert.ok(com.every((v, i) => Math.abs(v - semLuz[i]) < 4));
  ok('no morro, a luz não desce pelos pilares');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  console.log('FALHOU: ' + (e.stack ?? e.message).slice(0, 700), erros);
  process.exitCode = 1;
} finally {
  await b.close();
}
