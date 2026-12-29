# 0210 · Memória 24 (lendária) entre as cerejeiras do High Park e o High Park sempre ampliado

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** memorias, mapa-dados, render, performance, assets
- **Depende de:** 0013 e 0015 (High Park ampliado, Cherry Hill), 0123 (idiomas e raridades), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0166 (tipos de lembrança), 0188 e 0194 (dicas pagas e a rota própria delas), 0189 e 0192 (o modelo das lembranças 17 a 20), 0193 (lembrança 21, a mais recente na main)
- **Afeta:** 0015 (o parque ampliado passa a ser o padrão), 0125 (bloco 24 do álbum; a demonstração passa ao bloco 25), 0199 (a auditoria de rotas ignora dicas dentro de outra região); `src/cherry-blossoms-memory.js`, `src/park-mode.js`, `src/map-loader.js`, `src/main.js`, `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/hints/hint-list.js`, `tools/art/build_cherry_blossoms_postcard.py`, `tools/audit-routes.mjs`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0013, 0015, 0123, 0145, 0153, 0166, 0188, 0189, 0192, 0193, 0194, 0199

## Contexto
O dono mandou a lembrança 24 (`24.png`/`.json`): o dia em que procuraram cerejeiras por Toronto e acharam o melhor lugar no High Park, tiraram muitas fotos e almoçaram. Pediu que ela fique "na região das cerejeiras onde tem bastante, perto da maple leaf grande", que seja do tipo **lendário** e que o **High Park fique sempre como "expanded"**, já com os gráficos completos como padrão.

## Decisão
1. **Lugar:** `CHERRY_BLOSSOMS_MEMORY` = (−201,2 ; 775) em metros locais, no meio da trilha de Cherry Hill (OSM 871510614), onde ficam mais cerejeiras juntas (oito a menos de 16 m, a mais próxima a 6,6 m; medido com `cherryPlacements`). Cherry Hill é o único conjunto de cerejeiras perto do Maple Leaf Garden (z ≈ 1020): o ponto fica uns 250 m trilha acima dele; o trecho mais perto do jardim (z ≈ 810 a 850) tem metade das árvores à volta. **O dono pode pedir outro ponto**: é uma constante só. Raio 4 m, sem interação própria (ele não pediu), então vale o destaque de proximidade da 0153 (pulso na tela, postal flutuante, zumbido), como nas lembranças 17 a 21.
2. **Tipo e álbum:** `rarity:'legendary'` (cartão com moldura e título dourados, raios e a entrada longa da 0123); bloco 24, cor `toronto` (roxo; o dono não escolheu, é o campo `kind`). `ALBUM_SLOTS` vai a 25 e a demonstração ao bloco 25 (os blocos 22 e 23 ficam trancados até chegarem). Região `high-park`: a lembrança só existe onde o mapa alcança (`resolveMemoryPoints` ignora pontos fora do `bbox` do parque pequeno).
3. **Textos:** os do `24.json`, sem reescrever, em PT/EN/KO, selados (0145); o rótulo é "HIGH PARK · CHERRY BLOSSOMS" e o título "High Park" (nome de lugar público, entra em `PLACE_TITLES`); o ❤️ virou o "♥" de texto, na cor de destaque do último parágrafo. Cinco letras novas na fonte coreana (482 no total).
4. **Arte** (`tools/art/build_cherry_blossoms_postcard.py`, tudo 1536 × 1024): `scene` (a imagem inteira sem as palavras: o bloco de papel rosa é refeito com a granulação e a faixa onde o papel some na paisagem só perde os traços das letras; o nome pintado "High Park" fica), `illustration` (sem a borla dela) e nove camadas, só `transform`/`opacity`/`mix-blend-mode: screen`: `petalsa`/`petalsb` (pétalas que descem e somem, fora de compasso), `dapple` (manchas de sol no caminho), `water` (brilhos do lago), `blossoma`/`blossomb` (as flores mais claras da copa, em dois grupos), `tassel`, `glow` (rubor e luz) e `blink` (quatro olhos fechados). Com `prefers-reduced-motion` tudo para (as pétalas ficam visíveis, paradas). A capa do álbum sai da mesma imagem.
5. **Celular:** em telas estreitas ou baixas o cartão mostra a parte direita da imagem (sem o papel vazio) e as palavras numa folha rosa abaixo, com o nome de volta como título.
6. **Dica paga (0188):** `cherry-blossoms`, depois de `rogers-centre`: "Remember when we went looking for cherry blossoms? Walk into High Park and follow the trail up Cherry Hill, until the trees are all around you." (escrita aqui, na voz dele; **precisa da confirmação do dono**). Como o ponto está dentro do High Park, a dica ganhou `go.region:'high-park'`: enquanto ela está em Toronto a rota leva ao portão ("the High Park gate", centro do arco `GATE_AURA`); ao entrar no parque a rota é refeita até a lembrança (o mesmo vale na volta). `tools/audit-routes.mjs` ignora esses alvos (não estão na rede de ruas de Toronto).
7. **High Park sempre ampliado:** novo `src/park-mode.js` (`parkIsExpanded`): o parque ampliado (terreno HRDEM, streaming, Cherry Hill, floresta) abre sem nenhum parâmetro. `?park=expanded` continua igual (as ferramentas de revisão seguem funcionando) e `?park=basic` abre o recorte pequeno da entrada norte (só desenvolvimento). O pré-download do parque (`parkAssets`, 3,8 MiB em 28 arquivos contra 40 KiB) passa a valer para todos e continua em segundo plano, com `shouldPrefetch` (sem dados móveis econômicos).
8. **Teste:** `/?at=-200.8,772,3.009` (servidor de desenvolvimento) põe a personagem a ~3 m do ponto, olhando para ele (E abre o cartão); `/?at=-202.1,751,-3.104` fica a ~24 m trilha abaixo, para ver o brilho crescer. `?hour=14&hold` fixa a hora.

