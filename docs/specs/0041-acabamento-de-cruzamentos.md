# 0041 · Acabamento de ruas e cruzamentos de Toronto

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** render, performance
- **Depende de:** 0017 (arte viária baseada em tags), 0018 (HRDEM e setores), 0019 (corredor V4)
- **Afeta:** pintura urbana, separadores de ciclovia, meio-fio e material do asfalto
- **Specs lidas antes de começar:** 0017, 0018, 0019

## Contexto

A captura do usuário mostra Bloor Street West junto a Pacific Avenue, aproximadamente em 101 m E, 171 m N. O verde da ciclovia aparece em blocos arbitrários. Nas ruas inclinadas, a pintura comprida de travessia é uma placa plana e pode entrar no asfalto ou flutuar sobre ele. Os remendos da textura usam contornos e contraste muito uniformes.

## Decisão

Gerar a pintura verde em trechos contínuos de conflito. Usar a seção local da via para alinhar pintura, símbolos e separadores. Projetar as travessias sobre o HRDEM, respeitando lacunas entre pistas e o tipo de pintura OSM. Atenuar o contraste de remendos e fissuras da textura procedural.

A [extensão oficial da ciclovia da Bloor](https://www.toronto.ca/services-payments/streets-parking-transportation/cycling-in-toronto/torontos-cycling-infrastructure-definitions/bloor-street-west-bikeway-extension/) documenta as ciclovias protegidas no corredor. Os [registros municipais sobre a ciclovia](https://secure.toronto.ca/council/agenda-item.do?item=2017.PW24.9) documentam o uso de verde em zonas de conflito em outro trecho da Bloor. A extensão exata da pintura em Pacific é uma interpretação visual das interseções e das tags OSM, sem medição em campo.

## Alternativas consideradas

- Modelar cruzamentos isoladamente. Isso resolveria só locais escolhidos e exigiria manter arte manual junto aos dados da cidade.
- Preencher as lacunas das linhas amarelas. Essas interrupções são esperadas na área de manobra do cruzamento.

## Impactos e riscos

As travessias continuam reunidas em uma malha por setor. A subdivisão acompanha o relevo e tem custo para o qual serão coletadas métricas. Os eixos e IDs OSM, a altura HRDEM, as colisões e o tráfego permanecem como referência.

## Resultado

Em Pacific Avenue o trecho verde da ciclovia forma uma faixa contínua de cerca de 7 m. Os separadores se alinham à seção local e terminam antes do espaço de travessia. As faixas de pedestres seguem cada trecho pavimentado e o terreno. O tratamento é compartilhado pela cena Toronto e pelos setores do corredor, sem mudança dos dados geográficos.

Comparamos a `main` em `e54b53f` com a implementação em três vistas fixas: Bloor/Pacific, a travessia de Pacific e Bloor/Keele. Foram seis pares de imagens (desktop High a 1520 × 820 e mobile Balanced emulado a 390 × 844), todos sem erros de console. Em Pacific, as chamadas de desenho ficaram em 259 no desktop e 190 no mobile; o ganho de detalhamento acrescentou 3.604 e 3.668 triângulos, respectivamente. A contagem de texturas ficou em 38 e 34. O p95 variou entre 16,7 e 16,8 ms no Chrome automatizado. Não houve medição em celular físico.

`npm test` aprovou 293 testes JavaScript e 13 testes do importador. `npm run build` passou com aviso de tamanho de chunk. As capturas e os dados brutos estão no diretório local `artifacts/reviews/toronto-street-finish/`. A auditoria automatizada percorreu os 131 setores jogáveis do corredor V4. Encontrou 640 trechos de travessia e 271 áreas de pintura de conflito com geometria finita. A validação visual cobre os cruzamentos capturados. A auditoria rua por rua e o acabamento das fachadas ficaram fora deste passe.

O teste dirigido caminhou de Toronto até o arco e entrou no High Park em desktop e touch emulado. O Review Export geral gerou um ZIP íntegro parcial com 112 capturas. A espera pelo botão no roteiro de entrada e o teste do protótipo de câmera também falharam com o código da `main` anterior à revisão. Os diagnósticos comparativos estão em `artifacts/reviews/toronto-street-finish/baseline-regressions/`.

## Notas posteriores

- 2026-12-10 · [0042](0042-pintura-viaria-estavel.md) usa as faces do asfalto como suporte da pintura e suaviza o deslocamento lateral entre seções.
