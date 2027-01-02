import * as THREE from 'three'
import { dobraDoCotovelo, girarOssoNoMundo, levarBracoAte, levarPernaAte, ossoRPG, type OssoSalvo, restaurarOssos, salvarOssos } from '../pecas/ossos'
import { tocarSom } from '../../som/sons'
import { prepararParaSumir } from '../animacoes/queda'
import { animarParticulas, geoOndaPoder, type Particula, texturaBrilho } from './poderes'
import { materiaisDaPeca } from '../pecas/materiais'
import { imobilizar, mostrarEspadaRPG, novaSequenciaRPG } from '../pecas/modelosRPG'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { naDensidade } from '../sensacao/densidade'
import { ARMAS_DA_TORRE, COMPRIMENTO_CABO_MARRETA, matrizNasCostasDaTorre, pedacosDaArmaDaTorre } from '../pecas/armasDaTorre'
import type { ArmaDaTorreNasCostas } from '../pecas/equipamentos'
import { maoNoCabo, pedirMao } from '../pecas/dedos'

export { ARMAS_DA_TORRE }

// As armas da torre feitas em código: marreta, machado e maça, com a pose do corpo seguindo o cabo, a peça presa na maça e os efeitos da pancada.

// ---------------------------------------------------------------------------
// A torre carrega a arma nas costas (pedido do usuário, 6/12; a montagem e o lugar dela ficam em pecas/armasDaTorre.ts).
// Na captura ela vai até a vítima, leva a mão direita às costas, saca a arma por cima do ombro até acima da cabeça e
// desce com tudo: o tabuleiro treme, a madeira racha, sobe poeira e a vítima fica achatada. Depois a arma volta por cima
// da cabeça e do ombro pras costas, e a mão a larga. O corpo não segue um clipe do modelo: a cada quadro, por cima do
// "Parado", a arma é posta no lugar do momento e os braços são levados até o cabo (as duas mãos; no machado, só a
// direita). A da mão é outra malha, igual à das costas, que some enquanto a da mão aparece.
// ---------------------------------------------------------------------------
/** Onde cada mão segura, a partir da ponta do cabo. */
export const PEGADA_MAO_ESQUERDA = 0.03
export const PEGADA_MAO_DIREITA = 0.12
/** O machado vai numa mão só (pedido do usuário, 5/12): a direita, perto da ponta do cabo, com a arma do lado dela (o
 * lado direito da peça é o -X do modelo). A marreta e a maça vão nas duas mãos, no meio do corpo. */
const PEGADA_DO_MACHADO = 0.07
const LADO_DO_MACHADO = -0.13
/** Onde a mão direita pega o cabo nas costas: acima da ponta, que fica atrás do quadril, longe do ombro. */
export const PEGADA_NAS_COSTAS = 0.26
const numaMaoSo = (torre: THREE.Object3D) => torre.userData.arma === 'machado'

/** A arma é da peça: os pedaços de pecas/armasDaTorre.ts nos materiais dela (o corpo, os detalhes, o dourado da coroa,
 * o brilho e o aço da lâmina). A ponta do cabo na origem, o cabo pra cima (+Y) e as faces da cabeça em Z: girando em
 * X, ela desce batendo com a face. */
export function criarMarreta(cor: 'w' | 'b', arma = 'marreta'): THREE.Group {
  const materiais = materiaisDaPeca(cor)
  const marreta = new THREE.Group()
  for (const { geo, papel, matriz } of pedacosDaArmaDaTorre(arma)) {
    const parte = new THREE.Mesh(geo, materiais[papel])
    parte.applyMatrix4(matriz)
    parte.castShadow = true
    marreta.add(parte)
  }
  return marreta
}

/** Os Martelos do Juízo pro expositor: os dois em V, como nas costas da torre, os pés dos cabos juntos embaixo e as
 * cabeças abertas pros lados, um um pouco atrás do outro. */
export function parDeMartelos(cor: 'w' | 'b'): THREE.Group {
  const par = new THREE.Group()
  for (const lado of [1, -1]) {
    const martelo = criarMarreta(cor, 'martelos')
    martelo.position.set(-lado * 0.03, 0, lado * 0.02)
    // primeiro de lado em volta do cabo (o leque da cabeça de frente pra quem olha), depois inclinado pro lado
    martelo.rotation.set(0, Math.PI / 2, lado * 0.38, 'ZYX')
    par.add(martelo)
  }
  return par
}

