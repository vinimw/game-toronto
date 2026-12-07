# Toronto · interface com High Park
     
A entrada norte em Colborne Lodge Drive é a primeira ligação urbana. A referência compartilhada em WGS84 é 43.6533238, −79.4652439, definida em `src/regions.js`. Os identificadores atuais são `toronto:high-park-gate` e `high-park:toronto-gate`. Confirmar a calçada de chegada nos dados urbanos antes de substituir a Toronto DEMO.

Cada região declara origem, limites e posição local em metros, com X para leste e Z para sul. Nas transições, converter a posição pela âncora WGS84 com `localToLatLon`, `latLonToLocal` ou `reprojectLocal` de `src/geo.js`. Não copiar X/Z entre origens distintas. Testar a ida e volta, a posição no polígono caminhável, o raio de interação e o sentido da câmera. Para recortes maiores, validar projeção métrica e datum antes da importação. Registrar datum vertical e origem de altura independentemente do plano X/Z.

Importar primeiro o entorno imediato de Bloor Street e do acesso ao parque, com proveniência OSM/ODbL e metadados da fonte de terreno. Definir setores locais estáveis e declarar limites, raios de carga e retenção, perfis, dependências e descarte. Separar colisão e geografia do detalhe visual. Reutilizar os contratos atuais de SceneManager e Asset Manager para transições, cache e liberação de recursos. A cobertura urbana deve crescer somente após medir o primeiro recorte em desktop High e hardware móvel.

O primeiro ensaio deve percorrer portal, calçada e retorno sem reposicionamento de diagnóstico. Verificar navegação, persistência de memórias, identidade geográfica das regiões, carregamento progressivo e build com o base path do GitHub Pages. Toronto permanece demonstrativa até o novo recorte passar por validação própria.
