// O que há em cada lugar do dia a dia e onde fica: bancos, postos, letreiros, lombadas, passagens de nível, torres e placas de esquina. Sem tela.
import { deCarro } from './rotas.js';
import { distancia } from './relevo.js';
import { RUA, AGUA, SOLIDO, CALCADA, PASSEIO, dentro } from './terreno.js';

const pares = p => { const v = []; for (let i = 0; i < p.length; i += 2) v.push([p[i], p[i + 1]]); return v; };
const OCUPADO = RUA | AGUA | SOLIDO;
const roda = (x, z, r) => [[x, z], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [x + Math.cos(i * Math.PI / 4) * r, z + Math.sin(i * Math.PI / 4) * r])];

// Reparte a lista em quadrados de `lado` metros, para não olhar a cidade toda a cada pergunta. `caixaDe` diz o retângulo de cada item.
function repartir(lista, lado, caixaDe) {
  const casas = new Map(), k = (i, j) => i * 100003 + j;
  for (const o of lista) { const [a, b, c, d] = caixaDe(o); for (let i = Math.floor(a / lado); i <= c / lado; i++) for (let j = Math.floor(b / lado); j <= d / lado; j++) if (casas.has(k(i, j))) casas.get(k(i, j)).push(o); else casas.set(k(i, j), [o]); }
  return (x, z) => { const l = new Set(), I = Math.floor(x / lado), J = Math.floor(z / lado); for (let i = I - 1; i <= I + 1; i++) for (let j = J - 1; j <= J + 1; j++) for (const o of casas.get(k(i, j)) ?? []) l.add(o); return l; };
}
const caixaDaLinha = ({ p }) => { const c = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i++) { const e = i % 2; c[e] = Math.min(c[e], p[i]); c[e + 2] = Math.max(c[e + 2], p[i]); } return c; };

// O lugar livre mais perto do ponto do mapa, com `folga` em volta, a até `ate` metros dele; ou null
export function vagoPerto(terreno, x, z, folga, ate) {
  for (let d = 0; d <= ate; d += 0.5) for (const [a, b] of d ? roda(x, z, d).slice(1) : [[x, z]]) if (roda(a, b, folga).every(q => !(terreno.em(...q) & OCUPADO))) return { x: a, z: b };
  return null;
}

// O ponto de rua mais perto: { x, z, ux, uz, d, rua }, com o rumo em que ela corre
export function ruaPerto(ruas, x, z, max, serve = () => true) {
  let melhor = null;
  for (const rua of ruas) if (serve(rua)) for (let i = 2; i < rua.p.length; i += 2) {
    const [ax, az, bx, bz] = rua.p.slice(i - 2, i + 2);
    if (Math.min(ax, bx) - x > max || x - Math.max(ax, bx) > max || Math.min(az, bz) - z > max || z - Math.max(az, bz) > max) continue;
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    if (!l) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l ** 2)), d = Math.hypot(ax + dx * t - x, az + dz * t - z);
    if (d <= max && !(melhor?.d <= d)) melhor = { x: ax + dx * t, z: az + dz * t, ux: dx / l, uz: dz / l, d, rua };
  }
  return melhor;
}

