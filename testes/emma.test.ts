import { expect, test } from 'vitest';
import { CATALOGO } from '../src/catalogo';
import { converter, materiais, misturados, REAIS } from '../src/estilos';
import { nivelEm, novoProjeto, validar } from '../src/modelo';
import { trechos } from '../src/paredes';
import '../src/pecas';
// os mapas ficam só no computador de quem os fez: sem eles, estes testes são pulados
const mapas = import.meta.glob<string>('../mapas/*.json', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
  antigo = mapas['../mapas/quarto-da-emma.json'],
  texto = mapas['../mapas/quarto-da-emma-completo.json'],
  temMapas = !!antigo && !!texto;
test('terreno vazio serve aos dois estilos', () => {
  const p = { ...novoProjeto(), terreno: 'vazio' };
  for (const e of ['realista', 'estilizado'] as const) {
    expect(materiais('terreno', e, false, '').map((m) => m[0])).toContain('vazio');
    const q = converter(p, e);
    expect(q.terreno).toBe('vazio');
    expect(misturados(q)).toBe(0);
  }
});
test.skipIf(!temMapas).each([
  ['primeira versão', antigo],
  ['completo', texto],
])('o mapa da Emma abre, e tudo que ele usa existe: %s', (_, t) => {
  const p = validar(JSON.parse(t)),
    an = p.andares[0];
  for (const o of an.objetos) expect(CATALOGO).toHaveProperty([o.tipo]);
  for (const a of p.ambientes)
    for (const m of [a.piso, a.parede]) expect(REAIS.has(m), m).toBe(true);
  expect(trechos(an).filter((t) => t.tipo === 'porta')).toHaveLength(3);
  expect(misturados(p)).toBe(0);
});
test.skipIf(!temMapas)('o corredor fica três degraus abaixo do aposento', () => {
  const an = validar(JSON.parse(texto)).andares[0];
  expect([nivelEm(an, 19.5, 22), nivelEm(an, 20.5, 22)]).toEqual([0.51, 0]);
});
