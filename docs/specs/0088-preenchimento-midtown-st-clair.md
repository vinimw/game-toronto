# 0088 · Preenchimento do mapa entre Midtown (Yonge & Eglinton) e St Clair West / Forest Hill

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, ui, performance
- **Depende de:** 0077 (Midtown, `MIDTOWN_BOXES`), 0080, 0081, 0083 (importação por arquivo extra, mesclada por baixo), 0085 (bridges de terra, `LAND_SPANS`), 0087 (caixa da St Clair leste)
- **Afeta:** `tools/fetch_toronto_midtown_fill.py` (novo), `tools/data/toronto-midtown-fill*.gz` (novos), `tools/import_toronto_city.py`, `tools/toronto_corridor.py` (`FILL_AXES`, `FILL_BOX`, `classify_sectors`, `midtown_crossings`), `src/toronto-ground.js` (`LAND_SPANS`), `public/data/toronto-city.osm.json`, `toronto-overview.json`, `toronto-skyline.json`, `public/data/toronto-context/*`
- **Specs lidas antes de começar:** INDEX, 0077, 0083, 0085, 0087

## Contexto
No minimapa havia dois blocos jogáveis separados: St Clair West / Casa Loma / Forest Hill ao sul e Yonge & Eglinton ao norte, com um vazio no meio. O dono pediu ampliar o mapa nessa parte, com ruas, casas e tudo conforme o mapa real, para virar uma região contínua.

## Decisão
- **Dados reais:** novo arquivo de OSM (`fetch_toronto_midtown_fill.py`, caixa 43.6905–43.7035 N, −79.4215 a −79.3895 W: de Bathurst St a Mount Pleasant Rd, de Heath St a Eglinton) e árvores de rua da cidade (alas 8, 12 e 15). O importador o mescla *por baixo* de todos os arquivos antigos e só acrescenta o que está fora das caixas antigas (`fill_keep`), como a Forest Hill (0085) e a St Clair (0087): os setores aprovados não mudam de ids nem de geometria (só ganham o que faltava nas bordas).
- **Setores jogáveis:** `FILL_AXES` (lista própria, avaliada para toda via, sem mexer no `AXES`) põe como eixos Spadina Rd, Russell Hill Rd, Warren Rd, Avenue Rd, Oriole Pkwy, Yonge St (St Clair a Davisville), Chaplin Cres, Forest Hill Rd, Old Forest Hill Rd, Kilbarry Rd, Lonsdale Rd, Heath St, Eglinton Ave W (a oeste), Davisville Ave e Merton St. Resultado: 579 setores com arquivo de corredor (eram 474), 268 só de cenário (eram 302).
- **Regra antiga removida:** `classify_sectors` mantinha como cenário a "fileira parcial além do recorte Davisville" (colunas 25–29, linhas −24 a −22), que é justamente a Yonge entre St Clair e Davisville. Sem a regra, ela joga como o resto.
- **Piso e travessias:** `FILL_BOX` entra em `MIDTOWN_BOXES` (pisos de estacionamento, praças e terrenos de obra do estilo Midtown), antes da caixa da 0087, que continua a última. As travessias novas numeram a parte (−88000), só fora das caixas antigas, para não deslocar ids aprovados.
- **Pontes de ravina:** Imperial St, Lola Rd, Hillsdale Ave W e Chaplin Cres sobre o corte do Kay Gardiner Beltline, e Eglinton Ave W sobre a ravina de Allen Rd, ganham deque em `LAND_SPANS` (o HRDEM é o chão 3 a 6 m abaixo da pista).

## Alternativas consideradas
- Ampliar só o `AXES` existente: descartado; o primeiro nome que casa vence e Spadina Rd, Yonge e Eglinton já têm entrada com faixa limitada, então mexeríamos em linhas de outra thread.
- Um recorte menor só ao longo da Yonge: descartado; o pedido é uma região contínua, com bairros inteiros (Forest Hill, Lawrence Park Sul).
- Importar a Bathurst St (ponte sobre os trilhos, 17 m de queda): fora; fica no limite oeste, como cenário.

## Impactos e riscos
- Tamanho: `public/data/toronto-context` passa de ~23 MB para ~25 MB (+71 arquivos); o carregamento é por setor, então o custo em jogo é o mesmo.
- Prédios e casas vêm do OSM (alturas de `building:levels`/`height`, sem a massa 3D da V4 aqui); fachadas são as genéricas.
- Sem inventário de calçadas da cidade nessa área: valem as tags `sidewalk` do OSM e as calçadas mapeadas.
- Não toca nas lojas da Forest Hill Village, na praça nem nos semáforos da St Clair com a Spadina (outra thread).

## Validação
`npm test` (507 testes de JS e 14 do importador); capturas no jogo em Oriole Pkwy & Chaplin Cres, na Chaplin Cres sobre o Beltline e na Yonge. Links de teste:
`?spawn=4976,-5068,0` (Oriole Pkwy & Chaplin Cres), `?spawn=4746,-5167,0` (Avenue Rd & Chaplin Cres), `?spawn=3865,-5195,0` (Spadina Rd & Old Forest Hill Rd), `?spawn=4093,-5348,0` (Russell Hill Rd & Forest Hill Rd), `?spawn=5415,-5088,1.2` (Chaplin Cres sobre o Beltline), `?spawn=4990,-4275,0` (Avenue Rd & Lonsdale Rd), `?spawn=3699,-5568,0` (Eglinton Ave W & Spadina Rd).

## Resultado
Região contínua entre os dois blocos, jogável de Bathurst St a Mount Pleasant Rd e de Heath St a Eglinton Ave. O arquivo de cena `toronto-city.osm.json` passou de 1 004 783 para 1 031 859 bytes (a lista de setores cresce).

## Notas posteriores
*(append-only)*
