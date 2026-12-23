# 0067 · Jogo todo em inglês

- **Status:** implementada
- **Data:** 2026-12-13
- **Área:** ui, processo
- **Depende de:** 0065
- **Afeta:** 0065 (o resto do jogo deixava de ser em inglês), todas as telas, testes com texto
- **Specs lidas antes de começar:** 0065, 0066

## Contexto
A seleção de personagem (0065) é em inglês e o resto do jogo em português. O usuário pediu tudo em inglês e uma regra para isso valer sempre.

## Decisão
- Todo texto visível ao jogador passa para inglês, com formatação `en-CA` (ponto decimal); `<html lang="en">`.
- Os nomes "Toronto Live" (jogo) e "Game Toronto" (logo da seleção) não mudam.
- Regra permanente em `.claude/rules/english-only.md`, citada em `CLAUDE.md` e `AGENTS.md`, com um teste que acusa português em `index.html` e `src/`.
- Substituição direta dos textos, sem camada de tradução.

## Alternativas consideradas
- Sistema de idiomas (i18n) com português e inglês — não foi pedido; o jogo terá um idioma só.
- Só a regra, sem teste — depende de alguém lembrar.

## Impactos e riscos
Textos em inglês mudam de tamanho: conferir HUD, menu, mapa e álbum no desktop e no celular. Memórias salvas guardam o identificador, não o texto. Specs, documentação e ferramentas de revisão (`tools/`) seguem como estão.

## Resultado
Textos traduzidos em `index.html` e em `src/` (HUD, menus, ajuda, Config, álbum, mapa, metrô, chegadas, memória, carregamento, erros, placas desenhadas); regra em `.claude/rules/english-only.md`, citada em `CLAUDE.md` e `AGENTS.md`; `tests/english-only.test.js`; testes que comparavam textos atualizados. `npm test` (337), build e `check-pages-dist` passam; HUD, ajuda, Config, álbum e mapa capturados em desktop e celular emulado (Chromium headless). Telas raras (erros de download, metrô, chegadas) não foram abertas. O teste cobre só textos com acento ou palavras portuguesas comuns: uma palavra isolada sem acento pode escapar. O usuário testa no celular antes de aprovar.

## Notas posteriores
- [0123](0123-postcard-da-memoria-da-cama.md): as memórias do dono ganham versões em português e coreano, só em `src/memory-texts.js`; o inglês segue padrão.
