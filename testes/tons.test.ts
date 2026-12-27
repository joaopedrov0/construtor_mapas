import { expect, test } from 'vitest';
import { montarAndar } from '../src/geometria';
import {
  celulasRet,
  igual,
  limpo,
  mudarAresta,
  novoAndar,
  novoProjeto,
  pintar,
  portoes,
  arestasDe,
  validar,
  type Projeto,
} from '../src/modelo';
import { AGUAS, GRAMAS, tonsDe, MADEIRAS, PEDRAS, TELHAS } from '../src/pintura';

const O = { alturaParede: () => Infinity, luz: 1, telhado: true, corte: Infinity },
  V = '#4d6650';
const casa = (d: Partial<Projeto> = {}): Projeto => {
  const p = novoProjeto();
  p.ambientes = [{ id: 's', nome: 's', piso: 'realista/tabuas', parede: 'realista/castelo' }];
  p.andares = [pintar(novoAndar('0'), celulasRet({ x: 0, y: 0, w: 4, h: 4 }), 's')];
  return { ...p, ...d };
};
const chaves = (p: Projeto) =>
  [...montarAndar(p, 0, O)].filter(([, b]) => b.i.length).map(([k]) => k);
const media = (p: Projeto, k: string) => {
  const c = montarAndar(p, 0, O).get(k)!.c,
    r = [0, 0, 0];
  c.forEach((v, i) => {
    r[i % 3] += v;
  });
  return r.map((v) => v / (c.length / 3));
};

test('piso, parede e telhas levam a tonalidade no material, e sem ela nada muda', () => {
  const p = casa();
  expect(chaves(p).some((k) => k.includes('~'))).toBe(false);
  const q = casa({ tomTelhado: V });
  q.ambientes[0] = { ...q.ambientes[0], tomPiso: '#111111', tomParede: '#222222' };
  const k = chaves(q);
  expect(k).toEqual(
    expect.arrayContaining([
      'piso:realista/tabuas~#111111',
      'parede:realista/castelo~#222222',
      'telhado:realista/ardosia~' + V,
    ]),
  );
  expect(k).not.toContain('parede:realista/castelo');
});
test('cada lado da parede fica com o tom do seu cômodo', () => {
  const p = casa();
  p.ambientes = [
    { ...p.ambientes[0], tomParede: '#111111' },
    { ...p.ambientes[0], id: 't', tomParede: '#222222' },
  ];
  p.andares = [pintar(p.andares[0], celulasRet({ x: 4, y: 0, w: 4, h: 4 }), 't')];
  expect(chaves(p)).toEqual(
    expect.arrayContaining(['parede:realista/castelo~#111111', 'parede:realista/castelo~#222222']),
  );
});
test('porta pintada muda só a madeira e a moldura dela; a ferragem continua', () => {
  const p = casa();
  p.andares = [
    mudarAresta(
      mudarAresta(p.andares[0], 'h,1,0', 'porta', { madeira: '#2f4f86', pedra: V }),
      'h,3,0',
      'porta',
    ),
  ];
  const k = chaves(p);
  expect(k).toEqual(
    expect.arrayContaining([
      'obj:realista/madeira_obj',
      'obj:realista/madeira_obj~v#2f4f86',
      'obj:realista/cantaria',
      'obj:realista/cantaria~' + V,
      'obj:liso',
    ]),
  );
  const a = media(p, 'obj:realista/madeira_obj'),
    b = media(p, 'obj:realista/madeira_obj~v#2f4f86');
  expect(a[0]).toBeGreaterThan(a[2]);
  expect(b[2]).toBeGreaterThan(b[0]);
});
test('escada de pedra e de madeira', () => {
  const com = (madeira: boolean) => {
    const p = casa();
    p.andares = [
      {
        ...p.andares[0],
        escadas: [
          {
            id: 'e',
            pontos: [
              { x: 0.5, y: 3.5 },
              { x: 0.5, y: 0.5 },
            ],
            largura: 1,
            madeira,
            corrimao: true,
            cor: V,
            ate: 1,
          },
        ],
      },
    ];
    return chaves(p);
  };
  expect(com(false)).toContain('escada:realista/degrau~' + V);
  expect(com(true)).toContain('obj:realista/madeira_obj~v' + V);
});
test('mureta pintada também no estilo desenhado, sem tingir ferro', () => {
  const p = casa({ estilo: 'estilizado' });
  p.andares = [
    mudarAresta(
      mudarAresta(p.andares[0], 'h,1,0', 'baixa', { pedra: '#ff0000' }),
      'h,2,0',
      'baixa',
      { tipo: 'ferro', pedra: '#ff0000' },
    ),
  ];
  const c = montarAndar(p, 0, O).get('obj:liso~v#ff0000')!.c;
  let vermelho = 0,
    ferro = 0;
  for (let i = 0; i < c.length; i += 3)
    if (c[i] > 0.5 && c[i + 1] < 0.01) vermelho++;
    else if (c[i] < 0.1) ferro++;
  expect(vermelho).toBeGreaterThan(0);
  expect(ferro).toBeGreaterThan(0);
});
test('a tonalidade faz parte do modelo da porta', () => {
  expect(limpo({ madeira: V })).toEqual({ madeira: V });
  expect(igual({ madeira: V }, {})).toBe(false);
  const p = casa();
  let a = mudarAresta(p.andares[0], 'h,1,0', 'porta', { tipo: 'dupla' });
  a = mudarAresta(a, 'h,2,0', 'porta', { tipo: 'dupla' });
  expect(portoes(arestasDe(a)).size).toBe(1);
  a = mudarAresta(a, 'h,1,0', 'porta', { tipo: 'dupla', madeira: V });
  expect(portoes(arestasDe(a)).size).toBe(1);
  expect(a.modelos!['h,2,0'].madeira).toBe(V);
});
test('tons sugeridos combinam com o material, e o arquivo salvo guarda as cores', () => {
  expect(tonsDe('piso', 'realista/espinha')).toBe(MADEIRAS);
  expect(tonsDe('telhado', 'realista/ardosia')).toBe(TELHAS);
  expect(tonsDe('telhado', 'realista/madeira_telhado')).toBe(MADEIRAS);
  expect(tonsDe('parede', 'realista/castelo')).toBe(PEDRAS);
  expect(
    ['realista/grama', 'agua', 'realista/calcamento'].map((m) => tonsDe('terreno', m)),
  ).toEqual([GRAMAS, AGUAS, PEDRAS]);
  const p = casa({ tomTelhado: V });
  expect(validar(JSON.parse(JSON.stringify(p))).tomTelhado).toBe(V);
});
