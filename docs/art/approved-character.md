# Personagem aprovada no Toronto Live

A malha em `public/assets/characters/character_deformacao.glb` é o arquivo fornecido em `toronto-character-runtime.zip`. O GLB foi mantido byte a byte, com 176.000 triângulos, 36 ossos e os sete clipes do pacote. SHA-256 `84d0cb7cb81a3465542edb7d8e2c8e17e5500f398a622600d961b32c608ed0e1`. O pacote fornecido não informa autor ou termos de licença separadamente.

O carregamento compartilha o asset e mantém a mesma raiz de personagem entre regiões. A malha é girada 180° e escalada para 1,98 unidade no jogo. O controlador do jogador continua responsável pela posição e pelas colisões. O avatar procedural é o fallback durante a carga e em caso de erro.

## Animação e terreno

- A velocidade efetiva após colisão escolhe entre repouso e locomoção. A caminhada e a corrida entram no mesmo frame do deslocamento com crossfade de 100 ms. Start fica reservado à partida lenta no joystick. Stop e Turn usam os clipes de transição do pacote.
- Shift seleciona Run. Com Shift e multiplicador de teste a partir de 1,5×, Sprint é selecionado quando há deslocamento suficiente.
- A taxa de reprodução acompanha a velocidade efetiva após colisões, incluindo o multiplicador de teste, até o limite de 1,75×. O bloqueio dos pés continua usando a passada calibrada do playground. Nas velocidades de travessia do Toronto Live, sobretudo em 15×, o deslocamento pode exceder o passo que o clipe consegue representar. O bloqueio horizontal dos pés é então atenuado para reduzir puxões na perna. Deslizamento residual é possível.
- O IK ajusta o apoio à altura da superfície da região. Alcance, altura da sola e tolerância de bloqueio usam a escala do modelo. O mixer é avaliado antes do IK e das molas de cabelo, roupa e acessórios.
- High usa mais subpassos e projeções de colisão das molas. Balanced mantém cabelo, roupa e IK com menos iterações. Low usa cabelo simplificado, sem IK ou sombra projetada do avatar.
- Trocas de cena, reposicionamentos de revisão, retomada da aba e descontinuidades reiniciam os bloqueios dos pés e as molas.

Diagnóstico de desenvolvimento em `?review=1`: o campo `avatar` em `canvas.dataset.reviewPose` registra clipe, cadência, pés apoiados, resets, triângulos e escala. O teste de produção com base `/game-toronto/` exige uma resposta HTTP 200 para o GLB no próprio subdiretório.

## Texturas

O atlas de cor, normal e rugosidade/metal tem centenas de ilhas UV pequenas e restos de outras cores entre elas. Na carga, `src/approved-character/atlas-seams.js` preenche, num worker, cada texel fora das ilhas com a cor da ilha mais próxima, para que filtragem e mipmaps não desenhem pontilhados nas costuras. O GLB não muda e os texels das ilhas ficam iguais. Spec 0014.

## Rig de autoria

O GLB original continua como fonte. O jogo acrescenta 30 juntas dos dedos e 17 controles faciais ao carregar a personagem. O esqueleto do jogo totaliza 86 ossos, contando os três auxiliares internos do apoio da mão direita. Coluna, clavículas, braços, pulsos, pernas, tornozelos, pontas dos pés, cabelo e acessórios continuam sob o rig original.

Para gerar o arquivo de autoria glTF binário com 83 ossos e os sete clipes originais:

```sh
node tools/art/export-character-rig.mjs
```

O destino padrão é `artifacts/character-v3/full-rig/toronto-character-rig.glb`. Também é possível passar outro caminho de saída. O export inclui a malha, as texturas originais e os pesos. Os três auxiliares procedurais da pose sentada pertencem ao jogo. O arquivo de autoria contém as juntas independentes da mão direita.

- **Rosto:** `Jaw`, `UpperLip`, `LowerLip` e os pares `LipCorner`, `Cheek`, `Eye`, `UpperLid`, `LowerLid`, `BrowInner` e `BrowOuter`. `LowerLip` segue a mandíbula e admite ajustes próprios.
- **Mãos:** polegar, indicador, médio, anelar e mínimo, com três juntas por dedo. O primeiro pivô fica ligado ao pulso. O apoio durante o ciclo de sentar continua usando os pesos calibrados desse gesto.
- **Pés:** cada lado já tem `Foot` e `Toe` para tornozelo e flexão da ponta do calçado.

Em desenvolvimento, com `?review=1`, `window.inspectCharacterRig()` lista os ossos e associa os nomes de controle aos nomes aceitos nas tracks de animação. É possível testar uma pose estática no console:

```js
window.setCharacterRigPose({
  'BrowInner.L': {offset:[0,.006,0]},
  Jaw: {rotation:[.10,0,0]},
  'Index2.R': {rotation:[0,0,.22]},
});
window.setCharacterRigPose({});
```

`offset` usa unidades locais do modelo e `rotation` usa radianos. Cada chamada define a pose completa dos controles adicionais. Os detalhes dos olhos e lábios estão pintados no atlas. Os controles deformam essa superfície. Piscar completamente, abrir bem a boca e olhar com globos oculares separados exigem geometria própria para closes convincentes.

### Piscada

A spec 0049 adiciona um morph calibrado na região de cada olho para comprimir a abertura pintada em uma linha fina de cílios durante a piscada. O efeito roda na personagem do jogo e usa o atlas atual.
