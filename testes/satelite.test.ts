import { describe, expect, it } from 'vitest';
import { novoMundo, validar, type Marco } from '../src/mundo/modelo';
import { H, K, Papel, W } from '../src/mundo/papel';
import { amaciar, ocupacao, raioUrbano } from '../src/mundo/satelite';
import { matas } from '../src/mundo/soltos';

const marco = (tipo: Marco['tipo'], x: number, y: number, d: Partial<Marco> = {}): Marco => ({
    id: tipo + String(x),
    tipo,
    x,
    y,
    nome: '',
    ...d,
  }),
  em = (d: Uint8Array, x: number, y: number, canal: number) =>
    d[(Math.floor(y * K) * W + Math.floor(x * K)) * 4 + canal],
  soma = (d: Uint8Array, canal: number) => {
    let s = 0;
    for (let i = canal; i < d.length; i += 4) s += d[i];
    return s;
  };

describe('estilo satélite', () => {
  it('capital ocupa mais que cidade, que ocupa mais que vila; navio não ocupa nada', () => {
    const [a, b, c, n] = (['capital', 'cidade', 'vila', 'navio'] as const).map((t) =>
      raioUrbano(marco(t, 0, 0), {}),
    );
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
    expect(n).toBe(0);
    expect(raioUrbano(marco('vila', 0, 0), { urbano: 2 })).toBe(c * 2);
  });
  it('põe cidades, vulcões e estradas cada um no seu canal', () => {
    const m = {
        ...novoMundo(),
        marcos: [marco('capital', 300, 300), marco('vulcao', 700, 300), marco('navio', 900, 300)],
        linhas: [{ id: 'e', tipo: 'estrada' as const, pontos: [], nome: '', largura: 2 }],
      },
      d = ocupacao(m, [], () => [{ x: 500, y: 500 }]);
    expect([em(d, 300, 300, 0) > 200, em(d, 300, 300, 1)]).toEqual([true, 0]);
    expect([em(d, 700, 300, 0), em(d, 700, 300, 1) > 200]).toEqual([0, true]);
    expect(em(d, 500, 500, 2)).toBeGreaterThan(100);
    expect([0, 1, 2].map((k) => em(d, 900, 300, k))).toEqual([0, 0, 0]);
  });
  it('amacia a beira sem perder volume nem mexer nos outros canais', () => {
    const d = new Uint8Array(W * H * 4);
    for (let y = 300; y < 400; y++)
      for (let x = 300; x < 400; x++) d.fill(200, (y * W + x) * 4, (y * W + x) * 4 + 3);
    const antes = [soma(d, 0), soma(d, 2)];
    amaciar(d, 5, [0, 1]);
    expect(d[(350 * W + 350) * 4]).toBe(200);
    expect(d[(350 * W + 300) * 4]).toBeGreaterThan(60);
    expect(d[(350 * W + 300) * 4]).toBeLessThan(140);
    expect(Math.abs(soma(d, 0) / antes[0] - 1)).toBeLessThan(0.03);
    expect(soma(d, 2)).toBe(antes[1]);
  });
  it('montanha solta entra no relevo sem mudar o papel guardado', () => {
    const p = new Papel(),
      m = { ...novoMundo(), marcos: [marco('montanha', 400, 400)] };
    expect(
      em(
        matas(p, m, () => []),
        400,
        400,
        0,
      ),
    ).toBeGreaterThan(200);
    expect(em(p.b, 400, 400, 0)).toBe(0);
  });
  it('o arquivo guarda o estilo e o tamanho das cidades', () => {
    const r = validar({ ...novoMundo(), estilo: 'satelite', urbano: 1.8 });
    expect([r.estilo, r.urbano]).toEqual(['satelite', 1.8]);
    expect(validar({ ...novoMundo(), estilo: 'outro', urbano: -1 })).toMatchObject({
      estilo: 'pergaminho',
    });
  });
});
