# 0064 · Novo personagem (v3 do Tripo) com esqueleto Mixamo

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem, assets, performance
- **Depende de:** 0014 (atlas fragmentado e preenchimento das costuras), 0061 e 0062 (Config → Ações), 0005 (carregamento de assets com progresso)
- **Afeta:** `approved-character/avatar.js`, `locomotion.js`, `foot-ik.js`, `full-rig.js`, `rig-layout.js`, `blink.js`, `idle-greeting.js`, `public/assets/characters/`, 0049 (piscada), 0007/0062 (gestos ociosos), Config → Ações (0061, 0062)
- **Specs lidas antes de começar:** 0001, 0007, 0014, 0049, 0061, 0063 e `docs/art/approved-character.md`

## Contexto

Queremos um segundo personagem, um homem de regata e calça larga, feito pelo usuário no Tripo. A ideia inicial era animar piscar, andar, correr, mexer os braços, dar tchau, tossir e beber; o escopo foi reduzido (ver Decisão). Foram avaliados três arquivos em `assets/new-character/` (pasta ignorada pelo git):

| Arquivo | Triângulos | Esqueleto | Observação |
| --- | --- | --- | --- |
| `man.glb` | 2 milhões | nenhum | escultura detalhada, 67 MB; pesada demais para o jogo |
| `v2/…Toronto.glb` | 17 mil | nenhum | leve, mas mãos semicerradas e sem rig |
| `v3-tripo/man character 3d model.glb` | 38.950 | 65 ossos, padrão Mixamo | 1 textura JPEG de 8,9 MB, 12 MB no total, 7 clipes |

O v3 tem quadril, coluna (3), pescoço, cabeça, ombros, braços, antebraços, mãos, 3–4 ossos por dedo e pernas, pés e ponta dos pés. Pesos válidos (soma 1, 1–4 ossos por vértice, sem vértice sem peso). Não tem ossos nem morph targets de rosto. Clipes: `run`, `dance_05`, `fold_arms`, `box_01`, `front_kick_01`, `press-up`, `defeat_03`. Só `run` serve ao jogo. Em teste, `run` e um braço dobrado deformaram sem rasgos.

O jogo já tem um personagem aprovado (176 mil triângulos, 36 ossos, 7 clipes de locomoção, mais dedos e rosto procedurais da 0063, piscada da 0049, gestos e ciclo de sentar). Boa parte dessa camada é calibrada para aquele esqueleto e aquela malha.

## Decisão

Escopo definido pelo usuário em 2026-12-11: usar **somente as animações que vêm no GLB do Tripo**, sem baixar clipes de fora, e expô-las como botões em Config → Ações. Sem beber, sem sentar, sem rosto animado nesta entrega.

1. **O v3 entra como segundo personagem, não substitui o aprovado.** O aprovado continua padrão e fallback. O v3 é ativado por `?character=man` e, passada a revisão, por uma escolha no menu Config. Motivo: as specs 0020–0063 estão calibradas no esqueleto atual.
2. **O GLB do v3 fica intacto** em `public/assets/characters/`, com SHA registrado em `docs/art/`. A textura do atlas passa pelo preenchimento de costuras da 0014.
3. **Adaptação por nomes de ossos:** um mapa `mixamorig:*` → nomes usados pelo código do avatar, para reaproveitar carga, escala, orientação e o laço do quadro. Módulos presos ao esqueleto de 36 ossos são parametrizados, não duplicados.
4. **Animações = os 7 clipes do arquivo:** `run`, `dance_05`, `fold_arms`, `box_01`, `front_kick_01`, `press-up` e `defeat_03`.
   - `run` é o clipe de locomoção ao correr (Shift ou velocidade alta).
   - Os outros seis viram ações em Config → Ações (seção criada pela 0061 e ampliada pela 0062), um botão por clipe: Dançar, Braços cruzados, Boxear, Chute, Flexão e Derrota. Tocam uma vez a partir do repouso e voltam ao `Idle`; `fold_arms` dura 17 s e pode ser interrompido por movimento. O painel fecha ao iniciar a ação (como na 0061).
   - **Não há clipe de andar nem de repouso no arquivo.** Repouso = pose de bind (A-pose). Para andar, a primeira entrega usa `run` com taxa de reprodução reduzida, marcado como provisório; avaliar se fica aceitável na revisão.
