// Ajuda na direção, só no toque: sem dedo, mantém o Veículo na faixa; na curva da Placa, completa a esquina. No resto, o dedo manda. Sem tela.
import { passos, pistas, ruaEm } from './rotas.js';

const LEVE = 0.06, FORTE = 0.3; // quanto volante desvia dentro da rua, e quanto pede a esquina
const VOLTA = 8; // m da beira da rua: até essa distância, soltar o dedo traz o Veículo de volta, mesmo atravessado
const NA_CURVA = 5, FREIA = 10; // m/s na esquina, e quanto ele reduz para chegar nela
const angulo = a => Math.atan2(Math.sin(a), Math.cos(a));
const prende = (v, a, b) => Math.max(a, Math.min(b, v));

export const criarAjuda = () => ({ curva: null, solta: 0, virou: 0, dedo: 0, preso: 0, vai: [], feita: -1, pedida: null });

const trecho = (nos, de, v) => { const a = nos[de], b = nos[v.no]; return { de, v, x: a.x, z: a.z, ux: (b.x - a.x) / v.d, uz: (b.z - a.z) / v.d }; };
// Quanto se vira, para a esquerda, para passar de um trecho ao outro
const virada = (a, b) => Math.atan2(b.ux * a.uz - b.uz * a.ux, a.ux * b.ux + a.uz * b.uz);
const saidas = (nos, t) => nos[t.v.no].viz.filter(v => v.no !== t.de).map(v => trecho(nos, t.v.no, v));
function emFrente(nos, t) {
  const l = saidas(nos, t).sort((a, b) => Math.abs(virada(t, a)) - Math.abs(virada(t, b)))[0];
  return l && (Math.abs(virada(t, l)) < 0.9 || nos[t.v.no].viz.length === 2) ? l : null; // rua que só dobra não é esquina
}
// Na divisão em Y o ramo pode sair quase reto: o que vale é de que lado ele fica do ramo por onde se seguiria sem virar.
function ladoDoRamo(nos, t, s) {
  const f = Math.abs(virada(t, s)) <= 0.6 && emFrente(nos, t), a = f && f.v !== s.v ? virada(f, s) : 0;
  return Math.abs(a) > 0.1 ? Math.sign(a) : 0;
}
// Meio de cada faixa, em metros à direita do eixo, para quem anda neste trecho
const faixas = t => { const { mao } = pistas(t.v.rua); return t.v.livre ? mao : mao.map(o => -o); };
const maisPerto = (l, o) => l.reduce((a, b) => Math.abs(b - o) < Math.abs(a - o) ? b : a);

function seguir(nos, t, ate) {
  const l = [t];
  for (let m = t.v.d; m < ate && (t = emFrente(nos, t)); m += t.v.d) l.push(t);
  return l;
}

// Os trechos viram uma linha pelo meio da faixa. Na esquina, as duas faixas se encontram onde as linhas se cruzam.
function linha(trechos, desvios, inicio) {
  const pts = [];
  trechos.forEach((t, i) => {
    const o = desvios[i], a = trechos[i - 1];
    if (!a) { pts.push([t.x + t.ux * inicio - t.uz * o, t.z + t.uz * inicio + t.ux * o]); return; }
    const seno = Math.sin(virada(a, t)), k = Math.abs(seno) < 0.3 ? 0 : prende((o - desvios[i - 1] * Math.cos(virada(a, t))) / seno, -12, 12);
    pts.push(k ? [t.x - a.uz * desvios[i - 1] + a.ux * k, t.z + a.ux * desvios[i - 1] + a.uz * k] : [t.x - t.uz * o, t.z + t.ux * o]);
  });
  const u = trechos.at(-1), o = desvios.at(-1);
  pts.push([u.x + u.ux * u.v.d - u.uz * o, u.z + u.uz * u.v.d + u.ux * o]);
  return pts;
}

// Onde o jogador está na linha: a que distância dela, e quantos metros já andou por ela.
function naLinha(pts, { x, z }, desde = 0) {
  let melhor = { d: Infinity, s: 0 }, s = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, c = Math.hypot(dx, dz) || 1e-6;
    const t = prende(((x - ax) * dx + (z - az) * dz) / c, 0, c), d = Math.hypot(ax + dx * t / c - x, az + dz * t / c - z);
    if (s + t >= desde - 1 && s + t < desde + 25 && d < melhor.d - 0.01) melhor = { d, s: s + t };
    s += c;
  }
  return melhor;
}
function pontoEm(pts, s) {
  for (let i = 1; ; i++) {
    const [ax, az] = pts[i - 1], dx = pts[i][0] - ax, dz = pts[i][1] - az, c = Math.hypot(dx, dz) || 1e-6;
    if (s <= c || i === pts.length - 1) return [ax + dx * s / c, az + dz * s / c];
    s -= c;
  }
}

