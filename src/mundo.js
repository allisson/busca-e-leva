// Monta a cidade em 3D a partir de mapa.json, marcos.json e dos lotes inventados.
import * as T from 'three';
import { texturaAberturas, texturaClarao, texturaDeRuas, texturaMarcas, texturaPlacas, texturaPlantas, texturaReparos, texturaTexto, texturasAcesas } from './texturas.js';
import { peca, barra, juntar, pintar, tubo } from './formas.js';
import { malha as malhaDe } from './personagens.js';
import { sortearEstilo, planejarAndar } from './fachadas.js';
import { deCarro, pistas } from './rotas.js';
import { sorteio } from './entrega.js';
import { distancia } from './relevo.js';
import { frenteDe, ligarServicos, partirNome, perfilDaLombada, placasDeEsquina } from './detalhes.js';
import { PASSEIO, RUA, AGUA, VERDE, SOLIDO, CALCADA, canteiros, criarVagas, dentro, TELHADOS, prediosDe, pisoDaBeira, muretaDaMargem } from './terreno.js';

const QUADRA = 200; // lado dos pedaços da cidade, montados quando a moto chega perto
const NEVOEIRO = 900, VISTA = 1900; // até onde as quadras são preparadas na abertura (além disso a névoa já é forte) e, uma por quadro, durante o jogo (até onde a câmera enxerga)
const MIUDOS = new Set(['detalhe', 'reparo']), MIUDO = 80; // lado dos pedaços de detalhe, que somem ao longe
const PAREDES = ['#ddd6c6', '#d2c09e', '#c3a58d', '#b1bfb5', '#a2b3ba', '#cfb4a8', '#cdcac0', '#bec3ac', '#c7a599', '#e4e1d9'];
const TORRES = ['#e0ded6', '#d5cfc1', '#bfc3c6', '#a28676', '#845650', '#858b8f', '#d5cab2'];
const LOJAS = ['Padaria Pão Quentinho', 'Armarinho Agulha', 'Sapataria Pé de Serra', 'Farmácia Sara Já', 'Livraria Cordel', 'Mercadinho Boa Feira', 'Brinquedos Pião', 'Sorvete da Serra', 'Barbearia Topete', 'Papelaria Lápis', 'Ótica Vê Bem', 'Flores do Agreste', 'Casa do Queijo', 'Bicicletaria Roda', 'Tecidos Chita', 'Discos & Sanfona'];
const LETREIROS = ['', 'Banco', 'Igreja', 'Estação', 'Farmácia', '', 'Escola', '']; // a posição escolhe a cor, em `texturaPlacas`
const LETREIRO_DE = { agencia: 1, igreja: 2, estacao: 3, farmacia: 4, escola: 6 }, SEM_VITRINE = new Set(['catolica', 'igreja', 'escola', 'estacao']);

// Junta milhares de faces em poucas malhas. Os vértices ficam em blocos reaproveitados: lixo de memória a cada quadra vira engasgo no celular.
const BLOCO = 1024, CAMPOS = 11, livres = []; // por vértice: posição, normal, uv e cor
// `base` é o nível do prédio; `chao`, a altitude em cada ponto. Com os dois, o prédio fica nivelado e o alicerce desce até o chão. Só com `chao`, a peça acompanha o morro.
class Malha {
  n = 0; blocos = []; base = 0; chao = null;
  tri(pts, n, uvs, cores) {
    const [a, b, c] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const frente = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] >= 0;
    this.vertice(a, n, uvs[0], cores[0]);
    if (frente) { this.vertice(b, n, uvs[1], cores[1]); this.vertice(c, n, uvs[2], cores[2]); }
    else { this.vertice(c, n, uvs[2], cores[2]); this.vertice(b, n, uvs[1], cores[1]); }
  }
  vertice(p, n, uv, c) {
    const k = this.n++ % BLOCO, i = k * CAMPOS;
    if (!k) this.blocos.push(livres.pop() ?? new Float32Array(BLOCO * CAMPOS));
    const d = this.blocos.at(-1);
    const { base, chao } = this;
    d[i] = p[0]; d[i + 1] = !chao ? p[1] : base === null ? p[1] + chao.em(p[0], p[2]) : p[1] ? p[1] + base : Math.min(base, chao.em(p[0], p[2])); d[i + 2] = p[2];
    if (chao && base === null && n === CIMA) { const [a, b] = chao.rampa(p[0], p[2]); n = [-a, 1, -b]; } // a luz mostra a ladeira
    d[i + 3] = n[0]; d[i + 4] = n[1]; d[i + 5] = n[2]; d[i + 6] = uv[0]; d[i + 7] = uv[1]; d[i + 8] = c[0]; d[i + 9] = c[1]; d[i + 10] = c[2];
  }
  quad(p, n, uv, c) { this.tri([p[0], p[1], p[2]], n, [uv[0], uv[1], uv[2]], [c[0], c[1], c[2]]); this.tri([p[0], p[2], p[3]], n, [uv[0], uv[2], uv[3]], [c[0], c[2], c[3]]); }
  geometria(comUv = true) {
    const g = new T.BufferGeometry(), n = this.n, pos = new Float32Array(n * 3), uv = comUv && new Float32Array(n * 2), nor = new Int8Array(n * 4), cor = new Uint16Array(n * 4).fill(65535); // compacto: o detalhe das fachadas soma mais de um milhão de vértices
    for (let i = 0; i < n; i++) {
      const d = this.blocos[Math.floor(i / BLOCO)], j = i % BLOCO * CAMPOS, l = Math.hypot(d[j + 3], d[j + 4], d[j + 5]) || 1;
      for (let k = 0; k < 3; k++) { pos[i * 3 + k] = d[j + k]; nor[i * 4 + k] = d[j + 3 + k] / l * 127; cor[i * 4 + k] = Math.min(1, d[j + 8 + k]) * 65535; }
      if (uv) { uv[i * 2] = d[j + 6]; uv[i * 2 + 1] = d[j + 7]; }
    }
    livres.push(...this.blocos); this.blocos = null;
    g.setAttribute('position', new T.BufferAttribute(pos, 3)).setAttribute('normal', new T.BufferAttribute(nor, 4, true)).setAttribute('color', new T.BufferAttribute(cor, 4, true));
    if (uv) g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.computeBoundingSphere();
    // Depois de ir para a placa de vídeo, a cópia na memória não serve mais: no celular ela faria falta
    for (const at of Object.values(g.attributes)) at.onUpload(function () { this.array = null; });
    return g;
  }
}
const _c = new T.Color();
const rgb = (hex, f = 1) => { _c.set(hex); return [_c.r * f, _c.g * f, _c.b * f]; };
const BRANCO = [1, 1, 1], CIMA = [0, 1, 0];

// Parte o triângulo pelo lado comprido até caber em `max` metros, para o chão acompanhar o morro. O vizinho parte o mesmo lado no mesmo ponto.
function repartirChao(a, b, c, max, por) {
  const d = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2, ab = d(a, b), bc = d(b, c), ca = d(c, a), maior = Math.max(ab, bc, ca), meio = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  if (maior <= max * max) return por(a, b, c);
  if (maior === ab) { const m = meio(a, b); repartirChao(a, m, c, max, por); repartirChao(m, b, c, max, por); }
  else if (maior === bc) { const m = meio(b, c); repartirChao(a, b, m, max, por); repartirChao(a, m, c, max, por); }
  else { const m = meio(c, a); repartirChao(a, b, m, max, por); repartirChao(m, b, c, max, por); }
}

// Cada vão tem um número inteiro no uv, que a textura repetida ignora. Dele sai se a luz está acesa, o que acontece em 42% deles.
function acenderJanelas(mat, mapa) {
  mat.emissiveMap = mapa; mat.emissive.set('#ffffff');
  const base = mat.onBeforeCompile; // a de `envelhecer`, que traz o ruído e o reflexo do vidro
  mat.onBeforeCompile = s => {
    base(s);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= step(al(floor(vEmissiveMapUv) + .5), .42);\nspecularStrength *= 1. - step(.05, totalEmissiveRadiance.r);'); // luz de dentro apaga o reflexo
  };
  mat.customProgramCacheKey = () => 'parede-acesa';
}
const numero = (x, z) => Math.floor(Math.abs(x * 7.3 + z * 13.7)) % 89;

// Manchas largas pela posição no mundo, para a textura repetida não formar xadrez.
function gastar(mat, forca) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vMundo;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vMundo;\n${RUIDO}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= 1. + ${forca.toFixed(2)} * (ruido(vMundo.xz * .11) + ruido(vMundo.xz * .37) - 1.);`);
  };
  return mat;
}

// Parede: escorrido de chuva e manchas largas. Com `vidro`, só o vidro reflete, e mais quando visto de lado.
function envelhecer(mat, vidro) {
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vMundo;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vMundo;\n${RUIDO}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ao_longo = vMundo.x + vMundo.z, escorrido = ruido(vec2(ao_longo * 2.6, vMundo.y * .22)) * ruido(vec2(ao_longo * .45, vMundo.y * .3 + 7.));
        diffuseColor.rgb *= 1. - .42 * escorrido - .16 * ruido(vec2(ao_longo * .35, vMundo.y * .5));${vidro ? `
        float vidro = smoothstep(.28, .4, (sampledDiffuseColor.b - sampledDiffuseColor.r) / (sampledDiffuseColor.b + .02));
        diffuseColor.rgb = mix(diffuseColor.rgb, sampledDiffuseColor.rgb * .8, vidro);` : ''}`);
    if (vidro) s.fragmentShader = s.fragmentShader.replace('#include <specularmap_fragment>', 'float specularStrength = vidro * (.45 + .55 * pow(1. - abs(dot(normalize(cameraPosition - vMundo), normalize(cross(dFdx(vMundo), dFdy(vMundo))))), 2.));');
  };
  mat.customProgramCacheKey = () => vidro ? 'parede-vidro' : 'parede';
}

// Chão aberto: o que o satélite e o mapa dizem de cada quadrado, com a divisa desmanchada para não virar escadinha.
// Na praia, do que o satélite vê só o mato aparece por cima da areia, no verde fechado da mata
const AREIA = -54.5, soMato = ({ lado, linhas }) => ({ lado, linhas: linhas.map(l => l.map(v => v === '1' || v === '2' ? '2' : '0')) });
function misturarChao(mat, { lado, linhas }, grama) {
  const n = linhas.length, d = new Uint8Array(n * n * 4), base = mat.onBeforeCompile;
  linhas.forEach((l, j) => l.forEach((v, i) => { if (v !== '0') d[(j * n + i) * 4 + Number(v) - 1] = 255; }));
  const t = new T.DataTexture(d, n, n);
  t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true;
  mat.onBeforeCompile = s => {
    base(s);
    Object.assign(s.uniforms, { chao: { value: t }, grama: { value: grama }, meia: { value: n * lado / 2 } });
    s.fragmentShader = `uniform sampler2D chao, grama; uniform float meia;\n${s.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 g = texture2D(grama, vMundo.xz / 7.).rgb, luz = diffuseColor.rgb;
      vec4 q = texture2D(chao, vMundo.xz / meia * .5 + .5) * step(max(abs(vMundo.x), abs(vMundo.z)), meia);
      q = smoothstep(.3, .6, q + (ruido(vMundo.xz * .23) + ruido(vMundo.xz * .9) - 1.) * .35 * step(.02, q));
      diffuseColor.rgb = mix(luz, vec3(.3, .285, .26) * (.7 + .5 * dot(luz, vec3(1.))), q.b);
      diffuseColor.rgb = mix(diffuseColor.rgb, luz * vec3(1.12, .97, .84), q.a);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(g * vec3(1.15, .95, .75), luz * vec3(.95, .95, .7), .25 + .5 * ruido(vMundo.xz * .16)), q.r);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(g * vec3(.7, .7, .55), luz * .7, .3), q.g);`);
  };
  mat.customProgramCacheKey = () => 'chao';
  return mat;
}

