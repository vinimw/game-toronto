# 0105 · Superfície sobre o túnel do streetcar na St Clair

- **Status:** implementada
- **Data:** 2026-12-22
- **Área:** transporte, colisão
- **Depende de:** 0099
- **Afeta:** 0099
- **Specs lidas antes de começar:** 0099, 0101, 0102

## Contexto
Pedido do usuário, com vídeo: "precisa arrumar esse bug onde tem o subterrâneo". Ao correr pela St Clair Ave W junto à estação St Clair West, a personagem caía de repente dentro do túnel do streetcar e voltava à rua alguns metros depois.

## Decisão
`line.stand` (`src/streetcar-line.js`), que diz a altura dos pés dela, usava a altura dos trilhos também no trecho coberto do túnel, 64 m além de cada boca. Esse trecho passa debaixo da rua, que é livre para andar. Agora `stand` só conhece a rua, as plataformas e os canteiros. A rampa aberta continua fechada por muros, e os carros seguem usando a altura dos trilhos (`rampHeight`).

## Alternativas consideradas
- Bloquear a rua sobre o túnel: fecharia um cruzamento e uma calçada reais.
- Usar a altura dos trilhos só na rampa aberta: ela nunca entra ali, então seria uma regra sem uso e com o mesmo risco na borda.

## Impactos e riscos
Nenhum custo de desempenho. Nenhum outro subterrâneo do mapa baixa os pés dela: fora daqui a altura vem do terreno ou de algo acima dele (`standingSurface`).

## Resultado
Arquivos: `src/streetcar-line.js` e um teste em `tests/st-clair-streetcar.test.js` que percorre as duas bocas e os dois trechos cobertos.

## Notas posteriores
*(append-only)*
