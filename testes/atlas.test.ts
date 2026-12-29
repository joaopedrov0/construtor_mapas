import { afterEach, describe, expect, it } from 'vitest';
import { comAltura, descer, FORMATOS } from '../src/mundo/formato';
import { gerar } from '../src/mundo/gerador';
import { doGlobo, noGlobo } from '../src/mundo/globo';
import { medidas, naEscala } from '../src/mundo/escala';
import { ALTU, novoMundo, validar, type Marco } from '../src/mundo/modelo';
import { guardar, H, ler, Papel, redimensionar, TUDO, W, type Copia } from '../src/mundo/papel';
import { recortar } from '../src/mundo/recorte';
import { comSoltos, serra } from '../src/mundo/soltos';
import { coresDaCosta, coresDaTerra, palpite, tracar, type Imagem } from '../src/mundo/tracar';

afterEach(() => {
  redimensionar(800);
});
const marco = (tipo: Marco['tipo'], x: number, y: number, d: Partial<Marco> = {}): Marco => ({
  id: tipo,
  tipo,
  x,
  y,
  nome: '',
  ...d,
});

const igual = (a: Copia, b: Copia) =>
  a.h === b.h &&
  (['t', 'a', 'b', 'c', 'd', 'p'] as const).every(
    (k) => a[k].length === b[k].length && a[k].every((v, i) => v === b[k][i]),
  );

