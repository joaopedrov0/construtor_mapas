/** Ordem de turnos: quem joga, em que rodada, e quanto a ficha da vez já andou. Só contas, sem tela. */
import type { Ficha } from './estado';
export interface Vez {
  id: string;
  ini: number;
}
export interface Combate {
  rodada: number;
  /** id da ficha da vez */ vez: string;
  /** quadrados andados nesta vez */ andou: number;
  ordem: Vez[];
}
type F = Pick<Ficha, 'id' | 'lado' | 'bonus' | 'vida' | 'vidaMax'>;
export const d20 = () => 1 + Math.floor(Math.random() * 20);
/** Inimigos e neutros sem vida perdem a vez. Personagens não: ainda podem ser salvos. */
export const caida = (f: F) => f.lado !== 'jogador' && !!f.vidaMax && (f.vida ?? 0) <= 0;
/** Do maior para o menor; no empate, vale o bônus e depois a ordem em que estavam. */
export const ordenar = (o: Vez[], fs: F[]) => {
  const b = new Map(fs.map((f) => [f.id, f.bonus ?? 0]));
  return [...o].sort((a, c) => c.ini - a.ini || (b.get(c.id) ?? 0) - (b.get(a.id) ?? 0));
};
export function comecar(fs: F[], dado = d20): Combate | undefined {
  if (!fs.length) return;
  const ordem = ordenar(
      fs.map((f) => ({ id: f.id, ini: dado() + (f.bonus ?? 0) })),
      fs,
    ),
    de = new Map(fs.map((f) => [f.id, f]));
  return {
    rodada: 1,
    andou: 0,
    ordem,
    vez: (ordem.find((o) => !caida(de.get(o.id)!)) ?? ordem[0]).id,
  };
}
/** Passa a vez para a frente ou volta, pulando quem caiu ou saiu do mapa. */
export function passar(c: Combate, fs: F[], d: 1 | -1 = 1): Combate {
  const de = new Map(fs.map((f) => [f.id, f])),
    n = c.ordem.length;
  let i = c.ordem.findIndex((o) => o.id === c.vez),
    rodada = c.rodada;
  for (let k = 0; k < n; k++) {
    i += d;
    if (i >= n) {
      i = 0;
      rodada++;
    } else if (i < 0) {
      if (rodada <= 1) return c;
      i = n - 1;
      rodada--;
    }
    const f = de.get(c.ordem[i].id);
    if (f && !caida(f)) return { ...c, rodada, vez: f.id, andou: 0 };
  }
  return c;
}
/** Tira da ordem quem não está mais no mapa. Se era a vez dela, a vez segue adiante. */
export function acertar(c: Combate | undefined, fs: F[]): Combate | undefined {
  if (!c) return;
  const ids = new Set(fs.map((f) => f.id));
  if (c.ordem.every((o) => ids.has(o.id))) return c;
  const ordem = c.ordem.filter((o) => ids.has(o.id));
  if (!ordem.length) return;
  const r = ids.has(c.vez) ? c : passar(c, fs);
  return { ...r, ordem, vez: ids.has(r.vez) ? r.vez : ordem[0].id };
}
export const sair = (c: Combate, id: string, fs: F[]) =>
  acertar(
    c,
    fs.filter((f) => f.id !== id && c.ordem.some((o) => o.id === f.id)),
  );
export const entrar = (c: Combate, id: string, ini: number, fs: F[]): Combate => ({
  ...c,
  ordem: ordenar([...c.ordem.filter((o) => o.id !== id), { id, ini }], fs),
});
export const trocarIni = (c: Combate, id: string, ini: number, fs: F[]): Combate => ({
  ...c,
  ordem: ordenar(
    c.ordem.map((o) => (o.id === id ? { id, ini } : o)),
    fs,
  ),
});
/** Lê a ordem de um arquivo, ignorando o que não faz sentido. */
export function lerCombate(d: unknown, fs: F[]): Combate | undefined {
  const c = d as Combate | undefined,
    ids = new Set(fs.map((f) => f.id)),
    ja = new Set<string>();
  if (!c || !Array.isArray(c.ordem)) return;
  const n = (v: unknown, a: number, b: number, x: number) =>
      typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : x,
    ordem = c.ordem
      .filter((o) => o && ids.has(o.id) && !ja.has(o.id) && !!ja.add(o.id))
      .map((o) => ({ id: o.id, ini: n(o.ini, -99, 999, 0) }));
  if (!ordem.length) return;
  return {
    rodada: n(c.rodada, 1, 9999, 1),
    andou: n(c.andou, 0, 9999, 0),
    ordem,
    vez: ordem.some((o) => o.id === c.vez) ? c.vez : ordem[0].id,
  };
}
