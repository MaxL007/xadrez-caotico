import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { DESENHO_NA_MEMORIA } from '../casas'
import { acaso } from './efeitosDeAnime'

// A muralha do Coliseu (pedido do usuário, 11/12: mais detalhada e mais perto do Coliseu de Roma). Era um cilindro com
// a textura dos arcos; agora é de pedra de verdade, como a fachada de Roma:
//  - três andares de arcos, cada pilar com a meia-coluna da ordem do andar (toscana embaixo, jônica no meio, coríntia em
//    cima), a arquivolta em volta do arco com a pedra de fecho, a imposta onde o arco nasce, e o entablamento com a
//    cornija em cima de cada andar; nos andares de cima, as colunas sobre pedestais e o parapeito embaixo dos arcos;
//  - o ático, fechado: pilastras, uma janelinha em vãos alternados, as mísulas (que seguravam os mastros do toldo) e a
//    cornija grande no alto;
//  - de um lado, a ruína: o anel de fora caído, descendo em degraus, com os pilares quebrados, e nas duas pontas o
//    contraforte inclinado que segura o que ficou de pé (como em Roma).
// A muralha é vista de dentro (do outro lado do tabuleiro) e de fora (a parte da frente, esmaecida): as colunas e as
// molduras saem das duas faces. Cada vão é montado uma vez, reto, e curvado no raio da muralha; as partes inteiras
// dividem a mesma geometria. A cor é a da peça (o material, no coliseu.ts); a dos vértices só escurece o que fica de
// lado e embaixo (os vãos dos arcos, a parte de baixo das cornijas), como uma sombra, e a textura é a da pedra, com as
// fiadas e os buracos dos grampos.

export const RAIO_DA_MURALHA = 6.9
/** As partes que sobem uma depois da outra (e esmaecem sozinhas, entre a câmera e a luta). */
export const PARTES_DA_MURALHA = 12
const VAOS_POR_PARTE = 6
const VAOS = PARTES_DA_MURALHA * VAOS_POR_PARTE
/** A largura de um vão, no raio da muralha. */
const VAO = (2 * Math.PI * RAIO_DA_MURALHA) / VAOS
const GROSSURA = 0.16
const DEGRAU = 0.06
const ENTABLAMENTO = 0.09
const CORNIJA = 0.03
const ATICO = 0.5
const CORNIJA_DO_ATICO = 0.06
const RAIO_DA_COLUNA = 0.045
const ARQUIVOLTA = 0.03
const BASE_DA_COLUNA = 0.03
const SEGMENTOS_DO_ARCO = 7

interface Andar {
  altura: number
  /** O parapeito embaixo do arco (e o pedestal das colunas), nos andares de cima. */
  parapeito: number
  abertura: number
  /** Onde o arco nasce, a partir do pé do andar. */
  nascenca: number
  capitel: number
  /** A largura do capitel, na do fuste: o jônico, com as volutas, é o mais largo. */
  larguraDoCapitel: number
}
const ANDARES: Andar[] = [
  { altura: 0.8, parapeito: 0, abertura: 0.34, nascenca: 0.42, capitel: 0.035, larguraDoCapitel: 1.5 },
  { altura: 0.72, parapeito: 0.1, abertura: 0.32, nascenca: 0.38, capitel: 0.04, larguraDoCapitel: 2.1 },
  { altura: 0.68, parapeito: 0.1, abertura: 0.3, nascenca: 0.36, capitel: 0.075, larguraDoCapitel: 1.6 },
]
export const ALTURA_DA_MURALHA = DEGRAU + ANDARES.reduce((soma, andar) => soma + andar.altura, 0) + ATICO

/** A ruína (como em Roma, onde o anel de fora caiu de um lado): a partir de qual vão, e quanto resta de cada um, em
 * andares (4 é inteiro, com o ático; 2,5 são dois andares e os pilares do terceiro pela metade). O primeiro e o último
 * vão são os contrafortes. */
