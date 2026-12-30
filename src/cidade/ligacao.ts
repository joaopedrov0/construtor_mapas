/** Da região para a cidade: sorteia uma cidade que combina com o lugar, ou busca a que está aberta no editor. */
import { lerItem } from '../correio';
import type { Mapa } from '../encaixe';
import { tracado, escala, type Marco, type Regiao } from '../regiao/modelo';
import type { Terreno } from '../regiao/terreno';
import { guardar, type Copia } from './chao';
import { gerar, type Receita } from './gerador';
import type { Cidade } from './modelo';
export const POVOADOS: Partial<Record<Marco['tipo'], number>> = {
  capital: 2400,
  cidade: 1200,
  porto: 1200,
  vila: 600,
};
/** Olha em volta do lugar: mar perto vira cidade costeira; rio perto corta a cidade no mesmo rumo. */
export function receita(r: Regiao, t: Terreno, m: Marco): Receita {
  const lado = POVOADOS[m.tipo] ?? 600,
    perto = Math.max(1.2, r.lado * 0.03),
    base = {
      semente: [...m.id].reduce((s, c) => (Math.imul(s, 31) + c.charCodeAt(0)) | 0, 7) >>> 0,
      lado,
      muralha: lado > 600,
      nome: m.nome || undefined,
      ...(t.clima('vulcanica', m.x, m.y) > 0.4 ? { vulcanica: true } : {}),
    };
  let x = 0,
    y = 0;
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    for (const d of [0.4, 0.7, 1]) {
      const u = m.x + Math.cos(a) * perto * d,
        v = m.y + Math.sin(a) * perto * d;
      if (u >= 0 && v >= 0 && u <= r.lado && v <= r.lado && t.em(u, v) < 0) {
        x += Math.cos(a) / d;
        y += Math.sin(a) / d;
      }
    }
  }
  if (Math.hypot(x, y) > 1.5) return { ...base, agua: 'mar', rumo: Math.atan2(y, x) };
  let q = perto,
    rumo = 0,
    tem = false;
  for (const l of r.linhas)
    if (l.tipo === 'rio') {
      const p = tracado(l, escala(r.lado));
      for (let i = 1; i < p.length; i++) {
        const d = Math.hypot(p[i].x - m.x, p[i].y - m.y);
        if (d < q) {
          q = d;
          tem = true;
          rumo = Math.atan2(p[i].y - p[i - 1].y, p[i].x - p[i - 1].x);
        }
      }
    }
  return tem ? { ...base, agua: 'rio', rumo } : { ...base, agua: 'nenhuma' };
}
const pacote = async (c: Cidade, t: Copia): Promise<Mapa> => ({
  nome: c.nome,
  dados: JSON.stringify({ ...c, chao: await guardar(t) }),
});
export async function criarCidade(r: Regiao, t: Terreno, m: Marco) {
  const g = gerar(receita(r, t, m));
  return pacote(g.c, g.t.copia());
}
export async function cidadeAberta() {
  const s = await lerItem<{ r: Cidade; c: Copia }>('cidade');
  return s ? pacote(s.r, s.c) : null;
}