export function criarMundo(cena, { paradas, corDoSinal, render, tex, reflexo, mapa, marcos, casas, terreno, raio, projetar, malha, sorte, toque, noite, estacionar, cenasDe, detalhes, lombadas }) {
  const mats = {}, perto = toque ? 95 : 150, { relevo } = terreno;
  for (const [k, map] of Object.entries(tex)) mats[k] = new T.MeshLambertMaterial({ map, vertexColors: true });
  for (const [k, b] of [['telha', 4], ['casaAndar', 2], ['apto', 2]]) { mats[k].bumpMap = tex[k]; mats[k].bumpScale = b; }
  mats.abertura = new T.MeshLambertMaterial({ map: texturaAberturas(), vertexColors: true });
  mats.detalhe = new T.MeshLambertMaterial({ vertexColors: true });
  // A janela espelha o céu, e a parede ganha escorrido e encardido. O vidro é o que a textura tem de azulado.
  for (const k of ['abertura', 'casaAndar', 'apto']) { Object.assign(mats[k], { envMap: reflexo, combine: T.MixOperation, reflectivity: 0.55 }); envelhecer(mats[k], true); }
  envelhecer(mats.liso, false);
  if (noite) for (const [k, luz] of Object.entries({ ...texturasAcesas(), abertura: texturaAberturas(true) })) acenderJanelas(mats[k], luz);
  mats.placa = new T.MeshLambertMaterial({ map: texturaPlacas(LOJAS), vertexColors: true });
  mats.letreiro = new T.MeshLambertMaterial({ map: texturaPlacas(LETREIROS), vertexColors: true });
  mats.tinta = new T.MeshLambertMaterial({ vertexColors: true });
  mats.reparo = new T.MeshLambertMaterial({ map: texturaReparos(), vertexColors: true, transparent: true, depthWrite: false });
  // Cada quadra junta as suas faces por material. O detalhe miúdo fica em pedaços menores, que somem ao longe.
  const juntador = () => {
    const partes = new Map(), parte = (mat, x, z) => {
      const k = MIUDOS.has(mat) ? `${mat}|${Math.floor(x / MIUDO)}|${Math.floor(z / MIUDO)}` : mat;
      if (!partes.has(k)) partes.set(k, new Malha());
      return Object.assign(partes.get(k), { base: parte.base, chao: relevo });
    };
    Object.assign(parte, { base: null, relevo, terreno, pes: [], entulho: [] }); // `pes`: onde nasce mato rente à parede
    return { partes, parte };
  };

  // ---- Chão: camadas pintadas em ordem, sem disputar profundidade ----
  const matsChao = new Map(), fundo = new T.MeshBasicMaterial({ colorWrite: false }), RUAS = -48;
  const chaoNovo = () => {
  const chao = new Map();
  const camada = (ordem, mat, escala, tom = '#ffffff', max = 12) => {
    const m = Object.assign(new Malha(), { base: null, chao: relevo }), c = rgb(tom);
    chao.set(ordem, { m, mat });
    const tri = (p, q, r) => repartirChao(p, q, r, max, (a, b, d) => m.tri([a, b, d].map(p => [p[0], 0, p[1]]), CIMA, [a, b, d].map(p => [p[0] / escala, p[1] / escala]), [c, c, c]));
    return {
      m, tri,
      quad: (a, b, d, e) => { tri(a, b, d); tri(a, d, e); },
      poligono: p => { const v = pares(p); for (const [i, j, k] of T.ShapeUtils.triangulateShape(v.map(q => new T.Vector2(...q)), [])) tri(v[i], v[j], v[k]); },
      fita(p, meia) {
        const v = pares(p);
        v.forEach(([x, z], i) => {
          for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, b = a + Math.PI / 6; tri([x, z], [x + Math.cos(a) * meia, z + Math.sin(a) * meia], [x + Math.cos(b) * meia, z + Math.sin(b) * meia]); }
          if (!i) return;
          const [ax, az] = v[i - 1], l = Math.hypot(x - ax, z - az) || 1, nx = -(z - az) / l * meia, nz = (x - ax) / l * meia;
          this.quad([ax + nx, az + nz], [x + nx, z + nz], [x - nx, z - nz], [ax - nx, az - nz]);
        });
      },
      // Tira de cada lado da rua, entre `de` e `ate` do eixo, com a textura correndo ao longo dela
      borda(p, de, ate) {
        pares(p).forEach(([x, z], i, v) => {
          if (!i) return;
          const [ax, az] = v[i - 1], l = Math.hypot(x - ax, z - az), A = quina(v, i - 1), B = quina(v, i);
          const n = Math.ceil(l / max), em = (t, o) => [ax + (x - ax) * t + (A[0] + (B[0] - A[0]) * t) * o, 0, az + (z - az) * t + (A[1] + (B[1] - A[1]) * t) * o];
          for (const s of [1, -1]) for (let k = 0; k < n; k++) { const [t, q] = [k / n, (k + 1) / n], [u, w] = [t * l / escala, q * l / escala]; m.quad([em(t, de * s), em(q, de * s), em(q, ate * s), em(t, ate * s)], CIMA, [[u, 0], [w, 0], [w, 1], [u, 1]], [c, c, c, c]); }
        });
      },
    };
  };
  const pousarEm = function* (grupo) {
    for (const [ordem, { m, mat }] of chao) {
      if (!m.n) continue;
      if (!matsChao.has(ordem)) { const n = gastar(mats[mat].clone(), ordem > -42 ? 0.25 : 0.34); n.depthWrite = false; if (ordem === -60) misturarChao(n, terreno.chao, tex.grama); if (ordem === AREIA) misturarChao(n, soMato(terreno.chao), tex.grama); matsChao.set(ordem, n); }
      const o = new T.Mesh(m.geometria(), matsChao.get(ordem));
      o.renderOrder = ordem; o.receiveShadow = true;
      grupo.add(o);
      // Depois da rua pintada, a cópia invisível dela, bem rente: esconde as rodas de quem já passou da crista e o pé da mureta, que desce abaixo do chão
      if (ordem === RUAS) { const f = new T.Mesh(o.geometry, fundo); f.position.y = -0.1; f.renderOrder = -38; grupo.add(f); }
      yield;
    }
  };
  return { camada, pousarEm };
  };
  const fixo = chaoNovo(), G = raio + 1400;
  // O chão pintado não guarda profundidade. Quem esconde o que está atrás do morro é esta cópia invisível dele, um pouco mais baixa.
  // Entre dois pontos dela a reta corta o vale por cima da rua: ali ela desce também essa diferença.
  const N = 200, L = 2 * G / N, meios = Array.from({ length: 2 * N + 3 }, (_, i) => Array.from({ length: 2 * N + 3 }, (_, j) => relevo.em((i - 1) * L / 2 - G, (j - 1) * L / 2 - G)));
  const fundoEm = (i, j) => {
    const h = (a, b) => meios[2 * i + 1 + a]?.[2 * j + 1 + b], aqui = h(0, 0); let sobra = 0;
    for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) for (const k of [1, -1]) sobra = Math.max(sobra, (aqui + (h(2 * a * k, 2 * b * k) ?? aqui)) / 2 - (h(a * k, b * k) ?? aqui));
    return [i * L - G, aqui - 0.35 - 1.5 * sobra, j * L - G];
  };
  // Malha regular de `n` × `n` quadrados, com os pontos divididos entre os vizinhos: triângulo por triângulo, custava meio segundo da abertura no celular
  const grade = (n, ponto, atributos = {}) => {
    const g = new T.BufferGeometry(), pos = new Float32Array((n + 1) ** 2 * 3), faces = new Uint16Array(n * n * 6);
    for (let i = 0, k = 0, f = 0; i <= n; i++) for (let j = 0; j <= n; j++, k++) {
      pos.set(ponto(i, j, k), k * 3);
      if (i < n && j < n) { faces.set([k, k + n + 2, k + n + 1, k, k + 1, k + n + 2], f); f += 6; }
    }
    g.setIndex(new T.BufferAttribute(faces, 1)).setAttribute('position', new T.BufferAttribute(pos, 3));
    for (const [k, at] of Object.entries(atributos)) g.setAttribute(k, at);
    g.computeBoundingSphere();
    for (const at of [g.index, ...Object.values(g.attributes)]) at.onUpload(function () { this.array = null; });
    return g;
  };
  const pontos = (N + 1) ** 2, nor = new Int8Array(pontos * 4), uv = new Float32Array(pontos * 2);
  const doPiso = grade(N, (i, j, k) => {
    const x = i * L - G, z = j * L - G, [a, b] = relevo.rampa(x, z), l = Math.hypot(a, 1, b); // a luz mostra a ladeira
    nor.set([-a / l * 127, 127 / l, -b / l * 127], k * 4); uv.set([x / 9, z / 9], k * 2);
    return [x, meios[2 * i + 1][2 * j + 1], z];
  }, { normal: new T.BufferAttribute(nor, 4, true), uv: new T.BufferAttribute(uv, 2), color: new T.BufferAttribute(new Uint16Array(pontos * 4).fill(65535), 4, true) });
  Object.assign(fixo.camada(-60, 'piso', 9).m, { n: pontos, geometria: () => doPiso });
  for (let i = 0; i < N; i += 25) for (let j = 0; j < N; j += 25) { const o = new T.Mesh(grade(25, (a, b) => fundoEm(i + a, j + b)), fundo); o.renderOrder = -61; cena.add(o); }
  const grama = fixo.camada(-55, 'grama', 7, '#ffffff', 24), quadraDeEsporte = fixo.camada(-54, 'tinta', 1, '#c98a52'), areia = fixo.camada(AREIA, 'tinta', 1, '#d9c08c', 24);
  for (const v of mapa.verde) if (v.t !== 'mato') ({ quadra: quadraDeEsporte, areia }[v.t] ?? grama).poligono(v.p);
  const patio = fixo.camada(-52, 'asfalto', 11), risco = fixo.camada(-51, 'tinta', 1, '#dcdad0'), noPatio = [];
  for (const { t, p } of mapa.patios ?? []) if (t === 'vagas') patio.poligono(p);
  for (const v of criarVagas(mapa, terreno)) {
    v.q = (d, a) => [v.x + Math.cos(v.h) * d + Math.sin(v.h) * a, v.z - Math.sin(v.h) * d + Math.cos(v.h) * a];
    for (const d of [-v.l / 2, v.l / 2]) risco.quad(v.q(d - 0.05, -v.c / 2), v.q(d + 0.05, -v.c / 2), v.q(d + 0.05, v.c / 2), v.q(d - 0.05, v.c / 2));
    if (sorte() < 0.2) noPatio.push(v);
  }
  const lastro = fixo.camada(-49.2, 'piso', 9, '#b9aea2'); // por baixo da rua, na passagem de nível
  for (const { p } of mapa.trilhos ?? []) lastro.fita(p, 1.5);
  const orla = fixo.camada(-53, 'calcada', 5, '#f1d9c4');
  for (const a of mapa.agua) orla.fita([...a, a[0], a[1]], 7);
  const daBeira = fixo.camada(-52.8, 'bloco', 3);
  for (const q of pisoDaBeira(mapa)) daBeira.quad(...q);
  // Beira do mar: areia molhada e, por cima da água, a espuma. O fecho do polígono, na borda do mundo, também leva, mas fica na névoa.
  const molhada = fixo.camada(-52.5, 'tinta', 1, '#b39868', 24), espuma = fixo.camada(-49.5, 'tinta', 1, '#f4f7f4', 24);
  for (const a of mapa.mar ?? []) { molhada.fita(a, 6); espuma.fita(a, 0.9); }
  for (const _ of fixo.pousarEm(cena));
  const matMarcas = new T.MeshLambertMaterial({ map: texturaMarcas(), vertexColors: true, transparent: true, depthWrite: false });
  const calcar = function* ({ camada }, ruas) {
    const calcada = camada(RUAS, 'calcada', 4), tatil = camada(-47.5, 'tatil', 0.4), meioFio = camada(-47, 'tinta', 1, '#aaa598'), pedra = camada(-46.5, 'meioFio', 2), trilha = camada(-46, 'calcada', 4, '#f0dcc8'), sarjeta = camada(-45.5, 'tinta', 1, '#7f7c75'), asfalto = camada(-45, 'asfalto', 11);
    // O asfalto vem por cima: no cruzamento, a avenida passa inteira e o calçamento para na boca da rua
    const pisos = { terra: camada(-45.3, 'piso', 9, '#f5d3b0'), pedra: camada(-45.2, 'pedra', 4), bloco: camada(-45.1, 'bloco', 3) }, passeios = { terra: camada(-45.9, 'piso', 9, '#f5d3b0'), pedra: camada(-45.8, 'pedra', 4), bloco: camada(-45.7, 'bloco', 3) };
    const ciclovia = camada(-45.6, 'tinta', 1, '#a5564b'), tracejado = camada(-45.55, 'tinta', 1, '#d9a93a'), calcadao = camada(-45.68, 'calcada', 4, '#d5d1c8'), listra = camada(-45.66, 'calcada', 4, '#8b8782');
    const ao = (c, x, z, ux, uz, s, t) => c.quad([x - ux * s - uz * t, z - uz * s + ux * t], [x + ux * s - uz * t, z + uz * s + ux * t], [x + ux * s + uz * t, z + uz * s - ux * t], [x - ux * s + uz * t, z - uz * s - ux * t]);
    for (const r of ruas) {
      yield;
      if (r.c === 'cycleway') { ciclovia.fita(r.p, r.l / 2); if (mapa.mar) for (const { x, z, ux, uz } of andar(r, 4)) ao(tracejado, x, z, ux, uz, 0.8, 0.06); continue; }
      if (r.s === 'bloco' && !deCarro(r) && terreno.naPraia(...r.p.slice(0, 2))) { // calçadão da praia, listrado
        calcadao.fita(r.p, CALCADAO / 2);
        for (const { x, z, ux, uz } of andar(r, 1.8)) ao(listra, x, z, ux, uz, 0.45, CALCADAO / 2);
        continue;
      }
      if (!deCarro(r)) { (passeios[r.s] ?? trilha).fita(r.p, r.l / 2); continue; }
      if (r.e) { asfalto.fita(r.p, r.l / 2); continue; } // corredor de estacionamento: só asfalto
      calcada.fita(r.p, r.l / 2 + PASSEIO);
      if (r.s === 'terra') { pisos.terra.fita(r.p, r.l / 2); continue; } // rua de terra não tem meio-fio nem sarjeta
      meioFio.fita(r.p, r.l / 2 + 0.3); pedra.borda(r.p, r.l / 2, r.l / 2 + 0.3); sarjeta.fita(r.p, r.l / 2); (pisos[r.s] ?? asfalto).fita(r.p, r.l / 2 - 0.32);
      if (AVENIDA.has(r.c)) tatil.borda(r.p, r.l / 2 + 0.95, r.l / 2 + 1.35);
    }
  };

  // ---- Água ----
  const tempo = { value: 0 };
  const aguaDe = (...fundo) => new T.ShaderMaterial({
    depthWrite: false,
    uniforms: { tempo, fundo: { value: new T.Color(...fundo).multiplyScalar(noite ? 0.2 : 1) }, sol: { value: SOL }, brilho: { value: new T.Color(...noite ? [0.12, 0.14, 0.18] : [1.6, 1.44, 1.12]) }, nevoa: { value: new T.Color(LUZ[noite ? 'noite' : 'dia'].nevoa) }, reflexo: { value: reflexo } },
    vertexShader: 'varying vec3 p; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 p; uniform float tempo; uniform vec3 sol, nevoa, fundo, brilho; uniform samplerCube reflexo; ${RUIDO}
      void main(){ vec3 d=p-cameraPosition; float L=length(d); d/=L; float f=1./(1.+L*.012);
        vec2 q=p.xz*.55; float e=.12;
        #define H(v) (ruido((v)+tempo*vec2(.35,.22))+.5*ruido((v)*2.3-tempo*vec2(.5,.3)))
        float h=H(q); vec3 n=normalize(vec3((h-H(q+vec2(e,0.)))*f*.9,e*2.2,(h-H(q+vec2(0.,e)))*f*.9));
        vec3 r=reflect(d,n); r.y=abs(r.y);
        float fr=.08+.92*pow(1.-max(dot(-d,n),0.),4.);
        // Olha um pouco acima do casario, que na água viraria manchas
        vec3 ceu=min(textureCube(reflexo,r+vec3(0.,.12,0.)).rgb,vec3(.8));
        vec3 c=mix(fundo+.03*h,ceu,fr*.85);
        c+=brilho*pow(max(dot(r,sol),0.),220.);
        gl_FragColor=vec4(mix(c,nevoa,smoothstep(350.,1300.,L)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const agua = aguaDe(0.02, 0.16, 0.18), mar = aguaDe(0.03, 0.3, 0.3);
  const muretas = juntador(), aguas = [...mapa.agua, ...mapa.canais ?? [], ...mapa.mar ?? []], beira = chaoNovo(), ateMureta = beira.camada(-49, 'calcada', 5, '#f1d9c4');
  for (const a of aguas) {
    const m = Object.assign(new Malha(), { base: null, chao: relevo }), v = pares(a);
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(v.map(q => new T.Vector2(...q)), [])) repartirChao(v[i], v[j], v[k], 30, (...p) => m.tri(p.map(q => [q[0], 0, q[1]]), CIMA, NADA, [BRANCO, BRANCO, BRANCO]));
    const o = new T.Mesh(m.geometria(false), mapa.mar?.includes(a) ? mar : agua);
    o.renderOrder = -50; cena.add(o);
    if (!mapa.mar?.includes(a)) for (const { linha, margem, fechada } of muretaDaMargem(v, terreno, aguas.filter(o => o !== a))) {
      murete(muretas.parte('tinta', ...linha[0]), linha, fechada, 0.5, 0.17);
      // Entre a margem e a mureta afastada dela, piso: ali apareceria água do lado de dentro
      for (let i = fechada ? 0 : 1; i < linha.length; i++) { const k = (i || linha.length) - 1; ateMureta.quad(margem[k], margem[i], linha[i], linha[k]); }
    }
  }
  for (const _ of beira.pousarEm(cena));
  for (const [k, m] of muretas.partes) { const o = new T.Mesh(m.geometria(), mats[k]); o.castShadow = o.receiveShadow = true; cena.add(o); }

  // ---- Marcos feitos à mão ----
  const lugares = marcos.map(m => {
    const [x, z] = projetar(m.em), g = new T.Group();
    g.add(malhaDe(m.pecas.map(p => peca(p.forma, p.tam, p.pos, p.brilho ? [p.cor, ...p.brilho] : p.cor, p.giro))));
    for (const t of m.textos ?? []) {
      const l = new T.Mesh(new T.PlaneGeometry(...t.tam), new T.MeshLambertMaterial({ map: texturaTexto(t.texto, 1024, Math.round(1024 * t.tam[1] / t.tam[0]), t.cor), transparent: true, side: T.DoubleSide }));
      l.position.set(...t.pos); l.rotation.set(...(t.giro ?? [0, 0, 0]).map(T.MathUtils.degToRad)); g.add(l);
    }
    g.position.set(x, relevo.em(x, z), z); g.rotation.y = T.MathUtils.degToRad(m.giro ?? 0);
    cena.add(g);
    if (Array.isArray(m.solido)) for (const c of m.solido) terreno.poligono(c.map((v, i) => v + (i % 2 ? z : x)), SOLIDO);
    else if (m.solido) { const r = m.solido, c = []; for (let i = 0; i < 12; i++) c.push(x + Math.cos(i * Math.PI / 6) * r, z + Math.sin(i * Math.PI / 6) * r); terreno.poligono(c, SOLIDO); }
    return { nome: m.nome, x, z, perto: m.perto ?? 38, objeto: g };
  });

  // ---- Quadras: só as de perto têm detalhe, montadas aos poucos enquanto se anda; as de longe são blocos simples ----
  const escondidos = new Set(marcos.flatMap(m => m.substitui ?? [])), quadras = new Map();
  const quadra = (x, z) => {
    const i = Math.floor(x / QUADRA), j = Math.floor(z / QUADRA), k = `${i},${j}`;
    if (!quadras.has(k)) quadras.set(k, { i, j, x: (i + 0.5) * QUADRA, z: (j + 0.5) * QUADRA, ruas: [], predios: [], casas: [], muros: [], canteiros: [], arvores: [], faixas: [], vagas: [], paradas: [], moveis: [], lombadas: [], trilhos: [] });
    return quadras.get(k);
  };
  const trechos = mapa.ruas.flatMap((r, i) => terreno.viadutos.altas.has(r) ? [] : repartir({ ...r, lado: i % 2 ? 1 : -1 }));
  erguer(cena, terreno, mats, mapa.ruas);
  for (const r of trechos) { const v = pares(r.p), [x, z] = v[v.length >> 1]; r.quadra = quadra(x, z); r.quadra.ruas.push(r); }
  const trechosDeCarro = trechos.filter(deCarro).map(r => { const v = pares(r.p), xs = v.map(q => q[0]), zs = v.map(q => q[1]); return { r, x0: Math.min(...xs) - 6, x1: Math.max(...xs) + 6, z0: Math.min(...zs) - 6, z1: Math.max(...zs) + 6 }; });
  for (const [x, z] of pares(mapa.faixas)) { // a faixa vai com o trecho de rua que ela atravessa
    let melhor, d = 6;
    for (const { r, x0, x1, z0, z1 } of trechosDeCarro) if (x > x0 && x < x1 && z > z0 && z < z1) for (let i = 2; i < r.p.length; i += 2) { const [ax, az, bx, bz] = r.p.slice(i - 2, i + 2), dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), k = Math.hypot(ax + dx * t - x, az + dz * t - z); if (k < d) { d = k; melhor = r; } }
    melhor?.quadra.faixas.push(x, z);
  }
  // Construção pequena na areia é quiosque
  const naAreia = ({ p }) => terreno.naPraia(p[0], p[1]) && Math.abs(T.ShapeUtils.area(pares(p).map(q => new T.Vector2(...q)))) < 260, quiosqueDe = ({ p }) => ({ p, h: 2.7, quiosque: true, cor: '#c9b08a', topo: '#a8794e' });
  const predios = prediosDe(mapa).filter(p => !escondidos.has(p.id)), servicos = ligarServicos(mapa.servicos, [...predios, ...casas]);
  for (const p of predios) quadra(p.p[0], p.p[1]).predios.push(naAreia(p) ? quiosqueDe(p) : { ...p, servico: servicos.get(p) });
  for (const c of casas) if (naAreia(c)) quadra(...c.porta).predios.push(quiosqueDe(c)); else { const servico = servicos.get(c); quadra(...c.porta).casas.push(servico ? { ...c, servico, loja: !SEM_VITRINE.has(servico) } : c); }
  const pintadas = paradas.filter(p => PINTADAS.has(p.tipo));
  for (const p of pintadas) quadra(p.x, p.z).paradas.push(p);
  const acender = criarLuzes(cena, pintadas, corDoSinal, terreno);
  pares(mapa.arvores).forEach(([x, z], i) => quadra(x, z).arvores.push([x, z, mapa.especies?.[i] ?? '0']));
  for (const c of canteiros(mapa, terreno)) quadra(...c[0]).canteiros.push(c);
  const escolas = (mapa.servicos ?? []).flatMap(s => s.t === 'escola' && s.a ? [s.a] : []);
  for (const { t, h, p } of mapa.muros ?? []) for (const [a, b] of pedacos(pares(p), 12)) { const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; quadra(x, z).muros.push({ t, h, a, b, escola: escolas.some(e => distancia(e, x, z, true) < 2.5) }); }
  for (const m of detalhes.moveis) quadra(m.x, m.z).moveis.push(m);
  for (const l of lombadas) quadra(l.x, l.z).lombadas.push(l);
  for (const { t, p } of mapa.trilhos ?? []) for (const [a, b] of pedacos(pares(p), 12)) quadra((a[0] + b[0]) / 2, (a[1] + b[1]) / 2).trilhos.push({ t, a, b });
  const matLonge = new T.MeshLambertMaterial({ vertexColors: true }), matRuaLonge = matLonge.clone();
  matRuaLonge.depthWrite = false;
  for (const v of noPatio) { terreno.poligono([v.q(0.8, -2), v.q(0.8, 2), v.q(-0.8, 2), v.q(-0.8, -2)].flat(), SOLIDO); quadra(v.x, v.z).vagas.push(v); }
  const nosDe = new Map();
  for (const n of malha) { const k = `${Math.floor(n.x / QUADRA)},${Math.floor(n.z / QUADRA)}`; if (nosDe.has(k)) nosDe.get(k).push(n); else nosDe.set(k, [n]); }
  const preparar = q => {
    q.nos = [];
    for (let i = q.i - 1; i <= q.i + 1; i++) for (let j = q.j - 1; j <= q.j + 1; j++) for (const n of nosDe.get(`${i},${j}`) ?? []) if (Math.abs(n.x - q.x) < QUADRA * 1.1 && Math.abs(n.z - q.z) < QUADRA * 1.1) q.nos.push(n);
    q.cruzes = q.nos.filter(n => n.viz.length > 2);
    q.sorte = () => sorteio((q.i + 500) * 1000 + q.j + 500);
    q.vagas.push(...vagas(q, malha, terreno, q.sorte()));
    q.longe = deLonge(q, matLonge, matRuaLonge, relevo); cena.add(q.longe);
  };
  const plantas = { modelos: modelosDeArvore(sorte), folhas: FOLHAS(), rasteiras: FOLHAS(false), quadras: mapa.verde.filter(v => v.t === 'quadra'), agua: [...mapa.agua, ...mapa.verde.filter(v => v.t === 'areia').map(v => v.p)].flatMap(a => pares(a)) }, moveis = modelosDeMoveis(noite);
  erguerTorres(cena, detalhes, moveis, relevo);
  function* montar(q) {
    const g = new T.Group(), s = q.sorte(), somem = [], { partes, parte } = juntador(), chao = chaoNovo(), telhados = [];
    q.cenas ??= cenasDe(q, QUADRA); yield;
    yield* calcar(chao, q.ruas); yield;
    const canteiro = chao.camada(-47.2, 'grama', 7); // por cima da calçada e por baixo do meio-fio
    for (const c of q.canteiros) canteiro.quad(...c);
    pintarFaixas(chao.camada(-40, 'tinta', 1, '#dcdad0'), chao.camada(-41, 'tinta', 1, '#d9a93a'), q, q.cruzes); yield;
    yield* chao.pousarEm(g);
    const marcas = marcarChao(q, q.cruzes, s, relevo);
    if (marcas.n) { const o = new T.Mesh(marcas.geometria(), matMarcas); o.renderOrder = -39; o.receiveShadow = true; g.add(o); }
    yield;
    for (const p of q.predios) { parte.base = nivelDe(p, relevo); if (p.quiosque) quiosque(parte, p, s); else yield* predio(parte, p, s, terreno); yield; }
    let vizinho;
    for (const c of q.casas) { parte.base = nivelDe(c, relevo); vizinho = casa(parte, c, s, vizinho, telhados); yield; }
    parte.base = null;
    for (const m of q.muros) (m.t === 'muro' ? muro : gradil)(parte, m);
    for (const l of q.lombadas) lombada(parte, l);
    for (const t of q.trilhos) trilho(parte, t, terreno);
    for (const r of q.ruas) if (r.c === 'steps') escada(parte, r, relevo);
    parte.base = null;
    const esquinas = placasDeEsquina(q.cruzes.filter(n => Math.floor(n.x / QUADRA) === q.i && Math.floor(n.z / QUADRA) === q.j), malha, terreno);
    if (esquinas.length) g.add(placasDeRua(esquinas, relevo));
    yield;
    for (const [k, m] of partes) {
      const [mat, i, j] = k.split('|'), o = new T.Mesh(m.geometria(mat !== 'detalhe'), mats[mat]);
      o.receiveShadow = true; o.castShadow = mat !== 'reparo';
      if (MIUDOS.has(mat)) somem.push({ o, x: (+i + 0.5) * MIUDO, z: (+j + 0.5) * MIUDO, ate: perto });
      g.add(o);
      yield;
    }
    plantar(g, q, plantas, terreno, s, lugares, somem, perto, parte.pes); yield;
    mobiliar({ cena: g, mapa: q, esquinas, moveis, plantas, entulho: parte.entulho, terreno, malha: q.cruzes, sorte: s, telhados, somem, perto }); yield;
    for (const v of q.vagas) { g.add(estacionar(v)); yield; }
    q.somem = somem; q.grupo = g; q.longe.visible = false; cena.add(g);
  }
  const alcance = toque ? 260 : 360;
  let obra = null, aberta = false;
  // Usa até `folga` milissegundos do quadro para adiantar a quadra mais próxima que ainda falta
  function construir(eu, folga) {
    const fim = performance.now() + folga, d = q => Math.max(Math.abs(q.x - eu.x), Math.abs(q.z - eu.z));
    for (const q of quadras.values()) if (q.grupo && d(q) > alcance + 90) { cena.remove(q.grupo); q.grupo.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !o.geometry.deFora) o.geometry.dispose(); if (o.userData.sua) { o.material.map.dispose(); o.material.dispose(); } }); q.grupo = q.somem = null; q.longe.visible = true; }
    if (!aberta) { for (const q of quadras.values()) if (d(q) < NEVOEIRO) preparar(q); aberta = true; } else {
      let q = null;
      for (const c of quadras.values()) if (!c.longe && d(c) < VISTA && (!q || d(c) < d(q))) q = c;
      if (q) preparar(q);
    }
    while (performance.now() < fim) {
      if (!obra) {
        let q = null;
        for (const c of quadras.values()) if (c.longe && !c.grupo && d(c) < alcance && (!q || d(c) < d(q))) q = c;
        if (!q) return false;
        obra = montar(q);
      }
      if (obra.next().done) obra = null;
    }
    return true;
  }
  horizonte(cena, raio, mats, sorte, relevo, [...mapa.mar ?? [], ...mapa.verde.filter(v => v.t === 'areia').map(v => v.p)]);
  cena.add(criarCeu(noite));
  return { lugares, ceu: new T.PMREMGenerator(render).fromCubemap(reflexo).texture, quadras, construir, animar: (t, eu) => {
    tempo.value = t; acender(t);
    for (const q of quadras.values()) if (q.grupo) for (const { o, x, z, ate } of q.somem) o.visible = Math.hypot(x - eu.x, z - eu.z) < ate;
  } };
}

// Reparte a rua em trechos de 180 m, para cada quadra cuidar do seu. Os postes ficam a cada 30 m, então a conta continua no trecho seguinte.
const TRECHO = 180, CALCADAO = 5; // o mapa traz o calçadão só como linha; a largura veio das fotos
function repartir(r) {
  const v = pares(r.p), l = [];
  let atual = [v[0]], falta = TRECHO;
  for (let i = 1; i < v.length; i++) {
    let a = atual.at(-1);
    for (let d; (d = Math.hypot(v[i][0] - a[0], v[i][1] - a[1])) > falta;) { a = [a[0] + (v[i][0] - a[0]) * falta / d, a[1] + (v[i][1] - a[1]) * falta / d]; atual.push(a); l.push(atual); atual = [a]; falta = TRECHO; }
    falta -= Math.hypot(v[i][0] - a[0], v[i][1] - a[1]); atual.push(v[i]);
  }
  if (atual.length > 1) l.push(atual);
  return l.map((p, i) => ({ ...r, p: p.flat(), fio: l[i + 1] ? [...p, ...l[i + 1].slice(1)].flat() : p.flat(), comp: i < l.length - 1 ? TRECHO : Infinity }));
}

