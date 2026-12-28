/** Regras dos objetos: tamanho, encaixe, apoio e seleção. */
import { CATALOGO, type Def } from './catalogo';
import {
  ambienteEm,
  nivelEm,
  QUADRADO as Q,
  type Andar,
  type Caminho,
  type Medida,
  type Objeto,
  type Ponto,
} from './modelo';
import { pontoNaPonte } from './caminhos';
import { lados, ponteiro, projeta } from './paredes';
const entre = (v: number, [a, b]: Medida, padrao: number) =>
  Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : padrao;
/** Medida que a peça aceita, a partir da pedida. */
export function medidaDe(d: Def, m?: Medida): Medida {
  if (!d.medidas || !m) return [d.larg, d.prof];
  const l = entre(m[0], d.medidas[0], d.larg);
  return [l, d.redonda ? l : entre(m[1], d.medidas[1], d.prof)];
}
const feitas = new WeakMap<Def, Map<string, Def>>();
/** Ficha da peça, já no tamanho pedido. */
export function def(o: Pick<Objeto, 'tipo' | 'medida'>): Def {
  const d = CATALOGO[o.tipo];
  if (!o.medida || !(o.tipo in CATALOGO) || !d.medidas) return d;
  const q = medidaDe(d, o.medida),
    [larg, prof] = q,
    k = q.join('x'),
    m = feitas.get(d) ?? new Map<string, Def>(),
    r = m.get(k) ?? { ...d, larg, prof };
  feitas.set(d, m.set(k, r));
  return r;
}
/** Meia largura e meia profundidade, em quadrados. */
export const metade = (o: Objeto) => {
  const d = def(o);
  return { u: (d.larg * o.escala) / Q / 2, v: (d.prof * o.escala) / Q / 2 };
};
export function sobre(o: Objeto, p: Ponto, folga = 0) {
  const a = (o.giro * Math.PI) / 180,
    dx = p.x - o.x,
    dy = p.y - o.y,
    { u, v } = metade(o);
  if (def(o).redonda) return Math.hypot(dx, dy) <= u + folga;
  return (
    Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) <= u + folga &&
    Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) <= v + folga
  );
}
export const cantos = (o: Objeto, folga = 0): Ponto[] => {
  const a = (o.giro * Math.PI) / 180,
    { u, v } = metade(o);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => {
    const x = i * (u + folga),
      y = j * (v + folga);
    return {
      x: o.x + x * Math.cos(a) - y * Math.sin(a),
      y: o.y + x * Math.sin(a) + y * Math.cos(a),
    };
  });
};
/** Colunas e móveis altos tapam a visão e a luz. */
export const bloqueia = (o: Objeto) => {
  const d = def(o);
  return d.grupo === 'estrutura' || (d.grupo === 'movel' && !d.suspenso && d.alt * o.escala >= 1.9);
};
/** Chão embaixo do objeto. Em cima de uma ponte, o tabuleiro; em um morro, o ponto mais baixo do pé, para nada ficar no ar. */
function pisoDe(an: Andar, o: Objeto, pontes?: Caminho[]) {
  const ponte = pontes?.length ? pontoNaPonte(pontes, an, o.x, o.y) : undefined,
    h = nivelEm(an, o.x, o.y);
  if (ponte !== undefined && ponte > h) return ponte;
  if (!an.relevo || ambienteEm(an, o.x, o.y) !== undefined) return h;
  const { u, v } = metade(o),
    d = def(o),
    r = d.varia ? 0.22 : 0.8,
    a = (o.giro * Math.PI) / 180,
    x = Math.min(u * r, d.varia ? 0.3 : 9),
    y = Math.min(v * r, d.varia ? 0.3 : 9);
  return Math.min(
    h,
    ...[
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) =>
      nivelEm(
        an,
        o.x + i * x * Math.cos(a) - j * y * Math.sin(a),
        o.y + i * x * Math.sin(a) + j * y * Math.cos(a),
      ),
    ),
  );
}
/** Altura, em metros acima do piso do andar, onde o objeto se apoia. Pequenos pousam no móvel mais alto que estiver embaixo. */
export function apoio(an: Andar, o: Objeto, pontes?: Caminho[]): number {
  let h = pisoDe(an, o, pontes);
  if (def(o).grupo !== 'pequeno') return h;
  for (const m of an.objetos) {
    const d = def(m);
    if (m.id !== o.id && d && d.apoio !== undefined && sobre(m, o))
      h = Math.max(h, pisoDe(an, m, pontes) + d.apoio * m.escala);
  }
  return h;
}
/** Pequenos que estão em cima do móvel e devem acompanhá-lo. */
/** Árvores e arbustos: no fundo do mar, viram algas e corais. */
export const ehPlanta = (o: Objeto) => {
  const d = def(o);
  return (
    d?.grupo === 'jardim' &&
    /árvore|carvalho|pinheiro|palmeira|arbusto|sebe|cerca viva|samambaia/i.test(d.nome) &&
    !/toco|tronco/i.test(d.nome)
  );
};
export const emCima = (an: Andar, m: Objeto) =>
  def(m).apoio === undefined
    ? []
    : an.objetos.filter((o) => o.id !== m.id && def(o)?.grupo === 'pequeno' && sobre(m, o));