// Retângulo de meio comprimento `a`, ao longo de x, e meia largura `b`, virado `g` em volta de (x, z)
const canto = ({ x, z, g }, a, b) => [x + Math.cos(g) * a + Math.sin(g) * b, z - Math.sin(g) * a + Math.cos(g) * b];
const caixa = (o, a, b) => [[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([p, q]) => canto(o, p, q));
const cabeCaixa = (terreno, o, a, b) => { for (let i = -a; i <= a; i += a / 6) for (let j = -b; j <= b; j += b / 5) if (terreno.em(...canto(o, i, j)) & OCUPADO) return false; return true; };

// Um posto: bombas debaixo da cobertura que o mapa tem ou de uma nova, e o totem na beira da rua
function montarPosto(terreno, tetos, ruas, x, z) {
  const rua = ruaPerto(ruas, x, z, 60, deCarro), l = [];
  if (!rua) return l;
  const meio = v => [0, 1].map(k => v.reduce((s, q) => s + q[k], 0) / v.length);
  const teto = tetos.map(b => { const v = pares(b.p), [cx, cz] = meio(v); return { v, x: cx, z: cz, d: dentro(b.p, x, z) ? 0 : Math.hypot(cx - x, cz - z) }; }).filter(q => q.d < 25).sort((a, b) => a.d - b.d)[0];
  let o = null, vao = 3;
  if (teto) {
    const lados = teto.v.map((a, i) => { const b = teto.v[(i + 1) % teto.v.length]; return [b[0] - a[0], b[1] - a[1], Math.hypot(b[0] - a[0], b[1] - a[1])]; }), [dx, dz, comp] = lados.reduce((a, b) => b[2] > a[2] ? b : a);
    o = { x: teto.x, z: teto.z, g: Math.atan2(-dz, dx) }; vao = Math.min(4, comp / 4);
  } else {
    const g = Math.atan2(-rua.uz, rua.ux);
    for (let d = 0; d <= 18 && !o; d += 2) for (const [a, b] of d ? roda(x, z, d).slice(1) : [[x, z]]) if (cabeCaixa(terreno, { x: a, z: b, g }, 6, 4.5)) { o = { x: a, z: b, g }; break; }
    if (o) l.push({ tipo: 'cobertura', ...o });
  }
  if (o) for (const s of [-vao, vao]) {
    const [bx, bz] = canto(o, s, 0), b = { x: bx, z: bz, g: o.g };
    if (!cabeCaixa(terreno, b, 1.3, 0.5)) continue;
    terreno.poligono(caixa(b, 1.3, 0.5), SOLIDO); l.push({ tipo: 'bomba', ...b });
  }
  // Da rua para dentro do terreno, em frente ao posto ou ao lado, o primeiro lugar livre
  const coberto = teto ? teto.v.flat() : o && caixa(o, 6, 4);
  const dx = (o ?? { x }).x - rua.x, dz = (o ?? { z }).z - rua.z, D = Math.hypot(dx, dz) || 1;
  for (const lado of [0, 7, -7, 10, -10]) for (let s = rua.rua.l / 2 + PASSEIO + 1.2; s < Math.max(D, 12); s += 0.5) {
    const t = { x: rua.x + dx / D * s + rua.ux * lado, z: rua.z + dz / D * s + rua.uz * lado, g: Math.atan2(rua.ux, rua.uz) }; // de lado para a rua: quem vem por ela vê a face
    if (roda(t.x, t.z, 1.1).some(q => terreno.em(...q) & (OCUPADO | CALCADA) || coberto && dentro(coberto, ...q))) continue; // mais alto que a cobertura, fica fora dela
    terreno.poligono(caixa(t, 0.5, 0.5), SOLIDO); l.push({ tipo: 'totem', ...t });
    return l;
  }
  return l;
}

const FACE = { banco: 0.6, lixeira: 0.4, piquenique: 1, ginastica: 1 }; // folga de cada móvel leve
const ALTAS = { reservatorio: 1.6, antena: 1.2 }; // meio lado da base

// Os móveis no lugar certo, os que não cabem de fora, e as torres com os fios. Pinta no terreno o que barra a passagem.
export function criarDetalhes(mapa, terreno, marcos = []) {
  const moveis = [], altas = [], tetos = mapa.predios.filter(p => p.t === 'roof'), noMarco = (x, z, d) => marcos.some(m => Math.hypot(m.x - x, m.z - z) < d);
  const ruasEm = repartir(mapa.ruas, 60, caixaDaLinha), junto = (t, { x, z }, d) => moveis.some(m => m.tipo === t && Math.hypot(m.x - x, m.z - z) < d);
  for (const { t, p: [x, z] } of mapa.servicos ?? []) if (t === 'posto') moveis.push(...montarPosto(terreno, tetos, ruasEm(x, z), x, z));
  for (const { t, p: [x, z] } of mapa.moveis ?? []) {
    if (ALTAS[t]) {
      const q = vagoPerto(terreno, x, z, ALTAS[t], 10);
      if (q) terreno.poligono(caixa({ ...q, g: 0 }, ALTAS[t], ALTAS[t]), SOLIDO);
      altas.push({ tipo: t, ...q ?? { x, z }, g: 0 }); // sem lugar no chão, a antena sai do telhado
      continue;
    }
    if (noMarco(x, z, t === 'brinquedos' ? 25 : 6)) continue; // o marco já tem os dele
    if (t === 'brinquedos') {
      const q = vagoPerto(terreno, x, z, 3.6, 8);
      if (!q || junto(t, q, 10)) continue;
      const o = { tipo: t, ...q, g: 0 };
      for (const s of [-1.9, 1.9]) { const [a, b] = canto(o, s, 0); terreno.poligono(caixa({ x: a, z: b, g: 0 }, 1.3, 1.6), SOLIDO); }
      moveis.push(o); continue;
    }
    const q = vagoPerto(terreno, x, z, FACE[t], 5);
    if (!q || junto(t, q, FACE[t] * 1.8)) continue;
    const r = ruaPerto(ruasEm(q.x, q.z), q.x, q.z, 15); // de frente para o caminho
    moveis.push({ tipo: t, ...q, g: r ? Math.atan2(r.x - q.x, r.z - q.z) : 0 });
  }
  // Passagem de nível: uma placa de cada lado da linha, à direita de quem chega
  for (const [x, z] of pares(mapa.travessias ?? [])) {
    const r = ruaPerto(ruasEm(x, z), x, z, 6, deCarro);
    if (r) for (const s of r.rua.m ? [1] : [1, -1]) {
      const hx = r.ux * s, hz = r.uz * s, o = r.rua.l / 2 + 0.7, px = r.x - hx * 5 - hz * o, pz = r.z - hz * 5 + hx * o;
      if (!(terreno.em(px, pz) & OCUPADO)) moveis.push({ tipo: 'cruz', x: px, z: pz, g: Math.atan2(-hx, -hz) });
    }
  }
  const torres = new Map(), vaos = [];
  for (const linha of mapa.energia ?? []) {
    const v = pares(linha), postes = v.map(([x, z], i) => {
      const k = `${x},${z}`;
      if (!torres.has(k)) { // as linhas que se juntam dividem a torre
        const a = v[Math.max(0, i - 1)], b = v[Math.min(v.length - 1, i + 1)], q = vagoPerto(terreno, x, z, 1, 6);
        if (q) terreno.poligono(caixa({ ...q, g: 0 }, 0.9, 0.9), SOLIDO);
        torres.set(k, { tipo: 'torre', ...q ?? { x, z }, g: Math.atan2(b[0] - a[0], b[1] - a[1]) });
      }
      return torres.get(k);
    });
    for (let i = 1; i < postes.length; i++) vaos.push([postes[i - 1], postes[i]]);
  }
  return { moveis, altas: [...altas, ...torres.values()], vaos };
}

// Em que construção fica cada serviço: a que contém o ponto ou, na falta, a mais perto. A escola é a maior construção do terreno dela.
// shortcut: um serviço por construção; pôr vários letreiros quando um shopping precisar.
export function ligarServicos(servicos, construcoes) {
  const donos = new Map(), daqui = repartir(construcoes, 150, c => [c.p[0], c.p[1], c.p[0], c.p[1]]), area = p => { let s = 0; for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) s += p[k] * p[i + 1] - p[i] * p[k + 1]; return Math.abs(s); };
  for (const { t, p: [x, z], a } of servicos ?? []) {
    if (t === 'posto') continue;
    let melhor = null, menor = 12;
    const perto = [...daqui(x, z)].filter(c => c.t !== 'roof' && !donos.has(c));
    const dela = a ? perto.filter(c => dentro(a, (c.p[0] + c.p[4]) / 2, (c.p[1] + c.p[5]) / 2)) : [];
    if (dela.length) melhor = dela.reduce((m, c) => area(c.p) > area(m.p) ? c : m);
    else for (const c of perto) { const d = dentro(c.p, x, z) ? 0 : distancia(c.p, x, z, true); if (d < menor) { menor = d; melhor = c; } }
    if (melhor) donos.set(melhor, t);
  }
  return donos;
}

