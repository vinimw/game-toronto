# 0089 · Preenchimento do mapa entre Midtown (Yonge & Eglinton) e St Clair West / Forest Hill

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, ui, performance
- **Depende de:** 0077 (Midtown, `MIDTOWN_BOXES`), 0080, 0081, 0083 (importação por arquivo extra, mesclada por baixo), 0085 (bridges de terra, `LAND_SPANS`), 0087 (caixa da St Clair leste), 0088 (estilo de lojas da Forest Hill Village, `src/village-shops.js`)
- **Afeta:** `tools/fetch_toronto_midtown_fill.py` (novo), `tools/data/toronto-midtown-fill*.gz` (novos), `tools/import_toronto_city.py`, `tools/toronto_corridor.py` (`FILL_AXES`, `FILL_BOX`, `classify_sectors`, `midtown_crossings`), `src/toronto-ground.js` (`LAND_SPANS`), `public/data/toronto-city.osm.json`, `toronto-overview.json`, `toronto-skyline.json`, `public/data/toronto-context/*`; rev. 2: `tools/fetch_toronto_west.py`, `tools/toronto_corridor.py` (`PLAY_BOXES`, `WEST_BOX`); rev. 1: `tools/fetch_toronto_annex.py`, `tools/select_street_shops.py`, `src/street-shops.js`, `src/village-shops.js`, `src/toronto-landmarks.js`, `tools/landmarks/build-landmarks.mjs`, `public/assets/landmarks/shop-*`, `tests/village-shops.test.js`, `tests/midtown.test.js`
- **Specs lidas antes de começar:** INDEX, 0077, 0083, 0085, 0087

## Contexto
No minimapa havia dois blocos jogáveis separados: St Clair West / Casa Loma / Forest Hill ao sul e Yonge & Eglinton ao norte, com um vazio no meio. O dono pediu ampliar o mapa nessa parte, com ruas, casas e tudo conforme o mapa real, para virar uma região contínua.

## Decisão
- **Dados reais:** novo arquivo de OSM (`fetch_toronto_midtown_fill.py`, caixa 43.6905–43.7035 N, −79.4215 a −79.3895 W: de Bathurst St a Mount Pleasant Rd, de Heath St a Eglinton) e árvores de rua da cidade (alas 8, 12 e 15). O importador o mescla *por baixo* de todos os arquivos antigos e só acrescenta o que está fora das caixas antigas (`fill_keep`), como a Forest Hill (0085) e a St Clair (0087): os setores aprovados não mudam de ids nem de geometria (só ganham o que faltava nas bordas).
- **Setores jogáveis:** `FILL_AXES` (lista própria, avaliada para toda via, sem mexer no `AXES`) põe como eixos Spadina Rd, Russell Hill Rd, Warren Rd, Avenue Rd, Oriole Pkwy, Yonge St (St Clair a Davisville), Chaplin Cres, Forest Hill Rd, Old Forest Hill Rd, Kilbarry Rd, Lonsdale Rd, Heath St, Eglinton Ave W (a oeste), Davisville Ave e Merton St. Resultado: 579 setores com arquivo de corredor (eram 474), 268 só de cenário (eram 302).
- **Regra antiga removida:** `classify_sectors` mantinha como cenário a "fileira parcial além do recorte Davisville" (colunas 25–29, linhas −24 a −22), que é justamente a Yonge entre St Clair e Davisville. Sem a regra, ela joga como o resto.
- **Piso e travessias:** `FILL_BOX` entra em `MIDTOWN_BOXES` (pisos de estacionamento, praças e terrenos de obra do estilo Midtown), antes da caixa da 0087, que continua a última. As travessias novas numeram a parte (−88000), só fora das caixas antigas, para não deslocar ids aprovados.
- **Pontes de ravina:** Imperial St, Lola Rd, Hillsdale Ave W e Chaplin Cres sobre o corte do Kay Gardiner Beltline, e Eglinton Ave W sobre a ravina de Allen Rd, ganham deque em `LAND_SPANS` (o HRDEM é o chão 3 a 6 m abaixo da pista).

