# 0002 · Processo de specs para toda task

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** processo
- **Depende de:** 0001
- **Afeta:** todas as tasks futuras (humanas e de agentes)
- **Specs lidas antes de começar:** 0001

## Contexto
O usuário quer um conjunto de decisões que explique por que cada coisa foi feita e o que pode afetar outra, registrado a cada task e sempre consultado antes de mudar algo.

O processo nasceu numa cópia antiga do projeto (`jobs/game-love-high-park`). Ao conectar ao GitHub, descobriu-se que o `game-toronto` é a versão atual (101 commits). O usuário decidiu **trazer só as specs** para ele, preservando integralmente o que já está na `main`.

## Decisão
- Criar `docs/specs/` com `README.md` (regras), `_template.md`, `INDEX.md` e uma spec por task.
- Tornar a regra obrigatória em `CLAUDE.md` e `AGENTS.md`, lidos no início de cada sessão. As regras foram **acrescentadas** aos arquivos existentes, sem alterar o que já havia neles.
- Specs são append-only: decisões mudam por nova spec que substitui a antiga.
- Cada spec declara `Depende de` e `Afeta`; as tags de `Área` permitem achar o que uma mudança toca.
- Spec criada **antes** de implementar (`proposta`) e fechada ao final (`implementada`).
- Tasks triviais usam só uma linha no índice.
- A spec 0001 foi **reescrita** a partir do estado atual da `main`, em vez de copiada da versão da POC antiga.
- A entrega foi feita em branch (`docs/spec-process`) com PR, não direto na `main`.

## Alternativas consideradas
- **Sobrepor o repositório com a pasta local:** regrediria ~7.000 linhas de código e o histórico. Descartado.
- **Enviar a pasta local para uma branch separada:** preserva a `main`, mas deixa duas versões divergentes do mesmo projeto.
- **Um único `DECISIONS.md`:** cresce sem estrutura e dificulta achar o que afeta o quê.
- **ADRs formais (`docs/adr`):** mais pesado do que o projeto precisa; o template é uma versão enxuta.
- **Só commits e comentários:** não registram alternativas nem impactos.

## Impactos e riscos
- Custo: toda task passa a ter um passo de documentação. Mitigado pela forma curta para tasks triviais.
- Risco de o índice ficar desatualizado; por isso atualizá-lo é regra da própria task.
- `docs/` já tem muitos documentos técnicos por área. As specs **não os substituem**: registram a decisão e o impacto de cada task e apontam para o doc técnico quando existir.
- Os `.claude/skills/` e o `AGENTS.md` existentes continuam valendo; as regras de spec se somam a eles.

## Resultado
Criados `docs/specs/README.md`, `_template.md`, `INDEX.md`, 0001 e 0002. `CLAUDE.md` e `AGENTS.md` ganharam a regra de specs. Nenhum código, teste, asset ou doc existente foi alterado. Não foi rodado `npm test` nem build (só documentação).

## Notas posteriores
*(append-only)*
- **0003:** o projeto foi renomeado para Toronto Live; a pasta local antiga `jobs/game-love-high-park` citada acima mantém o nome antigo por ser um caminho real em disco.

- **0068:** a [spec da PR #39](0068-chegada-segura-metro.md#uma-spec-por-pr) atualiza o processo para uma única spec por PR, incluindo as rodadas de revisão.
