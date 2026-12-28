/** Peças da construção já montadas. Só são refeitas quando muda algo de que dependem, e as duas vistas do editor usam as mesmas. */
import type * as THREE from 'three';
import { casas } from './casas';
import type { Baldes } from './geometria';
import type { Andar, Projeto } from './modelo';
import { herdar } from './noTelhado';

/** o que não muda a forma de nenhuma peça */ const DE_FORA = new Set([
    'nome',
    'sol',
    'efeitos',
    'capturas',
    'curvas',
    'copas',
    'vida',
  ]),
  /** conjuntos guardados; passando disso, sai o que não é usado há mais tempo */ LIMITE = 96;

const doAndar = (a: Andar) =>
  Object.entries(a).filter(([k]) => k !== 'objetos' && k !== 'nome') as [string, unknown][];
/** Tudo de que paredes, pisos e telhados dependem. Um campo novo no mapa entra aqui sozinho. */
export const daEstrutura = (p: Projeto): unknown[] =>
  Object.entries(p)
    .filter(([k]) => !DE_FORA.has(k))
    .flatMap(([k, v]) => (k === 'andares' ? p.andares.flatMap(doAndar) : [[k, v]]))
    .flat();
/** O mesmo para o que fica dentro e fora dela. */
export const dosObjetos = (p: Projeto): unknown[] => [
  ...daEstrutura(p),
  p.vida?.neve,
  ...p.andares.map((a) => a.objetos),
];
export const iguais = (a: unknown[], b: unknown[]) =>
  a.length === b.length && a.every((v, i) => Object.is(v, b[i]));

export type Prontas = [material: string, THREE.BufferGeometry][];
interface Guardada {
  de: unknown[];
  p: Projeto;
  l: Prontas;
}
export class Estoque {
  private g = new Map<string, Guardada>();
  /** montagens feitas até agora, para os testes */ feitas = 0;

  /** `nome` diz o que é; `de`, do que depende. */
  pegar(nome: string, p: Projeto, de: unknown[], monta: () => Baldes): Prontas {
    const a = this.g.get(nome);
    this.g.delete(nome);
    if (a && iguais(a.de, de)) {
      this.g.set(nome, a);
      if (a.p !== p) passarTelhados(a.p, p);
      a.p = p;
      return a.l;
    }
    if (a) this.soltar(a);
    const l: Prontas = [];
    for (const [k, b] of monta()) if (b.i.length) l.push([k, b.geo()]);
    this.feitas++;
    this.g.set(nome, { de, p, l });
    this.aparar();
    return l;
  }
  limpar() {
    for (const a of this.g.values()) this.soltar(a);
    this.g.clear();
  }
  private aparar() {
    for (const [n, a] of this.g) {
      if (this.g.size <= LIMITE) return;
      this.soltar(a);
      this.g.delete(n);
    }
  }
  private soltar(a: Guardada) {
    for (const [, g] of a.l) g.dispose();
  }
}
/** As alturas dos telhados são anotadas ao montar: quem reaproveita as peças leva as anotações junto. */
function passarTelhados(de: Projeto, para: Projeto) {
  herdar(de, para);
  const a = casas(de),
    b = casas(para);
  b?.forEach((c, i) => {
    if (a?.[i]) herdar(a[i].p, c.p);
  });
}