### Revisão 1 · Casa Loma até a Bloor / Queen's Park e as lojas no estilo da Forest Hill Village
- **Mais mapa:** novo arquivo de OSM e árvores (`fetch_toronto_annex.py`, 43.6690–43.6840 N, −79.4215 a −79.3880 W: Annex, Yorkville, Dupont/Davenport, entorno de Casa Loma). Mesclado por baixo de tudo, só o que está fora das caixas dos arquivos antigos (`annex_keep`: tiles do corredor V4, Casa Loma, St Clair). `ANNEX_BOX` entra em `MIDTOWN_BOXES` só ao norte do z −2400, para os setores aprovados da Bloor manterem suas regras de piso; travessias numeradas à parte (−89000). `FILL_AXES` ganham Bathurst, Walmer, Kendal, Madison, Dupont, Davenport, MacPherson/Bernard/Lowther/Cottingham, Roxborough, Crescent/Belmont/Pears e a Yonge, Avenue Rd, Spadina Rd e Russell Hill Rd mais ao sul. Setores jogáveis: 720 (incluindo a orla).
- **Estilo de lojas (regra do dono: a Forest Hill Village é a referência para todo comércio novo):** `tools/select_street_shops.py` escolhe, nas faixas comerciais novas (Davenport Rd/Dupont St e Yonge St entre Davisville e Heath St), os prédios de até 5 andares com loja nomeada no OSM, até 2 600 m² e uma frente de rua de 4 m ou mais, e grava a lista (`tools/data/street-shops.json`, `src/street-shops.js`) com as direções das ruas a que cada prédio dá frente. Cada um vira landmark `shop-<osmId>` e usa exatamente o gerador da 0088 (vitrine, porta recuada, letreiro, toldo, interior, placa OPEN). Links: `?spawn=shop:<slug>`. 63 prédios, cerca de 15 MB de modelos (near; far é só a massa).
- Fora desta rodada (mesma ferramenta, mais janelas): Yonge St no Summerhill, St Clair Ave W em Wychwood e Eglinton Ave W em Forest Hill (cerca de 64 prédios, 14 MB). Prédios com mais de 6 lojas (Davenport) ou 3 (Yonge) ficam com a fachada genérica para respeitar o limite de 900 KB por modelo. Os prédios do Yonge–Manor aprovados (spec 0082) não entram.

### Revisão 2 · A área em branco a oeste e os trechos só de cenário
- **Dados:** novo arquivo de OSM e árvores (`fetch_toronto_west.py`, 43.6690–43.7035 N, −79.4400 a −79.4215 W: de Dufferin St até a borda oeste dos arquivos do Annex e da Forest Hill, da Bloor até a Eglinton). Mesclado por baixo de tudo (`west_keep`), só o que cai fora das caixas antigas. `WEST_BOX` entra em `MIDTOWN_BOXES` ao norte do z −2400 (travessias numeradas à parte, −90000).
- **Tudo acessível:** `PLAY_BOXES` (x 2013 a 3800, z −5694 a −1400) torna jogável todo setor que toca a caixa, sem eixos novos: o arquivo a cobre inteira. Isso também libera as faixas que eram só cenário ao lado (x 3600–3800, entre a Forest Hill e a Casa Loma) e os setores da Bloor W entre Dufferin e Christie. Setores jogáveis: 861 (eram 720).
- **Lojas no mesmo estilo:** nas ruas comerciais do oeste, St Clair Ave W (25), Eglinton Ave W (20) e Oakwood Ave (10), os prédios com mais lojas primeiro; no total 118 prédios (`select_street_shops.py`), cerca de 32 MB de modelos. O resto das ruas do oeste, a Yonge no Summerhill e a St Clair em Wychwood ficam para uma próxima rodada (a mesma ferramenta, mais janelas).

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
Rev. 1: a região vai de Heath St a Eglinton Ave e da Casa Loma à Bloor/Queen's Park, jogável de ponta a ponta. Região contínua entre os dois blocos, jogável de Bathurst St a Mount Pleasant Rd e de Heath St a Eglinton Ave. O arquivo de cena `toronto-city.osm.json` passou de 1 004 783 para 1 031 859 bytes (a lista de setores cresce).

## Notas posteriores
*(append-only)*
- 0095: as matas dos setores jogáveis ganham árvores estimadas; novo arquivo ao norte do `WEST_BOX` (`NORTH_WEST_BOX`, travessias −91000) e janela de lojas da Eglinton Ave W.
- 2026-12-22 — [0104](0104-bishop-strachan-school.md): a relação multipolígono 312479 (Bishop Strachan School), que o importador não lia, vira landmark nesta PR.
- 2026-12-22 · [0109](0109-yonge-e-sheppard.md): a caixa de Yonge & Sheppard entra em `PLAY_BOXES`; a seleção de lojas dali fica em `select_yonge_sheppard_shops.py`.
- 2026-12-22 · [0114](0114-riverdale-park-por-do-sol.md): `RIVERDALE_BOX` entra em `PLAY_BOXES`, com a sua faixa de cenário e a sua seleção de lojas.
