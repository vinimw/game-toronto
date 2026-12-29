# 0167 · Introdução do jogo, parte 01

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui, personagem
- **Depende de:** 0065 (tela de seleção e seu palco 3D), 0126 (jornada antes da seleção), 0148 (casa primeiro, cidade só na primeira saída)
- **Afeta:** 0065 (`selection-screen.js` ganha a camada da intro), `src/boot.js`
- **Specs lidas antes de começar:** 0065, 0072, 0126, 0148

## Contexto
O dono quer uma introdução em que os personagens (os desenhados das imagens dele) falem com o jogador e apresentem o jogo, com uma animação simples que se repete. A parte 01 (três telas, textos em `assets/intro/01/intro.json`, imagens só como exemplo) termina na escolha do personagem. Virão outras partes.

## Decisão
- A primeira versão usava os personagens 3D da seleção; o dono pediu fidelidade às imagens. Agora cada tela é refeita a partir delas: os personagens desenhados são recortados das imagens (`rembg`, modelos isnet-anime e birefnet-lite, com limpeza manual do que era do painel) e salvos em `public/assets/intro/*.webp`; o texto pintado em português some porque só os recortes são usados, e o texto do JSON entra em HTML. Painéis, marca-texto, contador, pontos, botões, polaroides (foto recortada e endireitada) e o logotipo são refeitos em HTML/CSS na posição das imagens (caixa de 1672x941 escalada à tela). O fundo é o mesmo da seleção (`assets/selection/background-*.webp`).
- Animação em loop, simples, em cima dos recortes: respiração, piscada (um remendo da própria pele do desenho, copiado de perto do olho, mais os cílios fechados) e marcas douradas que pulsam; a foto flutua e a seta do botão balança. O movimento do braço foi tentado e removido (quebrava o desenho). Parallax animado nas telas de apresentação: fundo, logo, cartão, personagem, foto e marcas em profundidades diferentes, em deriva lenta e contínua (não segue o mouse). Os desenhos são cortados retos embaixo, então só descem em relação ao cartão ou à barra que esconde essa borda (conferido nos extremos do ciclo). `prefers-reduced-motion` desliga tudo.
- Os passos 1 e 2 são telas de apresentação. No passo 3 a camada da intro fica transparente: só o balão com a personagem desenhada falando (texto do JSON) e o botão Back ficam por cima, e a escolha é a tela de seleção 3D que o jogo já tinha (personagens, anéis, nomes, Start Journey, teclas A/D e Enter). Os modelos 3D só são desenhados a partir desse passo.
- Aparece para quem ainda não tem personagem salvo, ou com `?intro=1`. Quem já escolheu entra direto; `?select=1` vai direto à escolha 3D antiga.
- Em retrato (celular) as mesmas peças são empilhadas em coluna; os detalhes decorativos (polaroide, carimbo, silhueta) ficam só no desktop.
- Partes: `src/intro/intro-parts.js` junta módulos `part-NN.js`; `introSteps()` numera os passos e o último é sempre a escolha. `character` (`both`, `male`, `female`) escolhe a cena: ambos = dupla (imagem 1), `male` = ele sozinho (imagem 2). Falta arte para um passo `female` fora do último: hoje cai na cena da dupla. Para uma cena nova com ela sozinha, o necessário é a imagem dela sem texto (ver a PR).
- Textos em inglês; não são pessoais, então não são selados.

## Alternativas consideradas
- Personagens 3D com cartão (primeira versão): descartada, o dono quer o desenho das imagens nos passos 1 e 2.
- Personagens desenhados de corpo inteiro na escolha (segunda versão): trocados pela seleção 3D, a pedido do dono (mistura das duas).
- Usar as imagens inteiras como fundo: têm o texto em português pintado.
- Piscar com formas de cor chapada: ficava um disco liso; o remendo de pele copiado do próprio desenho segue o sombreado.

## Impactos e riscos
- Mobile/memória: nenhum recurso novo; o carregamento dos personagens é o da seleção.
- `selection-screen.js` só ganha o parâmetro `intro` (cobre a tela e pausa o desenho 3D); a seleção sem intro não muda.
- Novos arquivos em `public/assets/intro/` (~250 KB) aprovados em `tools/check-pages-dist.mjs`.
- PR 161 (HUD) pode tocar em `styles.css`; esta PR só mexe em `selection.css`.

## Resultado
Arquivos: `src/intro/*`, `public/assets/intro/*`, `src/characters/selection-screen.js`, `src/selection.css`, `src/boot.js`, `tools/check-pages-dist.mjs`, `tests/intro.test.js`. Verificado no Chromium comparando cada tela com a imagem do dono (1672×941) e no celular (390×780); `node --test tests/*.test.js` passa.

## Notas posteriores
*(append-only)*

- 2026-12-27: o balão do passo 03/03 ganhou mais respiro embaixo (spec 0190).

- 0241: [Pré-carregamento da apresentação e som](0241-precarregar-apresentacao-e-som.md) substitui o adiamento de todo render 3D até o último passo por um aquecimento único em tempo ocioso; antecipa decode das imagens e usa o som de dicas por tela.
