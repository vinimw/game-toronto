# 0143 · Elefante de bronze "Couch Monster" na esquina da Dundas com a McCaul

- **Status:** implementada (validação do dono e FPS em celular real pendentes)
- **Data:** 2026-12-24
- **Área:** render, performance
- **Depende de:** 0017 (`Batch`), 0083 (setores de Chinatown), 0080 (links de teste), 0072 (chão draped)
- **Afeta:** `src/toronto-corridor.js` (setor `toronto:29:-1`), `src/spawn-link.js`
- **Specs lidas antes de começar:** 0017, 0080, 0083, 0119, 0127, 0133

## Contexto
O dono pediu, com um link do Street View e um print da Dundas St W, o elefante que existe nessa região, para o lugar ficar mais parecido com o real. É a escultura *Couch Monster: Sadzěʔ yaaghęhch'ill* (Brian Jungen, 2022), em frente à Art Gallery of Ontario (AGO), na esquina com a McCaul St.

## Decisão
- **Posição:** nó 2128387955 do OSM (ODbL), `[5919,02; −192,39]` em metros da cena. Nada foi copiado do Google Maps.
- **Forma:** geometria original em código (`src/couch-monster.js`). A pose segue fotos publicadas da obra: corpo de almofadas de sofá, orelhas de poltrona, presas de pé de cadeira, as quatro patas juntas sobre uma bola dourada e a tromba apoiada no chão com a ponta curvada. O tamanho é o informado pelo AGO: 4 m de altura e 5,5 m de comprimento.
- **Direção:** de frente para a Dundas, paralela à parede do AGO. É estimada pelas fotos, porque o OSM não a informa.
- **Chão:** quadrado de granito escuro sob a obra e concreto claro na esquina, onde antes havia gramado.
- **Colisão:** corpo, cabeça e tromba são sólidos, e a câmera desvia do corpo.
- **Link de teste:** `?spawn=couch-monster`.

## Alternativas consideradas
- Modelo 3D pronto ou gerado a partir de fotos: descartado pelo peso do download e por copiar a obra em detalhe.
- Elefante liso e genérico: descartado, porque as almofadas e a bola são o que torna a obra reconhecível.
- Refazer a fachada do AGO nesta PR: fora do pedido. O prédio continua com a fachada genérica de tijolo.

## Impactos e riscos
- Performance: um draw call para o elefante e um para o piso, só no setor `toronto:29:-1`. Cerca de 26 mil triângulos na qualidade alta e equilibrada e 9 mil na baixa. Nenhuma textura nem download novo.
- O elefante fica sob a ponta da marquise de vidro do AGO, que no OSM começa a 4 m do chão.

## Resultado
Novo `src/couch-monster.js`, chamado em `src/toronto-corridor.js` e com ponto de chegada em `src/spawn-link.js`. `tests/couch-monster.test.js` confere posição, tamanho, apoio (só a bola e a tromba tocam o chão), distância de calçadas, ruas e paredes, colisão e o link de teste. Conferido em imagens no computador e em celular emulado. Falta medir o FPS em um celular real.

## Notas posteriores
*(append-only)*
