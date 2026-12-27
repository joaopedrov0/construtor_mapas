/** Cores do cenário, iguais nos quatro editores: cada um usa as tintas que fazem sentido nele. */
export const TINTAS = ['grama', 'arvores', 'pedra', 'terra', 'agua', 'lavoura', 'areia'] as const;
export type Tinta = (typeof TINTAS)[number];
/** Só as cores trocadas; o que falta fica natural. `brilho` faz a água emitir luz, de 0 a 1. */
export type Cores = Partial<Record<Tinta, string>> & { brilho?: number };
export const COR_NATURAL: Record<Tinta, string> = {
  grama: '#5c6a3c',
  arvores: '#48592c',
  pedra: '#a8a194',
  terra: '#92795a',
  agua: '#2c5c68',
  lavoura: '#a89a5c',
  areia: '#cdb07c',
};
export type Conjuntos = [string, Cores][];
export const CONJUNTOS: Conjuntos = [
  ['Natural', {}],
  ['Outono', { grama: '#8a7a3e', arvores: '#b5622a', terra: '#7d6047', lavoura: '#a8803c' }],
  [
    'Neve',
    {
      grama: '#dfe7ec',
      arvores: '#9fb4b4',
      terra: '#b9c0c2',
      pedra: '#a3adb5',
      agua: '#5f9fb8',
      lavoura: '#cfd3cd',
      areia: '#d3d8da',
    },
  ],
  [
    'Deserto',
    {
      grama: '#cda768',
      arvores: '#7f8447',
      terra: '#c0935a',
      pedra: '#c2a27a',
      agua: '#3f938f',
      lavoura: '#b99a55',
      areia: '#d8b173',
    },
  ],
  [
    'Pântano',
    {
      grama: '#5f6438',
      arvores: '#424d2c',
      terra: '#54482f',
      pedra: '#747868',
      agua: '#53602b',
      lavoura: '#6a6238',
      areia: '#7a7048',
    },
  ],
  [
    'Lava',
    {
      grama: '#4d4541',
      arvores: '#3a302b',
      terra: '#3f3532',
      pedra: '#5c5451',
      agua: '#ff4a0c',
      lavoura: '#4a403a',
      areia: '#57483f',
      brilho: 1,
    },
  ],
  [
    'Encantada',
    { grama: '#4a7566', arvores: '#8558b8', agua: '#1fc9c0', lavoura: '#6f7f86', brilho: 0.6 },
  ],
];
/** O mundo é papel e tinta: tons mais claros, para nomes e traços continuarem legíveis. */
export const NATURAL_MUNDO = {
  grama: '#e9e2bd',
  arvores: '#7ba35b',
  pedra: '#e8dcc3',
  agua: '#9cc4cf',
  areia: '#d9ab5f',
} satisfies Cores;
export const CONJUNTOS_MUNDO: Conjuntos = [
  ['Natural', {}],
  ['Outono', { grama: '#ecd9a8', arvores: '#d08a45', pedra: '#e0c8a4' }],
  [
    'Neve',
    { grama: '#eef2f3', arvores: '#9dbab8', pedra: '#dfe6ea', agua: '#a9c9d8', areia: '#cfd8dc' },
  ],
  [
    'Deserto',
    { grama: '#eed3a0', arvores: '#a9a960', pedra: '#e3c193', agua: '#8fc4bd', areia: '#d79a4c' },
  ],
  [
    'Pântano',
    { grama: '#c6c79a', arvores: '#76854f', pedra: '#b5b39a', agua: '#93a27a', areia: '#a8965f' },
  ],
  [
    'Lava',
    { grama: '#5a4d49', arvores: '#6f4f42', pedra: '#7a6a64', agua: '#e2602a', areia: '#94593a' },
  ],
  [
    'Encantada',
    { grama: '#d3e2d8', arvores: '#a884cf', pedra: '#d5cbe2', agua: '#7fd3cd', areia: '#dcbfd8' },
  ],
];
export function coresDe(c: unknown): Cores | undefined {
  if (!c || typeof c !== 'object') return;
  const q = c as Record<string, unknown>,
    r: Cores = {};
  for (const t of TINTAS) if (typeof q[t] === 'string' && /^#[0-9a-f]{6}$/i.test(q[t])) r[t] = q[t];
  if (typeof q.brilho === 'number' && q.brilho > 0) r.brilho = Math.min(1, q.brilho);
  return limpas(r);
}
/** Sem os campos vazios; sem cor nenhuma, não fica nada no arquivo. */
export const limpas = (c: Cores) => {
  const l = Object.fromEntries(Object.entries(c).filter(([, v]) => v)) as Cores;
  return Object.keys(l).length ? l : undefined;
};
/** O conjunto só com o que este editor usa. */
export const so = (q: Cores, usa: readonly (Tinta | 'brilho')[]): Cores =>
  Object.fromEntries(usa.flatMap((k) => (q[k] ? [[k, q[k]]] : [])));
export const igual = (a: Cores, b: Cores, usa: readonly (Tinta | 'brilho')[]) =>
  usa.every((k) => (a[k] || undefined) === (b[k] || undefined));
/** Um mundo de Lava gera regiões de Lava. Cores próprias do papel não servem para a paisagem. */
export const doMundo = (c?: Cores) => {
  const n = c && CONJUNTOS_MUNDO.find(([, q]) => igual(q, c, TINTAS))?.[0];
  return n && n !== 'Natural' ? CONJUNTOS.find((q) => q[0] === n)![1] : undefined;
};
/** No sombreador: troca a cor e guarda o claro-escuro. `base` é a claridade comum do que é pintado. */
export const TOM =
  'vec3 tom(vec3 c, vec4 t, float base){ return t.a < .5 ? c : t.rgb*clamp(dot(c, vec3(.3,.59,.11))/base, .3, 2.); }';
