# 0072 · Waterfront de Toronto: Queens Quay, Harbourfront, HTO Park e Music Garden (City Expansion V6)

- **Status:** implementada
- **Data:** 2026-12-17
- **Área:** mapa-dados, render, ui, performance, assets, build-tooling
- **Depende de:** 0015 (cena Toronto), 0017 (ruas e prédios), 0018 (grade de 200 m, HRDEM), 0019 (corredor, metrô), 0041/0042 (pintura viária), 0043 (distrito da CN Tower), 0065 (início no portão do High Park), 0067 (jogo em inglês)
- **Afeta:** 0065 (Decisão 5, personagem salvo), importador (`import_toronto_city.py`), `toronto-terrain.json` (cresce para o sul), setores das linhas 7–8 (refeitos), Gardiner nos setores aprovados (deixa de ser desenhada no chão), `toronto-ground.js`, `toronto-scene.js`, `toronto-corridor.js`, `toronto-objectives.js`, `local-map.js`
- **Specs lidas antes de começar:** INDEX, 0015, 0017, 0018, 0019, 0041, 0042, 0043, 0065, 0067

## Contexto
Levar o mundo contínuo da CN Tower até o lago Ontario e para oeste pela Queens Quay West até o Toronto Music Garden, sem cena nova nem arquitetura nova. Base: `main` em `61b67de`.

## Decisão
1. **Dados.** Arquivos novos só para o waterfront (`tools/data/toronto-waterfront*.json.gz`): OSM, árvores, Sidewalk Inventory, 3D Massing e Centreline, bbox 43.6336, −79.400, 43.6418, −79.375, baixados em 2026-12-17. Os arquivos V4 não mudam.
2. **Relevo.** O HRDEM cresce 45 linhas para o sul na mesma malha de 8 m. As linhas antigas ficam idênticas (diferença na emenda: 0).
3. **Cobertura.** São refeitos os setores das linhas 7–8 entre o Music Garden e a York St. Os demais setores não mudam.
4. **Lago.** A margem é a via OSM 22952597 (relação Lake Ontario), que já contorna as docas (slips). O nível é 75,0 m CGVD2013, a superfície medida pelo HRDEM. O chão é recortado na margem, com muro de cais, e o lago é uma malha única e leve, sempre carregada, que não segura setores. Sobre a água só se anda em píeres e WaveDecks.
5. **Gardiner.** As vias `highway=motorway*` + `bridge=yes` saem do chão e viram tabuleiro elevado com pilares, num módulo global. Alturas ESTIMADAS.
6. **Marcos.** Gerados em runtime a partir do OSM (WaveDecks, Harbourfront Centre, The Power Plant, HTO, Music Garden), com materiais compartilhados e carregamento por distância.
7. **Rees Street Park.** Condição atual: estacionamento de superfície (toronto.ca, página do parque em 318 Queens Quay W, e BlogTO, ago/2026). Nada do projeto futuro é desenhado.
8. **Jogo.** Novas descobertas `harbourfront-centre`, `hto-park`, `toronto-music-garden`. Sem memórias novas e sem mudança no mapa do metrô.

## Alternativas consideradas
- Lago como polígono de água do pipeline do High Park: recorte por chunk do parque, não cobre o corredor.
- Rebaixar o HRDEM para o fundo do lago: a grade de 8 m gera talude onde o cais é vertical.
- GLBs para os marcos do waterfront: mais peso e outra etapa de geração; as formas são extrusões e superfícies que o runtime monta a partir do contorno OSM.
- Refazer todos os arquivos com os dados novos do OSM: mudaria setores já aprovados.

## Impactos e riscos
- A Gardiner muda de aparência perto do Rogers Centre e da Roundhouse (correção: hoje está achatada no chão).
- Custo de render maior no sul; medir por perfil. Sem medição em celular físico nesta automação (o usuário testa no aparelho).
- Medidas sem fonte (alturas de decks, pilares, guarda-corpos) são marcadas como ESTIMADAS.

## Resultado
Implementado na branch `feat/waterfront-v6` (sem push).

