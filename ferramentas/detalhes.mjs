// O que o OpenStreetMap diz dos lugares do dia a dia e do que há nas praças, no formato do mapa do jogo.
import { dentro } from '../src/terreno.js';

const MOVEL = { bench: 'banco', waste_basket: 'lixeira', picnic_table: 'piquenique', playground: 'brinquedos', fitness_station: 'ginastica', water_tower: 'reservatorio' };
const SERVICO = { fuel: 'posto', school: 'escola', pharmacy: 'farmacia', bank: 'agencia' };
export const movelDe = t => MOVEL[t.amenity] ?? MOVEL[t.leisure] ?? MOVEL[t.man_made] ?? (t.man_made === 'tower' && t['tower:type'] === 'communication' ? 'antena' : undefined);
// Torre com cruz só em igreja católica, e letreiro nas outras igrejas. Templo de outra religião, ou sem religião no mapa, fica como prédio comum: não se inventa a forma dele.
export function servicoDe(t) {
  if (t.railway === 'station') return 'estacao';
  if (t.amenity !== 'place_of_worship') return SERVICO[t.amenity];
  return t.religion !== 'christian' ? undefined : /catholic/.test(t.denomination ?? '') ? 'catolica' : 'igreja';
}
export const trilhoDe = t => ({ rail: 'uso', light_rail: 'uso', construction: 'obra', disused: 'parado' })[t.railway];
export const lombadaDe = t => ({ hump: 'lombada', bump: 'lombada', table: 'elevada' })[t.traffic_calming];

// Guarda um lugar uma vez só: o mapa às vezes traz o mesmo como ponto e como contorno
export function semRepetir(lista, novo, longe) {
  if (!lista.some(o => o.t === novo.t && Math.hypot(o.p[0] - novo.p[0], o.p[1] - novo.p[1]) < longe)) lista.push(novo);
}

// Trechos seguidos de pontos dentro da cidade. A linha de energia não se corta na borda: cada ponto dela é uma torre.
export function trechosDentro(linha, dentroDela) {
  const l = [];
  let atual = null;
  for (const p of linha) { if (!dentroDela(p)) { atual = null; continue; } if (!atual) l.push(atual = []); atual.push(p); }
  return l.filter(t => t.length > 1);
}

const area = p => { let s = 0; for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) s += p[k] * p[i + 1] - p[i] * p[k + 1]; return Math.abs(s) / 2; };
// Do alto, o que se vê num posto é a cobertura das bombas: a construção em cima do ponto dele vira cobertura, sem paredes
export function cobrirPostos(mapa) {
  const cabe = p => area(p) > 40 && area(p) < 900;
  for (const { t, p: [x, z] } of mapa.servicos) {
    if (t !== 'posto') continue;
    const predio = mapa.predios.find(b => dentro(b.p, x, z)), i = predio ? -1 : (mapa.casas ?? []).findIndex(c => dentro(c.p, x, z));
    if (predio && cabe(predio.p) && !(predio.h > 8)) Object.assign(predio, { t: 'roof', h: 5 });
    if (i >= 0 && cabe(mapa.casas[i].p)) mapa.predios.push({ t: 'roof', p: mapa.casas.splice(i, 1)[0].p, h: 5 });
  }
}
