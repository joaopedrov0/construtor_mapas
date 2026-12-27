/** O papel enrolado em um globo: 1500 unidades dão a volta e 1000 vão de um polo ao outro. As formas ficam certas perto dos 41 graus. */
import type { Ponto } from '../regiao/modelo';
import { ALTU, LARG } from './modelo';
export interface Olhar {
  lon: number;
  lat: number;
}
const DOIS = Math.PI * 2;
/** Ponto do papel no globo de raio 1 visto de frente, com y para baixo. `z` negativo é o outro lado; `e` e `s` são o leste e o sul do lugar na tela, e `c` o cosseno da latitude. */
export function noGlobo(o: Olhar, x: number, y: number) {
  const l = (x / LARG - 0.5) * DOIS - o.lon,
    f = (0.5 - y / ALTU) * Math.PI,
    cl = Math.cos(l),
    sl = Math.sin(l),
    c = Math.cos(f),
    s = Math.sin(f),
    ct = Math.cos(o.lat),
    st = Math.sin(o.lat);
  return {
    x: c * sl,
    y: -(s * ct - c * cl * st),
    z: s * st + c * cl * ct,
    ex: cl,
    ey: -(sl * st),
    sx: s * sl,
    sy: c * ct + s * cl * st,
    c,
  };
}
/** O contrário: do globo para o papel. Fora do globo, nada. */
export function doGlobo(o: Olhar, x: number, y: number): Ponto | null {
  const r = x * x + y * y;
  if (r >= 1) return null;
  const z = Math.sqrt(1 - r),
    v = -y,
    ct = Math.cos(o.lat),
    st = Math.sin(o.lat),
    Y = v * ct + z * st,
    Z = z * ct - v * st,
    l = (Math.atan2(x, Z) + o.lon) / DOIS + 0.5;
  return {
    x: (l - Math.floor(l)) * LARG,
    y: (0.5 - Math.asin(Math.max(-1, Math.min(1, Y))) / Math.PI) * ALTU,
  };
}
/** Diâmetro do planeta, em km, para um mapa com esta largura. */
export const diametro = (km: number) => (km * 4) / 3 / Math.PI;
