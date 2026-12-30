// O movimento que não trabalha nem atrapalha: pontos de ônibus, gente parada, roda de bola, cachorros e pássaros. Sem tela.
import { deCarro } from './rotas.js';
import { RUA, AGUA, SOLIDO, VERDE, dentro } from './terreno.js';

const pares = p => { const l = []; for (let i = 0; i < p.length; i += 2) l.push([p[i], p[i + 1]]); return l; };
const emVolta = (x, z, r) => [[x, z], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r])];
// Ponto a `lado` metros para a direita e `frente` metros adiante de quem está em `o`, virado para `h`
const ao = (o, lado, frente, gira = 0) => ({ x: o.x - Math.cos(o.h) * lado + Math.sin(o.h) * frente, z: o.z + Math.sin(o.h) * lado + Math.cos(o.h) * frente, h: o.h + gira });

// Leva cada ponto do mapa para a calçada da rua mais próxima e marca na ligação da malha (`pontos`) onde o ônibus para.
export function criarPontos(malha, mapa, altas = new Set()) {
  const LADO = 60, celula = (i, j) => i * 4096 + j, porLugar = new Map(), lista = pares(mapa.onibus ?? []).map(([x, z]) => ({ x, z, d: 14 })), feitos = [];
  for (const p of lista) { const k = celula(Math.floor(p.x / LADO), Math.floor(p.z / LADO)); if (porLugar.has(k)) porLugar.get(k).push(p); else porLugar.set(k, [p]); }
  malha.forEach((a, de) => {
    for (const v of a.viz) {
      if (!v.livre || !deCarro(v.rua) || v.d < 3 || v.rua.c === 'service' || altas.has(v.rua)) continue;
      const b = malha[v.no], ux = (b.x - a.x) / v.d, uz = (b.z - a.z) / v.d;
      for (let i = Math.floor((Math.min(a.x, b.x) - 14) / LADO); i <= Math.floor((Math.max(a.x, b.x) + 14) / LADO); i++) for (let j = Math.floor((Math.min(a.z, b.z) - 14) / LADO); j <= Math.floor((Math.max(a.z, b.z) + 14) / LADO); j++) for (const p of porLugar.get(celula(i, j)) ?? []) {
        const reto = (p.x - a.x) * ux + (p.z - a.z) * uz, s = Math.max(0, Math.min(v.d - 2, reto)), direita = (p.z - a.z) * ux - (p.x - a.x) * uz;
        if (Math.abs(s - reto) > 2.1 || direita < -0.5 && !v.rua.m) continue; // `s` fica antes de onde o carro passa ao trecho seguinte; na mão dupla, vale a pista do lado do ponto
        if (Math.abs(direita) < p.d) Object.assign(p, { d: Math.abs(direita), via: v, de, s, ux, uz });
      }
    }
  });
  for (const { via, de, s, ux, uz } of lista) {
    if (!via) continue;
    const o = via.rua.l / 2 + 1.35, x = malha[de].x + ux * s - uz * o, z = malha[de].z + uz * s + ux * o;
    if (feitos.some(q => Math.hypot(q.x - x, q.z - z) < 25)) continue;
    (via.pontos ??= []).push(s);
    feitos.push({ x, z, h: Math.atan2(uz, -ux) }); // de frente para a rua
  }
  return feitos;
}

