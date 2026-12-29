/** Casas e torres do estilo Pintado, com faces de luz e de sombra, vistas do alto. */
import { css, mistura, sombra, type Rgb } from './pintura';

export const ESCURO: Rgb = [26, 18, 12],
  CLARO: Rgb = [255, 246, 220],
  LINHA = css(ESCURO, 0.78);
export type P = readonly (readonly number[])[];
export interface Mao {
  c: CanvasRenderingContext2D;
  parede: Rgb;
  telha: Rgb;
  ac: () => number;
  v: number;
}
export function face(c: CanvasRenderingContext2D, p: P, tinta: string | CanvasGradient, l = 0.9) {
  c.beginPath();
  p.forEach(([x, y]) => {
    c.lineTo(x, y);
  });
  c.closePath();
  c.fillStyle = tinta;
  c.fill();
  if (!l) return;
  c.strokeStyle = LINHA;
  c.lineWidth = l;
  c.stroke();
}
export const luz = (q: Rgb, k = 0.2) => css(mistura(q, CLARO, k)),
  breu = (q: Rgb, k = 0.45) => css(mistura(q, ESCURO, k));
/** Casa de duas águas. `x`,`y`: o canto de baixo, na frente. */
export function casa({ c, parede, telha, ac }: Mao, x: number, y: number, w: number) {
  const h = w * 0.42,
    a = w * 0.42,
    t = w * 0.38,
    tom = mistura(telha, ac() < 0.5 ? CLARO : ESCURO, ac() * 0.22),
    s = w * 0.2;
  sombra(c, x + w * 0.62, y - 1, w * 0.72, w * 0.22);
  face(
    c,
    [
      [x, y - s * 0.4],
      [x + a, y],
      [x + a, y - h],
      [x + a / 2, y - h - t - s * 0.2],
      [x, y - h - s * 0.4],
    ],
    luz(parede, 0.12),
  );
  face(
    c,
    [
      [x + a, y],
      [x + w, y - s],
      [x + w, y - s - h],
      [x + a, y - h],
    ],
    breu(parede),
  );
  face(
    c,
    [
      [x + a / 2 - 0.4, y - h - t - s * 0.2 - 0.6],
      [x + w - a / 2, y - h - t - s * 1.2],
      [x + w + 1, y - s - h + 1],
      [x + a + 0.6, y - h + 1.4],
    ],
    breu(tom, 0.2),
  );
  face(
    c,
    [
      [x + a / 2, y - h - t - s * 0.2 - 0.8],
      [x + a / 2 + 1.2, y - h - t - s * 0.2 - 0.8],
      [x + 0.2, y - h - s * 0.4 + 1.4],
      [x - 1.4, y - h - s * 0.4 + 0.6],
    ],
    luz(tom, 0.3),
  );
}
const redondo = (c: CanvasRenderingContext2D, x: number, r: number, q: Rgb) => {
  const g = c.createLinearGradient(x - r, 0, x + r, 0);
  g.addColorStop(0, luz(q, 0.1));
  g.addColorStop(0.3, luz(q, 0.34));
  g.addColorStop(1, breu(q, 0.6));
  return g;
};
/** Torre redonda, com telhado em cone ou ameias. `y`: o chão. */
export function torre(
  { c, parede, telha }: Mao,
  x: number,
  y: number,
  r: number,
  h: number,
  cone = 2.3,
) {
  const e = r * 0.36;
  sombra(c, x + r * 0.8, y, r * 1.9, r * 0.6);
  c.beginPath();
  c.moveTo(x - r, y - h);
  c.lineTo(x - r, y);
  c.ellipse(x, y, r, e, 0, Math.PI, 0, true);
  c.lineTo(x + r, y - h);
  c.closePath();
  c.fillStyle = redondo(c, x, r, parede);
  c.fill();
  c.strokeStyle = LINHA;
  c.lineWidth = 0.9;
  c.stroke();
  if (r > 3.5) {
    c.fillStyle = css(ESCURO, 0.8);
    c.fillRect(x - r * 0.3, y - h * 0.62, r * 0.28, r * 0.6);
  }
  if (cone) telhado(c, x, y - h, r * 1.28, r * cone, telha);
  else ameias(c, x, y - h, r * 1.16, parede);
}
function telhado(c: CanvasRenderingContext2D, x: number, y: number, r: number, h: number, q: Rgb) {
  c.beginPath();
  c.moveTo(x - r, y);
  c.quadraticCurveTo(x - r * 0.3, y - h * 0.42, x, y - h);
  c.quadraticCurveTo(x + r * 0.3, y - h * 0.42, x + r, y);
  c.ellipse(x, y, r, r * 0.36, 0, 0, Math.PI);
  c.closePath();
  c.fillStyle = redondo(c, x, r, q);
  c.fill();
  c.strokeStyle = LINHA;
  c.lineWidth = 0.9;
  c.stroke();
}
function ameias(c: CanvasRenderingContext2D, x: number, y: number, r: number, q: Rgb) {
  const h = r * 0.6;
  c.beginPath();
  c.ellipse(x, y - h, r, r * 0.36, 0, Math.PI, 0);
  c.lineTo(x + r, y);
  c.ellipse(x, y, r, r * 0.36, 0, 0, Math.PI);
  c.closePath();
  c.fillStyle = redondo(c, x, r, q);
  c.fill();
  c.strokeStyle = LINHA;
  c.lineWidth = 0.9;
  c.stroke();
  c.beginPath();
  c.ellipse(x, y - h, r * 0.72, r * 0.24, 0, 0, 7);
  c.fillStyle = css(ESCURO, 0.7);
  c.fill();
  c.fillStyle = css(ESCURO, 0.6);
  for (const k of [-0.55, 0, 0.55])
    c.fillRect(x + k * r - r * 0.1, y - h * 0.72 + r * 0.24, r * 0.2, h * 0.5);
}
