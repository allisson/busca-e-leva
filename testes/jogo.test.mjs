import test from 'node:test';
import assert from 'node:assert/strict';
import { criarMalha, caminhosAte, caminhosDe, idaEVolta, noMaisPerto, pistas, rumoCerto, trajeto, caminhosAPe, ateAPorta, ruaEm } from '../src/rotas.js';
import { comandar, firmar, prontidao } from '../src/direcional.js';
import { atrasDe, pararEm, proximaCurva } from '../src/ajuda.js';
import { encostar, podeDescer, podeSubir, desembarque, chegou, voltaAoVeiculo, caminhoLivre, parouPerto } from '../src/pessoa.js';
import { criarTransito, corDoSinal, velocidade, fluxo } from '../src/transito.js';
import { MOTORES, criarOuvido, daqui, emVolta, tomDoMotor } from '../src/som.js';
import { avesDe, criarBando, criarPontos, cuidarDoBando, humor, ocupar, passe } from '../src/vida.js';
import { estrelas, escolherLugar, sorteio } from '../src/entrega.js';
import { alfineteEm, alfineteNaRua, alfineteNoMarco, chegouAoAlfinete, criarIndice, procurar } from '../src/mapa.js';
import { PERTO, criarConversa, tempoDeLer } from '../src/curiosidades.js';
import { TRABALHOS, criarCelular, levas, podeAbrir, sortearCorrida, sortearEntrega } from '../src/ofertas.js';
import { CORES, comprar, gorjeta, lerProgresso, pagamento, progressoInicial, velocidadeMaxima } from '../src/ganhos.js';
import { ONIBUS, VEICULOS, ajeitar, batida, cabe, naSubida, raspar } from '../src/veiculos.js';
import { criarRelevo } from '../src/relevo.js';
import { criarViadutos } from '../src/viadutos.js';
import { sortearEstilo, planejarAndar } from '../src/fachadas.js';
import { abrirLzw, alturaPelaSombra, utm, telhadoDe, chaoDe, sombraDe, acharConstrucoes } from '../ferramentas/cbers.mjs';
import { sorteDaCasa } from '../ferramentas/overture.mjs';
import { FORMAS, casca, tubo, contorno } from '../src/formas.js';
import { abrir, especieDe, faixa, fileira } from '../ferramentas/plantas-e-muros.mjs';
import { Terreno, canteiros, pisoDaBeira, muretaDaMargem, criarTerreno, preencherLotes, chaoAberto, criarVagas, prediosDe, livre, dentro, TELHADOS, SOLIDO, RUA, AGUA, VERDE, PATIO, CALCADA, semMarco } from '../src/terreno.js';
import { criarDetalhes, criarLombadas, ligarServicos, partirNome, perfilDaLombada, placasDeEsquina } from '../src/detalhes.js';
import { cobrirPostos, lombadaDe, movelDe, servicoDe, trechosDentro, trilhoDe } from '../ferramentas/detalhes.mjs';

const rua = (p, extra) => ({ c: 'residential', l: 7, m: 0, p, ...extra });

test('trajeto escolhe o caminho mais curto e ignora rua solta', () => {
  const nos = criarMalha([rua([0, 0, 100, 0]), rua([100, 0, 100, 50]), rua([0, 0, 0, 300, 100, 300, 100, 50]), rua([500, 500, 510, 500])]);
  assert.ok(nos.every(n => n.x <= 100), 'rua sem ligação fica de fora');
  const destino = noMaisPerto(nos, 100, 50), campo = caminhosAte(nos, destino);
  assert.equal(Math.round(campo.dist[noMaisPerto(nos, 0, 0)]), 150);
  assert.deepEqual(trajeto(nos, campo, 0, 0).at(-1), [100, 50]);
});

test('caminho respeita a mão única, na ida e na volta', () => {
  // Quarteirão de mão única: A(0,0) → B(100,0) → C(100,100) → D(0,100) → A, e uma saída de mão única em B
  const nos = criarMalha([rua([0, 0, 100, 0, 100, 100, 0, 100, 0, 0], { m: 1 }), rua([100, 0, 200, 0], { m: 1 })]);
  const [A, B, saida] = [[0, 0], [100, 0], [200, 0]].map(p => noMaisPerto(nos, ...p));
  assert.equal(Math.round(caminhosAte(nos, B).dist[A]), 100);
  assert.equal(Math.round(caminhosAte(nos, A).dist[B]), 300);
  assert.equal(Math.round(caminhosDe(nos, B).dist[A]), 300);
  assert.deepEqual([A, B, saida].map(n => idaEVolta(nos).has(n)), [true, true, false]);
  // Quem passou do destino dá a volta, em vez de voltar de ré pela contramão
  const rota = trajeto(nos, caminhosAte(nos, noMaisPerto(nos, 40, 0)), 60, 1);
  assert.deepEqual(rota[0], [60, 0]);
  assert.ok(rota.some(p => p[1] === 100) && rota.at(-1)[0] === 40);
  // Sem saída na mão certa, ainda mostra um caminho
  assert.deepEqual(trajeto(nos, caminhosAte(nos, A), 190, 0).at(-1), [0, 0]);
});

test('contramão só vale em rua de mão única', () => {
  const nos = criarMalha([rua([0, 0, 100, 0], { m: 1 }), rua([100, 0, 100, 100])]), leste = Math.PI / 2;
  assert.equal(rumoCerto(nos, 50, 1, leste), null);
  assert.ok(Math.abs(rumoCerto(nos, 50, 1, -leste) - leste) < 1e-9);
  assert.equal(rumoCerto(nos, 50, 1, 0), null, 'atravessar a rua não é contramão');
  assert.equal(rumoCerto(nos, 100, 60, Math.PI), null);
  assert.equal(rumoCerto(nos, 50, 20, -leste), null, 'fora da rua não conta');
});

test('faixas: mão dupla anda pela direita, mão única usa a largura toda menos a de estacionar', () => {
  assert.deepEqual(pistas(rua([], { l: 8 })), { n: 2, larg: 4, mao: [2] });
  assert.equal(pistas(rua([], { l: 13.6 })).mao.length, 2);
  const unica = pistas(rua([], { l: 12, m: 1 }));
  assert.deepEqual([unica.n, unica.mao], [4, [-1.5, 1.5, 4.5]]);
});

// Avenida leste-oeste e rua norte-sul que se cruzam em (0, 0). Cada carro começa com a rota já escolhida pelo sorteio.
const cruzamento = extra => {
  const mapa = { ruas: [rua([-300, 0, 0, 0, 300, 0], { c: 'primary', l: 10 }), rua([0, -300, 0, 0, 0, 300], { c: 'tertiary', l: 8 })], ...extra }, nos = criarMalha(mapa.ruas);
  return { nos, transito: criarTransito(nos, mapa, sorteio(7)) };
};
const LONGE = { x: 1e5, z: 1e5, h: 0, v: 0 };
function simular({ transito }, segundos, aCada) {
  const sorte = sorteio(9), carros = Array.from({ length: 14 }, () => ({ faixa: sorte(), ritmo: 0.9 + sorte() * 0.2, fora: true, x: 1e6 }));
  for (let k = 0; k < segundos * 20; k++) for (const a of carros) {
    if (a.fora) { transito.nascer(a, carros, { ...LONGE, x: 0, z: 0 }); continue; }
    const { x, z } = a, p = a.vias[0].parada;
    transito.andar(a, 0.05, k / 20, carros, LONGE);
    if (!a.fora) aCada(a, p, p && [[x, z], [a.x, a.z]].map(q => (q[0] - p.x) * p.cx + (q[1] - p.z) * p.cz), k / 20);
  }
}

test('semáforo: as ruas que se cruzam nunca abrem juntas, e os carros param no vermelho sem travar', () => {
  const c = cruzamento({ sinais: [{ t: 'semaforo', p: [0, 0] }] }), { paradas } = c.transito;
  assert.deepEqual(paradas.map(p => p.tipo), Array(4).fill('semaforo'));
  for (let t = 0; t < 60; t += 0.25) assert.ok(new Set(paradas.filter(p => corDoSinal(p, t) !== 'vermelho').map(p => p.fase)).size < 2);
  let passaram = 0;
  const parado = new Map();
  simular(c, 300, (a, p, s, t) => {
    // a frente do carro fica 2,6 m adiante do meio dele
    if (p && s[0] < -1.6 && s[1] >= -1.6) { passaram++; assert.notEqual([0, 0.5].map(d => corDoSinal(p, t - d)).join(), 'vermelho,vermelho', `furou o sinal em ${t} s`); }
    parado.set(a, a.v < 0.3 ? (parado.get(a) ?? 0) + 0.05 : 0);
    assert.ok(parado.get(a) < 40, 'carro travado');
  });
  assert.ok(passaram > 40, `só ${passaram} passaram`);
});

test('preferência: a rua menor espera, a placa de pare vale para a chegada dela, e a rotatória tem a vez', () => {
  const tipos = c => c.transito.paradas.map(p => [p.tipo, p.rua.c]).sort();
  assert.deepEqual(tipos(cruzamento()), [['cede', 'tertiary'], ['cede', 'tertiary']]);
  const pare = cruzamento({ sinais: [{ t: 'pare', p: [0, -20] }] });
  assert.deepEqual(tipos(pare), [['cede', 'tertiary'], ['pare', 'tertiary']]);
  let passaram = 0;
  const minima = new Map();
  simular(pare, 300, (a, p, s) => {
    if (p?.tipo !== 'pare') return minima.delete(a);
    minima.set(a, Math.min(minima.get(a) ?? 99, a.v));
    if (s[0] < 0 && s[1] >= 0) { passaram++; assert.ok(minima.get(a) < 0.4, 'não parou na placa'); }
  });
  assert.ok(passaram >= 3, `só ${passaram} passaram`); // quase todos seguem na avenida
  const anel = Array.from({ length: 13 }, (_, i) => [Math.cos(i * Math.PI / 6) * 25, -Math.sin(i * Math.PI / 6) * 25]).flat(), mapa = { ruas: [rua(anel, { r: 1, m: 1 }), rua([25, 0, 200, 0], { c: 'primary' })] };
  assert.deepEqual(criarTransito(criarMalha(mapa.ruas), mapa).paradas.map(p => [p.tipo, p.rua.c]), [['cede', 'primary']]);
});

test('carros respeitam conversão proibida, e avenida tem mais movimento e velocidade que rua de bairro', () => {
  const { nos, transito } = cruzamento({ proibidas: [{ p: [-300, 0, 0, 0, 0, 300] }, { so: 1, p: [0, -300, 0, 0, 0, 300] }] }), no = (x, z) => noMaisPerto(nos, x, z);
  const pode = (de, para) => transito.podeVirar(no(...de), no(0, 0), no(...para));
  assert.deepEqual([pode([-20, 0], [0, 20]), pode([-20, 0], [20, 0]), pode([0, -20], [0, 20]), pode([0, -20], [20, 0]), pode([20, 0], [0, 20])], [false, true, true, false, true]);
  assert.ok(fluxo({ c: 'primary' }) > 5 * fluxo({ c: 'residential' }) && velocidade({ c: 'primary' }) > velocidade({ c: 'residential' }));
  assert.ok(velocidade({ c: 'primary', v: 30 }) < velocidade({ c: 'primary' }) && velocidade({ c: 'trunk', v: 110 }) < 15);
});

