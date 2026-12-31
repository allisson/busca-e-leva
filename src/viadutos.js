// Pistas elevadas: que altura tem cada ponto delas e em que nível está quem passa por cima ou por baixo. Sem tela.
import { deCarro, pistas } from './rotas.js';

const VAO = 5.2, MINIMO = 4.2; // metros livres sobre a rua de baixo: o que se quer e o menos que serve
const RAMPA = 0.06, LIMITE = 0.12; // subida que se quer e a maior que serve, em metros por metro
const PASSO = 6;

const pares = p => { const v = []; for (let i = 0; i < p.length; i += 2) v.push([p[i], p[i + 1]]); return v; };
const chave = ([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`;

// `ruas[i].k` marca a ponte do OpenStreetMap. Só vira viaduto a que passa por cima de outra rua: a ponte do canal já fica certa no chão.
export function criarViadutos(ruas, relevo) {
  const carro = ruas.filter(deCarro), usos = new Map();
  for (const r of carro) for (const q of pares(r.p)) usos.set(chave(q), [...usos.get(chave(q)) ?? [], r]);
  const rampas = new Set(); // as ruas que continuam a ponte e já sobem para ela
  const pontas = r => { const v = pares(r.p); return [v[0], v.at(-1)]; }, visto = new Set(), prontos = [], naoCabem = new Set();
  for (const r of carro) if (r.k && !visto.has(r)) {
    const grupo = [r]; visto.add(r);
    for (const g of grupo) for (const q of pontas(g)) for (const o of usos.get(chave(q))) if (o.k && !visto.has(o)) { visto.add(o); grupo.push(o); }
    const cruza = grupo.flatMap(g => cruzamentos(g, carro.filter(o => !o.k)));
    if (!cruza.length) continue;
    const feito = perfil(grupo, cruza, usos, relevo);
    if (feito) prontos.push({ grupo, feito }); else for (const g of grupo) naoCabem.add(g.n);
  }
  // As duas pistas da mesma avenida sobem juntas ou nenhuma sobe
  const sobem = prontos.filter(({ grupo }) => !grupo.some(g => g.n && naoCabem.has(g.n))), trechos = sobem.flatMap(v => v.feito.trechos), altas = new Set(sobem.flatMap(v => v.grupo));
  for (const { feito } of sobem) for (const r of feito.rampas) rampas.add(r);
  // Procura rápida: em cada quadrado de 20 m, os trechos que passam por ele
  const LADO = 20, grade = new Map(), casa = (i, j) => i * 100003 + j; // número, e não texto: a busca se repete por toda a malha
  for (const t of trechos) for (let i = Math.floor((Math.min(t.a[0], t.b[0]) - t.meia) / LADO); i <= (Math.max(t.a[0], t.b[0]) + t.meia) / LADO; i++) for (let j = Math.floor((Math.min(t.a[1], t.b[1]) - t.meia) / LADO); j <= (Math.max(t.a[1], t.b[1]) + t.meia) / LADO; j++) { const k = casa(i, j); if (!grade.has(k)) grade.set(k, []); grade.get(k).push(t); }
  // Rente ao chão, a pista acompanha a inclinação do terreno para os lados; subindo, fica plana. Sem isso, na ladeira a beirada
  // passava do chão antes de haver mureta, e quem seguia pela rua do lado ficava preso. `h` e `g`: a pista e o chão, no eixo.
  const segue = alto => Math.max(0, Math.min(1, (2 - alto) / 1.5));
  const altura = (h, g, x, z) => h + (relevo.em(x, z) - g) * segue(h - g);
  // A pista que passa por este ponto: a altura dela e para onde sobe, ou null
  const pista = (x, z, folga = 0) => {
    let melhor = null;
    for (const t of grade.get(casa(Math.floor(x / LADO), Math.floor(z / LADO))) ?? []) {
      const dx = t.b[0] - t.a[0], dz = t.b[1] - t.a[1], l = Math.hypot(dx, dz), s = Math.max(0, Math.min(1, ((x - t.a[0]) * dx + (z - t.a[1]) * dz) / l ** 2)), d = Math.hypot(t.a[0] + dx * s - x, t.a[1] + dz * s - z);
      if (d <= t.ma + (t.mb - t.ma) * s + folga && !(melhor?.d <= d)) melhor = { d, t, s, l, dx, dz };
    }
    if (!melhor) return null;
    const { t, s, l, dx, dz } = melhor, h = t.ha + (t.hb - t.ha) * s, g = t.ga + (t.gb - t.ga) * s, [rx, rz] = relevo.rampa(x, z), para = (rx * -dz + rz * dx) / l ** 2 * segue(h - g), sobe = (t.hb - t.ha) / l ** 2;
    return { h: altura(h, g, x, z), rampa: [dx * sobe - dz * para, dz * sobe + dx * para] };
  };
  // Onde pisa quem estava na altura `y`: na pista ou no chão debaixo dela. Sem `y`, no chão, a menos que a pista já esteja quase nele.
  // `folga`: quem vem de uma rua mais larga ainda está na pista um pouco além da borda dela.
  const piso = (x, z, y, folga) => {
    const g = relevo.em(x, z), p = trechos.length ? pista(x, z, folga) : null;
    return p && (p.h - g < 0.5 || y !== undefined && Math.abs(p.h - y) < Math.abs(g - y)) ? { y: p.h, rampa: p.rampa, sobe: p.h - g } : { y: g, rampa: relevo.rampa(x, z), sobe: 0, teto: p ? p.h - g : Infinity };
  };
  // O trânsito desta rua anda por cima? Fora do trecho em subida ela está no chão, e `piso` devolve o chão.
  const porCima = rua => altas.has(rua) || rampas.has(rua);
  // Marca na malha quanto cada ligação está acima do chão e, embaixo, por onde os carros e os pedestres (`aPe`) passam sem entrar na parede da rampa
  const marcar = nos => { for (const n of nos) for (const v of n.viz) { const b = nos[v.no]; v.sobe = porCima(v.rua) ? piso((n.x + b.x) / 2, (n.z + b.z) / 2, 1e4).sobe : 0; if (trechos.length && v.livre && !porCima(v.rua)) v.mao = desviar(n, b, v); v.aPe = !v.sobe && (!trechos.length || [-1, 1].every(s => !batidas(n, b, v, s * (v.rua.l / 2 + 1.2)))); } };
  const CARRO = 1.1, PASSA = 2.2; // meia largura do carro com folga, e a altura em que ele cabe debaixo da pista
  const parede = (x, z) => { const p = pista(x, z), h = p ? p.h - relevo.em(x, z) : 0; return h > 0.3 && h < PASSA; };
  // Passa alguma pista perto deste caminho? Quase toda rua fica longe de viaduto, e aí não há parede a procurar
  const temPista = (a, b, folga) => {
    const i1 = Math.floor((Math.max(a.x, b.x) + folga) / LADO), j1 = Math.floor((Math.max(a.z, b.z) + folga) / LADO);
    for (let i = Math.floor((Math.min(a.x, b.x) - folga) / LADO); i <= i1; i++) for (let j = Math.floor((Math.min(a.z, b.z) - folga) / LADO); j <= j1; j++) if (grade.has(casa(i, j))) return true;
    return false;
  };
  // Distância do eixo a cada faixa. A que entra na rampa vai para o lado mais próximo em que o carro cabe, dentro da rua.
  const batidas = (a, b, { d }, o) => { // quantos pontos do caminho, a `o` metros do eixo, caem na parede
    if (!temPista(a, b, Math.abs(o) + CARRO)) return 0;
    const ux = (b.x - a.x) / d, uz = (b.z - a.z) / d, n = Math.ceil(d / 3); let s = 0;
    for (let k = 0; k <= n; k++) for (const e of [-CARRO, 0, CARRO]) s += parede(a.x + ux * d * k / n - uz * (o + e), a.z + uz * d * k / n + ux * (o + e));
    return s;
  };
  function desviar(a, b, v) {
    const { rua } = v;
    return pistas(rua).mao.map(o => {
      let melhor = o, menos = batidas(a, b, v, o);
      for (let k = 1; menos && k * 0.2 < rua.l; k++) for (const q of [o + k * 0.2, o - k * 0.2]) if (Math.abs(q) <= rua.l / 2 - 0.6 && (rua.m || q > 0)) { const s = batidas(a, b, v, q); if (s < menos) { menos = s; melhor = q; } }
      return melhor;
    });
  }
  // Carro estacionado não cabe na pista, nem embaixo dela, nem na faixa colada na parede da rampa
  const estaciona = (x, z) => !pista(x, z, 3);
  return { trechos, altas, porCima, pista, piso, altura, marcar, estaciona };
}

// Onde a rua `g` passa por cima de outra: [x, z]. Encontrar a outra na ponta é esquina, não cruzamento.
function cruzamentos(g, outras) {
  const l = [], v = pares(g.p);
  for (let i = 1; i < v.length; i++) for (const o of outras) for (let k = 2; k < o.p.length; k += 2) {
    const a = v[i - 1], b = v[i], x = o.p[k - 2], z = o.p[k - 1], u = o.p[k], w = o.p[k + 1];
    if (Math.max(x, u) < Math.min(a[0], b[0]) || Math.min(x, u) > Math.max(a[0], b[0]) || Math.max(z, w) < Math.min(a[1], b[1]) || Math.min(z, w) > Math.max(a[1], b[1])) continue; // quase toda rua está longe da ponte
    const dx = b[0] - a[0], dz = b[1] - a[1], D = dx * (w - z) - dz * (u - x);
    if (!D) continue;
    const t = ((x - a[0]) * (w - z) - (z - a[1]) * (u - x)) / D, s = ((x - a[0]) * dz - (z - a[1]) * dx) / D, p = [a[0] + dx * t, a[1] + dz * t];
    if (t >= 0 && t <= 1 && s >= 0 && s <= 1 && [v[0], v.at(-1)].every(q => Math.hypot(q[0] - p[0], q[1] - p[1]) > 1)) l.push({ p, meia: o.l / 2 });
  }
  return l;
}

// Altura de cada ponto do viaduto: sobe o bastante para passar, e chega ao chão nas pontas. Devolve null se a rampa não couber.
function perfil(grupo, cruza, usos, relevo) {
  const nos = new Map(), arestas = [], rampas = [];
  const no = q => { const k = chave(q); if (!nos.has(k)) nos.set(k, { q, g: relevo.em(...q), viz: [] }); return nos.get(k); };
  const ligar = (v, rua, ponte) => { for (let i = 1; i < v.length; i++) { const [a, b] = [v[i - 1], v[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / PASSO)); for (let k = 0; k < n; k++) { const em = k => k === n ? b : k ? [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n] : a, A = no(em(k)), B = no(em(k + 1)), d = l / n; if (A === B) continue; A.viz.push([B, d]); B.viz.push([A, d]); arestas.push([A, B, rua.l / 2, ponte, rua]); } } };
  for (const g of grupo) ligar(pares(g.p), g, true);
  // A rampa segue pela rua que continua a ponte, até a primeira esquina
  for (const g of grupo) for (const q of [g.p.slice(0, 2), g.p.slice(-2)]) {
    const fora = [...new Set(usos.get(chave(q)))].filter(o => !grupo.includes(o));
    if (fora.length !== 1) { if (fora.length) no(q).chao = true; continue; }
    const [o] = fora; let v = pares(o.p);
    if (chave(v[0]) !== chave(q)) v = v.reverse();
    if (chave(v[0]) !== chave(q)) { no(q).chao = true; continue; }
    let i = 1, m = 0;
    for (; i < v.length; i++) { m += Math.hypot(v[i][0] - v[i - 1][0], v[i][1] - v[i - 1][1]); if (usos.get(chave(v[i])).length > 1 || m > 120) break; }
    ligar(v.slice(0, i + 1), o); rampas.push(o);
    no(v[Math.min(i, v.length - 1)]).chao = true;
  }
  const todos = [...nos.values()], embaixo = todos.flatMap(n => cruza.filter(c => Math.hypot(c.p[0] - n.q[0], c.p[1] - n.q[1]) < c.meia + 4).map(c => [n, relevo.em(...c.p)]));
  for (const n of todos) { n.h = n.g; n.max = n.chao ? n.g : Infinity; }
  for (const [n, g] of embaixo) n.h = Math.max(n.h, g + VAO);
  for (let mudou = true; mudou;) { mudou = false; for (const n of todos) for (const [o, d] of n.viz) { if (n.h - RAMPA * d > o.h + 1e-6) { o.h = n.h - RAMPA * d; mudou = true; } if (n.max + LIMITE * d < o.max - 1e-6) { o.max = n.max + LIMITE * d; mudou = true; } } }
  for (const n of todos) n.h = Math.max(n.g, Math.min(n.h, n.max));
  // Arredonda as quebras da rampa
  for (let k = 0; k < 12; k++) { const novo = todos.map(n => n.chao || n.viz.length < 2 ? n.h : Math.max(n.g, n.h / 2 + n.viz.reduce((s, [o]) => s + o.h, 0) / n.viz.length / 2)); todos.forEach((n, i) => { n.h = novo[i]; }); }
  if (embaixo.some(([n, g]) => n.h - g < MINIMO)) return null;
  // Onde a largura muda, os dois trechos se encontram no meio-termo, para a borda não dar um degrau
  const meias = new Map(); for (const [A, B, meia] of arestas) for (const n of [A, B]) meias.set(n, [...meias.get(n) ?? [], meia]);
  const emenda = (n, meia) => { const l = meias.get(n); return l.length === 2 ? (l[0] + l[1]) / 2 : meia; };
  return { rampas, trechos: arestas.map(([A, B, meia, ponte, rua]) => { const ma = emenda(A, meia), mb = emenda(B, meia); return { a: A.q, b: B.q, ha: A.h, hb: B.h, ga: A.g, gb: B.g, ma, mb, meia: Math.max(ma, mb), ponte, rua }; }) };
}
