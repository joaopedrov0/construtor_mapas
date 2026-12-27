/** Biblioteca de peças importadas: guarda os arquivos no navegador e mantém o catálogo em dia. */
import { CATALOGO, CONSTRUIDAS, type Def, type Estilo } from './catalogo';
import { estiloDe, FICHAS, SUPERADAS } from './estilos';
import { montarObjeto } from './geometria';
import { assar, lerGlb, sugerir, type Ajustes, type Bruta } from './glb';
import type { Projeto } from './modelo';
import { esquecerPintura } from './pintura';
import { esquecer } from './sombras';
import { material, prontas, registrar } from './texturas';

interface Guardada {
  tipo: string;
  ajustes: Ajustes;
  dados: ArrayBuffer;
}
/** Peça dentro de um arquivo de projeto ou de conjunto. */
export interface Embutida {
  tipo: string;
  ajustes: Ajustes;
  glb: string;
}
interface Viva {
  bruta: Bruta;
  ajustes: Ajustes;
  dados?: ArrayBuffer;
}
const vivas = new Map<string, Viva>(),
  ouvintes = new Set<() => void>();
export const PREFIXO = 'glb:';
export const aoMudar = (f: () => void) => {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
};
const avisar = () => ouvintes.forEach((f) => f());
export const importada = (tipo: string) => {
  const v = vivas.get(tipo);
  return v && { ajustes: v.ajustes, triangulos: v.bruta.triangulos, propria: !!v.dados };
};