// Vira o guidão para um ponto da linha mais adiante. `gira`: radianos por segundo com o guidão todo virado.
function mirar(pts, s, eu, gira, longe) {
  const [x, z] = pontoEm(pts, s + longe), erro = angulo(Math.atan2(x - eu.x, z - eu.z) - eu.h);
  if (Math.abs(erro) > 1.4) return Math.sign(erro);
  return prende(2 * Math.sin(erro) / longe * Math.max(eu.v, 4) / gira, -1, 1);
}

const naCurva = (c, eu, gira) => ({ vira: mirar(c.pts, c.s, eu, gira, Math.max(4, eu.v * 0.6)), max: Math.sqrt(c.v ** 2 + 2 * FREIA * Math.max(0, c.esquina - c.s - 4)) });

// Rua que dobra forte também pede menos velocidade. `falta`: metros até o primeiro trecho, negativo para quem já está nele.
function naDobra(trechos, falta) {
  let max = Infinity;
  trechos.forEach((t, i) => {
    const a = i ? Math.abs(virada(trechos[i - 1], t)) : 0;
    if (a > 0.4) max = Math.min(max, Math.sqrt((NA_CURVA + Math.max(0, 1.4 - a) * 5) ** 2 + 2 * FREIA * Math.max(0, falta - 3)));
    falta += t.v.d;
  });
  return max;
}

// Procura a esquina do lado pedido. Primeiro a que acabou de passar: criança costuma pedir a curva um pouco tarde.
// `placa`: a curva que a Placa mostra. Quem aperta o lado dela quer aquela, e não outra rua que venha antes.
function esquina(nos, atual, andou, para, v, ate = 12 + v * 2, placa) {
  const lado = Math.sign(para), l = [], quer = prende(Math.abs(para), 0.6, 1.9);
  if (placa?.lado === lado) {
    let t = atual, m = atual.v.d - andou;
    for (const trechos = [atual]; t && m < placa.m + 20; m += t.v.d) {
      const s = saidas(nos, t).find(s => placa.vias.includes(s.v));
      if (s && t.v.no === placa.no) return m < ate ? { trechos, saida: s, m } : null;
      if (!(t = s || emFrente(nos, t))) break;
      trechos.push(t);
    }
  }
  const juntar = (trechos, chegada, m, opcoes) => {
    const servem = opcoes.map(s => ({ s, a: virada(chegada, s) * lado })).filter(q => q.a > 0.6 && q.a < 2.7 || ladoDoRamo(nos, chegada, q.s) === lado).sort((a, b) => Math.abs(a.a - quer) - Math.abs(b.a - quer));
    if (servem.length) l.push({ trechos, saida: servem[0].s, m });
  };
  const passou = nos[atual.de].viz.filter(s => s.no !== atual.v.no).map(s => trecho(nos, atual.de, s));
  juntar([atual], atual, -andou, passou.filter(s => andou < s.v.rua.l / 2 + v * 0.15));
  let t = atual, m = atual.v.d - andou;
  for (const trechos = [atual]; m < ate; m += t.v.d) {
    if (nos[t.v.no].viz.length > 2) juntar([...trechos], t, m, saidas(nos, t));
    if (!(t = emFrente(nos, t))) break;
    trechos.push(t);
  }
  // Em avenida com canteiro, a primeira pista costuma ser a contramão, e a certa vem logo depois
  return l[0] && !l[0].saida.v.livre ? l.find(q => q.saida.v.livre && q.m < l[0].m + 20) ?? l[0] : l[0];
}

// Um toque basta, sem segurar o botão: a curva que a Placa mostra fica pedida até ele chegar nela, e tocar no outro lado desiste.
// `curva`: a que a Placa mostra. `vire`: já é hora. `livre`: anda sem caminho a seguir, e o toque vale para a esquina que vier logo.
const LEMBRA = 1.5, TOQUE = 0.3; // segundos: quanto o toque vale, e até quanto apertar ainda é um toque
export function lembrar(ajuda, lado, { curva, vire, livre }, dt) {
  const no = curva?.no ?? null;
  ajuda.dedo = lado ? ajuda.dedo + dt : 0;
  if (lado) { ajuda.pedida = (livre ? ajuda.dedo < TOQUE : no !== null && curva.lado === lado) ? { lado, no, resta: LEMBRA } : null; return lado; }
  const p = ajuda.pedida;
  if (!p) return 0;
  if (p.no === null ? !livre || !ajuda.curva && (p.resta -= dt) <= 0 : no !== null && no !== p.no) ajuda.pedida = null;
  return ajuda.pedida && (livre || vire && no === p.no) ? p.lado : 0;
}

