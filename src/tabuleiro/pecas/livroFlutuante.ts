import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { DESENHO_NA_MEMORIA } from '../casas'
import type { MateriaisDaPeca } from './equipamentos'

// O livro de magia do bispo (pedido do usuário, 30/11: `b:arma:livro`, 100 óticoins). Não fica na mão: flutua ao lado
// do bispo, na altura do peito, subindo e descendo devagar, entreaberto, e de vez em quando dá uma volta em torno da peça,
// abrindo no caminho, e volta pro lugar. Às vezes, ali mesmo, abre e as folhas viram sozinhas, umas seis, e fecha de novo
// (pedido do usuário, 30/11). O miolo fica sempre virado pro bispo, como um livro que ele lê (pedido do usuário, 30/11): a
// lombada pra fora, as páginas pra dentro; a capa das peças é a que fica de frente. Como os grimórios antigos: a capa de couro com duas molduras douradas (as linhas
// que limitam a capa), as cantoneiras de metal, as nervuras na lombada e as seis peças do xadrez em relevo dourado; por
// dentro, as páginas, umas 100 (50 em cada metade, riscadas na borda), com texto e um diagrama.
//
// A capa e a lombada são da cor da peça (o material do corpo dela, o das brancas ou o das pretas) e os enfeites, do
// dourado dela (pedido do usuário, 30/11: toda arma segue as cores da peça); só as folhas são de papel.
//
// O livro é um grupo filho da peça (fora do esqueleto): a lombada na origem, em pé, e as duas metades abrindo pra +X
// (a da frente pra +Z, a de trás pra -Z). Na captura, o feitiço (combate/feiticoDoLivro.ts) o leva pra frente do bispo,
// aberto, e as folhas viram sozinhas.

const LARGURA = 0.13
const ALTURA = 0.17
const CAPA = 0.006
/** A grossura das folhas de cada metade. */
const MIOLO = 0.016
const FOLHAS_POR_METADE = 50
/** As folhas soltas que viram no feitiço. */
const FOLHAS_QUE_VIRAM = 3

/** Onde a lombada descansa, no espaço da peça: do lado esquerdo do bispo (+X), um pouco à frente, na altura do peito. As
 * folhas vão dali pra dentro, então fica longe o bastante pra borda delas não encostar no braço (até 0,155 do meio). */
const REPOUSO = { x: 0.31, y: 0.47, z: 0.07 }
const ANGULO_DO_REPOUSO = Math.atan2(REPOUSO.x, REPOUSO.z)
const RAIO_DO_REPOUSO = Math.hypot(REPOUSO.x, REPOUSO.z)
/** A volta em torno da peça: quanto dura e de quanto em quanto tempo (sorteado entre os dois). */
const VOLTA_MS = 3400
const ENTRE_VOLTAS_MS: [number, number] = [9000, 17000]
/** A leitura sozinha: abre no lugar, as folhas viram e fecha. Quanto dura, de quanto em quanto tempo, e as folhas. */
const LEITURA_MS = 2700
const ENTRE_LEITURAS_MS: [number, number] = [6000, 13000]
const FOLHAS_DA_LEITURA = 6
/** Entre uma coisa e outra (a volta e a leitura), o livro descansa pelo menos isto. */
const DESCANSO_MS = 2500

/** O feitiço, em ms desde o começo: voa pra frente abrindo, as folhas viram, o feitiço sai e o livro volta. */
export const FEITICO = { voa: 300, folheiaDe: 320, lanca: 820, voltaDe: 1150, fim: 1650 }

export interface Livro {
  grupo: THREE.Group
  frente: THREE.Group
  tras: THREE.Group
  folhas: THREE.Object3D[]
  fase: number
  proximaVolta: number
  volta: number | null
  proximaLeitura: number
  /** Quando começou a leitura sozinha (abre no lugar e as folhas viram). */
  leitura: number | null
  /** O feitiço em andamento: quando começou e pra onde está a vítima (no espaço da peça, no chão). */
  feitico: { inicio: number; rumo: THREE.Vector3 } | null
}

// --- as texturas: a borda das folhas, riscada, e a página ---------------------------------------------------------

interface Materiais {
  /** O miolo: a borda da frente e a do lado da lombada, a de cima e a de baixo, a página e o verso liso. */
  miolo: THREE.Material[]
  folha: THREE.MeshStandardMaterial
}
let materiais: Materiais | null = null