test('via só de pedestre não entra na malha', () => {
  assert.equal(criarMalha([rua([0, 0, 10, 0]), rua([10, 0, 90, 0], { c: 'footway' })]).length, 2);
});

test('nota nunca é menor que 1 estrela', () => {
  assert.equal(estrelas(20, 300, 20), 3);
  assert.equal(estrelas(100, 300, 20), 2);
  assert.equal(estrelas(99999, 300, 20), 1);
  assert.deepEqual([20, 8].map(parada => estrelas(80, 300, parada)), [3, 2], 'a corrida tem menos tempo parado');
});

test('lugar sorteado respeita a distância, com saída quando não há nenhum', () => {
  const lugares = [{ no: 0 }, { no: 1 }, { no: 2 }];
  assert.equal(escolherLugar(lugares, [10, 300, 5000], () => 0.5).no, 1);
  assert.equal(escolherLugar(lugares, [10, 170, 5000], () => 0.5).no, 1);
});

test('lotes inventados não invadem rua, água nem prédio real', () => {
  const mapa = { ruas: [rua([-90, 0, 90, 0]), rua([0, -90, 0, 90])], verde: [], agua: [[20, 10, 60, 10, 60, 60, 20, 60]],
    predios: [{ p: [-40, 6, -20, 6, -20, 30, -40, 30] }] };
  const antes = criarTerreno(mapa, 100), depois = criarTerreno(mapa, 100);
  const casas = preencherLotes(mapa, depois, sorteio(1));
  assert.ok(casas.length > 10);
  const so = new Terreno(100);
  for (const c of casas) so.poligono(c.p, SOLIDO);
  let cheias = 0;
  for (let x = -99.75; x < 100; x += 0.5) for (let z = -99.75; z < 100; z += 0.5) if (so.em(x, z)) { cheias++; assert.equal(antes.em(x, z) & (RUA | AGUA | SOLIDO), 0); }
  assert.ok(cheias > 1000);
});

test('terreno: a forma vale também no ladrilho que já foi consultado, e fora do mapa é barreira', () => {
  const t = new Terreno(100);
  assert.equal(t.em(5, 5), 0);
  t.poligono([-40, -40, 40, -40, 40, 40, -40, 40], VERDE); t.linha([-90, 0, 90, 0], 3, RUA);
  assert.equal(t.em(5, 5), VERDE); assert.equal(t.em(5, 2), VERDE | RUA); assert.equal(t.em(80, -2), RUA); assert.equal(t.em(80, 5), 0);
  assert.equal(t.em(100.5, 0), SOLIDO); assert.equal(t.em(NaN, 0), SOLIDO);
});

test('chão aberto: o mato do satélite fica, o uso do lugar cobre o resto, e a obra vale mais que os dois', () => {
  const quadrado = (x, z, l) => [x, z, x + l, z, x + l, z + l, x, z + l], chao = { lado: 10, linhas: ['0100', '0000', '0000', '0002'] };
  const patios = [{ t: 'cimento', p: quadrado(-20, -20, 20) }, { t: 'terra', p: quadrado(10, 10, 10) }, { t: 'vagas', p: quadrado(0, 0, 10) }];
  assert.deepEqual(chaoAberto({ chao, patios }, 20).linhas.map(l => l.join('')), ['3100', '3300', '0000', '0004']);
  assert.deepEqual(chaoAberto({}, 20).linhas.flat().join(''), '0'.repeat(16));
  // O mato do OpenStreetMap entra no chão aberto, sem cobrir o que a foto vê, e não vira gramado
  const verde = [{ t: 'mato', p: quadrado(0, -20, 20) }], comMato = { chao, foto: { lado: 10, chao: ['0004', '0000', '0000', '0000'] }, verde };
  assert.deepEqual(chaoAberto(comMato, 20).linhas.map(l => l.join('')), ['0114', '0011', '0000', '0002']);
  assert.equal(criarTerreno({ ruas: [], predios: [], agua: [], verde, chao }, 20).em(5, -5), 0);
  const t = criarTerreno({ ruas: [], predios: [], agua: [], verde: [], chao }, 20);
  assert.deepEqual([t.chaoEm(-5, -15), t.chaoEm(15, 15), t.chaoEm(99, 0)], ['1', '2', '0']);
});

test('foto do satélite: cai no lugar certo, separa telhados e chão, e não apaga a mata', () => {
  const [e, n] = utm(-7.22536, -35.88059, 25); // conferido com a biblioteca PROJ
  assert.ok(Math.abs(e - 181860.279) < 0.01 && Math.abs(n - 9200331.761) < 0.01);
  // [cinza, azul, verde, vermelho, infravermelho]
  assert.deepEqual([[250, 100, 130, 250, 270], [220, 100, 110, 140, 150], [400, 200, 220, 260, 260], [120, 80, 90, 110, 120], [60, 80, 90, 200, 210], [200, 100, 130, 140, 400]].map(telhadoDe), ['1', '2', '3', '4', '0', '0']);
  assert.deepEqual([[200, 100, 130, 140, 400], [220, 100, 110, 140, 150], [230, 100, 130, 190, 220], [60, 100, 110, 140, 150], [250, 100, 130, 250, 270]].map(chaoDe), ['1', '3', '4', '0', '0']);
  assert.deepEqual(chaoAberto({ chao: { lado: 10, linhas: ['21', '02'] }, foto: { lado: 10, chao: ['14', '30'] } }, 10).linhas.map(l => l.join('')), ['24', '32']);
});

test('vagas do estacionamento ficam dentro dele, viradas para dentro, sem se sobrepor nem tapar a rua', () => {
  for (const p of [[-20, 10, 20, 10, 20, 40, -20, 40], [-20, 40, 20, 40, 20, 10, -20, 10]]) { // nos dois sentidos do contorno
    const mapa = { ruas: [rua([0, -50, 0, 50]), rua([10, 0, 10, 40], { c: 'service', l: 4.5, e: 1 })], predios: [], agua: [], verde: [], patios: [{ t: 'vagas', p }] }, t = criarTerreno(mapa, 60), vagas = criarVagas(mapa, t);
    assert.ok(vagas.length > 15, `só ${vagas.length}`);
    assert.ok(vagas.some(v => Math.abs(v.x - 10) < 6 && Math.abs(Math.sin(v.h)) > 0.9), 'nenhuma no corredor');
    for (const v of vagas) {
      assert.equal(t.em(v.x, v.z), PATIO);
      assert.equal(t.em(v.x + Math.sin(v.h) * 4.8, v.z + Math.cos(v.h) * 4.8) & ~RUA, PATIO);
      assert.ok(vagas.every(o => o === v || Math.hypot(o.x - v.x, o.z - v.z) > 2.5));
    }
  }
});

test('a foto antiga do INPE, em LZW, abre igual', () => {
  // Recomeço, A, B, AB (258), ABA (260, usado antes de existir na tabela), BA (259), ABAB (261), fim
  const bits = [256, 65, 66, 258, 260, 259, 261, 257].map(c => c.toString(2).padStart(9, '0')).join('');
  assert.equal(abrirLzw(Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))), 13).toString(), 'ABABABABAABAB');
});

test('a sombra na foto dá a altura da torre, e casa baixa não vira torre', () => {
  const sol = [-0.8, -0.6, 2], torre = [0, 0, 20, 0, 20, 20, 0, 20], ate = m => (x, z) => { for (let d = 0; d <= m; d += 0.5) if (dentro(torre, x + 0.8 * d, z + 0.6 * d)) return [40]; return [160]; };
  for (const p of [torre, [0, 20, 20, 20, 20, 0, 0, 0]]) { // nos dois sentidos do contorno
    assert.ok(Math.abs(alturaPelaSombra(p, ate(24), sol, 100) - 60) < 6); // 24 m de sombra × 2 × 1,25
    assert.equal(alturaPelaSombra(p, ate(3), sol, 100), 0);
  }
});

test('a foto só vira construção quando a mancha clara faz sombra, e o contorno não entra na rua', () => {
  const claro = [400, 100, 110, 140, 150], chao = [160, 100, 110, 140, 150], breu = [40, 100, 110, 140, 150], cabe = (x, z, x0, z0, x1, z1) => x > x0 && x < x1 && z > z0 && z < z1;
  const galpao = [10, -20, 40, 0], patio = [-40, 20, -10, 40]; // o sol vem do nordeste: a sombra cai a oeste e ao sul
  const ver = (x, z) => cabe(x, z, ...galpao) || cabe(x, z, ...patio) ? claro : cabe(x + 0.81 * 9, z - 0.58 * 9, ...galpao) || cabe(x + 0.81 * 4, z - 0.58 * 4, ...galpao) ? breu : chao;
  const sol = sombraDe('2025-04-18T12:43:14Z', -7.225, -35.881); // a direção foi medida na foto antes de existir a conta
  [-0.81, 0.58, 1.68].forEach((v, i) => assert.ok(Math.abs(sol[i] - v) < 0.02, `${sol}`));
  assert.ok(sombraDe('2023-01-07T13:03:00Z', -7.12, -34.85)[1] < -0.5); // no verão o sol passa ao sul, e a sombra cai ao norte
  const terreno = criarTerreno({ ruas: [], predios: [], agua: [], verde: [] }, 60), l = acharConstrucoes(ver, terreno, 60, sol);
  assert.equal(l.length, 1);
  const lado = k => l[0].p.filter((_, i) => i % 2 === k), limites = [Math.min(...lado(0)), Math.min(...lado(1)), Math.max(...lado(0)), Math.max(...lado(1))];
  limites.forEach((v, i) => assert.ok(Math.abs(v - galpao[i]) < 1.6, `${limites}`));
  assert.ok(l[0].c === '3' && l[0].h > 10 && l[0].h < 25, `altura ${l[0].h}`);
  terreno.linha([8, 1, 42, 1], 2, RUA); // rua encostada, que come a beira do galpão
  const [comRua] = acharConstrucoes(ver, terreno, 60, sol);
  for (let i = 0; i <= 50; i++) for (let k = 0; k <= 50; k++) { const [x, z] = [0, 1].map(e => comRua.p[e] + (comRua.p[2 + e] - comRua.p[e]) * i / 50 + (comRua.p[6 + e] - comRua.p[e]) * k / 50); assert.ok(!(terreno.em(x, z) & RUA)); }
});

test('os prédios juntam o mapa e a foto, e a cor do mapa vale mais', () => {
  const l = prediosDe({ predios: [{ p: [], topo: '#123456' }, { p: [] }], foto: { predios: '12', achados: [{ p: [1], c: '1', h: 12 }] } });
  assert.deepEqual(l.map(p => p.topo), ['#123456', TELHADOS[2], TELHADOS[1]]);
  assert.equal(prediosDe({ predios: [{ p: [] }] }).length, 1);
  const torres = prediosDe({ predios: [{ p: [], h: 6 }, { p: [], h: 40 }, { p: [] }], casas: [{ p: [7] }], foto: { predios: '000', casas: '2', achados: [], alturas: { predios: { 0: 50, 1: 45 }, casas: { 0: 30 } } } });
  assert.deepEqual(torres.map(p => p.h), [50, 40, undefined, 30]); // a sombra corrige o que o mapa traz baixo e transforma casa em torre
});

