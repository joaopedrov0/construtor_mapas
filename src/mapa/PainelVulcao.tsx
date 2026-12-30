/** Medidas do próximo vulcão, nos editores de regiões e cidades. */
import { Barra } from '../partes';
import { Marca } from './controles';
import type { Molde } from './fogo';

interface Props {
  v: Molde;
  por: (v: Molde) => void;
  /** menor e maior raio, em partes do lado do mapa */ raios: [number, number];
  alturas: [number, number, number];
  /** escreve um diâmetro, dado em partes do lado */ largura: (d: number) => string;
}
export const PainelVulcao = ({ v, por, raios, alturas, largura }: Props) => (
  <>
    <div className="controles">
      <Barra
        rotulo="Tamanho do vulcão"
        valor={v.raio}
        min={raios[0]}
        max={raios[1]}
        passo={0.005}
        texto={largura(v.raio * 2)}
        mudar={(raio) => {
          por({ ...v, raio });
        }}
      />
      <Barra
        rotulo="Altura do vulcão"
        valor={v.altura}
        min={alturas[0]}
        max={alturas[1]}
        passo={alturas[2]}
        texto={`${v.altura.toLocaleString('pt-BR')} m`}
        mudar={(altura) => {
          por({ ...v, altura });
        }}
      />
      <Marca
        v={v.lava}
        por={(lava) => {
          por({ ...v, lava });
        }}
      >
        Com lava e fumaça
      </Marca>
    </div>
    <p className="dica">
      Clique no mapa para erguer a montanha. Ela passa a fazer parte do terreno: remover ou mover o
      vulcão depois só leva o nome e a fumaça. Para tirar tudo, use Desfazer.
    </p>
  </>
);

/** Fumaça de um vulcão já erguido. */
export const ForcaDaFumaca = ({ v = 1, por }: { v?: number; por: (v: number) => void }) => (
  <Barra
    rotulo="Fumaça"
    valor={v}
    min={0}
    max={2}
    passo={0.1}
    texto={v ? `${v.toLocaleString('pt-BR')}×` : 'adormecido'}
    mudar={por}
  />
);