function tela(largura: number, altura: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  return [canvas, canvas.getContext('2d', DESENHO_NA_MEMORIA)!]
}

/** A borda das folhas: o papel e, entre uma folha e outra, a sombra. `deitada`: os riscos atravessam a altura da textura. */
function bordaDasFolhas(deitada: boolean): THREE.CanvasTexture {
  const [canvas, c] = deitada ? tela(8, 256) : tela(256, 8)
  c.fillStyle = '#eee0bd'
  c.fillRect(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < FOLHAS_POR_METADE; i++) {
    const onde = Math.floor(((i + 0.5) * 256) / FOLHAS_POR_METADE)
    c.fillStyle = i % 6 === 0 ? 'rgba(110,80,45,0.6)' : 'rgba(150,118,78,0.38)'
    if (deitada) c.fillRect(0, onde, 8, 1)
    else c.fillRect(onde, 0, 1, 8)
  }
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  return textura
}

/** A página aberta: o papel envelhecido, as linhas de texto, um diagrama de tabuleiro e um círculo de feitiço. */
function pagina(): THREE.CanvasTexture {
  const [canvas, c] = tela(128, 168)
  const fundo = c.createRadialGradient(64, 84, 20, 64, 84, 110)
  fundo.addColorStop(0, '#f3e7c8')
  fundo.addColorStop(1, '#d9c497')
  c.fillStyle = fundo
  c.fillRect(0, 0, 128, 168)
  // o diagrama: um pedaço de tabuleiro, 4 por 4
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    c.fillStyle = (i + j) % 2 ? 'rgba(90,60,35,0.75)' : 'rgba(90,60,35,0.12)'
    c.fillRect(14 + i * 9, 14 + j * 9, 9, 9)
  }
  c.strokeStyle = 'rgba(90,60,35,0.8)'
  c.lineWidth = 1
  c.strokeRect(14, 14, 36, 36)
  // o círculo de feitiço, com a estrela dentro
  c.beginPath()
  c.arc(90, 32, 18, 0, Math.PI * 2)
  c.stroke()
  c.beginPath()
  for (let k = 0; k <= 5; k++) {
    const a = -Math.PI / 2 + (k * 4 * Math.PI) / 5
    const x = 90 + Math.cos(a) * 16
    const y = 32 + Math.sin(a) * 16
    if (k === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  c.stroke()
  // o texto: linhas de palavras de tamanhos sorteados (sempre o mesmo sorteio)
  let semente = 7
  const acaso = () => ((semente = (semente * 16807) % 2147483647) / 2147483647)
  c.fillStyle = 'rgba(70,45,25,0.55)'
  for (let linha = 0; linha < 11; linha++) {
    let x = 12
    const y = 64 + linha * 9
    while (x < 112) {
      const palavra = 4 + acaso() * 14
      c.fillRect(x, y, Math.min(palavra, 116 - x), 2)
      x += palavra + 3
    }
  }
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  return textura
}

function materiaisDoLivro(): Materiais {
  if (materiais) return materiais
  const papel = (map?: THREE.Texture) => new THREE.MeshStandardMaterial({ color: 0xffffff, map: map ?? null, roughness: 0.95, metalness: 0 })
  const borda = papel(bordaDasFolhas(false))
  const deitada = papel(bordaDasFolhas(true))
  const textoDaPagina = pagina()
  const daPagina = papel(textoDaPagina)
  const liso = new THREE.MeshStandardMaterial({ color: 0xe9dab4, roughness: 0.95 })
  materiais = {
    // a ordem das faces da caixa: +x, -x, +y, -y, +z, -z
    miolo: [borda, borda, deitada, deitada, liso, daPagina],
    folha: new THREE.MeshStandardMaterial({ color: 0xffffff, map: textoDaPagina, roughness: 0.95, side: THREE.DoubleSide }),
  }
  return materiais
}

// --- as formas: as peças do xadrez e os enfeites da capa ----------------------------------------------------------

const retangulo = (x0: number, y0: number, x1: number, y1: number) =>
  new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)])
const poligono = (pontos: [number, number][]) => new THREE.Shape(pontos.map(([x, y]) => new THREE.Vector2(x, y)))
const circulo = (x: number, y: number, r: number) => new THREE.Shape().absarc(x, y, r, 0, Math.PI * 2, false)
const BASE = retangulo(-0.42, 0, 0.42, 0.12)
const corpo = (alto: number, topo: number) => poligono([[-0.3, 0.12], [0.3, 0.12], [topo, alto], [-topo, alto]])

