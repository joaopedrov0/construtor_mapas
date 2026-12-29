/** Bandeja da imagem de decalque: desenhar por cima de um mapa que já existe. */
import { useRef, useState } from 'react';
import { Barra } from '../partes';
import { Marca } from '../mapa/controles';
import { abrirFundo, lerCores, papelDaImagem, tracarFundo, type Cores } from './fundo';
import type { Fundo } from './modelo';
import { muda, usar } from './estado';
import type { Destino, Grupo } from './tracar';

type Escolhas = readonly (readonly [Destino, string])[];
const COSTA: Escolhas = [
  ['mar', 'Água'],
  ['campo', 'Terra'],
  ['traco', 'Letras e contornos'],
];
const TERRA: Escolhas = [
  ['campo', 'Campo'],
  ['floresta', 'Floresta'],
  ['selva', 'Selva'],
  ['estepe', 'Estepe'],
  ['deserto', 'Deserto'],
  ['pantano', 'Pântano'],
  ['neve', 'Neve'],
  ['devastada', 'Devastada'],
  ['vulcanica', 'Vulcânica'],
  ['montanhas', 'Montanhas'],
  ['colinas', 'Colinas'],
  ['cor', 'Esta mesma cor'],
];
const porcento = (v: number) => `${String(Math.round(v * 100))}%`;
const css = (c: number[]) => `rgb(${c.map((v) => Math.round(v)).join(' ')})`;

function Lista({
  nome,
  l,
  de,
  por,
}: {
  nome: string;
  l: Grupo[];
  de: Escolhas;
  por: (l: Grupo[]) => void;
}) {
  return (
    <div className="controles" role="group" aria-label={nome} style={{ marginTop: 8 }}>
      {l.map((g, i) => (
        <label className="campo" key={css(g.cor)}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <i style={{ width: 18, height: 18, borderRadius: 4, background: css(g.cor) }} />
            {porcento(g.parte)}
          </span>
          <select
            aria-label={`${nome}, cor ${String(i + 1)}`}
            value={g.destino}
            onChange={(e) => {
              const destino = e.target.value as Destino;
              por(l.map((q, k) => (k === i ? { ...q, destino } : q)));
            }}
          >
            {de.map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
/** Traçado automático: primeiro mostra as cores, depois desenha. */
function Automatico() {
  const [l, setL] = useState<Cores>({ costa: [], terra: [] });
  if (!l.costa.length)
    return (
      <div className="opcoes" style={{ marginTop: 8 }}>
        <button
          onClick={() => {
            void lerCores().then(setL);
          }}
        >
          Traçar costa e climas da imagem
        </button>
      </div>
    );
  return (
    <>
      <p className="dica">1. O que é água e o que é terra?</p>
      <Lista
        nome="Água e terra"
        l={l.costa}
        de={COSTA}
        por={(costa) => {
          setL({ ...l, costa });
          void lerCores(costa).then(setL);
        }}
      />
      <p className="dica">2. O que é cada cor da terra? Letras e desenhos já saíram.</p>
      <Lista
        nome="Climas"
        l={l.terra}
        de={TERRA}
        por={(terra) => {
          setL({ ...l, terra });
        }}
      />
      <p className="dica">Traçar troca o que está no papel. Ctrl+Z volta.</p>
      <div className="opcoes" style={{ marginTop: 8 }}>
        <button
          className="forte"
          onClick={() => {
            void tracarFundo(l);
          }}
        >
          Traçar
        </button>
        <button
          onClick={() => {
            setL({ costa: [], terra: [] });
          }}
        >
          Fechar
        </button>
      </div>
    </>
  );
}
function Ajuste({ f }: { f: Fundo }) {
  const por = (d: Partial<Fundo>) => {
    muda.mundo({ fundo: { ...f, ...d } });
  };
  const meio = f.x + f.w / 2,
    alto = f.y + (f.w * f.prop) / 2;
  return (
    <div className="controles">
      <Marca
        v={f.ver}
        por={(ver) => {
          por({ ver });
        }}
      >
        Mostrar a imagem
      </Marca>
      <Barra
        rotulo="Transparência"
        valor={1 - f.opac}
        min={0}
        max={0.95}
        passo={0.05}
        texto={porcento(1 - f.opac)}
        mudar={(v) => {
          por({ opac: 1 - v });
        }}
      />
      <Barra
        rotulo="Largura da imagem"
        valor={f.w}
        min={150}
        max={3000}
        passo={5}
        texto={porcento(f.w / 1500)}
        mudar={(w) => {
          por({ w, x: meio - w / 2, y: alto - (w * f.prop) / 2 });
        }}
      />
      {(
        [
          ['x', 'Mover para o lado'],
          ['y', 'Mover para baixo'],
        ] as const
      ).map(([k, rotulo]) => (
        <Barra
          key={k}
          rotulo={rotulo}
          valor={f[k]}
          min={-1500}
          max={1500}
          passo={2}
          texto={String(Math.round(f[k]))}
          mudar={(v) => {
            por({ [k]: v });
          }}
        />
      ))}
    </div>
  );
}
export function Decalque() {
  const f = usar((s) => s.r.fundo),
    arq = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className="opcoes">
        <button className={f ? '' : 'forte'} onClick={() => arq.current?.click()}>
          {f ? 'Trocar imagem' : 'Abrir imagem'}
        </button>
        {f && <button onClick={papelDaImagem}>Ajustar o papel à imagem</button>}
        {f && (
          <button
            onClick={() => {
              muda.mundo({ fundo: undefined });
            }}
          >
            Tirar imagem
          </button>
        )}
      </div>
      <input
        ref={arq}
        type="file"
        accept="image/*"
        aria-label="Imagem de fundo"
        hidden
        onChange={(e) => {
          const { files } = e.target;
          void abrirFundo(files?.[0]).then(() => {
            e.target.value = '';
          });
        }}
      />
      {f ? (
        <>
          <Ajuste f={f} />
          <Automatico key={f.img.length} />
        </>
      ) : (
        <p className="dica">
          Abra um mapa que você já tem e desenhe por cima dele. A imagem só aparece aqui: ela não
          sai na exportação.
        </p>
      )}
    </>
  );
}
