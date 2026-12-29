/** Sorteia um mundo inteiro: continentes, climas por latitude, serras, rios, países e cidades. A mesma semente dá o mesmo mundo. */
import { cristas, fbm } from '../regiao/terreno';
import type { Ponto } from '../regiao/modelo';
import {
  ALTU,
  CORES,
  LARG,
  nomePais,
  novoMundo,
  sortearNome,
  type Marco,
  type Mundo,
} from './modelo';
import { distancias, H, K, Papel, SH, SW, W } from './papel';
export interface Receita {
  semente: number;
  /** parte do papel que é terra, de 0 a 1 */ terra: number;
  /** 1 junta tudo em um continente; 4 espalha */ blocos: number;
  paises: number;
}
const passo = (a: number, b: number, v: number) => {
  v = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return v * v * (3 - 2 * v);
};
export function sorteio(s: number) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function gerar({ semente, terra, blocos, paises }: Receita): { m: Mundo; p: Papel } {
  const ac = sorteio(semente),
    p = new Papel(),
    m = novoMundo(),
    ox = ac() * 900,
    oy = ac() * 900,
    e = new Float32Array(W * H),
    f = 1.1 + blocos * 0.55,
    conta = new Uint32Array(1024);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const u = (i / W) * 1.5,
        v = j / H,
        bx = (Math.min(i, W - 1 - i) / W) * 1.5,
        by = Math.min(j, H - 1 - j) / H,
        du = (fbm(u * 2.6 + oy, v * 2.6 + 7, 4) - 0.5) * 0.5,
        dv = (fbm(u * 2.6 + 31, v * 2.6 + ox, 4) - 0.5) * 0.5,
        q =
          0.6 * fbm((u + du) * f + ox, (v + dv) * f + oy, 3) + 0.4 * fbm(u * 5 + oy, v * 5 + ox, 6),
        z =
          q -
          0.4 * (1 - passo(-0.02, 0.3, Math.min(bx, by) + (du + dv) * 0.55)) -
          0.5 * (1 - passo(0.015, 0.06, Math.min(bx, by))) -
          (blocos < 1.5 ? 0.35 * passo(0.15, 0.75, Math.hypot(u - 0.75, v - 0.5)) : 0);
      e[j * W + i] = z;
      conta[Math.max(0, Math.min(1023, Math.floor((z + 0.5) * 700)))]++;
    }
  let lim = 1023,
    s = 0;
  for (; lim > 0 && s < terra * W * H; lim--) s += conta[lim];
  const corte = lim / 700 - 0.5;
  for (let i = 0; i < e.length; i++)
    p.t[i] = Math.max(0, Math.min(255, 128 + (e[i] - corte) * 5200));
  const d = distancias(p.t),
    dist = (x: number, y: number) =>
      d[
        Math.max(0, Math.min(SH - 1, Math.floor((y / ALTU) * SH))) * SW +
          Math.max(0, Math.min(SW - 1, Math.floor((x / LARG) * SW)))
      ];
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const o = j * W + i;
      if (p.t[o] < 90) continue;
      const x = i / K,
        y = j / K,
        u = x / 1000,
        v = y / 1000,
        c = dist(x, y),
        lat = Math.abs(v - 0.5) * 2 + (fbm(u * 5 + 60, v * 5, 4) - 0.5) * 0.35,
        umido = fbm(u * 3.4 + ox + 40, v * 3.4 + oy, 4) + 0.12 * Math.exp(-c / 40),
        serra =
          cristas(u * 2.1 + oy, v * 2.1 + ox, 3) *
          (0.72 + 0.56 * fbm(u * 2.2 + 90, v * 2.2 + oy, 3));
      const mt = passo(0.63, 0.73, serra) * passo(6, 26, c),
        nv = passo(0.76, 0.86, lat),
        dz = passo(0.5, 0.42, umido) * passo(0.12, 0.24, lat) * passo(0.66, 0.54, lat),
        sv = passo(0.5, 0.56, umido) * passo(0.3, 0.2, lat),
        fl = passo(0.53, 0.59, umido) * passo(0.22, 0.32, lat) * passo(0.95, 0.85, lat);
      p.a[o * 4] = 255 * dz * (1 - nv);
      p.a[o * 4 + 1] = 255 * nv;
      p.a[o * 4 + 3] = 255 * passo(0.52, 0.46, umido) * (1 - dz) * (1 - nv);
      p.a[o * 4 + 2] =
        255 * passo(0.63, 0.67, umido) * passo(40, 14, c) * passo(0.7, 0.6, lat) * (1 - mt);
      p.b[o * 4] = 255 * mt;
      p.b[o * 4 + 1] = 255 * passo(0.5, 0.62, serra) * (1 - mt) * passo(4, 14, c);
      p.b[o * 4 + 2] = 255 * fl * (1 - mt);
      p.b[o * 4 + 3] = 255 * sv * (1 - mt);
    }
  // rios: descem das serras até a costa, seguindo a distância ao mar
  const longe = (l: Ponto[], q: Ponto, r: number) =>
      l.every((k) => Math.hypot(k.x - q.x, k.y - q.y) > r),
    fontes: Ponto[] = [];
  for (let k = 0; k < 4000 && fontes.length < 16; k++) {
    const q = { x: ac() * LARG, y: ac() * ALTU };
    if (p.camada('montanhas', q.x, q.y) > 0.5 && dist(q.x, q.y) > 38 && longe(fontes, q, 95)) {
      fontes.push(q);
      const l = [q];
      let g = ac() * 6;
      for (let n = 0; n < 90; n++) {
        const a = l[l.length - 1];
        let m = Infinity,
          b = a;
        for (let w = 0; w < 24; w++) {
          const t = (w / 24) * Math.PI * 2,
            c = { x: a.x + Math.cos(t) * 13, y: a.y + Math.sin(t) * 13 },
            z = dist(c.x, c.y) + 9 * fbm(c.x / 45 + 9, c.y / 45, 3) + 3 * Math.cos(t - g);
          if (z < m) {
            m = z;
            b = c;
          }
        }
        g += (ac() - 0.5) * 1.4;
        l.push(b);
        if (dist(b.x, b.y) < -3) break;
      }
      if (l.length > 3 && dist(l[l.length - 1].x, l[l.length - 1].y) < 0)
        m.linhas.push({
          id: 'r' + k,
          tipo: 'rio',
          largura: 2.6,
          pontos: l.filter((_, i) => i % 2 === 0 || i === l.length - 1),
        });
    }
  }
  // países: a terra mais próxima de cada centro, com fronteiras onduladas
  const centros: Ponto[] = [];
  for (let raio = 420; centros.length < paises && raio > 60; raio *= 0.86)
    for (let k = 0; k < 500 && centros.length < paises; k++) {
      const q = { x: ac() * LARG, y: ac() * ALTU };
      if (dist(q.x, q.y) > 22 && longe(centros, q, raio)) centros.push(q);
    }
  const usados: string[] = [];
  centros.forEach((_, i) => {
    const nome = nomePais(ac, usados);
    usados.push(nome);
    m.paises.push({ n: i + 1, nome, cor: CORES[i % CORES.length] });
  });
  const soma = centros.map(() => ({ n: 0, m: -1, x: 0, y: 0 })),
    marca = new Uint32Array(centros.length);
  if (centros.length)
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const o = j * W + i;
        if (p.t[o] < 60) continue;
        const x = i / K,
          y = j / K,
          a = x + (fbm(x / 70, y / 70, 4) - 0.5) * 130,
          b = y + (fbm(x / 70 + 30, y / 70, 4) - 0.5) * 130;
        let md = 330,
          n = 0;
        centros.forEach((c, k) => {
          const z = Math.hypot(c.x - a, c.y - b);
          if (z < md) {
            md = z;
            n = k + 1;
          }
        });
        p.p[o] = n;
        if (n && p.t[o] > 127) {
          const q = soma[n - 1],
            z =
              Math.min(70, dist(x, y)) -
              Math.hypot(centros[n - 1].x - x, centros[n - 1].y - y) * 0.12;
          q.n++;
          marca[n - 1]++;
          if (z > q.m) {
            q.m = z;
            q.x = x;
            q.y = y;
          }
        }
      }
  // capitais e cidades, de preferência no litoral, e os nomes dos países
  const cidades: Ponto[] = [],
    nomes: string[] = [],
    poe = (tipo: Marco['tipo'], x: number, y: number, nome: string, d: Partial<Marco> = {}) =>
      m.marcos.push({ id: `${tipo}${m.marcos.length}`, tipo, x, y, nome, ...d });
  m.paises.forEach((c, k) => {
    const q = soma[k];
    if (!q.n) return;
    const quer = q.n > 12000 ? 4 : q.n > 4000 ? 3 : 1;
    let feitas = 0;
    for (let n = 0; n < 2500 && feitas < quer; n++) {
      const x = ac() * LARG,
        y = ac() * ALTU,
        z = dist(x, y);
      if (
        p.pais(x, y) !== c.n ||
        z < 9 ||
        z > (n < 1800 ? 26 : 200) ||
        p.camada('montanhas', x, y) > 0.3 ||
        (Math.abs(x - q.x) < c.nome.length * 13 + 34 && Math.abs(y - q.y) < 36) ||
        !longe(cidades, { x, y }, 62)
      )
        continue;
      cidades.push({ x, y });
      const nome = sortearNome('cidade', nomes, ac);
      nomes.push(nome);
      poe(
        !feitas ? 'capital' : feitas === 1 && z < 26 ? 'porto' : ac() < 0.5 ? 'cidade' : 'vila',
        x,
        y,
        nome,
      );
      feitas++;
    }
    if (q.n > 2500)
      poe('nome', q.x, q.y, c.nome, {
        tamanho: +Math.max(0.6, Math.min(1.7, Math.sqrt(q.n) / 16 / c.nome.length)).toFixed(1),
        arco: +((ac() - 0.5) * 0.5).toFixed(2),
      });
  });
  // mares: o ponto mais longe da costa, duas vezes
  const canto = (
    [
      [1370, ALTU - 140],
      [1370, 150],
      [130, 150],
    ] as const
  )
    .map(([x, y]) => ({ x, y, z: dist(x, y) }))
    .sort((a, b) => a.z - b.z)[0];
  poe('rosa', canto.x, canto.y, '');
  const mares: Ponto[] = [];
  for (const nome of ['Oceano Velho', 'Mar das Brumas']) {
    let z = -45,
      q: Ponto | null = null;
    for (let j = 14; j < SH - 14; j += 3)
      for (let i = 50; i < SW - 50; i += 3) {
        const v = Math.max(d[j * SW + i], d[j * SW + i - 48] + 20, d[j * SW + i + 48] + 20),
          c = { x: (i / SW) * LARG, y: (j / SH) * ALTU },
          b = Math.min(c.x - 130, LARG - 130 - c.x, c.y - 40, ALTU - 60 - c.y);
        const w = Math.max(v, -b);
        if (w < z && longe(mares, c, 420) && longe([canto], c, 235)) {
          z = w;
          q = c;
        }
      }
    if (q) {
      mares.push(q);
      poe('mar', q.x, q.y, nome, { tamanho: 1.25, arco: 0.2 });
    }
  }
  for (let k = 0; k < 400; k++) {
    const x = 100 + ac() * 1300,
      y = 100 + ac() * (ALTU - 200);
    if (
      dist(x, y) < -48 &&
      longe(
        m.marcos.filter((q) => q.tipo !== 'capital'),
        { x, y },
        170,
      )
    ) {
      poe(m.marcos.some((q) => q.tipo === 'navio') ? 'serpente' : 'navio', x, y, '');
      if (m.marcos[m.marcos.length - 1].tipo === 'serpente') break;
    }
  }
  m.nome = `Terras de ${nomePais(ac, usados)}`;
  return { m, p };
}
