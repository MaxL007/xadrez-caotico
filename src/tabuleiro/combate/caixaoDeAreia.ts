import * as THREE from 'three'
import { DESENHO_NA_MEMORIA } from '../casas'
import { girarOssoNoMundo, levarBracoAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { voltarAoDescanso } from '../animacoes/gestos'
import { novaSequenciaRPG } from '../pecas/modelosRPG'
import { corpoLargado, OSSOS_DO_CORPO_LARGADO } from '../sensacao/realismo'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { acaso, QUADRO_EM_DOIS } from './efeitosDeAnime'
import { naDensidade } from '../sensacao/densidade'
import { pedirMao } from '../pecas/dedos'

// O Caixão de Areia, habilidade do bispo (ideia e descrição do usuário, 29/11, com a do Gaara de Naruto como referência).
// Vale com ou sem a arma: o bispo não sai do lugar e usa a mão esquerda (a direita fica com a arma).
//
//  1. O bispo ergue a mão pra peça e a palma acende (o "tiin").
//  2. A areia se junta: os grãos saem do chão em volta, numa espiral, e vão formando um cristal de areia em volta da
//     vítima, de baixo pra cima; ela se encolhe com medo, os braços presos no corpo, tremendo. O vento da areia gira.
//  3. Formado, o cristal sobe um pouco do chão com a vítima dentro (não muito: "uma distância não tão longe do chão"),
//     com uma coluna de areia por baixo.
//  4. O "ma": parado no alto, tremendo, a mão do bispo estendida.
//  5. O bispo fecha a mão de uma vez: o cristal se compacta, esmagando a peça (o golpe que decide), e a areia estoura pra
//     fora.
//  6. O cristal se desfaz: a areia cai no tabuleiro e some, e o bispo segue pra casa.
//
// As poses vão por cima do clipe, como no Puxão: desfeitas antes dos clipes e refeitas depois. Os instantes andam no
// relógio do jogo: no congelamento do impacto, tudo fica parado.

/** Os instantes, em ms desde o começo. */
const BRILHO = 260
const JUNTA_DE = 340
/** O cristal inteiro formado em volta da vítima. */
const FORMA_ATE = 1700
const SOBE_ATE = 2250
/** O "ma" no alto, antes do aperto. */
const MA_ATE = 2550
/** A mão fecha e o cristal compacta: o esmagamento. */
const APERTA = 2650
const DESFAZ_DE = 3050
const DESFAZ_ATE = 3700
const FIM = 3850

/** Até onde o cristal sobe (no tamanho da vítima; no cristal maior que ela, o bastante pra ponta de baixo sair do chão). */
const ALTURA_DA_SUBIDA = 0.55
/** O cristal compactado: o quanto fica da largura e da altura. */
const COMPACTA = { largura: 0.58, altura: 0.82 }
const GRAOS = 150
const COR_DA_AREIA = 0xd8b26a

const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
const OSSOS_DO_BISPO = ['Spine', 'Spine1', 'LeftArm', 'LeftForeArm']

interface AvisosDoCaixao {
  /** A mão erguida: a palma acende (o brilho de anime). */
  aoBrilhar: (palma: THREE.Vector3) => void
  /** A areia começa a se juntar: o impulso de anime, no meio da vítima. */
  aoJuntar: (meio: THREE.Vector3) => void
  /** O ar da areia girando em volta da vítima (\`forca\` de 0 a 1). */
  aoRedemoinho: (centro: THREE.Vector3, raio: number, giro: number, forca: number) => void
  /** O cristal formado começa a subir. */
  aoSubir: () => void
  /** A mão começa a fechar. */
  aoApertar: (palma: THREE.Vector3) => void
  /** O cristal compactou: a peça esmagada (o golpe que decide). */
  aoEsmagar: (meio: THREE.Vector3) => void
  /** O cristal se desfaz e a areia cai: \`onde\` é o chão embaixo. */
  aoDesfazer: (onde: THREE.Vector3) => void
  /** Acabou: a vítima já sumiu. */
  aoTerminar: () => void
}

interface Grao {
  /** De onde sai, no chão (ângulo e distância em volta da vítima). */
  angulo: number
  raio: number
  /** Onde para, no cristal: a altura (de 0 a 1) e o ângulo. */
  altura: number
  anguloNoCristal: number
  /** Quando sai e quanto leva pra chegar. */
  sai: number
  leva: number
  /** No estouro: pra onde vai. */
  rumo: THREE.Vector3
}

interface Caixao {
  bispo: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  inicio: number
  ossos: OssoSalvo[]
  ossosDaVitima: OssoSalvo[]
  /** A vítima vira de frente pro bispo no começo (o medo, encolhida pra trás, é no corpo dela: de lado pro bispo, ela se
   * encolhia pro lado errado, 4/12). */
  giroDaVitima: { de: number; ate: number }
  /** Onde a vítima estava (os pés) e a altura dela. */
  base: THREE.Vector3
  alturaDaPeca: number
  /** O cristal: a altura dele (no desenho da logo, que pode passar da peça), o raio no lado estreito, o quanto estica em
   * cada lado (x: de lado pro bispo, z: no rumo dele), o meio dele no chão e o quanto balança no alto. */
  altura: number
  raio: number
  esticar: { x: number; z: number }
  centro: THREE.Vector3
  balanco: number
  /** De quem ataca pra vítima, no chão, e de lado (o x do cristal). */
  rumo: THREE.Vector3
  lado: THREE.Vector3
  cristal: THREE.Mesh
  /** Os fragmentos que flutuam em volta do cristal (como na logo), girando, e estouram junto no aperto. */
  fragmentos: { malha: THREE.Mesh; angulo: number; altura: number; distancia: number; giro: number; rumo: THREE.Vector3 }[]
  arestas: THREE.LineSegments
  /** O corte que faz o cristal crescer de baixo pra cima. */
  corte: THREE.Plane
  graos: THREE.InstancedMesh
  dadosDosGraos: Grao[]
  redemoinhos: number
  marcos: Set<string>
  esmagou: boolean
  continua: () => boolean
  avisos: AvisosDoCaixao
}

const caixoes = new Set<Caixao>()

const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

let texturaDaAreia: THREE.CanvasTexture | null = null
/** A areia: grãos claros e escuros espalhados, sorteados uma vez só. */
function areia(): THREE.CanvasTexture {
  if (texturaDaAreia) return texturaDaAreia
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const c = canvas.getContext('2d', DESENHO_NA_MEMORIA)!
  c.fillStyle = '#d4ad66'
  c.fillRect(0, 0, 64, 64)
  for (let i = 0; i < 700; i++) {
    const claro = Math.random()
    c.fillStyle = claro > 0.5 ? `rgba(245,220,160,${0.3 + 0.4 * Math.random()})` : `rgba(140,98,45,${0.25 + 0.35 * Math.random()})`
    c.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1 + Math.floor(claro * 1.6), 1)
  }
  texturaDaAreia = new THREE.CanvasTexture(canvas)
  texturaDaAreia.colorSpace = THREE.SRGBColorSpace
  texturaDaAreia.wrapS = texturaDaAreia.wrapT = THREE.RepeatWrapping
  texturaDaAreia.repeat.set(3, 3)
  return texturaDaAreia
}

