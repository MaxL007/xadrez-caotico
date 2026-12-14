import * as THREE from 'three'
import { pedirMao } from '../pecas/dedos'
import { matrizDaFoice } from '../pecas/equipamentos'
import { foiceSolta, MEIO_DO_FIO, PONTA } from '../pecas/foiceDoOssario'
import { materiaisDaPeca } from '../pecas/materiais'
import { girarOssoNoMundo, levarBracoAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { rastroDeBrilho, redemoinhoDeAr } from './efeitosDeAnime'
import { bordaDaVitima } from './lutaSemArma'

// O golpe da Foice do Ossário do bispo (pedido do usuário, 14/12). Perto da peça (um pouco além do alcance da lâmina), o
// bispo ergue a foice com as duas mãos acima da cabeça, a lâmina brilha, e ele a desce atravessada na frente do corpo,
// na altura da cintura da peça, armando o corpo pra direita. Gira uma volta inteira pra esquerda avançando, a ponta da
// lâmina na frente como quem ceifa, e na volta seguinte a lâmina passa pela cintura da peça: o corte. Segue um pouco no
// embalo, volta a ficar de frente pra ela e a foice volta pra mão esquerda.
//
// A peça gira inteira (o grupo, como no giro da Ceifadora) e avança enquanto gira: na primeira passagem a lâmina passa
// na frente da peça, sem tocar, e na segunda o bispo já chegou perto o bastante pra ela atravessar a cintura.
//
// A foice da mão (presa ao antebraço) some e uma solta faz o golpe; as mãos vão às pegadas do cabo pelo IK, como na
// marretada. A foice é posta no espaço da peça por poses: a do clipe (a de sempre), a erguida, a atravessada do giro, e
// de volta a do clipe.

/** Os instantes (ms desde o começo): erguer, o brilho, armar, o giro (com o corte no meio) e a volta. */
const ERGUE_ATE = 420
const BRILHO = 470
const ARMA_DE = 640
const ARMA_ATE = 900
const GIRO_ATE = 1620
const VOLTA_DE = 1820
const VOLTA_ATE = 2240
/** O corpo armado pra direita antes do giro, e o quanto passa do corte no embalo. */
const ARMADO = -0.8
const EMBALO = 0.65
/** O quanto o bispo anda pra frente durante o giro. */
const AVANCO = 0.25
/** As pegadas no cabo (do alto da foice), a esquerda perto do pé e a direita mais acima. */
const PEGADA_ESQ = 0.58
const PEGADA_DIR = 0.42
/** A altura da foice no giro: a da cintura da peça, dentro do que os braços alcançam. */
const ALTURA_DE = 0.36
const ALTURA_ATE = 0.5

const OSSOS = ['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand', 'Spine', 'Spine1']
const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

/** Uma pose da foice no espaço da peça: o alto (onde o cabo encontra a lâmina) e o giro. */
interface Pose {
  alto: THREE.Vector3
  giro: THREE.Quaternion
}

const daMatriz = (m: THREE.Matrix4): Pose => {
  const alto = new THREE.Vector3()
  const giro = new THREE.Quaternion()
  m.decompose(alto, giro, new THREE.Vector3())
  return { alto, giro }
}
const entre = (a: Pose, b: Pose, t: number): Pose => ({ alto: a.alto.clone().lerp(b.alto, t), giro: a.giro.clone().slerp(b.giro, t) })
const comRumos = (alto: THREE.Vector3, x: THREE.Vector3, z: THREE.Vector3): Pose => {
  const y = new THREE.Vector3().crossVectors(z, x).normalize()
  const zz = new THREE.Vector3().crossVectors(x, y)
  return { alto, giro: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x.clone().normalize(), y, zz)) }
}
const naFoice = (pose: Pose, p: THREE.Vector3) => p.clone().applyQuaternion(pose.giro).add(pose.alto)

/** Erguida acima da cabeça com as duas mãos, o cabo em pé e a lâmina pra frente. */
const ERGUIDA = comRumos(new THREE.Vector3(-0.04, 1.1, 0.12), new THREE.Vector3(0, -1, 0.08), new THREE.Vector3(0, 0.3, 1))

