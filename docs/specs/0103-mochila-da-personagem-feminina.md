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
- `npm test`: JavaScript concluído; importador geográfico ainda em execução ao preparar a PR.
