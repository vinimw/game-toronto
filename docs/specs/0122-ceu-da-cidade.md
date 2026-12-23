# 0122 · Céu da cidade: azul em degradê, sol e nuvens que se movem devagar

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** render, assets, performance
- **Depende de:** 0018, 0019, 0114
- **Afeta:** 0114 (o domo do pôr do sol é desenhado por cima deste), 0119 (PR 127, transição de 500 m), `src/city-sky.js`, `src/world.js`, `src/toronto-scene.js`, `src/park-environment.js`, `tools/build_city_sky.py`, `tools/check-pages-dist.mjs`
- **Specs lidas antes de começar:** INDEX, 0114, 0119 (branch da PR 127)
- **Número:** 0122 mesmo. 0119 está na PR 127 e 0121 fica livre para outra PR aberta em paralelo.

## Contexto
O dono pediu que o céu do cenário também fique bonito. Só o Riverdale Park tinha céu próprio (0114); o resto da cidade tinha uma cor cinza lisa.

## Decisão
- **Domo em volta da câmera (`src/city-sky.js`), só na cena de Toronto:** degradê de azul que clareia no horizonte, sol e brilho na direção da luz da cena (as sombras combinam), e nuvens. Um desenho e uma leitura de textura por pixel, por causa do celular. Desenhado primeiro, sem profundidade.
- **Nuvens pintadas por `tools/build_city_sky.py`:** um campo de cumulus crescido num volume de ruído, iluminado pelo sol da cena e visto do chão; sem foto. `public/assets/sky/city-clouds.webp`, 4096 × 768, 273 KB; vermelho = cobertura, verde = luz; o shader dá as cores. Mais linhas perto do horizonte, onde a câmera olha.
- **Movimento:** as nuvens andam devagar, uma volta em 75 minutos. A luz pintada nelas não acompanha a volta; é imperceptível nesse ritmo.
- **Neblina da cidade:** passa a ter a cor do horizonte do céu, para os prédios distantes sumirem nele. O three.js aplica a neblina depois do tone mapping, então é a mesma cor de tela.
- **Luz do ambiente (hemisfério):** um pouco mais azul e mais forte: `0xe8f0fa` / `0x747c68` / `1.28` (era `0xf4f1ea` / `0x6f7a66` / `1.18`). O sol não mudou.
- **Riverdale Park e demais áreas:** o pôr do sol do Riverdale continua igual, e o céu do dia não é desenhado quando ele cobre tudo. High Park, interiores e a casa da Parkwood não mudam.
- **Fallback:** enquanto a textura não chega (ou se falhar), o céu é azul limpo.

## Alternativas consideradas
- Nuvens volumétricas em tempo real no shader: caro no celular.
- Foto ou HDRI: direito autoral e mais peso.
- Panorama com cores já pintadas, como no Riverdale: as nuvens não poderiam andar sem levar o sol junto.
- Ciclo de dia e noite: não foi pedido e mexe em todas as áreas aprovadas.

## Impactos e riscos
- Textura de ~17 MB na GPU, com mipmaps.
- **PR 127 (0119):** precisa trocar `transparent: true` por `CustomBlending` no domo do pôr do sol; sem isso ele pinta por cima dos prédios. Avisado e testado em imagem com as duas branches juntas.
- FPS no Mac: 60 FPS com e sem o céu novo, em computador e celular emulado (M4 Pro, limite de 60 Hz). Sem o limite, tempo por quadro mediano da main e desta branch, em ms (3 rodadas alternadas de 8 s): computador High, Casa Loma 8,8 e 9,0, Bloor 4,5 e 5,0; celular emulado (390 × 844, Low, CPU 4x mais lenta), Casa Loma 13,7 e 14,1, Bloor 10,0 e 11,2.
- Só o domo, ligado e escondido na mesma página: até 0,1 ms no computador e nenhuma diferença no celular emulado; 1 desenho a mais. A diferença de 1,2 ms da Bloor no celular emulado se repetiu e a causa não foi achada. O céu ficou como está, por não pesar de forma perceptível.
- FPS em celular real: não medido (sem GPU aqui).

## Resultado
*(preenchido ao final)*
- **Testes:** 718 testes do jogo passam, com `tests/city-sky.test.js` novo (5). Build e `check-pages-dist` aprovados.
- **Imagens:** conferidas em desktop e celular (`tools/review/city-sky.mjs`) na Bloor, no porto e na transição da PR 127, sem GPU.
- **Arquivos tocados:** `src/city-sky.js` (novo), `src/world.js`, `src/toronto-scene.js`, `src/park-environment.js`, `tools/build_city_sky.py` (novo), `tools/check-pages-dist.mjs`, `public/assets/sky/city-clouds.webp` (novo), `tests/city-sky.test.js` (novo), `tools/review/city-sky.mjs` (novo).
- **Falta:** FPS em celular real.

## Notas posteriores
*(append-only)*
- Nenhuma até o momento.
