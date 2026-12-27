import { expect, test } from 'vitest';
import {
  celulasRet,
  circulo,
  mudarAresta,
  novoAndar,
  novoProjeto,
  pintar,
  portoes,
  arestasDe,
  type Andar,
} from '../src/modelo';
import { abrirEm, abrirPontas, alinhar } from '../src/passagens';

const sala = (): Andar => pintar(novoAndar('0'), celulasRet({ x: 0, y: 0, w: 4, h: 4 }), 's');
test('abre a parede no ponto, em qualquer lado da casa', () => {
  expect(abrirEm(sala(), { x: 4, y: 1.5 }, 1.5, 'porta').arestas).toEqual({ 'v,4,1': 'porta' });
  expect(abrirEm(sala(), { x: 2.5, y: 0 }, 1, 'aberto').arestas).toEqual({ 'h,2,0': 'aberto' });
});
test('ponte larga abre portão ou vão largo', () => {
  const a = abrirEm(sala(), { x: 4, y: 2 }, 2, 'porta');
  expect(a.arestas).toEqual({ 'v,4,1': 'porta', 'v,4,2': 'porta' });
  expect(portoes(arestasDe(a)).size).toBe(1);
  expect(Object.keys(abrirEm(sala(), { x: 4, y: 2.5 }, 3, 'aberto').arestas).sort()).toEqual([
    'v,4,1',
    'v,4,2',
    'v,4,3',
  ]);
  expect([alinhar(2.2, 2), alinhar(2.2, 1.5), alinhar(2.9, 3)]).toEqual([2, 2.5, 2.5]);
});
test('respeita porta e vão que já existem; troca janela, e no parapeito abre um vão', () => {
  const com = (t: 'porta' | 'aberto' | 'janela' | 'baixa') =>
      mudarAresta(sala(), 'v,4,1', t, { tipo: t === 'baixa' ? 'madeira' : undefined }),
    p = { x: 4, y: 1.5 };
  for (const t of ['porta', 'aberto'] as const) {
    const a = com(t);
    expect(abrirEm(a, p, 1, 'aberto')).toBe(a);
    expect(abrirEm(a, p, 1, 'porta')).toBe(a);
  }
  expect(abrirEm(com('janela'), p, 1, 'porta').arestas['v,4,1']).toBe('porta');
  expect(abrirEm(com('baixa'), p, 1, 'porta').arestas['v,4,1']).toBe('aberto');
});
test('no meio do terreno ou dentro da sala, nada muda', () => {
  const a = sala();
  expect(abrirEm(a, { x: 9, y: 2.5 }, 2, 'porta')).toBe(a);
  expect(abrirEm(a, { x: 2, y: 2.5 }, 1, 'porta')).toBe(a);
});
test('torre redonda', () => {
  const a: Andar = {
      ...novoAndar('0'),
      formas: [
        { id: 'f', pontos: circulo({ x: 0, y: 0 }, 3), fechada: true, amb: 's', aberturas: [] },
      ],
    },
    b = abrirEm(a, { x: 3, y: 0 }, 1.5, 'porta');
  expect(b.formas[0].aberturas.map((o) => o.tipo)).toEqual(['porta']);
  expect(abrirEm(b, { x: 3, y: 0 }, 1.5, 'aberto')).toBe(b);
});
test('cada ponta abre no próprio andar, com o tom das portas', () => {
  const p = novoProjeto();
  p.andares = [0, 1].map((i) => ({
    ...pintar(sala(), celulasRet({ x: 10, y: 0, w: 4, h: 4 }), 's'),
    id: 'a' + i,
  }));
  const c = {
      id: 'p',
      mat: 'ponte_madeira',
      largura: 1.5,
      pontos: [
        { x: 4, y: 1.5 },
        { x: 10, y: 1.5 },
      ],
      ate: 'a1',
    },
    q = abrirPontas(p, c, 'porta', { madeira: '#111111' });
  expect(q.andares.map((a) => a.arestas)).toEqual([{ 'v,4,1': 'porta' }, { 'v,10,1': 'porta' }]);
  expect(q.andares[1].modelos!['v,10,1']).toEqual({ madeira: '#111111' });
  expect(abrirPontas(p, c, 'nada')).toBe(p);
});