/** O perfil do cristal, como o da logo (o desenho do usuário), de baixo pra cima: [altura, raio], nas medidas dele. Um
 * losango alto, a ponta de cima mais longa que a de baixo e mais largo perto de 40% da altura (a ponta de baixo desce
 * abaixo dos pés: no chão ela fica escondida no tabuleiro, e no alto aparece, sem a base da peça escapar por ela), com um
 * anel de quebra no meio. */
const PERFIL: [number, number][] = [
  [-0.32, 0.001],
  [0.04, 0.74],
  [0.42, 1.0],
  [0.6, 0.86],
  [0.74, 0.92],
  [1.12, 0.48],
  [1.52, 0.001],
]
const LADOS_DO_CRISTAL = 7
/** As facetas quebradas: cada coluna de vértices (um ângulo da volta) com o raio dela (de 0,9 a 1,1: uma faceta mais funda
 * que isso deixaria a peça escapar por ela). */
const LARGURAS = [1, 0.92, 1.06, 0.95, 1.1, 0.9, 1]
/** O cristal balança um pouco no alto (em radianos; o comprido balança menos, pra ponta dele não varrer pro lado). */
const BALANCO = 0.15
/** As proporções da logo (bug visto pelo usuário, 5/12: com o cavalo de lança, o cristal saía largo e baixo, achatado). O
 * raio nunca passa disso da altura: quando a peça pede mais, o cristal cresce pra cima também. */
const PROPORCAO = { minima: 0.39, media: 0.42, comprida: 0.56 }
/** Até onde o cristal pode esticar, oval, no rumo da parte comprida da peça (a lança do cavalo, a espada do peão). */
const ESTICADAS = [1, 1.12, 1.25, 1.38, 1.5]
/** A folga: os braços que se abrem de medo, o tronco que vai pra trás e as facetas desencontradas na altura. */
const FOLGA = 1.18

/** O cristal quebrado em facetas de tamanhos diferentes, \`raio\` no lado estreito e esticado em \`esticar\` (x: de lado pro
 * bispo, z: no rumo dele). A vítima cabe dentro com folga. */
