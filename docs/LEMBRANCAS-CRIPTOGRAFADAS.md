# Lembranças criptografadas

As imagens e os textos das lembranças do dono (as seis da casa, a do Second Cup, a do banco no Churchill Park e a do Loblaws) não ficam no repositório em texto claro. O que vai para o git e para o site são arquivos selados com AES-256-GCM em `public/assets/memories/locked/`. A chave abre só depois que o jogador digita o código de acesso (spec 0145).

## Chaves

- `GAME_ACCESS_CODE`, secret do GitHub: o código que o jogador digita (spec 0135).
- `MEMORY_KEY`, secret do GitHub: a chave que sela as lembranças, 32 bytes em base64. Fica também em `assets/memory-uploads/memory.key`, na pasta principal do projeto (o git ignora `/assets/`). **Guarde uma cópia fora do computador**: sem ela, as lembranças seladas não abrem mais.

Trocar o código não exige selar nada de novo: o site guarda a chave selada com o código. Trocar a `MEMORY_KEY` exige `npm run memories -- lock` e um novo commit.

## Pasta do dono (`assets/memory-uploads/`)

- `memories/` e `memories/album/`: as imagens, como antes.
- `memory-texts.json`: os textos das nove lembranças, nos três idiomas.
- `memory.key`.

O servidor de desenvolvimento lê essa pasta. Sem ela, as lembranças aparecem como "A locked memory".

## Rotinas

- **Mudou uma imagem ou um texto:** edite na pasta, rode `npm run memories -- lock` e faça o commit de `public/assets/memories/locked/`. Só os arquivos que mudaram são selados de novo.
- **Lembrança nova:** acrescente os arquivos em `memories/`, o texto em `memory-texts.json`, a lista de camadas em `src/memory-art.js` (`LOCKED_FILES`) e a entrada em `src/memories.js` com `texts:LOCKED_TEXTS`. Depois, `lock`.
- **Outro computador:** coloque a chave em `assets/memory-uploads/memory.key` e rode `npm run memories -- unlock`.
- **Letra coreana:** `tools/art/build_memory_font.py` lê o `memory-texts.json`.

Sem a chave, os testes usam textos inventados e os que dependem dos textos reais são pulados.

## O que isto protege

O site publicado e o repositório mostram só bytes selados. Quem não tem o código não vê imagens nem textos novos. **Não protege** o que já foi publicado em claro antes: as imagens antigas da cama e da varanda e os textos antigos estão no histórico do git, e as imagens do endereço `https://viniciusweber.com.br/toronto/` seguem abertas até serem removidas de lá. Quem tem o código e a chave abre tudo, e quem abre o jogo com o código pode ler a chave no navegador.


## Catálogo local após atualizar o projeto (0243)
O servidor de desenvolvimento conserva os textos e imagens locais existentes, mas completa entradas/arquivos ausentes usando as versões aprovadas seladas e a chave local já configurada. Isso não altera as regras de coleta nem o save. `npm run memories -- unlock` também passa a acrescentar IDs de texto ausentes, preservando entradas personalizadas. Sem conteúdo disponível, o desenvolvimento informa que o conteúdo não carregou, em vez de dizer que a descoberta está bloqueada. A proteção e o fluxo do site publicado continuam os mesmos.