/** As silhuetas das seis peças, de altura 1 com a base em 0. */
const SILHUETAS: Record<string, () => THREE.Shape[]> = {
  peao: () => [BASE, corpo(0.52, 0.14), retangulo(-0.27, 0.5, 0.27, 0.6), circulo(0, 0.77, 0.2)],
  torre: () => [BASE, retangulo(-0.3, 0.12, 0.3, 0.7), retangulo(-0.4, 0.68, 0.4, 0.82), retangulo(-0.4, 0.82, -0.22, 1), retangulo(-0.09, 0.82, 0.09, 1), retangulo(0.22, 0.82, 0.4, 1)],
  bispo: () => [BASE, corpo(0.46, 0.14), retangulo(-0.24, 0.44, 0.24, 0.52), new THREE.Shape().absellipse(0, 0.7, 0.19, 0.22, 0, Math.PI * 2, false, 0), circulo(0, 0.95, 0.06)],
  cavalo: () => [
    poligono([
      [-0.4, 0], [0.4, 0], [0.4, 0.12], [0.3, 0.12], [0.32, 0.4], [0.4, 0.58], [0.36, 0.76], [0.2, 0.9], [0.06, 0.99], [0, 0.9], [-0.14, 0.86],
      [-0.34, 0.66], [-0.42, 0.54], [-0.36, 0.47], [-0.18, 0.55], [-0.06, 0.5], [-0.26, 0.26], [-0.3, 0.12], [-0.4, 0.12],
    ]),
  ],
  rainha: () => [BASE, corpo(0.58, 0.16), poligono([[-0.24, 0.56], [0.24, 0.56], [0.38, 0.9], [0.2, 0.72], [0.1, 0.97], [0, 0.74], [-0.1, 0.97], [-0.2, 0.72], [-0.38, 0.9]])],
  rei: () => [BASE, corpo(0.6, 0.16), retangulo(-0.22, 0.58, 0.22, 0.7), retangulo(-0.05, 0.7, 0.05, 1), retangulo(-0.15, 0.8, 0.15, 0.89)],
}

/** Em relevo: a forma em pé no plano da capa, `relevo` de grossura, a frente em +Z. */
function emRelevo(formas: THREE.Shape[], escala: number, x: number, y: number, z: number, relevo: number): THREE.BufferGeometry[] {
  return formas.map((forma) => {
    const geo = new THREE.ExtrudeGeometry(forma, { depth: relevo / escala, bevelEnabled: false, curveSegments: 8 })
    geo.scale(escala, escala, escala)
    geo.translate(x, y, z)
    return geo
  })
}

/** Uma moldura retangular de filetes, na face da capa. */
function moldura(margem: number, filete: number, z: number, relevo: number): THREE.BufferGeometry[] {
  const x0 = margem
  const x1 = LARGURA - margem
  const y0 = -ALTURA / 2 + margem
  const y1 = ALTURA / 2 - margem
  const lado = (largura: number, altura: number, x: number, y: number) => {
    const geo = new THREE.BoxGeometry(largura, altura, relevo)
    geo.translate(x, y, z + relevo / 2)
    return geo
  }
  return [
    lado(x1 - x0, filete, (x0 + x1) / 2, y0),
    lado(x1 - x0, filete, (x0 + x1) / 2, y1),
    lado(filete, y1 - y0, x0, 0),
    lado(filete, y1 - y0, x1, 0),
  ]
}

const juntar = (geos: THREE.BufferGeometry[]) => mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)))!

interface Geometrias {
  capa: THREE.BufferGeometry
  enfeitesDaFrente: THREE.BufferGeometry
  enfeitesDeTras: THREE.BufferGeometry
  miolo: THREE.BufferGeometry
  lombada: THREE.BufferGeometry
  /** A parede de dentro da lombada, que fecha o meio cilindro (aparece com o livro aberto). */
  dentroDaLombada: THREE.BufferGeometry
  nervuras: THREE.BufferGeometry
  folha: THREE.BufferGeometry
}
let geometrias: Geometrias | null = null

