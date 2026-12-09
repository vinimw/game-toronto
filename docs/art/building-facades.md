# Fachadas e telhados dos edifícios do OSM

Spec: [0004](../specs/0004-casas-e-edificios-realistas.md).

**Tudo aqui é inferência ilustrativa.** O OSM fornece a planta e, quando existe,
a altura ou o número de pavimentos. Forma do telhado, janelas, portas, chaminés e
materiais são **gerados por regra** e semente (`osmId`), a menos que o OSM traga
`roof:shape`, `building:colour`, `roof:colour` ou `building:material`. Nenhum
edifício deve ser descrito como fachada real.

## Pipeline

| Peça | Arquivo | Papel |
| --- | --- | --- |
| Forma da planta | `src/building-shape.js` | Normaliza o contorno, acha o retângulo orientado de menor área e escolhe o telhado (`gable`, `hip`, `pyramid`, `flat`). |
| Geometria | `src/building-facade.js` | Paredes por aresta, platibanda, telhado, chaminé e atributos por vértice (`aFacade`, `aSurface`). |
| Shader | `src/facade-shader.js` | Tijolo, tábuas, reboco, telha, membrana, painel, janelas e porta, em `onBeforeCompile`. |
| Lotes | `src/terrain-buildings.js` | Une tudo por célula de 160 m; atributos ausentes viram zero. Sem chamadas de desenho novas. |

Edifícios "prioritários" (zoo, landmarks, Café) mantêm arte própria.

## Escolha do telhado

- `roof:shape` do OSM vence quando a planta comporta a forma.
- Planta quase retangular (preenchimento do retângulo orientado ≥ 0,90 e área ausente ≤ 10 m²) de casa: duas águas (62%) ou quatro águas.
- Planta pequena, estrelada (visível do centróide): piramidal.
- Apartamentos, comércio, garagens e plantas > 420 m² ou irregulares: plano com platibanda.

O beiral é limitado a 0,22 m para ficar dentro da tolerância de 0,25 m do
Review Export; `roofRise` e `roofExtent` ficam registrados por edifício.

## Alturas sem tag

`buildingHeight` assume: garagem/telheiro/abrigo 1 pavimento, `apartments` 4,
demais 2. São estimativas visuais e de colisão, não alturas levantadas.

## Qualidade

`setFacadeDetail(profile)`: o perfil `low` desliga os padrões de fachada (o
telhado, que é geometria barata, permanece). High e Balanced ligam. Os padrões
esmaecem com a distância (`fwidth`). Fundações usam o padrão de embasamento de
pedra (superfície 3).

## Medições (snapshot expandido, 789 edifícios)

Telhados: plano 319, duas águas 230, piramidal 187, quatro águas 53.
Triângulos por edifício: média 55, mediana 33, máx 736. **FPS em aparelho
físico não foi medido** (0001, item 8).

## Relevo e acabamento (spec 0004)

Janelas, portas, peitoris, venezianas e cornijas são geometria (`decorateWall`); o shader desenha vidro, pinceladas e desgaste. Orçamento atual: média de 220 triângulos por edifício, no máximo 16 janelas emolduradas por edifício. Os números de triângulos da seção anterior são da spec 0004.
