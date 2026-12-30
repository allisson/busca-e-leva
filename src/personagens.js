// Moto, carros e pessoas, todos virados para +z.
import { inclinar } from './relevo.js';
import * as T from 'three';
import { peca, barra, casca, tubo, contorno, pintar, juntar } from './formas.js';
import { texturaTexto } from './texturas.js';
import { luzesDosCarros, CARROCERIAS, EIXOS, ESTAMPAS, pelar, pelarCarro, pelarPlaca, pintarMaterial, pinturas } from './pinturas.js';

const PELES = ['#845c44', '#bb8c6d', '#6b4735', '#d6ad8f', '#9f7355'], CABELOS = ['#1d1512', '#3a2417', '#5b3a22', '#0f0d0d'];
const ROUPAS = ['#a8503c', '#4b7f86', '#c2a050', '#66794c', '#6c5878', '#c08d92', '#41607f', '#e6e1d6', '#2e3238', '#8b9094'], CALCAS = ['#2b3a55', '#4a5a6c', '#85704f', '#2c3036'];
const fosco = pintarMaterial(new T.MeshLambertMaterial({ vertexColors: true }), pinturas.pessoas);
// Cada vértice traz a própria aspereza e metal: pintura, vidro, cromo e borracha saem numa chamada de desenho só.
// De noite acendem o farol e a lanterna: os pintados, pelo quadro `luzes`; os que são peça, pela aspereza de 2 para cima, em que só a parte quebrada é aspereza.
const ACESO = { value: 0 }, LUZES = { value: null }, criarBrilhante = aceso => pintarMaterial(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }), pinturas.carros, { aceso, luzes: LUZES });
const brilhante = criarBrilhante(ACESO), apagado = criarBrilhante({ value: 0 });
export function refletir(ceu, noite) { if (noite) { ACESO.value = 2.5; LUZES.value = luzesDosCarros(); } for (const m of [brilhante, apagado]) { m.envMap = ceu; m.envMapIntensity = 0.75; } }
// Carro estacionado fica de farol apagado
export function apagar(objeto) { objeto.traverse(o => { if (o.material === brilhante) o.material = apagado; }); }

const pintura = hex => [hex, 0.28, 0.1], CROMO = ['#d5dade', 0.2, 0.9], ACO = ['#8d949b', 0.4, 0.75], PRETO = ['#1f2125', 0.5, 0.1], PLASTICO = ['#26282b', 0.8, 0], BORRACHA = ['#1b1c1e', 0.9, 0], VIDRO = ['#17242c', 0.06, 0.45], FAROL = ['#dfe9ee', 2.05, 0.35], LANTERNA = ['#c9241d', 2.15, 0.1];

export function malha(pecas, material = brilhante) {
  const m = new T.Mesh(juntar(pecas, material === brilhante ? ['brilho', 'pele'] : ['pele']), material);
  m.castShadow = m.receiveShadow = true;
  return m;
}
// Troca só a pintura de um veículo já montado: guarda os vértices da cor de fábrica e reescreve a cor deles
function repintar(m, fabrica) {
  const c = m.geometry.attributes.color, cor = new T.Color(fabrica), f = Float32Array.from(cor.toArray()), meus = [];
  for (let i = 0; i < c.count; i++) if (c.getX(i) === f[0] && c.getY(i) === f[1] && c.getZ(i) === f[2]) meus.push(i);
  return hex => { cor.set(hex).multiplyScalar(0.72); /* tinta de verdade é menos viva que o botão da Garagem */ for (const i of meus) c.setXYZ(i, cor.r, cor.g, cor.b); c.needsUpdate = true; };
}
const bola = (raios, pos, tinta, lados = 12) => pintar(new T.SphereGeometry(1, lados, Math.ceil(lados * 0.7)).toNonIndexed().scale(...raios).translate(...pos), tinta);
// Caixa de cantos e bordas redondos
function caixote([x, y, z], pos, tinta, r = 0.04) {
  const nivel = [[-y / 2, r], [-y / 2 + r * 0.3, r * 0.3], [-y / 2 + r, 0], [y / 2 - r, 0], [y / 2 - r * 0.3, r * 0.3], [y / 2, r]];
  return casca(nivel.map(([h, some]) => contorno(x / 2 - some, z / 2 - some, r * 1.5).map(([a, b]) => [pos[0] + a, pos[1] + h, pos[2] - b])), tinta);
}
function torno(perfil, x, y, z, tinta, lados = 24) { // gira o perfil [raio, x] em volta do eixo da roda
  return pintar(new T.LatheGeometry(perfil.map(p => new T.Vector2(...p)), lados).toNonIndexed().rotateZ(-Math.PI / 2).translate(x, y, z), tinta);
}

// ---- Pessoas ----
const SOLA = '#d8d3c6', RAIZ = 0, TRONCO = 1, OMBRO = 2, COTOVELO = 4, COXA = 6, JOELHO = 8; // os membros somam 1 no lado direito
const ARTICULACOES = [[0, 0, 0, -1], [0, 1.02, 0, RAIZ], [-0.19, 1.39, 0, TRONCO], [0.19, 1.39, 0, TRONCO], [-0.235, 1.12, 0, OMBRO], [0.235, 1.12, 0, OMBRO + 1], [-0.09, 0.9, 0, RAIZ], [0.09, 0.9, 0, RAIZ], [-0.09, 0.47, 0, COXA], [0.09, 0.47, 0, COXA + 1]];

// Prende os vértices ao osso `a` acima da altura `y` e ao osso `b` abaixo dela, misturando os dois na junta.
function prender(g, a, b = a, y = 0) {
  const p = g.attributes.position, ossos = new Uint8Array(p.count * 4), pesos = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const k = a === b ? 0 : Math.max(0, Math.min(1, (y - p.getY(i)) / 0.09 + 0.5));
    ossos[i * 4] = a; ossos[i * 4 + 1] = b; pesos[i * 4] = 1 - k; pesos[i * 4 + 1] = k;
  }
  return g.setAttribute('skinIndex', new T.BufferAttribute(ossos, 4)).setAttribute('skinWeight', new T.BufferAttribute(pesos, 4));
}

function sortearJeito(sorte, i) {
  const um = l => l[Math.floor(sorte() * l.length)];
  return { pele: um(PELES), cabelo: um(CABELOS), blusa: ROUPAS[i % ROUPAS.length], calca: um(CALCAS), sapato: um(['#f3efe6', '#2a2a2e', '#7a4b2f', '#3d5a80']), penteado: um(['curto', 'curto', 'crespo', 'longo', 'coque', 'bone', 'chapeu']), baixo: um(['calca', 'calca', 'calca', 'bermuda', 'saia']), manga: sorte() < 0.25, estampa: ESTAMPAS[i % ESTAMPAS.length], barba: sorte() < 0.35, corDoBone: um(ROUPAS), cintura: 0.125 + sorte() * 0.035 };
}

