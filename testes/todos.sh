#!/bin/sh
# Todos os testes no navegador, dois por vez (VIAS=3 com memória sobrando). Uso: sh testes/todos.sh [nomes]
[ $# -eq 0 ] && set -- navegador objetos niveis luz telhados variacoes pecas jardim noTelhado estilos pontes relevo duas obra plantio casas passarelas tons chao organizacao vazamento encosto retoques regiao mundo cidade cores
printf '%s\n' "$@" | xargs -P ${VIAS:-2} -I{} sh -c 'timeout 100 node testes/{}.mjs > testes/saida/{}.log 2>&1; echo "== {}: $(grep -c "^ok" testes/saida/{}.log) ok"; grep -A3 -i "FALHOU\|Timeout" testes/saida/{}.log | cut -c1-420'
