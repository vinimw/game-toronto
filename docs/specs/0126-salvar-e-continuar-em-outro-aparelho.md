# 0126 · Salvar o jogo e continuar em outro aparelho

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** ui, memorias, build-tooling, performance
- **Depende de:** 0065 (seleção de personagem e entrada direta), 0075 (bilhete da balsa termina no continente), 0106 (carteira, mochila, entregas), 0118 (apartamento)
- **Afeta:** 0065, 0080, 0106, 0118; PRs abertas 129 (spec 0123, começo em casa) e 132 (spec 0125, datas das memórias)
- **Specs lidas antes de começar:** 0065, 0074, 0075, 0080, 0106, 0118, 0123, 0125

## Contexto
O progresso ficava só no navegador e podia ser perdido. O dono pediu um nome na entrada, salvamento automático e poder continuar
em outro aparelho. Entre as opções, escolheu **nome + código** com Firebase, mantendo o jogo no GitHub Pages.

## Decisão
1. **Tela de nome** antes da personagem. Quem já tem um código continua por ele, inclusive se o digitar no campo do nome (no teste do dono isso criava uma jornada vazia). Quem já jogava vê a tela uma vez e mantém o progresso.
   Links com `?character=` ou `?select=0` seguem direto.
2. **Código** de 12 caracteres sem letras ambíguas (cerca de 59 bits), porque ele é a única chave da jornada. Aparece ao começar e no Config.
3. **Quando salva:** navegador a cada 5 s; Firebase a cada 2 min, 3 s depois de um marco (memória, conquista, lugar alcançado, entrega, ou qualquer mudança no dinheiro ou
   na mochila, e tudo que se come ou bebe, inclusive de graça em casa), ao trocar de janela e ao sair da página. Só se algo mudou. Aviso discreto "Saved".
4. **O que salva:** o save que já existia, mais personagem e lugar (`progress.location`). Configurações ficam em cada aparelho.
   Nas ilhas vale o último lugar no continente, porque uma visita nova encerra o bilhete (0075). Quem para em casa volta ao mesmo ponto do apartamento; na primeira vez o jogo abre na porta de casa (0123). Links de teste (`?spawn=` e afins) não leem nem mudam o lugar.
5. **Ao abrir**, o save do navegador é o ponto de partida e o Firebase tem até 3 s para dizer se outro aparelho foi mais longe:
   - só o outro aparelho mudou: vale o dele;
   - só este mudou: vale este, e ele sobe;
   - os dois mudaram: **junta**. Memórias, conquistas, lugares e recibos se somam; dinheiro e itens ficam com a maior quantidade; lugar,
     entrega aberta e efeitos vêm do save jogado por último. Com o jogo aberto, a situação da tela é mantida.
6. **Conflito por `revision`, não por relógio.** As regras só aceitam a revisão seguinte à gravada, então um aparelho atrasado não apaga o outro.
7. **REST com `fetch`, sem SDK**: nenhuma dependência nova e quase nada a mais para baixar.
8. **Segurança** (`firestore.rules`): abrir só pelo código, sem listar, buscar ou apagar; formato e tamanho limitados.
9. **Trocar de jornada** num navegador só depois que a atual estiver salva online.
10. **Desenvolvimento** salva num banco local em Docker (`npm run db`), nunca no projeto real. É o emulador oficial do Firestore, para que código e regras sejam os mesmos.
11. **Números para o painel** (`stats`, revisão 1): memórias com porcentagem, lugares, entregas, dinheiro, tempo jogado, última vez e as 20 últimas
    atividades. São calculados do próprio save (`player-stats.js`), sem estado novo para manter em dia, exceto o tempo jogado. `createdAt` vem do servidor.
12. **Barra de progresso** das memórias no botão Memories e no Config. A porcentagem é memórias encontradas sobre memórias que existem no jogo; o botão mostra só ela, e o álbum (0125) segue contando os 15 blocos.
13. O painel do dono fica para depois, em outro repositório, e vai precisar de um acesso próprio nas regras.

