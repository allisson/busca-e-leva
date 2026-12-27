// O direcional da tela de toque: do dedo para o que o jogador faz. Sem tela.
const FOLGA = 0.22, RETO = 0.17, CHEIO = 1.2, ATRAS = 2.2; // a primeira é do raio; as outras são ângulos, em radianos
const entre = v => Math.max(-1, Math.min(1, v));

// `dedo` vai de -1 a 1, com x para a direita e y para baixo. `norte` só existe na vista que não gira: é quanto falta
// para o jogador olhar para o alto da tela. Ali ele vai para onde o dedo aponta; nas outras, o dedo vira e freia.
export function comandar(dedo, norte = null, v = 0) {
  if (Math.hypot(dedo.x, dedo.y) < FOLGA) return { cima: false, baixo: false, vira: 0 };
  const a = Math.atan2(dedo.x, -dedo.y);
  if (norte !== null) {
    const falta = Math.atan2(Math.sin(norte - a), Math.cos(norte - a)), freia = Math.abs(falta) > ATRAS && v > 3; // freia antes de dar meia-volta
    return { cima: !freia, baixo: freia, vira: entre(falta / 0.5) };
  }
  const baixo = Math.abs(a) > ATRAS, lado = baixo ? Math.PI - Math.abs(a) : Math.abs(a);
  return { cima: !baixo, baixo, vira: -Math.sign(a) * entre(Math.max(0, lado - RETO) / (CHEIO - RETO)) || 0 };
}
