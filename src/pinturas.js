// O que não vale virar volume é pintado: faróis, vidros e portas dos carros; dobras, estampas e rostos das pessoas.
// Cada pintura cobre a cor do vértice só onde tem tinta, e chega ao modelo projetada de frente, de trás ou de lado.
import * as T from 'three';
import { sorteio } from './entrega.js';

function quadro(l, a, desenhar) {
  const c = document.createElement('canvas'); c.width = l; c.height = a;
  desenhar(c.getContext('2d'), sorteio(l + a));
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// Mistura a pintura no material. Com `brilha`, o que é azulado ou vermelho vivo é vidro ou lanterna, e reflete; `aceso` é a força da luz própria, e `luzes`, onde ela sai.
export function pintarMaterial(material, textura, brilha) {
  material.onBeforeCompile = s => {
    s.uniforms.pintura = { value: textura }; if (brilha) Object.assign(s.uniforms, brilha);
    s.vertexShader = s.vertexShader.replace('void main() {', `attribute vec2 pele;\nvarying vec2 vPele;\n${brilha ? 'attribute vec2 brilho;\nvarying vec2 vBrilho;' : ''}\nvoid main() {\nvPele = pele;${brilha ? 'vBrilho = brilho;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D pintura;\nvarying vec2 vPele;\n${brilha ? 'varying vec2 vBrilho;\nuniform sampler2D luzes;\nuniform float aceso;' : ''}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec4 tinta = texture2D(pintura, vPele);\ndiffuseColor.rgb = mix(diffuseColor.rgb, tinta.rgb, tinta.a);');
    if (brilha) s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float vidro = tinta.a * smoothstep(.12, .35, abs(tinta.b - tinta.r) / (max(tinta.r, tinta.b) + .015));\nfloat roughnessFactor = mix(mix(vBrilho.x > 1.5 ? vBrilho.x - 2. : vBrilho.x, .6, tinta.a), .07, vidro);')
      .replace('#include <emissivemap_fragment>', 'if (aceso > 0.) totalEmissiveRadiance += (texture2D(luzes, vPele).rgb + vColor.rgb * step(1.5, vBrilho.x)) * aceso;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vBrilho.y * (1. - tinta.a), .35, vidro);');
  };
  material.customProgramCacheKey = () => brilha ? 'pintura-brilho' : 'pintura';
  return material;
}
// `onde(x, y, z, nx, ny, nz, base)` devolve [u, v] de um ponto, com a normal e o ponto mais baixo da face inteira: nenhuma face fica entre duas vistas.
function projetar(g, onde) {
  const p = g.attributes.position.array, uv = new Float32Array(p.length / 3 * 2), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (let i = 0; i < p.length; i += 9) {
    a.fromArray(p, i); b.fromArray(p, i + 3).sub(a); c.fromArray(p, i + 6).sub(a); b.cross(c).normalize();
    for (let k = 0; k < 9; k += 3) uv.set(onde(p[i + k], p[i + k + 1], p[i + k + 2], b.x, b.y, b.z, Math.min(p[i + 1], p[i + 4], p[i + 7])) ?? [0, 0], (i + k) / 3 * 2);
  }
  return g.setAttribute('pele', new T.BufferAttribute(uv, 2));
}

// ---- Carros ----
export const EIXOS = [1.27, -1.25];
// `corpo`: [z, meia largura, baixo, ombro, alto no meio]. `cabine`: [z, altura, meia largura do teto]. `janela`: contorno do vidro de lado.
// `farol` e `lanterna`: contorno de um lado, de frente. As formas são genéricas: nenhuma copia um modelo real.
export const CARROCERIAS = {
  hatch: {
    y0: 0.93, corpo: [[-1.98, 0.68, 0.38, 0.72, 0.75], [-1.95, 0.77, 0.3, 0.9, 0.93], [-1.8, 0.82, 0.24, 0.96, 0.98], [-1.3, 0.855, 0.2, 0.96, 0.99], [-0.5, 0.865, 0.2, 0.94, 0.97], [0.4, 0.865, 0.2, 0.92, 0.96], [0.95, 0.86, 0.2, 0.9, 0.965], [1.3, 0.85, 0.2, 0.86, 0.94], [1.6, 0.83, 0.21, 0.81, 0.89], [1.84, 0.785, 0.23, 0.74, 0.81], [1.95, 0.72, 0.26, 0.67, 0.73], [2.01, 0.62, 0.31, 0.57, 0.62]],
    cabine: [[-1.92, 0, 0.7], [-1.66, 0.42, 0.62], [-1.48, 0.525, 0.635], [-0.4, 0.55, 0.655], [0.22, 0.525, 0.65], [1.12, 0, 0.72]],
    janela: [[0.9, 1.0], [0.24, 1.385], [-1.2, 1.385], [-1.6, 1.13], [-1.56, 1.02]], colunas: [-0.32, -1.16], portas: [0.78, -0.32, -1.12],
    farol: [[0.4, 0.6], [0.44, 0.69], [0.8, 0.77], [0.8, 0.66], [0.7, 0.59]], lanterna: [[0.56, 0.74], [0.6, 1.02], [0.84, 1.02], [0.84, 0.72]], vidroDeTras: [0.62, 1.02, 0.55, 1.36], placa: 0.6,
  },
  seda: {
    y0: 0.93, corpo: [[-2.2, 0.66, 0.36, 0.78, 0.82], [-2.17, 0.76, 0.29, 0.92, 0.97], [-2.02, 0.815, 0.24, 0.96, 1.0], [-1.5, 0.855, 0.2, 0.95, 1.0], [-0.5, 0.87, 0.19, 0.93, 0.97], [0.4, 0.87, 0.19, 0.91, 0.95], [0.95, 0.865, 0.19, 0.88, 0.95], [1.35, 0.85, 0.2, 0.84, 0.92], [1.7, 0.825, 0.21, 0.78, 0.86], [1.95, 0.775, 0.23, 0.71, 0.78], [2.06, 0.7, 0.27, 0.64, 0.7], [2.12, 0.6, 0.31, 0.55, 0.59]],
    cabine: [[-1.82, 0.04, 0.68], [-1.2, 0.44, 0.6], [-0.98, 0.5, 0.62], [-0.35, 0.525, 0.645], [0.22, 0.5, 0.635], [1.14, 0, 0.72]],
    janela: [[0.9, 0.99], [0.22, 1.355], [-0.86, 1.355], [-1.42, 1.06], [-1.34, 1.01]], colunas: [-0.32, -1.02], portas: [0.78, -0.32, -1.14],
    farol: [[0.3, 0.6], [0.34, 0.66], [0.8, 0.75], [0.8, 0.65], [0.62, 0.59]], lanterna: [[0.3, 0.8], [0.32, 0.9], [0.84, 0.95], [0.84, 0.76], [0.6, 0.75]], vidroDeTras: [0.64, 1.03, 0.52, 1.36], placa: 0.68,
  },
  utilitario: {
    y0: 1.05, corpo: [[-2.05, 0.7, 0.44, 0.85, 0.88], [-2.02, 0.79, 0.35, 1.02, 1.05], [-1.88, 0.835, 0.3, 1.08, 1.1], [-1.3, 0.87, 0.27, 1.08, 1.1], [-0.5, 0.88, 0.26, 1.06, 1.09], [0.4, 0.88, 0.26, 1.04, 1.08], [0.95, 0.875, 0.26, 1.03, 1.08], [1.35, 0.865, 0.27, 1.0, 1.07], [1.7, 0.84, 0.28, 0.95, 1.02], [1.93, 0.8, 0.3, 0.88, 0.94], [2.03, 0.75, 0.34, 0.8, 0.86], [2.08, 0.66, 0.38, 0.7, 0.75]],
    cabine: [[-2.0, 0, 0.72], [-1.8, 0.47, 0.645], [-1.62, 0.565, 0.65], [-0.4, 0.59, 0.665], [0.28, 0.565, 0.655], [1.1, 0, 0.74]],
    janela: [[0.9, 1.13], [0.3, 1.53], [-1.5, 1.53], [-1.74, 1.18], [-1.7, 1.14]], colunas: [-0.32, -1.18], portas: [0.78, -0.32, -1.16],
    farol: [[0.42, 0.76], [0.42, 0.87], [0.84, 0.92], [0.84, 0.79], [0.74, 0.75]], lanterna: [[0.62, 0.84], [0.62, 1.12], [0.87, 1.14], [0.87, 0.8]], vidroDeTras: [0.64, 1.16, 0.56, 1.5], placa: 0.72,
  },
};
const TIPOS = Object.keys(CARROCERIAS), PX = 224, ALTO = 1.68, LINHA = 336, DE_LADO = 40, DE_FRENTE = 1100, DE_TRAS = 1560, MEIO = 0.95; // pontos por metro e o começo de cada vista no quadro
export function pelarCarro(g, tipo, capo = Infinity) { // acima de `capo` a face é o capô ou a tampa, que ficam sem pintura
  const Y = TIPOS.indexOf(tipo) * LINHA, uv = (X, y) => [X / 2048, 1 - (Y + (ALTO - y) * PX * LINHA / (ALTO * PX)) / 1024];
  return projetar(g, (x, y, z, nx, ny, nz, base) => Math.abs(nx) > 0.5 && Math.abs(nx) > Math.abs(nz) ? uv(DE_LADO + (z + 2.3) * PX, y) : base > capo ? null : nz > 0.3 ? uv(DE_FRENTE + (MEIO + x) * PX, y) : nz < -0.3 ? uv(DE_TRAS + (MEIO - x) * PX, y) : null);
}
// A placa da moto é a de trás do hatch, esticada na chapa de centro (0, `y`)
export const pelarPlaca = (g, y, l, a) => projetar(g, (x, Y, _z, _nx, _ny, nz) => nz < -0.9 ? [(DE_TRAS + (MEIO - x / l * 0.4) * PX) / 2048, 1 - (ALTO - 0.6 - (Y - y) / a * 0.13) * PX / 1024] : null);
const pinturaDosCarros = () => quadro(2048, 1024, x => {
  const forma = (pts, cor, linha, grosso = 0.02) => { x.beginPath(); for (const p of pts) x.lineTo(...p); x.closePath(); if (cor) { x.fillStyle = cor; x.fill(); } if (linha) { x.strokeStyle = linha; x.lineWidth = grosso; x.stroke(); } };
  const risco = (pts, cor = '#0a0b0cb8', grosso = 0.011) => { x.strokeStyle = cor; x.lineWidth = grosso; x.beginPath(); for (const p of pts) x.lineTo(...p); x.stroke(); };
  const disco = (X, Y, r, cor) => { x.fillStyle = cor; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
  const degrade = (y0, y1, ...cores) => { const d = x.createLinearGradient(0, y0, 0, y1); cores.forEach((c, i) => d.addColorStop(i / (cores.length - 1), c)); return d; };
  const espelhado = f => { for (const s of [1, -1]) { x.save(); x.scale(s, 1); f(s); x.restore(); } };
  const vista = (X, Y, l, f) => { x.save(); x.beginPath(); x.rect(X, Y, l * PX, LINHA); x.clip(); x.setTransform(PX, 0, 0, -PX, X, Y + ALTO * PX); x.lineJoin = x.lineCap = 'round'; f(); x.restore(); };
  // Vidro escuro com os bancos por dentro
  const vidro = (pts, bancos) => {
    const ys = pts.map(p => p[1]), a = Math.min(...ys), b = Math.max(...ys);
    forma(pts, '#0b0c0d', '#0b0c0d', 0.05);
    x.save(); forma(pts); x.clip(); x.fillStyle = degrade(a, b, '#141d22', '#26353d', '#4a606b'); x.fillRect(-3, a, 6, b - a);
    for (const X of bancos) { x.fillStyle = '#0c1317'; x.beginPath(); x.roundRect(X - 0.13, a - 0.1, 0.26, (b - a) * 0.55 + 0.1, 0.06); x.roundRect(X - 0.075, a + (b - a) * 0.48, 0.15, 0.13, 0.05); x.fill(); }
    x.fillStyle = '#8fa9b526'; for (const X of [-1.2, -0.05, 0.62]) { x.beginPath(); x.moveTo(X, a); x.lineTo(X + 0.16, a); x.lineTo(X + 0.42, b); x.lineTo(X + 0.26, b); x.fill(); }
    x.restore();
  };
  const lente = (pts, cores, dentro) => { forma(pts, '#0c0e10', '#0c0e10', 0.03); x.save(); forma(pts); x.clip(); const ys = pts.map(p => p[1]); x.fillStyle = degrade(Math.min(...ys), Math.max(...ys), ...cores); x.fillRect(-3, 0, 6, 2); dentro(); x.restore(); };
  const placa = (y, texto) => { x.fillStyle = '#0c0d0e'; x.fillRect(-0.215, y - 0.078, 0.43, 0.156); x.fillStyle = '#e4e6e4'; x.fillRect(-0.2, y - 0.065, 0.4, 0.13); x.fillStyle = '#5a5f66'; x.fillRect(-0.2, y + 0.035, 0.4, 0.03); x.save(); x.scale(0.01, -0.01); x.fillStyle = '#191a1c'; x.font = '900 8.6px "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.fillText(texto, 0, -(y - 0.052) * 100, 37); x.restore(); };
  TIPOS.forEach((tipo, i) => {
    const c = CARROCERIAS[tipo], Y = i * LINHA, dy = c.y0 - 0.93, plastico = tipo === 'utilitario', texto = ['BUS0C4', 'LEV4A2', 'PAR4I8'][i], frente = c.corpo.at(-1)[0], tras = c.corpo[0][0];
    vista(DE_LADO, Y, 4.6, () => {
      x.translate(2.3, 0);
      x.fillStyle = degrade(0.2, 0.62, '#1a171480', '#1a171400'); x.fillRect(-2.3, 0, 4.6, 0.62); // poeira embaixo
      x.fillStyle = plastico ? '#1b1c1e' : '#17181a'; x.fillRect(-2.3, 0, 4.6, plastico ? 0.4 : 0.27);
      for (const z of EIXOS) { disco(z, 0.34, plastico ? 0.455 : 0.4, plastico ? '#1b1c1e' : '#0000003c'); disco(z, 0.34, 0.375, '#08090a'); }
      risco([[1.75, 0.72 + dy], [0.6, 0.8 + dy], [-1.9, 0.85 + dy]], '#00000030', 0.026); risco([[1.75, 0.745 + dy], [0.6, 0.825 + dy], [-1.9, 0.875 + dy]], '#ffffff16', 0.02); // vinco
      risco([[0.85, 0.44 + dy * 0.5], [-0.85, 0.47 + dy * 0.5]], '#00000038', 0.03); risco([[0.85, 0.465 + dy * 0.5], [-0.85, 0.495 + dy * 0.5]], '#ffffff10', 0.016);
      const [A, B, C] = c.portas, chao = plastico ? 0.42 : 0.3, cima = c.y0 + 0.04;
      risco([[A, cima], [A + 0.03, 0.66 + dy], [A - 0.04, chao], [B, chao], [B, cima]]); risco([[B, chao], [-0.78, chao], [-0.86, 0.6], [C - 0.06, 0.76 + dy], [C - 0.1, cima]]);
      risco([[1.62, 0.8 + dy], [1.58, 0.62 + dy], [1.66, 0.42]]); risco([[tras + 0.3, 0.7 + dy], [tras + 0.36, 0.42]]);
      for (const z of [B + 0.14, C + 0.12]) { x.fillStyle = '#00000060'; x.beginPath(); x.roundRect(z - 0.02, 0.785 + dy, 0.2, 0.05, 0.02); x.fill(); x.fillStyle = '#8d9194'; x.beginPath(); x.roundRect(z, 0.8 + dy, 0.16, 0.02, 0.01); x.fill(); }
      vidro(c.janela, [0.08, -0.82]);
      x.save(); forma(c.janela); x.clip();
      for (const z of c.colunas) risco([[z, c.y0], [z - 0.02, c.y0 + 0.6]], '#0b0c0d', 0.075);
      risco([[0.64, c.y0], [0.62, c.y0 + 0.4]], '#0b0c0d', 0.03); x.restore();
      // farol e lanterna dobram a quina
      const f = c.farol.map(p => p[1]), l = c.lanterna.map(p => p[1]), fy0 = Math.min(...f.slice(2)), ly0 = Math.min(...l), ly1 = Math.max(...l);
      lente([[frente - 0.34, f[2] + 0.02], [frente + 0.1, f[2] - 0.03], [frente + 0.1, fy0], [frente - 0.2, fy0 + 0.03]], ['#1d262b', '#8fa3ae', '#2a353b'], () => {});
      lente([[tras + (tipo === 'seda' ? 0.3 : 0.2), ly1], [tras - 0.1, ly1], [tras - 0.1, ly0], [tras + 0.16, ly0 + 0.03]], ['#5c0d0b', '#b3201a', '#7a1410'], () => {});
    });
    vista(DE_FRENTE, Y, 1.9, () => {
      x.translate(MEIO, 0);
      x.fillStyle = '#17181a'; x.fillRect(-1, 0, 2, 0.3 + dy * 0.6);
      forma([[-0.56, 0.27 + dy], [-0.48, 0.42 + dy], [0.48, 0.42 + dy], [0.56, 0.27 + dy]], '#0d0e10', '#00000070', 0.03); for (let y = 0.29; y < 0.42; y += 0.032) risco([[-0.47, y + dy], [0.47, y + dy]], '#33363a', 0.009);
      const g = 0.61 + dy; forma([[-0.36, g - 0.035], [-0.38, g + 0.045], [0.38, g + 0.045], [0.36, g - 0.035]], '#0d0e10', '#00000080', 0.02); risco([[-0.35, g + 0.005], [0.35, g + 0.005]], '#b9bdc0', 0.014);
      placa(0.49 + dy, texto);
      espelhado(() => {
        lente(c.farol, ['#1d262b', '#55666f', '#2a353b'], () => { const [a, b] = [c.farol[0], c.farol[2]]; risco([[a[0] + 0.05, a[1] + 0.05], [b[0], b[1] - 0.075]], '#eef6fa', 0.03); risco([[a[0] + 0.03, a[1] + 0.085], [b[0], b[1] - 0.02]], '#a9bcc6', 0.014); });
        disco(0.66, 0.37 + dy, 0.055, '#0d0e10'); disco(0.66, 0.37 + dy, 0.034, '#bccbd3'); risco([[0.42, 0.9 + dy], [0.6, 0.72 + dy]], '#00000030', 0.02);
      });
      vidro([[-0.7, c.y0 + 0.04], [-0.585, c.y0 + 0.45 + dy * 0.4], [0.585, c.y0 + 0.45 + dy * 0.4], [0.7, c.y0 + 0.04]], [-0.33, 0.33]);
      x.fillStyle = '#0d1113'; x.fillRect(-0.68, c.y0 + 0.03, 1.36, 0.05); risco([[-0.52, c.y0 + 0.05], [0.02, c.y0 + 0.1]], '#050607', 0.014); risco([[0.04, c.y0 + 0.05], [0.58, c.y0 + 0.1]], '#050607', 0.014);
      x.fillStyle = '#0d1113'; x.fillRect(-0.05, c.y0 + 0.36, 0.1, 0.035);
    });
    vista(DE_TRAS, Y, 1.9, () => {
      x.translate(MEIO, 0);
      x.fillStyle = degrade(0.2, 0.6, '#1a171470', '#1a171400'); x.fillRect(-1, 0, 2, 0.6); x.fillStyle = '#17181a'; x.fillRect(-1, 0, 2, plastico ? 0.52 : 0.34);
      const topo = tipo === 'seda' ? 0.96 : c.y0 + 0.02; risco([[-0.6, topo], [-0.58, 0.56 + dy], [0.58, 0.56 + dy], [0.6, topo]]); risco([[-0.8, 0.55 + dy], [0.8, 0.55 + dy]], '#00000070', 0.014);
      x.fillStyle = '#00000040'; x.beginPath(); x.roundRect(-0.3, c.placa - 0.1, 0.6, 0.21, 0.03); x.fill(); placa(c.placa, texto); risco([[-0.24, c.placa + 0.115], [0.24, c.placa + 0.115]], '#a9adb0', 0.018);
      espelhado(() => {
        lente(c.lanterna, ['#6b100d', '#c4241c', '#8a1712'], () => { const ys = c.lanterna.map(p => p[1]), xs = c.lanterna.map(p => p[0]), a = Math.min(...ys), b = Math.max(...ys), X = Math.min(...xs); x.fillStyle = '#e0493c'; x.fillRect(X, a + (b - a) * 0.55, 1, (b - a) * 0.14); x.fillStyle = '#d3dde2'; x.fillRect(X, a + (b - a) * 0.18, (0.84 - X) * 0.45, (b - a) * 0.2); });
        x.fillStyle = '#8a1712'; x.fillRect(0.56, 0.4 + dy, 0.18, 0.03);
      });
      const [b, y0, t, y1] = c.vidroDeTras; vidro([[-b, y0], [-t, y1], [t, y1], [b, y0]], [-0.32, 0.32]);
      if (tipo !== 'seda') risco([[0, y0 + 0.02], [0.32, y0 + 0.07]], '#050607', 0.018);
      risco([[-0.12, y1 + 0.02], [0.12, y1 + 0.02]], '#7a1410', 0.02);
    });
  });
});

// O que acende de noite, nos mesmos lugares da pintura e com metade do tamanho: farol e lanterna, de frente, de trás e onde dobram a quina
export const luzesDosCarros = () => quadro(1024, 512, x => {
  x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 512);
  const forma = (X, Y, meio, pts, cor) => { x.save(); x.beginPath(); x.rect(X / 2, Y / 2, meio * PX, LINHA / 2); x.clip(); x.setTransform(PX / 2, 0, 0, -PX / 2, (X + meio * PX) / 2, (Y + ALTO * PX) / 2); x.beginPath(); for (const p of pts) x.lineTo(...p); x.fillStyle = cor; x.fill(); x.restore(); };
  TIPOS.forEach((tipo, i) => {
    const { farol, lanterna, corpo } = CARROCERIAS[tipo], Y = i * LINHA, frente = corpo.at(-1)[0], tras = corpo[0][0], f = farol.map(p => p[1]), l = lanterna.map(p => p[1]), fy0 = Math.min(...f.slice(2)), ly0 = Math.min(...l), ly1 = Math.max(...l);
    for (const s of [1, -1]) { forma(DE_FRENTE, Y, MEIO, farol.map(([a, b]) => [a * s, b]), '#fff3d6'); forma(DE_TRAS, Y, MEIO, lanterna.map(([a, b]) => [a * s, b]), '#d8281c'); }
    forma(DE_LADO, Y, 2.3, [[frente - 0.34, f[2] + 0.02], [frente + 0.1, f[2] - 0.03], [frente + 0.1, fy0], [frente - 0.2, fy0 + 0.03]], '#fff3d6');
    forma(DE_LADO, Y, 2.3, [[tras + (tipo === 'seda' ? 0.3 : 0.2), ly1], [tras - 0.1, ly1], [tras - 0.1, ly0], [tras + 0.16, ly0 + 0.03]], '#d8281c');
  });
});

// ---- Pessoas: quadro de 4 x 4 casas; o rosto ocupa quatro. A casa de baixo, à esquerda, fica vazia: é onde cai quem não tem pintura ----
const CASAS = { // [coluna, linha, casas, x no centro, y de baixo, lado em metros]
  lisa: [0, 0, 1, 0, 0.88, 0.64], listrada: [1, 0, 1, 0, 0.88, 0.64], botoes: [2, 0, 1, 0, 0.88, 0.64], estampada: [3, 0, 1, 0, 0.88, 0.64],
  jeans: [0, 1, 1, 0, 0, 1.04], saia: [1, 1, 1, 0, 0.5, 0.56], cabelo: [0, 2, 1, 0, 1.33, 0.56], xadrez: [1, 2, 1, 0, 0.88, 0.64], rosto: [2, 1, 2, 0, 1.49, 0.29],
};
export const ESTAMPAS = ['lisa', 'listrada', 'botoes', 'lisa', 'estampada', 'xadrez'];
export function pelar(g, casa) {
  const [col, lin, casas, X, Y, lado] = CASAS[casa], costas = CASAS.lisa;
  const uv = ([c, l, n, , y0, m], x, y) => [(c + Math.min(0.99, Math.max(0.01, (x - X) / m + 0.5)) * n) / 4, 1 - (l + n - Math.min(0.99, Math.max(0.01, (y - y0) / m)) * n) / 4];
  return projetar(g, (x, y, z, nx, ny, nz) => casa === 'rosto' ? (nz > 0.05 ? uv(CASAS.rosto, x, y) : null) : uv(casa === 'botoes' && nz < 0 ? costas : [col, lin, casas, X, Y, lado], x, y));
}
const pinturaDasPessoas = () => quadro(1024, 1024, (x, r) => {
  const mancha = (X, Y, l, a, giro, cor, forca) => { x.save(); x.translate(X, Y); x.rotate(giro); x.scale(l, a); const d = x.createRadialGradient(0, 0, 0, 0, 0, 1); d.addColorStop(0, cor + Math.round(forca * 255).toString(16).padStart(2, '0')); d.addColorStop(1, cor + '00'); x.fillStyle = d; x.fillRect(-1, -1, 2, 2); x.restore(); };
  const dobra = (X, Y, l, giro, f = 0.4) => { mancha(X, Y, l, l * 0.13 + 2, giro, '#10121a', f); mancha(X - Math.sin(giro) * -5, Y - Math.cos(giro) * 5, l * 0.9, l * 0.08 + 1.5, giro, '#ffffff', f * 0.5); };
  // `f` desenha com a origem no meio do peito: x para a direita e y para baixo, em pontos
  const casa = (nome, f) => { const [c, l, n] = CASAS[nome]; x.save(); x.beginPath(); x.rect(c * 256, l * 256, n * 256, n * 256); x.clip(); x.translate((c + n / 2) * 256, l * 256); f(n * 256); x.restore(); };
  const P = 400, py = y => (1.52 - y) * P; // torso
  const roupa = () => {
    for (const s of [-1, 1]) {
      dobra(s * 52, py(1.3), 34, s * 0.9); dobra(s * 40, py(1.24), 30, s * 0.5, 0.3); dobra(s * 30, py(1.08), 40, s * -0.35, 0.36); dobra(s * 38, py(1.0), 36, s * 0.3, 0.34);
      mancha(s * 66, py(1.18), 14, 90, 0, '#10121a', 0.36); // lado do corpo, sob o braço
      for (const y of [1.33, 1.28, 1.16, 1.1, 1.0]) dobra(s * (86 + r() * 8), py(y), 17, s * (0.5 + r() * 0.6), 0.36);
    }
    mancha(0, py(0.95), 90, 12, 0, '#10121a', 0.42); mancha(0, py(1.46), 34, 9, 0, '#10121a', 0.4);
    x.strokeStyle = '#10121a50'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-90, py(0.957)); x.lineTo(90, py(0.957)); x.stroke(); // bainha
    x.strokeStyle = '#10121a60'; x.lineWidth = 2.5; x.beginPath(); x.ellipse(0, py(1.475), 27, 14, 0, 0, Math.PI); x.stroke();
  };
  casa('lisa', roupa);
  casa('listrada', () => { x.fillStyle = '#f1ede2e0'; for (let y = 4; y < 256; y += 25) x.fillRect(-128, y, 256, 11); roupa(); });
  casa('xadrez', () => { for (let k = -128; k < 128; k += 32) { x.fillStyle = '#14161f60'; x.fillRect(k, 0, 13, 256); x.fillRect(-128, k + 128, 256, 13); x.fillStyle = '#ffffff50'; x.fillRect(k + 20, 0, 3, 256); x.fillRect(-128, k + 148, 256, 3); } roupa(); });
  casa('estampada', () => { for (let i = 0; i < 46; i++) { const X = r() * 256 - 128, Y = r() * 256, c = ['#f4ead0d0', '#1f3d3ad0', '#d9a24bd0'][i % 3]; x.fillStyle = c; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(X + Math.cos(k * 1.257) * 6, Y + Math.sin(k * 1.257) * 6, 5.5, 3.4, k * 1.257, 0, 7); x.fill(); } } roupa(); });
  casa('botoes', () => {
    roupa(); x.fillStyle = '#ffffff20'; x.fillRect(-7, 26, 14, 210); x.strokeStyle = '#10121a80'; x.lineWidth = 1.3; x.strokeRect(-7, 26, 14, 210);
    for (let y = 42; y < 230; y += 27) { x.fillStyle = '#f3efe4'; x.beginPath(); x.arc(0, y, 2.6, 0, 7); x.fill(); x.strokeStyle = '#10121a90'; x.lineWidth = 0.8; x.stroke(); }
    for (const s of [-1, 1]) { x.fillStyle = '#ffffff3a'; x.strokeStyle = '#10121a90'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, 30); x.lineTo(s * 28, 15); x.lineTo(s * 24, 46); x.closePath(); x.fill(); x.stroke(); }
    x.strokeStyle = '#10121a70'; x.strokeRect(20, 74, 30, 34); x.strokeRect(20, 74, 30, 8);
  });
  casa('jeans', () => {
    const p = 256 / 1.04, y = v => 256 - v * p;
    for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? '#ffffff12' : '#00000018'; x.fillRect(r() * 256 - 128, r() * 256, 1, 4 + r() * 8); }
    for (const s of [-1, 1]) {
      const X = s * 0.09 * p;
      mancha(X, y(0.68), 11, 34, 0, '#ffffff', 0.24); mancha(s * 3, y(0.6), 7, 90, 0, '#0a0c14', 0.45); mancha(X + s * 19, y(0.5), 7, 110, 0, '#0a0c14', 0.35);
      for (const [v, g] of [[0.86, 0.5], [0.82, 0.7], [0.5, 0.25], [0.47, -0.25], [0.43, 0.3], [0.17, 0.2], [0.13, -0.25], [0.1, 0.2]]) dobra(X, y(v), 15, s * g, 0.42);
      x.strokeStyle = '#0a0c1490'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(s * 40, y(0.86)); x.quadraticCurveTo(s * 24, y(0.88), s * 21, y(0.96)); x.stroke();
    }
    x.fillStyle = '#17130f'; x.fillRect(-128, y(0.985), 256, 7); x.fillStyle = '#b9b2a0'; x.fillRect(-4, y(0.985), 8, 7); x.strokeStyle = '#0a0c1490'; x.beginPath(); x.moveTo(0, y(0.95)); x.lineTo(0, y(0.8)); x.stroke();
  });
  casa('saia', () => { for (let i = -7; i <= 7; i++) { mancha(i * 17, 160, 6, 140, i * -0.02, '#0a0c14', 0.42); mancha(i * 17 + 7, 160, 4, 130, i * -0.02, '#ffffff', 0.2); } mancha(0, 250, 140, 14, 0, '#0a0c14', 0.35); });
  casa('cabelo', () => { for (let i = 0; i < 520; i++) { const X = r() * 256 - 128, Y = r() * 230; x.strokeStyle = r() < 0.6 ? '#00000050' : '#d9b48a10'; x.lineWidth = 0.8 + r() * 1.4; x.beginPath(); x.moveTo(X, Y); x.quadraticCurveTo(X + (r() - 0.5) * 12, Y + 22, X + (r() - 0.5) * 9, Y + 44); x.stroke(); } });
  casa('rosto', L => {
    const p = L / 0.29, y = v => (1.78 - v) * p, k = v => v * p;
    for (const s of [-1, 1]) {
      const X = s * k(0.034), Y = y(1.634);
      mancha(X, Y, k(0.03), k(0.021), 0, '#2a120a', 0.42); // órbita
      mancha(s * k(0.05), y(1.6), k(0.03), k(0.022), 0, '#c4513c', 0.2); mancha(s * k(0.075), y(1.57), k(0.026), k(0.07), 0, '#2a120a', 0.34);
      x.save(); x.beginPath(); x.moveTo(X - k(0.0165), Y + 1); x.quadraticCurveTo(X, Y - k(0.0125), X + k(0.0165), Y); x.quadraticCurveTo(X, Y + k(0.0095), X - k(0.0165), Y + 1); x.fillStyle = '#ece6de'; x.fill(); x.clip();
      x.fillStyle = '#3b2316'; x.beginPath(); x.arc(X, Y - 1, k(0.0078), 0, 7); x.fill(); x.fillStyle = '#0c0706'; x.beginPath(); x.arc(X, Y - 1, k(0.0038), 0, 7); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(X + 4, Y - 6, 3, 0, 7); x.fill(); mancha(X, Y - k(0.009), k(0.02), k(0.006), 0, '#1a0c08', 0.6); x.restore();
      x.lineCap = 'round'; x.strokeStyle = '#1c0f0a'; x.lineWidth = 5; x.beginPath(); x.moveTo(X - k(0.0175), Y + 1); x.quadraticCurveTo(X, Y - k(0.014), X + k(0.0175), Y); x.stroke(); x.strokeStyle = '#2a120a60'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(X - k(0.015), Y + 5); x.quadraticCurveTo(X, Y + k(0.012), X + k(0.015), Y + 4); x.stroke();
      x.strokeStyle = '#1c0f0ad0'; x.lineWidth = 10; x.beginPath(); x.moveTo(X - s * k(0.018), y(1.657)); x.quadraticCurveTo(X + s * k(0.004), y(1.669), X + s * k(0.022), y(1.657)); x.stroke();
      mancha(s * k(0.012), y(1.607), k(0.009), k(0.03), s * 0.2, '#2a120a', 0.34); x.fillStyle = '#2a120a90'; x.beginPath(); x.ellipse(s * k(0.006), y(1.594), 4.5, 3, 0, 0, 7); x.fill();
      x.strokeStyle = '#2a120a40'; x.lineWidth = 4; x.beginPath(); x.moveTo(s * k(0.02), y(1.598)); x.quadraticCurveTo(s * k(0.034), y(1.585), s * k(0.033), y(1.568)); x.stroke();
    }
    mancha(0, y(1.62), k(0.007), k(0.03), 0, '#fff0dc', 0.3); mancha(0, y(1.535), k(0.05), k(0.013), 0, '#2a120a', 0.4);
    x.fillStyle = '#8f4438c8'; x.beginPath(); x.moveTo(-k(0.026), y(1.572)); x.quadraticCurveTo(-k(0.008), y(1.577), 0, y(1.574)); x.quadraticCurveTo(k(0.008), y(1.577), k(0.026), y(1.572)); x.quadraticCurveTo(0, y(1.549), -k(0.026), y(1.572)); x.fill();
    x.strokeStyle = '#3d1510'; x.lineWidth = 3.5; x.beginPath(); x.moveTo(-k(0.028), y(1.574)); x.quadraticCurveTo(0, y(1.56), k(0.028), y(1.574)); x.stroke(); mancha(0, y(1.558), k(0.014), k(0.004), 0, '#ffffff', 0.25);
  });
});
export const pinturas = { carros: pinturaDosCarros(), pessoas: pinturaDasPessoas() };