**Entregue:** 15 setores de waterfront regerados (205 jogáveis, 381 no total), relevo estendido, `toronto-waterfront.json` (147 KB), lago com margem, muro de cais e passeio, 3 WaveDecks (Simcoe, Rees, Spadina), 3 pontes sobre a enseada da Peter Street, calçadão sul da Queens Quay, plataformas do bonde, marinas com barcos estáticos, Harbourfront Centre, The Power Plant, HTO Park (areia, 38 guarda-sóis), Music Garden, Gardiner elevada, mapa e 3 descobertas.

**Decisões acrescentadas na implementação**
- Vias OSM `bridge=yes` sobre a água viram deck caminhável com guarda-corpo (sem isso o lago bloqueava o caminho entre HTO e Music Garden).
- Calçadão da Queens Quay pintado em runtime (o chão padrão é grama); o eixo é amostrado da via OSM.
- As camadas planas do waterfront usam `polygonOffset -2` (o gramado dos setores, com -1, cobria a areia à distância).
- O aviso "not in the game yet" não aparece mais na beira da água.

**Validação:** ver "Medições" abaixo. Capturas por `tools/review/waterfront-views.mjs`; caminhadas por `tools/review/waterfront-walk.mjs`. O script de caminhada da CN Tower (pendência da 0043) não foi reutilizado nem considerado aprovado.

**Limitações**
- Sem medição em celular físico (só viewport emulado com CPU 4x).
- Ilhas de Toronto, lagoa/rinque do York Quay e interiores não modelados.
- Plantio do Music Garden, pavilhão, perfis dos decks (só a crista de Simcoe é publicada), alturas da Gardiner e do prédio principal do Harbourfront são ESTIMADOS.
- A câmera não colide com o tabuleiro baixo das rampas da Gardiner.
- A comparação com fotos foi feita para Simcoe, York Quay e Music Garden; os demais locais não têm foto de referência conferida.
- O aviso de limite pode aparecer no primeiro segundo do atalho de desenvolvimento `?city=`, antes dos setores carregarem.

### Medições
Chrome com GPU Metal neste Mac; mobile é viewport emulado com CPU 4x, não um aparelho. Velocidade de teste 3x, controlador, câmera e colisão reais, sem teleporte.

| Perfil | Trechos | FPS | p99 quadro | Quadros >50 ms (por trecho) | Draw calls (máx.) | Triângulos (máx.) | Setores ativos (máx.) | Falhas de setor |
|---|---|---|---|---|---|---|---|---|
| desktop balanced | 7 de 7 passaram | 60 | 16,8 ms | 2–9 | 426 | 2,62 M | 23 | 0 |
| desktop high | 2 de 2 | 60 | 16,8 ms | 4–5 | 434 | 2,84 M | 22 | 0 |
| mobile balanced (emulado) | 2 de 2 | 57–59 | 16,8 ms | 5–18 | 292 | 1,60 M | 22 | 0 |
| mobile low (emulado) | 2 de 2 | 58–59 | 16,8 ms | 5–18 | 267 | 0,72 M | 22 | 0 |

- Rotas (balanced): CN Tower → Harbourfront → HTO → Music Garden → Harbourfront → CN Tower → Union → Harbourfront. Três trechos tiveram um replanejamento do planejador de teste (4 travadas cada).
- Metrô: Union → High Park concluído, chegada em ponto caminhável.
- Montagem de setor: ~100 ms no desktop; o primeiro setor do carregamento chegou a 1,1 s (desktop) e 4,7–6 s (mobile low), quase tudo espera de download (`fetch` 4,5 s na amostra inspecionada).
- Cena pronta: 3–4 s no desktop, 14–17 s no mobile emulado.
- Dados: `public/data` passou de 20,0 MB para 20,6 MB (relevo 3,13 → 3,36 MB; waterfront 0,15 MB).
- Testes: 343 de `npm test`, 14 do importador, build e `check-pages-dist` passam.
- Os trilhos do bonde foram redesenhados sobre o calçadão depois das caminhadas (só visual, sem colisão).
- Pacote de revisão (fora do git): `artifacts/reviews/waterfront-v6-review.zip`.

