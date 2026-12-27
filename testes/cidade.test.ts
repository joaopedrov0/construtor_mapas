import { describe, expect, it } from 'vitest';
import { aoTrecho, Chao, guardar, ler, N, TUDO } from '../src/cidade/chao';
import {
  ESTILO,
  erguer,
  MOV,
  movimentar,
  noTabuleiro,
  Ocupado,
  pontesDe,
} from '../src/cidade/casario';
import { Terreno } from '../src/regiao/terreno';
import { novaRegiao } from '../src/regiao/modelo';
import { receita } from '../src/cidade/ligacao';
import { deFrente, gerar } from '../src/cidade/gerador';
import {
  atividade,
  caminhada,
  claridade,
  nivel,
  novaCidade,
  periodo,
  pesos,
  relogio,
  RITMO_BAIRRO,
  traco,
  validar,
} from '../src/cidade/modelo';
const igual = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  a.length === b.length && Array.prototype.every.call(a, (v: number, i: number) => v === b[i]);
const bairroNo = (lado = 600) => {
  const c = novaCidade(lado),
    t = new Chao(lado);
  c.bairros = [{ n: 1, nome: 'Teste', tipo: 'comum' }];
  t.pintar({ op: 'bairro', raio: 160, forca: 1, bairro: 1 }, 300, 300, 0);
  return { c, t };
};
describe('pontes', () => {
  const reta = Array.from({ length: 21 }, (_, i) => ({ x: i * 5, y: 0 }));
  it('liga as duas margens na altura de cada uma, sem degrau', () => {
    const em = (x: number) =>
        x < 30 ? 8 : x < 40 ? 8 - (x - 30) * 0.9 : x < 60 ? -2 : x < 70 ? -2 + (x - 60) * 0.5 : 3,
      [q, ...mais] = pontesDe(reta, 6, em);
    expect(mais).toHaveLength(0);
    expect(q.a.x).toBeLessThan(33);
    expect(q.b.x).toBeGreaterThan(67);
    expect(q.z[0]).toBeCloseTo(em(q.a.x) + 0.12);
    expect(q.z.at(-1)).toBeCloseTo(em(q.b.x) + 0.12);
    q.z.forEach((z, i) => {
      expect(z).toBeGreaterThanOrEqual(em(q.p[i].x) + 0.1);
      if (i) expect(Math.abs(z - q.z[i - 1])).toBeLessThan(0.6);
    });
    expect(noTabuleiro([q], 50, 2)).toBeGreaterThan(3);
    expect(noTabuleiro([q], 50, 9)).toBe(-Infinity);
  });
  it('ilhota pequena não corta a ponte; rua que acaba na água não ganha ponte; margens distantes dão duas', () => {
    expect(
      pontesDe(reta, 6, (x) => ((x > 30 && x < 48) || (x > 52 && x < 70) ? -2 : 2)),
    ).toHaveLength(1);
    expect(pontesDe(reta, 6, (x) => (x > 60 ? -2 : 2))).toHaveLength(0);
    expect(
      pontesDe(reta, 6, (x) => ((x > 15 && x < 25) || (x > 70 && x < 80) ? -2 : 2)),
    ).toHaveLength(2);
  });
  it('acompanha a curva da rua', () => {
    const arco = Array.from({ length: 40 }, (_, i) => ({
        x: 60 * Math.cos(i / 20),
        y: 60 * Math.sin(i / 20),
      })),
      [q] = pontesDe(arco, 6, (x, y) => (x > 5 && x < 50 ? -2 : 2));
    for (const p of q.p) expect(Math.hypot(p.x, p.y)).toBeGreaterThan(59.8);
  });
});
describe('cores', () => {
  it('guarda as válidas e descarta o resto', () => {
    const c = { ...novaCidade(600), cores: { agua: '#ff4a0c', grama: 'vermelho', brilho: 3 } };
    expect(validar(c).cores).toEqual({ agua: '#ff4a0c', brilho: 1 });
    expect('cores' in validar(novaCidade(600))).toBe(false);
  });
});
describe('horário', () => {
  it('cada período manda no meio dele, e a passagem é contínua', () => {
    expect(pesos(3)).toEqual([1, 0, 0, 0]);
    expect(pesos(21)).toEqual([0, 0, 0, 1]);
    expect(pesos(0)[0]).toBeCloseTo(0.5);
    expect(pesos(24)[3]).toBeCloseTo(0.5);
    for (let h = 0; h < 24; h += 0.25) {
      expect(pesos(h).reduce((a, b) => a + b)).toBeCloseTo(1);
      expect(Math.abs(atividade([0, 1, 0, 1], h) - atividade([0, 1, 0, 1], h + 0.25))).toBeLessThan(
        0.08,
      );
    }
  });
  it('textos e luz', () => {
    expect([periodo(0), periodo(5.9), periodo(6), periodo(23)]).toEqual([0, 0, 1, 3]);
    expect(relogio(22)).toBe('22h');
    expect(relogio(7.5)).toBe('7h30');
    expect(relogio(24)).toBe('0h');
    expect([nivel(0), nivel(0.3), nivel(1)]).toEqual(['Deserto', 'Calmo', 'Lotado']);
    expect(claridade(12)).toBe(1);
    expect(claridade(23)).toBe(0);
    expect(caminhada(420, 75)).toBe('420 m · 6 minutos a pé');
    expect(caminhada(1500, 75)).toBe('1,5 km · 20 minutos a pé');
  });
});
describe('chão', () => {
  it('água, terra e bairro só em terra firme', () => {
    const t = new Chao(600);
    t.pintar({ op: 'agua', raio: 80, forca: 1, bairro: 0 }, 300, 300, 0);
    t.cavar({ vias: [] });
    expect(t.em(300, 300)).toBeLessThan(-2);
    t.pintar({ op: 'bairro', raio: 200, forca: 1, bairro: 4 }, 300, 300, 0);
    expect(t.bairro(300, 300)).toBe(0);
    expect(t.bairro(300, 450)).toBe(4);
    t.apagarBairro(4);
    expect(t.b.some((v) => v > 0)).toBe(false);
  });
  it('o rio cava o leito sem mexer no que foi pintado', () => {
    const t = new Chao(600),
      h = t.h.slice();
    t.cavar({
      vias: [
        {
          id: 'r',
          tipo: 'rio',
          largura: 20,
          pontos: [
            { x: 0, y: 300 },
            { x: 600, y: 300 },
          ],
        },
      ],
    });
    expect(t.em(300, 300)).toBeLessThan(-1);
    expect(t.em(300, 340)).toBeGreaterThan(1);
    expect(igual(h, t.h)).toBe(true);
  });
  it('arquivo devolve tudo, e o recorte desfaz', async () => {
    const { t } = gerar({ semente: 3, lado: 600, agua: 'rio', muralha: false }),
      c = t.copia(),
      g = await guardar(c),
      d = await ler(JSON.parse(JSON.stringify(g)));
    let m = 0;
    for (let i = 0; i < N * N; i++) m = Math.max(m, Math.abs(d.h[i] - c.h[i]));
    expect(m).toBeLessThan(0.02);
    for (const k of ['b', 'f', 'l'] as const) expect(igual(c[k], d[k])).toBe(true);
    const a = t.pintar({ op: 'subir', raio: 60, forca: 1, bairro: 0 }, 100, 100, 0);
    t.repor(a, t.recorte(a, c));
    expect(igual(t.h, c.h)).toBe(true);
    expect(TUDO.x1).toBe(N - 1);
    await expect(ler({ n: 3, dados: '' })).rejects.toThrow();
  });
});
describe('casario', { timeout: 30000 }, () => {
  it('um bairro sem ruas ganha vielas e casas; sem bairro não há casa', () => {
    const { c, t } = bairroNo(),
      o = erguer(c, t);
    expect(o.vielas.length).toBeGreaterThan(3);
    expect(o.casas.length).toBeGreaterThan(120);
    for (const k of o.casas) expect(t.bairro(k.x, k.y)).toBe(1);
    t.apagarBairro(1);
    expect(erguer(c, t).casas).toHaveLength(0);
  });
  it('casas não se sobrepõem nem invadem ruas, água ou lugares', () => {
    const { c, t } = gerar({ semente: 7, lado: 1200, agua: 'rio', muralha: true }),
      o = erguer(c, t),
      g = new Ocupado(1200),
      ruas = [
        ...c.vias
          .filter((v) => v.tipo !== 'rio' && v.tipo !== 'muralha')
          .map((v) => ({ p: traco(v), l: v.largura })),
        ...o.vielas.map((v) => ({ p: v.pontos, l: v.largura })),
      ];
    expect(o.casas.length).toBeGreaterThan(900);
    let bate = 0;
    for (const k of o.casas) {
      g.caixa(k.x, k.y, k.w - 1.8, k.d - 1.8, k.giro, (q) => {
        if (g.d[q]) bate++;
        return true;
      });
      g.caixa(k.x, k.y, k.w - 1.8, k.d - 1.8, k.giro, (q) => {
        g.d[q] = 1;
        return true;
      });
      expect(t.em(k.x, k.y)).toBeGreaterThan(0.2);
      for (const r of ruas)
        for (let i = 1; i < r.p.length; i++)
          if (aoTrecho(k.x, k.y, r.p[i - 1], r.p[i]) < r.l / 2 + 1) throw new Error('casa na rua');
    }
    expect(bate).toBe(0);
  });
  it('nenhum ponto de um bairro fica longe demais de uma rua', () => {
    const { c, t } = bairroNo(),
      o = erguer(c, t);
    let longe = 0,
      n = 0;
    for (let y = 170; y < 430; y += 6)
      for (let x = 170; x < 430; x += 6)
        if (t.bairro(x, y)) {
          n++;
          let d = Infinity;
          for (const v of o.vielas)
            for (let i = 1; i < v.pontos.length; i++)
              d = Math.min(d, aoTrecho(x, y, v.pontos[i - 1], v.pontos[i]));
          if (d > ESTILO.comum!.alcance * 1.25) longe++;
        }
    expect(longe / n).toBeLessThan(0.03);
  });
  it('portão onde a rua cruza a muralha, ponte onde cruza o rio, vazio onde a casa foi apagada', () => {
    const { c, t } = bairroNo();
    c.vias = [
      {
        id: 'a',
        tipo: 'rua',
        largura: 6,
        pontos: [
          { x: 0, y: 300 },
          { x: 600, y: 300 },
        ],
      },
      {
        id: 'm',
        tipo: 'muralha',
        largura: 3,
        pontos: [
          { x: 150, y: 0 },
          { x: 150, y: 600 },
        ],
      },
      {
        id: 'r',
        tipo: 'rio',
        largura: 18,
        pontos: [
          { x: 400, y: 0 },
          { x: 400, y: 600 },
        ],
      },
    ];
    t.cavar(c);
    const o = erguer(c, t);
    expect(o.portoes).toHaveLength(1);
    expect(o.portoes[0].x).toBeCloseTo(150);
    expect(o.pontes).toHaveLength(1);
    expect(o.pontes[0].a.x).toBeLessThan(393);
    expect(o.pontes[0].b.x).toBeGreaterThan(407);
    expect(o.muros.some((m) => Math.hypot(m.x - 150, m.y - 300) < 5)).toBe(false);
    const k = o.casas[40];
    c.vazios = [{ x: k.x, y: k.y, r: 5 }];
    expect(erguer(c, t).casas.some((q) => Math.hypot(q.x - k.x, q.y - k.y) < 5)).toBe(false);
  });
  it('o mesmo traçado dá a mesma cidade', () => {
    const f = () => {
        const { c, t } = gerar({ semente: 9, lado: 600, agua: 'mar', muralha: false });
        return erguer(c, t);
      },
      a = f(),
      b = f();
    expect(b.casas).toEqual(a.casas);
    expect(igual(a.gente, b.gente)).toBe(true);
  });
  it('o movimento segue o bairro e o lugar', () => {
    const { c, t } = bairroNo();
    const em = (x: number, y: number, p: number) =>
      movimentar(c, t)[(Math.floor((y / 600) * MOV) * MOV + Math.floor((x / 600) * MOV)) * 4 + p] /
      255;
    expect(em(300, 300, 1)).toBeCloseTo(RITMO_BAIRRO.comum[1], 1);
    expect(em(30, 30, 1)).toBe(0);
    c.marcos = [{ id: 't', tipo: 'taverna', x: 300, y: 300, nome: '' }];
    expect(em(300, 300, 3)).toBeGreaterThan(0.95);
    c.bairros[0].ritmo = [1, 0, 0, 0];
    expect(em(360, 360, 0)).toBeGreaterThan(0.9);
  });
});
describe('gerador e arquivo', { timeout: 30000 }, () => {
  it('lugares em terra e sem se encostar; água do lado pedido', () => {
    for (const semente of [1, 2, 3, 4])
      for (const agua of ['mar', 'rio'] as const) {
        const { c, t } = gerar({ semente, lado: 1200, agua, muralha: true, rumo: 0 });
        expect(validar(JSON.parse(JSON.stringify(c)))).toEqual(c);
        for (const m of c.marcos)
          if (m.tipo !== 'area' && m.tipo !== 'doca') expect(t.em(m.x, m.y)).toBeGreaterThan(0.4);
        expect(c.marcos.some((m) => m.tipo === 'castelo')).toBe(true);
        if (agua === 'mar') {
          expect(t.em(1190, 600)).toBeLessThan(0);
          expect(t.em(10, 600)).toBeGreaterThan(0);
          expect(c.marcos.some((m) => m.tipo === 'doca')).toBe(true);
        }
      }
  });
  it('recusa outros mapas; a frente olha para a rua', () => {
    expect(() => validar({ andares: [] })).toThrow(/construção/);
    expect(() => validar({ tipo: 'regiao' })).toThrow(/região/);
    expect(() => validar(null)).toThrow();
    const vias = [
      {
        id: 'a',
        tipo: 'rua' as const,
        largura: 5,
        pontos: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
        ],
      },
    ];
    expect(deFrente({ vias }, { x: 50, y: 20 })).toBe(180);
    expect(deFrente({ vias }, { x: 50, y: -20 })).toBe(0);
  });
});
describe('cidade a partir da região', () => {
  it('o mar ou o rio perto do lugar decide a água e o rumo', () => {
    const r = novaRegiao(60),
      t = new Terreno(60),
      m = { id: 'a', tipo: 'cidade' as const, x: 30, y: 30, nome: 'Vau' };
    t.h.fill(100);
    expect(receita(r, t, m)).toMatchObject({ agua: 'nenhuma', lado: 1200, nome: 'Vau' });
    r.linhas = [
      {
        id: 'r',
        tipo: 'rio',
        largura: 1,
        pontos: [
          { x: 30.5, y: 0 },
          { x: 30.5, y: 60 },
        ],
      },
    ];
    const q = receita(r, t, m);
    expect(q.agua).toBe('rio');
    expect(Math.abs(Math.sin(q.rumo!))).toBeCloseTo(1, 1);
    const n = Math.sqrt(t.h.length);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) if ((i / (n - 1)) * 60 > 30.8) t.h[j * n + i] = -50;
    const c = receita(r, t, m);
    expect(c.agua).toBe('mar');
    expect(Math.cos(c.rumo!)).toBeGreaterThan(0.98);
  });
});
