/** Paleta das casas e telhados, igual na cidade e na região: vale para o mapa todo, para um bairro ou para um lugar. */
import * as THREE from "three";
export interface Tons { parede?: string; telhado?: string }
export const TONS_NATURAIS: Required<Tons> = { parede: "#d8c8a8", telhado: "#a4523a" };
export const PALETAS: [string, Tons][] = [["Variadas", {}], ["Cal e terracota", { parede: "#ece3d0", telhado: "#b5562f" }], ["Pedra e ardósia", { parede: "#a9a59b", telhado: "#4a5a70" }], ["Branco e azul", { parede: "#f1efe8", telhado: "#2f6fa8" }], ["Madeira e musgo", { parede: "#8a6a48", telhado: "#5d6f3c" }], ["Barro e palha", { parede: "#b98a5e", telhado: "#c9a655" }], ["Sombria", { parede: "#6b6670", telhado: "#33303c" }], ["Real", { parede: "#ddd0b4", telhado: "#6a3a7c" }]];
const cor = (v: unknown) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
export function tonsDe(v: unknown): Tons | undefined { if (!v || typeof v !== "object") return; const q = v as Tons, parede = cor(q.parede), telhado = cor(q.telhado); return parede || telhado ? { ...(parede && { parede }), ...(telhado && { telhado }) } : undefined; }
/** O tom do bairro ou do lugar vale mais que o do mapa, parte por parte. */
export const soma = (mapa?: Tons, dele?: Tons): Tons | undefined => mapa && dele ? { ...mapa, ...dele } : dele ?? mapa;
export const iguais = (a?: Tons, b?: Tons) => a?.parede === b?.parede && a?.telhado === b?.telhado;
/** A mesma cor, um pouco mais clara ou escura em cada casa. `s` de 0 a 1. */
export function variada(c: string, s: number, k = new THREE.Color()): THREE.Color { return k.set(c).offsetHSL((s * 7 % 1 - .5) * .018, 0, (s * 13 % 1 - .5) * .09); }
