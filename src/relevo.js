// Altitude do chão em cada ponto da cidade, em metros, a partir da grade de `mapa.relevo`.
import { dentro } from './terreno.js';

const BEIRA = 45; // a curva entre os pontos da grade alcança 1,5 quadrado: com esta folga, a água e a margem ficam planas

// `planos`: contornos com o chão nivelado, como o adro da igreja e a praça do teatro.
export function criarRelevo(mapa, planos = []) {
  const r = mapa.relevo;
  if (!r) return { em: () => 0, rampa: () => [0, 0], giro: () => [0, 0] };
  const { lado, borda } = r, n = r.linhas.length, base = r.linhas[n >> 1][n >> 1], bruto = r.linhas.map(l => l.map(v => (v - base) / 10));
  const lim = i => Math.max(0, Math.min(n - 1, i));
  // O satélite treme cerca de 1 m de um ponto para o outro: cada ponto vale a média com os vizinhos
  const g = bruto.map((l, j) => l.map((_, i) => { let s = 0; for (const [b, q] of [[-1, 1], [0, 2], [1, 1]]) for (const [a, p] of [[-1, 1], [0, 2], [1, 1]]) s += bruto[lim(j + b)][lim(i + a)] * p * q; return s / 16; }));
  const aplainar = (p, nivel, folga) => {
    const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2), de = v => lim(Math.ceil((Math.min(...v) - folga + borda) / lado)), ate = v => lim(Math.floor((Math.max(...v) + folga + borda) / lado)), dentroDela = [];
    for (let j = de(zs); j <= ate(zs); j++) for (let i = de(xs); i <= ate(xs); i++) { const x = i * lado - borda, z = j * lado - borda; if (dentro(p, x, z) || distancia(p, x, z, true) < folga) dentroDela.push([i, j]); }
    if (!dentroDela.length) return;
    nivel ??= xs.map((x, i) => em(x, zs[i])).sort((a, b) => a - b)[xs.length >> 2];
    for (const [i, j] of dentroDela) g[j][i] = nivel;
    return nivel;
  };
  // Curva suave (B-spline de grau 2) sobre os 9 pontos em volta. Com `sobe`, a derivada de cada peso.
  const pesos = (f, sobe) => sobe ? [f - 0.5, -2 * f, f + 0.5] : [(0.5 - f) ** 2 / 2, 0.75 - f * f, (0.5 + f) ** 2 / 2];
  const ler = (x, z, k) => {
    const u = (x + borda) / lado, v = (z + borda) / lado, i = Math.round(u), j = Math.round(v), [a0, a1, a2] = pesos(u - i, k === 1), b = pesos(v - j, k === 2), i0 = lim(i - 1), i1 = lim(i), i2 = lim(i + 1);
    let s = 0;
    for (let m = 0; m < 3; m++) { const l = g[lim(j + m - 1)], q = b[m]; s += l[i0] * a0 * q; s += l[i1] * a1 * q; s += l[i2] * a2 * q; }
    return k ? s / lado : s;
  };
  const em = (x, z) => ler(x, z, 0);
  for (const a of mapa.mar ?? []) aplainar(a, -base / 10, 0);
  // O mesmo rio pode vir em contornos encostados: todos ficam no nível do primeiro
  const niveis = new Map();
  for (const a of mapa.agua) {
    const cantos = a.flatMap((x, i) => i % 2 ? [] : [`${x},${a[i + 1]}`]), nivel = aplainar(a, cantos.map(c => niveis.get(c)).find(v => v !== undefined), BEIRA);
    for (const c of cantos) niveis.set(c, nivel);
  }
  for (const p of planos) aplainar(p, undefined, BEIRA / 2);
  // Quanto o chão sobe, por metro, para leste e para o sul
  const rampa = (x, z) => [ler(x, z, 1), ler(x, z, 2)];
  const giro = (x, z, h) => inclinar(rampa(x, z), h);
  return { em, rampa, giro };
}

// Inclinação de quem está numa rampa virado para `h`: o giro em x (o nariz) e em z (o lado), para a ordem YXZ
export const inclinar = ([a, b], h) => { const s = Math.sin(h), c = Math.cos(h); return [-Math.atan(a * s + b * c), Math.atan(a * c - b * s)]; };

// Do ponto à linha `p`; com `fecha`, a linha volta ao começo, como a beira de um açude
export function distancia(p, x, z, fecha) {
  let d = Infinity;
  for (let i = fecha ? 0 : 2, k = fecha ? p.length - 2 : 0; i < p.length; k = i, i += 2) {
    const ax = p[k], az = p[k + 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return d;
}
