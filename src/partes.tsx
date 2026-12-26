/** Pedaços de interface usados pelos editores de regiões e de mundo. */
import { useEffect, useRef, useState } from "react";
import { CONJUNTOS, COR_NATURAL, igual, limpas, so, type Conjuntos, type Cores, type Tinta } from "./cores";
import { Icone } from "./icones";
import { lerItem, tirarItem, type Envio } from "./correio";
/** Mapa que veio de outro editor (`?trazer`), aberto só depois da confirmação. */
export function Chegada({ chave, oque, atual, pendente, salvar, abrir }: { chave: string; oque: string; atual: string; pendente: boolean; salvar: () => void; abrir: (e: Envio) => void }) {
  const [e, setE] = useState<Envio | null>(null); useEffect(() => { if (!new URLSearchParams(location.search).has("trazer")) return; history.replaceState(null, "", location.pathname); lerItem<Envio>(chave).then(v => { if (v) { setE(v); tirarItem(chave); } }).catch(err => console.warn("Mapa não recebido.", err)); }, []); if (!e) return null;
  return <div className="carregando" style={{ pointerEvents: "auto" }}><div className="placa" role="dialog" aria-label={`Abrir ${oque}`}><p>Abrir “{e.nome}” no lugar de “{atual}”?</p>{pendente && <small>“{atual}” tem mudanças que só estão neste navegador.</small>}<div className="linha">{pendente && <button onClick={salvar}>Salvar atual</button>}<button onClick={() => setE(null)}>Cancelar</button><button className="forte" onClick={() => { setE(null); abrir(e); }}>Abrir</button></div></div></div>;
}
export function Barra({ rotulo, valor, min, max, passo, texto, mudar }: { rotulo: string; valor: number; min: number; max: number; passo: number; texto: string; mudar: (v: number) => void }) { return <label className="campo"><span>{rotulo}</span><input type="range" aria-label={rotulo} min={min} max={max} step={passo} value={valor} onChange={e => mudar(+e.target.value)} /><output style={{ width: 64 }}>{texto}</output></label>; }
export const num = (v: number, d = 1) => v.toLocaleString("pt-BR", { maximumFractionDigits: d });

/** Cores do cenário: conjuntos prontos e cada cor em separado. `espera`: para editores que remontam a cena a cada cor. */
export function PainelCores({ c = {}, tintas, conjuntos = CONJUNTOS, natural = COR_NATURAL, brilha = true, espera = 0, por }: { c?: Cores; tintas: [Tinta, string][]; conjuntos?: Conjuntos; natural?: Cores; brilha?: boolean; espera?: number; /** `junto`: ainda mexendo na mesma cor, vale um passo só do desfazer */ por: (c?: Cores, junto?: string) => void }) {
  const relogio = useRef(0), usa = [...tintas.map(t => t[0]), ...(brilha ? ["brilho" as const] : [])], muda = (q: Cores, t: string) => { clearTimeout(relogio.current); const f = () => por(limpas(q), "cor" + t); if (espera) relogio.current = window.setTimeout(f, espera); else f(); };
  return <><h3>Cores</h3><div className="opcoes" role="group" aria-label="Conjuntos de cores">{conjuntos.map(([n, q]) => <button key={n} aria-pressed={igual(q, c, usa)} onClick={() => por(limpas(so(q, usa)))}>{n}</button>)}</div>
    <div className="cores">{tintas.map(([t, n]) => <div key={t}><label><input type="color" aria-label={`Cor: ${n.toLowerCase()}`} value={c[t] ?? natural[t]} onChange={e => muda({ ...c, [t]: e.target.value }, t)} />{n}</label>{c[t] && <button className="ic" aria-label={`${n}: voltar à cor natural`} title="Voltar à cor natural" onClick={() => por(limpas({ ...c, [t]: undefined }))}><Icone n="desf" t={15} /></button>}</div>)}</div>
    {brilha && <div className="controles"><Barra rotulo="Brilho da água" valor={c.brilho ?? 0} min={0} max={1} passo={.05} texto={c.brilho ? `${Math.round(c.brilho * 100)}%` : "Sem"} mudar={brilho => por(limpas({ ...c, brilho }), "brilho")} /></div>}</>;
}