/** As geometrias do livro, feitas uma vez (todos os livros usam as mesmas): a metade da frente, em +Z. */
function geometriasDoLivro(): Geometrias {
  if (geometrias) return geometrias
  const face = MIOLO + CAPA
  const relevo = 0.0013
  const capa = new RoundedBoxGeometry(LARGURA, ALTURA, CAPA, 2, 0.0024)
  capa.translate(LARGURA / 2, 0, MIOLO + CAPA / 2)
  // os enfeites da frente: as duas molduras, as cantoneiras do lado de fora, o filete do meio e as peças
  const enfeites: THREE.BufferGeometry[] = [...moldura(0.008, 0.0024, face, relevo), ...moldura(0.015, 0.0015, face, relevo)]
  for (const sinal of [1, -1]) {
    // o triângulo no canto de cima e o de baixo (o ExtrudeGeometry acerta o sentido do contorno sozinho)
    const canto = poligono([[0, 0], [-0.022, 0], [0, -0.022 * sinal]])
    const geo = new THREE.ExtrudeGeometry(canto, { depth: relevo * 1.4, bevelEnabled: false })
    geo.translate(LARGURA + 0.0005, sinal * (ALTURA / 2 + 0.0005), face)
    enfeites.push(geo)
  }
  const filete = new THREE.BoxGeometry(0.07, 0.0012, relevo)
  filete.translate(LARGURA / 2, -0.004, face + relevo / 2)
  enfeites.push(filete)
  const colunas = [0.037, LARGURA / 2, LARGURA - 0.037]
  const fileiras: [string, string, string][] = [
    ['torre', 'rei', 'rainha'],
    ['bispo', 'cavalo', 'peao'],
  ]
  fileiras.forEach((fileira, f) =>
    fileira.forEach((nome, k) => enfeites.push(...emRelevo(SILHUETAS[nome](), 0.038, colunas[k], f === 0 ? 0.01 : -0.054, face, relevo * 1.6))),
  )
  // atrás: só as molduras e as cantoneiras, viradas pra -Z
  const deTras = juntar([...moldura(0.008, 0.0024, face, relevo), ...moldura(0.015, 0.0015, face, relevo)])
  deTras.rotateX(Math.PI)
  const miolo = new THREE.BoxGeometry(LARGURA - 0.007, ALTURA - 0.012, MIOLO)
  miolo.translate((LARGURA - 0.007) / 2 + 0.0015, 0, MIOLO / 2)
  // a lombada: meio cilindro do lado de fora (-X), com quatro nervuras douradas
  const raio = MIOLO + CAPA
  const lombada = new THREE.CylinderGeometry(raio, raio, ALTURA, 14, 1, false, Math.PI, Math.PI)
  const nervuras = juntar(
    [-0.06, -0.02, 0.02, 0.06].map((y) => {
      const geo = new THREE.CylinderGeometry(raio + 0.0016, raio + 0.0016, 0.006, 14, 1, true, Math.PI, Math.PI)
      geo.translate(0, y, 0)
      return geo
    }),
  )
  const dentroDaLombada = new THREE.BoxGeometry(0.0012, ALTURA, raio * 2)
  const folha = new THREE.PlaneGeometry(LARGURA - 0.01, ALTURA - 0.016)
  folha.translate((LARGURA - 0.01) / 2 + 0.003, 0, 0)
  geometrias = { capa, enfeitesDaFrente: juntar(enfeites), enfeitesDeTras: deTras, miolo, lombada, dentroDaLombada, nervuras, folha }
  return geometrias
}

// --- o livro ------------------------------------------------------------------------------------------------------