/** A marreta vista de lado: `angulo` é o giro do cabo a partir da vertical (positivo pra frente);
 * `y`/`z`, a ponta do cabo; `tronco`, quanto o corpo inclina (positivo pra frente). */
interface PoseMarreta {
  angulo: number
  y: number
  z: number
  tronco: number
}
const POSE_MARRETA_ERGUIDA: PoseMarreta = { angulo: -0.75, y: 0.52, z: 0.04, tronco: -0.24 }
const POSE_MARRETA_PANCADA: PoseMarreta = { angulo: 2.06, y: 0.47, z: 0.14, tronco: 0.55 }

/** A mão direita chega no cabo, nas costas. */
const ALCANCA_ATE_MS = 260
/** A arma sai das costas por cima do ombro e para acima da cabeça (a pose erguida). */
const SACADA_ATE_MS = 700
const NO_ALTO_ATE_MS = 840
export const MARRETA_PANCADA_MS = 980
const CRAVADA_ATE_MS = 1410
/** Da pancada (ou da sacudida da maça) de volta às costas, por cima da cabeça e do ombro. */
const VOLTA_MS = 460
/** A mão larga o cabo nas costas e volta pro clipe. */
const LARGA_MS = 240

/** A maça: depois da pancada, sobe com a peça presa nos espinhos, sacode e a peça cai. */
const POSE_MACA_SACODE: PoseMarreta = { angulo: 0.95, y: 0.5, z: 0.2, tronco: 0.12 }
export const MACA_ERGUIDA_ATE_MS = 1960
const MACA_SOLTA_MS = 2480
const MACA_SACODE_ATE_MS = 2710

function misturarPoses(a: PoseMarreta, b: PoseMarreta, t: number): PoseMarreta {
  const m = (x: number, y: number) => x + (y - x) * t
  return { angulo: m(a.angulo, b.angulo), y: m(a.y, b.y), z: m(a.z, b.z), tronco: m(a.tronco, b.tronco) }
}
const suaveMarreta = (t: number) => {
  const c = THREE.MathUtils.clamp(t, 0, 1)
  return c * c * (3 - 2 * c)
}

/** A pose do golpe, da arma erguida em diante: o tremor no alto, a descida, o pulo depois de bater e, na maça
 * (`pancada` é onde ela para, no peito da vítima), a subida com a peça presa e a sacudida. */
function poseDoGolpe(decorrido: number, pancada: PoseMarreta): PoseMarreta {
  if (decorrido < NO_ALTO_ATE_MS) {
    // no alto, um tremor do peso, antes de descer
    return { ...POSE_MARRETA_ERGUIDA, angulo: POSE_MARRETA_ERGUIDA.angulo + 0.02 * Math.sin(decorrido / 18) }
  }
  if (decorrido < MARRETA_PANCADA_MS) {
    const t = (decorrido - NO_ALTO_ATE_MS) / (MARRETA_PANCADA_MS - NO_ALTO_ATE_MS)
    return misturarPoses(POSE_MARRETA_ERGUIDA, pancada, t * t * t)
  }
  if (decorrido < CRAVADA_ATE_MS) {
    // pulo da cabeça da marreta logo depois de bater
    const t = (decorrido - MARRETA_PANCADA_MS) / (CRAVADA_ATE_MS - MARRETA_PANCADA_MS)
    return { ...pancada, angulo: pancada.angulo - 0.09 * Math.sin(Math.min(1, t * 2.5) * Math.PI) }
  }
  if (decorrido < MACA_ERGUIDA_ATE_MS) return misturarPoses(pancada, POSE_MACA_SACODE, suaveMarreta((decorrido - CRAVADA_ATE_MS) / (MACA_ERGUIDA_ATE_MS - CRAVADA_ATE_MS)))
  // chacoalha pra frente e pra trás, cada vez mais forte, até a peça soltar
  const t = Math.min(1, (decorrido - MACA_ERGUIDA_ATE_MS) / (MACA_SACODE_ATE_MS - MACA_ERGUIDA_ATE_MS))
  const sacode = Math.sin(t * Math.PI * 2 * 4) * (0.22 + 0.2 * t)
  return { ...POSE_MACA_SACODE, angulo: POSE_MACA_SACODE.angulo + sacode, tronco: POSE_MACA_SACODE.tronco + sacode * 0.2 }
}