test('peças lisas têm a face virada para fora', () => {
  const caixote = casca([-1, 1].map(z => contorno(1, 0.5, 0.2).map(([x, y]) => [x, y, z])), '#fff');
  for (const g of [tubo([[0, 0, 0, 0.5], [0, 1, 0, 0.5], [0, 2, 0, 0.5, 0.2]], '#fff'), tubo([[0, 0, -1, 0.3], [0, 0, 1, 0.3]], '#fff'), tubo([[-1, 0, 0, 0.3], [1, 0, 0, 0.3]], '#fff'), caixote]) {
    g.computeBoundingBox();
    const meio = g.boundingBox.getCenter(g.boundingBox.min.clone()), { position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) assert.ok((p.getX(i) - meio.x) * n.getX(i) + (p.getY(i) - meio.y) * n.getY(i) + (p.getZ(i) - meio.z) * n.getZ(i) > 0);
  }
});

test('fachadas: aberturas cabem na parede sem se sobrepor, e vizinhos têm cores diferentes', () => {
  const sorte = sorteio(3);
  let vizinho;
  for (let i = 0; i < 600; i++) {
    const estilo = sortearEstilo(sorte, vizinho), largura = 3.2 + sorte() * 8, tipo = ['casa', 'loja', 'andar'][i % 3], vaos = planejarAndar(largura, tipo, estilo, sorte);
    assert.notEqual(estilo.tom, vizinho?.tom);
    vizinho = estilo;
    let fim = 0;
    for (const o of vaos) { assert.ok(o.x >= fim + 0.2 && o.y + o.a <= 2.6); fim = o.x + o.l; }
    assert.ok(vaos.length > 0 && fim <= largura - 0.2);
    if (tipo === 'casa') assert.ok(vaos.some(o => o.tipo === 'porta'));
  }
});

test('desce só parado, encosta fora da rua e sobe só no próprio veículo', () => {
  const ruas = [rua([-100, 0, 100, 0])], mapa = { ruas, predios: [], verde: [], agua: [] }, nos = criarMalha(ruas), t = criarTerreno(mapa, 120), eu = { x: 3, z: 1.6, h: -Math.PI / 2, v: 0 };
  const vaga = encostar(nos, t, eu);
  assert.ok(Math.abs(Math.abs(vaga.z) - 3.9) < 1e-6 && Math.abs(vaga.x - 3) < 1e-6, 'encosta ao lado de onde parou');
  assert.ok(podeDescer(eu, vaga) && !podeDescer({ ...eu, v: 3 }, vaga) && !podeDescer({ ...eu, pe: true }, vaga) && !podeDescer(eu, null));
  const p = { ...desembarque(t, vaga), pe: true };
  assert.ok(Math.abs(p.z) > 4 && podeSubir(p, vaga), 'pisa na calçada, ao lado do veículo');
  assert.ok(!podeSubir({ x: 30, z: 5, pe: true }, vaga), 'longe do próprio veículo não há onde subir, mesmo ao lado de outro');
  assert.ok(Math.hypot(encostar(nos, t, eu, [vaga]).x - vaga.x, encostar(nos, t, eu, [vaga]).z - vaga.z) > 1.8, 'não encosta em cima de quem espera');
  // Prédio, água ou carro dos dois lados: não há onde descer
  for (const z of [4, -4]) t.poligono([-100, z - 0.6, 100, z - 0.6, 100, z + 0.6, -100, z + 0.6], AGUA);
  assert.equal(encostar(nos, t, eu), null);
});

test('jogador nunca pisa em prédio, água ou carro ao descer', () => {
  const t = new Terreno(20), v = { x: 0, z: 0, h: 0 };
  t.poligono([0.6, -5, 5, -5, 5, 5, 0.6, 5], SOLIDO);
  const p = desembarque(t, v, [{ x: -3.1, z: 0 }]);
  assert.ok(livre(t, p.x, p.z, 0.35) && Math.hypot(p.x + 3.1, p.z) > 2.2);
  assert.ok(!caminhoLivre(t, { x: 0, z: 0 }, { x: 4, z: 0 }) && caminhoLivre(t, { x: 0, z: 0 }, { x: 0, z: 9 }));
});

test('só a pé se pega e se entrega, e quem está longe volta ao veículo', () => {
  const l = { x: 0, z: 0 };
  assert.ok(chegou({ x: 1, z: 1, pe: true }, l) && !chegou({ x: 1, z: 1 }, l) && !chegou({ x: 9, z: 0, pe: true }, l));
  assert.ok(voltaAoVeiculo({ x: 200, z: 0, pe: true }, l, { x: 205, z: 0 }));
  assert.ok(!voltaAoVeiculo({ x: 30, z: 0, pe: true }, l, { x: 35, z: 0 }) && !voltaAoVeiculo({ x: 200, z: 0 }, l, { x: 205, z: 0 }));
});

test('a pé o caminho ignora a mão, e as setas acabam na porta', () => {
  const nos = criarMalha([rua([0, 0, 100, 0], { m: 1 }), rua([100, 0, 100, 200, 0, 200, 0, 0], { m: 1 })]), destino = noMaisPerto(nos, 0, 0);
  const metros = r => r.reduce((s, p, i) => i ? s + Math.hypot(p[0] - r[i - 1][0], p[1] - r[i - 1][1]) : 0, 0);
  assert.ok(metros(trajeto(nos, caminhosAPe(nos, destino), 60, 0)) < 61 && metros(trajeto(nos, caminhosAte(nos, destino), 60, 0)) > 400);
  assert.deepEqual(ateAPorta([[0, 0], [40, 0], [60, 0]], { x: 50, z: 6 }), [[0, 0], [40, 0], [50, 0], [50, 6]]);
});

test('carros param para o jogador a pé na rua, e não por causa de quem está na calçada', () => {
  const nos = criarMalha([rua([-300, 0, 300, 0], { c: 'primary' })]), sorte = sorteio(3), t = criarTransito(nos, {}, sorte);
  const rodar = eu => {
    const a = { faixa: 0.5, ritmo: 1 };
    while (a.fora !== false || a.x > -60 && a.x < 60) t.nascer(a, [], eu);
    const lado = Math.sign(a.x), ida = -Math.sign(Math.sin(a.h)) === lado;
    let menor = Infinity, passou = false;
    for (let i = 0; i < 60 * 30 && !a.fora && !passou; i++) { t.andar(a, 1 / 60, i / 60, [a], eu); menor = Math.min(menor, Math.hypot(a.x - eu.x, a.z - eu.z)); passou = Math.sign(a.x) !== lado; }
    return { ida, menor, passou, faixa: a.z };
  };
  for (const z of [-3, -1.6, 0, 1.6, 3]) for (let i = 0; i < 6; i++) {
    const r = rodar({ x: 0, z, h: 0, v: 0, pe: true });
    if (r.ida && Math.abs(r.faixa - z) < 2.2) assert.ok(!r.passou && r.menor > 2.5, `não parou: ${JSON.stringify({ z, ...r })}`);
  }
  let passaram = 0;
  for (let i = 0; i < 12; i++) passaram += rodar({ x: 0, z: 5, h: 0, v: 0, pe: true }).passou;
  assert.ok(passaram >= 3, 'a rua travou com o jogador na calçada');
});

test('celular: uma oferta por vez, diferente da anterior, e nenhuma com trabalho em andamento', () => {
  const malha = criarMalha([rua([0, 0, 900, 0])]), em = x => ({ no: noMaisPerto(malha, x, 0), x, z: 6 }), lugares = { buscar: [em(200), em(700)], entregar: [0, 100, 300, 450, 600, 800].map(em) };
  const comidas = ['a', 'b', 'c'], clientes = ['Ana', 'Biu'], eu = { x: 0, z: 0 }, sorte = sorteio(5);
  const fone = criarCelular(anterior => sortearEntrega({ malha, lugares, comidas, clientes, eu, anterior, aleatorio: sorte }));
  assert.equal(fone.aceitar(), null, 'nada a aceitar antes de tocar');
  let antes = fone.tocar();
  assert.equal(fone.tocar(), antes, 'tocar de novo não troca a oferta');
  for (let i = 0; i < 50; i++) {
    const o = fone.outra();
    assert.ok(o.app === 'entregas' && o.destino !== antes.destino && o.comida !== antes.comida && o.cliente !== antes.cliente);
    assert.ok(o.metros >= 180 && o.metros <= 520 && Math.abs(o.metros - Math.abs(malha[o.destino.no].x - malha[o.origem.no].x)) < 1);
    antes = o;
  }
  assert.equal(fone.aceitar(), antes);
  assert.deepEqual([fone.tocar(), fone.outra(), fone.trabalho], [null, null, antes], 'com trabalho em andamento não chega oferta');
  fone.concluir();
  assert.ok(fone.tocar());
  assert.deepEqual([{ v: 0 }, { v: 8 }, { v: 3, pe: true }].map(podeAbrir), [true, false, true]);
});

test('o trabalho escolhido define o veículo, e cada veículo tem todos os dados', () => {
  assert.deepEqual(Object.values(TRABALHOS).map(t => t.veiculo), ['moto', 'carro']);
  assert.ok(Object.values(TRABALHOS).every(t => VEICULOS[t.veiculo] && t.parada > 0));
  assert.deepEqual(Object.keys(VEICULOS.moto), Object.keys(VEICULOS.carro));
  for (const V of Object.values(VEICULOS)) for (const [k, v] of Object.entries(V)) assert.ok(typeof v === 'string' ? v : [v].flat().every(q => typeof q === 'object' || Number.isFinite(q)), k);
});

test('a colisão conta o comprimento do carro, e encostado na parede ele ainda vira', () => {
  const t = new Terreno(30), { moto, carro } = VEICULOS;
  t.poligono([-20, 2, 20, 2, 20, 6, -20, 6], SOLIDO);
  assert.ok(cabe(t, moto, { x: 0, z: 0.8, h: 0 }) && !cabe(t, carro, { x: 0, z: 0.8, h: 0 }), 'de frente para a parede o bico do carro entraria nela');
  assert.ok(cabe(t, carro, { x: 0, z: 0.8, h: Math.PI / 2 }), 'ao lado da parede ele cabe');
  let eu = { x: 0, z: 1, h: Math.PI / 2 }, girou = 0;
  for (let i = 0; i < 60; i++) { const l = ajeitar(t, carro, { ...eu, h: eu.h + 0.05 }); if (l) { eu = l; girou += 0.05; } assert.ok(cabe(t, carro, eu)); }
  assert.ok(girou > 2.9, `só virou ${girou}`);
  let r = { x: -8, z: 1, h: Math.PI / 2 - 0.12 }; // raspa na parede, meio virado para ela, e continua andando
  for (let i = 0; i < 40; i++) { r = raspar(t, carro, r, 0.2) ?? r; assert.ok(cabe(t, carro, r)); }
  assert.ok(r.x > -1 && !raspar(t, carro, { x: 0, z: -0.15, h: 0 }, 0.2), 'de frente para a parede ele para');
  const lado = { x: 1.75, z: 0, h: Math.PI }, atras = { x: 0, z: 3.8, h: 0 }, eixo = { x: 0, z: 0, h: 0 };
  assert.ok(!batida(carro, eixo, lado) && !batida(carro, eixo, { ...atras, z: 4.3 }) && batida(carro, eixo, atras).z < 0 && batida(carro, eixo, { x: 1.2, z: 1, pe: true }));
  assert.ok(!batida(moto, eixo, { x: 0, z: 2 }) && batida(moto, eixo, { x: 1.5, z: 0 }));
});

