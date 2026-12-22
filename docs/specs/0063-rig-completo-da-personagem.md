# 0063 · Rig completo da personagem aprovada

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem, assets, performance
- **Depende de:** 0014 (GLB aprovado e atlas), 0020–0039 (pose sentada, contato e ciclo de repouso)
- **Afeta:** esqueleto do avatar aprovado e ferramentas de revisão
- **Specs lidas antes de começar:** 0014, 0038, 0039

## Contexto

O avatar tem 36 ossos no GLB e sete clipes. Já articula coluna, braços, pulsos, pernas, tornozelos, pontas dos pés, cabelo e acessórios. Os dedos só têm o agrupamento interno usado na mão de apoio. O GLB não tem ossos ou morph targets faciais.

## Decisão

Acrescentar juntas individuais aos cinco dedos de cada mão e controles para mandíbula, lábios, bochechas, sobrancelhas, pálpebras e olhos. Calibrar posições e pesos na malha aprovada, em espaço de bind. Preservar os pesos da mão direita de apoio durante a pose sentada. Expor o rig para revisão de poses e autoria de animações futuras. Manter o GLB e os sete clipes originais como fonte.

## Alternativas consideradas

- Refazer a malha e pintar os pesos do corpo. Aumentaria a chance de regressão nas animações e nas proporções já aprovadas.
- Acrescentar ossos sem vincular pesos. Uma hierarquia assim não permitiria validar que os controles realmente deformam a malha.

## Limites do modelo

Íris, boca e pálpebras têm detalhes pintados no atlas. O rig pode mover a superfície existente. Um globo ocular separado, interior de boca, dentes e língua exigem modelagem adicional para closes ou fonemas amplos.

## Resultado

Foram acrescentados 30 ossos com peso para os dedos e 17 com peso para o rosto. Os 36 ossos originais continuam como base. O export de autoria preserva materiais, texturas e os sete clipes. No jogo, a versão de apoio da mão direita mantém os três auxiliares usados durante o sentar, para um total de 86 ossos.

Os testes usam a malha real para verificar soma de pesos, hierarquia dos dedos, deformação e retorno à pose neutra. O Chrome reimportou o GLB de autoria e gerou capturas de rosto e mãos. No jogo, os testes em desktop e touch emulado ativaram o rig, sentaram, levantaram e retomaram a caminhada, sem erro JavaScript. O build passou e os 310 testes automatizados passaram. O GLB original manteve o SHA registrado em `docs/art/approved-character.md`.

## Notas posteriores

- 2026-12-11 · A [spec 0049](0049-piscada-natural-da-personagem.md) usa um morph em torno das pálpebras para fechar os olhos com o atlas existente.
- 2026-12-11 · A [spec 0064](0064-novo-personagem-v3-tripo.md) propõe um segundo personagem (v3 do Tripo) que reaproveita esta camada; o personagem aprovado continua padrão.
- [0068](0068-chegada-segura-metro.md#movimento-do-cabelo) calibra a resposta das nove juntas de cabelo existentes durante a locomoção.

## Notas posteriores · 0103

A spec [0103](0103-mochila-da-personagem-feminina.md) acrescenta a mochila ao carregamento e ao tronco da mulher, preservando o GLB original e o avatar compartilhado entre seleção e jogo.
