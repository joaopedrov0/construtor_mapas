/** Regras da mesa: onde dá para pisar, por onde se anda, o que se enxerga. Só contas, sem tela. Posições em quadrados. */
import { afastar, barreiras, daAgua, fontes, visivel } from '../luzes';
import { pontoNaPonte } from '../caminhos';
import { lance, vaos, type Lance } from '../escadas';
import {
  arestasDe,
  ambienteEm,
  chave,
  coberto,
  dentro,
  lerChave,
  limites,
  limpo,
  nivelEm,
  portoes,
  type Andar,
  type Modelo,
  type Ponto,
  type Projeto,
} from '../modelo';
import { bloqueia, def } from '../objetos';
import { lados, ponteiro, projeta, trechos, vazado } from '../paredes';
import { areaRelevo } from '../relevo';
import { contornoDe } from '../sombras';

// ---- portas
export interface Porta {
  p: Ponto;
  q: Ponto;
  aberta: boolean;
  grade: boolean;
  /** da malha */ chaves?: string[];
  /** de uma parede livre */ forma?: string;
  i?: number;
}
export function portasDe(an: Andar): Porta[] {
  const r: Porta[] = [],
    as = arestasDe(an).filter((a) => a.tipo === 'porta'),
    pares = portoes(as),
    segunda = new Set(pares.values());
  for (const a of as) {
    if (segunda.has(a)) continue;
    const b = pares.get(a) ?? a;
    r.push({
      p: { x: a.x, y: a.y },
      q: a.o === 'h' ? { x: b.x + 1, y: a.y } : { x: a.x, y: b.y + 1 },
      aberta: !!a.modelo?.aberta,
      grade: a.modelo?.tipo === 'grade',
      chaves: a === b ? [a.chave] : [a.chave, b.chave],
    });
  }
  for (const f of an.formas) {
    const ls = lados(f);
    f.aberturas.forEach((o, i) => {
      if (o.tipo === 'porta')
        r.push({
          p: ponteiro(ls, f.fechada, o.s - 0.5),
          q: ponteiro(ls, f.fechada, o.s + 0.5),
          aberta: !!o.modelo?.aberta,
          grade: o.modelo?.tipo === 'grade',
          forma: f.id,
          i,
        });
    });
  }
  return r;
}
export const portaEm = (an: Andar, m: Ponto, max = 0.4) =>
  portasDe(an)
    .map((k) => ({ k, d: projeta(k.p, k.q, m).d }))
    .filter((q) => q.d <= max)
    .sort((a, b) => a.d - b.d)[0]?.k;
export function abrirPorta(p: Projeto, i: number, k: Porta): Projeto {
  const vira = (m?: Modelo) => limpo({ ...m, aberta: !k.aberta }),
    an = p.andares[i];
  let n: Andar;
  if (k.chaves) {
    const modelos = { ...an.modelos };
    for (const c of k.chaves) {
      const m = vira(modelos[c]);
      if (m) modelos[c] = m;
      else delete modelos[c];
    }
    n = { ...an, modelos };
  } else
    n = {
      ...an,
      formas: an.formas.map((f) =>
        f.id !== k.forma
          ? f
          : {
              ...f,
              aberturas: f.aberturas.map((o, j) => {
                if (j !== k.i) return o;
                const { modelo, ...r } = o,
                  m = vira(modelo);
                return m ? { ...r, modelo: m } : r;
              }),
            },
      ),
    };
  return { ...p, andares: p.andares.map((a, j) => (j === i ? n : a)) };
}

// ---- onde se pisa
/** Uma escada como caminho: paradas de um quadrado em um quadrado, do pé ao topo. A ficha para nelas mesmo fora da grade. */
export interface Pista {
  andar: number;
  l: Lance;
  paradas: (Ponto & { h: number })[];
  /** parada mais perto de cada degrau */ de: number[];
  /** quadrados de onde se entra embaixo e em cima */ pe: Ponto[];
  topo: Ponto[];
  /** andar do topo */ para: number;
}
interface Chao {
  muros: Map<string, [Ponto, Ponto][]>;
  furos: Set<string>;
  altos: Ponto[][];
  /** quadrados tomados por degraus baixos */ tomados: Set<string>;
  /** contas já feitas, por ponto */ pisos: Map<string, boolean>;
  alturas: Map<string, { h: number; ponte: boolean }>;
}
export interface Passo extends Ponto {
  andar: number;
  /** em uma escada: altura do degrau acima do piso do andar */ alto?: number;
}
interface No extends Passo {
  k: string;
  pista?: Pista;
  n?: number;
}
const centro = (p: Ponto): Ponto => ({ x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5 }),
  meio = (ps: Ponto[]): Ponto => ({
    x: ps.reduce((s, p) => s + p.x, 0) / ps.length,
    y: ps.reduce((s, p) => s + p.y, 0) / ps.length,
  }),
  celula = (p: Ponto) => chave(Math.floor(p.x), Math.floor(p.y));