/** Atravessada na frente do corpo, na altura `y`: o pé do cabo na cintura esquerda, o alto à frente e à direita, e a
 * lâmina deitada, a ponta pra onde o giro vai (o bispo gira pra esquerda: na frente, as coisas vão pra +X). */
function atravessada(y: number): Pose {
  const esquerda = new THREE.Vector3(0.12, y, 0.08)
  const direita = new THREE.Vector3(-0.05, y + 0.02, 0.17)
  const praCima = direita.clone().sub(esquerda).normalize()
  const alto = esquerda.clone().addScaledVector(praCima, PEGADA_ESQ)
  // a lâmina: deitada, perpendicular ao cabo, pro lado em que o alto anda no giro
  const anda = new THREE.Vector3(alto.z, 0, -alto.x).normalize()
  const lamina = anda.clone().addScaledVector(praCima, -anda.dot(praCima)).normalize()
  return comRumos(alto, praCima.clone().negate(), lamina)
}

/** O ângulo, em volta do eixo de cima, do meio do fio na pose atravessada (0 é a frente da peça). */
const anguloDoFio = (() => {
  const meio = naFoice(atravessada(0.4), MEIO_DO_FIO)
  return Math.atan2(meio.x, meio.z)
})()
/** Do eixo do bispo ao meio do fio, no giro. */
const RAIO_DO_CORTE = (() => {
  const meio = naFoice(atravessada(0.4), MEIO_DO_FIO)
  return Math.hypot(meio.x, meio.z)
})()
/** O giro do corpo em que o fio passa pela frente na segunda volta. */
const GIRO_DO_CORTE = Math.PI * 2 - anguloDoFio

export interface AvisosDaFoice {
  /** Erguida, a lâmina brilha (`ponto`, no mundo). */
  aoErguer: (ponto: THREE.Vector3) => void
  /** Começa o giro. */
  aoGirar: () => void
  /** A lâmina passa pela cintura: o golpe que decide. `ponto` é onde cortou, na altura do corte. */
  aoCortar: (ponto: THREE.Vector3) => void
  /** A foice de volta na mão: o lance pode seguir. */
  aoTerminar: () => void
}

interface Golpe {
  peca: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.Color
  continua: () => boolean
  avisos: AvisosDaFoice
  inicio: number
  ossos: OssoSalvo[]
  solta: THREE.Group
  escondidas: THREE.Object3D[]
  antebraco: THREE.Object3D
  naMao: THREE.Matrix4
  base: THREE.Vector3
  rumo: number
  altura: number
  ergueu: boolean
  girou: boolean
  cortou: boolean
  terminou: boolean
  meiasVoltas: number
  ultimoRastro: THREE.Vector3 | null
}
const golpes = new Set<Golpe>()

/** Até onde o bispo vai antes do golpe, do centro da vítima: o raio do corte e o que ele avança girando (no cavalo,
 * comprido, mais longe). */
export function alcanceDaFoice(peca: THREE.Object3D, vitima: THREE.Object3D): number {
  return (RAIO_DO_CORTE + AVANCO) * peca.scale.x + Math.max(0, bordaDaVitima(vitima, peca) - 0.1) * vitima.scale.x
}

