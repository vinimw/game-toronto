# 0004 · Gráfico mais realista e pintado (casas, luz, vegetação, chão)

- **Status:** proposta
- **Data:** 2026-12-09
- **Área:** render, mapa-dados, performance, assets
- **Depende de:** 0001 (itens 1, 2, 5, 8, 17, 19, 21), 0003
- **Afeta:** `src/world.js`, `src/terrain-buildings.js`, `src/high-park-streaming.js` (mesmo caminho de lote), `src/movement.js` (`buildingHeight`), auditoria do Review Export (`tools/review/review-page.js`), `docs/art/` e `docs/REVIEW_EXPORT.md`; luz/cor, vegetação e chão passam a fazer parte desta mesma spec (ver "Escopo ampliado")
- **Specs lidas antes de começar:** 0001, 0002, 0003

## Contexto
O usuário quer o visual do mapa mais próximo do realismo ilustrado da personagem principal, e as casas "ainda muito simples". Em 2026-12-09 o jogo foi inspecionado no navegador (`?park=expanded`, dev server). Diagnóstico das casas:

- Os 789 edifícios do recorte ampliado (366 `house`, 221 `detached`, 46 `apartments`, 43 `garage`, 14 `terrace`, entre outros) são **caixas extrudadas lisas**, com cor aleatória em tons de marrom e **teto plano cinza**. Só 8 edifícios "prioritários" recebem janelas, feitas de caixas.
- A altura padrão sem tag é 6,4 m (2 pavimentos) para tudo, inclusive garagens e prédios de apartamentos grandes sem `building:levels`.
- Dados OSM disponíveis: só **5 de 789** têm `roof:shape`, 143 têm `roof:levels`, 273 têm `building:levels`/`height`, **23** têm `building:colour`, 7 têm `roof:colour`. Forma de telhado, janelas, portas e materiais precisam ser **inferidos**.
- Os dois caminhos de construção (edifícios estáticos e setores em streaming) passam pelo mesmo `terrainBuildingBatches`, que une a geometria de cada célula de 160 m em **uma malha** com cor por vértice, **sem UV**, material `MeshStandardMaterial` com `parkSurfaceFinish('wall')`.
- Escopo combinado com o usuário: as quatro frentes (casas, luz/cor, vegetação, chão/caminhos); assets **procedurais**, sem download; orçamento de desempenho **conservador**. Esta spec cobre só **casas e edifícios**, a primeira frente. As outras terão spec própria.

## Decisão
1. **Forma do telhado por tipo, inferida da planta.** Novo `src/building-shape.js`: retângulo orientado de área mínima e razão de preenchimento da planta. Regras (determinísticas por `osmId`):
   - `house`, `detached`, `terrace` com planta ≥ 0,82 do retângulo: telhado **de duas águas ou de quatro águas** (proporção semeada pelo id), cumeeira ao longo do eixo maior.
   - Planta irregular e "estrelada" a partir do centroide: telhado **piramidal** (leque até o centroide).
   - `apartments`, `residential`, `retail`, `yes` grandes, garagens e plantas que não se enquadram: **telhado plano com platibanda**.
   - `roof:shape` do OSM, quando existe, **prevalece**; `building:colour` e `roof:colour` também.
2. **Fachada por shader, sem geometria extra.** Atributos por vértice `aFacade` (u ao longo da parede em metros, v altura em metros, comprimento da parede, altura do pavimento) e `aSurface` (tipo de superfície, semente, flag de porta). O material dos lotes ganha, via `onBeforeCompile`, padrões procedurais: **tijolo** (fiadas e juntas), **revestimento em tábuas**, **reboco**, **telha em fiadas**, **janelas** (vidro com gradiente, moldura clara, peitoril e verga), **porta** em uma parede, escurecimento junto ao chão e sob o beiral. Os padrões esmaecem com a distância (`fwidth`), como o acabamento atual.
3. **Geometria mínima e só onde muda a silhueta:** telhado (águas, empenas, platibanda) e chaminé simples em parte das casas de duas águas. Janelas e portas **não** são geometria, então não há novas chamadas de desenho e o custo em triângulos fica na ordem de dezenas por casa.
4. **Perfil Low como hoje no detalhe:** um uniform compartilhado desliga os padrões de fachada no perfil `low` (a forma do telhado permanece, por ser barata). High e Balanced ligam os padrões.
5. **Alturas por tipo quando faltam tags** (`buildingHeight`, mantendo o contrato para tags sem `building`): `garage`/`garages`/`shed`/`carport` 1 pavimento; `apartments` sem tag 4 pavimentos; demais, como hoje (2). Colisão, câmera e render usam a mesma função, como em 0001.
6. **Colisão e câmera inalteradas** além do item 5: o telhado é só visual; as alturas de colisão continuam sendo a do beiral.
7. **Honestidade:** `userData.representation` passa a dizer que forma de telhado, janelas, portas e materiais são **inferidos e ilustrativos**, salvo os dados que o OSM traz. O README e `docs/art/building-facades.md` repetem isso; nada é descrito como fachada real.
8. **Auditoria do Review Export:** o `estimated.max` y passa a somar `roofRise` registrado por edifício, e o beiral é limitado a 0,22 m para ficar dentro da tolerância horizontal de 0,25 m. Sem isso, centenas de edifícios virariam `bounds-mismatch`.