/** A arma no espaço da torre: a ponta do cabo e o giro dela. */
export interface LugarDaArma {
  pos: THREE.Vector3
  giro: THREE.Quaternion
}
const EIXO_X = new THREE.Vector3(1, 0, 0)

function lugarDaPose(torre: THREE.Object3D, pose: PoseMarreta): LugarDaArma {
  return { pos: new THREE.Vector3(numaMaoSo(torre) ? LADO_DO_MACHADO : 0, pose.y, pose.z), giro: new THREE.Quaternion().setFromAxisAngle(EIXO_X, pose.angulo) }
}

/** A arma das costas agora, no espaço da torre: vai presa ao peito, que o clipe mexe, na conta da pele (osso no mundo ×
 * inverso da ligação × matriz de ligação). Sem ela vestida (a vitrine), o lugar dela no modelo parado. */
export function lugarNasCostas(torre: THREE.Object3D, costas = torre.userData.armaDaTorreNasCostas as ArmaDaTorreNasCostas | undefined): LugarDaArma {
  const noModelo = costas?.noModelo ?? matrizNasCostasDaTorre()
  let local = noModelo
  const malha = costas?.malhas[0]
  const indice = malha ? malha.skeleton.bones.findIndex((osso) => osso.name.replace(/^mixamorig:?/, '') === 'Spine2') : -1
  if (malha && indice >= 0) {
    const noMundo = malha.skeleton.bones[indice].matrixWorld.clone().multiply(malha.skeleton.boneInverses[indice]).multiply(malha.bindMatrix).multiply(noModelo)
    local = torre.matrixWorld.clone().invert().multiply(noMundo)
  }
  const lugar = { pos: new THREE.Vector3(), giro: new THREE.Quaternion() }
  local.decompose(lugar.pos, lugar.giro, new THREE.Vector3())
  return lugar
}

/** De um lugar a outro; `porFora` faz a ponta do cabo passar por fora do ombro direito (o -X da torre) e por cima,
 * entre as costas e a frente, em vez de atravessar o corpo. */
export function entreLugares(a: LugarDaArma, b: LugarDaArma, t: number, porFora = false): LugarDaArma {
  const curva = porFora ? Math.sin(Math.PI * t) : 0
  return { pos: a.pos.clone().lerp(b.pos, t).add(new THREE.Vector3(-0.15 * curva, 0.1 * curva, 0)), giro: a.giro.clone().slerp(b.giro, t) }
}

/** Um momento do golpe: onde está a arma da mão (nenhuma enquanto a arma está nas costas), o cabo que a mão direita
 * segura ou procura, a inclinação do tronco, o quanto cada braço segue o cabo (0 = o clipe) e onde a direita pega. */
interface QuadroDaMarretada {
  naMao: LugarDaArma | null
  cabo: LugarDaArma
  tronco: number
  direita: number
  esquerda: number
  pegada: number
}

