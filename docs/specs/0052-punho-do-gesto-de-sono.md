# 0052 · Punho do gesto de sono

- **Status:** implementada
- **Área:** personagem
- **Depende de:** 0063, 0048 e 0051
- **Afeta:** pose da mão direita junto ao olho
- **Specs lidas antes de começar:** 0051

## Decisão

Alinhar os nós dos dedos à diagonal da referência e dobrar as falanges para dentro da palma. A referência mostra o polegar recolhido junto ao indicador e o punho apoiado visualmente ao lado do olho.

## Alternativa

Girar somente o pulso deixaria a abertura entre os dedos e o polegar visível.

## Resultado

O pulso foi elevado ao nível do olho. Foram revisadas as três articulações do polegar, a flexão dos quatro dedos e a orientação da mão. O teste com o GLB verifica a flexão de todas as falanges iniciais e centrais e a posição do indicador em relação ao rosto. As capturas sucessivas no navegador permitiram comparar o punho baixo, a rotação mais pronunciada e a pose final. A união da manga ao tronco continua visível com o braço elevado.

## Notas posteriores

- [0053 · Contato da mão no rosto](0053-contato-da-mao-no-rosto.md). Ajusta a profundidade do punho e verifica a folga no GLB.