function geometriaDoCristal(altura: number, raio: number, esticar: { x: number; z: number }): THREE.BufferGeometry {
  const perfil = PERFIL.map(([h, r]) => new THREE.Vector2(r * raio, h * altura))
  const geo = new THREE.LatheGeometry(perfil, LADOS_DO_CRISTAL)
  // as facetas: cada coluna com o raio dela, e as alturas um pouco desencontradas
  const pos = geo.attributes.position
  for (let v = 0; v < pos.count; v++) {
    const coluna = Math.floor(v / perfil.length)
    const linha = v % perfil.length
    const largura = LARGURAS[coluna % LADOS_DO_CRISTAL]
    pos.setX(v, pos.getX(v) * largura * esticar.x)
    pos.setZ(v, pos.getZ(v) * largura * esticar.z)
    if (linha > 0 && linha < perfil.length - 1) pos.setY(v, pos.getY(v) + (((coluna * 37 + linha * 11) % 7) - 3) * 0.012 * altura)
  }
  geo.computeVertexNormals()
  return geo
}

/** O raio do perfil na altura \`h\` (de -0,32 a 1,52 da altura do cristal). */
function perfilEm(h: number): number {
  for (let i = 1; i < PERFIL.length; i++) {
    const [h0, r0] = PERFIL[i - 1]
    const [h1, r1] = PERFIL[i]
    if (h <= h1) return h < h0 ? 0 : r0 + ((r1 - r0) * (h - h0)) / (h1 - h0)
  }
  return 0
}

/** Até onde vai a casca do cristal no ângulo \`angulo\` (as facetas são retas entre uma coluna e a outra: no meio delas, a
 * casca fica mais perto do centro que nas quinas). */
