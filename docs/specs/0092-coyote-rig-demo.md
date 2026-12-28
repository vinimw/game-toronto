# 0092 · Coyotes animados e cartografia detalhada

- **Status:** implementada (revisão visual pendente)
- **Área:** assets, personagem, render, performance
- **Depende de:** 0011 (animação de quadrúpedes), 0005 (assets).
- **Afeta:** modelo de demonstração, laço do jogo.

## Decisão

Criar esqueleto quadrúpede, pesos e ciclos Walk e Run sobre o GLB fornecido pelo usuário em assets/coyote. Reduzir a malha de origem para uso em tempo real. A demonstração é ativada por parâmetro de URL e percorre um trecho próximo da chegada da personagem. Os arquivos de origem ficam preservados. Autoria e licença comercial do modelo de entrada não foram informadas. Rig e animações são produzidos nesta tarefa.

## Alternativas

Mover o modelo rígido não permite articulação das pernas. Usar o modelo de mais de um milhão de vértices aumenta o custo de renderização e skinning. Exportar uma versão simplificada com animações incorporadas permite usar o mixer existente do Three.js.

## Resultado

20 ossos, skin com até três influências por vértice, ciclos Walk e Run em NLA. A versão GLB tem 3,3 MB e a malha simplificada tem 64 mil vértices no Blender. O .blend preserva rig, pesos e ações editáveis. Demonstração por ?coyote=1 alterna os ciclos a cada oito segundos. Build de produção passou. O primeiro rig usa pesos geométricos e precisa de refinamento artístico após revisão da deformação.

## Correção · Orientação do deslocamento

O GLB exportado aponta para +Z. Corrigir os quartos de volta da demonstração para alinhar o focinho ao sentido do deslocamento nos dois trajetos.

## Revisão · Retorno em curva

Substituir a inversão instantânea por um circuito com dois trechos retos e meias-voltas tangenciais de raio de 85 cm. Reduzir a velocidade antes da curva, transicionar para passos curtos e ajustar pescoço, tronco e cauda durante o retorno. A posição permanece contínua durante a volta.

## Revisão · Movimento simples

Remover as rotações adicionais de pescoço, tronco e cauda aplicadas a cada quadro. Essas alterações sobrepostas ao mixer causaram movimentos indesejados, incluindo rotação da cabeça. Manter somente os ciclos Walk/Run exportados e a orientação do grupo inteiro ao longo da curva. A decisão anterior de adicionar inclinações dos ossos fica substituída por esta simplificação.

## Revisão · Contato com o piso e sombra

Amostrar os limites da malha deformada em 33 fases de cada ciclo no carregamento e interpolar a compensação vertical durante a reprodução. Evitar recalcular todos os vértices a cada quadro. Habilitar castShadow/receiveShadow e acrescentar sombra de contato suave para os modos sem shadow map. Preservar os ossos e a volta simples.

## Integração com main

Integrar a expansão de Midtown/St Clair, Annex/Yorkville e oeste de Toronto recebida na main. Renumerar esta spec para 0091, pois 0089 foi integrada por outra PR e 0090 está em revisão. Specs consultadas: 0005, 0011 e INDEX. Validar testes automatizados e build após a integração. FPS em celular real ainda não medido; demonstração permanece opcional por URL.

### Validação da integração

Main integrada no commit b3b4a53 sem conflitos. Build de produção aprovado; 510 testes JavaScript aprovados, sem falhas ou testes ignorados. A etapa Python de reprodução integral do mapa foi iniciada e ainda está em execução; não está contabilizada como aprovada. A comparação com main introduz exatamente uma spec e sete arquivos do coyote.

## Segunda sincronização com main

Integrar as PRs #84 e #86 (lojas St Clair/Vaughan Rd, biblioteca Wychwood e faixa comercial Bathurst), até 20b3066. Renumerar a spec do coyote para 0092, preservando a 0091 integrada pela biblioteca. A rodada anterior completa terminou aprovada: 510 testes JavaScript e 14 testes Python do importador. Nesta sincronização, verificar build e testes das áreas alteradas, sem repetir a reconstrução integral de 35 minutos do mapa, pois não há alterações nossas no importador.

