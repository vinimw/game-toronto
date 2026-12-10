# 0020 · Sentar no chão

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, controles, ui
- **Depende de:** 0001, 0007, 0009 e 0014
- **Afeta:** pose da personagem, botão de ação da personagem e coordenação com IK de locomoção
- **Specs consultadas:** 0001, 0007, 0009 e 0014

## Contexto
Adicionar um botão para a personagem sentar no chão, em branch criada a partir da main.

## Decisão
Aplicar uma pose com transições sobre o esqueleto aprovado, baixando o quadril e apoiando os pés na superfície amostrada pelo jogo. O mesmo botão levanta a personagem. Uma tentativa de movimentação também inicia a subida e o deslocamento pode começar quando ela estiver em pé. O estado é reiniciado na troca de cena ou ao perder o foco.

## Alternativas consideradas
- Editar o GLB para inserir um clipe. Isso alteraria o asset aprovado e exigiria outra rodada de produção da personagem.
- Baixar toda a malha sem articular as pernas. Isso faria a personagem atravessar o chão.

## Impactos e riscos
O IK de locomoção cede enquanto o gesto está ativo. A posição geográfica, câmera, colisões, memórias e mapas permanecem sob os sistemas existentes. Em caso de falha do GLB, o botão fica desativado.

## Resultado
O botão alterna entre **Sentar** e **Levantar**. A descida dura 1,2 s e a subida 0,9 s. O quadril é baixado e os pés usam IK para se ajustar à superfície. O aceno de ocioso fica suspenso enquanto a personagem está sentada. O asset aprovado foi preservado.

A posição da personagem se manteve durante a animação no Chromium. A validação incluiu Toronto, uma trilha inclinada em High Park, acionamento do botão em desktop e touch emulado e retomada da caminhada por teclado e joystick. Os testes unitários cobrem a transição, o apoio dos pés e a restauração da pose. Nenhum celular físico foi testado.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0021](0021-apoio-da-mao-ao-sentar.md) refina a pose com apoio da mão direita durante a descida e o início da subida.

- 2026-12-10 · A [spec 0038](0038-ciclo-ocioso-acenar-sentar-levantar.md) transfere sentar e levantar do botão para o ciclo ocioso.
