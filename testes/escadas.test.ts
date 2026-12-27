import { expect, test } from 'vitest';
import {
  atravessa,
  cabe,
  celulasEscada,
  dobrada,
  ingreme,
  lance,
  precisa,
  subtrai,
  vaos,
} from '../src/escadas';
import { montarAndar, rodape } from '../src/geometria';
import { barreiras } from '../src/luzes';
import {
  apagarArea,
  arestasDe,
  cercar,
  circulo,
  dentro,
  escadaReta,
  mudarAresta,
  nivelar,
  nivelEm,
  novoAndar,
  novoProjeto,
  pintar,
  validar,
  type Andar,
  type Escada,
  type Projeto,
} from '../src/modelo';
import { apoio } from '../src/objetos';
import { mudarForma, trechos, vazado } from '../src/paredes';
import { gerarUvtt } from '../src/uvtt';

const cel = (w: number, h: number, x0 = 0, y0 = 0) =>
  Array.from({ length: w * h }, (_, i): [number, number] => [x0 + (i % w), y0 + Math.floor(i / w)]);
const sala = (w = 12, h = 12, altura = 3): Andar => ({
  ...pintar(novoAndar('a', altura), cel(w, h), 's'),
  altura,
});
const proj = (...andares: Andar[]): Projeto => ({
    ...novoProjeto(),
    ambientes: [{ id: 's', nome: 's', piso: 'madeira', parede: 'pedra' }],
    andares,
  }),
  op = { alturaParede: () => Infinity, luz: 1, telhado: false, corte: Infinity };
const esc = (pontos: [number, number][], mais: Partial<Escada> = {}): Escada => ({
  id: 'e',
  pontos: pontos.map(([x, y]) => ({ x, y })),
  largura: 1,
  ...mais,
});
const area = (p: { x: number; y: number }[]) =>
  Math.abs(
    p.reduce((s, a, i) => {
      const b = p[(i + 1) % p.length];
      return s + a.x * b.y - b.x * a.y;
    }, 0),
  ) / 2;
/** Números válidos e triângulos virados para o lado da normal. */
function confere(p: Projeto, i: number, o = op) {
  let n = 0;
  for (const [k, b] of montarAndar(p, i, o)) {
    expect([...b.p, ...b.n, ...b.u].every(Number.isFinite), k).toBe(true);
    for (let t = 0; t < b.i.length; t += 3) {
      const [A, B, C] = [0, 1, 2].map((j) => b.p.slice(b.i[t + j] * 3, b.i[t + j] * 3 + 3)),
        u = B.map((v, j) => v - A[j]),
        v = C.map((w, j) => w - A[j]),
        c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
        m = b.i[t] * 3,
        d = c[0] * b.n[m] + c[1] * b.n[m + 1] + c[2] * b.n[m + 2];
      if (Math.hypot(...c) > 1e-6) {
        n++;
        expect(d, k).toBeGreaterThan(0);
      }
    }
  }
  return n;
}

