/** Ergue a cidade a partir do traçado: vielas nos quarteirões grandes, casas nos dois lados das ruas, portões, pontes, árvores e gente. A mesma cidade dá sempre o mesmo resultado. */
import { fbm } from '../regiao/terreno';
import {
  foraDaIlha,
  anda,
  construido,
  ritmoDe,
  traco,
  type Cidade,
  type Ponto,
  type TipoBairro,
  type TipoMarco,
  type Via,
} from './modelo';
import { lerDano, pintarDanos } from './danos';
import { aoTrecho, type Chao } from './chao';
import { emCima, nivelar } from '../cruzar';
export interface Casa {
  x: number;
  y: number;
  /** a frente aponta para (sen, cos) */ giro: number;
  w: number;
  d: number;
  h: number;
  /** altura do piso */ y0: number;
  /** quanto a parede desce até o chão */ pe: number;
  tipo: TipoBairro;
  sorte: number;
  /** cumeeira virada para a rua */ vira: boolean;
  andares: number;
}
export interface Trecho {
  x: number;
  y: number;
  giro: number;
  l: number;
  y0: number;
  pe: number;
}
/** Tabuleiro que acompanha a curva da rua: `z` é a altura em cada ponto de `p`, de uma margem à outra. */
export interface Ponte {
  a: Ponto;
  b: Ponto;
  w: number;
  p: Ponto[];
  z: number[];
  /** traçada à parte, com ou sem água embaixo */ livre?: boolean;
  /** a via que a desenhou, nas livres */ via?: string;
  /** trechos em que a mureta abre: outras pontes e as ruas que passam na mesma altura */ abre?: {
    p: Ponto[];
    z: number[];
    w: number;
  }[];
}
export interface Obra {
  vielas: Via[];
  casas: Casa[];
  muros: Trecho[];
  torres: Ponto[];
  portoes: { x: number; y: number; giro: number; w: number }[];
  pontes: Ponte[];
  arvores: { x: number; y: number; t: number; cone: boolean }[];
  postes: Ponto[];
  /** x, y, dx, dy, ordem de aparecer, sorteio */ gente: Float32Array;
  movimento: Uint8Array;
}
/** Espaço que cada lugar ocupa, em metros a partir do centro. */
export const RAIO: Record<TipoMarco, number> = {
  castelo: 46,
  palacio: 24,
  templo: 23,
  mercado: 20,
  taverna: 10,
  guilda: 13,
  quartel: 20,
  torre: 9,
  biblioteca: 15,
  arena: 34,
  ferreiro: 9,
  moinho: 9,
  fonte: 5,
  cemiterio: 24,
  doca: 20,
  casa: 8,
  vulcao: 100,
  area: 0,
};
interface Estilo {
  w: [number, number];
  d: [number, number];
  andares: [number, number];
  recuo: number;
  vao: number;
  viela: number;
  /** maior distância até uma rua */ alcance: number;
  chance: number;
}
export const ESTILO: Record<TipoBairro, Estilo | null> = {
  comum: {
    w: [6, 9],
    d: [8, 11],
    andares: [1, 2],
    recuo: 0.4,
    vao: 0.4,
    viela: 3.4,
    alcance: 21,
    chance: 0.96,
  },
  comercial: {
    w: [6, 9.5],
    d: [10, 14],
    andares: [2, 3],
    recuo: 0.2,
    vao: 0.1,
    viela: 4.2,
    alcance: 23,
    chance: 0.98,
  },
  nobre: {
    w: [13, 20],
    d: [11, 15],
    andares: [2, 3],
    recuo: 5,
    vao: 7,
    viela: 6,
    alcance: 44,
    chance: 0.95,
  },
  pobre: {
    w: [4, 6.2],
    d: [5, 7.5],
    andares: [1, 2],
    recuo: 0.1,
    vao: 0.5,
    viela: 2.3,
    alcance: 17,
    chance: 0.93,
  },
  porto: {
    w: [9, 14],
    d: [13, 19],
    andares: [1, 2],
    recuo: 1,
    vao: 2.2,
    viela: 5,
    alcance: 36,
    chance: 0.9,
  },
  militar: {
    w: [15, 24],
    d: [8, 10],
    andares: [1, 2],
    recuo: 2.5,
    vao: 4,
    viela: 5,
    alcance: 32,
    chance: 0.85,
  },
  sagrado: {
    w: [8, 11],
    d: [9, 13],
    andares: [1, 2],
    recuo: 2.5,
    vao: 3,
    viela: 4,
    alcance: 34,
    chance: 0.85,
  },
  praca: null,
  jardim: null,
};
const acaso = (x: number, y: number, k = 0) => {
  let h =
    (Math.imul(Math.round(x * 10), 374761393) +
      Math.imul(Math.round(y * 10), 668265263) +
      Math.imul(k, 1442695041)) |
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Marca o que já está ocupado, em quadradinhos de menos de um metro e meio. */
export class Ocupado {
  k: number;
  n: number;
  d: Uint8Array;
  constructor(public lado: number) {
    this.k = lado <= 1300 ? 1.35 : 0.85;
    this.n = Math.ceil(lado * this.k);
    this.d = new Uint8Array(this.n * this.n);
  }
  em(x: number, y: number) {
    const i = Math.floor(x * this.k),
      j = Math.floor(y * this.k);
    return i < 0 || j < 0 || i >= this.n || j >= this.n ? 9 : this.d[j * this.n + i];
  }
  trecho(a: Ponto, b: Ponto, r: number, v: number, so = -1) {
    const { k, n } = this;
    for (
      let j = Math.max(0, Math.floor((Math.min(a.y, b.y) - r) * k));
      j <= Math.min(n - 1, Math.ceil((Math.max(a.y, b.y) + r) * k));
      j++
    )
      for (
        let i = Math.max(0, Math.floor((Math.min(a.x, b.x) - r) * k));
        i <= Math.min(n - 1, Math.ceil((Math.max(a.x, b.x) + r) * k));
        i++
      )
        if (
          (so < 0 || this.d[j * n + i] === so) &&
          aoTrecho((i + 0.5) / k, (j + 0.5) / k, a, b) <= r
        )
          this.d[j * n + i] = v;
  }
  risco(p: Ponto[], w: number, v: number, so = -1) {
    for (let i = 1; i < p.length; i++) this.trecho(p[i - 1], p[i], w / 2, v, so);
  }
  /** Percorre um retângulo girado; `f` devolve falso para parar. */
  caixa(
    x: number,
    y: number,
    w: number,
    d: number,
    g: number,
    f: (o: number, x: number, y: number) => boolean,
  ): boolean {
    const c = Math.cos(g),
      s = Math.sin(g),
      p = 0.8 / this.k,
      a = Math.max(1, Math.ceil(w / p)),
      b = Math.max(1, Math.ceil(d / p));
    for (let j = 0; j <= b; j++)
      for (let i = 0; i <= a; i++) {
        const u = (i / a - 0.5) * w,
          v = (j / b - 0.5) * d,
          X = x + u * c + v * s,
          Y = y - u * s + v * c,
          q = Math.floor(X * this.k),
          z = Math.floor(Y * this.k);
        if (q < 0 || z < 0 || q >= this.n || z >= this.n || !f(z * this.n + q, X, Y)) return false;
      }
    return true;
  }
}
const cruza = (a: Ponto, b: Ponto, c: Ponto, d: Ponto): Ponto | null => {
  const x = b.x - a.x,
    y = b.y - a.y,
    u = d.x - c.x,
    v = d.y - c.y,
    k = x * v - y * u;
  if (Math.abs(k) < 1e-9) return null;
  const t = ((c.x - a.x) * v - (c.y - a.y) * u) / k,
    s = ((c.x - a.x) * y - (c.y - a.y) * x) / k;
  return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? { x: a.x + x * t, y: a.y + y * t } : null;
};
/** Passeia por uma linha em passos iguais: ponto, direção e quanto já andou. */
export function passear(
  p: Ponto[],
  passo: number,
  f: (x: number, y: number, dx: number, dy: number, s: number) => void,
  desde = passo / 2,
) {
  let s = 0,
    alvo = desde;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1],
      b = p[i],
      l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 1e-6) continue;
    const dx = (b.x - a.x) / l,
      dy = (b.y - a.y) / l;
    while (alvo <= s + l) {
      const t = alvo - s;
      f(a.x + dx * t, a.y + dy * t, dx, dy, alvo);
      alvo += passo;
    }
    s += l;
  }
}