const RUINA_DE = 15
const RUINA = [4, 3.1, 2.85, 2.95, 2.6, 2.45, 2.65, 2.35, 2.7, 2.5, 2.8, 2.6, 3.05, 4]
const CONTRAFORTE_SOBE_DE = DEGRAU + ANDARES[0].altura

const v = (x: number, y: number) => new THREE.Vector2(x, y)

/** Um pedaço do vão, com o tom: a cor dos vértices escurece o que fica de lado e, mais, o que fica embaixo. */
function pedaco(geometria: THREE.BufferGeometry, tom: number): THREE.BufferGeometry {
  const g = geometria.index ? geometria.toNonIndexed() : geometria
  if (!g.attributes.normal) g.computeVertexNormals()
  const normais = g.attributes.normal
  const cores = new Float32Array(normais.count * 3)
  for (let i = 0; i < normais.count; i++) {
    const nx = normais.getX(i)
    const ny = normais.getY(i)
    const nz = normais.getZ(i)
    cores.fill(tom * (nz * nz + 0.8 * nx * nx + (ny > 0 ? 1.08 : 0.62) * ny * ny), i * 3, i * 3 + 3)
  }
  for (const nome of Object.keys(g.attributes)) if (nome !== 'position' && nome !== 'normal') g.deleteAttribute(nome)
  g.setAttribute('color', new THREE.BufferAttribute(cores, 3))
  return g
}

/** Uma caixa (`y` é o pé dela), saindo das duas faces da muralha. */
const caixa = (largura: number, altura: number, fundo: number, x: number, y: number, tom: number) => pedaco(new THREE.BoxGeometry(largura, altura, fundo).translate(x, y + altura / 2, 0), tom)

function extrudar(contorno: THREE.Vector2[], fundo: number, tom: number, furos: THREE.Vector2[][] = []): THREE.BufferGeometry {
  const forma = new THREE.Shape(contorno)
  for (const furo of furos) forma.holes.push(new THREE.Path(furo))
  return pedaco(new THREE.ExtrudeGeometry(forma, { depth: fundo, bevelEnabled: false }).translate(0, 0, -fundo / 2), tom)
}

/** O arco de centro (0, `y`) indo do ângulo `de` ao `ate` (0 é a direita). */
const arco = (y: number, raio: number, de: number, ate: number) =>
  Array.from({ length: SEGMENTOS_DO_ARCO + 1 }, (_, i) => {
    const a = de + ((ate - de) * i) / SEGMENTOS_DO_ARCO
    return v(raio * Math.cos(a), y + raio * Math.sin(a))
  })

/** A meia-coluna das duas faces, no pilar da esquerda do vão, de `de` a `ate`. */
function fustes(de: number, ate: number): THREE.BufferGeometry[] {
  return [1, -1].map((face) =>
    pedaco(new THREE.CylinderGeometry(RAIO_DA_COLUNA * 0.88, RAIO_DA_COLUNA, ate - de, 6, 1, true, face > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI).translate(-VAO / 2, (de + ate) / 2, (face * GROSSURA) / 2), 1),
  )
}

/** Os pedestais e as bases das colunas, no pilar da esquerda. */
function pesDaColuna(andar: Andar): THREE.BufferGeometry[] {
  const largura = 2 * RAIO_DA_COLUNA
  const pecas = [caixa(largura + 0.03, BASE_DA_COLUNA, GROSSURA + largura + 0.03, -VAO / 2, andar.parapeito, 0.95)]
  if (andar.parapeito > 0) pecas.push(caixa(largura + 0.04, andar.parapeito, GROSSURA + largura + 0.04, -VAO / 2, 0, 0.9))
  return pecas
}

/** O parapeito embaixo do arco, com a pedra de cima mais larga. */
function parapeito(andar: Andar): THREE.BufferGeometry[] {
  if (andar.parapeito <= 0) return []
  return [caixa(VAO, andar.parapeito - 0.015, GROSSURA + 0.02, 0, 0, 0.86), caixa(VAO, 0.015, GROSSURA + 0.045, 0, andar.parapeito - 0.015, 0.98)]
}