function cabeca(j, L, perto) {
  const { pele, cabelo } = j, p = [pelar(tubo([[0, 1.5, 0.026, 0.024, 0.03], [0, 1.515, 0.022, 0.044, 0.056], [0, 1.545, 0.012, 0.064, 0.08], [0, 1.58, 0.006, 0.075, 0.09], [0, 1.625, 0, 0.083, 0.098], [0, 1.67, -0.002, 0.082, 0.099], [0, 1.715, -0.005, 0.066, 0.08], [0, 1.745, -0.005, 0.02, 0.025]], pele, perto ? 20 : 10), 'rosto')];
  if (perto) {
    for (const s of [-1, 1]) p.push(bola([0.011, 0.025, 0.017], [s * 0.084, 1.618, -0.006], pele, 8));
    p.push(tubo([[0, 1.642, 0.093, 0.006], [0, 1.614, 0.106, 0.0095, 0.012], [0, 1.6, 0.103, 0.0125, 0.009], [0, 1.594, 0.094, 0.009, 0.006]], pele, 8));
  }
  const inicio = p.length;
  const topo = r => bola([0.095 * r, 0.082 * r, 0.107 * r], [0, 1.682, -0.016], cabelo, L + 2);
  if (j.penteado === 'capacete') return [...p, ...capacete(pintura('#d8322a')).map(g => g.translate(0, -0.03, 0.06))];
  if (j.penteado === 'curto') p.push(topo(1), bola([0.09, 0.075, 0.06], [0, 1.625, -0.053], cabelo, L));
  if (j.penteado === 'crespo') { p.push(bola([0.13, 0.115, 0.12], [0, 1.7, -0.035], cabelo, L + 2)); if (perto) for (let i = 0; i < 12; i++) p.push(bola([0.045, 0.045, 0.045], [Math.cos(i * 2.4) * 0.1, 1.7 + Math.sin(i * 1.7) * 0.075, -0.045 + Math.sin(i * 2.4) * 0.08], cabelo, 6)); }
  if (j.penteado === 'longo') p.push(topo(1.03), tubo([[0, 1.72, -0.045, 0.06, 0.05], [0, 1.66, -0.045, 0.098, 0.07], [0, 1.55, -0.05, 0.1, 0.06], [0, 1.44, -0.075, 0.09, 0.04], [0, 1.37, -0.09, 0.05, 0.02]], cabelo, L));
  if (j.penteado === 'coque') p.push(topo(1.02), bola([0.09, 0.07, 0.06], [0, 1.63, -0.052], cabelo, L), bola([0.045, 0.045, 0.045], [0, 1.735, -0.105], cabelo, 8));
  if (j.penteado === 'bone') p.push(bola([0.09, 0.075, 0.06], [0, 1.62, -0.05], cabelo, L), bola([0.1, 0.078, 0.11], [0, 1.692, -0.01], j.corDoBone, L + 2), tubo([[0, 1.69, 0.06, 0.08, 0.012], [0, 1.685, 0.13, 0.075, 0.009], [0, 1.675, 0.17, 0.045, 0.006]], j.corDoBone, 8));
  if (j.penteado === 'chapeu') p.push(bola([0.09, 0.075, 0.06], [0, 1.62, -0.05], cabelo, L), tubo([[0, 1.69, 0, 0.2], [0, 1.7, 0, 0.19], [0, 1.705, 0, 0.1, 0.112], [0, 1.77, 0, 0.09, 0.1], [0, 1.79, 0, 0.05, 0.06]], '#d9b26a', L + 6), tubo([[0, 1.704, 0, 0.102, 0.114], [0, 1.728, 0, 0.1, 0.112]], '#7a4b2f', L + 6));
  if (j.barba && !['longo', 'coque'].includes(j.penteado) && j.baixo !== 'saia') p.push(tubo([[0, 1.497, 0.018, 0.02, 0.03], [0, 1.52, 0.014, 0.062, 0.074], [0, 1.555, 0.004, 0.08, 0.092], [0, 1.572, -0.012, 0.081, 0.08]], cabelo, perto ? 24 : 8));
  p.slice(inicio).forEach(g => pelar(g, 'cabelo'));
  return p.map(g => g.translate(0, -1.5, 0).scale(1.07, 1.05, 1.07).translate(0, 1.5, 0)); // cabeça um pouco maior, para o rosto ser lido de longe
}

function corpoDePessoa(j, perto) {
  const L = perto ? 12 : 6, { pele, blusa, calca } = j, estampa = j.estampa ?? 'lisa', p = cabeca(j, L, perto).map(g => prender(g, TRONCO)), c = j.cintura;
  const jeans = (pontos, lados) => pelar(tubo(pontos, calca, lados), 'jeans');
  const por = (g, ...osso) => p.push(prender(g, ...osso));
  por(tubo([[0, 1.42, -0.005, 0.056], [0, 1.54, 0, 0.05]], pele, L), TRONCO);
  por(pelar(tubo([[0, j.baixo === 'saia' ? 0.985 : 0.935, 0, c + 0.034, 0.12], [0, 0.99, 0, c + 0.03, 0.116], [0, 1.08, 0, c + 0.014, 0.106], [0, 1.2, 0.004, 0.158, 0.116], [0, 1.3, 0.004, 0.176, 0.118], [0, 1.37, -0.002, 0.176, 0.1], [0, 1.415, -0.006, 0.138, 0.082], [0, 1.445, -0.006, 0.088, 0.068], [0, 1.472, -0.005, 0.06, 0.057]], blusa, perto ? 20 : 10), estampa), TRONCO, RAIZ, 1.0);
  por(jeans([[0, 0.82, 0, 0.1, 0.085], [0, 0.87, 0, 0.155, 0.112], [0, 0.94, 0, c + 0.028, 0.112], [0, 0.99, 0, c + 0.022, 0.108]], L + 4), RAIZ);
  if (perto && j.manga) por(tubo([[0, 1.452, -0.003, 0.074, 0.07], [0, 1.476, -0.004, 0.066, 0.063]], '#fbf6ea', L + 2), TRONCO);
  if (j.baixo === 'saia') por(pelar(tubo([[0, 1.0, 0, c + 0.024, 0.11], [0, 0.97, 0, c + 0.03, 0.116], [0, 0.88, 0, 0.19, 0.155], [0, 0.7, 0, 0.225, 0.205], [0, 0.55, 0, 0.25, 0.235]], calca, L + 6), 'saia'), RAIZ);
  for (const [d, s] of [[0, -1], [1, 1]]) {
    const x = s * 0.09, nua = j.baixo !== 'calca', perna = [[x * 0.95, 0.93, 0, 0.082, 0.092], [x, 0.76, 0.004, 0.082, 0.087], [x, 0.56, 0.008, 0.062, 0.067], [x, 0.47, 0.008, 0.057, 0.061], [x, 0.4, 0, 0.055, 0.061], [x, 0.29, -0.01, 0.053, 0.059], [x, 0.1, 0, 0.044, 0.05]];
    por(nua ? tubo([...perna.slice(0, 3).map(([a, b, e, r, q]) => [a, b, e, r * 0.88, q * 0.88]), [x, 0.48, 0.01, 0.048, 0.053], [x, 0.43, 0.002, 0.047, 0.05], [x, 0.35, -0.012, 0.051, 0.059], [x, 0.27, -0.012, 0.046, 0.052], [x, 0.16, -0.006, 0.034, 0.038], [x, 0.09, -0.006, 0.033, 0.039]], pele, L) : jeans([...perna, [x, 0.065, 0.004, 0.052, 0.062]], L), COXA + d, JOELHO + d, 0.47);
    if (j.baixo === 'bermuda') por(jeans([[x * 0.95, 0.93, 0, 0.086, 0.094], [x, 0.76, 0.004, 0.088, 0.093], [x, 0.53, 0.008, 0.08, 0.084]], L), COXA + d);
    por(tubo([[x, 0.06, -0.092, 0.024, 0.034], [x, 0.068, -0.072, 0.037, 0.052], [x, 0.07, -0.03, 0.042, 0.057], [x, 0.06, 0.035, 0.043, 0.046], [x + s * 0.004, 0.046, 0.1, 0.048, 0.033], [x + s * 0.004, 0.04, 0.145, 0.041, 0.027], [x, 0.034, 0.17, 0.022, 0.017]], j.sapato, L), JOELHO + d);
    if (perto) { // sola, biqueira e cadarço
      por(tubo([[x, 0.014, -0.1, 0.022, 0.014], [x, 0.014, -0.08, 0.041, 0.016], [x, 0.014, 0.02, 0.043, 0.014], [x + s * 0.004, 0.014, 0.1, 0.053, 0.016], [x + s * 0.004, 0.016, 0.155, 0.043, 0.017], [x, 0.018, 0.182, 0.02, 0.013]], SOLA, 10), JOELHO + d);
      for (let i = 0; i < 4; i++) por(tubo([[x - 0.02, 0.106 - i * 0.011, 0.025 + i * 0.018, 0.0032], [x + 0.02, 0.1 - i * 0.011, 0.032 + i * 0.018, 0.0032]], j.sapato === '#f3efe6' ? '#a9a59b' : SOLA, 5), JOELHO + d);
    }
    const braco = [[s * 0.11, 1.372, -0.002, 0.03], [s * 0.155, 1.362, -0.001, 0.04], [s * 0.19, 1.325, 0, 0.044], [s * 0.21, 1.25, 0, 0.041], [s * 0.232, 1.13, 0, 0.035], [s * 0.24, 1.05, 0.004, 0.035], [s * 0.247, 0.88, 0.012, 0.024]], manga = ([a, b, e, r]) => [a, b, e, r + 0.011];
    por(tubo(braco, pele, L), OMBRO + d, COTOVELO + d, 1.13);
    por(pelar(tubo(j.manga ? braco.map(manga) : [...braco.slice(0, 4).map(manga), [s * 0.219, 1.19, 0, 0.056]], blusa, L), estampa), OMBRO + d, COTOVELO + d, 1.13);
    const mao = [[s * 0.247, 0.89, 0.012, 0.018, 0.022], [s * 0.25, 0.855, 0.015, 0.017, 0.033], [s * 0.25, 0.815, 0.02, 0.015, 0.037]];
    if (!perto) por(tubo([...mao, [s * 0.244, 0.755, 0.028, 0.014, 0.03], [s * 0.238, 0.73, 0.03, 0.007, 0.016]], pele, 8), COTOVELO + d);
    else { // palma, quatro dedos meio dobrados e polegar
      por(tubo([...mao, [s * 0.248, 0.797, 0.022, 0.011, 0.034]], pele, 10), COTOVELO + d);
      [[-0.007, 0.056], [0.012, 0.068], [0.031, 0.072], [0.049, 0.064]].forEach(([z, c]) => por(tubo([[s * 0.249, 0.812, z, 0.0098], [s * 0.247, 0.8 - c * 0.45, z + 0.003, 0.0092], [s * 0.239, 0.8 - c * 0.8, z + 0.005, 0.0082], [s * 0.229, 0.8 - c, z + 0.006, 0.005]], pele, 6), COTOVELO + d));
      por(tubo([[s * 0.247, 0.862, 0.035, 0.013], [s * 0.241, 0.825, 0.06, 0.0115], [s * 0.234, 0.795, 0.068, 0.0095], [s * 0.23, 0.78, 0.069, 0.005]], pele, 6), COTOVELO + d);
    }
  }
  return juntar(p, ['skinIndex', 'skinWeight', 'pele']);
}

