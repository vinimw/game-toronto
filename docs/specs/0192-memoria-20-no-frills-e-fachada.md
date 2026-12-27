# 0192 · Memória 20 no No Frills e a fachada do No Frills refeita a partir de uma foto de rua

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0088 (estilo de vitrines da Forest Hill Village, PR 81), 0096 (No Frills e Eglinton Leste), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0166 (tipos de lembrança), 0168 (sem número nas lembranças), 0183 (dicas pagas e cartão Kream, o modelo de cartão inteiro), 0189 (memórias 17 a 19)
- **Afeta:** 0096 (o modelo do prédio é refeito; o contorno, a entrada e os testes seguem), 0125 (bloco 20 do álbum é a nova lembrança; a demonstração vai para o 21); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/spawn-link.js`, `src/no-frills-memory.js`, `src/no-frills.js`, `src/hints/hint-list.js`, `tools/landmarks/no-frills.mjs`, `tools/art/`, `tools/review/no-frills.mjs`, `tools/check-pages-dist.mjs`, `public/assets/landmarks/no-frills-mount-pleasant-*.glb`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0088, 0096, 0183, 0189

## Contexto
O dono mandou a lembrança 20 (`20.png`/`.json`): o dia em que esperaram a máquina de neve limpar a calçada para chegar ao No Frills e viram um cachorro, que ela fotografou. Pediu também que o prédio do No Frills ficasse "bem bonito e parecido" com o real, e mandou o ponto do Street View (43.7076998, −79.3899472, virado para leste).

## Decisão
1. **Fachada (a parte que muda o jogo):** o Street View foi aberto e usado só para proporções (nenhuma imagem é copiada ou enviada). O que se mediu, em escala pela porta: parede de painéis pré-moldados cinza-claros com ~4,4 m; letreiro amarelo de ~11,6 m × 2,4 m que sobe acima da platibanda (3,3 a 5,7 m) com cornija clara; conjunto de entrada de ~3,4 m (porta de giro e duas de correr, bandeira de vidro) sob uma marquise rasa e clara; à esquerda (norte) a vitrine de hortifrúti coberta de cartazes amarelos ("HIGH QUALITY PRICES"); à direita (sul) janelas de película fosca em quadros finos; uma portinha escura na ponta norte. A frente real são as duas arestas colineares de 8,4 m do contorno OSM que se encontram no nó `entrance=main`: a porta fica no meio exato. Antes o código juntava a porta no fim de uma aresta; agora `noFrillsLayout` funde as arestas colineares numa só parede de 16,8 m (`NF` com as medidas novas). As outras arestas voltam a ser parede lisa (a foto mostra vizinhos ali). O letreiro usa as letras do jogo nas cores da rede (NO vermelho, FRILLS preto, frase pequena embaixo, escudo azul e balão vermelho simples); a marca não é copiada. Vale a loja real onde diverge da Forest Hill Village: a vitrine funda recuada, o vestíbulo recuado com portas de correr, a marquise, o letreiro e o salão visto pelo vidro seguem o estilo, mas a marquise é rasa (1,2 m) e as janelas do sul são foscas, como na loja.
2. **Calçada livre:** a marquise avança 1,2 m (eram 2,4 m com postes) e saiu o par de frades; a calçada inteira fica livre. Peso: 8,3 mil triângulos no modelo `near` (eram ~8,5 mil) e 3,5 mil no `far`; os dois GLB seguem abaixo de 500 KB.
3. **Lembrança 20:** cartão inteiro (como a Kream, 0183): a imagem do dono sem as palavras (`no-frills-scene`), a mesma com a borla dela pintada para fora (`no-frills-illustration`) e onze camadas pequenas, todas de 1536 × 1024, só com `transform`/`opacity` e `mix-blend-mode: screen`: `sign` e `shop` (o letreiro e as portas iluminadas respiram), `beacon` (o giroflex âmbar do trator pisca) e `tail` (as lanternas vermelhas), `treea`/`treeb` (as luzinhas das árvores, em dois grupos fora de compasso), `snowa`/`snowb` (flocos que descem um pouco e aparecem e somem, porque as palavras levaram parte da neve pintada), `tassel`, `glow` (rubor e luz nos rostos) e `blink` (os dois de olhos fechados). Com `prefers-reduced-motion` tudo fica parado. O nome pintado ("TORONTO · No Frills") e a assinatura "Toronto Live" ficam na imagem; o título e o rótulo são só para leitores de tela.
4. **Textos:** os do `20.json`, sem reescrever, em PT/EN/KO, selados (0145); sem o rótulo "Memory X". O "Te amo, babe. ❤️" do final vira o "♥" de texto do último parágrafo, na cor de destaque (dourada), como nas outras. As palavras ficam sobre o chão escuro e nevado, à esquerda embaixo. As letras novas da fonte coreana entram (462 letras).
5. **Ponto e destaque:** na calçada da Mount Pleasant Rd, a ~2,6 m da porta (`NO_FRILLS_MEMORY` = 6059,35 E; 6161,86 S), sem interação própria (o dono não pediu): destaque de proximidade da 0153 (pulso na tela, postal flutuante, zumbido). Raio 4 m. `?spawn=memory-no-frills` põe a personagem a ~3 m olhando para ele; `?spawn=memory-no-frills-far` a ~24 m.
6. **Álbum:** número 20, tipo `toronto` (roxo). **O dono não disse a cor**: está no campo `kind` de `src/memories.js`. A demonstração passa do bloco 20 para o 21 (`ALBUM_SLOTS=21`).
7. **Dica paga (0183):** `no-frills`, depois de `the-parker`: "Remember the day the snow-clearing machine made us wait? Walk to the No Frills on Mount Pleasant Rd and stop in front of the doors." (`go:{at:NO_FRILLS_MEMORY,radius:12}`). O texto foi escrito aqui, na voz dele, e precisa da confirmação do dono.

## Alternativas consideradas
- Trocar o contorno OSM pela largura da foto (31 m na rua): descartado; o contorno do mapa manda e as pontas são prédios vizinhos no real.
- Fidelidade total ao logotipo (escudo com folha, fonte da marca): descartado; segue o que a 0096 decidiu (letras do jogo, sem marca desenhada).
- Interação própria na lembrança (por exemplo esperar a máquina de neve): ele não pediu.
- Flocos de neve caindo de verdade (movimento contínuo): exigiria camadas altas ou sprites; as camadas de cintilação dão o mesmo efeito com custo zero no desenho.

## Impactos e riscos
- 14 arquivos selados novos (cena, ilustração, 11 camadas, capa) e o de textos; os de castelo, biblioteca e Mujae do repositório não foram tocados (os arquivos locais do dono estão diferentes deles: não é desta PR).
- `assets/memory-uploads/` do dono ganha `no-frills-*`, `album/no-frills.webp` e a entrada `no-frills` em `memory-texts.json` (feito na máquina dele); em outro computador é preciso `npm run memories -- lock` com a chave.
- A fachada passa a ter a porta no meio da frente; o teste `eglinton-east` segue valendo (porta a menos de 3,2 m do nó OSM, aqui 0 m).

## Resultado
Memória 20 no mapa, com cartão em três idiomas, animação e brilho de aproximação; o No Frills refeito. Verificado no navegador: o cartão em EN/PT/KO no desktop (1280 × 720) e no celular (375 × 812), o prédio de frente, em três quartos e de perto, e o brilho e a dica no ponto. Testes `memory-20`, `memories`, `memory-lock`, `hints`, `eglinton-east`, `english-only` e o conjunto completo. FPS em celular real não medido.

## Notas posteriores
*(append-only)*
