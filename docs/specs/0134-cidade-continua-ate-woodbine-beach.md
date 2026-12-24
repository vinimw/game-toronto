# 0134 · Cidade contínua a pé de Broadview até a Woodbine Beach

- **Status:** proposta
- **Data:** 2026-12-24
- **Área:** mapa-dados, render, transporte, performance, build-tooling
- **Depende de:** 0019, 0111, 0114, 0116, 0119, 0131 (PR 138: a praia como região própria)
- **Afeta:** 0131 (a praia passa a ser alcançável também a pé), 0119 (mesmo importador e mesmo padrão de fontes), 0130 (mapa e minimapa), 0108 (quadro do mapa global)
- **Specs lidas antes de começar:** INDEX, 0019, 0119, 0131

## Contexto
O dono quer a Woodbine Beach "acessada da cidade", no mesmo mapa. A etapa 1 (spec 0131, PR 138) liga a praia à cidade pelo metrô, pelo mapa global (pin na posição real, busca e rota de metrô) e pelo portal de volta. Falta a caminhada contínua: hoje o trecho jogável termina em Broadview/Riverdale, a cerca de 4,3 km a oeste da praia, e a praia é outra cena (carrega entre as duas).

## Decisão (proposta)
1. **Corredor a pé** em duas pernas, seguindo as ruas reais: Danforth Ave de Broadview até Woodbine Ave (cerca de 3,4 km, passando pelas estações Chester, Pape, Donlands, Greenwood e Coxwell) e Woodbine Ave para o sul até Lake Shore (cerca de 2,6 km, pelo Woodbine Park). Faixa de cerca de 600 m de largura (uma quadra de cada lado), a mesma largura usada na 0119.
2. **Dados:** novo `tools/fetch_toronto_woodbine_link.py` (mesmo molde de `fetch_toronto_downtown_east.py`): blocos do OSM Map API (ODbL), árvores de rua e 3D Massing da cidade (OGL – Toronto), relevo HRDEM (S3 da NRCan, já liberado na rede). O importador ganha uma fonte nova mesclada *por baixo* das antigas, com filtro de "só o que está fora" (como `downtown_east_keep`), para não mudar setores já aprovados.
3. **Praia dentro da cidade:** a região `woodbine-beach` (dados próprios do 0131) passa a ser lida como setores de borda do mundo da cidade, no mesmo quadro de coordenadas (a praia fica em x≈12 857, z≈-933 do quadro da cidade). Para não pagar 7+ minutos extras no importador nem inchar o mapa, a praia continua sendo carregada à parte, mas **sem tela de carregamento visível**: um portão na Lake Shore / Woodbine Park (portal de aura, como o do High Park) leva à praia, e o portal de volta cai no mesmo ponto. Se a medição mostrar que dá, uma etapa 3 funde as duas.
4. **Estações:** Chester, Pape, Donlands, Greenwood, Coxwell e Woodbine ganham entrada jogável (portais no modo `'strict'`, como na 0119), e a viagem de metrô passa a chegar à rua de Woodbine; o destino "praia" do mapa do metrô vira o portão da praia, e a viagem antiga para a areia continua valendo.
5. **Mapa e minimapa:** o quadro do mapa global passa a incluir o corredor; o pin da 0131 vira um selo normal de praia com rota a pé; a legenda "Line 2 · Woodbine" some do pin.
6. **Lojas:** prédios comerciais novos em Danforth usam o estilo Forest Hill Village (PR 81); casas ficam fora.
7. **Desempenho:** teto de 1,5 M de triângulos por vista de rua no Mac (medido), mesmo teto da 0119; setores só constroem perto da personagem, como hoje.

## Alternativas consideradas
- **Só o metrô e o pin no mapa (0131).** Já entregue; descartada como única solução porque o dono pediu a praia acessada da cidade.
- **Fundir a praia ao importador da cidade já na etapa 2.** Descartada por ora: soma 7+ min ao importador, mexe em setores aprovados e disputa o arquivo com PRs em andamento; o portão sem tela de carregamento entrega o efeito percebido com muito menos risco.
- **Corredor só por Woodbine Ave desde a Queen.** Descartada: não passa pelas estações da Linha 2 e quebra a ligação com Broadview.

## Impactos e riscos
- **Tamanho:** a faixa tem cerca de metade da área da 0119, então espera-se algumas centenas de setores e dezenas de MB a mais em `public/data`; medir e registrar. Limite de Pages a conferir com `tools/check-pages-dist.mjs`.
- **Importador:** o tempo (7+ min) vale também para as PRs paralelas que o editam; fazer rebase antes do merge.
- **Terreno:** HRDEM do trecho Danforth/Woodbine tem desníveis do vale do Taylor Creek; conferir ruas sobre pontes.
- **FPS em celular real** não medido na 0119 nem na 0131; mesmo risco aqui.

## Validação (plano)
- `npm run check:importer`, testes de setores/estações novos, `node --test tests/*.test.js`, build do Pages e `check-pages-dist`.
- Capturas com a câmera de revisão em Danforth (Pape, Coxwell, Woodbine) e no portão da praia; conferência no Mac com GPU (60 FPS), tempo da ida e da volta do portão.
- Link de teste: `?spawn=woodbine-gate` (a definir) e `?spawn=woodbine-beach`.

## Resultado
*(preencher ao final)*

## Notas posteriores
*(append-only)*
