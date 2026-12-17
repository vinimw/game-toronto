# 0068 · Chegada segura nas estações
Status: implementada

Depende de: 0015, 0018, 0019 e 0043 (setores, terreno e colisões). Afeta: viagem na cena Toronto e sua validação. Contexto revisado pelo índice e pelas decisões das specs 0001–0067.

Decisão: suspender a atualização por distância durante a viagem, aguardar o setor real e verificar chão, espaço para caminhar e enquadramento antes de mover o avatar. Se a saída estiver indisponível, permanecer na origem.

Alternativas: coordenadas fixas por estação ignorariam obstáculos carregados em runtime. Desativar colisões permitiria entrar em estruturas.

## Resultado

O loop de jogo deixa de solicitar setores da origem enquanto prepara a saída. A primeira atualização no destino usa velocidade zero para que a distância do salto não seja interpretada como velocidade de caminhada. A busca admite até 8 m de ajuste no lado externo da entrada, fora da aura e com 1,35 m de espaço livre. A altura usa a mesma superfície da caminhada. Uma falha de resolução mantém o avatar na origem e informa o erro.

Validação em Chrome desktop: percurso pelas 16 estações com retorno de Union a High Park. O teste verifica distância ao destino, enquadramento, linha de visão e deslocamento superior a 55 cm com W. A automação abre o menu local nas etapas intermediárias para testar as chegadas. Rodar Vite e executar `node tools/review/metro-arrivals.mjs http://127.0.0.1:5287`. Para o outro avatar, acrescentar `?character=man` à URL. Sem ensaio em aparelho físico.

## Notas posteriores

[0069](0069-vista-saidas-bloor.md) acrescenta folga de cobertura e enquadramento nas três estações iniciais.
