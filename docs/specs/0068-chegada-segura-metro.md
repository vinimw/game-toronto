# 0068 · Chegadas do metrô e movimento do cabelo

- **Status:** implementada
- **Área:** mapa-dados, controles, camera, personagem, processo
- **Depende de:** 0014, 0015, 0018, 0019, 0043 e 0063
- **Afeta:** streaming durante viagens de metrô, enquadramento nas três primeiras estações, física secundária do avatar feminino e processo de specs (0002)
- **Specs lidas antes de começar:** decisões 0001–0067, com foco em 0002, 0014, 0015, 0018, 0019, 0043 e 0063
- **PR:** [#39](https://github.com/vinimw/game-toronto/pull/39)

## Chegadas do metrô

Suspender a atualização dos setores por distância durante a viagem, aguardar o setor do destino e verificar chão, espaço para caminhar e enquadramento. Posições fixas não levariam em conta os obstáculos carregados em tempo de execução. Desativar colisões permitiria entrar em estruturas.

O loop de jogo deixa de solicitar setores da origem enquanto prepara a saída. A primeira atualização no destino usa velocidade zero para que a distância do salto não seja interpretada como velocidade de caminhada. A busca admite até 8 m de ajuste no lado externo da entrada, fora da aura e com 1,35 m de espaço livre. A altura usa a mesma superfície da caminhada. Uma falha de resolução mantém o avatar na origem e informa o erro.

Validação em Chrome desktop: percurso pelas 16 estações com retorno de Union a High Park. O teste verifica distância ao destino, enquadramento, linha de visão e deslocamento superior a 55 cm com W. A automação abre o menu local nas etapas intermediárias para testar as chegadas. Rodar Vite e executar `node tools/review/metro-arrivals.mjs http://127.0.0.1:5287`. Para o outro avatar, acrescentar `?character=man` à URL. Sem ensaio em aparelho físico.

## Enquadramento em High Park, Keele e Dundas West

Deslocar a chegada de High Park para fora da cobertura e orientar a câmera ao longo da fachada nas três estações. Rejeitar enquadramentos que comprimam ou elevem a órbita. Os portais e pontos de descoberta conservam suas coordenadas. Uma rotação global interferiria nas demais viagens.

High Park mantém folga de 2 m do polígono da cobertura. Keele e Dundas West mantiveram as posições no teste. O Chrome confirmou corpo visível, movimento, distância de órbita e inclinação nas três viagens. Capturas em `artifacts/reviews/metro-arrivals`.

## Movimento do cabelo

Transportar as pontas simuladas junto com o deslocamento da raiz antes de resolver as molas. As molas respondem à cabeça e às viradas. A flexão aumenta da raiz das mechas até as pontas. O vento procedural permanece nos acessórios. Remodelar e repesar o GLB poderia afetar as poses aprovadas. Desligar as molas eliminaria o movimento secundário.

As três cadeias existentes preservam pesos e comprimentos. Os limites de flexão da raiz à ponta são 0,035, 0,065 e 0,10 rad. A compensação horizontal não muda o movimento relativo produzido pela cabeça nem a resposta à altura dos passos. A resolução dos colidentes e o reinício na troca de região são preservados.

O teste compara a deformação com e sem deslocamento horizontal e verifica a resposta da cabeça, os limites de flexão e o retorno à pose de repouso após a reinicialização.

O Chrome desktop percorreu o entorno da estação de High Park em caminhada, corrida, virada e retorno ao repouso. A gravação está em `artifacts/reviews/hair-motion/cabelo-andar-correr.webm`. Sem teste em celular físico.

## Uma spec por PR

A PR tem uma única spec para todas as alterações e rodadas de revisão. A regra passa a constar no `AGENTS.md`, no `CLAUDE.md` e no guia de specs. As decisões já integradas à main continuam registradas no histórico. Os rascunhos 0069 e 0070 desta PR foram incorporados às seções acima.

## Validação da entrega

Build de produção aprovado. Passaram 339 testes JavaScript e 14 testes Python. Os ajustes finais de consolidação são documentais e foram verificados pelo diff e pelas referências entre arquivos.
