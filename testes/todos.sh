#!/bin/sh
# Todos os testes no navegador, dois por vez (VIAS=3 com memória sobrando). Os que medem velocidade rodam depois, um de cada vez. Uso: sh testes/todos.sh [nomes]
[ $# -eq 0 ] && set -- menu navegador objetos niveis luz telhados variacoes pecas jardim noTelhado exportar estilos pontes relevo duas obra plantio casas passarelas tons chao organizacao vazamento encosto retoques regiao vulcoes nevoa mundo atlas satelite cidade moldura ritmo ideias mesa mesas turnos condicoes tracos cruzar cores fino vida especial ambiente chuva efeitos repeticao
um() { xargs -P $1 -I{} sh -c 'timeout 100 node testes/{}.mjs > testes/saida/{}.log 2>&1; echo "== {}: $(grep -c "^ok" testes/saida/{}.log) ok"; grep -A3 -i "FALHOU\|Timeout" testes/saida/{}.log | cut -c1-420'; }
MEDE='^(jardim|relevo|pontes|vida|especial|ambiente|chuva|efeitos)$'
printf '%s\n' "$@" | grep -vE "$MEDE" | um ${VIAS:-2}
printf '%s\n' "$@" | grep -E "$MEDE" | um 1
