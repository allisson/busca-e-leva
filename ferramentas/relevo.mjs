// Altitude do chão sem prédios nem árvores, do GEDTM30 da OpenLandMap (CC BY 4.0), com 30 m por ponto.
// Só o gerador usa isto. O jogo lê o resultado pronto em mapa.json.
import { inflateSync } from 'node:zlib';

const URL_ = 'https://s3.opengeohub.org/global/dtm/v1.2/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v1.2.tif';
const TAMANHO = { 3: 2, 4: 4, 12: 8, 16: 8 };

// Linhas de norte a sul, com a altitude em decímetros em cada ponto da grade: a linha j, coluna i fica em (i * lado - borda, j * lado - borda).
export async function altitudes(borda, lado, coordenada) {
  const ler = async (de, n) => { const r = await fetch(URL_, { headers: { Range: `bytes=${de}-${de + n - 1}` }, signal: AbortSignal.timeout(90000) }); if (r.status !== 206) throw new Error(`relevo: HTTP ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
  // O arquivo do mundo todo passa de 4 GB: é um BigTIFF, com endereços de 64 bits
  const topo = await ler(0, 16), longo = (b, i) => Number(b.readBigUInt64LE(i)), ifd = await ler(longo(topo, 8), 2048), campos = new Map();
  if (topo.readUInt16LE(2) !== 43) throw new Error('relevo: formato desconhecido');
  for (let i = 0; i < longo(ifd, 0); i++) campos.set(ifd.readUInt16LE(8 + i * 20), 8 + i * 20);
  const campo = async (t, k = 0) => { // só o valor de número `k`: a lista de blocos do mundo tem 167 mil
    const e = campos.get(t), tipo = ifd.readUInt16LE(e + 2), T = TAMANHO[tipo], b = longo(ifd, e + 4) * T <= 8 ? ifd.subarray(e + 12 + k * T) : await ler(longo(ifd, e + 12) + k * T, T);
    return tipo === 3 ? b.readUInt16LE(0) : tipo === 4 ? b.readUInt32LE(0) : tipo === 12 ? b.readDoubleLE(0) : longo(b, 0);
  };
  const [largura, bits, compressao, previsao, bloco, tipo, grau, oeste, norte] = await Promise.all([campo(256), campo(258), campo(259), campo(317), campo(322), campo(339), campo(33550), campo(33922, 3), campo(33922, 4)]);
  if (bits !== 32 || compressao !== 8 || previsao !== 2 || tipo !== 3) throw new Error('relevo: formato desconhecido');
  const blocos = new Map(), abrir = async k => {
    const b = inflateSync(await ler(await campo(324, k), await campo(325, k)));
    for (let l = 0; l < bloco; l++) for (let c = 1; c < bloco; c++) { const i = (l * bloco + c) * 4; b.writeUInt32LE((b.readUInt32LE(i) + b.readUInt32LE(i - 4)) >>> 0, i); }
    return b;
  };
  const em = async (c, l) => { const k = Math.floor(l / bloco) * Math.ceil(largura / bloco) + Math.floor(c / bloco); if (!blocos.has(k)) blocos.set(k, abrir(k)); const v = (await blocos.get(k)).readFloatLE((l % bloco * bloco + c % bloco) * 4); return v > 1e30 ? 0 : v; }; // sem valor é mar
  const n = Math.ceil(borda * 2 / lado) + 1, linhas = [];
  for (let j = 0; j < n; j++) {
    const linha = [];
    for (let i = 0; i < n; i++) {
      const [lat, lon] = coordenada(i * lado - borda, j * lado - borda), x = (lon - oeste) / grau - 0.5, y = (norte - lat) / grau - 0.5, c = Math.floor(x), l = Math.floor(y), u = x - c, w = y - l;
      const [a, b, d, e] = [await em(c, l), await em(c + 1, l), await em(c, l + 1), await em(c + 1, l + 1)], v = (a * (1 - u) + b * u) * (1 - w) + (d * (1 - u) + e * u) * w;
      if (!(v > -100 && v < 9000)) throw new Error('relevo: ponto sem altitude');
      linha.push(Math.round(v * 10));
    }
    linhas.push(linha);
  }
  return linhas;
}