## Alternativas consideradas
- Conta Google: mais segura contra perda, mas pede login na entrada. Pode vir depois como proteção extra.
- Arquivo ou QR code: sem banco, mas o progresso teria de ser levado à mão.
- SDK do Firebase: traz fila offline e tempo real, que o save local já cobre, e pesa no carregamento do celular.
- Outro banco no Docker (Postgres, Mongo): exigiria um segundo caminho de código e não testaria as regras.
- O save mais recente vence: mais simples, mas apaga o que foi feito no outro aparelho.
- Somar o dinheiro dos dois lados: exigiria guardar a base comum. A maior quantia é previsível e nunca tira nada.

## Impactos e riscos
- Ao juntar, um gasto feito em só um dos aparelhos pode voltar. É a favor de quem joga.
- Quem perde o código e o navegador perde a jornada. A tela avisa.
- Quem tem o código abre a jornada. O Config avisa.
- Alguém mal-intencionado pode criar documentos inúteis e gastar a cota grátis do dia. O jogo segue salvando no navegador, e no plano Spark não há cobrança. App Check é o próximo passo se acontecer.
- O corpo enviado ao fechar a página tem limite de 60 KB; acima disso o envio pode não terminar, e o save sobe na próxima abertura.

## Resultado
- Novo `src/journey/` (código, configuração, cliente, junção, jornada, salvamento automático, tela e painel), `firestore.rules`, `firebase.json`, `compose.yaml`, `docker/firestore/`, `docs/FIREBASE.md`.
- `src/boot.js`, `src/main.js`, `src/game-state.js` (`savedAt`, `snapshot`, `replace`), `src/scene-manager.js` (`resume`), `src/characters/selection-screen.js`, `index.html`.
- `tests/english-only.test.js` ignora endereços web, porque ".com" contava como palavra em português.
- Verificação: `tests/journey.test.js`; `npm run test:rules` no emulador do Firestore; no Chromium com o emulador, jornada começada em desktop e continuada
  num celular emulado com o código, com dinheiro, personagem e lugar; volta ao apartamento, ao High Park e a um ponto distante da cidade; lugar inválido volta ao início.
- Com dois navegadores: café comprado na Second Cup chegou ao banco em 8 s, e o segundo navegador abriu com o mesmo dinheiro, o efeito do café e
  o mesmo ponto, na rua e dentro do apartamento.
- Projeto real `toronto-4df01`: a chave responde, abrir por código funciona e listar é recusado. Com a versão final das regras publicada, criar, atualizar e reabrir uma jornada funciona, e repetir uma revisão é recusado.
- Banco em Docker: as mesmas regras e testes passam nele, e os dados continuam depois de desligar e ligar.
- Ficou de fora: painel do dono, medição em celular real, conta Google.

## Notas posteriores
- 0129: durante a viagem de despedida `currentPlace()` não devolve lugar; fechar o jogo no meio traz a personagem de volta ao apartamento.
- 2026-12-24, [0135](0135-codigo-de-acesso.md): o site publicado pede um código antes da tela de nome; `boot.js` passa a exigir o código antes de qualquer link direto.

- 0240: [Introdução guiada de Toronto](0240-introducao-guiada-de-toronto.md) persiste a etapa, o presente único e a transição de horário; sincronização mantém a etapa mais avançada. Saves sem adesão à nova introdução permanecem livres.

- 0243: [Nova jornada isolada e acervo local](0243-nova-jornada-isolada-e-acervo-local.md) substitui a herança de progresso anônimo ao cadastrar um nome: nova jornada começa limpa; abrir outro código usa só o save escolhido. Merge entre dispositivos do mesmo código permanece.

- 0244: [New game nas configurações](0244-new-game-nas-configuracoes.md) acrescenta reinício confirmado em Config, com código copiável e aviso de perda das mudanças não salvas. Essa ação explícita permite descartar a cópia local, inclusive sem conexão; não exclui o documento remoto nem altera a rotina existente de troca por código.

- [0249](0249-auditoria-de-saves.md) substitui o maior saldo/quantidade por uma decisão conjunta de carteira e mochila com base na última revisão sincronizada, e impede a aplicação tardia da consulta inicial.
