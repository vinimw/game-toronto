# 0117 · Personagem sentado em frente ao Tim Hortons

- Status: implementada
- Área: personagem, assets, render, performance
- Depende de: 0005 (assets/progresso), 0018 (streaming), 0082 (personagem fictício e composição da Yonge).
- Afeta: personagem ambiental do setor Broadway; carregamento e descarte do setor; allowlist de publicação.

## Decisão e motivo

Substituir a figura procedural da calçada pelo GLB sentado fornecido em `assets/homeless`, preservando a identidade visual das referências locais. Otimizar a malha de aproximadamente 1,5 milhão de triângulos e refazer o atlas por bake. Criar papelão, copo, manta enrolada e bolsa de tecido como geometria autoral independente, com as cores/proporções das imagens fornecidas.

Personagem ambiental fictício, estático, sem diálogo, interação, skeleton, animação ou ligação com as entregas. Manter posição e orientação existentes em frente ao Tim Hortons, ajustando o apoio à calçada e a área de colisão ao conjunto.

O asset só baixa ao preparar o setor da Broadway. A montagem aguarda o GLB para não trocar uma figura provisória com o jogador olhando. Recursos da malha/texturas são descartados ao descarregar o setor; requisições e retry usam o carregador existente.

## Alternativas

Descartados publicar o original de 58,6 MB, usar um recorte plano da imagem ou manter a figura de esferas. A pose sentada já está no modelo; rig e animação adicionariam complexidade sem pedido do dono.

## Referências lidas

INDEX, 0005, 0018, 0082; pipeline de assets e `docs/art/asset-licenses.md`. Imagens do pacote fornecido em `assets/homeless` como referência de aparência; nenhuma imagem do Google é usada.

## Resultado

- GLB original: 58.581.044 bytes, 1.498.512 triângulos e três texturas 4096². Derivação: **2.797.848 bytes, 44.935 triângulos e três texturas 1024²**, altura sentada de 1,10 m. Redução de aproximadamente 97% dos triângulos e 95% do arquivo; texturas de ~256 MiB para ~16 MiB com mipmaps.
- `tools/art/build_street_resident.py` solda vértices, remove UVs antigos da cópia, reduz a malha, valida faces, suaviza normais e faz bake PBR. Uma faixa contínua de UV é dedicada ao rosto/gorro para preservar olhos e expressão; a primeira tentativa de 30 mil triângulos foi descartada por perda visual. O original não é alterado.
- Papelão com dobras e bordas corrugadas; copo afunilado com tampa; manta enrolada com espiral e tiras; bolsa com bolsos, abas, alças e costuras. Props autorais em um mesh com cores por vértice e grão procedural de 128²: 4.684 triângulos em High, 2.588 em Low. Conjunto visível em High: 49.619 triângulos e dois draws por passada.
- Mantidos o ponto `[5332.9, -6352.5]` e a orientação −1,35 da figura anterior; apoio sobre a calçada, sombra por qualidade e uma colisão que cobre o personagem e os pertences. Geografia/fachada do Tim Hortons preservadas.
- Download do GLB na preparação paralela apenas do setor `toronto:26:-32`; montagem espera a decodificação, e o descarte libera geometria, materiais, texturas e ImageBitmaps. Sem cache de objetos GPU fora do setor nem figura procedural provisória.
- `?spawn=tim-hortons-resident` abre com o jogador ao lado, com o NPC visível. Originais e imagens de referência permanecem fora do git. Autoria/licença do GLB fornecido não informadas; registro em `docs/art/asset-licenses.md`.

## Validação

- 19 testes focados passaram: orçamento de malha/arquivo/texturas, props High/Low, ativação seletiva, posição, colisão e descarte único dos recursos.
- 662 testes JavaScript passaram via `npm test`; a fase demorada de reimportação geográfica foi interrompida antes de incorporar novos dados da main. Não é declarado passe da suíte Python completa; esta PR não modifica geografia.
- Main incorporada até `073decf` (Union/performance e Riverdale), preservando os novos spawns. Após a integração, **678 testes JavaScript passaram**, sem falhas.
- Build de produção e verificador Pages passaram novamente após integrar a main.
- Revisão comparativa original/otimizado, frontal/lateral/traseira. Desktop e viewport mobile: um único NPC, spawn caminhável, colisão válida, zero erros JavaScript e de assets nas vistas finais. Evidências em `artifacts/reviews/street-resident-0115/`.
- Streaming no navegador: oito recursos liberados ao sair do bairro; uma única instância ao voltar. Sem duplicação. FPS observado nas capturas: ~54–56 no desktop com viewport mobile emulado; não é medição em aparelho móvel físico.
- Não foram alterados diálogos, missões, entregas, inventário, mapas ou animações do jogador.