/** O livro montado, fechado, nas cores da peça: a capa no material do corpo e os enfeites no dourado. */
export function criarLivro(daPeca: MateriaisDaPeca): Livro {
  const g = geometriasDoLivro()
  const m = materiaisDoLivro()
  const couro = daPeca.armadura
  const dourado = daPeca.coroa
  const grupo = new THREE.Group()
  grupo.name = 'livro'
  const malha = (geo: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], pai: THREE.Object3D) => {
    const parte = new THREE.Mesh(geo, material)
    parte.castShadow = true
    parte.userData.parte = 'arma'
    pai.add(parte)
    return parte
  }
  const frente = new THREE.Group()
  malha(g.capa, couro, frente)
  // nesta capa, só as molduras: as de trás, espelhadas pra cá
  malha(g.enfeitesDeTras, dourado, frente).scale.z = -1
  malha(g.miolo, m.miolo, frente)
  const tras = new THREE.Group()
  // a metade de trás é a da frente espelhada (a capa e o miolo são simétricos), e leva a capa das peças: com o miolo
  // virado pro bispo, é esta que fica de frente
  malha(g.capa, couro, tras).scale.z = -1
  malha(g.miolo, m.miolo, tras).scale.z = -1
  malha(g.enfeitesDaFrente, dourado, tras).scale.z = -1
  malha(g.lombada, couro, grupo)
  malha(g.dentroDaLombada, couro, grupo)
  malha(g.nervuras, dourado, grupo)
  grupo.add(frente, tras)
  const folhas = Array.from({ length: FOLHAS_QUE_VIRAM }, () => {
    const eixo = new THREE.Group()
    malha(g.folha, m.folha, eixo)
    eixo.visible = false
    grupo.add(eixo)
    return eixo
  })
  const agora = performance.now()
  return {
    grupo,
    frente,
    tras,
    folhas,
    fase: Math.random() * 10,
    proximaVolta: agora + sorteio(ENTRE_VOLTAS_MS),
    volta: null,
    proximaLeitura: agora + sorteio([3000, 8000]),
    leitura: null,
    feitico: null,
  }
}

