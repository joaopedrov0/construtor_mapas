/** O que a mesa mostra conforme o cômodo: paredes do fundo inteiras, e nada do que ainda não foi visto. */
import { ambienteEm, QUADRADO as Q, type Andar, type Objeto, type Projeto } from '../modelo';
import { def } from '../objetos';
import type { Ficha, Mesa } from './estado';
import { suavizar, visto, type Campo, type Passo } from './regras';

/** No meio de um passeio contam também os cômodos do caminho, para nenhuma parede tapar quem anda. */
export function comodosEmJogo(
  p: Projeto,
  andar: number,
  fichas: Ficha[],
  passos: Passo[] = [],
): string[] {
  const an = p.andares[andar],
    aqui = [
      ...fichas.filter((f) => f.lado === 'jogador' && f.andar === an.id),
      ...passos.filter((q) => q.andar === andar),
    ].map((q) => ambienteEm(an, q.x, q.y));
  return [...new Set(aqui)].filter((k) => k !== undefined).sort();
}

/** Pontos do objeto na planta, um pouco para dentro: encostado na parede, ele não conta como visto do outro lado. */
function pontos(o: Objeto) {
  const d = def(o),
    a = (o.giro * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a),
    r = [-0.35, 0, 0.35];
  return r.flatMap((i) =>
    r.map((j) => {
      const x = (i * d.larg * o.escala) / Q,
        y = (j * d.prof * o.escala) / Q;
      return { x: o.x + x * c - y * s, y: o.y + x * s + y * c };
    }),
  );
}
/** Objetos que ninguém viu ainda. Desenhados em preto, eles tapariam o que já se conhece. */
export const nuncaVistos = (an: Andar, d: Uint8Array | undefined, c: Campo): string[] =>
  an.objetos.filter((o) => !pontos(o).some((q) => visto(d, c, q))).map((o) => o.id);

const VIZINHOS = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => [x, y]));
/** Casas do mapa logo depois de uma parede, em duas fileiras: a borda suave da névoa não pode chegar nelas. */
export function atrasDaParede(an: Andar, d: Uint8Array | undefined, c: Campo): number[] {
  const r: number[] = [];
  if (!d) return r;
  const comodo = (x: number, y: number) =>
    ambienteEm(an, c.x + (x + 0.5) / c.k, c.y + (y + 0.5) / c.k);
  const vaza = (x: number, y: number) => {
    const claros = VIZINHOS.map(([i, j]) => [x + i, y + j]).filter(([i, j]) => d[j * c.w + i]);
    if (!claros.length) return false;
    const meu = comodo(x, y);
    return claros.every(([i, j]) => comodo(i, j) !== meu);
  };
  d.forEach((v, i) => {
    const x = i % c.w,
      y = Math.floor(i / c.w);
    if (!v && x && y && x < c.w - 1 && y < c.h - 1 && vaza(x, y)) r.push(i);
  });
  return [...new Set(r.flatMap((k) => VIZINHOS.map(([i, j]) => k + i + j * c.w)))].filter(
    (k) => d[k] === 0,
  );
}

const dentros = new WeakMap<Andar, { c: Campo; d: Uint8Array }>();
/** Onde o andar tem cômodos. */
function dentroDe(an: Andar, c: Campo): Uint8Array {
  const ja = dentros.get(an);
  if (ja?.c === c) return ja.d;
  const d = new Uint8Array(c.w * c.h).map((_, i) =>
    ambienteEm(an, c.x + ((i % c.w) + 0.5) / c.k, c.y + (Math.floor(i / c.w) + 0.5) / c.k) ===
    undefined
      ? 0
      : 1,
  );
  dentros.set(an, { c, d });
  return d;
}
/** Tudo o que já se conhece dos andares de baixo, com a borda suave. */
function memoriaDeBaixo(m: Pick<Mesa, 'p' | 'visto'>, andar: number, c: Campo): Uint8Array {
  const n = c.w * c.h,
    soma = new Uint8Array(n),
    r = new Uint8Array(n * 4);
  for (const an of m.p.andares.slice(0, andar))
    (m.visto[an.id] as Uint8Array | undefined)?.forEach((v, i) => {
      if (v) soma[i] = 255;
    });
  suavizar(soma, c, r, 0);
  return r;
}
/** Preenche a névoa do andar: vista agora, memória, borda atrás das paredes e o que está abaixo do piso. Por um vão de escada só aparece o que já se conhece lá embaixo. */
export function pintarNevoa(
  r: Uint8Array,
  m: Pick<Mesa, 'p' | 'visto'>,
  andar: number,
  vendo: Uint8Array,
  c: Campo,
) {
  const an = m.p.andares[andar],
    v = m.visto[an.id],
    dentro = andar ? dentroDe(an, c) : undefined,
    baixo = andar ? memoriaDeBaixo(m, andar, c) : r;
  suavizar(vendo, c, r, 0);
  suavizar(v, c, r, 1);
  for (let i = 0; i < r.length; i += 4) {
    r[i + 2] = 0;
    r[i + 3] = dentro?.[i / 4] ? baixo[i] / 2 : (r[i] + r[i + 1]) / 2;
  }
  for (const i of atrasDaParede(an, v, c)) {
    r[4 * i + 2] = 255;
    if (!dentro?.[i]) r[4 * i + 3] = 0;
  }
}
