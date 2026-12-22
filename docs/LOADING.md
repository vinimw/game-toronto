# Carregamento real

Spec: [0005](specs/0005-carregamento-real-com-progresso.md). Objetivo: a tela de
loading só some quando o jogador pode ver o entorno completo, e o progresso
mostrado é **medido** (bytes lidos, trechos montados, programas compilados),
nunca uma animação por tempo.

## Fluxo

```mermaid
flowchart TD
  A[Página abre: tela de loading já visível] --> B[Avatar aprovado, 9,3 MiB, com bytes reais]
  B --> C[Toronto: monta o mundo, compila, 4 renders de aquecimento]
  C --> D[Jogo liberado em Toronto]
  D -->|ociosidade| E[Prefetch dos arquivos do parque, 1 por vez]
  D -->|E no portão| F[Download do que faltar com progresso]
  F --> G[Dados e montagem do mundo]
  G --> H[Todos os trechos que o streaming quer na chegada]
  H --> I[compileAsync + 4 renders N/L/S/O]
  I --> J[Tela some]
```

Fases (`src/loading-progress.js`) e peso na barra: Baixando arquivos 46%,
Montando o mundo 14%, Preparando os arredores 20%, Compilando gráficos 12%,
Primeiro quadro 8%. A fração é monotônica: se uma fase descobre mais trabalho, a
barra espera em vez de recuar. Quando tudo já está em cache, a fase de download
fecha na hora e a barra pula para o restante.

## Peças

| Arquivo | Função |
| --- | --- |
| `tools/asset-manifest.mjs` + `vite.config.js` | Tamanho e versão (SHA-1, 10 hex) de cada arquivo de `public/`, embutidos no JS (`__ASSET_MANIFEST__`). Nenhum arquivo novo em `dist/`. |
| `src/asset-fetch.js` | Único ponto de download: stream com bytes reais, Cache Storage com chave `url?v=<versão>`, retry (3 tentativas, 0 / 0,6 / 1,8 s), cancelamento de download parado (15 s sem bytes), conferência de tamanho, deduplicação, `AssetLoadError` em português. |
| `src/loading-progress.js` | Fases, fração, bytes, velocidade, tempo restante e aviso de conexão lenta. |
| `src/preload-plan.js`, `src/preload.js` | Quais arquivos cada região precisa; download agregado e prefetch em segundo plano. |
| `SceneManager` | Chama `prepareDownloads`, monta, `preparePresentation`, `warmup`; a falha de download deixa a cena atual intacta. |
| `highParkStreaming.primeSurroundings` | Monta todos os setores com `distância ≤ loadRadius` na chegada (mesmo critério do streaming), com até 2 novas tentativas por setor. |
| `WorldStreaming` (`precompile`) | Compila em paralelo (`compileAsync`) os programas de cada setor antes de montá-lo. |
| `src/loading-scene.js` + `src/loading-ride.js` + `src/loading-car.js` + `src/loading-car-worker.js` + `src/loading-screen.css` | Fundo animado do loading com a foto da rua ao pôr do sol em duas camadas (`public/assets/loading/street.webp` e `streetcar.webp`, spec [0107](specs/0107-tela-de-carregamento-animada.md)): o streetcar vem do fundo da rua até a fração real, com aceleração e freada próprias (`loading-ride.js`), desenhado num worker para não travar com a montagem do mundo, loops só com transform/opacity, `prefers-reduced-motion` desliga os loops. |

## Cache entre visitas

Cache Storage (`toronto-live-assets-v1`), sem service worker. Mudou o arquivo,
mudou o `?v=`, então não existe cópia velha; chaves fora do build atual são
podadas na ociosidade. Sem `caches` (contexto inseguro, modo privado) ou com cota
cheia, volta para `fetch` e o cache HTTP do navegador. Arquivos de até 1 MiB
ficam também em RAM (4 MiB no total) durante a sessão.

Prefetch do parque: só com `saveData` desligado e conexão acima de 2G. Se o
jogador chegar ao portão antes de terminar, o loading mostra o restante com
bytes reais (downloads em andamento são compartilhados).

## Erros

- Download: até 3 tentativas; depois a tela mostra o arquivo e o motivo
  ("o servidor respondeu 503" / "sem resposta da rede") com **Tentar novamente**
  (retoma do cache) e **Voltar** (região) ou **Continuar com a personagem
  simples** (avatar, no primeiro carregamento).
- Setor que falha no preparo: 2 novas tentativas; depois o jogo libera e o
  streaming tenta de novo em 2,5 s (como antes).
- Pré-compilação ou renders de aquecimento que falham são ignorados com aviso no
  console.

## Simular rede e falhas (somente `npm run dev`)

| Parâmetro | Efeito |
| --- | --- |
| `?throttle=400` | limita os downloads a 400 KiB/s |
| `?fail=north-gate` | responde 503 a toda URL com esse texto |
| `?flaky=north-gate` | falha as 2 primeiras tentativas |
| `?precompile=off` | monta setores sem a pré-compilação paralela (comparação A/B) |
| `window.inspectLoading()` | fase, bytes, tempos por fase, programas, estado do avatar |

Para repetir uma "primeira visita": `await caches.delete('toronto-live-assets-v1')`
no console e recarregue.

## Limites conhecidos

- A construção do mundo (`buildWorld`, ~2,6 s no High Park ampliado, desktop) é
  síncrona e bloqueia a thread: a barra fica parada nessa etapa (o brilho da
  barra é animado pelo compositor e continua). Dividir `buildWorld` em passos que
  cedem o quadro é o próximo ganho possível.
- Setores que entram durante a caminhada não têm fade; são previstos (2 s de
  movimento + 26 m na direção da câmera) e cobertos pela névoa. `visiblePopInCount`
  segue disponível em `inspectWorldStreaming()` no modo de revisão.
- Não mede FPS nem memória em celular físico (spec 0001, item 8).