/** Um andar inteiro de um vão: o painel em volta do arco, a arquivolta com a pedra de fecho, as impostas, a meia-coluna
 * com a base e o capitel, e o entablamento com a cornija. */
function andarInteiro(andar: Andar): THREE.BufferGeometry[] {
  const meia = VAO / 2
  const r = andar.abertura / 2
  const topo = andar.altura - ENTABLAMENTO
  const largura = 2 * RAIO_DA_COLUNA
  // o painel: um contorno só, em volta do arco, que desce até o parapeito
  const painel = [v(-meia, andar.parapeito), v(-r, andar.parapeito), ...arco(andar.nascenca, r, Math.PI, 0), v(r, andar.parapeito), v(meia, andar.parapeito), v(meia, topo), v(-meia, topo)]
  const arquivolta = [...arco(andar.nascenca, r + ARQUIVOLTA, Math.PI, 0), ...arco(andar.nascenca, r, 0, Math.PI)]
  const pilar = (meia - r) / 2
  return [
    ...parapeito(andar),
    extrudar(painel, GROSSURA, 0.88),
    extrudar(arquivolta, GROSSURA + 0.03, 0.97),
    caixa(0.05, 0.065, GROSSURA + 0.05, 0, andar.nascenca + r - 0.012, 1),
    caixa(meia - r, 0.022, GROSSURA + 0.025, -(r + pilar), andar.nascenca - 0.022, 0.97),
    caixa(meia - r, 0.022, GROSSURA + 0.025, r + pilar, andar.nascenca - 0.022, 0.97),
    ...pesDaColuna(andar),
    ...fustes(andar.parapeito + BASE_DA_COLUNA, topo - andar.capitel),
    caixa(largura * andar.larguraDoCapitel, andar.capitel, GROSSURA + largura * 1.3, -meia, topo - andar.capitel, 1.02),
    caixa(VAO, ENTABLAMENTO - CORNIJA, GROSSURA + largura + 0.02, 0, topo, 0.93),
    caixa(VAO, CORNIJA, GROSSURA + largura + 0.07, 0, andar.altura - CORNIJA, 1),
  ]
}

/** Um andar quebrado: o parapeito e os pilares, de alto irregular até `fracao` do andar (o arco e o entablamento
 * caíram), e o toco da coluna. */
function andarQuebrado(andar: Andar, fracao: number, semente: number): THREE.BufferGeometry[] {
  const meia = VAO / 2
  const r = andar.abertura / 2
  const alto = (i: number) => andar.parapeito + 0.03 + (andar.altura - ENTABLAMENTO - andar.parapeito - 0.03) * fracao * (0.6 + 0.4 * acaso(semente * 7 + i))
  const esquerdo = [v(-meia, andar.parapeito), v(-r, andar.parapeito), v(-r, alto(0)), v(-r - 0.05, alto(1)), v(-meia + 0.06, alto(2)), v(-meia, alto(3))]
  const direito = [v(r, andar.parapeito), v(meia, andar.parapeito), v(meia, alto(4)), v(meia - 0.05, alto(5)), v(r + 0.06, alto(6)), v(r, alto(7))]
  return [
    ...parapeito(andar),
    extrudar(esquerdo, GROSSURA, 0.84),
    extrudar(direito, GROSSURA, 0.84),
    ...pesDaColuna(andar),
    ...fustes(andar.parapeito + BASE_DA_COLUNA, Math.min(alto(2), alto(3)) - 0.01),
  ]
}

