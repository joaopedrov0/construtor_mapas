/** Mesas sob medida: o tampo e os pés têm sempre a mesma espessura, e as grandes ganham mais pés. */
import type { Pena } from './catalogo';

const TAMPO = '#8a5a34',
  PE = '#5f3d24',
  ALTO = 0.78,
  BAIXO = 0.71,
  /** maior vão entre os pés, em metros */ VAO = 2.6;

/** Posições de `de` até `ate`, sem passar do maior vão. */
export function apoios(de: number, ate: number): number[] {
  const n = Math.max(1, Math.ceil((ate - de) / VAO));
  return Array.from({ length: n + 1 }, (_, i) => de + ((ate - de) * i) / n);
}
export function mesaReta(p: Pena) {
  const x = p.larg / 2,
    z = p.prof / 2,
    /* meia grossura do pé */ e = Math.min(0.055, p.prof * 0.07),
    dx = x - e - 0.05,
    dz = z - e - 0.05;
  for (const a of apoios(-dx, dx))
    for (const b of apoios(-dz, dz)) p.cx('madeira', PE, a - e, 0, b - e, a + e, BAIXO, b + e);
  // travessas logo abaixo do tampo
  for (const s of [-1, 1]) {
    p.cx('madeira', PE, -dx, BAIXO - 0.1, s * dz - 0.018, dx, BAIXO, s * dz + 0.018);
    p.cx('madeira', PE, s * dx - 0.018, BAIXO - 0.1, -dz, s * dx + 0.018, BAIXO, dz);
  }
  p.cx('madeira', TAMPO, -x, BAIXO, -z, x, ALTO, z);
}
export function mesaRedonda(p: Pena) {
  const r = p.larg / 2,
    /* lados do círculo */ n = Math.min(72, Math.max(24, Math.round(r * 32))),
    coluna = Math.min(0.17, 0.06 + r * 0.07),
    /* anel de pés nas mesas que uma coluna só não segura */ anel = r > 1.3 ? r - 0.35 : 0;
  p.disco('madeira', PE, 0, 0, Math.min(0.6, r * 0.5), 0, 0.08, 18);
  p.disco('madeira', PE, 0, 0, coluna, 0.08, BAIXO - 0.06, 14);
  if (anel) {
    const k = Math.max(4, Math.ceil((2 * Math.PI * anel) / VAO));
    for (let i = 0; i < k; i++) {
      const a = ((i + 0.5) * 2 * Math.PI) / k;
      p.disco('madeira', PE, anel * Math.cos(a), anel * Math.sin(a), 0.06, 0, BAIXO - 0.06, 10);
    }
  }
  p.disco('madeira', PE, 0, 0, r * 0.94, BAIXO - 0.06, BAIXO, n);
  p.disco('madeira', TAMPO, 0, 0, r, BAIXO, ALTO - 0.002, n);
  p.roda('madeira', TAMPO, r, ALTO, n);
}