## Alternativas consideradas
- Pôr a lembrança junto do Maple Leaf Garden (z ≈ 1020): ali não há cerejeiras; o dono pediu cerejeiras. Fica a constante para ele ajustar.
- Cortar qualidade para compensar o parque ampliado: não foi feito (o dono pediu os gráficos completos); os números estão em *Impactos* para ele decidir.
- Tirar o recorte pequeno por completo: mantido atrás de `?park=basic` porque ferramentas e testes dependem dele.
- Interação própria na lembrança: ele não pediu.

## Impactos e riscos
- **Desempenho (medido em 2026-12-27, MacBook com Apple M4 Pro, Chrome 1280 × 720 e emulação de celular 390 × 844 @2x com CPU 4× mais lenta; servidor de desenvolvimento; `?park=basic` contra o padrão novo):**

  | | triângulos na cena | tempo até o parque abrir | rede (tudo, página inteira) | FPS parado / andando |
  | --- | --- | --- | --- | --- |
  | desktop, recorte pequeno | 0,29 M | 12,4 s | 60,8 MB | 60 / 60 |
  | desktop, ampliado (portão) | 2,09 M | 13,0 s | 63,7 MB | 60 / 60 |
  | desktop, ampliado (cerejeiras) | 2,09 M | 13,8 s | 63,8 MB | 60 / 60 |
  | celular emulado, recorte pequeno | 0,28 M | 43,5 s | 60,8 MB | 60 / 60 |
  | celular emulado, ampliado (portão) | 1,63 M | 54,8 s | 63,6 MB | 60 / 60 |
  | celular emulado, ampliado (cerejeiras) | 1,63 M | 56,5 s | 63,7 MB | 60 / 60 |

  Leitura: o parque ampliado traz cerca de **+3 MB** de download (feito em segundo plano em Toronto), **7× mais triângulos** (2,1 M no desktop, 1,6 M com a qualidade "balanced" do celular) e **+0,6 a 0,7 s** na abertura no desktop (+11 s no celular com CPU 4× mais lenta). **Esta máquina tem GPU muito mais forte que um celular e o teste do celular só limita a CPU**: os 60 FPS não provam nada sobre telefones de entrada ou de meio de linha. O FPS e o aquecimento da GPU em celular real continuam **não medidos**. Se um celular real engasgar, os pontos de corte são `qualityProfiles` (visual-settings.js) e o raio de streaming, mas nada foi cortado aqui.
- Quem tinha o jogo salvo dentro do High Park reabre o parque ampliado (antes o recorte pequeno); a posição salva fora do `bbox` pequeno deixa de cair fora do mundo.
- 12 arquivos selados novos (~0,9 MB) e o de textos, baixados só depois do código de acesso; `assets/memory-uploads/` do dono precisa dos arquivos `cherry-blossoms-*`, `album/cherry-blossoms.webp` e da entrada `cherry-blossoms` em `memory-texts.json` (feito na máquina dele); em outro computador, `npm run memories -- lock` com a chave.
- **Conflitos esperados** com as PRs das lembranças 22, 23 e 25 (mesmos arquivos de lista e de textos): manter as linhas de todas; `ALBUM_SLOTS` e o número da demonstração ficam depois da última (hoje 25); `texts.json.enc` e `gamja-flower-ko.woff2` se refazem com `python3 tools/art/build_memory_font.py` e `npm run memories -- lock` a partir do `memory-texts.json` do dono (que já tem todas as entradas); contar de novo `LOCKED_FILES` em `tests/memory-lock.test.js`.

## Resultado
Lembrança 24 lendária no Cherry Hill, com cartão em três idiomas, animação, destaque de proximidade, bloco no álbum e dica paga que leva até o portão e depois à lembrança; o High Park abre sempre ampliado. Verificado no navegador: o cartão em EN e KO no desktop (1024 × 768) e no celular (375 × 812), o brilho e o prompt no ponto, a lembrança aberta; testes `memory-24`, `memories`, `memory-lock`, `hints`, `hint-route`, `english-only`, `preload`, `route-audit` e o conjunto completo. Fora disto: FPS em celular real e a decisão do dono sobre o ponto exato, a cor do tipo e o texto da dica.

## Notas posteriores
*(append-only)*


## Atualização relacionada · 0245
[0245](0245-rota-de-saida-do-high-park.md) acrescenta o trecho de saída do High Park para dicas/objetivos externos, preserva a missão junto ao portal e recalcula sua rota em Toronto após a travessia.