const MODELOS = [], ESFERA = new T.Sphere(new T.Vector3(0, 1, 0), 1.4);
export function criarPessoa(sorte, acenando = false, longe = 28, jeito) {
  if (!jeito && MODELOS.length < 20) { const j = sortearJeito(sorte, MODELOS.length); MODELOS.push([corpoDePessoa(j, true), corpoDePessoa(j, false)]); } // geometria repartida entre as pessoas, para caber no celular
  const [perto, simples] = jeito ? [corpoDePessoa(jeito, true), corpoDePessoa(jeito, false)] : MODELOS.length < 20 ? MODELOS.at(-1) : MODELOS[Math.floor(sorte() * MODELOS.length)], g = new T.Group(), niveis = new T.LOD();
  const ossos = ARTICULACOES.map(() => new T.Bone());
  ARTICULACOES.forEach(([x, y, z, pai], i) => { const a = ARTICULACOES[pai] ?? [0, 0, 0]; ossos[i].position.set(x - a[0], y - a[1], z - a[2]); if (i) ossos[pai].add(ossos[i]); });
  ossos[0].updateMatrixWorld(true);
  const esqueleto = new T.Skeleton(ossos);
  for (const [geo, d] of [[perto, 0], [simples, longe]]) {
    const m = new T.SkinnedMesh(geo, fosco);
    m.bind(esqueleto, new T.Matrix4());
    m.boundingSphere = ESFERA; m.castShadow = m.receiveShadow = true;
    niveis.addLevel(m, d, 0.1);
  }
  g.add(ossos[0], niveis);
  g.scale.setScalar(0.94 + sorte() * 0.12);
  let antes, fase = sorte() * 6, forca = 0, pacote;
  g.userData.segurar = sim => {
    if (sim && !pacote) { pacote = malha([caixote([0.34, 0.3, 0.26], [0, 0.1, 0.36], '#c99a62', 0.02), caixote([0.35, 0.07, 0.27], [0, 0.14, 0.36], '#ffc42e', 0.02)], fosco); ossos[TRONCO].add(pacote); }
    if (pacote) pacote.visible = sim;
  };
  g.userData.animar = (tempo, v) => {
    const dt = Math.min(0.1, tempo - (antes ?? tempo)); antes = tempo;
    fase += dt * v * 4.4; // passo do tamanho da velocidade, para o pé não escorregar
    forca += (Math.min(1, v) - forca) * Math.min(1, dt * 6);
    const s = Math.sin(fase), respira = Math.sin(tempo * 1.8) * 0.012;
    ossos[RAIZ].position.y = -0.018 * forca * (1 - Math.cos(fase * 2)) / 2;
    ossos[TRONCO].rotation.set(0.04 * forca + respira, -0.1 * s * forca, 0);
    for (const [d, l] of [[0, 1], [1, -1]]) {
      ossos[COXA + d].rotation.x = -(0.44 * s * l + 0.06) * forca;
      ossos[JOELHO + d].rotation.x = (0.1 + 0.85 * Math.max(0, Math.cos(fase) * l)) * forca;
      ossos[OMBRO + d].rotation.set(0.4 * s * l * forca - respira, 0, (d ? 1 : -1) * 0.05);
      ossos[COTOVELO + d].rotation.x = -0.14 - 0.25 * forca - 0.12 * s * l * forca;
    }
    if (pacote?.visible) for (const d of [0, 1]) { ossos[OMBRO + d].rotation.set(-0.35, 0, (d ? 1 : -1) * -0.06); ossos[COTOVELO + d].rotation.set(-1.1, 0, 0); }
    if (g.userData.jeito === 'senta') {
      ossos[RAIZ].position.y = -0.35; ossos[TRONCO].rotation.x = -0.08 + respira;
      for (const d of [0, 1]) { ossos[COXA + d].rotation.x = -1.5; ossos[JOELHO + d].rotation.x = 1.42; ossos[OMBRO + d].rotation.x = -0.2; ossos[COTOVELO + d].rotation.x = -0.95; }
    }
    const chute = g.userData.chute ?? 0; // de 0 a 1, na hora do toque na bola
    if (chute) { ossos[COXA].rotation.x -= 0.9 * chute; ossos[JOELHO].rotation.x += 0.3 * chute; ossos[OMBRO + 1].rotation.x -= 0.6 * chute; ossos[TRONCO].rotation.x -= 0.1 * chute; }
    if (acenando && v < 0.3) { ossos[OMBRO + 1].rotation.set(0, 0, 2.35); ossos[COTOVELO + 1].rotation.set(0, 0, 0.35 + Math.sin(tempo * 7) * 0.4); }
  };
  g.userData.animar(0, 0);
  return g;
}

// O jogador a pé, com a mesma roupa e o capacete de quem pilota
export const criarJogador = () => criarPessoa(() => 0.5, false, 28, { pele: '#a9714b', cabelo: '#1d1512', estampa: 'lisa', blusa: '#1f8378', calca: '#2f466b', sapato: '#f4f0e6', penteado: 'capacete', baixo: 'calca', cintura: 0.14 });