5. **Os botões só aparecem com o v3 ativo**, e a disponibilidade segue o estado do personagem (parado e no chão), como as ações da 0061.
6. **Fora desta spec:** beber, sentar/levantar, tossir, dar tchau, piscar e qualquer rosto animado, mãos de apoio, IK dos pés e molas de cabelo e roupa. Tchau e piscar existem no personagem aprovado e podem ganhar spec própria para o v3.

## Alternativas consideradas

- **Substituir o personagem aprovado.** Descartada pelo usuário: o v3 é um segundo personagem.
- **Baixar clipes de andar e tchau (Mixamo).** Descartada pelo usuário: usar só o que veio do Tripo.
- **Usar o `v2` com rig à mão ou o `man.glb` de 2 milhões de triângulos.** Descartadas: o v3 já traz esqueleto e pesos que deformam bem.
- **Reaproveitar o rig facial procedural da 0063.** Adiada: os pivôs são específicos da outra escultura.

## Decisões do usuário

- Modelo é autoral (feito pelo usuário no Tripo): sem restrição de licença para o projeto.
- Animações: somente as incluídas no download do Tripo; ações por botões em Config.
- Beber e sentar: fora por enquanto.
- O v3 é segundo personagem; o aprovado segue padrão.

## Impactos e riscos

- **Desempenho:** menos triângulos que o aprovado (39 mil contra 176 mil), mas +12 MB de download e uma textura de 8,9 MB; reduzir ou comprimir a textura se passar do orçamento mobile. Medir nos 4 perfis.
- **Escala e orientação:** o modelo tem 1 m de altura e os eixos dos ossos não são padronizados; calibrar escala e orientação na carga e validar cada clipe.
- **Caminhada provisória** com `run` lento pode parecer errada; sem clipe próprio isso não se resolve nesta spec.
- **Clipes com movimento de raiz:** `run` desloca o quadril em Z durante o ciclo; o jogo controla a posição, então o deslocamento de raiz deve ser removido ou ignorado.
- **Sem IK dos pés e sem molas** na primeira entrega: pés podem flutuar ou atravessar o chão em terreno inclinado.
- **Config:** novos botões não podem quebrar os gestos existentes (0044–0062) nem o foco ao fechar o painel.
- **Não verificado:** tudo sobre o v3 vem de análise de arquivo e de renders por nuvem de pontos; ainda não foi carregado no jogo nem testado em celular.

## Resultado

O v3 roda como segundo personagem com `?character=man`; sem o parâmetro o jogo segue com o personagem aprovado.

- `public/assets/characters/man.glb` (cópia intacta do arquivo do Tripo; SHA em `docs/art/man-character.md`).
- `src/man-character/man-animation.js`: lista de ações, remoção do deslocamento de raiz dos clipes (o quadril fica preso na posição de repouso, mantendo a altura) e taxa de reprodução do `run` pela velocidade executada (entre 0,35× e 1,8×). Andar usa o `run` mais lento.
- `closeLoop` em `man-animation.js`: o `run` do arquivo não fecha o ciclo (último quadro difere do primeiro em até 19,5° nos braços e 12° nas pernas; o antebraço esquerdo dava um salto de 16,5° a cada volta). A diferença é distribuída nos últimos 35% do ciclo; depois disso a emenda mede 0° e nenhum passo ficou maior.
- `src/man-character/armpit-caps.js`: a malha do Tripo tem dois anéis abertos (45 arestas cada, 13 cm de altura no modelo de 1 m) nas cavas da regata; com os braços levantados o corpo oco aparecia (buraco no sovaco, no braço e nas costas). Os anéis são achados na malha (arestas de uma só face, soldadas por posição) e fechados com um leque de triângulos pesado pelos mesmos ossos, numa segunda `SkinnedMesh` de cor de pele. O material do corpo passou a desenhar as duas faces.
- `src/man-character/man-avatar.js`: carga com o preenchimento de costuras da 0014, escala para 1,8, locomoção (`run`), ações de um disparo com fade, interrupção ao se mover e a mesma interface do avatar aprovado (os gestos do aprovado ficam desligados).
- `src/character.js`: `prepare` configurável e métodos `actions`, `canPlayAction` e `playAction`.
- `src/main.js`: com `?character=man` o jogo começa no portão do High Park (cena mais leve que o distrito da CN Tower) em vez do início da CN Tower; o início da CN Tower continua igual para o personagem aprovado. Escolha do personagem por `?character=man` e, com ele, seis botões em Config → Ações no lugar dos gestos do aprovado (Dançar, Braços cruzados, Boxear, Chute, Flexão, Derrota) um sétimo, "Correr parado" (toca o clipe de corrida sem sair do lugar; toque de novo em Config → Ações para parar) e um oitavo, "Correr sozinho": segura frente + correr até qualquer tecla ou toque, para inspecionar e tirar prints da corrida sem as mãos.
- `tests/man-character.test.js`: estrutura do GLB, ações, remoção de raiz e taxa do `run`. Suíte completa: 317 testes passam; o build passa.