// `vira`: o volante, de -1 a 1. `para`: o ângulo da saída pedida. `alcance`: a quantos metros a esquina já vale. `placa`: a curva que a Placa mostra, se já é hora de virar. `fila`: parado atrás de alguém. `solto`: o lado vem de um toque que já acabou. `eu`: x, z, h, v e sobe. Devolve quanto virar e a velocidade máxima, ou null quando
// a virada é toda do jogador: sem rua por perto, de ré, ou com o dedo num lado que não é o da curva da Placa.
export function ajudar(ajuda, nos, eu, { baixo, vira, para = 0, alcance, placa, fila, solto }, gira, dt) {
  const lado = Math.abs(vira) > FORTE ? Math.sign(vira) : 0;
  ajuda.preso = lado && !fila && !solto && Math.abs(eu.v) < 0.5 ? ajuda.preso + dt : 0;
  ajuda.solta = lado ? ajuda.solta - dt : 0;
  if (baixo || eu.v < -0.1 || ajuda.preso > 1) { ajuda.curva = null; return null; }

  const c = ajuda.curva;
  if (c) {
    const { d, s } = naLinha(c.pts, eu, c.s), falta = c.esquina - s;
    c.s = Math.max(c.s, s);
    if (falta < -3 && d < 1.5 && Math.abs(angulo(c.rumo - eu.h)) < 0.45) { ajuda.curva = null; ajuda.solta = 1.5; ajuda.virou = c.lado; ajuda.pedida = null; ajuda.vai = c.vai; ajuda.feita = c.no; } // o dedo ainda está de lado: não emenda outra curva
    else if (d > 12 || lado === -c.lado || !lado && falta > 6) ajuda.curva = null;
    else return naCurva(c, eu, gira);
  }

  if (lado && !solto && placa?.lado !== lado && !(ajuda.solta > 0 && ajuda.virou === lado)) { ajuda.solta = 0; ajuda.vai = []; return null; }

  const rumo = q => q.ux * Math.sin(eu.h) + q.uz * Math.cos(eu.h);
  // Logo depois de uma divisão os dois ramos estão perto, e o outro pode ser o mais próximo: vale o que ele já seguia, ou o do caminho da Placa para quem aperta o lado dela
  const longe = q => q.d - rumo(q) * 2 - ((placa?.lado === lado ? placa.vias.includes(q.v) : (!lado || ajuda.solta > 0) && ajuda.vai.includes(q.v)) ? 4 : 0);
  const q = ruaEm(nos, eu.x, eu.z, true, eu.sobe).filter(q => rumo(q) > (lado ? 0.3 : -0.2) && q.d < q.v.rua.l / 2 + (lado ? 2.5 : VOLTA)).sort((a, b) => longe(a) - longe(b))[0];
  if (!q) return null;
  const atual = { de: nos[q.v.no].viz.find(v => nos[v.no].viz.includes(q.v)).no, v: q.v, x: q.px - q.ux * q.t, z: q.pz - q.uz * q.t, ux: q.ux, uz: q.uz };
  const desvio = (eu.z - q.pz) * q.ux - (eu.x - q.px) * q.uz, daFaixa = maisPerto(faixas(atual), desvio);

  let beira = false; // até chegar na curva da Placa, o dedo encosta na beira da rua
  if (lado && (ajuda.solta <= 0 || placa?.lado === lado && placa.no !== ajuda.feita)) { // duas curvas seguidas para o mesmo lado, sem soltar o botão
    const e = esquina(nos, atual, q.t, lado * Math.abs(para), eu.v, alcance, placa);
    if (e) {
      const depois = seguir(nos, e.saida, 40), trechos = [...e.trechos, ...depois];
      const desvios = trechos.map((t, i) => i < e.trechos.length ? maisPerto(faixas(t), daFaixa) : lado < 0 ? Math.max(...faixas(t)) : Math.min(...faixas(t)));
      const pts = linha(trechos, desvios, Math.min(q.t, e.m < 0 ? 0 : Infinity)), ate = pts.slice(0, e.trechos.length + 1);
      const v = Math.abs(virada(e.trechos.at(-1), e.saida)) > 0.6 ? NA_CURVA : 9; // no ramo quase reto não precisa reduzir tanto
      ajuda.curva = { pts, s: 0, lado, v, no: e.saida.de, vai: depois.map(t => t.v), rumo: Math.atan2(e.saida.ux, e.saida.uz), esquina: e.m < 0 ? 0 : ate.reduce((m, p, i) => i ? m + Math.hypot(p[0] - ate[i - 1][0], p[1] - ate[i - 1][1]) : 0, 0) };
      if (e.m < 0) ajuda.curva.pts = linha(depois, desvios.slice(1), 0);
      return naCurva(ajuda.curva, eu, gira);
    }
    beira = !solto;
  }
  // Pouco dedo desloca dentro da rua; sem ele, volta para o meio da faixa
  const borda = Math.max(0, q.v.rua.l / 2 - 1), leve = beira || !lado && Math.abs(vira) > LEVE;
  const o = beira ? -lado * borda : leve ? prende(desvio - vira / FORTE * 3, -borda, borda) : daFaixa;
  const trechos = seguir(nos, atual, 45);
  ajuda.vai = trechos.map(t => t.v);
  return { vira: mirar(linha(trechos, trechos.map((t, i) => i && !leve ? maisPerto(faixas(t), o) : o), q.t), 0, eu, gira, Math.max(6, eu.v * 0.8)), max: naDobra(trechos, -q.t) };
}

