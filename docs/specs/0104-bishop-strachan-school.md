# 0104 · Bishop Strachan School (298 Lonsdale Rd) e a praça de entrada

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** mapa-dados, render, ui, assets, performance
- **Depende de:** 0043 (pipeline de landmarks: quadro, near/far, colisão pela planta, mapa), 0085 (dressing de parques: `park-dressing.mjs`), 0089 (dados OSM da área), 0092 (cartografia do minimapa), 0080 (links `?spawn=`).
- **Afeta:** importador (`LANDMARKS` em `tools/toronto_corridor.py`), `tools/landmarks/park-dressing.mjs` (exporta drape/run/ribbon; opção `trails`), `tools/build-map-detail.mjs`, `tools/landmarks/bishop-strachan.mjs` (novo), `src/bishop-strachan.js` (novo), colisão do landmark e da praça, descobertas, links de teste `?spawn=bishop-strachan*`, allowlist de modelos do Pages (0093, `tools/check-pages-dist.mjs`).
- **Specs lidas antes de começar:** INDEX, 0043, 0078, 0080, 0085, 0089, 0092, 0100.

## Contexto
O dono mostrou uma captura da Lonsdale Road (4476 E, 4131 N): "esse lugar tem uma praça misturado com uma escola gigante e chique". No jogo só havia gramado, árvores e uma alça de asfalto. A causa é o OSM: a escola é mapeada como multipolígono (relação 312479), com as tags na relação. O importador só lê ways fechadas com tag `building`, então o prédio nunca foi desenhado.

## Decisão
1. **Novo landmark `bishop-strachan`** no pipeline da 0043, com os ids OSM: contorno (way 43886053); pátios (43805372 e 1119099420); ala norte (1119099476 e 1119099477); saída de carros (280033097); gramado (1118986264); canteiros (1118986262, 1118986263, 1119099467, 1119099471); campo (1118986275); quadras (87481961, 1118986241, 1118986242); playground (1119099473); entrada principal (nó 10235038286); mastro (nó 10235038259). A relação 312479 é a fonte das tags da escola; o contorno usado é a way 43886053.
2. **Modelo autoral** em `tools/landmarks/bishop-strachan.mjs`, com near e far. O layout é compartilhado com o jogo em `src/bishop-strachan.js`, com os eixos u/v da própria escola, como nos landmarks anteriores (0078, 0080).
3. **Escola:** paredes de pedra cinza, molduras claras, ameias, torre de entrada com torreta e porta em arco, telhados de cobre, capela, casa de empena com porta lateral e ala esportiva de vidro.
4. **Praça de entrada:** alça com piso de blocos, portões de pedra, grade de ferro, escadaria para o gramado, bancos, vasos, postes com estandartes, mastros com bandeira do Canadá e muro com o nome da escola.
5. **Campo:** marcações, círculo central com as letras BSS e três quadras azuis.
6. **Colisão:** tudo que é sólido é obstáculo. Os dois portões da praça ficam livres, então há caminho a pé pelos dois.
7. **Descoberta** no mapa, no ponto de entrada principal (nó 10235038286).
8. **Links de teste** (`src/spawn-link.js`, regra da 0080): `?spawn=bishop-strachan` (portão oeste), `bishop-strachan:forecourt`, `bishop-strachan:lonsdale` e `bishop-strachan:field`.
9. **Minimapa:** `tools/build-map-detail.mjs` passa a incluir os contornos de todos os prédios que são landmarks. Antes, esses prédios sumiam do minimapa.

**Por que esta forma:** o landmark resolve o caso sem mudar o importador genérico de prédios. Ele usa o caminho dos marcos já aprovados (0043, 0078, 0080, 0085): LOD near/far, colisão, âncoras e descoberta.