Resultado da segunda sincronização: merge sem conflitos, build aprovado e 19 testes direcionados aprovados (lojas, biblioteca e carregamento); diff verificado sem erros de whitespace.

## Terceira sincronização com main · Pages

Integrar a PR #88, main 44b2161 (spec 0093), que aprova os modelos dos landmarks pelo manifesto. Incluir explicitamente somente assets/animals/coyote-rig.glb na allowlist para a demonstração não bloquear a publicação. Não aprovar a pasta de origem nem liberar arquivos por extensão. Depende de 0093; afeta tools/check-pages-dist.mjs.

Validação desta sincronização: build aprovado e tools/check-pages-dist.mjs aprovado (Pages artifact verified); integração sem conflitos.

## Revisão · Dois coyotes na Montclair Avenue

Adicionar dois animais fictícios no trecho indicado pelo usuário (HUD 4183 E, 3932 N), identificado na geometria OSM como Montclair Avenue. Centro visual em [4168, -3927], alinhado ao segmento já importado. Caminhada contínua em dois circuitos separados, retorno gradual, sem alterar ossos ou alternar corrida. Reutilizar uma carga de GLB e uma amostragem de contato; clonar esqueletos com mixers independentes. Carregar apenas a menos de 85 m e com o setor pronto; suspender atualização longe, retirar o grupo antes de descarte de região. Demonstração original por URL preservada. Alternativa descartada: duplicar download e amostragem, ou colocar os animais em função da personagem, pois devem permanecer neste local. Afeta src/coyote-demo.js, src/montclair-coyotes.js e src/main.js. FPS em celular real continua pendente; sem expansão geográfica.

Validação da colocação: dois animais carregados e em movimento no Chrome, pontos atuais acessíveis, sem erros JavaScript; build e verificador Pages aprovados; 30 testes de carregamento, regiões e sombras aprovados. Link: ?character=woman&spawn=4183,-3932,1.85.

## Revisão · Cartografia detalhada de todo o mapa

Pedido na mesma PR: estender a aparência detalhada do recorte High Park ao restante do mapa. Consultada spec 0084 (minimapa e navegação). Gerar camada cartográfica estática a partir dos setores jogáveis OSM já versionados: plantas dos prédios, parques, água, praças, vias, caminhos e trilhos, no espaço projetado existente. Arredondar coordenadas a 10 cm, sem inventar geometria em áreas não importadas. Carregar a camada somente ao usar mapa/minimapa, por worker e em pequenos lotes; não carregar malhas 3D dos setores para desenhar o mapa. Compartilhar paleta de High Park e remover a borda exclusiva do recorte quando houver dados completos. Cachear o fundo estático por enquadramento, tamanho e versão dos detalhes; orientação, personagem e destinos permanecem sobrepostos. Alternativas descartadas: baixar todos os setores durante a caminhada ou redesenhar toda a cidade a cada quadro. Depende de 0084, 0089, 0090, 0091 e 0093. Afeta cartografia 2D e allowlist Pages; sem expansão geográfica ou mudança na navegação.

Nomes reais das ruas acompanham o zoom. Ocultar rótulos genéricos de conjuntos de lojas na visão geral para não cobrir a cartografia. Gerar a camada também nos hooks predev/prebuild; o arquivo atual tem 7,07 MB e 868 setores. Validação: sete testes (cobertura/precisão, cache, worker, zoom e navegação), build e Pages aprovados; layouts desktop e móvel carregaram os 868 setores sem erros JavaScript. FPS em aparelho móvel físico permanece pendente.

- Spec [0100](0100-broadway-escola-campo-igreja.md): acrescenta a escola, campo e igreja na Broadway; preserva o Line 5 e regenera a camada cartográfica após retirar os dois prédios genéricos substituídos.

## Notas posteriores
*(append-only)*
- 2026-12-22 — [0104](0104-bishop-strachan-school.md): `tools/build-map-detail.mjs` inclui os contornos de todos os prédios que são landmarks, que antes sumiam do minimapa.

- 2026-12-28: 0234 reutiliza os dois coiotes da Montclair num encontro único após a memória 28; controle externo de posição/Run mantém os ossos e amostras de contato existentes, restaurando a patrulha ao final.