const sorteio = ([de, ate]: [number, number]) => de + Math.random() * (ate - de)
const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))
/** De um ângulo pro outro pelo lado mais curto. */
const entreAngulos = (a: number, b: number, u: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u

/** As folhas soltas virando, de trás pra frente, `quantas` uma depois da outra a partir de `de` (ms), cada uma em
 * `dura` ms e saindo a cada `intervalo`. As folhas soltas se revezam. */
function virarFolhas(livro: Livro, t: number, de: number, quantas: number, intervalo: number, dura: number, abertura: number) {
  for (const folha of livro.folhas) folha.visible = false
  for (let k = 0; k < quantas; k++) {
    const u = fracao(t, de + k * intervalo, de + k * intervalo + dura)
    if (u <= 0 || u >= 1) continue
    const folha = livro.folhas[k % livro.folhas.length]
    folha.visible = true
    folha.rotation.y = abertura / 2 - 0.04 + (0.08 - abertura) * suave(u)
  }
}

/** Abre o livro: o ângulo entre as duas metades (0 fechado, π aberto de todo). */
function abrir(livro: Livro, angulo: number) {
  livro.frente.rotation.y = -angulo / 2
  livro.tras.rotation.y = angulo / 2
}

/** O livro sozinho, pro expositor e pra promoção: meio aberto, mostrando a capa e as páginas. */
export function livroSozinho(daPeca: MateriaisDaPeca, angulo = 1.3): THREE.Group {
  const livro = criarLivro(daPeca)
  abrir(livro, angulo)
  // a capa das peças (a da metade de trás) e as páginas pra frente
  livro.grupo.rotation.set(0.12, 0.9 + Math.PI, 0)
  const suporte = new THREE.Group()
  suporte.add(livro.grupo)
  return suporte
}

/** Põe o livro da peça na pose de agora: o repouso, a volta em torno da peça ou o feitiço. */
export function moverLivro(peca: THREE.Object3D, agora: number) {
  const livro = peca.userData.livro as Livro | undefined
  if (!livro) return
  const parado = livro.volta === null && livro.leitura === null && !livro.feitico
  if (parado && agora >= livro.proximaVolta) livro.volta = agora
  else if (parado && agora >= livro.proximaLeitura) livro.leitura = agora
  let angulo = ANGULO_DO_REPOUSO
  let raio = RAIO_DO_REPOUSO
  let altura = REPOUSO.y + 0.012 * Math.sin(agora / 650 + livro.fase)
  let abertura = 0.12 + 0.05 * Math.sin(agora / 1100 + livro.fase)
  let balanco = 0.35 * Math.sin(agora / 2700 + livro.fase)
  /** Na leitura, o quanto o livro já abriu pro bispo ler. */
  let lendo = 0
  if (livro.volta !== null) {
    const u = (agora - livro.volta) / VOLTA_MS
    if (u >= 1) {
      livro.volta = null
      livro.proximaVolta = agora + sorteio(ENTRE_VOLTAS_MS)
      livro.proximaLeitura = Math.max(livro.proximaLeitura, agora + DESCANSO_MS)
    } else {
      // passa pela frente da peça (o ângulo diminui), um pouco mais longe e mais alto no meio, abrindo
      const arco = Math.sin(Math.PI * u)
      angulo -= Math.PI * 2 * suave(u)
      raio += 0.035 * arco
      altura += 0.05 * arco
      abertura += 1.0 * arco
      balanco *= 1 - arco
    }
  }
  if (livro.leitura !== null) {
    const t = agora - livro.leitura
    if (t >= LEITURA_MS) {
      livro.leitura = null
      for (const folha of livro.folhas) folha.visible = false
      livro.proximaLeitura = agora + sorteio(ENTRE_LEITURAS_MS)
      livro.proximaVolta = Math.max(livro.proximaVolta, agora + DESCANSO_MS)
    } else {
      // abre ali mesmo, as páginas um pouco pra cima, as folhas viram sozinhas e ele fecha
      const aberto = sobe(t, 0, 380) * (1 - sobe(t, LEITURA_MS - 420, LEITURA_MS))
      abertura += (2.15 - abertura) * aberto
      balanco *= 1 - aberto
      lendo = aberto
      virarFolhas(livro, t, 480, FOLHAS_DA_LEITURA, 270, 330, abertura)
    }
  }
  const posicao = new THREE.Vector3(Math.sin(angulo) * raio, altura, Math.cos(angulo) * raio)
  // o miolo virado pro bispo, sempre (o livro abre pra +X): a lombada fica pra fora
  let giro = angulo + Math.PI / 2 + balanco
  let inclina = 0.1
  /** Lendo, as páginas sobem um pouco, pra cabeça dele. */
  let ergue = 0.3 * lendo
  if (livro.feitico) {
    const t = agora - livro.feitico.inicio
    if (t >= FEITICO.fim) {
      livro.feitico = null
      for (const folha of livro.folhas) folha.visible = false
    } else {
      // na frente do bispo, aberto de todo, as páginas viradas pra vítima e um pouco pra cima
      const peso = sobe(t, 0, FEITICO.voa) * (1 - sobe(t, FEITICO.voltaDe, FEITICO.fim))
      const { rumo } = livro.feitico
      posicao.lerp(new THREE.Vector3(rumo.x * 0.3, 0.52, rumo.z * 0.3), peso)
      giro = entreAngulos(giro, Math.atan2(-rumo.z, rumo.x), peso)
      abertura += (2.5 - abertura) * peso
      inclina += 0.25 * peso
      ergue *= 1 - peso
      // as folhas soltas viram depressa, uma depois da outra, de trás pra frente
      virarFolhas(livro, t, FEITICO.folheiaDe, livro.folhas.length, 140, 260, abertura)
    }
  }
  abrir(livro, abertura)
  livro.grupo.position.copy(posicao)
  livro.grupo.rotation.set(inclina, giro, ergue + 0.06 * Math.sin(agora / 1700 + livro.fase), 'YXZ')
}

/** O tabuleiro, a cada quadro. */
export function moverLivros(pecas: Iterable<THREE.Object3D>, agora: number) {
  for (const peca of pecas) moverLivro(peca, agora)
}

/** Começa o feitiço do livro da peça, com a vítima no rumo `rumoNoMundo`. Falso se a peça não tem livro. */
export function comecarFeitico(peca: THREE.Object3D, rumoNoMundo: THREE.Vector3, agora: number): boolean {
  const livro = peca.userData.livro as Livro | undefined
  if (!livro) return false
  const giro = peca.getWorldQuaternion(new THREE.Quaternion()).invert()
  const rumo = rumoNoMundo.clone().applyQuaternion(giro).setY(0)
  if (rumo.lengthSq() < 1e-8) rumo.set(0, 0, 1)
  livro.feitico = { inicio: agora, rumo: rumo.normalize() }
  livro.volta = null
  livro.leitura = null
  return true
}

/** O meio das páginas abertas, no mundo: de onde sai o feitiço. */
export function meioDasPaginas(peca: THREE.Object3D): THREE.Vector3 | null {
  const livro = peca.userData.livro as Livro | undefined
  if (!livro) return null
  livro.grupo.updateWorldMatrix(true, false)
  return livro.grupo.localToWorld(new THREE.Vector3(LARGURA * 0.45, 0, 0))
}
