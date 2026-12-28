import type { Balde } from './geometria';
import { mesaRedonda, mesaReta } from './mesas';
import type { Medida } from './modelo';
/** Catálogo provisório de objetos, montados por código. Medidas em metros; a frente aponta para o sul (+z). */
/** `jardim`: fica do lado de fora e não bloqueia a visão. */
export type Grupo = 'movel' | 'pequeno' | 'estrutura' | 'jardim';
/** Ferramentas de desenho recebidas por cada objeto. Materiais: madeira, tecido, liso, pedra e fogo (brilha no escuro). */
export interface Pena {
  cx(
    m: string,
    cor: string,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
  ): void;
  torno(m: string, cor: string, x: number, z: number, perfil: [number, number][], n?: number): void;
  disco(
    m: string,
    cor: string,
    x: number,
    z: number,
    r: number,
    y0: number,
    y1: number,
    n?: number,
  ): void;
  /** face redonda no centro, virada para cima, com a textura reta */
  roda(m: string, cor: string, r: number, y: number, n: number): void;
  cor: string;
  alturaAndar: number;
  /** tamanho pedido, nas peças sob medida */ larg: number;
  prof: number;
}
export type Estilo = 'realista' | 'estilizado';
export interface Def {
  nome: string;
  /** plantas e pedras: cada uma nasce com giro e tamanho um pouco diferentes */ varia?: boolean;
  grupo: Grupo;
  larg: number;
  prof: number;
  alt: number;
  /** dá para escolher o tamanho: menor e maior comprimento e largura, em metros */ medidas?: [
    Medida,
    Medida,
  ];
  /** tampo redondo: a largura acompanha o comprimento */ redonda?: boolean;
  /** altura onde pequenos pousam */ apoio?: number;
  cor?: string;
  /** alcance da luz em quadrados */ luz?: number;
  semSombra?: boolean;
  /** só nas importadas: malhas prontas por material */ malhas?: Map<string, Balde>;
  conjunto?: string;
  /** sem estilo, combina com qualquer mapa */ estilo?: Estilo;
  /** peça simples que esta substitui */ papel?: string;
  ausente?: boolean;
  /** preso na parede ou no teto */ suspenso?: boolean;
  /** partes que dá para pintar em um modelo pronto */ pinta?:
    'madeira' | 'tecido' | 'ambos' | 'cor';
  /** cor da luz; "cor" usa a cor da peça */ corLuz?: string;
  montar(p: Pena): void;
}
const M = '#8a5a34',
  ME = '#5f3d24',
  MC = '#b98a58',
  FE = '#4a4c52',
  OURO = '#d3a440',
  PEDRA = '#a7a39a',
  PAPEL = '#e9dfc4',
  VERDE = '#4f7f3d',
  VERDE2 = '#6b9c4c';
const pes = (p: Pena, x: number, z: number, h: number, e = 0.07, c = ME) => {
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const a = i * (x - e),
        b = j * (z - e);
      p.cx('madeira', c, a - e, 0, b - e, a + e, h, b + e);
    }
};
const folhas = (p: Pena, n: number, r: number, y: number, t: number, s = 7) => {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      k = r * Math.sqrt((i + 0.5) / n),
      h = y + t * (1 - k / r) * 0.9;
    p.torno(
      'liso',
      i % 3 ? VERDE : VERDE2,
      k * Math.cos(a),
      k * Math.sin(a),
      [
        [0, h - t * 0.5],
        [t * 0.75, h],
        [0, h + t * 0.55],
      ],
      s,
    );
  }
};
const livros = (p: Pena, x0: number, x1: number, y: number, z0: number, z1: number, s: number) => {
  const c = ['#7a2f2f', '#2f4a7a', '#3d6b42', '#8a6a2c', '#5b3a6e', '#8d8472'];
  let x = x0,
    i = s;
  while (x < x1 - 0.05) {
    const l = 0.035 + ((i * 7) % 5) * 0.009,
      h = 0.2 + ((i * 5) % 4) * 0.025;
    if ((i * 3) % 11)
      p.cx('liso', c[i % 6], x, y, z0, Math.min(x + l, x1), y + h, z1 - (i % 3) * 0.02);
    x += l + 0.004;
    i++;
  }
};
const TRONCO = '#6b4a30',
  F1 = '#4f7f3d',
  F2 = '#6b9c4c',
  F3 = '#3d6b42';
/** Cores das folhas nas plantas montadas por código. */
export const FOLHAS = [F1, F2, F3];
const copa = (p: Pena, cor: string, x: number, y: number, z: number, r: number, m = 'copa') =>
  p.torno(
    m,
    cor,
    x,
    z,
    [
      [0, y - r * 0.8],
      [r * 0.7, y - r * 0.55],
      [r, y],
      [r * 0.72, y + r * 0.6],
      [0, y + r * 0.85],
    ],
    9,
  );