test('corrida: o passageiro muda a cada oferta, e embarca com o carro parado perto, sem parede no meio', () => {
  const malha = criarMalha([rua([0, 0, 900, 0])]), embarcar = [0, 100, 200, 300, 450, 600, 700, 800].map(x => ({ no: noMaisPerto(malha, x, 0), x, z: 5 })), sorte = sorteio(5);
  const fone = criarCelular(anterior => sortearCorrida({ malha, lugares: { embarcar }, clientes: ['Ana', 'Biu'], eu: { x: 0, z: 0 }, anterior, aleatorio: sorte }));
  let antes = fone.tocar();
  for (let i = 0; i < 50; i++) {
    const o = fone.outra();
    assert.ok(o.app === 'corridas' && o.origem !== antes.origem && o.destino !== antes.destino && o.cliente !== antes.cliente && o.metros >= 180 && o.metros <= 520);
    antes = o;
  }
  const t = new Terreno(30), l = { x: 0, z: 7 };
  assert.ok(parouPerto(t, { x: 0, z: 0, v: 0 }, l) && !parouPerto(t, { x: 0, z: 0, v: 3 }, l) && !parouPerto(t, { x: 0, z: 0, v: 0, pe: true }, l) && !parouPerto(t, { x: 0, z: -3, v: 0 }, l));
  t.poligono([-20, 3, 20, 3, 20, 4, -20, 4], SOLIDO);
  assert.ok(!parouPerto(t, { x: 0, z: 0, v: 0 }, l), 'há um prédio entre os dois');
});

test('o carro encosta fora do caminho, e o motorista desce ao lado dele', () => {
  const ruas = [rua([-100, 0, 100, 0])], t = criarTerreno({ ruas, predios: [], verde: [], agua: [] }, 120), V = VEICULOS.carro, vaga = encostar(criarMalha(ruas), t, { x: 3, z: 1.6, h: -Math.PI / 2, v: 0 }, [{ x: 3, z: 5 }], V);
  assert.ok(cabe(t, V, vaga) && [-2, 0, 2].every(d => Math.hypot(vaga.x + Math.sin(vaga.h) * d - 3, vaga.z + Math.cos(vaga.h) * d - 5) > 1.4), 'não encosta em cima de quem espera');
  const p = { ...desembarque(t, vaga, [], V), pe: true };
  assert.ok(Math.hypot(p.x - vaga.x, p.z - vaga.z) > 0.87 + 0.35 && !(t.em(p.x, p.z) & RUA) && podeSubir(p, vaga, V));
});

test('mapa: a espécie vira tipo de árvore, a fileira vira árvores e o muro abre nos portões e nas ruas', () => {
  assert.deepEqual([{ species: 'Roystonea oleracea' }, { species: 'Tabebuia rosea' }, { species: 'Tabebuia roseoalba' }, { species: 'Mangifera indica' }, { leaf_type: 'palm' }, {}].map(especieDe), [2, 5, 6, 1, 3, 0]);
  assert.deepEqual(fileira([[0, 0], [10, 0], [10, 11]]), [[0, 0], [7, 0], [10, 4], [10, 11]]);
  const linha = [[0, 0], [40, 0], [40, 20]], pedacos = abrir(linha, [[10, 0.2, 2.5]], [{ p: [25, -10, 25, 10], l: 6 }]);
  assert.deepEqual(pedacos.map(p => p.map(q => q.map(Math.round))), [[[0, 0], [8, 0]], [[13, 0], [21, 0]], [[29, 0], [40, 0], [40, 20]]]);
  assert.deepEqual(abrir(linha, [], [{ p: [25, 5, 25, 10], l: 6 }]), [linha], 'rua que não chega ao muro não abre vão');
  assert.deepEqual(abrir(linha, [], [{ p: [0, -1, 41, -0.5], l: 2.4 }, { p: [41, -0.5, 41, 20], l: 2.4 }]), [linha], 'a calçada que contorna o muro não abre vão');
  assert.deepEqual(abrir(linha, [], [{ p: [44, -1, 80, 5], l: 7 }]), [linha], 'a rua quase paralela não abre vão');
  assert.deepEqual(abrir(linha, [], [{ p: [10, 1, 20, 1], l: 7 }]).map(p => p.map(q => q.map(Math.round))), [[[0, 0], [7, 0]], [[23, 0], [40, 0], [40, 20]]], 'o muro sai de dentro da pista');
  assert.deepEqual(abrir(linha, [], [{ p: [10, 1, 20, 1], l: 5, m: 0 }]), [linha], 'na rua de pedestres ele fica');
  assert.equal(abrir(linha, [], [{ p: [25, -5, 25, 5], l: 2.4 }]).length, 2, 'a calçada que atravessa abre');
  const t = criarTerreno({ ruas: [], predios: [], agua: [], verde: [], muros: [{ t: 'muro', p: [-10, 0, 10, 0] }] }, 20);
  assert.ok(!livre(t, 0, 0, 0.35) && livre(t, 0, 2, 0.35) && livre(t, 12, 0, 0.35));
});

