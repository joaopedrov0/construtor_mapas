/** Muralhas e cavernas: um traço vira formas livres comuns, então portas, luz e exportação funcionam nelas como em qualquer cômodo. Só dados. */
import { ehPonte, suave } from './caminhos';
import {
  ambienteEm,
  circulo,
  cruzado,
  dentro,
  novoAndar,
  novoId,
  type Abertura,
  type Ambiente,
  type Andar,
  type Caminho,
  type Forma,
  type Ponto,
  type Projeto,
} from './modelo';
import { lados } from './paredes';

export interface Muro {
  /** em quadrados */ largura: number;
  /** andares ocos embaixo do passeio */ andares: number;
  /** torres redondas nas pontas e nas curvas */ torres: boolean;
}
export interface Gruta {
  modo: 'salao' | 'tunel';
  /** do túnel, em quadrados */ largura: number;
  /** de 0 (lisa) a 1 */ rugas: number;
}
export const MURO: Muro = { largura: 2, andares: 1, torres: true },
  GRUTA: Gruta = { modo: 'salao', largura: 2, rugas: 0.5 };
const arred = (p: Ponto): Ponto => ({ x: +p.x.toFixed(4), y: +p.y.toFixed(4) });
const semRepetir = (p: Ponto[]) =>
  p.filter((q, i) => !i || Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) > 0.05);
/** O traço termina onde começou? */
export const fechou = (p: Ponto[]) =>
  p.length > 3 && Math.hypot(p[0].x - p[p.length - 1].x, p[0].y - p[p.length - 1].y) < 0.05;

// ---- muralhas
/** Um quadrilátero por lado do traço, com as quinas em meia-esquadria. Vazio se alguma curva é fechada demais para a largura. */
export function gomos(traco: Ponto[], largura: number): Ponto[][] {
  const volta = fechou(traco),
    v = semRepetir(traco);
  if (volta) v.pop();
  const n = v.length,
    w = largura / 2;
  if (n < 2) return [];
  const dir = (i: number) => {
      const a = v[i],
        b = v[(i + 1) % n],
        l = Math.hypot(b.x - a.x, b.y - a.y);
      return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
    },
    fim = volta ? n : n - 1,
    quinas: [Ponto, Ponto][] = [];
  for (let i = 0; i < n; i++) {
    const d0 = volta || i ? dir((i + n - 1) % n) : dir(0),
      d1 = volta || i < n - 1 ? dir(i) : d0,
      k = 1 + d0.x * d1.x + d0.y * d1.y;
    if (k < 0.28) return [];
    const mx = (-(d0.y + d1.y) / k) * w,
      my = ((d0.x + d1.x) / k) * w;
    quinas.push([
      arred({ x: v[i].x - mx, y: v[i].y - my }),
      arred({ x: v[i].x + mx, y: v[i].y + my }),
    ]);
  }
  const r: Ponto[][] = [];
  for (let i = 0; i < fim; i++) {
    const [a, b] = quinas[i],
      [c, e] = quinas[(i + 1) % n],
      d = dir(i),
      anda = (p: Ponto, q: Ponto) => (q.x - p.x) * d.x + (q.y - p.y) * d.y;
    if (anda(a, c) < 0.3 || anda(b, e) < 0.3) return [];
    r.push([a, c, e, b]);
  }
  return r;
}
/** Centros das torres: as pontas e as curvas de mais de uns 20 graus. */
export function cantos(traco: Ponto[]): Ponto[] {
  const volta = fechou(traco),
    v = semRepetir(traco);
  if (volta) v.pop();
  const n = v.length;
  return v.filter((p, i) => {
    if (!volta && (!i || i === n - 1)) return true;
    const a = v[(i + n - 1) % n],
      b = v[(i + 1) % n],
      ux = p.x - a.x,
      uy = p.y - a.y,
      vx = b.x - p.x,
      vy = b.y - p.y;
    return Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) > 0.35;
  });
}
/** Todas as formas da muralha, vistas de cima. */
export const planta = (traco: Ponto[], m: Muro): Ponto[][] => {
  const g = gomos(traco, m.largura);
  return g.length && m.torres
    ? [...g, ...cantos(traco).map((c) => circulo(c, m.largura / 2 + 0.8))]
    : g;
};
const doMuro = (p: Projeto) =>
  new Set(p.ambientes.filter((a) => a.muralha === a.id).map((a) => a.id));
