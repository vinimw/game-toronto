# Broadway Avenue · Referência do conjunto escolar e religioso

Spec: [0100](../specs/0100-broadway-escola-campo-igreja.md). Coordenada do pedido: 5419 E, 6398 N.

## Identidade e fontes

- North Toronto Collegiate Institute, 17 Broadway Avenue, escola atual concluída em 2010: [CS&P Architects](https://www.csparch.com/project/north-toronto-collegiate-institute-ntci/) e [implantação oficial TDSB](https://www.tdsb.on.ca/SchoolAccessibilityProfile/5540.pdf).
- Campo e pista: mesma referência TDSB, foto externa do arquiteto e [foto em domínio público de Oreo Priest](https://commons.wikimedia.org/wiki/File:New_North_Toronto_Collegiate_Institute_with_field.JPG).
- St. Monica's Catholic Church, 44 Broadway Avenue: [página da paróquia](https://stmonicasto.archtoronto.org/en/our-community/our-parish/), fotografia oficial da fachada `20210604_174113.jpg`. Representado o edifício existente de 1959. A proposta de substituição aparece como futura na própria página e não foi incorporada ao jogo.
- Geografia: arquivo OSM `tools/data/toronto-midtown.osm-source.json.gz`, contornos 167925705 (escola), 141532976 (campo), 43804453 (igreja). Escola marcada `source=very approximate` na origem; o contorno não equivale a levantamento cadastral.

## Confirmado vs. estimado

| Elemento | Confirmado | Estimativa visual autoral |
| --- | --- | --- |
| Escola | Implantação OSM; quatro pisos; prédio atual de 2010; fachada cinza, vidro e painéis verdes | Piso a 3,45 m; alturas e ritmo de caixilharia, brises, marquise e placa |
| Campo | Retângulo OSM de aproximadamente 99,18 × 51,30 m; `canadian_football`; relva artificial | Marcações adaptadas ao contorno, end zones de 7 m; posição/dimensões dos postes; letras |
| Pista | Pista oval na planta e nas fotos; superfície escura na referência do arquiteto | Seis raias de 1 m, raio interno de 30 m e retas de 70 m; cerca e aberturas |
| Igreja | Contorno OSM; fachada clara; telhado de duas águas, janela triangular alta, cruz e letreiro na foto oficial | Beiral a 5,2 m; cumeeira a 13,7 m; proporções de caixilhos, marquise e painéis de pedra |

## Apoio e passagem

Campo, pista, letras e linhas acompanham o mesmo relevo usado no jogo. Portões norte/sul ficam abertos; cerca tem colisão. Os sólidos da escola e igreja seguem a planta importada. A projeção frontal da igreja recebe colisão adicional. Árvores ficam fora do campo e da pista, mantendo as árvores de rua. Não muda o greide da Broadway ou os prédios vizinhos.

## Revisão

Capturas locais ficam em `artifacts/reviews/broadway-campus/` (ignoradas pelo Git). Vistas desktop e móvel comparadas com as referências de implantação, materiais e silhueta acima. O pacote global de High Park (pares 46/47 e 54/55) não foi usado como referência desta área: não houve mudança em suas árvores, arquitetura ou iluminação. Não foram medidas taxas de FPS em celular físico. Sem acesso ao interior dos edifícios, animações esportivas ou expansão do mapa.
