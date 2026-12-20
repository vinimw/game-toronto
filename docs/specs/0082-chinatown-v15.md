# 0082 · Chinatown (Spadina & Dundas), Baldwin Village e Street Grill Bar (Toronto V15)

- **Status:** implementada (validação manual do dono pendente; fachada do Street Grill Bar aguarda a referência preferida do dono)
- **Data:** 2026-12-20
- **Área:** mapa-dados, render, colisão, ui, performance, assets
- **Depende de:** 0019 (corredor V4: University Ave e St Patrick), 0043 (pipeline de landmarks), 0077 (fonte mesclada `under` e eixos com faixa de latitude), 0080 (links `?spawn=`), 0081 (padrão de âncoras e descoberta)
- **Afeta:** `tools/fetch_toronto_chinatown.py` (novo), `tools/data/toronto-chinatown.osm-source.json.gz` (novo), `tools/import_toronto_city.py`, `tools/toronto_corridor.py` (`AXES`, `CHINATOWN_BOX`, `LANDMARKS`), `public/data/toronto-city.osm.json`, `toronto-landmarks.json`, `toronto-overview.json`, `toronto-skyline.json`, `public/data/toronto-context/*` (31 setores novos jogáveis, 37 arquivos novos de contexto), `src/chinatown.js` (novo), `src/street-grill-bar.js` (novo), `src/toronto-buildings.js`, `src/toronto-corridor.js`, `src/toronto-landmarks.js`, `src/toronto-objectives.js`, `src/local-map.js`, `src/spawn-link.js`, `tools/landmarks/street-grill-bar.mjs` (novo), `tools/landmarks/build-landmarks.mjs`, `tools/landmarks/letters.mjs`, `public/assets/landmarks/street-grill-bar-near.glb`, `tools/check-pages-dist.mjs`, `tools/test_import_toronto_city.py`, `tests/chinatown.test.js`
- **Specs lidas antes de começar:** INDEX, 0019, 0043, 0077, 0080, 0081