export const CATALOGO: Record<string, Def> = {
  // ---- jardim
  arvore: {
    nome: 'Árvore',
    grupo: 'jardim',
    larg: 4.4,
    prof: 4.4,
    alt: 5.4,
    varia: true,
    semSombra: true,
    montar: (p) => {
      p.torno(
        'liso',
        TRONCO,
        0,
        0,
        [
          [0.34, 0],
          [0.2, 0.4],
          [0.16, 2.4],
          [0, 2.6],
        ],
        9,
      );
      copa(p, F1, 0, 3.6, 0, 1.7);
      copa(p, F2, 1, 3.1, 0.5, 1.1);
      copa(p, F3, -0.9, 3.2, 0.7, 1.15);
      copa(p, F2, -0.2, 3.2, -1.05, 1.1);
      copa(p, F2, 0.1, 4.5, 0.1, 1.05);
    },
  },
  pinheiro: {
    nome: 'Pinheiro',
    grupo: 'jardim',
    larg: 3.2,
    prof: 3.2,
    alt: 6.2,
    varia: true,
    semSombra: true,
    montar: (p) => {
      p.torno(
        'liso',
        TRONCO,
        0,
        0,
        [
          [0.25, 0],
          [0.15, 1.2],
          [0, 1.3],
        ],
        8,
      );
      for (const [r, y, h, c] of [
        [1.6, 0.9, 2.1, F3],
        [1.25, 2.2, 1.9, F1],
        [0.9, 3.4, 1.6, F3],
        [0.55, 4.5, 1.7, F1],
      ] as [number, number, number, string][])
        p.torno(
          'copa',
          c,
          0,
          0,
          [
            [0, y + 0.15],
            [r, y],
            [0, y + h],
          ],
          10,
        );
    },
  },
  arbusto: {
    nome: 'Arbusto',
    grupo: 'jardim',
    larg: 1.44,
    prof: 1.44,
    alt: 0.95,
    varia: true,
    montar: (p) => {
      copa(p, F1, 0, 0.42, 0, 0.55, 'liso');
      copa(p, F2, 0.35, 0.3, 0.2, 0.36, 'liso');
      copa(p, F3, -0.35, 0.32, 0.1, 0.38, 'liso');
      copa(p, F2, 0.05, 0.3, -0.35, 0.36, 'liso');
    },
  },
  pedra: {
    nome: 'Pedra',
    grupo: 'jardim',
    larg: 1.3,
    prof: 1.1,
    alt: 0.75,
    varia: true,
    montar: (p) => {
      p.torno(
        'liso',
        '#8f8a80',
        0,
        0,
        [
          [0.55, 0],
          [0.6, 0.25],
          [0.36, 0.6],
          [0, 0.72],
        ],
        7,
      );
      p.torno(
        'liso',
        PEDRA,
        0.42,
        0.28,
        [
          [0.26, 0],
          [0.26, 0.15],
          [0, 0.34],
        ],
        6,
      );
    },
  },
  estalagmites: {
    nome: 'Rochas pontudas (estalagmites)',
    grupo: 'jardim',
    larg: 1.12,
    prof: 0.92,
    alt: 1.12,
    varia: true,
    montar: (p) => {
      for (const [x, z, r, h] of [
        [0, 0, 0.26, 1.1],
        [0.34, 0.14, 0.17, 0.62],
        [-0.3, 0.2, 0.14, 0.45],
      ])
        p.torno(
          'liso',
          h > 1 ? '#8f8a80' : PEDRA,
          x,
          z,
          [
            [r * 1.2, 0],
            [r * 0.7, h * 0.3],
            [r * 0.35, h * 0.65],
            [0, h],
          ],
          7,
        );
    },
  },
  estalagmite_grande: {
    nome: 'Rocha pontuda grande',
    grupo: 'jardim',
    larg: 1.62,
    prof: 1.32,
    alt: 2.32,
    varia: true,
    montar: (p) => {
      for (const [x, z, r, h] of [
        [0, 0, 0.42, 2.3],
        [0.5, 0.22, 0.24, 1.05],
        [-0.42, 0.3, 0.2, 0.8],
      ])
        p.torno(
          'liso',
          h > 2 ? '#8f8a80' : PEDRA,
          x,
          z,
          [
            [r * 1.2, 0],
            [r * 0.7, h * 0.3],
            [r * 0.35, h * 0.65],
            [0, h],
          ],
          8,
        );
    },
  },
  toco: {
    nome: 'Toco de árvore',
    grupo: 'jardim',
    larg: 0.8,
    prof: 0.8,
    alt: 0.45,
    varia: true,
    montar: (p) => {
      p.torno(
        'liso',
        TRONCO,
        0,
        0,
        [
          [0.4, 0],
          [0.29, 0.12],
          [0.27, 0.43],
        ],
        11,
      );
      p.disco('liso', '#c79b66', 0, 0, 0.27, 0.4, 0.45, 11);
    },
  },
  poco: {
    nome: 'Poço',
    grupo: 'jardim',
    larg: 2.02,
    prof: 2.02,
    alt: 2.4,
    montar: (p) => {
      p.torno(
        'liso',
        PEDRA,
        0,
        0,
        [
          [0.55, 0.3],
          [0.55, 0.8],
          [0.8, 0.8],
          [0.8, 0],
        ],
        16,
      );
      p.disco('liso', '#2d5f7d', 0, 0, 0.56, 0.3, 0.4, 16);
      for (const s of [-1, 1])
        p.cx('madeira', ME, s * 0.66 - 0.06, 0.8, -0.06, s * 0.66 + 0.06, 1.9, 0.06);
      p.cx('madeira', ME, -0.7, 1.4, -0.04, 0.7, 1.48, 0.04);
      p.torno(
        'liso',
        '#9a4a34',
        0,
        0,
        [
          [0, 1.85],
          [1, 1.8],
          [0, 2.4],
        ],
        4,
      );
    },
  },
  // ---- móveis
  mesa: {
    nome: 'Mesa',
    grupo: 'movel',
    larg: 2.6,
    prof: 1.2,
    alt: 0.78,
    apoio: 0.78,
    montar: (p) => {
      pes(p, 1.2, 0.5, 0.7);
      p.cx('madeira', M, -1.3, 0.7, -0.6, 1.3, 0.78, 0.6);
    },
  },
  mesa_redonda: {
    nome: 'Mesa redonda',
    grupo: 'movel',
    larg: 1.4,
    prof: 1.4,
    alt: 0.78,
    apoio: 0.78,
    montar: (p) => {
      p.disco('madeira', ME, 0, 0, 0.35, 0, 0.08, 12);
      p.disco('madeira', ME, 0, 0, 0.1, 0.08, 0.7, 10);
      p.disco('madeira', M, 0, 0, 0.7, 0.7, 0.78, 28);
    },
  },
  mesa_redonda_grande: {
    nome: 'Mesa redonda grande',
    grupo: 'movel',
    larg: 2.2,
    prof: 2.2,
    alt: 0.78,
    apoio: 0.78,
    montar: (p) => {
      p.disco('madeira', ME, 0, 0, 0.55, 0, 0.08, 16);
      p.disco('madeira', ME, 0, 0, 0.16, 0.08, 0.7, 12);
      p.disco('madeira', ME, 0, 0, 1.04, 0.66, 0.72, 32);
      p.disco('madeira', M, 0, 0, 1.1, 0.72, 0.78, 36);
    },
  },
  mesa_medida: {
    nome: 'Mesa sob medida',
    grupo: 'movel',
    larg: 2,
    prof: 1,
    alt: 0.78,
    apoio: 0.78,
    medidas: [
      [0.5, 12],
      [0.5, 6],
    ],
    montar: mesaReta,
  },
  mesa_redonda_medida: {
    nome: 'Mesa redonda sob medida',
    grupo: 'movel',
    larg: 1.8,
    prof: 1.8,
    alt: 0.78,
    apoio: 0.78,
    redonda: true,
    medidas: [
      [0.5, 8],
      [0.5, 8],
    ],
    montar: mesaRedonda,
  },
  mesinha: {
    nome: 'Mesa de apoio',
    grupo: 'movel',
    larg: 0.65,
    prof: 0.65,
    alt: 0.6,
    apoio: 0.6,
    montar: (p) => {
      pes(p, 0.3, 0.3, 0.55, 0.04);
      p.cx('madeira', MC, -0.325, 0.55, -0.325, 0.325, 0.6, 0.325);
    },
  },
  escrivaninha: {
    nome: 'Escrivaninha',
    grupo: 'movel',
    larg: 1.5,
    prof: 0.75,
    alt: 0.8,
    apoio: 0.8,
    montar: (p) => {
      p.cx('madeira', ME, -0.72, 0, -0.34, -0.32, 0.74, 0.34);
      p.cx('madeira', ME, 0.32, 0, -0.34, 0.72, 0.74, 0.34);
      p.cx('madeira', M, -0.75, 0.74, -0.375, 0.75, 0.8, 0.375);
      for (const s of [-0.52, 0.52])
        for (const y of [0.15, 0.4])
          p.cx('liso', OURO, s - 0.06, y + 0.1, 0.34, s + 0.06, y + 0.13, 0.365);
    },
  },
  cadeira: {
    nome: 'Cadeira',
    grupo: 'movel',
    larg: 0.5,
    prof: 0.52,
    alt: 0.98,
    apoio: 0.46,
    montar: (p) => {
      pes(p, 0.24, 0.24, 0.42, 0.025);
      p.cx('madeira', M, -0.25, 0.42, -0.25, 0.25, 0.46, 0.26);
      p.cx('madeira', ME, -0.25, 0.46, -0.26, 0.25, 0.98, -0.2);
    },
  },
  banco: {
    nome: 'Banco',
    grupo: 'movel',
    larg: 1.5,
    prof: 0.38,
    alt: 0.46,
    apoio: 0.46,
    montar: (p) => {
      p.cx('madeira', ME, -0.62, 0, -0.15, -0.52, 0.4, 0.15);
      p.cx('madeira', ME, 0.52, 0, -0.15, 0.62, 0.4, 0.15);
      p.cx('madeira', M, -0.75, 0.4, -0.19, 0.75, 0.46, 0.19);
    },
  },
  poltrona: {
    nome: 'Poltrona',
    grupo: 'movel',
    larg: 0.95,
    prof: 0.9,
    alt: 1,
    apoio: 0.46,
    cor: '#7b3f3a',
    montar: (p) => {
      p.cx('tecido', p.cor, -0.47, 0.08, -0.45, 0.47, 0.34, 0.43);
      p.cx('tecido', p.cor, -0.47, 0.34, -0.45, 0.47, 1, -0.22);
      for (const s of [-1, 1])
        p.cx('tecido', p.cor, s < 0 ? -0.475 : 0.3, 0.34, -0.24, s < 0 ? -0.3 : 0.475, 0.62, 0.43);
      p.cx('tecido', clara(p.cor), -0.29, 0.34, -0.21, 0.29, 0.46, 0.45);
    },
  },
  sofa: {
    nome: 'Sofá',
    grupo: 'movel',
    larg: 2.3,
    prof: 0.95,
    alt: 0.9,
    apoio: 0.46,
    cor: '#3f5b7b',
    montar: (p) => {
      p.cx('tecido', p.cor, -1.15, 0.08, -0.47, 1.15, 0.34, 0.45);
      p.cx('tecido', p.cor, -1.15, 0.34, -0.475, 1.15, 0.9, -0.22);
      for (const s of [-1, 1])
        p.cx('tecido', p.cor, s < 0 ? -1.15 : 0.96, 0.34, -0.24, s < 0 ? -0.96 : 1.15, 0.62, 0.45);
      for (const i of [0, 1, 2])
        p.cx(
          'tecido',
          clara(p.cor),
          -0.945 + i * 0.635,
          0.34,
          -0.21,
          -0.325 + i * 0.635,
          0.46,
          0.47,
        );
    },
  },
  cama: {
    nome: 'Cama de solteiro',
    grupo: 'movel',
    larg: 0.98,
    prof: 2.1,
    alt: 0.95,
    apoio: 0.55,
    cor: '#6a7f52',
    montar: (p) => cama(p, 0.49),
  },
  cama_casal: {
    nome: 'Cama de casal',
    grupo: 'movel',
    larg: 1.78,
    prof: 2.1,
    alt: 0.95,
    apoio: 0.55,
    cor: '#7a3348',
    montar: (p) => cama(p, 0.89),
  },
  estante: {
    nome: 'Estante de livros',
    grupo: 'movel',
    larg: 1.45,
    prof: 0.4,
    alt: 2.45,
    montar: (p) => {
      p.cx('madeira', ME, -0.725, 0, -0.2, -0.67, 2.2, 0.2);
      p.cx('madeira', ME, 0.67, 0, -0.2, 0.725, 2.2, 0.2);
      p.cx('madeira', ME, -0.67, 0, -0.2, 0.67, 2.2, -0.16);
      [0.05, 0.48, 0.91, 1.34, 1.77].forEach((y, i) => {
        p.cx('madeira', M, -0.67, y - 0.04, -0.16, 0.67, y, 0.19);
        livros(p, -0.65, 0.65, y, -0.15, 0.14, i * 13 + 3);
      });
      p.cx('madeira', M, -0.725, 2.12, -0.2, 0.725, 2.16, 0.2);
      livros(p, -0.6, 0.45, 2.16, -0.16, 0.13, 31);
    },
  },
  armario: {
    nome: 'Armário',
    grupo: 'movel',
    larg: 1.4,
    prof: 0.62,
    alt: 2,
    apoio: 2,
    montar: (p) => {
      p.cx('madeira', ME, -0.67, 0, -0.31, 0.67, 1.94, 0.28);
      p.cx('madeira', M, -0.7, 1.94, -0.31, 0.7, 2, 0.31);
      for (const s of [-1, 1]) {
        p.cx('madeira', M, s < 0 ? -0.63 : 0.02, 0.1, 0.28, s < 0 ? -0.02 : 0.63, 1.86, 0.3);
        p.cx('liso', OURO, s * 0.08 - 0.02, 0.95, 0.3, s * 0.08 + 0.02, 1.1, 0.33);
      }
    },
  },
  balcao: {
    nome: 'Balcão',
    grupo: 'movel',
    larg: 1.5,
    prof: 0.7,
    alt: 1,
    apoio: 1,
    montar: (p) => {
      p.cx('madeira', ME, -0.75, 0, -0.28, 0.75, 0.93, 0.28);
      p.cx('madeira', MC, -0.75, 0.93, -0.35, 0.75, 1, 0.35);
    },
  },
  bau: {
    nome: 'Baú',
    grupo: 'movel',
    larg: 0.95,
    prof: 0.58,
    alt: 0.6,
    apoio: 0.6,
    montar: (p) => {
      p.cx('madeira', M, -0.46, 0, -0.27, 0.46, 0.38, 0.27);
      p.cx('madeira', MC, -0.475, 0.38, -0.29, 0.475, 0.6, 0.29);
      for (const x of [-0.32, 0, 0.32])
        p.cx('liso', x ? FE : OURO, x - 0.04, x ? 0 : 0.28, -0.295, x + 0.04, x ? 0.61 : 0.46, 0.3);
    },
  },
  barril: {
    nome: 'Barril',
    grupo: 'movel',
    larg: 0.7,
    prof: 0.7,
    alt: 0.9,
    apoio: 0.87,
    montar: (p) => {
      p.torno(
        'madeira',
        M,
        0,
        0,
        [
          [0, 0],
          [0.27, 0],
          [0.34, 0.3],
          [0.34, 0.6],
          [0.27, 0.9],
          [0.24, 0.9],
          [0.24, 0.87],
          [0, 0.87],
        ],
        18,
      );
      for (const y of [0.18, 0.66])
        p.torno(
          'liso',
          FE,
          0,
          0,
          [
            [0.31, y],
            [0.345, y],
            [0.345, y + 0.06],
            [0.31, y + 0.06],
          ],
          18,
        );
    },
  },
  caixote: {
    nome: 'Caixote',
    grupo: 'movel',
    larg: 0.8,
    prof: 0.8,
    alt: 0.75,
    apoio: 0.75,
    montar: (p) => {
      p.cx('madeira', MC, -0.37, 0.02, -0.37, 0.37, 0.72, 0.37);
      for (const s of [-1, 1]) {
        p.cx('madeira', M, -0.4, 0.65, s * 0.34 - 0.06, 0.4, 0.75, s * 0.34 + 0.06);
        p.cx('madeira', M, s * 0.34 - 0.06, 0.65, -0.4, s * 0.34 + 0.06, 0.75, 0.4);
        p.cx('madeira', M, -0.4, 0, s * 0.34 - 0.06, 0.4, 0.1, s * 0.34 + 0.06);
      }
    },
  },
  lareira: {
    nome: 'Lareira',
    grupo: 'movel',
    larg: 1.6,
    prof: 0.6,
    alt: 1.35,
    apoio: 1.35,
    luz: 7,
    montar: (p) => {
      p.cx('liso', PEDRA, -0.75, 0, -0.3, -0.42, 1.2, 0.25);
      p.cx('liso', PEDRA, 0.42, 0, -0.3, 0.75, 1.2, 0.25);
      p.cx('liso', PEDRA, -0.42, 0.85, -0.3, 0.42, 1.2, 0.25);
      p.cx('liso', '#25201d', -0.42, 0, -0.3, 0.42, 0.85, -0.22);
      p.cx('liso', '#8b877e', -0.8, 1.2, -0.3, 0.8, 1.35, 0.3);
      p.cx('liso', '#6f6b64', -0.42, 0, -0.22, 0.42, 0.04, 0.3);
      for (const x of [-0.18, 0, 0.18]) {
        p.torno(
          'fogo',
          '#ff8a2a',
          x,
          0,
          [
            [0, 0.04],
            [0.12, 0.14],
            [0, 0.45 - Math.abs(x)],
          ],
          7,
        );
      }
    },
  },
  forno: {
    nome: 'Fogão a lenha',
    grupo: 'movel',
    larg: 1.3,
    prof: 0.8,
    alt: 0.9,
    apoio: 0.9,
    luz: 4,
    montar: (p) => {
      p.cx('liso', '#8f8a80', -0.65, 0, -0.4, 0.65, 0.82, 0.4);
      p.cx('liso', FE, -0.65, 0.82, -0.4, 0.65, 0.9, 0.4);
      for (const x of [-0.3, 0.3]) p.disco('liso', '#25262a', x, 0, 0.2, 0.9, 0.915, 18);
      p.cx('fogo', '#ff8a2a', -0.2, 0.2, 0.4, 0.2, 0.45, 0.41);
    },
  },
  altar: {
    nome: 'Altar',
    grupo: 'movel',
    larg: 1.5,
    prof: 0.8,
    alt: 1,
    apoio: 1,
    cor: '#7b2730',
    montar: (p) => {
      p.cx('liso', PEDRA, -0.65, 0, -0.32, 0.65, 0.88, 0.32);
      p.cx('liso', '#beb9ae', -0.75, 0.88, -0.4, 0.75, 0.985, 0.4);
      p.cx('tecido', p.cor, -0.22, 0.3, -0.405, 0.22, 1, 0.41);
    },
  },
  tapete: {
    nome: 'Tapete',
    grupo: 'movel',
    larg: 3,
    prof: 2.1,
    alt: 0.02,
    apoio: 0.02,
    cor: '#8a2f35',
    semSombra: true,
    montar: (p) => {
      p.cx('tecido', clara(p.cor, 1.7), -1.5, 0, -1.05, 1.5, 0.012, 1.05);
      p.cx('tecido', p.cor, -1.4, 0.012, -0.95, 1.4, 0.016, 0.95);
      p.cx('tecido', clara(p.cor, 1.5), -1.2, 0.016, -0.75, 1.2, 0.018, 0.75);
      p.cx('tecido', clara(p.cor, 0.8), -1.13, 0.018, -0.68, 1.13, 0.02, 0.68);
    },
  },
  tapete_redondo: {
    nome: 'Tapete redondo',
    grupo: 'movel',
    larg: 2.4,
    prof: 2.4,
    alt: 0.02,
    apoio: 0.02,
    cor: '#35567a',
    semSombra: true,
    montar: (p) => {
      p.disco('tecido', clara(p.cor, 1.7), 0, 0, 1.2, 0, 0.012, 40);
      p.disco('tecido', p.cor, 0, 0, 1.08, 0.012, 0.016, 40);
      p.disco('tecido', clara(p.cor, 1.5), 0, 0, 0.6, 0.016, 0.018, 32);
      p.disco('tecido', clara(p.cor, 0.8), 0, 0, 0.52, 0.018, 0.02, 32);
    },
  },
  vaso: {
    nome: 'Planta grande',
    grupo: 'movel',
    larg: 0.9,
    prof: 0.9,
    alt: 1.4,
    montar: (p) => {
      p.torno(
        'liso',
        '#a2603c',
        0,
        0,
        [
          [0, 0],
          [0.2, 0],
          [0.29, 0.42],
          [0.24, 0.42],
          [0.22, 0.37],
          [0, 0.37],
        ],
        14,
      );
      folhas(p, 17, 0.29, 0.9, 0.26);
    },
  },
  candelabro: {
    nome: 'Candelabro de pé',
    grupo: 'movel',
    larg: 0.5,
    prof: 0.5,
    alt: 1.7,
    luz: 6,
    montar: (p) => {
      p.disco('liso', FE, 0, 0, 0.2, 0, 0.05, 12);
      p.disco('liso', FE, 0, 0, 0.03, 0.05, 1.42, 8);
      p.disco('liso', FE, 0, 0, 0.22, 1.42, 1.45, 14);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2566,
          x = Math.cos(a) * 0.16,
          z = Math.sin(a) * 0.16;
        p.disco('liso', PAPEL, x, z, 0.035, 1.45, 1.6, 8);
        p.torno(
          'fogo',
          '#ffb43c',
          x,
          z,
          [
            [0, 1.6],
            [0.025, 1.64],
            [0, 1.72],
          ],
          6,
        );
      }
    },
  },
  tocha: {
    nome: 'Tocha de parede',
    grupo: 'movel',
    larg: 0.3,
    prof: 0.3,
    alt: 2,
    luz: 6,
    suspenso: true,
    semSombra: true,
    montar: (p) => {
      p.cx('liso', FE, -0.06, 1.35, -0.15, 0.06, 1.6, -0.11);
      p.cx('liso', FE, -0.02, 1.42, -0.12, 0.02, 1.46, 0.04);
      p.torno(
        'madeira',
        ME,
        0,
        0.03,
        [
          [0, 1.3],
          [0.025, 1.3],
          [0.045, 1.7],
          [0, 1.7],
        ],
        8,
      );
      p.torno(
        'liso',
        FE,
        0,
        0.03,
        [
          [0.05, 1.62],
          [0.075, 1.72],
          [0, 1.72],
        ],
        8,
      );
      p.torno(
        'fogo',
        '#ff8a2a',
        0,
        0.03,
        [
          [0, 1.7],
          [0.075, 1.78],
          [0, 1.98],
        ],
        8,
      );
      p.torno(
        'fogo',
        '#ffd27a',
        0,
        0.03,
        [
          [0.076, 1.78],
          [0.04, 1.85],
          [0, 1.99],
        ],
        6,
      );
    },
  },
  lustre: {
    nome: 'Lustre',
    grupo: 'movel',
    larg: 1.2,
    prof: 1.2,
    alt: 2.6,
    luz: 8,
    suspenso: true,
    semSombra: true,
    montar: (p) => {
      p.torno(
        'madeira',
        ME,
        0,
        0,
        [
          [0.5, 2.2],
          [0.56, 2.2],
          [0.56, 2.27],
          [0.5, 2.27],
          [0.5, 2.2],
        ],
        28,
      );
      for (const a of [0, 1])
        p.cx(
          'madeira',
          ME,
          a ? -0.5 : -0.025,
          2.21,
          a ? -0.025 : -0.5,
          a ? 0.5 : 0.025,
          2.25,
          a ? 0.025 : 0.5,
        );
      p.disco('liso', FE, 0, 0, 0.03, 2.25, 2.6, 8);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + 0.39,
          x = Math.cos(a) * 0.53,
          z = Math.sin(a) * 0.53;
        p.disco('liso', PAPEL, x, z, 0.03, 2.27, 2.38, 8);
        p.torno(
          'fogo',
          '#ffb43c',
          x,
          z,
          [
            [0, 2.38],
            [0.028, 2.42],
            [0, 2.5],
          ],
          6,
        );
      }
    },
  },
  fogueira: {
    nome: 'Fogueira',
    grupo: 'movel',
    larg: 1.1,
    prof: 1.1,
    alt: 0.75,
    luz: 9,
    corLuz: '#ff9d4a',
    montar: (p) => {
      for (let i = 0; i < 10; i++) {
        const a = i * 0.628;
        p.torno(
          'liso',
          i % 2 ? PEDRA : '#8b877e',
          Math.cos(a) * 0.44,
          Math.sin(a) * 0.44,
          [
            [0.1, 0],
            [0.09, 0.1],
            [0, 0.15],
          ],
          7,
        );
      }
      p.disco('liso', '#2a2320', 0, 0, 0.36, 0, 0.03, 18);
      p.cx('madeira', ME, -0.3, 0.03, -0.05, 0.3, 0.13, 0.05);
      p.cx('madeira', M, -0.05, 0.1, -0.3, 0.05, 0.2, 0.3);
      for (const [x, z, h] of [
        [0, 0, 0.7],
        [0.13, 0.06, 0.5],
        [-0.12, 0.08, 0.45],
        [0.02, -0.14, 0.5],
      ])
        p.torno(
          'fogo',
          h > 0.6 ? '#ffc24a' : '#ff8a2a',
          x,
          z,
          [
            [0, 0.08],
            [0.11, 0.2],
            [0, h],
          ],
          8,
        );
    },
  },
  estatua: {
    nome: 'Estátua',
    grupo: 'movel',
    larg: 0.9,
    prof: 0.9,
    alt: 2.3,
    montar: (p) => {
      p.cx('liso', '#8b877e', -0.42, 0, -0.42, 0.42, 0.5, 0.42);
      p.torno(
        'liso',
        '#c4c0b6',
        0,
        0,
        [
          [0, 0.5],
          [0.3, 0.5],
          [0.2, 1.1],
          [0.17, 1.45],
          [0.27, 1.75],
          [0.1, 1.88],
          [0.13, 2.02],
          [0.1, 2.2],
          [0, 2.26],
        ],
        14,
      );
    },
  },
  // ---- estrutura: vai até o teto e bloqueia a visão
  coluna: {
    nome: 'Coluna redonda',
    grupo: 'estrutura',
    larg: 0.7,
    prof: 0.7,
    alt: 0,
    montar: (p) => {
      const H = p.alturaAndar;
      p.disco('pedra', '#ffffff', 0, 0, 0.27, 0, H, 22);
      p.disco('pedra', '#d8d8d8', 0, 0, 0.35, 0, 0.22, 22);
      if (H > 1.5)
        p.torno(
          'pedra',
          '#d8d8d8',
          0,
          0,
          [
            [0.27, H - 0.4],
            [0.35, H - 0.2],
            [0.35, H],
            [0, H],
          ],
          22,
        );
    },
  },
  coluna_quadrada: {
    nome: 'Coluna quadrada',
    grupo: 'estrutura',
    larg: 0.7,
    prof: 0.7,
    alt: 0,
    montar: (p) => {
      const H = p.alturaAndar;
      p.cx('pedra', '#ffffff', -0.28, 0, -0.28, 0.28, H, 0.28);
      p.cx('pedra', '#d8d8d8', -0.35, 0, -0.35, 0.35, 0.22, 0.35);
      if (H > 1.5) p.cx('pedra', '#d8d8d8', -0.35, H - 0.22, -0.35, 0.35, H, 0.35);
    },
  },
  coluna_madeira: {
    nome: 'Pilar de madeira',
    grupo: 'estrutura',
    larg: 0.36,
    prof: 0.36,
    alt: 0,
    montar: (p) => {
      p.cx('madeira', M, -0.15, 0, -0.15, 0.15, p.alturaAndar, 0.15);
      p.cx('madeira', ME, -0.18, 0, -0.18, 0.18, 0.12, 0.18);
    },
  },
  // ---- pequenos
  prato: {
    nome: 'Prato',
    grupo: 'pequeno',
    larg: 0.32,
    prof: 0.32,
    alt: 0.04,
    montar: (p) => {
      p.torno(
        'liso',
        '#ece7db',
        0,
        0,
        [
          [0, 0],
          [0.09, 0],
          [0.16, 0.035],
          [0.145, 0.035],
          [0.09, 0.012],
          [0, 0.012],
        ],
        20,
      );
    },
  },
  refeicao: {
    nome: 'Prato servido',
    grupo: 'pequeno',
    larg: 0.32,
    prof: 0.32,
    alt: 0.1,
    montar: (p) => {
      CATALOGO.prato.montar(p);
      p.torno(
        'liso',
        '#a8652f',
        -0.02,
        0.01,
        [
          [0.085, 0.012],
          [0.075, 0.07],
          [0, 0.095],
        ],
        10,
      );
      p.torno(
        'liso',
        VERDE2,
        0.06,
        -0.05,
        [
          [0.035, 0.012],
          [0, 0.06],
        ],
        7,
      );
    },
  },
  taca: {
    nome: 'Taça',
    grupo: 'pequeno',
    larg: 0.13,
    prof: 0.13,
    alt: 0.22,
    montar: (p) => {
      p.torno(
        'liso',
        OURO,
        0,
        0,
        [
          [0, 0],
          [0.05, 0],
          [0.012, 0.02],
          [0.012, 0.1],
          [0.055, 0.14],
          [0.06, 0.22],
          [0.048, 0.22],
          [0.045, 0.19],
          [0, 0.19],
        ],
        14,
      );
      p.disco('liso', '#5e1420', 0, 0, 0.046, 0.19, 0.2, 14);
    },
  },
  caneca: {
    nome: 'Caneca',
    grupo: 'pequeno',
    larg: 0.2,
    prof: 0.15,
    alt: 0.16,
    montar: (p) => {
      p.disco('madeira', M, -0.02, 0, 0.07, 0, 0.15, 12);
      p.disco('liso', '#f1e6c8', -0.02, 0, 0.058, 0.15, 0.16, 12);
      p.cx('liso', FE, 0.05, 0.03, -0.012, 0.1, 0.12, 0.012);
    },
  },
  garrafa: {
    nome: 'Garrafa',
    grupo: 'pequeno',
    larg: 0.13,
    prof: 0.13,
    alt: 0.34,
    montar: (p) => {
      p.torno(
        'liso',
        '#2f5a3c',
        0,
        0,
        [
          [0, 0],
          [0.06, 0],
          [0.06, 0.19],
          [0.022, 0.25],
          [0.022, 0.31],
          [0, 0.31],
        ],
        12,
      );
      p.disco('liso', MC, 0, 0, 0.018, 0.31, 0.34, 8);
    },
  },
  pocao: {
    nome: 'Poção',
    grupo: 'pequeno',
    larg: 0.15,
    prof: 0.15,
    alt: 0.22,
    cor: '#b03fd0',
    montar: (p) => {
      p.torno(
        'liso',
        p.cor,
        0,
        0,
        [
          [0, 0],
          [0.045, 0],
          [0.075, 0.06],
          [0.06, 0.12],
          [0.022, 0.15],
          [0.022, 0.19],
          [0, 0.19],
        ],
        12,
      );
      p.disco('liso', MC, 0, 0, 0.025, 0.19, 0.22, 8);
    },
  },
  pao: {
    nome: 'Pão',
    grupo: 'pequeno',
    larg: 0.34,
    prof: 0.17,
    alt: 0.11,
    montar: (p) => {
      for (const [x, r] of [
        [-0.09, 0.075],
        [0, 0.085],
        [0.09, 0.075],
      ])
        p.torno(
          'liso',
          '#c08544',
          x,
          0,
          [
            [r, 0],
            [r * 0.9, 0.06],
            [0, 0.11],
          ],
          10,
        );
    },
  },
  vela: {
    nome: 'Vela',
    grupo: 'pequeno',
    larg: 0.15,
    prof: 0.15,
    alt: 0.26,
    luz: 3.5,
    montar: (p) => {
      p.disco('liso', OURO, 0, 0, 0.07, 0, 0.02, 12);
      p.disco('liso', PAPEL, 0, 0, 0.028, 0.02, 0.18, 10);
      p.torno(
        'fogo',
        '#ffb43c',
        0,
        0,
        [
          [0, 0.18],
          [0.018, 0.21],
          [0, 0.26],
        ],
        6,
      );
    },
  },
  lampiao: {
    nome: 'Lampião',
    grupo: 'pequeno',
    larg: 0.2,
    prof: 0.2,
    alt: 0.36,
    luz: 5,
    montar: (p) => {
      p.disco('liso', FE, 0, 0, 0.09, 0, 0.05, 12);
      p.disco('fogo', '#ffd27a', 0, 0, 0.06, 0.05, 0.22, 12);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.78;
        p.disco('liso', FE, Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.009, 0.05, 0.22, 6);
      }
      p.torno(
        'liso',
        FE,
        0,
        0,
        [
          [0.09, 0.22],
          [0.03, 0.3],
          [0.03, 0.35],
          [0, 0.35],
        ],
        12,
      );
    },
  },
  orbe: {
    nome: 'Luz mágica',
    grupo: 'pequeno',
    larg: 0.24,
    prof: 0.24,
    alt: 0.5,
    luz: 6,
    cor: '#cfe4ff',
    corLuz: 'cor',
    montar: (p) => {
      p.torno(
        'liso',
        OURO,
        0,
        0,
        [
          [0, 0],
          [0.09, 0],
          [0.05, 0.05],
          [0.02, 0.2],
          [0.06, 0.26],
          [0, 0.26],
        ],
        12,
      );
      p.torno(
        'fogo',
        p.cor,
        0,
        0,
        [
          [0, 0.26],
          [0.08, 0.3],
          [0.11, 0.38],
          [0.08, 0.46],
          [0, 0.5],
        ],
        16,
      );
    },
  },
  livro: {
    nome: 'Livro',
    grupo: 'pequeno',
    larg: 0.24,
    prof: 0.32,
    alt: 0.06,
    cor: '#2f4a7a',
    montar: (p) => {
      p.cx('liso', PAPEL, -0.105, 0.01, -0.15, 0.115, 0.05, 0.15);
      p.cx('liso', p.cor, -0.12, 0, -0.16, 0.12, 0.01, 0.16);
      p.cx('liso', p.cor, -0.12, 0.05, -0.16, 0.12, 0.06, 0.16);
      p.cx('liso', p.cor, -0.12, 0, -0.16, -0.105, 0.06, 0.16);
      p.cx('liso', OURO, -0.05, 0.06, -0.09, 0.06, 0.062, -0.05);
    },
  },
  livros: {
    nome: 'Pilha de livros',
    grupo: 'pequeno',
    larg: 0.3,
    prof: 0.34,
    alt: 0.2,
    montar: (p) => {
      let y = 0;
      [
        ['#7a2f2f', 0],
        ['#3d6b42', 0.03],
        ['#8a6a2c', -0.02],
        ['#2f4a7a', 0.02],
      ].forEach(([c, d], i) => {
        const x = d as number,
          l = 0.13 - i * 0.008;
        p.cx('liso', PAPEL, x - l + 0.01, y + 0.006, -0.15 + x, x + l - 0.006, y + 0.042, 0.15 + x);
        p.cx('liso', c as string, x - l, y, -0.16 + x, x + l, y + 0.008, 0.16 + x);
        p.cx('liso', c as string, x - l, y + 0.04, -0.16 + x, x + l, y + 0.048, 0.16 + x);
        y += 0.05;
      });
    },
  },
  livro_aberto: {
    nome: 'Livro aberto',
    grupo: 'pequeno',
    larg: 0.46,
    prof: 0.32,
    alt: 0.04,
    montar: (p) => {
      p.cx('liso', '#6b3b26', -0.23, 0, -0.16, 0.23, 0.012, 0.16);
      for (const s of [-1, 1]) {
        p.cx(
          'liso',
          PAPEL,
          s < 0 ? -0.215 : 0.006,
          0.012,
          -0.145,
          s < 0 ? -0.006 : 0.215,
          0.034,
          0.145,
        );
        for (let i = 0; i < 6; i++)
          p.cx(
            'liso',
            '#8d8268',
            s * 0.11 - 0.075,
            0.034,
            -0.11 + i * 0.036,
            s * 0.11 + (i % 3 ? 0.075 : 0.04),
            0.0345,
            -0.1 + i * 0.036,
          );
      }
    },
  },
  pergaminho: {
    nome: 'Pergaminho',
    grupo: 'pequeno',
    larg: 0.4,
    prof: 0.28,
    alt: 0.04,
    montar: (p) => {
      p.cx('liso', PAPEL, -0.17, 0, -0.13, 0.17, 0.006, 0.13);
      for (const s of [-1, 1])
        p.cx('liso', '#cbb98c', s * 0.18 - 0.018, 0, -0.14, s * 0.18 + 0.018, 0.035, 0.14);
      for (let i = 0; i < 5; i++)
        p.cx(
          'liso',
          '#7a6a4a',
          -0.12,
          0.006,
          -0.09 + i * 0.04,
          i % 2 ? 0.12 : 0.06,
          0.0065,
          -0.083 + i * 0.04,
        );
    },
  },
  plantinha: {
    nome: 'Planta pequena',
    grupo: 'pequeno',
    larg: 0.36,
    prof: 0.36,
    alt: 0.38,
    montar: (p) => {
      p.torno(
        'liso',
        '#a2603c',
        0,
        0,
        [
          [0, 0],
          [0.07, 0],
          [0.1, 0.13],
          [0.08, 0.13],
          [0, 0.115],
        ],
        12,
      );
      folhas(p, 11, 0.15, 0.22, 0.11, 6);
    },
  },
  flores: {
    nome: 'Vaso de flores',
    grupo: 'pequeno',
    larg: 0.3,
    prof: 0.3,
    alt: 0.42,
    cor: '#d2504f',
    montar: (p) => {
      p.torno(
        'liso',
        '#d9d4c6',
        0,
        0,
        [
          [0, 0],
          [0.05, 0],
          [0.085, 0.09],
          [0.04, 0.18],
          [0.055, 0.21],
          [0, 0.2],
        ],
        12,
      );
      folhas(p, 6, 0.09, 0.26, 0.07, 6);
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4,
          r = 0.035 * Math.sqrt(i * 2);
        p.torno(
          'liso',
          i % 3 ? p.cor : '#f0d879',
          r * Math.cos(a),
          r * Math.sin(a),
          [
            [0, 0.31],
            [0.036, 0.35],
            [0, 0.39],
          ],
          6,
        );
      }
    },
  },
  moedas: {
    nome: 'Moedas',
    grupo: 'pequeno',
    larg: 0.3,
    prof: 0.3,
    alt: 0.06,
    montar: (p) => {
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4,
          r = 0.032 * Math.sqrt(i);
        const h = 0.012 * (1 + (i < 5 ? 4 - (i % 4) : i % 2));
        p.disco('liso', i % 4 ? OURO : '#e8c566', r * Math.cos(a), r * Math.sin(a), 0.026, 0, h, 9);
      }
    },
  },
  adaga: {
    nome: 'Adaga',
    grupo: 'pequeno',
    larg: 0.42,
    prof: 0.12,
    alt: 0.03,
    montar: (p) => {
      p.cx('liso', '#c9ced6', -0.2, 0.005, -0.017, 0.07, 0.016, 0.017);
      p.cx('liso', OURO, 0.07, 0, -0.055, 0.09, 0.026, 0.055);
      p.cx('liso', '#4a2c1c', 0.09, 0, -0.015, 0.19, 0.026, 0.015);
      p.disco('liso', OURO, 0.195, 0, 0.02, 0, 0.028, 8);
    },
  },
  cranio: {
    nome: 'Crânio',
    grupo: 'pequeno',
    larg: 0.2,
    prof: 0.24,
    alt: 0.2,
    montar: (p) => {
      p.torno(
        'liso',
        '#e2dcc6',
        0,
        -0.02,
        [
          [0.05, 0.03],
          [0.09, 0.09],
          [0.085, 0.15],
          [0.04, 0.195],
          [0, 0.2],
        ],
        14,
      );
      p.cx('liso', '#d6cfb6', -0.045, 0, 0, 0.045, 0.08, 0.095);
      for (const s of [-1, 1])
        p.cx('liso', '#1d1a16', s * 0.035 - 0.02, 0.09, 0.05, s * 0.035 + 0.02, 0.13, 0.085);
    },
  },
  bola_cristal: {
    nome: 'Bola de cristal',
    grupo: 'pequeno',
    larg: 0.22,
    prof: 0.22,
    alt: 0.26,
    cor: '#8fb8ee',
    montar: (p) => {
      p.torno(
        'liso',
        OURO,
        0,
        0,
        [
          [0, 0],
          [0.09, 0],
          [0.06, 0.06],
          [0, 0.06],
        ],
        14,
      );
      p.torno(
        'liso',
        p.cor,
        0,
        0,
        [
          [0, 0.05],
          [0.07, 0.08],
          [0.1, 0.15],
          [0.07, 0.22],
          [0, 0.25],
        ],
        18,
      );
    },
  },
  cesto: {
    nome: 'Cesto de frutas',
    grupo: 'pequeno',
    larg: 0.36,
    prof: 0.36,
    alt: 0.18,
    montar: (p) => {
      p.torno(
        'madeira',
        MC,
        0,
        0,
        [
          [0, 0],
          [0.12, 0],
          [0.18, 0.1],
          [0.16, 0.1],
          [0, 0.06],
        ],
        16,
      );
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4,
          r = 0.042 * Math.sqrt(i * 1.4);
        p.torno(
          'liso',
          ['#b8322c', '#d9902f', '#8fa83a'][i % 3],
          r * Math.cos(a),
          r * Math.sin(a),
          [
            [0, 0.06],
            [0.045, 0.11],
            [0, 0.16 - r * 0.3],
          ],
          9,
        );
      }
    },
  },
  almofada: {
    nome: 'Almofada',
    grupo: 'pequeno',
    larg: 0.45,
    prof: 0.45,
    alt: 0.14,
    cor: '#c98a3a',
    montar: (p) => {
      p.cx('tecido', p.cor, -0.2, 0, -0.2, 0.2, 0.1, 0.2);
      p.cx('tecido', clara(p.cor, 1.2), -0.13, 0.1, -0.13, 0.13, 0.14, 0.13);
    },
  },
};
function clara(c: string, k = 1.28) {
  const n = parseInt(c.slice(1), 16);
  return (
    '#' +
    [n >> 16, (n >> 8) & 255, n & 255]
      .map((v) =>
        Math.min(255, Math.round(v * k))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
function cama(p: Pena, u: number) {
  p.cx('madeira', ME, -u, 0, -1.05, u, 0.3, 1.05);
  p.cx('madeira', M, -u, 0.3, -1.05, u, 0.95, -0.97);
  p.cx('tecido', '#ece6d8', -u + 0.05, 0.3, -0.97, u - 0.05, 0.5, 1);
  p.cx('tecido', p.cor, -u + 0.02, 0.32, -0.35, u - 0.02, 0.55, 1.03);
  p.cx('tecido', clara(p.cor, 1.35), -u + 0.02, 0.55, -0.35, u - 0.02, 0.565, -0.12);
  const n = u > 0.7 ? 2 : 1,
    l = n === 2 ? 0.37 : 0.33;
  for (let i = 0; i < n; i++) {
    const c = n === 2 ? (i ? 0.42 : -0.42) : 0;
    p.cx('tecido', '#ffffff', c - l, 0.5, -0.9, c + l, 0.62, -0.48);
  }
}
for (const d of Object.values(CATALOGO)) d.estilo = 'estilizado';
/** Tons claros de pedra, que no estilo realista viram pedra de verdade. */
const cinza = (c: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return Math.max(r, g, b) - Math.min(r, g, b) < 34 && r > 120 && r < 225;
};
/** Peças simples refeitas com texturas reais, para o que o conjunto realista não tem. Entram no catálogo com ele. */
export const CONSTRUIDAS: Record<string, Def> = Object.fromEntries(
  [
    'coluna',
    'coluna_quadrada',
    'coluna_madeira',
    'tapete',
    'tapete_redondo',
    'lareira',
    'forno',
    'altar',
    'mesa_medida',
    'mesa_redonda_medida',
    'balcao',
    'cama',
    'tocha',
    'almofada',
    'livro',
    'livros',
    'livro_aberto',
    'pergaminho',
    'moedas',
    'refeicao',
    'caneca',
    'pocao',
    'pao',
    'orbe',
    'flores',
    'cranio',
    'adaga',
    'bola_cristal',
    'candelabro',
  ].map((t) => [
    'real:' + t,
    {
      ...CATALOGO[t],
      estilo: 'realista' as const,
      conjunto: 'Construção',
      papel: t,
      ...(['lareira', 'forno', 'altar'].includes(t)
        ? {
            montar: (p: Pena) =>
              CATALOGO[t].montar({
                ...p,
                cx: (m, c, ...r) => (cinza(c) ? p.cx('pedra', '#e6e2dc', ...r) : p.cx(m, c, ...r)),
              }),
          }
        : {}),
      ...(t === 'tapete' ? { cor: '#5c2428' } : t === 'tapete_redondo' ? { cor: '#2b3a4d' } : {}),
    },
  ]),
);