// Quem pede comida ou corrida. A aparência é fixa, para combinar com o nome.
export const CLIENTES = {
  'Dona Lúcia': { estampa: 'estampada', pele: '#bb8c6d', cabelo: '#3a2417', blusa: '#785f83', calca: '#2d3543', sapato: '#7a4b2f', penteado: 'coque', baixo: 'saia', cintura: 0.15 },
  'Seu Biu': { estampa: 'botoes', pele: '#845c44', cabelo: '#b9b5ae', blusa: '#ded6c5', calca: '#6e5e4c', sapato: '#7a4b2f', penteado: 'chapeu', baixo: 'calca', barba: true, cintura: 0.16 },
  'Marina': { estampa: 'listrada', pele: '#d6ad8f', cabelo: '#5b3a22', blusa: '#328a88', calca: '#2d3543', sapato: '#f3efe6', penteado: 'longo', baixo: 'calca', cintura: 0.125 },
  'Tio Zé': { estampa: 'lisa', pele: '#9f7355', cabelo: '#1d1512', blusa: '#b05a41', calca: '#555e66', sapato: '#2a2a2e', penteado: 'curto', baixo: 'calca', barba: true, cintura: 0.16 },
  'Vovó Zefa': { estampa: 'botoes', pele: '#845c44', cabelo: '#d8d5cf', blusa: '#d17d93', calca: '#555e66', sapato: '#2a2a2e', penteado: 'coque', baixo: 'saia', manga: true, cintura: 0.155 },
  'João': { estampa: 'lisa', pele: '#593c2c', cabelo: '#0f0d0d', blusa: '#c2a030', calca: '#2d3543', sapato: '#f3efe6', penteado: 'curto', baixo: 'bermuda', cintura: 0.13 },
  'Professora Ana': { estampa: 'botoes', pele: '#593c2c', cabelo: '#0f0d0d', blusa: '#416388', calca: '#2d3033', sapato: '#2a2a2e', penteado: 'longo', baixo: 'saia', manga: true, cintura: 0.135 },
  'Pedrinho': { estampa: 'listrada', pele: '#bb8c6d', cabelo: '#3a2417', blusa: '#69874d', calca: '#344054', sapato: '#3d5a80', penteado: 'bone', corDoBone: '#b05a41', baixo: 'bermuda', cintura: 0.125 },
  'Dona Socorro': { estampa: 'estampada', pele: '#9f7355', cabelo: '#1d1512', blusa: '#c2a030', calca: '#785f83', sapato: '#7a4b2f', penteado: 'longo', baixo: 'saia', cintura: 0.16 },
  'Rafa': { estampa: 'xadrez', pele: '#d6ad8f', cabelo: '#3a2417', blusa: '#b05a41', calca: '#2d3033', sapato: '#f3efe6', penteado: 'crespo', baixo: 'calca', cintura: 0.13 },
};

// ---- Moto ----
// Capacete fechado, com viseira, na posição da cabeça do piloto
const capacete = V => [
  tubo([[0, 1.525, -0.05, 0.075, 0.09], [0, 1.555, -0.05, 0.115, 0.135], [0, 1.62, -0.06, 0.138, 0.165], [0, 1.7, -0.065, 0.143, 0.17], [0, 1.77, -0.07, 0.125, 0.15], [0, 1.825, -0.075, 0.08, 0.098], [0, 1.845, -0.078, 0.02, 0.025]], pintura('#fff4d6'), 22),
  pintar(new T.SphereGeometry(1, 24, 8, Math.PI * 0.06, Math.PI * 0.88, Math.PI * 0.36, Math.PI * 0.27).toNonIndexed().scale(0.152, 0.16, 0.182).translate(0, 1.69, -0.062), VIDRO), tubo([[0, 1.785, 0.066, 0.022, 0.008], [0, 1.805, 0.048, 0.024, 0.01], [0, 1.84, -0.03, 0.026, 0.01], [0, 1.846, -0.1, 0.026, 0.01], [0, 1.81, -0.18, 0.026, 0.01], [0, 1.72, -0.232, 0.025, 0.01], [0, 1.6, -0.222, 0.018, 0.008]], V, 8),
];