/** Movimento por período em uma grade de 192 x 192: bairros esfumados, com os lugares por cima. Um canal por período. */
export const MOV = 192;
export function movimentar(c: Cidade, t: Chao): Uint8Array {
  const g = [0, 1, 2, 3].map(() => new Float32Array(MOV * MOV)),
    rit = new Map(c.bairros.map((b) => [b.n, ritmoDe(b)])),
    k = c.lado / MOV,
    tmp = new Float32Array(MOV * MOV),
    r = new Uint8Array(MOV * MOV * 4);
  for (let j = 0; j < MOV; j++)
    for (let i = 0; i < MOV; i++) {
      const q = rit.get(t.bairro((i + 0.5) * k, (j + 0.5) * k));
      if (q) for (let p = 0; p < 4; p++) g[p][j * MOV + i] = q[p];
    }
  for (const v of c.vias)
    if (v.tipo === 'estrada' || v.tipo === 'avenida' || v.tipo === 'ponte')
      passear(traco(v), k * 0.7, (x, y) => {
        const o = Math.min(MOV - 1, Math.floor(y / k)) * MOV + Math.min(MOV - 1, Math.floor(x / k));
        if (o >= 0)
          [0.02, 0.3, 0.28, 0.06].forEach((q, p) => {
            g[p][o] = Math.max(g[p][o], q);
          });
      });
  const raio = Math.max(1, Math.round(9 / k));
  for (const l of g)
    for (let v = 0; v < 2; v++) {
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        for (let j = 0; j < MOV; j++)
          for (let i = 0; i < MOV; i++) {
            let s = 0,
              n = 0;
            for (let q = -raio; q <= raio; q++) {
              const a = i + dx * q,
                b = j + dy * q;
              if (a >= 0 && b >= 0 && a < MOV && b < MOV) {
                s += l[b * MOV + a];
                n++;
              }
            }
            tmp[j * MOV + i] = s / n;
          }
        l.set(tmp);
      }
    }
  for (const m of c.marcos)
    if (construido(m)) {
      const q = ritmoDe(m),
        R = RAIO[m.tipo] * (m.tamanho ?? 1) + 26;
      for (let j = Math.max(0, Math.floor((m.y - R) / k)); j < Math.min(MOV, (m.y + R) / k); j++)
        for (
          let i = Math.max(0, Math.floor((m.x - R) / k));
          i < Math.min(MOV, (m.x + R) / k);
          i++
        ) {
          const d = Math.hypot((i + 0.5) * k - m.x, (j + 0.5) * k - m.y) / R;
          if (d >= 1) continue;
          const f = Math.min(1, (1 - d) * 2.2),
            o = j * MOV + i;
          for (let p = 0; p < 4; p++)
            g[p][o] = g[p][o] * (1 - f) + (q[p] >= g[p][o] ? q[p] : (q[p] + g[p][o]) / 2) * f;
        }
    }
  for (let i = 0; i < MOV * MOV; i++)
    for (let p = 0; p < 4; p++) r[i * 4 + p] = Math.round(g[p][i] * 255);
  if (c.danos?.length) {
    const d = pintarDanos(c.danos, c.lado);
    for (let j = 0; j < MOV; j++)
      for (let i = 0; i < MOV; i++) {
        const [q, f] = lerDano(d, c.lado, (i + 0.5) * k, (j + 0.5) * k),
          v = Math.max(0, 1 - q * 1.1 - f * 1.6);
        if (v < 1) for (let p = 0; p < 4; p++) r[(j * MOV + i) * 4 + p] *= v;
      }
  }
  return r;
}

