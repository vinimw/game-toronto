# 0071 · Direção do joystick e câmera touch

- **Status:** implementada
- **Área:** controles, camera, personagem
- **Depende de:** 0001 (rig), 0008 (esterço do joystick)
- **Afeta:** direção de caminhada para trás e avanço durante órbita manual no rig acoplado
- **Specs lidas antes de começar:** 0001, 0008

## Decisão

Empurrar o joystick para baixo mantém a câmera no seu rumo e vira o corpo na direção do deslocamento com interpolação angular. Um segundo toque na câmera orienta o avanço pelo yaw renderizado. Ao soltar a câmera, a locomoção conserva o rumo já alcançado. O esterço sem órbita continua usando a resposta analógica existente.

## Alternativas

Reproduzir o clipe da caminhada ao contrário deixaria a personagem voltada para o lado oposto ao destino. Recalcular todo o esterço a partir da câmera a cada frame reintroduziria realimentação nas curvas.

## Resultado

O rig separa o rumo da câmera da rotação do corpo durante a caminhada para trás. O comando de deslocamento continua relativo à câmera e mantém a intensidade analógica. Ao avançar e girar a câmera ao mesmo tempo, o joystick passa a usar o yaw que está na tela. Ao soltar o segundo toque, o avanço mantém o novo rumo.

Testes a 30, 60 e 120 Hz verificaram a virada, a estabilidade da órbita e a retomada do avanço. No Chrome com touch emulado (390 × 844), o avatar andou 2,85 m para trás com o corpo alinhado ao deslocamento e a câmera estável. Com dois dedos, a câmera girou cerca de 36° e o deslocamento acompanhou a nova direção. Build e 342 testes JavaScript e 14 Python aprovados. Sem teste em celular físico.
