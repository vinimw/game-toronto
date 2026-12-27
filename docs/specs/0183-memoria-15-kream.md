# 0183 · Memória 15: diante da Kream, na Yonge Street

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0182 (o cartão de dica do tutorial) e 0181 (o objetivo principal e a rota), 0142 (a compra que abre uma lembrança, o modelo), 0127 (a quadra da Kream já existe: loja, fachada, link `shop:kream` e a compra do Ddujjonku), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0155, 0169 e 0175 (memórias 11, 12 e 14, o modelo), 0166 (tipos de lembrança), 0168 (sem número nas lembranças), 0125 (álbum)
- **Afeta:** 0125 (bloco 15 do álbum e a lembrança do parque passa ao bloco 16); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/main.js` (`?wallet=`, dica de dinheiro), `src/tutorial/need-money-tip.js`, `src/tutorial/main-objective.js`, `src/tutorial/tutorial.css`, `tools/art/build_kream_postcard.py`, `tools/art/memory-font-letters.txt`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0127, 0123, 0125, 0142, 0145, 0153, 0166, 0168, 0175; e as PRs abertas 178 (0182) e 179 (0179), só para escolher o número

## Contexto
O dono mandou a décima quinta lembrança (`15.png` e `15.json`, na pasta dele): o primeiro Dujjonku que dividiram na Kream, em 526 Yonge Street, com as fotos daquele momento. O ponto do Google Maps (43,6637856; −79,3842342) é a loja que a 0127 já pôs no mapa (OSM nó 3778077741, quadra Breadalbane–Grosvenor, lado oeste da Yonge), então não há modelagem nova. A imagem confere com o lugar: o interior verde com o letreiro KREAM, a vitrine de doces e a caixa rosa da loja.

## Decisão
1. **Como abre:** pela **compra do Ddujjonku no balcão da Kream** (US$ 18, `shop:kream`, spec 0127), igual ao café gelado do Second Cup (0142): `trigger:{type:'purchase',locationId:'kream',productId:'ddujjonku'}` em `src/memories.js`, tratado pelo motor de progressão. A primeira compra desbloqueia e avisa ("New memory"); as seguintes não desbloqueiam de novo nem quebram nada; o álbum reabre o cartão quando quiser. **Não há ponto na rua**, nem brilho de aproximação, nem links `memory-kream` (regra: lembranças abertas por uma interação não têm o brilho). Uma primeira versão (commit anterior desta PR) pôs a lembrança na calçada, 7,7 m ao sul da porta, porque a tecla E do balcão tinha prioridade sobre ela; o dono decidiu que a lembrança aparece depois da compra, e o ponto, o `src/kream-memory.js` e seus testes foram removidos.
2. **Álbum:** número 15, tipo `toronto` (roxo). O dono ainda não decidiu entre roxo e o azul `the-beginning`; por isso é **um único campo** (`kind` na entrada `kream` de `src/memories.js`), fácil de trocar (e o teste aceita os dois).
3. **A lembrança de demonstração do parque ocupava o bloco 15** (`memory-001`, "A pause in the park", da 0125, "o último bloco, longe dos números do dono"). Os cartões do dono chegaram ao 15, então ela passou ao **bloco 16** e `ALBUM_SLOTS` foi de 15 para 16: o álbum ganha uma segunda página com esse bloco. O número só muda a posição no álbum; o id e o progresso salvo continuam os mesmos. Os testes do álbum foram ajustados para a segunda página.
4. **Texto:** vem do `15.json`, sem reescrever, nos três idiomas (três parágrafos; o último, que na arte vem em letra cursiva, é o fecho em itálico vinho). Título "Kream", rótulo "KREAM · YONGE STREET", **sem "Memória X"**; o emoji ❤️ virou o "♥" de texto. O texto alternativo da imagem foi escrito em inglês, português e coreano. Os textos entram selados (0145), com as letras novas da fonte coreana (417 letras).
5. **Cartão:** o desenho do dono é um coração com o casal à esquerda e uma folha de papel creme à direita. Ao contrário da 0169, a imagem é **o cartão inteiro** (1536 × 1024): `.postcard-picture` ocupa toda a largura e as palavras ficam na coluna de 60,6 a 96,8 % da largura, sobre o papel de onde o texto pintado foi removido. O nome KREAM e a linha "Yonge Street · Toronto" são nome próprio, em inglês, pintados na arte; o título HTML fica só para leitores de tela. Em telas estreitas ou baixas a imagem inteira vai em cima e o texto numa folha creme abaixo.
6. **Arte:** `tools/art/build_kream_postcard.py` grava `kream-scene` (cartão sem palavras: o papel é reconstruído trazendo a cor das bordas, com um pouco de grão; o doce cortado, o nome, a linha de baixo e a assinatura ficam), `kream-illustration` (igual, sem a borla dela e sem a trepadeira, que são camadas) e 11 camadas macias: `vine` (a trepadeira da janela, balança), `sign` (o letreiro neon KREAM, respira), `shoplight` (o tubo de luz e o brilho verde, pulsam), `steam` (fios de vapor sobre as duas canecas, que não têm vapor na arte), `crumbsa` e `crumbsb` (o brilho do pistache, em duas metades fora de compasso), `flecksa` e `flecksb` (os pontinhos de luz no casaco dele), `tassel` (a borla dela), `glow` (rubor em quatro bochechas e luz quente) e `blink` (quatro olhos fechados). A capa do álbum sai do mesmo desenho. Com `prefers-reduced-motion` tudo fica parado.
7. **Sem dinheiro: uma oferta, não só um aviso.** Se a compra no balcão da Kream falha por falta de dinheiro **e a pessoa ainda não tem objetivo** (nem objetivo principal da 0181 nem entrega em andamento), a personagem fala no cartão de dica da 0182 (`src/tutorial/need-money-tip.js`, `src/tutorial/main-objective.js`, `needMoneyTip`, genérico para outras lojas): "You need $N more for Kream." e "A delivery pays $10. Start one at <ponto de entrega mais próximo>, where the ? is on the map. Want me to show you the way?", com os botões **Show me the way** e **Not now**. Oferece **a cada tentativa**, sem pausa; só some ao responder ou ao se afastar 30 m (e aí não define nada). **Aceitar** torna esse ponto o objetivo principal (`mainObjective.give('custom:pickup:<id>', lugar)` em `src/tutorial/main-objective.js`, que agora aceita um lugar feito na hora, salvo junto com o objetivo e sobrevive a recarregar), mostra "New objective: Start a delivery at X" e **desenha a rota no mapa e na minimapa** (o "GPS" do jogo, `toggleObjectiveRoute`); ao chegar (12 m) o objetivo se completa. **Recusar** não define nada. Com objetivo ou entrega em andamento não há oferta, só o aviso "Not enough money". Só a Kream chama por enquanto (`moneyTipFor` em `main.js`). O alvo do objetivo principal ganhou `entrance` (a minimapa o exigia ao desenhar a rota e falhava).
8. **Teste:** `?spawn=shop:kream&wallet=30` (só no servidor de desenvolvimento) põe a personagem diante do balcão com US$ 30; apertar E compra o Ddujjonku e abre a lembrança. Com `&wallet=0` apertar E mostra a dica de trabalho. `?wallet=N` define a carteira em exatamente N dólares (0 a 999).
9. **Deploy:** "Kream" é só o nome de um lugar (já no letreiro público da loja) e entra em `PLACE_TITLES` de `tools/check-pages-dist.mjs`; os parágrafos continuam sendo procurados no site.

## Alternativas consideradas
- Lembrança na calçada com brilho de aproximação (primeira versão): a tecla E do balcão tem prioridade sobre as lembranças, então o ponto teve de ir 7,7 m para o sul; o dono preferiu a lembrança só depois da compra.
- Mudar a prioridade da E em `main.js` para a lembrança: toca em todas as interações do jogo por causa de uma loja.
- Pôr o ponto dentro da loja: a Kream é uma loja de fachada com interior só pintado; o ponto fora, em frente à porta, é o mesmo gesto das memórias 11, 12 e 14.
- Deixar a lembrança do parque no bloco 15 e dar à Kream outro número: o dono numera as lembranças pelos cartões dele; é a lembrança de demonstração que sai do caminho.
- Subir só `ALBUM_SLOTS` sem mexer no número do parque: o número 15 ficaria duplicado e um dos dois blocos sumiria.
- Camadas só do lado esquerdo da imagem (como na 0169): a arte aqui usa o cartão inteiro, com o doce em cima à direita brilhando; recortar tiraria o brilho do pistache do papel.

## Impactos e riscos
- Custo e dinheiro: o Ddujjonku custa US$ 18; quem começa com a carteira vazia (PR 178) precisa de duas entregas (US$ 10 cada) ou do botão "Add $10" da Config.
- 14 arquivos selados novos (~600 KB, sem o texto) e o de textos, baixados só depois do código de acesso. As camadas têm o tamanho do cartão inteiro (1536 × 1024), mas são quase transparentes e pequenas em bytes; na memória do navegador cada uma pesa o tamanho decodificado.
- A pasta `assets/memory-uploads/` do dono precisa das imagens `kream-*`, de `album/kream.webp` e da entrada `kream` em `memory-texts.json` para o servidor de desenvolvimento e para `lock` em outro computador.
- O álbum passa a ter duas páginas (o bloco 16 é o do parque) e o total do contador vira 16.
- `src/memories.js`, `src/spawn-link.js` e o `INDEX.md` recebem poucas linhas, como a 0175.

### Comprar na Kream é uma missão secundária (pedido do dono)
- **Estado:** `progress.kreamMission = {state:'active'|'done'}` (`src/tutorial/kream-mission.js`, sem DOM). Começa na **primeira compra que falha por falta de dinheiro** (antes de responder à oferta, então recusar a deixa pendente em Objetivos com Continue) e termina quando ele compra o Ddujjonku. O requisito único é ter o dinheiro.
- **Passo 1:** sem dinheiro no balcão, a oferta de trabalho de antes (aceitar liga o GPS na coleta mais próxima). Vale também quando o dinheiro foi gasto no caminho de volta: ao chegar ao balcão a compra falha e voltamos ao passo 1. O objetivo da própria missão pode ser trocado pela oferta; um objetivo alheio não.
- **Passo 2:** terminada uma entrega e ainda faltando dinheiro, a dica "Looks like we still don't have enough to buy at Kream (a Ddujjonku)… one more delivery"; aceitar coloca a próxima coleta no GPS.
- **Passo 3:** com dinheiro, a dica "Now we have what we need. Let's go back to Kream and buy a Ddujjonku"; aceitar leva o GPS ao balcão (objetivo `custom:kream:return`, raio 12 m).
- **Recusar** deixa a missão pendente: Objetivos mostra "Secondary mission" com **Continue**, que mostra a dica do ponto em que está (trabalho se falta dinheiro, voltar à Kream se não). As dicas pós-entrega ficam até serem respondidas (`stay`).
- **Mais entregas:** 8 novos pontos de coleta (Yonge St at Carlton, at Irwin; College, Wellesley, Bloor-Yonge, Queen, Queen's Park, St George, Bay) e 5 receptores, com rotas regeradas por `tools/build-job-routes.mjs`.
- **Alternativa descartada:** criar um sistema novo de missões. Reaproveitamos o objetivo principal (0181), a dica (0182) e `need-money-tip`.
- **Depende de:** 0181, 0182, 0106. **Afeta:** `src/main.js`, `src/job-points.js`, `src/job-routes.js`.
- **Validação:** `tests/need-money-tip.test.js` (textos dos três passos, GPS a cada passo, recusar mantém pendente, retomar, dinheiro gasto no caminho, objetivo alheio intacto, novos pontos com rotas); navegador: aceitar → GPS 114 m; Continue com dinheiro → "go back" → compra → missão `done`, memória 15 aberta.

### Auditoria dos pontos de entrega (pedido do dono: pontos em ponto de ônibus, na porta do metrô e dentro de prédio)
- `tools/audit-job-points.mjs` confere cada ponto contra os dados do jogo (setores `toronto-context`, entradas das estações, eixo do bonde, ruas e calçadas): falha se estiver dentro de um prédio ou encostado nele (2,2 m), a menos de 9 m de ponto de ônibus, a menos de 11 m de entrada de metrô, sobre a faixa do bonde, no leito da rua ou fora de calçada/caminho/acostamento. `--suggest` propõe o ponto válido mais próximo. `tests/job-points-audit.test.js` roda isso para todos os pontos, então um ponto novo em lugar ruim quebra a suíte.
- 29 de 43 pontos estavam ruins (as estações estavam exatamente na porta). Todos foram movidos para o ponto válido mais próximo (`xz` explícito em `src/job-points.js`) e as rotas foram regeradas (todas até 1 km):
  - `high-park-station`: [-106, -185] → [-106, -188] (3 m): inside a building
  - `keele-station`: [410, -337] → [406, -335] (4 m): inside a building
  - `dundas-west-station`: [963, -505] → [964, -497] (8 m): inside a building
  - `chinatown-spadina-dundas`: [5407.59, -80.27] → [5406.6, -80.3] (1 m): against a building
  - `chinatown-dundas-mccaul`: [5934.92, -211.82] → [5933.9, -211.8] (1 m): against a building
  - `st-patrick-station`: [6141, -295.68] → [6144, -304.7] (9 m): against a building, at a bus stop or a subway entrance, on a station entrance
  - `osgoode-station`: [6359.42, 174.22] → [6352.4, 168.2] (9 m): against a building, at a bus stop or a subway entrance, on a station entrance
  - `st-andrew-station`: [6483.06, 526.69] → [6488.1, 518.7] (9 m): at a bus stop or a subway entrance, on a station entrance
  - `union-station`: [6882.35, 732.48] → [6874.4, 727.5] (9 m): at a bus stop or a subway entrance, on a station entrance
  - `queen-station`: [6902.94, -38.88] → [6900.9, -49.9] (11 m): at a bus stop or a subway entrance, on a station entrance
  - `dundas-station`: [6741.85, -440.19] → [6744.9, -430.2] (10 m): at a bus stop or a subway entrance, on a station entrance
  - `college-station`: [6623.22, -1012.62] → [6613.2, -1009.6] (10 m): at a bus stop or a subway entrance, on a station entrance
  - `wellesley-station`: [6549.55, -1427.14] → [6539.6, -1423.1] (11 m): at a bus stop or a subway entrance, on a station entrance
  - `bloor-yonge-station`: [6395.71, -2004.23] → [6391.7, -2012.2] (9 m): at a bus stop or a subway entrance, on a station entrance
  - `yonge-carlton`: [6522, -1110] → [6516, -1109] (6 m): inside a building
  - `yonge-irwin`: [6524, -1385] → [6538, -1390] (15 m): inside a building
  - `yonge-st-joseph`: [6520, -1490] → [6511, -1492] (9 m): inside a building
  - `queens-park-station`: [6043.4, -862] → [6035.4, -856] (10 m): inside a building, at a bus stop or a subway entrance, on a station entrance
  - `museum-station`: [5746.13, -1662.08] → [5751.1, -1652.1] (10 m): at a bus stop or a subway entrance, on a station entrance
  - `st-george-station`: [5235.85, -1766.64] → [5228.9, -1773.6] (10 m): at a bus stop or a subway entrance, on a station entrance
  - `spadina-station`: [4912.99, -1664.29] → [4908, -1673.3] (10 m): at a bus stop or a subway entrance, on a station entrance
  - `bay-station`: [5977.25, -1981.23] → [5969.3, -1977.2] (9 m): at a bus stop or a subway entrance, on a station entrance
  - `montclair-parkette`: [4247, -3946.3] → [4247, -3948.3] (2 m): in the roadway
  - `st-clair-west-station`: [4000.02, -3513.71] → [4009, -3510.7] (9 m): at a bus stop or a subway entrance, on a station entrance
  - `casa-loma-front`: [4472.56, -2923.13] → [4471.6, -2922.1] (1 m): in the roadway
  - `casa-loma-spadina-austin`: [4523.06, -2953.07] → [4522.1, -2953.1] (1 m): in the roadway
  - `eglinton-station`: [5374.09, -5900.63] → [5382.1, -5904.6] (9 m): at a bus stop or a subway entrance, on a station entrance
  - `line-5-condos`: [5838.15, -6501.52] → [5838.2, -6504.5] (3 m): not on a sidewalk or path
  - `north-toronto-collegiate`: [5520, -6410] → [5519, -6416] (6 m): not on a sidewalk or path

### Dicas pagas das lembranças (antiga spec 0188, PR 187, incorporada aqui por decisão do dono: dicas pagas e Kream andam juntas)
A regra do repositório é uma spec por PR, então a decisão e a validação da 0188 vivem nesta seção e o arquivo `0188-dicas-pagas-das-lembrancas.md` foi removido.
- **Botão de dica** ao lado do sino (`#btn-hints`) abre o cartão dele (`src/hints/hint-dialog.js`). Regras puras em `src/hints/hints.js`, estado em `progress.hints = {phase:'idle'|'work'|'active', memoryId?}`.
- **Com $15** (`PRICES.hint`, `economy.debit`): Pay $15 dá a dica da primeira lembrança da sequência ainda não encontrada; o lugar vira o objetivo principal (`hint:<memória>`) com rota. **Sem $15:** oferece trabalhar (missão `hint:work`, GPS na coleta mais próxima; ao entregar e ter o dinheiro, "Now you have the money you needed…"; sair da missão em Objetivos para de sugerir trabalho). **Uma dica por vez:** com uma dica não encontrada (ou a missão de trabalho) o botão só avisa. Uma dica por lembrança em `src/hints/hint-list.js` (a da Kream vale agora que a lembrança existe).
- `main-objective.js` ganha `clearIf(prefix)` (o lugar personalizado já veio da Kream).
- **Regra entre os dois fluxos (um objetivo por vez):** a missão da Kream só usa o objetivo quando não há nenhum ou quando é o dela (`kreamOwnsObjective`); a dica paga nunca troca o objetivo da Kream (`giveHintMission` recusa e o botão responde "You are in the middle of the Kream errand. Finish it, then ask me for a hint."), e enquanto a missão de trabalho da dica está ativa (`hints.phase()==='work'`) a Kream não oferece dicas depois da entrega (a dica manda nas entregas). Dinheiro da dica e da Kream é o mesmo bolso: gastar em um volta o passo 1 do outro.
- **Nunca duas entradas com o mesmo fim em Objetivos:** com o objetivo da Kream já no GPS (coleta, entrega ou volta), só aparece o cartão do objetivo principal (o cartão "Secondary mission" só aparece pendente, sem GPS, com Continue); com o objetivo de uma dica paga no GPS, só aparece o cartão "Hint mission", que leva o botão de rota. A barra do topo e o painel de rota já mostram o objetivo principal uma vez.
- **Depois da lembrança, a Kream deixa de ser missão (pedido do dono):** só vira missão/objetivo uma compra ligada a uma lembrança ainda não encontrada (`memoryLocked`, no `offer` de `need-money-tip.js`). Comprar o Ddujjonku termina a missão e limpa tudo (`clearKreamErrand`: objetivo principal e o lugar guardado, rota, chip, sinal de "recado" do botão de dica); um save que já tem a lembrança e ainda carrega o recado é limpo ao carregar. Depois disso, uma compra sem dinheiro mostra **só** a dica de trabalho (quanto falta, a entrega paga $10, o ponto mais próximo) com um "Got it": sem aceitar/GPS, sem missão secundária, sem objetivo. A missão concluída não recomeça. Link de teste: `?unlock=kream` (só em desenvolvimento).
- **Sair da missão (opcional, em qualquer passo):** "Leave mission" no cartão do objetivo principal (enquanto o objetivo é da Kream) e no cartão da missão secundária pendente. Limpa GPS, rota, chip, objetivo e o estado da missão (volta a "não iniciada", e pode recomeçar no balcão enquanto a lembrança estiver trancada). Um pacote já pego continua como entrega normal (o botão não cancela a entrega). A dica paga mantém o seu "Give up hint".
- **Validação (da 0188):** `tests/hints.test.js`, `tests/economy.test.js` (`PRICES.hint`, `debit`).

## Resultado
Memória 15 aberta pela compra do Ddujjonku na Kream, com cartão em três idiomas e animação. Testes `need-money-tip` (palavras e valor que falta; oferece a cada tentativa; aceitar e recusar respondem uma vez; afastar-se não define nada; o lugar é salvo e sobrevive a recarregar; com dinheiro compra e abre a lembrança; só Kream, só por falta de dinheiro e nunca com objetivo ou entrega) e `memories` (compra abre uma vez, a segunda não repete, álbum reabre, sem ponto na rua), `memory-lock`, `english-only` e o conjunto completo; build e `tools/check-pages-dist.mjs` com a chave. A luz do cartão no celular real e o FPS não foram medidos.

## Notas posteriores
*(append-only)*
