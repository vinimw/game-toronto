# 0245 · Rota para fora do High Park via portal

- Status: implementada
- Área: ui, controles, memorias
- Depende de: 0194 (rota de dica independente), 0210 (rotas pelo portão), 0216/0232 (transporte e balsa), 0240 (objetivos do guia)
- Afeta: destino intermediário, instruções, chegada e continuação ao trocar de região
- Specs lidas: INDEX, 0194, 0210, 0216 e código de navegação, objetivos, dicas e portais.

## Diagnóstico
A jornada local fornecida tinha dica ativa para Toronto Island e estava dentro do High Park. O worker recebeu o destino final fora da região usando somente os caminhos do parque, então não encontrou rota. O portão de entrada já era um intermediário para chegar a memórias do parque, mas a volta para objetivos externos não tinha tratamento equivalente.

## Decisão
Enquanto estiver em High Park, dicas/objetivos externos usam o portal existente com destino Toronto como primeiro trecho, a pé. Manter o destino final e a missão; instruir a usar o portal, sem marcar chegada à lembrança, concluir o objetivo ou apagar a rota ao se aproximar da saída. Após atravessar, reconstruir automaticamente a rota para o destino original usando o planejador normal (incluindo transporte/balsa para Island). Dicas internas do High Park continuam indo diretamente ao ponto interno. Coordenadas vêm do portal ativo, não de geometria inventada.

## Alternativas
Não estender uma linha direta atravessando regiões, não teleportar ao destino final, não considerar a missão concluída no portão. Não alterar o save nem cobrar outra dica. Manter o grafo local e o worker existentes em vez de unir mapas de regiões.

## Validação
Caso da dica Island dentro do parque, outras dicas externas por at/anchor e Woodbine, dica Cherry Hill local, permanência ao chegar ao portal e continuação em Toronto. Objetivo principal/guia pelo portal sem perder o destino. Testes de regressão, suíte JS, build/Pages, navegador com cópia isolada do save e banco bloqueado.

## Resultado
1.297 testes JS passaram, incluindo três regressões para o adaptador e os caminhos reais do parque. Build e verificação do artefato Pages passaram. No Chrome, uma cópia isolada da jornada reproduziu a rota para Island, manteve a dica e a rota ao chegar ao portal e continuou automaticamente em Toronto com metrô e balsa. Requests ao emulador foram interceptados; a jornada original não foi alterada. PR e link local entregues antes de merge.
