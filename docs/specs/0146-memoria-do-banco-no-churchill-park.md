# 0146 · Memória 08: banco de praça no Sir Winston Churchill Park

- **Status:** em andamento (falta refazer a fonte coreana)
- **Data:** 2026-12-25
- **Área:** memorias, render, mapa-dados
- **Depende de:** 0142 (memória 07), 0143 (escultura própria no corredor), 0145 (lembranças criptografadas), 0123 (idiomas)
- **Afeta:** 0125 (bloco 8 do álbum); `src/park-bench.js`, `src/memories.js`, `src/memory-art.js`, `src/toronto-corridor.js`, `src/spawn-link.js`, `tools/art/build_park_postcard.py`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0123, 0142, 0143, 0145

## Contexto
O dono quer a oitava lembrança num banco de praça virado para a rua, no Sir Winston Churchill Park (x 4425 m E, z -3466, junto da Spadina Rd). A arte e os textos (`8.jpeg`, `8.json`) estão na pasta do dono e entram selados, como manda a 0145.

## Decisão
1. **O banco** é o de ferro e madeira de `dressing-props.js`, num módulo próprio (`src/park-bench.js`) no padrão do `couch-monster.js`: um mesh, obstáculo sólido e caixa de câmera, desenhado só no setor `toronto:22:-18`. Fica de frente para a Spadina Rd, em ângulo reto com ela.
2. **O ponto de memória** fica 1,5 m na frente do assento (chão livre), raio 3,5 m. `memories.js` ganha `at: [x, z]` (metros locais da cidade) para lembranças do corredor: o setor pode ainda não estar construído quando o mundo nasce, então o `canWalk` não vale e o ponto é aceito como está.
3. **Álbum:** número 8, o próximo livre (1 a 7 usados; 15 é a demo).
4. **Arte:** `tools/art/build_park_postcard.py` recorta do cartão do dono o oval do casal (680×880, transparente fora do oval) e a capa do álbum (840×600). O texto do cartão não é copiado: é texto do jogo, em inglês, português e coreano, vindo do `8.json`. Tudo selado com `npm run memories -- lock`.
5. **Teste:** `?spawn=memory-bench` põe a personagem 3,2 m na frente do banco, dentro do raio.

## Alternativas consideradas
- Âncora lat/lon: o `canWalk` a descartaria pelo mesmo motivo.
- Usar o cartão inteiro como `scene`: o texto em português ficaria desenhado na imagem, fora das regras de idioma.

## Impactos e riscos
- 2 arquivos selados novos (~140 KB), baixados só depois do código de acesso.
- O coreano usa 13 letras que a fonte atual não tem: é preciso refazer o subconjunto com `tools/art/build_memory_font.py` e a Gamja Flower (OFL). Até lá o teste da fonte falha.
- A pasta `assets/memory-uploads/` do dono precisa de `memory-texts.json` com a entrada `park-bench` e das duas imagens novas, para o servidor de desenvolvimento e para `lock` em outro computador.

## Validação
- Testes: `tests/park-bench.test.js`, `memories.test.js`, `memory-lock.test.js` (60 arquivos selados).
- No jogo (desktop e mobile): banco na grama, botão E no raio, cartão em inglês aberto, álbum com 9 blocos.
