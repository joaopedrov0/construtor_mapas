/** Névoa baixa, nos editores de regiões e cidades. */
import type { Onde } from '../ilha';
import { Barra } from '../partes';
import { COR_NEVOA, nevoaDe, type Nevoa } from './nevoa';

interface Props {
  v?: Nevoa;
  /** no fundo do mar não há névoa */ onde?: Onde;
  por: (v: Nevoa | undefined, junto?: string) => void;
}
const pc = (v: number) => Math.round(v * 100).toString() + '%';
export function PainelNevoa({ v, onde, por }: Props) {
  if (onde === 'mar') return null;
  const mudar = (d: Partial<Nevoa>, junto: string) => {
    por(nevoaDe({ ...v, ...d }), junto);
  };
  return (
    <>
      <div className="controles">
        <Barra
          rotulo="Névoa baixa"
          valor={v?.quanto ?? 0}
          min={0}
          max={1}
          passo={0.05}
          texto={v ? pc(v.quanto) : 'Sem'}
          mudar={(quanto) => {
            mudar({ quanto }, 'nevoa');
          }}
        />
        {v && (
          <>
            <Barra
              rotulo="Altura da névoa"
              valor={v.altura}
              min={0}
              max={1}
              passo={0.05}
              texto={pc(v.altura)}
              mudar={(altura) => {
                mudar({ altura }, 'nevoaAltura');
              }}
            />
            <label className="campo">
              Cor da névoa
              <input
                type="color"
                value={v.cor ?? COR_NEVOA}
                onChange={(e) => {
                  mudar({ cor: e.target.value }, 'nevoaCor');
                }}
              />
            </label>
          </>
        )}
      </div>
    </>
  );
}
