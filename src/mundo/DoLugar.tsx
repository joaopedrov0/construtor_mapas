/** Ajustes de um nome, lugar ou peça de natureza que não cabem no painel comum. */
import { Barra } from '../partes';
import { JEITOS, TEMAS } from './construcoes';
import { SOLTOS, TEXTO, type Marco, type Tema } from './modelo';
import { muda, usar } from './estado';
import { tonsDo, VARIA } from './simbolos';

/** Nome em uma ou mais linhas. */
export const Nome = ({ m }: { m: Marco }) => (
  <label className="campo">
    <span>Nome</span>
    <textarea
      aria-label="Nome do lugar"
      rows={m.nome.split('\n').length}
      title="Enter quebra a linha"
      value={m.nome}
      onChange={(e) => {
        muda.marco(m.id, { nome: e.target.value }, 'nome');
      }}
    />
  </label>
);
/** Cor e transparência do nome. */
export function Letreiro({ m }: { m: Marco }) {
  const t = tonsDo(usar((s) => s.r));
  return (
    <>
      <label className="campo">
        <span>Cor do nome</span>
        <span className="linha">
          <input
            type="color"
            aria-label="Cor do nome"
            value={m.cor ?? (m.tipo === 'mar' ? t.nomeMar : (t.letra ?? t.tinta))}
            onChange={(e) => {
              muda.marco(m.id, { cor: e.target.value }, 'cor');
            }}
          />
          {m.cor && (
            <button
              onClick={() => {
                muda.marco(m.id, { cor: undefined });
              }}
            >
              Automática
            </button>
          )}
        </span>
      </label>
      {m.tipo !== 'titulo' && (
        <Barra
          rotulo="Transparência"
          valor={1 - (m.opac ?? 1)}
          min={0}
          max={0.9}
          passo={0.05}
          texto={`${String(Math.round((1 - (m.opac ?? 1)) * 100))}%`}
          mudar={(v) => {
            muda.marco(m.id, { opac: +(1 - v).toFixed(2) }, 'opac');
          }}
        />
      )}
    </>
  );
}
const ComTema = ({ m }: { m: Marco }) => (
  <label className="campo">
    <span>Estilo</span>
    <select
      aria-label="Estilo do lugar"
      value={m.tema ?? ''}
      onChange={(e) => {
        muda.marco(m.id, { tema: (e.target.value || undefined) as Tema | undefined });
      }}
    >
      <option value="">Comum</option>
      {Object.entries(TEMAS).map(([t, { nome }]) => (
        <option key={t} value={t}>
          {nome}
        </option>
      ))}
    </select>
  </label>
);
/** Estilo e desenho de cidades, marcos e peças de natureza. */
export function Desenho({ m }: { m: Marco }) {
  const deCima = usar((s) => s.r.estilo === 'satelite'),
    solto = SOLTOS.includes(m.tipo),
    n = (solto ? VARIA[m.tipo] : JEITOS[m.tipo]) ?? 1;
  if (deCima || TEXTO.includes(m.tipo)) return null;
  return (
    <>
      {!solto && <ComTema m={m} />}
      {n > 1 && (
        <div className="linha">
          <button
            title={`${String(((m.v ?? 0) % n) + 1)} de ${String(n)}`}
            onClick={() => {
              muda.marco(m.id, { v: ((m.v ?? 0) + 1) % n });
            }}
          >
            Outro desenho
          </button>
        </div>
      )}
    </>
  );
}