## Escopo ampliado: carros na Queens Quay West (pedido do usuário, 2026-12-17)
O usuário perguntou pela rua ao lado do Music Garden e pediu carros nas ruas. Os carros ilustrativos da 0017 passam a andar também na Queens Quay West, nas duas mãos (vias OSM; mão única a oeste do Music Garden, mão dupla a leste, andando pela direita). Param antes da personagem e são sólidos, como na 0017. Só andam e são desenhados com ela na orla. Sem carros estacionados, semáforos ou bondes em movimento; as demais ruas do corredor continuam sem carros. Até 40 carros (20 no perfil Low). Verificado: teste de rotas e mão de direção (345 testes no total), build, e 4 trechos a pé que cruzam ou seguem a rua (desktop balanced, 59–60 FPS). Não testado em celular.

## Correção: desenho das ruas na Queens Quay (usuário, 2026-12-17)
No cruzamento com a Dan Leckie Way apareciam cunhas de grama no miolo, meios-fios curvos atravessando o asfalto e os trilhos, e grama entre as pistas. Na orla: a faixa da rua e dos trilhos é pavimentada em faixas contínuas, o miolo dos cruzamentos (nós OSM da Queens Quay com outra rua) é fechado com asfalto, meio-fio não passa sobre trilho, e a calçada OSM `footway=crossing` não é desenhada por cima da rua (a faixa de pedestres já é pintada). Feito: conferido por capturas de cima em 3 pontos (Dan Leckie, ponte da Peter Street, x≈6500). Sobram pequenos remendos no miolo do cruzamento e junto à água; não é um desenho fiel de cruzamento (ilhas e geometria de curva continuam simplificadas).

## Revisão das pontes (usuário, 2026-12-17)
Problema: rampas do Gardiner terminavam sobre a grama (o trecho OSM no chão era apagado junto com o elevado), pistas principais paravam no ar no limite dos dados, e a Spadina e a Blue Jays Way desciam para dentro do fosso dos trilhos (o relevo é solo sem pontes).

Decisão: (a) todas as vias `motorway*` do mapa são do módulo do Gardiner: `bridge` é tabuleiro, o resto é rampa no chão até a rua; (b) pista principal sem continuação segue reta por 900 m (ESTIMADO) até sumir no horizonte; (c) `data.spans` lista as vias OSM de cada ponte sobre o fosso; `src/toronto-spans.js` faz o tabuleiro (chão para a personagem e as ruas), com laje, parapeitos e pilares ESTIMADOS; o muro de contenção para sob o tabuleiro. Alternativa descartada: aterrar o fosso (os trilhos subiriam na ponte).

Verificado: capturas das 9 junções rampa/chão e das pontes mapeadas, travessia a pé da Spadina (2 sentidos) e Blue Jays Way, 4 rotas da orla, testes e build. Não verificado: celular. Sem mudança: passarelas e a Puente de Luz (ponte curva sobre os trilhos, continua acompanhando o relevo).

## Buraco no asfalto, ruas da orla e rampa caminhável (usuário, 2026-12-18)
Problemas: (1) manchas de grama atravessavam o asfalto da Spadina com a Front (cantos do relevo de 8 m acima da pista, porque só o distrito da CN Tower tinha a pavimentação exata); (2) na Queens Quay a faixa de leito (cor da calçada) brigava com o asfalto e dava manchas bege serrilhadas; (3) o usuário queria andar sobre a rampa do Gardiner.

Decisão: (a) `toronto-corridor.js` usa `drapeExact` em todos os setores do corredor (antes só o distrito da CN Tower); (b) o leito da rua (`b.street` em `toronto-waterfront.js`) também é assentado com `drapeExact`, com alturas relativas ao chão, pistas em asfalto (+1 cm) e leito dos trilhos em pedra (+1,4 cm), sem camadas na mesma altura; (c) o tabuleiro do Gardiner é caminhável: `deckSurface`/`deckWalker` em `toronto-gardiner.js` (a altura em x,z é função só de x e z, então o `deckWalker` guarda um bit, "em cima/embaixo", e `world.js` o usa em `standAt` e `canWalk`). Ela sobe onde o tabuleiro está a até 0,45 m do chão (o toque no chão das rampas), fica presa entre os parapeitos (0,4 m) e desce pelo mesmo lugar; passando por baixo continua no chão. Os sólidos de baixo do tabuleiro só começam depois dessa entrada. Segmentos do tabuleiro a cada 6 m (antes 12).

Alternativas descartadas: tabuleiro sempre caminhável (ela seria puxada para cima ao passar por baixo); encher o espaço sob as rampas (bloquearia ruas que passam por baixo).

