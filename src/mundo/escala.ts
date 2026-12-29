/** Barra de escala: fica onde o usuário a deixar. */
import { ALTU, LARG, type Mundo } from './modelo';
import { FONTE } from './letras';
import type { Tons } from './simbolos';

const VALORES = [10, 25, 50, 100, 250, 500, 1000, 2000, 5000];
/** Canto esquerdo da barra, tamanho de cada parte no papel e quanto ela vale. */
export function medidas(m: Pick<Mundo, 'km' | 'regua'>) {
  const longe = (v: number) => Math.abs((v * LARG) / m.km - 55),
    n = VALORES.reduce((a, b) => (longe(b) < longe(a) ? b : a));
  return { n, w: (n * LARG) / m.km, x: m.regua?.x ?? 44, y: m.regua?.y ?? ALTU - 44 };
}
/** O ponto do papel está em cima da barra? */
export function naEscala(m: Mundo, p: { x: number; y: number }) {
  if (!m.escala) return false;
  const { x, y, w } = medidas(m);
  return p.x > x - 8 && p.x < x + w * 4 + 12 && p.y > y - 20 && p.y < y + 12;
}
export function desenharEscala(c: CanvasRenderingContext2D, m: Mundo, t: Tons) {
  const { n, w, x, y } = medidas(m),
    letra = t.letra ?? t.tinta;
  c.font = `600 11px ${FONTE}`;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? t.parede : t.tinta;
    c.fillRect(x + i * w, y, w, 5);
  }
  c.strokeStyle = t.tinta;
  c.lineWidth = 1.2;
  c.strokeRect(x, y, w * 4, 5);
  for (const i of [0, 2, 4]) {
    const s = (n * i).toLocaleString('pt-BR') + (i === 4 ? ' km' : '');
    c.lineWidth = 3;
    c.strokeStyle = t.haloMar ?? t.halo ?? t.papel;
    c.strokeText(s, x + i * w, y - 5);
    c.fillStyle = letra;
    c.fillText(s, x + i * w, y - 5);
  }
}