**Verificado no navegador (dev, desktop):** o modelo carrega com a textura; a frente do GLB é +Z e a do jogo é -Z, então o grupo visual é girado 180° (a primeira versão corria de costas e foi corrigida); os seis botões estão habilitados parados, cada um inicia o próprio clipe (estado confirmado) e o painel fecha; andar interrompe a ação; ao andar o estado vai a `Run` com taxa 0,77 a 3 un/s e volta a `Idle` ao soltar. Sem erros no console.

**Problema (resolvido na v3.2, ver abaixo):** ao correr (e em clipes que giram o tronco) aparecem manchas marrons na barra da regata, nas costas, perto da cintura. Não vêm do preenchimento do atlas (reproduz sem ele), nem de desenhar as duas faces, nem da flexão da coluna e do quadril (amortecer a rotação não mudou), e empurrar a barra da regata e a cintura da calça só piorou. É geometria sobreposta da própria malha do Tripo; a correção exige separar a camisa do corpo/calça (Blender ou nova geração no Tripo).

**Tentativa no Blender (5.3.1, instalado via Homebrew):** engrossar a camisa 12–15 mm ao longo das normais e cortar os triângulos da calça acima da barra reduziu os buracos, mas ainda sobram fendas na barra da camisa e a mancha continua em movimento. Não foi adotado: `man.glb` segue sendo a cópia intacta do Tripo. Próximo passo possível: regerar no Tripo com camisa mais longa ou separar camisa/corpo na fonte.

**v3.2 (segmentação no Tripo + Blender):** a regata foi segmentada como peça separada no Tripo (29 peças). As UVs das peças saíram inúteis e a textura regerada pelo Tripo ficou ruim, então o Blender (`tools/man-character/segment-and-bake.py`) transfere os pesos do esqueleto original por peça equivalente (regata, calça, resto), desembrulha o conjunto e assa a textura original nas UVs novas (4096²). Resultado: ao correr, a regata cobre as costas e a mancha marrom na barra sumiu; rosto e cores iguais ao v3. O modelo passou a 54.055 triângulos (limite do teste subiu para 55.000). As UVs são muitas ilhas pequenas (malha ruidosa); funciona, mas um desembrulhado manual melhoraria a nitidez. Olhos e boca não foram separados para animação (fica para outra rodada). Tentativas que não ficaram: prolongar a cintura da calça para cima (o contorno é irregular e a extensão atravessou a regata em espetos). Ficou apenas a remoção de 10 faces do tronco logo abaixo da barra. Ao correr, quando a regata sobe, a parte de trás da calça aparece com uma dobra; a faixa marrom isolada sumiu, mas isso precisa ser confirmado pelo usuário em prints. Causa real do buraco no ombro (prints do usuário): os pesos do esqueleto transferidos por vértice mais próximo ficavam ruidosos perto da axila, então a pele do ombro rasgava e esticava em uma aba quando o braço ia para trás. O script agora suaviza os pesos (20 passos, fator .75, no máximo 4 ossos por vértice) e os ombros ficam limpos em corrida. Armadilha encontrada: o jogo guarda os arquivos por versão calculada ao subir o servidor, então trocar o GLB exige reiniciar `vite`; antes disso o jogo mostrou o modelo antigo em cache durante alguns testes. **Rodada final do ombro/costas (prints do usuário com o braço para trás):** a peça de corpo do Tripo não tem tronco sob a regata (só pescoço, ombros e braços), então a regata ficava oca e a fenda da cava mostrava o vazio e pele com cor da regata. O script agora acrescenta um forro de tronco copiado do modelo original (1.458 faces sob a regata) e assa a textura em duas passagens: a pele a partir do original sem a regata e a regata a partir de uma cópia só com a regata (alcance maior, com repasse nas faces ainda pretas). Os tampões de cava (`armpit-caps.js`) deixaram de ser usados no avatar. Verificado em renders do Blender (frames 4 e 22 do clipe de corrida) e no jogo com "Correr parado": sem fenda preta e sem mancha laranja no ombro. Restam poucos texels escuros isolados na regata.