/** O golpe inteiro, das costas às costas. Null quando acabou. */
function quadroDaMarretada(torre: THREE.Object3D, decorrido: number, maca: boolean, pancada: PoseMarreta): QuadroDaMarretada | null {
  const pegadaNaMao = numaMaoSo(torre) ? PEGADA_DO_MACHADO : PEGADA_MAO_DIREITA
  const costas = lugarNasCostas(torre)
  const erguida = lugarDaPose(torre, POSE_MARRETA_ERGUIDA)
  if (decorrido < ALCANCA_ATE_MS) {
    return { naMao: null, cabo: costas, tronco: 0, direita: suaveMarreta(decorrido / ALCANCA_ATE_MS), esquerda: 0, pegada: PEGADA_NAS_COSTAS }
  }
  if (decorrido < SACADA_ATE_MS) {
    const t = suaveMarreta((decorrido - ALCANCA_ATE_MS) / (SACADA_ATE_MS - ALCANCA_ATE_MS))
    const lugar = entreLugares(costas, erguida, t, true)
    // a esquerda vem pegar o cabo quando ele já passou do ombro
    return { naMao: lugar, cabo: lugar, tronco: POSE_MARRETA_ERGUIDA.tronco * t, direita: 1, esquerda: suaveMarreta((t - 0.55) / 0.45), pegada: THREE.MathUtils.lerp(PEGADA_NAS_COSTAS, pegadaNaMao, t) }
  }
  const fimDoGolpe = maca ? MACA_SACODE_ATE_MS : CRAVADA_ATE_MS
  if (decorrido < fimDoGolpe) {
    const pose = poseDoGolpe(decorrido, pancada)
    const lugar = lugarDaPose(torre, pose)
    return { naMao: lugar, cabo: lugar, tronco: pose.tronco, direita: 1, esquerda: 1, pegada: pegadaNaMao }
  }
  if (decorrido < fimDoGolpe + VOLTA_MS) {
    const t = suaveMarreta((decorrido - fimDoGolpe) / VOLTA_MS)
    const ultima = maca ? POSE_MACA_SACODE : pancada
    // primeiro sobe por cima da cabeça, depois desce por cima do ombro pras costas
    const lugar = t < 0.5 ? entreLugares(lugarDaPose(torre, ultima), erguida, t * 2) : entreLugares(erguida, costas, t * 2 - 1, true)
    const tronco = t < 0.5 ? THREE.MathUtils.lerp(ultima.tronco, POSE_MARRETA_ERGUIDA.tronco, t * 2) : POSE_MARRETA_ERGUIDA.tronco * (2 - t * 2)
    return { naMao: lugar, cabo: lugar, tronco, direita: 1, esquerda: 1 - suaveMarreta(t / 0.4), pegada: THREE.MathUtils.lerp(pegadaNaMao, PEGADA_NAS_COSTAS, t) }
  }
  const largou = (decorrido - fimDoGolpe - VOLTA_MS) / LARGA_MS
  if (largou < 1) return { naMao: null, cabo: costas, tronco: 0, direita: 1 - suaveMarreta(largou), esquerda: 0, pegada: PEGADA_NAS_COSTAS }
  return null
}

/** O corpo por cima do clipe da peça: inclina o tronco e leva as mãos ao cabo, cada uma com o seu peso (no machado, só
 * a direita; a esquerda fica com o clipe). */
function posarNoCabo(torre: THREE.Object3D, cabo: LugarDaArma, tronco: number, direita: number, esquerda: number, pegadaDireita: number) {
  torre.updateWorldMatrix(true, true)
  const eixo = new THREE.Vector3(1, 0, 0).transformDirection(torre.matrixWorld)
  const inclinacao = new THREE.Quaternion().setFromAxisAngle(eixo, tronco / 2)
  for (const nome of ['Spine', 'Spine1']) {
    const osso = ossoRPG(torre, nome)
    if (osso) girarOssoNoMundo(osso, inclinacao)
  }
  const pegada = (s: number) => torre.localToWorld(new THREE.Vector3(0, s, 0).applyQuaternion(cabo.giro).add(cabo.pos))
  // o cotovelo sobe com a mão acima do ombro (pegando o cabo nas costas, erguendo a arma)
  if (direita > 0) {
    const alvo = pegada(pegadaDireita)
    levarBracoAte(torre, 'Right', alvo, direita, dobraDoCotovelo(torre, 'Right', alvo))
  }
  if (esquerda > 0 && !numaMaoSo(torre)) {
    const alvo = pegada(PEGADA_MAO_ESQUERDA)
    levarBracoAte(torre, 'Left', alvo, esquerda, dobraDoCotovelo(torre, 'Left', alvo))
  }
}

/** Os ossos que o golpe mexe, com a posição de antes dele. O mixer só regrava um osso quando o valor
 * do clipe muda: sem voltar pra essa posição a cada quadro, o giro de um quadro somava no do seguinte
 * e o tronco ia dobrando até o chão. */