## Alternativas consideradas
- **Texturas fotográficas ou atlas novos (tijolo, madeira, telha):** descartado pelo usuário (sem download, sem arquivos novos no `public/`, que o verificador do deploy barra).
- **Janelas e portas como geometria:** mais "real" de perto, mas multiplica triângulos por 789 edifícios e pesa em celular não medido.
- **Malha de detalhe separada por célula com LOD por distância:** dobra chamadas de desenho dos edifícios; o shader com esmaecimento por `fwidth` entrega o mesmo efeito sem isso.
- **Telhado por esqueleto reto (straight skeleton):** correto para qualquer planta, mas complexo e frágil; as plantas ruins caem em telhado plano ou piramidal.
- **Modelos GLB de casas:** sem assets disponíveis e sem fonte aprovada; fugiria da regra "geografia do OSM, arte procedural".
- **Reescrever os edifícios "prioritários" e os landmarks:** mantidos como estão (têm arte própria e documentada).

## Impactos e riscos
- **Pipeline compartilhado:** `terrainBuildingBatches.add` une geometrias de materiais distintos (inclusive a fundação). Todas passam a ter os mesmos atributos, preenchendo zeros onde faltam; o teste `building-grounding.test.js` precisa continuar valendo.
- **Desempenho (mobile não medido):** custo extra é fragment shader nas paredes e algumas dezenas de triângulos por casa. Meta: média de triângulos por casa abaixo de 120 e **nenhuma chamada de desenho nova**; Low sem custo de shader de fachada. **FPS em aparelho físico continua não validado** (0001, item 8), então o resultado é desktop/emulação.
- **Compilação de shader:** a chave de cache do programa muda; mais um programa para o material dos edifícios.
- **Review Export:** ver item 8; `tools/review/review-page.js` e a documentação mudam juntos.
- **Alturas:** garagens passam de 6,4 m para 3,2 m e prédios sem tag para 12,8 m, o que altera o volume da câmera e a oclusão nesses pontos.
- **Cena Toronto demonstrativa:** usa o mesmo `makeBuilding` sem lotes; ganha telhados e, com o mesmo material, as fachadas.
- **Luz e cor** (etapa seguinte deste PR) reajustam exposição, luz ambiente e cor e devem reavaliar a cor das fachadas definida aqui.

## Resultado
Implementada em `feat/graphics-realism`. Documentação: [docs/art/building-facades.md](../art/building-facades.md).

- Telhados inferidos (duas águas, quatro águas, piramidal, plano com platibanda), chaminés, janelas, porta e materiais por shader; sem novas chamadas de desenho (os lotes continuam unidos). Média de 55 triângulos por edifício (meta < 120).
- Verificado: `npm test` (151 testes, 11 novos em `tests/building-facade.test.js`), build do Pages e `check-pages-dist`, e inspeção no navegador (sem erros de console; casas e prédios do High Park e a cena Toronto demonstrativa). Perfil Low coberto só por teste unitário, **sem inspeção visual**; FPS em aparelho físico **não medido**.
- Desvios em relação ao plano: (a) o critério de telhado retangular ficou mais estrito (preenchimento ≥ 0,90 e área ausente ≤ 10 m²) para o telhado não pairar sobre cantos ausentes; (b) as cores do OSM só são aceitas se forem hex ou um nome CSS único ("red, grey" é ignorado); (c) a fundação ganhou o padrão de embasamento de pedra; (d) a evidência do Review Export para edifícios genéricos usa o contorno do OSM, não o telhado, porque o beiral e a inclinação fariam a comparação de cartografia acusar diferenças.
- Ajuste visual feito: o padrão de tijolo esmaece mais cedo para evitar moiré à distância.

## Notas posteriores
*(append-only)*
- **0005:** mede e trata o custo de carregamento criado por esta spec (1,84 M de triângulos e 163 chamadas de desenho no High Park, sombra 2048², folhas extras): pré-carga com progresso real, pré-compilação de shaders e arredores montados antes de liberar o jogador. Não reduz triângulos nem o mapa de sombra.

