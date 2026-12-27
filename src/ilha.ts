/** Onde o mapa fica e o recorte da ilha no céu. Sem three: a cidade usa isto também em um worker. */
export type Onde = 'ceu' | 'mar';
export const ondeDe = (v: unknown): Onde | undefined =>
  v === 'ceu' || v === 'mar' ? v : undefined;
/** Raio da ilha em cada direção, em partes do lado do mapa: um quadrado de cantos bem redondos, com a beira recortada. */
export function raioIlha(a: number) {
  const c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a));
  return (
    (0.478 / (c ** 3.4 + s ** 3.4) ** (1 / 3.4)) *
    (0.955 + 0.022 * Math.sin(a * 5 + 1) + 0.014 * Math.sin(a * 11 + 2) + 0.009 * Math.sin(a * 23))
  );
}
/** Fora da ilha? `folga` em metros para dentro. */
export const foraDaIlha = (
  onde: Onde | undefined,
  lado: number,
  x: number,
  y: number,
  folga = 0,
) => {
  if (onde !== 'ceu') return false;
  const u = x - lado / 2,
    v = y - lado / 2;
  return Math.hypot(u, v) > raioIlha(Math.atan2(v, u)) * lado - folga;
};
