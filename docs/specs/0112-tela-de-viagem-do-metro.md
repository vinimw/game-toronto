# 0112 · Tela de viagem do metrô

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** ui, transporte, assets, performance
- **Depende de:** 0109 (Sheppard–Yonge e North York Centre), 0005 (progresso medido), 0019 (viagem de metrô e `ttcRoute`), 0068 (chegada segura), 0108 (estilo da tela de carregamento)
- **Afeta:** 0019 e 0077 (o que aparece durante a viagem), 0108 (a viagem de metrô deixa de usar a tela da rua); `src/subway-travel.js`, `src/subway-travel.css`, `src/main.js` (`showMetro`, `travelMetro`), `public/assets/subway/`, `tools/check-pages-dist.mjs`
- **Specs lidas antes de começar:** 0005, 0019, 0068, 0077, 0108

## Contexto
O dono pediu uma segunda tela de carregamento, para quando o jogador muda de estação de metrô, igual à imagem que ele enviou (trem chegando na plataforma, placa "Next Stop"). A placa e as outras partes precisam mudar conforme a estação de destino.

## Decisão
1. **Imagem do dono sem os textos.** `public/assets/subway/platform.webp` (1672×941, ~90 KB) é a imagem com tudo o que depende da viagem apagado: placa, letreiro do trem, títulos, rota, fotos das estações, barra e dica. O logo TORONTO LIVE também foi apagado e é escrito pela página, como na 0108.
2. **O que muda em cada viagem** (`subwayTrip`, a partir de `ttcRoute`):
   - placa "Next Stop", com o traço na cor da linha que chega ao destino;
   - letreiro na frente do trem;
   - "Travelling to", "From" e a estação de baldeação, quando há;
   - foto e nome das duas estações;
   - uma bolinha para cada parada real do trajeto, maior na baldeação, e o trecho percorrido na cor de cada linha;
   - dica sobre o que há perto do destino.
3. **Progresso medido (0005).** A barra, a porcentagem e o trenzinho usam os setores montados em volta da saída (`primeSurroundings`). Nada avança por tempo.
4. **Tempo mínimo de 2,6 s na tela.** Quando a saída já está montada, a tela passaria rápido demais para ler a placa. A barra chega a 100% assim que o trabalho termina e não espera esse tempo.
5. **Fotos das estações.** High Park e Union vêm da imagem do dono. As outras 18 são capturas do próprio jogo: a entrada de cada estação e, em St Clair West, a Casa Loma, citada na dica.
6. **Celular em pé.** O recorte mostra a frente do trem e a placa fica de frente, acima dele, porque a placa da imagem ficaria fora da tela.
7. **Estação sem foto.** Uma estação nova na rede usa o ícone do metrô e uma dica geral até ganhar os seus. O nome comprido diminui para caber na placa.
8. **Pré-carga.** A imagem é pedida quando o mapa das estações abre.
9. **Movimento.** Só `transform` e `opacity`. `prefers-reduced-motion` desliga tudo.

## Alternativas consideradas
- **Uma imagem pronta por destino:** 20 imagens, e ainda não mudaria a origem nem as paradas. Descartada.
- **Reaproveitar o elemento da tela 0108:** ela tem streetcar em worker, folhas e estados de falha que não servem aqui. Descartada.
- **Duas paradas fixas no meio, como na imagem:** não corresponderia ao trajeto. Descartada.
- **Barra animada por tempo:** proibida pela 0005. Descartada.

## Impactos e riscos
- A viagem dura no mínimo 2,6 s.
- O símbolo da TTC na parede faz parte da imagem enviada pelo dono (ver `docs/art/asset-licenses.md`).
- Quem acrescentar uma estação deve incluir a dica em `STATION_TIPS`, a foto em `public/assets/subway/stations/` e o nome em `tools/check-pages-dist.mjs`.

## Resultado
*(verificado em 2026-12-22)*

**Arquivos tocados:** `src/subway-travel.js`, `src/subway-travel.css`, `src/main.js`, `public/assets/subway/` (21 imagens, ~300 KB no total; cada viagem baixa a plataforma e duas fotos, ~110 KB), `tools/check-pages-dist.mjs`, `tests/subway-travel.test.js`, `docs/art/asset-licenses.md`.

**Verificado**
- Viagem real no jogo, de High Park até Union, no Chromium headless com GPU por software: a barra andou a cada setor montado (0, 9, 19 … 78, 100%), o trenzinho a acompanhou sem voltar nem saltar, e a personagem chegou à Union. Sem erros no console.
- Tela em 1440×810, 1024×768, 844×390 e 390×844, com origens, destinos e nomes curtos e longos.
- Viagem real de High Park até Union no Chrome do Mac do dono (1440×810): 9,4 s de tela, uma medição, sem erros de JavaScript.
- Estações da 0109 com foto e dica próprias, conferidas na tela.
- Testes JS (655), `vite build` e `tools/check-pages-dist.mjs`.

**Fora da validação**
- Celular físico.
- Testes Python do importador: interrompidos antes do fim por lentidão. Esta PR não altera código nem dados do importador.
- Validação visual do dono pendente.

## Notas posteriores
*(append-only)*
- Nenhuma até o momento.
- 2026-12-22 · [0114](0114-riverdale-park-por-do-sol.md): Broadview ganha foto e dica na tela de viagem.
