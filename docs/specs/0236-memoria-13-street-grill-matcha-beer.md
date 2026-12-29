# 0236 · Memória 13 no Street Grill Bar com Matcha Beer

- Status: implementada
- Área: memorias, ui, assets
- Depende de: 0106, 0123, 0142, 0145, 0234, 0235; arte aprovada local 0150
- Afeta: menu Street Grill, produtos, memória 13, dicas, catálogo selado, fonte coreana e deploy
- Specs lidas: INDEX, README, 0142, 0145, 0234, 0235; arte/textos 13 aprovados pelo dono.

## Decisão e justificativa
Acrescentar Matcha Beer ao menu existente do Street Grill Bar (20 Baldwin St), por $8, preço explicitamente aprovado pelo dono na revisão. Manter meal e soft-drink. Apenas compra comprometida de Matcha Beer nesse local desbloqueia a memória 13, lendária, uma vez por jornada. Reutilizar consumo/boost de bebida e entrada lendária existentes. Sem gatilho de proximidade ou horário novo.

Preservar 13.png/13.json originais e traduções aprovadas. Derivar arte sem mensagem pintada para composição acessível e localizável, mantendo o restaurante/casal/título e decoração. Acrescentar animações ambientais de luz quente e neve na janela, respeitando movimento reduzido e celular. Somente arquivos pessoais selados no git. A memória ocupa o slot 13 vazio; outros números/IDs ficam iguais.

## Alternativas
Não liberar com refeição, refrigerante ou Matcha de café: o dono especificou Matcha Beer. Não criar outro ponto de interação nem redesenhar o cartão aprovado. Não renumerar o álbum nem mudar entrada lendária de outras memórias.

## Validação
Preço/menu, compra exata/local correto, saldo insuficiente, repetição e persistência, catálogo/raridade/dica, idiomas e layout desktop/touch, build e Pages. Nova PR para revisão, sem merge antes de aprovação.

## Resultado
Implementada no slot 13, lendária, com compra de Matcha Beer por $8 e boost existente de bebida. Menu preserva Meal e Soft drink. Cartão mantém a composição aprovada de restaurante/linho, mensagem nativa e traduções originais; neve limitada à janela, luzes e vela respiram. Versão móvel usa recorte do casal e texto em fluxo com 17 px, inclusive deitado; movimento reduzido deixa as camadas estáticas. Os 7 arquivos pessoais novos somam cerca de 752 KiB selados; a fonte coreana passou a 532 caracteres (34.844 bytes). O verificador Pages reconhece o nome público Street Grill Bar como título de estabelecimento, sem dispensar a verificação dos parágrafos privados.

Validação: 111 testes direcionados e 1.249 testes na suíte JavaScript completa aprovados, sem skips; depois dos ajustes finais de CSS, mais 20 testes direcionados aprovados. Build e Pages aprovados com a pasta de arte desta task. Chrome desktop e touch verificaram menu, compra de refrigerante sem desbloqueio, compra correta, saldo insuficiente, persistência, entrada lendária e movimento reduzido. Conferência final de layout em 9 combinações (desktop, celular e paisagem × EN/PT/KO), sem sobreposição ou texto fora do cartão. Arte original e JSON aprovados intactos, derivados e textos em claro apenas na pasta ignorada. Sem alterações no mapa/3D; aparelho móvel físico/FPS não medidos. PR para revisão, sem merge.

## Revisão aprovada: preço
O dono aprovou a memória e fixou Matcha Beer em $8. Preço próprio no catálogo central (`matchaBeer`); cerveja genérica permanece $4. Testes de saldo e débito ajustados para o novo limite.

## Notas posteriores
- 0237 acrescenta a memória 30 rara e um terceiro bloco/página de demonstração; memória 13 e preço de Matcha Beer permanecem iguais.
