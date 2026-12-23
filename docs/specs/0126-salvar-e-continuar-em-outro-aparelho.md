# 0126 · Salvar o jogo e continuar em outro aparelho

- **Status:** implementada (projeto real no Firebase e validação do dono pendentes)
- **Data:** 2026-12-23
- **Área:** ui, memorias, build-tooling, performance
- **Depende de:** 0065 (seleção de personagem e entrada direta), 0075 (bilhete da balsa termina no continente), 0106 (carteira, mochila, entregas), 0118 (apartamento)
- **Afeta:** 0065, 0080, 0106, 0118; PRs abertas 129 (spec 0123, começo em casa) e 132 (spec 0125, datas das memórias)
- **Specs lidas antes de começar:** 0065, 0074, 0075, 0080, 0106, 0118, 0123, 0125

## Contexto
O progresso ficava só no navegador e podia ser perdido. O dono pediu um nome na entrada, salvamento automático e poder continuar
em outro aparelho. Entre as opções, escolheu **nome + código** com Firebase, mantendo o jogo no GitHub Pages.

## Decisão
1. **Tela de nome** antes da personagem. Quem já tem um código continua por ele. Quem já jogava vê a tela uma vez e mantém o progresso.
   Links com `?character=` ou `?select=0` seguem direto.
2. **Código** de 12 caracteres sem letras ambíguas (cerca de 59 bits), porque ele é a única chave da jornada. Aparece ao começar e no Config.
3. **Quando salva:** navegador a cada 5 s; Firebase a cada 2 min, 3 s depois de um marco (memória, conquista, lugar alcançado, entrega) e ao sair
   da página. Só se algo mudou. Aviso discreto "Saved".
4. **O que salva:** o save que já existia, mais personagem e lugar (`progress.location`). Configurações ficam em cada aparelho.
   Nas ilhas vale o último lugar no continente, porque uma visita nova encerra o bilhete (0075). Links de teste (`?spawn=` e afins) não leem nem mudam o lugar.
5. **Ao abrir**, o save do navegador é o ponto de partida e o Firebase tem até 3 s para dizer se outro aparelho foi mais longe:
   - só o outro aparelho mudou: vale o dele;
   - só este mudou: vale este, e ele sobe;
   - os dois mudaram: **junta**. Memórias, conquistas, lugares e recibos se somam; dinheiro e itens ficam com a maior quantidade; lugar,
     entrega aberta e efeitos vêm do save jogado por último. Com o jogo aberto, a situação da tela é mantida.
6. **Conflito por `revision`, não por relógio.** As regras só aceitam a revisão seguinte à gravada, então um aparelho atrasado não apaga o outro.
7. **REST com `fetch`, sem SDK**: nenhuma dependência nova e quase nada a mais para baixar.
8. **Segurança** (`firestore.rules`): abrir só pelo código, sem listar, buscar ou apagar; formato e tamanho limitados.
9. **Trocar de jornada** num navegador só depois que a atual estiver salva online.
10. **Desenvolvimento** salva no navegador ou no emulador, nunca no projeto real. Com `projectId` vazio, produção também salva só no navegador, sem mostrar código.

## Alternativas consideradas
- Conta Google: mais segura contra perda, mas pede login na entrada. Pode vir depois como proteção extra.
- Arquivo ou QR code: sem banco, mas o progresso teria de ser levado à mão.
- SDK do Firebase: traz fila offline e tempo real, que o save local já cobre, e pesa no carregamento do celular.
- O save mais recente vence: mais simples, mas apaga o que foi feito no outro aparelho.
- Somar o dinheiro dos dois lados: exigiria guardar a base comum. A maior quantia é previsível e nunca tira nada.

## Impactos e riscos
- Ao juntar, um gasto feito em só um dos aparelhos pode voltar. É a favor de quem joga.
- Quem perde o código e o navegador perde a jornada. A tela avisa.
- Quem tem o código abre a jornada. O Config avisa.
- Alguém mal-intencionado pode criar documentos inúteis e gastar a cota grátis do dia. O jogo segue salvando no navegador, e no plano Spark não há cobrança. App Check é o próximo passo se acontecer.
- O corpo enviado ao fechar a página tem limite de 60 KB; acima disso o envio pode não terminar, e o save sobe na próxima abertura.

## Resultado
- Novo `src/journey/` (código, configuração, cliente, junção, jornada, salvamento automático, tela e painel), `firestore.rules`, `firebase.json`, `docs/FIREBASE.md`.
- `src/boot.js`, `src/main.js`, `src/game-state.js` (`savedAt`, `snapshot`, `replace`), `src/scene-manager.js` (`resume`), `src/characters/selection-screen.js`, `index.html`.
- `tests/english-only.test.js` ignora endereços web, porque ".com" contava como palavra em português.
- Verificação: `tests/journey.test.js`; `npm run test:rules` no emulador do Firestore; no Chromium com o emulador, jornada começada em desktop e continuada
  num celular emulado com o código, com dinheiro, personagem e lugar; volta ao apartamento, ao High Park e a um ponto distante da cidade; lugar inválido volta ao início.
- Ficou de fora: o projeto real no Firebase (criado pelo dono), medição em celular real, conta Google.

## Notas posteriores
