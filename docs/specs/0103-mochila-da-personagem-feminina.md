# 0103 · Mochila da personagem feminina

- Status: implementada
- Área: personagem, assets, render, performance
- Depende de: 0005, 0014, 0063, 0065; rig e compartilhamento do avatar entre seleção e jogo.
- Afeta: carregamento e aparência da personagem feminina; distribuição dos assets.

## Contexto e decisão

Usar a mochila fornecida em `assets/backpack1` nas costas da mulher, tanto na seleção quanto no jogo. Exportar uma cópia leve em GLB, com texturas de 1024 px, preservando o original. Prender ao osso Spine após medir a personagem para acompanhar as animações sem alterar altura, colisão ou câmera.

## Justificativa e alternativas

O original tem quase dois milhões de triângulos e texturas 4096 px, inadequados para o jogo. Uma mochila estática ligada ao tronco preserva os movimentos existentes sem outro skeleton ou simulação. Foram descartados manter o original pesado, prender ao mundo e alterar o GLB original da personagem.

## Referências lidas

Specs 0005, 0014, 0063 e 0065; pipeline de assets e registro de licenças.

## Resultado

- Mochila em `public/assets/characters/backpack1.glb`: 15.981 triângulos, 1.623.468 bytes, três texturas 1024² (~16 MiB com mipmaps, contra ~256 MiB das três texturas 4096² originais). Uma malha/material a mais por mulher, sem skeleton adicional.
- `tools/art/build_backpack.py` solda os vértices duplicados nas costuras, simplifica, cria UVs e faz bake de cor, rugosidade e normais. A soldagem evita os artefatos triangulares observados na primeira exportação.
- Ligação ao Spine em espaço de bind; cada avatar recebe sua transformação, compartilhando os recursos gráficos como o corpo. Acessório segue sombras do perfil de qualidade. As medidas do corpo são tomadas antes de acrescentá-lo.
- Download obrigatório com cache/progresso real e retry existentes. Seleção e entrada direta incluem os bytes da mochila; o homem continua independente. O handoff reutiliza o mesmo avatar.
- Fonte fornecida pelo usuário; autor e licença de redistribuição não informados, registrados em `docs/art/asset-licenses.md`. Original e fotos não são versionados.

## Validação

- 564 testes JavaScript passaram; os 30 testes de personagem/mochila foram repetidos após a exportação final e passaram.
- `npm run build` e `node tools/check-pages-dist.mjs` passaram.
- Exportação visual local em `artifacts/reviews/backpack-0103/`: idle, caminhada e corrida no jogo em 1440×900 e 390×844, além da seleção; zero erros JavaScript. Chrome desktop: 60 FPS ao final da captura; viewport mobile emulado: 38 FPS. Esses números não representam medição em aparelho móvel físico.
- Smoke test seleção → jogo: mulher selecionada, mochila requisitada uma única vez, jogo visível e zero erros JavaScript.
- Nenhuma expansão do mapa ou alteração da geografia. Comparação visual frontal, lateral e traseira com o modelo fornecido; GLB e animações originais da mulher preservados.
- `npm test`: 564 testes JavaScript passaram na implementação inicial. A reimportação completa da geografia foi interrompida nesta revisão para liberar recursos do preview; não houve mudanças geográficas. Não é declarado passe da suíte Python completa.

## Revisão · Tirar e colocar a mochila

Pedido adicional na mesma PR: ações `Take off backpack` e `Put on backpack` em Config → Actions. Movimento curto das mãos até as alças, deslocamento da mochila até a lateral e desaparecimento progressivo; colocar percorre o movimento inverso. Materiais clonados por personagem para não alterar a mochila de outra instância. Sem objetos inventados de onde retirar a mochila, clipe externo ou dependência adicional. Caminhar cancela a ação em 0,3 s, retornando ao estado anterior sem troca abrupta. Outras ações e gestos ociosos aguardam o término. Depende também de 0061/0062 (ações e interrupção dos gestos).

Botão temporário `Test: take off backpack` / `Test: put on backpack` na tela da mulher, solicitado para validar o movimento. Alterna conforme o estado, bloqueia disparos sobrepostos e respeita modais/transporte. Marcado no código e CSS para remoção após aprovação; as ações em Config permanecem.

Validação da revisão: 31 testes direcionados de personagem/mochila passaram, incluindo caminho inverso, fade contínuo, interrupção suave, estado após reset e isolamento de material. Smoke test real pelo botão temporário em desktop e viewport mobile: tirar e recolocar concluídos, zero erros JavaScript; capturas e vídeos locais em `artifacts/reviews/backpack-0103/`.

Validação final desta revisão: **565 testes JavaScript passaram** (`node --test --test-concurrency=4 tests/*.test.js`); build e verificador Pages passaram. A execução paralela sem limite foi interrompida durante a concorrência com a reimportação geográfica; a repetição limitada concluiu sem falhas. O botão temporário foi validado por clique em desktop e viewport mobile, nas duas direções.

## Aprovação · Uso futuro em trabalhos de entrega

Botão temporário removido após avaliação do dono. As ações permanecem em Config → Actions e na API da personagem: `removeBackpack()` / `wearBackpack()`, com `canRemoveBackpack` / `canWearBackpack` para verificar disponibilidade e `backpackBusy` / `backpackWorn` para acompanhar conclusão e estado.

**Notação para entregas futuras:** reutilizar essas ações ao retirar/guardar encomendas. A tarefa deve aguardar `backpackBusy === false` antes de avançar e conferir `backpackWorn` para distinguir conclusão de cancelamento por movimento. Tirar/colocar a mochila é apenas uma animação; não modifica inventário, entrega, recompensa ou progresso. A integração com trabalhos de entrega fica para a respectiva spec, sem adicionar regras de missão nesta PR.

Validação após remoção do botão: 15 testes de mochila/seleção passaram; build e verificador Pages passaram. Referências ao botão e seu CSS removidos integralmente.

## Notas posteriores · 0107

A [spec 0107](0107-mochila-do-personagem-masculino.md) estende ao homem a mochila e as ações de tirar/colocar. Ambos compartilham o GLB, com estado/material independentes e ajuste próprio para o rig Mixamo.

A revisão da [spec 0107](0107-mochila-do-personagem-masculino.md) substitui o cancelamento da mochila por movimento: tirar/colocar agora conclui durante caminhada/corrida nos dois personagens. Reset/teleporte explícito preserva o estado anterior.

## Notas posteriores
*(append-only)*
- 2026-12-22: spec 0106 (V16–V18) — a mochila passa a ficar guardada fora de missões e é vestida ao pegar o item da entrega e retirada quando o item sai da mochila (`setBackpackWorn` instantâneo no início da cena).
