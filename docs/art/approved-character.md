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