## Contexto
Task V15 do board (issue #50): um Chinatown reconhecível no mesmo mundo de Toronto, com ruas reais, fachadas de lojas e restaurantes, ida e volta a pé a partir do centro/TTC, e vagas de landmark de restaurante dirigidas por dados, sem inventar quais restaurantes importam para o dono. Adendo do dono: **Street Grill Bar, 20 Baldwin St** como landmark prioritário (só exterior).

## Identificação (fontes)
- **Chinatown**: o eixo é a Spadina Ave entre Queen St W e College St e a Dundas St W entre a Kensington Ave e a Beverley St; o cruzamento Spadina & Dundas é o coração do bairro (OSM: as duas pistas da Spadina, nós 25629241/25629242, cruzam a Dundas). A Spadina é uma avenida dividida, com o canteiro do bonde no meio (`railway=tram` já vem do OSM).
- **Baldwin Village**: Baldwin St entre a Beverley St e a McCaul St (nó 29604716 na McCaul), fileira de casas de dois andares convertidas em restaurantes com pátios na frente.
- **Street Grill Bar**: o nó OSM 11800708015 tem `name=Street Grill Bar`, `addr:housenumber=20`, `addr:street=Baldwin Street`, `cuisine=barbecue;chinese`, `check_date=2026-06-07`. Ele fica dentro do contorno OSM 122168593 (traçado do Bing, 9,6 m de frente, 21,7 m de fundo), que também contém o ponto de endereço da Prefeitura nº 20 (nó 13890103718). Nome e endereço do dono conferem com o OSM; nenhuma fonte pública em conflito foi encontrada.
- **Ligação com o mundo**: a estação **St Patrick** (Line 1, University Ave & Dundas St W) já é jogável (0019). A Dundas St W vai dela para oeste até a Spadina (~800 m); a McCaul St sobe da Dundas até a Baldwin St (~350 m).
- Alturas: City of Toronto 3D Massing 2025 (já arquivado na 0019), cobre o bairro (1 275 peças). Para o nº 20: média 6,4 m.

## Decisão
1. **Dados** (`tools/fetch_toronto_chinatown.py`): 16 tiles da API do OSM na caixa 43,6480–43,6595 N × −79,4040 a −79,3875 O (Queen a College, Bellevue a University), 39 708 elementos. O importador mescla o arquivo **por baixo** dos antigos (`under`, como a 0077) e **ignora as vias que ficam inteiras a leste da McCaul/St Patrick (lon −79,3915)**: os setores aprovados da University Ave continuam com o download deles (uma edição nova do OSM dividiu a John St e ia duplicar a rua). Árvores de rua: o arquivo V4 (alas 10 e 11) já cobre a caixa.
2. **Setores jogáveis**: novos eixos em `AXES` — Spadina Ave (Queen–College), Dundas St W (Kensington–University), Baldwin St (Kensington–McCaul) e McCaul St (Dundas–Baldwin). Regra de sempre (180 m dos eixos). **451 jogáveis** (420 antes; +31), 717 setores no total.
3. **Distrito** (`CHINATOWN_BOX` = `CHINATOWN_BOUNDS` = [5150, −560, 5900, 160] m): os setores do corredor que tocam a caixa ganham `chinatown: true`. Neles:
   - a Dundas St W (secundária) vira rua de lojas como a Spadina (primária), e prédios de até 4 andares na frente delas têm loja no térreo (a regra aprovada fora do distrito não muda);
   - toda loja tem toldo, com paleta própria de faixas e toldos (vermelhos, verdes, amarelos e azuis saturados; nada copiado de uma loja);
   - `src/chinatown.js` desenha pilastras de baias estreitas nas frentes longas, **placas de bandeira** (sem letreiro) nas frentes altas e **bancas de hortifrúti** só onde o OSM mapeia um mercado (`shop=greengrocer/supermarket/convenience/…`), encostadas na fachada, fora de calçadas e meios-fios, e sólidas;
   - o passeio é de concreto do meio-fio até a fachada (12 m do eixo da Spadina/Dundas, 10 m da Baldwin St, para os pátios), como já acontece no Midtown (0077, revisão 1).
   Os nomes nas faixas das lojas são os `name` do OSM, como no resto do corredor. Nada de portal, lanternas, dragões ou outros clichês: só o que as ruas reais mostram (comércio denso, toldos, placas, bancas, o canteiro do bonde).
4. **Street Grill Bar** (landmark `street-grill-bar`, contorno 122168593; vizinhos 122168612, 122168577, 122168585 e 122168596 como `refs`, que continuam nos setores): modelo gerado `tools/landmarks/street-grill-bar.mjs`, só `near` (2 608 triângulos, 144 KB, raio 300 m). Sobrado de tijolo de dois andares com empena voltada para a rua (beiral a 6,4 m, cumeeira a 9,4 m), térreo aberto como frente de restaurante (caixilho escuro, vidro dos dois lados da porta), faixa preta com **STREET GRILL BAR** em letras claras (só o nome em inglês do OSM, `name:en`), o número 20 sobre a porta, duas janelas no andar de cima e uma na empena, pátio de piso na frente (3,6 m, até a calçada) com dois vasos. **Fachada ESTIMADA** pela tipologia da fileira da Baldwin St: nenhuma imagem de referência dessa frente foi usada; o dono deve enviar a referência que preferir.
5. **Colisão**: o contorno é sólido (regra da 0043) e os dois vasos são obstáculos; as bancas são sólidas. Calçadas, ruas, faixas de pedestre, postes e árvores vêm dos setores (OSM e inventário da Prefeitura).
6. **Âncoras** (`content: 'pending'`): `chinatown:spadina-dundas`, `chinatown:spadina-baldwin`, `chinatown:baldwin-village` (Baldwin & McCaul), `chinatown:dundas-mccaul` — vértices de calçadas de esquina mapeadas, fora de prédios e meios-fios, voltados para o cruzamento —, mais `street-grill-bar:entrance` (no pátio, diante da porta) e `street-grill-bar:street-view` (calçada oposta da Baldwin, a vista boa para câmera). Todas entram em `?spawn=`.
7. **Registro de vagas de restaurante** (`CHINATOWN_STOREFRONTS`): `street-grill-bar` preenchida (`status: 'modelled'`, conteúdo pendente para a V19) e três vagas vazias (`chinatown-restaurant-a/b/c`, `status: 'awaiting-owner'`, sem nome, endereço, posição nem landmark, `content: 'blocked'`, `blockedBy: 'owner-references-v19'`). Vaga vazia não gera marcador, descoberta, âncora, modelo nem texto no jogo.
8. **Mapa e descobertas**: distrito "Chinatown · Spadina & Dundas · Baldwin St" no mapa; descoberta de lugar **Chinatown** na esquina Spadina & Dundas (14 m) e descoberta de landmark **Street Grill Bar** na porta (7 m, por fora). Nunca objetivos. Textos em inglês, sem cardápio nem memória.

## Alternativas consideradas
- **Região separada (outra cena) para Chinatown** — Chinatown fica a 800 m da St Patrick, dentro da grade de terreno existente; uma cena nova quebraria a caminhada contínua pedida. Descartada.
- **Mesclar o arquivo novo por cima dos antigos** — trocaria elementos já aprovados (setores da University Ave). Descartada: `under` e o corte a leste da McCaul.
- **Portal, lanternas e enfeites "chineses"** — seriam clichês e não existem nesses cruzamentos. Descartada pela issue.
- **Letreiros em chinês nas placas de bandeira** — o jogo é só em inglês (`.claude/rules/english-only.md`); as placas ficam sem texto e o Street Grill Bar usa o `name:en`.
- **Vagas de restaurante com nomes ou posições provisórias** — seria inventar; as vagas ficam vazias até o dono enviar nomes e referências (V19).
- **Pátio cercado com mesas** — não há referência de que o nº 20 tenha cerca ou mobiliário; ficou só o piso e dois vasos.

## Impactos e riscos
- Dados: 31 setores viraram jogáveis; 14 que eram contexto foram reescritos como corredor; dois aprovados (`28:0`, `28:1`, Dundas St W perto da McCaul) ganharam os prédios e calçadas que faltavam no download V4 (o tile não cobria o lado oeste); cinco aprovados ganharam só a marca `chinatown` (`28:-1`, `29:-3` a `29:0`). Os demais setores aprovados não mudaram.
- O chão de execução nivela também as ruas novas (`overview.roads`, 0080); o modelo do Street Grill Bar é gerado sobre o mesmo chão nivelado (`REGRADED`).
- Desempenho: o GLB é pequeno; o distrito é mais denso em lojas (bancas e placas num único batch por setor).

## Resultado
- **Arquivos**: ver *Afeta*.
- **Testes**: `npm test` → **456/456** em JS (10 novos em `tests/chinatown.test.js`: setores e marca do distrito, cruzamentos reais, identidade do Street Grill Bar e nó OSM dentro do contorno, LOD e Pages, colisão e âncoras livres, links `?spawn=`, vagas vazias sem nada exposto, **ida e volta a pé da St Patrick até as esquinas e a porta**, bancas só em mercados e fora das calçadas, regra de lojas da Dundas só no distrito) e **14/14** do importador em Python. Os testes de metrô, balsa, ilhas e Midtown continuam passando.
- **Builds**: `npm run build` OK; `PAGES_BASE_PATH=/game-toronto/ npm run build` OK; `node tools/check-pages-dist.mjs`: "Pages artifact verified" (inclui `street-grill-bar-near.glb`).
- **Navegador** (desktop, painel interno, dev em `:5176`): `?spawn=street-grill-bar`, `?spawn=street-grill-bar:street-view` e `?spawn=chinatown:spadina-dundas` carregam sem erro de console; a fachada, o letreiro, o número, os vasos e o pátio aparecem; Spadina com toldos e calçada de concreto até as fachadas.
- **Não medido**: p95 de frame e FPS — o painel do navegador roda em segundo plano / renderização por software (2 FPS), então os números não valem. Celular e Safari não testados. Medir em GPU real e no celular antes de expandir o mapa.
- **Limitações**: fachada do nº 20 interpretada (sem referência do dono); a fileira vizinha da Baldwin usa o gerador genérico; o canteiro do bonde da Spadina aparece como trilhos no asfalto, sem bonde; as calçadas seguem o OSM (há cruzamentos sem faixa mapeada); sem comparação aérea contra imagem de referência.
- **Checklist manual do dono**: ir de metrô até St Patrick e andar pela Dundas St W até a Spadina; andar pela Spadina e pela Dundas; subir pela McCaul (ou Beverley) até a Baldwin St e o nº 20; comparar esquinas e a fachada com as referências; conferir que nenhuma vaga de restaurante aparece; voltar à St Patrick; repetir no celular.

## Pendências (até o OK do dono)
- Referência preferida do dono para a fachada do Street Grill Bar (foto própria ou descrição): ajustes entram nesta spec.
- Nomes e referências dos outros restaurantes de Chinatown (vagas `chinatown-restaurant-a/b/c`): V19.

## Notas posteriores
*(append-only)*
