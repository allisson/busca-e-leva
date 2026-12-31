// O que o jogo faz por quem dirige no toque: avisa a próxima curva, segue a fila e para no lugar. Virar é do jogador. Sem tela.
import { passos } from './rotas.js';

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
