/** Desenhos que variam: jeitos de cidade, torres, templos, vulcões e árvores mortas. */
import type { Tema } from './modelo';
import type { Tons } from './simbolos';

/** Nome de cada jeito e as cores que ele troca. `chao` é a mancha embaixo. */
export const TEMAS: Record<Tema, { nome: string; chao: string; cores: Partial<Tons> }> = {
  sombria: {
    nome: 'Sombria',
    chao: '#2d2838',
    cores: { parede: '#77738a', telha: '#332e47', sombra: '#4b475c' },
  },
  vulcanica: {
    nome: 'Vulcânica',
    chao: '#e0602a',
    cores: { parede: '#6b524a', telha: '#d9532a', sombra: '#3d2d29' },
  },
  gelada: {
    nome: 'Gelada',
    chao: '#eef7fc',
    cores: { parede: '#eaf3f8', telha: '#6f9fc4', sombra: '#b6cbd8' },
  },
  arida: {
    nome: 'Árida',
    chao: '#dcae62',
    cores: { parede: '#edd3a2', telha: '#c98a45', sombra: '#c2965c' },
  },
  elfica: {
    nome: 'Élfica',
    chao: '#7fae6c',
    cores: { parede: '#f2f5e6', telha: '#4c9a7a', sombra: '#b9cdb0' },
  },
};
/** Quantos desenhos diferentes cada lugar tem. */
export const JEITOS: Partial<Record<string, number>> = {
  capital: 2,
  cidade: 3,
  vila: 2,
  torre: 2,
  vulcao: 2,
  galho: 3,
};
export interface Pena {
  c: CanvasRenderingContext2D;
  t: Tons;
  /** contorno fechado, com cor e traço */
  forma: (p: number[][], cor?: string, linha?: number) => void;
  risco: (p: number[][], l: number) => void;
  casa: (x: number, y: number, w: number, h: number) => void;
  torre: (x: number, y: number, w: number, h: number, telha?: boolean) => void;
  j: (a: number) => number;
}
export function mancha(c: CanvasRenderingContext2D, cor: string) {
  c.save();
  c.fillStyle = cor;
  c.globalAlpha = 0.5;
  c.beginPath();
  c.ellipse(50, 88, 49, 11, 0, 0, 7);
  c.fill();
  c.restore();
}
const porta = ({ c, t }: Pena, x: number, y: number, r: number) => {
  c.beginPath();
  c.moveTo(x - r, y);
  c.lineTo(x - r, y - r);
  c.arc(x, y - r, r, Math.PI, 0);
  c.lineTo(x + r, y);
  c.fillStyle = t.tinta;
  c.fill();
};
/** Cidade em volta de uma torre alta. */
function cidadeDaTorre(p: Pena) {
  p.torre(41, 74, 18, 48);
  p.casa(18, 80, 18, 13);
  p.casa(64, 80, 18, 13);
  p.casa(6, 95, 20, 14);
  p.casa(30, 95, 18, 13);
  p.casa(52, 95, 18, 13);
  p.casa(74, 95, 20, 14);
}
/** Cidade murada, com o portão no meio. */
function cidadeMurada(p: Pena) {
  p.torre(30, 72, 12, 26);
  p.casa(46, 72, 18, 14);
  p.torre(68, 72, 11, 20);
  p.casa(18, 78, 14, 10);
  p.forma(
    [
      [8, 95],
      [8, 78],
      [92, 78],
      [92, 95],
    ],
    p.t.parede,
    2.6,
  );
  p.torre(3, 96, 13, 26, false);
  p.torre(84, 96, 13, 26, false);
  porta(p, 50, 95, 7);
}
/** Capital sobre um morro, com torres em degraus. */
function capitalAlta(p: Pena) {
  p.forma(
    [
      [2, 96],
      [22, 70],
      [38, 58],
      [64, 58],
      [80, 72],
      [98, 96],
    ],
    p.t.sombra,
    2.6,
  );
  p.torre(43, 60, 15, 38);
  p.torre(30, 66, 11, 24);
  p.torre(61, 66, 11, 26);
  p.torre(16, 82, 12, 20, false);
  p.torre(74, 82, 12, 20, false);
  p.casa(34, 88, 14, 10);
  p.casa(53, 88, 14, 10);
}
function vilaEmFila(p: Pena) {
  p.casa(4, 90, 26, 16);
  p.casa(36, 84, 26, 17);
  p.casa(68, 90, 26, 16);
}
function torreAlta(p: Pena, v: number) {
  p.forma(
    [
      [34, 96],
      [39, 40],
      [61, 40],
      [66, 96],
    ],
    p.t.parede,
    3,
  );
  p.forma(
    [
      [54, 96],
      [54, 40],
      [61, 40],
      [66, 96],
    ],
    p.t.sombra,
  );
  p.forma(
    [
      [34, 96],
      [39, 40],
      [61, 40],
      [66, 96],
    ],
    undefined,
    3,
  );
  if (v) p.torre(34, 42, 32, 9, false);
  else
    p.forma(
      [
        [33, 40],
        [50, 6],
        [67, 40],
      ],
      p.t.telha,
      3,
    );
  porta(p, 48, 96, 6);
  p.risco(
    [
      [48, 54],
      [48, 63],
    ],
    4,
  );
}
function templo({ forma, t }: Pena) {
  forma(
    [
      [6, 96],
      [6, 88],
      [94, 88],
      [94, 96],
    ],
    t.parede,
    2.6,
  );
  for (const x of [14, 32, 50, 68])
    forma(
      [
        [x + 2, 88],
        [x + 2, 54],
        [x + 13, 54],
        [x + 13, 88],
      ],
      t.parede,
      2.4,
    );
  forma(
    [
      [6, 54],
      [50, 26],
      [94, 54],
    ],
    t.telha,
    3,
  );
}
function acampamento({ forma, risco, t }: Pena) {
  for (const [x, y, w] of [
    [50, 74, 21],
    [24, 94, 23],
    [74, 95, 22],
  ]) {
    forma(
      [
        [x - w, y],
        [x, y - w * 1.45],
        [x + w, y],
      ],
      t.telha,
      2.8,
    );
    forma(
      [
        [x - w * 0.28, y],
        [x, y - w * 0.85],
        [x + w * 0.28, y],
      ],
      t.tinta,
    );
    risco(
      [
        [x, y - w * 1.45],
        [x + 3, y - w * 1.75],
      ],
      2.4,
    );
  }
}
function fumaca(c: CanvasRenderingContext2D, cor: string) {
  c.save();
  c.fillStyle = cor;
  c.globalAlpha = 0.65;
  for (const [x, y, r] of [
    [52, 24, 9],
    [60, 14, 11],
    [72, 8, 8],
  ]) {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  c.restore();
}
function vulcao({ c, t, forma, risco, j }: Pena, v: number) {
  if (v) fumaca(c, t.sombra);
  const corpo = [
    [2, 96],
    [20, 68 + j(3)],
    [38, 34],
    [47, 39],
    [56, 34],
    [63, 38],
    [80, 70 + j(3)],
    [98, 96],
  ];
  forma(corpo, t.cor ? '#6a5650' : t.luz);
  forma(
    [
      [56, 34],
      [63, 38],
      [80, 70],
      [98, 96],
      [60, 96],
      [64, 66],
    ],
    t.cor ? '#43332f' : t.sombra,
  );
  const lava = t.cor ? '#ea5a1f' : t.tinta;
  for (const [x, y, d] of [
    [44, 66, -8],
    [52, 82, 3],
    [58, 60, 7],
  ]) {
    c.strokeStyle = lava;
    risco(
      [
        [48 + d * 0.4, 39],
        [47 + d, 52],
        [x, y],
      ],
      4,
    );
  }
  forma(
    [
      [38, 34],
      [47, 39],
      [56, 34],
      [63, 38],
      [52, 44],
    ],
    lava,
  );
  c.strokeStyle = t.tinta;
  risco(corpo, 3);
}
function galho({ risco, j }: Pena) {
  risco(
    [
      [50, 97],
      [50 + j(3), 66],
      [48 + j(5), 34],
    ],
    6,
  );
  for (const [y, d, h] of [
    [70, 24, 20],
    [60, -26, 22],
    [46, 16, 20],
    [42, -12, 18],
  ])
    risco(
      [
        [49, y],
        [49 + d * 0.6 + j(3), y - h * 0.5],
        [49 + d + j(4), y - h],
      ],
      4,
    );
}
const mistura = (a: number, b: number, k: number) => a + (b - a) * k;
/** Um lugar entre dois contornos, a `k` pontos do alto. */
const entre = (a: number[][], b: number[][], k: number, z: number) => {
  const q = Math.floor(k),
    em = (l: number[][], c: number) => mistura(l[q][c], l[q + 1][c], k - q);
  return [0, 1].map((c) => mistura(em(a, c), em(b, c), z));
};
/** Riscos de rocha nas duas faces de uma montanha grande. */
export function encosta(
  risco: Pena['risco'],
  ac: () => number,
  crista: number[][],
  sombra: number[][],
  luz: number[][],
) {
  for (let i = 0; i < 46; i++) {
    const escuro = i % 3 > 0,
      [x, y] = entre(crista, escuro ? sombra : luz, 0.4 + ac() * 5, 0.1 + ac() * 0.75),
      c = Math.min(4 + ac() * 9, 95 - y);
    if (c < 1) continue;
    const fim = [x + (escuro ? 0.55 : -0.4) * c, y + c];
    risco([[x, y], fim], escuro ? 1.3 : 0.9);
  }
}
/** Desenha o que mora aqui. Falso: o desenho é o de sempre, em simbolos.ts. */
export function variar(nome: string, v: number, p: Pena): boolean {
  const desenhos: Partial<Record<string, () => void>> = {
    capital1: () => {
      capitalAlta(p);
    },
    cidade1: () => {
      cidadeDaTorre(p);
    },
    cidade2: () => {
      cidadeMurada(p);
    },
    vila1: () => {
      vilaEmFila(p);
    },
    torre: () => {
      torreAlta(p, v);
    },
    templo: () => {
      templo(p);
    },
    acampamento: () => {
      acampamento(p);
    },
    vulcao: () => {
      vulcao(p, v);
    },
    galho: () => {
      galho(p);
    },
  };
  const d = desenhos[nome + String(v)] ?? desenhos[nome];
  d?.();
  return !!d;
}
