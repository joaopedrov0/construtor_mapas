/** Região de exemplo, pintada com os mesmos pincéis do editor. */
import { novaRegiao, type Regiao } from './modelo';
import { Terreno, type Operacao } from './terreno';
export function exemplo(): { r: Regiao; t: Terreno } {
  const t = new Terreno(60, 'mar'),
    p = (op: Operacao, raio: number, l: [number, number][], altura = 2600, forca = 1) => {
      const antes = t.h.slice();
      for (let i = 0; i < l.length; i++) {
        const [x, y] = l[i],
          [u, v] = l[i + 1] ?? l[i],
          n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / (raio * 0.45)));
        for (let k = 0; k < n; k++) {
          const X = x + ((u - x) * k) / n,
            Y = y + ((v - y) * k) / n;
          t.pintar({ op, raio, altura, forca }, X, Y, t.em(x, y), antes);
        }
      }
    };
  p('terra', 17, [
    [34, 12],
    [48, 20],
    [46, 44],
    [30, 46],
    [30, 26],
    [54, 52],
    [57, 6],
  ]);
  p('terra', 5, [
    [10, 47],
    [13, 50],
  ]);
  p('terra', 3, [[7, 20]]);
  p('mar', 4.5, [
    [15, 33],
    [22, 31],
  ]);
  p(
    'colinas',
    7,
    [
      [33, 14],
      [40, 24],
      [44, 34],
    ],
    2200,
  );
  p(
    'montanhas',
    7.5,
    [
      [38, 4],
      [46, 11],
      [52, 19],
      [56, 30],
    ],
    3500,
  );
  p(
    'montanhas',
    5,
    [
      [31, 5],
      [36, 9],
    ],
    2400,
  );
  p(
    'colinas',
    5,
    [
      [27, 48],
      [33, 53],
    ],
    2000,
  );
  p('montanhas', 2.6, [[10.5, 48]], 1900);
  p('floresta', 5, [
    [26, 15],
    [30, 20],
    [27, 25],
  ]);
  p('floresta', 4.5, [
    [36, 28],
    [42, 31],
  ]);
  p('floresta', 3, [
    [13, 50],
    [9, 45],
  ]);
  p('floresta', 3.5, [[29, 52]]);
  p('deserto', 8, [
    [52, 51],
    [45, 55],
  ]);
  p('estepe', 6, [
    [45, 43],
    [53, 40],
  ]);
  p('lavoura', 3.2, [
    [25, 37],
    [30, 38],
    [28, 41],
  ]);
  p('pantano', 3.4, [
    [36, 46],
    [38, 49],
  ]);
  {
    const h = t.em(39, 20.5);
    for (const [x, y] of [
      [38.2, 19.9],
      [39, 20.4],
      [39.8, 20.8],
      [40.4, 21.2],
    ])
      t.pintar({ op: 'lago', raio: 2.3, altura: 0, forca: 1 }, x, y, h);
  }
  const r = novaRegiao(60);
  r.nome = 'Costa da Bruma';
  r.grade.km = 5;
  r.linhas = [
    {
      id: 'rio',
      tipo: 'rio',
      largura: 0.6,
      nome: 'Rio Cinzento',
      pontos: [
        [45, 14],
        [42, 18],
        [40, 21],
        [36, 24],
        [33, 29],
        [29, 33],
        [25, 34],
        [20.5, 32.5],
      ],
    },
    {
      id: 'afl',
      tipo: 'rio',
      largura: 0.4,
      pontos: [
        [52, 27],
        [47, 31],
        [41, 34],
        [36, 34],
        [31, 31],
      ],
    },
    {
      id: 'real',
      tipo: 'estrada',
      largura: 0.26,
      nome: 'Estrada Real',
      pontos: [
        [24, 36],
        [30, 35.5],
        [36, 38],
        [43, 38],
        [50, 45],
      ],
    },
    {
      id: 'norte',
      tipo: 'estrada',
      largura: 0.26,
      pontos: [
        [24, 36],
        [27, 31],
        [25, 26],
        [24, 19],
        [27, 10],
      ],
    },
    {
      id: 'trilha',
      tipo: 'trilha',
      largura: 0.18,
      pontos: [
        [36, 38],
        [38, 33],
        [43, 26],
        [45.5, 21],
      ],
    },
    {
      id: 'rota',
      tipo: 'rota',
      largura: 0.18,
      pontos: [
        [20.5, 36],
        [16, 40],
        [14, 45.5],
      ],
    },
  ].map((l) => ({ ...l, pontos: l.pontos.map(([x, y]) => ({ x, y })) })) as Regiao['linhas'];
  r.marcos = (
    [
      ['capital', 24, 36.3, 'Porto Claro'],
      ['vila', 36, 38.6, 'Vau do Cervo'],
      ['cidade', 50, 45, 'Sal Dourado'],
      ['vila', 27, 10, 'Ponta do Norte'],
      ['castelo', 45.5, 20.6, 'Forte da Aurora'],
      ['torre', 38.4, 45, 'Torre do Brejo'],
      ['ruina', 55, 53, 'Ruínas do Sol'],
      ['farol', 14, 46.4, 'Farol das Cinzas'],
      ['mina', 33.5, 10, 'Mina do Ferro'],
      ['pedras', 28.5, 21, 'Círculo do Lobo'],
      ['area', 8, 30, 'Mar da Bruma'],
      ['area', 30, 17.4, 'Bosque Fundo'],
    ] as const
  ).map(([tipo, x, y, nome], i) => ({ id: 'm' + i, tipo, x, y, nome }));
  return { r, t };
}
