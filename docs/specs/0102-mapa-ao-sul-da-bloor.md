# 0102 · Mapa ao sul da Bloor St W: de Lansdowne a Spadina, até a borda sul do relevo

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** mapa-dados, render, performance
- **Depende de:** 0019 (corredor V4: os tiles da Bloor continuam sendo a fonte de onde já existem), 0077 (`MIDTOWN_BOXES`, fonte mesclada `under`), 0083 (Chinatown: arquivo e `CHINATOWN_BOX` ficam como estão), 0088 (estilo de lojas da Forest Hill Village), 0089 (`PLAY_BOXES`, padrão de `*_keep`)
- **Afeta:** `tools/fetch_toronto_south.py` (novo), `tools/data/toronto-south*.gz` (novos), `tools/import_toronto_city.py` (`south_keep`, árvores), `tools/toronto_corridor.py` (`SOUTH_BOXES`, `SOUTH_PLAY_BOX`, travessias −93000), `tools/select_street_shops.py` (janela "South of Bloor St W"), `tools/data/street-shops.json`, `src/street-shops.js`, `public/assets/landmarks/shop-*` (novos), `public/data/toronto-city.osm.json`, `toronto-landmarks.json`, `toronto-overview.json`, `toronto-skyline.json`, `toronto-map-detail.json`, `public/data/toronto-context/*`, `tests/south-of-bloor.test.js` (novo)
- **Specs lidas antes de começar:** INDEX, 0019, 0077, 0083, 0088, 0089, 0095

## Contexto
O dono mandou um print do minimapa em que, ao sul da Bloor St W, entre Lansdowne e Dufferin a oeste e Chinatown a leste, só havia linhas de rua cinzas, sem prédios, e não dava para caminhar por elas. Pediu ampliar o mapa e deixar acessíveis todas as ruas que faltam.

## Decisão
- **Dados:** novo arquivo de OSM e árvores de rua (`fetch_toronto_south.py`, 43.6370–43.6665 N, −79.4480 a −79.3990 W: da Bloor até a borda sul do relevo, de Lansdowne até a faixa a leste da Spadina; Parkdale leste, Little Portugal, Trinity-Bellwoods, Queen West, Liberty Village, Kensington Market, Alexandra Park e o entorno de Fort York). Mesclado *por baixo* de tudo (`south_keep`): os tiles V4 da Bloor e o arquivo de Chinatown ganham onde se sobrepõem e só entra o que está fora deles; setores aprovados não mudam de geometria.
- **Tudo jogável:** `SOUTH_PLAY_BOX` (x 1369 a 5700, z −1800 a 1709) entra em `PLAY_BOXES`, então todo setor que o toca vira jogável (o arquivo e os tiles V4 o cobrem inteiro). Ele passa de Spadina até x 5700 para fechar o vão entre a Bloor e a Spadina (Robert St, Sussex Mews), o vão a oeste do Queen's Park e a Spadina ao sul da Dundas (Graffiti Alley, Alexandra Park). Antes só a faixa de 180 m em volta da Bloor era jogável; o resto eram linhas de contexto.
- **Piso e travessias:** `SOUTH_BOXES` (duas caixas, que começam logo abaixo da faixa de 180 m dos setores aprovados da Bloor, que sobe para nordeste) entram em `MIDTOWN_BOXES`: pisos de estacionamento, praças e terrenos de obra do estilo Midtown e travessias marcadas, numeradas à parte (−93000) para não deslocar ids aprovados.
- **Lojas no estilo da Forest Hill Village (regra do dono):** `select_street_shops.py` ganha a janela "South of Bloor St W" só com as ruas comerciais principais (Queen St W 35, College St 20, Dundas St W 20, King St W 15, Ossington Ave 10; os prédios com mais lojas primeiro, até 3 lojas por prédio, 5 andares). Cada um vira landmark `shop-<osmId>` com o gerador da 0088. A Bloor fica de fora (setores V4 aprovados). Casas ficam excluídas, como sempre.

## Alternativas consideradas
- Só tornar jogável o que o V4 já baixou (Bloor até ~750 m ao sul): descartado; a metade sul (Queen West, Liberty Village, King) não tinha dado nenhum.
- Estender `AXES` por rua: descartado; o arquivo cobre a caixa inteira, como na 0089 rev. 2, e eixos limitados deixariam buracos.
- Pôr as caixas de piso até a Bloor: descartado; mudaria as regras de piso de setores já aprovados.
- Lojas em todas as ruas da área: descartado; cada modelo pesa ~250 KB. Fica para uma próxima rodada (mesma ferramenta, mais janelas).

## Impactos e riscos
- Tamanho: centenas de setores novos (`public/data/toronto-context`) e 100 prédios de loja novos (modelos `near`); o carregamento segue por setor.
- Prédios e casas vêm do OSM (alturas por `building:levels`/`height`), fachadas genéricas; sem inventário de calçadas da cidade ali, valem as tags `sidewalk` do OSM.
- Mobile/FPS não medidos (sem GPU real aqui); medir antes de expandir mais.
- PRs 94 e 95 também regeneram dados do mapa: pode haver conflito nos arquivos gerados; resolver regenerando (o importador é determinístico).

## Validação
`npm test`; capturas no jogo. Links de teste: ver *Resultado*.

## Resultado
- Setores jogáveis: 1 286 após a atualização com a main (eram 950 antes da faixa; a caixa toda, de Lansdowne a x 5700, não tem mais setor só de contexto: conferido por teste). `toronto-city.osm.json` 1 090 KB (limite do teste de tamanho subiu para 1,2 MB); `public/data/toronto-context` +~12 MB; 100 prédios de loja novos (`shop-*`, 200 GLB).
- Testes: `npm test` JS 561/561 (novo `tests/south-of-bloor.test.js`; `midtown.test.js` aceita a marca Midtown nas caixas do sul, `toronto-expansion.test.js` o novo tamanho). `PAGES_BASE_PATH=/game-toronto/ npm run build` e `check-pages-dist` ok.
- Três lojas (Queen St W em MacDonell Ave, 690972969 e 956436757) ficam sem link `?spawn=shop:` porque o ponto diante da porta cai dentro das faixas de recuo das fachadas vizinhas; o modelo existe (`NO_ANCHOR` em `src/village-shops.js`).
- Nos GLBs de lojas antigas só entram os novos (os existentes ficam byte a byte como estavam).
- Links de teste (`?spawn=x,z,yaw`): Queen St W & Ossington `?spawn=3568,930,1.57`; King St W em Liberty Village `?spawn=3826,1275,0`; College St & Bathurst `?spawn=4269,-406,3.1`; Parkdale, MacDonell Ave `?spawn=2175,1263,1.57`.
- Não medido: FPS (renderização por software aqui); capturas no navegador mostraram ruas, prédios e minimapa nas áreas novas. Mobile não testado.

## Notas posteriores
*(append-only)*
- **2026-12-24, spec 0138:** o trecho da Spadina entre a Richmond e a Front, que faltava, entrou no mapa.
