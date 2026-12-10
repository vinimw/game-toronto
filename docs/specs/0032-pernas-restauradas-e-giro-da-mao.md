# 0032 · Pernas restauradas e giro da mão

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, rig
- **Depende de:** 0026, 0027, 0030 e 0031
- **Afeta:** perfil do quadril na animação de sentar e orientação do braço direito no apoio
- **Specs consultadas:** 0026, 0030 e 0031

## Decisão

Restaurar os perfis de altura do quadril e de inclinação do tronco da spec 0030. A matemática das pernas e os alvos dos pés continuam usando o mesmo progresso. A retirada da mão mantém a janela mais longa da spec 0031.

A medição do rig real encontrou inversões na pronação calculada a partir da orientação global da mão. Usar a pronação calibrada do antebraço direito em um único sentido e orientar a palma pela menor rotação necessária para apontá-la para o piso. Os dedos acompanham a direção do braço e o ponto de apoio fica mais próximo do quadril, dentro do alcance sem baixar o corpo.

## Alternativa considerada

Forçar uma direção global para os dedos obrigava pulso e antebraço a compensarem o giro do alvo. A normal do piso resolve a orientação necessária para o apoio com menos rotação no pulso.

## Validação

A regressão verifica que as alturas do quadril voltaram aos valores anteriores e que o antebraço mantém um único sentido de pronação em toda a animação. A gravação inclui corpo inteiro e detalhe da mão em uma trilha inclinada.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0033](0033-retorno-suave-da-mao-ao-colo.md) suaviza o trajeto entre o apoio no piso e a pose de repouso.
