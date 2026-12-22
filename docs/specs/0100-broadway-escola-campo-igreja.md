# 0100 · Broadway: escola, campo e igreja

- **Status:** implementada (visual aprovado pelo dono)
- **Área:** mapa-dados, render, colisão, assets, performance
- **Depende de:** 0043 (landmarks), 0077/0078/0079 (Midtown), 0092 (cartografia detalhada).
- **Afeta:** importador de landmarks, modelos da Broadway Avenue, colisão e links de teste.
- **Specs lidas antes de começar:** INDEX, 0043, 0078, 0079, 0091, 0092, 0096.

## Contexto
O trecho indicado no HUD (5419 E, 6398 N) aparece como gramado e prédios genéricos. O usuário pede a escola e o campo de football de um lado e a igreja do outro.

## Decisão
Reproduzir a implantação OSM existente de North Toronto Collegiate Institute (17 Broadway Ave), campo com pista e St. Monica's Catholic Church (44 Broadway Ave). Usar os contornos do arquivo toronto-midtown.osm-source.json.gz já versionado; coordenadas projetadas durante a importação. Representação autoral com materiais e elementos reconhecíveis, sem extrair modelos ou imagens do Google Maps. O campo OSM 141532976 tem sport=canadian_football. Manter as vias e calçadas acessíveis, modelos near/far e agrupamento por material.

## Referências e certeza
- Geometria: OSM, ids escola 167925705, terreno escolar 34227662, campo 141532976, igreja 43804453. Medidas de fachada/alturas ausentes serão estimadas e documentadas.
- Escola atual (concluída em 2010), fotografias e descrição do arquiteto: https://www.csparch.com/project/north-toronto-collegiate-institute-ntci/ .
- Implantação e acessos oficiais: https://www.tdsb.on.ca/SchoolAccessibilityProfile/5540.pdf .
- Igreja existente, projeto cruciforme de 1959 e foto oficial: https://stmonicasto.archtoronto.org/en/our-community/our-parish/ . O projeto de substituição aparece como futuro na página; não representar a proposta como obra concluída.
- Campo, foto em domínio público de Oreo Priest: https://commons.wikimedia.org/wiki/File:New_North_Toronto_Collegiate_Institute_with_field.JPG . As fotos orientam a modelagem; não serão empacotadas como texturas.

## Alternativas consideradas
- Apenas mudar nomes dos prédios genéricos: não resolve campo, silhueta e fachadas.
- Reproduzir a proposta de nova igreja e torre: descartado, conclusão não confirmada.
- Importar nova região: desnecessário, a área já está no mapa.

## Impactos e riscos
Evitar duplicação dos volumes genéricos e árvores sobre o campo. Conferir apoio no relevo, acesso pelas calçadas e colisão. Não expandir a área geográfica. Medição de FPS em aparelho móvel físico depende de acesso ao equipamento; revisão em viewport móvel não equivale a essa medição.

## Resultado
Três landmarks e seis GLBs near/far: escola de quatro pisos com vidro e painéis verdes; campo artificial com marcações, end zones, postes e pista oval escura; igreja existente de fachada clara, grande janela triangular, cruz e letreiro. São aproximadamente 47,2 mil triângulos nos três modelos próximos e 7 mil nos três distantes, agrupados por material. Dois prédios genéricos substituídos, sem remover construções vizinhas. Cerca com portões e colisão, árvores fora da pista, âncoras/descobertas e mapa atualizados. Superfícies esportivas e letras acompanham o terreno.

Referências e estimativas detalhadas em [docs/art/broadway-campus.md](../art/broadway-campus.md). Foram feitas revisões direcionadas em desktop e viewport móvel; FPS em aparelho real não medido. O pacote global de revisão High Park não foi executado; a revisão cobre o conjunto alterado.

Validação: 535 testes JavaScript da suíte completa aprovados; 14 testes direcionados aprovados após revisão; teste Python específico confirma a reprodução dos três registros a partir do OSM. A expectativa da lista de landmarks no teste legado foi atualizada e passou ao ser reexecutada. Build e Pages aprovados. Reconstrução integral dos dados geográficos ainda em execução nesta etapa.

Link principal: `?character=woman&spawn=broadway-campus`. Igreja: `?character=woman&spawn=st-monicas-church:broadway-view`.

A numeração inicial 0099 foi reservada por outra PR aberta; este trabalho usa 0100 para preservar as decisões e a numeração paralela.

## Fechamento para merge

O usuário aprovou o resultado visual e autorizou o merge. A reconstrução completa revelou que o refresh incremental havia retirado os dois prédios genéricos dos setores sem descontá-los no resumo `corridor.buildings` da cena. Corrigir `buildings` e `levelsOnly` a partir dos registros reais removidos; manter o refresh idempotente e acrescentar regressão para impedir novo desconto quando não houver remoções. Os 535 testes JavaScript passaram novamente; os dois testes Python focados e o verificador Pages passaram. A comparação dos snapshots gerados pelo importador oficial é a verificação final desta rodada.

A comparação integral também identificou uma substituição acidental em três IDs OSM do importador durante a renumeração 0099→0100: as referências de Redpath e dois ajustes de altura. Restaurar exatamente os IDs da main (1024100992/93/94) e retirar quebras de linha extras nos dois setores incrementais. Repetir a geração canônica antes de integrar.

Verificação final concluída: importador oficial executado com sucesso e correspondência byte a byte dos 1.157 arquivos de setores, cena, skyline, overview e manifesto de landmarks. Nenhuma diferença restante. As 16 verificações Python complementares e os 535 testes JavaScript passaram na versão corrigida; build e Pages também aprovados.