test('canteiro: só entre pistas de sentidos opostos, sem tapar canal nem rua que cruza', () => {
  const via = (p, o) => rua(p, { m: 1, c: 'primary', l: 8, ...o }), area = l => l.reduce((s, [a, b, , d]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(d[0] - a[0], d[1] - a[1]), 0);
  const montar = (ruas, canais = []) => { const m = { ruas, canais, predios: [], agua: [], verde: [] }; return canteiros(m, criarTerreno(m, 80)); };
  const norte = via([4, 40, 4, -40]), sul = via([-10, -40, -10, 40]), l = montar([norte, sul]); // o vão vai de x = -6 a x = 0
  assert.ok(Math.abs(area(l) - 6 * 80) < 15 && l.flat().every(([x]) => x > -6.1 && x < 0.1));
  assert.equal(montar([norte, via([-10, 40, -10, -40])]).length, 0, 'mesmo sentido');
  assert.equal(montar([norte, via([-40, -40, -40, 40])]).length, 0, 'longe demais');
  assert.equal(montar([via([-10, 40, -10, -40]), via([4, -40, 4, 40])]).length, 0, 'a outra pista fica à direita');
  assert.ok(area(montar([norte, sul, rua([-30, 0, 30, 0])])) < 6 * 80 - 20, 'a rua que cruza passa');
  assert.equal(montar([norte, sul], [faixa([[-3, -40], [-3, 40]], 5).flat()]).length, 0, 'canal no meio');
  assert.deepEqual(faixa([[0, 0], [10, 0]], 4).map(p => p.map(v => v + 0)), [[0, 2], [10, 2], [10, -2], [0, -2]]);
});

test('o pagamento conta os 100 m completos, e a gorjeta vem das estrelas', () => {
  assert.equal(pagamento('entregas', 350) + gorjeta(3), 11); // o exemplo da spec
  assert.equal(pagamento('corridas', 350) + gorjeta(1), 15);
  assert.deepEqual([99.9, 100, 399.9].map(m => pagamento('entregas', m)), [5, 6, 8]);
});

test('Espaço: uma retirada e dois destinos, o mais perto primeiro, cada um com o próprio pagamento e 3 estrelas num passeio normal', () => {
  const malha = criarMalha([rua([0, 0, 1400, 0])]), em = x => ({ no: noMaisPerto(malha, x, 0), x, z: 6 }), pontos = Array.from({ length: 29 }, (_, i) => em(i * 50)), clientes = ['Ana', 'Biu', 'Caio', 'Dora'], sorte = sorteio(9);
  const lugares = { buscar: [em(600), em(700)], entregar: pontos, embarcar: pontos }, dados = { malha, lugares, comidas: ['a', 'b', 'c'], clientes, eu: { x: 300, z: 0 }, aleatorio: sorte }, x = l => malha[l.no].x;
  for (const [sortear, app] of [[sortearEntrega, 'entregas'], [sortearCorrida, 'corridas']]) {
    assert.equal(levas(sortear({ ...dados, espaco: false })).length, 1, 'sem Espaço continua um destino só');
    let anterior = null, voltou = false;
    for (let i = 0; i < 60; i++) {
      const o = sortear({ ...dados, anterior, espaco: true }), [a, b] = levas(o), de = x(o.origem);
      assert.ok(b && o.app === app && a.destino.no !== b.destino.no && a.cliente !== b.cliente && (app === 'corridas' || a.comida !== b.comida));
      assert.ok(a.metros <= b.metros && [a, b].every(l => l.metros >= 180 && l.metros <= 520 && Math.abs(l.metros - Math.abs(x(l.destino) - de)) < 1));
      assert.ok(Math.abs(a.percurso - a.metros) < 1 && Math.abs(b.percurso - a.metros - Math.abs(x(b.destino) - x(a.destino))) < 1, 'o segundo conta o caminho pelo primeiro');
      assert.ok(b.percurso - a.percurso >= 80 && b.percurso - a.percurso <= 520, 'os destinos não ficam colados nem longe');
      if (b.percurso > b.metros + 200) voltou = true;
      const { parada } = TRABALHOS[app], gasto = b.percurso / 6.5 + parada * 2;
      assert.equal(estrelas(gasto, b.percurso, parada * 2), 3);
      assert.ok(levas(anterior).every(l => l.destino !== a.destino && l.destino !== b.destino && l.cliente !== a.cliente && l.cliente !== b.cliente), 'Ver outra muda os dois');
      anterior = o;
    }
    assert.ok(voltou, 'algum sorteio tem destinos em lados opostos');
  }
  const p = { ...progressoInicial(), dinheiro: 60 };
  assert.ok(comprar(p, 'moto', 'espaco') && !comprar(p, 'moto', 'espaco') && p.dinheiro === 0 && p.veiculos.moto.espaco && !p.veiculos.carro.espaco);
});

test('o progresso salvo volta igual, e dado inválido volta ao início', () => {
  const p = { ...progressoInicial(), dinheiro: 42, trabalhos: 7, estrelas: 18, camera: 2 }, com = m => JSON.stringify({ ...p, ...m });
  p.veiculos.moto = { velocidade: true, espaco: false, cor: '#2a62d8' };
  assert.deepEqual(lerProgresso(JSON.stringify(p)), p);
  const { moto, carro } = p.veiculos;
  for (const ruim of [null, '', '{"versao":1', 'null', '7', '[]', com({ versao: 2 }), com({ dinheiro: -1 }), com({ dinheiro: 1.5 }), com({ dinheiro: '42' }), com({ estrelas: null }), com({ camera: 3 }),
    com({ veiculos: null }), com({ veiculos: { moto } }), com({ veiculos: { moto, carro, patins: moto } }), com({ veiculos: { moto, carro: null } }), com({ veiculos: { moto, carro: { ...carro, cor: 'red' } } })])
    assert.deepEqual(lerProgresso(ruim), progressoInicial(), String(ruim));
  assert.deepEqual(lerProgresso('{"entregas":3,"estrelas":8,"camera":0}'), { ...progressoInicial(), camera: 0 }, 'do formato antigo fica a câmera');
});

test('Garagem: sem dinheiro nada muda, velocidade não cobra duas vezes, e cada veículo tem as próprias melhorias', () => {
  const p = { ...progressoInicial(), dinheiro: 59 }, antes = structuredClone(p);
  assert.equal(comprar(p, 'moto', 'velocidade'), false);
  assert.deepEqual(p, antes);
  p.dinheiro = 75;
  assert.ok(comprar(p, 'moto', 'velocidade') && !comprar(p, 'moto', 'velocidade'));
  assert.equal(p.dinheiro, 15);
  assert.ok(comprar(p, 'moto', 'cor', '#2a62d8') && !comprar(p, 'moto', 'cor', '#2a62d8'), 'a mesma cor não cobra');
  assert.equal(comprar(p, 'moto', 'cor', '#2f9e44'), false);
  assert.equal(p.dinheiro, 5);
  assert.deepEqual(p.veiculos, { moto: { velocidade: true, espaco: false, cor: '#2a62d8' }, carro: antes.veiculos.carro });
  assert.deepEqual(lerProgresso(JSON.stringify(p)), p, 'o que foi comprado volta ao abrir de novo');
  assert.equal(velocidadeMaxima('moto', p.veiculos.moto), 18);
  assert.equal(velocidadeMaxima('carro', p.veiculos.carro), 17);
  for (const cor of Object.keys(CORES)) assert.equal(lerProgresso(JSON.stringify({ ...p, veiculos: { ...p.veiculos, carro: { ...antes.veiculos.carro, cor } } })).veiculos.carro.cor, cor);
});

test('o passageiro conta uma curiosidade por vez, sem repetir na corrida e com tempo de ler', () => {
  const museu = { texto: 'olha o museu', x: 500, z: 0 }, soltas = ['a cidade é alta', 'o trem chegou', 'aqui tem forró'].map(texto => ({ texto })), c = criarConversa([museu, ...soltas]);
  const longe = { x: 0, z: 0 }, perto = { x: 500 - PERTO + 5, z: 0 };
  const viagem = (s, eu, chegando) => { const falas = []; for (let t = 0; t < s; t += 0.1) { const f = c.passar(0.1, eu, chegando); if (f !== falas.at(-1)?.f) falas.push({ f, s: 0 }); falas.at(-1).s += 0.1; } return falas.filter(x => x.f); };
  c.embarcar();
  const primeira = viagem(200, longe);
  assert.deepEqual(primeira.map(x => x.f), soltas.map(q => q.texto), 'todas uma vez, menos a do lugar que não passou');
  for (const { f, s } of primeira) assert.ok(Math.abs(s - tempoDeLer(f)) < 0.3 && s >= 3);
  assert.deepEqual(viagem(30, perto).map(x => x.f), [museu.texto]);
  assert.deepEqual(viagem(60, perto), [], 'não repete na mesma corrida');
  c.embarcar();
  assert.deepEqual(viagem(5, perto, true).map(x => x.f), [museu.texto], 'o lugar vale mesmo chegando, e logo');
  c.calar();
  assert.equal(c.passar(0.1, longe), null, 'ao chegar, o balão some');
  assert.deepEqual(viagem(60, longe, true), [], 'perto do destino não começa outro assunto');
  c.embarcar();
  assert.equal(viagem(12, longe)[0].f, soltas[0].texto);
  c.embarcar();
  assert.equal(viagem(12, longe)[0].f, soltas[1].texto, 'a corrida seguinte começa por outra');
});

test('no Passeio só aparece curiosidade de lugar, uma vez cada', () => {
  const c = criarConversa([{ texto: 'a cidade é alta' }, { texto: 'olha o museu', x: 500, z: 0 }], true), falas = new Set();
  const passar = (s, x) => { let trocas = 0, antes = null; for (let t = 0; t < s; t += 0.1) { const f = c.passar(0.1, { x, z: 0 }); if (f && f !== antes) { trocas++; falas.add(f); } antes = f; } return trocas; };
  assert.equal(passar(60, 0), 0);
  assert.equal(passar(60, 480), 1);
  assert.deepEqual([...falas], ['olha o museu']);
});

test('o Alfinete vai para a rua mais perto, só onde se chega e de onde se sai na mão certa', () => {
  // Um quarteirão de mão dupla e, saindo dele, uma rua sem volta que morre na borda
  const ruas = [rua([0, 0, 100, 0], { n: 'Rua de Cima' }), rua([100, 0, 100, 100, 0, 100, 0, 0], { n: 'Rua da Volta' }), rua([100, 0, 200, 0], { n: 'Rua Sem Volta', m: 1 }), rua([50, 0, 50, 40], { n: 'Calçadão', c: 'pedestrian' })];
  const malha = criarMalha(ruas), circula = idaEVolta(malha), terreno = { em: (x, z) => x > 20 && x < 60 && z > 60 && z < 90 ? AGUA : 0 }, m = { malha, circula, terreno, raio: 250, ruas };
  const a = alfineteEm(m, 42, 9);
  assert.deepEqual([a.nome, a.x, a.z], ['Rua de Cima', 40, 0]);
  assert.equal(alfineteEm(m, 40, 75), null, 'na água');
  assert.equal(alfineteEm(m, 251, 0), null, 'fora do mapa');
  const b = alfineteEm(m, 190, 3);
  assert.ok(circula.has(b.no) && b.x === 100, 'da rua sem volta, recua até a esquina');
  assert.deepEqual([alfineteNaRua(m, 'Rua da Volta', { x: 130, z: 62 }).x, alfineteNaRua(m, 'Rua da Volta', { x: 130, z: 62 }).z], [100, 60], 'o ponto da rua mais perto do jogador');
  const p = alfineteNaRua(m, 'Calçadão', { x: 50, z: 50 });
  assert.ok(circula.has(p.no) && p.nome === 'Calçadão');
  assert.deepEqual([alfineteNoMarco(m, { nome: 'Museu', x: 61, z: -20 }).nome, alfineteNoMarco(m, { nome: 'Museu', x: 61, z: -20 }).x], ['Museu', 60]);
  assert.ok(chegouAoAlfinete({ x: 45, z: 5, pe: true }, a) && chegouAoAlfinete({ x: 45, z: 5, sobe: 0 }, a) && !chegouAoAlfinete({ x: 60, z: 0 }, a));
  assert.ok(!chegouAoAlfinete({ x: 40, z: 0, sobe: 0 }, { ...a, sobe: 5.2 }), 'embaixo do viaduto não é em cima');
});

test('a busca acha rua e Marco sem ligar para acento, maiúscula e abreviação', () => {
  const l = criarIndice(['Rua Doutor Severino Cruz', 'Rua Severino Cabral', 'Avenida Prefeito Severino Cabral', 'Rua João da Mata', 'Rua João da Mata', undefined].map(n => ({ n })), [{ nome: 'Museu dos Três Pandeiros' }]), nomes = t => procurar(l, t).map(x => x.nome);
  assert.deepEqual(nomes('JOAO'), ['Rua João da Mata'], 'um por nome');
  assert.deepEqual(nomes('joão da'), ['Rua João da Mata']);
  assert.deepEqual(nomes('dr severino'), ['Rua Doutor Severino Cruz']);
  assert.deepEqual(nomes('severino cab'), ['Rua Severino Cabral', 'Avenida Prefeito Severino Cabral']);
  assert.ok(procurar(l, 'tres pand')[0].marco);
  assert.deepEqual([nomes(''), nomes('r'), nomes('xyz'), nomes('.*')], [[], [], [], []]);
  assert.equal(procurar(l, 'severino', 2).length, 2);
});

test('o bloco de um marco fica sempre do lado certo, em qualquer sentido dos pontos', () => {
  const base = [[0, 0, 0], [2, 0, 0], [2, 0, 3], [0, 0, 3]], sobe = a => a.map(([x, , z]) => [x, 4, z]), volume = aneis => {
    const p = FORMAS.bloco(aneis).attributes.position.array; let v = 0;
    for (let i = 0; i < p.length; i += 9) v += (p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) + p[i + 1] * (p[i + 5] * p[i + 6] - p[i + 3] * p[i + 8]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6])) / 6;
    return v;
  };
  const volta = [...base].reverse();
  for (const b of [base, volta]) assert.ok(Math.abs(volume([b, sobe(b)]) - 24) < 1e-4);
});

test('praia é só a areia de cidade que tem mar', () => {
  const verde = [{ t: 'areia', p: [0, 0, 20, 0, 20, 20, 0, 20] }, { t: 'grama', p: [30, 0, 50, 0, 50, 20, 30, 20] }], base = { ruas: [], predios: [], agua: [], verde };
  const comMar = criarTerreno({ ...base, mar: [[60, 0, 80, 0, 80, 20, 60, 20]] }, 100), semMar = criarTerreno(base, 100);
  assert.deepEqual([[10, 10], [40, 10], [70, 10]].map(p => comMar.naPraia(...p)), [true, false, false]);
  assert.equal(semMar.naPraia(10, 10), false);
});

test('entre a ciclovia, o calçadão e o açude é tudo piso, e longe da água nada muda', () => {
  const ruas = [{ c: 'cycleway', p: [0, 0, 30, 0] }, { c: 'footway', p: [0, -4, 30, -4] }, { c: 'footway', p: [15, 0, 15, 9] }], acude = z => [[-20, z, 50, z, 50, z - 40, -20, z - 40]];
  const alcance = z => { const f = pisoDaBeira({ ruas, agua: acude(z) }).flat().map(q => q[1]); return f.length ? [Math.min(...f), Math.max(...f)] : null; };
  assert.deepEqual(alcance(-7), [-7, 0]); // vai até a água, e não passa para o lado da rua
  assert.deepEqual(alcance(-30), [-4, 0]); // água longe: vai só até o calçadão
  assert.equal(alcance(-100), null);
});