/** Move ou gira um objeto, levando junto o que está em cima. */
export function transformar(
  an: Andar,
  id: string,
  n: Partial<Pick<Objeto, 'x' | 'y' | 'giro'>>,
): Andar {
  const m = an.objetos.find((o) => o.id === id);
  if (!m) return an;
  const vai = new Set(emCima(an, m).map((o) => o.id)),
    x = n.x ?? m.x,
    y = n.y ?? m.y,
    giro = n.giro ?? m.giro,
    d = ((giro - m.giro) * Math.PI) / 180;
  return {
    ...an,
    objetos: an.objetos.map((o) =>
      o.id === id
        ? { ...m, x, y, giro }
        : vai.has(o.id)
          ? {
              ...o,
              x: x + (o.x - m.x) * Math.cos(d) - (o.y - m.y) * Math.sin(d),
              y: y + (o.x - m.x) * Math.sin(d) + (o.y - m.y) * Math.cos(d),
              giro: norm(o.giro + giro - m.giro),
            }
          : o,
    ),
  };
}
/** maior mudança de uma vez, em metros: dentro do alcance do encaixe na parede */ const PASSO = 0.3;
/** Muda o tamanho de uma peça sob medida. A que está encaixada cresce para longe da parede, com o que tem em cima. */
export function redimensionar(an: Andar, id: string, medida: Medida): Andar {
  const m = an.objetos.find((o) => o.id === id);
  if (!m) return an;
  const de = medidaDe(def(m)),
    ate = medidaDe(CATALOGO[m.tipo], medida),
    parada = encaixar(an, m, m, false, viradoNaParede(an, m) ?? 0),
    presa = Math.hypot(parada.x - m.x, parada.y - m.y) < 0.01,
    n = Math.max(1, Math.ceil(Math.max(...ate.map((v, i) => Math.abs(v - de[i]))) / PASSO));
  let o = m;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    o = { ...o, medida: [de[0] + (ate[0] - de[0]) * t, de[1] + (ate[1] - de[1]) * t] };
    if (presa) o = { ...o, ...encaixar(an, o, o, false, viradoNaParede(an, m) ?? 0) };
  }
  const cena = transformar(an, id, { x: o.x, y: o.y, giro: o.giro });
  return { ...cena, objetos: cena.objetos.map((q) => (q.id === id ? { ...q, medida: ate } : q)) };
}
export const norm = (g: number) => ((Math.round(g) % 360) + 360) % 360;
const ESP = 0.1,
  IMA = 0.4;