export function criarMoto() {
  const g = new T.Group(), casco = new T.Group(), V = pintura('#d8322a'), JEANS = '#2f466b', BLUSA = '#1f8378', PELE = '#a9714b';
  const roda = (z, larga) => {
    const raios = Array.from({ length: 18 }, (_, i) => { const a = i * Math.PI / 9, b = a + (i % 2 ? 0.35 : -0.35), s = i % 4 < 2 ? 1 : -1; return tubo([[s * 0.035, Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0.004], [0, Math.cos(b) * 0.225, Math.sin(b) * 0.225, 0.004]], CROMO, 5); });
    const r = malha([peca('anel', [0.283, larga], [0, 0, 0], BORRACHA, [0, 90, 0]), torno([[0.218, -0.03], [0.236, -0.034], [0.23, 0], [0.236, 0.034], [0.218, 0.03], [0.214, 0], [0.218, -0.03]], 0, 0, 0, CROMO, 32),
      peca('cilindro', [0.045, 0.045, 0.1], [0, 0, 0], ACO, [0, 0, 90]), peca('cilindro', [0.115, 0.115, 0.008], [-0.06, 0, 0], ACO, [0, 0, 90]), peca('cilindro', [0.075, 0.075, 0.012], [-0.06, 0, 0], PRETO, [0, 0, 90]), ...raios]);
    r.position.set(0, 0.34, z);
    return r;
  };
  const paralama = (z, de, ate, r, larg, tinta) => tubo(Array.from({ length: 9 }, (_, i) => { const a = de + (ate - de) * i / 8; return [0, 0.34 + Math.sin(a) * r, z + Math.cos(a) * r, larg, 0.014]; }), tinta, 10);
  const mola = (x, a, b) => { const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40, w = t * 14 * Math.PI; p.push([x + Math.cos(w) * 0.026, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + Math.sin(w) * 0.026, 0.0065]); } return tubo(p, CROMO, 5); };
  const pecas = [
    // garfo, guidão e painel
    paralama(0.68, 0.5, 2.5, 0.372, 0.062, V), caixote([0.24, 0.035, 0.09], [0, 0.93, 0.43], PRETO, 0.012), caixote([0.24, 0.03, 0.09], [0, 1.03, 0.385], PRETO, 0.012), tubo([[0, 0.8, 0.44, 0.035], [0, 1.03, 0.36, 0.035]], PRETO),
    tubo([[-0.37, 1.09, 0.2, 0.013], [-0.25, 1.12, 0.27, 0.013], [-0.13, 1.1, 0.34, 0.013], [-0.05, 1.055, 0.375, 0.013], [0.05, 1.055, 0.375, 0.013], [0.13, 1.1, 0.34, 0.013], [0.25, 1.12, 0.27, 0.013], [0.37, 1.09, 0.2, 0.013]], CROMO, 8),
    bola([0.1, 0.1, 0.085], [0, 0.95, 0.5], PRETO), tubo([[0, 0.95, 0.52, 0.1], [0, 0.95, 0.565, 0.103], [0, 0.95, 0.575, 0.09]], CROMO, 20), bola([0.088, 0.088, 0.03], [0, 0.95, 0.568], FAROL),
    // tanque, banco e rabeta
    tubo([[0, 0.8, -0.14, 0.06, 0.05], [0, 0.85, -0.1, 0.095, 0.075], [0, 0.88, 0.04, 0.125, 0.105], [0, 0.89, 0.18, 0.15, 0.118], [0, 0.88, 0.29, 0.125, 0.095], [0, 0.86, 0.35, 0.06, 0.05]], V, 18), peca('cilindro', [0.035, 0.035, 0.02], [0, 1.0, 0.16], CROMO, [6, 0, 0]),
    tubo([[0, 0.84, -0.09, 0.06, 0.03], [0, 0.845, -0.16, 0.115, 0.045], [0, 0.85, -0.32, 0.135, 0.05], [0, 0.885, -0.5, 0.13, 0.05], [0, 0.9, -0.76, 0.1, 0.04], [0, 0.9, -0.8, 0.05, 0.02]], PRETO, 14),
    tubo([[0, 0.73, -0.12, 0.08, 0.05], [0, 0.74, -0.3, 0.125, 0.085], [0, 0.79, -0.55, 0.11, 0.07], [0, 0.84, -0.86, 0.07, 0.04], [0, 0.85, -0.9, 0.04, 0.02]], V, 14), paralama(-0.62, 1.2, 3.0, 0.385, 0.075, PRETO),
    caixote([0.16, 0.06, 0.04], [0, 0.82, -0.91], LANTERNA, 0.014), pelarPlaca(caixote([0.24, 0.1, 0.012], [0, 0.64, -1.03], ['#e4e6e4', 0.5, 0], 0.003), 0.64, 0.234, 0.094), caixote([0.26, 0.12, 0.01], [0, 0.64, -1.022], PRETO, 0.004), barra([0, 0.7, -0.98], [0, 0.82, -0.88], 0.015, PRETO),
    // quadro, motor e escapamento
    tubo([[0, 0.8, 0.42, 0.024], [0, 0.55, 0.36, 0.024], [0, 0.31, 0.24, 0.024], [0, 0.28, -0.1, 0.024], [0, 0.45, -0.22, 0.024], [0, 0.78, -0.24, 0.024]], PRETO, 8),
    caixote([0.2, 0.2, 0.34], [0, 0.4, 0.02], ACO, 0.05), peca('cilindro', [0.085, 0.095, 0.05], [0.115, 0.4, -0.03], ACO, [0, 0, 90]), peca('cilindro', [0.05, 0.05, 0.012], [0.145, 0.4, -0.03], CROMO, [0, 0, 90]), peca('cilindro', [0.08, 0.09, 0.05], [-0.115, 0.4, -0.02], ACO, [0, 0, 90]),
    ...[0, 1, 2, 3, 4, 5].map(i => caixote([0.165, 0.014, 0.17], [0, 0.52 + i * 0.032, 0.13 + i * 0.011], i < 5 ? ACO : PRETO, 0.006)), caixote([0.12, 0.2, 0.12], [0, 0.6, 0.15], PRETO, 0.02), caixote([0.13, 0.05, 0.13], [0, 0.735, 0.2], ACO, 0.02),
    tubo([[0.03, 0.62, 0.25, 0.022], [0.06, 0.56, 0.33, 0.022], [0.09, 0.42, 0.33, 0.022], [0.12, 0.29, 0.22, 0.022], [0.145, 0.27, 0.0, 0.022], [0.155, 0.3, -0.2, 0.024]], CROMO, 10),
    tubo([[0.155, 0.29, -0.17, 0.028], [0.16, 0.31, -0.23, 0.046], [0.18, 0.4, -0.72, 0.054], [0.182, 0.41, -0.78, 0.045], [0.183, 0.415, -0.8, 0.028]], CROMO, 14), tubo([[0.2, 0.335, -0.3, 0.036, 0.046], [0.216, 0.385, -0.6, 0.03, 0.046]], PRETO, 10),
    tubo([[-0.13, 0.42, -0.02, 0.012, 0.03], [-0.13, 0.42, -0.35, 0.012, 0.026], [-0.12, 0.4, -0.66, 0.01, 0.012]], PRETO, 8), tubo([[-0.12, 0.29, -0.02, 0.008], [-0.12, 0.285, -0.62, 0.008]], ACO, 6),
    // baú
    caixote([0.56, 0.42, 0.48], [0, 1.2, -0.72], ['#d9981f', 0.55, 0], 0.03), caixote([0.585, 0.13, 0.505], [0, 1.035, -0.72], PLASTICO, 0.025), caixote([0.6, 0.03, 0.52], [0, 1.395, -0.72], PLASTICO, 0.01), caixote([0.6, 0.085, 0.52], [0, 1.45, -0.72], ['#cf8d1a', 0.5, 0], 0.035), caixote([0.44, 0.012, 0.36], [0, 1.495, -0.72], ['#bf8118', 0.6, 0], 0.005),
    caixote([0.44, 0.03, 0.42], [0, 0.955, -0.72], PRETO, 0.01), tubo([[0.2, 0.93, -0.95, 0.011], [0.2, 0.92, -0.5, 0.011], [0.13, 0.86, -0.42, 0.011]], ACO, 6), tubo([[-0.2, 0.93, -0.95, 0.011], [-0.2, 0.92, -0.5, 0.011], [-0.13, 0.86, -0.42, 0.011]], ACO, 6),
    caixote([0.09, 0.1, 0.018], [0, 1.385, -0.985], ACO, 0.006), caixote([0.045, 0.03, 0.012], [0, 1.37, -0.998], PRETO, 0.004),
    // faixa refletiva, vermelha e branca
    ...[-2, -1, 0, 1, 2].flatMap(i => { const c = [i % 2 ? '#d8dadb' : '#a81f1a', 0.25, 0.1]; return [caixote([0.1, 0.034, 0.008], [i * 0.1, 1.128, -0.961], c, 0.002), ...[-1, 1].map(s => caixote([0.008, 0.034, 0.086], [s * 0.281, 1.128, -0.72 + i * 0.086], c, 0.002))]; }),
    ...[-1, 1].map(s => bola([0.013, 0.019, 0.006], [s * 0.038, 1.278, -0.961], '#33251a', 8)), tubo([-3, -2, -1, 0, 1, 2, 3].map(i => [i * 0.021, 1.205 + i * i * 0.0045, -0.961, 0.0065]), '#33251a', 6),
  ];
  const piloto = [
    pelar(tubo([[0, 0.88, -0.27, 0.14, 0.12], [0, 0.95, -0.27, 0.165, 0.125], [0, 1.03, -0.255, 0.15, 0.11]], JEANS, 14), 'jeans'),
    pelar(tubo([[0, 0.98, -0.265, 0.168, 0.128], [0, 1.08, -0.25, 0.15, 0.112], [0, 1.22, -0.21, 0.17, 0.12], [0, 1.34, -0.17, 0.19, 0.12], [0, 1.41, -0.145, 0.185, 0.1], [0, 1.46, -0.13, 0.12, 0.08], [0, 1.49, -0.12, 0.066, 0.064]], BLUSA, 18), 'lisa'), tubo([[0, 1.46, -0.125, 0.056], [0, 1.58, -0.09, 0.052]], PELE),
  ];
  for (const s of [-1, 1]) pecas.push(
    tubo([[s * 0.09, 0.33, 0.68, 0.03], [s * 0.09, 0.6, 0.575, 0.03]], ACO), tubo([[s * 0.09, 0.58, 0.58, 0.036], [s * 0.09, 0.68, 0.545, 0.03], [s * 0.09, 0.78, 0.505, 0.034]], PRETO), tubo([[s * 0.09, 0.76, 0.51, 0.019], [s * 0.09, 1.05, 0.39, 0.019]], CROMO), bola([0.03, 0.03, 0.03], [s * 0.1, 0.34, 0.68], ACO, 8),
    tubo([[s * 0.08, 0.34, -0.62, 0.02, 0.026], [s * 0.08, 0.36, -0.14, 0.02, 0.026]], PRETO, 8), barra([s * 0.13, 0.42, -0.56], [s * 0.13, 0.58, -0.51], 0.017, PRETO), mola(s * 0.13, [0.44, -0.555], [0.74, -0.46]),
    tubo([[s * 0.37, 1.09, 0.2, 0.019], [s * 0.26, 1.118, 0.265, 0.019]], BORRACHA, 8), tubo([[s * 0.25, 1.115, 0.3, 0.006], [s * 0.31, 1.095, 0.295, 0.006], [s * 0.37, 1.075, 0.27, 0.005]], CROMO, 5),
    tubo([[s * 0.22, 1.12, 0.29, 0.006], [s * 0.27, 1.23, 0.3, 0.006]], PRETO, 6), bola([0.065, 0.042, 0.022], [s * 0.29, 1.25, 0.3], PRETO), bola([0.054, 0.033, 0.008], [s * 0.29, 1.25, 0.28], CROMO), bola([0.024, 0.024, 0.03], [s * 0.16, 0.92, 0.49], ['#ff9d2e', 0.2, 0], 8), bola([0.022, 0.022, 0.028], [s * 0.13, 0.8, -0.88], ['#ff9d2e', 0.2, 0], 8),
    caixote([0.02, 0.13, 0.22], [s * 0.125, 0.67, -0.2], PRETO, 0.008), bola([0.022, 0.05, 0.1], [s * 0.137, 0.865, 0.13], PLASTICO),  barra([s * 0.08, 0.35, -0.02], [s * 0.24, 0.35, -0.02], 0.014, PRETO));
  for (const s of [-1, 1]) piloto.push(
    pelar(tubo([[s * 0.09, 0.92, -0.27, 0.09], [s * 0.15, 0.9, -0.08, 0.085], [s * 0.205, 0.87, 0.12, 0.068], [s * 0.21, 0.82, 0.17, 0.063], [s * 0.2, 0.7, 0.13, 0.06], [s * 0.195, 0.45, 0.0, 0.048]], JEANS, 12), 'jeans'),
    tubo([[s * 0.195, 0.41, -0.09, 0.03, 0.036], [s * 0.195, 0.425, -0.04, 0.044, 0.055], [s * 0.195, 0.41, 0.03, 0.046, 0.05], [s * 0.195, 0.395, 0.12, 0.05, 0.036], [s * 0.195, 0.39, 0.175, 0.03, 0.022]], '#f4f0e6'), tubo([[s * 0.195, 0.368, -0.09, 0.034, 0.012], [s * 0.195, 0.366, 0.17, 0.04, 0.012]], '#c9402f', 8),
    pelar(tubo([[s * 0.12, 1.41, -0.145, 0.05], [s * 0.18, 1.39, -0.13, 0.06], [s * 0.265, 1.3, -0.05, 0.058], [s * 0.29, 1.255, -0.01, 0.06]], BLUSA), 'lisa'), tubo([[s * 0.26, 1.31, -0.055, 0.044], [s * 0.325, 1.195, 0.035, 0.037], [s * 0.335, 1.165, 0.09, 0.034], [s * 0.325, 1.125, 0.18, 0.027]], PELE),
    bola([0.045, 0.034, 0.04], [s * 0.322, 1.115, 0.222], PRETO), tubo([[s * 0.28, 1.105, 0.262, 0.016], [s * 0.36, 1.085, 0.232, 0.016]], PRETO, 6));
  const rodas = [roda(0.68, 0.05), roda(-0.62, 0.057)];
  const pessoa = malha(piloto, fosco).add(malha(capacete(V))), corpo = malha(pecas);
  casco.add(corpo, pessoa, ...rodas);
  g.add(casco);
  return { objeto: g, casco, rodas, piloto: pessoa, pintar: repintar(corpo, '#d8322a') };
}