test('aumentar o andar cria degraus em vez de esticar os que existem', () => {
  const e = esc([
      [1, 6],
      [7, 6],
    ]),
    a = lance(e, sala(12, 12, 3)),
    b = lance(e, sala(12, 12, 5));
  expect(b.degraus.length).toBeGreaterThan(a.degraus.length - 1);
  expect(b.topo).toBe(5);
  for (const l of [a, b]) {
    expect(l.espelho).toBeLessThanOrEqual(0.2501);
    expect(l.espelho).toBeGreaterThan(0.1);
  }
  expect(lance({ ...e }, sala(12, 12, 12)).espelho).toBeLessThanOrEqual(0.2501);
});
test('escada curta avisa e diz quanto falta', () => {
  const l = lance(
    esc([
      [1, 6],
      [2, 6],
    ]),
    sala(),
  );
  expect(ingreme(l)).toBe(true);
  expect(
    ingreme(
      lance(
        esc([
          [1, 6],
          [1 + precisa(l), 6],
        ]),
        sala(),
      ),
    ),
  ).toBe(false);
});
test.each(['patamar', 'curva'] as const)(
  'caminho com quinas: %s sobe sempre e não tem buracos',
  (cantos) => {
    const e = esc(
        [
          [1, 2],
          [6, 2],
          [6, 6],
          [3, 9],
        ],
        { cantos },
      ),
      l = lance(e, sala());
    const h = l.degraus.map((d) => d.ate);
    expect(h.every((v, i) => !i || v >= h[i - 1] - 1e-9)).toBe(true);
    expect(h.at(-1)).toBeCloseTo(3);
    for (const d of l.degraus) expect(area(d.pol)).toBeGreaterThan(0.02);
    const s = l.degraus.reduce((t, d) => t + area(d.pol), 0),
      reto = 5 + 4 + Math.hypot(3, 3);
    expect(s).toBeGreaterThan(reto * 0.85);
    expect(s).toBeLessThan(reto * 1.1);
  },
);
test('caracol gira para os dois lados e chega em cima', () => {
  for (const caracol of [1, -1] as const) {
    const l = lance(
      esc(
        [
          [5, 5],
          [6, 5],
        ],
        { caracol },
      ),
      sala(),
    );
    expect(l.degraus.at(-1)!.ate).toBeCloseTo(3);
    expect(Math.sign(l.degraus[2].pol[1].y - 5)).toBe(caracol);
  }
});
test('escada antiga de dois quadrados continua abrindo', () => {
  const a = { ...sala(), escadas: [{ id: 'v', x: 3, y: 4, dir: 1 }] },
    p = validar(JSON.parse(JSON.stringify({ ...proj(sala()), andares: [a] }))),
    e = p.andares[0].escadas[0];
  expect(e).toEqual(escadaReta('v', 3, 4, 1));
  expect(celulasEscada(e, p.andares[0]).sort()).toEqual([
    [3, 4],
    [4, 4],
  ]);
});
test('o piso de cima abre só onde a cabeça bateria', () => {
  const a = {
      ...sala(),
      escadas: [
        esc([
          [1, 5.5],
          [7, 5.5],
        ]),
      ],
    },
    v = vaos(proj(a, sala()), 1);
  expect(v.cel.has('6,5')).toBe(true);
  expect(v.cel.has('1,5')).toBe(false);
  expect(vaos(proj(a), 1).furos).toHaveLength(0);
});
test('recorte do piso conserva a área', () => {
  const q = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ],
    f = [
      { x: 0.5, y: -1 },
      { x: 2, y: 0.5 },
      { x: 0.5, y: 2 },
    ];
  for (const g of [f, [...f].reverse()]) {
    const r = subtrai(q, [g]);
    expect(r.reduce((s, p) => s + area(p), 0)).toBeCloseTo(0.5, 5);
  }
});
test('escada só até o piso alto, nos dois sentidos', () => {
  const a = nivelar(sala(), cel(5, 5, 6, 0), [], 0.6),
    sobe = lance(
      esc([
        [3, 2],
        [6, 2],
      ]),
      a,
    ),
    desce = lance(
      esc([
        [6, 2],
        [3, 2],
      ]),
      a,
    );
  for (const l of [sobe, desce]) {
    expect([l.base, l.topo, l.chega]).toEqual([0, 0.6, false]);
    expect(l.degraus[0].pol[0].x).toBeLessThan(l.degraus.at(-1)!.pol[0].x);
  }
  expect(
    vaos(
      proj(
        {
          ...a,
          escadas: [
            esc([
              [3, 2],
              [6, 2],
            ]),
          ],
        },
        sala(),
      ),
      1,
    ).furos,
  ).toHaveLength(0);
});
test('escada no andar de cima precisa de piso; no térreo pode ficar fora', () => {
  const e = esc([
    [14, 2],
    [18, 2],
  ]);
  expect(cabe(e, sala(), false)).toBe(false);
  expect(cabe(e, sala(), true)).toBe(true);
  expect(
    cabe(
      esc([
        [1, 2],
        [5, 2],
      ]),
      sala(),
      false,
    ),
  ).toBe(true);
});
test('nível: repete para desfazer, some ao apagar e levanta os objetos', () => {
  let a = nivelar(sala(), cel(3, 3), [], 0.5);
  expect(nivelEm(a, 1.5, 1.5)).toBe(0.5);
  const o = { id: 'm', tipo: 'mesa', x: 1.5, y: 1.5, giro: 0, escala: 1 };
  expect(apoio({ ...a, objetos: [o] }, o)).toBe(0.5);
  const b = apagarArea(a, { x: 0, y: 0, w: 1, h: 1 });
  expect('0,0' in b.niveis!).toBe(false);
  a = nivelar(a, cel(3, 3), [], 0.5);
  expect(Object.keys(a.niveis!)).toHaveLength(0);
  expect(nivelEm(nivelar(sala(), cel(1, 1), [], 9), 0.5, 0.5)).toBe(1);
});
test('cercar troca a volta e repetir desfaz', () => {
  const a = cercar(sala(4, 3), 's', { tipo: 'madeira' });
  expect(arestasDe(a).every((e) => e.tipo === 'baixa' && e.modelo?.tipo === 'madeira')).toBe(true);
  expect(arestasDe(cercar(a, 's', { tipo: 'madeira' })).every((e) => e.tipo === 'parede')).toBe(
    true,
  );
  const m = cercar(a, 's', {});
  expect(arestasDe(m)[0].tipo).toBe('baixa');
  expect(m.modelos).toEqual({});
});
test('a ferramenta Parede devolve a parede cheia', () => {
  const a = mudarAresta(sala(4, 3), 'h,1,0', 'baixa', { tipo: 'ferro' }),
    b = mudarAresta(a, 'h,1,0', 'parede');
  expect(arestasDe(b).every((e) => e.tipo === 'parede' && !e.modelo)).toBe(true);
});
test('parede baixa não bloqueia luz nem visão', () => {
  const a = cercar(sala(4, 3), 's', {});
  expect(trechos(a).every(vazado)).toBe(true);
  expect(barreiras(a)).toHaveLength(0);
  const u = gerarUvtt(
    a,
    {
      id: 'c',
      nome: 'c',
      andar: a.id,
      x: 0,
      y: 0,
      w: 4,
      h: 3,
      pxPorQuadrado: 50,
      grade: false,
      sombraOcultos: true,
    },
    '',
  );
  expect(u.line_of_sight).toHaveLength(0);
  expect(u.portals).toHaveLength(0);
});
test('contorno redondo aceita cerca', () => {
  const f = { id: 'f', pontos: circulo({ x: 5, y: 5 }, 3), fechada: true, amb: 's', aberturas: [] },
    a = mudarForma({ ...novoAndar('x'), formas: [f] }, 'f', 0.5, 'baixa', { tipo: 'ferro' });
  expect(trechos(a).every((t) => t.tipo === 'baixa')).toBe(true);
  confere(proj(a), 0);
});
test('varanda sem telhado não ganha teto', () => {
  const p = proj(sala(3, 3)),
    q = { ...p, ambientes: [{ ...p.ambientes[0], aberto: true }] },
    tem = (r: Projeto) =>
      [...montarAndar(r, 0, { ...op, telhado: true })].some(
        ([k, b]) => k.startsWith('telhado') && b.i.length,
      );
  expect(tem(p)).toBe(true);
  expect(tem(q)).toBe(false);
});
test.each(['realista', 'estilizado'] as const)('malhas válidas com tudo junto: %s', (estilo) => {
  let t = nivelar(sala(), cel(5, 5, 7, 0), [], 0.6);
  t = {
    ...t,
    formas: [
      {
        id: 'f',
        pontos: circulo({ x: 9, y: 9 }, 2),
        fechada: true,
        amb: 's',
        aberturas: [],
        nivel: 0.4,
      },
    ],
    escadas: [
      esc(
        [
          [1, 2],
          [6, 2],
          [6, 7],
        ],
        { corrimao: true, id: '1' },
      ),
      esc(
        [
          [1, 9],
          [5, 9],
          [3, 6],
        ],
        { cantos: 'curva', madeira: true, corrimao: true, id: '2' },
      ),
      esc(
        [
          [2, 6],
          [3, 6],
        ],
        { caracol: -1, corrimao: true, id: '3' },
      ),
      esc(
        [
          [5.5, 3],
          [7, 3],
        ],
        { id: '4' },
      ),
    ],
  };
  let c = sala(14, 12);
  for (const [i, tipo] of ([undefined, 'ameia', 'madeira', 'ferro'] as const).entries())
    c = mudarAresta(c, `h,${i},0`, 'baixa', { tipo });
  c = mudarAresta(
    mudarAresta(nivelar(c, cel(3, 3, 4, 0), [], 0.5), 'h,5,0', 'porta'),
    'h,6,0',
    'janela',
  );
  c = mudarAresta(c, 'v,4,1', 'baixa', { tipo: 'madeira' });
  const p = { ...proj(t, c), estilo };
  for (const i of [0, 1])
    for (const telhado of [false, true])
      expect(confere(p, i, { ...op, telhado })).toBeGreaterThan(100);
  confere(p, 1, { ...op, alturaParede: () => 1.25, corte: 1.25 });
  for (const i of [0, 1])
    expect([...rodape(p, i).attributes.position.array].every(Number.isFinite)).toBe(true);
});
test('o vão da escada não deixa lascas de piso', () => {
  for (const cantos of ['curva', 'patamar'] as const)
    for (const largura of [1, 1.5, 2])
      for (const fim of [
        [3.5, 3.5],
        [4, 1.5],
        [3.25, 6],
      ] as [number, number][]) {
        const v = vaos(
          proj(
            { ...sala(), escadas: [esc([[1.5, 9], [1.5, 3.5], fim], { cantos, largura })] },
            sala(),
          ),
          1,
        );
        let erro = 0;
        for (const k of v.cel) {
          const [x, y] = k.split(',').map(Number),
            sobra = subtrai(
              [
                { x, y },
                { x: x + 1, y },
                { x: x + 1, y: y + 1 },
                { x, y: y + 1 },
              ],
              v.furos,
            );
          for (let i = 0.037; i < 1; i += 0.05)
            for (let j = 0.029; j < 1; j += 0.05)
              if (
                v.furos.some((f) => dentro(f, x + i, y + j)) ===
                sobra.some((f) => dentro(f, x + i, y + j))
              )
                erro++;
        }
        expect(erro, `${cantos} ${largura} ${fim}`).toBeLessThanOrEqual(1);
      }
});
test('caminho que volta sobre si mesmo é recusado', () => {
  expect(
    dobrada(
      esc([
        [1, 5],
        [6, 5],
        [2, 5.2],
      ]),
    ),
  ).toBe(true);
  expect(
    dobrada(
      esc([
        [1, 5],
        [6, 5],
        [6, 1],
      ]),
    ),
  ).toBe(false);
});

