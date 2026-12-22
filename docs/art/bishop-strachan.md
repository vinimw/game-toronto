# Bishop Strachan School · Referência da escola e da praça de entrada

Spec: [0104](../specs/0104-bishop-strachan-school.md). Coordenada do pedido: Lonsdale Road, 4476 E, 4131 N.

## Identidade e fontes

- Bishop Strachan School, 298 Lonsdale Road, Toronto: escola de pedra gótica, calcário de Credit Valley, arquiteto Henry Sproatt, aberta em 1915. Fonte: [Wikipedia](https://en.wikipedia.org/wiki/The_Bishop_Strachan_School).
- Fotos da escola, campo e praça vistas em resultados de busca (Flickr, ACO Toronto, ourkids.net, The Canadian Encyclopedia e experienceboarding.ca). Foram **só observadas**: nada foi copiado, nenhuma imagem entra no repositório nem no jogo. Sem URL registrada aqui.
- Geografia: OSM. A escola é o multipolígono (relação 312479), com as tags na relação. O contorno usado é a way 43886053. Demais ids na spec 0104.
- OSM: 3 pavimentos, pedra cinza.

## Confirmado vs. estimado

| Elemento | Confirmado | Estimativa visual autoral |
| --- | --- | --- |
| Escola | Credit Valley limestone, gótico, Henry Sproatt, 1915; OSM: 3 pavimentos, pedra cinza | Alturas (corpo 10,2 m; torre 17,6 m; ala norte 13 m); ritmo das janelas; quais alas têm telhado inclinado; posição da capela |
| Torre e entrada | Torre quadrada com torreta e ameias; porta em arco; telhados de cobre verde (fotos) | Proporções da torreta, dimensões da porta e das molduras |
| Praça de entrada | Alça pavimentada; pilares de portão; degraus para o gramado; bandeira na torre (fotos) | Posições de bancos, vasos, postes, portões e do muro com o nome; piso de blocos |
| Campo | Campo com círculo no centro; quadras azuis (fotos) | Traçado das marcações; letras BSS no círculo; postes |
| Ala de vidro | Ala esportiva com fachada de vidro (fotos) | Forma, ritmo dos caixilhos e tamanho |
| Interior | Não acessível | Nada representado; pátios internos fechados |

## Modelagem

- Modelo autoral, gerado por `tools/landmarks/bishop-strachan.mjs` (near e far). Geometria original, sem textura fotográfica e sem modelo de terceiros.
- Paleta: pedra cinza, molduras claras, cobre verde e quadras azuis.
- Near ~68 mil triângulos (3,0 MB); far ~7,4 mil triângulos (0,4 MB); carregado a 350 m.

## Revisão

Validação visual pelo dono pendente (ver spec 0104). FPS em celular físico não medido.
