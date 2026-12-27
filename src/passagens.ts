/** Passagens que as pontes abrem nas construções onde chegam. Só dados. */
import { andaresDaPonte } from './caminhos';
import {
  arestasDe,
  mudarAresta,
  type Andar,
  type Caminho,
  type Modelo,
  type Ponto,
  type Projeto,
} from './modelo';
import { formaPerto, lados, mudarForma } from './paredes';

/** O que a ponte faz na parede em cada ponta. */
export type Passagem = 'porta' | 'aberto' | 'nada';
/** Quantos quadrados de parede a ponte ocupa. */
export const vaosDe = (largura: number) => Math.max(1, Math.floor(largura + 1e-6));
/** Centro da ponta, ao longo da parede, para a passagem cair em quadrados inteiros. */
export const alinhar = (v: number, largura: number) =>
  vaosDe(largura) % 2 ? Math.floor(v) + 0.5 : Math.round(v);
/** Abre a parede de fora no ponto. Uma porta ou passagem que já esteja ali fica como está. */
export function abrirEm(
  an: Andar,
  p: Ponto,
  largura: number,
  tipo: Exclude<Passagem, 'nada'>,
  tons: Pick<Modelo, 'madeira' | 'pedra'> = {},
): Andar {
  const n = vaosDe(largura),
    fora = (a?: string, b?: string) => !a !== !b;
  for (const o of ['v', 'h'] as const) {
    const [fixo, c] = o === 'v' ? [p.x, p.y] : [p.y, p.x],
      l = Math.round(fixo);
    if (Math.abs(fixo - l) > 0.15) continue;
    const i0 = n === 1 ? Math.floor(c - 1e-6) : Math.round(c - n / 2),
      ks = Array.from({ length: n }, (_, i) =>
        o === 'v' ? `v,${l},${i0 + i}` : `h,${i0 + i},${l}`,
      );
    if (ks.some((k) => an.arestas[k] === 'aberto')) return an;
    const es = arestasDe(an).filter((e) => ks.includes(e.chave) && fora(e.a, e.b));
    if (!es.length) continue;
    if (es.some((e) => e.tipo === 'porta')) return an;
    // em um parapeito não cabe porta; duas portas vizinhas viram um portão
    return es.reduce(
      (a, e) =>
        e.tipo === 'baixa' || tipo === 'aberto'
          ? mudarAresta(a, e.chave, 'aberto')
          : mudarAresta(a, e.chave, 'porta', {
              ...tons,
              ...(es.length > 1 ? { tipo: 'dupla' as const } : {}),
            }),
      an,
    );
  }
  const f = formaPerto({ ...an, formas: an.formas.filter((q) => q.amb) }, p, 0.15);
  if (!f) return an;
  const T = lados(f.f).reduce((s, l) => s + l.l, 0),
    ja = f.f.aberturas.find((o) => {
      const d = Math.abs(o.s - f.s);
      return Math.min(d, T - d) <= 0.75;
    });
  if (ja && ja.tipo !== 'janela') return an;
  return mudarForma(an, f.f.id, ja?.s ?? f.s, f.f.baixa ? 'aberto' : tipo, tons);
}
/** Abre as duas pontas da ponte, cada uma no andar dela. */
export function abrirPontas(
  p: Projeto,
  c: Caminho,
  tipo: Passagem,
  tons?: Pick<Modelo, 'madeira' | 'pedra'>,
): Projeto {
  if (tipo === 'nada') return p;
  const ns = andaresDaPonte(c, p.andares),
    as = [...p.andares];
  [c.pontos[0], c.pontos[c.pontos.length - 1]].forEach((q, i) => {
    as[ns[i]] = abrirEm(as[ns[i]], q, c.largura, tipo, tons);
  });
  return as.every((a, i) => a === p.andares[i]) ? p : { ...p, andares: as };
}