function cascaEm(angulo: number): number {
  const passo = (Math.PI * 2) / LADOS_DO_CRISTAL
  const a = ((angulo % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
  const i = Math.min(LADOS_DO_CRISTAL - 1, Math.floor(a / passo))
  const ra = LARGURAS[i]
  const rb = LARGURAS[(i + 1) % LADOS_DO_CRISTAL]
  // as quinas: na LatheGeometry, x = r·sen e z = r·cos
  const ax = ra * Math.sin(i * passo)
  const az = ra * Math.cos(i * passo)
  const ex = rb * Math.sin((i + 1) * passo) - ax
  const ez = rb * Math.cos((i + 1) * passo) - az
  return (ax * ez - az * ex) / (Math.sin(a) * ez - Math.cos(a) * ex)
}

interface MedidaDoCristal {
  /** A altura da peça e a do cristal (no tamanho da logo, que pode passar da peça). */
  alturaDaPeca: number
  altura: number
  /** O raio no lado estreito, e o quanto estica em cada lado (x: de lado pro bispo, z: no rumo dele). */
  raio: number
  esticar: { x: number; z: number }
  /** Onde fica o meio do cristal: no meio da pegada da peça, que nem sempre é onde ela pisa (a lança passa da frente). */
  centro: THREE.Vector3
  balanco: number
}

/**
 * O tamanho do cristal pra peça inteira caber dentro (bug visto pelo usuário, 29/11: partes da peça ficavam pra fora), sem
 * perder o desenho da logo (5/12: o cavalo de lança deixava o cristal achatado). Mede a peça de verdade, vértice por vértice
 * (com a pose do esqueleto), já virada de frente pro bispo, como ela fica dentro do cristal. O cristal fica no meio da
 * pegada da peça, pode esticar oval pro lado comprido dela, e cada ponto tem que caber na casca na altura dele. Se o raio
 * passa da proporção da logo, o cristal cresce pra cima.
 */
function tamanhoDoCristal(vitima: THREE.Object3D, base: THREE.Vector3, rumo: THREE.Vector3, giro: number): MedidaDoCristal {
  // updateMatrixWorld, e não updateWorldMatrix: só ele refaz a matriz de volta das malhas com esqueleto (bindMatrixInverse),
  // e a peça pode ter acabado de virar (voltarAoDescanso, no meio de um gesto): com a matriz velha, ela saía medida virada
  vitima.parent?.updateWorldMatrix(true, false)
  vitima.updateMatrixWorld(true)
  const lado = new THREE.Vector3(rumo.z, 0, -rumo.x)
  const cos = Math.cos(giro)
  const sen = Math.sin(giro)
  const ponto = new THREE.Vector3()
  // cada ponto: de lado (s) e no rumo (f), já com a peça virada pro bispo, e a altura dele
  const pontos: { s: number; f: number; y: number }[] = []
  let topo = 0.5
  vitima.traverse((o) => {
    const malha = o as THREE.Mesh
    if (!malha.isMesh || !malha.visible || !malha.geometry?.attributes.position) return
    const posicoes = malha.geometry.attributes.position
    const esqueleto = (malha as THREE.SkinnedMesh).isSkinnedMesh ? (malha as THREE.SkinnedMesh) : null
    // um de cada poucos vértices basta pra medir, e não pesa no celular
    const passo = Math.max(1, Math.floor(posicoes.count / 900))
    for (let i = 0; i < posicoes.count; i += passo) {
      if (esqueleto) esqueleto.getVertexPosition(i, ponto)
      else ponto.fromBufferAttribute(posicoes, i)
      malha.localToWorld(ponto).sub(base)
      const x = ponto.x * cos + ponto.z * sen
      const z = -ponto.x * sen + ponto.z * cos
      pontos.push({ s: x * lado.x + z * lado.z, f: x * rumo.x + z * rumo.z, y: ponto.y })
      topo = Math.max(topo, ponto.y)
    }
  })
  const alturaDaPeca = topo
  // o meio da pegada, no rumo do bispo (a lança do cavalo passa da frente). De lado, não: a arma troca de lado no meio do
  // caminho (o peão mede com a espada na mão direita e ela volta pra bainha, na esquerda), então cada ponto conta pros
  // dois lados.
  let f0 = 0
  let f1 = 0
  for (const p of pontos) {
    f0 = Math.min(f0, p.f)
    f1 = Math.max(f1, p.f)
  }
  const meioF = (f0 + f1) / 2
  for (const p of pontos) {
    p.s = Math.abs(p.s)
    p.f -= meioF
  }
  const centro = base.clone().addScaledVector(rumo, meioF)

  // o raio que cobre todos os pontos, com o cristal desta altura e esticado assim
  const precisa = (altura: number, esticar: { x: number; z: number }, balanco: number) => {
    let raio = 0
    for (const p of pontos) {
      const x = p.s / esticar.x
      const z = p.f / esticar.z
      const longe = Math.hypot(x, z)
      if (longe < 1e-4) continue
      const angulo = Math.atan2(x, z)
      const casca = Math.min(cascaEm(angulo - balanco), cascaEm(angulo), cascaEm(angulo + balanco), cascaEm(-angulo - balanco), cascaEm(-angulo), cascaEm(-angulo + balanco))
      raio = Math.max(raio, (FOLGA * longe) / (Math.max(0.3, perfilEm(p.y / altura)) * casca))
    }
    return raio
  }
  let melhor: MedidaDoCristal | null = null
  for (const comprido of ['f', 's'] as const) {
    for (const k of ESTICADAS) {
      if (k === 1 && comprido === 's') continue
      const esticar = comprido === 'f' ? { x: 1, z: k } : { x: k, z: 1 }
      const balanco = BALANCO / (k * k)
      let altura = alturaDaPeca
      let raio = precisa(altura, esticar, balanco)
      // o raio pede altura (a proporção da logo) e a altura muda o raio (a peça fica mais embaixo, onde o cristal é largo)
      for (let volta = 0; volta < 4; volta++) {
        altura = Math.max(alturaDaPeca, (raio * Math.sqrt(k)) / PROPORCAO.media, (raio * k) / PROPORCAO.comprida)
        raio = precisa(altura, esticar, balanco)
      }
      // e nunca fino demais: a peça estreita fica no cristal da logo (a média dos dois lados do oval)
      raio = Math.max(raio, (PROPORCAO.minima * altura) / Math.sqrt(k))
      // o menor cristal; empatando, o mais redondo
      if (!melhor || altura < melhor.altura - 1e-3 || (Math.abs(altura - melhor.altura) <= 1e-3 && raio * raio * k < melhor.raio * melhor.raio * Math.max(melhor.esticar.x, melhor.esticar.z) - 1e-6)) {
        melhor = { alturaDaPeca, altura, raio, esticar, centro, balanco }
      }
    }
  }
  return melhor!
}

/** Um fragmento de cristal, como os que voam em volta na logo: um losango estreito, achatado. */
function geometriaDoFragmento(tamanho: number): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(tamanho)
  geo.scale(0.55, 1.5, 0.4)
  return geo
}

export function caixaoDeAreia(bispo: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDoCaixao) {
  voltarAoDescanso(vitima)
  novaSequenciaRPG(vitima)
  const base = vitima.position.clone()
  const rumo = new THREE.Vector3(vitima.position.x - bispo.position.x, 0, vitima.position.z - bispo.position.z).normalize()
  const lado = new THREE.Vector3(rumo.z, 0, -rumo.x)
  const giroDe = vitima.rotation.y
  const praOBispo = Math.atan2(-rumo.x, -rumo.z)
  const giroAte = giroDe + Math.atan2(Math.sin(praOBispo - giroDe), Math.cos(praOBispo - giroDe))
  const { alturaDaPeca, altura, raio, esticar, centro, balanco } = tamanhoDoCristal(vitima, base, rumo, giroAte - giroDe)

  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), base.y)
  const cristal = new THREE.Mesh(
    geometriaDoCristal(altura, raio, esticar),
    new THREE.MeshStandardMaterial({ map: areia(), color: COR_DA_AREIA, roughness: 0.95, metalness: 0, flatShading: true, side: THREE.DoubleSide, clippingPlanes: [corte], transparent: true }),
  )
  cristal.position.copy(centro)
  cristal.rotation.y = Math.atan2(rumo.x, rumo.z)
  cristal.castShadow = true
  const arestas = new THREE.LineSegments(
    new THREE.EdgesGeometry(cristal.geometry, 15),
    new THREE.LineBasicMaterial({ color: new THREE.Color(cor).lerp(new THREE.Color(0xfff2c8), 0.5), transparent: true, opacity: 0.75, clippingPlanes: [corte] }),
  )
  cristal.add(arestas)
  cena.add(cristal)
  // os fragmentos em volta: dez losangos de areia, em alturas e distâncias diferentes, cada um girando do seu jeito
  const materialDosFragmentos = new THREE.MeshStandardMaterial({ map: areia(), color: COR_DA_AREIA, roughness: 0.9, flatShading: true, transparent: true, opacity: 0 })
  // em volta inteira, quantos forem (na qualidade leve, menos)
  const quantosFragmentos = naDensidade(10, 6)
  const fragmentos = Array.from({ length: quantosFragmentos }, (_, k) => {
    const malha = new THREE.Mesh(geometriaDoFragmento(0.085 * altura * (0.7 + (k % 3) * 0.35)), materialDosFragmentos)
    cena.add(malha)
    return {
      malha,
      angulo: (k / quantosFragmentos) * Math.PI * 2 + (k % 2) * 0.3,
      altura: 0.15 + ((k * 7) % 10) / 10 * 1.1,
      distancia: raio * (1.7 + ((k * 3) % 5) * 0.22),
      giro: (k % 2 ? 1 : -1) * (0.8 + (k % 4) * 0.4),
      rumo: new THREE.Vector3().randomDirection().setY(Math.random() * 0.6 + 0.2).normalize(),
    }
  })

  // os grãos: saem do chão em volta, em espiral, e param na casca do cristal (de baixo pra cima, conforme ele cresce)
  const quantosGraos = naDensidade(GRAOS, 60)
  const graos = new THREE.InstancedMesh(
    new THREE.TetrahedronGeometry(0.018 * vitima.scale.x * 2.2),
    new THREE.MeshStandardMaterial({ color: COR_DA_AREIA, roughness: 1, flatShading: true }),
    quantosGraos,
  )
  graos.frustumCulled = false
  const dadosDosGraos: Grao[] = []
  for (let i = 0; i < quantosGraos; i++) {
    const alturaNoCristal = (i + 0.5) / quantosGraos
    dadosDosGraos.push({
      angulo: Math.random() * Math.PI * 2,
      raio: raio * (2.6 + Math.random() * 2.2),
      altura: alturaNoCristal,
      anguloNoCristal: Math.random() * Math.PI * 2,
      // os de baixo saem antes: o cristal cresce de baixo pra cima
      sai: JUNTA_DE + alturaNoCristal * (FORMA_ATE - JUNTA_DE - 520) + Math.random() * 120,
      leva: 420 + Math.random() * 260,
      rumo: new THREE.Vector3().randomDirection().setY(Math.random() * 0.8 + 0.2).normalize(),
    })
  }
  cena.add(graos)

  bispo.userData.poseDeHabilidade = true
  vitima.userData.poseDeHabilidade = true
  caixoes.add({
    bispo,
    vitima,
    cena,
    inicio: agoraDoJogo(),
    ossos: [],
    ossosDaVitima: [],
    giroDaVitima: { de: giroDe, ate: giroAte },
    base,
    alturaDaPeca,
    altura,
    raio,
    esticar,
    centro,
    balanco,
    rumo,
    lado,
    cristal,
    fragmentos,
    arestas,
    corte,
    graos,
    dadosDosGraos,
    redemoinhos: 0,
    marcos: new Set(),
    esmagou: false,
    continua,
    avisos,
  })
}

