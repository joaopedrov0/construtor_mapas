/** Sorteia uma cidade inteira: água, colina do castelo, ruas, muralha, bairros e lugares. */
import { fbm } from '../regiao/terreno';
import { sorteio } from '../mundo/gerador';
import { aoTrecho, Chao, N } from './chao';
import { RAIO } from './casario';
import {
  anda,
  LARGURA,
  nomeBairro,
  nomeCidade,
  nomeMarco,
  novaCidade,
  traco,
  type Bairro,
  type Cidade,
  type Ponto,
  type TipoBairro,
  type TipoMarco,
  type TipoVia,
} from './modelo';
export type Agua = 'nenhuma' | 'rio' | 'mar';
export interface Receita {
  semente: number;
  lado: number;
  agua: Agua;
  muralha: boolean;
  /** de que lado fica o mar, ou para onde corre o rio, em radianos */ rumo?: number;
  nome?: string;
  /** nasce em terra vulcânica */ vulcanica?: boolean;
}
const passo = (a: number, b: number, v: number) => {
  v = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return v * v * (3 - 2 * v);
};
export function gerar(r: Receita): { c: Cidade; t: Chao } {
  const g = sortear(r);
  if (r.vulcanica) g.t.vulcanizar();
  return g;
}
function sortear({ semente, lado, agua, muralha, rumo, nome }: Receita): {
  c: Cidade;
  t: Chao;
} {
  const ac = sorteio(semente),
    c = novaCidade(lado),
    t = new Chao(lado),
    vila = lado < 900,
    R = lado * (vila ? 0.3 : 0.35),
    g0 = rumo ?? ac() * Math.PI * 2,
    u = { x: Math.cos(g0), y: Math.sin(g0) },
    C = {
      x: lado / 2 + (agua === 'mar' ? u.x * lado * 0.08 : 0),
      y: lado / 2 + (agua === 'mar' ? u.y * lado * 0.08 : 0),
    },
    ox = ac() * 900,
    oy = ac() * 900,
    gc = g0 + Math.PI + (ac() - 0.5) * 0.9;
  c.nome = nome ?? nomeCidade(ac);
  const castelo = { x: C.x + Math.cos(gc) * R * 0.66, y: C.y + Math.sin(gc) * R * 0.66 },
    pol = (g: number, r: number): Ponto => ({ x: C.x + Math.cos(g) * r, y: C.y + Math.sin(g) * r }),
    via = (tipo: TipoVia, pontos: Ponto[], n?: string, largura = LARGURA[tipo]) => {
      if (pontos.length > 1)
        c.vias.push({ id: `g${c.vias.length}`, tipo, pontos, largura, ...(n ? { nome: n } : {}) });
    };
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = t.m(i),
        y = t.m(j),
        o = j * N + i;
      let h = 4 + fbm(x / 260 + ox, y / 260 + oy, 4) * 9;
      if (!vila)
        h += 17 * (1 - passo(R * 0.12, R * 0.46, Math.hypot(x - castelo.x, y - castelo.y)));
      if (agua === 'mar') {
        const d =
          (x - C.x) * u.x +
          (y - C.y) * u.y -
          R * 0.82 +
          (fbm(x / 170 + ox, y / 170 + oy, 5) - 0.5) * 150 * (lado / 1200);
        h = d > 0 ? -0.4 - Math.min(9, d * 0.09) : h * passo(0, 90, -d) + 1.6 * passo(0, 8, -d);
      }
      t.h[o] = h;
    }
  if (agua === 'rio') {
    const n = { x: -u.y, y: u.x },
      off = R * (0.36 + ac() * 0.16) * (ac() < 0.5 ? 1 : -1),
      w = lado * 0.75,
      l: Ponto[] = [];
    for (let k = -3; k <= 3; k++) {
      const s = (k / 3) * w,
        z = off + Math.sin(k * 1.3 + ac()) * lado * 0.035;
      l.push({ x: C.x + u.x * s + n.x * z, y: C.y + u.y * s + n.y * z });
    }
    via('rio', l, undefined, vila ? 13 : 20 + lado / 200);
  }
  t.cavar(c);
  const seco = (p: Ponto) => t.em(p.x, p.y) > 0.8,
    dentro = (p: Ponto) => p.x >= 0 && p.y >= 0 && p.x <= lado && p.y <= lado;

  // avenidas do centro para fora, que viram estradas depois da muralha
  const k = vila ? 3 : lado > 1800 ? 6 : 5,
    raios: number[] = [];
  for (let i = 0; i < k; i++) {
    const g = gc + 0.5 + ((i + (ac() - 0.5) * 0.35) / k) * Math.PI * 2,
      l: Ponto[] = [{ ...C }];
    raios.push(g);
    let fim = false;
    for (const r of [0.35, 0.7, 1.04]) {
      const p = pol(g + (ac() - 0.5) * 0.14, R * r);
      if (agua === 'mar' && !seco(p)) {
        fim = true;
        break;
      }
      l.push(p);
    }
    via('avenida', l, i < 2 ? ['Rua Direita', 'Via Real'][i] : undefined, vila ? 6.5 : 9);
    if (!fim) {
      const p = l[l.length - 1],
        f: Ponto[] = [p];
      let q = p;
      for (let s = 0; s < 20; s++) {
        q = {
          x: q.x + Math.cos(g + (fbm(s / 3 + i * 9, oy, 2) - 0.5) * 0.7) * lado * 0.06,
          y: q.y + Math.sin(g + (fbm(s / 3 + i * 9, oy, 2) - 0.5) * 0.7) * lado * 0.06,
        };
        if (agua === 'mar' && !seco(q)) break;
        f.push({ x: Math.max(0, Math.min(lado, q.x)), y: Math.max(0, Math.min(lado, q.y)) });
        if (!dentro(q)) break;
      }
      via('estrada', f);
    }
  }
  const anel = (r: number, n: number, tipo: TipoVia, treme: number) => {
    const l = Array.from({ length: n }, (_, i) =>
        pol((i / n) * Math.PI * 2 + 0.2, R * r * (1 + (ac() - 0.5) * treme)),
      ),
      arcos: Ponto[][] = [[]];
    const bom = (p: Ponto) => dentro(p) && (agua !== 'mar' || seco(p));
    let ini = l.findIndex((p) => !bom(p));
    const fecha = ini < 0;
    ini = Math.max(0, ini);
    for (let i = 0; i < n; i++) {
      const p = l[(ini + i) % n];
      if (bom(p)) arcos[arcos.length - 1].push(p);
      else if (arcos[arcos.length - 1].length) arcos.push([]);
    }
    if (fecha) arcos[0].push({ ...arcos[0][0] });
    arcos.forEach((a) => via(tipo, a));
  };
  if (!vila) {
    anel(0.42, 12, 'rua', 0.1);
    if (lado > 1800) anel(0.72, 18, 'rua', 0.07);
  }
  if (muralha) anel(1, 16, 'muralha', 0.06);

  // bairros
  const usados: string[] = [],
    cria = (tipo: TipoBairro): number => {
      const b: Bairro = { n: c.bairros.length + 1, nome: nomeBairro(tipo, usados, ac), tipo };
      usados.push(b.nome);
      c.bairros.push(b);
      return b.n;
    },
    praca = cria('praca'),
    comercio = cria('comercial'),
    casas = Array.from({ length: vila ? 1 : lado > 1800 ? 5 : 3 }, () => cria('comum')),
    nobre = vila ? 0 : cria('nobre'),
    sagrado = vila ? 0 : cria('sagrado'),
    militar = vila ? 0 : cria('militar'),
    pobre = cria('pobre'),
    porto = agua === 'mar' ? cria('porto') : 0,
    jardim = lado > 900 ? cria('jardim') : 0,
    volta = (g: number) => Math.atan2(Math.sin(g), Math.cos(g)),
    rp = vila ? 17 : 24 + lado / 130,
    saidas = c.vias.filter((v) => v.tipo === 'estrada').map(traco);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = t.m(i),
        y = t.m(j),
        o = j * N + i;
      if (t.e[o] < 0.6) continue;
      const X = x - C.x + (fbm(x / 60 + ox, y / 60, 3) - 0.5) * 40,
        Y = y - C.y + (fbm(x / 60, y / 60 + oy, 3) - 0.5) * 40,
        r0 = Math.hypot(x - C.x, y - C.y),
        r = Math.hypot(X, Y) / R,
        g = volta(Math.atan2(Y, X) - gc);
      let b = 0;
      if (r0 < rp) b = praca;
      else if (r < 0.97) {
        b = casas[Math.floor(((g + Math.PI) / (Math.PI * 2)) * casas.length * 0.9999)];
        if (r < 0.36) b = comercio;
        else if (nobre && Math.abs(g) < 0.72) b = nobre;
        else if (sagrado && g > 0.72 && g < 1.25 && r < 0.8) b = sagrado;
        else if (militar && g < -0.72 && g > -1.15 && r > 0.5) b = militar;
        else if (r > 0.7 && Math.abs(g) > 2.35 && !porto) b = pobre;
        else if (vila && r > 0.55 && g > 1.2 && g < 2.2) b = pobre;
        if (
          jardim &&
          Math.hypot(x - pol(gc + 1.5, R * 0.62).x, y - pol(gc + 1.5, R * 0.62).y) < 34 + lado / 100
        )
          b = jardim;
        if (porto && (x - C.x) * u.x + (y - C.y) * u.y > R * 0.82 - 175) {
          let perto = false;
          for (let q = 0; q < 8 && !perto; q++)
            perto = t.em(x + Math.cos(q * 0.785) * 95, y + Math.sin(q * 0.785) * 95) < 0;
          if (perto) b = porto;
        }
      } else if (
        !vila &&
        r > 1.03 &&
        r < 1.3 &&
        r0 < R * 1.24 &&
        saidas.some((p) => {
          for (let q = 1; q < p.length; q++)
            if (aoTrecho(C.x + X, C.y + Y, p[q - 1], p[q]) < 16 + 26 * fbm(x / 40 + 5, y / 40, 3))
              return true;
          return false;
        }) &&
        r0 > R * 1.08
      )
        b = pobre;
      t.b[o] = b;
      if (!b && r0 > R * 1.05) {
        const n = fbm(x / 150 + 40, y / 150 + oy, 3);
        t.l[o] = 255 * passo(0.47, 0.53, n) * passo(2.1, 1.7, r);
        t.f[o] =
          255 *
          passo(0.55, 0.61, fbm(x / 170 + ox, y / 170 + 80, 4) + passo(1.35, 2, r) * 0.12) *
          (1 - t.l[o] / 255);
      }
    }

  // lugares: ao lado de uma rua, de frente para ela
  const ruas = c.vias.filter((v) => v.tipo !== 'rio').map((v) => ({ v, p: traco(v) })),
    nomes: string[] = [],
    poe = (tipo: TipoMarco, alvo: Ponto, solto = false) => {
      const raio = RAIO[tipo];
      let m = Infinity,
        q: Ponto | null = null;
      for (let i = 0; i < 700; i++) {
        const d = Math.sqrt(i / 700) * R * 0.5,
          g = i * 2.4,
          p = { x: alvo.x + Math.cos(g) * d, y: alvo.y + Math.sin(g) * d };
        if (
          !dentro(p) ||
          p.x < raio ||
          p.y < raio ||
          p.x > lado - raio ||
          p.y > lado - raio ||
          c.marcos.some((z) => Math.hypot(z.x - p.x, z.y - p.y) < RAIO[z.tipo] + raio + 6)
        )
          continue;
        let molha = 0,
          rua = Infinity;
        for (let z = 0; z < 8; z++)
          if (t.em(p.x + Math.cos(z * 0.785) * raio, p.y + Math.sin(z * 0.785) * raio) < 0.5)
            molha++;
        if (tipo === 'doca' ? molha < 3 || molha > 5 : molha || t.em(p.x, p.y) < 0.5) continue;
        for (const w of ruas)
          for (let z = 1; z < w.p.length; z++)
            rua = Math.min(
              rua,
              aoTrecho(p.x, p.y, w.p[z - 1], w.p[z]) -
                w.v.largura / 2 -
                (w.v.tipo === 'muralha' ? 5 : 0),
            );
        if (!solto && rua < raio + 0.5) continue;
        const nota = d + (tipo === 'doca' || solto ? 0 : Math.max(0, rua - raio - 3) * 3);
        if (nota < m) {
          m = nota;
          q = p;
        }
      }
      if (!q) return;
      const n = nomeMarco(tipo, nomes, ac);
      nomes.push(n);
      c.marcos.push({
        id: `p${c.marcos.length}`,
        tipo,
        x: +q.x.toFixed(1),
        y: +q.y.toFixed(1),
        nome: n,
        ...(tipo === 'fonte' || tipo === 'mercado' ? {} : { giro: deFrente(c, q) }),
      });
    };
  poe('mercado', pol(gc + 2, rp * 0.5), true);
  poe('fonte', pol(gc - 1, rp * 0.45), true);
  if (!vila) {
    poe('castelo', castelo);
    poe('templo', pol(gc + 1, R * 0.5));
    poe('quartel', pol(gc - 0.95, R * 0.75));
    poe('guilda', pol(gc + 2.6, R * 0.28));
    poe('biblioteca', pol(gc + 0.55, R * 0.4));
    poe('palacio', pol(gc - 0.5, R * 0.5));
    poe('torre', pol(gc + 1.9, R * 0.8));
    poe('arena', pol(gc - 2, R * 0.72));
    poe('cemiterio', pol(gc + 1.25, R * 1.25), false);
  } else poe('templo', pol(gc, R * 0.4));
  poe('taverna', pol(g0, R * 0.3));
  if (!vila) poe('taverna', pol(raios[raios.length - 1], R * 0.85));
  poe('ferreiro', pol(gc - 1.6, R * 0.35));
  poe('moinho', pol(gc + 2.9, R * 1.3));
  if (agua === 'mar') {
    poe('doca', pol(g0, R * 0.8));
    poe('doca', pol(g0 + 0.35, R * 0.85));
  }
  poe('casa', pol(gc + 2.2, R * 0.45));
  if (agua === 'mar')
    c.marcos.push({
      id: 'mar',
      tipo: 'area',
      x: C.x + u.x * R * 1.22,
      y: C.y + u.y * R * 1.22,
      nome: 'Baía',
      tamanho: 1.4,
    });
  c.marcos = c.marcos.filter((m) => m.tipo !== 'area' || dentro(m));
  return { c, t };
}
/** Giro, em graus, que deixa a frente de um lugar virada para a rua mais próxima. */
export function deFrente(c: Pick<Cidade, 'vias'>, p: Ponto): number {
  let m = 90,
    g = 0;
  for (const v of c.vias)
    if (anda(v.tipo)) {
      const l = traco(v);
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1],
          dx = l[i].x - a.x,
          dy = l[i].y - a.y,
          s = Math.max(
            0,
            Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
          ),
          x = a.x + dx * s - p.x,
          y = a.y + dy * s - p.y,
          d = Math.hypot(x, y);
        if (d < m && d > 0.1) {
          m = d;
          g = (-Math.atan2(x, y) * 180) / Math.PI;
        }
      }
    }
  return Math.round((g + 360) % 360);
}