const pedacosDaMureta = (...a) => muretaDaMargem(...a).flatMap(({ linha, fechada }) => linha.slice(fechada ? 0 : 1).map((b, i) => [fechada ? linha.at(i - 1) : linha[i], b]));
test('a mureta do açude contorna o calçadão rente à água e só abre na ponte', () => {
  const acude = [[-30, -30], [30, -30], [30, 30], [-30, 30]];
  for (const v of [acude, [...acude].reverse()]) {
    const terreno = new Terreno(60);
    terreno.poligono(v.flat(), AGUA);
    const inteira = pedacosDaMureta(v, terreno).length;
    terreno.linha([-30, -45, -30, 45], 1.2, RUA); // calçadão em cima da margem oeste
    const comCalcadao = pedacosDaMureta(v, terreno), oeste = comCalcadao.filter(p => p.every(([x, z]) => x < -25 && Math.abs(z) < 25));
    assert.ok(oeste.length >= 16 && oeste.flat().every(([x]) => x >= -29 && x < -27.5), 'do lado da água do calçadão');
    assert.ok(comCalcadao.length >= inteira - 3, `${comCalcadao.length} de ${inteira}`);
    assert.ok(muretaDaMargem(v, terreno).length === 1 && muretaDaMargem(v, terreno)[0].fechada, 'uma linha só, sem emenda');
    assert.ok(!pedacosDaMureta(v, terreno, [[-5, 25, 5, 25, 5, 40, -5, 40]]).flat().some(([x, z]) => z > 25 && Math.abs(x) < 5), 'a boca do canal fica aberta');
    terreno.linha([0, 0, 50, 0], 2, RUA); // ponte na margem leste
    assert.ok(!pedacosDaMureta(v, terreno).some(([a, b]) => a[0] > 25 && b[0] > 25 && Math.min(a[1], b[1]) < 1.9 && Math.max(a[1], b[1]) > -1.9), 'a ponte fica aberta');
  }
});

test('o marco toma o lugar da casa que contém o ponto dele, e só dela', () => {
  const casa = x => ({ p: [x, 0, x + 4, 0, x + 4, 4, x, 4] }), casas = [casa(0), casa(10)];
  assert.deepEqual(semMarco(casas, [{ substitui: [123, [12, 2]] }, {}], p => p), [casas[0]]);
});

test('cada casa sorteia pelo próprio lugar, e a cidade fica na proporção pedida', () => {
  assert.equal(sorteDaCasa(12.3, -45.6)(), sorteDaCasa(12.3, -45.6)(), 'o mesmo lugar dá sempre a mesma casa');
  let altas = 0, lojas = 0;
  for (let x = 0; x < 100; x++) for (let z = 0; z < 100; z++) { const s = sorteDaCasa(x * 8 - 400, z * 11 - 550); altas += s() < 0.22; lojas += s() < 0.75; }
  assert.ok(Math.abs(altas / 10000 - 0.22) < 0.02 && Math.abs(lojas / 10000 - 0.75) < 0.02, `${altas} casas de dois andares e ${lojas} lojas em 10 mil`);
});

test('o relevo acompanha a grade, deixa a água plana e nivela o chão do marco', () => {
  const lado = 30, borda = 300, n = 21, linhas = Array.from({ length: n }, () => Array.from({ length: n }, (_, i) => 5000 + i * 15)); // sobe 5% para leste
  const mapa = { relevo: { lado, borda, linhas }, agua: [[-40, -40, 40, -40, 40, 40, -40, 40]] }, r = criarRelevo(mapa);
  assert.ok(Math.abs(r.em(180, 0) - r.em(150, 0) - 1.5) < 1e-9);
  assert.ok(Math.abs(r.rampa(200, 100)[0] - 0.05) < 1e-9 && Math.abs(r.rampa(200, 100)[1]) < 1e-9);
  const agua = [[-40, -40], [0, 0], [40, 40], [40, -40]].map(p => r.em(...p));
  assert.ok(Math.max(...agua) - Math.min(...agua) < 0.05, 'o açude não pode ficar inclinado');
  // Virado para leste (h = 90°) o nariz sobe; virado para o sul, o lado esquerdo, que é o leste, fica mais alto
  const [nariz, lado1] = r.giro(200, 0, Math.PI / 2), [nariz2, lado2] = r.giro(200, 0, 0);
  assert.ok(nariz < -0.04 && Math.abs(lado1) < 1e-9 && Math.abs(nariz2) < 1e-9 && lado2 > 0.04);
  const plano = criarRelevo(mapa, [[150, 150, 210, 150, 210, 210, 150, 210]]);
  assert.ok(Math.abs(plano.em(155, 180) - plano.em(205, 180)) < 0.5, 'sem nivelar seriam 2,5 m');
  assert.equal(criarRelevo({ agua: [] }).em(10, 10), 0, 'cidade sem relevo é plana');
});

test('a subida pesa um pouco e nunca para o veículo', () => {
  assert.equal(naSubida(0), 1); assert.equal(naSubida(-0.2), 1, 'a descida não muda a velocidade');
  assert.ok(naSubida(0.05) < 1 && naSubida(0.05) > naSubida(0.1)); assert.equal(naSubida(5), 0.75);
});

// Uma avenida que passa por cima de uma rua: rampa, ponte de 200 m e rampa
const comViaduto = (ponta = 300) => ({ agua: [], verde: [], predios: [], ruas: [
  { c: 'primary', n: 'Alta', l: 8, m: 0, p: [-ponta, 0, -100, 0] }, { c: 'primary', n: 'Alta', l: 8, m: 0, k: 1, p: [-100, 0, 100, 0] }, { c: 'primary', n: 'Alta', l: 8, m: 0, p: [100, 0, ponta, 0] },
  { c: 'residential', n: 'Baixa', l: 7, m: 0, p: [0, -200, 0, 200] }] });

test('o viaduto passa por cima da outra rua e chega ao chão nas pontas', () => {
  const { ruas } = comViaduto(), v = criarViadutos(ruas, criarRelevo({ agua: [] }));
  assert.deepEqual([...v.altas], [ruas[1]]);
  assert.ok(v.piso(0, 0, 5).y > 4.2, 'cabe um carro embaixo');
  assert.equal(v.piso(0, 0, 0).y, 0, 'quem vem por baixo continua embaixo');
  let y = 0; // quem segue pela avenida sobe e desce sem degrau
  for (let x = -290; x <= 290; x += 1) { const p = v.piso(x, 0, y); assert.ok(Math.abs(p.y - y) < 0.2, `degrau em ${x}`); y = p.y; if (x === 0) assert.ok(y > 4.2); }
  assert.equal(y, 0);
  // Ponte que não cruza rua, como a do canal, fica no chão
  assert.equal(criarViadutos(ruas.slice(0, 3), criarRelevo({ agua: [] })).altas.size, 0);
  // Esquina perto demais: a rampa não cabe
  const curto = [{ ...ruas[1], p: [-15, 0, 15, 0] }, { ...ruas[0], p: [-100, 0, -15, 0] }, { ...ruas[2], p: [15, 0, 100, 0] }, ruas[3], { ...ruas[3], p: [-15, -50, -15, 0] }, { ...ruas[3], p: [15, 0, 15, 50] }];
  assert.equal(criarViadutos(curto, criarRelevo({ agua: [] })).altas.size, 0);
});

test('ao lado da rampa, carro e pedestre não entram na parede dela', () => {
  const mapa = comViaduto();
  mapa.ruas.push({ c: 'primary', n: 'Marginal', l: 7, m: 1, p: [-300, 0, -90, 3, 90, 3, 300, 0] }); // corre colada: a rampa entra 4,5 m nela, até a faixa dos carros
  const v = criarViadutos(mapa.ruas, criarRelevo({ agua: [] })), malha = criarMalha(mapa.ruas);
  v.marcar(malha);
  const naMarginal = (de, ate) => malha.filter(n => n.x >= de && n.x <= ate).flatMap(n => n.viz).filter(q => q.rua.n === 'Marginal' && q.livre && malha[q.no].x <= ate), marginal = naMarginal(-90, -50);
  assert.equal(marginal.length, 2);
  for (const q of marginal) { assert.ok(!q.aPe, 'a calçada do lado da rampa fica sem gente'); for (const o of q.mao) assert.ok(3 + o - 1 > 4 && o <= 3.5, `faixa a ${o} m do eixo`); }
  assert.ok(naMarginal(-10, 10).every(q => q.aPe && q.mao[0] === 1.75), 'debaixo da parte alta, tudo volta ao normal');
  assert.ok(v.porCima(mapa.ruas[0]) && v.porCima(mapa.ruas[1]) && !v.porCima(mapa.ruas[3]), 'a rua que sobe para a ponte também anda por cima');
});

test('ninguém estaciona no viaduto nem colado na rampa, e a borda não dá degrau onde a largura muda', () => {
  const { ruas } = comViaduto(); ruas[2].l = 12; // a rua que continua a ponte é mais larga
  const v = criarViadutos(ruas, criarRelevo({ agua: [] }));
  assert.ok(!v.estaciona(0, 3) && !v.estaciona(-110, 6), 'na pista e na faixa ao lado da rampa');
  assert.ok(v.estaciona(-110, 12) && v.estaciona(0, 60), 'longe dela, sim');
  const pontas = v.trechos.flatMap(t => [[t.a, t.ma], [t.b, t.mb]]).filter(([q]) => q[0] === 100);
  assert.deepEqual(pontas.map(([, m]) => m), [5, 5]);
});

test('na ladeira, quem passa pela ponta da rampa sai para a rua do lado sem degrau nem parede invisível', () => {
  const lado = 30, borda = 330, linhas = Array.from({ length: 23 }, (_, j) => Array.from({ length: 23 }, () => 5000 - j * 300)); // cai 10% para o sul, de lado para a avenida
  const mapa = comViaduto(); Object.assign(mapa, { relevo: { lado, borda, linhas } });
  mapa.ruas[2].l = mapa.ruas[1].l = mapa.ruas[0].l = 10;
  const t = criarTerreno(mapa, 320), eixo = x => { const p = t.viadutos.piso(x, 0, 1e4); return p.y - t.relevo.em(x, 0); };
  let x = -290; while (eixo(x + 1) < 0.3) x++; // o último ponto em que a rampa ainda está rente ao chão
  const p = t.viadutos.piso(x, 4.5, 1e4);
  assert.ok(Math.abs(p.sobe - eixo(x)) < 0.05, `beirada a ${p.sobe} m do chão`);
  Object.assign(t, { y: p.y, sobe: p.sobe });
  assert.ok(!t.barrado(x, 7), 'dá para sair de lado');
  assert.ok(Math.abs(t.viadutos.piso(0, 4, 1e4).y - t.viadutos.piso(0, -4, 1e4).y) < 1e-9, 'no alto a pista é plana');
});

test('no viaduto a borda segura, embaixo se passa, e a rota não troca de nível', () => {
  const mapa = comViaduto(), t = criarTerreno(mapa, 320), malha = criarMalha(mapa.ruas);
  t.viadutos.marcar(malha);
  Object.assign(t, { y: 5, sobe: 5 });
  assert.ok(!t.barrado(0, 2) && t.barrado(0, 5), 'em cima: pista livre e borda fechada');
  Object.assign(t, { y: 0, sobe: 0 });
  assert.ok(!t.barrado(0, 5) && !t.barrado(0, 0), 'embaixo passa');
  const baixo = t.viadutos.trechos.find(q => q.ha > 1.5 && q.ha < 2.5);
  assert.ok(t.barrado(baixo.a[0], 0), 'a rampa baixa barra quem vem do lado');
  assert.equal(ruaEm(malha, 1, 1, false, 0)[0].v.rua.n, 'Baixa');
  assert.ok(ruaEm(malha, 1, 1, false, 5).every(q => q.v.rua.n === 'Alta'));
});