/** Uma vez só, no primeiro quadro depois de \`quando\`. */
function primeiraVez(c: Caixao, marco: string, t: number, quando: number): boolean {
  if (t < quando || c.marcos.has(marco)) return false
  c.marcos.add(marco)
  return true
}

/** Um ponto na volta do cristal (oval: `rx` de lado pro bispo, `rz` no rumo dele), em volta de `meio` (no chão, o meio do
 * cristal), na altura `y`. */
function naVolta(c: Caixao, angulo: number, rx: number, rz: number, y: number, alvo: THREE.Vector3, meio: THREE.Vector3 = c.centro) {
  const x = Math.cos(angulo) * rx
  const z = Math.sin(angulo) * rz
  return alvo.set(meio.x + c.lado.x * x + c.rumo.x * z, y, meio.z + c.lado.z * x + c.rumo.z * z)
}

/** Quanto o cristal subiu do chão agora (em casas). */
const subida = (c: Caixao, t: number) => ALTURA_DA_SUBIDA * Math.max(c.alturaDaPeca, 0.75 * c.altura) * sobe(t, FORMA_ATE, SOBE_ATE) * (t < DESFAZ_DE ? 1 : 1 - sobe(t, DESFAZ_DE, DESFAZ_ATE))

/** A palma esquerda do bispo, estendida pra vítima (ou fechada, perto do peito, depois do aperto). */
function ondeFicaAMao(c: Caixao, t: number): THREE.Vector3 {
  const { bispo } = c
  const estendida = bispo.position.clone().addScaledVector(c.rumo, 0.34 * bispo.scale.x).add(new THREE.Vector3(0, 0.62 * bispo.scale.y, 0))
  const fechada = bispo.position.clone().addScaledVector(c.rumo, 0.14 * bispo.scale.x).add(new THREE.Vector3(0, 0.5 * bispo.scale.y, 0))
  const lado = new THREE.Vector3().crossVectors(CIMA, c.rumo).multiplyScalar(0.08 * bispo.scale.x)
  estendida.add(lado)
  fechada.add(lado)
  // fechar a mão é de uma vez (o tranco do aperto), e ela fica fechada
  const fecha = t < MA_ATE ? 0 : 1 - (1 - fracao(t, MA_ATE, APERTA)) ** 3
  return estendida.lerp(fechada, fecha)
}