// A parede de frente para a rua: a mais comprida que dá para ela ou, sem nenhuma, a mais comprida. `v` está orientado; devolve o índice do primeiro canto.
export function frenteDe(v, terreno) {
  const lados = v.map((a, i) => { const b = v[(i + 1) % v.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (a[0] + b[0]) / 2 + (b[1] - a[1]) / l * 4, z = (a[1] + b[1]) / 2 - (b[0] - a[0]) / l * 4; return { i, l, rua: !!(terreno.em(x, z) & (RUA | CALCADA)) }; });
  return lados.reduce((m, q) => q.rua !== m.rua ? q.rua ? q : m : q.l > m.l ? q : m).i;
}

// ---- Lombadas ----
const MEIO = { lombada: 1.5, elevada: 3.2 }, ALTO = { lombada: 0.1, elevada: 0.13 };
export const COMPASSO = { lombada: 4.5, elevada: 6 }; // m/s com que o trânsito passa por cima
// Altura em cima dela, a `s` metros do meio pelo rumo da rua
export const perfilDaLombada = (t, s) => { const f = MEIO[t] - Math.abs(s); return f <= 0 ? 0 : ALTO[t] * (t === 'elevada' ? Math.min(1, f) : Math.sin(f / MEIO[t] * Math.PI / 2)); };
// Põe cada lombada atravessada na rua e marca na malha (`lombadas`) onde o carro reduz
export function criarLombadas(nos, mapa) {
  const lista = [];
  for (const { t, p: [x, z] } of mapa.lombadas ?? []) {
    let melhor = null;
    for (const n of nos) if (Math.abs(n.x - x) < 25 && Math.abs(n.z - z) < 25) for (const v of n.viz) {
      if (!v.livre || !deCarro(v.rua)) continue;
      const b = nos[v.no], ux = (b.x - n.x) / v.d, uz = (b.z - n.z) / v.d, s = (x - n.x) * ux + (z - n.z) * uz, d = Math.abs((x - n.x) * uz - (z - n.z) * ux);
      if (s < 0.05 || s > v.d + 0.05 || d > 4) continue; // no nó, vale a ligação que chega a ele
      if (!(melhor?.d <= d)) melhor = { d, x: n.x + ux * s, z: n.z + uz * s, ux, uz, larg: v.rua.l, rua: v.rua };
      (v.lombadas ??= []).push({ t, s });
    }
    if (melhor) lista.push({ t, meia: MEIO[t], ...melhor });
  }
  const altura = (x, z) => { for (const l of lista) { const dx = x - l.x, dz = z - l.z; if (Math.abs(dx) < 12 && Math.abs(dz) < 12 && Math.abs(dz * l.ux - dx * l.uz) < l.larg / 2) { const h = perfilDaLombada(l.t, dx * l.ux + dz * l.uz); if (h) return h; } } return 0; };
  // Quanto sobe por metro para quem está virado para `h`, medido entre as rodas
  const subida = (x, z, h) => { const a = Math.sin(h) * 0.7, b = Math.cos(h) * 0.7; return (altura(x + a, z + b) - altura(x - a, z - b)) / 1.4; };
  return { lista, altura, subida };
}

// ---- Placas de esquina ----
// Um poste por cruzamento, na primeira esquina com calçada livre, com uma placa ao longo de cada rua, que se afasta do cruzamento: { x, z, placas: [{ nome, ux, uz }] }
export function placasDeEsquina(cruzes, nos, terreno) {
  const l = [];
  for (const n of cruzes) {
    const ruas = [];
    for (const v of n.viz) if (v.rua.n && deCarro(v.rua) && !v.sobe && !ruas.some(r => r.nome === v.rua.n)) ruas.push({ nome: v.rua.n, l: v.rua.l, ux: (nos[v.no].x - n.x) / v.d, uz: (nos[v.no].z - n.z) / v.d });
    const [a, b] = ruas;
    if (!b || Math.abs(a.ux * b.uz - a.uz * b.ux) < 0.5 || l.some(o => Math.hypot(o.x - n.x, o.z - n.z) < 18)) continue; // rua que só muda de nome não é esquina
    for (const [s, t] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const p = b.l / 2 + 0.9, q = a.l / 2 + 0.9, x = n.x + a.ux * s * p + b.ux * t * q, z = n.z + a.uz * s * p + b.uz * t * q;
      if ((terreno.em(x, z) & (CALCADA | OCUPADO)) === CALCADA) { l.push({ x, z, placas: [[a, s], [b, t]].map(([{ nome, ux, uz }, k]) => ({ nome, ux: ux * k, uz: uz * k })) }); break; }
    }
  }
  return l;
}
// "Rua Maciel Pinheiro" vira ['Rua', 'Maciel Pinheiro'], para o nome caber grande na placa
export const partirNome = nome => { const [, tipo, resto] = nome.match(/^(Rua|Avenida|Travessa|Praça|Alameda|Rodovia|Largo|Beco|Viaduto|Ladeira|Vila) (.+)$/) ?? []; return tipo ? [tipo, resto] : ['', nome]; };
