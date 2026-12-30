// Os veículos do jogador e o espaço que cada um ocupa. Sem tela.
import { livre } from './terreno.js';

// `pontos` e `raio`: círculos ao longo do veículo, em metros a partir do meio, que não podem entrar em parede.
// `lado`: do meio do veículo até onde a pessoa pisa ao descer. `perto`: de onde dá para subir.
export const VEICULOS = {
  moto: { icone: '🛵', nome: 'a moto', parado: 'a moto parada', max: 15, acelera: 8, vira: 1.8, pontos: [0], raio: 0.6, lado: 1, perto: 2.4, larg: 0.95, comp: 2.3, sobra: 0, inclina: 0.38, apoio: 0.13, camera: { longe: 6.4, alto: 2.9, zoom: 1 } },
  carro: { icone: '🚗', nome: 'o carro', parado: 'o carro parado', max: 17, acelera: 7, vira: 1.7, pontos: [-1.2, 0, 1.2], raio: 0.9, lado: 1.4, perto: 3.2, larg: 2.5, comp: 5, sobra: 1.2, inclina: -0.05, apoio: 0, camera: { longe: 7.8, alto: 3.3, zoom: 1.12 } },
};

// Na subida o veículo perde um pouco de força, até um quarto dela, e nunca para. `rampa`: metros que o chão sobe por metro andado.
export const naSubida = rampa => 1 - Math.min(0.25, Math.max(0, rampa) * 2);

export const PESSOA = { pontos: [0], raio: 0.35 }; // o jogador a pé, para a mesma conta de colisão

// Ônibus do trânsito. `sobra`: metros a mais que um carro, da metade para a frente e para trás.
export const ONIBUS = { larg: 2.9, comp: 10.8, sobra: 3.2, pontos: [-4.2, -2.1, 0, 2.1, 4.2] };
export const corpo = (V, { x, z, h }) => V.pontos.map(d => ({ x: x + Math.sin(h) * d, z: z + Math.cos(h) * d }));
export const partes = a => a.onibus ? corpo(ONIBUS, a) : [a]; // o carro do trânsito conta como um ponto só, e o ônibus, como vários
export const cabe = (terreno, V, lugar) => corpo(V, lugar).every(p => livre(terreno, p.x, p.z, V.raio));

// Ao virar encostado numa parede, o veículo se afasta um pouco dela. Devolve onde ele cabe com o novo rumo, ou null.
export function ajeitar(terreno, V, lugar) {
  for (const d of [0, 0.15, 0.3, 0.5]) for (let i = 0; i < (d ? 8 : 1); i++) {
    const l = { x: lugar.x + Math.cos(i * 0.785) * d, z: lugar.z + Math.sin(i * 0.785) * d, h: lugar.h };
    if (cabe(terreno, V, l)) return l;
  }
  return null;
}

// Raspando de lado num obstáculo, o veículo escorrega para longe dele e segue. De frente, devolve null.
export function raspar(terreno, V, { x, z, h }, passo) {
  const sx = Math.sin(h), sz = Math.cos(h);
  for (const d of [0.1, 0.2, 0.35]) for (const s of [1, -1]) {
    const l = { x: x + sx * passo + sz * s * d, z: z + sz * passo - sx * s * d, h };
    if (cabe(terreno, V, l)) return l;
  }
  return null;
}

// Quanto o veículo do jogador entrou em outro, e para que lado sair: { x, z, falta }, ou null.
// Entre carros, 1,6 m de lado: em rua estreita de mão dupla, com faixas de 1,75 m, dois têm que passar.
export function batida(V, eu, outro) {
  if (outro.pe) return toca(corpo(V, eu), [outro], V.raio + 0.4);
  if (Math.hypot(eu.x - outro.x, eu.z - outro.z) > 5 + (outro.sobra ?? 0)) return null;
  if (V.pontos.length === 1) return toca(corpo(V, eu), partes(outro), 1.9);
  return toca(corpo(V, eu), outro.onibus ? partes(outro) : corpo(VEICULOS.carro, outro), outro.onibus ? 1.9 : 1.6);
}
function toca(meus, dele, min) {
  let pior = null;
  for (const a of meus) for (const b of dele) {
    const x = a.x - b.x, z = a.z - b.z, d = Math.hypot(x, z) || 1;
    if (d < min && min - d > (pior?.falta ?? 0)) pior = { x: x / d, z: z / d, falta: min - d };
  }
  return pior;
}
