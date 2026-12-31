// O direcional da tela de toque: do dedo para o que o jogador faz. Sem tela.
const FOLGA = 0.22, RETO = 0.2, ATRAS = 2.2; // as duas primeiras são do raio; a última é um ângulo, em radianos
const entre = v => Math.max(-1, Math.min(1, v));

// `dedo` vai de -1 a 1, com x para a direita e y para baixo. `norte` só existe na vista que não gira: é quanto falta
// para o jogador olhar para o alto da tela. Ali ele vai para onde o dedo aponta; nas outras, o dedo vira e freia.
// `forca`: quanto da velocidade máxima o dedo pede. Pouco dedo, devagar.
export function comandar(dedo, norte = null, v = 0) {
  const longe = Math.hypot(dedo.x, dedo.y), a = Math.atan2(dedo.x, -dedo.y), forca = 0.35 + 0.65 * Math.min(1, Math.max(0, longe - FOLGA) / 0.68);
  if (longe < FOLGA) return { cima: false, baixo: false, vira: 0, forca };
  if (norte !== null) {
    const falta = Math.atan2(Math.sin(norte - a), Math.cos(norte - a)), freia = Math.abs(falta) > ATRAS && v > 3; // freia antes de dar meia-volta
    return { cima: !freia, baixo: freia, vira: entre(falta / 0.5), forca };
  }
  // Conta quanto o dedo foi para o lado, e não o ângulo: perto do meio, o tremor do dedo muda muito o ângulo
  const baixo = Math.abs(a) > ATRAS, lado = Math.min(1, Math.max(0, Math.abs(dedo.x) - RETO) / (0.95 - RETO));
  return { cima: !baixo, baixo, vira: -Math.sign(dedo.x) * lado ** 1.6 || 0, forca };
}

// O volante dos botões ◀ e ▶: começa leve, para corrigir na reta, e firma enquanto se segura, para fazer a esquina.
// `lado`: 1 é a esquerda. `volante` guarda há quanto tempo o mesmo lado está apertado.
const LEVE = 0.35, FIRMA = 0.5; // parte da força no começo do toque, e segundos até a força toda
export function firmar(volante, lado, dt) {
  volante.seg = lado && lado === volante.lado ? volante.seg + dt : 0;
  volante.lado = lado;
  return lado * (LEVE + (1 - LEVE) * Math.min(1, volante.seg / FIRMA));
}
// Quão rápido o guidão chega aonde se pede. No toque ele endireita depressa: sem isso, o Veículo segue girando depois de soltar.
export const prontidao = (vira, giro, noToque) => noToque && (!vira || vira * giro < 0) ? 20 : 7;
