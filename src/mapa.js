// O mapa grande: que lugar da rua o jogador escolheu e como achar uma rua pelo nome. Sem tela.
import { AGUA, RUA } from './terreno.js';

const CHEGADA = 12; // metros: o Alfinete fica no meio da rua, e quem está a pé passa pela calçada

// O trecho de rua mais perto de um ponto, só entre os que têm ponta em `circula`: aonde se chega e de onde se sai na mão certa
function trechoPerto(malha, circula, x, z, serve = () => true) {
  let melhor = null;
  for (const i of circula) for (const v of malha[i].viz) {
    if (!serve(v.rua)) continue;
    const a = malha[i], b = malha[v.no], t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / v.d ** 2)), d = Math.hypot(a.x + (b.x - a.x) * t - x, a.z + (b.z - a.z) * t - z), ate = Math.hypot(a.x - x, a.z - z);
    if (!melhor || d < melhor.d - 0.01 || d < melhor.d + 0.01 && ate < melhor.ate) melhor = { d, ate, no: i, rua: v.rua };
  }
  return melhor;
}
const alfinete = (malha, { no, rua }, nome = rua.n) => ({ no, x: malha[no].x, z: malha[no].z, sobe: Math.max(...malha[no].viz.map(v => v.sobe ?? 0)), nome, rua: rua.n });

// O Alfinete de quem tocou em (x, z): na rua mais perto. Fora do mapa e na água, null.
export function alfineteEm({ malha, circula, terreno, raio }, x, z) {
  const chao = terreno.em(x, z);
  if (Math.max(Math.abs(x), Math.abs(z)) > raio || chao & AGUA && !(chao & RUA)) return null;
  return alfinete(malha, trechoPerto(malha, circula, x, z));
}
// Na rua em frente ao Marco
export const alfineteNoMarco = ({ malha, circula }, { x, z, nome }) => alfinete(malha, trechoPerto(malha, circula, x, z), nome);
// Rua inteira: o ponto dela mais perto do jogador. Rua só de pedestre, a esquina mais perto dela.
export function alfineteNaRua({ malha, circula, ruas }, nome, eu) {
  const trecho = trechoPerto(malha, circula, eu.x, eu.z, r => r.n === nome);
  if (trecho) return alfinete(malha, trecho);
  let melhor, menor = Infinity;
  for (const { p } of ruas.filter(r => r.n === nome)) for (let i = 0; i < p.length; i += 2) { const d = Math.hypot(p[i] - eu.x, p[i + 1] - eu.z); if (d < menor) { menor = d; melhor = [p[i], p[i + 1]]; } }
  return { ...alfinete(malha, trechoPerto(malha, circula, ...melhor), nome), rua: nome };
}

// Quem passa por baixo do viaduto não chegou ao Alfinete que está em cima dele
export const chegouAoAlfinete = (eu, a) => Math.hypot(eu.x - a.x, eu.z - a.z) < CHEGADA && Math.abs((eu.sobe ?? 0) - a.sobe) < 2.6;

const simples = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
// O mapa escreve por extenso, e as placas e as pessoas abreviam. As outras abreviações já são o começo da palavra.
const POR_EXTENSO = { dr: 'doutor', dra: 'doutora', cel: 'coronel', mal: 'marechal', gal: 'general', pe: 'padre', sta: 'santa', sto: 'santo' };

// Ruas e Marcos, um por nome: { nome, marco? }
export const criarIndice = (ruas, marcos) => [...marcos.map(marco => ({ nome: marco.nome, marco })), ...[...new Set(ruas.map(r => r.n).filter(Boolean))].map(nome => ({ nome }))].map(l => ({ ...l, palavras: simples(l.nome) }));
// Cada palavra digitada começa alguma palavra do nome. Primeiro os nomes em que ela aparece mais cedo.
export function procurar(indice, texto, max = 6) {
  const digitadas = simples(texto);
  if (digitadas.join('').length < 2) return [];
  const onde = (palavras, d) => palavras.findIndex(p => p.startsWith(d) || p === POR_EXTENSO[d]);
  return indice.map(l => ({ l, em: digitadas.map(d => onde(l.palavras, d)) })).filter(({ em }) => em.every(i => i >= 0))
    .sort((a, b) => Math.max(...a.em) - Math.max(...b.em) || a.l.palavras.length - b.l.palavras.length || a.l.nome.localeCompare(b.l.nome, 'pt-BR')).slice(0, max).map(({ l }) => l);
}