const OSSOS_DO_GOLPE = ['Spine', 'Spine1', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm']

const salvarOssosDoGolpe = (torre: THREE.Object3D): OssoSalvo[] => salvarOssos(torre, OSSOS_DO_GOLPE)

interface Marretada {
  torre: THREE.Object3D
  marreta: THREE.Group
  ossos: OssoSalvo[]
  inicio: number
  acertou: boolean
  continua: () => boolean
  aoAcertar: () => void
  /** Só a maça: quando a peça presa nos espinhos solta. */
  aoSoltar?: () => void
  soltou: boolean
  /** Só a maça: onde ela para, no peito da vítima. */
  pancada: PoseMarreta
  /** A arma está na mão (a das costas some) ou nas costas. */
  naMao: boolean
  /** O que espera a arma voltar pras costas (depoisDeGuardarAArma). */
  depois: (() => void)[]
}
export const marretadas = new Set<Marretada>()

/** Troca a arma de lugar: a da mão aparece e a das costas some, ou o contrário. */
function armaNaMao(m: Marretada, naMao: boolean) {
  if (m.naMao === naMao) return
  m.naMao = naMao
  m.marreta.visible = naMao
  const costas = m.torre.userData.armaDaTorreNasCostas as ArmaDaTorreNasCostas | undefined
  for (const malha of costas?.malhas ?? []) malha.visible = !naMao
}

function encerrarMarretada(m: Marretada) {
  restaurarOssos(m.ossos)
  soltarDaMaca(m.marreta)
  armaNaMao(m, false)
  m.torre.remove(m.marreta)
  marretadas.delete(m)
  for (const depois of m.depois) depois()
}

/** Roda `depois` quando a torre acabar de guardar a arma nas costas (na hora, se ela não está golpeando): ela só segue
 * pra casa com as mãos livres, como o peão, que embainha antes de andar. Andar começa outra sequência da peça, e isso
 * cortaria a volta da arma no meio. */
export function depoisDeGuardarAArma(torre: THREE.Object3D, depois: () => void) {
  const golpe = [...marretadas].find((m) => m.torre === torre)
  if (golpe) golpe.depois.push(depois)
  else depois()
}

/** Roda a cada quadro, depois dos clipes: a pose precisa ser a última a mexer nos ossos. */
export function atualizarMarretadas(agora: number) {
  for (const m of marretadas) {
    if (!m.continua() || !m.torre.parent) {
      encerrarMarretada(m)
      continue
    }
    const decorrido = agora - m.inicio
    const ehMaca = m.torre.userData.arma === 'maca'
    // o lugar das costas sai do peito do clipe deste quadro, sem a inclinação do quadro anterior
    restaurarOssos(m.ossos)
    m.torre.updateWorldMatrix(true, true)
    const quadro = quadroDaMarretada(m.torre, decorrido, ehMaca, m.pancada)
    if (!quadro) {
      encerrarMarretada(m)
      continue
    }
    if (quadro.naMao) {
      m.marreta.position.copy(quadro.naMao.pos)
      m.marreta.quaternion.copy(quadro.naMao.giro)
    }
    // o som da arma saindo das costas e o de voltar pra elas
    if (!m.naMao && quadro.naMao) tocarSom('marreta:saca')
    if (m.naMao && !quadro.naMao) tocarSom('marreta:guarda')
    armaNaMao(m, Boolean(quadro.naMao))
    posarNoCabo(m.torre, quadro.cabo, quadro.tronco, quadro.direita, quadro.esquerda, quadro.pegada)
    // a direita abre indo às costas e fecha no cabo; larga a arma abrindo. A esquerda pega quando chega
    const pegouNasCostas = decorrido > ALCANCA_ATE_MS * 0.8 && decorrido < ALCANCA_ATE_MS
    maoNoCabo(m.torre, 'Right', quadro.direita, Boolean(quadro.naMao) || pegouNasCostas)
    if (!numaMaoSo(m.torre)) maoNoCabo(m.torre, 'Left', quadro.esquerda)
    const presa = pecasPresas.get(m.marreta)
    if (presa) pendurar(presa, agora)
    if (!m.acertou && decorrido >= MARRETA_PANCADA_MS) {
      m.acertou = true
      m.aoAcertar()
    }
    if (m.aoSoltar && !m.soltou && decorrido >= MACA_SOLTA_MS) {
      m.soltou = true
      m.aoSoltar()
    }
  }
}

/** Começa o golpe: a mão vai às costas, saca a arma e bate. `aoAcertar` roda no instante em que a marreta bate no chão
 * (a maça, no peito da vítima: `pancada`). `continua` falso (outro jogo entrou no meio) devolve a arma às costas sem
 * acertar. */
export function baterComMarreta(
  torre: THREE.Object3D,
  cor: 'w' | 'b',
  continua: () => boolean,
  aoAcertar: () => void,
  aoSoltar?: () => void,
  pancada = POSE_MARRETA_PANCADA,
): THREE.Group {
  const marreta = criarMarreta(cor, torre.userData.arma as string | undefined)
  marreta.visible = false
  torre.add(marreta)
  marretadas.add({ torre, marreta, ossos: salvarOssosDoGolpe(torre), inicio: agoraDoJogo(), acertou: false, continua, aoAcertar, aoSoltar, soltou: false, pancada, naMao: false, depois: [] })
  return marreta
}

/** O peito da peça, no mundo: o do cavaleiro, no cavalo. */
function peitoDa(peca: THREE.Object3D): THREE.Vector3 {
  const osso = ossoRPG(peca, 'Spine2')
  if (osso) return osso.getWorldPosition(new THREE.Vector3())
  return peca.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.48 * peca.scale.y, 0))
}

