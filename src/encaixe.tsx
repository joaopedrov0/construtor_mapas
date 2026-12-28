/** Mapa guardado dentro de um lugar: construção (região e cidade) ou cidade inteira (região). */
import { useMemo, useRef, useState } from 'react';
import { guardarItem, type Envio } from './correio';
export interface Mapa {
  nome: string;
  dados: string;
}
const ehCidade = (t: string) => {
  try {
    return JSON.parse(t)?.tipo === 'cidade';
  } catch {
    return false;
  }
};
export function Encaixe({
  mapa,
  onde,
  mudar,
  aviso,
  cidade,
}: {
  mapa?: Mapa;
  onde: string;
  mudar: (m?: Mapa) => void;
  aviso: (t: string) => void;
  /** presente quando o lugar aceita cidades */ cidade?: {
    criar?: () => Promise<Mapa>;
    doEditor: () => Promise<Mapa | null>;
  };
}) {
  const arq = useRef<HTMLInputElement>(null),
    [ocupado, setOcupado] = useState(false),
    cid = useMemo(() => !!mapa && ehCidade(mapa.dados), [mapa]),
    tentar = async (f: () => Promise<void>) => {
      setOcupado(true);
      await new Promise((k) => setTimeout(k, 30));
      try {
        await f();
      } catch (e) {
        aviso((e as Error).message);
      } finally {
        setOcupado(false);
      }
    };
  const por = (texto: string) => {
    try {
      const d = JSON.parse(texto);
      if (!Array.isArray(d?.andares) && !(cidade && d?.tipo === 'cidade')) throw 0;
      mudar({ nome: String(d.nome || 'Sem nome'), dados: texto });
    } catch {
      aviso(
        cidade
          ? 'Este arquivo não é uma construção nem uma cidade do Construtor.'
          : 'Este arquivo não é uma construção do Construtor.',
      );
    }
  };
  const casa = () => {
      const t = localStorage.getItem('construtor-mapas:projeto');
      if (t) por(t);
      else aviso('Não há construção aberta no outro editor deste navegador.');
    },
    vila = () =>
      tentar(async () => {
        const m = await cidade!.doEditor();
        if (m) mudar(m);
        else aviso('Não há cidade aberta no outro editor deste navegador.');
      });
  const abrir = async () => {
    const w = window.open('about:blank', '_blank');
    try {
      await guardarItem(cid ? 'envio-cidade' : 'envio', {
        nome: mapa!.nome,
        dados: mapa!.dados,
      } satisfies Envio);
      if (w)
        w.location.href = new URL(
          cid ? './cidade.html?trazer' : './construcao.html?trazer',
          location.href,
        ).href;
      else aviso('O navegador bloqueou a nova aba.');
    } catch (e) {
      w?.close();
      aviso((e as Error).message);
    }
  };
  return (
    <section>
      <h2>{cidade ? 'Mapa deste lugar' : 'Construção'}</h2>
      {mapa ? (
        <>
          <p className="nota">{mapa.nome}</p>
          <div className="linha">
            <button className="forte" onClick={abrir}>
              {cid ? 'Abrir cidade' : 'Abrir construção'}
            </button>
            <button onClick={() => mudar(undefined)}>Desligar</button>
          </div>
        </>
      ) : (
        <p className="nota">
          {cidade
            ? 'Ligue aqui a cidade ou a construção deste lugar.'
            : 'Ligue aqui o mapa interno deste lugar.'}{' '}
          Uma cópia fica guardada {onde}.
        </p>
      )}
      {cidade?.criar && !mapa && (
        <div className="linha">
          <button
            className="forte"
            disabled={ocupado}
            title="Sorteia uma cidade com o mar ou o rio do lado certo"
            onClick={() => tentar(async () => mudar(await cidade.criar!()))}
          >
            {ocupado ? 'Criando…' : 'Criar cidade daqui'}
          </button>
        </div>
      )}
      <div className="linha">
        <button onClick={() => arq.current?.click()}>
          {mapa ? 'Trocar arquivo' : 'Escolher arquivo'}
        </button>
        {(!mapa || !cid) && (
          <button title="Usa a construção que está aberta agora no outro editor" onClick={casa}>
            {mapa
              ? 'Atualizar do editor'
              : cidade
                ? 'Usar a construção aberta'
                : 'Usar a do editor'}
          </button>
        )}
        {cidade && (!mapa || cid) && (
          <button
            disabled={ocupado}
            title="Usa a cidade que está aberta agora no editor de cidades"
            onClick={vila}
          >
            {mapa ? 'Atualizar do editor' : 'Usar a cidade aberta'}
          </button>
        )}
      </div>
      <input
        ref={arq}
        type="file"
        accept=".json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) por(await f.text());
        }}
      />
    </section>
  );
}