// Nível do prédio: o ponto mais alto do chão em volta dele, para a porta não ficar enterrada. A casa fica no nível da própria porta, ou do meio do lote quando ele é mais alto.
function nivelDe({ p, porta }, relevo) {
  const v = pares(p), h = v.map(q => relevo.em(...q));
  return porta ? Math.max(relevo.em(...porta), h.reduce((a, b) => a + b, 0) / h.length) : Math.max(...h);
}

// A quadra vista de longe: caixas com telhado de cor chapada e faixas de asfalto.
function deLonge(q, mat, matRua, relevo) {
  const m = Object.assign(new Malha(), { chao: relevo }), chao = Object.assign(new Malha(), { base: null, chao: relevo }), g = new T.Group(), s = q.sorte(), cinza = rgb('#4b4b4e'), PISOS = { pedra: rgb('#77726a'), bloco: rgb('#8d857b'), terra: rgb('#a08a6c') }, passeio = rgb('#a9a498');
  for (const { p, h, b = 0, loja, porta, cor, topo: telha } of [...q.predios, ...q.casas]) {
    m.base = nivelDe({ p, porta }, relevo);
    const v = orientar(pares(p)), alto = h ?? 3.6, c = rgb(cor ?? PAREDES[Math.floor(s() * PAREDES.length)]), topo = rgb(telha ?? (porta && !loja && s() < 0.6 ? '#a5512f' : '#b5aea2'));
    v.forEach((a, i) => { const e = v[(i + 1) % v.length], l = Math.hypot(e[0] - a[0], e[1] - a[1]); if (l > 0.3) m.quad([[e[0], b, e[1]], [a[0], b, a[1]], [a[0], alto, a[1]], [e[0], alto, e[1]]], [(e[1] - a[1]) / l, 0, -(e[0] - a[0]) / l], NADA, [c, c, c, c]); });
    for (const f of T.ShapeUtils.triangulateShape(v.map(w => new T.Vector2(...w)), [])) m.tri(f.map(i => [v[i][0], alto, v[i][1]]), CIMA, NADA, [topo, topo, topo]);
  }
  for (const [mais, cor] of [[PASSEIO, passeio], [0, cinza]]) for (const r of q.ruas) if (deCarro(r) && !(r.e && mais)) {
    const v = pares(r.p), meia = r.l / 2 + mais, c = mais ? cor : PISOS[r.s] ?? cor;
    for (let i = 1; i < v.length; i++) { const A = quina(v, i - 1), B = quina(v, i), P = (w, N, d) => [w[0] + N[0] * d, w[1] + N[1] * d], [a, b, e, f] = [P(v[i - 1], A, meia), P(v[i], B, meia), P(v[i], B, -meia), P(v[i - 1], A, -meia)], por = (...t) => chao.tri(t.map(k => [k[0], 0, k[1]]), CIMA, NADA, [c, c, c]); repartirChao(a, b, e, 30, por); repartirChao(a, e, f, 30, por); }
  }
  if (m.n) g.add(new T.Mesh(m.geometria(false), mat));
  if (chao.n) { const o = new T.Mesh(chao.geometria(false), matRua); o.renderOrder = -49; g.add(o); }
  return g;
}

// `ambiente` e `sol`: cores e força das luzes. De noite o `sol` é a lua, no mesmo lugar do céu, e a noite é clara para a criança ver a rua.
export const LUZ = {
  dia: { nevoa: '#c5dbe6', ambiente: ['#cddcf0', '#a8957f', 1.9], sol: ['#ffe6c4', 3.5] },
  noite: { nevoa: '#26345a', ambiente: ['#8ea6ea', '#74708c', 1.8], sol: ['#b4c8ff', 1.3] },
};
export const SOL = new T.Vector3(0.55, 0.62, 0.42).normalize();
const RUIDO = `float al(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float ruido(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(al(i),al(i+vec2(1,0)),f.x),mix(al(i+vec2(0,1)),al(i+vec2(1,1)),f.x),f.y); }`;
const AVENIDA = new Set(['primary', 'secondary', 'tertiary', 'trunk']);
const pares = p => { const v = []; for (let i = 0; i < p.length; i += 2) v.push([p[i], p[i + 1]]); return v; };

function criarCeu(noite) {
  const o = new T.Mesh(new T.SphereGeometry(1400, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, uniforms: { sol: { value: SOL }, nevoa: { value: new T.Color(LUZ[noite ? 'noite' : 'dia'].nevoa) } }, defines: noite ? { NOITE: 1 } : {},
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 sol,nevoa; ${RUIDO}
      float nuvem(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*ruido(p); p=p*2.07+3.1; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
        #ifdef NOITE
        #define ALTO vec3(.012,.022,.085)
        #define CLARA vec3(.075,.095,.18)
        #define ESCURA vec3(.03,.042,.09)
        #else
        #define ALTO vec3(.09,.27,.66)
        #define CLARA vec3(1.)
        #define ESCURA vec3(.66,.73,.82)
        #endif
        vec3 c=mix(nevoa,ALTO,pow(y,.5));
        #ifdef NOITE
        vec2 g=v.xz/(y+.35)*70., i=floor(g); float a=al(i);
        c+=vec3(.9,.95,1.)*step(.965,a)*smoothstep(.22,.05,length(fract(g)-.5))*(.35+.65*fract(a*917.))*smoothstep(.05,.3,y);
        #endif
        vec2 q=v.xz/(y+.12)*1.5; float n=smoothstep(.41,.66,nuvem(q)), s=nuvem(q+sol.xz*.12);
        c=mix(c,mix(CLARA,ESCURA,smoothstep(.45,.85,s)),n*.92*smoothstep(.02,.2,y));
        float l=max(dot(v,sol),0.);
        #ifdef NOITE
        c=mix(c,vec3(1.,.97,.86)*(.75+.25*ruido(v.xy*90.)),smoothstep(.9991,.9993,l))+vec3(.5,.6,.9)*pow(l,90.)*.16;
        #else
        c+=vec3(1.,.85,.6)*(pow(l,900.)*3.+pow(l,12.)*.13);
        #endif
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  o.renderOrder = -100; o.frustumCulled = false;
  o.onBeforeRender = (_, __, cam) => { o.position.copy(cam.position); o.updateMatrixWorld(); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld); };
  return o;
}

// O céu e um horizonte simples, vistos do chão, para refletir na água, no vidro e na pintura.
export function fotografarCeu(render, noite) {
  const cena = new T.Scene(), alvo = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType }), cor = c => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(noite ? 0.12 : 1), side: T.DoubleSide });
  const casario = new T.Mesh(new T.CylinderGeometry(300, 300, 34, 32, 1, true).translate(0, 15, 0), cor('#a8937c'));
  cena.add(criarCeu(noite), casario, new T.Mesh(new T.CircleGeometry(300, 32).rotateX(-Math.PI / 2).translate(0, -2, 0), cor('#6d675f')));
  new T.CubeCamera(0.3, 1800, alvo).update(render, cena);
  return alvo.texture;
}

function pintarFaixas(branca, amarela, mapa, malha) {
  const cruzes = malha.filter(n => n.viz.length > 2), ruas = mapa.ruas.filter(deCarro);
  const perto = (x, z, d) => cruzes.some(n => (n.x - x) ** 2 + (n.z - z) ** 2 < d * d);
  const risco = (c, x, z, ux, uz, comp, larg) => {
    const a = ux * comp / 2, b = uz * comp / 2, p = -uz * larg / 2, q = ux * larg / 2;
    c.quad([x - a + p, z - b + q], [x + a + p, z + b + q], [x + a - p, z + b - q], [x - a - p, z - b - q]);
  };
  const segmentos = ruas.flatMap(r => pares(r.p).slice(1).map(([x, z], i) => { const ax = r.p[i * 2], az = r.p[i * 2 + 1], l = Math.hypot(x - ax, z - az) || 1; return { r, ax, az, l, ux: (x - ax) / l, uz: (z - az) / l }; }));
  for (const r of ruas) if (AVENIDA.has(r.c) && !r.s) { // linha da borda, interrompida nos cruzamentos
    const v = pares(r.p).flatMap(([x, z], i, t) => { if (!i) return [[x, z]]; const [ax, az] = t[i - 1], n = Math.ceil(Math.hypot(x - ax, z - az) / 3); return Array.from({ length: n }, (_, k) => [ax + (x - ax) * (k + 1) / n, az + (z - az) * (k + 1) / n]); });
    for (let i = 1; i < v.length; i++) if (!perto(...v[i], r.l / 2 + 5) && !perto(...v[i - 1], r.l / 2 + 5)) for (const o of [r.l / 2 - 0.5, 0.5 - r.l / 2]) {
      const A = quina(v, i - 1), B = quina(v, i), q = (P, N, d) => [P[0] + N[0] * d, P[1] + N[1] * d];
      branca.quad(q(v[i - 1], A, o - 0.06), q(v[i], B, o - 0.06), q(v[i], B, o + 0.06), q(v[i - 1], A, o + 0.06));
    }
  }
  for (const { r, ax, az, l, ux, uz } of segmentos) {
    if (r.l < 6.5 || r.s) continue; // em calçamento e terra não há faixa pintada
    const { n } = pistas(r);
    for (let s = 2; s < l; s += 6) {
      const x = ax + ux * s, z = az + uz * s;
      if (perto(x, z, r.l / 2 + 6)) continue;
      for (let k = 1; k < n; k++) { const o = -r.l / 2 + r.l * k / n; risco(!r.m && k * 2 === n ? amarela : branca, x - uz * o, z + ux * o, ux, uz, Math.min(3, l), 0.13); }
    }
  }
  // Setas no asfalto das ruas de mão única, uma por faixa de trânsito
  const faixas = pares(mapa.faixas);
  for (const r of ruas) if (r.m && r.s !== 'terra' && r.c !== 'service') for (const { x, z, ux, uz } of andar(r, 36, 14)) {
    if (perto(x, z, r.l / 2 + 5) || faixas.some(f => Math.hypot(f[0] - x, f[1] - z) < 6)) continue;
    for (const o of r.l < 6.5 ? [0] : pistas(r).mao) {
      const q = (s, t) => [x + ux * s - uz * (o + t), z + uz * s + ux * (o + t)];
      branca.quad(q(-1.9, -0.11), q(0.4, -0.11), q(0.4, 0.11), q(-1.9, 0.11)); branca.tri(q(0.3, -0.42), q(1.9, 0), q(0.3, 0.42));
    }
  }
  for (const p of mapa.paradas) if (p.tipo !== 'semaforo') { const { x, z, larg } = linhaDe(p); risco(branca, x, z, p.cz, -p.cx, larg, 0.4); }
  for (const [x, z] of pares(mapa.faixas)) {
    let m = null, d = 6;
    for (const s of segmentos) { const t = Math.max(0, Math.min(s.l, (x - s.ax) * s.ux + (z - s.az) * s.uz)), k = Math.hypot(s.ax + s.ux * t - x, s.az + s.uz * t - z); if (k < d) { d = k; m = { ...s, x: s.ax + s.ux * t, z: s.az + s.uz * t }; } }
    if (m) for (let o = -m.r.l / 2 + 0.6; o < m.r.l / 2 - 0.2; o += 0.95) risco(branca, m.x - m.uz * o, m.z + m.ux * o, m.ux, m.uz, 3, 0.48);
  }
}

const PINTADAS = new Set(['semaforo', 'pare', 'preferencia']);
// Meio e largura da linha de retenção: a rua toda na mão única, a metade da direita na mão dupla
function linhaDe({ x, z, cx, cz, rua: { l, m } }) {
  const o = m ? 0 : l / 4;
  return { x: x - cz * o, z: z + cx * o, larg: (m ? l : l / 2) - 0.8 };
}
// Poste na calçada da direita, ou na da esquerda quando ela não existe. `g` vira a frente para quem chega.
function posteDe({ x, z, cx, cz, rua }, terreno) {
  for (const s of [1, -1]) for (const mais of [0.6, 1.1]) {
    const o = (rua.l / 2 + mais) * s, px = x - cz * o, pz = z + cx * o;
    if (!(terreno.em(px, pz) & (RUA | SOLIDO | AGUA))) return { x: px, z: pz, g: Math.atan2(-cx, -cz), lado: s };
  }
  return null;
}
const LUZES = { vermelho: ['#ff2a1c', 0], amarelo: ['#ffc21a', 1], verde: ['#22e06a', 2] };
const FOCO = 0.34; // distância entre as luzes do semáforo
// Luz acesa de cada semáforo e linha de retenção da mesma cor, que é o que se vê do alto. "PARE" vai escrito no chão e na placa.
function criarLuzes(cena, paradas, corDoSinal, terreno) {
  const sinais = paradas.filter(p => p.tipo === 'semaforo'), pares = paradas.filter(p => p.tipo === 'pare'), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Vector3(), v = new T.Vector3(), r = new T.Euler(), { relevo } = terreno;
  const varios = (geo, mat, n, ordem) => { const o = new T.InstancedMesh(geo, mat, n); o.frustumCulled = false; o.renderOrder = ordem; if (n) cena.add(o); return o; };
  const lampada = juntar([[-2.7, 5.45], [0, 3.35]].map(([x, y]) => peca('esfera', [0.13, 0.13, 0.07], [x, y, 0.16], '#ffffff')));
  const luz = varios(lampada, new T.MeshBasicMaterial(), sinais.length, 0), linha = varios(new T.PlaneGeometry(1, 0.7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }), sinais.length, -37);
  const branco = new T.MeshLambertMaterial({ map: texturaTexto('PARE', 256, 128, '#e9e7dc'), transparent: true, depthWrite: false });
  const texto = varios(new T.PlaneGeometry(2.6, 2).rotateX(-Math.PI / 2), branco, pares.length, -37), naPlaca = varios(new T.PlaneGeometry(0.58, 0.3).translate(0, 2.45, 0.05), branco, pares.length, 0);
  const por = (o, i, x, y, z, g, larg = 1) => o.setMatrixAt(i, m.compose(v.set(x, y, z), q.setFromAxisAngle(T.Object3D.DEFAULT_UP, g), e.set(larg, 1, 1))), deitar = (o, i, x, z, g, larg = 1) => { const [a, b] = relevo.giro(x, z, g); o.setMatrixAt(i, m.compose(v.set(x, relevo.em(x, z), z), q.setFromEuler(r.set(a, g, b, 'YXZ')), e.set(larg, 1, 1))); };
  pares.forEach((p, i) => { const l = linhaDe(p), b = posteDe(p, terreno); if (b) por(naPlaca, i, b.x, relevo.em(b.x, b.z), b.z, b.g); else naPlaca.setMatrixAt(i, m.makeScale(0, 0, 0)); deitar(texto, i, l.x - p.cx * 2.2, l.z - p.cz * 2.2, Math.atan2(-p.cx, -p.cz)); });
  const postes = sinais.map(p => posteDe(p, terreno)), antes = sinais.map((p, i) => { const l = linhaDe(p); deitar(linha, i, l.x, l.z, Math.atan2(-p.cx, -p.cz), l.larg); });
  return t => sinais.forEach((p, i) => {
    const cor = corDoSinal(p, t);
    if (cor === antes[i]) return;
    antes[i] = cor;
    const [hex, k] = LUZES[cor], b = postes[i];
    luz.setColorAt(i, _c.set(hex)); linha.setColorAt(i, _c);
    if (b) por(luz, i, b.x, relevo.em(b.x, b.z) - k * FOCO, b.z, b.g, b.lado); else luz.setMatrixAt(i, m.makeScale(0, 0, 0));
    luz.instanceMatrix.needsUpdate = luz.instanceColor.needsUpdate = linha.instanceColor.needsUpdate = true;
  });
}

// Direção para o lado da rua no ponto i, esticada na quina para as tiras não quebrarem na curva.
function quina(v, i) {
  const n = k => { const a = v[k], b = v[k + 1]; if (!a || !b) return null; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const p = n(i - 1) ?? n(i), q = n(i) ?? p, k = 1 / Math.max(0.6, 1 + p[0] * q[0] + p[1] * q[1]);
  return [(p[0] + q[0]) * k, (p[1] + q[1]) * k];
}

// Anda pela rua em passos de `passo` metros, contados desde o começo dela.
function* andar(rua, passo, inicio = passo / 2) {
  let falta = inicio;
  const v = pares(rua.p);
  for (let i = 1; i < v.length; i++) {
    const [ax, az] = v[i - 1], l = Math.hypot(v[i][0] - ax, v[i][1] - az), ux = (v[i][0] - ax) / l, uz = (v[i][1] - az) / l;
    for (; falta < l; falta += passo) yield { x: ax + ux * falta, z: az + uz * falta, ux, uz };
    falta -= l;
  }
}

// Rachaduras, remendos, manchas, bueiros e grelhas espalhados pelo asfalto.
function marcarChao(mapa, malha, sorte, relevo) {
  const m = Object.assign(new Malha(), { base: null, chao: relevo }), faixas = pares(mapa.faixas);
  // [coluna, linha, colunas, comprimento, largura]
  const TIPOS = [[0, 0, 2, 7, 3.4], [2, 0, 2, 6, 3], [0, 1, 1, 2.6, 1.7], [1, 1, 1, 2.6, 2.2], [2, 1, 1, 0.85, 0.85]];
  const por = (x, z, ux, uz, [i, j, n, comp, larg]) => {
    const a = comp / 2, b = larg / 2, q = (s, t) => [x + ux * a * s - uz * b * t, 0, z + uz * a * s + ux * b * t], u0 = i / 4, u1 = (i + n) / 4, w = 1 - j / 2;
    m.quad([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], CIMA, [[u0, w - 0.5], [u1, w - 0.5], [u1, w], [u0, w]], [BRANCO, BRANCO, BRANCO, BRANCO]);
  };
  for (const r of mapa.ruas.filter(deCarro)) {
    if (!r.s) for (const { x, z, ux, uz } of andar(r, 9)) {
      if (faixas.some(f => Math.hypot(f[0] - x, f[1] - z) < 6)) continue;
      const s = sorte(), t = TIPOS[s < 0.34 ? 0 : s < 0.62 ? 1 : s < 0.74 ? 2 : s < 0.88 ? 3 : 4], o = (sorte() - 0.5) * Math.max(0, r.l - t[4] - 0.8), k = sorte() < 0.5 ? 1 : -1;
      por(x - uz * o, z + ux * o, ux * k, uz * k, t);
    }
    if (r.s !== 'terra') for (const { x, z, ux, uz } of andar(r, 42)) for (const k of [1, -1]) if (!malha.some(n => n.viz.length > 2 && Math.hypot(n.x - x, n.z - z) < r.l / 2 + 6)) por(x - uz * k * (r.l / 2 - 0.3), z + ux * k * (r.l / 2 - 0.3), ux, uz, [3, 1, 1, 1, 0.5]);
  }
  return m;
}

// Lugares de carro estacionado, só em rua de mão única e do lado oposto ao do trânsito. Cada um vira obstáculo.
function vagas(mapa, malha, terreno, sorte) {
  const l = [], { cruzes } = mapa, faixas = pares(mapa.faixas);
  // Distância até o eixo mais próximo: um carro na boca de outra rua trancaria a passagem
  const eixo = (x, z) => Math.min(...mapa.nos.flatMap(n => Math.abs(n.x - x) > 24 || Math.hypot(n.x - x, n.z - z) > 24 ? [] : n.viz.map(({ no, d }) => { const b = malha[no], t = Math.max(0, Math.min(1, ((x - n.x) * (b.x - n.x) + (z - n.z) * (b.z - n.z)) / (d * d))); return Math.hypot(n.x + (b.x - n.x) * t - x, n.z + (b.z - n.z) * t - z); })));
  for (const r of mapa.ruas) {
    if (!deCarro(r) || !r.m || r.l < 6.8 || r.c === 'service') continue;
    for (const { x, z, ux, uz } of andar(r, 6.5)) {
      if (sorte() > 0.2 || !terreno.viadutos.estaciona(x + uz * (r.l / 2 - 1.05), z - ux * (r.l / 2 - 1.05)) || cruzes.some(n => Math.hypot(n.x - x, n.z - z) < 14) || faixas.some(f => Math.hypot(f[0] - x, f[1] - z) < 8)) continue;
      const o = r.l / 2 - 1.05, cx = x + uz * o, cz = z - ux * o, canto = (a, b) => [cx + ux * a - uz * b, cz + uz * a + ux * b];
      if ([[2.2, 0], [-2.2, 0]].some(([a, b]) => terreno.em(...canto(a, b)) & (SOLIDO | AGUA)) || [-2, -0.7, 0.7, 2].some(a => eixo(...canto(a, 0)) < 2.2)) continue;
      terreno.poligono([canto(2, -0.8), canto(2, 0.8), canto(-2, 0.8), canto(-2, -0.8)].flat(), SOLIDO);
      l.push({ x: cx, z: cz, h: Math.atan2(ux, uz) });
    }
  }
  return l;
}

// Caixa comprida de `a` a `b`, do chão ou de `y0` até `y1`, sem as pontas
const Z4 = [[0, 0], [1, 0], [1, 1], [0, 1]];
function bloco(m, a, b, y0, y1, meia, tom = '#e8e2d2', baixo = '#c9c1ae') {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * meia, nz = (b[0] - a[0]) / l * meia, cor = rgb(tom), sombra = rgb(baixo);
  for (const s of [1, -1]) m.quad([[a[0] + nx * s, y0, a[1] + nz * s], [b[0] + nx * s, y0, b[1] + nz * s], [b[0] + nx * s, y1, b[1] + nz * s], [a[0] + nx * s, y1, a[1] + nz * s]], [nx * s / meia, 0, nz * s / meia], Z4, [sombra, sombra, cor, cor]);
  m.quad([[a[0] + nx, y1, a[1] + nz], [b[0] + nx, y1, b[1] + nz], [b[0] - nx, y1, b[1] - nz], [a[0] - nx, y1, a[1] - nz]], CIMA, Z4, [cor, cor, cor, cor]);
}
// Mureta contínua: nas quinas os dois lados se encontram, sem fresta
function murete(m, linha, fechada, h, meia, tom = '#e8e2d2', baixo = '#c9c1ae') {
  const n = linha.length, cor = rgb(tom), sombra = rgb(baixo), normal = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const lados = linha.map((q, i) => {
    const a = fechada || i ? normal(linha[(i + n - 1) % n], q) : null, b = fechada || i < n - 1 ? normal(q, linha[(i + 1) % n]) : a, u = a ?? b, k = meia / Math.max(0.5, 1 + u[0] * b[0] + u[1] * b[1]);
    return [1, -1].map(s => [q[0] + (u[0] + b[0]) * k * s, q[1] + (u[1] + b[1]) * k * s]);
  });
  const parede = (a, b, nor) => m.quad([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]], nor, Z4, [sombra, sombra, cor, cor]);
  for (let i = fechada ? 0 : 1; i < n; i++) {
    const k = (i + n - 1) % n, [a, c] = lados[k], [b, d] = lados[i], [x, z] = normal(linha[k], linha[i]);
    parede(a, b, [x, 0, z]); parede(c, d, [-x, 0, -z]);
    m.quad([[a[0], h, a[1]], [b[0], h, b[1]], [d[0], h, d[1]], [c[0], h, c[1]]], CIMA, Z4, [cor, cor, cor, cor]);
  }
  if (!fechada) for (const [i, k] of [[0, 1], [n - 1, n - 2]]) { const [x, z] = normal(linha[k], linha[i]); parede(...lados[i], [z, 0, -x]); }
}
// Parte uma linha em segmentos de até `max` metros
const pedacos = (v, max) => v.slice(1).flatMap((b, i) => { const a = v[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / max), em = k => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; return Array.from({ length: n }, (_, k) => [em(k), em(k + 1)]); });
function muro(parte, { a, b, h = 2.4, escola }) {
  const m = parte('tinta', a[0], a[1]);
  bloco(m, a, b, 0, h, 0.1, '#e6dfcf', '#b9ae99'); if (escola) { bloco(m, a, b, 0, h * 0.45, 0.115, '#3f74b5', '#33609a'); bloco(m, a, b, h * 0.45, h * 0.55, 0.115, '#e9bd45', '#e9bd45'); } bloco(m, a, b, h, h + 0.08, 0.16, '#c4bba8', '#a89f8d');
}
function gradil(parte, { a, b, h = 2 }) {
  const m = parte('tinta', a[0], a[1]), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, FERRO = '#4c6257', em = s => [a[0] + ux * s, a[1] + uz * s];
  bloco(m, a, b, 0, 0.25, 0.1); bloco(m, a, b, h - 0.12, h - 0.05, 0.03, FERRO, FERRO); bloco(m, a, b, 0.4, 0.46, 0.03, FERRO, FERRO);
  for (let s = 0.05; s < l; s += 2.4) bloco(m, em(s - 0.05), em(s + 0.05), 0, h, 0.05, FERRO, FERRO);
  const d = parte('detalhe', a[0], a[1]);
  for (let s = 0.3; s < l; s += 0.3) bloco(d, em(s - 0.012), em(s + 0.012), 0.25, h - 0.1, 0.012, FERRO, FERRO);
}

