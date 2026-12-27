/** Exportação Universal VTT (.uvtt / .dd2vtt): imagem, paredes, portas e janelas. Coordenadas em quadrados, a partir do canto da captura. */
import { CATALOGO } from './catalogo';
import { ambienteEm, type Andar, type Captura, type Ponto } from './modelo';

import { afastar, barreiras, corDaLuz } from './luzes';
import { bloqueia, def } from './objetos';
import { contornoDe } from './sombras';
import { fresta, recorta, tapados, trechos, vazado } from './paredes';

interface Luz {
  position: Ponto;
  range: number;
  intensity: number;
  color: string;
  shadows: boolean;
}
interface Portal {
  position: Ponto;
  bounds: [Ponto, Ponto];
  rotation: number;
  closed: boolean;
  freestanding: boolean;
}
export interface Uvtt {
  format: number;
  resolution: { map_origin: Ponto; map_size: Ponto; pixels_per_grid: number };
  line_of_sight: Ponto[][];
  objects_line_of_sight: Ponto[][];
  portals: Portal[];
  environment: { baked_lighting: boolean; ambient_light: string };
  lights: Luz[];
  image: string;
}

/** Junta trechos seguidos da mesma parede em um segmento só. */
export function juntar(segs: { o: 'h' | 'v'; x: number; y: number }[]): Ponto[][] {
  const linhas = new Map<string, number[]>();
  for (const s of segs) {
    const k = s.o === 'h' ? `h${s.y}` : `v${s.x}`;
    (linhas.get(k) ?? linhas.set(k, []).get(k)!).push(s.o === 'h' ? s.x : s.y);
  }
  const r: Ponto[][] = [];
  for (const [k, v] of linhas) {
    v.sort((a, b) => a - b);
    const f = +k.slice(1),
      h = k[0] === 'h';
    let i = v[0],
      u = v[0];
    const fecha = () =>
      r.push(
        h
          ? [
              { x: i, y: f },
              { x: u + 1, y: f },
            ]
          : [
              { x: f, y: i },
              { x: f, y: u + 1 },
            ],
      );
    for (const n of v.slice(1)) {
      if (n === u + 1) u = n;
      else {
        fecha();
        i = u = n;
      }
    }
    fecha();
  }
  return r;
}

export function gerarUvtt(an: Andar, c: Captura, imagemBase64: string): Uvtt {
  const rel = (p: Ponto): Ponto => ({ x: +(p.x - c.x).toFixed(4), y: +(p.y - c.y).toFixed(4) }),
    area = { x: c.x, y: c.y, w: c.w, h: c.h },
    malha: { o: 'h' | 'v'; x: number; y: number }[] = [],
    visao: Ponto[][] = [],
    portals: Portal[] = [];
  for (let t of trechos(an)) {
    if (t.tipo === 'baixa') continue; // dá para ver por cima
    if (t.modelo?.tipo === 'seteira') {
      for (const [a, b] of tapados(t)) {
        const k = recorta(a, b, area);
        if (k) visao.push(k.map(rel));
      }
      t = fresta(t);
    }
    const r = recorta(t.p, t.q, area);
    if (!r) continue;
    const [p, q] = r.map(rel);
    if (t.tipo === 'parede') {
      if (t.malha)
        malha.push({
          o: t.p.y === t.q.y ? 'h' : 'v',
          x: Math.min(p.x, q.x),
          y: Math.min(p.y, q.y),
        });
      else {
        const u = visao.at(-1)?.at(-1);
        if (u && Math.abs(u.x - p.x) + Math.abs(u.y - p.y) < 1e-3) visao.at(-1)!.push(q);
        else visao.push([p, q]);
      }
    } else
      portals.push({
        position: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 },
        bounds: [p, q],
        rotation: Math.atan2(q.y - p.y, q.x - p.x),
        closed: !vazado(t),
        freestanding: !t.malha,
      });
  }
  const muros = barreiras(an),
    contorno = (o: Andar['objetos'][number]) => {
      const k = contornoDe(o).map(rel);
      return [...k, k[0]];
    },
    perto = an.objetos.filter(
      (o) =>
        CATALOGO[o.tipo] &&
        o.x >= c.x &&
        o.y >= c.y &&
        o.x <= c.x + c.w &&
        o.y <= c.y + c.h &&
        (c.andar !== 'externo' || !ambienteEm(an, o.x, o.y)),
    );
  return {
    format: 0.3,
    resolution: {
      map_origin: { x: 0, y: 0 },
      map_size: { x: c.w, y: c.h },
      pixels_per_grid: c.pxPorQuadrado,
    },
    line_of_sight: [
      ...juntar(malha),
      ...visao,
      ...perto.filter((o) => def(o).grupo === 'estrutura').map(contorno),
    ],
    objects_line_of_sight: perto
      .filter((o) => def(o).grupo === 'movel' && bloqueia(o))
      .map(contorno),
    portals,
    environment: { baked_lighting: !!c.luzNoUvtt, ambient_light: 'ffffffff' },
    lights: c.luzNoUvtt
      ? []
      : perto
          .filter((o) => def(o).luz)
          .map((o) => ({
            position: rel(afastar(o, muros)),
            range: def(o).luz! * o.escala,
            intensity: 1,
            color: 'ff' + corDaLuz(o.tipo, o.cor).slice(1),
            shadows: true,
          })),
    image: imagemBase64,
  };
}