/** Abre as muralhas do térreo onde caminhos e rios passam, e fecha onde deixaram de passar. O que foi aberto à mão não muda. */
export function abrirMuralhas(p: Projeto): Projeto {
  const muros = doMuro(p),
    an = p.andares[0];
  if (!muros.size) return p;
  const cs = (p.caminhos ?? [])
    .filter((c) => !ehPonte(c) && !c.redondo)
    .map((c) => ({ c, v: suave(c.pontos, c.reto) }));
  const formas = an.formas.map((f) => {
    if (!f.amb || !muros.has(f.amb)) return f;
    const fixas = f.aberturas.filter((o) => !o.auto),
      novas = vaosDosCaminhos(an, f, cs, fixas),
      l = [...fixas, ...novas];
    return l.length === f.aberturas.length &&
      l.every((o) => f.aberturas.some((q) => q.s === o.s && q.auto === o.auto))
      ? f
      : { ...f, aberturas: l };
  });
  return formas.every((f, i) => f === an.formas[i])
    ? p
    : { ...p, andares: [{ ...an, formas }, ...p.andares.slice(1)] };
}
function vaosDosCaminhos(
  an: Andar,
  f: Forma,
  cs: { c: Caminho; v: Ponto[] }[],
  fixas: Abertura[],
): Abertura[] {
  const ls = lados(f),
    T = ls.reduce((s, l) => s + l.l, 0),
    r: Abertura[] = [],
    livre = (s: number) =>
      [...fixas, ...r].every((o) => {
        const d = Math.abs(o.s - s);
        return Math.min(d, T - d) > 0.999;
      });
  for (const { c, v } of cs)
    for (const l of ls)
      for (let i = 1; i < v.length; i++) {
        const a = v[i - 1],
          b = v[i],
          ax = l.q.x - l.p.x,
          ay = l.q.y - l.p.y,
          bx = b.x - a.x,
          by = b.y - a.y,
          d = ax * by - ay * bx;
        if (Math.abs(d) < 1e-9) continue;
        const t = ((a.x - l.p.x) * by - (a.y - l.p.y) * bx) / d,
          u = ((a.x - l.p.x) * ay - (a.y - l.p.y) * ax) / d;
        if (t < 0 || t > 1 || u < 0 || u >= 1) continue;
        const nx = (-ay / l.l) * 0.02,
          ny = (ax / l.l) * 0.02,
          x = l.p.x + ax * t,
          y = l.p.y + ay * t;
        if (ambienteEm(an, x + nx, y + ny) === ambienteEm(an, x - nx, y - ny)) continue; // emenda de dentro
        const sen = Math.abs(d) / l.l / Math.hypot(bx, by),
          reta = f.pontos.length === 4,
          n = Math.max(
            1,
            Math.min(reta ? Math.floor(l.l) : 8, Math.ceil(c.largura / Math.max(0.35, sen) - 0.05)),
          );
        let s = l.s + t * l.l;
        if (reta) {
          if (l.l < 1) continue;
          s = Math.max(l.s + n / 2, Math.min(l.s + l.l - n / 2, s));
        }
        for (let k = 0; k < n; k++) {
          const q = +((((s + k - (n - 1) / 2) % T) + T) % T).toFixed(3);
          if (livre(q)) r.push({ s: q, tipo: 'aberto', auto: true });
        }
      }
  return r;
}
const mesma = (p: Projeto, i: number, ps: Ponto[][], serve: (a: Ambiente) => boolean) => {
  const ids = new Set(p.ambientes.filter(serve).map((a) => a.id));
  return p.andares[i].formas.find(
    (f) =>
      f.amb &&
      ids.has(f.amb) &&
      ps.some(
        (q) =>
          q.some((v) => dentro(f.pontos, v.x, v.y)) || f.pontos.some((v) => dentro(q, v.x, v.y)),
      ),
  )?.amb;
};
const forma = (pontos: Ponto[], amb: string): Forma => ({
  id: novoId(),
  pontos,
  fechada: true,
  amb,
  aberturas: [],
});
/** Ergue a muralha a partir do andar `i`: galerias ocas e, em cima, um passeio aberto com ameias. Encostada em outra, continua a mesma. Nulo se o traço não serve. */
export function erguer(
  p: Projeto,
  i: number,
  traco: Ponto[],
  m: Muro,
  mats: Pick<Ambiente, 'piso' | 'parede'>,
): { p: Projeto; amb: string } | null {
  const ps = planta(traco, m);
  if (!ps.length) return null;
  const ja = mesma(p, i, ps, (a) => a.muralha === a.id),
    id = ja ?? novoId(),
    ambientes = [...p.ambientes],
    andares = [...p.andares];
  let em = ambientes.find((a) => a.muralha === id && a.id !== id)?.id;
  if (!ja) {
    const n = doMuro(p).size;
    ambientes.push({ id, nome: n ? `Muralha ${n + 1}` : 'Muralha', ...mats, muralha: id });
  }
  if (!em) {
    em = novoId();
    ambientes.push({
      id: em,
      nome: 'Passeio da ' + ambientes.find((a) => a.id === id)!.nome.toLowerCase(),
      ...mats,
      muralha: id,
      aberto: true,
    });
  }
  for (let k = 0; k <= m.andares; k++) {
    const topo = k === m.andares,
      a = (andares[i + k] ??= novoAndar(`${i + k}º andar`, p.andares[i].altura));
    andares[i + k] = {
      ...a,
      formas: [
        ...a.formas,
        ...ps.map((q) => ({
          ...forma(q, topo ? em! : id),
          ...(topo ? { baixa: { tipo: 'ameia' as const } } : {}),
        })),
      ],
    };
  }
  return { p: abrirMuralhas({ ...p, ambientes, andares }), amb: id };
}
/** Tira a muralha inteira, de todos os andares. */
export function derrubar(p: Projeto, muralha: string): Projeto {
  const ids = new Set(p.ambientes.filter((a) => a.muralha === muralha).map((a) => a.id));
  return {
    ...p,
    ambientes: p.ambientes.filter((a) => !ids.has(a.id)),
    andares: p.andares.map((a) => ({
      ...a,
      formas: a.formas.filter((f) => !f.amb || !ids.has(f.amb)),
    })),
  };
}