// Parede de `y0` a `y1`, com a textura repetida em vãos inteiros. `n` aponta para fora.
function parede(parte, mat, a, b, y0, y1, vao, alturaVao, tom, baixo = 1) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (l < 0.05) return;
  const u = vao ? Math.max(1, Math.round(l / vao)) : l / 4, v = vao ? Math.max(1, Math.round((y1 - y0) / alturaVao)) : (y1 - y0) / 4;
  const n = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l], cb = rgb(tom, baixo), ct = rgb(tom);
  const k = vao ? numero(...a) : 0;
  // de fora, `b` fica à esquerda
  parte(mat, a[0], a[1]).quad([[b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]], n, [[k, 0], [k + u, 0], [k + u, v], [k, v]], [cb, cb, ct, ct]);
}
function orientar(v) {
  let s = 0;
  v.forEach((a, i) => { const b = v[(i + 1) % v.length]; s += a[0] * b[1] - b[0] * a[1]; });
  return s < 0 ? v.reverse() : v;
}
function laje(parte, v, y, tom, normal = CIMA) {
  const c = rgb(tom), m = parte('liso', v[0][0], v[0][1]);
  for (const f of T.ShapeUtils.triangulateShape(v.map(q => new T.Vector2(...q)), [])) m.tri(f.map(i => [v[i][0], y, v[i][1]]), normal, f.map(i => [v[i][0] / 5, v[i][1] / 5]), [c, c, c]);
}

// Parede vista da rua: `P(x, y, fora)` conta da esquerda para a direita, em metros.
function plano(a, b) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (a[0] - b[0]) / l, uz = (a[1] - b[1]) / l, n = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l];
  return { l, n, u: [ux, 0, uz], P: (x, y, d = 0) => [b[0] + ux * x + n[0] * d, y, b[1] + uz * x + n[2] * d] };
}
const NADA = [[0, 0], [0, 0], [0, 0], [0, 0]];
// Caixa presa à parede, sem as costas
function saliencia(m, { P, n, u }, x0, x1, y0, y1, d, hex, d0 = 0) {
  const c = rgb(hex), k = [c, c, c, c], menos = u.map(v => -v);
  m.quad([P(x0, y0, d), P(x1, y0, d), P(x1, y1, d), P(x0, y1, d)], n, NADA, k);
  m.quad([P(x0, y1, d0), P(x1, y1, d0), P(x1, y1, d), P(x0, y1, d)], CIMA, NADA, k);
  m.quad([P(x0, y0, d0), P(x1, y0, d0), P(x1, y0, d), P(x0, y0, d)], [0, -1, 0], NADA, k);
  m.quad([P(x0, y0, d0), P(x0, y0, d), P(x0, y1, d), P(x0, y1, d0)], menos, NADA, k);
  m.quad([P(x1, y0, d0), P(x1, y0, d), P(x1, y1, d), P(x1, y1, d0)], u, NADA, k);
}
const LINHA = { porta: 0, janela: 1, portao: 2, vitrine: 3, enrolar: 3, varanda: 0 };

// Portas, janelas, molduras, toldos e varandas de um andar da parede a-b.
function fachada(parte, a, b, y0, tipo, estilo, sorte) {
  const f = plano(a, b), m = parte('detalhe', a[0], a[1]), vao = parte('abertura', a[0], a[1]), modulos = Math.max(1, Math.round(f.l / 9)), larg = f.l / modulos;
  for (let k = 0; k < modulos; k++) for (const o of planejarAndar(larg, tipo, estilo, sorte)) {
    if (!y0) { const [x, , z] = f.P((k + 0.5) * larg, 0); m.base = vao.base = Math.min(parte.base, parte.relevo.em(x, z)); } // na ladeira, cada porta do térreo desce até a calçada
    const x0 = k * larg + o.x, x1 = x0 + o.l, yb = y0 + o.y, yt = yb + o.a, i = o.tipo === 'enrolar' ? 3 : o.tipo === 'vitrine' ? o.modelo % 3 : o.tipo === 'varanda' ? 2 : o.modelo, w = 1 - LINHA[o.tipo] / 4, e = 0.004, [px, , pz] = f.P(x0, 0), c0 = numero(px, pz) + i / 4, l0 = Math.round(y0) + w;
    vao.quad([f.P(x0, yb, 0.03), f.P(x1, yb, 0.03), f.P(x1, yt, 0.03), f.P(x0, yt, 0.03)], f.n, [[c0 + e, l0 - 0.25 + e], [c0 + 0.25 - e, l0 - 0.25 + e], [c0 + 0.25 - e, l0 - e], [c0 + e, l0 - e]], [BRANCO, BRANCO, BRANCO, BRANCO]);
    const g = 0.09, c = estilo.moldura;
    saliencia(m, f, x0 - g, x0, yb, yt, 0.1, c); saliencia(m, f, x1, x1 + g, yb, yt, 0.1, c); saliencia(m, f, x0 - g, x1 + g, yt, yt + g, 0.13, c);
    if (o.tipo === 'janela') saliencia(m, f, x0 - 0.15, x1 + 0.15, yb - 0.09, yb, 0.2, c);
    if (o.tipo === 'janela' && tipo === 'andar' && sorte() < 0.25) { saliencia(m, f, x0 + 0.3, x1 - 0.3, yb - 0.62, yb - 0.16, 0.36, '#e3e3de'); saliencia(m, f, x0 + 0.42, x1 - 0.55, yb - 0.55, yb - 0.23, 0.37, '#5d6266'); }
    if (o.tipo === 'porta') saliencia(m, f, x0 - 0.15, x1 + 0.15, 0, 0.07, 0.4, '#a59f92');
    if (tipo === 'casa' && o.tipo === 'porta' && estilo.modelo < 2) saliencia(m, f, x0 - 0.35, x1 + 0.35, yt + 0.14, yt + 0.24, 0.75, estilo.barrado ?? c);
    if (o.tipo === 'varanda') {
      saliencia(m, f, x0 - 0.5, x1 + 0.5, y0 - 0.16, y0, 0.95, c); saliencia(m, f, x0 - 0.5, x1 + 0.5, y0 + 0.92, y0 + 0.98, 0.95, '#3b3f42', 0.89);
      for (let q = x0 - 0.48; q < x1 + 0.5; q += 0.17) saliencia(m, f, q, q + 0.025, y0, y0 + 0.92, 0.93, '#3b3f42', 0.905);
      for (const q of [x0 - 0.5, x1 + 0.44]) saliencia(m, f, q, q + 0.06, y0 + 0.92, y0 + 0.98, 0.95, '#3b3f42');
    }
    if (tipo === 'loja' && o.tipo !== 'porta') { // toldo listrado, com as costas à vista de quem passa embaixo
      const n = Math.round(o.l / 0.32), N = [f.n[0] * 0.5, 0.87, f.n[2] * 0.5], baixo = N.map(v => -v);
      for (let q = 0; q < n; q++) {
        const s0 = x0 - 0.1 + (o.l + 0.2) * q / n, s1 = x0 - 0.1 + (o.l + 0.2) * (q + 1) / n, cor = rgb(q % 2 ? '#f3efe4' : estilo.toldo), k4 = [cor, cor, cor, cor], t = [f.P(s0, yt + 0.28, 0.05), f.P(s1, yt + 0.28, 0.05), f.P(s1, yt - 0.12, 1.05), f.P(s0, yt - 0.12, 1.05)];
        m.quad(t, N, NADA, k4); m.quad(t, baixo, NADA, k4);
        m.quad([f.P(s0, yt - 0.3, 1.05), f.P(s1, yt - 0.3, 1.05), f.P(s1, yt - 0.12, 1.05), f.P(s0, yt - 0.12, 1.05)], f.n, NADA, k4);
      }
    }
  }
  m.base = parte.base;
}

// O tempo na parede: umidade no pé, escorrido no alto, reboco caído e cano de chuva. A parede `cega`, sem janela, ganha também basculantes.
// Sorteio próprio, para não mudar o resto da quadra.
function desgastar(parte, a, b, alto, { cega, frente, portas }) {
  const f = plano(a, b), { terreno } = parte, em = (x, d) => { const [X, , Z] = f.P(x, 0, d); return { x: X, z: Z, chao: terreno.em(X, Z) }; };
  if (f.l < 1.6 || em(f.l / 2, 0.7).chao & SOLIDO) return; // encostada na vizinha
  const s = sorteio(Math.abs(Math.round(a[0] * 31 + a[1] * 17 + b[0] * 7))), d = parte('reparo', a[0], a[1]), m = parte('detalhe', a[0], a[1]), e = 0.004;
  // [coluna, linha, colunas] no quadro de reparos
  const selo = ([i, j, n], x0, x1, y0, y1, inverte = s() < 0.5) => { const u0 = i / 4 + e, u1 = (i + n) / 4 - e, w = 1 - j / 2, [p, q] = inverte ? [u1, u0] : [u0, u1]; d.quad([f.P(x0, y0, 0.02), f.P(x1, y0, 0.02), f.P(x1, y1, 0.02), f.P(x0, y1, 0.02)], f.n, [[p, w - 0.5 + e], [q, w - 0.5 + e], [q, w - e], [p, w - e]], [BRANCO, BRANCO, BRANCO, BRANCO]); };
  for (let k = 0, n = Math.ceil(f.l / 4.5); k < n; k++) {
    const x0 = f.l * k / n, x1 = f.l * (k + 1) / n;
    selo([0, 1, 2], x0, x1, 0, 0.6 + s() * 0.7);
    if (s() < 0.6) selo([2, 1, 2], x0, x1, alto - 0.7 - s() * 0.5, alto);
  }
  for (let x = 0.3; x < f.l; x += 0.7) if (s() < 0.4) { const p = em(x, 0.12 + s() * 0.25); if (!p.chao) parte.pes.push({ x: p.x, z: p.z, g: s() * 6.3, s: 0.25 + s() * 0.35 }); }
  if (!frente) {
    const x = s() < 0.5 ? 0.22 : f.l - 0.32, cor = s() < 0.6 ? '#d9d7cf' : '#8d8f8e';
    saliencia(m, f, x, x + 0.1, 0.12, alto, 0.12, cor, 0.02); // cano da calha, com braçadeiras e joelho
    for (let y = 1.1; y < alto; y += 1.9) saliencia(m, f, x - 0.03, x + 0.13, y, y + 0.05, 0.135, '#77797a');
    saliencia(m, f, x - 0.01, x + 0.11, 0.08, 0.2, 0.26, cor);
    if (!portas && s() < 0.26) { const p = em(0.9 + s() * Math.max(0, f.l - 1.8), 0.55); if (!p.chao) parte.entulho.push({ x: p.x, z: p.z, g: Math.atan2(f.n[0], f.n[2]), tipo: s() < 0.6 ? 'tijolos' : 'areia' }); }
  }
  if (!cega) return;
  const vao = parte('abertura', a[0], a[1]), n = Math.max(1, Math.round(f.l / 4.2)), passo = f.l / n;
  for (let y = 0; y + 2.8 < alto || !y; y += 3.2) for (let k = 0; k < n; k++) {
    const c = passo * (k + 0.5) + (s() - 0.5) * 0.6, r = s();
    if (r < 0.62) { // basculante de banheiro ou de corredor
      const l = r < 0.4 ? 0.35 : 0.55, x0 = c - l, x1 = c + l, y0 = y + 1.75, y1 = y0 + (r < 0.4 ? 0.6 : 0.8);
      vao.quad([f.P(x0, y0, 0.03), f.P(x1, y0, 0.03), f.P(x1, y1, 0.03), f.P(x0, y1, 0.03)], f.n, [[0.754, 0.504], [0.996, 0.504], [0.996, 0.746], [0.754, 0.746]], [BRANCO, BRANCO, BRANCO, BRANCO]);
      for (const [p, q, h0, h1, t] of [[x0 - 0.06, x0, y0, y1, 0.07], [x1, x1 + 0.06, y0, y1, 0.07], [x0 - 0.06, x1 + 0.06, y1, y1 + 0.06, 0.09], [x0 - 0.12, x1 + 0.12, y0 - 0.07, y0, 0.15]]) saliencia(m, f, p, q, h0, h1, t, '#d5d0c3');
    } else if (r < 0.86) selo([r < 0.74 ? 0 : 1, 0, 1], c - 0.9, c + 0.9, y + 0.35 + s() * 0.5, y + 1.7 + s() * 0.7);
    else selo([r < 0.93 ? 2 : 3, 0, 1], c - 1, c + 1, y + 0.5, y + 2.5);
  }
}

function* predio(parte, p, sorte, terreno) {
  const v = orientar(pares(p.p)), base = p.b ?? 0, comum = sorte() < 0.5 ? 1 : 2;
  const area = Math.abs(T.ShapeUtils.area(v.map(q => new T.Vector2(...q))));
  const h = p.h ?? (p.t === 'roof' ? 4.5 : area < 60 ? 3.4 : area > 900 ? 7 : comum * 3.2 + 0.4), torre = h > 14, estilo = sortearEstilo(sorte);
  const tom = p.cor ?? (torre ? TORRES[Math.floor(sorte() * TORRES.length)] : estilo.tom);
  if (p.t === 'roof') { // cobertura sem paredes
    for (const [i, a] of v.entries()) { parede(parte, 'liso', a, v[(i + 1) % v.length], h - 0.5, h, 0, 0, '#e9e6de'); if (i % 3 === 0) parede(parte, 'liso', a, [a[0] + 0.3, a[1]], 0, h - 0.5, 0, 0, '#cfcabd'); }
    laje(parte, v, h, '#d5d2c8'); laje(parte, v, h - 0.5, '#a9a59b', [0, -1, 0]);
    return;
  }
  const casinha = p.t === 'house' || p.t === 'residential' || area < 60, terreo = base ? 0 : 3.3;
  for (const [i, a] of v.entries()) {
    const b = v[(i + 1) % v.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), cheia = l > 3.2;
    if (l < 0.05) continue;
    yield;
    const faixa = torre && !p.cor && i % 4 === 0 ? (sorte() < 0.5 ? '#a34f44' : '#5f676d') : tom, f = plano(a, b), [mx, , mz] = f.P(l / 2, 0, 4), rua = cheia && terreno.em(mx, mz) & (RUA | CALCADA), m = parte('detalhe', a[0], a[1]);
    if (terreo) {
      parede(parte, 'liso', a, b, 0, Math.min(terreo, h), 0, 0, tom, 0.6);
      if (cheia && h > 3) fachada(parte, a, b, 0, rua && !casinha && !SEM_VITRINE.has(p.servico) ? 'loja' : 'casa', estilo, sorte);
    }
    if (h - terreo > 1.5) parede(parte, !cheia ? 'liso' : torre ? 'apto' : 'casaAndar', a, b, base || terreo, h, cheia ? 3.8 : 0, 3.1, cheia ? tom : faixa);
    else if (h > terreo) parede(parte, 'liso', a, b, base || terreo, h, 0, 0, tom);
    parede(parte, 'liso', a, b, h, h + 0.7, 0, 0, torre ? '#f4f1ea' : tom);
    saliencia(m, f, 0, l, h + 0.6, h + 0.75, 0.14, '#ece8dd');
    if (terreo) desgastar(parte, a, b, h, { frente: rua, portas: true });
    if (terreo && h - terreo > 1.5) saliencia(m, f, 0, l, terreo - 0.08, terreo + 0.08, 0.1, '#ece8dd');
  }
  laje(parte, v, h + 0.05, p.topo ?? '#b9b5ab');
  if (base) laje(parte, v, base, '#8f8c84', [0, -1, 0]);
  if (p.servico) { const i = frenteDe(v, terreno); enfeitar(parte, v, i, h, tom, p.servico); }
  if (torre) { // casa de máquinas no topo
    const cx = v.reduce((s, q) => s + q[0], 0) / v.length, cz = v.reduce((s, q) => s + q[1], 0) / v.length;
    const c = v.map(([x, z]) => [cx + (x - cx) * 0.42, cz + (z - cz) * 0.42]);
    c.forEach((a, i) => parede(parte, 'liso', a, c[(i + 1) % c.length], h, h + 5, 0, 0, tom));
    laje(parte, c, h + 5, '#b9b5ab');
  }
}

// Quiosque de praia: balcão baixo, colunas de madeira e telhado em ponta, aberto dos lados.
function quiosque(parte, { p, h }, sorte) {
  const v = orientar(pares(p)), cx = v.reduce((s, q) => s + q[0], 0) / v.length, cz = v.reduce((s, q) => s + q[1], 0) / v.length, balcao = ['#c65a3e', '#3f8a8c', '#d9a441', '#7a9a55'][Math.floor(sorte() * 4)], madeira = rgb('#6b4a35'), telha = parte('telha', cx, cz), m = parte('detalhe', cx, cz);
  const r = Math.min(...v.map((a, i) => { const b = v[(i + 1) % v.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return Math.abs((cx - a[0]) * (b[1] - a[1]) - (cz - a[1]) * (b[0] - a[0])) / l; })), alt = Math.max(1, r * 0.55);
  const beira = v.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz) || 1; return [x + (x - cx) / l * 0.9, z + (z - cz) / l * 0.9]; });
  const miolo = v.map(([x, z]) => [cx + (x - cx) * 0.5, cz + (z - cz) * 0.5]); // a cozinha
  v.forEach((a, i) => {
    parede(parte, 'liso', miolo[i], miolo[(i + 1) % v.length], 0, h, 0, 0, '#ddd2b8');
    const b = v[(i + 1) % v.length], f = plano(a, b), [c, d] = [beira[i], beira[(i + 1) % v.length]], q = plano(c, d);
    if (f.l < 0.3) return;
    parede(parte, 'liso', a, b, 0, 1.05, 0, 0, balcao); saliencia(m, f, 0, f.l, 1.05, 1.13, 0.2, '#e9e2d0', -0.3);
    for (const s of f.l > 5 ? [0, f.l / 2 - 0.08] : [0]) saliencia(m, f, s, s + 0.16, 0, h, 0.05, '#7d5a3e', -0.11);
    const inc = Math.hypot(alt, r), n = [q.n[0] * alt / inc, r / inc, q.n[2] * alt / inc];
    telha.tri([[c[0], h - 0.12, c[1]], [d[0], h - 0.12, d[1]], [cx, h + alt, cz]], n, [[0, 0], [q.l / 2, 0], [q.l / 4, inc / 2]], [BRANCO, BRANCO, BRANCO]);
    m.tri([[c[0], h - 0.13, c[1]], [d[0], h - 0.13, d[1]], [cx, h - 0.13, cz]], [0, -1, 0], NADA.slice(1), [madeira, madeira, madeira]);
  });
}

