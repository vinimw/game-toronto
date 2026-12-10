# 0036 · Tronco mais ereto durante o apoio

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, rig
- **Depende de:** 0027, 0032 e 0035
- **Afeta:** inclinação lateral do tronco, contraposição da cabeça e alcance do ombro direito
- **Specs consultadas:** 0032 e 0035

## Decisão

Reduzir a inclinação lateral aplicada ao tronco no apoio de 0,62 para 0,46 radiano. Reduzir também a contraposição da cabeça. Para recuperar o alcance, aproximar o apoio da personagem e deixar o ombro direito descer ligeiramente durante a transferência de peso.

Usar os mesmos movimentos de quadril e pernas e o mesmo clipe reversível da spec 0035. A alteração do ombro é desfeita ao restaurar a pose base do esqueleto.

## Alternativa considerada

Reduzir só o ângulo do tronco deixou a mão suspensa na trilha de High Park. Baixar o quadril mudaria a trajetória das pernas. O ajuste local do ombro mantém a perna e o pé nas posições aprovadas.

## Validação

O teste de apoio em rampa verifica o limite de inclinação lateral, a folga da palma e a preservação da altura do quadril. A gravação em High Park acompanha a nova pose nos dois sentidos.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0037](0037-inclinacao-lateral-mais-gradual.md) ajusta a cadência da inclinação sem mudar a trajetória das mãos.
