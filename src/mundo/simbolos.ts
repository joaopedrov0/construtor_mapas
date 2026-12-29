/** Desenhos a traço do atlas: montanhas, árvores, cidades e enfeites. Cada um é pintado uma vez e depois só copiado. */
import type { Cores } from '../cores';
import { encosta, mancha, TEMAS, variar } from './construcoes';
import { erguer } from './casario';
import type { Estilo, Tema, TipoMarco } from './modelo';
import { pintar } from './pintura';
import { sorteio } from './gerador';
export interface Tons {
  papel: string;
  mar: string;
  tinta: string;
  luz: string;
  sombra: string;
  mata: string;
  mataEsc: string;
  selva: string;
  colina: string;
  areia: string;
  neve: string;
  telha: string;
  parede: string;
  nomeMar: string;
  rio: string;
  cor: number;
  /** terra pintada pelo usuário: sem as manchas verdes do atlas */ lisa?: boolean;
  /** contorno das árvores, quando a pena é clara: mata inteira de contorno claro vira chuvisco */ folha?: string;
  /** volumes com luz e sombra, em vez de traço */ volume?: boolean;
  /** visto de cima: nada é desenhado à pena, só linhas e nomes */ semPena?: boolean;
  /** cor dos nomes, se não for a da pena */ letra?: string;
  /** contorno dos nomes em terra, se não for a cor do papel */ halo?: string;
  /** contorno dos nomes no mar */ haloMar?: string;
}
export const TONS: Record<Estilo, Tons> = {
  pergaminho: {
    papel: '#ead9b2',
    mar: '#cdc3a0',
    tinta: '#3d2a19',
    luz: '#f0e2c0',
    sombra: '#b3956a',
    mata: '#8f9560',
    mataEsc: '#6d7548',
    selva: '#6f8450',
    colina: '#dfcb9c',
    areia: '#c9a469',
    neve: '#faf4e4',
    telha: '#a4503a',
    parede: '#f3e8cd',
    nomeMar: '#4c5a55',
    rio: '#8d9d92',
    cor: 0.5,
  },
  atlas: {
    papel: '#e9e2bd',
    mar: '#9cc4cf',
    tinta: '#33302c',
    luz: '#e8dcc3',
    sombra: '#a08a72',
    mata: '#7ba35b',
    mataEsc: '#527d43',
    selva: '#4a8a4c',
    colina: '#cfcf95',
    areia: '#d9ab5f',
    neve: '#ffffff',
    telha: '#c2523b',
    parede: '#fbf4e2',
    nomeMar: '#2b5a70',
    rio: '#5f9fb2',
    cor: 1,
  },
  pintado: {
    papel: '#a3a565',
    mar: '#1d4a58',
    tinta: '#211d18',
    luz: '#a89a86',
    sombra: '#5f564d',
    mata: '#4f6f3a',
    mataEsc: '#33502b',
    selva: '#35602f',
    colina: '#949a58',
    areia: '#d2a85c',
    neve: '#ffffff',
    telha: '#a8452f',
    parede: '#ece1c6',
    nomeMar: '#d5ecec',
    rio: '#3f8391',
    cor: 1,
    lisa: true,
    volume: true,
    letra: '#fff7e2',
    halo: '#1f1a14',
    haloMar: '#0d2a34',
  },
  satelite: {
    papel: '#6a7447',
    mar: '#123a5c',
    tinta: '#10161c',
    luz: '#8d7a66',
    sombra: '#5b5148',
    mata: '#34502b',
    mataEsc: '#253c20',
    selva: '#254a24',
    colina: '#7a7d50',
    areia: '#cfae78',
    neve: '#ffffff',
    telha: '#d8c8a4',
    parede: '#e8e6df',
    nomeMar: '#cfe3f2',
    rio: '#2c5f7d',
    cor: 1,
    lisa: true,
    semPena: true,
    letra: '#ffffff',
    halo: '#12181d',
    haloMar: '#081a2b',
  },
  tinta: {
    papel: '#f6f4ee',
    mar: '#f6f4ee',
    tinta: '#17161a',
    luz: '#ffffff',
    sombra: '#c9c7c2',
    mata: '#ffffff',
    mataEsc: '#c4c2be',
    selva: '#d8d6d2',
    colina: '#ffffff',
    areia: '#8e8c88',
    neve: '#ffffff',
    telha: '#55535a',
    parede: '#ffffff',
    nomeMar: '#33323a',
    rio: '#ffffff',
    cor: 0,
  },
};
const pontos = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  mescla = (a: string, b: string, k: number) => {
    const x = pontos(a),
      y = pontos(b);
    return (
      '#' +
      x
        .map((v, i) =>
          Math.round(v + (y[i] - v) * k)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    );
  };
export const claridade = (h: string) => {
  const [r, g, b] = pontos(h);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
};
function tonsDaAgua(cor: string) {
  const escura = claridade(cor) < 0.42;
  return {
    mar: cor,
    rio: mescla(cor, '#000000', 0.2),
    nomeMar: escura ? mescla(cor, '#ffffff', 0.82) : mescla(cor, '#000000', 0.7),
    haloMar: mescla(cor, escura ? '#000000' : '#ffffff', 0.45),
  };
}
function tonsDaTerra(t: Tons, cor: string): Partial<Tons> {
  const B = '#ffffff',
    P = '#000000',
    escura = claridade(cor) < 0.42,
    tinta = escura ? mescla(cor, B, 0.82) : t.tinta,
    halo = t.halo ?? mescla(cor, claridade(tinta) < 0.5 ? B : P, 0.6),
    r = { papel: cor, lisa: true, tinta, halo };
  if (!escura) return { ...r, colina: mescla(cor, P, 0.1) };
  return {
    ...r,
    folha: mescla(cor, P, 0.6),
    parede: mescla(cor, P, 0.4),
    colina: mescla(cor, B, 0.12),
    telha: mescla(t.telha, B, 0.2),
    luz: mescla(cor, B, 0.25),
    sombra: mescla(cor, P, 0.35),
  };
}
/** O estilo com as cores do usuário. Em terra escura, a pena passa a ser clara. "Só tinta" não usa cor. */
export function tonsDo(m: { estilo: Estilo; cores?: Cores }): Tons {
  const t = TONS[m.estilo],
    c = m.cores;
  if (!c || !t.cor) return t;
  const r: Tons = { ...t, ...(c.grama && tonsDaTerra(t, c.grama)) },
    P = '#000000';
  if (c.pedra) {
    r.luz = c.pedra;
    r.sombra = mescla(c.pedra, P, 0.34);
  }
  if (c.arvores) {
    r.mata = c.arvores;
    r.mataEsc = mescla(c.arvores, P, 0.3);
    r.selva = mescla(c.arvores, P, 0.16);
  }
  if (c.areia) r.areia = c.areia;
  return c.agua ? { ...r, ...tonsDaAgua(c.agua) } : r;
}
export type Nome =
  | 'montanha'
  | 'nevada'
  | 'colina'
  | 'arvore'
  | 'pinho'
  | 'selva'
  | 'duna'
  | 'junco'
  | 'escura'
  | Exclude<TipoMarco, 'nome' | 'mar' | 'titulo' | 'regiao'>;
export const VARIA: Record<string, number> = {
  montanha: 6,
  nevada: 6,
  escura: 6,
  vulcao: 2,
  galho: 3,
  colina: 3,
  arvore: 4,
  pinho: 3,
  selva: 3,
  duna: 3,
  junco: 2,
};
/** Largura no papel, em unidades. */
export const TAM: Record<Nome, number> = {
  montanha: 33,
  nevada: 33,
  escura: 33,
  vulcao: 40,
  colina: 22,
  arvore: 9.5,
  pinho: 8.5,
  selva: 11,
  galho: 9.5,
  duna: 22,
  junco: 12,
  capital: 38,
  cidade: 29,
  vila: 20,
  porto: 28,
  fortaleza: 23,
  ruina: 24,
  maravilha: 26,
  torre: 24,
  templo: 27,
  acampamento: 21,
  rosa: 105,
  navio: 46,
  serpente: 58,
};
const L = 192; // lado do desenho, em pixels
/** Rocha preta das terras vulcânicas. */
const queimada = (t: Tons): Tons =>
  t.cor ? { ...t, luz: '#6a5852', sombra: '#3f322e', mata: '#4a3a34' } : t;
/** `alto`: para peças bem maiores que o comum, com traço fino e mais riscos. */
export function desenhar(
  nome: Nome,
  v: number,
  t: Tons,
  tema?: Tema,
  alto = false,
): HTMLCanvasElement {
  if (nome === 'escura') return desenhar('montanha', v, queimada(t), undefined, alto);
  const jeito = tema && t.cor ? TEMAS[tema] : null;
  if (jeito) t = { ...t, ...jeito.cores };
  const grande = nome === 'rosa' ? 3 : alto ? 2.5 : 1,
    fino = alto || t.volume ? 0.5 : 1,
    k = document.createElement('canvas');
  k.width = k.height = L * grande;
  const c = k.getContext('2d')!;
  c.scale((L * grande) / 100, (L * grande) / 100);
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = t.folha && /arvore|pinho|selva/.test(nome) ? t.folha : t.tinta;
  const ac = sorteio(v * 77 + nome.length * 13 + 5),
    j = (a: number) => (ac() - 0.5) * 2 * a;
  const forma = (p: number[][], cor?: string, linha = 0, fecha = true) => {
      c.beginPath();
      p.forEach((q) => c.lineTo(q[0], q[1]));
      if (fecha) c.closePath();
      if (cor) {
        c.fillStyle = cor;
        c.fill();
      }
      if (linha) {
        c.lineWidth = linha * fino;
        c.stroke();
      }
    },
    risco = (p: number[][], l: number) => forma(p, undefined, l, false);
  const casa = (x: number, y: number, w: number, h: number) => {
      forma(
        [
          [x, y],
          [x, y - h],
          [x + w, y - h],
          [x + w, y],
        ],
        t.parede,
        2.2,
      );
      forma(
        [
          [x - 2, y - h],
          [x + w / 2, y - h - w * 0.62],
          [x + w + 2, y - h],
        ],
        t.telha,
        2.2,
      );
    },
    torre = (x: number, y: number, w: number, h: number, telha = true) => {
      forma(
        [
          [x, y],
          [x, y - h],
          [x + w, y - h],
          [x + w, y],
        ],
        t.parede,
        2.4,
      );
      if (telha)
        forma(
          [
            [x - 2.5, y - h],
            [x + w / 2, y - h - w * 1.5],
            [x + w + 2.5, y - h],
          ],
          t.telha,
          2.4,
        );
      else
        forma(
          [
            [x - 2, y - h + 1],
            [x - 2, y - h - 6],
            [x + w * 0.3, y - h - 6],
            [x + w * 0.3, y - h - 2],
            [x + w * 0.7, y - h - 2],
            [x + w * 0.7, y - h - 6],
            [x + w + 2, y - h - 6],
            [x + w + 2, y - h + 1],
          ],
          t.parede,
          2.2,
        );
    };
  if (jeito) mancha(c, jeito.chao);
  if (t.volume && (pintar(nome, v, t, k, ac) || erguer(nome, v, t, c, ac))) return k;
  if (variar(nome, v, { c, t, forma, risco, casa, torre, j })) return k;
  if (nome === 'montanha' || nome === 'nevada') {
    const px = 48 + j(9),
      py = 12 + ac() * 14,
      e = (a: number[], b: number[], n: number, q: number) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const s = i / n,
            m = Math.sin(s * Math.PI) * q;
          return [a[0] + (b[0] - a[0]) * s + j(m), a[1] + (b[1] - a[1]) * s + j(m * 0.7)];
        }),
      esq = e([3 + ac() * 4, 96], [px, py], 6, 4),
      dir = e([px, py], [97 - ac() * 4, 96], 6, 4),
      crista = e([px, py], [px + 6 + j(8), 95], 6, 6);
    forma([...esq, ...dir], nome === 'nevada' ? t.neve : t.luz);
    forma(
      [...crista, ...[...dir].reverse()],
      nome === 'nevada' ? (t.cor ? '#c3cbd0' : t.sombra) : t.sombra,
    );
    if (t.cor) {
      c.save();
      c.globalAlpha = 0.3;
      forma([esq[0], esq[1], [px, 74 + j(6)], dir[5], dir[6]], t.mata);
      c.restore();
    }
    for (let i = 1; i < 6; i++) {
      const a = crista[i],
        b = dir[i];
      if (i < 5)
        risco(
          [
            [a[0] + 3, a[1]],
            [a[0] + (b[0] - a[0]) * (0.35 + ac() * 0.3), a[1] + 8 + ac() * 8],
          ],
          1.3,
        );
      const w = esq[6 - i];
      risco(
        [
          [w[0] + 5 + ac() * 5, w[1] + 7],
          [w[0] + 9 + ac() * 6, w[1] + 15 + ac() * 6],
        ],
        1.1,
      );
    }
    if (alto) encosta(risco, ac, crista, dir, [...esq].reverse());
    risco(crista.slice(0, 5), 1.8);
    risco([...esq, ...dir], 3);
  } else if (nome === 'colina') {
    const h = 34 + ac() * 14;
    c.beginPath();
    c.moveTo(4, 90);
    c.bezierCurveTo(22, 90 - h * 1.35, 66, 90 - h * 1.5, 96, 90);
    c.fillStyle = t.colina;
    c.fill();
    c.lineWidth = 3;
    c.stroke();
    for (let i = 0; i < 5; i++) {
      const x = 60 + i * 6;
      risco(
        [
          [x, 90 - h * (0.86 - i * 0.13)],
          [x + 7, 90 - h * (0.62 - i * 0.13)],
        ],
        1.5,
      );
    }
  } else if (nome === 'arvore' || nome === 'selva') {
    const s = nome === 'selva',
      y = 48;
    risco(
      [
        [50, 70],
        [50, 96],
      ],
      6,
    );
    c.beginPath();
    const n = 9,
      r = s ? 38 : 32;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2,
        q = r + Math.sin(i * 2.4 + v) * 3,
        x = 50 + Math.cos(a) * q,
        w = y + Math.sin(a) * q * 0.92;
      if (!i) c.moveTo(x, w);
      else {
        const b = ((i - 0.5) / n) * Math.PI * 2;
        c.quadraticCurveTo(50 + Math.cos(b) * q * 1.32, y + Math.sin(b) * q * 1.22, x, w);
      }
    }
    c.closePath();
    c.fillStyle = s ? t.selva : t.mata;
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = t.mataEsc;
    c.globalAlpha = 0.75;
    c.beginPath();
    c.arc(72, 64, 34, 0, 7);
    c.fill();
    c.restore();
    c.lineWidth = 5;
    c.stroke();
    if (s) {
      risco(
        [
          [36, 44],
          [44, 36],
          [52, 42],
        ],
        3.5,
      );
      risco(
        [
          [52, 60],
          [60, 52],
          [68, 58],
        ],
        3.5,
      );
    }
  } else if (nome === 'pinho') {
    risco(
      [
        [50, 84],
        [50, 97],
      ],
      6,
    );
    for (const [y, w] of [
      [86, 30],
      [64, 24],
      [42, 17],
    ]) {
      forma(
        [
          [50 - w, y],
          [50 + j(2), y - 36],
          [50 + w, y],
        ],
        t.mata,
      );
      forma(
        [
          [50, y - 36],
          [50 + w, y],
          [52, y],
        ],
        t.mataEsc,
      );
      forma(
        [
          [50 - w, y],
          [50 + j(2), y - 36],
          [50 + w, y],
        ],
        undefined,
        4.5,
      );
    }
  } else if (nome === 'duna') {
    c.strokeStyle = t.areia;
    for (const [x, y, w] of [
      [6, 66, 62],
      [34, 88, 60],
    ]) {
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + w * 0.45, y - 30 + j(5), x + w, y);
      c.lineWidth = 4;
      c.stroke();
      for (let i = 1; i < 5; i++) {
        c.beginPath();
        c.arc(x + w * (0.4 + i * 0.1), y - 12 + i * 3, 1.5, 0, 7);
        c.fillStyle = t.areia;
        c.fill();
      }
    }
  } else if (nome === 'junco') {
    for (const [x, y] of [
      [26, 70],
      [66, 92],
    ]) {
      for (let i = -2; i <= 2; i++)
        risco(
          [
            [x + i * 4, y],
            [x + i * 8, y - 26 + Math.abs(i) * 6 + j(3)],
          ],
          4,
        );
      risco(
        [
          [x - 24, y + 3],
          [x + 24, y + 3],
        ],
        3.5,
      );
    }
  } else if (nome === 'capital') {
    forma(
      [
        [8, 95],
        [8, 70],
        [92, 70],
        [92, 95],
      ],
      t.parede,
      2.6,
    );
    casa(24, 72, 14, 10);
    casa(62, 72, 14, 10);
    torre(40, 72, 20, 34);
    torre(28, 72, 9, 24);
    torre(64, 72, 9, 24);
    torre(5, 95, 13, 32, false);
    torre(82, 95, 13, 32, false);
    c.beginPath();
    c.moveTo(42, 95);
    c.lineTo(42, 86);
    c.arc(50, 86, 8, Math.PI, 0);
    c.lineTo(58, 95);
    c.fillStyle = t.tinta;
    c.fill();
    risco(
      [
        [50, 9],
        [50, -2],
      ],
      2,
    );
    forma(
      [
        [50, 1],
        [62, 4],
        [50, 8],
      ],
      t.telha,
      1.4,
    );
  } else if (nome === 'cidade') {
    torre(42, 70, 15, 34);
    casa(16, 78, 20, 15);
    casa(63, 78, 20, 15);
    casa(4, 94, 22, 15);
    casa(36, 94, 24, 16);
    casa(71, 94, 22, 15);
  } else if (nome === 'vila') {
    casa(34, 72, 28, 18);
    casa(6, 94, 32, 20);
    casa(56, 94, 34, 20);
  } else if (nome === 'porto') {
    casa(6, 66, 22, 15);
    casa(34, 60, 22, 16);
    torre(64, 66, 12, 32);
    c.lineWidth = 5;
    c.strokeStyle = t.tinta;
    c.beginPath();
    c.arc(50, 74, 4.5, 0, 7);
    c.stroke();
    risco(
      [
        [50, 79],
        [50, 98],
      ],
      4.5,
    );
    risco(
      [
        [41, 84],
        [59, 84],
      ],
      4.5,
    );
    c.beginPath();
    c.arc(50, 84, 14, 0.35, Math.PI - 0.35);
    c.stroke();
  } else if (nome === 'fortaleza') {
    torre(14, 94, 18, 48, false);
    torre(68, 94, 18, 48, false);
    forma(
      [
        [30, 94],
        [30, 58],
        [70, 58],
        [70, 94],
      ],
      t.parede,
      2.8,
    );
    torre(38, 58, 24, 26, false);
    c.beginPath();
    c.moveTo(42, 94);
    c.lineTo(42, 82);
    c.arc(50, 82, 8, Math.PI, 0);
    c.lineTo(58, 94);
    c.fillStyle = t.tinta;
    c.fill();
  } else if (nome === 'ruina') {
    for (const [x, h] of [
      [12, 30],
      [32, 54],
      [54, 40],
      [76, 58],
    ]) {
      forma(
        [
          [x, 92],
          [x, 92 - h],
          [x + 5, 92 - h - 5],
          [x + 9, 92 - h + 3],
          [x + 13, 92 - h],
          [x + 13, 92],
        ],
        t.parede,
        3,
      );
      risco(
        [
          [x + 4.5, 88],
          [x + 4.5, 98 - h],
        ],
        1.4,
      );
      risco(
        [
          [x + 9, 88],
          [x + 9, 100 - h],
        ],
        1.4,
      );
    }
    forma(
      [
        [4, 97],
        [4, 91],
        [96, 91],
        [96, 97],
      ],
      t.sombra,
      2.6,
    );
    forma(
      [
        [30, 40],
        [36, 31],
        [72, 34],
        [70, 42],
      ],
      t.parede,
      2.8,
    );
  } else if (nome === 'maravilha') {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2,
        r = i % 2 ? 25 : 18;
      risco(
        [
          [50 + Math.cos(a) * 14, 26 + Math.sin(a) * 14],
          [50 + Math.cos(a) * r, 26 + Math.sin(a) * r],
        ],
        2,
      );
    }
    forma(
      [
        [36, 95],
        [43, 34],
        [57, 34],
        [64, 95],
      ],
      t.parede,
      3,
    );
    forma(
      [
        [50, 40],
        [57, 34],
        [64, 95],
        [52, 95],
      ],
      t.sombra,
    );
    forma(
      [
        [36, 95],
        [43, 34],
        [57, 34],
        [64, 95],
      ],
      undefined,
      3,
    );
    forma(
      [
        [50, 10],
        [60, 26],
        [50, 42],
        [40, 26],
      ],
      t.telha,
      2.8,
    );
  } else if (nome === 'navio') {
    for (const [x, h, w] of [
      [32, 40, 17],
      [54, 50, 20],
      [74, 34, 13],
    ]) {
      risco(
        [
          [x, 70],
          [x, 70 - h - 6],
        ],
        2.4,
      );
      for (const [a, b] of [
        [0.12, 0.5],
        [0.55, 0.95],
      ]) {
        c.beginPath();
        c.moveTo(x - w * 0.8, 68 - h * a);
        c.quadraticCurveTo(x + w * 0.3, 68 - (h * (a + b)) / 2, x - w * 0.7, 68 - h * b);
        c.lineTo(x + w * 0.6, 68 - h * b);
        c.quadraticCurveTo(x + w * 1.3, 68 - (h * (a + b)) / 2, x + w * 0.7, 68 - h * a);
        c.closePath();
        c.fillStyle = t.neve;
        c.fill();
        c.lineWidth = 2;
        c.stroke();
      }
    }
    c.beginPath();
    c.moveTo(8, 62);
    c.quadraticCurveTo(14, 90, 34, 90);
    c.lineTo(76, 90);
    c.quadraticCurveTo(90, 84, 97, 62);
    c.lineTo(84, 71);
    c.lineTo(22, 71);
    c.closePath();
    c.fillStyle = t.telha;
    c.fill();
    c.lineWidth = 2.8;
    c.stroke();
    risco(
      [
        [2, 96],
        [22, 93],
        [42, 97],
        [64, 93],
        [98, 96],
      ],
      2,
    );
  } else if (nome === 'serpente') {
    c.fillStyle = t.mata;
    for (const [x, r] of [
      [64, 13],
      [86, 8],
    ]) {
      c.beginPath();
      c.moveTo(x - r, 84);
      c.bezierCurveTo(x - r, 84 - r * 2.8, x + r, 84 - r * 2.8, x + r, 84);
      c.lineTo(x + r * 0.4, 84);
      c.bezierCurveTo(x + r * 0.4, 84 - r * 1.4, x - r * 0.4, 84 - r * 1.4, x - r * 0.4, 84);
      c.closePath();
      c.fill();
      c.lineWidth = 2.6;
      c.stroke();
    }
    c.beginPath();
    c.moveTo(28, 84);
    c.bezierCurveTo(14, 60, 40, 50, 26, 36);
    c.lineTo(6, 40);
    c.bezierCurveTo(6, 24, 22, 16, 34, 22);
    c.bezierCurveTo(56, 36, 34, 56, 46, 84);
    c.closePath();
    c.fill();
    c.stroke();
    forma(
      [
        [30, 21],
        [38, 12],
        [38, 26],
      ],
      t.telha,
      2,
    );
    c.beginPath();
    c.arc(22, 29, 2.2, 0, 7);
    c.fillStyle = t.tinta;
    c.fill();
    risco(
      [
        [2, 88],
        [20, 85],
        [42, 89],
        [70, 85],
        [98, 89],
      ],
      2.2,
    );
  } else if (nome === 'rosa') {
    c.lineWidth = 0.7;
    for (const r of [46, 44, 31]) {
      c.beginPath();
      c.arc(50, 50, r * 0.8, 0, 7);
      c.stroke();
    }
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      risco(
        [
          [50 + Math.cos(a) * 35.2, 50 + Math.sin(a) * 35.2],
          [50 + Math.cos(a) * 36.8, 50 + Math.sin(a) * 36.8],
        ],
        0.7,
      );
    }
    const ponta = (a: number, r: number, w: number, x: string, y: string) => {
      const u = [Math.sin(a), -Math.cos(a)],
        b = (d: number) => [50 + Math.sin(a + d) * w, 50 - Math.cos(a + d) * w],
        p = [50 + u[0] * r, 50 + u[1] * r];
      forma([[50, 50], b(-Math.PI / 4), p], x, 0.6);
      forma([[50, 50], b(Math.PI / 4), p], y, 0.6);
    };
    for (let i = 0; i < 4; i++) ponta(Math.PI / 4 + (i * Math.PI) / 2, 27, 7, t.parede, t.sombra);
    for (let i = 0; i < 4; i++)
      ponta((i * Math.PI) / 2, i ? 37 : 40, 8, t.parede, i ? t.tinta : t.telha);
    c.fillStyle = t.tinta;
    c.font = '600 8px "Palatino Linotype", Georgia, serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const [s, x, y] of [
      ['N', 50, 5],
      ['L', 95, 50.5],
      ['S', 50, 96],
      ['O', 5, 50.5],
    ] as const)
      c.fillText(s, x, y);
  }
  return k;
}
