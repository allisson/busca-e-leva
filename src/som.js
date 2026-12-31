// O som do jogo, todo gerado por código. As regras do que se ouve vêm primeiro e não dependem do navegador; `criarSom` toca.
import { AGUA, VERDE } from './terreno.js';

// ---- Motor ----
// `marchas`: até que velocidade vai cada uma, em m/s. A 11 m/s, a velocidade do toque, nenhuma troca: o ronco ficaria indo e voltando.
export const MOTORES = {
  moto: { marchas: [4, 8, 13, 20], baixo: 62, alto: 128, corte: 620, volume: 0.03 },
  carro: { marchas: [5, 9.5, 15, 24], baixo: 36, alto: 80, corte: 460, volume: 0.045 },
};
// O tom do ronco sobe dentro da marcha e cai quando ela troca
export function tomDoMotor({ marchas, baixo, alto }, v) {
  const i = marchas.findIndex(m => v < m), k = i < 0 ? marchas.length - 1 : i, de = k ? marchas[k - 1] : 0;
  const f = Math.min(1, (v - de) / (marchas[k] - de));
  return baixo + (alto - baixo) * (k ? 0.4 + 0.6 * f : f);
}

// ---- Cidade ----
// Volume de 0 a 1 e lado, de -1 (esquerda) a 1 (direita), de algo a dx, dz de quem olha para `h`
export function daqui(dx, dz, h, alcance) {
  const d = Math.hypot(dx, dz);
  return { vol: Math.max(0, 1 - d / alcance) ** 2, lado: d < 1 ? 0 : (dz * Math.sin(h) - dx * Math.cos(h)) / d * Math.min(1, d / 8) * 0.8 };
}

const ANEIS = [6, 14, 24, 36, 50], RAIOS = 12;
// Quanto de água e de verde há em volta, de 0 a 1, com o perto valendo mais, e de que lado está a água
export function emVolta(terreno, eu, h) {
  let agua = 0, verde = 0, total = 0, sx = 0, sz = 0;
  for (const r of ANEIS) for (let i = 0; i < RAIOS; i++) {
    const a = i / RAIOS * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), c = terreno.em(eu.x + x * r, eu.z + z * r), p = 1 / r;
    total += p;
    if (c & AGUA) { agua += p; sx += x * p; sz += z * p; } else if (c & VERDE) verde += p;
  }
  const lado = agua ? (sz * Math.sin(h) - sx * Math.cos(h)) / agua * 0.8 : 0;
  return { agua: { vol: Math.min(1, agua / total * 2.5), lado }, verde: verde / total };
}

const LATIDO = 30, MOTOR_DO_ONIBUS = 45;
// Decide o que a cidade toca agora: o que soa sem parar (água e ônibus) e o que toca uma vez (`toques`)
export function criarOuvido(terreno, noite, sorte = Math.random) {
  let calado = 0; // um cachorro de cada vez
  return (eu, h, onibus, caes, dt) => {
    const { agua, verde } = emVolta(terreno, eu, h), toques = [];
    // De dia, passarinho; de noite, grilo. Onde há verde, mais vezes.
    if (sorte() < dt * (noite ? 0.25 + 0.9 * verde : 0.12 + 0.45 * verde)) toques.push({ tipo: noite ? 'grilo' : 'passaro', vol: 0.35 + 0.65 * sorte(), lado: sorte() * 1.4 - 0.7 });
    calado -= dt;
    for (const c of caes) {
      const o = daqui(c.x - eu.x, c.z - eu.z, h, LATIDO), alegre = c.feliz && !c.latiu; // late ao ver o jogador chegar a pé
      c.latiu = c.feliz;
      if (o.vol && calado <= 0 && (alegre || sorte() < dt * 0.06)) { calado = 3; toques.push({ tipo: 'latido', ...o }); }
    }
    let motor = { vol: 0, lado: 0, v: 0 };
    for (const b of onibus) {
      const o = daqui(b.x - eu.x, b.z - eu.z, h, MOTOR_DO_ONIBUS);
      if (b.rodando && b.v < 0.6 && o.vol) toques.push({ tipo: 'freio', ...o }); // o ar do freio, ao parar
      b.rodando = b.v > 2 || b.rodando && b.v >= 0.6;
      if (o.vol > motor.vol) motor = { ...o, v: b.v };
    }
    return { agua, onibus: motor, toques };
  };
}