/** O ático de um vão: o painel (com a janelinha nos vãos alternados), a pilastra, as mísulas e a cornija grande. */
function aticoInteiro(comJanela: boolean): THREE.BufferGeometry[] {
  const meia = VAO / 2
  const topo = ATICO - CORNIJA_DO_ATICO
  const janela = comJanela ? [[v(-0.05, 0.2), v(0.05, 0.2), v(0.05, 0.33), v(-0.05, 0.33)]] : []
  return [
    caixa(VAO, 0.03, GROSSURA + 0.03, 0, 0, 0.95),
    extrudar([v(-meia, 0.03), v(meia, 0.03), v(meia, topo), v(-meia, topo)], GROSSURA, 0.9, janela),
    caixa(0.075, topo - 0.06, GROSSURA + 0.035, -meia, 0.03, 0.98),
    caixa(0.095, 0.03, GROSSURA + 0.05, -meia, topo - 0.03, 1.02),
    caixa(0.035, 0.05, GROSSURA + 0.08, -0.16, 0.075, 0.95),
    caixa(0.035, 0.05, GROSSURA + 0.08, 0.16, 0.075, 0.95),
    caixa(VAO, CORNIJA_DO_ATICO, GROSSURA + 0.1, 0, topo, 1.02),
  ]
}

/** O ático quebrado: o painel, de alto irregular até `fracao` dele. */
function aticoQuebrado(fracao: number, semente: number): THREE.BufferGeometry[] {
  const meia = VAO / 2
  const alto = (i: number) => 0.06 + (ATICO - CORNIJA_DO_ATICO - 0.06) * fracao * (0.5 + 0.5 * acaso(semente * 11 + i))
  const contorno = [v(-meia, 0.03), v(meia, 0.03), v(meia, alto(0)), v(meia * 0.4, alto(1)), v(-meia * 0.3, alto(2)), v(-meia, alto(3))]
  return [caixa(VAO, 0.03, GROSSURA + 0.03, 0, 0, 0.95), extrudar(contorno, GROSSURA, 0.86)]
}

/** Quanto resta do vão, em andares (4 é inteiro). */
function restoDoVao(vao: number): number {
  const i = vao - RUINA_DE
  return i >= 0 && i < RUINA.length ? RUINA[i] : 4
}

/** A altura do que resta (o alto dos pilares quebrados, mais ou menos). */
function alturaDoResto(resto: number): number {
  let y = DEGRAU
  for (const [i, andar] of ANDARES.entries()) y += andar.altura * Math.min(1, Math.max(0, resto - i)) * (resto - i >= 1 ? 1 : 0.6)
  return y + (resto > 3 ? (ATICO - CORNIJA_DO_ATICO) * Math.min(1, resto - 3) * (resto >= 4 ? 1 : 0.7) : 0)
}

/** O contraforte da ponta da ruína: a muralha de pé de um lado e, do outro, a parte caída; os arcos de cima fechados e o
 * alto inclinado, do lado de pé até o caído. `esquerda` e `direita`: a altura nas duas beiradas do vão. */
function contraforte(esquerda: number, direita: number): THREE.BufferGeometry {
  const meia = VAO / 2
  const pecas = [caixa(VAO, DEGRAU, GROSSURA + 0.14, 0, 0, 0.8), ...andarInteiro(ANDARES[0]).map((parte) => parte.translate(0, DEGRAU, 0))]
  pecas.push(extrudar([v(-meia, CONTRAFORTE_SOBE_DE), v(meia, CONTRAFORTE_SOBE_DE), v(meia, direita), v(-meia, esquerda)], GROSSURA + 0.06, 0.76))
  return mergeGeometries(pecas) as THREE.BufferGeometry
}

/** Um vão reto (x de −VAO/2 a VAO/2, y a partir da mesa, z pra fora), com o que resta dele. */
function vaoReto(resto: number, comJanela: boolean, semente: number): THREE.BufferGeometry {
  const pecas: THREE.BufferGeometry[] = [caixa(VAO, DEGRAU, GROSSURA + 0.14, 0, 0, 0.8)]
  let y = DEGRAU
  for (const [i, andar] of ANDARES.entries()) {
    const sobra = resto - i
    if (sobra <= 0.05) break
    const partes = sobra >= 1 ? andarInteiro(andar) : andarQuebrado(andar, sobra, semente + i)
    for (const parte of partes) pecas.push(parte.translate(0, y, 0))
    y += andar.altura
  }
  if (resto > 3.05) for (const parte of resto >= 4 ? aticoInteiro(comJanela) : aticoQuebrado(resto - 3, semente)) pecas.push(parte.translate(0, y, 0))
  return mergeGeometries(pecas) as THREE.BufferGeometry
}