// A próxima curva do caminho em que é preciso virar: `lado` (1 é a esquerda) e a quantos metros. Rua que só dobra não conta.
// `volta`: o caminho está para trás. Sem nada até `ate` metros, null.
export function proximaCurva(nos, campo, eu, ate = 90) {
  const p = passos(nos, campo, eu.x, eu.z, eu.sobe, eu.h);
  if (!p) return null;
  const { inicio: q, ids } = p;
  if (q.ux * Math.sin(eu.h) + q.uz * Math.cos(eu.h) < -0.5) return { volta: true, lado: 1, m: 0 };
  let t = trecho(nos, nos[q.v.no].viz.find(v => nos[v.no].viz.includes(q.v)).no, q.v), m = q.v.d - q.t;
  const vias = [q.v];
  for (let i = 1; i < ids.length && m < ate; i++) {
    const s = trecho(nos, ids[i - 1], nos[ids[i - 1]].viz.find(v => v.no === ids[i])), a = virada(t, s), lado = Math.abs(a) > 0.6 ? Math.sign(a) : ladoDoRamo(nos, t, s);
    vias.push(s.v);
    if (lado && nos[ids[i - 1]].viz.length > 2) return { lado, m, no: ids[i - 1], vias, x: s.x, z: s.z, h: Math.atan2(s.ux, s.uz) };
    t = s; m += s.v.d;
  }
  return null;
}

// A velocidade que cabe atrás do carro da frente. Se ninguém anda por muito tempo, segue assim mesmo.
export function atrasDe(estado, eu, carros, comp, dt) {
  const sx = Math.sin(eu.h), sz = Math.cos(eu.h);
  let livre = Infinity, junto = false;
  for (const c of carros) {
    const dx = c.x - eu.x, dz = c.z - eu.z, f = dx * sx + dz * sz;
    if (f < 1 || f > 16 + (c.sobra ?? 0) || Math.abs(dx * sz - dz * sx) > 1.7) continue;
    const mesmo = Math.sin(c.h) * sx + Math.cos(c.h) * sz, cabe = Math.max(0, f - comp / 2 - 3.6 - (c.sobra ?? 0)) + Math.max(0, c.v * mesmo);
    if (cabe < livre) { livre = cabe; junto = mesmo > 0.5; }
  }
  estado.fila = livre < 0.8 ? (estado.fila ?? 0) + dt : 0;
  return estado.fila < (junto ? 15 : 3) ? livre : Infinity;
}

// A velocidade para parar em frente ao lugar. `longe`: de quão longe da porta ainda vale parar.
export function pararEm(eu, alvo, longe) {
  const dx = alvo.x - eu.x, dz = alvo.z - eu.z, f = dx * Math.sin(eu.h) + dz * Math.cos(eu.h), lado = Math.abs(dx * Math.cos(eu.h) - dz * Math.sin(eu.h));
  return lado > longe || f < -3 || f > 16 ? Infinity : f < 0.6 ? 0 : Math.sqrt(10 * f);
}