/** Começa o golpe, com o bispo já perto e virado pra vítima. Devolve false (e não faz nada) se ele não tem a foice. */
export function ceifarComAFoice(peca: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDaFoice): boolean {
  if (peca.userData.arma !== 'foice') return false
  const naMao = (peca.userData.armaNaMao as THREE.SkinnedMesh[] | undefined) ?? []
  const malha = naMao.find((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh)
  const antebraco = ossoRPG(peca, 'LeftForeArm')
  if (!malha || !antebraco) return false
  const indice = (malha.skeleton.bones as THREE.Object3D[]).indexOf(antebraco)
  if (indice < 0) return false
  const daPele = malha.skeleton.boneInverses[indice].clone().multiply(malha.bindMatrix)
  const solta = foiceSolta(materiaisDaPeca(peca.userData.cor === 'b' ? 'b' : 'w'))
  solta.matrixAutoUpdate = false
  solta.visible = false
  cena.add(solta)
  // a cintura da peça, na medida do bispo
  peca.updateWorldMatrix(true, true)
  vitima.updateWorldMatrix(true, true)
  const quadril = ossoRPG(vitima, 'Hips')?.getWorldPosition(new THREE.Vector3()).y ?? vitima.position.y + 0.4 * vitima.scale.y
  const altura = THREE.MathUtils.clamp((quadril + 0.02 * vitima.scale.y - peca.position.y) / peca.scale.y, ALTURA_DE, ALTURA_ATE)
  peca.userData.poseDeHabilidade = true
  golpes.add({
    peca,
    vitima,
    cena,
    cor: new THREE.Color(cor),
    continua,
    avisos,
    inicio: agoraDoJogo(),
    ossos: [],
    solta,
    escondidas: naMao.filter((m) => m.visible),
    antebraco,
    naMao: daPele.multiply(matrizDaFoice(1)),
    base: peca.position.clone(),
    rumo: Math.atan2(vitima.position.x - peca.position.x, vitima.position.z - peca.position.z),
    altura,
    ergueu: false,
    girou: false,
    cortou: false,
    terminou: false,
    meiasVoltas: 0,
    ultimoRastro: null,
  })
  return true
}

/** A solta sai e a da mão volta; o bispo fica onde chegou, virado pra peça. */
function encerrar(g: Golpe) {
  golpes.delete(g)
  g.solta.removeFromParent()
  for (const m of g.escondidas) m.visible = true
  g.peca.quaternion.setFromAxisAngle(CIMA, g.rumo)
  delete g.peca.userData.poseDeHabilidade
}

/** Antes dos clipes, a cada quadro: tira as poses. */
export function desfazerPosesDasFoices() {
  for (const g of golpes) restaurarOssos(g.ossos)
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarFoices(agora: number) {
  for (const g of [...golpes]) {
    if (!g.continua() || !g.peca.parent) {
      encerrar(g)
      continue
    }
    g.ossos = salvarOssos(g.peca, OSSOS)
    posar(g, agora - g.inicio)
    if (g.terminou) {
      encerrar(g)
      g.avisos.aoTerminar()
    }
  }
}

/** O giro do corpo no instante `t`: arma pra direita, gira uma volta e mais o que leva o fio até a peça, segue no embalo
 * e volta a ficar de frente pra ela. */
function giroEm(t: number): number {
  const fim = GIRO_DO_CORTE + EMBALO
  if (t < ARMA_ATE) return ARMADO * sobe(t, ARMA_DE, ARMA_ATE)
  if (t < GIRO_ATE) {
    // acelera de uma vez e freia no embalo: o corte cai perto do fim, na rapidez maior
    const u = fracao(t, ARMA_ATE, GIRO_ATE)
    const curva = u < 0.8 ? 0.85 * Math.pow(u / 0.8, 1.7) : 0.85 + 0.15 * (1 - Math.pow(1 - (u - 0.8) / 0.2, 2))
    return ARMADO + (fim - ARMADO) * curva
  }
  return fim + (Math.PI * 2 - fim) * sobe(t, VOLTA_DE, VOLTA_ATE)
}

function posar(g: Golpe, t: number) {
  const { peca } = g
  const s = peca.scale.x
  if (t >= VOLTA_ATE) g.terminou = true

  // o corpo: gira em volta do eixo de cima e avança no rumo da peça durante o giro
  const giro = giroEm(t)
  const avanco = AVANCO * sobe(t, ARMA_ATE, GIRO_ATE)
  peca.position.copy(g.base).add(new THREE.Vector3(Math.sin(g.rumo), 0, Math.cos(g.rumo)).multiplyScalar(avanco * s))
  peca.quaternion.setFromAxisAngle(CIMA, g.rumo + giro)
  peca.updateWorldMatrix(true, true)
  // o tronco: inclina pra trás erguendo, pra frente no giro
  const inclina = -0.12 * sobe(t, 0, ERGUE_ATE) * (1 - sobe(t, ARMA_DE, ARMA_ATE)) + 0.18 * sobe(t, ARMA_DE, ARMA_ATE) * (1 - sobe(t, VOLTA_DE, VOLTA_ATE))
  if (Math.abs(inclina) > 1e-4) {
    const eixo = LADO.clone().transformDirection(peca.matrixWorld)
    for (const nome of ['Spine', 'Spine1']) {
      const osso = ossoRPG(peca, nome)
      if (osso) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, inclina / 2))
    }
  }

  // a foice: a do clipe (no espaço da peça), erguida, atravessada, e de volta
  const doClipe = daMatriz(peca.matrixWorld.clone().invert().multiply(g.antebraco.matrixWorld).multiply(g.naMao))
  const cruzada = atravessada(g.altura)
  let pose: Pose
  if (t < ARMA_DE) pose = entre(doClipe, ERGUIDA, sobe(t, 0, ERGUE_ATE))
  else if (t < VOLTA_DE) pose = entre(ERGUIDA, cruzada, sobe(t, ARMA_DE, ARMA_ATE))
  else pose = entre(cruzada, doClipe, sobe(t, VOLTA_DE, VOLTA_ATE))
  const matriz = peca.matrixWorld.clone().multiply(new THREE.Matrix4().compose(pose.alto, pose.giro, new THREE.Vector3(1, 1, 1)))
  g.solta.matrix.copy(g.cena.matrixWorld.clone().invert().multiply(matriz))
  g.solta.matrixWorldNeedsUpdate = true
  if (!g.solta.visible) {
    g.solta.visible = true
    for (const m of g.escondidas) m.visible = false
  }

  // as mãos nas pegadas: as duas no golpe; no começo e no fim, só a esquerda (a da foice), e a direita solta
  const pesoDasDuas = sobe(t, 0, 260) * (1 - sobe(t, VOLTA_DE, VOLTA_ATE - 120))
  const pesoDaEsquerda = 1 - sobe(t, VOLTA_ATE - 160, VOLTA_ATE)
  const esq = new THREE.Vector3(PEGADA_ESQ, 0, 0).applyMatrix4(matriz)
  const dir = new THREE.Vector3(PEGADA_DIR, 0, 0).applyMatrix4(matriz)
  levarBracoAte(peca, 'Left', esq, Math.max(pesoDasDuas, pesoDaEsquerda * sobe(t, 0, 200)))
  if (pesoDasDuas > 0.01) levarBracoAte(peca, 'Right', dir, pesoDasDuas)
  pedirMao(peca, 'Left', 'segura')
  if (pesoDasDuas > 0.3) pedirMao(peca, 'Right', 'segura')

  // o brilho na lâmina erguida
  if (!g.ergueu && t >= BRILHO) {
    g.ergueu = true
    g.avisos.aoErguer(new THREE.Vector3().copy(PONTA).applyMatrix4(matriz))
  }
  if (!g.girou && t >= ARMA_ATE) {
    g.girou = true
    g.avisos.aoGirar()
  }
  // o vento a cada meia volta, na altura da lâmina, e o rastro da ponta e do fio
  if (t >= ARMA_ATE && t < GIRO_ATE) {
    const meias = Math.floor((giro - ARMADO) / Math.PI)
    if (meias > g.meiasVoltas) {
      g.meiasVoltas = meias
      const centro = peca.position.clone().setY(new THREE.Vector3(0, 0, 0).applyMatrix4(matriz).y)
      redemoinhoDeAr(g.cena, centro, RAIO_DO_CORTE * s, giro + g.rumo, 1, 0.85, g.cor, 380)
    }
    const ponta = PONTA.clone().applyMatrix4(matriz)
    if (!g.ultimoRastro || g.ultimoRastro.distanceTo(ponta) > 0.03 * s) {
      rastroDeBrilho(g.cena, ponta, g.cor, 0.06 * s, 200)
      rastroDeBrilho(g.cena, MEIO_DO_FIO.clone().applyMatrix4(matriz), g.cor, 0.045 * s, 160)
      g.ultimoRastro = ponta
    }
  }
  // o corte: o fio passando pela frente na segunda volta
  if (!g.cortou && giro >= GIRO_DO_CORTE) {
    g.cortou = true
    const fio = MEIO_DO_FIO.clone().applyMatrix4(matriz)
    g.avisos.aoCortar(new THREE.Vector3(g.vitima.position.x, fio.y, g.vitima.position.z))
  }
}
