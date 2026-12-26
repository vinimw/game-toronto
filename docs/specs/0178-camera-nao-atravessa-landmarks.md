# 0178 · A câmera não atravessa as paredes dos landmarks

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** render, mapa-dados, controles
- **Depende de:** 0043 (landmarks), 0109 (volumes de câmera das lojas)
- **Afeta:** câmera de terceira pessoa perto de landmarks (Coca-Cola Coliseum, BMO Field e demais prédios de `toronto-landmarks.json`)
- **Specs lidas antes de começar:** 0043, 0109

## Contexto
Na Manitoba Drive, diante do Coca-Cola Coliseum, a tela ficava toda azul-acinzentada, com barras pretas, e a personagem sumia: a câmera, que segue por trás, entrava no prédio e voltava (gravação do dono, 2026-12-26).

## Decisão
Os landmarks tinham obstáculo físico (corpo), mas só as lojas com fachada (spec 0109) tinham volume de câmera. Agora `landmarkCameraVolumes` cria volumes de câmera para todo landmark de prédio: o contorno (altura pelos andares, ou 9 m) e cada parte OSM com a sua altura. O braço da câmera passa a encurtar na parede. Terrenos, o arco do Princes' Gates, praças e os prédios do campus ficam de fora, como no obstáculo físico. Um volume em que a personagem já está dentro não segura a câmera (regra existente de `resolveCamera`), então interiores continuam funcionando.

## Alternativas consideradas
- Corrigir só o Coliseum — descartada: o defeito é geral aos landmarks.
- Fazer a parede opaca vista de dentro — descartada: não resolve a câmera dentro do volume nem o salto.

## Impactos e riscos
Mais volumes na lista de câmera (custo de filtro por varredura, só os próximos da câmera). Perto de alas baixas o braço pode encurtar um pouco mais; é o comportamento esperado de uma parede.

## Resultado
`src/toronto-landmarks.js` (`landmarkCameraVolumes`), `src/toronto-scene.js` e `tests/landmark-camera.test.js`. Verificado por teste unitário com os dados reais do Coliseum; falta o dono validar no jogo.

## Notas posteriores
*(append-only)*
