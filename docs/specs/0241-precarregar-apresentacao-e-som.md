# 0241 · Apresentação com pré-carregamento e som das dicas

- Status: implementada
- Área: ui, performance, personagem
- Depende de: 0167 (apresentação ilustrada e escolha 3D), 0065 (palco de seleção), 0182 (som das dicas), 0120/0121 (saída de áudio e preferências)
- Afeta: transições entre passos, preparação GPU da seleção, imagens da apresentação, som e limpeza na saída
- Specs lidas: INDEX, 0167 e código de seleção, apresentação, renderer, áudio e testes atuais.

## Pedido e decisão
O dono relatou uma travada no primeiro Next da segunda tela e pediu para preparar a próxima enquanto lê, além de tocar o som de aparecimento das dicas. Os personagens já são baixados antes da apresentação, mas o primeiro render 3D só ocorria ao revelar a terceira tela: shaders/texturas/sombras ficavam para o clique. Preparar essa cena em tempo ocioso sob as telas ilustradas, sem bloquear o avanço e sem mantê-la renderizando continuamente. Antecipar download/decode das imagens do próximo passo. Reutilizar o som existente de dicas e o mesmo volume/chave Sounds; respeitar ativação de áudio pelo navegador, com no máximo um aviso pendente da tela atual e limpeza ao sair.

## Alternativas e limites
Não adicionar áudio novo, dependências, modelos ou efeitos. Não esperar downloads no handler Next nem tocar sons de telas antigas quando o navegador liberar áudio. Não alterar textos, arte ou sequência; manter toque, teclado e reduced-motion. O aquecimento reduz trabalho no primeiro clique, mas não promete eliminar toda pausa em qualquer GPU/rede. Não expandir o mapa nem mudar qualidade gráfica.

## Validação prevista
Comparar primeira transição 02→03 fria e aquecida no Chrome; verificar imagens pedidas antes de Next, palco renderizado antes da revelação, ida/volta/Skip e seleção. Som igual ao de dicas por passo, preferências de volume/mudo e comportamento sem ativação inicial. Testes relevantes, suíte JS, build/Pages e layout/toque; sem afirmar FPS em aparelho físico não medido.

## Resultado
Pré-carregamento/decode deduplicado das imagens dos próximos passos, com referências liberadas ao sair. Palco 3D já carregado é compilado e desenhado uma vez em tempo ocioso, sob a apresentação; Next não aguarda essa operação. Sem render contínuo oculto, sem outro renderer/cópia de modelos. Se o aquecimento falhar ou a pessoa avançar imediatamente, o render normal continua como fallback. A saída cancela preparação pendente e impede render tardio após a liberação do palco.

O som é `createTipSounds.appear`, com Sounds e soundVolume da configuração. Antes da permissão de áudio, só a aparição atual fica pendente; um primeiro gesto em Next/Back/Skip descarta o som da tela anterior. Ao confirmar a personagem, removem-se os listeners da apresentação e qualquer som pendente.

Medição Chrome desktop 1440×1000, mesma sequência e espera de leitura: antes 983,2 ms do clique 02→03 até dois frames, com tarefas longas de 621 e 353 ms; preparado 29,1 ms, sem tarefa longa nesse intervalo. Controle com a versão nova e aquecimento desligado: 635,7 ms, tarefas longas de 523 e 108 ms. São observações locais, não garantias para toda máquina/rede.

1.281 testes JS passaram; 21 testes focados de apresentação/seleção/preload/som passaram. Build/Pages passaram. Chrome confirmou imagens das próximas telas solicitadas antes de Next, preparo GPU anterior à revelação, mesmo aviso por aparição, Back/Skip/escolha e entrada no jogo. Emulação de toque 390×844: Next funcionou sem repetir som antigo e sem overflow horizontal. Com Sounds desativado e reduced-motion ativo, as três telas ficaram silenciosas e navegáveis. Sem nova arte, áudio, dependência ou alteração geográfica. Sem medição em aparelho físico. PR e URL local para aprovação antes do merge.


## Notas posteriores
- 0242: [Música baixa na apresentação](0242-musica-baixa-na-apresentacao.md) acrescenta Evening piano em volume baixo durante apresentação/seleção, mantendo os avisos e o pré-carregamento.