function posarBispo(c: Caixao, t: number, agora: number) {
  const { bispo } = c
  const ergue = sobe(t, 0, BRILHO)
  const solta = 1 - sobe(t, DESFAZ_DE, FIM)
  const peso = ergue * solta
  if (peso <= 0.001) return
  const mao = ondeFicaAMao(c, t)
  // no "ma", a mão estendida treme, de desenho em desenho, segurando o peso da areia
  if (t >= SOBE_ATE && t < APERTA) {
    const desenho = Math.floor(agora / QUADRO_EM_DOIS)
    mao.add(new THREE.Vector3(acaso(desenho) - 0.5, acaso(desenho + 5) - 0.5, acaso(desenho + 11) - 0.5).multiplyScalar(0.012 * bispo.scale.x))
  }
  levarBracoAte(bispo, 'Left', mao, peso)
  // a palma aberta pra peça; no "ma", os dedos já curvados, segurando a areia; no aperto, o punho fecha de uma vez
  if (peso > 0.05) pedirMao(bispo, 'Left', t < SOBE_ATE ? 'espalmada' : t < MA_ATE ? 'garra' : t < DESFAZ_DE ? 'punho' : 'aberta')
  // o tronco vai um pouco pra frente com a mão, e no aperto puxa pra trás, com força
  const inclina = 0.12 * sobe(t, 0, BRILHO) - 0.22 * (t < MA_ATE ? 0 : 1 - (1 - fracao(t, MA_ATE, APERTA)) ** 3) * (1 - sobe(t, APERTA + 150, DESFAZ_DE))
  const eixo = LADO.clone().transformDirection(bispo.matrixWorld)
  for (const nome of ['Spine', 'Spine1']) {
    const osso = ossoRPG(bispo, nome)
    if (osso) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, (inclina * peso) / 2))
  }
}

function posarVitima(c: Caixao, t: number, agora: number) {
  const { vitima } = c
  if (!vitima.visible) return
  // dentro do cristal: sobe com ele, encolhida e tremendo, os braços presos no corpo
  vitima.position.copy(c.base).add(new THREE.Vector3(0, subida(c, t), 0))
  vitima.rotation.y = c.giroDaVitima.de + (c.giroDaVitima.ate - c.giroDaVitima.de) * sobe(t, 0, JUNTA_DE)
  vitima.updateWorldMatrix(true, true)
  const medo = sobe(t, JUNTA_DE, JUNTA_DE + 500)
  const presa = sobe(t, JUNTA_DE + 400, FORMA_ATE)
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const treme = (acaso(desenho) - 0.5) * 0.08 * medo
  corpoLargado(vitima, { pratras: 0.08 * presa, abertura: 0.18 * medo * (1 - presa), arco: 0.1 * medo }, agora)
  const tronco = ossoRPG(vitima, 'Spine')
  const eixo = LADO.clone().transformDirection(vitima.matrixWorld)
  if (tronco) girarOssoNoMundo(tronco, new THREE.Quaternion().setFromAxisAngle(eixo, -0.18 * medo + treme))
  // encolhida, os punhos fechados de medo
  if (medo > 0.3) pedirMao(vitima, 'ambas', 'punho')
}

