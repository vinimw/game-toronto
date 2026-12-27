# 0202 · Embarque no streetcar 510 da Spadina (inclui Chinatown)

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render, ui
- **Depende de:** 0099, 0138, 0171, 0173
- **Afeta:** 0138 (o 510 deixa de ser só passagem: `boarding:false` sai), 0099 (HUD e viagem passam a servir duas linhas), `src/main.js`, `src/streetcar-stops.js`, `src/streetcar-ride.js`, `src/streetcar-line.js`, `src/toronto-scene.js`, `index.html`
- **Specs lidas antes de começar:** INDEX, 0072, 0086, 0087, 0099, 0138, 0171, 0173, 0185

## Contexto
Pedido do dono: nas partes com streetcar, criar pontos em alguns lugares e conseguir entrar, além do trecho já feito (St Clair); há a Spadina e também Chinatown. A 0138 deixou o 510 passando pela Spadina sem embarque ("continuação possível"). Chinatown é atravessada pelo mesmo 510 (parada Dundas Street West).

## Decisão
1. **Embarque ligado no 510.** O serviço da Spadina (`createStreetcarService`) deixa de passar `boarding:false` e recebe `canStand`, como a St Clair: ela só desce onde pode ficar de pé. Entrada, viagem, câmera do carro, sons (0173), velocidade (0171) e descida são os da 0099, sem código novo de simulação. As 18 paradas do OSM servem os dois sentidos; a última (Sussex Ave, rumo à estação Spadina) sempre faz descer.
2. **A calçada da parada é a plataforma do OSM.** A Spadina não tem plataforma construída (`section` ausente na 0138). `waitingAt` usa a faixa `r` que o OSM dá para cada plataforma quando existe, no lugar da seção fixa da St Clair; para a St Clair nada muda.
3. **Como se reconhece a parada.** Em linha sem plataforma construída, cada parada ganha uma faixa tátil amarela no lado das portas e um poste vermelho e branco com o nome, o número da linha e o destino (`buildStreetcarStops`), logo antes de onde o carro para. O número no cartaz e no selo do HUD vem da linha (`line.number`), não mais fixo em 512.
4. **HUD e viagem para duas linhas** (`main.js`): `streetcarServices()` lista as linhas; a que ela anda é `streetcarService()`; a oferta de embarque e a espera mostram a linha perto dela. Mensagens usam `line.street` ("St Clair", "Spadina").
5. **Fora do escopo (pedido separado):** rotas do GPS e semáforos.

## Alternativas consideradas
- Plataformas elevadas construídas na Spadina, como na St Clair: exigem refazer calçada e faixas de carros (0138, 0185) e o pedido era poder entrar; fica como continuação.
- Poucas paradas escolhidas à mão: o OSM já traz as 18 e o laço funciona nos dois sentidos sem custo extra.
- Embarque só em Chinatown: obrigaria um serviço separado; a linha é a mesma.

## Impactos e riscos
- Desempenho: nenhum desenho novo além de ~2 caixas e 1 cartaz por parada; simulação e carros são os da 0138.
- Carros de rua passam a poucos metros da faixa tátil; a descida é validada contra obstáculos (`canStand`).
- Celular real não medido.

## Resultado
- Arquivos: `src/main.js` (linhas de streetcar, HUD, selo), `src/streetcar-stops.js` (faixa tátil e poste em linha sem plataforma, número da linha no cartaz), `src/streetcar-ride.js` (`waitingAt` com a faixa `r` do OSM), `src/streetcar-line.js` (`street`), `src/toronto-scene.js`, `index.html` (selo `#streetcar-badge`), `tests/spadina.test.js`.
- Teste novo: embarca em cada uma das 17 paradas com embarque, nos dois sentidos, viaja e desce numa parada seguinte; Dundas Street West (Chinatown) está na lista. Suíte JS: 1074 de 1074.
- No jogo (Chromium com GPU, `?review=1`): Dundas Street West (Chinatown) nos dois sentidos: o botão "Board streetcar" aparece com as portas abertas, ela entra, a câmera acompanha, "Get off" aparece na parada seguinte (Sullivan Street e Nassau Street) e ela desce na faixa amarela. Poste com o nome conferido em Dundas.
- Links de teste (`?spawn=x,z,yaw`): Dundas sentido sul `?spawn=5401.6,-21.7,0.28`; Dundas sentido norte `?spawn=5384.4,-109.7,-2.86`; Queen St W `?spawn=5536,444.2,0.28`; Sussex Ave `?spawn=5021.8,-1334.8,0.28`.
- Ficou de fora: plataformas elevadas construídas na Spadina, pontos nas outras linhas de streetcar (lista na PR), medição em celular real.

## Notas posteriores
*(append-only)*