test('o direcional anda, vira, freia e aponta para o rumo na vista que não gira', () => {
  const em = (graus, f = 1) => ({ x: Math.sin(graus * Math.PI / 180) * f, y: -Math.cos(graus * Math.PI / 180) * f });
  assert.deepEqual(comandar(em(90, 0.1)), { cima: false, baixo: false, vira: 0, forca: 0.35 }, 'dedo quase parado não faz nada');
  assert.deepEqual(comandar(em(5)), { cima: true, baixo: false, vira: 0, forca: 1 }, 'quase reto segue reto');
  assert.deepEqual(comandar(em(90)), { cima: true, baixo: false, vira: -1, forca: 1 }, 'para o lado anda e vira tudo');
  assert.equal(comandar(em(-90)).vira, 1);
  assert.ok(comandar(em(35)).vira < 0 && comandar(em(35)).vira > -0.4, 'pouco para o lado vira pouco');
  assert.equal(Math.abs(comandar(em(40, 0.3)).vira), 0, 'perto do meio, o tremor do dedo não vira');
  assert.ok(comandar(em(0, 0.4)).forca < 0.6, 'pouco dedo anda devagar');
  assert.deepEqual(comandar(em(180)), { cima: false, baixo: true, vira: 0, forca: 1 }, 'para baixo freia, sem virar');
  // Na vista que não gira, o jogador acaba olhando para onde o dedo aponta, de qualquer rumo
  for (const alvo of [0, 90, 180, -90]) for (let h = -3; h < 3; h += 0.7) {
    let r = h; for (let i = 0; i < 200; i++) r += comandar(em(alvo), Math.PI - r).vira * 0.05;
    const quer = Math.PI - alvo * Math.PI / 180;
    assert.ok(Math.cos(r - quer) > 0.99, `${alvo} graus, saindo de ${h}`);
  }
  assert.ok(comandar(em(180), 0, 8).baixo && comandar(em(180), 0, 1).cima, 'em velocidade, freia antes da meia-volta');
});

test('nos botões de virar, toque curto corrige pouco e segurar faz a esquina', () => {
  // Quantos graus o Veículo vira com o botão apertado por `seg`, a 11 m/s
  const graus = (seg, V = VEICULOS.carro) => {
    const volante = {}, dt = 1 / 60; let giro = 0, h = 0;
    for (let t = 0; t < 3; t += dt) { const vira = firmar(volante, t < seg ? 1 : 0, dt); giro += (vira - giro) * dt * prontidao(vira, giro, true); h += giro * dt * (V.vira - 11 * 0.055); }
    return h * 180 / Math.PI;
  };
  for (const V of [VEICULOS.moto, VEICULOS.carro]) {
    assert.ok(graus(0.1, V) > 1 && graus(0.1, V) < 3, `toque curto virou ${graus(0.1, V)}`);
    assert.ok(graus(1.8, V) > 80, `segurar virou ${graus(1.8, V)}`);
  }
  const volante = {}; for (let i = 0; i < 60; i++) firmar(volante, 1, 1 / 60);
  assert.equal(firmar(volante, 1, 1 / 60), 1);
  assert.equal(firmar(volante, -1, 1 / 60), -0.35, 'trocar de lado começa leve outra vez');
  assert.equal(prontidao(0, 1, false), 7, 'no teclado nada muda');
});

const via = (p, l = 7, m = 0) => ({ c: 'residential', n: 'Rua', l, m, p });
test('a placa avisa a próxima curva do caminho, e o Veículo para no lugar e atrás dos carros', () => {
  const malha = criarMalha([via([-200, 0, 0, 0]), via([0, 0, 200, 0]), via([0, 0, 0, 200]), via([200, 0, 200, 100])]), eu = { x: -50, z: 1.75, h: Math.PI / 2, v: 8, sobe: 0 };
  const ate = (x, z) => caminhosAte(malha, noMaisPerto(malha, x, z)), c = proximaCurva(malha, ate(0, 200), eu);
  assert.ok(c.lado === -1 && Math.abs(c.m - 50) < 1, 'à direita, em 50 m');
  assert.equal(proximaCurva(malha, ate(200, 100), eu, 1000), null, 'rua que só dobra não é curva');
  assert.ok(proximaCurva(malha, ate(-200, 0), eu).volta, 'caminho para trás pede a volta');
  assert.equal(pararEm(eu, { x: -50, z: 6 }, 8), 0); assert.ok(pararEm(eu, { x: -40, z: 6 }, 8) < 11); assert.equal(pararEm(eu, { x: -40, z: 30 }, 8), Infinity);
  assert.ok(atrasDe({}, eu, [{ x: -44, z: 1.75, h: Math.PI / 2, v: 0 }], 2.3, 0.03) < 2); assert.equal(atrasDe({}, eu, [{ x: -44, z: -1.75, h: -Math.PI / 2, v: 5 }], 2.3, 0.03), Infinity);
});

test('na divisão da rua, a placa avisa o ramo que não é o de seguir reto', () => {
  const ramo = g => via([200, 0, 200 + 150 * Math.cos(g * Math.PI / 180), -150 * Math.sin(g * Math.PI / 180)]);
  for (const [a, b] of [[0, -25], [0, 25], [3, 30], [50, 90], [-50, -90]]) for (const g of [a, b]) {
    const malha = criarMalha([via([0, 0, 200, 0]), ramo(a), ramo(b)]), r = g * Math.PI / 180, campo = caminhosAte(malha, noMaisPerto(malha, 200 + 150 * Math.cos(r), -150 * Math.sin(r)));
    const c = proximaCurva(malha, campo, { x: 175, z: 1.75, h: Math.PI / 2, v: 9, sobe: 0 });
    if (Math.abs(g) >= 25) assert.equal(c?.lado, Math.sign(g), `ramo de ${g} graus, com o outro a ${g === a ? b : a}`);
    if (g === 0) assert.equal(c, null, 'quem segue reto não vira');
  }
});

// ---- Cidade viva ----
test('ônibus: para no ponto do lado dele, espera e segue; o carro passa direto', () => {
  const mapa = { ruas: [rua([-300, 0, 300, 0], { c: 'primary', l: 14 })], onibus: [20, 8] }, nos = criarMalha(mapa.ruas), t = criarTransito(nos, mapa, sorteio(3)), pontos = criarPontos(nos, mapa);
  assert.equal(pontos.length, 1);
  assert.ok(Math.abs(pontos[0].x - 20) < 2.1 && pontos[0].z > 7, 'na calçada do lado do ponto');
  assert.ok(Math.cos(pontos[0].h) < -0.99, 'de frente para a rua');
  const parado = extra => {
    const a = { faixa: 0.99, ritmo: 1, ...extra };
    while (a.fora !== false || a.x > -60 || Math.sin(a.h) < 0) t.nascer(a, [], { ...LONGE, x: 0, z: 0 });
    let s = 0, onde;
    for (let i = 0; i < 60 * 60 && !a.fora && a.x < 100; i++) { t.andar(a, 1 / 60, i / 60, [a], LONGE); if (a.v < 0.6) { s += 1 / 60; onde = a.x; } }
    assert.ok(a.x >= 100, 'segue viagem');
    return { s, onde };
  };
  const o = parado({ onibus: true, sobra: ONIBUS.sobra });
  assert.ok(o.s > 4.5 && o.s < 7 && Math.abs(o.onde - 20) < 2.6, JSON.stringify(o));
  assert.equal(parado({}).s, 0);
});

test('ônibus: carro e jogador guardam distância da traseira, e a batida conta o comprimento todo', () => {
  const onibus = { x: 0, z: 0, h: 0, v: 0, onibus: true, sobra: ONIBUS.sobra };
  assert.ok(batida(VEICULOS.moto, { x: 0, z: -5.5, h: 0 }, onibus) && batida(VEICULOS.carro, { x: 0, z: -6.5, h: 0 }, onibus));
  assert.equal(batida(VEICULOS.moto, { x: 0, z: -7, h: 0 }, onibus), null);
  assert.equal(batida(VEICULOS.moto, { x: 2.6, z: 3, h: 0 }, onibus), null, 'passa ao lado');
  assert.ok(atrasDe({}, { x: 0, z: -12, h: 0 }, [onibus], VEICULOS.moto.comp, 0.1) < atrasDe({}, { x: 0, z: -12, h: 0 }, [{ ...onibus, sobra: 0 }], VEICULOS.moto.comp, 0.1));
});

test('cenas de rua: quem está perto aparece primeiro, e ninguém muda de lugar à toa', () => {
  const cena = x => ({ x, z: 0, gente: [{ x, z: 0 }, { x: x + 1, z: 0 }] }), cenas = [cena(100), cena(10), cena(500)], b = [{}, {}, {}];
  ocupar(b, cenas, { x: 0, z: 0 });
  assert.deepEqual(b.map(q => q.lugar.x), [10, 11, 100]);
  const antes = b.map(q => q.lugar);
  ocupar(b, cenas, { x: 3, z: 0 });
  assert.deepEqual(b.map(q => q.lugar), antes);
  ocupar(b, cenas, { x: 500, z: 0 });
  assert.deepEqual(b.map(q => q.lugar?.x), [500, 501, undefined]);
});

test('roda de bola: cada passe sai de quem recebeu o anterior, e todos jogam', () => {
  const vistos = new Set();
  for (let k = 0; k < 10; k++) { const a = passe(k * 1.15 + 0.5), b = passe((k + 1) * 1.15 + 0.5); assert.equal(a.para, b.de); assert.notEqual(a.de, a.para); vistos.add(a.de); }
  assert.equal(vistos.size, 5);
});

test('pombos: ciscam no chão, voam para longe de quem chega e pousam em outro lugar', () => {
  const b = Object.assign(criarBando(sorteio(1)), { x: 0, z: 0 }), eu = { x: 0, z: -20 };
  cuidarDoBando(b, eu, 0, () => null);
  assert.ok(avesDe(b, 0).every(a => a.y === 0));
  eu.z = -5; cuidarDoBando(b, eu, 1, () => null);
  const voo = avesDe(b, 3);
  assert.ok(voo.every(a => a.y > 3 && a.z > 5), 'sobem e fogem para o outro lado');
  cuidarDoBando(b, eu, 6, () => ({ x: 60, z: 0 }));
  assert.ok(b.voa === null && b.x === 60);
});

test('cachorro: para e senta de vez em quando, e fica feliz com o jogador a pé por perto', () => {
  const c = { x: 0, z: 0 }, sorte = sorteio(2); let quieto = 0;
  for (let i = 0; i < 1200; i++) if (humor(c, { x: 99, z: 0 }, 0.05, sorte)) quieto++;
  assert.ok(quieto > 60 && quieto < 800, `${quieto}`);
  humor(c, { x: 2, z: 0, pe: true }, 0.05, sorte); assert.ok(c.feliz);
  humor(c, { x: 2, z: 0 }, 0.05, sorte); assert.ok(!c.feliz);
});