**Não verificado / ficou de fora:** outras bordas abertas da malha (cintura, gola, pescoço, sapatos) não foram tratadas porque ficam cobertas na pose normal; só vi o Boxear em imagem, os demais pelo estado; clipes não foram vistos em celular nem medidos nos 4 perfis; textura de 4096² (8,9 MB) não foi reduzida; sem IK dos pés, molas de cabelo e roupa, rosto, tchau, sentar, beber; a caminhada é o `run` lento e pode parecer estranha; `fold_arms` dura 17 s (interrompe ao se mover); no `run`, o antebraço esquerdo tem um trecho quase parado no meio do ciclo (quadros 15–24) e um segundo flexionar mais fraco que o do direito; isso é do clipe original e não foi alterado.

## Notas posteriores

*(append-only)*

- 2026-12-12, [0065](0065-tela-de-selecao-de-personagem.md): a escolha do personagem passou a ser a tela de seleção; o homem começa na CN Tower como a mulher, repousa no início de `fold_arms` e mede 1,92.

## Decisão final: voltar ao v3 original e reduzir o balanço
O v3.2 segmentado (Blender) melhorou o buraco do ombro, mas a regata ficou manchada e a malha ruidosa; o usuário avaliou "longe de ficar bom" e decidiu voltar ao início e reduzir os movimentos de andar e correr. Resultado:
- `public/assets/characters/man.glb` voltou a ser a cópia intacta do Tripo (38.950 triângulos, SHA `5efda63c…eec9`); `tools/man-character/` foi removido e o limite do teste voltou a 45.000.
- `dampenSwing` (`man-animation.js`) puxa a rotação de ombro, braço, antebraço e mão para a média do ciclo (fator 0,25, depois de 0,5 não bastar no print do usuário), aplicado ao clipe de corrida (que também serve de caminhada). Os tampões de cava continuam em uso.
- Os clipes de Config → Ações não são alterados.
- Verificado no jogo com "Correr parado": ombros sem buraco nos frames capturados; o balanço dos braços ficou menor. Fator ajustável (`SWING_SCALE`).
- Os tampões de cava ganharam a cor da pele real do ombro: `sampleShoulderSkin` (`armpit-caps.js`) lê a textura nos vértices do deltoide, por lado, e pinta o tampão por vértice (antes era um marrom fixo que parecia regata).
- A casca da regata ganhou um forro de pele por dentro (`liningGeometry`: a peça conectada que contém as cavas, copiada 1,2 cm para dentro, com os mesmos pesos), para a fresta da cava mostrar pele em vez do oco escuro (print do usuário).
- Revisão do forro (prints do usuário com aba marrom na cava e faixa de pele na barra): os anéis da cava pertencem a duas peças da malha, o corpo com braços e cabeça (21.456 faces) e a regata (4.414 faces), e o forro copiava as duas, duplicando o ombro deslocado. Agora o forro copia só a peça da regata (a que não chega à cabeça), só acima de 0,55 (longe da barra), e recua em direção ao eixo do tronco (não pelas normais, que estão invertidas em parte da malha). Tom da pele a 82% (lateral do tronco na sombra).
- O avesso da malha (faces de trás, vistas pela cava) recebia a luz da frente e aparecia claro: agora é escurecido a 45% no shader (`INSIDE_SHADE`, `man-avatar.js`).
- Revisão: `?review=1` ganhou `reviewManRun(t)` (congela a corrida no instante t) e `reviewManLayers({caps,lining,tint,inside})` (liga/desliga e pinta tampões, forro e avesso). Verificado com poses congeladas ao longo do ciclo, de trás, de perto, de frente e dos lados.
- Rodada de precisão (pedido do usuário: medir e repetir até 10 vezes). Medição: `reviewLeak()` renderiza com cores de teste (avesso com cara de regata = verde, avesso pintado = azul, forro e tampões = vermelho) e conta pixels; `reviewLeak({isolate:true})` esconde o cenário, pinta o fundo de magenta e conta furos de verdade (fundo cercado pelo corpo). Varredura: 4 câmeras (trás, trás-esquerda, trás-direita, perto) × 33 poses congeladas do ciclo de corrida.
  - Linha de base: 75.384 pixels de avesso à mostra; furos de verdade praticamente zero (≤ 26 px por quadro), ou seja, o "vazado" é o avesso da casca, não um furo.
  - Tentativa 1, passar o peso dos ossos do braço da regata para o ombro: sem efeito (78.501), desfeita. A fresta existe em todas as poses: é a forma da cava, não o braço puxando.
  - Tentativas 2 a 5, avesso e forro em pele chapada (sem luz) ou com luz e tons diferentes: a fresta virava um bloco de cor (claro, rosado ou laranja) e chamava mais atenção. A amostra de pele passou a aceitar só pixels quentes e saturados (antes misturava a regata).
  - Tentativa 6 (adotada): o avesso acima de 0,55 usa a textura da própria regata a 75% (`INSIDE_FABRIC`) com normal radial (iluminado como o lado de fora); o forro e os tampões são pele iluminada com normais radiais. Pela cava se vê a borda de dentro do tecido e, atrás, a pele do tronco. Resta uma cunha pequena de tecido claro na cava de trás em algumas poses.
