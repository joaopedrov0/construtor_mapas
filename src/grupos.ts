/** Onde cada peça aparece na barra, pelo que ela é. Vale o nome; o que não couber em nenhum tipo vai para "Outros".
 *  Construção: foi erguido e fica preso ao lugar. Mobília: dá para mudar de lugar. Natureza: existiria ali sem ninguém. */
import type { Def, Grupo } from './catalogo';
export type Categoria = 'Construção' | 'Mobília' | 'Natureza';
export interface Lugar {
  cat: Categoria;
  tipo: string;
}
export const OUTROS = 'Outros';
const limpa = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const REGRAS: Record<Grupo, [Categoria, string, RegExp][]> = {
  movel: [
    ['Construção', 'Pátio', /fogueira/],
    ['Mobília', 'Tapetes', /tapete|passadeira/],
    ['Mobília', 'Luz e fogo', /lareira|fogao|forno|tocha|lustre|candelabro|lampi|vela/],
    ['Mobília', 'Mesas', /mesa|escrivaninha|balcao|altar|table|desk/],
    ['Mobília', 'Assentos', /cadeira|banc|banqu|poltrona|sofa|trono|rede|chair|stool|bench/],
    ['Mobília', 'Camas', /cama|colchonete|berco|\bbed/],
    [
      'Mobília',
      'Armários e baús',
      /estante|armario|comoda|bau|prateleira|shelf|cabinet|chest|barr|caixa|caixote|tonel|crate|box/,
    ],
    [
      'Mobília',
      'Enfeites',
      /estatua|vaso|planta|costela|espelho|relogio|busto|quadro|bandeira|estandarte|escudo/,
    ],
  ],
  pequeno: [
    ['Mobília', 'Luz e fogo', /vela|lampi|castical|orbe|luz|lanterna|tocha/],
    ['Mobília', 'Livros', /livro|pergaminho|mapa|carta|book|scroll/],
    [
      'Mobília',
      'Comida e louça',
      /pao|paes|maca|pera|cebola|bolo|fruta|servido|comida|garraf|frasco|pocao|vinho|prato|taca|caneca|colher|faca|tabua|frigideira|panela|tigela|balde|cesto/,
    ],
    [
      'Mobília',
      'Enfeites',
      /planta|flor|erva|vaso|busto|relogio|almofada|passadeira|colar|bola|estatu/,
    ],
    [
      'Mobília',
      'Aventura',
      /adaga|luneta|corda|cristal|cristais|espada|escudo|cranio|moeda|cajado|vassoura|chapeu|alaude|chave|arma/,
    ],
  ],
  estrutura: [['Construção', 'Colunas', /(?:)/]],
  // "Banco de pedra" é do pátio e "Toco de árvore" é madeira, por isso vêm antes
  jardim: [
    ['Construção', 'Pátio', /^banco de pedra|poco|fonte|poste|placa|estatua/],
    ['Natureza', 'Pedras e madeira', /^toco|^tronco/],
    ['Natureza', 'Árvores', /arvore|carvalho|pinheiro|palmeira|tree/],
    ['Natureza', 'Plantas', /arbusto|cerca viva|sebe|samambaia|flor|planta|grama/],
    ['Natureza', 'Pedras e madeira', /pedra|toco|tronco|lenha|rocha/],
    ['Construção', 'Pátio', /banco|cerca/],
  ],
};
export function lugar(d: Pick<Def, 'nome' | 'grupo'>): Lugar {
  const n = limpa(d.nome),
    r = REGRAS[d.grupo].find((q) => q[2].test(n));
  return r
    ? { cat: r[0], tipo: r[1] }
    : { cat: d.grupo === 'jardim' ? 'Natureza' : 'Mobília', tipo: OUTROS };
}