function casa(parte, { p, h, loja, porta, fora, topo: visto, servico }, sorte, vizinho, telhados) {
  // cantos: [0]-[1] é a frente, [2]-[3] o fundo
  const c = pares(p), v = orientar([...c]), estilo = sortearEstilo(sorte, vizinho), { tom } = estilo, telhado = !loja && (visto ? visto === TELHADOS[1] : estilo.topo === 'telhado'), lateral = sorte() < 0.5, alto = h > 4 ? h : 3.2;
  const frente = (a, b) => (a === c[0] && b === c[1]) || (a === c[1] && b === c[0]);
  const fundo = (a, b) => (a === c[2] && b === c[3]) || (a === c[3] && b === c[2]);
  v.forEach((a, i) => {
    const b = v[(i + 1) % 4], f = frente(a, b), abre = fundo(a, b) || lateral, m = parte('detalhe', a[0], a[1]), pl = plano(a, b);
    parede(parte, !f && abre ? 'casaAndar' : 'liso', a, b, 0, 3.2, !f && abre ? 4 : 0, 3.2, tom, 0.6);
    if (h > 4) parede(parte, !f && abre ? 'casaAndar' : 'liso', a, b, 3.2, h, !f && abre ? 3.6 : 0, 3.2, tom);
    if (!telhado) parede(parte, 'liso', a, b, alto, alto + 0.8, 0, 0, tom);
    desgastar(parte, a, b, alto, { cega: !f && !abre, frente: f });
    if (!f) return;
    if (estilo.barrado) { // faixa de outra cor embaixo, aberta onde há porta
      const y = loja ? 0.5 : 0.85, k = rgb(estilo.barrado), q = [k, k, k, k];
      parte('liso', a[0], a[1]).quad([pl.P(0, 0, 0.015), pl.P(pl.l, 0, 0.015), pl.P(pl.l, y, 0.015), pl.P(0, y, 0.015)], pl.n, [[0, 0], [pl.l / 4, 0], [pl.l / 4, 0.2], [0, 0.2]], q);
    }
    for (let y = 0; y + 3 < h || !y; y += 3.2) { fachada(parte, a, b, y, y ? (loja ? 'sobreloja' : 'andar') : loja ? 'loja' : 'casa', estilo, sorte); if (y) saliencia(m, pl, 0, pl.l, y - 0.09, y + 0.05, 0.1, estilo.moldura); }
    if (telhado) return;
    const topo = alto + 0.8, L = pl.l; // platibanda: o arremate de cima da fachada
    saliencia(m, pl, 0, L, topo - 0.16, topo + 0.02, 0.16, estilo.moldura); saliencia(m, pl, 0, L, alto - 0.04, alto + 0.06, 0.09, estilo.moldura);
    const alvo = parte('liso', a[0], a[1]), chapa = (pts, n) => { const k = rgb(tom); for (let j = 2; j < pts.length; j++) alvo.tri([pts[0], pts[j - 1], pts[j]], n, NADA.slice(1), [k, k, k]); };
    const perfil = estilo.topo === 'degrau' ? [[L * 0.25, 0], [L * 0.75, 0], [L * 0.75, 0.55], [L * 0.25, 0.55]] : estilo.topo === 'frontao' ? [[L * 0.12, 0], [L * 0.88, 0], [L / 2, 0.95]] : null;
    if (perfil) { for (const [d, s] of [[0, 1], [-0.18, -1]]) chapa(perfil.map(([x, y]) => pl.P(x, topo + y, d)), pl.n.map(q => q * s)); if (estilo.topo === 'degrau') saliencia(m, pl, L * 0.25 - 0.06, L * 0.75 + 0.06, topo + 0.5, topo + 0.62, 0.1, estilo.moldura, -0.2); }
  });
  if (telhado) quatroAguas(parte, c, alto);
  else {
    laje(parte, v, alto + 0.05, visto ?? '#b5aea2');
    if (sorte() < 0.6) telhados.push({ x: c[2][0] * 0.35 + c[0][0] * 0.65, z: c[2][1] * 0.35 + c[0][1] * 0.65, y: parte.base + alto, g: sorte() * 6, s: 1 });
  }
  if (servico) enfeitar(parte, v, v.findIndex((a, i) => frente(a, v[(i + 1) % 4])), alto + (telhado ? 0.4 : 0), tom, servico);
  else if (loja) {
    const [tx, tz] = [fora[1], -fora[0]], L = 2.1, i = Math.floor(sorte() * 16), u = (i % 2) / 2, w = 1 - Math.floor(i / 2) / 8, [x, z] = [porta[0] + fora[0] * 0.2, porta[1] + fora[1] * 0.2], y = alto > 4 ? 2.95 : 3.0;
    parte('placa', x, z).quad([[x - tx * L, y, z - tz * L], [x + tx * L, y, z + tz * L], [x + tx * L, y + 0.85, z + tz * L], [x - tx * L, y + 0.85, z - tz * L]], [fora[0], 0, fora[1]], [[u, w - 0.125], [u + 0.5, w - 0.125], [u + 0.5, w], [u, w]], [BRANCO, BRANCO, BRANCO, BRANCO]);
  }
  return estilo;
}

// O que diz para que serve o prédio: letreiro na frente, barra colorida na escola e torre com cruz na igreja católica. `i`: o primeiro canto da frente.
function enfeitar(parte, v, i, h, tom, servico) {
  const a = v[i], b = v[(i + 1) % v.length], f = plano(a, b);
  if (servico === 'escola') v.forEach((c, k) => {
    const p = plano(c, v[(k + 1) % v.length]), alvo = parte('liso', c[0], c[1]);
    for (const [y0, y1, hex] of [[0, 0.95, '#3f74b5'], [0.95, 1.12, '#e9bd45']]) { const t = rgb(hex); alvo.quad([p.P(0, y0, 0.015), p.P(p.l, y0, 0.015), p.P(p.l, y1, 0.015), p.P(0, y1, 0.015)], p.n, [[0, 0], [p.l / 4, 0], [p.l / 4, 0.2], [0, 0.2]], [t, t, t, t]); }
  });
  if (servico === 'catolica') {
    const w = Math.min(3.4, f.l * 0.4), m = parte('tinta', a[0], a[1]), topo = h + 6, P = (x, y, d) => f.P(f.l / 2 + x * w / 2, y, -w / 2 - 0.1 + d * w / 2), chao = (x, d) => { const [X, , Z] = P(x, 0, d); return [X, Z]; };
    const q = orientar([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, d]) => chao(x, d))), [cx, cz] = chao(0, 0), telha = rgb('#8f4a30');
    q.forEach((c, k) => {
      const e = q[(k + 1) % 4], p = plano(c, e), inc = Math.hypot(2.6, w / 2);
      parede(parte, 'liso', c, e, h - 0.2, topo, 0, 0, tom); // nasce da laje: não toma lugar na calçada
      saliencia(m, p, -0.12, p.l + 0.12, topo - 0.2, topo, 0.14, '#ece8dd'); saliencia(m, p, p.l * 0.32, p.l * 0.68, topo - 3, topo - 1, 0.03, '#4a4038'); // a janela do sino
      m.tri([[c[0], topo, c[1]], [e[0], topo, e[1]], [cx, topo + 2.6, cz]], [p.n[0] * 2.6 / inc, w / 2 / inc, p.n[2] * 2.6 / inc], NADA.slice(1), [telha, telha, telha]);
    });
    const braco = (s, d) => { const [X, , Z] = f.P(f.l / 2 + s, 0, -w / 2 - 0.1 + d); return [X, Z]; }, cruz = '#efe9da';
    bloco(m, braco(-0.08, 0), braco(0.08, 0), topo + 2.4, topo + 4.2, 0.08, cruz, cruz); bloco(m, braco(-0.5, 0), braco(0.5, 0), topo + 3.4, topo + 3.56, 0.08, cruz, cruz);
    return;
  }
  const n = LETREIRO_DE[servico], L = Math.min(2.1, f.l / 2 - 0.1), u = (n % 2) / 2, w = 1 - Math.floor(n / 2) / 8, x0 = f.l / 2 - L, x1 = f.l / 2 + L, A = L * 0.405, y = Math.max(2.45, Math.min(3, h - A + 0.5));
  saliencia(parte('detalhe', a[0], a[1]), f, x0 - 0.05, x1 + 0.05, y - 0.05, y + A + 0.05, 0.2, '#d9d5ca');
  parte('letreiro', a[0], a[1]).quad([f.P(x0, y, 0.215), f.P(x1, y, 0.215), f.P(x1, y + A, 0.215), f.P(x0, y + A, 0.215)], f.n, [[u, w - 0.125], [u + 0.5, w - 0.125], [u + 0.5, w], [u, w]], [BRANCO, BRANCO, BRANCO, BRANCO]);
}

// Lombada pintada de amarelo e preto, ou travessia elevada com a faixa de pedestre em cima
function lombada(parte, { t, meia, x, z, ux, uz, larg }) {
  const m = parte('tinta', x, z), P = (s, o) => [x + ux * s - uz * o, perfilDaLombada(t, s) + 0.005, z + uz * s + ux * o], n = Math.round(larg / 0.5), S = t === 'elevada' ? [-meia, 1 - meia, meia - 1, meia] : [-1, -0.75, -0.5, -0.2, 0.2, 0.5, 0.75, 1].map(k => k * meia);
  const AMARELO = rgb('#e0ae35'), PRETO = rgb('#3d3d40'), PISO = rgb('#a5644f'), FAIXA = rgb('#e4e2d8');
  for (let i = 1; i < S.length; i++) for (let k = 0; k < n; k++) {
    const o = q => -larg / 2 + larg * q / n, topo = t === 'elevada' && i === 2, c = topo ? k % 2 ? PISO : FAIXA : k % 2 ? AMARELO : PRETO;
    m.quad([P(S[i - 1], o(k)), P(S[i], o(k)), P(S[i], o(k + 1)), P(S[i - 1], o(k + 1))], CIMA, NADA, [c, c, c, c]);
  }
}

// Trilho de bitola métrica, com dormentes. Na rua, só o trilho aparece, rente ao asfalto.
function trilho(parte, { t, a, b }, terreno) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, em = (s, o) => [a[0] + ux * s - uz * o, a[1] + uz * s + ux * o], n = Math.max(1, Math.round(l / 0.75)), ferro = t === 'parado' ? '#7b5a45' : '#8d8a87', pau = t === 'parado' ? '#6d5f50' : '#9b968c';
  for (let k = 0; k < n; k++) {
    const s = l * k / n, f = l * (k + 1) / n, chao = terreno.em(...em((s + f) / 2, 0));
    if (chao & SOLIDO) continue; // passa por baixo de construção
    const m = parte('detalhe', ...em(s, 0));
    if (!(chao & RUA)) bloco(m, em((s + f) / 2, -0.95), em((s + f) / 2, 0.95), 0, 0.07, 0.11, pau, pau);
    for (const o of [-0.5, 0.5]) bloco(m, em(s, o), em(f, o), 0, chao & RUA ? 0.02 : 0.17, 0.04, ferro, ferro);
  }
}

// Escadaria: cada degrau é plano, no nível do chão dele, com corrimão dos dois lados
function escada(parte, r, relevo) {
  const FERRO = '#5b6468', meia = r.l / 2, volta = Math.hypot(r.p[0] - r.p.at(-2), r.p[1] - r.p.at(-1)) < 0.95 * pares(r.p).reduce((s, q, i, v) => i ? s + Math.hypot(q[0] - v[i - 1][0], q[1] - v[i - 1][1]) : 0, 0); // em arco, como numa arquibancada, os corrimãos se cruzariam
  let k = 0;
  for (const { x, z, ux, uz } of andar(r, 0.36)) {
    const em = (s, o) => [x + ux * s - uz * o, z + uz * s + ux * o], claro = k % 2 ? '#c4beb1' : '#a7a196', m = parte('tinta', x, z);
    m.base = relevo.em(x, z);
    bloco(m, em(-0.18, 0), em(0.18, 0), 0, 0.06, meia, claro, '#8b867c');
    m.base = null;
    k++;
    if (volta) continue;
    if (k % 6 === 1) for (const o of [-meia, meia]) { bloco(m, em(-0.02, o), em(0.02, o), 0, 0.92, 0.02, FERRO, FERRO); }
    for (const o of [-meia, meia]) bloco(m, em(-0.18, o), em(0.18, o), 0.9, 0.95, 0.025, FERRO, FERRO);
  }
}

// As placas de rua de uma quadra, numa imagem só, escritas dos dois lados
function placasDeRua(esquinas, relevo) {
  const nomes = [...new Set(esquinas.flatMap(e => e.placas.map(p => p.nome)))], m = new Malha(), N = nomes.length;
  m.chao = relevo;
  for (const e of esquinas) e.placas.forEach(({ nome, ux, uz }, k) => {
    const x = e.x + ux * 0.67, z = e.z + uz * 0.67; // presa pela ponta, para o poste não tapar o nome
    m.base = relevo.em(e.x, e.z);
    const i = nomes.indexOf(nome), y = 2.45 + k * 0.36, v0 = 1 - (i + 1) / N, v1 = 1 - i / N;
    for (const s of [1, -1]) { const X = ux * s * 0.62, Z = uz * s * 0.62, nx = -uz * s * 0.02, nz = ux * s * 0.02; m.quad([[x - X + nx, y, z - Z + nz], [x + X + nx, y, z + Z + nz], [x + X + nx, y + 0.31, z + Z + nz], [x - X + nx, y + 0.31, z - Z + nz]], [-uz * s, 0, ux * s], [[0, v0], [1, v0], [1, v1], [0, v1]], [BRANCO, BRANCO, BRANCO, BRANCO]); }
  });
  const o = new T.Mesh(m.geometria(), new T.MeshLambertMaterial({ map: texturaDeRuas(nomes.map(partirNome)), vertexColors: true }));
  o.userData.sua = true; // a imagem é só desta quadra, e some com ela
  return o;
}

// Caixas-d'água, antenas e torres de energia: ficam sempre à vista, porque são elas que se reconhecem de longe
function erguerTorres(cena, { altas, vaos }, { mat, matFio, altos }, relevo) {
  const CELULA = 600, grupos = new Map();
  for (const a of altas) { const k = `${a.tipo}|${Math.floor(a.x / CELULA)}|${Math.floor(a.z / CELULA)}`; grupos.set(k, [...grupos.get(k) ?? [], a]); }
  for (const [k, l] of grupos) espalhar(cena, altos[k.split('|')[0]], l, mat, relevo);
  const fios = [], ponta = ({ x, z, g }, [o, y]) => [x + Math.cos(g) * o, relevo.em(x, z) + y, z - Math.sin(g) * o];
  for (const [a, b] of vaos) for (const c of CABOS) {
    const p = ponta(a, c), q = ponta(b, Math.cos(a.g - b.g) < 0 ? [-c[0], c[1]] : c), barriga = Math.min(3, Math.hypot(a.x - b.x, a.z - b.z) * 0.02);
    for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) fios.push(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - 4 * barriga * t * (1 - t), p[2] + (q[2] - p[2]) * t);
  }
  if (fios.length) cena.add(new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(fios, 3)), matFio));
}
const CABOS = [[-1.7, 15.2], [1.7, 16.8], [-1.7, 18.4]]; // para o lado e altura de onde pende cada cabo da torre

function quatroAguas(parte, c, h) {
  const meio = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], cx = (c[0][0] + c[2][0]) / 2, cz = (c[0][1] + c[2][1]) / 2;
  const b = c.map(([x, z]) => { const l = Math.hypot(x - cx, z - cz); return [x + (x - cx) / l * 0.55, z + (z - cz) / l * 0.55]; });
  const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const [e, f, g, i] = d(b[0], b[1]) > d(b[1], b[2]) ? b : [b[1], b[2], b[3], b[0]]; // e-f é o lado comprido
  const alt = d(f, g) * 0.24, r = d(f, g) / 2 / d(e, f), c1 = meio(e, i, 0.5), c2 = meio(f, g, 0.5), t1 = meio(c1, c2, r), t2 = meio(c1, c2, 1 - r), y = h - 0.02;
  const m = parte('telha', cx, cz), tom = BRANCO, agua = d(f, g) / 2;
  const P = (q, a) => [q[0], y + a, q[1]];
  const lado = (a, b2, topo) => {
    const l = d(a, b2), n = [(b2[1] - a[1]) / l, 0, -(b2[0] - a[0]) / l];
    if ((cx - a[0]) * n[0] + (cz - a[1]) * n[2] > 0) { n[0] *= -1; n[2] *= -1; }
    const N = Math.hypot(alt, agua); n[0] *= alt / N; n[2] *= alt / N; n[1] = agua / N;
    if (topo.length === 1) m.tri([P(a, 0), P(b2, 0), P(topo[0], alt)], n, [[0, 0], [l / 2, 0], [l / 4, agua / 2]], [tom, tom, tom]);
    else m.quad([P(a, 0), P(b2, 0), P(topo[1], alt), P(topo[0], alt)], n, [[0, 0], [l / 2, 0], [(l - agua) / 2, agua / 2], [agua / 2, agua / 2]], [tom, tom, tom, tom]);
  };
  const d3 = parte('detalhe', c[0][0], c[0][1]), k = rgb('#6b4a35'), madeira = [k, k, k, k]; // testeira do beiral e forro
  [[e, f], [f, g], [g, i], [i, e]].forEach(([p, q]) => {
    const l = d(p, q), n = [(q[1] - p[1]) / l, 0, -(q[0] - p[0]) / l];
    if ((cx - p[0]) * n[0] + (cz - p[1]) * n[2] > 0) { n[0] *= -1; n[2] *= -1; }
    d3.quad([[p[0], y - 0.14, p[1]], [q[0], y - 0.14, q[1]], [q[0], y + 0.03, q[1]], [p[0], y + 0.03, p[1]]], n, NADA, madeira);
  });
  d3.quad([e, f, g, i].map(q => [q[0], y - 0.14, q[1]]), [0, -1, 0], NADA, madeira);
  lado(e, f, [t1, t2]); lado(g, i, [t2, t1]); lado(f, g, [t2]); lado(i, e, [t1]);
}

// Leva a textura da peça para uma casa do quadro de plantas: [u, v, largura, altura].
function vestir(g, [u, v, l, a]) {
  const t = g.attributes.uv;
  for (let i = 0; i < t.count; i++) t.setXY(i, u + Math.min(1, Math.max(0, t.getX(i))) * l, v + Math.min(1, Math.max(0, t.getY(i))) * a);
  return g;
}
const RAMO = [0.01, 0.51, 0.48, 0.48], FECHADA = [0.52, 0.51, 0.2, 0.22], CASCA = [0.77, 0.51, 0.2, 0.22], SECO = [0.005, 0.002, 0.49, 0.48], MATO = [0.505, 0.002, 0.49, 0.48];
const galho = (...b) => vestir(barra(...b), CASCA);

// Copa: miolo escuro cercado de ramos soltos. A luz segue o contorno da copa toda, não o de cada ramo.
function copa(bolas, escuro, claro, sorte) {
  const p = [], y0 = Math.min(...bolas.map(b => b[1] - b[3])), y1 = Math.max(...bolas.map(b => b[1] + b[3])), meio = new T.Vector3(0, (y0 + y1) / 2 - 0.8, 0), v = new T.Vector3(), A = new T.Color(escuro), B = new T.Color(claro);
  const sombrear = (g, luz) => {
    const o = g.attributes.position, c = new Float32Array(o.count * 3);
    for (let i = 0; i < o.count; i++) {
      v.fromBufferAttribute(o, i); const k = Math.min(1, Math.max(0, (v.y - y0) / (y1 - y0)));
      _c.copy(A).lerp(B, k).multiplyScalar(luz * (0.75 + 0.35 * k)).toArray(c, i * 3);
      g.attributes.normal.setXYZ(i, ...v.sub(meio).normalize());
    }
    return g.setAttribute('color', new T.BufferAttribute(c, 3));
  };
  for (const [x, y, z, r] of bolas) {
    p.push(sombrear(vestir(new T.IcosahedronGeometry(r * 0.78, 0).scale(1, 0.8, 1).translate(x, y, z), FECHADA), 0.62));
    for (let i = 0, n = Math.round(9 + r * 6); i < n; i++) {
      const h = 1 - 2 * (i + 0.5) / n, a = i * 2.4 + x, q = Math.sqrt(1 - h * h), para = new T.Vector3(Math.cos(a) * q, h * 0.8, Math.sin(a) * q), t = r * (1.15 + sorte() * 0.4);
      const g = new T.PlaneGeometry(t, t).toNonIndexed().rotateZ(sorte() * 6.3);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), para.clone().add(new T.Vector3(sorte() - 0.5, sorte() - 0.5, sorte() - 0.5).multiplyScalar(1.1)).normalize()));
      p.push(sombrear(vestir(g.translate(x + para.x * r * 0.78, y + para.y * r * 0.78, z + para.z * r * 0.78), RAMO), 0.85 + sorte() * 0.35));
    }
  }
  return p;
}

