/** Regras dos objetos: tamanho, encaixe, apoio e seleção. */
import { CATALOGO } from "./catalogo";
import { ambienteEm, nivelEm, QUADRADO as Q, type Andar, type Caminho, type Objeto, type Ponto } from "./modelo";
import { pontoNaPonte } from "./caminhos";
export const def = (o: Objeto) => CATALOGO[o.tipo];
/** Meia largura e meia profundidade, em quadrados. */
export const metade = (o: Objeto) => { const d = def(o); return { u: d.larg * o.escala / Q / 2, v: d.prof * o.escala / Q / 2 }; };
export function sobre(o: Objeto, p: Ponto, folga = 0) { const a = o.giro * Math.PI / 180, dx = p.x - o.x, dy = p.y - o.y, { u, v } = metade(o); return Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) <= u + folga && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) <= v + folga; }
export const cantos = (o: Objeto, folga = 0): Ponto[] => { const a = o.giro * Math.PI / 180, { u, v } = metade(o); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const x = i * (u + folga), y = j * (v + folga); return { x: o.x + x * Math.cos(a) - y * Math.sin(a), y: o.y + x * Math.sin(a) + y * Math.cos(a) }; }); };
/** Colunas e móveis altos tapam a visão e a luz. */
export const bloqueia = (o: Objeto) => { const d = def(o); return d.grupo === "estrutura" || (d.grupo === "movel" && !d.suspenso && d.alt * o.escala >= 1.9); };
/** Chão embaixo do objeto. Em cima de uma ponte, o tabuleiro; em um morro, o ponto mais baixo do pé, para nada ficar no ar. */
function pisoDe(an: Andar, o: Objeto, pontes?: Caminho[]) {
  const ponte = pontes?.length ? pontoNaPonte(pontes, an, o.x, o.y) : undefined, h = nivelEm(an, o.x, o.y); if (ponte !== undefined && ponte > h) return ponte; if (!an.relevo || ambienteEm(an, o.x, o.y) !== undefined) return h;
  const { u, v } = metade(o), d = def(o), r = d.varia ? .22 : .8, a = o.giro * Math.PI / 180, x = Math.min(u * r, d.varia ? .3 : 9), y = Math.min(v * r, d.varia ? .3 : 9); return Math.min(h, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => nivelEm(an, o.x + i * x * Math.cos(a) - j * y * Math.sin(a), o.y + i * x * Math.sin(a) + j * y * Math.cos(a))));
}
/** Altura, em metros acima do piso do andar, onde o objeto se apoia. Pequenos pousam no móvel mais alto que estiver embaixo. */
export function apoio(an: Andar, o: Objeto, pontes?: Caminho[]): number { let h = pisoDe(an, o, pontes); if (def(o).grupo !== "pequeno") return h; for (const m of an.objetos) { const d = def(m); if (m.id !== o.id && d && d.apoio !== undefined && sobre(m, o)) h = Math.max(h, pisoDe(an, m, pontes) + d.apoio * m.escala); } return h; }
/** Pequenos que estão em cima do móvel e devem acompanhá-lo. */
export const emCima = (an: Andar, m: Objeto) => def(m).apoio === undefined ? [] : an.objetos.filter(o => o.id !== m.id && def(o)?.grupo === "pequeno" && sobre(m, o));
/** Move ou gira um objeto, levando junto o que está em cima. */
export function transformar(an: Andar, id: string, n: Partial<Pick<Objeto, "x" | "y" | "giro">>): Andar {
  const m = an.objetos.find(o => o.id === id); if (!m) return an; const vai = new Set(emCima(an, m).map(o => o.id)), x = n.x ?? m.x, y = n.y ?? m.y, giro = n.giro ?? m.giro, d = (giro - m.giro) * Math.PI / 180;
  return { ...an, objetos: an.objetos.map(o => o.id === id ? { ...m, x, y, giro } : vai.has(o.id) ? { ...o, x: x + (o.x - m.x) * Math.cos(d) - (o.y - m.y) * Math.sin(d), y: y + (o.x - m.x) * Math.sin(d) + (o.y - m.y) * Math.cos(d), giro: norm(o.giro + giro - m.giro) } : o) };
}
export const norm = (g: number) => ((Math.round(g) % 360) + 360) % 360;
/** Encaixe: móveis andam de meio em meio quadrado e encostam na parede próxima; pequenos ficam onde você soltar. */
export function encaixar(an: Andar, o: Objeto, p: Ponto, livre: boolean): Ponto {
  if (livre || def(o).grupo === "pequeno" || def(o).varia) return { x: +p.x.toFixed(3), y: +p.y.toFixed(3) }; const meio = (v: number) => Math.round(v * 2) / 2, r = { x: meio(p.x), y: meio(p.y) }; if (o.giro % 90 || (def(o).grupo !== "movel" && def(o).grupo !== "jardim")) return r;
  const { u, v } = metade(o), t = o.giro % 180 ? { x: v, y: u } : { x: u, y: v }, parede = (k: string, a: string, b: string) => { const e = an.arestas[k]; return e ? e !== "aberto" : an.celulas[a] !== an.celulas[b]; }, ESP = .1, fx = Math.floor(p.x), fy = Math.floor(p.y);
  let bx = .34, by = .34; for (const s of [-1, 1]) {
    const lx = Math.round(p.x + s * (t.x + ESP)), dx = lx - s * (t.x + ESP) - p.x; if (Math.abs(dx) < bx && parede(`v,${lx},${fy}`, `${lx - 1},${fy}`, `${lx},${fy}`)) { bx = Math.abs(dx); r.x = p.x + dx; }
    const ly = Math.round(p.y + s * (t.y + ESP)), dy = ly - s * (t.y + ESP) - p.y; if (Math.abs(dy) < by && parede(`h,${fx},${ly}`, `${fx},${ly - 1}`, `${fx},${ly}`)) { by = Math.abs(dy); r.y = p.y + dy; }
  }
  return { x: +r.x.toFixed(4), y: +r.y.toFixed(4) };
}