Verificado: captura do ponto do buraco antes e depois, captura da Queens Quay, caminhada de teclado pela rampa (5765,1521 → rampa → pista principal, altura de -35 a -23 m), lateral parada pelo parapeito, volta ao chão; testes. Perfil de celular não testado em aparelho.

## Degrau na entrada das pontes (usuário, 2026-12-18)
Problema: na cabeceira da ponte da Blue Jays Way o chão pulava do relevo para a altura do tabuleiro de uma vez, e o asfalto virava uma cunha inclinada ("buraco no solo"). Decisão: nos primeiros e últimos 16 m (APPROACH) o chão sob o tabuleiro sobe do relevo até o nível do tabuleiro (`toronto-spans.js`), e a laje e os parapetos só começam onde o tabuleiro já está nivelado. Verificado por captura do local e travessia a pé da Spadina (2 sentidos) e da Blue Jays Way. O morro do canteiro central da Spadina com a Front (o relevo HRDEM tem a pista até 2 m abaixo do canteiro) não foi alterado.

## Personagem salvo (usuário, 2026-12-17)
Incorporada aqui (uma spec por PR; antes era a 0069). Com uma escolha salva (gravada em "Start Journey"), o jogo abre direto com ela, sem a tela de seleção; isso substitui, só neste ponto, a Decisão 5 da 0065. Sem escolha salva, ou com o armazenamento indisponível, a tela aparece como antes. `?select=1` mostra a tela de novo (até existir a troca dentro do jogo); `?character=<id>` vale só para aquela abertura. Arquivos: `selection-store.js` (`savedCharacterChoice`), `boot.js`, `main.js` e o teste da seleção. Chromium headless: primeira visita mostra a tela, a segunda entra direto, `?select=1` mostra a tela. A troca de personagem dentro do jogo fica para uma PR futura.

## Ruas sem inclinação lateral (usuário, 2026-12-18)
Problema: canteiros centrais pareciam morros ou buracos (Spadina com a Front) e linhas de faixa saíam tortas. Causa: a grade do relevo tem células de 8 m e o HRDEM traz 1 a 2 m de relevo lateral (restos de árvores e muros); como uma célula serve pista, canteiro e calçada ao mesmo tempo, a rua herdava uma inclinação lateral e dobras que a pintura (faixas) seguia. Decisão: `regradeStreets` (`toronto-ground.js`) dá ao chão de cada rua veicular (primary a residential, vindas do arquivo de ruas do mapa; pontes e a orla ficam de fora) o perfil da própria rua, isto é, o relevo sob o eixo suavizado em 28 m, na pista, nas calçadas e numa faixa lateral de 7 m que se funde ao relevo. Dois sentidos lado a lado (canteiro) nivelam cada um sua metade. Medido: o canteiro da Spadina com a Front caiu de 0,7 m acima das pistas para cerca de 0,3 m (suave, sem lábio); a dobra da faixa sumiu. 354 testes + 1 novo, build ok, caminhada mobile-low 58 FPS (p99 17 ms). Alternativas descartadas: nivelar só os polígonos verdes (a pista continuaria torta) e subir a resolução da grade (peso de dados).

## Notas posteriores
*(append-only)*

- 2026-12-17: o atalho de desenvolvimento `?city=` passou a preparar os setores e não mostra mais o aviso de limite na chegada.
- 2026-12-18: a spec 0073 estende o waterfront para leste (Love Park, Harbour Square, Jack Layton Ferry Terminal) e torna `building=roof` atravessável no corredor (só os postes são sólidos). Nada do V6 foi redesenhado.

- 2026-12-20 — [0086](0086-trilhos-de-streetcar.md): a regra "nenhum meio-fio cruza os trilhos" vale agora em todo setor com streetcar, não só na orla.
- 2026-12-20: spec 0085 usa o mesmo tabuleiro de ponte (`spanDecks`/`buildSpans`) para a ponte da Spadina Rd sobre o Nordheimer Ravine (`LAND_SPANS`, fora da orla).
- **2026-12-24, spec 0138:** os carros da Queens Quay param para o streetcar 510.
- **2026-12-26, spec 0177:** a orla oeste (x -812 a 4431) passa a ser a costa real do OSM, o lago ganha índice por faixas e a terra da costa oeste fica a 1,2 m do lago.
