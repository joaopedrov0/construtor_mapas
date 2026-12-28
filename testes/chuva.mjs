// Chuva: riscos, chão molhado e cômodos secos. Antes: npm run dev. Uso (sozinho, para medir direito): node testes/chuva.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { ajuda } from './ajuda.mjs';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(),
  erros = [];
p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE|GL_|WebGL/.test(m.text())) erros.push(m.text().slice(0, 900));
});
p.setDefaultTimeout(6000);
const ir = await ajuda(p),
  ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  P = () => est(() => window.usar.getState().p),
  foto = (n) => p.waitForTimeout(250).then(() => p.screenshot({ path: S + n + '.png' })),
  ef = (e) =>
    est((e) => window.usar.getState().mudar((p) => ({ ...p, efeitos: e })), e).then(() =>
      p.waitForTimeout(200),
    );
// quanto a chuva muda cada ponto: riscos aparecem como pontos bem mais claros que os vizinhos
const riscos = (x, y, w, h, andar = 0) =>
  est(
    ([x, y, w, h, andar]) => {
      const c = window.motor.fotografar({
        id: 'z',
        nome: 'z',
        andar: window.usar.getState().p.andares[andar].id,
        x,
        y,
        w,
        h,
        pxPorQuadrado: 64,
        grade: false,
      });
      window.motor.mantos.riscos.visible = false;
      const s = window.motor.fotografar({
        id: 'z',
        nome: 'z',
        andar: window.usar.getState().p.andares[andar].id,
        x,
        y,
        w,
        h,
        pxPorQuadrado: 64,
        grade: false,
      });
      window.motor.mantos.riscos.visible = true;
      const a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data,
        b = s.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 0; i < a.length; i += 4)
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) > 6) n++;
      return (n / (a.length / 4)) * 100;
    },
    [x, y, w, h, andar],
  );
const ms = () =>
  est(async () => {
    const m = window.motor,
      gl = m.r.getContext(),
      px = new Uint8Array(4),
      l = [];
    for (let i = 0; i < 90; i++) {
      const t = performance.now();
      m.quadro();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      l.push(performance.now() - t);
    }
    return Math.round(l.sort((a, b) => a - b)[45] * 100) / 100;
  });
