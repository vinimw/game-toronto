# 0247 · Remover a lembrança demo antiga

- Status: implementada
- Área: memorias, ui
- Depende de: 0125 (álbum), 0240 (coleções e guia)
- Afeta: catálogo, marcadores High Park, contagem do álbum e saves antigos
- Specs lidas: INDEX, 0125, 0240 e código de catálogo, álbum e persistência.

## Decisão e motivo
Retirar `memory-001` (A pause in the park), lembrança fictícia antiga ainda presente no catálogo normal. Ela deixa de gerar marcador e interação, ocupar slot ou criar coleção Demo. O catálogo fica com as 30 cartas aprovadas (seis de casa e 24 de Toronto), preservando IDs e números de arte. Manter o identificador legado somente para leitura de saves antigos: entradas desconhecidas já são ignoradas pelo álbum e não contam no progresso.

## Alternativas
Não reutilizar o ID para outra carta, não renumerar arquivos/lembranças aprovadas, não apagar nem reiniciar saves. Fixtures sintéticas explicitamente ativadas para desenvolvimento continuam separadas do catálogo normal.

## Validação
Regressões de catálogo, álbum e saves antigos; suíte JS, build/Pages e revisão do álbum e dos marcadores no navegador.

## Resultado
Retirada a definição demo do catálogo normal e reduzido o total do álbum a 30, mantendo o ID legado para migração de saves. Atualizados testes que esperavam o slot demo. Os 1.300 testes JS passaram; build e verificação do artefato Pages passaram. No Chrome, uma cópia isolada de save com a demo desbloqueada manteve o ID histórico sem exibir carta, marcador ou coleção Demo; contagem de 30 e cartas reais preservadas. A jornada original não foi alterada.
