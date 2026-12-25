# 0145 · Passos naturais na rua e na grama

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-25
- **Área:** personagem, assets
- **Depende de:** 0121 (sons da rua, superfície sob os pés), 0120 (relógio dos passos)
- **Afeta:** 0121; `src/street-sounds.js`, `public/assets/audio/street-steps.wav`, `tools/art/build_street_steps.mjs`, `tools/art/build_street_birds.mjs`, `tests/street-sounds.test.js`, `docs/art/asset-licenses.md`
- **Specs lidas antes de começar:** 0120, 0121

## Contexto
O dono disse que os passos em Toronto parecem pisar em algo oco. Pediu passos de rua, mais naturais, e uma pisada suave na grama.

## Decisão
- **Causa**: os passos da rua vinham de uma gravação num corredor. Cerca de 95% da energia ficava entre 300 e 1200 Hz, a faixa do "toc" oco, e quase nada acima disso. Na grama, a maior parte ficava abaixo de 300 Hz: um baque, sem o som das folhas.
- **Rua**: cada passo junta duas gravações secas, sem sala: o peso do pé (concreto, com a faixa oca reduzida) e o atrito da sola no chão (areia). Ao andar, a ponta do pé vem logo depois do calcanhar. A corrida tem mais peso e atrito.
- **Grama**: farfalhar de folhas, com entrada suave e pouco peso. É o passo mais baixo de todos.
- Seis variações para andar, seis para correr e seis para a grama, todas em um arquivo. A rua não usa mais a gravação da varanda; os sons da casa não mudam.
- `build_street_sounds.mjs` ficou só com os pássaros e passou a se chamar `build_street_birds.mjs`.

## Alternativas consideradas
- Só equalizar a gravação antiga: ela não tem agudos para recuperar.
- Passos de grama e cascalho do Minetest: soam bem, mas a licença é CC BY-SA, e o projeto prefere CC0.
- Uma gravação única de asfalto ao ar livre: não achamos uma CC0 com origem verificável nas fontes acessíveis.

## Impactos e riscos
- O arquivo de passos passa de 97 KB para cerca de 190 KB, ainda baixado depois do carregamento.

## Resultado
- **Verificado**: testes de unidade (18 ok); medição do espectro (rua: menos de 40% entre 300 e 1200 Hz, antes 95%; grama: mais de 50% acima de 1,2 kHz e pouco abaixo de 300 Hz); no jogo, com a mulher na calçada e o homem na grama, andando e correndo, os passos tocam o banco certo, sem erros no console
- **De fora**: os sons foram conferidos por medição, não de ouvido. A avaliação é do dono.

## Notas posteriores
*(append-only)*