- Rodada seguinte (usuário: "precisa melhorar mais" e "ao correr ele parece que tá mancando").
  - Mancar, medido no clipe original com cinemática direta: o `run` da Tripo tem dois ciclos (quatro passadas). Um passo sobe e desce o quadril cerca de 25% mais que o outro (0,033 contra 0,026 unidades), e pés e mãos não espelham entre os lados (até 0,11 de diferença no pé). Correção: `symmetrizeGait` reconstrói cada quadro como a média de quatro poses separadas por uma passada: a pose, a passada seguinte espelhada (x → −x, em espaço do modelo, como desvio da pose de repouso), o ciclo seguinte e a passada dele espelhada. As chaves são reamostradas a 12 por passada, para que o par espelhado caia em chaves exatas. Resultado: mesmo bob nas quatro passadas (0,027) e diferença esquerda × direita espelhada constante de ~0,01 a 0,014 (vem da pose de repouso, que não é perfeitamente simétrica). Como a média já fecha o ciclo, `closeLoop` saiu da corrida (segue exportado e testado).
  - Cava, tentativa 7 (adotada): correção da conclusão da tentativa 1. No Blender, a pose de repouso não tem fresta; ela nasce na animação. A borda da cava da regata segue os ossos do ombro e da coluna, e a pele do braço ao lado segue o braço, então a costura abre e a regata forma uma "aba" retangular nas costas. A tentativa 1 mudava os pesos na direção errada (para o ombro). `bindShirtSeam` mistura os pesos da regata perto da borda (raio 0,04) com os do vértice de pele mais próximo: na borda, a regata se move igual à pele que toca, e a mistura some até o raio. Medição, 4 câmeras × 33 poses: avesso e forro à mostra de ~106 mil para 3.765 pixels (−96%); na câmera de perto, de 42.580 para 160. O que sobra é o avesso da barra (abaixo de 0,55), em poucas poses de trás-esquerda. Conferido também nas seis ações, sem regata esticada.
  - Revisão: `reviewManAction(id, segundos)` congela uma ação (com `?review=1`).
- Decisão do usuário para a PR: a personagem feminina (aprovada) segue como principal e padrão. O homem só carrega com `?character=man`; sem o parâmetro, o `man.glb` não é baixado. A escolha de personagem no jogo vai ser uma spec nova, depois do merge.
- 0066: o personagem ganhou caminhada própria; o `run` lento deixou de ser usado como andar (item 4).

## Notas posteriores · 0105

A [spec 0105](0105-mochila-do-personagem-masculino.md) estende ao homem a mochila e as ações de tirar/colocar. Ambos compartilham o GLB, com estado/material independentes e ajuste próprio para o rig Mixamo.