// ---- Carros ----
const LATARIA = ['#dfe0dd', '#a3a8ac', '#1d1f22', '#5d6266', '#8c1f22', '#2b3f5c', '#c9c5ba', '#dfe0dd'], CARROS = new Map();
let feitos = 0;

function rodasDoEixo(z, perto) { // centradas na origem quando giram
  const p = [];
  for (const s of [-1, 1]) {
    const x = s * 0.77, f = s * 0.105, L = perto ? 28 : 12;
    p.push(torno([[0.2, -0.1], [0.3, -0.105], [0.335, -0.075], [0.34, 0], [0.335, 0.075], [0.3, 0.105], [0.2, 0.1]], x, z ? 0.34 : 0, z, BORRACHA, L));
    if (!perto) { p.push(pintar(new T.CylinderGeometry(0.21, 0.21, 0.19, 10).toNonIndexed().rotateZ(Math.PI / 2).translate(x, 0.34, z), ACO)); continue; }
    p.push(torno([[0.185, -0.09], [0.205, -0.1], [0.22, -0.108], [0.222, 0.108], [0.205, 0.1], [0.185, 0.09]], x, 0, 0, CROMO, L), peca('cilindro', [0.2, 0.2, 0.1], [x, 0, 0], PRETO, [0, 0, 90]), peca('cilindro', [0.05, 0.05, 0.02], [x + f * 0.86, 0, 0], CROMO, [0, 0, 90]));
    for (let i = 0; i < 5; i++) { const a = i * 0.4 * Math.PI; p.push(tubo([[x + f * 0.75, Math.cos(a) * 0.03, Math.sin(a) * 0.03, 0.012, 0.036], [x + f * 0.8, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.012, 0.024]], ACO, 6)); }
  }
  return p;
}

// Corpo e cabine saem de fatias de ponta a ponta; portas, vidros, faróis e placa são pintados por cima (`pinturas.js`)
function lataria(cor, tipo, perto) {
  const C = pintura(cor), { corpo, cabine, y0 } = CARROCERIAS[tipo], dy = y0 - 0.93, z0 = corpo[0][0];
  const espelhar = m => [...m, ...m.filter(p => p[0]).reverse().map(([x, y, z]) => [-x, y, z])];
  const fatia = ([z, w, b, o, t]) => espelhar([[w * 0.72, b], [w * 0.94, b + 0.02], [w * 0.985, b + 0.1], [w, (b + o) / 2 + 0.02], [w * 0.985, o - 0.07], [w * 0.945, o - 0.015], [w * 0.85, o + (t - o) * 0.45], [w * 0.5, t - (t - o) * 0.12], [0, t]].map(([x, y]) => [x, y, z]));
  const p = [pelarCarro(casca(corpo.map(fatia), (_, j) => j === 16 ? PRETO : C), tipo, y0 - 0.06),
    pelarCarro(casca(cabine.map(([z, h, t]) => espelhar([[0.8, 0], [0.785, 0.1], [t + 0.045, 0.82], [t + 0.012, 0.93], [t - 0.07, 0.985], [t - 0.3, 1.01], [0, 1.02]].map(([x, y]) => [x, y0 + h * y, z]))), C), tipo)];
  for (const s of [-1, 1]) p.push(caixote([0.17, 0.12, 0.1], [s * 0.96, y0 + 0.12, 0.66], C, 0.035), caixote([0.14, 0.09, 0.012], [s * 0.96, y0 + 0.12, 0.606], VIDRO, 0.005), barra([s * 0.8, y0 + 0.07, 0.68], [s * 0.92, y0 + 0.09, 0.67], 0.022, PRETO));
  if (tipo === 'utilitario') for (const s of [-1, 1]) p.push(tubo([[s * 0.58, y0 + 0.57, 0.1, 0.014], [s * 0.6, y0 + 0.64, 0, 0.016], [s * 0.6, y0 + 0.655, -1.3, 0.016], [s * 0.58, y0 + 0.56, -1.45, 0.014]], PRETO, 6));
  if (!perto) return p;
  p.push(barra([0, y0 + cabine[2][1] + 0.01, cabine[2][0] + 0.12], [0, y0 + cabine[2][1] + 0.14, cabine[2][0] - 0.04], 0.006, PRETO, 0.004));
  p.push(peca('cilindro', [0.03, 0.03, 0.12], [-0.45, 0.28 + dy * 0.6, z0], CROMO, [90, 0, 0]));
  return p;
}

// O carro do jogador: vermelho de fábrica, com teto amarelo, para achar do alto no meio dos outros
export function criarCarroDoJogador() {
  const g = new T.Group(), casco = new T.Group(), rodas = EIXOS.map(z => { const e = malha(rodasDoEixo(0, true)); e.position.set(0, 0.34, z); return e; });
  const corpo = malha([...lataria('#d8322a', 'hatch', true), caixote([1.12, 0.05, 1.3], [0, 1.497, -0.55], ['#ffc42e', 0.45, 0], 0.02)]);
  casco.add(corpo, ...rodas);
  g.add(casco);
  return { objeto: g, casco, rodas, pintar: repintar(corpo, '#d8322a') };
}

export function criarCarro(sorte, longe = 45) {
  if (!CARROS.size) { // todos de uma vez, na abertura: montar um modelo com o jogo andando trava o quadro no celular
    CARROS.set('eixo', malha(rodasDoEixo(0, true)));
    for (const c of new Set(LATARIA)) for (const t in CARROCERIAS) CARROS.set(c + t, [malha(lataria(c, t, true)), malha([...lataria(c, t, false), ...EIXOS.flatMap(z => rodasDoEixo(z, false))])]);
  }
  const chave = LATARIA[feitos++ % LATARIA.length] + ['hatch', 'seda', 'utilitario', 'hatch', 'seda'][Math.floor(sorte() * 5)];
  const niveis = new T.LOD(), perto = new T.Group(), [corpo, simples] = CARROS.get(chave).map(m => m.clone());
  const eixos = EIXOS.map(z => { const e = CARROS.get('eixo').clone(); e.position.set(0, 0.34, z); return e; });
  perto.add(corpo, ...eixos);
  niveis.addLevel(perto, 0, 0.1).addLevel(simples, longe, 0.1);
  let antes;
  niveis.userData.animar = (tempo, v) => { const dt = Math.min(0.1, tempo - (antes ?? tempo)); antes = tempo; for (const e of eixos) e.rotation.x += v * dt / 0.34; };
  return niveis;
}

