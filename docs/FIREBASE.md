# Firebase: jornadas salvas online

O jogo continua no GitHub Pages. O navegador fala direto com o Firestore, e cada jornada é um documento `journeys/{código}`.
Decisões e regra de conflito: [spec 0126](specs/0126-salvar-e-continuar-em-outro-aparelho.md).

## Projeto real

O projeto `toronto-4df01` já está criado e configurado em `src/journey/firebase-config.js`. O jogo não usa o SDK, então
`npm install firebase` e o código que o console mostra não são necessários. Os dois valores são públicos por natureza; quem protege os
dados são as regras. Nunca coloque no repositório uma chave de conta de serviço (o arquivo JSON de "Service accounts").

**Ao mudar `firestore.rules`**, abra Firestore Database > Rules no [console](https://console.firebase.google.com/project/toronto-4df01/firestore/rules),
cole o arquivo inteiro e publique. O deploy do Pages não faz isso. Com regras antigas, o servidor recusa o save e o jogo salva só no navegador.

## Banco local (Docker)

```sh
npm run db        # liga o banco; na primeira vez, monta a imagem
npm run dev       # o jogo local salva nele
npm run db:stop   # desliga e guarda os dados
```

- Console do banco: <http://localhost:4000/firestore>. É o emulador oficial do Firestore, com as mesmas regras do projeto real.
- Um celular na mesma rede Wi-Fi pode abrir o endereço "Network" que o `npm run dev` mostra e usar o mesmo banco.
- Os dados são gravados ao desligar. Se o Docker for encerrado à força, perde-se o que entrou desde a última vez que ligou.
- Para apagar tudo: `docker compose down --volumes`.

## O que fica em cada jornada

`name`, `character`, `save` (o save inteiro, em texto), `revision`, `createdAt`, `updatedAt` e `stats`, os números prontos para um painel:

| Campo de `stats` | Conteúdo |
| --- | --- |
| `memoriesFound`, `memoriesTotal`, `memoriesPercent` | memórias encontradas, total e porcentagem |
| `placesFound`, `jobsDone`, `money` | lugares alcançados, entregas feitas, dinheiro |
| `playSeconds`, `lastPlayedAt` | tempo jogado (só enquanto algo acontece) e última vez |
| `activities` | as 20 últimas: `type` (memory, achievement, place, job, purchase), `id`, `at`, `amount` |

Os valores vêm do navegador de quem joga: um painel deve tratá-los como texto não confiável. As regras não deixam listar jornadas, então o
painel vai precisar de um acesso próprio do dono.

## Onde cada ambiente salva

| Ambiente | Onde salva |
| --- | --- |
| `npm run dev` | navegador e banco local; sem o banco ligado, só no navegador |
| `npm run build` (Pages e `preview`) | navegador e projeto real |

Teste das regras: `npm run test:rules` (precisa de Java e da porta 8085 livre), ou, com o banco ligado,
`FIRESTORE_EMULATOR_HOST=127.0.0.1:8085 node --test tools/firestore-rules.test.mjs`.