/** Uma ponte em cada travessia: começa onde a margem para de subir, não na beira da água, e liga os dois lados na altura de cada um. */
export function pontesDe(
  p: Ponto[],
  w: number,
  em: (x: number, y: number) => number,
  /** altura de outra ponte neste ponto */ pousa: (
    x: number,
    y: number,
  ) => number | undefined = () => undefined,
  /** há outra rua aqui */ rua: (x: number, y: number) => boolean = () => false,
): Ponte[] {
  const l: { x: number; y: number; h: number }[] = [],
    r: Ponte[] = [];
  passear(p, 1.5, (x, y) => l.push({ x, y, h: em(x, y) }), 0);
  let fim = 0;
  for (let i = 0; i < l.length; i++) {
    if (l[i].h >= 0.5) continue;
    let j = i;
    for (let k = i + 1; k < l.length && k - j <= 8; k++) if (l[k].h < 0.5) j = k;
    const agua = i,
      u = l[l.length - 1],
      p0 = agua === 0 ? pousa(l[0].x, l[0].y) : undefined,
      p1 = j === l.length - 1 ? pousa(u.x, u.y) : undefined;
    i = j;
    if ((agua === 0 && p0 === undefined) || (j === l.length - 1 && p1 === undefined)) continue;
    const sobe = (k: number, d: number) => {
        for (let n = 0; n < 12; n++) {
          const q = l[k + d * 2];
          if (!q || q.h - l[k].h < 0.3) break;
          k += d;
        }
        return k;
      },
      a0 = p0 !== undefined ? 0 : Math.max(fim, sobe(Math.max(0, agua - 2), -1)),
      b0 = p1 !== undefined ? l.length - 1 : sobe(Math.min(l.length - 1, j + 2), 1);
    let a = a0,
      b = b0; // uma rua que acompanha a margem fica no chão: a ponte só começa depois dela
    if (p0 === undefined)
      for (let k = a0; k < agua; k++)
        if (l[k].h > 0.9 && rua(l[k].x, l[k].y)) a = Math.min(agua, k + 1);
    if (p1 === undefined)
      for (let k = b0; k > j; k--) if (l[k].h > 0.9 && rua(l[k].x, l[k].y)) b = Math.max(j, k - 1);
    const n = b - a;
    if (n < 1) continue;
    const za = p0 ?? l[a].h + 0.12,
      zb = p1 ?? l[b].h + 0.12,
      arco = Math.min(1.2, n * 0.035);
    fim = b;
    const q = l.slice(a, b + 1),
      z = q.map((v, k) => {
        const u = k / n,
          s = u * u * (3 - 2 * u);
        return Math.max(
          za + (zb - za) * s + Math.sin(u * Math.PI) * arco,
          v.h + 0.12,
          Math.min(
            1.7,
            Math.min(
              p0 !== undefined ? 9 : 0.6 + k * 0.3,
              p1 !== undefined ? 9 : 0.6 + (n - k) * 0.3,
            ),
          ),
        );
      });
    r.push({
      a: { x: q[0].x, y: q[0].y },
      b: { x: q[n].x, y: q[n].y },
      w,
      p: q.map(({ x, y }) => ({ x, y })),
      z,
    });
  }
  return r;
}
/** Metros de cada ponta de uma ponte livre até o chão. */
export const alturasDe = (v: Pick<Via, 'alta' | 'altaFim'>): [number, number] => [
  v.alta ?? 0,
  v.altaFim ?? v.alta ?? 0,
];
/** Ponte traçada à parte: liga as duas pontas por cima do que houver, cada uma a tantos metros do chão ou apoiada na ponte em que encosta. */
export function ponteLivre(
  p: Ponto[],
  w: number,
  alta: [number, number],
  em: (x: number, y: number) => number,
  pousa: (x: number, y: number, alta: number) => number | undefined = () => undefined,
): Ponte | null {
  const q: Ponto[] = [];
  let L = 0;
  for (let i = 1; i < p.length; i++) L += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
  if (L < 3) return null;
  const passo = L / Math.max(2, Math.round(L / 1.5));
  passear(p, passo, (x, y) => q.push({ x, y }), 0);
  const u = p[p.length - 1],
    f = q[q.length - 1];
  if (Math.hypot(f.x - u.x, f.y - u.y) > passo * 0.3) q.push(u);
  else q[q.length - 1] = u;
  const n = q.length - 1,
    ponta = (v: Ponto, h: number) => pousa(v.x, v.y, h) ?? Math.max(em(v.x, v.y), 0.5) + 0.12 + h,
    za = ponta(q[0], alta[0]),
    zb = ponta(q[n], alta[1]),
    arco = Math.min(2.5, L * 0.02);
  return {
    a: q[0],
    b: q[n],
    w,
    p: q,
    z: q.map((v, k) => {
      const t = k / n;
      return Math.max(za + (zb - za) * t + Math.sin(t * Math.PI) * arco, em(v.x, v.y) + 0.12);
    }),
    livre: true,
  };
}
/** Até quantos metros de diferença duas pontes se juntam no cruzamento. */
export const JUNTA = 4;
/** Todas as pontes da cidade, já niveladas onde se cruzam e com as muretas abertas nas passagens. */
export function pontear(
  vias: Via[],
  em: (x: number, y: number) => number,
  fora: (x: number, y: number) => boolean = () => false,
): Ponte[] {
  const r: Ponte[] = [],
    andam = vias.filter((v) => anda(v.tipo)).map((v) => ({ v, p: traco(v) })),
    livres = vias.filter((v) => v.tipo === 'ponte').map((v) => ({ v, p: traco(v) })),
    pista = (q: Ponte) => ({ p: q.p, z: q.z, w: q.w / 2 }),
    sobre = (x: number, y: number) => {
      let m: number | undefined;
      for (const q of r) {
        const z = emCima(pista(q), x, y, 0.8);
        if (z !== undefined && (m === undefined || z > m)) m = z;
      }
      return m;
    };
  const entra = (q: Ponte | null) => {
      if (!q || q.p.some((p) => fora(p.x, p.y))) return;
      q.z = nivelar(pista(q), r.map(pista), JUNTA);
      r.push(q);
    },
    naRua = (de: Via) => (x: number, y: number) =>
      andam.some(
        ({ v, p }) =>
          v !== de && p.some((b, i) => i > 0 && aoTrecho(x, y, p[i - 1], b) < v.largura / 2 + 0.8),
      );
  // primeiro as que têm as duas margens; depois as que acabam em cima de outra
  for (const { v, p } of andam)
    for (const q of pontesDe(p, v.largura + 1.2, em, undefined, naRua(v))) entra(q);
  // uma ponta deixada no chão sobe até a ponte em que encosta, por mais alta que seja; por isso, quem recebe é erguida antes
  const recebe = livres.map(({ v, p }) =>
      livres.filter(
        (o) =>
          o.v !== v &&
          alturasDe(v).some((h, i) => {
            const q = p[i ? p.length - 1 : 0];
            return (
              !h &&
              q &&
              o.p.some((b, k) => k > 0 && aoTrecho(q.x, q.y, o.p[k - 1], b) < o.v.largura / 2 + 1.4)
            );
          }),
      ),
    ),
    falta = new Set(livres);
  while (falta.size) {
    const l = [...falta],
      vez = l.find((k) => !recebe[livres.indexOf(k)].some((o) => falta.has(o))) ?? l[0],
      { v, p } = vez;
    falta.delete(vez);
    const q = ponteLivre(p, v.largura + 1.2, alturasDe(v), em, (x, y, h) => {
      const z = sobre(x, y);
      return z !== undefined && (!h || Math.abs(z - em(x, y) - h) < JUNTA + 4) ? z : undefined;
    });
    if (q) q.via = v.id;
    entra(q);
  }
  const sem = andam.filter(({ p }) =>
    [p[0], p[p.length - 1]].some((q) => em(q.x, q.y) < 0.5 && sobre(q.x, q.y) !== undefined),
  );
  for (const { v, p } of sem)
    for (const q of pontesDe(p, v.largura + 1.2, em, sobre, naRua(v)))
      if (
        !r.some(
          (o) =>
            Math.hypot(o.a.x - q.a.x, o.a.y - q.a.y) + Math.hypot(o.b.x - q.b.x, o.b.y - q.b.y) < 1,
        )
      )
        entra(q);
  // cada mureta abre onde passa outra ponte ou uma rua no chão
  const caixa = (p: Ponto[], w: number) => ({
      x0: Math.min(...p.map((q) => q.x)) - w,
      x1: Math.max(...p.map((q) => q.x)) + w,
      y0: Math.min(...p.map((q) => q.y)) - w,
      y1: Math.max(...p.map((q) => q.y)) + w,
    }),
    toca = (a: ReturnType<typeof caixa>, b: ReturnType<typeof caixa>) =>
      a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1,
    ruas = andam.map(({ v, p }) => ({ p, w: v.largura / 2, k: caixa(p, v.largura) }));
  for (const q of r) {
    const k = caixa(q.p, q.w);
    q.abre = r
      .filter((o) => o !== q && toca(k, caixa(o.p, o.w)))
      .map((o) => ({ ...pista(o), w: o.w / 2 - 0.35 }));
    for (const u of ruas) {
      if (!toca(k, u.k)) continue;
      /* só o pedaço perto da ponte, e só onde a rua está no chão */ let p: Ponto[] = [],
        z: number[] = [];
      const fecha = () => {
        if (p.length > 1) q.abre!.push({ p, z, w: u.w });
        p = [];
        z = [];
      };
      passear(
        u.p,
        1.5,
        (x, y) => {
          const h = em(x, y);
          if (h > 0.5 && x > k.x0 - 4 && x < k.x1 + 4 && y > k.y0 - 4 && y < k.y1 + 4) {
            p.push({ x, y });
            z.push(h);
          } else fecha();
        },
        0,
      );
      fecha();
    }
  }
  return r;
}
/** Altura do tabuleiro de uma ponte neste ponto, ou nada. */
export function noTabuleiro(pontes: Ponte[], x: number, y: number): number {
  let m = -Infinity;
  for (const q of pontes)
    for (let i = 1; i < q.p.length; i++) {
      const a = q.p[i - 1],
        b = q.p[i];
      if (Math.abs(a.x - x) > q.w || Math.abs(a.y - y) > q.w || aoTrecho(x, y, a, b) > q.w / 2)
        continue;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        u = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
      m = Math.max(m, q.z[i - 1] + (q.z[i] - q.z[i - 1]) * u);
    }
  return m;
}