// A peça presa na maça, com as medidas de verdade: a bola tem raio 0,15 e o espinho da ponta do cabo sai uns 0,1 dela.
// É esse espinho que entra no peito; a bola só encosta na frente do corpo, nunca passa por dentro dele.
/** Do centro da bola até onde ela encosta no corpo (no tamanho da torre): o raio e um fio de folga. */
const BOLA_ATE_O_CORPO = 0.162
/** Do centro da torre até o peito da vítima pra maça chegar nele com o cabo esticado: a pegada, o cabo e a bola. */
const ALCANCE_DA_MACA = 0.06 + COMPRIMENTO_CABO_MARRETA + BOLA_ATE_O_CORPO
/** Da frente do peito até o osso do peito, quando não dá pra medir (no tamanho da vítima). */
const FUNDO_DO_PEITO = 0.06

/** A torre de maça para mais longe que a de marreta: o cabo inteiro e a bola ficam entre ela e a vítima. */
export const alcanceDaMaca = (torre: THREE.Object3D, vitima: THREE.Object3D) => ALCANCE_DA_MACA * torre.scale.x + FUNDO_DO_PEITO * vitima.scale.x

/** A maça não desce até o chão: o golpe para com a bola encostada no peito da vítima e o espinho da ponta dentro dele.
 * O cabo sai mais deitado ou mais em pé conforme a altura do peito (o do cavaleiro é mais alto) e a pegada recua ou
 * avança pra bola chegar nele. */
export function pancadaNoPeito(torre: THREE.Object3D, vitima: THREE.Object3D): PoseMarreta {
  torre.updateWorldMatrix(true, false)
  vitima.updateWorldMatrix(true, true)
  const peito = torre.worldToLocal(peitoDa(vitima))
  const y = 0.48
  const angulo = Math.acos(THREE.MathUtils.clamp((peito.y - y) / COMPRIMENTO_CABO_MARRETA, -0.4, 0.4))
  const frente = Math.hypot(peito.x, peito.z) - BOLA_ATE_O_CORPO - (FUNDO_DO_PEITO * vitima.scale.x) / torre.scale.x
  const z = THREE.MathUtils.clamp(frente - COMPRIMENTO_CABO_MARRETA * Math.sin(angulo), -0.08, 0.22)
  return { angulo, y, z, tronco: 0.22 }
}

/** Visível de verdade: ela e tudo acima dela até a peça (a katana guardada, por exemplo, fica escondida). */
function visivelNaPeca(objeto: THREE.Object3D, peca: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = objeto; o && o !== peca.parent; o = o.parent) if (!o.visible) return false
  return true
}

/** Do osso do peito até a frente do corpo, medido no próprio modelo (com a armadura que ele estiver vestindo), na
 * direção em que o espinho entra. */
function fundoDoPeito(vitima: THREE.Object3D, peito: THREE.Vector3, rumo: THREE.Vector3): number {
  vitima.updateMatrixWorld(true)
  const raio = new THREE.Raycaster(peito.clone().addScaledVector(rumo, -3), rumo, 0, 3)
  const frente = raio.intersectObject(vitima, true).find((acerto) => visivelNaPeca(acerto.object, vitima))
  return frente ? THREE.MathUtils.clamp(peito.distanceTo(frente.point), 0.02, 0.3) : FUNDO_DO_PEITO * vitima.scale.x
}