describe('formato do papel', () => {
  it('cresce e encolhe pelo meio, e volta igual', () => {
    const p = new Papel();
    p.pintar('terra', 700, 500, 120, 1);
    const antes = p.copia(),
      maior = comAltura(antes, 1200);
    p.repor(TUDO, maior);
    expect([H, ALTU, p.t.length]).toEqual([1200, 1500, W * 1200]);
    expect(p.terra(700, 750)).toBe(true);
    expect(p.terra(700, 500)).toBe(false);
    expect(igual(comAltura(maior, 800), antes)).toBe(true);
    p.repor(TUDO, antes);
    expect([H, ALTU, p.terra(700, 500)]).toEqual([800, 1000, true]);
  });
  it('leva os lugares junto e tira os que ficaram de fora', () => {
    const m = { ...novoMundo(), marcos: [marco('vila', 700, 500), marco('porto', 100, 20)] },
      r = descer(m, 800, 600);
    expect(r.marcos.map((q) => [q.tipo, q.y])).toEqual([['vila', 375]]);
  });
  it('sorteio, globo e recorte valem em todos', () => {
    for (const [, h] of FORMATOS) {
      redimensionar(h);
      const { m, p } = gerar({ semente: 3, terra: 0.36, blocos: 2, paises: 3 });
      expect(p.t.length).toBe(W * h);
      expect(m.marcos.every((q) => q.y >= 0 && q.y <= ALTU)).toBe(true);
      const g = noGlobo({ lon: 0, lat: 0.3 }, 800, ALTU * 0.4),
        q = doGlobo({ lon: 0, lat: 0.3 }, g.x, g.y);
      expect(q?.x).toBeCloseTo(800);
      expect(q?.y).toBeCloseTo(ALTU * 0.4);
    }
  });
});
describe('arquivo', () => {
  it('guarda climas novos, cor e formato', async () => {
    redimensionar(900);
    const p = new Papel();
    p.pintar('terra', 700, 500, 200, 1);
    p.pintar('vulcanica', 700, 500, 90, 1);
    p.pintar('cor', 600, 500, 60, 1, 0, '#3366cc');
    const g = await guardar(p.copia());
    redimensionar(800);
    const c = await ler(g),
      q = new Papel();
    q.repor(TUDO, c);
    expect(H).toBe(900);
    expect(igual(q.copia(), p.copia())).toBe(true);
    expect(q.camada('vulcanica', 700, 500)).toBeGreaterThan(0.9);
    const o = q.i(600, 500) * 4;
    expect([...q.d.slice(o, o + 4)]).toEqual([51, 102, 204, 255].map((v) => expect.closeTo(v, -1)));
  });
  it('abre cópias antigas, sem os climas novos', () => {
    const p = new Papel();
    p.pintar('terra', 700, 500, 100, 1);
    const { t, a, b, p: pais } = p.copia();
    p.repor(TUDO, { t, a, b, p: pais } as ReturnType<Papel['copia']>);
    expect(p.terra(700, 500)).toBe(true);
    expect(p.c.length).toBe(W * 800 * 4);
  });
  it('mantém estilo, régua e fundo; recusa fundo que não é imagem', () => {
    const fundo = {
        img: 'data:image/jpeg;base64,AA',
        prop: 1,
        x: 0,
        y: 0,
        w: 9,
        opac: 1,
        ver: true,
      },
      m = { ...novoMundo(), estilo: 'pintado' as const, regua: { x: 5, y: 6 }, fundo };
    expect(validar(m)).toEqual(m);
    expect(validar({ ...m, fundo: { ...fundo, img: 'https://x/y.png' } }).fundo).toBeUndefined();
  });
});
describe('pincel', () => {
  it('clima novo toma o lugar dos outros; tirar cor e afundar limpam a cor', () => {
    const p = new Papel(),
      cor = () => p.d[p.i(500, 500) * 4 + 3];
    p.pintar('terra', 500, 500, 200, 1);
    p.pintar('deserto', 500, 500, 80, 1);
    p.pintar('devastada', 500, 500, 80, 1);
    expect(p.camada('deserto', 500, 500)).toBeLessThan(0.05);
    p.pintar('neve', 500, 500, 80, 1);
    expect(p.camada('devastada', 500, 500)).toBeLessThan(0.05);
    p.pintar('cor', 500, 500, 80, 1);
    expect(cor()).toBeGreaterThan(240);
    expect(p.camada('neve', 500, 500)).toBeGreaterThan(0.9);
    p.pintar('semCor', 500, 500, 80, 1);
    expect(cor()).toBeLessThan(10);
    p.pintar('cor', 500, 500, 80, 1);
    p.pintar('mar', 500, 500, 100, 1);
    expect(cor()).toBe(0);
  });
});
describe('natureza à mão', () => {
  const reta = Array.from({ length: 101 }, (_, i) => ({ x: 300 + i * 4, y: 500 })),
    l = { id: 's', tipo: 'serra' as const, pontos: [reta[0], reta[100]], largura: 1 };
  it('serra segue a linha e fica mais rala quando os picos crescem', () => {
    const a = serra(l, reta, () => false),
      b = serra({ ...l, largura: 2 }, reta, () => true);
    expect(a.length).toBeGreaterThan(18);
    expect(b.length).toBeLessThan(a.length * 0.7);
    expect(a.every((q) => q.x > 290 && q.x < 710 && Math.abs(q.y - 510) < 16)).toBe(true);
    expect(b.every((q) => q.n === 'nevada')).toBe(true);
  });
  it('a região recortada também tem o que foi colocado à mão', () => {
    const p = new Papel(),
      m = { ...novoMundo(), linhas: [l], marcos: [marco('montanha', 900, 500, { tamanho: 4 })] };
    p.pintar('terra', 700, 500, 500, 1);
    const q = comSoltos(p, m, () => reta);
    expect(q.camada('montanhas', 500, 500)).toBeGreaterThan(0.9);
    expect(q.camada('montanhas', 900, 500)).toBeGreaterThan(0.9);
    expect(p.camada('montanhas', 900, 500)).toBe(0);
    const alto = (n: typeof m) =>
      recortar(n, p, { x: 900, y: 500 }, 600, 'R', () => reta).t.h.reduce((a, b) => Math.max(a, b));
    expect(alto(m)).toBeGreaterThan(alto({ ...m, linhas: [], marcos: [] }) + 500);
  });
});
describe('traçado da imagem', () => {
  const im = (f: (x: number, y: number) => number[]): Imagem => {
    const data = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) data.set([...f(i % W, Math.floor(i / W)), 255], i * 4);
    return { w: W, h: H, data };
  };
  it('palpites', () => {
    expect(palpite([40, 80, 95], 0.5, 0.9)).toBe('mar');
    expect(palpite([20, 18, 15], 0.02, 0)).toBe('traco');
    expect(palpite([250, 252, 253], 0.1, 0)).toBe('neve');
    expect(palpite([217, 168, 80], 0.1, 0)).toBe('deserto');
    expect(palpite([70, 95, 45], 0.1, 0)).toBe('floresta');
  });
  it('separa água, terra e climas, sem as letras', () => {
    const q = im((x, y) => {
        const d = Math.hypot(x - 600, y - 400);
        // letras escuras no mar e na terra
        if ((y > 60 && y < 64 && x > 200 && x < 212) || (y > 380 && y < 384 && x > 500 && x < 560))
          return [18, 16, 14];
        if (d > 300) return [40, 80, 95];
        return x > 700 ? [217, 168, 80] : [154, 160, 82];
      }),
      costa = coresDaCosta(q),
      terra = coresDaTerra(q, costa);
    expect(terra.map((g) => g.destino)).toContain('deserto');
    const p = new Papel();
    p.repor(TUDO, tracar(q, costa, terra));
    const em = (x: number, y: number) => [x / 0.8, y / 0.8] as const;
    expect(p.terra(...em(600, 400))).toBe(true);
    expect(p.terra(...em(530, 382))).toBe(true);
    expect(p.terra(...em(206, 62))).toBe(false);
    expect(p.terra(...em(100, 700))).toBe(false);
    expect(p.camada('deserto', ...em(820, 400))).toBeGreaterThan(0.9);
    expect(p.camada('deserto', ...em(450, 400))).toBeLessThan(0.05);
  });
});
it('barra de escala: lugar comum, lugar escolhido e toque', () => {
  const m = novoMundo();
  expect(medidas(m)).toMatchObject({ x: 44, y: 956 });
  expect(naEscala(m, { x: 60, y: 956 })).toBe(true);
  expect(naEscala({ ...m, regua: { x: 700, y: 90 } }, { x: 60, y: 956 })).toBe(false);
  expect(naEscala({ ...m, escala: false }, { x: 60, y: 956 })).toBe(false);
});