// As cenas de rua de uma quadra (`x` e `z` são o meio dela): o móvel de cada uma e o lugar de quem está nela. A mesma quadra tem sempre as mesmas.
export function criarCenas(mapa, pontos, terreno, { x: qx, z: qz, arvores }, lado, sorte) {
  const aqui = (x, z) => Math.abs(x - qx) <= lado / 2 && Math.abs(z - qz) <= lado / 2, cenas = [], por = (tipo, o, gente = []) => cenas.push({ tipo, x: o.x, z: o.z, h: o.h, gente });
  const roda = (x, z, r) => por('bola', { x, z, h: sorte() * 6.3 }, Array.from({ length: 5 }, (_, i) => { const a = i * 0.4 * Math.PI; return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, h: a + Math.PI, jeito: 'joga', vez: i }; }));
  const vazio = (x, z, r, chao) => emVolta(x, z, r).every(([a, b]) => (terreno.em(a, b) & ~chao) === 0);
  for (const p of pontos) {
    if (!aqui(p.x, p.z) || [-1.4, 0, 1.4].some(k => terreno.em(p.x - Math.cos(p.h) * k, p.z + Math.sin(p.h) * k) & (RUA | SOLIDO | AGUA))) continue;
    const n = 1 + Math.floor(sorte() * 3);
    por('abrigo', p, [[0.55, -0.32, 'senta'], [-0.5, 0.25], [1.75, 0.1]].slice(0, n).map(([l, f, jeito]) => ({ ...ao(p, l, f, jeito ? 0 : (sorte() - 0.5) * 1.2), jeito })));
    const c = ao(p, 4.6, -0.1);
    if (sorte() < 0.3 && emVolta(c.x, c.z, 0.7).every(([a, b]) => !(terreno.em(a, b) & (RUA | SOLIDO | AGUA)))) por('pipoca', c, [{ ...ao(c, 0, -0.75) }]);
  }
  for (const { t, p } of mapa.verde) {
    if (t !== 'quadra' && !(t === 'areia' && mapa.mar)) continue; // areia longe do mar é campo
    const v = pares(p), x0 = Math.min(...v.map(q => q[0])), x1 = Math.max(...v.map(q => q[0])), z0 = Math.min(...v.map(q => q[1])), z1 = Math.max(...v.map(q => q[1]));
    if (t === 'quadra') {
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
      if (aqui(x, z) && emVolta(x, z, 4.5).every(([a, b]) => dentro(p, a, b)) && vazio(x, z, 4.5, VERDE)) roda(x, z, 3.6);
      continue;
    }
    if (x1 < qx - lado / 2 || x0 > qx + lado / 2 || z1 < qz - lado / 2 || z0 > qz + lado / 2) continue;
    for (let a = qx - lado / 2; a < qx + lado / 2 - 9; a += 17) for (let b = qz - lado / 2; b < qz + lado / 2 - 9; b += 17) {
      const x = a + sorte() * 9, z = b + sorte() * 9, k = sorte();
      if (k > 0.42 || !dentro(p, x, z) || !vazio(x, z, 3, VERDE) || arvores.some(q => Math.hypot(q[0] - x, q[1] - z) < 3)) continue;
      const naBeira = emVolta(x, z, 9).slice(1).find(([a, b]) => terreno.em(a, b) & RUA); // perto do calçadão
      if (naBeira) { if (k < 0.3) { const o = { x, z, h: Math.atan2(naBeira[0] - x, naBeira[1] - z) }; por('coco', o, [{ ...ao(o, 0, -0.8) }]); } } else if (k < 0.07 && vazio(x, z, 5, VERDE)) roda(x, z, 3.6);
      else { const o = { x, z, h: sorte() * 6.3 }; por('guardaSol', o, [ao(o, 0.62, -0.1), ao(o, -0.62, -0.1)].slice(0, 1 + Math.floor(sorte() * 2)).map(g => ({ ...g, jeito: 'senta' }))); }
    }
  }
  return cenas;
}

// Reparte os poucos bonecos entre os lugares mais próximos. Quem já está num lugar perto fica nele, para não sumir à vista.
const VISTA = 130;
export function ocupar(bonecos, cenas, eu) {
  const longe = o => Math.hypot(o.x - eu.x, o.z - eu.z);
  for (const b of bonecos) if (b.lugar && longe(b.lugar) > VISTA + 15) b.lugar = null;
  const cheios = new Set(bonecos.map(b => b.lugar)), livres = bonecos.filter(b => !b.lugar), vagos = cenas.filter(c => longe(c) < VISTA).sort((a, b) => longe(a) - longe(b)).flatMap(c => c.gente.map(g => ({ g, d: longe(c) }))).filter(({ g }) => !cheios.has(g));
  for (const { g, d } of vagos) {
    let b = livres.shift();
    if (!b) { // sem ninguém livre, vem o que está bem mais longe do que este lugar
      b = bonecos.reduce((m, q) => longe(q.lugar) > longe(m.lugar) ? q : m);
      if (longe(b.lugar) < Math.max(70, d + 40)) break;
    }
    b.lugar = g;
  }
}