/** Os ossos que a peça presa deixa cair com o peso: braços, pernas e a cabeça. */
const OSSOS_PENDURADOS = ['Neck', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']
interface PecaPresa {
  peca: THREE.Object3D
  /** A pose em que ela foi espetada: a cada quadro, o peso é posto por cima dela. */
  ossos: OssoSalvo[]
  desde: number
}
/** Por maça, a peça presa nela. */
const pecasPresas = new Map<THREE.Group, PecaPresa>()

/** Espetada, a peça fica mole: os braços e as pernas caem pro chão, seja qual for a inclinação do cabo, e a cabeça
 * tomba pra frente. Sem os clipes (ela saiu do tabuleiro), só isso mexe nos ossos dela. */
function pendurar(presa: PecaPresa, agora: number) {
  const { peca } = presa
  restaurarOssos(presa.ossos)
  const peso = suaveMarreta(Math.min(1, (agora - presa.desde) / 280))
  peca.updateWorldMatrix(true, true)
  const ponto = new THREE.Vector3()
  for (const lado of ['Left', 'Right'] as const) {
    const ombro = ossoRPG(peca, `${lado}Arm`)
    if (ombro) levarBracoAte(peca, lado, ombro.getWorldPosition(ponto).add(new THREE.Vector3(0, -1, 0)), 0.9 * peso)
    const quadril = ossoRPG(peca, `${lado}UpLeg`)
    if (quadril) levarPernaAte(peca, lado, quadril.getWorldPosition(ponto).add(new THREE.Vector3(0, -1, 0)), 0.75 * peso)
  }
  const pescoco = ossoRPG(peca, 'Neck')
  if (pescoco) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).transformDirection(peca.matrixWorld), 0.5 * peso))
  pedirMao(peca, 'ambas', 'mole')
}

/** A maça soltou a peça (ou o golpe parou no meio): ela volta à pose dos clipes. */
export function soltarDaMaca(maca: THREE.Group) {
  const presa = pecasPresas.get(maca)
  if (!presa) return
  restaurarOssos(presa.ossos)
  pecasPresas.delete(maca)
}

/** No instante do golpe, a vítima vira de frente pra torre e o espinho da ponta entra no peito dela: o corpo fica
 * encostado na bola, nem antes nem dentro dela, medido na frente do próprio corpo. Daí ela vai junto com a maça. */
export function prenderPeloPeito(maca: THREE.Group, vitima: THREE.Object3D, torre: THREE.Object3D) {
  maca.updateWorldMatrix(true, false)
  const bola = maca.localToWorld(new THREE.Vector3(0, COMPRIMENTO_CABO_MARRETA, 0))
  const rumo = maca.localToWorld(new THREE.Vector3(0, COMPRIMENTO_CABO_MARRETA + 1, 0)).sub(bola).normalize()
  // de frente pra quem bateu: é o peito que encontra o espinho, não o ombro
  vitima.rotation.y = Math.atan2(-rumo.x, -rumo.z)
  vitima.updateMatrixWorld(true)
  const peito = peitoDa(vitima)
  const ondeOPeitoFica = bola.addScaledVector(rumo, BOLA_ATE_O_CORPO * torre.scale.x + fundoDoPeito(vitima, peito, rumo))
  vitima.position.add(ondeOPeitoFica.sub(peito))
  vitima.updateWorldMatrix(false, true)
  maca.attach(vitima)
  pecasPresas.set(maca, { peca: vitima, ossos: salvarOssos(vitima, OSSOS_PENDURADOS), desde: agoraDoJogo() })
}

/** A peça que soltou dos espinhos cai no tabuleiro, rolando, e some. */
export function cairDaMaca(cena: THREE.Object3D, peca: THREE.Object3D, aoTerminar: () => void) {
  cena.attach(peca)
  const definirOpacidade = prepararParaSumir(peca)
  const velocidade = new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.4, (Math.random() - 0.5) * 0.6)
  const giro = new THREE.Vector3(Math.random() * 4 - 2, 0, Math.random() * 4 - 2)
  const chao = 0.05
  let anterior = performance.now()
  let noChaoDesde = 0
  function passo(agora: number) {
    const dt = Math.min(0.05, (agora - anterior) / 1000)
    anterior = agora
    if (!noChaoDesde) {
      velocidade.y -= 6 * dt
      peca.position.addScaledVector(velocidade, dt)
      peca.rotation.x += giro.x * dt
      peca.rotation.z += giro.z * dt
      if (peca.position.y <= chao) {
        peca.position.y = chao
        noChaoDesde = agora
        tocarSom(`queda:${peca.userData.tipo as string}`)
      }
    } else {
      const t = (agora - noChaoDesde) / 600
      definirOpacidade(Math.max(0, 1 - t))
      if (t >= 1) {
        aoTerminar()
        return
      }
    }
    requestAnimationFrame(passo)
  }
  requestAnimationFrame(passo)
}

