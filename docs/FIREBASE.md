# Firebase: jornadas salvas online

O jogo continua no GitHub Pages. O navegador fala direto com o Firestore, e cada jornada é um documento `journeys/{código}`.
Decisões e regra de conflito: [spec 0126](specs/0126-salvar-e-continuar-em-outro-aparelho.md).

## Criar o projeto (uma vez, plano grátis Spark, sem cartão)

1. Em <https://console.firebase.google.com>, crie um projeto. O Google Analytics não é necessário.
2. Abra **Firestore Database** e crie o banco: edição **Standard**, ID **(default)**, local **northamerica-northeast2 (Toronto)**,
   modo de **produção**. O local não pode ser trocado depois.
3. Na aba **Rules**, cole o conteúdo de [`firestore.rules`](../firestore.rules) e publique.
4. Em **Project settings > General > Your apps**, registre um app Web, sem Firebase Hosting. Copie `projectId` e `apiKey`.
5. Coloque os dois valores em `src/journey/firebase-config.js`. Eles são públicos por natureza; quem protege os dados são as regras.

Nunca coloque no repositório uma chave de conta de serviço (o arquivo JSON de "Service accounts").
Ao mudar `firestore.rules`, repita o passo 3: o deploy do Pages não publica as regras.

## Onde cada ambiente salva

| Ambiente | Onde salva |
| --- | --- |
| `npm run dev` | só no navegador |
| `VITE_FIRESTORE_EMULATOR=127.0.0.1:8085 npm run dev` | navegador e emulador |
| `npm run build` (Pages e `preview`) | navegador e projeto real, se `projectId` estiver preenchido |

Emulador (precisa de Java): `npx firebase-tools@14.27.0 emulators:start --only firestore --project demo-toronto-live`.
Teste das regras: `npm run test:rules`.