const chaos = new WeakMap<Projeto, Map<number, Chao>>(),
  pistasDe = new WeakMap<Projeto, Pista[]>();
function chaoDe(p: Projeto, i: number): Chao {
  let m = chaos.get(p);
  if (!m) chaos.set(p, (m = new Map()));
  const ja = m.get(i);
  if (ja) return ja;
  const an = p.andares[i],
    muros: Chao['muros'] = new Map(),
    tomados = new Set<string>();
  for (const t of trechos(an)) {
    if (t.tipo === 'porta' && t.modelo?.aberta) continue;
    for (let y = Math.floor(Math.min(t.p.y, t.q.y) - 0.01); y <= Math.max(t.p.y, t.q.y) + 0.01; y++)
      for (
        let x = Math.floor(Math.min(t.p.x, t.q.x) - 0.01);
        x <= Math.max(t.p.x, t.q.x) + 0.01;
        x++
      ) {
        const k = chave(x, y),
          l = muros.get(k);
        if (l) l.push([t.p, t.q]);
        else muros.set(k, [[t.p, t.q]]);
      }
  }
  // embaixo de uma escada alta e aberta dá para passar; onde ela é baixa, não
  for (const e of an.escadas) {
    const l = lance(e, an),
      b = l.degraus.filter((d) => e.fechada || d.de - l.base < 1.9).map((d) => d.pol),
      v = b.flat();
    if (!v.length) continue;
    for (
      let y = Math.floor(Math.min(...v.map((q) => q.y)));
      y < Math.max(...v.map((q) => q.y));
      y++
    )
      for (
        let x = Math.floor(Math.min(...v.map((q) => q.x)));
        x < Math.max(...v.map((q) => q.x));
        x++
      ) {
        let n = 0;
        for (let j = 0; j < 25; j++)
          if (b.some((q) => dentro(q, x + 0.1 + (j % 5) * 0.2, y + 0.1 + Math.floor(j / 5) * 0.2)))
            n++;
        if (n > 8) tomados.add(chave(x, y));
      }
  }
  const c: Chao = {
    muros,
    tomados,
    pisos: new Map(),
    alturas: new Map(),
    furos: i ? vaos(p, i).cel : new Set(),
    altos: an.objetos.filter((o) => def(o) && bloqueia(o)).map(contornoDe),
  };
  m.set(i, c);
  return c;
}
const cruza = (a: Ponto, b: Ponto, p: Ponto, q: Ponto) => {
  const v = (o: Ponto, s: Ponto, t: Ponto) => (s.x - o.x) * (t.y - o.y) - (s.y - o.y) * (t.x - o.x),
    d1 = v(p, q, a),
    d2 = v(p, q, b),
    d3 = v(a, b, p),
    d4 = v(a, b, q);
  return d1 * d2 <= 1e-9 && d3 * d4 <= 1e-9 && Math.abs(d1) + Math.abs(d2) > 1e-9;
};
/** Há parede, janela ou porta fechada entre os dois pontos vizinhos? */
const murado = (c: Chao, a: Ponto, b: Ponto) => {
  for (let y = Math.floor(Math.min(a.y, b.y)); y <= Math.max(a.y, b.y); y++)
    for (let x = Math.floor(Math.min(a.x, b.x)); x <= Math.max(a.x, b.x); x++)
      if (c.muros.get(chave(x, y))?.some(([p, q]) => cruza(a, b, p, q))) return true;
  return false;
};
/** Dá para ficar em pé no chão ali? No térreo, todo o terreno serve. */
export function pisa(p: Projeto, i: number, x: number, y: number): boolean {
  const c = chaoDe(p, i),
    k = x + ',' + y;
  let v = c.pisos.get(k);
  if (v === undefined) c.pisos.set(k, (v = firme(p, i, x, y, c)));
  return v;
}
function firme(p: Projeto, i: number, x: number, y: number, c: Chao) {
  const an = p.andares[i],
    k = chave(Math.floor(x), Math.floor(y));
  if (c.altos.some((q) => dentro(q, x, y))) return false;
  const ponte = pontoNaPonte(p.caminhos, an, x, y) !== undefined;
  if (c.tomados.has(k) && !ponte) return false;
  return !i || ponte || (ambienteEm(an, x, y) !== undefined && !c.furos.has(k));
}
/** Altura do chão acima do piso do andar, em metros: piso, terreno ou ponte, sem contar escadas. */
export function alturaEm(
  p: Projeto,
  i: number,
  x: number,
  y: number,
): { h: number; ponte: boolean } {
  const c = chaoDe(p, i),
    k = x + ',' + y;
  let v = c.alturas.get(k);
  if (!v) {
    if (c.alturas.size > 40000) c.alturas.clear();
    c.alturas.set(k, (v = medir(p, i, x, y)));
  }
  return v;
}
function medir(p: Projeto, i: number, x: number, y: number) {
  const an = p.andares[i],
    n = nivelEm(an, x, y),
    q = pontoNaPonte(p.caminhos, an, x, y);
  return {
    h: q === undefined ? n : i && ambienteEm(an, x, y) === undefined ? q : Math.max(n, q),
    ponte: q !== undefined,
  };
}
/** O que o olhar encontra naquele ponto da planta: também degraus e o trecho de uma ponte que já pertence ao andar vizinho. */
export function superficie(
  p: Projeto,
  i: number,
  x: number,
  y: number,
): { h: number; andar: number } {
  const an = p.andares[i];
  let r = { h: alturaEm(p, i, x, y).h, andar: i };
  for (const e of an.escadas)
    for (const d of lance(e, an).degraus)
      if (d.ate > r.h && dentro(d.pol, x, y)) r = { h: d.ate, andar: i };
  for (const j of [i - 1, i + 1]) {
    const o = p.andares[j];
    if (!o || !p.caminhos?.some((c) => (c.de ?? '') !== (c.ate ?? ''))) continue;
    const q = pontoNaPonte(p.caminhos, o, x, y),
      h = q === undefined ? -Infinity : q + (j > i ? an.altura : -o.altura);
    if (
      h > r.h ||
      (h > -Infinity && i && ambienteEm(an, x, y) === undefined && !alturaEm(p, i, x, y).ponte)
    )
      r = { h, andar: j };
  }
  return r;
}
/** Quadrados por onde se entra ou sai da escada em `m`. `d` aponta para fora dela. */
function bocas(p: Projeto, i: number, m: Ponto, d: Ponto, h: number): Ponto[] {
  const c = chaoDe(p, i),
    dentroDela = { x: m.x - d.x * 0.15, y: m.y - d.y * 0.15 },
    r: { q: Ponto; f: number; s: number }[] = [];
  for (let y = -2; y <= 2; y++)
    for (let x = -2; x <= 2; x++) {
      const q = { x: Math.floor(m.x) + 0.5 + x, y: Math.floor(m.y) + 0.5 + y },
        l = Math.hypot(q.x - m.x, q.y - m.y);
      if (
        l > 2.3 ||
        !pisa(p, i, q.x, q.y) ||
        Math.abs(alturaEm(p, i, q.x, q.y).h - h) > 0.7 ||
        murado(c, dentroDela, q)
      )
        continue;
      const s = ((q.x - m.x) * d.x + (q.y - m.y) * d.y) / (l || 1);
      r.push({ q, s, f: l - s * 0.6 });
    }
  r.sort((a, b) => a.f - b.f);
  const frente = r.filter((q) => q.s > 0.3 && q.f < 0.95);
  return (frente.length ? frente : r.slice(0, 1)).map((q) => q.q);
}
export function pistas(p: Projeto): Pista[] {
  const ja = pistasDe.get(p);
  if (ja) return ja;
  const r: Pista[] = [];
  p.andares.forEach((an, i) => {
    for (const e of an.escadas) {
      const l = lance(e, an),
        g = l.degraus.length;
      if (g < 2 || !l.fim) continue;
      const cs = l.degraus.map((d) => meio(d.pol)),
        n = Math.min(g, Math.max(1, Math.round(l.comprimento / 1.5))),
        qual = Array.from({ length: n }, (_, k) =>
          Math.min(g - 1, Math.round(((k + 0.5) / n) * g - 0.5)),
        ),
        dir = (a: Ponto, b: Ponto) => {
          const v = Math.hypot(a.x - b.x, a.y - b.y) || 1;
          return { x: (a.x - b.x) / v, y: (a.y - b.y) / v };
        };
      const d0 = dir(cs[0], cs[1]),
        d1 = dir(cs[g - 1], cs[g - 2]),
        pol = l.degraus[0].pol,
        borda = Math.max(...pol.map((q) => (q.x - cs[0].x) * d0.x + (q.y - cs[0].y) * d0.y)),
        sobe = l.chega && i + 1 < p.andares.length;
      r.push({
        andar: i,
        l,
        para: sobe ? i + 1 : i,
        paradas: qual.map((k) => ({ ...cs[k], h: l.degraus[k].ate })),
        de: cs.map((_, k) => Math.min(n - 1, Math.floor((k / g) * n))),
        pe: bocas(p, i, { x: cs[0].x + d0.x * borda, y: cs[0].y + d0.y * borda }, d0, l.base),
        topo:
          l.chega && !sobe
            ? []
            : bocas(p, sobe ? i + 1 : i, meio(l.fim), d1, sobe ? l.topo - an.altura : l.topo),
      });
    }
  });
  pistasDe.set(p, r);
  return r;
}
function passa(p: Projeto, i: number, c: Chao, a: Ponto, b: Ponto) {
  if (!pisa(p, i, b.x, b.y) || murado(c, a, b)) return false;
  const u = alturaEm(p, i, a.x, a.y),
    v = alturaEm(p, i, b.x, b.y),
    d = Math.abs(u.h - v.h),
    livre = (q: Ponto) => !i && ambienteEm(p.andares[i], q.x, q.y) === undefined;
  return d <= (u.ponte && v.ponte ? 1.5 : !u.ponte && !v.ponte && livre(a) && livre(b) ? 3 : 0.8);
}
const noChao = (q: Ponto, andar: number): No => ({
    x: q.x,
    y: q.y,
    andar,
    k: `${andar}:${q.x},${q.y}`,
  }),
  naPista = (s: Pista, n: number): No => ({
    x: s.paradas[n].x,
    y: s.paradas[n].y,
    andar: s.andar,
    alto: s.paradas[n].h,
    pista: s,
    n,
    k: `${s.andar}:e${s.paradas[0].x},${s.paradas[0].y},${n}`,
  });
