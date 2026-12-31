// O desenho plano da cidade: o fundo do minimapa e o mapa grande, que se arrasta e se aproxima.
import { deCarro } from './rotas.js';
import { prediosDe } from './terreno.js';

const caminho = (g, p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); };
const CHAO = { 0: [233, 223, 203, 255], 1: [207, 217, 164, 255], 2: [158, 195, 124, 255], 3: [221, 214, 202, 255], 4: [226, 201, 158, 255] }; // quintal, mato, mata, cimento e terra
const PRINCIPAIS = new Set(['motorway', 'trunk', 'primary', 'secondary']);

// Tudo que se desenha, na ordem, cada um com a caixa que ocupa, para pular o que está fora da vista
function criarDesenho(mapa, casas, raio, chao) {
  const formas = [], por = (p, cor, l = 0) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i] - l); c = Math.max(c, p[i] + l); b = Math.min(b, p[i + 1] - l); d = Math.max(d, p[i + 1] + l); } formas.push({ p, cor, l, a, b, c, d }); };
  for (const v of mapa.verde) if (v.t !== 'mato') por(v.p, { quadra: '#dba06d', areia: '#f6e3b0' }[v.t] ?? '#a9cf83');
  for (const p of mapa.patios ?? []) if (p.t === 'vagas') por(p.p, '#d6d0c5');
  for (const a of [...mapa.agua, ...mapa.canais ?? [], ...mapa.mar ?? []]) por(a, '#5fb7dc');
  for (const c of [...casas, ...prediosDe(mapa)]) por(c.p, '#cfc0a6');
  for (const { p } of mapa.trilhos ?? []) por(p, '#8f8377', 2);
  for (const [cor, mais] of [['#b8a88c', 2], ['#ffffff', 0]]) for (const r of mapa.ruas) if (deCarro(r)) por(r.p, cor, r.l + mais);
  // O chão aberto, um pixel por quadrado: sem ele, mato e terreno sem uso pareciam pedaços que faltam no mapa
  const n = chao.linhas.length, solo = document.createElement('canvas'), gs = solo.getContext('2d'), pontos = gs.createImageData(solo.width = solo.height = n, n);
  chao.linhas.forEach((l, j) => l.forEach((k, i) => pontos.data.set(CHAO[k], (j * n + i) * 4)));
  gs.putImageData(pontos, 0, 0);
  return (g, [a, b, c, d] = [-Infinity, -Infinity, Infinity, Infinity]) => {
    g.drawImage(solo, -raio, -raio, raio * 2, raio * 2);
    g.lineCap = g.lineJoin = 'round';
    for (const f of formas) {
      if (f.c < a || f.a > c || f.d < b || f.b > d) continue;
      caminho(g, f.p);
      if (f.l) { g.strokeStyle = f.cor; g.lineWidth = f.l; g.stroke(); } else { g.fillStyle = f.cor; g.fill(); }
    }
  };
}

// A cidade pronta em imagens, em pedaços quadrados: é o que o minimapa mostra, e o mapa grande visto de longe.
// Desenhar tudo de uma vez travava a abertura: começa pelos pedaços em volta de `eu`, e `completar` faz mais `n`.
const PEDACO = 300; // pixels
export function criarFundo(mapa, casas, raio, eu, chao) {
  const escala = Math.min(1.5, 1500 / raio), lado = PEDACO / escala, desenhar = criarDesenho(mapa, casas, raio, chao), pedacos = []; // `escala`: pixels por metro
  for (let x = -raio; x < raio; x += lado) for (let z = -raio; z < raio; z += lado) pedacos.push({ x, z, d: Math.hypot(x + lado / 2 - eu.x, z + lado / 2 - eu.z) });
  const faltam = [...pedacos].sort((a, b) => b.d - a.d);
  const completar = (n = Infinity) => {
    for (; n > 0 && faltam.length; n--) {
      const q = faltam.pop(), imagem = q.imagem = document.createElement('canvas'), g = imagem.getContext('2d');
      imagem.width = imagem.height = PEDACO + 2; // sobra um pixel de cada lado, para não aparecer emenda
      g.fillStyle = '#e9dfcb'; g.fillRect(0, 0, PEDACO + 2, PEDACO + 2);
      g.translate(1, 1); g.scale(escala, escala); g.translate(-q.x, -q.z);
      desenhar(g, [q.x - 1 / escala, q.z - 1 / escala, q.x + lado + 1 / escala, q.z + lado + 1 / escala]);
    }
  };
  // Põe em `g`, em metros, os pedaços que tocam a caixa
  const pintar = (g, [a, b, c, d]) => { for (const { x, z, imagem } of pedacos) if (imagem && x < c && x + lado > a && z < d && z + lado > b) g.drawImage(imagem, x - 1 / escala, z - 1 / escala, lado + 2 / escala, lado + 2 / escala); };
  completar(4);
  return { escala, desenhar, completar, pintar };
}

