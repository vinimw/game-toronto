# 0148 · Casa primeiro: a cidade só é construída na primeira saída

- **Status:** implementada (validação do dono no iPhone pendente)
- **Data:** 2026-12-25
- **Área:** performance, render, ui
- **Depende de:** 0123 (o jogo começa em casa), 0118 (interior), 0126 (retomar o lugar), 0080 (links `?spawn=`)
- **Afeta:** 0123, 0118, 0126; `src/scene-manager.js`, `src/main.js`
- **Specs lidas antes de começar:** 0118, 0123, 0126, 0129

## Contexto
No iPhone o jogo quebrava logo depois de escolher o personagem, no meio do carregamento. O jogo começa em casa (0123), mas antes de abrir o apartamento construía a cena inteira de Toronto (terreno, prédios, texturas) só para deixá-la escondida atrás da casa. Esse pico de memória é a causa mais provável do travamento no celular (a causa exata não foi medida no aparelho). O dono também pediu que a casa seja uma entrada rápida e a cidade tenha seu próprio loading na primeira saída.

## Decisão
Quando a região abre "atrás" do interior (`behind`), o `SceneManager` guarda só os dados da cidade (`manager.deferred`) e **não constrói a cena**. O apartamento abre sozinho. Na primeira saída, `leaveInterior` constrói a cidade (`materialize`), prepara os arredores e aquece a GPU sob o loading normal, com a barra de progresso. Se o apartamento falhar ao abrir, a cidade é construída na hora para ela não ficar sem cena.

Links que nomeiam um lugar (`?spawn=`, `?city=`, `?at=`) e o lugar salvo fora de casa não passam por esse caminho: continuam abrindo direto na cidade.

## Alternativas consideradas
- Reduzir texturas/qualidade só no iOS — trata o sintoma, não tira a cidade inteira da memória enquanto ela está em casa.
- Também adiar o download dos dados do mapa — o contrato de entrada da casa (`homeEntry`) precisa dos landmarks; fica para depois, se a medição no aparelho pedir.

## Impactos e riscos
- A primeira saída de casa ganha um loading real (antes era rápido). É o pretendido.
- Em casa, `world.city`/jobs já ficavam vazios (a cena da casa ativa limpa tudo); nada novo depende da cidade construída.
- Os dados do mapa ainda são lidos antes da casa; o pico de GPU/geometria sai.
- Memória medida no iPhone: pendente do teste do dono (PRs 152 e 153 aumentam a cidade).

## Resultado
`src/scene-manager.js` (`deferred`, `materialize`, `enterInterior`/`leaveInterior`), `src/main.js` (`startGame` lê a entrada da casa nos dados adiados). Testes: novo caso em `tests/scenes.test.js` e `tests/preload.test.js` atualizado; suíte e build passam.

## Notas posteriores
*(append-only)*