## Escopo ampliado e iteração 2 (mesma spec, mesmo PR)
Regra do projeto confirmada pelo usuário: **uma spec por PR**; ajustes pedidos antes do PR ser mesclado entram nesta spec, não em novas. Após testar a primeira versão, o usuário avaliou que as casas "ainda parecem Minecraft" e enviou uma imagem de referência (`docs/references/target-look.webp`): luz quente com sombras salpicadas, copas densas e detalhadas, grama e flores, caminho de terra pintado, fundo suave. Por isso este PR cobre o gráfico como um todo, em etapas, e o título passou de "casas" para "gráfico".

Etapa 1 (casas, feita): janelas, porta, peitoril, venezianas e cornija viram geometria; vidro com céu e cortinas; pinceladas, lavagens de cor, escorrimento e musgo no shader; paleta quente; prédios do eixo principal passam pelo mesmo gerador; `fwidth` fora do ramo condicional; critério de telhado mais estrito. Orçamento: média de 220 triângulos por edifício (era 55), no máximo 16 janelas emolduradas; sem chamadas de desenho novas.
Etapa 2 (chão, caminhos, árvores, feita em parte): os caminhos de asfalto e pavimento da entrada norte, que eram quase pretos, ganharam tom de terra quente clara (`warmPathTone`); a grama ganhou manchas ensolaradas, estrias de lâmina e florzinhas procedurais que somem com a distância (shader, sem geometria); as árvores da floresta ficaram ~20% maiores, com folhas mais cheias (`alphaTest` .43 → .33) e, no perfil High, projetam sombra (luz salpicada). Sem chamadas de desenho novas; o custo extra é a passada de sombra das árvores no High. Não resolvido: copas ainda mais ralas que na referência, névoa e céu da referência, flores como geometria. FPS em celular não medido.
Etapa 3 (copas e névoa, feita): folhas com brilho de contraluz e tom mais ensolarado (`leafGlow`, aplicado às árvores da floresta, dos corredores e da entrada), `alphaTest` .34 nas três fontes e, no perfil High, uma segunda cópia das folhas das árvores da floresta (girada, 7% menor) para copas mais cheias; névoa aérea quente (cor `0xd6ddd2`, 190–980 m no parque; `0xdde0d6`, 60–430 m perto da entrada) em vez do fundo azul-acinzentado liso. O céu em degradê (`cherrySky`) passa a valer também perto da entrada. Custo: no High, o dobro de triângulos de folha na floresta (sem chamadas de desenho novas). Medida de triângulos e FPS em aparelho: não feita. Ainda longe da referência: densidade e volume das copas, flores em volume, tom de cor global.

### Etapa 4 · sombras das árvores estáveis
Causa do "some e aparece" no início do High Park: havia dois modos de sombra. Dentro de 25 m do portão, um mapa ancorado no portão (±33 m, mapa de 1536) com sol mais alto; fora, um mapa de ±5 m ao redor do jogador (512) com o sol autoral. Ao cruzar a fronteira o mapa era realocado e o ângulo da luz mudava, então as sombras das árvores da entrada sumiam; além disso a névoa trocava de valor de uma vez a 80 m e as árvores da floresta só projetavam sombra no perfil High.
Decisão: **uma sombra única que acompanha o jogador** (`createCharacterShadow`), alinhada a texels da luz para as bordas não tremerem, com o mesmo sol mais alto (-44, 63, -32) em todo o parque. High: ±34 m, mapa 2048; Balanced: ±30 m, 1536; Low sem sombra, como antes. Árvores da floresta, dos corredores e da entrada projetam sombra em High e Balanced. A névoa da entrada passa a ser misturada entre 80 e 170 m do portão, sem saltos. O modo 'entrance' foi removido (`anchorShadow`).
Custo: mapa maior (2048² no High, ~16 MB) e as árvores entram na passada de sombra também no Balanced; **desempenho em celular não medido**. Os testes de sombra foram reescritos (modo único, sem realocação ao andar, alinhamento a texels).

Ajuste da etapa 4 (borda da sombra): com um único mapa de ±34 m, as sombras terminavam de repente na borda do mapa e pareciam uma máscara ao redor do jogador. O `getShadow` direcional do three.js é corrigido uma vez, antes de qualquer compilação, para dissolver a sombra radialmente entre 50% e 96% do raio do mapa (`patchShadowEdgeFade` em `src/world-shadows.js`; sombras de luz pontual ficam intactas). Efeito: as sombras ficam fortes perto do jogador e somem suavemente até ~30 m. Custo: duas operações por pixel sombreado. Se uma atualização do three.js mudar o código do `getShadow`, o patch não se aplica e as sombras voltam a terminar na borda (o teste `world-shadows` avisa).
