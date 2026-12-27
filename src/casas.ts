/** Divide o projeto nas casas separadas do mapa, cada uma no próprio nível do terreno. Dentro de uma parte, a altura 0 é o piso térreo dela. */
import { lerChave, vizinhos, type Andar, type Escada, type Projeto } from './modelo';
import { obras, vincular, type Obras } from './relevo';

/** Casa a que a escada pertence, pelos lugares por onde passa; -1 é o terreno. */
export function casaDaEscada(o: Obras, e: Escada): number {
  const ve = (x: number, y: number) => o.de.get(`${Math.floor(x)},${Math.floor(y)}`);
  for (const p of [...e.pontos].reverse()) {
    const n = ve(p.x, p.y);
    if (n !== undefined) return n;
  }
  for (const p of [...e.pontos].reverse())
    for (const [a, b] of [
      [0.6, 0],
      [-0.6, 0],
      [0, 0.6],
      [0, -0.6],
    ]) {
      const n = ve(p.x + a, p.y + b);
      if (n !== undefined) return n;
    }
  return -1;
}
const partes = new WeakMap<Andar, { o: Obras; m: Map<number, Andar> }>();
/** O andar só com o que é da casa `n`; -1 é o que fica solto no terreno. */
export function parte(an: Andar, n: number, o: Obras): Andar {
  let g = partes.get(an);
  if (g?.o !== o) partes.set(an, (g = { o, m: new Map() }));
  let r = g.m.get(n);
  if (r) return r;
  const casa = o.casas[n],
    de = (k: string) => o.de.get(k) ?? -1,
    em = (x: number, y: number) => de(`${Math.floor(x)},${Math.floor(y)}`);
  const meu = <T>(d: Record<string, T>, f: (k: string) => number) =>
    Object.fromEntries(Object.entries(d).filter(([k]) => f(k) === n)) as Record<string, T>;
  r = {
    ...an,
    casa: { de: an, y: casa?.y ?? 0, ...(casa ? {} : { fora: true }) },
    sustento: casa?.sustento,
    celulas: meu(an.celulas, de),
    arestas: meu(an.arestas, (k) => {
      const [t, x, y] = k.split(','),
        [a, b] = vizinhos(t as 'h' | 'v', +x, +y);
      return o.de.get(a) ?? de(b);
    }),
    formas: an.formas.filter(
      (f) =>
        (f.amb
          ? (o.formas.get(f.id) ?? -1)
          : em((f.pontos[0].x + f.pontos[1].x) / 2, (f.pontos[0].y + f.pontos[1].y) / 2)) === n,
    ),
    escadas: an.escadas.filter((e) => casaDaEscada(o, e) === n),
    objetos: an.objetos.filter((q) => em(q.x, q.y) === n),
  };
  g.m.set(n, r);
  return r;
}
export interface Parte {
  n: number;
  /** nível do piso térreo, em metros */ y: number;
  p: Projeto;
}
const feitas = new WeakMap<Projeto, { o: Obras; l: Parte[] }>();
/** As partes do projeto, ou nada quando o terreno é plano e tudo fica na mesma altura. */
export function casas(p: Projeto): Parte[] | null {
  vincular(p.andares);
  const o = obras(p.andares[0]);
  if (!o) return null;
  const ja = feitas.get(p);
  if (ja?.o === o) return ja.l;
  const l = [...o.casas.keys(), -1].map((n) => ({
    n,
    y: o.casas[n]?.y ?? 0,
    p: { ...p, andares: p.andares.map((a) => parte(a, n, o)) },
  }));
  feitas.set(p, { o, l });
  return l;
}
/** A parte que ocupa um ponto, em quadrados. */
export function parteEm(p: Projeto, x: number, y: number): Parte | undefined {
  const l = casas(p);
  if (!l) return undefined;
  const n = obras(p.andares[0])!.de.get(`${Math.floor(x)},${Math.floor(y)}`) ?? -1;
  return l.find((c) => c.n === n);
}
/** Troca o que fica embaixo de uma casa, ou de todas. */
export function mudarSustento(
  an: Andar,
  n: number | null,
  s: NonNullable<Andar['sustento']>,
): Andar {
  if (n === null) return { ...an, sustento: s === 'pedra' ? undefined : s, sustentos: undefined };
  const o = obras(an);
  if (!o?.casas[n]) return an;
  const m = { ...an.sustentos };
  for (const k in an.celulas) if (o.de.get(k) === n) m[k] = s;
  for (const f of an.formas) if (o.formas.get(f.id) === n) m[f.id] = s;
  return { ...an, sustentos: m };
}
/** Cômodos do térreo de uma casa, para dar nome a ela. */
export const ambientesDaCasa = (an: Andar, n: number, o: Obras) => [
  ...new Set([
    ...Object.entries(an.celulas)
      .filter(([k]) => o.de.get(k) === n)
      .sort(([a], [b]) => lerChave(a)[0] - lerChave(b)[0])
      .map(([, a]) => a),
    ...an.formas.filter((f) => f.amb && o.formas.get(f.id) === n).map((f) => f.amb!),
  ]),
];
