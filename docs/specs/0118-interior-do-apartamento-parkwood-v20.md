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

## Alternativas consideradas
- Casa como região do manifesto (`high-park`, `toronto`) — descarregaria a cidade e a volta recarregaria Toronto a partir do portão do parque.
- Interior dentro da cena da cidade — a câmera, a colisão e a luz do prédio de nove andares atrapalhariam, e a cidade continuaria sendo desenhada.
- Digitalizar o vídeo (fotogrametria ou texturas dos quadros) — publicaria imagens de uma casa real.
- Cobrar pela comida feita em casa — o pedido só distingue pedir comida de cozinhar.

## Impactos e riscos
- Memória em celular fraco, com a cidade mantida; medir em aparelho real.
- Corredor e banheiro são estreitos: a câmera fica perto do personagem.
- O mapa e o minimapa ficam fechados dentro de casa; a rota marcada fora é mantida.

## Resultado
- Criados: `src/home/` (5 módulos), `tests/parkwood-home.test.js`, `tools/review/parkwood-home.mjs`.
- Alterados: os arquivos em **Afeta**, `src/memory-ui.js`, `src/styles.css` e os testes de Parkwood, Casa Loma e progressão.
- **Verificado**: 684 testes de `node --test tests/*.test.js` passam. `npm run check:importer` não terminou no tempo deste ambiente (nenhum arquivo Python mudou). Build normal e de Pages, com `check-pages-dist`. No navegador (Chromium, renderização por software): entrar pelo prédio, café, massa com camarão, tteokbokki, três memórias, sair e entrar três vezes seguidas sem crescer a contagem de geometrias; o mesmo fluxo em 390×780 com toque.
- **Medido**: 58 a 84 draw calls e cerca de 187 mil triângulos com o personagem dentro de casa, contra 481 e 1,4 milhão na calçada do prédio.
- **De fora**: FPS e memória em aparelho real não foram medidos. Portas de armário, geladeira e lavanderia não abrem; o espelho não reflete. Começar um jogo novo em casa e o conteúdo final das memórias ficam para a V21 (#56).

## Notas posteriores
*(append-only)*
