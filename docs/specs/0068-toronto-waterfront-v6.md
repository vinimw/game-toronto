# 0068 · Waterfront de Toronto: Queens Quay, Harbourfront, HTO Park e Music Garden (City Expansion V6)

- **Status:** proposta
- **Data:** 2026-12-17
- **Área:** mapa-dados, render, ui, performance, assets, build-tooling
- **Depende de:** 0015 (cena Toronto), 0017 (ruas e prédios), 0018 (grade de 200 m, HRDEM), 0019 (corredor, metrô), 0041/0042 (pintura viária), 0043 (distrito da CN Tower), 0065 (início no portão do High Park), 0067 (jogo em inglês)
- **Afeta:** importador (`import_toronto_city.py`), `toronto-terrain.json` (cresce para o sul), setores das linhas 7–8 (refeitos), Gardiner nos setores aprovados (deixa de ser desenhada no chão), `toronto-ground.js`, `toronto-scene.js`, `toronto-corridor.js`, `toronto-objectives.js`, `local-map.js`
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
*(preencher ao final)*

## Notas posteriores
*(append-only)*
