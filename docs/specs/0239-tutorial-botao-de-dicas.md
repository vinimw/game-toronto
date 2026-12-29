# 0239 · Tutorial apresenta o botão de dicas

- Status: implementada
- Área: ui, controles, memorias
- Depende de: 0182 (tutorial inicial), 0180 (lembrete após cama), 0183 (dicas pagas), 0238 (Config/admin atual)
- Afeta: roteiro/estado do tutorial, botão da lâmpada, destaque visual, replay e saves em andamento
- Specs lidas: INDEX, README, 0182, 0180, 0183 (seção dicas pagas), 0218 (guia por personagem).

## Decisão e justificativa
Adicionar duas etapas antes da dica final da cama: ela destaca a lâmpada no topo ao lado do saldo e pede clique/toque; ele explica, em tom leve, que uma dica custa $15 de dinheiro do jogo, sempre exige confirmação, pode ser custeada com entregas e indica o local no mapa, uma ativa por vez. Valor derivado do catálogo central. O clique durante a lição mostra apenas a explicação: sem pagamento, missão, rota ou desbloqueio. Fora da lição, o botão mantém o fluxo pago existente. Destaque pulsante e pequena legenda com seta identificam o botão; texto para mouse/toque e movimento reduzido preservados.

Etapas participam do tutorial normal e replay; Next continua disponível após a espera de segurança, e Skip mantém destino na cama/sem destravar nada. Versionar o roteiro e migrar índices antigos por IDs da sequência anterior: preservar a etapa equivalente, flags vistas e conclusão de replays, sem reiniciar tutorial em saves antigos. Lembrete após cama cita a lâmpada; usar esse botão dispensa o lembrete para não sobrepor cartões.

## Alternativas
Não inserir apenas texto genérico sem mostrar o botão. Não cobrar automaticamente ou iniciar missão de trabalho no tutorial, pois a primeira memória ainda trava a saída de casa. Não oferecer dica grátis que altere a economia. Não deslocar silenciosamente índices salvos nem reiniciar onboarding de quem já terminou.

## Validação
Sequência/vozes, custo central, clique de demonstração, fallback, skip/replay, migração de etapas antigas/conclusão e flags; estado de dicas/saldo/missões intactos. Navegador desktop/touch: botão destacado e acessível, explicação sem cobrança, continuidade até cama/replay, fluxo real após tutorial e movimento reduzido. Testes relevantes, build e Pages. PR e link local para revisão, sem merge.

## Resultado
Duas etapas novas antes da cama, presentes no onboarding e no replay, com vozes alternadas e o mesmo desenho de personagens. Lâmpada destacada, seta e legenda Hints; durante a explicação o chip da cama fica temporariamente oculto para não disputar espaço no celular, voltando ao concluir. Clicar/tocar a lâmpada mostra a explicação e cliques repetidos nela durante a lição não abrem pagamento nem missão. Após a lição o fluxo real segue igual. Lembrete após a cama aponta o mesmo botão e é dispensado ao abri-lo.

Roteiro versão 2: saves antigos mapeados pelo ID de sua etapa anterior, inclusive quando uma jornada é importada com o jogo aberto; flags vistas/conclusão preservadas. Não reinicia tutorial em save antigo sem onboarding. Skip e fallback de 8 s mantidos, sem destravar a casa ou coletar a cama. Nenhum asset, dependência ou custo novo de dica.

Validação: 1.261 testes JavaScript completos aprovados, sem skips; 51 direcionados aprovados após o ajuste final da apresentação. Build e Pages aprovados. Chrome testou início novo até as etapas de dicas, lâmpada acessível sem sobreposição, clique/toque, prévia sem cobrança/missão, reload na lição, continuação até a memória da cama, lembrete sem sobrepor o diálogo real, confirmação de $15/cancelamento sem débito, replay e movimento reduzido. Capturas em artifacts/reviews/tutorial-hints (ignoradas). Celular físico não testado. PR para revisão, sem merge.


## Notas posteriores

- 0240: [Introdução guiada de Toronto](0240-introducao-guiada-de-toronto.md) adiciona sequência obrigatória somente em jornadas novas, acesso progressivo às memórias/dicas, horários e neve por história e numeração de Toronto separada da casa; saves anteriores permanecem livres. Substitui a orientação inicial à estação e a numeração global do álbum apenas nos pontos descritos na nova spec.
