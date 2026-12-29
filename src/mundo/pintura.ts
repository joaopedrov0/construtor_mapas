/** Natureza do estilo Pintado. Montanhas nascem de um relevo de verdade, visto inclinado e iluminado da esquerda; árvores são volumes sombreados. */
import { cristas, fbm } from '../regiao/terreno';
import type { Tons } from './simbolos';

export type Rgb = [number, number, number];
export const cor = (h: string): Rgb => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
export const mistura = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
export const css = (c: Rgb, a = 1) =>
  `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(' ')} / ${String(a)})`;
const prende = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  passo = (a: number, b: number, v: number) => {
    const k = prende((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  };
const PRETO: Rgb = [24, 18, 14],
  BRANCO: Rgb = [255, 255, 255];

/** Mancha escura no chão, puxada para o lado contrário da luz. */
export function sombra(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, 'rgb(20 15 8 / 0.5)');
  g.addColorStop(0.55, 'rgb(20 15 8 / 0.32)');
  g.addColorStop(1, 'rgb(20 15 8 / 0)');
  c.fillStyle = g;
  c.fillRect(-rx, -rx, 2 * rx, 2 * rx);
  c.restore();
}

// ---- relevo
interface Forma {
  /** altura em uma posição de -1 a 1 */ h: (u: number, v: number) => number;
  /** cor antes da luz. `h` altura, `l` quanto a face olha para cima */
  tinta: (u: number, v: number, h: number, l: number) => Rgb;
  /** quanto a cor ignora a luz, como a lava */ brilho?: (u: number, v: number) => number;
  /** pixels de altura por unidade, em partes do desenho */ alto: number;
  escuro: Rgb;
}
/** Grade de alturas, com sobra de um ponto em volta para as inclinações. */
function alturas(n: number, h: Forma['h']) {
  const g = new Float32Array((n + 2) * (n + 2));
  for (let i = 0; i < g.length; i++) {
    const x = i % (n + 2),
      y = (i - x) / (n + 2);
    g[i] = Math.max(0, h(((x - 1) / (n - 1)) * 2 - 1, ((y - 1) / (n - 1)) * 2 - 1));
  }
  return g;
}
/** Luz de uma face: vem da esquerda, do alto e um pouco de trás de quem olha. */
function luzEm(g: Float32Array, o: number, n: number) {
  const k = n * 0.27,
    dx = (g[o + 1] - g[o - 1]) * k,
    dy = (g[o + n + 2] - g[o - n - 2]) * k,
    t = Math.hypot(dx, dy, 1),
    vale = (g[o + 1] + g[o - 1] + g[o + n + 2] + g[o - n - 2]) / 4 - g[o];
  return {
    luz: prende((dx * 0.95 - dy * 0.12 + 0.42) / t + 0.16 - vale * n * 0.4, 0, 1.15),
    plano: 1 / t,
  };
}
/** Pinta o relevo de frente para trás: o que está na frente tapa o que está atrás. */
function pintarRelevo(px: ImageData, f: Forma) {
  const S = px.width,
    n = Math.round(S * 0.72),
    g = alturas(n, f.h),
    { data } = px;
  const coluna = (x: number) => {
    const i = Math.round((x / (S - 1)) * (n - 1));
    let topo = S,
      fino = S,
      perfil = false;
    for (let j = n - 1; j >= 0; j--) {
      const o = (j + 1) * (n + 2) + i + 1,
        h = g[o],
        yf = S * (0.7 + (j / n) * 0.27 - h * f.alto),
        y = Math.round(yf);
      if (y >= topo || h < 0.012) continue;
      const u = (i / (n - 1)) * 2 - 1,
        v = (j / (n - 1)) * 2 - 1,
        { luz, plano } = luzEm(g, o, n),
        aceso = f.brilho?.(u, v) ?? 0,
        base = f.tinta(u, v, h, plano),
        frio = mistura(base, f.escuro, 0.78 * (1 - luz)),
        c = mistura(frio, BRANCO, Math.max(0, luz - 0.78) * 0.5).map(
          (q, k) => q + (base[k] - q) * aceso,
        );
      const a = 255 * passo(0.015, 0.13, h);
      for (let q = Math.max(0, y); q < topo; q++) data.set([c[0], c[1], c[2], a], (q * S + x) * 4);
      topo = y;
      fino = yf;
      perfil = h > 0.1;
    }
    if (perfil) contorno(data, S, x, fino);
  };
  for (let x = 0; x < S; x++) coluna(x);
}
/** Linha fina e escura no alto, para a montanha se soltar do fundo. */
function contorno(data: Uint8ClampedArray, S: number, x: number, topo: number) {
  const e = Math.max(1.2, S / 150),
    fim = Math.round(topo);
  for (let q = Math.max(0, Math.floor(topo - e)); q < fim; q++) {
    const cobre = Math.min(1, q + 1 - (topo - e));
    data.set([PRETO[0], PRETO[1], PRETO[2], 190 * cobre], (q * S + x) * 4);
  }
}
/** Um ou mais picos com vales que descem deles. */
function montanha(v: number) {
  const s = v * 7.3 + 3,
    r = (k: number) => fbm(s * 3.1 + k * 5.7, k * 9.1 + s, 2) - 0.5,
    picos = [
      [r(1) * 0.3, r(2) * 0.2, 1, 0.94],
      [0.36 + r(3) * 0.3, 0.28 + r(4) * 0.4, 0.52 + r(5) * 0.3, 0.6],
      [-0.4 + r(6) * 0.3, 0.3 + r(7) * 0.4, 0.44 + r(8) * 0.3, 0.55],
    ];
  return (u: number, w: number) => {
    const du = (fbm(u * 2.2 + s, w * 2.2, 3) - 0.5) * 0.3,
      dw = (fbm(u * 2.2, w * 2.2 + s, 3) - 0.5) * 0.3,
      cone = Math.max(
        ...picos.map(([x, y, h, raio]) => {
          const d = Math.hypot(u + du - x, (w + dw - y) * 1.06) / raio;
          return d < 1 ? h * (1 - d) ** 1.06 : 0;
        }),
      ),
      sulco = cristas(u * 1.25 + s, w * 0.95 + s, 3),
      grao = fbm(u * 9 + s, w * 9, 3) - 0.5;
    return cone * (0.82 + 0.26 * sulco) + cone * (1 - cone) * ((sulco - 0.4) * 0.62 + grao * 0.13);
  };
}
/** Camadas da rocha: riscos quase deitados, tortos. */
const veios = (u: number, w: number, h: number) =>
  fbm(u * 5 + 7 + h * 3, h * 13 + w * 2, 3) * 0.55 + fbm(u * 17 + h * 6, w * 5 + h * 4, 2) * 0.45;
function rocha(t: Tons, nevada: boolean): Forma['tinta'] {
  const luz = cor(t.luz),
    fundo = cor(t.sombra),
    pe = mistura(cor(t.papel), luz, 0.35),
    gelo: Rgb = [240, 246, 250];
  return (u, w, h, plano) => {
    const pedra = mistura(luz, fundo, passo(0.4, 0.75, veios(u, w, h)) * 0.62),
      c = mistura(pe, pedra, passo(0.02, 0.24, h));
    if (!nevada) return mistura(c, BRANCO, passo(0.72, 1, h) * 0.22);
    const neve = passo(0.1, 0.3, h + (fbm(u * 6, w * 6, 3) - 0.5) * 0.3) * passo(0.2, 0.42, plano);
    return mistura(c, gelo, neve);
  };
}
function vulcao(t: Tons, v: number): Forma {
  const base = montanha(v + 20),
    boca = (u: number, w: number) => Math.hypot(u - 0.02, w * 1.1 + 0.02),
    rio = (u: number, w: number) => {
      const d = boca(u, w),
        a = Math.atan2(u, w + 0.05) + (fbm(d * 7 + v, 3, 3) - 0.5) * 1.1,
        perto = Math.min(Math.abs(a - 0.5), Math.abs(a + 0.35), Math.abs(a + 1.15));
      return d < 0.13 ? 1 : passo(0.05 / d, 0.018 / d, perto) * passo(0.74, 0.5, d);
    };
  return {
    h: (u, w) => {
      const d = boca(u, w),
        cone = Math.max(0, 1 - d / 0.95) ** 0.92;
      return Math.min(cone * 0.92 + base(u, w) * 0.16, 0.78) * (0.8 + 0.2 * passo(0.04, 0.17, d));
    },
    tinta: (u, w, h) =>
      mistura(
        mistura(cor(t.papel), [92, 74, 66], passo(0.02, 0.2, h)),
        mistura([232, 74, 20], [255, 190, 70], passo(0.12, 0.03, boca(u, w))),
        rio(u, w),
      ),
    brilho: (u, w) => rio(u, w) * 0.85,
    alto: 0.72,
    escuro: [28, 20, 20],
  };
}
function colina(t: Tons, v: number): Forma {
  const s = v * 5.1 + 2,
    grama = cor(t.colina),
    mata = cor(t.mata);
  return {
    h: (u, w) =>
      Math.max(0, 1 - Math.hypot(u, w * 1.15)) ** 0.85 *
      (0.62 + 0.5 * fbm(u * 1.7 + s, w * 1.7, 3)),
    tinta: (u, w) => mistura(grama, mata, passo(0.42, 0.7, fbm(u * 5 + s, w * 5, 3)) * 0.4),
    alto: 0.36,
    escuro: mistura(mata, PRETO, 0.5),
  };
}
function relevo(nome: string, v: number, t: Tons): Forma | null {
  if (nome === 'vulcao') return vulcao(t, v);
  if (nome === 'colina') return colina(t, v);
  if (nome !== 'montanha' && nome !== 'nevada') return null;
  const nevada = nome === 'nevada';
  return {
    h: montanha(v + (nevada ? 9 : 0)),
    tinta: rocha(t, nevada),
    alto: 0.6,
    escuro: nevada ? [84, 100, 122] : mistura(cor(t.sombra), PRETO, 0.62),
  };
}

// ---- árvores
interface Copa {
  x: number;
  y: number;
  r: number;
}
type Ac = () => number;
/** Copa feita de tufos, dos mais escuros atrás aos mais claros na frente e à esquerda. */
function tufos(c: CanvasRenderingContext2D, base: Rgb, { x, y, r }: Copa, ac: Ac, n: number) {
  const escuro = mistura(base, PRETO, 0.62),
    claro = mistura(base, [236, 232, 130], 0.42),
    bola = (u: number, w: number, q: number, tinta: string) => {
      c.fillStyle = tinta;
      c.beginPath();
      c.arc(u, w, q, 0, 7);
      c.fill();
    },
    beira = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * 6.28 + ac() * 0.4,
        d = r * (0.62 + ac() * 0.12);
      return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.92, r * (0.34 + ac() * 0.1)];
    });
  for (const [u, w, q] of beira) bola(u, w, q + r * 0.08, css(PRETO));
  for (const [u, w, q] of beira) bola(u, w, q, css(escuro));
  bola(x, y, r * 0.75, css(escuro));
  for (let i = 0; i < n; i++) {
    const k = i / n,
      a = ac() * 6.28,
      d = Math.sqrt(ac()) * r * (0.78 - k * 0.3);
    bola(
      x + Math.cos(a) * d - r * 0.24 * k,
      y + Math.sin(a) * d - r * 0.28 * k,
      r * (0.24 - k * 0.14),
      css(mistura(escuro, claro, 0.12 + k * 0.78), 0.8),
    );
  }
}
function tronco(c: CanvasRenderingContext2D, x: number, y: number, h: number, l: number) {
  c.fillStyle = '#4a3322';
  c.fillRect(x - l / 2, y - h, l, h);
  c.fillStyle = 'rgb(0 0 0 / 0.35)';
  c.fillRect(x, y - h, l / 2, h);
}
/** Pinheiro: andares de galhos, de baixo para cima, cada um tapando o de baixo. */
function pinheiro(c: CanvasRenderingContext2D, base: Rgb, ac: Ac) {
  tronco(c, 50, 97, 14, 7);
  const andar = (y: number, w: number, h: number) => {
    c.beginPath();
    c.moveTo(50, y - h);
    c.quadraticCurveTo(50 + w * 0.42, y - h * 0.35, 50 + w, y);
    for (let i = 1; i < 8; i++)
      c.lineTo(
        50 + w * (1 - i / 4),
        y + (i % 2 ? 5 : 1) + ac() * 2 + 3 * Math.sin((i / 8) * Math.PI),
      );
    c.lineTo(50 - w, y);
    c.quadraticCurveTo(50 - w * 0.42, y - h * 0.35, 50, y - h);
    c.closePath();
  };
  for (const [y, w, h] of [
    [84, 27, 42],
    [64, 23, 38],
    [45, 18, 32],
    [27, 12, 23],
  ]) {
    const g = c.createLinearGradient(50 - w, y, 50 + w, y - h * 0.2);
    g.addColorStop(0, css(mistura(base, [226, 230, 130], 0.4)));
    g.addColorStop(0.45, css(base));
    g.addColorStop(1, css(mistura(base, PRETO, 0.66)));
    andar(y, w, h);
    c.strokeStyle = css(PRETO, 0.9);
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = g;
    c.fill();
  }
}
function seca(c: CanvasRenderingContext2D, ac: Ac) {
  const galho = (x: number, y: number, a: number, l: number, e: number) => {
    const u = x + Math.cos(a) * l,
      w = y + Math.sin(a) * l;
    for (const [tinta, extra] of [
      ['rgb(24 18 14 / 0.8)', 2],
      ['#7a6552', 0],
    ] as const) {
      c.strokeStyle = tinta;
      c.lineWidth = e + extra;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, w);
      c.stroke();
    }
    if (e < 2.4) return;
    for (const s of [-1, 1])
      galho(u, w, a + s * (0.35 + ac() * 0.4), l * (0.6 + ac() * 0.2), e * 0.6);
  };
  galho(50, 96, -Math.PI / 2 + (ac() - 0.5) * 0.2, 30, 7);
}
function duna(c: CanvasRenderingContext2D, t: Tons, ac: Ac) {
  const areia = cor(t.areia);
  for (const [x, y, w] of [
    [4, 62, 58],
    [34, 86, 62],
  ]) {
    const topo = y - 15 - ac() * 6,
      meio = x + w * (0.4 + ac() * 0.15);
    for (const [fim, tinta] of [
      [x, mistura(areia, BRANCO, 0.45)],
      [x + w, mistura(areia, PRETO, 0.42)],
    ] as const) {
      const g = c.createLinearGradient(0, topo, 0, y);
      g.addColorStop(0, css(tinta, 0.75));
      g.addColorStop(1, css(tinta, 0));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(fim, y);
      c.quadraticCurveTo((fim + meio) / 2, topo + 2, meio, topo);
      c.quadraticCurveTo(meio + 6, y - 6, meio + 2, y);
      c.fill();
    }
  }
}
function planta(nome: string, c: CanvasRenderingContext2D, t: Tons, ac: Ac): boolean {
  switch (nome) {
    case 'arvore':
      sombra(c, 58, 90, 36, 11);
      tronco(c, 50, 95, 28, 8);
      tufos(c, cor(t.mata), { x: 50, y: 46, r: 33 }, ac, 90);
      return true;
    case 'selva':
      sombra(c, 58, 90, 42, 12);
      tronco(c, 50, 95, 24, 8);
      for (const [x, y, r] of [
        [66, 50, 25],
        [32, 52, 25],
        [50, 34, 27],
      ])
        tufos(c, cor(t.selva), { x, y, r }, ac, 55);
      return true;
    case 'pinho':
      sombra(c, 60, 91, 36, 10);
      pinheiro(c, cor(t.mata), ac);
      return true;
    case 'galho':
      sombra(c, 57, 94, 24, 6);
      seca(c, ac);
      return true;
    case 'duna':
      duna(c, t, ac);
      return true;
    default:
      return false;
  }
}
/** Pinta a natureza do estilo. Falso: não é daqui. */
export function pintar(nome: string, v: number, t: Tons, k: HTMLCanvasElement, ac: Ac): boolean {
  const c = k.getContext('2d'),
    f = relevo(nome, v, t);
  if (!c) return false;
  if (!f) return planta(nome, c, t, ac);
  const px = c.createImageData(k.width, k.height);
  pintarRelevo(px, f);
  c.putImageData(px, 0, 0);
  // a sombra vai por trás do que já foi pintado
  c.globalCompositeOperation = 'destination-over';
  sombra(c, 60, 87, 40, nome === 'colina' ? 6 : 11);
  return true;
}
