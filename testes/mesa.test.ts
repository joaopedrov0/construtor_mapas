import { describe, expect, it } from 'vitest';
import { escadaReta, novoProjeto, type Andar, type Escada, type Projeto } from '../src/modelo';
import {
  abrirPorta,
  campoDe,
  claridade,
  compactar,
  descompactar,
  enxergar,
  escadaEm,
  marcar,
  olhar,
  PENUMBRA,
  pisa,
  pistas,
  portaEm,
  portasDe,
  rota,
  superficie,
  viagem,
  visto,
  type Olho,
} from '../src/mesa/regras';
import { vincular } from '../src/relevo';
import { ligarPontes } from '../src/caminhos';
const and = (id: string, x: Partial<Andar> = {}): Andar => {
  const celulas: Record<string, string> = {};
  for (let y = 0; y < 6; y++) for (let x = 0; x < 10; x++) celulas[`${x},${y}`] = x < 5 ? 'a' : 'b';
  return {
    id,
    nome: id,
    altura: 3,
    celulas,
    arestas: { 'v,5,2': 'porta' },
    escadas: [],
    formas: [],
    objetos: [],
    ...x,
  };
};
const proj = (...as: Andar[]): Projeto => ({
  ...novoProjeto(),
  ambientes: [
    { id: 'a', nome: 'A', piso: 'pedra', parede: 'pedra' },
    { id: 'b', nome: 'B', piso: 'pedra', parede: 'pedra' },
  ],
  andares: as,
});
describe('andar', () => {
  it('em sala vazia vai em linha reta e a diagonal custa um', () => {
    const p = proj(and('t'));
    expect(rota(p, 0, { x: 0.5, y: 0.5 }, { x: 3.5, y: 3.5 })).toHaveLength(4);
    expect(rota(p, 0, { x: 0.5, y: 0.5 }, { x: 4.5, y: 0.5 })).toHaveLength(5);
  });
  it('porta fechada barra; aberta deixa passar', () => {
    const p = proj(and('t'));
    expect(rota(p, 0, { x: 4.5, y: 2.5 }, { x: 5.5, y: 2.5 })).toBeNull();
    const k = portaEm(p.andares[0], { x: 5.1, y: 2.5 })!;
    const q = abrirPorta(p, 0, k);
    expect(rota(q, 0, { x: 4.5, y: 2.5 }, { x: 5.5, y: 2.5 })).toHaveLength(2);
    expect(rota(q, 0, { x: 4.5, y: 0.5 }, { x: 5.5, y: 0.5 })!.length).toBeGreaterThan(5);
    const r = abrirPorta(q, 0, portasDe(q.andares[0])[0]);
    expect(portasDe(r.andares[0])[0].aberta).toBe(false);
  });
  it('não corta a quina da parede', () => {
    const p = proj(and('t', { arestas: { 'v,2,0': 'parede', 'v,2,1': 'parede' } }));
    expect(rota(p, 0, { x: 1.5, y: 1.5 }, { x: 2.5, y: 2.5 })).toHaveLength(3);
  });
  it('ficha grande não para em cima de parede nem de móvel alto', () => {
    const p = proj(
        and('t', { objetos: [{ id: 'e', tipo: 'estante', x: 1.5, y: 4.5, giro: 0, escala: 1 }] }),
      ),
      de = { x: 2, y: 2 };
    expect(viagem(p, 0, de, { x: 4, y: 2 }, 2)!.passos.at(-1)).toMatchObject({ x: 4, y: 2 });
    expect(viagem(p, 0, de, { x: 5, y: 2 }, 2)).toBeNull();
    expect(viagem(p, 0, de, { x: 2, y: 4 }, 2)).toBeNull();
    expect(viagem(p, 0, { x: 1.5, y: 1.5 }, { x: 3.5, y: 1.5 }, 3)!.custo).toBe(2);
    expect(viagem(p, 0, { x: 1.5, y: 1.5 }, { x: 4.5, y: 1.5 }, 3)).toBeNull();
  });
  it('abre porta de parede livre', () => {
    const p = proj(
        and('t', {
          arestas: {},
          formas: [
            {
              id: 'f',
              pontos: [
                { x: 0, y: 3 },
                { x: 10, y: 3 },
              ],
              fechada: false,
              aberturas: [{ s: 2.5, tipo: 'porta' }],
            },
          ],
        }),
      ),
      i = { x: 2.5, y: 2.5 },
      f = { x: 2.5, y: 3.5 };
    expect(rota(p, 0, i, f)).toBeNull();
    expect(rota(abrirPorta(p, 0, portaEm(p.andares[0], { x: 2.5, y: 3 })!), 0, i, f)).toHaveLength(
      2,
    );
  });
  it('móvel alto não se atravessa, baixo sim', () => {
    const p = proj(
      and('t', {
        objetos: [
          { id: 'e', tipo: 'estante', x: 2.5, y: 2.5, giro: 0, escala: 1 },
          { id: 'm', tipo: 'mesa', x: 1.5, y: 4.5, giro: 0, escala: 1 },
        ],
      }),
    );
    expect(pisa(p, 0, 2.5, 2.5)).toBe(false);
    expect(pisa(p, 0, 1.5, 4.5)).toBe(true);
  });
});
describe('andares', () => {
  const p = proj(
    and('t', {
      escadas: [
        {
          ...escadaReta('e', 1, 1, 1),
          pontos: [
            { x: 1, y: 1.5 },
            { x: 4, y: 1.5 },
          ],
          ate: 'andar',
          largura: 1,
        },
      ],
    }),
    and('c', {
      arestas: {},
      celulas: Object.fromEntries(
        [...Array(60).keys()].map((i) => [`${i % 10},${Math.floor(i / 10)}`, 'a']),
      ),
    }),
  );
  it('a escada sobe, desce e serve de parada', () => {
    const v = viagem(p, 0, { x: 0.5, y: 4.5 }, { x: 3.8, y: 1.5 })!,
      topo = v.passos.at(-1)!;
    expect(topo.andar).toBe(1);
    expect(pisa(p, 1, topo.x, topo.y)).toBe(true);
    expect(escadaEm(p, 1, { x: 3.5, y: 1.5 })?.sobe).toBe(false);
    const d = viagem(p, 1, topo, { x: 3.5, y: 1.5 })!;
    expect(d.passos.at(-1)!.andar).toBe(0);
    const m = viagem(p, 0, { x: 0.5, y: 4.5 }, { x: 2.5, y: 1.5 })!.passos.at(-1)!;
    expect(m.andar).toBe(0);
    expect(m.alto).toBeGreaterThan(1);
    expect(viagem(p, 0, m, { x: 3.8, y: 1.5 })!.custo).toBe(2);
    expect(viagem(p, 0, m, { x: 0.5, y: 4.5 })).not.toBeNull();
  });
  it('fora do piso, só no térreo; os degraus têm altura', () => {
    expect(pisa(p, 1, -2.5, 1)).toBe(false);
    expect(pisa(p, 0, -2.5, 1)).toBe(true);
    expect(superficie(p, 0, 3.8, 1.5).h).toBeGreaterThan(2);
  });
  const todo = Object.fromEntries(
      [...Array(100).keys()].map((i) => [`${i % 10},${Math.floor(i / 10)}`, 'a']),
    ),
    casos: [string, Partial<Escada>][] = [
      [
        'sobre a linha da grade',
        {
          pontos: [
            { x: 3, y: 2 },
            { x: 3, y: 5 },
          ],
          largura: 0.84,
        },
      ],
      [
        'em curva',
        {
          pontos: [
            { x: 3, y: 2.5 },
            { x: 6, y: 2.5 },
            { x: 6, y: 5.5 },
          ],
          largura: 1,
          cantos: 'curva',
        },
      ],
      [
        'com patamar',
        {
          pontos: [
            { x: 2.5, y: 2 },
            { x: 2.5, y: 4.5 },
            { x: 5, y: 4.5 },
          ],
          largura: 1,
          cantos: 'patamar',
        },
      ],
      [
        'em diagonal',
        {
          pontos: [
            { x: 2, y: 2 },
            { x: 5, y: 5 },
          ],
          largura: 1,
        },
      ],
      [
        'caracol',
        {
          pontos: [
            { x: 5, y: 5 },
            { x: 5, y: 4 },
          ],
          largura: 1,
          caracol: 1,
        },
      ],
      [
        'caracol largo',
        {
          pontos: [
            { x: 5.5, y: 5.5 },
            { x: 5.5, y: 4 },
          ],
          largura: 1,
          caracol: -1,
        },
      ],
      [
        'virada para a parede',
        {
          pontos: [
            { x: 6, y: 1.5 },
            { x: 10, y: 1.5 },
          ],
          largura: 1,
        },
      ],
      [
        'larga',
        {
          pontos: [
            { x: 2, y: 4 },
            { x: 5, y: 4 },
          ],
          largura: 2,
        },
      ],
      [
        'íngreme',
        {
          pontos: [
            { x: 2.5, y: 2 },
            { x: 2.5, y: 3.5 },
          ],
          largura: 0.84,
        },
      ],
      [
        'fechada',
        {
          pontos: [
            { x: 2, y: 2.5 },
            { x: 6, y: 2.5 },
          ],
          largura: 1,
          fechada: true,
        },
      ],
    ];
  it.each(casos)('escada %s: sobe, desce e para em todo degrau', (_, e) => {
    for (const altura of [3, 4, 5]) {
      const esc = { id: 'e', ate: 'andar', ...e } as Escada,
        q = proj(
          and('t', { altura, celulas: todo, arestas: {}, escadas: [esc] }),
          and('c', { celulas: todo, arestas: {} }),
        ),
        s = pistas(q)[0],
        u = s.l.degraus.at(-1)!.pol,
        m = {
          x: u.reduce((a, b) => a + b.x, 0) / u.length,
          y: u.reduce((a, b) => a + b.y, 0) / u.length,
        };
      expect(s.pe.length, 'pé').toBeGreaterThan(0);
      expect(s.topo.length, 'topo').toBeGreaterThan(0);
      const v = viagem(q, 0, { x: 0.5, y: 9.5 }, m)!;
      expect(v, 'sobe').not.toBeNull();
      const t = v.passos.at(-1)!;
      expect(t.andar).toBe(1);
      const outro = viagem(q, 0, { x: 0.5, y: 9.5 }, { x: 8.5, y: 8.5 }, 1, 1)!;
      expect(outro.passos.at(-1)!.andar, 'direto ao outro andar').toBe(1);
      expect(viagem(q, 1, t, { x: 0.5, y: 9.5 }, 1, 0), 'volta').not.toBeNull();
      for (const [n, k] of s.paradas.entries()) {
        const r = viagem(q, 0, { x: 0.5, y: 9.5 }, k);
        expect(r, 'parada ' + n).not.toBeNull();
      }
      for (let i = 1; i < v.passos.length; i++)
        expect(
          Math.hypot(v.passos[i].x - v.passos[i - 1].x, v.passos[i].y - v.passos[i - 1].y),
        ).toBeLessThan(2.6);
    }
  });
  it('escada entre pisos do mesmo andar', () => {
    const niveis = Object.fromEntries(
        Object.keys(todo)
          .filter((k) => +k.split(',')[0] >= 6)
          .map((k) => [k, 1.5]),
      ),
      q = proj(
        and('t', {
          celulas: todo,
          arestas: {},
          niveis,
          escadas: [
            {
              id: 'e',
              pontos: [
                { x: 3, y: 4.5 },
                { x: 6, y: 4.5 },
              ],
              largura: 1,
            },
          ],
        }),
      );
    expect(
      viagem(q, 0, { x: 1.5, y: 1.5 }, { x: 8.5, y: 8.5 })!.passos.some(
        (k) => k.alto !== undefined,
      ),
    ).toBe(true);
    expect(
      viagem(
        { ...q, andares: [{ ...q.andares[0], escadas: [] }] },
        0,
        { x: 1.5, y: 1.5 },
        { x: 8.5, y: 8.5 },
      ),
    ).toBeNull();
  });
  it('a passarela liga duas torres no andar de cima', () => {
    const cel: Record<string, string> = {};
    for (let y = 0; y < 4; y++) for (const x of [0, 1, 2, 10, 11, 12]) cel[`${x},${y}`] = 'a';
    const a = and('t', { celulas: cel, arestas: {} }),
      b = and('c', { celulas: cel, arestas: { 'v,3,1': 'aberto', 'v,10,1': 'aberto' } }),
      q = {
        ...proj(a, b),
        caminhos: [
          {
            id: 'p',
            mat: 'ponte_madeira',
            largura: 1.2,
            reto: true,
            de: 'c',
            ate: 'c',
            pontos: [
              { x: 3, y: 1.5 },
              { x: 10, y: 1.5 },
            ],
          },
        ],
      };
    ligarPontes(q.caminhos);
    expect(pisa(q, 1, 6.5, 1.5)).toBe(true);
    expect(pisa(q, 1, 6.5, 3.5)).toBe(false);
    expect(rota(q, 1, { x: 1.5, y: 1.5 }, { x: 11.5, y: 1.5 })).toHaveLength(11);
  });
  it('a ponte entre andares leva de um ao outro, e não se cai dela', () => {
    const cel: Record<string, string> = {};
    for (let y = 0; y < 4; y++) for (const x of [0, 1, 2, 14, 15, 16]) cel[`${x},${y}`] = 'a';
    const a = and('t', { celulas: cel, arestas: { 'v,3,1': 'aberto' } }),
      b = and('c', { celulas: { ...cel }, arestas: { 'v,14,1': 'aberto' } }),
      q = {
        ...proj(a, b),
        caminhos: [
          {
            id: 'p',
            mat: 'ponte_madeira',
            largura: 1.2,
            reto: true,
            de: 't',
            ate: 'c',
            pontos: [
              { x: 3, y: 1.5 },
              { x: 14, y: 1.5 },
            ],
          },
        ],
      };
    vincular(q.andares);
    ligarPontes(q.caminhos);
    const v = viagem(q, 0, { x: 1.5, y: 1.5 }, { x: 15.5, y: 2.5 }, 1, 1)!;
    expect(v).not.toBeNull();
    expect(v.custo).toBeLessThan(17);
    expect(viagem(q, 1, { x: 15.5, y: 2.5 }, { x: 1.5, y: 1.5 }, 1, 0)).not.toBeNull();
  });
});
describe('visão', () => {
  it('para na porta fechada e atravessa a aberta', () => {
    const p = proj(and('t')),
      c = campoDe(p),
      ve = (q: Projeto) => {
        const d = new Uint8Array(c.w * c.h);
        marcar(d, c, olhar(q.andares[0], { x: 3.5, y: 2.5 }, 12));
        return d;
      },
      a = ve(p);
    expect(visto(a, c, { x: 1.5, y: 4.5 })).toBe(true);
    expect(visto(a, c, { x: 7.5, y: 2.5 })).toBe(false);
    expect(visto(a, c, { x: -3, y: 2.5 })).toBe(false);
    const b = ve(abrirPorta(p, 0, portasDe(p.andares[0])[0]));
    expect(visto(b, c, { x: 7.5, y: 2.5 })).toBe(true);
    expect(visto(b, c, { x: 7.5, y: 5.5 })).toBe(false);
  });
  it('no escuro só se vê com luz', () => {
    const base = proj(
        and('t', { objetos: [{ id: 'v', tipo: 'vela', x: 1.5, y: 1.5, giro: 0, escala: 1 }] }),
      ),
      p = { ...base, sol: { ...base.sol, periodo: 'noite' as const } },
      c = campoDe(p),
      q = { x: 8.5, y: 3.5 },
      ve = (o: Partial<Olho>, r: Projeto = p) => {
        const d = new Uint8Array(c.w * c.h);
        enxergar(d, c, r.andares[0], { ...q, visao: 20, ...o }, claridade(r, 0, c));
        return (x: number, y: number) =>
          d[Math.floor((y - c.y) * c.k) * c.w + Math.floor((x - c.x) * c.k)];
      };
    expect(ve({})(5.5, 5.5)).toBe(0);
    expect(ve({})(8.5, 4.5)).toBe(PENUMBRA);
    expect(ve({ luz: 8 })(5.5, 5.5)).toBe(255);
    expect(ve({ escuro: 8 })(5.5, 5.5)).toBe(PENUMBRA);
    expect(ve({ x: 4.5, y: 5.5 })(1.5, 2.5)).toBe(255);
    expect(ve({ luz: 8 })(3.5, 3.5)).toBe(0);
    const j = {
      ...base,
      andares: [
        { ...base.andares[0], arestas: { ...base.andares[0].arestas, 'h,8,0': 'janela' as const } },
      ],
    };
    expect(ve({ x: 6.5, y: 5.5 }, j)(8.5, 1.5)).toBe(255);
    expect(ve({ x: 6.5, y: 5.5 }, base)(8.5, 1.5)).toBe(0);
    expect(ve({ x: 12.5, y: 3.5 }, base)(14.5, 3.5)).toBe(255);
    expect(ve({ x: 12.5, y: 3.5 })(14.5, 3.5)).toBe(0);
  });
  it('o mapa visto cabe em texto', () => {
    const d = Uint8Array.from([0, 0, 255, 255, 0, 255]);
    expect([...descompactar(compactar(d), 6)]).toEqual([...d]);
    expect(visto(undefined, campoDe(proj(and('t'))), { x: 1, y: 1 })).toBe(false);
  });
});
