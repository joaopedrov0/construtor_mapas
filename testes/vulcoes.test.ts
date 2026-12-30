import { describe, expect, it } from 'vitest';
import { erguerVulcao, forma, nomeVulcao } from '../src/mapa/fogo';
import { guardar, ler, N, Terreno, TUDO } from '../src/regiao/terreno';
import * as cidade from '../src/cidade/chao';
import { erguer } from '../src/cidade/casario';
import { gerar } from '../src/cidade/gerador';
import { receita } from '../src/cidade/ligacao';
import { recortar } from '../src/mundo/recorte';
import { novoMundo } from '../src/mundo/modelo';
import { Papel } from '../src/mundo/papel';
import { validar } from '../src/regiao/modelo';

const V = { x: 30, y: 30, raio: 0.1, altura: 2400, lava: true, base: 50, semente: 11 };
const maior = (l: ArrayLike<number>) => Array.from(l).reduce((a, b) => Math.max(a, b), 0);

describe('forma do vulcão', () => {
  it('tem cratera funda, borda alta e pé rente ao chão', () => {
    const borda = forma(0.14, 0, 3, false).h;
    expect(borda).toBeGreaterThan(forma(0, 0, 3, false).h + 0.1);
    expect(borda).toBeGreaterThan(forma(0.4, 0, 3, false).h + 0.2);
    expect(forma(0.98, 0, 3, false).h).toBeLessThan(0.02);
  });
  it('a lava enche a cratera e desce em rios; sem lava, nada arde', () => {
    expect(forma(0, 0, 3, true).lava).toBe(1);
    const volta = (lava: boolean) =>
      Array.from({ length: 400 }, (_, i) => {
        const a = (i / 400) * Math.PI * 2;
        return forma(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 3, lava).lava;
      });
    const quentes = volta(true).filter((v) => v > 0.5).length;
    expect(quentes).toBeGreaterThan(8);
    expect(quentes).toBeLessThan(160);
    expect(maior(volta(false))).toBe(0);
  });
  it('perto da borda do mapa, não escreve fora da grade', () => {
    const g = { n: 65, lado: 60, h: new Float32Array(65 * 65), fogo: new Uint8Array(65 * 65 * 2) };
    const a = erguerVulcao({ ...g, canais: 2 }, { ...V, x: 1, y: 59 });
    expect([a.x0, a.y1]).toEqual([0, 64]);
    expect(g.h.every(Number.isFinite)).toBe(true);
  });
  it('não repete nome enquanto houver outro', () => {
    const l: string[] = [];
    for (let i = 0; i < 8; i++) l.push(nomeVulcao(l));
    expect(new Set(l).size).toBe(8);
  });
});

describe('região', () => {
  it('ergue a montanha, queima em volta e desfaz sem deixar rastro', () => {
    const t = new Terreno(60);
    t.pintar({ op: 'deserto', raio: 8, altura: 0, forca: 1 }, 30, 30, 0);
    const antes = t.copia(),
      area = t.vulcao(V);
    expect(t.em(30.9, 30)).toBeGreaterThan(1500);
    expect(t.clima('lava', 30, 30)).toBeGreaterThan(0.9);
    expect(t.clima('vulcanica', 32, 30)).toBeGreaterThan(0.9);
    expect(t.clima('deserto', 32, 30)).toBeLessThan(0.1);
    t.repor(area, t.recorte(area, antes));
    expect(t.copia()).toEqual(antes);
  });
  it('terra vulcânica troca de lugar com os outros climas; mata fica por cima dela, mas não da lava', () => {
    const t = new Terreno(60),
      p = (op: 'deserto' | 'vulcanica' | 'lava' | 'floresta' | 'planicie' | 'lago') =>
        t.pintar({ op, raio: 8, altura: 0, forca: 1 }, 30, 30, 20);
    p('deserto');
    p('vulcanica');
    expect(t.clima('vulcanica', 30, 30)).toBeGreaterThan(0.9);
    expect(t.clima('deserto', 30, 30)).toBeLessThan(0.1);
    p('lava');
    expect(t.clima('lava', 30, 30)).toBeGreaterThan(0.9);
    p('floresta');
    expect(t.clima('lava', 30, 30)).toBeLessThan(0.1);
    expect(t.clima('vulcanica', 30, 30)).toBeGreaterThan(0.9);
    p('lago');
    expect(t.clima('vulcanica', 30, 30)).toBeLessThan(0.1);
    p('lava');
    expect(t.clima('lago', 30, 30)).toBeLessThan(0.1);
    p('planicie');
    expect(maior(t.c)).toBeLessThan(255);
    expect(t.clima('lava', 30, 30) + t.clima('vulcanica', 30, 30)).toBeLessThan(0.1);
  });
  it('vai e volta do arquivo; sem fogo, o arquivo é o de sempre', async () => {
    const t = new Terreno(60),
      puro = await guardar(t.copia()),
      { c: _, ...velha } = t.copia();
    expect(await guardar(velha)).toEqual(puro);
    t.vulcao(V);
    const lido = await ler(await guardar(t.copia()));
    expect(lido.c).toEqual(t.c);
    expect(lido.b).toEqual(t.b);
    // uma cópia de antes dos vulcões apaga o fogo que houver
    t.repor(TUDO, velha);
    expect(maior(t.c)).toBe(0);
    expect(maior((await ler(puro)).c ?? [])).toBe(0);
  });
});