export function erguer(c: Cidade, t: Chao): Obra {
  const o = new Ocupado(c.lado),
    tipos = new Map(c.bairros.map((b) => [b.n, b.tipo])),
    tipoEm = (x: number, y: number) => tipos.get(t.bairro(x, y)),
    ruas = c.vias.filter((v) => anda(v.tipo)).map((v) => ({ v, p: traco(v) })),
    muralhas = c.vias.filter((v) => v.tipo === 'muralha').map((v) => ({ v, p: traco(v) })),
    fora = (x: number, y: number) => foraDaIlha(c.onde, c.lado, x, y, 5);
  for (let j = 0; j < o.n; j++)
    for (let i = 0; i < o.n; i++)
      if (t.em((i + 0.5) / o.k, (j + 0.5) / o.k) < 0.3 || fora((i + 0.5) / o.k, (j + 0.5) / o.k))
        o.d[j * o.n + i] = 3;
  // muralha: pedaços retos, torres e um portão em cada rua que a atravessa
  const portoes: Obra['portoes'] = [],
    muros: Trecho[] = [],
    torres: Ponto[] = [];
  for (const m of muralhas) {
    o.risco(m.p, m.v.largura + 7, 4, 0);
    for (const r of ruas)
      for (let i = 1; i < m.p.length; i++)
        for (let j = 1; j < r.p.length; j++) {
          const q = cruza(m.p[i - 1], m.p[i], r.p[j - 1], r.p[j]);
          if (q && !fora(q.x, q.y) && !portoes.some((k) => Math.hypot(k.x - q.x, k.y - q.y) < 14))
            portoes.push({
              ...q,
              giro: -Math.atan2(m.p[i].y - m.p[i - 1].y, m.p[i].x - m.p[i - 1].x),
              w: r.v.largura,
            });
        }
    passear(m.p, 5, (x, y, dx, dy) => {
      if (o.em(x, y) === 3 || portoes.some((k) => Math.hypot(k.x - x, k.y - y) < k.w / 2 + 5))
        return;
      const a = t.em(x - dx * 2.5, y - dy * 2.5),
        b = t.em(x + dx * 2.5, y + dy * 2.5);
      muros.push({
        x,
        y,
        giro: -Math.atan2(dy, dx),
        l: 5.25,
        y0: Math.max(a, b),
        pe: Math.abs(a - b) + 1.5,
      });
    });
    passear(
      m.p,
      46,
      (x, y) => {
        if (o.em(x, y) !== 3 && !portoes.some((k) => Math.hypot(k.x - x, k.y - y) < 17))
          torres.push({ x, y });
      },
      1,
    );
  }
  const pontes = pontear(c.vias, (x, y) => t.em(x, y), fora);
  for (const q of pontes) o.risco(q.p, q.w + 2, 3);
  for (const r of ruas) o.risco(r.p, r.v.largura, 1);
  for (const m of c.marcos)
    if (m.tipo !== 'area') o.trecho(m, m, RAIO[m.tipo] * (m.tamanho ?? 1), 5, 0);
  for (const v of c.vazios) o.trecho(v, v, v.r, 6, 0);

  // vielas: corta o ponto mais longe de qualquer rua até não sobrar quarteirão grande demais
  const G = 321,
    kg = (G - 1) / c.lado,
    dist = new Float32Array(G * G).fill(1e9),
    alc = new Float32Array(G * G),
    segs: [Ponto, Ponto, number][] = [],
    vielas: Via[] = [];
  const junta = (p: Ponto[], w: number) => {
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i];
      segs.push([a, b, w]);
      const R = 130;
      for (
        let y = Math.max(0, Math.floor((Math.min(a.y, b.y) - R) * kg));
        y <= Math.min(G - 1, (Math.max(a.y, b.y) + R) * kg);
        y++
      )
        for (
          let x = Math.max(0, Math.floor((Math.min(a.x, b.x) - R) * kg));
          x <= Math.min(G - 1, (Math.max(a.x, b.x) + R) * kg);
          x++
        ) {
          const d = aoTrecho(x / kg, y / kg, a, b),
            q = y * G + x;
          if (d < dist[q]) dist[q] = d;
        }
    }
  };
  for (const r of ruas) {
    const p: Ponto[] = [];
    passear(r.p, 12, (x, y) => p.push({ x, y }), 0);
    p.push(r.p[r.p.length - 1]);
    junta(p, r.v.largura);
  }
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      const X = x / kg,
        Y = y / kg,
        e = ESTILO[tipoEm(X, Y) ?? 'praca'],
        k = o.em(X, Y);
      if (e && (k === 0 || k === 6)) alc[y * G + x] = e.alcance;
    }
  const passa = (x: number, y: number) => {
    const k = o.em(x, y);
    return (k === 0 || k === 1 || k === 6) && !!ESTILO[tipoEm(x, y) ?? 'praca'];
  };
  for (let volta = 0; volta < 3500; volta++) {
    let m = 1,
      q = -1;
    for (let i = 0; i < alc.length; i++)
      if (alc[i] && dist[i] > alc[i] * m) {
        m = dist[i] / alc[i];
        q = i;
      }
    if (q < 0) break;
    const P = { x: (q % G) / kg, y: Math.floor(q / G) / kg },
      D = alc[q],
      w = ESTILO[tipoEm(P.x, P.y)!]!.viela,
      longe = dist[q] > D * 4;
    let A = P,
      md = Infinity,
      wa = 0;
    if (!longe)
      for (const [a, b, l] of segs) {
        const d = aoTrecho(P.x, P.y, a, b);
        if (d < md) {
          md = d;
          wa = l;
          const dx = b.x - a.x,
            dy = b.y - a.y,
            s = Math.max(
              0,
              Math.min(1, ((P.x - a.x) * dx + (P.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
            );
          A = { x: a.x + dx * s, y: a.y + dy * s };
        }
      }
    const g0 = longe ? fbm(P.x / 300, P.y / 300, 2) * 6 : Math.atan2(P.y - A.y, P.x - A.x),
      anda1 = (x: number, y: number, g: number): Ponto[] => {
        const l: Ponto[] = [{ x, y }];
        for (let s = 4; s < D * 9; s += 4) {
          g += (fbm(x / 40 + 9, y / 40, 2) - 0.5) * 0.09;
          x += Math.cos(g) * 4;
          y += Math.sin(g) * 4;
          if (s > wa / 2 + 5 && !passa(x, y)) break;
          l.push({ x, y });
          if (s > wa / 2 + 7 && o.em(x, y) === 1) break;
        }
        return l;
      };
    const l = longe
        ? [...anda1(P.x, P.y, g0 + Math.PI).reverse(), ...anda1(P.x, P.y, g0).slice(1)]
        : anda1(A.x, A.y, g0),
      total = (l.length - 1) * 4;
    if (total < Math.max(8, D * 0.5)) {
      alc[q] = 0;
      continue;
    }
    const p = l.filter((_, i) => i % 4 === 0 || i === l.length - 1);
    vielas.push({ id: `v${vielas.length}`, tipo: 'viela', pontos: p, largura: w });
    const antes = dist[q];
    junta(
      l.filter((_, i) => i % 2 === 0 || i === l.length - 1),
      w,
    );
    if (dist[q] > antes * 0.7) alc[q] = 0;
    o.risco(p, w, 1, 0);
    o.risco(p, w, 1, 6);
  }

  // casas, das ruas mais largas para as vielas; depois uma segunda fileira nos fundos
  const casas: Casa[] = [],
    todas = [...ruas, ...vielas.map((v) => ({ v, p: v.pontos }))].sort(
      (a, b) => b.v.largura - a.v.largura,
    );
  for (const fila of [0, 1])
    for (const r of todas)
      for (const lado of [1, -1]) {
        const p = lado > 0 ? r.p : [...r.p].reverse();
        let livre = 0;
        passear(
          p,
          1,
          (x, y, dx, dy, s) => {
            if (s < livre) return;
            const nx = -dy,
              ny = dx,
              e0 =
                ESTILO[
                  tipoEm(x + nx * (r.v.largura / 2 + 6), y + ny * (r.v.largura / 2 + 6)) ?? 'praca'
                ];
            if (!e0) return;
            const a = acaso(x, y, fila),
              b = acaso(y, x, fila + 5),
              w = e0.w[0] + (e0.w[1] - e0.w[0]) * a,
              d = e0.d[0] + (e0.d[1] - e0.d[0]) * b;
            const fora = r.v.largura / 2 + e0.recuo + d / 2 + fila * (e0.d[1] + 3.5),
              cx = x + (dx * w) / 2 + nx * fora,
              cy = y + (dy * w) / 2 + ny * fora,
              tipo = tipoEm(cx, cy);
            if (!tipo || ESTILO[tipo] !== e0) return;
            const giro = Math.atan2(-nx, -ny);
            let mi = Infinity,
              ma = -Infinity;
            if (
              !o.caixa(cx, cy, w + e0.vao * 0.5, d + 0.3, giro, (q, X, Y) => {
                if (o.d[q]) return false;
                const z = t.em(X, Y);
                if (z < mi) mi = z;
                if (z > ma) ma = z;
                return true;
              }) ||
              ma - mi > 5.5
            )
              return;
            livre = s + w + e0.vao;
            if (acaso(cx, cy, 3) > e0.chance - fila * 0.12) return;
            o.caixa(cx, cy, w, d, giro, (q) => {
              o.d[q] = 2;
              return true;
            });
            const andares = Math.round(
              e0.andares[0] + (e0.andares[1] - e0.andares[0]) * acaso(cx, cy, 7),
            );
            casas.push({
              x: cx,
              y: cy,
              giro,
              w,
              d,
              h: andares * 2.9 + 0.5,
              y0: ma,
              pe: ma - mi + 0.6,
              tipo,
              sorte: acaso(cx, cy, 11),
              vira:
                tipo === 'comercial' || (tipo === 'pobre' && a > 0.4)
                  ? acaso(cx, cy, 13) < 0.75
                  : acaso(cx, cy, 13) < 0.15 || d > w * 1.5,
              andares,
            });
          },
          0.5,
        );
      }

  // árvores: matas pintadas, jardins e quintais
  const arvores: Obra['arvores'] = [],
    dA = c.lado / Math.min(230, c.lado / 5.2),
    nA = Math.floor(c.lado / dA);
  for (let j = 0; j < nA; j++)
    for (let i = 0; i < nA; i++) {
      const a = acaso(i, j, 21),
        x = (i + 0.1 + a * 0.8) * dA,
        y = (j + 0.1 + acaso(i, j, 22) * 0.8) * dA,
        tp = tipoEm(x, y),
        q = Math.max(
          t.mata(x, y) * 1.05,
          tp === 'jardim'
            ? 0.42
            : tp === 'nobre'
              ? 0.3
              : tp === 'sagrado'
                ? 0.2
                : tp === 'praca'
                  ? 0.03
                  : tp && tp !== 'porto'
                    ? 0.1
                    : 0.012,
        );
      if (acaso(i, j, 23) > q || t.em(x, y) < 0.9) continue;
      let livre = true;
      for (let g = 0; g < 6; g++)
        if (o.em(x + Math.cos(g) * 1.8, y + Math.sin(g) * 1.8) % 6 !== 0) livre = false;
      if (livre && arvores.length < 24000)
        arvores.push({
          x,
          y,
          t: 0.75 + acaso(i, j, 24) * 0.6,
          cone: fbm(x / 120 + 7, y / 120, 3) > 0.56 && !tp,
        });
    }
  const postes: Ponto[] = [];
  for (const r of ruas)
    if (r.v.tipo !== 'estrada')
      passear(r.p, r.v.tipo === 'avenida' ? 24 : 34, (x, y, dx, dy, s) => {
        const k = Math.round(s / 24) % 2 ? 1 : -1,
          px = x - dy * k * (r.v.largura / 2 - 0.3),
          py = y + dx * k * (r.v.largura / 2 - 0.3),
          tp = tipoEm(x, y);
        if (tp && tp !== 'pobre' && t.em(px, py) > 0.5 && !fora(px, py))
          postes.push({ x: px, y: py });
      });

  // gente: cada pessoa anda em um pedaço de rua e só aparece quando o movimento passa da `ordem` dela
  const movimento = movimentar(c, t),
    g: number[] = [],
    poe = (x: number, y: number, dx: number, dy: number, menos: number) => {
      if (fora(x, y)) return;
      const s = acaso(x, y, 31);
      g.push(x, y, dx, dy, Math.min(1.2, 0.04 + acaso(x, y, 32) * menos), s);
    };
  for (const r of todas) {
    const dentro = r.v.tipo !== 'estrada';
    passear(
      r.p,
      r.v.tipo === 'avenida' ? 0.95 : r.v.tipo === 'rua' ? 1.5 : dentro ? 3 : 7,
      (x, y, dx, dy) => {
        const u = (acaso(x, y, 33) - 0.5) * (r.v.largura - 1),
          l = (6 + acaso(x, y, 34) * 16) * (acaso(x, y, 35) < 0.5 ? 1 : -1);
        poe(x - dy * u, y + dx * u, dx * l, dy * l, dentro ? 1.05 : 1.3);
      },
    );
  }
  // quem anda em uma ponte alta leva 10 a mais na ordem, para não se confundir com quem passa embaixo
  for (const q of pontes)
    if (q.livre)
      passear(q.p, 1.6, (x, y, dx, dy) => {
        const u = (acaso(x, y, 33) - 0.5) * (q.w - 2.4),
          l = (4 + acaso(x, y, 34) * 6) * (acaso(x, y, 35) < 0.5 ? 1 : -1),
          X = x - dy * u,
          Y = y + dx * u;
        if (!fora(X, Y))
          g.push(
            X,
            Y,
            dx * l,
            dy * l,
            10 + Math.min(1.2, 0.04 + acaso(X, Y, 32) * 1.2),
            acaso(X, Y, 31),
          );
      });
  const nG = Math.floor(c.lado / 2.6);
  for (let j = 0; j < nG; j++)
    for (let i = 0; i < nG; i++) {
      const x = (i + acaso(i, j, 41)) * 2.6,
        y = (j + acaso(i, j, 42)) * 2.6,
        tp = tipoEm(x, y);
      if ((tp === 'praca' || (tp === 'jardim' && acaso(i, j, 43) < 0.1)) && o.em(x, y) === 0) {
        const a = acaso(i, j, 44) * 6.28,
          l = 3 + acaso(i, j, 45) * 6;
        poe(x, y, Math.cos(a) * l, Math.sin(a) * l, 1.05);
      }
    }
  for (const m of c.marcos)
    if (construido(m)) {
      const R = RAIO[m.tipo] * (m.tamanho ?? 1),
        n = m.tipo === 'mercado' ? 150 : m.tipo === 'arena' ? 130 : Math.round(12 + R * 0.9);
      for (let i = 0; i < n; i++) {
        const a = acaso(m.x + i, m.y, 51) * 6.28,
          d =
            m.tipo === 'mercado'
              ? R * Math.sqrt(acaso(m.x, m.y + i, 52))
              : m.tipo === 'arena'
                ? R * 0.4 * acaso(m.x, m.y + i, 52)
                : R * (0.98 + acaso(m.x, m.y + i, 52) * 0.3),
          x = m.x + Math.cos(a) * d,
          y = m.y + Math.sin(a) * d;
        if (t.em(x, y) > 0.4 && o.em(x, y) !== 2)
          poe(x, y, -Math.sin(a) * 2.5, Math.cos(a) * 2.5, 1.05);
      }
    }
  let gente = new Float32Array(g);
  const max = 22000;
  if (gente.length / 6 > max) {
    const k = gente.length / 6 / max,
      q = new Float32Array(max * 6);
    for (let i = 0; i < max; i++)
      q.set(gente.subarray(Math.floor(i * k) * 6, Math.floor(i * k) * 6 + 6), i * 6);
    gente = q;
  }
  return { vielas, casas, muros, torres, portoes, pontes, arvores, postes, gente, movimento };
}