// ---- Ônibus ----
// Doze metros não cabem em toda esquina daqui: este é o curto, de uns dez. As cores são inventadas.
const FROTA = [['#e9e7e0', '#2f6fa8'], ['#e6b13a', '#3c6b4c'], ['#e9e7e0', '#c2542f'], ['#dfe5e8', '#3c8a7a']], LETREIRO = {};
export function criarOnibus(i) {
  const [base, faixa] = FROTA[i % FROTA.length], C = pintura(base), F = pintura(faixa), g = new T.Group(), p = [];
  const secao = (z, l, b, a) => contorno(l, (a - b) / 2, 0.16).map(([x, y]) => [x, (a + b) / 2 + y, z]);
  p.push(casca([secao(-5.3, 1.16, 0.5, 2.95), secao(-5.2, 1.25, 0.36, 3.08), secao(4.9, 1.25, 0.36, 3.08), secao(5.22, 1.23, 0.36, 3.04), secao(5.3, 1.17, 0.42, 2.96)], C));
  p.push(caixote([2.54, 0.34, 10.2], [0, 0.98, -0.1], F, 0.02), caixote([2.53, 0.14, 10.2], [0, 0.42, -0.1], PRETO, 0.02));
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) { // janelas; do lado direito, as portas tomam o lugar de duas
      const z = 3.9 - k * 1.36;
      if (s < 0 && (k === 0 || k === 4)) { p.push(caixote([0.05, 2.1, 1.12], [s * 1.25, 1.5, z], PRETO, 0.01), ...[-0.27, 0.27].map(d => caixote([0.05, 1.86, 0.46], [s * 1.262, 1.52, z + d], VIDRO, 0.01))); continue; }
      p.push(caixote([0.04, 0.86, 1.24], [s * 1.245, 1.94, z], PRETO, 0.01), caixote([0.04, 0.76, 1.14], [s * 1.255, 1.94, z], VIDRO, 0.01), caixote([0.03, 0.03, 1.14], [s * 1.27, 2.14, z], ACO, 0.005));
    }
    p.push(caixote([0.4, 0.2, 0.06], [s * 0.86, 0.8, 5.31], FAROL, 0.02), caixote([0.16, 0.42, 0.06], [s * 0.98, 1.15, -5.31], LANTERNA, 0.02), barra([s * 1.15, 2.5, 5.2], [s * 1.36, 2.35, 5.45], 0.02, PRETO), caixote([0.1, 0.42, 0.16], [s * 1.36, 2.12, 5.45], PRETO, 0.03));
  }
  p.push(caixote([2.16, 1.2, 0.06], [0, 1.72, 5.31], VIDRO, 0.03), caixote([1.76, 0.36, 0.06], [0, 2.58, 5.31], PRETO, 0.02), caixote([1.9, 0.8, 0.05], [0, 2.1, -5.31], VIDRO, 0.03), caixote([2.24, 0.22, 0.12], [0, 0.5, 5.29], PRETO, 0.03), caixote([2.2, 0.2, 0.1], [0, 0.48, -5.3], PRETO, 0.03), pelarPlaca(caixote([0.42, 0.14, 0.012], [0, 0.72, -5.34], ['#e4e6e4', 0.5, 0], 0.003), 0.72, 0.4, 0.13));
  p.push(caixote([1.5, 0.22, 2], [0, 3.14, 0.8], ['#d3d6d4', 0.5, 0.1], 0.06), caixote([0.8, 0.12, 0.8], [0, 3.1, -2.6], ['#b9bdbb', 0.6, 0.1], 0.03));
  const eixos = [3.0, -2.9].map(z => {
    const e = malha([-1, 1].flatMap(s => [torno([[0.26, -0.13], [0.45, -0.135], [0.49, -0.09], [0.49, 0.09], [0.45, 0.135], [0.26, 0.13]], s * 1.16, 0, 0, BORRACHA, 20), peca('cilindro', [0.27, 0.27, 0.2], [s * 1.18, 0, 0], ACO, [0, 0, 90]), ...[0, 1, 2, 3, 4].map(k => peca('cilindro', [0.03, 0.03, 0.03], [s * 1.29, Math.cos(k * 1.257) * 0.17, Math.sin(k * 1.257) * 0.17], PRETO, [0, 0, 90]))]));
    e.position.set(0, 0.49, z); return e;
  });
  for (const z of [3.0, -2.9]) for (const s of [-1, 1]) p.push(peca('cilindro', [0.55, 0.55, 0.03], [s * 1.25, 0.56, z], PRETO, [0, 0, 90]));
  const nome = ['CENTRO', 'BAIRRO'][i % 2], letra = new T.Mesh(new T.PlaneGeometry(1.5, 0.26), LETREIRO[nome] ??= new T.MeshBasicMaterial({ map: texturaTexto(nome, 256, 48, '#ffb52e', '#131415') }));
  letra.position.set(0, 2.58, 5.345);
  g.add(malha(p), ...eixos, letra);
  let antes;
  g.userData.animar = (tempo, v) => { const dt = Math.min(0.1, tempo - (antes ?? tempo)); antes = tempo; for (const e of eixos) e.rotation.x += v * dt / 0.49; };
  return g;
}

// ---- Cachorros ----
const PELOS = [['#a38160', '#cdb698'], ['#2a2523', '#4a3d35'], ['#d8d2c6', '#7d5f49'], ['#7d5f45', '#a98c6c']], CAES = [], CAO = [[0, 0.43, -0.24, -1], [0.075, 0.4, 0.2, 0], [-0.075, 0.4, 0.2, 0], [0.075, 0.4, -0.24, 0], [-0.075, 0.4, -0.24, 0], [0, 0.5, -0.33, 0], [0, 0.56, 0.27, 0]];
function corpoDeCachorro([pelo, claro]) {
  const p = [], por = (g, osso) => p.push(prender(g, osso));
  por(tubo([[0, 0.45, -0.34, 0.05, 0.06], [0, 0.45, -0.28, 0.088, 0.1], [0, 0.46, -0.1, 0.085, 0.1], [0, 0.44, 0.1, 0.1, 0.125], [0, 0.46, 0.22, 0.09, 0.115], [0, 0.52, 0.3, 0.062, 0.075]], pelo, 12), 0);
  por(bola([0.066, 0.05, 0.14], [0, 0.365, 0.1], claro, 8), 0);
  por(tubo([[0, 0.5, 0.25, 0.066, 0.075], [0, 0.6, 0.33, 0.056, 0.062], [0, 0.65, 0.37, 0.06, 0.06]], pelo, 10), 6);
  por(bola([0.074, 0.07, 0.085], [0, 0.67, 0.38], pelo, 12), 6);
  por(tubo([[0, 0.655, 0.43, 0.047, 0.044], [0, 0.642, 0.5, 0.036, 0.034], [0, 0.638, 0.54, 0.026, 0.024]], claro, 10), 6);
  por(bola([0.018, 0.014, 0.014], [0, 0.655, 0.545], '#171313', 8), 6);
  for (const s of [-1, 1]) {
    por(bola([0.011, 0.012, 0.008], [s * 0.036, 0.692, 0.446], '#171313', 6), 6);
    por(tubo([[s * 0.05, 0.72, 0.36, 0.03, 0.014], [s * 0.082, 0.715, 0.365, 0.034, 0.012], [s * 0.096, 0.655, 0.385, 0.022, 0.009]], pelo === '#e2dccf' ? claro : pelo, 7), 6);
    const f = s > 0 ? 1 : 2, x = s * 0.075;
    por(tubo([[x, 0.45, 0.2, 0.04, 0.05], [x, 0.33, 0.2, 0.03, 0.034], [x, 0.2, 0.19, 0.021, 0.024], [x, 0.05, 0.2, 0.019, 0.021]], pelo, 8), f);
    por(bola([0.026, 0.022, 0.04], [x, 0.022, 0.215], claro, 8), f);
    por(tubo([[x, 0.46, -0.24, 0.045, 0.07], [x, 0.33, -0.22, 0.036, 0.05], [x, 0.21, -0.28, 0.02, 0.025], [x, 0.05, -0.26, 0.019, 0.021]], pelo, 8), f + 2);
    por(bola([0.026, 0.022, 0.04], [x, 0.022, -0.245], claro, 8), f + 2);
  }
  por(tubo([[0, 0.49, -0.32, 0.022], [0, 0.56, -0.4, 0.02], [0, 0.65, -0.43, 0.017], [0, 0.71, -0.4, 0.008]], pelo, 7), 5);
  return juntar(p, ['skinIndex', 'skinWeight', 'pele']);
}
export function criarCachorro(i) {
  const geo = CAES[i % PELOS.length] ??= corpoDeCachorro(PELOS[i % PELOS.length]), g = new T.Group(), ossos = CAO.map(() => new T.Bone());
  CAO.forEach(([x, y, z, pai], k) => { const a = CAO[pai] ?? [0, 0, 0]; ossos[k].position.set(x - a[0], y - a[1], z - a[2]); if (k) ossos[pai].add(ossos[k]); });
  ossos[0].updateMatrixWorld(true);
  const m = new T.SkinnedMesh(geo, fosco);
  m.bind(new T.Skeleton(ossos), new T.Matrix4()); m.boundingSphere = new T.Sphere(new T.Vector3(0, 0.4, 0), 0.9); m.castShadow = m.receiveShadow = true;
  g.add(ossos[0], m); g.scale.setScalar(0.95 + i % 3 * 0.12);
  let antes, fase = i, sentado = 0;
  g.userData.animar = (tempo, v) => {
    const dt = Math.min(0.1, tempo - (antes ?? tempo)), { quieto, feliz } = g.userData; antes = tempo;
    fase += dt * v * 7.5;
    sentado += ((quieto && !feliz && v < 0.2 ? 1 : 0) - sentado) * Math.min(1, dt * 5);
    const forca = Math.min(1, v), p = 0.4 * sentado;
    ossos[0].position.y = 0.43 - 0.21 * sentado + Math.abs(Math.sin(fase)) * 0.015 * forca; ossos[0].rotation.x = -p;
    for (const k of [1, 2, 3, 4]) ossos[k].rotation.x = Math.sin(fase + (k === 1 || k === 4 ? 0 : Math.PI)) * 0.5 * forca + (k < 3 ? p : (p - 1.35) * sentado);
    ossos[5].rotation.z = Math.sin(tempo * (feliz ? 20 : 6)) * (feliz ? 0.7 : 0.2 + 0.15 * forca);
    ossos[6].rotation.x = p + Math.sin(tempo * 1.3 + i) * 0.06 - (feliz ? 0.25 : 0);
  };
  return g;
}