// `estado()` diz o que mostrar: { eu, rota, alvo, destinos, veiculo, pe, alfinete }. `tocar(x, z, marco)` só existe no Passeio.
export function criarMapa({ tela, fundo, mapa, raio, lugares, icone, estado, tocar }) {
  const g = tela.getContext('2d'), nomes = mapa.ruas.filter(r => r.n && deCarro(r)).map(r => {
    const ate = [0]; for (let i = 2; i < r.p.length; i += 2) ate.push(ate.at(-1) + Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]));
    // Onde o nome pode ficar: no meio do trecho ou, se ele não aparece, noutra parte
    const em = [0.5, 0.25, 0.75, 0.1, 0.9].map(f => { const m = ate.at(-1) * f, k = Math.max(1, ate.findIndex(a => a >= m)), i = 2 * k, t = (m - ate[k - 1]) / (ate[k] - ate[k - 1] || 1), dx = r.p[i] - r.p[i - 2], dz = r.p[i + 1] - r.p[i - 1]; return { x: r.p[i - 2] + dx * t, z: r.p[i - 1] + dz * t, h: Math.abs(dx) < 1e-6 ? Math.PI / 2 : Math.atan(dz / dx) }; });
    return { n: r.n, comp: ate.at(-1), principal: PRINCIPAIS.has(r.c) || /^Avenida/.test(r.n), em };
  }).sort((a, b) => b.principal - a.principal || b.comp - a.comp);
  let cx = 0, cz = 0, s = 0.6, W = 1, H = 1, nitidez = 1, pedido = 0, mira = false; // `s`: pixels da tela por metro
  const menor = () => Math.min(W, H) / (raio * 2), MAIOR = 4;
  const naTela = (x, z) => [(x - cx) * s + W / 2, (z - cz) * s + H / 2], noMapa = (px, py) => [(px - W / 2) / s + cx, (py - H / 2) / s + cz];
  // Sobra só um pouco de vazio em volta da cidade. Pelo teclado, a mira do centro precisa alcançar a borda.
  const prender = (v, tela) => { const ate = mira ? raio : Math.max(0, raio - (tela / 2 - 90) / s); return Math.max(-ate, Math.min(ate, v)); };
  const mover = (x, z) => { cx = prender(x, W); cz = prender(z, H); pintar(); };
  // Aproxima sem tirar do lugar o ponto (px, py) da tela
  const aproximar = (vezes, px = W / 2, py = H / 2) => { const [x, z] = noMapa(px, py); s = Math.max(menor(), Math.min(MAIOR, s * vezes)); mover(x - (px - W / 2) / s, z - (py - H / 2) / s); };
  const pintar = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; desenhar(); }); };

  function desenhar() {
    const { eu, rota, alvo, destinos, veiculo, alfinete } = estado(), [a, b] = noMapa(0, 0), [c, d] = noMapa(W, H), mundo = () => g.setTransform(nitidez * s, 0, 0, nitidez * s, nitidez * (W / 2 - cx * s), nitidez * (H / 2 - cz * s));
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#d8cbb0'; g.fillRect(0, 0, tela.width, tela.height);
    mundo();
    g.save(); g.beginPath(); g.rect(-raio, -raio, raio * 2, raio * 2); g.clip();
    // De longe, a imagem pronta: até 1,4 pixel por metro há formas demais para desenhar a cada arrasto
    if (s * nitidez <= Math.max(1, fundo.escala) * 1.4) { fundo.completar(); fundo.pintar(g, [a, b, c, d]); }
    else { g.fillStyle = '#e9dfcb'; g.fillRect(a, b, c - a, d - b); fundo.desenhar(g, [a, b, c, d]); }
    if (alfinete?.rua) for (const r of mapa.ruas) if (r.n === alfinete.rua) { caminho(g, r.p); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#ffc42e'; g.lineWidth = Math.max(r.l, 6 / s); g.stroke(); }
    if (rota.length) { g.beginPath(); g.moveTo(eu.x, eu.z); for (const p of rota) g.lineTo(...p); g.strokeStyle = '#12b3a0'; g.lineWidth = 5 / s; g.lineJoin = 'round'; g.stroke(); }
    g.restore();
    g.setTransform(nitidez, 0, 0, nitidez, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle';
    escrever();
    const bola = (p, cor, texto, borda = '#3b2415') => { const [x, y] = naTela(p.x, p.z); g.beginPath(); g.arc(x, y, 14, 0, 7); g.fillStyle = cor; g.fill(); g.lineWidth = 3; g.strokeStyle = borda; g.stroke(); g.fillStyle = '#3b2415'; g.font = 'bold 16px sans-serif'; g.fillText(texto, x, y + 1); };
    destinos.forEach((p, i) => { if (i > destinos.indexOf(alvo)) bola(p, '#ffe7a8', i + 1); });
    if (veiculo) bola(veiculo, '#fff6e0', icone, '#d8322a');
    if (alfinete) { const [x, y] = naTela(alfinete.x, alfinete.z); g.font = '34px sans-serif'; g.textBaseline = 'bottom'; g.fillStyle = '#d8322a'; g.fillText('📍', x, y + 3); g.textBaseline = 'middle'; } else if (alvo) bola(alvo, '#ffb400', destinos.length > 1 && destinos.includes(alvo) ? destinos.indexOf(alvo) + 1 : '');
    const [x, y] = naTela(eu.x, eu.z);
    g.save(); g.translate(x, y); g.rotate(Math.PI - eu.h); g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 13); g.lineTo(0, 6); g.lineTo(-12, 13); g.closePath(); g.fillStyle = '#d8322a'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.restore();
    if (mira) { g.strokeStyle = '#3b2415'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, H / 2, 12, 0, 7); g.moveTo(W / 2 - 20, H / 2); g.lineTo(W / 2 + 20, H / 2); g.moveTo(W / 2, H / 2 - 20); g.lineTo(W / 2, H / 2 + 20); g.stroke(); }
  }
  // Os Marcos primeiro, depois as avenidas e, de perto, as outras ruas. Nome que bateria em outro não aparece.
  function escrever() {
    const postos = [], larguras = {}, medir = n => larguras[n] ??= g.measureText(n).width;
    const cabe = (x, y, l, h, nome) => { if (x + l < 0 || x - l > W || y + h < 0 || y - h > H || postos.some(p => Math.abs(p.x - x) < p.l + l && Math.abs(p.y - y) < p.h + h || p.nome === nome && Math.hypot(p.x - x, p.y - y) < 320)) return false; postos.push({ x, y, l, h, nome }); return true; };
    const texto = (n, x, y, cor) => { g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#ffffffe0'; g.strokeText(n, x, y); g.fillStyle = cor; g.fillText(n, x, y); };
    g.font = 'bold 14px "Trebuchet MS", sans-serif';
    for (const l of lugares) {
      const [x, y] = naTela(l.x, l.z);
      g.beginPath(); g.arc(x, y, 8, 0, 7); g.fillStyle = '#8e5ea2'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
      postos.push({ x, y, l: 8, h: 8 });
    }
    for (const l of lugares) { // embaixo da bolinha ou, se ali já houver algo, em cima
      const [x, y] = naTela(l.x, l.z), dy = [19, -19].find(v => cabe(x, y + v, medir(l.nome) / 2 + 3, 9, l.nome));
      if (dy) texto(l.nome, x, y + dy, '#6b3f80');
    }
    g.font = '600 13px "Trebuchet MS", sans-serif';
    for (const k in larguras) delete larguras[k];
    for (const r of nomes) {
      if (!r.principal && s < 0.9) break; // as principais vêm antes na lista
      const l = medir(r.n) / 2;
      if (r.comp * s < l) continue;
      for (const { x, z, h } of r.em) {
        const [px, py] = naTela(x, z), co = Math.abs(Math.cos(h)), se = Math.abs(Math.sin(h));
        if (Math.max(Math.abs(x), Math.abs(z)) > raio || px < 0 || px > W || py < 0 || py > H || !cabe(px, py, l * co + 8 * se, l * se + 8 * co, r.n)) continue;
        g.save(); g.translate(px, py); g.rotate(h); texto(r.n, 0, 0, '#3b2415'); g.restore();
        break;
      }
    }
  }

  // ---- Arrastar, aproximar e tocar ----
  const dedos = new Map();
  let andou = 0;
  const ponto = e => { const q = tela.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
  tela.onpointerdown = e => { if (!dedos.size) andou = 0; mira = false; dedos.set(e.pointerId, ponto(e)); if (dedos.size > 1) andou = Infinity; tela.setPointerCapture(e.pointerId); };
  tela.onpointermove = e => {
    const antes = dedos.get(e.pointerId), p = ponto(e);
    if (!antes) return;
    const outro = [...dedos].find(([i]) => i !== e.pointerId)?.[1];
    dedos.set(e.pointerId, p); andou += Math.hypot(p[0] - antes[0], p[1] - antes[1]);
    if (outro) { // o que estava entre os dois dedos continua entre eles
      const meio = q => [(q[0] + outro[0]) / 2, (q[1] + outro[1]) / 2], vao = q => Math.hypot(q[0] - outro[0], q[1] - outro[1]) || 1, [a, b] = meio(antes), [c, d] = meio(p);
      cx -= (c - a) / s; cz -= (d - b) / s; aproximar(vao(p) / vao(antes), c, d);
    } else if (andou > 8) mover(cx - (p[0] - antes[0]) / s, cz - (p[1] - antes[1]) / s);
  };
  tela.onpointerup = e => { if (dedos.delete(e.pointerId) && !dedos.size && andou <= 8) apontar(...ponto(e)); };
  tela.onpointercancel = e => dedos.delete(e.pointerId);
  tela.onwheel = e => { e.preventDefault(); aproximar(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 20 : 1))) * 0.006), ...ponto(e)); };
  function apontar(px, py) {
    if (!tocar) return;
    const perto = (p, r, sobe = 0) => { const [x, y] = naTela(p.x, p.z); return Math.hypot(x - px, y - sobe - py) < r; }, { alfinete } = estado();
    if (alfinete && perto(alfinete, 24, 14)) tocar(null);
    else tocar(noMapa(px, py), lugares.filter(l => perto(l, 24)).sort((a, b) => { const [x, z] = noMapa(px, py); return Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z); })[0]);
    pintar();
  }
  tela.onkeydown = e => {
    const lado = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (lado) { mira = true; mover(cx + lado[0] * 60 / s, cz + lado[1] * 60 / s); } else if (e.key === 'Enter' && !e.repeat) { mira = true; apontar(W / 2, H / 2); pintar(); } else return;
    e.preventDefault();
  };
  function medir() { W = tela.clientWidth; H = tela.clientHeight; nitidez = Math.min(devicePixelRatio, 2); tela.width = W * nitidez; tela.height = H * nitidez; s = Math.max(menor(), s); if (W) desenhar(); }
  addEventListener('resize', () => { if (tela.clientWidth) medir(); });
  return {
    abrir() {
      const { eu, alvo } = estado(), junto = !tocar && alvo || eu; // no Trabalho, o destino já abre à vista
      mira = false; dedos.clear(); s = 0.6; medir();
      s = Math.max(menor(), Math.min(s, (W - 100) / Math.abs(junto.x - eu.x), Math.max(H - 220, 120) / Math.abs(junto.z - eu.z)));
      mover((eu.x + junto.x) / 2, (eu.z + junto.z) / 2);
    },
    aproximar, pintar,
    // Enquadra a rua inteira e o Alfinete
    mostrar(a) {
      const xs = [a.x], zs = [a.z];
      if (a.nome === a.rua) for (const r of mapa.ruas) if (r.n === a.rua) r.p.forEach((v, i) => (i % 2 ? zs : xs).push(v));
      const [x, X, z, Z] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      s = Math.max(menor(), Math.min(1.6, (W - 60) / (X - x || 1), (H - 260) / (Z - z || 1))); mira = false; mover((x + X) / 2, (z + Z) / 2);
    },
    get vista() { return { cx, cz, s, W, H }; }, naTela,
  };
}
