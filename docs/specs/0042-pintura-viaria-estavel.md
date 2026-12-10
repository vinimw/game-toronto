# 0042 · Pintura viária estável em movimento

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** render, performance
- **Depende de:** 0017, 0018, 0019, 0041
- **Afeta:** malhas de asfalto, marcas de faixa e travessias de Toronto
- **Specs lidas antes de começar:** 0017, 0018, 0019, 0041

## Contexto

As linhas da Bloor ficam serrilhadas nas transições de pista e parecem se mover conforme a câmera passa. A arte anterior calcula o deslocamento lateral com amostras inteiras e cria malhas independentes para asfalto e tinta.

## Decisão

Suavizar continuamente as mudanças de seção e usar bordas de faixa que se unem nas curvas. Recortar as marcas de pista sobre os próprios triângulos renderizados do asfalto, conservando valores de textura e uma separação fixa pequena. A geografia, a superfície viária e a câmera permanecem como referência.

## Alternativas consideradas

- Levantar toda a pintura até cobrir a diferença de triangulação. Pode deixar as marcas flutuando nas rampas.
- Desativar o teste de profundidade. Faria a pintura aparecer sobre carros, pessoas e sombras de objetos.

## Resultado

A mudança de seção usa uma transição contínua, e as fitas de tinta unem as bordas nas curvas. As linhas, travessias, barras de retenção, símbolos e áreas verdes agora seguem as faces do asfalto e são recortadas no limite da pista. A sinalização tátil continua na camada da calçada.

Na Bloor com High Park Avenue, o maior salto de direção medido entre amostras consecutivas da linha amarela caiu de cerca de 8° para 0,4°. O teste de projeção usa dois planos de inclinações diferentes em cada pista e confere a margem do canteiro e a altura sobre cada plano.

O Chrome percorreu aproximadamente 25,5 m a 1× em cada gravação de antes e depois, em desktop e touch emulado. O p95 permaneceu em 16,8 ms e não houve erros de console. Na amostra final, foram mais duas chamadas e 36.692 triângulos no desktop e mais uma chamada e 32.752 triângulos no mobile emulado. As gravações e métricas estão em `artifacts/reviews/toronto-road-paint/percurso/`. Não houve teste em celular físico.

`npm test` aprovou 294 testes JavaScript e 13 do importador. `npm run build` passou com o aviso de tamanho de chunk já registrado.

A reprodução do relato usava a porta 5191, que serve o checkout separado de Pages. Testamos as portas 5191 e 5173 com a mesma câmera e percurso na Bloor com High Park Avenue. A 5191 reproduziu o zigue-zague. A 5173 carregou o projetor de pintura e mostrou a linha contínua na aproximação da travessia. A branch local foi sincronizada com a correção de carregamento da spec 0040. Capturas e diagnóstico em `artifacts/reviews/toronto-road-paint/live-ports/`.
