// Mesa de jogo, pelo mouse. Antes: npm run dev. Uso: node testes/mesa.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
const S = 'testes/saida/',
  b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu'],
  }),
  cx = await b.newContext({ viewport: { width: 1440, height: 900 } }),
  erros = [];
const olha = (p) => {
    p.on('pageerror', (e) => erros.push('pagina: ' + e.message));
    p.on('console', (m) => {
      if (m.type() === 'error' || /THREE/.test(m.text())) erros.push(m.text());
    });
    p.setDefaultTimeout(9000);
    return p;
  },
  p = olha(await cx.newPage());
const ok = (t) => console.log('ok  ' + t),
  est = (f, a) => p.evaluate(f, a),
  bt = (n) => p.getByRole('button', { name: n, exact: true }),
  foto = (n, q = p) => q.waitForTimeout(500).then(() => q.screenshot({ path: S + n + '.png' })),
  M = () =>
    est(() => {
      const s = window.usarMesa.getState();
      return { andar: s.andar, sel: s.sel, fichas: s.mesa.fichas };
    });
const px = (x, y) =>
  est(
    ([x, y]) => {
      const m = window.motorMesa,
        r = m.tela.getBoundingClientRect();
      m.posicionarJa();
      const h = m.solo(x, y),
        q = m.alvo
          .clone()
          .set(x * 1.5, m.alvo.y + h, y * 1.5)
          .project(m.cam);
      return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height];
    },
    [x, y],
  );
const clica = async (x, y) => {
    await p.mouse.move(...(await px(x, y)));
    await p.mouse.click(...(await px(x, y)));
    await p.waitForTimeout(120);
  },
  leva = async (a, z, tecla) => {
    await p.mouse.move(...(await px(...a)));
    await p.mouse.down();
    const q = await px(...z);
    await p.mouse.move(q[0] - 9, q[1]);
    if (tecla) await p.keyboard.down(tecla);
    await p.mouse.move(...q);
    const nota = await p.locator('.medida').textContent();
    await p.mouse.up();
    if (tecla) await p.keyboard.up(tecla);
    await p.waitForTimeout(1900);
    return nota;
  };
const pronta = (q) =>
    q.waitForFunction(
      () => window.usarMesa?.getState().mesa && !window.usarMesa.getState().carregando,
      null,
      { timeout: 30000 },
    ),
  vendo = (x, y) =>
    est(
      ([x, y]) => {
        const s = window.usarMesa.getState(),
          c = window.campoMesa(s.mesa.p);
        return window.vistoMesa(s.mesa.visto[s.mesa.p.andares[s.andar].id], c, { x, y });
      },
      [x, y],
    );