function moverFragmentos(c: Caixao, t: number) {
  const aparece = sobe(t, FORMA_ATE - 500, FORMA_ATE)
  const some = sobe(t, DESFAZ_DE, DESFAZ_ATE)
  const material = c.fragmentos[0]?.malha.material as THREE.MeshStandardMaterial | undefined
  if (material) material.opacity = aparece * (1 - some)
  for (const f of c.fragmentos) {
    f.malha.visible = aparece > 0.01 && some < 0.99
    if (t < APERTA) {
      // em volta do cristal, subindo com ele e girando devagar
      const angulo = f.angulo + t / 900
      naVolta(c, angulo, f.distancia * c.esticar.x, f.distancia * c.esticar.z, c.cristal.position.y + f.altura * c.altura, f.malha.position, c.cristal.position)
    } else {
      // o estouro: voam pra fora com o resto da areia e caem
      const s = Math.min((t - APERTA) / 1000, 0.6)
      f.malha.position.addScaledVector(f.rumo, 0.035 * c.altura * (1 - s))
      f.malha.position.y = Math.max(c.base.y + 0.02, f.malha.position.y - 0.05 * s * c.altura)
    }
    f.malha.rotation.set(0.3, f.angulo + (t / 1000) * f.giro * 3, 0.2 * f.giro)
  }
}

function moverCristal(c: Caixao, t: number, agora: number) {
  const { cristal } = c
  const alto = subida(c, t)
  cristal.position.copy(c.centro).add(new THREE.Vector3(0, alto, 0))
  // cresce de baixo pra cima: o corte sobe do pé até a ponta do cristal
  const cresce = sobe(t, JUNTA_DE + 150, FORMA_ATE)
  c.corte.constant = cristal.position.y - 0.08 * c.altura + 1.62 * c.altura * cresce
  // o aperto: compacta de uma vez e fica tremendo; desfazendo, desce e some
  const aperta = t < MA_ATE ? 0 : 1 - (1 - fracao(t, MA_ATE, APERTA)) ** 4
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const tremor = t >= SOBE_ATE && t < DESFAZ_DE ? (acaso(desenho + 2) - 0.5) * (t < APERTA ? 0.015 : 0.03) : 0
  cristal.scale.set(1 + (COMPACTA.largura - 1) * aperta + tremor, 1 + (COMPACTA.altura - 1) * aperta, 1 + (COMPACTA.largura - 1) * aperta - tremor)
  cristal.rotation.y = Math.atan2(c.rumo.x, c.rumo.z) + c.balanco * Math.sin(agora / 700) * sobe(t, FORMA_ATE, SOBE_ATE)
  const some = sobe(t, DESFAZ_DE, DESFAZ_ATE)
  const material = cristal.material as THREE.MeshStandardMaterial
  material.opacity = 1 - some
  ;(c.arestas.material as THREE.LineBasicMaterial).opacity = 0.75 * (1 - some) * (1 - 0.6 * aperta)
  cristal.visible = some < 0.999
}

const giro = new THREE.Matrix4()
const ponto = new THREE.Vector3()
const escala = new THREE.Vector3()
const rotacao = new THREE.Quaternion()

function moverGraos(c: Caixao, t: number) {
  const centro = c.cristal.position
  for (let i = 0; i < c.dadosDosGraos.length; i++) {
    const g = c.dadosDosGraos[i]
    let visivel = true
    if (t < APERTA) {
      if (t < g.sai) visivel = false
      else if (t < g.sai + g.leva) {
        // a espiral: do chão em volta até a casca do cristal, dando uma volta e meia e subindo
        const u = suave((t - g.sai) / g.leva)
        const angulo = g.angulo + (g.anguloNoCristal - g.angulo + Math.PI * 3) * u
        const rx = g.raio + (c.raio * c.esticar.x - g.raio) * u
        const rz = g.raio + (c.raio * c.esticar.z - g.raio) * u
        naVolta(c, angulo, rx, rz, c.base.y + 0.03 + g.altura * 1.1 * c.altura * u + 0.25 * c.altura * Math.sin(Math.PI * u), ponto)
      } else if (t >= FORMA_ATE && i % 3 === 0) {
        // a coluna de areia por baixo do cristal subindo: um terço dos grãos fica correndo do chão até ele
        const u = ((t - FORMA_ATE) / 520 + i * 0.137) % 1
        const angulo = g.angulo + u * Math.PI * 2
        const r = c.raio * 0.55 * (1 - 0.4 * u)
        naVolta(c, angulo, r, r, c.base.y + 0.02 + (centro.y - c.base.y) * u, ponto)
      } else visivel = false
    } else {
      // o estouro do aperto: a areia voa pra fora e cai no tabuleiro, onde fica até o cristal sumir
      const s = (t - APERTA) / 1000
      const voa = Math.min(s, 0.45)
      const alturaDoGrao = centro.y + g.altura * c.alturaDaPeca * 0.8
      ponto.set(centro.x + g.rumo.x * voa * 2.2 * c.altura, Math.max(c.base.y + 0.01, alturaDoGrao + g.rumo.y * voa * 1.8 * c.altura - 4.9 * voa * voa), centro.z + g.rumo.z * voa * 2.2 * c.altura)
      visivel = t < DESFAZ_ATE
    }
    escala.setScalar(visivel ? 1 : 0)
    rotacao.setFromAxisAngle(CIMA, g.angulo + t / 120)
    giro.compose(ponto, rotacao, escala)
    c.graos.setMatrixAt(i, giro)
  }
  c.graos.instanceMatrix.needsUpdate = true
}