// ---- cavernas
/** Ondulação que fecha a volta sem emenda. `t` em voltas, resultado entre -1 e 1. */
const onda = (t: number, k: number, s: number) =>
  Math.sin((t * k + s) * 2 * Math.PI) * 0.5 +
  Math.sin((t * (2 * k + 1) + s * 3.7) * 2 * Math.PI) * 0.32 +
  Math.sin((t * (5 * k + 2) + s * 7.3) * 2 * Math.PI) * 0.18;
/** Salão de contorno irregular dentro do retângulo. `s` (0 a 1) sorteia o desenho. */
export function salao(a: Ponto, b: Ponto, rugas: number, s: number): Ponto[] {
  const cx = (a.x + b.x) / 2,
    cy = (a.y + b.y) / 2,
    rx = Math.max(0.8, Math.abs(a.x - b.x) / 2),
    ry = Math.max(0.8, Math.abs(a.y - b.y) / 2),
    n = Math.max(14, Math.min(90, Math.round((Math.PI * (rx + ry)) / 0.8))),
    k = Math.max(2, Math.round((rx + ry) / 3));
  return Array.from({ length: n }, (_, i) => {
    const t = i / n,
      g = t * 2 * Math.PI,
      m = Math.min(rx, ry),
      f = 1 - rugas * 0.17 + onda(t, k, s) * rugas * (0.17 + 0.25 / Math.max(1, m));
    return arred({ x: cx + Math.cos(g) * rx * f, y: cy + Math.sin(g) * ry * f });
  });
}
/** Túnel de largura irregular em volta do traço. Se a curva dobra sobre si, vira um pedaço por trecho. */
export function tunel(traco: Ponto[], largura: number, rugas: number, s: number): Ponto[][] {
  const v = suave(semRepetir(traco));
  if (v.length < 2) return [];
  const faz = (l: Ponto[]) => {
    const p: Ponto[] = [l[0]];
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1],
        b = l[i],
        m = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 0.8));
      for (let k = 1; k <= m; k++)
        p.push({ x: a.x + ((b.x - a.x) * k) / m, y: a.y + ((b.y - a.y) * k) / m });
    }
    const passo: Ponto[] = [p[0]];
    for (const q of p.slice(1, -1))
      if (Math.hypot(q.x - passo.at(-1)!.x, q.y - passo.at(-1)!.y) > 0.6) passo.push(q);
    passo.push(p.at(-1)!);
    const n = passo.length,
      w = largura / 2,
      lado = (d: number) =>
        passo.map((q, i) => {
          const a = passo[Math.max(0, i - 1)],
            b = passo[Math.min(n - 1, i + 1)],
            l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
            r =
              d *
              w *
              (1 +
                rugas *
                  0.42 *
                  onda(i / Math.max(8, n), Math.max(2, Math.round(n / 7)), s + d * 0.23));
          return arred({ x: q.x - ((b.y - a.y) / l) * r, y: q.y + ((b.x - a.x) / l) * r });
        });
    const ponta = (i: number, j: number) => {
      const l = Math.hypot(passo[i].x - passo[j].x, passo[i].y - passo[j].y) || 1;
      return arred({
        x: passo[i].x + ((passo[i].x - passo[j].x) / l) * w * 0.55,
        y: passo[i].y + ((passo[i].y - passo[j].y) / l) * w * 0.55,
      });
    };
    return [...lado(-1), ponta(n - 1, n - 2), ...lado(1).reverse(), ponta(0, 1)];
  };
  const um = faz(v);
  if (!cruzado(um)) return [um];
  const u = semRepetir(traco);
  return u.slice(1).map((q, i) => faz([u[i], q]));
}
/** Escava no andar `i`. Junta com a caverna que tocar; `preferida` é o cômodo escolhido, se for uma caverna. */
export function escavar(
  p: Projeto,
  i: number,
  ps: Ponto[][],
  preferida: string | null,
  mats: Pick<Ambiente, 'piso' | 'parede' | 'tomPiso'>,
): { p: Projeto; amb: string } | null {
  if (!ps.length) return null;
  const ja =
      mesma(p, i, ps, (a) => !!a.caverna) ??
      p.ambientes.find((a) => a.id === preferida && a.caverna)?.id,
    id = ja ?? novoId(),
    n = p.ambientes.filter((a) => a.caverna).length;
  return {
    amb: id,
    p: {
      ...p,
      ambientes: ja
        ? p.ambientes
        : [
            ...p.ambientes,
            { id, nome: n ? `Caverna ${n + 1}` : 'Caverna', ...mats, caverna: true },
          ],
      andares: p.andares.map((a, j) =>
        j === i ? { ...a, formas: [...a.formas, ...ps.map((q) => forma(q, id))] } : a,
      ),
    },
  };
}
