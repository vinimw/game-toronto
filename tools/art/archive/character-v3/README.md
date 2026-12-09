# Estudos anteriores da personagem

Este diretório preserva os scripts do estudo anterior à integração do avatar aprovado.

- `build_character_v3.py` gera a escultura procedural, o esqueleto, o GLB e as vistas de inspeção no Blender. Execute com `blender --background --factory-startup --python-exit-code 1 --python tools/art/archive/character-v3/build_character_v3.py -- artifacts/character-v3/procedural-study`.
- `kimono-avatar.js` preserva a ligação experimental entre a escultura do quimono e o esqueleto procedural usado naquela revisão. Depende dessa estrutura de ossos e de uma URL local para o GLB do estudo, passada em `modelUrl`. A personagem aprovada usa seu próprio esqueleto e os clipes incorporados no GLB.

Renders, arquivos Blender e o GLB do quimono pertencem à área de arte local. A origem e a restrição de redistribuição desse estudo estão no [registro de assets](../../../../docs/art/asset-licenses.md).
