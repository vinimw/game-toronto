# 0235 · Memória 29 no Kushi ao comprar Sapporo

- Status: implementada
- Área: memorias, ui, assets
- Depende de: 0106 (economia), 0123 (idiomas), 0142 (compra libera memória), 0145 (arquivos pessoais selados), 0183 (Kream e dicas), 0234 (álbum e entrada rara existente)
- Afeta: menu existente do Kushi, catálogo de produtos/preços, memória 29, demonstração do álbum (29 → 30), textos/camadas/fonte e deploy
- Specs lidas: INDEX, README, 0142 (Second Cup), 0183 (Kream), 0234; aprovação local da arte 29 (0196).

## Decisão e justificativa
Usar a interação existente `sake-bar-kushi:entrance`. Menu com Asahi por $5 e Sapporo por $4: a frase do dono cita cerveja $5 e depois especifica Sapporo $4, portanto Asahi recebe $5. Produtos distintos no catálogo central, ambos consumidos com o boost de bebida existente. Só compra comprometida de Sapporo no Kushi libera a memória pessoal 29, raridade rara, tipo Toronto. Sem janela de horário: o dono não pediu. Saldo insuficiente, Asahi, cancelamento ou compra em outro local não liberam.

Usar a arte e traduções aprovadas de `Documents/jobs/game-toronto/assets/memories/29.png` e `29.json`, preservando originais. Preparar derivado sem texto de mensagem para composição localizável, mantendo identidade e layout vinho/lanterna do Kushi. Reutilizar a entrada rara existente e animações ambientais discretas. O álbum conserva IDs e números pessoais; a demonstração passa para 30. Uma dica aponta ao estabelecimento e menciona a compra correta.

## Alternativas
Não usar o produto genérico beer: ele não distingue marcas nem condições de desbloqueio. Não mudar os preços ou bares restantes. Não criar outro ponto ou uma aura de memória no chão, pois a compra é o gatilho. Não reescrever traduções nem publicar arte/texto pessoal em claro. Não expandir mapa ou alterar fachada.

## Validação
Compra correta, compra de Asahi, saldo insuficiente, evento não comprometido/local errado, idempotência, persistência, álbum/raridade/idiomas, menu desktop/touch, entrada rara e layout responsivo. Build e verificador Pages; PR para revisão e link local, sem merge.

## Resultado
Implementado com a interação existente, compras centralizadas e desbloqueio persistente uma única vez. O derivado mantém o título pintado, remove apenas a mensagem para texto editável e usa luz de lanterna, brilho do bambu e bolhas discretas; respeita movimento reduzido. Originais permanecem intactos e só arte/textos selados vão ao repositório.

Validação: 1.244 testes JavaScript aprovados, incluindo os cinco novos testes de compra/desbloqueio; build de produção e verificador Pages aprovados. Chrome desktop e simulação touch verificam cancelamento, Asahi, Sapporo, saldo insuficiente, persistência, entrada rara e PT/EN/KO. Ajuste responsivo garante texto em largura contínua no celular. Sem alteração 3D ou expansão do mapa; FPS em aparelho móvel físico não medido.

## Revisão solicitada: arte viva após a entrada
O dono pediu movimento contínuo mais perceptível. Separar os traços originais do peixe, ondas e bambu em camadas, recompondo apenas o fundo sob esses desenhos para que realmente se movam, sem duplicação estática. Lanterna ganha halo que cresce e diminui, luz quente no ambiente e pequenos pontos de luz. Movimentos independentes lentos, sem cobrir texto ou alterar personagens. Alternativa descartada: apenas aumentar o brilho global, que não animaria os desenhos. Mantém movimento reduzido e enquadramento móvel.

Validação da revisão: 43 testes direcionados aprovados, build e Pages aprovados. Chrome confirma as cinco camadas/halo com transformações ou opacidade mudando após a entrada, enquadramento desktop/celular e animações desligadas com movimento reduzido; nenhum erro de página.

## Notas posteriores
- 0236 integra a memória 13 no slot antes vazio e reutiliza a preparação de som/fluxo de compra; Kushi e memória 29 preservados.

- 0237 reserva o slot 30 para a memória pessoal e move a demonstração ao 31, preservando IDs e memória 29.