// Pombos e pássaros do alto: três chamadas de desenho para todos. `asa` é o ângulo dela; zero, dobrada junto ao corpo.
export function criarAves(max) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), g = new T.Group();
  const corpo = juntar([tubo([[0, 0.1, -0.19, 0.03, 0.006], [0, 0.11, -0.1, 0.034, 0.02], [0, 0.125, -0.02, 0.055, 0.055], [0, 0.14, 0.05, 0.05, 0.055], [0, 0.18, 0.09, 0.03, 0.034], [0, 0.215, 0.1, 0.027, 0.03], [0, 0.23, 0.115, 0.012, 0.014]], '#ffffff', 7), pintar(new T.ConeGeometry(0.009, 0.03, 4).toNonIndexed().rotateX(Math.PI / 2).translate(0, 0.212, 0.14), '#4a4038'), ...[-0.02, 0.02].map(x => barra([x, 0, 0.01], [x, 0.09, 0.01], 0.005, '#a8534a'))]);
  const asa = pintar(new T.ShapeGeometry(new T.Shape([[0, 0.06], [0.14, 0.085], [0.3, 0.0], [0.27, -0.05], [0.12, -0.07], [0, -0.07]].map(q => new T.Vector2(...q)))).toNonIndexed().rotateX(Math.PI / 2), '#d5d8dc');
  const partes = [corpo, asa, asa].map(geo => { const o = new T.InstancedMesh(geo, mat, max); o.frustumCulled = false; g.add(o); return o; });
  const m = new T.Matrix4(), l = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), cor = new T.Color();
  g.userData.pousar = lista => {
    lista.forEach((a, i) => {
      m.compose(p.set(a.x, a.y, a.z), q.setFromEuler(e.set(a.bico * 0.75, a.h, 0, 'YXZ')), s.setScalar(a.s ?? 1));
      partes[0].setMatrixAt(i, m);
      for (const k of [0, 1]) partes[1 + k].setMatrixAt(i, l.compose(p.set(k ? -0.03 : 0.03, 0.15, 0.03), q.setFromEuler(e.set(0, 0, k ? -a.asa : a.asa)), s.set(a.asa ? k ? -1 : 1 : 0.001, 1, 1)).premultiply(m));
      cor.set(a.cor); for (const o of partes) o.setColorAt(i, cor);
    });
    for (const o of partes) { o.count = lista.length; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; }
  };
  return g;
}

export function criarBolas(max) {
  const g = new T.IcosahedronGeometry(0.11, 2), o = new T.InstancedMesh(pintar(g, t => t % 9 < 2 ? '#2b2e33' : '#f1eee6'), fosco, max);
  g.setAttribute('pele', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); o.frustumCulled = false; o.castShadow = true;
  return o;
}

// Sombra de contato: escurece o chão embaixo de cada um.
export const criarContatos = (max, piso) => manchasNoChao(max, piso, x => {
  const d = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, 'rgba(0,0,0,.6)'); d.addColorStop(0.55, 'rgba(0,0,0,.4)'); d.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = d; x.fillRect(0, 0, 64, 64);
});
// Luz do farol no chão: nasce estreita no para-choque, que fica em cima na textura, e se abre
export const criarFarois = (max, piso) => manchasNoChao(max, piso, x => {
  for (let j = 0; j < 64; j++) {
    const t = (j + 0.5) / 64, meia = 9 + 21 * t, d = x.createLinearGradient(32 - meia, 0, 32 + meia, 0), f = 0.6 * Math.min(1, t * 8) * (1 - t) ** 1.3;
    d.addColorStop(0, 'rgba(255,214,140,0)'); d.addColorStop(0.5, `rgba(255,214,140,${f})`); d.addColorStop(1, 'rgba(255,214,140,0)');
    x.fillStyle = d; x.fillRect(32 - meia, j, meia * 2, 1);
  }
}, { blending: T.AdditiveBlending, fog: false });
// Uma chamada de desenho para todas
function manchasNoChao(max, piso, desenhar, extra) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  desenhar(c.getContext('2d'));
  const o = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, ...extra }), max);
  o.frustumCulled = false; o.renderOrder = -28;
  const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), e = new T.Vector3(), r = new T.Euler();
  o.userData.pousar = lista => {
    lista.forEach(({ x, z, h, larg, comp, y }, i) => { const n = piso(x, z, y), [a, b] = inclinar(n.rampa, h); o.setMatrixAt(i, m.compose(p.set(x, n.y + 0.02, z), q.setFromEuler(r.set(a, h, b, 'YXZ')), e.set(larg, 1, comp))); });
    o.count = lista.length; o.instanceMatrix.needsUpdate = true;
  };
  return o;
}

export function criarBarraca() {
  const p = [peca('caixa', [2.4, 0.9, 0.9], [0, 0.5, 0], '#c97b3d'), peca('caixa', [2.6, 0.08, 1.1], [0, 0.98, 0], '#f3e3c2')];
  for (const x of [-1.2, 1.2]) for (const z of [-0.5, 0.5]) p.push(barra([x, 0, z], [x, 2.4, z], 0.035, '#f7f3ea'));
  for (let i = 0; i < 8; i++) p.push(peca('caixa', [0.36, 0.05, 1.9], [-1.26 + i * 0.36, 2.42, 0.1], i % 2 ? '#fffaf0' : '#e4572e', [10, 0, 0]));
  for (let i = 0; i < 6; i++) p.push(peca('esfera', [0.13, 0.1, 0.13], [-0.95 + i * 0.38, 1.1, 0.15], ['#ffc914', '#f2a65a', '#e4572e'][i % 3]));
  return malha(p, fosco);
}
