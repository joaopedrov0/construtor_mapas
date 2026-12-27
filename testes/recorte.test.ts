import { describe, expect, it } from 'vitest';
import { gerar } from '../src/mundo/gerador';
import { novoMundo } from '../src/mundo/modelo';
import { Papel } from '../src/mundo/papel';
import { cortar, enxugar, quadro, recortar } from '../src/mundo/recorte';
import { validar } from '../src/regiao/modelo';
import { N } from '../src/regiao/terreno';
import { diametro, doGlobo, noGlobo } from '../src/mundo/globo';
describe('globo', () => {
  it('ida e volta entre papel e globo, de qualquer lado', () => {
    for (const o of [
      { lon: 0, lat: 0 },
      { lon: 2.5, lat: 0.8 },
      { lon: -3, lat: -1.3 },
    ])
      for (let x = 20; x < 1500; x += 97)
        for (let y = 30; y < 1000; y += 83) {
          const k = noGlobo(o, x, y);
          if (k.z < 0.05) continue;
          const p = doGlobo(o, k.x, k.y)!;
          expect(p.x).toBeCloseTo(x, 4);
          expect(p.y).toBeCloseTo(y, 4);
        }
    expect(doGlobo({ lon: 0, lat: 0 }, 0.8, 0.8)).toBeNull();
    expect(noGlobo({ lon: 0, lat: 0 }, 750, 500).z).toBeCloseTo(1);
    expect(diametro(6000)).toBeCloseTo(2546, 0);
  });
  it('as duas beiras do papel se encontram', () => {
    const a = noGlobo({ lon: 3, lat: 0.2 }, 0, 400),
      b = noGlobo({ lon: 3, lat: 0.2 }, 1500, 400);
    expect(a.x).toBeCloseTo(b.x);
    expect(a.y).toBeCloseTo(b.y);
  });
});
const reto = (l: { pontos: { x: number; y: number }[] }) => l.pontos;
describe('região a partir do mundo', { timeout: 30000 }, () => {
  it('corta linhas exatamente na beira, também quando saem e voltam', () => {
    expect(
      cortar(
        [
          { x: -5, y: 5 },
          { x: 5, y: 5 },
          { x: 5, y: 15 },
          { x: 8, y: 15 },
          { x: 8, y: 5 },
        ],
        10,
      ),
    ).toEqual([
      [
        { x: 0, y: 5 },
        { x: 5, y: 5 },
        { x: 5, y: 10 },
      ],
      [
        { x: 8, y: 10 },
        { x: 8, y: 5 },
      ],
    ]);
    expect(
      cortar(
        [
          { x: -5, y: 5 },
          { x: 15, y: 5 },
        ],
        10,
      ),
    ).toEqual([
      [
        { x: 0, y: 5 },
        { x: 10, y: 5 },
      ],
    ]);
    expect(
      cortar(
        [
          { x: -5, y: -5 },
          { x: -1, y: 20 },
        ],
        10,
      ),
    ).toEqual([]);
    expect(
      enxugar(
        [
          { x: 0, y: 0 },
          { x: 5, y: 0.01 },
          { x: 9, y: 0 },
        ],
        0.1,
      ),
    ).toHaveLength(2);
  });
  it('o quadrado não sai do mundo', () => {
    expect(quadro({ km: 6000 }, { x: 5, y: 995 }, 300)).toEqual({ x: 0, y: 925, l: 75, lado: 300 });
    expect(quadro({ km: 500 }, { x: 700, y: 500 }, 600).l).toBe(1000);
  });
  it('terra, mar, serra, clima, rio, estrada e lugares ficam no lugar certo', () => {
    const m = { ...novoMundo(), km: 6000 },
      p = new Papel();
    p.t.fill(255);
    for (let j = 0; j < 800; j++) for (let i = 0; i < 600; i++) p.t[j * 1200 + i] = 0;
    p.pintar('montanhas', 790, 480, 14, 1);
    p.pintar('floresta', 790, 525, 14, 1);
    p.pintar('deserto', 770, 470, 7, 1);
    m.linhas = [
      {
        id: 'r',
        tipo: 'rio',
        largura: 2.6,
        nome: 'Rio Longo',
        pontos: [
          { x: 850, y: 500 },
          { x: 740, y: 500 },
        ],
      },
      {
        id: 'e',
        tipo: 'estrada',
        largura: 1,
        pontos: [
          { x: 770, y: 510 },
          { x: 900, y: 510 },
        ],
      },
    ];
    m.marcos = [
      { id: 'c', tipo: 'capital', x: 770, y: 510, nome: 'Alta' },
      { id: 'p', tipo: 'porto', x: 765, y: 490, nome: 'Baixa' },
      { id: 'l', tipo: 'vila', x: 200, y: 200, nome: 'Longe' },
      { id: 'n', tipo: 'navio', x: 745, y: 480, nome: '' },
    ];
    const { r, t } = recortar(m, p, { x: 775, y: 500 }, 300, 'Teste', reto as never);
    expect(validar(r)).toEqual(r);
    expect([r.nome, r.lado, r.grade.km]).toEqual(['Teste', 300, 25]);
    expect(t.em(10, 150)).toBeLessThan(-20);
    expect(t.em(200, 150)).toBeGreaterThan(0);
    let alto = 0;
    for (let y = 40; y < 100; y += 3)
      for (let x = 180; x < 240; x += 3) alto = Math.max(alto, t.em(x, y));
    expect(alto).toBeGreaterThan(1200);
    let mata = 0;
    for (let y = 230; y < 270; y += 4)
      for (let x = 190; x < 230; x += 4) mata += t.clima('floresta', x, y) / 100;
    expect(mata).toBeGreaterThan(0.3);
    expect(t.clima('deserto', 130, 30)).toBeGreaterThan(0.5);
    expect(r.marcos.map((q) => [q.tipo, q.nome])).toEqual([
      ['capital', 'Alta'],
      ['porto', 'Baixa'],
    ]);
    expect(t.em(r.marcos[0].x, r.marcos[0].y)).toBeGreaterThan(0);
    let agua = false;
    for (let a = 0; a < 6.3; a += 0.3)
      agua ||= t.em(r.marcos[1].x + Math.cos(a) * 5, r.marcos[1].y + Math.sin(a) * 5) < 0;
    expect(agua).toBe(true);
    const rio = r.linhas.find((l) => l.tipo === 'rio')!;
    expect(rio.nome).toBe('Rio Longo');
    expect(rio.pontos[0].x).toBeCloseTo(300, 0);
    expect(rio.pontos.at(-1)!.x).toBeLessThan(80);
    const est = r.linhas.find((l) => l.tipo === 'estrada')!;
    expect(est.pontos[0]).toEqual({ x: r.marcos[0].x, y: r.marcos[0].y });
  });
  it('vizinhas do mesmo tamanho combinam na costa e na serra', () => {
    const { m, p } = gerar({ semente: 12, terra: 0.36, blocos: 2, paises: 8 });
    m.linhas = [];
    m.marcos = [];
    const a = recortar(m, p, { x: 500, y: 400 }, 300, 'a', reto as never),
      b = recortar(m, p, { x: 575, y: 400 }, 300, 'b', reto as never);
    let igual = 0;
    for (let j = 0; j < N; j++) igual += +(a.t.h[j * N + N - 1] > 0 === b.t.h[j * N] > 0);
    expect(igual / N).toBeGreaterThan(0.97);
    for (const v of [...a.t.h]) if (!Number.isFinite(v)) throw new Error('altura inválida');
  });
});
