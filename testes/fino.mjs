// Relevo de verdade em paredes e pisos: aparece de perto, some de longe e desliga quando a resolução baixa. Antes: npm run dev. Uso: node testes/fino.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  p = await (
    await b.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion: 'reduce' })
  ).newPage(),
  erros = [],
  ok = (t) => console.log('ok  ' + t);
p.on('pageerror', (e) => erros.push(e.message));
p.on('console', (m) => {
  if (m.type() === 'error' || /THREE|GL_|WebGL/.test(m.text())) erros.push(m.text());
});
/** Parte dos pontos da tela que muda quando o relevo é ligado. */
const diferenca = (parede, zoom) =>
  p.evaluate(
    async ([parede, zoom]) => {
      const s = window.usar.getState(),
        m = window.motor,
        { detalhe } = await import('/src/ritmo.ts'),
        { prontas } = await import('/src/texturas.ts');
      window.usar.setState({
        dupla: false,
        inclinada: true,
        isolar: false,
        p: { ...s.p, ambientes: s.p.ambientes.map((a) => ({ ...a, parede })) },
      });
      await new Promise((f) => setTimeout(f, 500));
      await prontas();
      m.zoom = zoom;
      m.alvo.set(16.75, 1.5, 9.75);
      const cv = window.palco.r.domElement,
        ler = async (l) => {
          window.palco.todos();
          await new Promise((f) => setTimeout(f, 400));
          detalhe.uRelevo.value = l;
          m.sujo = true;
          m.quadro();
          const c = new OffscreenCanvas(cv.width, cv.height).getContext('2d');
          c.drawImage(cv, 0, 0);
          return c.getImageData(0, 0, cv.width, cv.height).data;
        },
        A = await ler(0),
        B = await ler(1);
      let n = 0;
      for (let i = 0; i < A.length; i += 4) n += Math.abs(A[i] - B[i]) > 8;
      return n / (A.length / 4);
    },
    [parede, zoom],
  );
try {
  await p.goto('http://localhost:5180/construcao.html');
  await p.waitForFunction(() => window.motor && !window.usar.getState().carregando, null, {
    timeout: 30000,
  });
  await p.waitForTimeout(1200);
  const perto = await diferenca('realista/castelo', 6);
  assert(perto > 0.1, `de perto, mudou ${perto}`);
  ok('de perto, as juntas afundam');
  const tinta = await diferenca('realista/castelo~#a05a40', 6);
  assert(tinta > 0.1, `com tinta, mudou ${tinta}`);
  ok('a parede pintada também tem relevo');
  assert((await diferenca('realista/reboco', 6)) < 0.03);
  ok('o reboco liso fica como estava');
  assert.equal(await diferenca('realista/castelo', 60), 0);
  ok('de longe, a imagem é a mesma');
  const nivel = (n) =>
    p.evaluate(async (n) => {
      const { detalhe } = await import('/src/ritmo.ts');
      window.palco.ritmo.fixo = n;
      for (let i = 0; i < 4; i++) {
        window.motor.mover(2, 1);
        await new Promise((f) => requestAnimationFrame(f));
      }
      return detalhe.uRelevo.value;
    }, n);
  assert.equal(await nivel(1), 0);
  await p.waitForTimeout(700);
  assert.equal(
    await p.evaluate(async () => (await import('/src/ritmo.ts')).detalhe.uRelevo.value),
    1,
  );
  assert.equal(await nivel(0), 1);
  ok('com a resolução menor, em movimento, o relevo desliga e volta ao parar');
  assert.deepEqual(erros, []);
  ok('sem erros');
} catch (e) {
  console.log('FALHOU', e.message);
  process.exitCode = 1;
}
await b.close();
