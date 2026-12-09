# Entrada norte do High Park

A prévia da entrada pela Bloor Street abre com `?park=expanded`. Use
`?park=expanded&entrance=legacy` para ver a arte anterior na mesma geografia.
Os eixos OSM e as amostras de elevação HRDEM permanecem a base do terreno.
Calçada, guias, vegetação e materiais são camadas de arte acima dessa base.

## Referências e decisões

| Observação nas referências | Representação |
| --- | --- |
| Pilares altos de pedra com arremates claros, muretas com pilares baixos, grades curvas e arco com ferragens ornamentadas | Modelo autoral em escala métrica, com perfis e ornamentos aproximados a partir das fotos |
| Lanterna pendente central e painel informativo lateral | Silhuetas e posição relativa recriadas. Escala e acabamento interpretados, conteúdo da placa simplificado |
| Travessia junto à entrada na foto municipal | Faixa ligada ao nó de travessia OSM no snapshot local. Marcação e integração com a calçada são aproximações visuais |
| Árvores maduras junto à entrada | Posições OSM quando disponíveis, complementadas com composição artística. Seleção de espécies, idade e distribuição do sub-bosque interpretadas |

Fonte da vista geral e da sinalização
[City of Toronto, High Park Movement Strategy, p. 12](https://www.toronto.ca/wp-content/uploads/2026/04/95bc-Presentation-1HPMS-Road-Redesign-Phase-2-Public-MeetingAODA033026.pdf#page=12).
Fonte do detalhe do arco e da lanterna
[High park gates.jpg, sookie, CC BY 2.0](https://commons.wikimedia.org/wiki/File:High_park_gates.jpg).

## Revisão

O relatório `north-entrance-comparison.html` reúne a foto licenciada e três
pares de imagens com enquadramento verificado. O vídeo `north-entrance-walk.webm`
registra caminhada em 1×. As capturas adicionais mostram a vista de dentro,
os materiais próximos, a borda da trilha e a vista aérea. Consulte os
números por captura e as estimativas de memória em `performance.json`.

O passe cobre a entrada e seu entorno imediato. O acervo inclui dois modelos
de sakura em dois níveis de detalhe para uso futuro em áreas documentadas.
As texturas e ferragens constituem uma aproximação estilizada. A validação em
telefone físico é necessária antes de estender esse nível de detalhe ao parque.

## Decoração da chegada (spec 0006)

Para aproximar o começo do parque de `docs/references/target-look.webp`, a
entrada ganhou mobiliário e vegetação baixa procedurais ao longo dos caminhos
OSM: bancos de ripas, postes de luz com bandeiras, lixeiras, uma placa
"High Park", cerca de madeira com tela, arbustos de folhas (parte com flores
brancas), pedras com musgo, tufos de grama e canteiros de flores. A posição
de cada peça é cenográfica e ilustrativa, não registra mobiliário real do
parque. As árvores e as sakuras permanecem como estavam.

O plano (`src/entrance-dressing-plan.js`) é determinístico e alimenta tanto a
cena quanto os obstáculos físicos. A geometria (`src/entrance-dressing.js`) é
mesclada em 4 chamadas de desenho e cerca de 13 mil triângulos. As texturas de
folhas, flores, tela e placa são desenhadas em canvas na montagem do setor.

### Ao longo do parque

O mesmo vocabulário se repete nos caminhos de pedestres de todo o recorte
(`src/park-dressing-plan.js`), em setores de 128 m que entram e saem com o
jogador. Postes só aparecem em caminhos pavimentados. A chegada, o zoológico, a
parada do Grenadier, o Maple Leaf Gardens, a margem do lago e Cherry Hill ficam
de fora porque têm arte própria, e nada se aproxima de uma sakura. Perto das
sakuras os arbustos florescem e as flores do chão puxam para o rosa.
