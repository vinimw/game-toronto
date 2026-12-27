# 0213 · Memória 23 no calçadão de Woodbine Beach, com o canteiro de girassóis

- **Status:** implementada (validação do dono pendente; o ponto exato será refinado por ele)
- **Data:** 2026-12-27
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0131 (Woodbine Beach, região própria só por metrô), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0166 (tipos), 0183 (dicas pagas), 0188 e 0194 (dica e rota próprias), 0192 (modelo: memória 20)
- **Afeta:** `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/woodbine-memory.js`, `src/woodbine-art.js`, `src/regions.js`, `src/main.js`, `src/hints/hint-list.js`, `tools/art/build_woodbine_postcard.py`, `tools/audit-routes.mjs`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0131, 0192, 0194, 0199

## Contexto
O dono mandou a lembrança 23 (`23.png`/`.json`): a caminhada até Woodbine Beach, o café e o girassol que ele fotografou no calçadão. Pediu um ponto perto da praia e disse que refina depois. Não disse o tipo: usei **normal**.

## Decisão
1. **A praia já é jogável** (0131), mas é uma região própria: não há ruas ligando a praia à cidade (a etapa de cidade contínua foi cancelada). Chega-se a pé só dentro dela; da cidade, só pelo metrô (Linha 2, estação Woodbine). Não construí área nova.
2. **Ponto:** o calçadão (a ilustração mostra calçadão, banco, árvores e a areia curvando para o lago à direita) no trecho entre a Bathing Station e Kew Beach onde a areia encosta no calçadão: `WOODBINE_MEMORY` = 395,35 L; 326,53 N (metros locais da praia), a ~340 m da chegada na areia. Fica em `src/woodbine-memory.js` com a direção do calçadão (`WOODBINE_WALK`): mudar o ponto move o canteiro e os links de teste juntos.
3. **Canteiro de girassóis** (`sunflowerPlanter`, em `woodbine-art.js`): caixa de madeira com terra, cinco girassóis voltados para o lago, ao lado do calçadão, para dar um lugar visível à memória; tem colisão.
4. **Cartão inteiro** (como a memória 20): `woodbine-scene` (sem palavras, a água refeita), `woodbine-illustration` (sem a borla dela) e sete camadas: `sparka`/`sparkb` (brilhos no lago), `sun` (as pétalas), `leaves`, `tassel`, `glow`, `blink`. As palavras ficam sobre o lago, à direita. Textos do `23.json` em PT/EN/KO, selados (0145).
5. **Destaque de proximidade** (0153), raio 4 m, sem interação própria. Links de teste: `?spawn=memory-woodbine` (a ~3 m) e `?spawn=memory-woodbine-far` (~24 m), como entradas da região.
6. **Álbum:** número 23, tipo `toronto`. A demonstração passa para o bloco 24 (`ALBUM_SLOTS=24`; 21 e 22 vêm em outras PRs).
7. **Dica paga:** `woodbine`, com `go.region`. Na cidade a rota leva à estação de metrô mais próxima e o cartão diz para pegar a Linha 2 até Woodbine; ao chegar na praia a rota passa a ser o ponto, no calçadão. A auditoria de rotas ignora dicas de outra região. O texto é meu, na voz dele, e precisa da confirmação do dono.

## Alternativas consideradas
- Ligar a praia a pé à cidade: cancelado na 0131 (4,3 km de ruas); não é o pedido.
- Interação própria (fotografar o girassol): ele não pediu.

## Impactos e riscos
- A fonte coreana não tem 15 letras do texto novo (견 굽 꼈 끈 발 벌 변 산 센 욱 쥐 쪼 폰 푸 휴): até refazer o subconjunto elas saem na fonte do sistema. Comando, que usa todos os textos do `memory-texts.json`, para quem entrar por último na main rodar de novo: `MEMORY_ART_DIR=<pasta> python3 tools/art/build_memory_font.py GamjaFlower-Regular.ttf` (fonte OFL do repositório google/fonts).
- `texts.json.enc` e `memory-font-letters.txt` são binário/arquivo único: quem entrar por último na main refaz `npm run memories -- lock` com todos os textos.
- Arquivos do dono (`assets/memory-uploads`) ganham `woodbine-*`, `album/woodbine.webp` e a entrada `woodbine`; neste PR foram feitos numa cópia, a pasta principal não foi alterada: depois do merge, `npm run memories -- unlock` os traz da pasta selada.

## Resultado
*(a preencher após a validação no navegador)*

## Notas posteriores
*(append-only)*