export function poeiraDaPancada(cena: THREE.Object3D, x: number, z: number) {
  const agora = performance.now()
  const particulas: Particula[] = []
  const soltar = (cor: number, tamanho: number, vida: number, sobe: number, espalha: number) => {
    const material = new THREE.SpriteMaterial({ map: texturaBrilho, color: cor, transparent: true, depthWrite: false })
    const sprite = new THREE.Sprite(material)
    sprite.scale.setScalar(tamanho)
    sprite.position.set(x, 0.1, z)
    cena.add(sprite)
    const angulo = Math.random() * Math.PI * 2
    const velocidade = new THREE.Vector3(Math.cos(angulo) * espalha, sobe, Math.sin(angulo) * espalha)
    particulas.push({ objeto: sprite, nasceu: agora, vida, velocidade, tamanho })
  }
  // poeira baixa, que corre pelo chão, e lascas de madeira que saltam
  for (let i = 0, n = naDensidade(20, 8); i < n; i++) soltar(0xc9b79c, 0.34 + Math.random() * 0.3, 650 + Math.random() * 450, 0.25 + Math.random() * 0.5, 0.9 + Math.random() * 1.3)
  for (let i = 0, n = naDensidade(14, 6); i < n; i++) soltar(0x6b4423, 0.05 + Math.random() * 0.05, 550 + Math.random() * 300, 1.6 + Math.random() * 1.8, 0.5 + Math.random() * 1.2)
  animarParticulas(cena, particulas)
}

const ONDA_MARRETA_MS = 480

/** A onda da pancada corre pelo chão na cor do exército de quem bateu. */
export function ondaDaMarretada(cena: THREE.Object3D, x: number, z: number, cor: THREE.ColorRepresentation) {
  const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })
  const onda = new THREE.Mesh(geoOndaPoder, material)
  onda.rotation.x = -Math.PI / 2
  onda.position.set(x, 0.03, z)
  cena.add(onda)
  const inicio = performance.now()
  function passo(agora: number) {
    const t = Math.min(1, (agora - inicio) / ONDA_MARRETA_MS)
    onda.scale.setScalar(1 + (1 - (1 - t) * (1 - t)) * 9)
    material.opacity = 0.85 * (1 - t)
    if (t < 1) {
      requestAnimationFrame(passo)
      return
    }
    cena.remove(onda)
    material.dispose()
  }
  requestAnimationFrame(passo)
}

const ACHATAR_MS = 90
const ACHATADA_MS = 380
const ACHATADA_SOME_MS = 380

/** A vítima da marreta: achata de uma vez, como num desenho animado, fica assim um instante e some. */
export function esmagarPeca(mesh: THREE.Object3D, aoTerminar: () => void) {
  const definirOpacidade = prepararParaSumir(mesh)
  novaSequenciaRPG(mesh)
  mostrarEspadaRPG(mesh, false)
  imobilizar(mesh)
  const base = mesh.scale.clone()
  const inicio = performance.now()
  function passo(agora: number) {
    const decorrido = agora - inicio
    const t = Math.min(1, decorrido / ACHATAR_MS)
    mesh.scale.set(base.x * (1 + 0.5 * t), base.y * (1 - 0.88 * t), base.z * (1 + 0.5 * t))
    const sumir = (decorrido - ACHATAR_MS - ACHATADA_MS) / ACHATADA_SOME_MS
    if (sumir > 0) definirOpacidade(1 - Math.min(1, sumir))
    if (sumir >= 1) {
      aoTerminar()
      return
    }
    requestAnimationFrame(passo)
  }
  requestAnimationFrame(passo)
}
