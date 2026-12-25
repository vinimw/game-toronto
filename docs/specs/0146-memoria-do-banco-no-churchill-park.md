# 0146 · Memória 08: banco de praça no Sir Winston Churchill Park

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-25
- **Área:** memorias, render, mapa-dados
- **Depende de:** 0142 (memória 07), 0143 (escultura própria no corredor), 0145 (lembranças criptografadas), 0123 (idiomas)
- **Afeta:** 0125 (bloco 8 do álbum); `src/park-bench.js`, `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/toronto-corridor.js`, `src/spawn-link.js`, `tools/art/build_park_postcard.py`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0123, 0142, 0143, 0145

## Contexto
O dono quer a oitava lembrança num banco de praça virado para a rua, no Sir Winston Churchill Park (x 4425 m E, z -3466, junto da Spadina Rd). A arte e os textos (`8.jpeg`, `8.json`) estão na pasta do dono e entram selados, como manda a 0145.

## Decisão
1. **O banco** é o de ferro e madeira de `dressing-props.js`, num módulo próprio (`src/park-bench.js`) no padrão do `couch-monster.js`: um mesh, obstáculo sólido e caixa de câmera, desenhado só no setor `toronto:22:-18`. Fica de frente para a Spadina Rd, em ângulo reto com ela.
2. **O ponto de memória** fica 1,5 m na frente do assento (chão livre), raio 3,5 m. `memories.js` ganha `at: [x, z]` (metros locais da cidade) para lembranças do corredor: o setor pode ainda não estar construído quando o mundo nasce, então o `canWalk` não vale e o ponto é aceito como está.
3. **Álbum:** número 8, o próximo livre (1 a 7 usados; 15 é a demo).
4. **Arte, montada como a da 0142:** `tools/art/build_park_postcard.py` parte do cartão do dono (`8.jpeg`) e grava a cena inteira sem as palavras (`park-scene`: pergaminho, selo e ramo ficam; o texto, a moldura da etiqueta, o divisor e os corações saem e o jogo os desenha), o casal no oval (`park-illustration`) e as camadas que se mexem sobre ele: `leavesl` e `leavesr` (a folhagem balança), `tassel` (a borla da flor do cabelo), `glow` (sol entre as folhas e rubor, mistura *screen*) e `blink` (os quatro olhos piscam). A capa do álbum sai do mesmo desenho. O texto do cartão não é copiado: é do jogo, em inglês, português e coreano, vindo do `8.json`. Tudo selado com `npm run memories -- lock` (66 arquivos).
5. **Teste:** `?spawn=memory-bench` põe a personagem 3,2 m na frente do banco, dentro do raio.

## Alternativas consideradas
- Âncora lat/lon: o `canWalk` a descartaria pelo mesmo motivo.
- Cartão com só o oval e a imagem parada (primeira versão desta PR): o dono pediu mais detalhe e animação.

## Impactos e riscos
- 8 arquivos selados novos (~290 KB), baixados só depois do código de acesso; o cartão abre a cena e as camadas daquela lembrança.
- Margem do texto: o pergaminho termina em 94,4% da largura do cartão, então o texto para em ~88,8% (padding direito de 11,2cqw), com os sublinhados do último parágrafo dentro dela, em inglês, português e coreano.
- Em telas estreitas o cartão mostra só o oval, encaixado, com as camadas por cima (`memory.css`, bloco da 0146).
- O coreano usava 13 letras que a fonte não tinha: o subconjunto da Gamja Flower (OFL) foi refeito com `tools/art/build_memory_font.py` (327 letras, 25 KB).
- A pasta `assets/memory-uploads/` do dono precisa de `memory-texts.json` com a entrada `park-bench` e das duas imagens novas, para o servidor de desenvolvimento e para `lock` em outro computador.

## Validação
- Testes: `tests/park-bench.test.js`, `memories.test.js`, `memory-lock.test.js` (60 arquivos selados).
- No jogo (desktop e mobile): banco na grama, botão E no raio, cartão aberto em inglês, português e coreano, álbum com 9 blocos.
