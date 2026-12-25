/** Pedaços de interface usados pelos editores de regiões e de mundo. */
import { useEffect, useState } from "react";
import { lerItem, tirarItem, type Envio } from "./correio";
/** Mapa que veio de outro editor (`?trazer`), aberto só depois da confirmação. */
export function Chegada({ chave, oque, atual, pendente, salvar, abrir }: { chave: string; oque: string; atual: string; pendente: boolean; salvar: () => void; abrir: (e: Envio) => void }) {
  const [e, setE] = useState<Envio | null>(null); useEffect(() => { if (!new URLSearchParams(location.search).has("trazer")) return; history.replaceState(null, "", location.pathname); lerItem<Envio>(chave).then(v => { if (v) { setE(v); tirarItem(chave); } }).catch(err => console.warn("Mapa não recebido.", err)); }, []); if (!e) return null;
  return <div className="carregando" style={{ pointerEvents: "auto" }}><div className="placa" role="dialog" aria-label={`Abrir ${oque}`}><p>Abrir “{e.nome}” no lugar de “{atual}”?</p>{pendente && <small>“{atual}” tem mudanças que só estão neste navegador.</small>}<div className="linha">{pendente && <button onClick={salvar}>Salvar atual</button>}<button onClick={() => setE(null)}>Cancelar</button><button className="forte" onClick={() => { setE(null); abrir(e); }}>Abrir</button></div></div></div>;
}
export function Barra({ rotulo, valor, min, max, passo, texto, mudar }: { rotulo: string; valor: number; min: number; max: number; passo: number; texto: string; mudar: (v: number) => void }) { return <label className="campo"><span>{rotulo}</span><input type="range" aria-label={rotulo} min={min} max={max} step={passo} value={valor} onChange={e => mudar(+e.target.value)} /><output style={{ width: 64 }}>{texto}</output></label>; }
export const num = (v: number, d = 1) => v.toLocaleString("pt-BR", { maximumFractionDigits: d });
