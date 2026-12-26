// Traça um desenho em preto e branco (PNG) e grava os contornos em JSON, no formato dos desenhos de
// src/tabuleiro/pecas/desenhos/ (centro, tamanho e as formas com os buracos). Serve para transformar um símbolo
// enviado como imagem num emblema 3D (foi como saiu o do Caixão de Areia).
//
//   node scripts/ferramentas/tracar-desenho.mjs entrada.png saida.json [limiar]
//
// O preto (média < limiar, 128 se não vier) é a forma; o resto é fundo. Um desenho com sombra cinza (a Palma, 96 a 144)
// pede um limiar mais baixo (72), senão a sombra vira mancha preta. Lê PNG RGB ou RGBA de 8 bits, sem entrelaçamento.
import { inflateSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'
const [, , entrada, saida, limiarDado] = process.argv
const limiar = Number(limiarDado ?? 128)
const b = readFileSync(entrada)
const w = b.readUInt32BE(16), h = b.readUInt32BE(20), canais = { 2: 3, 6: 4 }[b[25]]
const partes = []
for (let o = 8; o < b.length; ) { const n = b.readUInt32BE(o); const t = b.toString('ascii', o + 4, o + 8); if (t === 'IDAT') partes.push(b.subarray(o + 8, o + 8 + n)); o += 12 + n }
const dados = inflateSync(Buffer.concat(partes)), linha = w * canais, px = Buffer.alloc(h * linha)
for (let y = 0; y < h; y++) {
  const f = dados[y * (linha + 1)], src = dados.subarray(y * (linha + 1) + 1, (y + 1) * (linha + 1))
  for (let x = 0; x < linha; x++) {
    const a = x >= canais ? px[y * linha + x - canais] : 0, c = y > 0 ? px[(y - 1) * linha + x] : 0, d = y > 0 && x >= canais ? px[(y - 1) * linha + x - canais] : 0
    let v = src[x]
    if (f === 1) v += a; else if (f === 2) v += c; else if (f === 3) v += (a + c) >> 1; else if (f === 4) { const p = a + c - d, pa = Math.abs(p - a), pb = Math.abs(p - c), pc = Math.abs(p - d); v += pa <= pb && pa <= pc ? a : pb <= pc ? c : d }
    px[y * linha + x] = v & 255
  }
}
const preto = (x, y) => x >= 0 && y >= 0 && x < w && y < h && (px[(y * w + x) * canais] + px[(y * w + x) * canais + 1] + px[(y * w + x) * canais + 2]) / 3 < limiar
// as arestas entre preto e branco, com o preto à esquerda; cada uma liga dois cantos de pixel
const saidas = new Map()
const chave = (x, y) => y * (w + 1) + x
const add = (x1, y1, x2, y2) => { const k = chave(x1, y1); const l = saidas.get(k) ?? []; l.push([x2, y2]); saidas.set(k, l) }
for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
  if (!preto(x, y)) continue
  if (!preto(x, y - 1)) add(x + 1, y, x, y)
  if (!preto(x - 1, y)) add(x, y, x, y + 1)
  if (!preto(x, y + 1)) add(x, y + 1, x + 1, y + 1)
  if (!preto(x + 1, y)) add(x + 1, y + 1, x + 1, y)
}
const lacos = []
for (const [k0] of saidas) {
  while ((saidas.get(k0) ?? []).length) {
    const x0 = k0 % (w + 1), y0 = Math.floor(k0 / (w + 1))
    const laco = [[x0, y0]]
    let [px0, py0] = [x0, y0], dir = null
    for (;;) {
      const l = saidas.get(chave(px0, py0))
      if (!l || !l.length) break
      // no canto com duas saídas (pixels encostados na diagonal), vira pra manter as formas separadas
      let i = 0
      if (l.length > 1 && dir) {
        const esq = [dir[1], -dir[0]]
        i = Math.max(0, l.findIndex(([nx, ny]) => nx - px0 === esq[0] && ny - py0 === esq[1]))
      }
      const [nx, ny] = l.splice(i, 1)[0]
      dir = [nx - px0, ny - py0]
      px0 = nx; py0 = ny
      if (px0 === x0 && py0 === y0) break
      laco.push([px0, py0])
    }
    if (laco.length > 8) lacos.push(laco)
  }
}
const area = (l) => l.reduce((s, [x, y], i) => { const [x2, y2] = l[(i + 1) % l.length]; return s + x * y2 - x2 * y }, 0) / 2
const simplificar = (pts, eps) => {
  const dp = (a, b) => {
    let maior = 0, idx = -1
    const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, n = Math.hypot(dx, dy) || 1
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / n; if (d > maior) { maior = d; idx = i } }
    return maior > eps ? [...dp(a, idx).slice(0, -1), ...dp(idx, b)] : [pts[a], pts[b]]
  }
  // o laço fechado: corta no ponto mais longe do primeiro
  let longe = 0
  for (let i = 1; i < pts.length; i++) if (Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]) > Math.hypot(pts[longe][0] - pts[0][0], pts[longe][1] - pts[0][1])) longe = i
  return [...dp(0, longe).slice(0, -1), ...dp(longe, pts.length - 1).slice(0, -1), pts[pts.length - 1]]
}
const comArea = lacos.map((l) => ({ l, a: area(l) })).filter((x) => Math.abs(x.a) > 25)
const sinalDeFora = Math.sign(comArea.reduce((m, x) => (Math.abs(x.a) > Math.abs(m.a) ? x : m)).a)
const dentro = ([x, y], pol) => { let d = false; for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [xi, yi] = pol[i], [xj, yj] = pol[j]; if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d } return d }
const fora = comArea.filter((x) => Math.sign(x.a) === sinalDeFora).sort((a, b) => Math.abs(a.a) - Math.abs(b.a))
const buracos = comArea.filter((x) => Math.sign(x.a) !== sinalDeFora)
const formas = fora.map((x) => ({ contorno: simplificar(x.l, 1.4), buracos: [], area: Math.abs(x.a), bruto: x.l }))
for (const bu of buracos) {
  const p = bu.l[0]
  const dono = formas.find((f) => f.area > Math.abs(bu.a) && dentro([p[0] + 0.5, p[1] + 0.5], f.bruto))
  if (dono) dono.buracos.push(simplificar(bu.l, 1.4))
}
let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
for (const f of formas) for (const [x, y] of f.contorno) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
const saidaJson = { centro: [(x0 + x1) / 2, (y0 + y1) / 2], tamanho: [x1 - x0, y1 - y0], formas: formas.sort((a, b) => b.area - a.area).map((f) => ({ contorno: f.contorno, buracos: f.buracos })) }
writeFileSync(saida, JSON.stringify(saidaJson))
console.log('formas', formas.length, 'buracos', formas.reduce((s, f) => s + f.buracos.length, 0), 'pontos', formas.reduce((s, f) => s + f.contorno.length + f.buracos.reduce((t, b) => t + b.length, 0), 0), 'tamanho', saidaJson.tamanho, 'centro', saidaJson.centro)
