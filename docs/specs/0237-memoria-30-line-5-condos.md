# 0237 · Memória 30: meu segundo lar no Line 5 Condos

- Status: implementada
- Área: memorias, ui, assets
- Depende de: 0079 (marcação/entrada Line 5), 0123, 0145, 0153, 0235, 0236; arte/textos aprovados 30 (histórico local 0199)
- Afeta: memória 30, álbum (demonstração 30 → 31), dicas, arte/camadas/fonte e deploy
- Specs lidas: INDEX, README, 0079, 0145, 0234, 0235, 0236.

## Decisão e justificativa
Usar o ponto de descoberta existente `line5Entrance` do Line 5 Condos, 117 Broadway Ave, em metros locais [5838.79,-6499.21]. Interação E/toque abre a memória 30 rara, também para quem já descobriu o prédio. Não usar um evento de chegada único, que deixaria de acontecer nos saves existentes. Reutilizar a marcação do prédio, sem adicionar outra aura/objeto no chão ou mudar arquitetura/geografia. Sem compra, horário ou pré-requisito novo.

Usar 30.png e 30.json aprovados, preservando originais e traduções. Remover título/mensagem pintados apenas no derivado para título e texto localizáveis. Composição azul-marinho com três fotos e chave dourada; animação própria de fotos flutuando em ritmos diferentes, luz de TV/abajur/vela e brilhos que percorrem a decoração, respeitando movimento reduzido e celular. Reutilizar a entrada rara do jogo; não alterar as demais raridades. Somente assets/textos pessoais selados no git. ID da demonstração preservado, agora no slot 31.

## Alternativas
Não usar a posição do personagem no print (ele está do outro lado da rua); o dono pediu a marcação existente. Não disparar a memória só na primeira chegada ao prédio, nem exigir recompra/visita inédita. Não substituir o cartão aprovado por nova ilustração. Não renumerar memórias pessoais nem expor texto privado em código.

## Validação
Ponto igual à entrada existente, alcance da interação, desbloqueio/idempotência e save que já visitou Line 5, raridade/álbum/IDs/dica/assets, PT/EN/KO, movimento após entrada e reduzido, layout desktop/touch, build e Pages. PR e link local para revisão, sem merge.

## Resultado
Memória 30 rara integrada com E/toque no ponto de descoberta existente, sem criar outro marcador 3D. O gatilho é independente da visita já salva ao prédio. ID `second-home`; demonstração no slot 31 com ID preservado, e 30 memórias pessoais numeradas sem lacunas.

Fotos extraídas diretamente do 30.png aprovado, sem regenerar os personagens; o derivado fornece o tecido sem palavras. Composição preserva os originais aprovados: título e carta nativos em EN/PT/KO, três fotos separadas que flutuam, luzes de TV/abajur/vela sincronizadas com a foto principal e reflexos dourados em SVG. O tecido sob as fotos é recomposto a partir da própria textura, evitando duplicatas paradas. Movimento reduzido exibe a colagem montada sem loops. No celular a colagem fica acima da carta, com texto de 17 px. Nove assets novos somam aproximadamente 860 KiB selados; fonte coreana com 535 caracteres (34.960 bytes).

Validação: 1.253 testes JavaScript completos aprovados, sem skips, 75 direcionados e 14 finais após incorporar os pixels originais das fotos; build e Pages aprovados. Chrome verificou E/toque, visita ao Line 5 mantida, entrada rara, save/reload, reabertura sem duplicação, movimento das fotos/luz após a entrada e movimento reduzido. Layout medido em 9 combinações de tela/idioma sem texto fora do cartão nem sobreposição com os botões. Originais/derivados privados em pasta ignorada; nenhum texto pessoal em código. Sem expansão de mapa ou alteração arquitetônica; aparelho móvel físico/FPS não medidos.