function modelosDeArvore(sorte) {
  const T1 = '#857d72';
  const larga = (e, c) => juntar([galho([0, 0, 0], [0.12, 2.1, 0.05], 0.24, T1, 0.16), galho([0.1, 2, 0], [1.5, 3.7, 0.5], 0.11, T1, 0.05), galho([0.1, 2, 0], [-1.3, 3.6, -0.6], 0.11, T1, 0.05), galho([0.1, 2, 0], [0.2, 3.9, -1.1], 0.09, T1, 0.04), galho([0.1, 2, 0], [-0.2, 3.8, 1.2], 0.09, T1, 0.04),
    ...copa([[0, 4.7, 0, 1.55], [1.7, 4.1, 0.5, 1.15], [-1.6, 4.05, -0.6, 1.2], [0.2, 4.1, -1.6, 1.05], [-0.2, 4.0, 1.6, 1.1]], e, c, sorte)], ['uv']);
  const alta = (e, c) => juntar([galho([0, 0, 0], [0.05, 2.8, 0], 0.2, T1, 0.13), galho([0, 2.6, 0], [0.7, 4.2, 0.3], 0.09, T1, 0.04), galho([0, 2.6, 0], [-0.7, 4, -0.2], 0.09, T1, 0.04),
    ...copa([[0, 5.6, 0, 1.3], [0.75, 4.4, 0.4, 1.2], [-0.8, 4.3, -0.3, 1.2], [0.1, 3.9, -0.7, 0.95]], e, c, sorte)], ['uv']);
  // `torto`: quanto o vento da praia deitou o tronco
  const palma = (tronco, torto, verdes, grosso, cocos) => {
    const eixo = t => [torto * 0.78 * t ** 1.7, t * 8.1, 0], raio = t => (0.15 + 0.13 * (1 - t) ** 4) * grosso, pecas = [], seco = '#a08a58';
    for (let k = 0; k < 9; k++) pecas.push(galho(eixo(k / 9), eixo((k + 1) / 9), raio(k / 9) * 1.1, k % 2 ? tronco : `#${_c.set(tronco).multiplyScalar(0.82).getHexString()}`, raio((k + 1) / 9) * 0.94)); // gomos do tronco
    const [cx, cy] = eixo(1);
    pecas.push(galho([cx, cy - 0.7, 0], [cx, cy + 0.35, 0], 0.17 * grosso + 0.04, torto ? '#8b7448' : '#7f9a55', 0.09));
    for (let i = 0; i < (cocos ? 7 : 0); i++) pecas.push(vestir(new T.IcosahedronGeometry(0.15, 0).scale(1, 1.2, 1).translate(cx + Math.cos(i * 2.2) * 0.3, cy - 0.28 - i % 3 * 0.16, Math.sin(i * 2.2) * 0.3), CASCA)), pintar(pecas.at(-1), i % 3 ? '#7d8a3c' : '#94803f');
    for (let i = 0; i < 22; i++) { // três voltas de folhas: as novas em pé, as do meio em arco e as velhas caídas, uma ou outra seca
      const a = i * 2.4 + sorte() * 0.25, f = i / 21, L = 2.7 + sorte() * 0.8, sobe = 1.25 - 1.35 * f + sorte() * 0.15, peso = 0.55 + 0.75 * f, velha = i > 18, larg = 0.5, pos = [], uv = [], cor = [], nor = [], N = 6;
      const q = k => { const t = k / N, g = sobe - t * peso * 1.5; let x = 0, y = 0; for (let j = 0; j < 8; j++) { const w = sobe - (j + 0.5) / 8 * t * peso * 1.9; x += Math.cos(w); y += Math.sin(w); } return [cx + Math.cos(a) * x / 8 * t * L, cy + 0.2 + y / 8 * t * L, Math.sin(a) * x / 8 * t * L, t, g]; };
      for (let k = 0; k < N; k++) for (const s of [-1, 1]) {
        // O folíolo pende dos dois lados da nervura
        const [A, B] = [q(k), q(k + 1)], fora = P => { const l = larg * (1 - 0.25 * P[3]), d = 0.22 + 0.3 * f; return [P[0] - Math.sin(a) * l * s, P[1] - d, P[2] + Math.cos(a) * l * s, P[3]]; };
        for (const [P, v] of [[A, 0], [B, 0], [fora(B), 1], [A, 0], [fora(B), 1], [fora(A), 1]]) { pos.push(P[0], P[1], P[2]); uv.push(0.503 + P[3] * 0.49, 0.875 + v * s * 0.12); nor.push(Math.cos(a) * 0.5 - Math.sin(a) * s * v * 0.3, 0.9 - 0.5 * f, Math.sin(a) * 0.5 + Math.cos(a) * s * v * 0.3); cor.push(...rgb(velha ? seco : verdes[i % 2], (0.62 + P[3] * 0.4) * (1.08 - 0.35 * f))); }
      }
      const g = new T.BufferGeometry();
      for (const [n, d, t] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', cor, 3]]) g.setAttribute(n, new T.Float32BufferAttribute(d, t));
      pecas.push(g);
    }
    return juntar(pecas, ['uv']);
  };
  // Touceira: tufos soltos numa roda, com a luz de quem olha para o céu e a base escura
  const touceira = (casa, L, A, baixo, alto) => juntar(Array.from({ length: 9 }, (_, i) => {
    const t = 0.55 + sorte() * 0.7, g = new T.PlaneGeometry(L * t, A * t).toNonIndexed().translate(0, A * t / 2 - 0.03, 0).rotateY(i * 1.26 + sorte() * 0.5).translate((sorte() - 0.5) * 2.6, 0, (sorte() - 0.5) * 2.6);
    vestir(g, casa); g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: 6 }, (_, k) => rgb(g.attributes.position.getY(k) > 0.05 ? alto : baixo)).flat(), 3));
    for (let k = 0; k < 6; k++) g.attributes.normal.setXYZ(k, 0, 1, 0);
    return g;
  }), ['uv']);
  const moita = juntar(copa([[0, 0.35, 0, 0.6], [0.6, 0.25, 0.3, 0.42]], '#6f7d3f', '#b0b266', sorte), ['uv']);
  return [larga('#5f8240', '#9dbb62'), alta('#557a45', '#90b061'), larga('#d09a2c', '#f3c945'), larga('#c06a96', '#e59abb'), palma('#b8ad9a', 0, ['#56773a', '#6d8b47'], 1), moita, larga('#b9b8a4', '#f7f5ec'), larga('#7566a8', '#ab9bd6'), larga('#a8402a', '#e8643a'), palma('#94826c', 2.2, ['#647f38', '#7f9549'], 0.75, true),
    juntar([galho([0, 0, 0], [0.1, 3, 0], 0.24, T1, 0.14), ...copa([[0, 4.6, 0, 2.2]], '#4f7638', '#8fb058', sorte)], ['uv']), touceira(SECO, 0.95, 0.75, '#b5ab74', '#f3ecb8'), touceira(MATO, 0.7, 0.42, '#7d8a4a', '#c3cf86'),
    juntar([...copa([[-0.33, 0.56, 0, 0.17], [0.02, 0.6, 0.02, 0.2], [0.35, 0.56, 0, 0.17]], '#4f7638', '#9dbb62', sorte), ...Array.from({ length: 9 }, (_, i) => pintar(vestir(new T.IcosahedronGeometry(0.035 + sorte() * 0.02, 0).translate(-0.45 + i * 0.112, 0.7 + sorte() * 0.13, (sorte() - 0.5) * 0.36), RAMO), i % 3 ? '#e0556f' : '#f4d9a0'))], ['uv'])];
}

// Onde a moto está, visto da câmera de cima. Zero na câmera da rua.
export const MOTO_VISTA = { value: new T.Vector3() };

// O que está entre a câmera e a moto se desfaz em pontinhos, para não tapar o caminho
const ABRIR = 'float some = smoothstep(5., 9., length(vViewPosition)), ateMoto = length(motoVista);\nif (ateMoto > 0.) { vec3 r = motoVista / ateMoto; float k = dot(-vViewPosition, r); if (k < ateMoto - RENTE) some = min(some, smoothstep(2.5, 5.5, length(-vViewPosition - r * k))); }\nif (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) > some) discard;';

