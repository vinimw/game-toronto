# 0118 · Interior do apartamento em 6 Parkwood Ave (V20)

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** render, ui, memórias, controles, performance
- **Depende de:** 0081 (prédio e contrato de entrada), 0083 (`?spawn=`), 0106 (economia, efeitos, eventos)
- **Afeta:** 0081, 0085, 0106; `src/scene-manager.js`, `src/main.js`, `src/economy.js`, `src/memories.js`, `src/parkwood.js`, `src/spawn-link.js`, `src/interaction-descriptors.js`
- **Specs lidas antes de começar:** 0004, 0081, 0083, 0085, 0106, 0107

## Contexto
O dono pediu a casa de 6 Parkwood Ave: uma ação no endereço do prédio carrega o apartamento, que deve ser igual ao vídeo que ele gravou; café na cafeteira, comida no fogão, Uber Eats na mesa, memórias na banheira, na cama e na varanda, e a porta como saída (issue #55; parte da #56).

## Decisão
- **Referência privada.** O vídeo serviu só para ler a planta, os móveis e as cores. Nenhum quadro, foto, documento, número de unidade ou acesso entra no repositório. Quadros das paredes são desenhos originais; embalagens e sacolas não têm marca. As medidas são estimadas a olho.
- **Planta como dado** (`src/home/home-layout.js`): paredes, móveis, pontos de ação, memórias, colisão e paredes da câmera saem dos mesmos números. Tudo é desenhado 1,2× maior, porque os personagens têm de 1,9 a 2 m, e o raio de colisão dentro de casa é de 0,28 m.
- **Arte procedural** (`home-art.js`, `home-textures.js`): texturas em canvas e geometria unida por material, sem arquivo novo em `public/`, em um chunk carregado ao abrir a porta (46 kB, 18 kB gzip). Paredes têm uma face só, voltada para o cômodo: quando a câmera precisa subir, ela vê o cômodo por cima. Lustre e roupão somem enquanto estão entre a câmera e o personagem.
- **A cidade fica em memória, sem render nem streaming**, enquanto ela está em casa (`SceneManager.enterInterior`/`leaveInterior`). Sair volta à calçada sem recarregar Toronto, que sempre começa no portão do High Park. É um desvio da #55, que pedia para não manter a cidade carregada: o custo é a memória, não o desenho.
- **Ações** (`home-actions.js`): café e os três pratos são grátis e dão os efeitos de bebida e refeição que já existem; Uber Eats custa $10, cobrado na chegada. Sair antes cancela sem cobrar. Cada ação emite `interaction` com `home:coffee-machine`, `home:stove` ou `home:uber-eats`, para futuros desbloqueios.
- **Memórias provisórias**: `home-bathtub`, `home-bed` e `home-balcony` têm texto fictício e `demo:true`. Para trocar, basta editar `src/memories.js`. O cartão de missão continua contando só a memória do parque; o álbum conta todas.
- **Link de teste**: `?spawn=home` (ou `?spawn=parkwood-6:home`) começa dentro do apartamento.

- **Revisão 1 (2026-12-23, pedidos do dono: mais espaço para andar; banheiro comprido).** A planta lida do vídeo continua como dado, e `spreadPoint` alarga só o piso livre: 1,45 m a mais na largura e de 0,25 a 0,6 m em cada trecho do comprimento (antes da escala). Móveis não esticam: cada conjunto anda inteiro com o seu lugar (`moveOf`), na arte e na colisão. O corredor passa de 1,4 para 1,9 m e a passagem do sofá, de 0,8 para 1,4 m. O banheiro foi refeito: segue para oeste a partir da porta, com pia e vaso na parede da esquerda e a banheira atravessada no fundo. Antes estava girado, com a banheira ao lado da porta. A proporção exata do vídeo cede ao espaço para andar.

- **Revisão 2 (2026-12-23, pedido do dono: ainda mais espaço).** Mesma disposição, com cerca do dobro de folga: 2,6 m a mais na largura e de 0,5 a 1,6 m no comprimento de cada cômodo (antes da escala). O corredor vai a cerca de 2,2 m e o banheiro ganha 0,65 m de largura. Só armários altos, banheira, prateleira, tapete e esquadrias acompanham as paredes; os outros móveis mantêm o tamanho. A câmera pode afastar um pouco mais (até 5 m).

- **Revisão 3 (2026-12-23, pedidos do dono: TV estranha, árvores reais, paisagem de noite com lua).**
  - As duas TVs são painéis finos em braço de parede, como no vídeo. O bloco grosso vinha do alargamento da planta: a TV não cabia na área do seu conjunto e esticava com o piso.
  - Em casa é sempre noite, só na vista da janela e da varanda. A cidade mantém a sua hora. A vista (`home-view.js`) é ilustrativa: a posição da lua, as casas e as luzes ao longe são inventadas.
  - As árvores são as mesmas das ruas (`toronto-tree-pack.glb`, spec 0017, já público e creditado), instanciadas. Se o arquivo não carregar, a casa abre sem elas.
  - Céu, lua e halo são desenhados em canvas. A luz de dentro fica quente, com seis luzes pontuais, e a varanda recebe luz fria.
  - Na varanda a câmera chega perto e fica mais nivelada; antes o topo da janela escondia o céu.
- **Revisão 4 (2026-12-23, pedido do dono: o bônus só depois de consumir).** Substitui a parte de **Ações** em que o efeito vinha ao terminar o preparo.
  - O prato pronto fica na mesa e o café, ao lado da máquina, com brilho e estrelas. O efeito começa ao comer ou beber.
  - O Uber Eats é cobrado quando chega e fica na porta. Do pedido até ele ser pego, a porta não serve de saída. Ao pegar, a comida vai para a mesa. Cada passo tem um aviso.
  - Uma refeição por vez: com comida na mesa ou pedido na porta, não dá para cozinhar nem pedir. Um café por vez.
  - O que está esperando fica salvo em `progress.home` e sobrevive a recarregar a página. Recarregar nos 6 segundos antes da chegada cancela o pedido, sem cobrança.
  - A economia ganhou a política `serve` (paga agora, consome depois); `prepare` aplica o efeito.

- **Revisão 5 (2026-12-23, pedidos do dono: frestas nas paredes, andar devagar em casa, $10 no Config).**
  - As paredes têm uma face só e terminavam antes dos batentes, das quinas e dos degraus do forro. Agora se sobrepõem, e a porta do banheiro ganhou espessura. `tools/review/parkwood-home-leaks.mjs` pinta o lado de fora de magenta e procura frestas a partir de cada ponto onde dá para andar, em duas alturas.
  - Em casa a velocidade é sempre a de caminhada (3 u/s): sem corrida, sem bônus e sem o multiplicador de teste. O botão de correr e o painel de velocidade somem.
  - O tempo dos bônus pausa em casa e continua na cidade (`holdEffects`), senão comer em casa gastaria o bônus à toa. A pausa vale também para bônus comprados fora.
  - Config ganhou **Add $10**: soma $10 por clique, sem limite, pelo mesmo `credit` da economia.

## Alternativas consideradas
- Escurecer a cidade inteira — o pedido é sobre a vista da casa, e mudaria todas as outras regiões.
- Guardar o prato na mochila — o dono pediu que ele fique na mesa.
- Aumentar a escala da casa inteira — os móveis ficariam gigantes perto dos personagens.
- Diminuir só a colisão — ela atravessaria os móveis e a câmera continuaria apertada.
- Casa como região do manifesto (`high-park`, `toronto`) — descarregaria a cidade e a volta recarregaria Toronto a partir do portão do parque.
- Interior dentro da cena da cidade — a câmera, a colisão e a luz do prédio de nove andares atrapalhariam, e a cidade continuaria sendo desenhada.
- Digitalizar o vídeo (fotogrametria ou texturas dos quadros) — publicaria imagens de uma casa real.
- Cobrar pela comida feita em casa — o pedido só distingue pedir comida de cozinhar.

## Impactos e riscos
- Memória em celular fraco, com a cidade mantida; medir em aparelho real.
- Encostada em uma parede, a câmera ainda fica perto do personagem.
- O mapa e o minimapa ficam fechados dentro de casa; a rota marcada fora é mantida.

## Resultado
- Criados: `src/home/` (6 módulos), `tests/parkwood-home.test.js`, `tools/review/parkwood-home.mjs`.
- Alterados: os arquivos em **Afeta**, `src/memory-ui.js`, `src/styles.css` e os testes de Parkwood, Casa Loma e progressão.
- **Verificado**: 695 testes de `node --test tests/*.test.js` passam. `npm run check:importer` não terminou no tempo deste ambiente (nenhum arquivo Python mudou). Build normal e de Pages, com `check-pages-dist`. No navegador (Chromium, renderização por software): entrar pelo prédio, café, massa com camarão, tteokbokki, três memórias, sair e entrar três vezes seguidas sem crescer a contagem de geometrias; o mesmo fluxo em 390×780 com toque.
- **Medido**: 58 a 84 draw calls e cerca de 187 mil triângulos com o personagem dentro de casa, contra 481 e 1,4 milhão na calçada do prédio.
- **Revisões 3 e 4**: no Chromium com renderização por software, em 960×600 e 390×780 com toque: café, massa e tteokbokki até o consumo, com a página recarregada enquanto o pedido estava na porta. Entrar e sair quatro vezes não aumenta geometrias nem texturas. A casa sem o personagem usa 74 draw calls e 124 mil triângulos.
- **Revisão 5**: a busca de frestas caiu de 900 de 1.206 pontos de vista para 0 de 1.196 (sobram até 2 pixels soltos em algumas arestas). Corrida, bônus pausado e Config conferidos no Chromium, em computador e em 390×780.
- **No Mac do dono** (M4 Pro, antes da revisão 1): 60 FPS dentro e fora de casa; entrar leva 0,7 s e sair, 0,6 s.
- **De fora**: FPS e memória em celular real não foram medidos. Portas de armário, geladeira e lavanderia não abrem; o espelho não reflete. Começar um jogo novo em casa e o conteúdo final das memórias ficam para a V21 (#56).

## Notas posteriores
*(append-only)*
- 2026-12-23: [0120](0120-sons-da-casa.md) acrescenta sons às ações da casa e aos passos.
- [0123](0123-postcard-da-memoria-da-cama.md): a memória da cama deixa de ser provisória e vira um postcard; `?spawn=home-bed`.
- [0126](0126-salvar-e-continuar-em-outro-aparelho.md): quem parou no apartamento volta a ele.
- 0129: o console da entrada ganhou um celular (ponto de uso `phone`) que oferece a viagem de despedida ao aeroporto.
