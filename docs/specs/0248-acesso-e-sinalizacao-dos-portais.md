# 0248 · Acesso e sinalização dos portais de metrô

- Status: implementada
- Área: ui, render, mapa-dados, controles
- Depende de: 0019 (metrô), 0116 (portais), 0119/0222 (acesso externo), 0240 (introdução)
- Afeta: entradas St Clair West, auditoria de acesso, sinalização compartilhada e custo de render
- Specs lidas: INDEX, 0019, 0116, 0119, 0222, 0240; skill threejs-graphics-optimization.

## Contexto e decisão
As imagens mostram St Clair West: uma porta com pouca indicação de interação e outra com estrutura TTC mas sem portal. Auditar todos os portais ativos e verificar também as entradas adicionais dessa estação. Habilitar os acessos públicos de St Clair West já mapeados, corrigindo pontos bloqueados pela mesma regra de afastamento externo das revisões anteriores. Preservar portas e coordenadas de origem, gerando somente o ponto de interação/chegada na calçada.

A sinalização de metrô deve indicar explicitamente entrada/interação e ter um contorno azul legível de dia e com neve. Reutilizar a estrutura existente, sem luzes dinâmicas nem novas dependências; limitar atualização/desenho à proximidade. Não alterar tutorial, economia ou condições de viagem.

## Alternativas
Não remover colisões de prédios, não teleportar a personagem para dentro da entrada, não desenhar marcador através de paredes, não inventar novas entradas geográficas. Não expandir o mapa nem refazer arquitetura aprovada.

## Validação
Auditoria de todos os portais prontos, aproximação/interação real nas duas portas das imagens e demais casos encontrados, comparação desktop/tela estreita de dia com neve, rotas e regressões de metrô/colisão. Suíte JS, importador e build/Pages. Sem medição em aparelho móvel físico disponível; não ampliar cobertura de render.

## Resultado
Implementados os três acessos existentes de St Clair West. As duas entradas adicionais usam a regra externa do importador; a principal mantém posição e chegada. A auditoria revelou quatro entradas adicionais de Sheppard–Yonge com colisão: Hullmark Centre (3501591758), Yonge/Anndale (927183316), Yonge/Poyntz (927183343) e 4711 Yonge (11285040601). Elas receberam a mesma projeção externa, sem mudar a chegada principal. O JSON foi reconstruído pelo mesmo registro do importador, usando os arquivos OSM arquivados e suas correções existentes; somente essas seis entradas mudaram semanticamente.

A indicação de metrô passa a ser “Enter subway”, em altura legível perto da porta, e um anel azul pulsante acima do piso. Material básico, sem luz dinâmica, teste de profundidade preservado e recursos descartados com o portal. Os limites existentes de proximidade continuam ativos. As estruturas/arquitetura aprovadas não foram refeitas.

Auditoria Chrome: 57 portais ativos em 31 estações, verificando colisão na área de interação, aproximação e chegada. Quatro entradas adicionais estavam inacessíveis e foram corrigidas; após a revisão não restou acesso sem ponto caminhável dentro da aura. Em algumas escadas, o centro geométrico toca a estrutura, mas o lado externo da própria aura está livre e permite interação, sem ampliar o alcance. Caminhada real com controles e abertura do mapa do metrô validada nas três entradas St Clair West e nas quatro Sheppard corrigidas.

Comparação visual com a main em poses/horário equivalentes, com neve: desktop 1280×800 e tela estreita 390×844. A indicação permanece legível. Em 90 quadros por perfil, p95 antes/depois = 16,7/16,8 ms em ambos; draw calls desktop 657/658 e tela estreita 260/259. São medidas de navegador desktop/emulação, não de aparelho físico. Usadas capturas equivalentes da main; não havia pacote ZIP baseline do exportador completo. Nenhuma expansão de cobertura de render. Validação final: 1.304 testes JS e 17 testes Python do importador passaram, incluindo a reprodução byte a byte de todos os arquivos publicados do mapa; build de produção e verificação do artefato Pages passaram.