test('avisa quando a escada atravessa uma parede', () => {
  const parede = (
      a: Andar,
      tipo: 'parede' | 'porta' | 'janela' | 'baixa' | 'aberto',
      y0 = 4,
      y1 = 8,
    ) => {
      for (let y = y0; y < y1; y++)
        a =
          tipo === 'parede'
            ? mudarAresta(a, `v,5,${y}`, tipo)
            : mudarAresta(mudarAresta(a, `v,5,${y}`, 'parede'), `v,5,${y}`, tipo);
      return a;
    },
    e = esc([
      [1, 6],
      [9, 6],
    ]);
  expect(atravessa(e, sala())).toBeUndefined();
  expect(atravessa(e, parede(sala(), 'parede'))).toBe('aqui');
  expect(atravessa(e, parede(sala(), 'janela'))).toBe('aqui');
  expect(atravessa(e, parede(sala(), 'porta'))).toBeUndefined();
  expect(atravessa(e, parede(sala(), 'aberto'))).toBeUndefined();
  // parede baixa: só atrapalha onde a escada ainda está baixa
  expect(
    atravessa(
      esc([
        [4, 6],
        [12, 6],
      ]),
      parede(sala(), 'baixa'),
    ),
  ).toBe('aqui');
  expect(
    atravessa(
      esc([
        [11.9, 6],
        [4.1, 6],
      ]),
      parede(sala(), 'baixa'),
    ),
  ).toBeUndefined();
  // encostada, de um lado ou do outro, na largura toda do quadrado
  for (const x of [4.5, 5.5])
    expect(
      atravessa(
        esc([
          [x, 10],
          [x, 2],
        ]),
        parede(sala(), 'parede', 0, 12),
      ),
    ).toBeUndefined();
  expect(
    atravessa(
      esc([
        [5.1, 10],
        [5.1, 2],
      ]),
      parede(sala(), 'parede', 0, 12),
    ),
  ).toBe('aqui');
  expect(
    atravessa(
      esc([
        [5, 6],
        [9, 6],
      ]),
      parede(sala(), 'parede'),
    ),
  ).toBeUndefined();
  for (const cantos of ['patamar', 'curva'] as const)
    expect(
      atravessa(
        esc(
          [
            [2, 2],
            [2, 6],
            [8, 6],
          ],
          { cantos },
        ),
        parede(sala(), 'parede'),
      ),
    ).toBe('aqui');
  expect(
    atravessa(
      esc(
        [
          [5, 6],
          [6.5, 6],
        ],
        { caracol: 1 },
      ),
      parede(sala(), 'parede'),
    ),
  ).toBe('aqui');
  expect(
    atravessa(
      esc(
        [
          [3, 6],
          [4.5, 6],
        ],
        { caracol: 1 },
      ),
      parede(sala(), 'parede'),
    ),
  ).toBeUndefined();
});
test('avisa quando a escada sai embaixo de uma parede do andar de cima', () => {
  const e = esc([
      [1, 6],
      [9, 6],
    ]),
    em = (x: number) => {
      let a = sala();
      for (let y = 4; y < 8; y++) a = mudarAresta(a, `v,${x},${y}`, 'parede');
      return a;
    };
  expect(atravessa(e, sala(), sala())).toBeUndefined();
  expect(atravessa(e, sala(), em(8))).toBe('acima');
  expect(atravessa(e, sala(), em(2))).toBeUndefined();
  expect(atravessa({ ...e, ate: 1 }, sala(), em(8))).toBeUndefined();
  expect(atravessa(e, em(4), em(8))).toBe('aqui');
});