// ---- banco do navegador
const banco = () =>
  new Promise<IDBDatabase>((ok, erro) => {
    const r = indexedDB.open('construtor-mapas', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pecas', { keyPath: 'tipo' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
async function noBanco<T>(
  modo: IDBTransactionMode,
  f: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const b = await banco();
  try {
    return await new Promise<T>((ok, erro) => {
      const t = b.transaction('pecas', modo),
        r = f(t.objectStore('pecas'));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () =>
        erro(t.error ?? new Error('O navegador não conseguiu guardar a peça.'));
    });
  } finally {
    b.close();
  }
}

function instalar(tipo: string, bruta: Bruta, ajustes: Ajustes, dados?: ArrayBuffer) {
  const { def, materiais } = assar(tipo, bruta, ajustes);
  vivas.set(tipo, { bruta, ajustes, dados });
  for (const [k, m] of materiais) registrar(k, m);
  CATALOGO[tipo] = def;
  esquecer(tipo);
  esquecerPintura(tipo);
}
/** Ocupa o lugar de uma peça que o projeto usa e este navegador não tem. Some quando ela for importada. */
const ausente = (): Def => ({
  nome: 'Peça ausente',
  grupo: 'movel',
  larg: 0.8,
  prof: 0.8,
  alt: 0.8,
  ausente: true,
  semSombra: true,
  montar: (p) => p.cx('liso', '#c04a8a', -0.4, 0, -0.4, 0.4, 0.8, 0.4),
});
export function garantir(p: Projeto) {
  for (const a of p.andares)
    for (const o of a.objetos)
      if (!(o.tipo in CATALOGO)) {
        CATALOGO[o.tipo] = ausente();
        esquecer(o.tipo);
      }
  return p;
}

const nomeDe = (arquivo: string) => {
  const n = arquivo
    .replace(/(\.gltf)?\.glb$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return n ? n[0].toUpperCase() + n.slice(1) : 'Peça';
};
async function tipoDe(b: ArrayBuffer) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b));
  return PREFIXO + [...h.slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function guardar(b: ArrayBuffer, ajustes?: Ajustes, nome = 'Peça', conjunto = 'Importadas') {
  const tipo = await tipoDe(b),
    ja = vivas.get(tipo);
  if (ja) return tipo;
  const bruta = await lerGlb(b),
    aj = ajustes ?? sugerir(bruta, nome, conjunto);
  await noBanco('readwrite', (s) => s.put({ tipo, ajustes: aj, dados: b } satisfies Guardada));
  instalar(tipo, bruta, aj, b);
  return tipo;
}
/** Importa vários arquivos. Um arquivo ruim não impede os outros. */
export async function importar(
  fs: File[],
  conjunto?: string,
): Promise<{ tipos: string[]; erros: string[] }> {
  const tipos: string[] = [],
    erros: string[] = [];
  for (const f of fs)
    try {
      if (/\.json$/i.test(f.name)) {
        let d;
        try {
          d = JSON.parse(await f.text());
        } catch {
          throw new Error('não é um JSON válido');
        }
        if (d?.formato !== 'conjunto-de-pecas' || !Array.isArray(d.pecas))
          throw new Error('não é um conjunto de peças');
        tipos.push(...(await receber(d.pecas)));
      } else tipos.push(await guardar(await f.arrayBuffer(), undefined, nomeDe(f.name), conjunto));
    } catch (e) {
      erros.push(`${f.name}: ${(e as Error).message}.`);
    }
  if (tipos.length) avisar();
  return { tipos, erros };
}
export async function ajustar(tipo: string, d: Partial<Ajustes>) {
  const v = vivas.get(tipo);
  if (!v) return;
  const a = { ...v.ajustes, ...d };
  instalar(tipo, v.bruta, a, v.dados);
  avisar();
  if (v.dados)
    await noBanco('readwrite', (s) =>
      s.put({ tipo, ajustes: a, dados: v.dados! } satisfies Guardada),
    );
}
/** Usa a mesma escala em todas as peças do conjunto: quem desenhou o conjunto usou uma medida só. */
export async function escalarConjunto(tipo: string) {
  const v = vivas.get(tipo);
  if (!v) return 0;
  const { conjunto, escala } = v.ajustes,
    l = [...vivas].filter(
      ([, q]) => q.ajustes.conjunto === conjunto && q.ajustes.escala !== escala,
    );
  for (const [t, q] of l) {
    const a = { ...q.ajustes, escala, apoio: (q.ajustes.apoio * escala) / q.ajustes.escala };
    instalar(t, q.bruta, a, q.dados);
    if (q.dados)
      await noBanco('readwrite', (s) =>
        s.put({ tipo: t, ajustes: a, dados: q.dados! } satisfies Guardada),
      );
  }
  avisar();
  return l.length;
}
export async function apagar(tipo: string) {
  if (!vivas.get(tipo)?.dados) return;
  await noBanco('readwrite', (s) => s.delete(tipo));
  vivas.delete(tipo);
  CATALOGO[tipo] = ausente();
  esquecer(tipo);
  avisar();
}

// ---- dentro de arquivos
const base64 = (b: ArrayBuffer) => {
    const u = new Uint8Array(b);
    let s = '';
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(s);
  },
  binario = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const embutir = (tipos: Iterable<string>): Embutida[] =>
  [...tipos].flatMap((tipo) => {
    const v = vivas.get(tipo);
    return v?.dados ? [{ tipo, ajustes: v.ajustes, glb: base64(v.dados) }] : [];
  });
export const doProjeto = (p: Projeto) =>
  embutir(new Set(p.andares.flatMap((a) => a.objetos.map((o) => o.tipo))));
export const doConjunto = (nome: string) => ({
  formato: 'conjunto-de-pecas',
  versao: 1,
  nome,
  pecas: embutir([...vivas].filter(([, v]) => v.ajustes.conjunto === nome).map(([t]) => t)),
});
/** Peças que vieram em um arquivo. As que já existem aqui ficam com os ajustes daqui. */
export async function receber(ps: unknown): Promise<string[]> {
  const r: string[] = [];
  for (const q of Array.isArray(ps) ? (ps as Embutida[]) : [])
    if (typeof q?.glb === 'string' && q.ajustes)
      r.push(await guardar(binario(q.glb), { ...sugerirVazio, ...q.ajustes }));
  if (r.length) avisar();
  return r;
}
const sugerirVazio: Ajustes = {
  nome: 'Peça',
  conjunto: 'Importadas',
  grupo: 'movel',
  escala: 1,
  giro: 0,
  tomba: 0,
  apoio: 0,
  luz: 0,
  corLuz: '#ffb765',
};

// ---- conjuntos prontos (pasta `conjuntos/`): só o estilo em uso e o que o projeto pede são lidos
const URLS = Object.entries(
    import.meta.glob<string>('/conjuntos/*/*.glb', {
      query: '?url',
      import: 'default',
      eager: true,
    }),
  ).map(([c, u]) => {
    const [, , conjunto, arquivo] = c.split('/');
    return {
      tipo: `${PREFIXO}${conjunto}/${arquivo}`,
      conjunto,
      arquivo,
      u,
      estilo: FICHAS[conjunto]?._conjunto?.estilo,
    };
  }),
  lidos = new Set<string>();
/** Ocupa o lugar de uma peça pronta que ainda está chegando: não desenha nada, para não parecer um erro. */
const aCaminho = (): Def => ({ ...ausente(), nome: 'Carregando…', montar: () => {} });
for (const t of [...URLS.map((q) => q.tipo), ...Object.keys(CONSTRUIDAS)]) CATALOGO[t] = aCaminho();
let abertos = 0;
/** Quantas das peças que o mapa usa já chegaram. */
export const andamento = { feitas: 0, total: 0 };
/** Ainda há peças chegando? A bandeja avisa enquanto isso. */
export const chegando = () => abertos > 0;
/** Lê as peças que faltam de um estilo ("todos" = de qualquer um). Sem estilo definido, a peça serve a todos. As que o projeto usa vêm antes, para o mapa aparecer logo. */
export async function carregarEstilo(
  e: Estilo | 'todos',
  p?: Projeto,
  /** o que o projeto usa já chegou */ aoUsar?: () => void,
): Promise<string[]> {
  const erros: string[] = [],
    usa = new Set(p?.andares.flatMap((a) => a.objetos.map((o) => o.tipo))),
    l = URLS.filter(
      (q) =>
        !lidos.has(q.tipo) && (e === 'todos' || !q.estilo || q.estilo === e || usa.has(q.tipo)),
    ),
    c = Object.entries(CONSTRUIDAS).filter(
      ([t, d]) =>
        !lidos.has(t) && (usa.has(t) || (!SUPERADAS.has(t) && (e === 'todos' || d.estilo === e))),
    );
  if (!l.length && !c.length) {
    aoUsar?.();
    return erros;
  }
  for (const q of l) lidos.add(q.tipo);
  for (const [t] of c) lidos.add(t);
  const ler = async (l: typeof URLS, c: [string, Def][]) => {
    if (!l.length && !c.length) return;
    await Promise.all(
      l.map(async ({ tipo, conjunto, arquivo, u, estilo }) => {
        try {
          const r = await fetch(u);
          if (!r.ok) throw new Error('não foi encontrado');
          const b = await lerGlb(await r.arrayBuffer()),
            f = FICHAS[conjunto]?.[arquivo];
          instalar(tipo, b, { ...sugerir(b, nomeDe(arquivo), conjunto, f?.escala), estilo, ...f });
        } catch (x) {
          lidos.delete(tipo);
          CATALOGO[tipo] = ausente();
          esquecer(tipo);
          erros.push(`${conjunto}/${arquivo}: ${(x as Error).message}.`);
        }
        andamento.feitas++;
      }),
    );
    if (c.length) {
      for (const [, d] of c)
        for (const k of montarObjeto({ tipo: d.papel! }, 3, 'realista').keys()) material(k);
      await prontas();
      for (const [t, d] of c) {
        CATALOGO[t] = d;
        esquecer(t);
      }
    }
  };
  abertos++;
  avisar();
  try {
    const ja = l.filter((q) => usa.has(q.tipo)),
      cj = c.filter(([t]) => usa.has(t));
    if (ja.length || cj.length) {
      andamento.feitas = 0;
      andamento.total = ja.length;
      await ler(ja, cj);
      avisar();
    }
    aoUsar?.();
    await ler(
      l.filter((q) => !usa.has(q.tipo)),
      c.filter(([t]) => !usa.has(t)),
    );
  } finally {
    abertos--;
    avisar();
  }
  return erros;
}
/** Peças guardadas neste navegador, mais os conjuntos que o projeto precisa. */
export async function carregar(p: Projeto, aoUsar?: () => void): Promise<string[]> {
  const erros: string[] = [];
  try {
    for (const g of await noBanco<Guardada[]>('readonly', (s) => s.getAll()))
      try {
        instalar(g.tipo, await lerGlb(g.dados), g.ajustes, g.dados);
      } catch (e) {
        erros.push(`${g.ajustes.nome}: ${(e as Error).message}.`);
      }
  } catch {
    erros.push('O navegador não deixou abrir as peças guardadas.');
  }
  avisar();
  erros.push(...(await carregarEstilo(estiloDe(p), p, aoUsar)));
  return erros;
}