const FOLHAS = (some = true) => { // planta rasteira não tapa a vista, então não se desfaz de perto
  const m = new T.MeshLambertMaterial({ color: '#e0cdc6', map: texturaPlantas(), vertexColors: true, side: T.DoubleSide, alphaTest: 0.4 });
  // As duas faces do ramo recebem a mesma luz: sem isto metade das folhas fica preta
  m.onBeforeCompile = s => { s.uniforms.motoVista = MOTO_VISTA; s.fragmentShader = ('uniform vec3 motoVista;\n' + s.fragmentShader).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
    .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n${some ? ABRIR.replace('RENTE', '.3') : ''}`); };
  m.customProgramCacheKey = () => some ? 'folhas' : 'rasteiras';
  return m;
};

function espalhar(cena, geo, lista, mat, relevo, somem, ate, sombra = true) {
  const blocos = new Map(), m = new T.Matrix4(), q = new T.Quaternion();
  for (const a of lista) { const k = somem ? `${Math.floor(a.x / MIUDO)}|${Math.floor(a.z / MIUDO)}` : ''; if (!blocos.has(k)) blocos.set(k, []); blocos.get(k).push(a); }
  for (const [k, l] of blocos) {
    const o = new T.InstancedMesh(geo, mat, l.length), [i, j] = k.split('|');
    l.forEach((a, n) => o.setMatrixAt(n, m.compose(new T.Vector3(a.x, a.y ?? relevo.em(a.x, a.z), a.z), q.setFromEuler(new T.Euler(0, a.g, 0)), new T.Vector3().setScalar(a.s ?? 1))));
    o.castShadow = sombra; o.receiveShadow = true;
    somem?.push({ o, x: (+i + 0.5) * MIUDO, z: (+j + 0.5) * MIUDO, ate });
    cena.add(o);
  }
}

const MOITA = 5, PALMEIRA = 4, COQUEIRO = 9, DA_MATA = 10, CAPIM = 11, FLOREIRA = 13, // a da mata é leve: são centenas à vista
  FLOR = { 4: 2, 5: 3, 6: 6, 7: 7, 8: 8 }; // modelo de cada cor de flor; os algarismos são os de `especies`, no mapa
function plantar(cena, mapa, { modelos, folhas, rasteiras, quadras, agua }, terreno, sorte, lugares, somem, perto, pes) {
  const por = modelos.map(() => []);
  // Canteiro sem árvore no mapa ganha algumas inventadas, no meio dele
  const noCanteiro = mapa.canteiros.flatMap(([a, , [x, z], d]) => Math.hypot(d[0] - a[0], d[1] - a[1]) > 0.8 && sorte() < 0.15 && !mapa.arvores.some(o => Math.hypot(o[0] - x, o[1] - z) < 15) ? [[x, z, '0']] : []);
  for (const [x, z, e] of [...mapa.arvores, ...noCanteiro]) {
    if (terreno.em(x, z) & (RUA | SOLIDO) || lugares.some(l => Math.hypot(l.x - x, l.z - z) < 8)) continue; // não esconde os marcos
    const beira = agua.some(a => Math.hypot(a[0] - x, a[1] - z) < 22), s = sorte();
    // Sem espécie no mapa, o jogo inventa. Das que dão flor, metade está florida.
    const tipo = e === '0' && terreno.naPraia(x, z) ? s < 0.93 ? COQUEIRO : 0 : e === '0' ? s < (beira ? 0.42 : 0.12) ? PALMEIRA : s < 0.62 ? 0 : s < 0.86 ? 1 : s < 0.95 ? 2 : 3 : e === '2' || e === '3' ? PALMEIRA : FLOR[e] && s < 0.5 ? FLOR[e] : s < 0.8 ? 0 : 1;
    por[tipo].push({ x, z, g: sorte() * 6.3, s: e === '2' ? 1.4 + sorte() * 0.4 : 0.8 + sorte() * 0.5 }); // a palmeira-imperial passa de 12 m
  }
  // Quintais: árvores inventadas nos vazios das quadras e, quando há foto, só onde ela vê planta. Mais tentativas, mesmo limite.
  for (let i = 0, n = 0; i < (terreno.verde ? 200 : 42) && n < 42; i++) {
    const x = mapa.x + (sorte() - 0.5) * QUADRA, z = mapa.z + (sorte() - 0.5) * QUADRA;
    if (terreno.temVerde(x, z) && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([a, b]) => terreno.em(x + a, z + b) === 0)) { n++; por[sorte() < 0.12 ? 4 : sorte() < 0.6 ? 0 : 1].push({ x, z, g: sorte() * 6.3, s: 0.7 + sorte() * 0.4 }); }
  }
  // Onde o satélite vê mata, árvores juntas; onde vê mato, moitas
  const { lado } = terreno.chao, meia = QUADRA / 2;
  for (let a = lado / 2 - meia; a < meia; a += lado) for (let b = lado / 2 - meia; b < meia; b += lado) {
    const c = terreno.chaoEm(mapa.x + a, mapa.z + b);
    if (c !== '1' && c !== '2') continue;
    if (terreno.naPraia(mapa.x + a, mapa.z + b)) { // mato rasteiro da praia
      for (let i = 0; i < 2; i++) { const x = mapa.x + a + (sorte() - 0.5) * lado, z = mapa.z + b + (sorte() - 0.5) * lado; if ([[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([i, j]) => terreno.em(x + i, z + j) === VERDE)) por[MOITA].push({ x, z, g: sorte() * 6.3, s: 0.45 + sorte() * 0.5 }); }
      continue;
    }
    if (sorte() < 0.4) continue;
    const x = mapa.x + a + (sorte() - 0.5) * lado, z = mapa.z + b + (sorte() - 0.5) * lado;
    // No mato, uma ou outra árvore onde a foto vê planta: a moita some de longe, e o pasto parecia um vazio
    const arvore = c === '1' && terreno.temVerde(x, z) && sorte() < 0.25;
    // A mata que o satélite vê fica também dentro de parque e bosque, menos onde o mapa já marca as árvores
    const chao = c === '2' && !mapa.arvores.some(o => Math.hypot(o[0] - x, o[1] - z) < 7) ? VERDE : 0;
    if ([[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([i, j]) => !(terreno.em(x + i, z + j) & ~chao))) por[arvore ? DA_MATA : c === '1' ? MOITA : chao ? DA_MATA : sorte() < 0.6 ? 0 : 1].push({ x, z, g: sorte() * 6.3, s: (0.7 + sorte() * 0.6) * (chao ? 1.5 : 1) });
  }
  // Capim nos terrenos vazios, em manchas. Sorteio próprio, para não mudar o resto da quadra.
  const s = sorteio(Math.abs(mapa.x * 31 + mapa.z) + 5), MANCHA = { 0: 0.75, 1: 0.88, 2: 0.65, 4: 0.68 };
  for (let a = -meia; a < meia; a += 4) for (let b = -meia; b < meia; b += 4) {
    const x = mapa.x + a + s() * 4, z = mapa.z + b + s() * 4, onda = Math.sin(x * 0.13 + Math.sin(z * 0.09) * 2) * Math.sin(z * 0.11 + Math.sin(x * 0.07) * 2);
    if (s() > (MANCHA[terreno.chaoEm(x, z)] ?? 0) + onda * 0.25 || [[0, 0], [1.6, 1.6], [-1.6, 1.6], [1.6, -1.6], [-1.6, -1.6]].some(([i, j]) => terreno.em(x + i, z + j) & ~VERDE)) continue;
    if (terreno.em(x, z)) { if (!terreno.naPraia(x, z) && !quadras.some(v => dentro(v.p, x, z))) por[CAPIM + 1].push({ x, z, g: s() * 6.3, s: 0.4 + s() * 0.4 }); } // no gramado, só o rasteiro
    else por[CAPIM + (s() < (terreno.temVerde(x, z) ? 0.65 : 0.25))].push({ x, z, g: s() * 6.3, s: 0.6 + s() * 0.8 });
  }
  por[CAPIM + 1].push(...pes);
  por.forEach((l, i) => l.length && espalhar(cena, modelos[i], l, i < CAPIM ? folhas : rasteiras, terreno.relevo, i === MOITA || i >= CAPIM ? somem : null, i >= CAPIM ? perto * 0.9 : perto, i < CAPIM));
}

// Postes com fios, lixeiras, bancos, jardineiras, orelhões, placas e caixas-d'água.
function modelosDeMoveis(noite) {
  // Mesa de plástico com quatro cadeiras
  const mesa = cor => juntar([peca('caixa', [0.75, 0.05, 0.75], [0, 0.72, 0], cor), peca('caixa', [0.1, 0.7, 0.1], [0, 0.35, 0], cor), peca('caixa', [0.5, 0.04, 0.5], [0, 0.02, 0], cor),
    ...[0, 90, 180, 270].flatMap(g => [peca('caixa', [0.44, 0.05, 0.42], [0, 0.44, 0.75], cor), peca('caixa', [0.44, 0.42, 0.05], [0, 0.68, 0.96], cor), ...[-0.19, 0.19].map(x => peca('caixa', [0.05, 0.44, 0.4], [x, 0.22, 0.75], cor))].map(q => q.rotateY(g * Math.PI / 180)))]);
  // Peça repetida às centenas: poucas faces
  const aro = (r, grosso, pos, hex, eixo) => pintar(new T.TorusGeometry(r, grosso, 4, 12).toNonIndexed()[eixo === 'x' ? 'rotateY' : 'rotateX'](eixo === 'z' ? 0 : Math.PI / 2).translate(...pos), hex);
  const gomo = (tam, pos, hex, faces = 0) => pintar(new T.IcosahedronGeometry(1, faces).scale(...tam).translate(...pos), hex);
  const CONCRETO = '#a5a39c', FERRO = '#4a5054', MADEIRA = '#8a5f3c';
  const fustes = [barra([0, 0, 0], [0, 8.4, 0], 0.16, CONCRETO, 0.1), peca('caixa', [1.9, 0.12, 0.1], [0, 7.9, 0.1], '#7d6a55'), ...[-0.85, 0.35, 0.85].map(x => peca('cilindro', [0.04, 0.05, 0.16], [x, 8.03, 0.1], '#c9c4b8')), peca('caixa', [0.2, 0.3, 0.12], [0, 3.1, 0.18], '#8f9499')].map((g, i) => i && i < 5 ? g.rotateY(Math.PI / 2) : g);
  // Chapa de placa com `n` lados: 8 no "pare", 3 (de ponta para baixo) na preferência
  const chapa = (n, r, z, hex) => tubo([[0, 0, 0, r], [0, 0, z, r]], hex, n).rotateZ(n === 8 ? Math.PI / 8 : -Math.PI / 2).translate(0, 2.45, 0);
  const cabeca = (x, y) => [peca('caixa', [0.4, 1.16, 0.22], [x, y - FOCO, 0.03], '#1f2224'), ...[0, 1, 2].map(k => peca('esfera', [0.12, 0.12, 0.05], [x, y - k * FOCO, 0.14], '#3a3f42'))];
  const semaforo = s => juntar([barra([0, 0, 0], [0, 5.7, 0], 0.09, '#6e7578', 0.07), barra([0, 5.6, 0], [-2.7 * s, 5.75, 0], 0.05, '#6e7578'), ...cabeca(-2.7 * s, 5.45), ...cabeca(0, 3.35)]);
  fustes.push(...[2.9, 5.95, 7.62].map(y => pintar(new T.CylinderGeometry(0.165, 0.17, 0.07, 10, 1, true).toNonIndexed().translate(0, y, 0), '#6f7375')), peca('caixa', [0.2, 0.12, 0.03], [0, 2.5, 0.15], '#d9b13a'), aro(0.24, 0.025, [0.18, 5.7, 0.07], '#24262a', 'x'), barra([0.12, 0, 0.06], [0.1, 3, 0.06], 0.022, '#8f9499'));
  const luminaria = [barra([0, 6.6, 0], [0, 7.12, 0.9], 0.04, '#8b8f92'), barra([0, 7.12, 0.9], [0, 7.24, 1.7], 0.04, '#8b8f92'), gomo([0.15, 0.07, 0.38], [0, 7.25, 1.92], '#9ba0a2'), gomo([0.11, 0.05, 0.28], [0, 7.2, 1.95], '#f1efe2')];
  const transformador = [peca('cilindro', [0.28, 0.28, 0.8], [0, 6.9, 0.45], '#8d9598'), ...[-0.12, 0.12].map(x => peca('cilindro', [0.03, 0.04, 0.2], [x, 7.4, 0.45], '#6b4a35'))];
  // Sujeira e desgaste pela posição na própria peça: o móvel é uma cópia repetida, sem lugar no mundo dentro do desenho
  const gasto = (conta, chave) => {
    const m = new T.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vPeca;\nvoid main() {').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPeca = position;');
      s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vPeca;\n${RUIDO}\nvoid main() {`).replace('#include <color_fragment>', `#include <color_fragment>\nfloat lado = vPeca.x * 1.3 + vPeca.z; diffuseColor.rgb *= ${conta};`);
    };
    m.customProgramCacheKey = () => chave;
    return m;
  };
  const mat = gasto('1.08 - .3 * ruido(vec2(lado * 13., vPeca.y * 1.1)) - .16 * ruido(vec2(lado * 31., vPeca.y * 27.)) - .22 * smoothstep(.45, 0., vPeca.y)', 'movel');
  const matSolto = gasto('1.12 - .3 * ruido(vPeca.xz * 9. + vPeca.y * 5.) - .28 * ruido(vPeca.xz * 47. + vPeca.y * 39.) - .14 * smoothstep(.1, 0., vPeca.y)', 'solto');
  const acaso = sorteio(9), TIJOLO = ['#b0785f', '#a06a52', '#b98a72'], VERDE_LIXO = '#3c6b4c';
  // Pedra e monte de areia são meias bolas tortas que acabam no chão: ele não esconde o que passa para baixo
  const monte = (x, z, [a, b, c], hex, torto) => {
    const g = new T.SphereGeometry(1, 16, 7, 0, 6.2832, 0, 1.5708), p = g.attributes.position, f = acaso() * 6;
    for (let i = 0; i < p.count; i++) { const [X, Y, Z] = [p.getX(i), Math.max(0, p.getY(i)), p.getZ(i)], w = Math.atan2(Z, X), k = 1 + torto * (Math.sin(w * 3 + f) + 0.6 * Math.sin(w * 5 + f * 2 + Y * 4)); p.setXYZ(i, X * a * k, Y ** (torto < 0.1 ? 1.5 : 1) * b, Z * c * k); }
    g.computeVertexNormals();
    return pintar(g.toNonIndexed().translate(x, 0, z), hex);
  }, pedra = (x, z, r, hex) => monte(x, z, [r, r * 0.75, r * 0.85], hex, 0.12);
  // Pano do guarda-sol, em oito gomos de duas cores, visto por cima e por baixo
  const guarda = (x, y, z, raio, cores) => [1, -1].map(s => { const g = new T.ConeGeometry(raio, 0.42, 8, 1, true).toNonIndexed(), a = g.attributes.position.array; if (s < 0) for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) [a[i + k], a[i + 3 + k]] = [a[i + 3 + k], a[i + k]]; g.computeVertexNormals(); return pintar(g.translate(x, y + 0.21, z), t => cores[(t >> 1) % 2]); });
  const cadeiras = cor => [-0.62, 0.62].flatMap(x => [peca('caixa', [0.5, 0.04, 0.46], [x, 0.43, -0.1], cor), peca('caixa', [0.5, 0.5, 0.04], [x, 0.7, -0.38], cor, [-14, 0, 0]), ...[-0.23, 0.23].flatMap(d => [barra([x + d, 0, 0.1], [x + d, 0.43, 0.1], 0.016, FERRO), barra([x + d, 0, -0.34], [x + d, 0.43, -0.34], 0.016, FERRO)])]);
  const LUZ_DO_POSTE = '#ffd592', acesos = noite && {
    lampada: peca('caixa', [0.18, 0.04, 0.46], [0, 7.14, 1.95], '#ffffff'), matLampada: new T.MeshBasicMaterial({ color: LUZ_DO_POSTE }),
    clarao: new T.MeshBasicMaterial({ map: texturaClarao(), color: LUZ_DO_POSTE, vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false, blending: T.AdditiveBlending, fog: false }),
  };
  // Treliça de `n` andares, que afina de `r0` para `r1`: pernas, escoras e, se pedir, travessas
  const vara = (a, b, r, hex) => tubo([[...a, r], [...b, r]], hex, 3), trelica = (n, alto, r0, r1, grosso, cor, trava) => Array.from({ length: n }, (_, i) => {
    const Q = [[1, 1], [-1, 1], [-1, -1], [1, -1]], em = (j, k) => { const r = r0 + (r1 - r0) * j / n, [x, z] = Q[k % 4]; return [x * r, alto * j / n, z * r]; };
    return Q.flatMap((_, k) => [vara(em(i, k), em(i + 1, k), grosso, cor(i)), vara(em(i, k + i % 2), em(i + 1, k + 1 - i % 2), grosso * 0.6, cor(i)), ...trava ? [vara(em(i + 1, k), em(i + 1, k + 1), grosso * 0.6, cor(i))] : []]);
  }).flat(), ACO = '#9ba1a4';
  const altos = {
    antena: juntar([...trelica(7, 38, 1.1, 0.4, 0.07, i => i % 2 ? '#e8e6df' : '#c2483a', true), ...[0, 120, 240].flatMap(g => [31, 35].map(y => peca('caixa', [0.32, 1.9, 0.16], [0, y, 0.85], '#e9e9e4').rotateY(g * Math.PI / 180))), peca('cilindro', [0.6, 0.6, 0.35], [0, 27, 0.8], '#dfe1e0', [90, 0, 0]), barra([0, 38, 0], [0, 41, 0], 0.04, ACO)]),
    torre: juntar([...trelica(5, 20, 0.85, 0.28, 0.06, () => ACO), ...CABOS.flatMap(([o, y]) => [vara([0, y + 0.5, 0], [o, y + 0.5, 0], 0.06, ACO), vara([0, y + 1.1, 0], [o, y + 0.5, 0], 0.035, ACO), barra([o, y, 0], [o, y + 0.5, 0], 0.07, '#7a5a48')])]),
    reservatorio: juntar([...[[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => peca('caixa', [0.4, 12, 0.4], [x * 1.3, 6, z * 1.3], CONCRETO)), ...[4, 8].flatMap(y => [peca('caixa', [2.6, 0.3, 0.25], [0, y, 1.3], CONCRETO), peca('caixa', [2.6, 0.3, 0.25], [0, y, -1.3], CONCRETO), peca('caixa', [0.25, 0.3, 2.6], [1.3, y, 0], CONCRETO), peca('caixa', [0.25, 0.3, 2.6], [-1.3, y, 0], CONCRETO)]), peca('cilindro', [2.9, 2.5, 0.9], [0, 12.2, 0], '#b9b6ac'), peca('cilindro', [2.9, 2.9, 3.6], [0, 14.4, 0], '#d5d2c7'), peca('cilindro', [0.5, 3, 0.7], [0, 16.5, 0], '#b9b6ac'), barra([1.6, 0, 0], [1.6, 12, 0], 0.09, '#6f8fa8')]),
  };
  const VERMELHO = '#b8433a', AZUL = '#3a6ea5', AMARELO = '#e3b341';
  return { acesos, altos, mat, matSolto, matFio: new T.LineBasicMaterial({ color: '#24262a', transparent: true, opacity: 0.75 }), modelos: {
    mesaVermelha: mesa('#b8433a'), mesaPreta: mesa('#4d4844'),
    poste: juntar([...fustes, ...luminaria]), posteCarregado: juntar([...fustes, ...luminaria, ...transformador]),
    lixeira: juntar([barra([0, 0, -0.03], [0, 1.12, -0.03], 0.035, FERRO), peca('cilindro', [0.2, 0.155, 0.52], [0, 0.7, 0.2], VERDE_LIXO), ...[0.5, 0.86].map(y => peca('cilindro', [0.21, 0.21, 0.035], [0, y, 0.2], '#2f553d')), peca('esfera', [0.205, 0.13, 0.205], [0, 0.97, 0.2], VERDE_LIXO), peca('caixa', [0.23, 0.075, 0.05], [0, 1.0, 0.375], '#121814'), peca('caixa', [0.12, 0.05, 0.12], [0, 0.8, 0], FERRO), peca('caixa', [0.15, 0.15, 0.012], [0, 0.68, 0.385], '#dfe5dc')]),
    tijolos: juntar(Array.from({ length: 17 }, (_, i) => { // tijolo de oito furos
      const x = (i % 5 - 2) * 0.21 + (acaso() - 0.5) * 0.03, y = 0.07 + Math.floor(i / 5) * 0.145, z = (acaso() - 0.5) * 0.07;
      return [peca('caixa', [0.19, 0.14, 0.29], [x, y, z], TIJOLO[i % 3]), ...[-0.045, 0.045].flatMap(a => [-0.032, 0.032].map(b => peca('caixa', [0.06, 0.045, 0.004], [x + a, y + b, z + 0.146], '#4a2c20')))];
    }).flat()),
    areia: juntar([monte(0, 0, [0.95, 0.5, 0.62], '#cdb78e', 0.05), monte(0.6, 0.15, [0.55, 0.24, 0.42], '#c4ad83', 0.06), pedra(-0.8, 0.35, 0.09, '#8d877c'), pedra(1.1, -0.1, 0.07, '#979084')]),
    pedras: juntar([pedra(0, 0, 0.24, '#8f887c'), pedra(0.42, 0.16, 0.15, '#9b9385'), pedra(-0.3, 0.32, 0.11, '#857e72'), pedra(0.2, -0.4, 0.08, '#a19a8d')]),
    banqueta: juntar([peca('cilindro', [0.17, 0.17, 0.05], [0, 0.74, 0], MADEIRA), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => barra([x * 0.17, 0, z * 0.17], [x * 0.09, 0.73, z * 0.09], 0.018, '#6d4a30')), aro(0.17, 0.012, [0, 0.28, 0], FERRO, 'y')]),
    cocos: juntar(Array.from({ length: 8 }, (_, i) => gomo([0.105, 0.125, 0.105], [[-0.32, -0.11, 0.1, 0.31, -0.21, 0, 0.2, 0][i], i < 4 ? 0.11 : i < 7 ? 0.28 : 0.44, (i % 2) * 0.04], ['#6d8a3c', '#7d9646', '#62803a'][i % 3], 1))),
    banco: juntar([...[-0.18, 0, 0.18].map(z => peca('caixa', [1.6, 0.045, 0.13], [0, 0.46, z], MADEIRA)), ...[0.66, 0.84].map(y => peca('caixa', [1.6, 0.13, 0.04], [0, y, -0.29], MADEIRA)), ...[-0.65, 0.65].flatMap(x => [peca('caixa', [0.06, 0.44, 0.42], [x, 0.22, 0], FERRO), peca('caixa', [0.05, 0.55, 0.04], [x, 0.7, -0.26], FERRO)])]),
    jardineira: juntar([pintar(new T.CylinderGeometry(0.78, 0.68, 0.4, 4).toNonIndexed().rotateY(Math.PI / 4).scale(1, 1, 0.46).translate(0, 0.23, 0), '#a9a294'), ...[-0.24, 0.24].map(z => peca('caixa', [1.18, 0.06, 0.07], [0, 0.45, z], '#bbb4a6')), ...[-0.555, 0.555].map(x => peca('caixa', [0.07, 0.06, 0.42], [x, 0.45, 0], '#bbb4a6')), peca('caixa', [1.06, 0.02, 0.44], [0, 0.43, 0], '#4a3a2b')]),
    orelhao: juntar([barra([0, 0, -0.2], [0, 1.6, -0.2], 0.05, FERRO), pintar(new T.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, 1.9).toNonIndexed().scale(1, 1.15, 0.9).translate(0, 1.72, 0), '#2f6fa8'), peca('caixa', [0.26, 0.4, 0.14], [0, 1.42, -0.16], '#d9d9d2')]),
    // Ponto de ônibus: teto curvo, banco e a placa azul
    abrigo: juntar([...[-1.35, 1.35].flatMap(x => [barra([x, 0, -0.55], [x, 2.35, -0.55], 0.04, FERRO), barra([x, 2.35, -0.55], [x, 2.5, 0.55], 0.03, FERRO)]), ...[-0.42, 0, 0.42].map((z, i) => peca('caixa', [3, 0.05, 0.46], [0, [2.4, 2.5, 2.54][i], z], '#3f6f8f', [[-16, -8, -2][i], 0, 0])),
      peca('caixa', [2.7, 0.9, 0.03], [0, 1.45, -0.56], '#aab7b8'), peca('caixa', [2.7, 0.05, 0.05], [0, 1.92, -0.55], FERRO), peca('caixa', [1.9, 0.06, 0.36], [0.2, 0.43, -0.34], MADEIRA), ...[-0.6, 1].map(x => peca('caixa', [0.05, 0.42, 0.3], [x, 0.21, -0.34], FERRO)),
      barra([-1.95, 0, 0.35], [-1.95, 2.6, 0.35], 0.03, '#9aa0a3'), peca('caixa', [0.5, 0.62, 0.03], [-1.95, 2.35, 0.37], '#2f62a0'), peca('caixa', [0.3, 0.24, 0.012], [-1.95, 2.4, 0.39], '#f2f2ec'), peca('caixa', [0.24, 0.1, 0.012], [-1.95, 2.43, 0.4], '#2f62a0'), ...[-0.08, 0.08].map(x => peca('caixa', [0.05, 0.05, 0.012], [-1.95 + x, 2.27, 0.39], '#f2f2ec'))]),
    pipoca: juntar([peca('caixa', [1.1, 0.55, 0.62], [0, 0.72, 0], '#b8433a'), peca('caixa', [1.16, 0.05, 0.68], [0, 1.02, 0], '#e8e2d2'), ...[-0.5, 0.5].flatMap(x => [-0.27, 0.27].map(z => barra([x, 1.02, z], [x, 1.62, z], 0.018, '#c9c4b8'))), peca('caixa', [0.96, 0.3, 0.5], [0, 1.2, 0], '#f0dfa6'), ...Array.from({ length: 14 }, () => gomo([0.07, 0.06, 0.07], [(acaso() - 0.5) * 0.8, 1.36, (acaso() - 0.5) * 0.4], '#f7ecc4')),
      ...[-2, -1, 0, 1, 2].map(i => peca('caixa', [0.25, 0.07, 0.8], [i * 0.25, 1.66, 0], i % 2 ? '#f3efe6' : '#b8433a')), ...[-0.4, 0.4].map(x => aro(0.28, 0.03, [x, 0.3, 0.34], '#2b2d30', 'z')), ...[-0.4, 0.4].flatMap(x => [barra([x - 0.26, 0.3, 0.34], [x + 0.26, 0.3, 0.34], 0.012, FERRO), barra([x, 0.04, 0.34], [x, 0.56, 0.34], 0.012, FERRO)]), ...[-0.4, 0.4].map(x => barra([x, 0, -0.25], [x, 0.46, -0.25], 0.025, FERRO))]),
    coco: juntar([peca('caixa', [1.3, 0.62, 0.7], [0, 0.6, 0], '#3c7a56'), peca('caixa', [1.34, 0.05, 0.74], [0, 0.93, 0], '#e8e2d2'), peca('caixa', [1.32, 0.12, 0.72], [0, 0.6, 0], '#e3b341'), ...[-0.5, 0.5].flatMap(x => [-0.28, 0.28].map(z => barra([x, 0, z], [x, 0.3, z], 0.03, FERRO))), ...Array.from({ length: 11 }, (_, i) => gomo([0.1, 0.12, 0.1], [i < 7 ? -0.5 + i * 0.165 : -0.42 + (i - 7) * 0.2, i < 7 ? 1.06 : 1.22, i % 2 * 0.1], ['#6d8a3c', '#7d9646', '#62803a'][i % 3], 1)), barra([0.45, 0.9, -0.2], [0.45, 2.3, -0.2], 0.025, '#c9c4b8'), ...guarda(0.45, 2.1, -0.2, 1.15, ['#e3b341', '#3c7a56'])]),
    guardaSol: juntar([barra([0, 0, 0], [0, 2.25, 0], 0.022, '#d8d3c6'), ...guarda(0, 2.0, 0, 1.25, ['#c9503c', '#f1ead8']), ...cadeiras('#e8e2d2')]),
    guardaSolAzul: juntar([barra([0, 0, 0], [0, 2.25, 0], 0.022, '#d8d3c6'), ...guarda(0, 2.0, 0, 1.25, ['#2f7fa8', '#e9c24c']), ...cadeiras('#3a7f95')]),
    placa: juntar([barra([0, 0, 0], [0, 2.5, 0], 0.03, '#9aa0a3'), peca('caixa', [0.62, 0.62, 0.025], [0, 2.45, 0.03], '#26282a', [0, 0, 45]), peca('caixa', [0.57, 0.57, 0.03], [0, 2.45, 0.035], '#f0b92c', [0, 0, 45]), peca('esfera', [0.05, 0.05, 0.01], [0, 2.62, 0.052], '#1d1e20'), barra([0, 2.56, 0.052], [0, 2.42, 0.052], 0.03, '#1d1e20'), barra([0, 2.43, 0.052], [-0.1, 2.28, 0.052], 0.02, '#1d1e20'), barra([0, 2.43, 0.052], [0.1, 2.28, 0.052], 0.02, '#1d1e20')]),
    // Sentido da rua: círculo branco de borda vermelha com seta preta
    maoUnica: juntar([barra([0, 0, 0], [0, 2.7, 0], 0.03, '#9aa0a3'), peca('cilindro', [0.36, 0.36, 0.025], [0, 2.45, 0.03], '#c22a24', [90, 0, 0]), peca('cilindro', [0.29, 0.29, 0.03], [0, 2.45, 0.035], '#f6f5f0', [90, 0, 0]), peca('caixa', [0.26, 0.07, 0.012], [0.06, 2.45, 0.055], '#1d1e20'), peca('cone', [0.11, 0.17], [-0.13, 2.45, 0.05], '#1d1e20', [0, 0, 90])]),
    // Praças: mesa de piquenique, aparelhos de ginástica e brinquedos
    piquenique: juntar([peca('caixa', [1.7, 0.08, 0.75], [0, 0.74, 0], '#b7b2a6'), peca('caixa', [0.3, 0.72, 0.5], [0, 0.36, 0], CONCRETO), ...[-0.72, 0.72].flatMap(z => [peca('caixa', [1.6, 0.08, 0.32], [0, 0.44, z], '#b7b2a6'), ...[-0.55, 0.55].map(x => peca('caixa', [0.16, 0.42, 0.26], [x, 0.21, z], CONCRETO))])]),
    ginastica: juntar([...[-0.8, 0.8].map(x => barra([x, 0, 0], [x, 2.15, 0], 0.045, AZUL)), barra([-0.8, 2.1, 0], [0.8, 2.1, 0], 0.03, AMARELO), barra([-0.8, 1.1, 0], [0.8, 1.1, 0], 0.03, AMARELO), barra([0, 0, 0.75], [0, 1.25, 0.75], 0.05, AZUL), barra([-0.35, 1.25, 0.75], [0.35, 1.25, 0.75], 0.03, AMARELO), ...[-0.22, 0.22].flatMap(x => [barra([x, 1.05, 0.75], [x, 0.25, 0.95], 0.025, AZUL), peca('caixa', [0.16, 0.04, 0.34], [x, 0.23, 0.98], '#2f3336')])]),
    brinquedos: juntar([ // balanço de dois lugares e escorregador
      ...[-3.1, -0.7].flatMap(x => [barra([x, 0, -0.9], [x, 2.3, 0], 0.05, VERMELHO), barra([x, 0, 0.9], [x, 2.3, 0], 0.05, VERMELHO)]), barra([-3.1, 2.3, 0], [-0.7, 2.3, 0], 0.05, AMARELO), ...[-2.4, -1.4].flatMap(x => [peca('caixa', [0.46, 0.05, 0.24], [x, 0.5, 0], AZUL), ...[-0.2, 0.2].map(d => barra([x + d, 0.5, 0], [x + d, 2.3, 0], 0.012, FERRO))]),
      ...[1.5, 2.3].flatMap(x => [barra([x, 0, -1.3], [x, 2.1, -1], 0.045, AZUL), barra([x, 0, -0.35], [x, 2.1, -0.45], 0.045, AZUL)]), peca('caixa', [0.9, 0.06, 0.7], [1.9, 1.45, -0.72], AMARELO), ...[0.35, 0.7, 1.05].map(y => barra([1.5, y, -1.25 + y * 0.14], [2.3, y, -1.25 + y * 0.14], 0.025, FERRO)), peca('caixa', [0.6, 0.05, 2.35], [1.9, 0.83, 0.55], VERMELHO, [32, 0, 0]), ...[-0.32, 0.32].map(x => peca('caixa', [0.05, 0.2, 2.35], [1.9 + x, 0.92, 0.55], AMARELO, [32, 0, 0]))]),
    // Posto sem marca: cobertura, bomba e totem com o desenho de uma bomba
    cobertura: juntar([peca('caixa', [12, 0.7, 8], [0, 5.1, 0], '#ece9df'), peca('caixa', [12.06, 0.22, 8.06], [0, 5.1, 0], '#2f7d6b'), ...[-3, 3].map(x => peca('caixa', [0.36, 4.8, 0.36], [x, 2.4, 0], '#cfcabd'))]),
    bomba: juntar([peca('caixa', [2.6, 0.16, 1], [0, 0.08, 0], CONCRETO), ...[-0.75, 0.75].flatMap(x => [peca('caixa', [0.62, 1.55, 0.44], [x, 0.93, 0], '#ece9df'), peca('caixa', [0.64, 0.3, 0.46], [x, 1.62, 0], '#2f7d6b'), ...[-1, 1].flatMap(s => [peca('caixa', [0.42, 0.24, 0.02], [x, 1.32, s * 0.23], '#23303a'), peca('caixa', [0.1, 0.26, 0.09], [x + 0.2, 0.95, s * 0.26], '#24262a'), barra([x + 0.2, 0.84, s * 0.29], [x + 0.05, 0.4, s * 0.31], 0.02, '#24262a')])])]),
    totem: juntar([...[-0.75, 0.75].map(x => barra([x, 0, 0], [x, 5.2, 0], 0.08, '#8f9499')), peca('caixa', [1.9, 2.3, 0.24], [0, 4.4, 0], '#2f7d6b'), ...[-1, 1].flatMap(s => [peca('caixa', [0.62, 1.05, 0.02], [-0.12, 4.45, s * 0.13], '#f4f1e6'), peca('caixa', [0.42, 0.3, 0.02], [-0.12, 4.72, s * 0.145], '#2f7d6b'), peca('caixa', [0.86, 0.12, 0.02], [-0.12, 3.86, s * 0.13], '#f4f1e6'), peca('caixa', [0.09, 0.75, 0.02], [0.38, 4.45, s * 0.13], '#f4f1e6'), peca('caixa', [0.24, 0.09, 0.02], [0.27, 4.12, s * 0.13], '#f4f1e6')])]),
    // Cruz de Santo André, na passagem de nível
    cruz: juntar([barra([0, 0, 0], [0, 2.9, 0], 0.04, '#9aa0a3'), ...[45, -45].flatMap((g, i) => [peca('caixa', [1.25, 0.2, 0.02], [0, 2.6, 0.04 + i * 0.012], '#c22a24', [0, 0, g]), peca('caixa', [1.17, 0.12, 0.02], [0, 2.6, 0.05 + i * 0.012], '#f6f5f0', [0, 0, g])])]),
    posteDaPlaca: juntar([barra([0, 0, 0], [0, 3.15, 0], 0.035, '#8f9499')]),
    semaforo: semaforo(1), semaforoEsquerdo: semaforo(-1),
    pare: juntar([barra([0, 0, 0], [0, 2.7, 0], 0.03, '#9aa0a3'), chapa(8, 0.4, 0.03, '#f6f5f0'), chapa(8, 0.35, 0.04, '#c22a24')]),
    preferencia: juntar([barra([0, 0, 0], [0, 2.7, 0], 0.03, '#9aa0a3'), chapa(3, 0.46, 0.03, '#c22a24'), chapa(3, 0.29, 0.04, '#f6f5f0')]),
    caixaDagua: juntar([peca('cilindro', [0.62, 0.52, 0.85], [0, 0.62, 0], '#3f78a8'), peca('cilindro', [0.2, 0.66, 0.16], [0, 1.12, 0], '#356a96'), peca('caixa', [1.2, 0.2, 1.2], [0, 0.1, 0], '#a9a298'), barra([1.1, 0, 0.3], [1.1, 2.2, 0.3], 0.02, '#9aa0a3'), ...[0, 1, 2, 3].map(i => barra([0.75 + i * 0.05, 1.9 + i * 0.08, 0.3], [1.45 - i * 0.05, 1.9 + i * 0.08, 0.3], 0.012, '#9aa0a3'))]),
  } };
}