### Confirmado e estimado
- **Confirmado por fontes:** Credit Valley limestone, estilo gótico, arquiteto Henry Sproatt, aberto em 1915 ([Wikipedia](https://en.wikipedia.org/wiki/The_Bishop_Strachan_School)). OSM: 3 pavimentos, pedra cinza.
- **Confirmado por fotos observadas** (só observadas, nada copiado para o projeto; fotos vistas em resultados de busca de Flickr, ACO Toronto, ourkids.net, The Canadian Encyclopedia e experienceboarding.ca): torre quadrada com torreta e ameias, porta em arco, cobre verde, alça pavimentada, pilares de portão, degraus para o gramado, bandeira na torre, campo com círculo no centro, quadras azuis e ala de vidro.
- **Estimado (autoral):** todas as alturas (corpo 10,2 m; torre 17,6 m; ala norte 13 m), ritmo das janelas, quais alas têm telhado inclinado, posição da capela, posições de bancos, vasos, postes, portões e do muro com o nome, e o traçado das marcações do campo.

## Alternativas consideradas
- **(a) Corrigir o importador para todas as relações multipolígono.** Descartada nesta PR: há cerca de 70 prédios na mesma situação (por exemplo Old City Hall, Osgoode Hall, Hart House, Trinity College, Knox College, Northern Secondary School e MaRS). Mudaria vários bairros aprovados de uma vez. Fica proposta para outra PR.
- **(b) Desenhar só o contorno como prédio genérico.** Descartada: não tem torre, praça nem fachada, que são o que o dono reconhece no lugar.
- **(c) Usar modelos ou imagens do Google.** Proibido pelo `AGENTS.md`.

## Impactos e riscos
- **Triângulos e memória:** near ~68 mil triângulos, 3,0 MB; far ~7,4 mil triângulos, 0,4 MB. Carregado a 350 m.
- **Mobile:** FPS em celular físico não medido. Medir antes de expandir o mapa.
- **Colisão:** a planta da escola é sólida. Os pátios internos estão fechados, e o interior não é acessível.
- **Minimapa:** os contornos dos landmarks entram na camada cartográfica (0092).
- **Pages:** os GLBs novos são aprovados pelo manifesto de landmarks (0093); `tools/check-pages-dist.mjs` passou com eles.

## Resultado
- **O que mudou:** novo landmark `bishop-strachan` (escola, praça de entrada e campo) no pipeline da 0043, com near e far gerados por script; colisão, âncoras, descoberta e os quatro links de teste; contornos de landmarks no minimapa.
- **Arquivos tocados:**
  - código: `tools/landmarks/bishop-strachan.mjs` (novo), `src/bishop-strachan.js` (novo), `tools/toronto_corridor.py` (`LANDMARKS`), `tools/landmarks/park-dressing.mjs` (opção `trails`, usada no campo e na praça), `tools/build-map-detail.mjs`;
  - specs: `docs/specs/0104-bishop-strachan-school.md` (nova), `docs/specs/INDEX.md`, notas em `0085`, `0089` e `0092`;
  - arte: `docs/art/bishop-strachan.md` (novo), `docs/art/asset-licenses.md`.
- **Como foi verificado:**

Validação: importador oficial executado por inteiro (13 min); só mudaram a cena, os setores 22:-21 e 22:-22 e o arquivo de landmarks. Os 566 testes JavaScript rodaram; o único que falhou exigia que o minimapa tivesse só os prédios dos setores, então os contornos dos landmarks foram para uma camada própria (`landmark`) e esse arquivo de teste passou ao ser reexecutado. Testes Python, build e verificação do Pages aprovados. Capturas conferidas em desktop e em tela de celular emulada; FPS em aparelho físico não medido.

- **Ficou de fora:**
  - interior da escola (não acessível) e pátios internos fechados;
  - FPS e memória em celular físico (não medidos);
  - a correção geral das relações multipolígono (cerca de 70 prédios), proposta para outra PR;
  - medidas, ritmo de janelas, telhados, posições da praça e traçado do campo são estimativas autorais, não medições.

## Notas posteriores
*(append-only)*
