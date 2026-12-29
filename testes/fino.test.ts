import { expect, test } from 'vitest';
import lista from '../conjuntos/Realista/materiais.json';

const alturas = Object.keys(import.meta.glob('/conjuntos/Realista/materiais/*_altura.jpg')),
  tem = (id: string) => alturas.includes(`/conjuntos/Realista/materiais/${id}_altura.jpg`);
test('todo material com fundo tem mapa de altura, e o contrário', () => {
  for (const m of lista as { id: string; fundo?: number }[])
    expect([m.id, tem(m.id)]).toEqual([m.id, m.fundo !== undefined]);
});
test('as juntas têm entre 5 mm e 15 cm', () => {
  const fundos = (lista as { fundo?: number }[]).flatMap((m) => m.fundo ?? []);
  expect(fundos.length).toBeGreaterThan(8);
  for (const f of fundos) expect(f > 0.005 && f < 0.15).toBe(true);
});
