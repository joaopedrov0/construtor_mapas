# Construtor de mapas

Editor de construções em 3D para RPG de mesa: monte o prédio uma vez e tire dele quantos mapas precisar, em PNG ou `.uvtt`.

**Abrir:** https://joaopedrov0.github.io/construtor_mapas/

![O editor com a planta e a vista inclinada lado a lado](docs/editor.jpg)

O mapa em andamento fica salvo só no seu navegador. Use **Salvar** para baixar o arquivo e não perder o trabalho.

## Os quatro editores

A página de entrada é um menu com os quatro editores e a [mesa de jogo](https://joaopedrov0.github.io/construtor_mapas/mesa.html).

| Editor                                                                        | Para quê                                                      |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [Construções](https://joaopedrov0.github.io/construtor_mapas/construcao.html) | Casas, castelos e cavernas por dentro, andar por andar        |
| [Cidades](https://joaopedrov0.github.io/construtor_mapas/cidade.html)         | Bairros, ruas, muralhas e movimento conforme a hora, até 3 km |
| [Regiões](https://joaopedrov0.github.io/construtor_mapas/regiao.html)         | Relevo, climas, rios, estradas e lugares                      |
| [Mundo](https://joaopedrov0.github.io/construtor_mapas/mundo.html)            | Continentes, países e mares, em mapa ou globo                 |

Um mapa pode guardar outro: o mundo gera regiões, a região guarda cidades e a cidade guarda construções. Tudo fica salvo no navegador; use **Salvar** para baixar o arquivo.

## Desenvolvimento

    npm install
    npm run dev      # abre em http://localhost:5180
    npm run teste    # regras do modelo e do .uvtt

Para contribuir, instale também o formatador e o lint, que são conferidos a cada commit:

    npm ci --prefix qualidade
    npm run formatar      # arruma a formatação
    npm run lint          # tamanho, complexidade e tipos

O que já passava dos limites está em `qualidade/excecoes.json`, e a lista só pode diminuir. Depois de arrumar um caso, rode `npm run lint:enxugar`.
node testes/menu.mjs # menu inicial no Chrome (com o dev ligado)
node testes/navegador.mjs # uso completo no Chrome (com o dev ligado)
node testes/objetos.mjs # formas livres e objetos no Chrome
node testes/luz.mjs # iluminação e capturas à noite no Chrome
node testes/pecas.mjs # importação de peças no Chrome
node testes/estilos.mjs # estilos do mapa no Chrome
node testes/variacoes.mjs # portas e janelas no Chrome
node testes/niveis.mjs # escadas, altura do piso e varandas no Chrome
node testes/telhados.mjs # telhados e vista de interior no Chrome
node testes/noTelhado.mjs # chaminés, janelas de telhado e escadas no Chrome
node testes/jardim.mjs # árvores, caminhos e cercas no Chrome
node testes/pontes.mjs # pontes e copas transparentes no Chrome
node testes/relevo.mjs # morros, valas e objetos na ponte no Chrome
node testes/duas.mjs # planta e outra vista lado a lado no Chrome
node testes/passarelas.mjs # pontes entre andares no Chrome
node testes/tons.mjs # tonalidade de pedras e madeiras no Chrome
node testes/chao.mjs # tonalidade do chão, dos caminhos e da água no Chrome
node testes/repeticao.mjs # mede se o padrão dos terrenos se repete e o custo por quadro (rode sozinho)
node testes/efeitos.mjs # névoa, grama, filtros e o custo de cada um (rode sozinho)
node testes/chuva.mjs # chuva, chão molhado e cômodos secos (rode sozinho)
node testes/organizacao.mjs # abre cada tipo da barra e confere atalhos, busca e sobreposição
node testes/casas.mjs # casas em alturas diferentes, ponte entre elas e câmera livre no Chrome
node testes/obra.mjs # giro, sustentação, cores, busca e painéis no Chrome
node testes/plantio.mjs # área, linha, caminhos ligados e escada cercada no Chrome
sh testes/todos.sh # todos os testes no Chrome, dois por vez
npm run build

O projeto fica salvo no navegador; "Salvar arquivo" gera um `.construcao.json` para guardar ou mover.

## Aplicativo para Windows

A pasta `aplicativo/` empacota o mesmo site em um programa instalável, com [Tauri](https://tauri.app). Ele funciona sem internet: a única consulta é a da página de versões do GitHub, ao abrir o menu, para avisar quando há uma versão mais nova. Ao salvar, pergunta a pasta. E guarda os mapas separado do navegador: para levar um mapa de um para o outro, use Salvar e Abrir. Precisa do Rust e das ferramentas de C++ do Visual Studio.

    npm ci --prefix aplicativo
    cd aplicativo
    npm run montar   # gera o instalador em src-tauri/target/release/bundle/nsis
    npm run testar   # abre o programa montado e confere os editores e a mesa

## Estilos

Cada mapa é **Realista** ou **Estilizado**, e a lista mostra só as peças e os materiais desse estilo. "Converter" troca o que já está no mapa.

## A tela

- **Vistas (no alto):** Planta, Inclinada, Livre, Interior e Por fora. **Lado a lado** mostra a planta à esquerda e a outra vista à direita; dá para editar nas duas, e a divisória no meio se arrasta.
- **Barra de baixo:** cada coisa mora em um lugar só, pelo que ela é.
  - **Construção:** o que foi erguido e fica preso ao lugar (cômodos, paredes, cercas, portas, escadas, colunas, telhado, caminhos, pontes, poço, fonte).
  - **Mobília:** o que dá para mudar de lugar, grande ou pequeno.
  - **Natureza:** o que existiria ali sem ninguém (chão, relevo, água, árvores, plantas, pedras).
  - **Ambiente:** hora do dia, luz, clima e cor da imagem. **Exportar:** as áreas que viram imagem para a mesa.
  - Cada tipo lembra a última ferramenta ou peça usada. As letras no canto dos botões são os atalhos. A seta no canto da bandeja a recolhe, para ver mais do mapa.
- **Objeto selecionado:** as ações aparecem ao lado dele; o último botão abre tamanho, giro e troca de peça.
- **Menu (canto esquerdo):** novo, exemplo, abrir, salvar e estilo do mapa. **À direita:** andares (`+` cria, o lápis edita o atual), enquadrar, girar e voltar o giro.
- **Buscar (`Ctrl+K`):** digite o nome de uma ferramenta, peça ou ajuste.
- **Câmera:** o botão direito move e, com Shift, gira as vistas juntas. Na vista **Livre**, o botão direito gira e muda o ângulo, e com Shift (ou com o botão do meio) move.
- **Cores:** com um móvel selecionado, a gota abre as cores da madeira e do tecido.

## Escadas, desníveis e varandas

- **Escada (E):** clique no pé, em cada curva e no topo; Enter termina. O painel muda forma, largura, corrimão e até onde ela sobe. A abertura no andar de cima tem quadrados inteiros, e "Cercar a abertura de cima" põe a cerca.
- **Altura de um cômodo:** selecione o piso dele e abra "Geral".
- **Altura do piso (N):** arraste a área que vai ficar mais alta. Uma escada traçada até ela para na altura certa.
- **Varanda:** no andar de cima, desenhe um ambiente, marque "Sem telhado" e use Construção → Cercas e muretas (`B`) → "Cercar".

## Área externa

- **Árvores, plantas e pedras (`A`):** ficam em Natureza; poço, fonte, banco e poste, em Construção → Pátio. **Área** espalha a peça com a densidade escolhida; **Linha** encosta uma na outra, como em uma cerca viva. Vale também para os móveis.
- **Caminhos** (Construção) **e água** (Natureza), tecla `T`: clique nos pontos e aperte Enter; largura e material ficam no painel. Perto de outro caminho, o ponto se liga a ele.
- **Pontes:** em Construção → Caminhos e pontes, escolha Ponte de madeira ou de pedra e clique nas duas pontas. Ao encostar em uma construção, a ponte termina sozinha; em terreno aberto, aperte Enter. Para ligar andares, clique na primeira ponta, troque de andar e clique na segunda. Nas paredes onde encosta, a ponte abre uma porta ou um vão livre, à sua escolha no painel. O andar de cada ponta também pode ser trocado no painel, com a ponte selecionada.
- **Tonalidades:** pisos, paredes, telhas, portas, janelas, paredes baixas, escadas, pontes, a estrutura embaixo da casa, o chão em volta, caminhos e rios têm uma linha de tons no painel, com cores prontas e “Outra cor”. A textura continua a mesma. Trocar de material volta à cor original.
- **Efeitos:** em Ambiente ficam a chuva (com chão molhado, poças e céu nublado; não chove em cômodos cobertos), a névoa em volta das construções, sete filtros de cor, granulado e bordas escuras. A altura da grama fica em Natureza → Chão. Valem nas vistas e nas imagens exportadas.
- **Relevo (`Q`):** escolha Morro, Platô, Vala ou Aplainar e arraste. Altura, tamanho e encosta ficam no painel; encosta curta vira barranco. Cada casa separada fica no nível do ponto mais alto embaixo dela, sobre colunas, estacas ou fundação, à sua escolha. Uma ponte traçada de uma casa até a outra liga os dois pisos.
- **Copas das árvores:** em Natureza → Árvores, deixa as copas transparentes nos mapas de um andar.
- **Cercas:** com Cercas e muretas (`B`), arraste para fazer uma linha inteira. Parede (`W`) também aceita arrastar.

## Telhado e interior

- **Telhado:** em Construção → Telhado, escolha reto, duas águas, quatro águas ou pontudo, e a inclinação. Um ambiente pode ter o próprio telhado.
- **Chaminé (`H`) e janela de telhado (`U`):** clique no telhado para pôr e na peça para tirar.
- **Interior:** mostra o prédio inteiro aberto, com os andares separados. "Salvar esta vista em PNG" guarda a imagem como está na tela.

## Peças próprias

Arraste arquivos `.glb` para a janela, ou use "Importar peças" em Mobília, Natureza, ou em Colunas e Pátio. Para conjuntos que já vêm com o editor, veja `conjuntos/LEIAME.md`.

## Licença e créditos

O código está sob a licença [MIT](LICENSE). Os modelos e as texturas são CC0:

- **Realista:** [Poly Haven](https://polyhaven.com), mais peças feitas para este projeto
- **Estilizado:** [KayKit Dungeon Remastered](https://kaylousberg.com), de Kay Lousberg