// Roda de bola com cinco: quem está com ela toca para o segundo ao lado. `f` vai de 0 a 1 em cada passe.
const PASSE = 1.15;
export function passe(t) { const k = Math.floor(t / PASSE); return { de: k * 2 % 5, para: (k + 1) * 2 % 5, f: t / PASSE - k }; }

// ---- Pássaros ----
// Um bando de pombos cisca no chão e levanta voo quando o jogador chega perto. Depois pousa em outro lugar.
export const ESPANTA = 8, VOO = 4;
export function criarBando(sorte, n = 7) {
  return { x: 1e6, z: 0, voa: null, aves: Array.from({ length: n }, () => ({ dx: (sorte() - 0.5) * 3.4, dz: (sorte() - 0.5) * 3.4, h: sorte() * 6.3, fase: sorte() * 6.3, rumo: (sorte() - 0.5) * 1.4, sobe: 3.2 + sorte() * 1.6 })) };
}
export function cuidarDoBando(b, eu, t, pousar) {
  const d = Math.hypot(b.x - eu.x, b.z - eu.z);
  if (b.voa === null && d < ESPANTA) { b.voa = t; b.fuga = Math.atan2(b.x - eu.x, b.z - eu.z); }
  if (d > 150 || b.voa !== null && t - b.voa > VOO) { const l = pousar(); if (l) Object.assign(b, l, { voa: null }); }
}
// Onde está cada ave: { x, y (acima do chão), z, h, asa (0 fechada) , bico (quanto se abaixa) }
export function avesDe(b, t) {
  return b.aves.map(a => {
    if (b.voa === null) {
      const c = (t * 0.5 + a.fase) % 6.3, cisca = Math.sin(t * 9 + a.fase * 5) > 0 && c < 3.5 ? 1 : 0;
      return { x: b.x + a.dx + Math.sin(t * 0.3 + a.fase) * 0.25, y: 0, z: b.z + a.dz + Math.cos(t * 0.23 + a.fase) * 0.25, h: a.h + Math.sin(t * 0.4 + a.fase), asa: 0, bico: cisca };
    }
    const q = Math.max(0, t - b.voa - a.fase * 0.04), h = b.fuga + a.rumo, k = 7 * q * Math.min(1, q + 0.3);
    return { x: b.x + a.dx + Math.sin(h) * k, y: a.sobe * q * Math.min(1, q * 2 + 0.2), z: b.z + a.dz + Math.cos(h) * k, h: q ? h : a.h, asa: q ? Math.sin(t * 34 + a.fase) : 0, bico: 0 };
  });
}
// Pássaros que rodam no alto, sempre em volta de quem olha
export function noAlto(i, eu, t) {
  const r = 55 + i % 3 * 16, a = t * 0.11 + i * 0.55 + Math.floor(i / 3) * 2.2, plana = Math.sin(t * 0.7 + i * 2) > -0.1;
  return { x: eu.x + Math.sin(a) * r, z: eu.z + Math.cos(a) * r, y: 30 + i % 4 * 4 + Math.sin(t * 0.4 + i) * 2, h: a + Math.PI / 2, asa: plana ? 0.18 : Math.sin(t * 9 + i) * 0.7, bico: 0 };
}

// ---- Cachorros ----
// De vez em quando o cachorro para e senta. Com o jogador a pé por perto, para e abana o rabo.
export function humor(c, eu, dt, sorte = Math.random) {
  c.resta = (c.resta ?? sorte() * 12) - dt;
  if (c.resta < 0) { c.quieto = !c.quieto; c.resta = c.quieto ? 3 + sorte() * 4 : 10 + sorte() * 14; }
  c.feliz = !!eu.pe && Math.hypot(c.x - eu.x, c.z - eu.z) < 4.5;
  return c.quieto || c.feliz;
}
