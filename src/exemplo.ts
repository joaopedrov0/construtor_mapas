import {
  escadaReta,
  SOL,
  celulasRet,
  circulo,
  novoAndar,
  novoId,
  pintar,
  mudarAresta,
  type Objeto,
  type Projeto,
} from './modelo';

const ob = (l: [string, number, number, number?, string?][]): Objeto[] =>
  l.map(([tipo, x, y, giro = 0, cor]) => ({
    id: novoId(),
    tipo,
    x,
    y,
    giro,
    escala: 1,
    ...(cor ? { cor } : {}),
  }));
/** Torre de três andares para abrir com algo na tela. */
export function torre(): Projeto {
  const salao = { id: novoId(), nome: 'Salão', piso: 'pedra' as const, parede: 'pedra' as const },
    cozinha = {
      id: novoId(),
      nome: 'Cozinha',
      piso: 'ladrilho' as const,
      parede: 'pedra' as const,
    };
  const biblio = {
      id: novoId(),
      nome: 'Biblioteca',
      piso: 'madeira' as const,
      parede: 'pedra' as const,
    },
    quarto = {
      id: novoId(),
      nome: 'Quarto da torre',
      piso: 'madeira' as const,
      parede: 'reboco' as const,
    },
    corredor = { id: novoId(), nome: 'Corredor', piso: 'pedra' as const, parede: 'pedra' as const },
    torreao = {
      id: novoId(),
      nome: 'Torreão',
      piso: 'marmore' as const,
      parede: 'pedra' as const,
      cobertura: { forma: 'cone' as const },
    };
  let t = novoAndar('Térreo', 4),
    p = novoAndar('1º andar', 3),
    s = novoAndar('2º andar', 3.5);
  t = pintar(
    t,
    [...celulasRet({ x: 0, y: 0, w: 8, h: 7 }), ...celulasRet({ x: 2, y: 7, w: 4, h: 1 })],
    salao.id,
  );
  t = pintar(t, celulasRet({ x: 8, y: 2, w: 4, h: 5 }), cozinha.id);
  for (const k of ['h,3,8', 'h,4,8', 'v,8,4']) t = mudarAresta(t, k, 'porta');
  for (const k of ['h,2,0', 'h,5,0', 'v,0,3', 'v,12,4', 'h,10,7']) t = mudarAresta(t, k, 'janela');
  t = {
    ...t,
    escadas: [escadaReta(novoId(), 1, 3, 0)],
    formas: [
      {
        id: novoId(),
        pontos: circulo({ x: 12, y: 2 }, 2),
        fechada: true,
        amb: torreao.id,
        aberturas: [
          { s: 4.7, tipo: 'porta' },
          { s: 11, tipo: 'janela' },
        ],
      },
    ],
    objetos: ob([
      ['lareira', 4, 0.3],
      ['tapete', 4.5, 3.5],
      ['mesa', 4.5, 3.5],
      ['cadeira', 4.05, 2.85],
      ['cadeira', 4.95, 2.85],
      ['cadeira', 4.05, 4.15, 180],
      ['cadeira', 4.95, 4.15, 180],
      ['refeicao', 4.05, 3.28],
      ['prato', 4.95, 3.28],
      ['refeicao', 4.1, 3.72],
      ['prato', 4.92, 3.74],
      ['taca', 4.25, 3.35],
      ['taca', 4.75, 3.3],
      ['taca', 4.3, 3.64],
      ['cesto', 4.5, 3.5],
      ['vela', 5.2, 3.5],
      ['coluna', 2.7, 1.6],
      ['coluna', 6.6, 1.6],
      ['coluna', 2.7, 5.6],
      ['coluna', 6.6, 5.6],
      ['bau', 0.42, 6.2, 270],
      ['vaso', 7.5, 0.5],
      ['vaso', 0.5, 0.5],
      ['estatua', 7.5, 6.4],
      ['forno', 9.1, 2.37],
      ['balcao', 10, 4.7],
      ['pao', 9.75, 4.7, 20],
      ['garrafa', 10.3, 4.6],
      ['caneca', 10.15, 4.82, 70],
      ['barril', 11.62, 6.6],
      ['barril', 11.1, 6.62],
      ['barril', 11.6, 6.08],
      ['caixote', 8.5, 6.5, 8],
      ['cesto', 8.5, 6.5],
      ['tapete_redondo', 12, 2],
      ['mesa_redonda', 12, 2],
      ['bola_cristal', 12, 2],
      ['livro', 12.25, 2.15, 30],
      ['candelabro', 13.2, 2.9],
      ['tocha', 7.8, 3, 90],
      ['tocha', 0.2, 5, 270],
      ['tocha', 1.2, 6.8, 180],
      ['tocha', 2.5, 8.2],
      ['tocha', 5.5, 8.2],
    ]),
  };
  p = pintar(p, celulasRet({ x: 0, y: 0, w: 8, h: 7 }), biblio.id);
  p = pintar(p, celulasRet({ x: 0, y: 0, w: 3, h: 7 }), corredor.id);
  p = mudarAresta(p, 'v,3,5', 'porta');
  for (const k of ['h,4,0', 'h,6,0', 'v,8,3', 'h,5,7', 'v,0,5']) p = mudarAresta(p, k, 'janela');
  p = {
    ...p,
    escadas: [escadaReta(novoId(), 1, 4, 2)],
    objetos: ob([
      ...[0.65, 1.65, 2.65, 3.65].map((y): [string, number, number, number] => [
        'estante',
        3.24,
        y,
        270,
      ]),
      ...[0.65, 1.65, 4.9, 5.9].map((y): [string, number, number, number] => [
        'estante',
        7.76,
        y,
        90,
      ]),
      ['tapete', 5.5, 4.7, 0, '#35567a'],
      ['escrivaninha', 5.5, 2],
      ['cadeira', 5.5, 1.62],
      ['livro_aberto', 5.5, 2],
      ['vela', 5.85, 1.92],
      ['livros', 5.15, 1.98, 12],
      ['sofa', 5.5, 6.55, 180, '#7b3f3a'],
      ['poltrona', 4.3, 4.7, 285],
      ['mesinha', 5.5, 4.7],
      ['taca', 5.42, 4.62],
      ['livro', 5.6, 4.76, 25],
      ['livros', 4.25, 3.4, 40],
      ['livro', 4.6, 3.55, 110, '#7a2f2f'],
      ['livro_aberto', 6.6, 3.5, 335],
      ['pergaminho', 6.9, 5.3, 50],
      ['vaso', 7.5, 6.6],
      ['candelabro', 7.35, 4],
      ['tocha', 0.2, 2.5, 270],
    ]),
  };
  s = pintar(s, celulasRet({ x: 0, y: 0, w: 5, h: 7 }), quarto.id);
  for (const k of ['h,2,0', 'v,5,3', 'v,0,2']) s = mudarAresta(s, k, 'janela');
  s = {
    ...s,
    objetos: ob([
      ['tapete', 2.6, 2.1, 0, '#6a5a34'],
      ['cama_casal', 2.6, 0.82],
      ['mesinha', 1.7, 0.33],
      ['vela', 1.7, 0.33],
      ['bau', 2.6, 1.85],
      ['armario', 0.32, 1.4, 270],
      ['escrivaninha', 4.62, 4.8, 90],
      ['cadeira', 4.2, 4.8, 270],
      ['pergaminho', 4.65, 4.7, 90],
      ['pocao', 4.65, 5.05],
      ['lampiao', 4.7, 4.42],
      ['almofada', 3.4, 2.5, 20],
      ['plantinha', 4.7, 0.35],
      ['coluna_madeira', 2.5, 4],
    ]),
  };
  const c = { pxPorQuadrado: 140, grade: false, sombraOcultos: true };
  return {
    versao: 1,
    nome: 'Torre de exemplo',
    terreno: 'grama',
    cobertura: { forma: 'quatro' },
    noTelhado: (
      [
        ['chamine', 4, 1],
        ['chamine', 9.5, 2.75],
        ['janela', 2.5, 6],
        ['janela', 4.4, 3.5],
      ] as const
    ).map(([tipo, x, y]) => ({ id: novoId(), tipo, x, y })),
    sol: { ...SOL },
    ambientes: [salao, cozinha, biblio, corredor, quarto, torreao],
    andares: [t, p, s],
    capturas: [
      { id: novoId(), nome: 'Torre por fora', andar: 'externo', x: -8, y: -8, w: 24, h: 20, ...c },
      { id: novoId(), nome: 'Térreo', andar: t.id, x: -1, y: -1, w: 16, h: 10, ...c },
      { id: novoId(), nome: 'Biblioteca', andar: p.id, x: 3, y: 0, w: 5, h: 7, ...c },
    ],
  };
}
