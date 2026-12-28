/** Várias peças de uma vez: espalhadas em uma área ou encostadas ao longo de uma linha. */
import { def, metade } from './objetos';
import {
  ambienteEm,
  novoId,
  QUADRADO as Q,
  type Medida,
  type Objeto,
  type Ponto,
  type Projeto,
  type Ret,
} from './modelo';
import { noCaminho } from './caminhos';

export const LIMITE = 600;
const sorteio = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** Distância entre as peças, em quadrados: em 100% as copas se cruzam, em 0% sobra bastante espaço. */
export const espaco = (tipo: string, densidade: number, medida?: Medida) => {
  const d = def({ tipo, medida }),
    m = Math.max(d.larg, d.prof, 0.3) / Q;
  return Math.max(
    0.2,
    m * (d.varia ? 1.6 - (1.2 * densidade) / 100 : 2.6 - (1.6 * densidade) / 100),
  );
};
const nova = (tipo: string, p: Ponto, giro: number, r: () => number, medida?: Medida): Objeto => {
  const v = def({ tipo }).varia;
  return {
    id: novoId(),
    tipo,
    x: +p.x.toFixed(3),
    y: +p.y.toFixed(3),
    giro: v ? Math.round((giro + r() * 360) % 360) : giro,
    escala: v ? +(0.8 + r() * 0.4).toFixed(2) : 1,
    ...(medida && { medida }),
  };
};
/** Pode ficar ali? Do lado de fora, longe das construções e dos caminhos; dentro, só onde há piso. */
function livre(p: Projeto, i: number, q: Ponto, tipo: string): boolean {
  const an = p.andares[i],
    jardim = def({ tipo }).grupo === 'jardim',
    dentro = (x: number, y: number) => {
      const a = ambienteEm(an, x, y);
      return a !== undefined && (!jardim || !p.ambientes.find((k) => k.id === a)?.aberto);
    };
  if (jardim && !i) {
    for (const [a, b] of [
      [0, 0],
      [0.6, 0],
      [-0.6, 0],
      [0, 0.6],
      [0, -0.6],
    ])
      if (dentro(q.x + a, q.y + b)) return false;
    return !p.caminhos?.some((c) => noCaminho(c, q, 0.35));
  }
  return i ? ambienteEm(an, q.x, q.y) !== undefined : true;
}
export function espalhar(
  p: Projeto,
  i: number,
  r: Ret,
  tipo: string,
  densidade: number,
  semente: number,
  giro = 0,
  medida?: Medida,
): Objeto[] {
  const s = Math.max(espaco(tipo, densidade, medida), Math.sqrt((r.w * r.h) / LIMITE)),
    sorte = sorteio(semente),
    nx = Math.max(1, Math.round(r.w / s)),
    ny = Math.max(1, Math.round(r.h / s)),
    sx = r.w / nx,
    sy = r.h / ny,
    l: Objeto[] = [],
    ja = p.andares[i].objetos.filter((o) => def(o)?.grupo === def({ tipo }).grupo);
  // uma por casa de uma grade, fora do centro: não faz fila nem amontoa
  for (let y = 0; y < ny; y++)
    for (let x = 0; x < nx; x++) {
      const a = sorte(),
        b = sorte(),
        q = {
          x: r.x + (x + 0.5 + (a - 0.5) * 0.75) * sx,
          y: r.y + (y + 0.5 + (b - 0.5) * 0.75) * sy,
        },
        o = nova(tipo, q, giro, sorte, medida);
      if (
        l.length < LIMITE &&
        livre(p, i, q, tipo) &&
        !ja.some((k) => Math.hypot(k.x - q.x, k.y - q.y) < s * 0.35)
      )
        l.push(o);
    }
  return l;
}
/** Encosta uma peça na outra ao longo dos pontos; plantas soltas seguem a densidade. */
export function enfileirar(
  p: Projeto,
  i: number,
  pts: Ponto[],
  tipo: string,
  densidade: number,
  semente: number,
  giro = 0,
  medida?: Medida,
): Objeto[] {
  const d = def({ tipo }),
    sorte = sorteio(semente),
    { u, v } = metade({ tipo, medida, escala: 1 } as Objeto),
    quarto = Math.round(giro / 90) % 2 !== 0,
    passo = Math.max(0.12, d.varia ? espaco(tipo, densidade, medida) : (quarto ? v : u) * 2),
    l: Objeto[] = [];
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1],
      b = pts[k],
      c = Math.hypot(b.x - a.x, b.y - a.y);
    if (c < 0.05) continue;
    const n = Math.max(1, d.varia ? Math.round(c / passo) : Math.ceil(c / passo - 0.15)),
      g = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    for (let j = 0; j < n && l.length < LIMITE; j++) {
      const t = (j + 0.5) / n,
        q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        o = nova(tipo, q, ((Math.round(g + giro) % 360) + 360) % 360, sorte, medida);
      if (!i || ambienteEm(p.andares[i], q.x, q.y) !== undefined) l.push(o);
    }
  }
  return l;
}