/** O vão curvado no raio da muralha, com o meio no ângulo `centro`. A textura vai pela face que o vértice mostra. */
function curvar(reto: THREE.BufferGeometry, centro: number): THREE.BufferGeometry {
  const lugares = reto.attributes.position
  const normais = reto.attributes.normal
  const total = lugares.count
  const posicao = new Float32Array(total * 3)
  const normal = new Float32Array(total * 3)
  const uv = new Float32Array(total * 2)
  for (let i = 0; i < total; i++) {
    const x = lugares.getX(i)
    const y = lugares.getY(i)
    const z = lugares.getZ(i)
    const angulo = centro + x / RAIO_DA_MURALHA
    const seno = Math.sin(angulo)
    const cosseno = Math.cos(angulo)
    const raio = RAIO_DA_MURALHA + z
    posicao.set([raio * seno, y, raio * cosseno], i * 3)
    const nx = normais.getX(i)
    const ny = normais.getY(i)
    const nz = normais.getZ(i)
    normal.set([nx * cosseno + nz * seno, ny, -nx * seno + nz * cosseno], i * 3)
    const u = centro * RAIO_DA_MURALHA + x
    const [a, b] = Math.abs(ny) > Math.max(Math.abs(nx), Math.abs(nz)) ? [u, z] : Math.abs(nx) > Math.abs(nz) ? [z, y] : [u, y]
    uv.set([a / VAO, b / VAO], i * 2)
  }
  const curvado = new THREE.BufferGeometry()
  curvado.setAttribute('position', new THREE.BufferAttribute(posicao, 3))
  curvado.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  curvado.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  curvado.setAttribute('color', reto.attributes.color)
  return curvado
}

const vaosRetos = new Map<string, THREE.BufferGeometry>()
const partes = new Map<string, THREE.BufferGeometry>()

/** A geometria da parte `k` da muralha (de 0 a 30° no giro dela, como as outras): as inteiras são todas iguais. Feita
 * aos poucos depois de preparar o jogo (`prepararMuralhaAosPoucos`) ou, se faltar, na hora. */
export function geometriaDaParteDaMuralha(k: number): THREE.BufferGeometry {
  const vaos = Array.from({ length: VAOS_POR_PARTE }, (_, j) => k * VAOS_POR_PARTE + j)
  const inteira = vaos.every((vao) => vao - RUINA_DE < 0 || vao - RUINA_DE >= RUINA.length)
  const chave = inteira ? 'inteira' : `parte${k}`
  let geometria = partes.get(chave)
  if (!geometria) {
    const curvados = vaos.map((vao, j) => {
      const resto = restoDoVao(vao)
      const comJanela = vao % 2 === 0
      const naRuina = vao - RUINA_DE
      const ponta = naRuina === 0 || naRuina === RUINA.length - 1
      const nome = ponta || resto < 4 ? `vao${vao}` : `inteiro${Number(comJanela)}`
      let reto = vaosRetos.get(nome)
      if (!reto) {
        reto = ponta
          ? naRuina === 0
            ? contraforte(ALTURA_DA_MURALHA, alturaDoResto(RUINA[1]))
            : contraforte(alturaDoResto(RUINA[RUINA.length - 2]), ALTURA_DA_MURALHA)
          : vaoReto(resto, comJanela, vao)
        vaosRetos.set(nome, reto)
      }
      return curvar(reto, ((j + 0.5) * VAO) / RAIO_DA_MURALHA)
    })
    geometria = mergeGeometries(curvados) as THREE.BufferGeometry
    geometria.computeBoundingSphere()
    partes.set(chave, geometria)
  }
  return geometria
}

let preparando = false