const SOLTOS = new Set(['tijolos', 'areia', 'pedras', 'cocos']);
function mobiliar({ cena, mapa, esquinas, moveis: { mat, matSolto, matFio, modelos, acesos }, plantas, entulho, terreno, malha, sorte, telhados, somem, perto }) {
  const por = Object.fromEntries(Object.keys(modelos).map(k => [k, []])), fios = [], vago = (x, z) => !(terreno.em(x, z) & (RUA | SOLIDO | AGUA)), faixas = pares(mapa.faixas);
  por.caixaDagua = telhados;
  const cruzes = malha.filter(n => n.viz.length > 2), esquina = (x, z, d) => cruzes.some(n => Math.hypot(n.x - x, n.z - z) < d);
  for (const r of mapa.ruas) {
    if (!deCarro(r) || r.c === 'service') continue;
    const { lado } = r;
    let ultimo, metros = 8 - 30;
    for (const { x, z, ux, uz } of andar({ p: r.fio }, 30, 8)) {
      metros += 30;
      if (metros > r.comp + 30) break;
      const o = (r.l / 2 + 0.5) * lado, p = { x: x - uz * o, z: z + ux * o, chao: terreno.relevo.em(x - uz * o, z + ux * o), g: Math.atan2(uz * lado, -ux * lado), px: -uz, pz: ux };
      if (!vago(p.x, p.z)) { ultimo = null; continue; }
      if (metros < r.comp) por[sorte() < 0.14 ? 'posteCarregado' : 'poste'].push(p); // o que passa do trecho é só para o fio chegar lá
      if (ultimo) for (const [d, y, barriga] of [[-0.85, 8.1, 0.5], [0.35, 8.1, 0.55], [0.85, 8.1, 0.5], [0.1, 6.1, 0.8], [0.16, 5.9, 0.95]]) {
        let antes;
        for (let k = 0; k <= 8; k++) { // o fio pende entre os postes
          const t = k / 8, q = [ultimo.x + (p.x - ultimo.x) * t + (ultimo.px + (p.px - ultimo.px) * t) * d, ultimo.chao + (p.chao - ultimo.chao) * t + y - 4 * barriga * t * (1 - t), ultimo.z + (p.z - ultimo.z) * t + (ultimo.pz + (p.pz - ultimo.pz) * t) * d];
          if (antes) fios.push(...antes, ...q);
          antes = q;
        }
      }
      ultimo = p;
    }
    if (r.m) for (const { x, z, ux, uz } of andar(r, 60, 13)) { // na calçada da direita, virada para a rua
      const o = r.l / 2 + 0.6, px = x - uz * o, pz = z + ux * o;
      if (vago(px, pz) && !esquina(x, z, r.l / 2 + 4)) por.maoUnica.push({ x: px, z: pz, g: Math.atan2(uz, -ux) });
    }
    if (AVENIDA.has(r.c)) for (const { x, z, ux, uz } of andar(r, 13, 5)) {
      const s = sorte(), k = sorte() < 0.5 ? 1 : -1, o = (r.l / 2 + 0.55) * k, px = x - uz * o, pz = z + ux * o, tipo = s < 0.2 ? 'lixeira' : s < 0.36 ? 'jardineira' : s < 0.46 ? 'banco' : s < 0.5 ? 'orelhao' : null;
      if (!tipo || !vago(px, pz) || esquina(x, z, r.l / 2 + 5) || faixas.some(f => Math.hypot(f[0] - px, f[1] - pz) < 6)) continue;
      por[tipo].push({ x: px, z: pz, g: Math.atan2(-uz * -k, ux * -k) + (tipo === 'orelhao' || tipo === 'banco' ? Math.PI : 0) });
    }
  }
  for (const p of mapa.paradas) { const b = posteDe(p, terreno); if (b) por[p.tipo === 'semaforo' && b.lado < 0 ? 'semaforoEsquerdo' : p.tipo].push(b); }
  for (const m of mapa.moveis) por[m.tipo].push(m);
  for (const e of esquinas) por.posteDaPlaca.push({ x: e.x, z: e.z, g: 0 });
  for (const c of mapa.cenas) if (c.tipo !== 'bola') por[c.tipo === 'guardaSol' && Math.floor(c.h * 9) % 2 ? 'guardaSolAzul' : c.tipo].push({ x: c.x, z: c.z, g: c.h });
  // Sobras de obra rente às paredes e pedras soltas nos terrenos vazios
  const s = sorteio(Math.abs(mapa.x * 17 + mapa.z) + 3);
  for (const e of entulho) por[e.tipo].push({ ...e, s: 0.8 + s() * 0.4 });
  for (let i = 0; i < 26; i++) { const x = mapa.x + (s() - 0.5) * QUADRA, z = mapa.z + (s() - 0.5) * QUADRA; if ([[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([a, b]) => terreno.em(x + a, z + b) === 0)) por.pedras.push({ x, z, g: s() * 6.3, s: 0.5 + s() * 0.8 }); }
  // Mesas do quiosque, na areia entre ele e o calçadão
  for (const { p, quiosque } of mapa.predios) if (quiosque) {
    const v = orientar(pares(p)), cor = sorte() < 0.5 ? 'mesaVermelha' : 'mesaPreta', y = nivelDe({ p }, terreno.relevo) + 1.13;
    v.forEach((a, i) => {
      const { l, n: [nx, , nz] } = plano(a, v[(i + 1) % v.length]), b = v[(i + 1) % v.length], em = (s, d) => [a[0] + (b[0] - a[0]) * s / l + nx * d, a[1] + (b[1] - a[1]) * s / l + nz * d];
      for (let k = 0.7; k < l - 0.5; k += 0.95) { const [x, z] = em(k, 0.55); if (s() < 0.7 && vago(x, z)) por.banqueta.push({ x, z, g: s() * 6.3 }); }
      if (l > 2.4 && s() < 0.6) { const [x, z] = em(l * (0.25 + s() * 0.5), -0.05); por.cocos.push({ x, y, z, g: Math.atan2(nx, nz) }); }
      let ate = 3; while (ate < 15 && !(terreno.em(...em(l / 2, ate)) & RUA)) ate += 0.5;
      if (ate < 15) for (let s = 1.4; s < l - 1; s += 2.8) for (let d = 2.4; d < Math.min(9, ate - 3); d += 2.8) {
        const [x, z] = em(s + sorte() * 0.5, d + sorte() * 0.4);
        if (terreno.em(x, z) === VERDE && !mapa.arvores.some(o => Math.hypot(o[0] - x, o[1] - z) < 1.6)) por[cor].push({ x, z, g: sorte() * 6.3 });
      }
    });
  }
  // Placa de pedestre em cada faixa, na calçada mais próxima
  for (const [x, z] of faixas) for (let d = 3; d < 9; d += 0.5) {
    const i = [0, 1, 2, 3, 4, 5, 6, 7].find(i => terreno.em(x + Math.cos(i * 0.785) * d, z + Math.sin(i * 0.785) * d) === CALCADA);
    if (i !== undefined) { por.placa.push({ x: x + Math.cos(i * 0.785) * d, z: z + Math.sin(i * 0.785) * d, g: Math.round(sorte() * 4) * Math.PI / 2 }); break; }
  }
  for (const [k, l] of Object.entries(por)) if (l.length) espalhar(cena, modelos[k], l, SOLTOS.has(k) ? matSolto : mat, terreno.relevo, /^(poste$|posteC|semaforo|cobertura|totem)/.test(k) ? null : somem, perto);
  if (por.jardineira.length) espalhar(cena, plantas.modelos[FLOREIRA], por.jardineira, plantas.rasteiras, terreno.relevo, somem, perto);
  // De noite a luz do poste é só pintada no chão: uma luz de verdade em cada um pesaria demais no celular
  const postes = [...por.poste, ...por.posteCarregado];
  if (acesos && postes.length) {
    espalhar(cena, acesos.lampada, postes, acesos.matLampada, terreno.relevo);
    const m = Object.assign(new Malha(), { base: null, chao: terreno.relevo }), R = 9, N = 4;
    for (const { x, z, g } of postes) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(p => p.map(v => v / N));
      m.quad(q.map(([u, v]) => [x + Math.sin(g) * 2.6 + (u * 2 - 1) * R, 0, z + Math.cos(g) * 2.6 + (v * 2 - 1) * R]), CIMA, q, [BRANCO, BRANCO, BRANCO, BRANCO]);
    }
    const o = new T.Mesh(m.geometria(), acesos.clarao); o.renderOrder = -36; cena.add(o);
  }
  if (fios.length) cena.add(new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(fios, 3)), matFio));
}

// Viadutos: pista, laje, mureta, faixas e pilares. Têm espessura de verdade, porque se passa por cima e por baixo.
function erguer(cena, terreno, mats, ruas) {
  const { trechos, pista, altas, altura } = terreno.viadutos;
  if (!trechos.length) return;
  const asfalto = new Malha(), concreto = new Malha(), tinta = new Malha(), c = rgb('#b7b3aa'), escuro = rgb('#8a867d'), baixo = rgb('#a9b6cf'), k4 = [c, c, c, c], branca = rgb('#dcdad0'), amarela = rgb('#d9a93a');
  // `baixo` é azulado para sair cinza: a luz que vem do chão é laranja.
  // Direção para o lado em cada ponto, esticada na curva para a pista não abrir. O vizinho pode ser de outra rua, e estar no sentido contrário; na bifurcação não há um só, e a ponta fica reta.
  const lado = t => { const l = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]); return [-(t.b[1] - t.a[1]) / l, (t.b[0] - t.a[0]) / l]; };
  const entre = (n, m) => { if (!m) return n; const k = 1 / Math.max(0.6, 1 + n[0] * m[0] + n[1] * m[1]); return [(n[0] + m[0]) * k, (n[1] + m[1]) * k]; };
  const juntas = new Map(); for (const t of trechos) for (const q of [t.a, t.b]) juntas.set(q, [...juntas.get(q) ?? [], t]);
  const garfos = [...juntas].filter(([, l]) => l.length > 2).map(([q]) => q);
  const vizinho = (t, q) => { const l = juntas.get(q), o = l.length === 2 && l.find(v => v !== t); return o ? lado(o).map(v => (o.a === q) === (t.a === q) ? -v : v) : null; };
  const embaixo = ruas.filter(r => deCarro(r) && !altas.has(r));
  // Este ponto cai na parte da rua de baixo por onde se anda? Na mão única, é a metade da direita: na ponta da rampa as duas se juntam ali
  const emFaixa = (x, z) => embaixo.some(({ p, l, m }) => { for (let k = 2; k < p.length; k += 2) { const [ax, az, bx, bz] = p.slice(k - 2, k + 2), dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), s = ((x - ax) * dx + (z - az) * dz) / d, o = ((z - az) * dx - (x - ax) * dz) / d; if (s >= 0 && s <= d && o < l / 2 && o > (m ? -0.3 : -l / 2)) return true; } return false; });
  let metros = 0;
  trechos.forEach((t, i) => {
    const l = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]), ant = trechos[i - 1], n = lado(t), A = entre(n, vizinho(t, t.a)), B = entre(n, vizinho(t, t.b));
    if (ant?.b !== t.a) metros = 0;
    metros += l;
    if (!t.ponte && Math.max(t.ha - t.ga, t.hb - t.gb) < 0.05) return; // na rua que continua a ponte, o chão já está pintado
    // `s` é o lado e `o`, quanto se entra a partir da borda
    const pontas = [[t.a, A, t.ha, t.ga, t.ma], [t.b, B, t.hb, t.gb, t.mb]].map(([p, N, h, g, m]) => ({ p, N, m, bordas: [-m, m].map(k => altura(h, g, p[0] + N[0] * k, p[1] + N[1] * k)) }));
    const em = (ponta, s, o, y) => { const { p, N, m, bordas: [e, d] } = pontas[ponta], k = s * (m - o); return [p[0] + N[0] * k, e + (d - e) * (k + m) / (2 * m) + y, p[1] + N[1] * k]; }, m = (t.ma + t.mb) / 2;
    const uv = q => [q[0] / 11, q[2] / 11], TIRAS = 6; // em tiras: na ladeira o quadrilátero é torcido, e inteiro ele cobriria a tinta
    for (let k = 0; k < TIRAS; k++) { const [e, d] = [k, k + 1].map(v => ponta => em(ponta, 1, 2 * pontas[ponta].m * v / TIRAS, 0)), topo = [e(0), e(1), d(1), d(0)]; asfalto.quad(topo, CIMA, topo.map(uv), [BRANCO, BRANCO, BRANCO, BRANCO]); }
    const alto = Math.min(t.ha - t.ga, t.hb - t.gb) > 3, fundo = ponta => alto ? -0.9 : (ponta ? t.gb - t.hb : t.ga - t.ha) - 1;
    const junta = s => pista(...[0, 1].map(k => (t.a[k] + t.b[k]) / 2 + n[k] * (m + 0.6) * s));
    for (const s of [1, -1]) {
      const fora = [n[0] * s, 0, n[1] * s];
      concreto.quad([em(0, s, 0, fundo(0)), em(1, s, 0, fundo(1)), em(1, s, 0, 0), em(0, s, 0, 0)], fora, NADA, [escuro, escuro, c, c]);
      // Mureta, aberta onde outra pista se junta a esta. Começa a 0,3 m do chão, onde as faixas da rua do lado já desviam da rampa
      const menor = Math.min(t.ha - t.ga, t.hb - t.gb), baixa = menor < 0.7;
      if (menor < 0.3 || junta(s) || baixa && [0, 1].some(k => { const [x, , z] = em(k, s, 0, 0); return emFaixa(x, z); })) continue;
      // Na ponta baixa o jogo ainda conta o carro como no chão, e só a pista alta segura a borda: ali a mureta é parede
      if (baixa) { const [p, q] = [em(0, s, 0.11, 0), em(1, s, 0.11, 0)]; terreno.linha([p[0], p[2], q[0], q[2]], 0.4, SOLIDO); }
      const d = 0.22, dentro = fora.map(v => -v);
      concreto.quad([em(0, s, 0, 0), em(1, s, 0, 0), em(1, s, 0, 0.8), em(0, s, 0, 0.8)], fora, NADA, k4);
      concreto.quad([em(0, s, d, 0), em(1, s, d, 0), em(1, s, d, 0.8), em(0, s, d, 0.8)], dentro, NADA, k4);
      concreto.quad([em(0, s, 0, 0.8), em(1, s, 0, 0.8), em(1, s, d, 0.8), em(0, s, d, 0.8)], CIMA, NADA, k4);
    }
    if (alto) {
      concreto.quad([em(0, 1, 0, -0.9), em(1, 1, 0, -0.9), em(1, -1, 0, -0.9), em(0, -1, 0, -0.9)], [0, -1, 0], NADA, [baixo, baixo, baixo, baixo]);
      if (metros > 24 && !(terreno.em(...t.a) & AGUA) && embaixo.every(r => r.l / 2 + 1.5 < distancia(r.p, ...t.a))) { // pilar, fora da rua de baixo
        metros = 0;
        const [x, z] = t.a, r = 0.7, q = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
        q.forEach((p, k) => { const w = q[(k + 1) % 4]; concreto.quad([[p[0], t.ga - 0.5, p[1]], [w[0], t.ga - 0.5, w[1]], [w[0], t.ha - 0.9, w[1]], [p[0], t.ha - 0.9, p[1]]], [(p[0] + w[0]) / 2 - x, 0, (p[1] + w[1]) / 2 - z], NADA, [escuro, escuro, c, c]); });
        terreno.poligono(q.flat(), SOLIDO);
      }
    }
    // Pintura como a das ruas do chão: borda contínua, uma linha tracejada entre as faixas e nada na bifurcação
    if (garfos.some(q => [t.a, t.b].some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < m + 6))) return;
    const { n: faixas } = pistas(t.rua), risco = (s, a, b, larg, cor) => tinta.quad([em(0, s, a + larg / 2, 0.02), em(1, s, b + larg / 2, 0.02), em(1, s, b - larg / 2, 0.02), em(0, s, a - larg / 2, 0.02)], CIMA, NADA, [cor, cor, cor, cor]);
    for (const s of [1, -1]) if (!junta(s)) risco(s, 0.5, 0.5, 0.12, branca);
    if (i % 2 && l > 2) for (let k = 1; k < faixas; k++) risco(1, 2 * t.ma * k / faixas, 2 * t.mb * k / faixas, 0.13, !t.rua.m && k * 2 === faixas ? amarela : branca);
  });
  const abrir = mat => { const antes = mat.onBeforeCompile; mat.onBeforeCompile = s => { antes?.call(mat, s); s.uniforms.motoVista = MOTO_VISTA; s.fragmentShader = ('uniform vec3 motoVista;\n' + s.fragmentShader).replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n${ABRIR.replace('smoothstep(5., 9., length(vViewPosition))', '1.').replace('RENTE', '2.5')}`); }; mat.customProgramCacheKey = () => 'viaduto'; return mat; };
  for (const [m, mat, ordem] of [[asfalto, mats.asfalto.clone(), 0], [concreto, new T.MeshLambertMaterial({ vertexColors: true }), 0], [tinta, new T.MeshLambertMaterial({ vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), 1]]) {
    if (!m.n) continue;
    const o = new T.Mesh(m.geometria(m === asfalto), abrir(mat));
    o.renderOrder = ordem; o.receiveShadow = true; o.castShadow = m !== tinta; cena.add(o);
  }
}

// Prédios distantes fora da área jogável, para a cidade não acabar no vazio.
function horizonte(cena, raio, mats, sorte, relevo, vazios) {
  const m = Object.assign(new Malha(), { chao: relevo });
  const parte = () => m;
  for (let i = 0; i < 420; i++) {
    const a = sorte() * 6.283, d = 30 + sorte() ** 1.5 * 480, k = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const x = Math.cos(a) * (raio / k + d), z = Math.sin(a) * (raio / k + d), l = 5 + sorte() * 8, f = 5 + sorte() * 8, h = sorte() < 0.09 ? 30 + sorte() * 50 : 4 + sorte() * 7;
    const v = orientar([[x - l, z - f], [x + l, z - f], [x + l, z + f], [x - l, z + f]]), tom = PAREDES[Math.floor(sorte() * PAREDES.length)];
    if (vazios.some(q => dentro(q, x, z))) continue; // nem no mar nem na praia
    m.base = relevo.em(x, z);
    v.forEach((p, j) => parede(parte, '', p, v[(j + 1) % 4], 0, h, 3.8, 3.1, tom));
    const c = rgb('#b9a99a'); m.quad(v.map(([X, Z]) => [X, h, Z]), CIMA, [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], [c, c, c, c]);
  }
  cena.add(new T.Mesh(m.geometria(), mats.casaAndar));
}