/** Encosta em uma parede diagonal ou curva: de costas para ela (mais `vira` graus) e afastado o bastante para as quinas não entrarem. */
function naLivre(
  an: Andar,
  o: Objeto,
  p: Ponto,
  vira: number,
): (Ponto & { giro: number; falta: number }) | null {
  const { u, v } = metade(o);
  let r: (Ponto & { giro: number; falta: number }) | null = null;
  for (const f of an.formas) {
    const ls = lados(f),
      T = ls.reduce((s, l) => s + l.l, 0);
    let d0 = Math.hypot(u, v) + ESP + IMA,
      m: { l: (typeof ls)[number]; t: number } | null = null;
    for (const l of ls) {
      const { t, d } = projeta(l.p, l.q, p);
      if (d < d0) {
        d0 = d;
        m = { l, t };
      }
    }
    if (!m) continue;
    const { l, t } = m,
      s = l.s + t * l.l,
      c = { x: l.p.x + (l.q.x - l.p.x) * t, y: l.p.y + (l.q.y - l.p.y) * t };
    if (
      f.aberturas.some((a) => {
        const d = Math.abs(a.s - s);
        return a.tipo === 'aberto' && (f.fechada ? Math.min(d, T - d) : d) < 0.5;
      })
    )
      continue;
    // trecho longo: a direção dele; curva: a corda na largura do móvel
    const w =
        Math.abs(Math.cos((vira * Math.PI) / 180)) * u +
        Math.abs(Math.sin((vira * Math.PI) / 180)) * v,
      [a, b] =
        l.l >= w * 1.6
          ? [l.p, l.q]
          : [ponteiro(ls, f.fechada, s - w), ponteiro(ls, f.fechada, s + w)],
      k = Math.hypot(b.x - a.x, b.y - a.y);
    if (k < 1e-3) continue;
    let nx = -(b.y - a.y) / k,
      ny = (b.x - a.x) / k;
    const lado = (p.x - c.x) * nx + (p.y - c.y) * ny;
    if (lado < 0) {
      nx = -nx;
      ny = -ny;
    }
    if (
      f.fechada &&
      ambienteEm(an, c.x + nx * 0.02, c.y + ny * 0.02) ===
        ambienteEm(an, c.x - nx * 0.02, c.y - ny * 0.02)
    )
      continue; // ali os ambientes se juntam: não há parede
    const giro = norm((Math.atan2(-nx, ny) * 180) / Math.PI + vira),
      g = (giro * Math.PI) / 180,
      meia = (x: number, y: number) =>
        Math.abs(Math.cos(g) * x + Math.sin(g) * y) * u +
        Math.abs(-Math.sin(g) * x + Math.cos(g) * y) * v,
      larg = meia(-ny, nx),
      prof = meia(nx, ny);
    let fundo = -Infinity;
    for (const q of ls) {
      // o ponto da parede que mais avança atrás do móvel
      const x = [q.p, q.q].map((e) => (e.x - p.x) * -ny + (e.y - p.y) * nx),
        y = [q.p, q.q].map((e) => (e.x - p.x) * nx + (e.y - p.y) * ny),
        reto = Math.abs(x[1] - x[0]) / q.l;
      if (reto < 0.4) continue;
      const de = Math.max(-larg, Math.min(...x)),
        ate = Math.min(larg, Math.max(...x));
      if (ate - de < 1e-6) continue;
      for (const e of [de, ate]) {
        const h = y[0] + ((y[1] - y[0]) * (e - x[0])) / (x[1] - x[0]) + ESP / reto;
        if (h - ESP / reto < Math.abs(lado) * 0.5 + 0.05 && h - ESP / reto > -Math.abs(lado) - 1.2)
          fundo = Math.max(fundo, h);
      }
    }
    const anda = fundo + prof,
      falta = Math.abs(anda);
    if (!(falta < IMA + (Math.abs(lado) < prof ? prof : 0)) || (r && r.falta <= falta)) continue;
    r = { x: +(p.x + nx * anda).toFixed(4), y: +(p.y + ny * anda).toFixed(4), giro, falta };
  }
  return r;
}
/** Quantos graus o móvel está virado em relação à parede livre em que já encosta; sem parede livre ali, undefined. */
export function viradoNaParede(an: Andar, o: Objeto): number | undefined {
  if (!an.formas.length || !giraNaParede(o)) return;
  for (const v of [0, 90, 180, 270]) {
    const r = naLivre(an, o, o, v);
    if (r && r.falta < 0.03 && Math.abs(((r.giro - o.giro + 540) % 360) - 180) <= 1) return v;
  }
}
const giraNaParede = (o: Objeto) => {
  const d = def(o);
  return !d.varia && (d.grupo === 'movel' || d.grupo === 'jardim');
};
/** Encaixe: móveis andam de meio em meio quadrado e encostam na parede próxima; pequenos ficam onde você soltar. Em parede diagonal ou curva, devolve também o giro. */
export function encaixar(
  an: Andar,
  o: Objeto,
  p: Ponto,
  livre: boolean,
  vira = 0,
): Ponto & { giro?: number } {
  const r = naMalha(an, o, p, livre),
    l = !livre && an.formas.length && giraNaParede(o) ? naLivre(an, o, p, vira) : null;
  if (!l || (r.parede && Math.hypot(r.x - p.x, r.y - p.y) < l.falta)) return { x: r.x, y: r.y };
  return { x: l.x, y: l.y, giro: l.giro };
}
function naMalha(an: Andar, o: Objeto, p: Ponto, livre: boolean): Ponto & { parede?: boolean } {
  if (livre || def(o).grupo === 'pequeno' || def(o).varia)
    return { x: +p.x.toFixed(3), y: +p.y.toFixed(3) };
  const meio = (v: number) => Math.round(v * 2) / 2,
    r = { x: meio(p.x), y: meio(p.y) };
  if (o.giro % 90 || (def(o).grupo !== 'movel' && def(o).grupo !== 'jardim')) return r;
  const { u, v } = metade(o),
    t = o.giro % 180 ? { x: v, y: u } : { x: u, y: v },
    parede = (k: string, a: string, b: string) => {
      const e = an.arestas[k];
      return e ? e !== 'aberto' : an.celulas[a] !== an.celulas[b];
    },
    fx = Math.floor(p.x),
    fy = Math.floor(p.y);
  let bx = 0.34,
    by = 0.34;
  for (const s of [-1, 1]) {
    const lx = Math.round(p.x + s * (t.x + ESP)),
      dx = lx - s * (t.x + ESP) - p.x;
    if (Math.abs(dx) < bx && parede(`v,${lx},${fy}`, `${lx - 1},${fy}`, `${lx},${fy}`)) {
      bx = Math.abs(dx);
      r.x = p.x + dx;
    }
    const ly = Math.round(p.y + s * (t.y + ESP)),
      dy = ly - s * (t.y + ESP) - p.y;
    if (Math.abs(dy) < by && parede(`h,${fx},${ly}`, `${fx},${ly - 1}`, `${fx},${ly}`)) {
      by = Math.abs(dy);
      r.y = p.y + dy;
    }
  }
  return { x: +r.x.toFixed(4), y: +r.y.toFixed(4), parede: bx < 0.34 || by < 0.34 };
}