describe('cidade', () => {
  const lado = 600,
    v = { ...V, x: 300, y: 300, raio: 0.25, altura: 90, base: 4 };
  it('tira bairros e matas do vulcão, e nenhuma casa nasce nele', () => {
    const g = gerar({ semente: 5, lado, agua: 'nenhuma', muralha: false });
    g.t.vulcao(v);
    expect(g.t.em(322, 300, g.t.h)).toBeGreaterThan(40);
    expect(g.t.bairro(330, 300)).toBe(0);
    g.c.marcos = [{ id: 'v', tipo: 'vulcao', x: 300, y: 300, nome: 'Brasa', tamanho: 1.5 }];
    g.t.cavar(g.c);
    const o = erguer(g.c, g.t);
    expect(o.casas.filter((c) => Math.hypot(c.x - 300, c.y - 300) < 110)).toHaveLength(0);
    expect(o.casas.length).toBeGreaterThan(20);
  });
  it('vai e volta do arquivo, abre os antigos e desfaz', async () => {
    const t = new cidade.Chao(lado),
      antes = t.copia(),
      puro = await cidade.guardar(antes),
      { v: _, ...velha } = antes;
    expect(await cidade.guardar(velha)).toEqual(puro);
    const area = t.vulcao(v),
      lido = await cidade.ler(await cidade.guardar(t.copia()));
    expect(lido.v).toEqual(t.v);
    expect(lido.l).toEqual(t.l);
    t.repor(area, t.recorte(area, antes));
    expect(t.copia()).toEqual(antes);
    t.vulcao(v);
    t.repor(cidade.TUDO, velha);
    expect(maior(t.v)).toBe(0);
  });
  it('bairro não entra na lava, e campo limpa tudo', () => {
    const t = new cidade.Chao(lado),
      p = (op: 'lava' | 'bairro' | 'campo') =>
        t.pintar({ op, raio: 80, forca: 1, bairro: 3 }, 300, 300, 0);
    p('lava');
    p('bairro');
    expect(t.bairro(300, 300)).toBe(0);
    p('campo');
    p('bairro');
    expect(t.lava(300, 300) + t.vulcanica(300, 300)).toBeLessThan(0.1);
    expect(t.bairro(300, 300)).toBe(3);
  });
});

it('do mundo à cidade: o pedaço vulcânico continua vulcânico', () => {
  const m = { ...novoMundo(), km: 20000 },
    p = new Papel();
  p.t.fill(255);
  p.pintar('vulcanica', 750, 500, 60, 1);
  m.marcos = [
    { id: 'v', tipo: 'vulcao', x: 765, y: 500, nome: '' },
    { id: 'c', tipo: 'cidade', x: 735, y: 510, nome: 'Brasa' },
  ];
  const { r, t } = recortar(m, p, { x: 750, y: 500 }, 1250, 'Cinza', (l) => l.pontos),
    fogo = r.marcos.find((k) => k.tipo === 'vulcao')!,
    casa = r.marcos.find((k) => k.tipo === 'cidade')!;
  expect(validar(r)).toEqual(r);
  expect(t.clima('vulcanica', casa.x, casa.y)).toBeGreaterThan(0.5);
  expect(t.clima('lava', fogo.x, fogo.y)).toBeGreaterThan(0.5);
  expect(t.em(fogo.x + 12, fogo.y)).toBeGreaterThan(1000);
  expect(t.c.length).toBe(N * N * 4);
  const de = receita(r, t, casa);
  expect(de.vulcanica).toBe(true);
  const g = gerar(de);
  expect(g.t.v.filter((q, i) => i % 2 === 0 && q > 128).length).toBeGreaterThan(N * N * 0.4);
});