/** Monta as partes aos poucos, uma de cada vez, quando o navegador está à toa (umas dezenas de ms cada, no celular):
 * quando um coliseu sobe, já estão prontas. Chamada no fim da preparação dos efeitos (aquecerEfeitos.ts). */
export function prepararMuralhaAosPoucos() {
  if (preparando) return
  preparando = true
  let k = 0
  const agendar = (passo: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(passo, { timeout: 15000 }) : setTimeout(passo, 1000))
  const proxima = () => {
    if (k >= PARTES_DA_MURALHA) return
    geometriaDaParteDaMuralha(k++)
    agendar(proxima)
  }
  agendar(proxima)
}

// --- a pedra: o travertino, com as fiadas, os buracos dos grampos e o escorrido da chuva ------------------------------

let travertino: THREE.CanvasTexture | null = null

/** Um vão de largura por um de altura: dez fiadas, as juntas de pé desencontradas, os buracos dos grampos de ferro
 * arrancados (a marca do Coliseu) e o escorrido da chuva. Clara: a cor vem do material, a da peça. */
function texturaDoTravertino(): THREE.CanvasTexture {
  if (travertino) return travertino
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d', DESENHO_NA_MEMORIA) as CanvasRenderingContext2D
  ctx.fillStyle = '#dcdcdc'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 150; i++) {
    const tom = 185 + Math.floor(acaso(i + 40) * 65)
    ctx.fillStyle = `rgba(${tom},${tom},${tom},0.32)`
    ctx.beginPath()
    ctx.arc(acaso(i + 41) * 256, acaso(i + 42) * 256, 2 + acaso(i + 43) * 9, 0, Math.PI * 2)
    ctx.fill()
  }
  const fiada = 256 / 10
  ctx.strokeStyle = 'rgba(70,66,62,0.5)'
  ctx.lineWidth = 1.6
  for (let f = 0; f < 10; f++) {
    const y = f * fiada
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(256, y)
    for (let x = f % 2 ? 0 : 43; x < 256; x += 85) {
      ctx.moveTo(x, y)
      ctx.lineTo(x, y + fiada)
    }
    ctx.stroke()
  }
  // os buracos dos grampos: nas juntas, onde duas pedras se encontram
  ctx.fillStyle = 'rgba(38,34,30,0.8)'
  for (let i = 0; i < 24; i++) {
    const f = Math.floor(acaso(i + 70) * 10)
    const x = (f % 2 ? 0 : 43) + 85 * Math.floor(acaso(i + 71) * 3) + (acaso(i + 72) - 0.5) * 10
    ctx.beginPath()
    ctx.ellipse(x, f * fiada + (acaso(i + 73) > 0.5 ? 2 : fiada - 2), 3 + acaso(i + 74) * 3, 2 + acaso(i + 75) * 2, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // o escorrido da chuva, descendo das juntas
  for (let i = 0; i < 12; i++) {
    const x = acaso(i + 90) * 256
    const y = acaso(i + 91) * 200
    const comprimento = 25 + acaso(i + 92) * 60
    const escorre = ctx.createLinearGradient(x, y, x, y + comprimento)
    escorre.addColorStop(0, 'rgba(60,56,50,0.28)')
    escorre.addColorStop(1, 'rgba(60,56,50,0)')
    ctx.fillStyle = escorre
    ctx.fillRect(x - 2 - acaso(i + 93) * 3, y, 4 + acaso(i + 94) * 5, comprimento)
  }
  travertino = new THREE.CanvasTexture(canvas)
  travertino.colorSpace = THREE.SRGBColorSpace
  travertino.wrapS = THREE.RepeatWrapping
  travertino.wrapT = THREE.RepeatWrapping
  return travertino
}

/** O material de uma parte (cada uma esmaece sozinha): transparente sempre, pra esmaecer sem trocar de programa. */
export function materialDaMuralha(cor: THREE.Color): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: cor, map: texturaDoTravertino(), vertexColors: true, transparent: true, roughness: 0.9, metalness: 0 })
}