try {
  await p.goto('http://localhost:5180/construcao.html', {
    waitUntil: 'networkidle',
    timeout: 25000,
  });
  await ir('Novo');
  await est(() =>
    window.usar.getState().mudar((p) => {
      const cel = {};
      for (let y = 0; y < 5; y++) for (let x = 0; x < 11; x++) cel[`${x},${y}`] = x < 7 ? 's' : 'v';
      const o = (i, tipo, x, y, giro = 0) => ({ id: 'o' + i, tipo, x, y, giro, escala: 1 }),
        arv = [
          [-3, -2],
          [14, -2],
          [15, 4],
          [-5, 4],
          [4, -4],
          [-6, 1],
        ].map(([x, y], i) => o(i, 'glb:Realista/carvalho.glb', x, y, i * 50)),
        an = {
          ...p.andares[0],
          celulas: cel,
          arestas: {
            'h,3,5': 'porta',
            'h,1,5': 'janela',
            'h,5,5': 'janela',
            ...Object.fromEntries(
              [7, 8, 9, 10].flatMap((x) => [
                [`h,${x},0`, 'baixa'],
                [`h,${x},5`, 'baixa'],
              ]),
            ),
            ...Object.fromEntries([0, 1, 2, 3, 4].map((y) => [`v,11,${y}`, 'baixa'])),
          },
          objetos: [...arv, o(90, 'tocha', 2.5, 5.15, 180), o(91, 'mesa', 3.5, 2.5)],
        };
      const c2 = {};
      for (let y = 0; y < 5; y++) for (let x = 0; x < 7; x++) c2[`${x},${y}`] = 's';
      return {
        ...p,
        cobertura: { forma: 'duas', angulo: 40 },
        ambientes: [
          { id: 's', nome: 'Sala', piso: 'realista/tabuas', parede: 'realista/castelo' },
          {
            id: 'v',
            nome: 'Varanda',
            piso: 'realista/lajes',
            parede: 'realista/castelo',
            aberto: true,
          },
        ],
        andares: [
          an,
          {
            ...an,
            id: 'a1',
            nome: '1º andar',
            celulas: c2,
            arestas: { 'h,3,5': 'janela' },
            objetos: [],
          },
        ],
        caminhos: [
          {
            id: 'c',
            mat: 'realista/terra',
            largura: 2,
            pontos: [
              { x: 3.5, y: 5 },
              { x: 3.5, y: 8 },
              { x: 16, y: 9 },
            ],
          },
          {
            id: 'r',
            mat: 'agua',
            largura: 3,
            pontos: [
              { x: -12, y: 12 },
              { x: 4, y: 13 },
              { x: 18, y: 11 },
            ],
          },
        ],
      };
    }),
  );
  await p.waitForTimeout(600);
  const chao = () =>
      est(() => {
        const c = window.motor.fotografar({
            id: 'z',
            nome: 'z',
            andar: window.usar.getState().p.andares[0].id,
            x: -4,
            y: 6,
            w: 5,
            h: 4,
            pxPorQuadrado: 32,
            grade: false,
          }),
          d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let s = 0;
        for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3;
        return s / (d.length / 4);
      }),
    seco = await chao();
  await ir.tipo('Ambiente', 'Vida e clima');
  await p.locator('.bandeja').getByLabel('Chuva', { exact: true }).fill('70');
  assert.equal((await P()).efeitos.chuva, 0.7);
  await p.waitForTimeout(300);
  await ir.fecha();
  const r = {
    fora: await riscos(-4, 6, 5, 4),
    sala: await riscos(1, 1, 5, 3),
    varanda: await riscos(8, 1, 2, 3),
    cima: await riscos(1, 1, 5, 3, 1),
  };
  console.log('     % da área com riscos:', JSON.stringify(r));
  assert.ok(r.fora > 1 && r.fora < 35 && r.varanda > 0.3);
  assert.ok(r.sala === 0 && r.cima === 0);
  ok('chove fora e na varanda, mas não na sala nem no andar de cima');
  const molhado = await chao();
  console.log('     brilho do chão:', seco.toFixed(0), '->', molhado.toFixed(0));
  assert.ok(molhado < seco * 0.9 && molhado > seco * 0.35);
  ok('o chão molhado escurece');
  await foto('c_planta');
  await bt('Inclinada').click();
  await foto('c_inclinada');
  const T = { chuva: await ms() };
  await ir.hora('Noite');
  await foto('c_noite');
  await ir.hora('Dia');
  await bt('Por fora').click();
  await foto('c_fora');
  T.fora = await ms();
  await bt('Interior').click();
  await foto('c_interior');
  await bt('Inclinada').click();
  await est(() => {
    const m = window.motor;
    m.zoom = 10;
    m.alvo.x = 5;
    m.alvo.z = 12;
    m.desenhar();
  });
  await foto('c_perto');
  await est(() => {
    window.motor.zoom = 120;
    window.motor.desenhar();
  });
  await foto('c_longe');
  await est(() => window.motor.enquadrar());
  await ef({ chuva: 1, nevoa: 0.3, grama: 0.5, filtro: 'sombrio', grao: 0.2, vinheta: 0.4 });
  await foto('c_tudo');
  T.tudo = await ms();
  await ef(undefined);
  T.sem = await ms();
  console.log('     ms por quadro:', JSON.stringify(T));
  assert.ok(T.tudo < 16.6);
  ok('cabe em 60 quadros por segundo');
  await ef({ chuva: 0.7 });
  const em = await est(() => {
    const an = window.usar.getState().p.andares[0].id,
      c = window.motor.fotografar({
        id: 'z',
        nome: 'z',
        andar: an,
        x: -8,
        y: 5,
        w: 20,
        h: 4,
        pxPorQuadrado: 128,
        grade: false,
      }),
      g = c.getContext('2d'),
      dif = (x) => {
        const a = g.getImageData(x, 0, 2, 512).data;
        let s = 0;
        for (let i = 0; i < a.length; i += 8) s += Math.abs(a[i] - a[i + 4]);
        return s / 512;
      };
    return [dif(2047), (dif(2040) + dif(2055)) / 2];
  });
  console.log('     salto na emenda e ao lado:', em.map((v) => v.toFixed(2)).join(' / '));
  assert.ok(em[0] < em[1] * 1.6 + 1);
  ok('imagens grandes saem sem emenda');
  assert.deepEqual(erros, []);
  ok('nenhum erro no console');
} catch (e) {
  console.log('FALHOU: ' + (e.stack ?? e.message).slice(0, 700), erros.slice(0, 3));
  await foto('c_falha');
  process.exitCode = 1;
} finally {
  await b.close();
}
