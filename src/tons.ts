/** Paleta das casas e telhados, igual na cidade e na região: vale para o mapa todo, para um bairro ou para um lugar. */
import * as THREE from 'three';
export interface Tons {
  parede?: string;
  telhado?: string;
  /** diferença de tonalidade entre as casas, de 0 a 1; vazio usa VARIA */ varia?: number;
}
export const TONS_NATURAIS: Record<'parede' | 'telhado', string> = {
  parede: '#d8c8a8',
  telhado: '#a4523a',
};
export const PALETAS: [string, Tons][] = [
  ['Variadas', {}],
  ['Cal e terracota', { parede: '#ece3d0', telhado: '#b5562f' }],
  ['Pedra e ardósia', { parede: '#a9a59b', telhado: '#4a5a70' }],
  ['Branco e azul', { parede: '#f1efe8', telhado: '#2f6fa8' }],
  ['Madeira e musgo', { parede: '#8a6a48', telhado: '#5d6f3c' }],
  ['Barro e palha', { parede: '#b98a5e', telhado: '#c9a655' }],
  ['Sombria', { parede: '#6b6670', telhado: '#33303c' }],
  ['Real', { parede: '#ddd0b4', telhado: '#6a3a7c' }],
];
const cor = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
export function tonsDe(v: unknown): Tons | undefined {
  if (!v || typeof v !== 'object') return;
  const q = v as Tons,
    parede = cor(q.parede),
    telhado = cor(q.telhado);
  return parede || telhado
    ? {
        ...(parede && { parede }),
        ...(telhado && { telhado }),
        ...(typeof q.varia === 'number' && q.varia >= 0 && q.varia <= 1 && q.varia !== VARIA
          ? { varia: q.varia }
          : {}),
      }
    : undefined;
}
/** O tom do bairro ou do lugar vale mais que o do mapa, parte por parte. */
export const soma = (mapa?: Tons, dele?: Tons): Tons | undefined =>
  mapa && dele ? { ...mapa, ...dele } : (dele ?? mapa);
export const iguais = (a?: Tons, b?: Tons) =>
  a?.parede === b?.parede && a?.telhado === b?.telhado && a?.varia === b?.varia;
/** Quanto uma casa difere da outra, quando o mapa não diz. */
export const VARIA = 0.6;
/** A cor escolhida em outra tonalidade: mais clara ou escura, mais viva ou apagada, puxando um pouco para o tom vizinho. `s` (0 a 1) é o sorteio da casa; `varia` de 0 (todas iguais) a 1. */
export function variada(c: string, s: number, k = new THREE.Color(), varia = VARIA): THREE.Color {
  const h = k.set(c).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace),
    sorte = (n: number) => {
      const v = Math.sin(s * 917.3 + n * 78.233) * 43758.5453;
      return (v - Math.floor(v) - 0.5) * 2 * varia;
    },
    folga = 0.24 * varia,
    l = Math.max(0.1 + folga, Math.min(0.93 - folga * 0.8, h.l));
  return k.setHSL(
    (h.h + sorte(1) * 0.035 + 1) % 1,
    Math.max(0, Math.min(1, h.s * (1 + sorte(2) * 0.4))),
    Math.max(0.06, Math.min(0.94, l + sorte(3) * 0.2)),
    THREE.SRGBColorSpace,
  );
}
