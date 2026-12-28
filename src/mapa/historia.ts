/** Desfazer, refazer e abrir dos editores de regiões, cidades e mundo. O terreno fica fora do React. */
export interface Campo<A, C> {
  lado?: number;
  copia: () => C;
  recorte: (area: A, de?: C) => C;
  repor: (area: A, c: C) => void;
}
export interface Passo<R, A, C> {
  r?: [R, R];
  t?: { area: A; antes: C; depois: C };
  lado?: [number, number];
}
/** O que todo editor de mapa tem no estado. */
export interface Comum<R, A, C> {
  r: R;
  antes: Passo<R, A, C>[];
  depois: Passo<R, A, C>[];
  pendente: boolean;
  aviso: string;
  carregando: string;
  marca: { tag: string; t: number };
}
export interface Acoes<R, A, C> {
  /** `tag`: mudanças seguidas com a mesma marca valem um passo só */
  mudar: (f: (r: R) => R, tag?: string) => void;
  /** fecha um gesto de pincel, já aplicado no terreno */
  pintou: (area: A, antes: C, f?: (r: R) => R) => void;
  desfazer: () => void;
  refazer: () => void;
  abrir: (r: R, c: C, pendente?: boolean) => void;
}
interface Opcoes<R, A, C> {
  campo: Campo<A, C>;
  tudo: A;
  limite: number;
  /** refaz o desenho do terreno */ redesenhar: () => void;
  /** mostra um mapa recém-aberto */ mostrar: (r: R) => void;
  /** solta o que estava selecionado e não existe mais */ limpar: () => void;
  /** o resto do estado, ao abrir um mapa */ aoAbrir: (r: R) => object;
  /** marcas que juntam sem limite de tempo */ sempreJunta?: (tag: string) => boolean;
  /** o que não volta no desfazer */ manter?: (r: R, atual: R) => R;
}
const JUNTA = 1200;
const semMarca = { tag: '', t: 0 };

/** O mapa de antes do passo anterior, se esta mudança for continuação dele. */
function continua<R, A, C>(
  { marca, antes }: Comum<R, A, C>,
  tag: string,
  agora: number,
  sempre?: (tag: string) => boolean,
): R | undefined {
  if (!tag || tag !== marca.tag) return undefined;
  if (agora - marca.t >= JUNTA && !sempre?.(tag)) return undefined;
  const u = antes.at(-1);
  return u?.t ? undefined : u?.r?.[0];
}

export function criarHistoria<R extends { nome: string; lado?: number }, A, C>(
  get: () => Comum<R, A, C>,
  set: (d: Partial<Comum<R, A, C>> & { traco?: never[] }) => void,
  o: Opcoes<R, A, C>,
): Acoes<R, A, C> {
  type P = Passo<R, A, C>;
  const aplicar = (p: P, i: 0 | 1) => {
    if (p.lado) o.campo.lado = p.lado[i];
    if (p.t) o.campo.repor(p.t.area, i ? p.t.depois : p.t.antes);
  };
  const somar = (p: P) => [...get().antes, p].slice(-o.limite);
  const andar = (p: P, i: 0 | 1, antes: P[], depois: P[]) => {
    const { r } = get();
    aplicar(p, i);
    const novo = p.r ? (o.manter?.(p.r[i], r) ?? p.r[i]) : r;
    set({ r: novo, antes, depois, traco: [], marca: semMarca, pendente: true });
    if (p.t) o.redesenhar();
    o.limpar();
  };
  return {
    mudar: (f, tag = '') => {
      const s = get(),
        r = f(s.r),
        t = Date.now();
      if (r === s.r) return;
      const de = continua(s, tag, t, o.sempreJunta);
      const antes: P[] = de ? [...s.antes.slice(0, -1), { r: [de, r] }] : somar({ r: [s.r, r] });
      set({ r, antes, depois: [], marca: { tag, t }, pendente: true });
    },
    pintou: (area, antes, f) => {
      const s = get(),
        r = f ? f(s.r) : s.r;
      const p: P = {
        r: r === s.r ? undefined : [s.r, r],
        t: { area, antes: o.campo.recorte(area, antes), depois: o.campo.recorte(area) },
      };
      set({ r, antes: somar(p), depois: [], marca: semMarca, pendente: true });
    },
    desfazer: () => {
      const { antes, depois } = get(),
        p = antes.at(-1);
      if (p) andar(p, 0, antes.slice(0, -1), [p, ...depois]);
    },
    refazer: () => {
      const { antes, depois } = get();
      if (depois.length) andar(depois[0], 1, [...antes, depois[0]], depois.slice(1));
    },
    abrir: (r, c, pendente = false) => {
      const s = get(),
        { lado } = o.campo;
      const p: P = { r: [s.r, r], t: { area: o.tudo, antes: o.campo.copia(), depois: c } };
      if (lado !== undefined && r.lado !== undefined) p.lado = [lado, r.lado];
      aplicar(p, 1);
      const antes = s.carregando ? [] : somar(p);
      set({ r, antes, depois: [], traco: [], pendente, marca: semMarca, ...o.aoAbrir(r) });
      o.mostrar(r);
    },
  };
}

/** Troca campos de um item da lista. */
export const trocar = <T extends { id: string }>(l: T[], id: string, d: Partial<T>): T[] =>
  l.map((q) => (q.id === id ? { ...q, ...d } : q));
/** Muda onde o mapa fica. O fundo do mar já vem com peixes. */
export function mudarLugar<O, R extends { onde?: O; vida?: { peixes?: number } }>(
  r: R,
  onde: O | undefined,
): R {
  if (r.onde === onde) return r;
  const peixes = onde === 'mar' && !r.vida?.peixes;
  return { ...r, onde, vida: peixes ? { ...r.vida, peixes: 0.6 } : r.vida };
}