function avisar(c: Caixao, t: number) {
  const meio = () => c.cristal.position.clone().add(new THREE.Vector3(0, 0.5 * c.alturaDaPeca, 0))
  if (primeiraVez(c, 'brilho', t, BRILHO * 0.7)) c.avisos.aoBrilhar(ondeFicaAMao(c, t))
  if (primeiraVez(c, 'junta', t, JUNTA_DE)) c.avisos.aoJuntar(meio())
  // o vento da areia girando em volta, de baixo pra cima, cada vez mais forte enquanto o cristal se forma
  if (t >= JUNTA_DE && t < FORMA_ATE) {
    const quantos = Math.floor((t - JUNTA_DE) / 170)
    if (quantos >= c.redemoinhos) {
      c.redemoinhos = quantos + 1
      const u = fracao(t, JUNTA_DE, FORMA_ATE)
      c.avisos.aoRedemoinho(c.centro.clone().add(new THREE.Vector3(0, (0.1 + 0.9 * u) * c.alturaDaPeca, 0)), c.raio * Math.max(c.esticar.x, c.esticar.z) * (1.6 - 0.5 * u), quantos * 1.3, 0.35 + 0.6 * u)
    }
  }
  if (primeiraVez(c, 'sobe', t, FORMA_ATE)) c.avisos.aoSubir()
  if (primeiraVez(c, 'aperta', t, MA_ATE)) c.avisos.aoApertar(ondeFicaAMao(c, t))
  if (primeiraVez(c, 'esmaga', t, APERTA)) {
    c.esmagou = true
    // a peça fica esmagada dentro da areia compactada: some no aperto
    c.vitima.visible = false
    c.avisos.aoEsmagar(meio())
  }
  if (primeiraVez(c, 'desfaz', t, DESFAZ_DE)) c.avisos.aoDesfazer(c.centro.clone())
}

function encerrar(c: Caixao) {
  caixoes.delete(c)
  delete c.bispo.userData.poseDeHabilidade
  delete c.vitima.userData.poseDeHabilidade
  c.cristal.removeFromParent()
  for (const f of c.fragmentos) {
    f.malha.removeFromParent()
    f.malha.geometry.dispose()
  }
  ;(c.fragmentos[0]?.malha.material as THREE.Material | undefined)?.dispose()
  c.cristal.geometry.dispose()
  ;(c.cristal.material as THREE.Material).dispose()
  c.arestas.geometry.dispose()
  ;(c.arestas.material as THREE.Material).dispose()
  c.graos.removeFromParent()
  c.graos.geometry.dispose()
  ;(c.graos.material as THREE.Material).dispose()
  c.graos.dispose()
}

/** A peça no meio de um Caixão de Areia: nessa hora não começa um gesto. */
export function estaNoCaixao(peca: THREE.Object3D): boolean {
  for (const c of caixoes) if (c.bispo === peca || c.vitima === peca) return true
  return false
}

/** Antes dos clipes, a cada quadro: desfaz a pose do quadro anterior. */
export function desfazerPosesDosCaixoes() {
  for (const c of caixoes) {
    restaurarOssos(c.ossosDaVitima)
    restaurarOssos(c.ossos)
  }
}

/** Depois dos clipes, a cada quadro: a pose do caixão é a última a mexer nos ossos. */
export function atualizarCaixoes(agora: number) {
  for (const c of [...caixoes]) {
    if (!c.continua() || !c.bispo.parent) {
      encerrar(c)
      continue
    }
    const t = agora - c.inicio
    if (t >= FIM) {
      encerrar(c)
      c.avisos.aoTerminar()
      continue
    }
    c.ossos = salvarOssos(c.bispo, OSSOS_DO_BISPO)
    c.ossosDaVitima = c.vitima.visible ? salvarOssos(c.vitima, OSSOS_DO_CORPO_LARGADO) : []
    // no aperto o cristal encolhe de uma vez: a peça já some no começo dele, pra nada dela escapar pela areia apertando
    if (t >= MA_ATE + 30) c.vitima.visible = false
    c.bispo.updateWorldMatrix(true, true)
    posarBispo(c, t, agora)
    moverCristal(c, t, agora)
    if (!c.esmagou) {
      c.vitima.updateWorldMatrix(true, true)
      posarVitima(c, t, agora)
    }
    moverGraos(c, t)
    moverFragmentos(c, t)
    avisar(c, t)
  }
}