/** Caminho mais curto até um dos destinos, passando por escadas e pontes entre andares. A diagonal custa um quadrado e não corta quina de parede. */
function busca(p: Projeto, de: No, fins: No[], max = 120): No[] | null {
  const fim = new Set(fins.map((f) => f.k));
  if (fim.has(de.k)) return [de];
  if (!fins.length) return null;
  const ps = pistas(p),
    entra = new Map<string, No[]>(),
    liga = (q: Ponto, i: number, n: No) => {
      const k = noChao(q, i).k,
        l = entra.get(k);
      if (l) l.push(n);
      else entra.set(k, [n]);
    };
  for (const s of ps) {
    for (const q of s.pe) liga(q, s.andar, naPista(s, 0));
    for (const q of s.topo) liga(q, s.para, naPista(s, s.paradas.length - 1));
  }
  const mesmo = !ps.some((s) => s.para !== s.andar) && !p.caminhos?.some((c) => c.de !== c.ate),
    longe = (q: No) => {
      let m = Infinity;
      for (const f of fins) {
        if (mesmo && f.andar !== q.andar) continue;
        const x = Math.abs(q.x - f.x),
          y = Math.abs(q.y - f.y);
        m = Math.min(m, Math.max(x, y) + 0.001 * Math.min(x, y));
      }
      return m;
    };
  const pontes = !!p.caminhos?.some((c) => (c.de ?? '') !== (c.ate ?? '')),
    vizinhos = (q: No, vai: (b: No, c: number) => void) => {
      if (q.pista) {
        const s = q.pista,
          n = q.n!;
        if (n) vai(naPista(s, n - 1), 1);
        else for (const t of s.pe) vai(noChao(t, s.andar), 1);
        if (n < s.paradas.length - 1) vai(naPista(s, n + 1), 1);
        else for (const t of s.topo) vai(noChao(t, s.para), 1);
        return;
      }
      for (const n of entra.get(q.k) ?? []) vai(n, 1);
      const i = q.andar,
        c = chaoDe(p, i),
        em = (dx: number, dy: number) => ({ x: q.x + dx, y: q.y + dy }),
        reto = new Map<string, boolean>();
      for (const [dx, dy] of RETOS) reto.set(chave(dx, dy), passa(p, i, c, q, em(dx, dy)));
      for (const [dx, dy] of RETOS)
        if (reto.get(chave(dx, dy))) vai(noChao(em(dx, dy), i), 1);
        else if (pontes && !murado(c, q, em(dx, dy))) {
          const u = alturaEm(p, i, q.x, q.y);
          if (u.ponte)
            for (const j of [i - 1, i + 1]) {
              const b = em(dx, dy),
                o = p.andares[j],
                v = o && pontoNaPonte(p.caminhos, o, b.x, b.y);
              if (
                v !== undefined &&
                Math.abs(v + (j > i ? p.andares[i].altura : -o.altura) - u.h) < 1.5
              )
                vai(noChao(b, j), 1);
            }
        }
      for (const [dx, dy] of CRUZADOS) {
        const b = em(dx, dy);
        if (
          reto.get(chave(dx, 0)) &&
          reto.get(chave(0, dy)) &&
          !murado(c, em(dx, 0), b) &&
          !murado(c, em(0, dy), b) &&
          passa(p, i, c, q, b)
        )
          vai(noChao(b, i), 1.001);
      }
    };
  // olha primeiro a partir do destino: se ele fica em um lugar pequeno e fechado, já se sabe que não há caminho
  {
    const visto = new Set(fins.map((f) => f.k)),
      fila = [...fins];
    let acha = false;
    for (let i = 0; i < fila.length && i < 400 && !acha; i++)
      vizinhos(fila[i], (b) => {
        if (visto.has(b.k)) return;
        visto.add(b.k);
        fila.push(b);
        acha ||= b.k === de.k;
      });
    if (!acha && fila.length < 400) return null;
  }
  const g = new Map([[de.k, 0]]),
    veio = new Map<string, No>(),
    feitos = new Set<string>(),
    pilha: { q: No; f: number }[] = [{ q: de, f: longe(de) }];
  const poe = (n: { q: No; f: number }) => {
      pilha.push(n);
      let k = pilha.length - 1;
      while (k) {
        const a = (k - 1) >> 1;
        if (pilha[a].f <= n.f) break;
        pilha[k] = pilha[a];
        k = a;
      }
      pilha[k] = n;
    },
    tira = () => {
      const r = pilha[0],
        n = pilha.pop()!;
      if (pilha.length) {
        let k = 0;
        for (;;) {
          let f = 2 * k + 1;
          if (f >= pilha.length) break;
          if (f + 1 < pilha.length && pilha[f + 1].f < pilha[f].f) f++;
          if (pilha[f].f >= n.f) break;
          pilha[k] = pilha[f];
          k = f;
        }
        pilha[k] = n;
      }
      return r;
    };
  while (pilha.length && feitos.size < 9000) {
    const { q } = tira();
    if (feitos.has(q.k)) continue;
    feitos.add(q.k);
    if (fim.has(q.k)) {
      const r = [q];
      for (let v = veio.get(q.k); v; v = veio.get(v.k)) r.unshift(v);
      return r;
    }
    const custo = g.get(q.k)!;
    if (custo >= max) continue;
    vizinhos(q, (b, c) => {
      if (feitos.has(b.k)) return;
      const n = custo + c;
      if (n < (g.get(b.k) ?? Infinity)) {
        g.set(b.k, n);
        veio.set(b.k, q);
        poe({ q: b, f: n + longe(b) });
      }
    });
  }
  return null;
}
const RETOS = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const,
  CRUZADOS = [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const;
export const rota = (p: Projeto, i: number, de: Ponto, ate: Ponto): Ponto[] | null =>
  pisa(p, i, ate.x, ate.y) ? busca(p, noChao(de, i), [noChao(ate, i)]) : null;
/** Uma ficha grande só para onde todos os quadrados dela têm piso, sem parede no meio. Para passar, ela se espreme. */
export function cabe(p: Projeto, i: number, m: Ponto, tam: number) {
  if (tam < 2) return true;
  const c = chaoDe(p, i),
    q = (x: number, y: number) => ({ x: m.x - tam / 2 + 0.5 + x, y: m.y - tam / 2 + 0.5 + y });
  for (let y = 0; y < tam; y++)
    for (let x = 0; x < tam; x++) {
      const a = q(x, y);
      if (
        !pisa(p, i, a.x, a.y) ||
        (x && murado(c, q(x - 1, y), a)) ||
        (y && murado(c, q(x, y - 1), a))
      )
        return false;
    }
  return true;
}
export interface Viagem {
  passos: Passo[];
  /** quadrados andados */ custo: number;
}
/** Degrau sob o ponto, no andar mostrado. */
function degrauEm(p: Projeto, i: number, m: Ponto): { s: Pista; n: number } | null {
  let r: { s: Pista; n: number } | null = null,
    h = -Infinity;
  for (const s of pistas(p))
    if (s.andar === i)
      s.l.degraus.forEach((d, k) => {
        if (d.ate > h && dentro(d.pol, m.x, m.y)) {
          h = d.ate;
          r = { s, n: s.de[k] };
        }
      });
  return r;
}
/** A escada que troca de andar a partir deste ponto: pelo alto dos degraus, ou pela abertura no piso. */
export function escadaEm(p: Projeto, i: number, m: Ponto): { s: Pista; sobe: boolean } | null {
  const d = degrauEm(p, i, m);
  if (d)
    return d.s.para !== i && d.n === d.s.paradas.length - 1 && d.s.topo.length
      ? { s: d.s, sobe: true }
      : null;
  if (!chaoDe(p, i).furos.has(celula(m))) return null;
  const longe = (s: Pista) =>
      Math.min(
        ...s.l.degraus.map((k) => {
          const z = meio(k.pol);
          return Math.hypot(z.x - m.x, z.y - m.y);
        }),
      ),
    desce = pistas(p)
      .filter((s) => s.para === i && s.andar !== i)
      .sort((a, b) => longe(a) - longe(b))[0];
  return desce ? { s: desce, sobe: false } : null;
}
/** Onde uma ficha posta à mão fica: no degrau, se houver um ali, ou encaixada na grade. */
export function pousar(p: Projeto, i: number, m: Ponto, tam = 1): Passo {
  const d = degrauEm(p, i, m);
  if (d) {
    const t = d.s.paradas[d.n];
    return { x: t.x, y: t.y, andar: i, alto: t.h };
  }
  return { ...encaixa(m, tam), andar: i };
}
/** Viagem de uma ficha até o ponto, no andar `j` se ele for outro. */
export function viagem(
  p: Projeto,
  i: number,
  de: Ponto & { alto?: number },
  m: Ponto,
  tam = 1,
  j = i,
): Viagem | null {
  // fichas de tamanho par ficam na quina: quem anda é o quadrado de cima, à esquerda
  const k = tam % 2 ? 0 : 0.5;
  let ini: No | null = null;
  if (de.alto !== undefined)
    for (const s of pistas(p))
      if (s.andar === i)
        s.paradas.forEach((t, n) => {
          if (Math.hypot(t.x - de.x, t.y - de.y) < 0.1 && Math.abs(t.h - de.alto!) < 0.3)
            ini = naPista(s, n);
        });
  ini ??= noChao(centro({ x: de.x - k, y: de.y - k }), i);
  const e = escadaEm(p, j, m),
    d = degrauEm(p, j, m);
  let fins: No[];
  if (e)
    fins = e.sobe
      ? e.s.topo.map((q) => noChao(q, e.s.para))
      : e.s.pe.map((q) => noChao(q, e.s.andar));
  else if (d) fins = [naPista(d.s, d.n)];
  else {
    const q = centro({ x: m.x - k, y: m.y - k });
    fins =
      pisa(p, j, q.x, q.y) && cabe(p, j, { x: q.x + k, y: q.y + k }, tam) ? [noChao(q, j)] : [];
  }
  const r = busca(p, ini, fins);
  return (
    r && {
      custo: r.length - 1,
      passos: r.map((q) =>
        q.pista
          ? { x: q.x, y: q.y, andar: q.andar, alto: q.alto }
          : { x: q.x + k, y: q.y + k, andar: q.andar },
      ),
    }
  );
}
/** Centro da ficha encaixado na grade. */
export const encaixa = (m: Ponto, tam = 1): Ponto =>
  tam % 2 ? centro(m) : { x: Math.round(m.x), y: Math.round(m.y) };
/** Porta fechada no caminho em linha reta: explica por que não deu para passar. */
export const portaFechadaEntre = (an: Andar, a: Ponto, b: Ponto) =>
  portasDe(an).some((k) => !k.aberta && cruza(a, b, k.p, k.q));

// ---- o que se enxerga
/** Mapa do que foi visto em um andar, linha por linha. */
export interface Campo {
  x: number;
  y: number;
  w: number;
  h: number;
  /** pontos por quadrado */ k: number;
}
export function campoDe(p: Projeto): Campo {
  const l = [limites(p.andares), areaRelevo(p.andares[0]) ?? null].filter((q) => !!q),
    M = 16,
    x0 = Math.floor(Math.min(0, ...l.map((q) => q.x))) - M,
    y0 = Math.floor(Math.min(0, ...l.map((q) => q.y))) - M,
    x1 = Math.ceil(Math.max(12, ...l.map((q) => q.x + q.w))) + M,
    y1 = Math.ceil(Math.max(10, ...l.map((q) => q.y + q.h))) + M,
    k = Math.max(1, Math.min(6, Math.floor(1536 / Math.max(x1 - x0, y1 - y0))));
  return { x: x0, y: y0, w: (x1 - x0) * k, h: (y1 - y0) * k, k };
}
const vistas = new WeakMap<Andar, ReturnType<typeof barreiras>>(),
  muros = (an: Andar) => {
    let b = vistas.get(an);
    if (!b) vistas.set(an, (b = barreiras(an)));
    return b;
  };
export const olhar = (an: Andar, m: Ponto, alcance: number): Ponto[] =>
  alcance > 0 ? visivel(m, alcance, muros(an)) : [];
/** Marca o polígono no mapa, sem escurecer o que já está marcado. Com `so`, apenas onde ele tem luz. */
export function marcar(d: Uint8Array, c: Campo, pol: Ponto[], valor = 255, so?: Uint8Array) {
  if (pol.length < 3) return;
  const v = pol.map((q) => ({ x: (q.x - c.x) * c.k, y: (q.y - c.y) * c.k })),
    ys = v.map((q) => q.y),
    y0 = Math.max(0, Math.floor(Math.min(...ys))),
    y1 = Math.min(c.h - 1, Math.ceil(Math.max(...ys)));
  for (let y = y0; y <= y1; y++) {
    const s: number[] = [],
      m = y + 0.5;
    for (let i = 0; i < v.length; i++) {
      const a = v[i],
        b = v[(i + 1) % v.length];
      if (a.y > m !== b.y > m) s.push(a.x + ((m - a.y) * (b.x - a.x)) / (b.y - a.y));
    }
    s.sort((a, b) => a - b);
    for (let i = 0; i + 1 < s.length; i += 2) {
      const e = y * c.w + Math.max(0, Math.min(c.w, Math.round(s[i + 1])));
      for (let k = y * c.w + Math.max(0, Math.round(s[i])); k < e; k++)
        if (d[k] < valor && (!so || so[k])) d[k] = valor;
    }
  }
}
/** Quem enxerga: até onde vê com luz, até onde vê no escuro e até onde vai a luz que carrega, em quadrados. */
export interface Olho extends Ponto {
  visao: number;
  escuro?: number;
  luz?: number;
}
/** Quanto vale, no mapa do que se vê, um lugar visto sem luz. */
export const PENUMBRA = 150;
/** Marca o que se enxerga dali. `claro` diz onde há luz no andar; sem ele, tudo é claro. Mesmo no escuro total, percebe-se o quadrado ao lado. */
export function enxergar(d: Uint8Array, c: Campo, an: Andar, o: Olho, claro?: Uint8Array) {
  marcar(d, c, olhar(an, o, o.visao), 255, claro);
  if (!claro) return;
  if (o.luz) marcar(d, c, olhar(an, o, Math.min(o.luz, o.visao)));
  marcar(d, c, olhar(an, o, Math.min(o.visao, Math.max(o.escuro ?? 0, 1.5))), PENUMBRA);
}
const LUZ_DO_DIA = { dia: 9, tarde: 6, noite: 0 };
const claros = new WeakMap<Andar, { k: string; am: unknown; d: Uint8Array }>();
/** Onde há luz em um andar: ao ar livre de dia e à tarde, perto de janelas e vãos para fora, e ao alcance de velas, tochas e lareiras. */
export function claridade(p: Projeto, i: number, c: Campo): Uint8Array {
  const an = p.andares[i],
    k = [p.sol.periodo, c.x, c.y, c.w, c.h, p.cores?.brilho, p.sol.forca > 0].join(),
    ja = claros.get(an);
  if (ja && ja.k === k && ja.am === p.ambientes) return ja.d;
  const d = new Uint8Array(c.w * c.h),
    alcance = LUZ_DO_DIA[p.sol.periodo];
  if (alcance) {
    d.fill(255);
    const fechado = new Set(p.ambientes.filter((a) => !a.aberto).map((a) => a.id)),
      apaga = new Uint8Array(d.length);
    for (const q in an.celulas)
      if (fechado.has(an.celulas[q])) {
        const [x, y] = lerChave(q);
        marcar(apaga, c, [
          { x, y },
          { x: x + 1, y },
          { x: x + 1, y: y + 1 },
          { x, y: y + 1 },
        ]);
      }
    for (const f of an.formas) if (f.amb && fechado.has(f.amb)) marcar(apaga, c, f.pontos);
    for (let j = 0; j < d.length; j++) if (apaga[j]) d[j] = 0;
    const vao = (a: Ponto, b: Ponto) => {
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
        x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2,
        nx = (-(b.y - a.y) / l) * 0.2,
        ny = ((b.x - a.x) / l) * 0.2,
        u = coberto(p, an, x + nx, y + ny),
        v = coberto(p, an, x - nx, y - ny);
      if (u !== v)
        marcar(d, c, olhar(an, u ? { x: x + nx, y: y + ny } : { x: x - nx, y: y - ny }, alcance));
    };
    for (const t of trechos(an)) if (vazado(t)) vao(t.p, t.q);
    for (const q in an.arestas)
      if (an.arestas[q] === 'aberto') {
        const [o, x, y] = q.split(',');
        vao({ x: +x, y: +y }, o === 'h' ? { x: +x + 1, y: +y } : { x: +x, y: +y + 1 });
      }
    for (const f of an.formas)
      for (const a of f.aberturas)
        if (a.tipo === 'aberto') {
          const ls = lados(f);
          vao(ponteiro(ls, f.fechada, a.s - 0.5), ponteiro(ls, f.fechada, a.s + 0.5));
        }
  }
  if (p.sol.forca > 0)
    for (const f of [...fontes(an), ...(i ? [] : daAgua(p))]) {
      const g = afastar(f, muros(an));
      marcar(d, c, olhar(an, g, g.alcance));
    }
  claros.set(an, { k, am: p.ambientes, d });
  return d;
}
export const visto = (d: Uint8Array | undefined, c: Campo, m: Ponto) => {
  const x = Math.floor((m.x - c.x) * c.k),
    y = Math.floor((m.y - c.y) * c.k);
  return !!d && x >= 0 && y >= 0 && x < c.w && y < c.h && d[y * c.w + x] > 0;
};
/** Média com os vizinhos e contraste: tira o serrilhado da borda sem mudar ela de lugar. São quatro canais por casa. */
export function suavizar(d: Uint8Array | undefined, c: Campo, r: Uint8Array, canal: number) {
  const { w, h } = c;
  if (!d) {
    for (let i = canal; i < r.length; i += 4) r[i] = 0;
    return;
  }
  const l = new Uint16Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0, i = y * w; x < w; x++, i++)
      l[i] = d[i] + (x ? d[i - 1] : 0) + (x < w - 1 ? d[i + 1] : 0);
  for (let y = 0; y < h; y++)
    for (let x = 0, i = y * w; x < w; x++, i++) {
      const v = (l[i] + (y ? l[i - w] : 0) + (y < h - 1 ? l[i + w] : 0)) / 9;
      r[4 * i + canal] = Math.max(0, Math.min(255, (v - 51) * 1.67));
    }
}
/** Guarda o mapa em texto: tamanhos das faixas alternadas, começando pela não vista. */
export const compactar = (d: Uint8Array) => {
  const r: number[] = [];
  let v = 0,
    n = 0;
  for (const b of d) {
    if (+(b > 0) === v) n++;
    else {
      r.push(n);
      v ^= 1;
      n = 1;
    }
  }
  r.push(n);
  return r.map((q) => q.toString(36)).join(' ');
};
export function descompactar(s: string, tam: number): Uint8Array {
  const d = new Uint8Array(tam);
  let i = 0,
    v = 0;
  for (const q of s.split(' ')) {
    const n = parseInt(q, 36);
    if (!(n >= 0)) break;
    if (v) d.fill(255, i, i + n);
    i += n;
    v ^= 1;
  }
  return d;
}
