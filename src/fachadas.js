// Decide o que cada fachada tem e onde: portas, janelas, portões e vitrines. Sem 3D.
const TONS = ['#e0dbce', '#d6cbb0', '#cbb6a2', '#b9c4bb', '#aebcc1', '#d2beb5', '#d1cfc7', '#c4c8b5', '#cbb2a9', '#c1bcc7', '#e6e4dc', '#ccbf9b', '#af9487', '#96a7a1'];
const BARRADOS = [null, '#745445', '#586366', '#906b59', '#657062', '#a7a093', '#625d57'];
const TAMANHO = { porta: [0.95, 2.15, 0], janela: [1.4, 1.15, 1], portao: [2.6, 2.35, 0], vitrine: [2.7, 2.35, 0], enrolar: [2.3, 2.45, 0], varanda: [1.7, 2.2, 0] };
const FOLGA = 0.42;

const um = (l, sorte) => l[Math.floor(sorte() * l.length)];

// Sorteia de novo só as três marcas que se notam de longe, até diferir do vizinho.
export function sortearEstilo(sorte, vizinho) {
  let tom, barrado, topo;
  do { tom = um(TONS, sorte); barrado = um(BARRADOS, sorte); topo = um(['telhado', 'telhado', 'telhado', 'reta', 'degrau', 'frontao'], sorte); } while (vizinho && tom === vizinho.tom);
  return { tom, barrado, topo, moldura: um(['#dcd8ce', '#e6e2d8', '#c9c3b5', tom], sorte), modelo: Math.floor(sorte() * 4), toldo: um(['#8f3a2e', '#355c63', '#476646', '#b0843c', '#364f78'], sorte) };
}

// Aberturas de um andar, da esquerda para a direita de quem olha da rua: { tipo, modelo, x, y, l, a }.
export function planejarAndar(largura, tipo, estilo, sorte) {
  const quer = tipo === 'loja' ? ['vitrine', 'enrolar', 'vitrine', 'porta', 'vitrine'] : tipo === 'casa' ? ['porta', 'janela', sorte() < 0.55 ? 'portao' : 'janela', 'janela', 'janela'] : [tipo === 'andar' && sorte() < 0.4 ? 'varanda' : 'janela', 'janela', 'janela', 'janela'];
  const cabem = [];
  let usado = FOLGA;
  for (const t of quer) if (usado + TAMANHO[t][0] + FOLGA <= largura) { cabem.push(t); usado += TAMANHO[t][0] + FOLGA; }
  for (let i = cabem.length - 1; i > 0; i--) { const k = Math.floor(sorte() * (i + 1)); [cabem[i], cabem[k]] = [cabem[k], cabem[i]]; }
  const vao = (largura - cabem.reduce((s, t) => s + TAMANHO[t][0], 0)) / (cabem.length + 1);
  let x = 0;
  return cabem.map(t => { const [l, a, y] = TAMANHO[t]; x += vao; const o = { tipo: t, modelo: t === 'janela' || t === 'varanda' ? estilo.modelo : Math.floor(sorte() * 4), x, y, l, a }; x += l; return o; });
}