// ---- Síntese ----
export function criarSom(veiculo, mar = false, c = new AudioContext()) {
  const geral = c.createGain(), cidade = c.createGain(), M = MOTORES[veiculo];
  geral.connect(c.destination); cidade.connect(geral); cidade.gain.value = 0;
  const chiado = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), dados = chiado.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;

  const ganho = (v, para) => { const g = c.createGain(); g.gain.value = v; g.connect(para); return g; };
  const filtro = (type, f, para, Q = 1) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; b.connect(para); return b; };
  const onda = (type, f, para) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(para); o.start(); return o; };
  const ruido = para => { const s = c.createBufferSource(); s.buffer = chiado; s.loop = true; s.connect(para); s.start(); };
  const lados = para => { const p = c.createStereoPanner(); p.connect(para); return p; };
  const ir = (param, v, em = 0.1) => param.setTargetAtTime(v, c.currentTime, em);

  // O motor do jogador: o ronco e, uma oitava abaixo, o corpo dele
  const motor = ganho(0, geral), abafa = filtro('lowpass', M.corte, motor), ronco = onda('sawtooth', M.baixo, abafa), corpo = onda('square', M.baixo / 2, ganho(0.35, abafa));
  // A água: chiado grave que vai e vem, devagar no mar e miúdo no açude
  const ladoAgua = lados(cidade), agua = ganho(0, ladoAgua), vaivem = ganho(0.6, agua);
  ruido(filtro('lowpass', mar ? 1100 : 850, vaivem)); onda('sine', mar ? 0.13 : 0.45, ganho(mar ? 0.4 : 0.2, vaivem.gain));
  // O ônibus mais perto
  const ladoOnibus = lados(cidade), onibus = ganho(0, ladoOnibus), diesel = onda('sawtooth', 32, filtro('lowpass', 420, onibus));

  // Um som curto: sobe de uma vez e some em `dur` segundos
  const curto = (em, dur, vol, para) => { const v = c.createGain(), t = c.currentTime + em; v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, dur / 4)); v.gain.exponentialRampToValueAtTime(0.0001, t + dur); v.connect(para); return v; };
  const apito = (type, de, ate, em, dur, vol, para) => { const o = c.createOscillator(), t = c.currentTime + em; o.type = type; o.frequency.setValueAtTime(de, t); o.frequency.exponentialRampToValueAtTime(ate, t + dur); o.connect(curto(em, dur, vol, para)); o.start(t); o.stop(t + dur); };
  const sopro = (type, f, em, dur, vol, para) => { const s = c.createBufferSource(), t = c.currentTime + em; s.buffer = chiado; s.connect(filtro(type, f, curto(em, dur, vol, para))); s.start(t, Math.random()); s.stop(t + dur); };
  const nota = (f, em, dur, tipo = 'triangle', vol = 0.16) => apito(tipo, f, f, em, dur, vol, geral);
  const TOQUES = {
    passaro: (vol, p) => { const f = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4), sobe = Math.random() < 0.5 ? 1.25 : 0.8; for (let i = 0; i < n; i++) apito('sine', f, f * sobe, i * 0.14, 0.1, 0.035 * vol, p); },
    grilo: (vol, p) => { for (let i = 0; i < 9; i++) apito('sine', 4300, 4250, i * 0.045 + Math.floor(i / 3) * 0.12, 0.035, 0.022 * vol, p); },
    latido: (vol, p) => { for (let i = 0; i < 2; i++) { apito('sawtooth', 620, 260, i * 0.24, 0.13, 0.11 * vol, filtro('lowpass', 1100, p)); sopro('bandpass', 900, i * 0.24, 0.08, 0.06 * vol, p); } },
    freio: (vol, p) => sopro('highpass', 2600, 0, 0.55, 0.05 * vol, p),
  };
  let ligado = true;
  const desligar = () => ir(motor.gain, 0);
  return {
    motor: v => { const f = tomDoMotor(M, v); ir(ronco.frequency, f, 0.07); ir(corpo.frequency, f / 2, 0.07); ir(motor.gain, M.volume * (0.75 + Math.min(1, v / 15) * 0.5)); },
    desligar,
    acordar: () => { if (c.state !== 'running') c.resume(); },
    // O que `criarOuvido` decidiu
    cidade: ({ agua: a, onibus: b, toques }) => {
      ir(cidade.gain, 1, 0.3);
      ir(agua.gain, a.vol * 0.15, 0.5); ir(ladoAgua.pan, a.lado, 0.3);
      ir(onibus.gain, b.vol * 0.12, 0.2); ir(ladoOnibus.pan, b.lado, 0.2); ir(diesel.frequency, 32 + Math.min(12, b.v) * 3.5, 0.3);
      for (const { tipo, vol, lado } of toques) { const p = lados(cidade); p.pan.value = lado; TOQUES[tipo](vol, p); }
    },
    calar: () => { desligar(); ir(cidade.gain, 0); }, // celular, Garagem ou mapa aberto
    // As rodas da frente e, logo depois, as de trás
    lombada: (v, comp) => { const vol = Math.min(1, v / 9); for (const em of [0, Math.min(0.5, comp * 0.6 / v)]) { apito('triangle', 170, 60, em, 0.16, 0.22 * vol, geral); sopro('lowpass', 750, em, 0.09, 0.14 * vol, geral); } },
    notas: l => l.forEach((f, i) => nota(f, i * 0.12, 0.4)),
    buzina: () => { nota(420, 0, 0.14, 'square', 0.05); nota(420, 0.2, 0.2, 'square', 0.05); },
    alternar: () => { ligado = !ligado; geral.gain.value = ligado ? 1 : 0; return ligado; },
  };
}