try {
  await p.goto('http://localhost:5180/mesa.html', { waitUntil: 'load' });
  await p.getByRole('heading', { name: 'Mesa de jogo' }).waitFor();
  await foto('m0_vazia');
  // duas salas com porta, escada para o andar de cima
  const cel = (w, h) =>
      Object.fromEntries(
        Array.from({ length: w * h }, (_, i) => [`${i % w},${(i / w) | 0}`, i % w < 6 ? 'a' : 'b']),
      ),
    ob = (tipo, x, y, giro = 0) => ({ id: tipo + x + y, tipo, x, y, giro, escala: 1 });
  const mapa = {
    ...JSON.parse(
      JSON.stringify(await est(async () => (await import('/src/modelo.ts')).novoProjeto())),
    ),
    nome: 'Estalagem',
    estilo: 'realista',
    ambientes: [
      { id: 'a', nome: 'Salão', piso: 'realista/madeira', parede: 'realista/castelo' },
      { id: 'b', nome: 'Cozinha', piso: 'realista/lajes', parede: 'realista/castelo' },
    ],
    andares: [
      {
        id: 't',
        nome: 'Térreo',
        altura: 3,
        celulas: cel(12, 7),
        arestas: { 'v,6,3': 'porta', 'h,3,7': 'porta', 'h,9,0': 'janela' },
        formas: [],
        escadas: [
          {
            id: 'e',
            pontos: [
              { x: 1, y: 0.5 },
              { x: 5, y: 0.5 },
            ],
            largura: 1,
            ate: 'andar',
            corrimao: true,
          },
        ],
        objetos: [
          ob('tocha', 0.2, 4.5, 270),
          ob('tocha', 6.2, 1.5, 90),
          ob('tocha', 11.8, 3.5, 90),
          ob('mesa', 3, 4.5),
          ob('estante', 9, 6.7, 180),
        ],
      },
      {
        id: 'c',
        nome: '1º andar',
        altura: 3,
        celulas: cel(12, 7),
        arestas: { 'v,6,3': 'porta' },
        formas: [],
        escadas: [],
        objetos: [ob('tocha', 0.2, 4.5, 270), ob('tocha', 11.8, 3.5, 90)],
      },
    ],
  };
  await p.locator('.vazia input[type=file]').setInputFiles({
    name: 'e.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(mapa)),
  });
  await pronta(p);
  await p.waitForTimeout(600);
  assert.equal(await est(() => window.usarMesa.getState().mesa.p.nome), 'Estalagem');
  ok('abre a construção na mesa');
  const barra = p.getByRole('navigation', { name: 'Pôr no mapa' });
  await barra.getByRole('button', { name: 'Personagem' }).click();
  await clica(1.5, 2.5);
  await barra.getByRole('button', { name: 'Inimigo' }).click();
  await clica(9.5, 3.5);
  let m = await M();
  assert.deepEqual(
    m.fichas.map((f) => [f.lado, f.x, f.y]),
    [
      ['jogador', 1.5, 2.5],
      ['inimigo', 9.5, 3.5],
    ],
  );
  assert.equal(await vendo(3.5, 5.5), true);
  assert.equal(await vendo(9.5, 3.5), false);
  ok('fichas no mapa, e a névoa se abre só na sala do personagem');
  await foto('m1_mestre');
  await bt('Jogadores').click();
  await foto('m2_jogadores');
  assert.equal(await p.locator('.nome-ficha:not([hidden])').count(), 1);
  const ocultos = () => est(() => window.motorMesa.v.ocultos);
  assert.ok((await ocultos()).includes('estante96.7'), 'a estante da cozinha aparece');
  assert.ok(!(await ocultos()).includes('mesa34.5'), 'a mesa do salão some');
  ok('os jogadores não veem o inimigo nem a estante atrás da porta');
  await bt('De cima').click();
  await foto('m3_de_cima');
  await bt('Inclinada').click();
  await bt('Mestre').click();
  let nota = await leva([1.5, 2.5], [4.5, 2.5]);
  assert.match(nota, /4,5 m · 3 quadrados/);
  m = await M();
  assert.deepEqual([m.fichas[0].x, m.fichas[0].y], [4.5, 2.5]);
  ok('arrastar anda e mede: ' + nota);
  nota = await leva([4.5, 2.5], [8.5, 3.5]);
  m = await M();
  assert.equal(m.fichas[0].x, 4.5);
  assert.match(nota, /Não há caminho|Porta fechada/);
  ok('a porta fechada barra: ' + nota.split('\n')[0]);
  await clica(6, 3.5);
  assert.equal(
    await est(() => window.usarMesa.getState().mesa.p.andares[0].modelos['v,6,3'].aberta),
    true,
  );
  assert.equal(await vendo(8.5, 4.7), true);
  ok('clicar na porta abre, e a visão passa por ela');
  await leva([4.5, 2.5], [7.5, 3.5]);
  m = await M();
  assert.equal(m.fichas[0].x, 7.5);
  await bt('Jogadores').click();
  await foto('m4_porta_aberta');
  assert.ok(!(await ocultos()).includes('estante96.7'), 'a estante já vista some');
  await bt('Mestre').click();
  await p.keyboard.press('Control+z');
  m = await M();
  assert.equal(m.fichas[0].x, 4.5);
  ok('Ctrl+Z desfaz o movimento');
  nota = await leva([4.5, 2.5], [4.5, 0.5]);
  m = await M();
  assert.match(nota, /Sobe para 1º andar/);
  assert.equal(m.andar, 1);
  assert.equal(m.fichas[0].andar, 'c');
  await foto('m5_andar_de_cima');
  nota = await leva([m.fichas[0].x, m.fichas[0].y], [3.5, 0.5]);
  m = await M();
  assert.match(nota, /Desce para Térreo/);
  assert.equal(m.andar, 0);
  ok('sobe e desce a escada, e a vista acompanha');
  await est(() => window.usarMesa.setState({ sel: window.usarMesa.getState().mesa.fichas[0].id }));
  const f0 = (await M()).fichas[0];
  await p.locator('body').press('ArrowDown');
  await p.waitForTimeout(400);
  const f1 = (await M()).fichas[0];
  assert.equal(Math.abs(f1.x - f0.x) + Math.abs(f1.y - f0.y), 1);
  ok('as setas andam um quadrado');
  // a parede entre as salas: some quando taparia o personagem, fica inteira quando é o fundo da sala dele
  const parede = (x, y) =>
      est(
        ([x, y]) => {
          const s = window.usarMesa.getState();
          window.usarMesa.setState({
            mesa: {
              ...s.mesa,
              fichas: s.mesa.fichas.map((q, i) => (i ? q : { ...q, x, y, alto: undefined })),
            },
          });
          // o ponto mais alto da parede entre as salas, longe das paredes de fora
          const m = window.motorMesa;
          let alto = 0;
          for (const k of m.conteudo.children) {
            const g = k.geometry?.attributes.position;
            if (!k.name || !g || k.material === m.invisivel) continue;
            for (let i = 0; i < g.count; i++)
              if (Math.abs(g.getX(i) - 9) < 0.16 && g.getZ(i) > 1 && g.getZ(i) < 9.5)
                alto = Math.max(alto, g.getY(i));
          }
          return [m.v.atual.join(), alto > 2 ? 'inteira' : 'baixa'];
        },
        [x, y],
      ),
    giro = await est(() => window.motorMesa.giro);
  assert.deepEqual(await parede(3.5, 4.5), ['a', 'baixa']);
  await foto('m14_sala_a');
  assert.deepEqual(await parede(8.5, 4.5), ['b', 'inteira']);
  assert.deepEqual(await parede(3.5, 4.5), ['a', 'baixa']);
  await parede(8.5, 4.5);
  await foto('m15_sala_b');
  assert.equal(await est(() => window.motorMesa.giro), giro);
  await parede(f1.x, f1.y);
  ok('as paredes acompanham o cômodo do personagem');
  await leva([f1.x, f1.y], [2.5, 0.5]);
  m = await M();
  assert.equal(m.andar, 0);
  assert.ok(m.fichas[0].alto > 0.8, 'alto ' + m.fichas[0].alto);
  await foto('m9_na_escada');
  await est(async () => {
    const s = window.usarMesa.getState(),
      f = s.mesa.fichas.map((q, i) => (i ? q : { ...q, x: 1.5, y: 3.5, alto: undefined }));
    window.usarMesa.setState({ mesa: { ...s.mesa, fichas: f } });
  });
  ok('a ficha para no meio da escada, na altura do degrau');
  await p.keyboard.press('Escape');
  await p.getByLabel('De onde vem').selectOption('escuro');
  await p.getByLabel('Horário').selectOption('noite');
  await p.waitForTimeout(300);
  await bt('Jogadores').click();
  await foto('m10_escuro');
  await bt('Mestre').click();
  await est(() => window.usarMesa.setState({ sel: window.usarMesa.getState().mesa.fichas[0].id }));
  const pf = p.getByRole('complementary', { name: 'Ficha' });
  await pf.getByLabel('Luz que carrega').selectOption('8');
  await bt('Jogadores').click();
  await foto('m11_tocha');
  await bt('Mestre').click();
  await est(() => window.usarMesa.setState({ sel: window.usarMesa.getState().mesa.fichas[0].id }));
  await pf.getByLabel('Luz que carrega').selectOption('0');
  await pf.getByLabel('Vê no escuro').fill('8');
  await bt('Jogadores').click();
  await foto('m12_ve_no_escuro');
  await bt('Mestre').click();
  await p.getByLabel('De onde vem').selectOption('mapa');
  await bt('Jogadores').click();
  await foto('m13_noite_mapa');
  await bt('Mestre').click();
  await est(() => window.usarMesa.setState({ sel: window.usarMesa.getState().mesa.fichas[0].id }));
  ok('escuro, tocha na mão e visão no escuro');
  const painel = p.getByRole('complementary', { name: 'Ficha' });
  await painel.getByLabel('Nome').fill('Lia Ventos');
  await painel.getByLabel('Nome').press('Enter');
  await painel.getByRole('button', { name: 'Marcar pontos de vida' }).click();
  await painel.getByRole('button', { name: 'Tirar 1 de vida' }).click();
  m = await M();
  assert.deepEqual(
    [m.fichas[0].nome, m.fichas[0].vida, m.fichas[0].vidaMax],
    ['Lia Ventos', 9, 10],
  );
  await painel.locator('input[type=file]').setInputFiles({
    name: 'r.png',
    mimeType: 'image/png',
    buffer: await p.locator('canvas').first().screenshot(),
  });
  await p.waitForFunction(() => window.usarMesa.getState().mesa.fichas[0].img);
  ok('nome, vida e imagem da ficha');
  await foto('m6_ficha');
  // janela dos jogadores
  await est(() => {
    const s = window.usarMesa.getState();
    window.usarMesa.setState({
      mesa: {
        ...s.mesa,
        fichas: s.mesa.fichas.map((f) => (f.lado === 'inimigo' ? { ...f, oculta: true } : f)),
      },
    });
  });
  const [j] = await Promise.all([cx.waitForEvent('page'), bt('Tela dos jogadores').click()]);
  olha(j);
  await j.setViewportSize({ width: 1280, height: 720 });
  await pronta(j);
  const J = () =>
    j.evaluate(() => {
      const s = window.usarMesa.getState();
      return {
        fichas: s.mesa.fichas.map((f) => [f.nome, f.x, f.y, f.andar]),
        andar: s.andar,
        botoes: document.querySelectorAll('button').length,
      };
    });
  let q = await J();
  assert.equal(q.fichas.length, 1);
  assert.equal(q.botoes, 0);
  await foto('m7_janela', j);
  await p.bringToFront();
  m = await M();
  await leva([m.fichas[0].x, m.fichas[0].y], [4.5, 0.5]);
  await j.waitForTimeout(500);
  q = await J();
  assert.equal(q.andar, 1);
  assert.equal(q.fichas[0][3], 'c');
  ok('a janela dos jogadores acompanha, sem a ficha oculta');
  await p.waitForTimeout(900);
  await p.reload();
  await pronta(p);
  m = await M();
  assert.deepEqual([m.fichas.length, m.fichas[0].nome], [2, 'Lia Ventos']);
  assert.equal(await est(() => Object.keys(window.usarMesa.getState().mesa.visto).length), 2);
  ok('recarregar a página mantém a mesa');
  const ed = olha(await cx.newPage());
  await ed.goto('http://localhost:5180/construcao.html', { waitUntil: 'load' });
  await ed.waitForFunction(() => window.usar && !window.usar.getState().carregando, null, {
    timeout: 30000,
  });
  await ed.getByRole('button', { name: 'Menu do projeto' }).click();
  const [n] = await Promise.all([
    cx.waitForEvent('page'),
    ed.getByRole('button', { name: 'Jogar nesta construção' }).click(),
  ]);
  olha(n);
  await n.waitForFunction(
    () =>
      window.usarMesa?.getState().mesa?.p.nome !== 'Estalagem' && window.usarMesa?.getState().mesa,
    null,
    { timeout: 20000 },
  );
  await pronta(n);
  await foto('m8_do_editor', n);
  ok('o editor manda a construção para a mesa');
  assert.deepEqual(erros, []);
  ok('sem erros no console');
} catch (e) {
  console.log('FALHOU', e.message, erros.slice(0, 4));
  await p.screenshot({ path: S + 'm_falha.png' });
  process.exitCode = 1;
} finally {
  await b.close();
}
