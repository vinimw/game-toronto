# 0101 · Trechos do mapa que ficavam vazios (Bathurst St): fila de carregamento e arquivos atualizados

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-21
- **Área:** performance, render, ui, build-tooling
- **Depende de:** 0018 (setores de 200 m), 0019 (só se anda em setor construído), 0096 (build em etapas)
- **Afeta:** `src/toronto-sectors.js`, `src/toronto-scene.js`, `src/asset-fetch.js`, `src/main.js` (aviso de borda), `tests/toronto-expansion.test.js`, `tests/loading.test.js`; toda área jogável de Toronto, inclusive a Eglinton (0095, 0096, 0098)
- **Specs lidas antes de começar:** INDEX, 0018, 0019, 0089, 0095, 0096

## Contexto
Na Bathurst St (3353 E, 4811 N), com velocidade 9×, o mapa mostrava ruas e casas, mas no jogo só havia gramado a partir da linha z −4800, e a personagem parava ali. O dado do trecho existe e está correto: aberto direto no ponto, ele é construído. O que faltava era carregar. Duas causas se somavam:
1. **Arquivo recusado.** O servidor de desenvolvimento grava a lista de tamanhos dos arquivos (`__ASSET_MANIFEST__`) quando inicia. Se o mapa muda com ele aberto (merge, troca de branch), o arquivo novo tem outro tamanho e era recusado como incompleto, sempre. No Mac do dono, a porta 5173 estava assim em 27 setores, da linha −26 à −33 (Eglinton e arredores).
2. **Fila única.** Download e construção passavam por uma fila só, por ordem de chegada. Cada arquivo recusado segurava a fila por cerca de 2,4 s (três tentativas) e voltava a cada 5 s. A 9× entravam muitos setores à frente, e os que ficavam para trás continuavam na fila.

## Decisão
- **Download fora da fila de construção** (`prepare`): até 4 arquivos por vez; um lento ou com erro não segura os outros. A construção continua uma por vez, para não travar o quadro.
- **Prioridade pelo caminho:** constrói primeiro o setor que ela alcança primeiro. A antecipação de 12 s cobre todo o trecho à frente, não só o ponto final (a 9× são quase 600 m). A 1× nada muda.
- **Descarte:** setor em espera que ficou a mais de 340 m sai da fila. Chegada, `spawn` e troca de qualidade nunca são descartados.
- **Nova tentativa:** 5 s, 10 s, 20 s, no máximo 30 s.
- **Arquivo inteiro e mais novo que a lista é aceito:** quando os bytes recebidos são iguais ao `Content-Length` do servidor. Não vai para o cache da versão antiga. Sem `Content-Length`, ou com compressão, vale a regra antiga.
- **Aviso na borda:** num quadrado da cidade ainda em construção, o aviso é "This block is still loading. It opens in a moment.", e não que a área está fora do jogo.

## Alternativas consideradas
- Reiniciar o servidor a cada mudança em `public/`: descartado; recarregaria o jogo no meio do uso e não resolveria a fila.
- Deixar andar em setor não construído: descartado; ela atravessaria prédios ainda sem colisão.
- Limitar a velocidade: descartado; o multiplicador é ferramenta de teste do dono.

## Impactos e riscos
- A 9× a antecipação pede mais setores no caminho; a 1× são os mesmos de antes.
- Até 4 arquivos de setor (cerca de 35 KB cada) ficam em memória à espera da construção.
- Uma mistura de dados novos com código antigo pode aparecer até recarregar a página; antes, o trecho ficava vazio.

## Validação
- **Mesma vista do print do dono**, com os arquivos da linha −24 mudados depois de o servidor iniciar: antes, a rua acaba em gramado e a borda responde `region-boundary`; depois, a Bathurst St segue construída e ela atravessa a linha z −4800.
- **Simulação** com a fila real, os 27 setores desatualizados da porta 5173 e 220 ms por construção, da Eglinton à Bathurst a 9× correndo (49,5 m/s): antes, 10,5 s parada na borda; depois, 0 s. Sem arquivos desatualizados, 0 s nos dois.
- `npm test` (JS e importador), com três testes novos: download preso não segura os outros e a ordem segue o caminho; setor deixado para trás é descartado; arquivo mais novo que a lista é aceito e o incompleto continua recusado.
- Não medido: FPS em celular real.

Link de teste: `?spawn=3353,-4811,-2.66`.

## Resultado
Ver Validação. Nenhum dado de mapa mudou.

## Notas posteriores
*(append-only)*
