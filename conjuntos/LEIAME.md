# Conjuntos prontos

Cada pasta aqui é um conjunto. Coloque os `.glb` dentro dela e eles aparecem no editor:

    conjuntos/Taverna/mesa.glb
    conjuntos/Taverna/conjunto.json   (opcional)

O `conjunto.json` corrige o que o editor não adivinha. Só escreva o que for diferente:

    { "mesa.glb": { "nome": "Mesa longa", "grupo": "movel", "escala": 1, "giro": 0, "apoio": 0.78 },
      "vela.glb": { "grupo": "pequeno", "luz": 3.5, "corLuz": "#ffb765" } }

- `grupo`: `movel`, `pequeno` ou `estrutura` (coluna, do piso ao teto)
- `escala`: multiplica as medidas do arquivo, que devem estar em metros
- `giro` e `tomba`: quartos de volta; a frente da peça aponta para o sul
- `apoio`: altura em metros onde objetos pequenos pousam; `luz`: alcance em quadrados

O projeto guarda o nome da pasta e do arquivo. Renomear uma peça faz ela sumir dos projetos que a usam.
- `eleva`: altura do chão, para o que fica pendurado; `papel`: a peça simples que esta substitui quando o mapa é convertido

Para dizer o estilo e os créditos do conjunto inteiro, use a chave `_conjunto`:

    { "_conjunto": { "estilo": "realista", "creditos": "Autor, licença" }, "mesa.glb": { ... } }

`estilo` é `realista` ou `estilizado`. Sem ele, as peças aparecem nos dois.

## Conjuntos que já vêm

- **Realista**: modelos e texturas da Poly Haven (CC0), mais a pedra de castelo feita para este projeto. Os materiais de piso, parede, terreno e telhado estão em `materiais.json`
- **KayKit Dungeon**: estilizado, de Kay Lousberg (CC0)

Os dois são gerados por `python ferramentas/preparar_conjuntos.py`. Rodar de novo sobrescreve as fichas e os arquivos deles.

Depois, compacte: `cd ferramentas/compactar && npm install && npm run compactar`. As peças ficam com cerca de um terço do tamanho, sem perder triângulos.