// ---- Detalhes: lugares do dia a dia, lombadas e placas ----
const cidadezinha = extra => ({ ruas: [rua([-100, 0, 0, 0, 100, 0], { n: 'Rua Um' }), rua([0, -100, 0, 0, 0, 100], { n: 'Rua Dois' })], predios: [], agua: [], verde: [], arvores: [], ...extra });

test('o móvel do mapa sai da rua e do prédio para o lugar livre mais perto, ou some', () => {
  const predio = [20, 8, 60, 8, 60, 48, 20, 48], mapa = cidadezinha({ predios: [{ t: 'yes', p: predio }], moveis: [{ t: 'banco', p: [-40, 3] }, { t: 'banco', p: [40, 28] }] }), t = criarTerreno(mapa, 150), { moveis } = criarDetalhes(mapa, t);
  assert.equal(moveis.length, 1, 'no meio do prédio não cabe banco');
  assert.equal(t.em(moveis[0].x, moveis[0].z) & (RUA | SOLIDO), 0);
  assert.ok(Math.abs(Math.abs(moveis[0].g) - Math.PI) < 0.01, 'de frente para a rua, que fica ao norte');
});

test('posto: bombas debaixo da cobertura do mapa, ou de uma nova, sem tapar a rua', () => {
  for (const [predios, novas] of [[[], 1], [[{ t: 'roof', p: [30, 14, 46, 14, 46, 24, 30, 24], h: 5 }], 0]]) {
    const mapa = cidadezinha({ predios, servicos: [{ t: 'posto', p: [38, 19] }] }), t = criarTerreno(mapa, 150), { moveis } = criarDetalhes(mapa, t), quantos = k => moveis.filter(m => m.tipo === k).length;
    assert.deepEqual([quantos('cobertura'), quantos('bomba'), quantos('totem')], [novas, 2, 1]);
    for (const m of moveis.filter(q => q.tipo === 'bomba')) assert.ok(t.em(m.x, m.z) & SOLIDO, 'a bomba barra a passagem');
    const teto = moveis.find(m => m.tipo === 'cobertura') ?? { x: 38, z: 19 }, totem = moveis.find(m => m.tipo === 'totem');
    assert.ok(Math.abs(totem.x - teto.x) > 6 || Math.abs(totem.z - teto.z) > 4, 'o totem não atravessa a cobertura');
    for (let x = -99; x < 100; x++) assert.equal(t.em(x, 0) & SOLIDO, 0);
  }
});

test('serviço: vai para o prédio que contém o ponto, o mais perto ou o maior da escola', () => {
  const q = (x, z, l) => ({ p: [x, z, x + l, z, x + l, z + l, x, z + l] }), [a, b, c, d] = [q(0, 0, 10), q(20, 0, 10), q(100, 0, 5), q(110, 0, 20)];
  const donos = ligarServicos([{ t: 'farmacia', p: [5, 5] }, { t: 'agencia', p: [25, 14] }, { t: 'escola', p: [102, 2], a: [95, -5, 140, -5, 140, 40, 95, 40] }, { t: 'igreja', p: [60, 60] }, { t: 'posto', p: [25, 5] }], [a, b, c, d]);
  assert.deepEqual([donos.get(a), donos.get(b), donos.get(c), donos.get(d), donos.size], ['farmacia', 'agencia', undefined, 'escola', 3]);
});

test('lombada: sobe e desce, só na largura da rua, e o carro passa devagar por ela', () => {
  const mapa = cidadezinha({ ruas: [rua([-300, 0, 300, 0], { c: 'primary', l: 14 })], lombadas: [{ t: 'lombada', p: [0, 0.5] }] }), nos = criarMalha(mapa.ruas), l = criarLombadas(nos, mapa);
  assert.equal(l.lista.length, 1);
  assert.ok(l.altura(0, 0) > 0.09 && l.altura(0, 6) > 0.09 && l.altura(1.6, 0) === 0 && l.altura(0, 7.5) === 0);
  assert.ok(l.subida(-1, 0, Math.PI / 2) > 0 && l.subida(1, 0, Math.PI / 2) < 0 && l.subida(-1, 0, -Math.PI / 2) < 0);
  assert.ok(perfilDaLombada('elevada', 0) === perfilDaLombada('elevada', 2) && perfilDaLombada('elevada', 3.3) === 0);
  const t = criarTransito(nos, mapa, sorteio(3)), de = noMaisPerto(nos, -60, 0), vias = [];
  for (let i = de; nos[i].x < 100;) { const v = nos[i].viz.find(q => nos[q.no].x > nos[i].x); vias.push(v); i = v.no; }
  const a = { fora: false, de, vias, x: nos[de].x, z: 3, h: Math.PI / 2, v: 10, ritmo: 1, faixa: 0, espera: 0, aguarda: 0, ignora: 0, parado: 0, subindo: 0 }, longe = { x: 1e4, z: 1e4, v: 0, h: 0 };
  let em = null, antes = 0;
  for (let i = 0; i < 1200 && a.x < 60; i++) { t.andar(a, 1 / 60, i / 60, [a], longe); if (a.x < -30) antes = Math.max(antes, a.v); if (em === null && a.x >= 0) em = a.v; }
  assert.ok(antes > 7 && em !== null && em < 6, `chegou a ${em} m/s`);
});

test('placa de esquina: na calçada, com as duas ruas; rua que só muda de nome não ganha', () => {
  const mapa = cidadezinha(), nos = criarMalha(mapa.ruas), t = criarTerreno(mapa, 150), l = placasDeEsquina(nos.filter(n => n.viz.length > 2), nos, t);
  assert.equal(l.length, 1);
  assert.deepEqual(l[0].placas.map(p => p.nome).sort(), ['Rua Dois', 'Rua Um']);
  assert.ok(t.em(l[0].x, l[0].z) & CALCADA && !(t.em(l[0].x, l[0].z) & RUA));
  const reta = criarMalha([rua([-50, 0, 0, 0], { n: 'Rua A' }), rua([0, 0, 50, 0], { n: 'Rua B' }), rua([0, 0, 0, 40])]);
  assert.equal(placasDeEsquina(reta, reta, t).length, 0);
  assert.deepEqual([partirNome('Avenida Marechal Floriano Peixoto'), partirNome('Açude Velho')], [['Avenida', 'Marechal Floriano Peixoto'], ['', 'Açude Velho']]);
});

test('gerador: lê os lugares do OpenStreetMap, e a casa em cima do posto vira cobertura', () => {
  assert.deepEqual([{ amenity: 'bench' }, { leisure: 'playground' }, { man_made: 'tower', 'tower:type': 'communication' }, { man_made: 'tower' }].map(movelDe), ['banco', 'brinquedos', 'antena', undefined]);
  const culto = (religion, denomination) => servicoDe({ amenity: 'place_of_worship', religion, denomination });
  assert.deepEqual([culto('christian', 'roman_catholic'), culto('christian', 'baptist'), culto('spiritist'), culto()], ['catolica', 'igreja', undefined, undefined]);
  assert.deepEqual([trilhoDe({ railway: 'construction' }), trilhoDe({ railway: 'abandoned' }), lombadaDe({ traffic_calming: 'island' })], ['obra', undefined, undefined]);
  const p = [0, 0, 12, 0, 12, 10, 0, 10], mapa = { predios: [], casas: [{ p }, { p: p.map(v => v + 40) }], servicos: [{ t: 'posto', p: [5, 5] }] };
  cobrirPostos(mapa);
  assert.deepEqual([mapa.casas.length, mapa.predios], [1, [{ t: 'roof', p, h: 5 }]]);
  assert.deepEqual(trechosDentro([[0, 0], [1, 0], [9, 0], [2, 0], [3, 0], [9, 9], [1, 1]], ([x]) => x < 5), [[[0, 0], [1, 0]], [[2, 0], [3, 0]]]);
});

test('som do motor: sobe na marcha, cai na troca, não passa do teto e não oscila na velocidade do toque', () => {
  for (const m of Object.values(MOTORES)) {
    assert.ok(tomDoMotor(m, m.marchas[0] - 0.1) > tomDoMotor(m, 1));
    for (const v of m.marchas.slice(0, -1)) { assert.ok(tomDoMotor(m, v + 0.01) < tomDoMotor(m, v - 0.01)); assert.ok(Math.abs(v - 11) > 1); }
    assert.equal(tomDoMotor(m, 60), m.alto);
  }
  assert.ok(tomDoMotor(MOTORES.moto, 11) > tomDoMotor(MOTORES.carro, 11));
});

test('som da cidade: vem do lado certo, some ao longe, e a água só soa perto dela', () => {
  // De frente para o norte, o leste fica à direita; de frente para o sul, à esquerda
  assert.ok(daqui(10, 0, Math.PI, 40).lado > 0.7 && daqui(10, 0, 0, 40).lado < -0.7);
  assert.ok(daqui(5, 0, 0, 40).vol > daqui(20, 0, 0, 40).vol); assert.equal(daqui(50, 0, 0, 40).vol, 0);
  const lago = { em: x => x > 20 ? 2 : 0 }, a = emVolta(lago, { x: 0, z: 0 }, Math.PI), b = emVolta(lago, { x: 18, z: 0 }, Math.PI);
  assert.ok(a.agua.lado > 0.5 && b.agua.vol > a.agua.vol && a.agua.vol > 0); assert.equal(emVolta(lago, { x: -60, z: 0 }, 0).agua.vol, 0);
});

test('ouvido: passarinho de dia e grilo de noite, latido só na chegada e freio de ônibus uma vez', () => {
  const mato = { em: () => 4 }, seco = { em: () => 0 }, eu = { x: 0, z: 0 }, tipos = r => r.toques.map(q => q.tipo);
  assert.deepEqual(tipos(criarOuvido(mato, false, () => 0)(eu, 0, [], [], 0.1)), ['passaro']);
  assert.deepEqual(tipos(criarOuvido(mato, true, () => 0)(eu, 0, [], [], 0.1)), ['grilo']);
  const ouvir = criarOuvido(seco, false, () => 0.99), cao = { x: 3, z: 0, feliz: true }, bus = { x: 10, z: 0, v: 8 };
  assert.deepEqual(tipos(ouvir(eu, 0, [bus], [cao], 0.1)), ['latido']);
  assert.deepEqual(tipos(ouvir(eu, 0, [bus], [cao], 4)), []);
  bus.v = 0.2; assert.deepEqual(tipos(ouvir(eu, 0, [bus], [cao], 0.1)), ['freio']);
  const parado = ouvir(eu, 0, [bus], [cao], 0.1); assert.deepEqual(tipos(parado), []); assert.ok(parado.onibus.vol > 0);
  assert.equal(ouvir(eu, 0, [{ x: 1e6, z: 0, v: 9 }], [], 0.1).onibus.vol, 0);
});
