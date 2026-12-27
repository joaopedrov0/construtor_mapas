import { expect, test } from 'vitest';
import { CATALOGO, CONSTRUIDAS } from '../src/catalogo';
import { atualizar, FICHAS, SUPERADAS } from '../src/estilos';
import { novoAndar, novoProjeto } from '../src/modelo';
const com = (...os: { tipo: string; cor?: string }[]) => ({
  ...novoProjeto(),
  andares: [
    {
      ...novoAndar('t'),
      objetos: os.map((o, i) => ({ id: 'o' + i, x: i, y: 0, giro: 90, escala: 1.2, ...o })),
    },
  ],
});
test('peça antiga vira o modelo novo, no mesmo lugar', () => {
  const p = atualizar(com({ tipo: 'real:tapete' }, { tipo: 'real:cama' })),
    [a, b] = p.andares[0].objetos;
  expect(a).toEqual({
    id: 'o0',
    tipo: 'glb:Realista/tapete_vermelho.glb',
    x: 0,
    y: 0,
    giro: 90,
    escala: 1.2,
  });
  expect(b.tipo).toBe('glb:Realista/cama_solteiro.glb');
});
test('peça pintada, estilizada ou sem modelo melhor não muda', () => {
  const p = com(
    { tipo: 'real:tapete', cor: '#112233' },
    { tipo: 'tapete' },
    { tipo: 'real:lareira' },
  );
  expect(atualizar(p)).toBe(p);
});
test('cada papel tem um modelo só no conjunto realista, e ele existe', () => {
  const papeis = Object.values(FICHAS.Realista)
    .map((f) => (f as { papel?: string }).papel)
    .filter(Boolean) as string[];
  expect(new Set(papeis).size).toBe(papeis.length);
  for (const q of papeis) expect(CATALOGO).toHaveProperty(q);
  for (const t of [
    'tapete',
    'tapete_redondo',
    'forno',
    'cama',
    'livro',
    'livros',
    'livro_aberto',
    'pergaminho',
    'refeicao',
    'pao',
    'adaga',
    'almofada',
  ]) {
    expect(CONSTRUIDAS).toHaveProperty('real:' + t);
    expect(SUPERADAS.has('real:' + t), t).toBe(true);
  }
});
