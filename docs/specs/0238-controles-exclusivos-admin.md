# 0238 · Controles de teste exclusivos do admin e metrô sempre completo

- Status: implementada
- Área: ui, controles
- Depende de: 0224 (modo admin), 0019 (Config/metrô), 0160 (HUD), 0162 (relógio), 0172 (neve), 0106 (economia/boosts)
- Afeta: Config, painel/atalhos de velocidade, controles de hora/neve/saldo, settings antigos e destinos do metrô
- Specs lidas: INDEX, README, 0019, 0160, 0224, 0162, 0172; código vigente do metrô/HUD/velocidade/settings.

## Decisão e justificativa
Conforme pedido do dono, Add $10, alterar horário/Stop the clock, Snow e multiplicador manual de velocidade só aparecem e respondem com `adminUnlocked` e `admin` ligados. Digitar o código apenas libera o interruptor, sem conceder os controles enquanto ele estiver desligado. Handlers conferem a permissão no momento da ação; atalhos +/- e links manuais hour/hold/snow (e wallet de dev) seguem a mesma condição. Ao desligar admin, esconder controles, fechar o painel de velocidade, retornar multiplicador manual a 1× e retomar relógio sem alterar sua hora/data. Preferência de neve preservada para próxima sessão admin, mas ignorada fora dela; regra automática de gameplay SNOW_RULE continua independente. Boosts de bebida/refeição, caminhada/corrida e relógio normal continuam normais.

Remover a opção Subway to every station. Viagem sempre considera todas as estações construídas e conectadas, independentemente de visita anterior; configurações antigas `metroAllStations:false` são ignoradas e deixam de ser gravadas. Preservar pagamento, estações prontas, conexões e regras do tutorial/cores de estações visitadas.

## Alternativas
Não esconder apenas por CSS: handlers/atalhos/preferências antigas ainda poderiam manter os efeitos ativos. Não liberar os controles só porque o código foi digitado: o interruptor admin existente é a autorização em uso. Não desligar boosts legítimos junto ao multiplicador de teste. Não resetar o horário ou dinheiro já obtido ao desligar admin.

## Validação
Settings antigos, visibilidade e permissões, entrada/saída admin, eventos de controles ocultos, atalhos e reset de velocidade com boosts preservados, relógio que retoma, neve fora do admin e metrô sem dependência da flag antiga. Testes relevantes, build/Pages e navegador desktop/touch. PR e link local para revisão, sem merge.

## Resultado
Implementado com a mesma condição de admin já usada por mapa/álbum. Config renderiza saldo de carteira para todos e Add $10/horário/pausa/neve só para admin ativo. Painel de velocidade nasce oculto, tem handlers/atalhos condicionais e volta a 1× ao sair, sem apagar boosts. Ajuda de +/- também só aparece no admin. A mudança de interruptor atualiza Config e controles imediatamente. Neve manual desativa com a transição existente; preferência fica guardada para o próximo uso admin. Relógio retoma na mesma hora/data. Links hour/hold/snow e wallet de desenvolvimento respeitam admin.

Flag metroAllStations removida; valor legado false ignorado e omitido nas próximas gravações. Jogo usa requireDiscovery:false, preservando destinos construídos, conectividade, custo e cores de visita.

Validação: 1.255 testes JavaScript completos aprovados, sem skips; 66 direcionados aprovados também após o ajuste final da ajuda. Build de produção e Pages aprovados. Chrome desktop e touch confirmam modo normal, código digitado com interruptor desligado, admin ativo, Add $10, neve, horário/pausa, slider/atalhos de velocidade e reset ao desligar. Referências antigas a controles removidos não modificam saldo/horário/neve; slider oculto/atalhos não aumentam velocidade. Links e preferências antigas não liberam testes no modo normal. No metrô de St Patrick, Union e outros destinos não visitados continuam disponíveis mesmo com a flag antiga false. Capturas locais em artifacts/reviews/admin-controls (ignoradas). Sem alteração geográfica, de assets pessoais ou do mundo 3D. Aparelho móvel físico não testado. PR para revisão, sem merge.


## Notas posteriores

- 0240: [Introdução guiada de Toronto](0240-introducao-guiada-de-toronto.md) adiciona sequência obrigatória somente em jornadas novas, acesso progressivo às memórias/dicas, horários e neve por história e numeração de Toronto separada da casa; saves anteriores permanecem livres. Substitui a orientação inicial à estação e a numeração global do álbum apenas nos pontos descritos na nova spec.
