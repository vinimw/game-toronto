# 0049 · Piscada natural da personagem

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem, performance
- **Depende de:** 0014 (atlas aprovado), 0063 (rig facial)
- **Afeta:** deformação local das pálpebras em repouso, movimento e gestos
- **Specs lidas antes de começar:** 0063, 0044, 0048

## Decisão

Preparar um morph localizado nos olhos da malha aprovada, no espaço do osso da cabeça. Como íris e pálpebra estão pintadas na mesma superfície, fechar a região da abertura inteira para esconder a íris. A pálpebra superior desce mais do que a inferior sobe. Reproduzir uma piscada rápida, com pequenas variações de intervalo, e disponibilizar controle determinístico no modo de revisão.

## Alternativas

- Animar apenas o osso da pálpebra superior. O disco pintado da íris pode continuar visível.
- Adicionar um plano com a cor da pele. Produziria uma borda solta quando vista de lado.

## Resultado

O jogo usa uma deformação relativa compartilhada entre a malha normal e a de apoio ao sentar. A piscada fecha em 75 ms, segura por 27 ms e reabre em 125 ms. O intervalo varia e às vezes há uma segunda piscada curta. A deformação roda em paralelo aos gestos sem reescrever os clipes.

O Chrome capturou a piscada aberta e fechada de frente e de lado. Uma execução em desktop e outra em celular emulado observaram o ciclo automático e sua reabertura sem erros. O teste confirma o fechamento em ambos os olhos, a continuidade na troca de malha e a volta à pose neutra. Build e 313 testes passaram.

Em desenvolvimento, com `?review=1`, `window.reviewCharacterBlink()` toca uma piscada, `window.reviewCharacterBlink(1)` trava o limite fechado para capturas e `window.reviewCharacterBlink(null)` volta ao modo automático.

## Notas posteriores

- 2026-12-11 · A [spec 0050](0050-cadencia-das-piscadas.md) calibra a cadência regular em torno de 4,2 s.

- [0051 · Gesto de sono](0051-gesto-de-sono.md). O gesto Sono usa o mesmo fechamento das pálpebras durante a expressão.
- 2026-12-11 · A [spec 0064](0064-novo-personagem-v3-tripo.md) propõe um segundo personagem (v3 do Tripo) que reaproveita esta camada; o personagem aprovado continua padrão.
