# 0153 · Brilho de aproximação em todas as lembranças da cidade

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** memorias, render, ui, performance
- **Depende de:** 0152 (o brilho, o postcard e o zumbido), 0146 (memória 08), 0151 (memória 09)
- **Afeta:** `src/memory-aura.js` (`hasAura`), `src/memory-markers.js`, `src/world.js`, `src/park-bench.js`, `src/memories.js`, `tests/memory-aura.test.js`
- **Specs lidas antes de começar:** README, INDEX, 0152, 0146, 0151, 0118

## Contexto
O dono aprovou o efeito da 0152 na memória 09 (tela que escurece e volta, postcard que se forma, zumbido suave) e pediu o mesmo estilo em todas as lembranças de Toronto, sempre; dentro da casa não.

## Decisão
1. **Padrão por região:** `hasAura(memory)` vale para toda memória cuja região não seja `parkwood-home`, e `aura:false` na memória desliga. Assim as lembranças futuras da cidade já nascem com o efeito, e o campo `aura:true` da 0152 deixa de ser necessário.
2. **Quais ficam com o efeito hoje:** a 08 (banco do Churchill Park), a 09 (Loblaws) e a memória do High Park (`memory-001`, perto do Nature Centre). A 07 (Second Cup) abre ao comprar um iced coffee e não tem ponto no chão; as 01 a 06 são da casa. Nenhuma delas muda.
3. **Altura do marcador:** o brilho pergunta ao chão (`standAt`) e, se ele não existir (o parque), ao terreno (`terrain`), para não ficar enterrado como na primeira versão da 0152.
4. **Teste:** `?spawn=memory-bench-far` começa a uns 46 m da memória 08, no gramado aberto a sudoeste do banco, olhando para o ponto; `?spawn=memory-market-far` (0152) já leva à 09.

5. **Revisão 1: o postcard aparece de mais longe.** O dono pediu uns 20 m a mais. O postcard começa a se formar a 28 m do raio da memória (era 8 m), o chão e a coluna a 30 m (nunca depois do postcard) e o filtro a 45 m. De longe um cartão de 1 m seria um ponto, então ele é desenhado maior quanto mais longe (até 3,2 vezes) e volta ao tamanho real no ponto. O resto fica como aprovado: a tela pulsa até chegar e fica firme.
6. **Links de teste mais atrás:** `?spawn=memory-market-far` fica a 52 m da memória 09 e `?spawn=memory-bench-far` a 46 m da 08, para ver o postcard aparecer ao andar.

7. **Regra para as futuras (decisão do dono):** o destaque é o padrão das lembranças em lugares sem interação própria. Uma lembrança que abre por uma interação (comprar o café, cozinhar: campo `trigger`) não o recebe, mesmo na cidade.

## Alternativas consideradas
- Lista fixa de ids com o efeito: a próxima memória teria de ser lembrada à mão; o dono pediu "sempre".
- Ligar também na casa: o dono disse que lá não.

## Impactos e riscos
- Mobile: o custo é por memória (9 malhas simples escondidas fora do alcance, 3 texturas de canvas compartilhadas); duas memórias por região no máximo hoje.
- A memória do High Park só abre na região do parque, onde o efeito usa o terreno; não há link de teste direto até lá (entra-se pelo portão), então a conferência ali é a pé.

## Resultado
Implementada. Não consegui ver o efeito renderizado da 08 aqui; o teste visual é no Mac do dono.

## Notas posteriores
*(append-only)*
