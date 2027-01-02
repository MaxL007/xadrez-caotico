import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { voltarAoDescanso } from '../animacoes/gestos'
import { diferencaAngular, endireitarRumo } from '../animacoes/movimento'
import { RITMO_DAS_CORRIDAS } from '../animacoes/ritmoDasCorridas'
import { DESENHO_NA_MEMORIA } from '../casas'
import { COMPRIMENTO_CABO_MARRETA } from '../pecas/armasDaTorre'
import { maoNoCabo, pedirMao } from '../pecas/dedos'
import type { ArmaDaTorreNasCostas } from '../pecas/equipamentos'
import { materiaisDaPeca } from '../pecas/materiais'
import { mostrarEspadaRPG, novaSequenciaRPG } from '../pecas/modelosRPG'
import { girarOssoNoMundo, levarBracoAte, levarPernaAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { naDensidade } from '../sensacao/densidade'
import { corpoLargado, OSSOS_DO_CORPO_LARGADO } from '../sensacao/realismo'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { acaso, QUADRO_EM_DOIS } from './efeitosDeAnime'
import { bordaDaVitima } from './lutaSemArma'
import { ALTURA_DA_MURALHA, geometriaDaParteDaMuralha, materialDaMuralha as materialDaMuralhaNaCor, PARTES_DA_MURALHA, RAIO_DA_MURALHA } from './muralhaDoColiseu'
import { ARMAS_DA_TORRE, criarMarreta, entreLugares, lugarNasCostas, PEGADA_MAO_DIREITA, PEGADA_MAO_ESQUERDA, PEGADA_NAS_COSTAS, type LugarDaArma } from './marreta'
import type { VooDoNocaute } from './nocaute'
import { animarParticulas, texturaBrilho, type Particula } from './poderes'

// O Coliseu, habilidade da torre (ideia, descrição, desenho e preço do usuário, 9/12). No próprio tabuleiro (pedido do
// usuário, 10/12: sem outro lugar, só as estruturas subindo do chão enquanto a torre corre):
//
//  1. A torre sai correndo pra peça, em passadas longas, e, correndo, saca o martelo das costas (a arma da torre que ela
//     tiver; sem nenhuma, a marreta surge nas costas num brilho) e o leva nas duas mãos. Enquanto ela corre, a muralha de
//     arcos sobe da mesa em volta do tabuleiro, e duas colunas gigantes, como as antigas (a base em molduras, o fuste
//     canelado e rachado, o capitel redondo), sobem do chão dos dois lados de onde a peça vai cair, à mesma distância.
//  2. Pula com o impulso da corrida: o martelo vai pra trás, passa por baixo e sobe no peito da peça, que voa longe,
//     girando, e cai de costas entre as colunas. A torre segue no embalo, pousa perto dela batendo o martelo no chão e o
//     guarda.
//  3. Do alto de cada coluna desce uma corrente até uma argola no chão, ao pé da outra (as duas cruzam em X, como no
//     desenho), e dali a corrente segue enterrada até a torre. A torre se abaixa, agarra as duas e as arranca do chão.
//  4. Recua até esticá-las e puxa, uma mão por vez: a corrente da mão que vai à frente afrouxa, estala esticada no puxão
//     (o tranco corre por ela até o alto) e a coluna dela inclina o que a corrente puxou. No último, com o corpo todo,
//     as duas passam do ponto e tombam uma sobre a outra, em cima da peça (o golpe que decide).
//  5. As colunas e a peça esmagada afundam no chão, a muralha desce, e a torre fica.
//
// As poses vão por cima do clipe, desfeitas antes dos clipes e refeitas depois, no relógio do jogo (no congelamento do
// impacto, tudo para). A corrida vai no rumo da peça (`frente`); o voo, no rumo que cabe no tabuleiro, longe das outras
// peças (`rumo`), e o que vem depois segue ele.

// --- os tempos (ms desde o começo) --------------------------------------------------------------------------------
const BRILHO = 140
/** A mão direita vai às costas, pega o cabo e saca a arma por cima do ombro até a pose de carregar. */
const SACA_DE = 60
const ALCANCA_ATE = 300
const SACADA_ATE = 760
/** O preparo antes da corrida (perto demais, mais um tanto pra recuar e tomar distância). */
const PREPARO = 380
const RECUO_MS = 260
/** Do pulo ao acerto: o martelo vai pra trás e vem por baixo até o peito da peça. */
const PULO_MS = 360
/** Até onde, no pulo, o martelo vai pra trás (o resto é o balanço). */
const ARMA_ATRAS = 0.42
/** Depois do acerto: o martelo segue pro alto, e a torre voa até perto de onde a peça cai, batendo o martelo no chão. */
const SEGUE_MS = 200
const VOO_DA_TORRE = 640
const VOO_DA_VITIMA = 880
/** O martelo volta pras costas: sai do chão, vai pro alto e passa por cima do ombro; a mão larga. */
const GUARDA_DEPOIS = 420
const ERGUE_MS = 280
const COSTAS_MS = 320
const LARGA_MS = 240
/** A muralha começa a subir pouco antes da corrida, cada parte depois da outra a partir do lado da torre. */
const MURALHA_ANTES = 120
const MURALHA_MS = 1100
const MURALHA_EM_VOLTA = 600
const MURALHA_DESCE_MS = 1100
/** As outras peças (pedido do usuário, 11/12: elas não ficam no coliseu) afundam nas casas quando a muralha começa a
 * subir, uma depois da outra a partir da torre, e voltam do chão no fim, depois das colunas afundarem. */
const OUTRAS_SOMEM_MS = 380
const OUTRAS_EM_VOLTA = 250
const OUTRAS_VOLTAM_MS = 420
const OUTRAS_VOLTAM_DEPOIS = 650
/** O quanto elas afundam: a peça inteira embaixo do tampo. */
const OUTRAS_AFUNDAM = 1.6
/** As colunas sobem do chão durante a corrida, onde as outras peças já saíram (numa corrida longa, terminam logo depois
 * do pulo). */
const COLUNAS_MS = 1300
/** A torre se abaixa, agarra as correntes e as arranca do chão; recua até esticá-las. */
const ABAIXA_MS = 340
const ARRANCA_MS = 560
const ESTICA_MS = 650
/** Os puxões, uma mão por vez (a esquerda segura a corrente da coluna da direita, e a direita a da esquerda). */
const PUXADAS = 4
const PUXADA_MS = 520
/** O último puxão: as colunas passam do ponto e caem. */
const QUEDA_MS = 780
/** Depois do esmagamento: as colunas e a peça ficam um tempo e afundam no chão. */
const FICA_MS = 1000
const AFUNDA_MS = 900

// --- as medidas (no mundo; as do corpo da torre no tamanho do modelo) --------------------------------------------------
/** O tampo das casas (as peças pisam um pouco acima dele) e a mesa embaixo do tabuleiro. */
const TAMPO = 0.03
const MESA = -0.36
/** O voo da peça: as distâncias e os desvios (do rumo da corrida) que a escolha prova, do melhor pro pior. */
const VOOS = [3.3, 3.0, 2.6, 2.2, 1.8]
const DESVIOS = [0, 10, -10, 20, -20, 30, -30, 40, -40, 50, -50, 60, -60, 75, -75, 90, -90, 105, -105].map((graus) => THREE.MathUtils.degToRad(graus))
/** O quanto do desvio o golpe já leva: a torre pula meio de lado, pro martelo vir no rumo do voo. */
const DESVIO_NO_GOLPE = 0.6
/** Da torre pousada até onde a peça cai; e quanto ela recua dali nas correntes (pra caber no tabuleiro). */
const TORRE_ANTES = 1.75
const RECUO_DA_TORRE = 0.95
/** O quanto a peça desliza depois de cair. */
const DESLIZA = 0.22
/** As colunas: de cada lado da peça, à mesma distância, e cada uma na sua faixa (pra caírem lado a lado, sem se
 * atravessar: a da esquerda da torre pega o peito e a cabeça da peça, a da direita as pernas). */
const AO_LADO = 1.55
const FAIXA = 0.45
const ALTURA_DA_COLUNA = 3.36
const RAIO_DA_BASE = 0.42
const RAIO_DO_FUSTE = 0.29
/** O olhal da corrente, no colarinho de ferro embaixo do capitel. */
const OLHAL = new THREE.Vector3(0.36, 2.93, 0)
/** O quanto as colunas cravam no chão na queda. */
const CRAVA = 0.13
/** Onde o martelo pega a peça: o peito, nessa fração da altura dela. */
const ALTURA_DO_PEITO = 0.64
/** O quanto a torre avança no pulo (o resto é corrida; perto demais, ela recua antes pra tomar distância). */
const PULO = 0.75
/** A corrida (pedido do usuário, 10/12: passos mais longos e lentos, pra pesar). A velocidade (do tamanho por segundo),
 * o comprimento de um passo (no tamanho do modelo, uns 2,5 passos por segundo) e quanto dele o pé fica no chão: o resto
 * é voo, os dois pés no ar. O pé pisa à frente do corpo e fica parado no chão enquanto o corpo passa por cima dele, sai
 * atrás e volta pelo alto, com o joelho subindo; o corpo desce no meio do passo e sobe no voo. */
const VELOCIDADE = 2.0 * RITMO_DAS_CORRIDAS
const ACELERA_MS = 450
const PASSO = 0.8
const PISADA = 0.55
const PE_ALCANCA = (PASSO * PISADA) / 2
const PE_SOBE = 0.17
const AGACHA_NO_PISO = 0.065
const AGACHA_NO_MEIO = 0.09
const AGACHA_NO_AR = 0.025
/** A muralha em volta do tabuleiro, de pé na mesa (ver muralhaDoColiseu.ts): a parte que fica entre a câmera e a luta
 * esmaece até aqui. */
const ESMAECIDA = 0.2
/** As correntes: a distância de um elo ao outro e quantos cabem em cada uma. */
const PASSO_DO_ELO = 0.085
const ELOS_POR_CORRENTE = 140
/** Os puxões (no tamanho do modelo): o quanto a mão vai à frente pela corrente, o quanto ela puxa e o passo pra trás que
 * a torre dá depois, segurando o que puxou. A coluna inclina o que a corrente puxou, até `INCLINACAO_MAXIMA`. */
const ALCANCA = 0.2
const PUXA = 0.14
const PASSO_ATRAS = 0.08
const INCLINACAO_MAXIMA = 0.24

const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
const OSSOS_DA_TORRE = ['Spine', 'Spine1', 'Spine2', 'Neck', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']
const OSSOS_DA_VITIMA = [...OSSOS_DO_CORPO_LARGADO, 'Head']

const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))
/** A cor de um papel da peça (os materiais delas são todos MeshStandardMaterial). */
const corDoPapel = (material: THREE.Material) => (material as THREE.MeshStandardMaterial).color
const giroNoRumo = (rumo: THREE.Vector3) => new THREE.Quaternion().setFromAxisAngle(CIMA, Math.atan2(rumo.x, rumo.z))

// --- o martelo: as poses (no espaço da torre: a ponta do cabo, o rumo do cabo e o tronco) -------------------------
interface PoseDoMartelo {
  ponta: THREE.Vector3
  rumo: THREE.Vector3
  tronco: number
}
const pose = (ponta: [number, number, number], rumo: [number, number, number], tronco: number): PoseDoMartelo => ({ ponta: new THREE.Vector3(...ponta), rumo: new THREE.Vector3(...rumo).normalize(), tronco })
/** Atravessado na frente do corpo, a cabeça por cima do ombro direito: correndo. */
const CARREGA = pose([0.07, 0.36, 0.17], [-0.62, 0.74, 0.2], 0.12)
/** No pulo, pra trás e embaixo, do lado direito. */
const ATRAS = pose([-0.12, 0.33, 0.02], [-0.45, -0.55, -0.7], -0.18)
/** Passando por baixo, do lado do pé direito. */
const EMBAIXO = pose([-0.04, 0.42, 0.14], [-0.35, -0.93, 0.1], 0.1)
/** No peito da peça: a cabeça vem de baixo pra frente e pra cima. */
const NO_PEITO = pose([0.1, 0.47, 0.22], [-0.1, -0.78, 0.62], 0.22)
/** O embalo, por cima da cabeça. */
const NO_ALTO = pose([0.03, 0.56, 0.16], [0.1, 0.85, 0.5], -0.15)
/** Batido no chão, no pouso (a torre agachada). */
const NO_CHAO = pose([0, 0.52, 0.3], [0, -0.55, 0.83], 0.5)
/** Erguido acima da cabeça, a caminho das costas (o mesmo da marretada). */
const ERGUIDO = pose([0, 0.52, 0.04], [0, 0.73, -0.68], -0.24)

/** A maça bate com o cabo (pedido do usuário, 13/12: com a bola, os espinhos prenderiam a peça, como na maçada). As duas
 * mãos levam o cabo deitado na frente do peito, a bola pro lado direito da torre, e o empurram de uma vez no peito da
 * peça: o meio do cabo encosta, e a bola passa longe, do lado. Armada: o cabo puxado pro peito, o corpo pra trás. */
const CABO_ARMADO = pose([0.27, 0.39, 0.15], [-1, 0.1, 0.04], -0.16)
/** A caminho: o cabo já deitado, vindo pra frente. */
const CABO_VINDO = pose([0.27, 0.4, 0.22], [-1, 0.06, 0.05], 0.04)
/** No peito: o cabo atravessado, a bola longe, à direita. Baixo, na altura da barriga da torre: o pulo é só um impulso
 * (`puloMinimo`), e o cabo fica no peito da peça, não na cabeça. */
const CABO_NO_PEITO = pose([0.27, 0.4, 0.3], [-1, 0.03, 0.06], 0.24)

/** Como a arma acerta o peito no Coliseu: as poses do balanço, o ponto dela que encosta (a fração do cabo a partir da
 * ponta; 1 é a cabeça), quanto ela passa da linha desse ponto pra frente e se a lâmina vai de lado. */
interface GolpeDaArma {
  atras: PoseDoMartelo
  embaixo: PoseDoMartelo
  noPeito: PoseDoMartelo
  contato: number
  folga: number
  /** O machado bate com a lateral da lâmina (pedido do usuário, 13/12): a lâmina virada pro lado direito da torre, de
   * chapa pra peça, pra não cortar; a peça voa inteira. No pouso, a chapa bate no chão. */
  deLado: boolean
  /** Onde a mão direita pega no balanço (a fração do cabo a partir da ponta, como `PEGADA_MAO_DIREITA`). */
  pegada: number
  /** O pulo mais baixo, no tamanho do modelo. */
  puloMinimo: number
}
/** A marreta (e a dos Martelos e a da habilidade) bate com a face; a cabeça vem de baixo. */
const COM_A_FACE: GolpeDaArma = { atras: ATRAS, embaixo: EMBAIXO, noPeito: NO_PEITO, contato: 1, folga: 0.17, deLado: false, pegada: PEGADA_MAO_DIREITA, puloMinimo: 0.2 }
/** O mesmo balanço, um tanto pro lado esquerdo da torre. */
const pegoAEsquerda = (p: PoseDoMartelo, x: number): PoseDoMartelo => ({ ...p, ponta: p.ponta.clone().setX(p.ponta.x + x) })
/** O machado: o mesmo balanço, de chapa (a cabeça e a lâmina deitada dão uns 0,1 pra frente do cabo). A lâmina sai uns
 * 0,1 pro lado da cabeça: o balanço vem esse tanto pra esquerda, pra a chapa bater no meio do peito. */
const COM_A_CHAPA: GolpeDaArma = { ...COM_A_FACE, atras: pegoAEsquerda(ATRAS, 0.1), embaixo: pegoAEsquerda(EMBAIXO, 0.1), noPeito: pegoAEsquerda(NO_PEITO, 0.1), folga: 0.1, deLado: true }
/** O meio do cabo da maça na linha da peça: a bola (raio 0,15 com os espinhos) fica a mais de 0,4 do meio dela. As mãos
 * se abrem no cabo, uma de cada lado do peito dela: a direita escorrega pra perto da bola no balanço. */
const COM_O_CABO: GolpeDaArma = { atras: CABO_ARMADO, embaixo: CABO_VINDO, noPeito: CABO_NO_PEITO, contato: 0.27 / COMPRIMENTO_CABO_MARRETA, folga: 0.03, deLado: false, pegada: 0.5, puloMinimo: 0.06 }
const golpeDaArma = (arma: string): GolpeDaArma => (arma === 'machado' ? COM_A_CHAPA : arma === 'maca' ? COM_O_CABO : COM_A_FACE)

/** O lado da lâmina do machado na pose de chapa: o direito da torre. */
const LADO_DA_LAMINA = new THREE.Vector3(-1, 0, 0)

/** O lugar da arma numa pose: o cabo no rumo dela. De chapa, a lâmina (o +Z da arma) vai pro lado, e a chapa (o X) fica
 * pra onde o cabo gira. */
function lugarDa(p: PoseDoMartelo, deLado = false): LugarDaArma {
  if (!deLado) return { pos: p.ponta.clone(), giro: new THREE.Quaternion().setFromUnitVectors(CIMA, p.rumo) }
  const lamina = LADO_DA_LAMINA.clone().addScaledVector(p.rumo, -LADO_DA_LAMINA.dot(p.rumo)).normalize()
  const chapa = new THREE.Vector3().crossVectors(p.rumo, lamina)
  return { pos: p.ponta.clone(), giro: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(chapa, p.rumo, lamina)) }
}

function entrePoses(a: PoseDoMartelo, b: PoseDoMartelo, t: number, deLado = false): { lugar: LugarDaArma; tronco: number } {
  const de = lugarDa(a, deLado)
  const ate = lugarDa(b, deLado)
  return { lugar: { pos: de.pos.lerp(ate.pos, t), giro: de.giro.slerp(ate.giro, t) }, tronco: a.tronco + (b.tronco - a.tronco) * t }
}

/** O ponto da arma que encosta no peito numa pose (no espaço da torre): a cabeça, ou o meio do cabo da maça. */
const contatoNa = (p: PoseDoMartelo, golpe: GolpeDaArma) => p.ponta.clone().addScaledVector(p.rumo, golpe.contato * COMPRIMENTO_CABO_MARRETA)

// --- as colunas, as correntes e a muralha (geometrias e texturas feitas uma vez) -----------------------------------
function tela(largura: number, altura: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  return [canvas, canvas.getContext('2d', DESENHO_NA_MEMORIA) as CanvasRenderingContext2D]
}

/** A pedra das colunas: clara (a cor vem do material, a da peça), com manchas e as rachaduras do desenho. */
function texturaDaPedra(): THREE.CanvasTexture {
  const [canvas, ctx] = tela(256, 512)
  ctx.fillStyle = '#d4d4d4'
  ctx.fillRect(0, 0, 256, 512)
  for (let i = 0; i < 220; i++) {
    const tom = 175 + Math.floor(acaso(i + 1) * 70)
    ctx.fillStyle = `rgba(${tom},${tom},${tom},0.35)`
    ctx.beginPath()
    ctx.arc(acaso(i + 2) * 256, acaso(i + 3) * 512, 3 + acaso(i + 4) * 14, 0, Math.PI * 2)
    ctx.fill()
  }
  // as rachaduras: linhas quebradas descendo na diagonal, com galhos curtos
  ctx.strokeStyle = 'rgba(25,22,20,0.9)'
  ctx.lineCap = 'round'
  for (let r = 0; r < 3; r++) {
    let x = 30 + r * 80 + acaso(r + 20) * 40
    let y = 60 + acaso(r + 21) * 260
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(x, y)
    for (let i = 0; i < 9; i++) {
      x += 8 + acaso(r * 13 + i) * 16
      y += (acaso(r * 17 + i) - 0.3) * 26
      ctx.lineTo(x, y)
      if (i % 3 === 1) {
        ctx.moveTo(x, y)
        ctx.lineTo(x + (acaso(i + r) - 0.5) * 22, y + 12 + acaso(i * 3 + r) * 14)
        ctx.moveTo(x, y)
      }
    }
    ctx.stroke()
  }
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.wrapS = THREE.RepeatWrapping
  return textura
}

interface Recursos {
  coluna: THREE.BufferGeometry
  aneis: THREE.BufferGeometry
  argola: THREE.BufferGeometry
  elo: THREE.BufferGeometry
  lasca: THREE.BufferGeometry
  pedra: THREE.CanvasTexture
  materialDaPedra: Partial<Record<'w' | 'b', THREE.MeshStandardMaterial>>
}
let recursos: Recursos | null = null

/** O perfil das molduras (raio, altura): a base em três camadas que alargam pra baixo e o capitel redondo. */
const PERFIL_DA_BASE: [number, number][] = [
  [0, 0],
  [0.44, 0],
  [0.44, 0.07],
  [0.42, 0.09],
  [0.43, 0.12],
  [0.42, 0.155],
  [0.385, 0.17],
  [0.36, 0.19],
  [0.345, 0.23],
  [0.36, 0.25],
  [0.37, 0.275],
  [0.355, 0.3],
  [0.33, 0.31],
  [0.31, 0.33],
  [0.3, 0.35],
]
const PERFIL_DO_CAPITEL: [number, number][] = [
  [0.265, 3.0],
  [0.3, 3.02],
  [0.305, 3.05],
  [0.28, 3.07],
  [0.27, 3.1],
  [0.3, 3.14],
  [0.35, 3.18],
  [0.38, 3.21],
  [0.4, 3.22],
  [0.41, 3.24],
  [0.41, 3.31],
  [0.39, 3.33],
  [0.36, 3.35],
  [0, 3.36],
]

function osRecursos(): Recursos {
  if (recursos) return recursos
  // o fuste canelado: vinte caneluras de aresta viva, afinando um pouco pra cima
  const fuste = new THREE.CylinderGeometry(0.265, RAIO_DO_FUSTE, 2.65, 80, 6, true).translate(0, 0.35 + 1.325, 0)
  const lugares = fuste.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < lugares.count; i++) {
    const x = lugares.getX(i)
    const z = lugares.getZ(i)
    const angulo = Math.atan2(z, x)
    const fator = 1 - 0.055 * Math.pow(Math.abs(Math.sin(10 * angulo)), 0.8)
    lugares.setXYZ(i, x * fator, lugares.getY(i), z * fator)
  }
  fuste.computeVertexNormals()
  const torno = (perfil: [number, number][]) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), 48)
  const coluna = mergeGeometries([torno(PERFIL_DA_BASE), fuste, torno(PERFIL_DO_CAPITEL)]) as THREE.BufferGeometry
  // os frisos dourados (no pé do fuste e no colarinho do capitel) e o colarinho de ferro com o olhal da corrente
  const anel = (raio: number, grossura: number, y: number) => new THREE.TorusGeometry(raio, grossura, 8, 48).rotateX(Math.PI / 2).translate(0, y, 0)
  const olhal = new THREE.TorusGeometry(0.05, 0.016, 8, 16).translate(OLHAL.x - 0.02, OLHAL.y, OLHAL.z)
  const aneis = mergeGeometries([anel(0.435, 0.02, 0.075), anel(0.305, 0.02, 3.045), anel(0.285, 0.03, OLHAL.y), olhal]) as THREE.BufferGeometry
  // a argola no chão (a roldana da corrente), em pé numa placa
  const argola = mergeGeometries([new THREE.TorusGeometry(0.07, 0.02, 8, 20).translate(0, 0.1, 0), new THREE.BoxGeometry(0.2, 0.03, 0.2).translate(0, 0.015, 0).toNonIndexed().setIndex(null)].map((g) => (g.index ? g.toNonIndexed() : g))) as THREE.BufferGeometry
  return (recursos = {
    coluna,
    aneis,
    argola,
    elo: new THREE.TorusGeometry(0.034, 0.011, 6, 12).scale(1, 1.6, 1),
    lasca: new THREE.DodecahedronGeometry(0.09, 0),
    pedra: texturaDaPedra(),
    materialDaPedra: {},
  })
}

/** A pedra na cor da peça (a armadura, sem o brilho do metal): clara nas brancas, escura nas pretas. */
function materialDaPedra(cor: 'w' | 'b'): THREE.MeshStandardMaterial {
  const r = osRecursos()
  return (r.materialDaPedra[cor] ??= new THREE.MeshStandardMaterial({ color: corDoPapel(materiaisDaPeca(cor).armadura), map: r.pedra, roughness: 0.82, metalness: 0.06 }))
}

/** A muralha, na cor da armadura da peça (um material por parte: cada uma esmaece sozinha). */
const materialDaMuralha = (cor: 'w' | 'b') => materialDaMuralhaNaCor(corDoPapel(materiaisDaPeca(cor).armadura))

/** Um objeto de cada material do Coliseu, pra `aquecerEfeitos` preparar os programas antes. */
export function objetosDoColiseuParaAquecer(): THREE.Object3D[] {
  const minima = new THREE.PlaneGeometry(0.01, 0.01)
  return [
    new THREE.Mesh(minima, materialDaPedra('w')),
    new THREE.InstancedMesh(minima, materialDaPedra('w'), 1),
    new THREE.InstancedMesh(minima, materiaisDaPeca('w').armadura, 1),
    new THREE.Mesh(minima, materialDaMuralha('w')),
  ]
}

interface Coluna {
  grupo: THREE.Group
  /** O pé dela, no chão, e pra onde ela cai (no chão). */
  base: THREE.Vector3
  queda: THREE.Vector3
  eixo: THREE.Vector3
  pivo: THREE.Vector3
  giroDeLado: THREE.Quaternion
  /** A argola no chão, do outro lado, por onde passa a corrente dela. */
  argola: THREE.Mesh
  noChao: THREE.Vector3
  /** A inclinação que a corrente já deu (só aumenta: a torre puxa, a coluna cede) e quando foi o último tranco. */
  inclinacao: number
  tranco: number
  /** O comprimento da corrente, do olhal à mão (de quando a torre a estica); a inclinação e o trecho do alto (do olhal à
   * argola) quando ela começa a tombar. */
  comprimento: number | null
  naQueda: number | null
  noAltoNaQueda: number | null
}

function criarColuna(cena: THREE.Object3D, cor: 'w' | 'b', base: THREE.Vector3, queda: THREE.Vector3, noChao: THREE.Vector3, rumo: THREE.Vector3): Coluna {
  const r = osRecursos()
  const grupo = new THREE.Group()
  const corpo = new THREE.Mesh(r.coluna, materialDaPedra(cor))
  const aneis = new THREE.Mesh(r.aneis, materiaisDaPeca(cor).coroa)
  corpo.castShadow = aneis.castShadow = true
  corpo.receiveShadow = true
  grupo.add(corpo, aneis)
  grupo.visible = false
  cena.add(grupo)
  const argola = new THREE.Mesh(r.argola, materiaisDaPeca(cor).armadura)
  argola.position.copy(noChao).setY(-0.3)
  // a argola de frente pra torre: a corrente passa por ela de lado e sobe
  argola.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), rumo)
  argola.visible = false
  cena.add(argola)
  // o pé da coluna logo abaixo do tampo das casas
  const pe = base.clone().setY(TAMPO - 0.01)
  return {
    grupo,
    base: pe,
    queda: queda.clone(),
    eixo: new THREE.Vector3().crossVectors(CIMA, queda).normalize(),
    pivo: pe.clone().addScaledVector(queda, RAIO_DA_BASE),
    // o +X da coluna (o olhal) pro lado em que ela cai
    giroDeLado: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), queda),
    argola,
    noChao: noChao.clone().setY(TAMPO),
    inclinacao: 0,
    tranco: -1e9,
    comprimento: null,
    naQueda: null,
    noAltoNaQueda: null,
  }
}

/** A coluna `abaixo` do chão (subindo), inclinada `angulo` pro lado em que cai, tremendo `treme`. */
function porColuna(c: Coluna, abaixo: number, angulo: number, treme: THREE.Vector3) {
  const giro = new THREE.Quaternion().setFromAxisAngle(c.eixo, angulo)
  c.grupo.quaternion.copy(giro).multiply(c.giroDeLado)
  c.grupo.position.copy(c.base).sub(c.pivo).applyQuaternion(giro).add(c.pivo).add(treme)
  c.grupo.position.y -= abaixo
  c.grupo.updateMatrixWorld(true)
}

const olhalDa = (c: Coluna) => c.grupo.localToWorld(OLHAL.clone())

/** Onde ficaria o olhal com a coluna de pé no lugar dela, inclinada `angulo` (a conta de `porColuna`). */
function olhalInclinado(c: Coluna, angulo: number): THREE.Vector3 {
  const giro = new THREE.Quaternion().setFromAxisAngle(c.eixo, angulo)
  return OLHAL.clone().applyQuaternion(c.giroDeLado).add(c.base).sub(c.pivo).applyQuaternion(giro).add(c.pivo)
}

/** Por onde a corrente passa na argola. */
const naArgola = (c: Coluna) => c.noChao.clone().setY(TAMPO + 0.1)

/** As correntes: elos instanciados, cada um virado 90° do anterior. */
interface Correntes {
  malha: THREE.InstancedMesh
}

function criarCorrentes(cena: THREE.Object3D, cor: 'w' | 'b'): Correntes {
  const malha = new THREE.InstancedMesh(osRecursos().elo, materiaisDaPeca(cor).armadura, 2 * ELOS_POR_CORRENTE)
  malha.frustumCulled = false
  malha.castShadow = true
  malha.count = 0
  cena.add(malha)
  return { malha }
}

const matriz = new THREE.Matrix4()
const giroDoElo = new THREE.Quaternion()
const torcao = new THREE.Quaternion().setFromAxisAngle(CIMA, Math.PI / 2)
const tamanhoDoElo = new THREE.Vector3()

/** Um pedaço da corrente de `a` a `b`, caindo `folga` no meio (uma parábola), sem passar do chão (deitado nele).
 * `enterrada(u)`, de 0 a 1, afunda o elo no chão (a parte que ainda não saiu dele); `abaixo` afunda tudo; `desvio`
 * empurra o ponto de lado (`lateral`, no chão, de través do pedaço) e pra cima, por onde ele está na corrente inteira
 * (`x`: 0 no olhal, 1 na argola, 2 na mão). */
interface PedacoDaCorrente {
  a: THREE.Vector3
  b: THREE.Vector3
  folga: number
  abaixo: number
  /** Onde o pedaço começa na corrente inteira. */
  x0: number
  enterrada?: (u: number) => number
  desvio?: (x: number) => { lateral: number; cima: number }
}

function pontoDoPedaco(p: PedacoDaCorrente, u: number, lateral: THREE.Vector3, alvo: THREE.Vector3): THREE.Vector3 {
  alvo.copy(p.a).lerp(p.b, u)
  alvo.y -= 4 * p.folga * u * (1 - u)
  if (p.desvio) {
    const { lateral: deLado, cima } = p.desvio(p.x0 + u)
    alvo.addScaledVector(lateral, deLado)
    alvo.y += cima
  }
  alvo.y = Math.max(alvo.y, TAMPO + 0.03)
  if (p.enterrada) alvo.y = THREE.MathUtils.lerp(alvo.y, -0.14, p.enterrada(u))
  alvo.y -= p.abaixo
  return alvo
}

const AMOSTRAS = 18

/** Põe os elos de uma corrente (os pedaços em ordem, do olhal à mão) a partir de `primeiro`, um a cada `PASSO_DO_ELO`
 * ao longo dela: presos no olhal, eles correm pela argola quando a coluna inclina e a mão puxa. Devolve quantos. */
function porCorrente(m: THREE.InstancedMesh, primeiro: number, pedacos: PedacoDaCorrente[]): number {
  const pontos: THREE.Vector3[] = []
  const arcos: number[] = []
  let total = 0
  for (const [n, pedaco] of pedacos.entries()) {
    const lateral = new THREE.Vector3().crossVectors(CIMA, pedaco.b.clone().sub(pedaco.a).setY(0))
    if (lateral.lengthSq() < 1e-8) lateral.set(1, 0, 0)
    lateral.normalize()
    for (let j = n === 0 ? 0 : 1; j <= AMOSTRAS; j++) {
      const ponto = pontoDoPedaco(pedaco, j / AMOSTRAS, lateral, new THREE.Vector3())
      if (pontos.length) total += ponto.distanceTo(pontos[pontos.length - 1])
      pontos.push(ponto)
      arcos.push(total)
    }
  }
  const quantos = Math.min(ELOS_POR_CORRENTE, Math.floor(total / PASSO_DO_ELO))
  let k = 0
  const lugar = new THREE.Vector3()
  const rumo = new THREE.Vector3()
  for (let i = 0; i < quantos; i++) {
    const s = (i + 0.5) * PASSO_DO_ELO
    while (k < arcos.length - 2 && arcos[k + 1] < s) k++
    const f = (s - arcos[k]) / Math.max(1e-6, arcos[k + 1] - arcos[k])
    lugar.copy(pontos[k]).lerp(pontos[k + 1], f)
    rumo.copy(pontos[k + 1]).sub(pontos[k])
    if (rumo.lengthSq() < 1e-10) rumo.set(0, 1, 0)
    giroDoElo.setFromUnitVectors(CIMA, rumo.normalize())
    if (i % 2) giroDoElo.multiply(torcao)
    tamanhoDoElo.setScalar(lugar.y < -0.03 ? 0 : 1)
    matriz.compose(lugar, giroDoElo, tamanhoDoElo)
    m.setMatrixAt(primeiro + i, matriz)
  }
  return quantos
}

/** A folga de uma corrente de comprimento `comprimento` entre dois pontos a `distancia` (a parábola de mesmo arco). */
const folgaDoArco = (comprimento: number, distancia: number) => Math.min(1.4, Math.sqrt(Math.max(0, (3 * distancia * (comprimento - distancia)) / 8)))

/** A muralha do coliseu em volta do tabuleiro, de pé na mesa: as partes sobem uma depois da outra, a partir do lado da
 * torre, e a que fica entre a câmera e a luta esmaece. */
interface ParteDaMuralha {
  malha: THREE.Mesh
  material: THREE.MeshStandardMaterial
  /** O meio dela em volta do tabuleiro (como o rumo das peças: 0 é +Z) e quanto ela espera pra subir. */
  angulo: number
  atraso: number
  opacidade: number
}

function criarMuralha(cena: THREE.Object3D, cor: 'w' | 'b', deOnde: number): ParteDaMuralha[] {
  return Array.from({ length: PARTES_DA_MURALHA }, (_, k) => {
    const material = materialDaMuralha(cor)
    const malha = new THREE.Mesh(geometriaDaParteDaMuralha(k), material)
    malha.rotation.y = (k * 2 * Math.PI) / PARTES_DA_MURALHA
    malha.position.y = MESA - ALTURA_DA_MURALHA - 0.05
    malha.receiveShadow = true
    malha.visible = false
    cena.add(malha)
    const angulo = ((k + 0.5) * 2 * Math.PI) / PARTES_DA_MURALHA
    return { malha, material, angulo, atraso: (MURALHA_EM_VOLTA * Math.abs(diferencaAngular(deOnde, angulo))) / Math.PI, opacidade: 1 }
  })
}

// --- o voo da peça: onde cabe no tabuleiro ---------------------------------------------------------------------------

/** Onde tudo fica, pro voo no `rumo` por `distancia`: onde a peça cai e para, as colunas (a da esquerda da torre e a da
 * direita), as argolas, pra onde cada uma cai e onde a torre pousa e termina. */
interface Lugares {
  pouso: THREE.Vector3
  deitada: THREE.Vector3
  lado: THREE.Vector3
  bases: [THREE.Vector3, THREE.Vector3]
  argolas: [THREE.Vector3, THREE.Vector3]
  quedas: [THREE.Vector3, THREE.Vector3]
  torreNoChao: THREE.Vector3
  torreNoFim: THREE.Vector3
}

function lugaresDoVoo(posVitima: THREE.Vector3, rumo: THREE.Vector3, distancia: number): Lugares {
  const lado = new THREE.Vector3().crossVectors(CIMA, rumo).normalize()
  const pouso = posVitima.clone().setY(0).addScaledVector(rumo, distancia)
  const deitada = pouso.clone().addScaledVector(rumo, DESLIZA)
  const em = (deLado: number, naFrente: number) => deitada.clone().addScaledVector(lado, deLado).addScaledVector(rumo, naFrente)
  // a coluna da esquerda (da torre) cai pra direita; a da direita, pra esquerda. A corrente de cada uma desce do alto dela
  // até a argola ao pé da outra
  const torreNoChao = pouso.clone().addScaledVector(rumo, -TORRE_ANTES)
  return {
    pouso,
    deitada,
    lado,
    bases: [em(AO_LADO, FAIXA), em(-AO_LADO, -FAIXA)],
    argolas: [em(-AO_LADO, FAIXA), em(AO_LADO, -FAIXA)],
    quedas: [lado.clone().negate(), lado.clone()],
    torreNoChao,
    torreNoFim: torreNoChao.clone().addScaledVector(rumo, -RECUO_DA_TORRE),
  }
}

/** Quanto um ponto passa do quadrado de meia largura `limite` em volta do meio do tabuleiro. */
const fora = (p: THREE.Vector3, limite: number) => Math.max(0, Math.abs(p.x) - limite) + Math.max(0, Math.abs(p.z) - limite)

/**
 * O voo da peça no tabuleiro (sem a arena, a luta tem de caber nele): no rumo da corrida e pela distância toda, se
 * couber; senão, desviado e mais curto. Fora do tabuleiro pesa muito (a peça, a torre e o pé das colunas nas casas ou
 * na borda; as colunas deitadas podem passar um pouco da borda). As outras peças não contam: elas saem do tabuleiro
 * enquanto ele vira coliseu (`moverOutras`).
 */
function escolherOVoo(posVitima: THREE.Vector3, frente: THREE.Vector3): { rumo: THREE.Vector3; desvio: number; distancia: number } {
  let melhor = { rumo: frente.clone(), desvio: 0, distancia: VOOS[0], custo: Infinity }
  for (const desvio of DESVIOS) {
    const rumo = frente.clone().applyAxisAngle(CIMA, desvio)
    for (const distancia of VOOS) {
      const l = lugaresDoVoo(posVitima, rumo, distancia)
      let saiu = fora(l.deitada, 3.55) + fora(l.pouso, 3.7) + fora(l.torreNoChao, 3.9) + fora(l.torreNoFim, 3.9)
      for (const ponto of [...l.bases, ...l.argolas]) saiu += fora(ponto, 4.25)
      for (const [i, base] of l.bases.entries()) saiu += fora(base.clone().addScaledVector(l.quedas[i], ALTURA_DA_COLUNA), 4.9)
      const custo = 1.2 * Math.abs(desvio) + 0.5 * (VOOS[0] - distancia) + 25 * saiu
      if (custo < melhor.custo - 1e-9) melhor = { rumo, desvio, distancia, custo }
    }
  }
  return melhor
}

// --- o Coliseu ----------------------------------------------------------------------------------------------------

export interface AvisosDoColiseu {
  aoBrilhar: (olhos: THREE.Vector3) => void
  /** Sem arma: a marreta surge nas costas, num brilho. */
  aoSurgirOMartelo: (onde: THREE.Vector3) => void
  aoSacar: () => void
  aoPisar: () => void
  aoSaltar: (pes: THREE.Vector3) => void
  /** O ar do martelo passando por baixo (`forca` de 0 a 1): o golpe saindo. */
  aoBalancar: (ponto: THREE.Vector3, eixo: THREE.Vector3, forca: number) => void
  /** O martelo no peito da peça; `rumo`, pra onde ela voa. */
  aoAcertar: (peito: THREE.Vector3, rumo: THREE.Vector3) => void
  aoVoo: (voo: VooDoNocaute) => void
  aoRastro: (ponto: THREE.Vector3, velocidade: THREE.Vector3) => void
  /** O tabuleiro vira coliseu: a muralha começa a subir em volta dele. */
  aoErguerAMuralha: () => void
  /** Cada uma das outras peças afundando na casa dela, e voltando no fim. */
  aoTirarUmaPeca: (onde: THREE.Vector3) => void
  aoVoltarUmaPeca: (onde: THREE.Vector3) => void
  /** A torre pousa batendo o martelo no chão (`onde`, a cabeça dele). */
  aoPousarATorre: (onde: THREE.Vector3) => void
  aoPousarAVitima: (onde: THREE.Vector3) => void
  aoGuardar: () => void
  /** Sem arma: a marreta some nas costas. */
  aoSumirOMartelo: (onde: THREE.Vector3) => void
  aoErguerColunas: (bases: THREE.Vector3[]) => void
  /** A câmera passa a olhar as duas colunas de frente. */
  aoEnquadrar: (pontos: THREE.Vector3[], rumo: THREE.Vector3) => void
  aoColunasDePe: (bases: THREE.Vector3[]) => void
  aoAgarrar: (maos: THREE.Vector3[]) => void
  /** A corrente saindo do chão em `ponto` (a poeira corre por ela). */
  aoArrancar: (ponto: THREE.Vector3) => void
  aoEsticar: () => void
  /** Cada puxão: a coluna da corrente puxada range e inclina. */
  aoPuxar: (numero: number, topos: THREE.Vector3[], bases: THREE.Vector3[]) => void
  /** O último puxão: elas passam do ponto (o impulso). */
  aoTombar: (topos: THREE.Vector3[]) => void
  /** O ar empurrado pela coluna caindo. */
  aoVentoDaQueda: (centro: THREE.Vector3, raio: number, eixo: THREE.Vector3, forca: number) => void
  /** As colunas em cima da peça: o golpe que decide. `meio` é o peito dela; `pontos`, onde cada coluna bate. */
  aoEsmagar: (meio: THREE.Vector3, pontos: THREE.Vector3[]) => void
  aoAfundar: (pontos: THREE.Vector3[]) => void
  aoTerminar: () => void
}

interface Tempos {
  corrida: number
  pulo: number
  acerto: number
  pousoT: number
  pousoV: number
  muralha: number
  colunas: number
  guarda: number
  abaixa: number
  agarra: number
  arranca: number
  estica: number
  tomba: number
  esmaga: number
  afunda: number
  fim: number
}

/** A passada num instante: o quanto o corpo desce e o lugar de cada pé (pra frente e pra cima, no tamanho do modelo). */
interface Passada {
  agacha: number
  esquerdo: [number, number]
  direito: [number, number]
  /** De 0 a 1 no passo de agora (0, um pé pisando). */
  fase: number
}

interface Coliseu {
  torre: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  cor: 'w' | 'b'
  inicio: number
  tempos: Tempos
  escala: number
  /** A altura em que as peças pisam. */
  chao: number
  /** A corrida: o começo e a frente (da torre pra peça), no chão. */
  origem: THREE.Vector3
  frente: THREE.Vector3
  /** O voo (o resto da luta segue ele) e a esquerda dele; o rumo do golpe (a frente virada parte do desvio do voo). */
  rumo: THREE.Vector3
  ladoDoRumo: THREE.Vector3
  golpe: THREE.Vector3
  rumoDaCorrida: number
  desvio: number
  desvioNoGolpe: number
  /** O caminho da torre: o recuo, onde ela pula, onde acerta e onde pousa. */
  recuo: number
  sPulo: number
  noPulo: THREE.Vector3
  noAcerto: THREE.Vector3
  torreNoChao: THREE.Vector3
  /** A altura do pulo no acerto (o ponto da arma que encosta, na altura do peito). */
  alturaDoPulo: number
  /** A vítima: onde estava, o giro de frente pro golpe e o de frente pra torre depois do voo, onde cai e onde para. */
  posVitima: THREE.Vector3
  giroDaVitima: THREE.Quaternion
  giroNoVoo: THREE.Quaternion
  pouso: THREE.Vector3
  deitada: THREE.Vector3
  alturaDaVitima: number
  meioDaVitima: number
  ossosDaTorre: OssoSalvo[]
  ossosDaVitima: OssoSalvo[]
  martelo: THREE.Group
  /** Como a arma acerta: com a face, de chapa (o machado) ou com o cabo (a maça). */
  golpeDaArma: GolpeDaArma
  /** A torre não tinha arma: a marreta é só da habilidade (surge e some num brilho). */
  marteloDaHabilidade: boolean
  marteloNaMao: boolean
  colunas: [Coluna, Coluna]
  correntes: Correntes
  muralha: ParteDaMuralha[]
  esmagada: { pose: OssoSalvo[]; escala: THREE.Vector3; altura: number } | null
  marcos: Set<string>
  ultimoRastro: { ponto: THREE.Vector3; t: number } | null
  /** Os pés que já pisaram na corrida, e a passada e o agachar no último quadro dela (de onde o pulo sai). */
  passos: number
  passada: Passada | null
  agachaNaCorrida: number
  /** O último quadro, pro esmaecer da muralha. */
  ultimoQuadro: number
  /** As outras peças, que saem do tabuleiro: a altura de cada uma e quanto ela espera pra afundar e pra voltar. */
  outras: { peca: THREE.Object3D; altura: number; atraso: number }[]
  continua: () => boolean
  avisos: AvisosDoColiseu
}

const coliseus = new Set<Coliseu>()

/** O quanto a peça andou `ms` depois de sair correndo (acelerando até a velocidade), sem passar de `ate`. */
function andado(escala: number, ms: number, ate: number): number {
  const v = (VELOCIDADE * escala) / 1000
  const t = Math.max(0, ms)
  const andou = t <= ACELERA_MS ? (v * t * t) / (2 * ACELERA_MS) : (v * ACELERA_MS) / 2 + v * (t - ACELERA_MS)
  return Math.min(ate, andou)
}

function duracaoDaCorrida(corrida: number, escala: number): number {
  if (corrida <= 0) return 0
  const v = (VELOCIDADE * escala) / 1000
  const acelerando = (v * ACELERA_MS) / 2
  if (corrida <= acelerando) return Math.sqrt((2 * corrida * ACELERA_MS) / v)
  return ACELERA_MS + (corrida - acelerando) / v
}

/** A altura da peça (dos pés ao alto da cabeça), pelo osso da cabeça. */
function alturaDaPeca(peca: THREE.Object3D): number {
  peca.updateWorldMatrix(true, true)
  const cabeca = ossoRPG(peca, 'Head')
  if (!cabeca) return 0.85 * peca.scale.y
  return (cabeca.getWorldPosition(new THREE.Vector3()).y - peca.getWorldPosition(new THREE.Vector3()).y) * 1.15
}

/** As outras peças no tabuleiro (as que estão à vista), a mais perto da torre primeiro. Paradas até o fim: sem gesto. */
function outrasPecas(torre: THREE.Object3D, vitima: THREE.Object3D): Coliseu['outras'] {
  const pecas = (vitima.parent?.children ?? []).filter((peca) => peca !== torre && peca !== vitima && peca.visible && peca.userData.tipo !== undefined)
  const longe = Math.max(1e-6, ...pecas.map((peca) => peca.position.distanceTo(torre.position)))
  return pecas.map((peca) => {
    peca.userData.foraDoColiseu = true
    return { peca, altura: peca.position.y, atraso: (OUTRAS_EM_VOLTA * peca.position.distanceTo(torre.position)) / longe }
  })
}

export function coliseu(torre: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: 'w' | 'b', continua: () => boolean, avisos: AvisosDoColiseu) {
  voltarAoDescanso(vitima)
  novaSequenciaRPG(vitima)
  mostrarEspadaRPG(vitima, false)
  const escala = torre.scale.x
  const chao = torre.position.y
  const origem = torre.position.clone().setY(0)
  const posVitima = vitima.position.clone()
  const frente = new THREE.Vector3(posVitima.x - origem.x, 0, posVitima.z - origem.z)
  const distancia = frente.length()
  if (distancia > 1e-4) frente.divideScalar(distancia)
  else frente.set(0, 0, 1).applyQuaternion(torre.quaternion).setY(0).normalize()
  // o voo: no rumo da corrida, se couber no tabuleiro; senão, desviado pra dentro e longe das outras peças. O golpe já
  // vem um tanto no rumo do voo: a torre pula meio de lado
  const voo = escolherOVoo(posVitima, frente)
  // onde a arma pega: o ponto dela que encosta (a cabeça, ou o cabo da maça) na pose do acerto, na frente do peito da
  // peça, na altura dele
  const arma = String(torre.userData.arma ?? 'nenhuma')
  const comoBate = golpeDaArma(arma)
  const contato = contatoNa(comoBate.noPeito, comoBate)
  const alturaDaVitima = alturaDaPeca(vitima)
  const peito = ALTURA_DO_PEITO * alturaDaVitima
  const alturaDoPulo = Math.max(comoBate.puloMinimo * escala, peito - contato.y * escala)
  const alcance = (contato.z + comoBate.folga) * escala + bordaDaVitima(vitima, torre) * vitima.scale.x
  // o golpe desviado pede a torre do outro lado da peça: com a peça na beira, desvia menos, pra ela não pular de fora do
  // tabuleiro (sem desvio, ela acerta da linha da corrida, de onde veio)
  const acertoCom = (desvio: number) => posVitima.clone().setY(0).addScaledVector(frente.clone().applyAxisAngle(CIMA, desvio), -alcance)
  let desvioNoGolpe = DESVIO_NO_GOLPE * voo.desvio
  while (Math.abs(desvioNoGolpe) > 0.02 && fora(acertoCom(desvioNoGolpe), 3.9) > 0) desvioNoGolpe *= 0.7
  if (fora(acertoCom(desvioNoGolpe), 3.9) > 0) desvioNoGolpe = 0
  const golpe = frente.clone().applyAxisAngle(CIMA, desvioNoGolpe)
  const noAcerto = acertoCom(desvioNoGolpe)
  // o pulo cobre o fim; perto demais, a torre recua antes pra tomar distância
  const sPulo = distancia - alcance * Math.cos(desvioNoGolpe) - PULO * escala
  const recuo = Math.max(0, -sPulo)
  const corrida = Math.max(0, sPulo)
  const comeco = PREPARO + (recuo > 0 ? RECUO_MS + (200 * recuo) / escala : 0)
  const pulo = Math.max(comeco + duracaoDaCorrida(corrida, escala), SACADA_ATE + 40)
  const acerto = pulo + PULO_MS
  const pousoT = acerto + VOO_DA_TORRE
  const pousoV = acerto + VOO_DA_VITIMA
  // a muralha e as colunas sobem enquanto a torre corre (as colunas, antes do pulo)
  const muralha = Math.max(BRILHO + 40, comeco - MURALHA_ANTES)
  const colunas = Math.max(muralha + OUTRAS_EM_VOLTA + OUTRAS_SOMEM_MS + 20, pulo - COLUNAS_MS + 150)
  const guarda = pousoT + GUARDA_DEPOIS
  const abaixa = Math.max(pousoV + 900, colunas + COLUNAS_MS + 250, guarda + ERGUE_MS + COSTAS_MS + LARGA_MS + 60)
  const agarra = abaixa + ABAIXA_MS
  const arranca = agarra + ARRANCA_MS
  const estica = arranca + ESTICA_MS
  const tomba = estica + PUXADAS * PUXADA_MS
  const esmaga = tomba + QUEDA_MS
  const afunda = esmaga + FICA_MS
  const fim = afunda + Math.max(AFUNDA_MS, 200 + MURALHA_DESCE_MS, OUTRAS_VOLTAM_DEPOIS + OUTRAS_EM_VOLTA + OUTRAS_VOLTAM_MS) + 100
  const tempos: Tempos = { corrida: comeco, pulo, acerto, pousoT, pousoV, muralha, colunas, guarda, abaixa, agarra, arranca, estica, tomba, esmaga, afunda, fim }
  const lugares = lugaresDoVoo(posVitima, voo.rumo, voo.distancia)
  const colunasDaTorre: [Coluna, Coluna] = [0, 1].map((i) => criarColuna(cena, cor, lugares.bases[i], lugares.quedas[i], lugares.argolas[i], voo.rumo)) as [Coluna, Coluna]
  const martelo = criarMarreta(cor, ARMAS_DA_TORRE.includes(arma) ? arma : 'marreta')
  martelo.visible = false
  torre.add(martelo)
  torre.userData.poseDeHabilidade = true
  vitima.userData.poseDeHabilidade = true
  const sPuloNaLinha = Math.max(-recuo, sPulo)
  coliseus.add({
    torre,
    vitima,
    cena,
    cor,
    inicio: agoraDoJogo(),
    tempos,
    escala,
    chao,
    origem,
    frente,
    rumo: voo.rumo,
    ladoDoRumo: lugares.lado,
    golpe,
    rumoDaCorrida: Math.atan2(frente.x, frente.z),
    desvio: voo.desvio,
    desvioNoGolpe,
    recuo,
    sPulo: sPuloNaLinha,
    noPulo: origem.clone().addScaledVector(frente, sPuloNaLinha),
    noAcerto,
    torreNoChao: lugares.torreNoChao,
    alturaDoPulo,
    posVitima,
    // a vítima vira de frente pro golpe; no voo, vira pra torre
    giroDaVitima: giroNoRumo(golpe.clone().negate()),
    giroNoVoo: giroNoRumo(voo.rumo.clone().negate()),
    pouso: lugares.pouso,
    deitada: lugares.deitada,
    alturaDaVitima,
    meioDaVitima: 0.45 * alturaDaVitima,
    ossosDaTorre: [],
    ossosDaVitima: [],
    martelo,
    golpeDaArma: comoBate,
    marteloDaHabilidade: !ARMAS_DA_TORRE.includes(arma),
    marteloNaMao: false,
    colunas: colunasDaTorre,
    correntes: criarCorrentes(cena, cor),
    // a muralha sobe primeiro do lado de onde a torre sai
    muralha: criarMuralha(cena, cor, Math.atan2(origem.x, origem.z)),
    esmagada: null,
    marcos: new Set(),
    ultimoRastro: null,
    passos: 0,
    passada: null,
    agachaNaCorrida: 0.035,
    ultimoQuadro: agoraDoJogo(),
    outras: outrasPecas(torre, vitima),
    continua,
    avisos,
  })
}

function primeiraVez(c: Coliseu, marco: string, t: number, quando: number): boolean {
  if (t < quando || c.marcos.has(marco)) return false
  c.marcos.add(marco)
  return true
}

// --- a torre --------------------------------------------------------------------------------------------------------

/** A passada com `passos` andados (inteiro: um pé pisando; o direito nos pares, o esquerdo nos ímpares). */
function passadaEm(passos: number): Passada {
  const pe = (desde: number): [number, number] => {
    const q = (((passos - desde) % 2) + 2) % 2
    // no chão, o pé fica parado no mundo e o corpo passa por cima dele
    if (q < PISADA) return [PE_ALCANCA - (2 * PE_ALCANCA * q) / PISADA, 0]
    // no ar, sai atrás, o calcanhar sobe e o joelho leva o pé à frente pelo alto
    const w = (q - PISADA) / (2 - PISADA)
    return [-PE_ALCANCA + 2 * PE_ALCANCA * suave(w), PE_SOBE * Math.pow(Math.sin(Math.PI * w), 1.3)]
  }
  const fase = passos - Math.floor(passos)
  const agacha =
    fase < PISADA
      ? AGACHA_NO_PISO + (AGACHA_NO_MEIO - AGACHA_NO_PISO) * Math.sin((Math.PI * fase) / PISADA)
      : AGACHA_NO_PISO - (AGACHA_NO_PISO - AGACHA_NO_AR) * Math.sin((Math.PI * (fase - PISADA)) / (1 - PISADA))
  return { agacha, direito: pe(0), esquerdo: pe(1), fase }
}

/** O rumo da torre: o da corrida; no pulo, vira parte do desvio do voo (o golpe), e no ar o resto. */
function rumoDaTorre(c: Coliseu, t: number): number {
  const { tempos } = c
  return c.rumoDaCorrida + c.desvioNoGolpe * sobe(t, tempos.pulo, tempos.pulo + 0.7 * PULO_MS) + (c.desvio - c.desvioNoGolpe) * sobe(t, tempos.acerto, tempos.pousoT)
}

/** O martelo num instante: o lugar dele na mão (null nas costas), o cabo que a mão direita segura ou procura, o tronco,
 * o quanto cada mão segue o cabo e onde a direita pega. Null fora do golpe. */
interface QuadroDoMartelo {
  naMao: LugarDaArma | null
  cabo: LugarDaArma
  tronco: number
  direita: number
  esquerda: number
  pegada: number
}

function quadroDoMartelo(c: Coliseu, t: number, balanco: number): QuadroDoMartelo | null {
  const { tempos } = c
  const costas = lugarNasCostas(c.torre)
  const golpe = c.golpeDaArma
  const de = golpe.deLado
  if (t < SACA_DE) return null
  if (t < ALCANCA_ATE) {
    // sem arma, a marreta surge já nas costas, num brilho, pra mão ir buscar
    return { naMao: c.marteloDaHabilidade ? costas : null, cabo: costas, tronco: 0, direita: sobe(t, SACA_DE, ALCANCA_ATE), esquerda: 0, pegada: PEGADA_NAS_COSTAS }
  }
  if (t < SACADA_ATE) {
    const u = sobe(t, ALCANCA_ATE, SACADA_ATE)
    const lugar = entreLugares(costas, lugarDa(CARREGA, de), u, true)
    return { naMao: lugar, cabo: lugar, tronco: CARREGA.tronco * u, direita: 1, esquerda: suave(Math.min(1, Math.max(0, (u - 0.55) / 0.45))), pegada: THREE.MathUtils.lerp(PEGADA_NAS_COSTAS, PEGADA_MAO_DIREITA, u) }
  }
  const segurando = (lugar: LugarDaArma, tronco: number, pegada = PEGADA_MAO_DIREITA): QuadroDoMartelo => ({ naMao: lugar, cabo: lugar, tronco, direita: 1, esquerda: 1, pegada })
  if (t < tempos.pulo) {
    // correndo, o martelo balança com a passada
    const lugar = lugarDa(CARREGA, de)
    lugar.pos.y += 0.015 * balanco
    return segurando(lugar, CARREGA.tronco)
  }
  if (t < tempos.acerto) {
    const u = fracao(t, tempos.pulo, tempos.acerto)
    if (u < ARMA_ATRAS) {
      const { lugar, tronco } = entrePoses(CARREGA, golpe.atras, suave(u / ARMA_ATRAS), de)
      return segurando(lugar, tronco, THREE.MathUtils.lerp(PEGADA_MAO_DIREITA, golpe.pegada, suave(u / ARMA_ATRAS)))
    }
    // o balanço acelera até o peito
    const w = Math.pow((u - ARMA_ATRAS) / (1 - ARMA_ATRAS), 1.6)
    const { lugar, tronco } = w < 0.5 ? entrePoses(golpe.atras, golpe.embaixo, w / 0.5, de) : entrePoses(golpe.embaixo, golpe.noPeito, (w - 0.5) / 0.5, de)
    return segurando(lugar, tronco, golpe.pegada)
  }
  if (t < tempos.acerto + SEGUE_MS) {
    const u = fracao(t, tempos.acerto, tempos.acerto + SEGUE_MS)
    const { lugar, tronco } = entrePoses(golpe.noPeito, NO_ALTO, 1 - (1 - u) * (1 - u), de)
    return segurando(lugar, tronco, THREE.MathUtils.lerp(golpe.pegada, PEGADA_MAO_DIREITA, suave(u)))
  }
  if (t < tempos.pousoT) {
    const u = fracao(t, tempos.acerto + SEGUE_MS, tempos.pousoT)
    const { lugar, tronco } = entrePoses(NO_ALTO, NO_CHAO, u * u * u, de)
    return segurando(lugar, tronco)
  }
  const ergue = tempos.guarda
  if (t < ergue) {
    // batido no chão, o cabo ainda treme
    const lugar = lugarDa(NO_CHAO, de)
    lugar.giro.multiply(new THREE.Quaternion().setFromAxisAngle(LADO, 0.05 * Math.exp(-(t - tempos.pousoT) / 90) * Math.sin((t - tempos.pousoT) / 22)))
    return segurando(lugar, NO_CHAO.tronco * (1 - 0.4 * sobe(t, tempos.pousoT + 150, ergue)))
  }
  if (t < ergue + ERGUE_MS) {
    const { lugar, tronco } = entrePoses(NO_CHAO, ERGUIDO, sobe(t, ergue, ergue + ERGUE_MS), de)
    return segurando(lugar, tronco * 0.6)
  }
  if (t < ergue + ERGUE_MS + COSTAS_MS) {
    const u = sobe(t, ergue + ERGUE_MS, ergue + ERGUE_MS + COSTAS_MS)
    const lugar = entreLugares(lugarDa(ERGUIDO, de), costas, u, true)
    return { naMao: lugar, cabo: lugar, tronco: ERGUIDO.tronco * 0.6 * (1 - u), direita: 1, esquerda: 1 - suave(Math.min(1, u / 0.4)), pegada: THREE.MathUtils.lerp(PEGADA_MAO_DIREITA, PEGADA_NAS_COSTAS, u) }
  }
  const largou = fracao(t, ergue + ERGUE_MS + COSTAS_MS, ergue + ERGUE_MS + COSTAS_MS + LARGA_MS)
  if (largou < 1) return { naMao: null, cabo: costas, tronco: 0, direita: 1 - suave(largou), esquerda: 0, pegada: PEGADA_NAS_COSTAS }
  return null
}

/** Troca o martelo de lugar: o da mão aparece e o das costas some, ou o contrário. */
function marteloNaMao(c: Coliseu, naMao: boolean) {
  if (c.marteloNaMao === naMao) return
  c.marteloNaMao = naMao
  c.martelo.visible = naMao
  const costas = c.torre.userData.armaDaTorreNasCostas as ArmaDaTorreNasCostas | undefined
  for (const malha of costas?.malhas ?? []) malha.visible = !naMao
}

/** Os recuos da torre nas correntes, cada um dado em dois passos (de, até e quanto, no tamanho do modelo): o de esticar
 * e, depois de cada puxão, o de segurar o que puxou. */
function recuosDaTorre(c: Coliseu): [number, number, number][] {
  const { tempos } = c
  const recuos: [number, number, number][] = [[tempos.arranca + 50, tempos.estica - 80, 0.2]]
  for (let i = 0; i < PUXADAS; i++) {
    const de = tempos.estica + i * PUXADA_MS
    recuos.push([de + 0.55 * PUXADA_MS, de + 0.9 * PUXADA_MS, PASSO_ATRAS])
  }
  return recuos
}

/** Quanto a torre recuou depois do pouso (no tamanho do modelo): os passos das correntes, o último puxão e o tropeço
 * quando as colunas cedem (esses dois, arrastando os pés). */
function recuoNoPuxao(c: Coliseu, t: number): number {
  const { tempos } = c
  let recuo = 0
  for (const [de, ate, quanto] of recuosDaTorre(c)) recuo += quanto * sobe(t, de, ate)
  recuo += 0.16 * sobe(t, tempos.tomba, tempos.tomba + 200)
  recuo += 0.09 * sobe(t, tempos.tomba + 0.55 * QUEDA_MS, tempos.esmaga + 250)
  return recuo
}

/** Os pés nos recuos: o de trás (o direito) vai primeiro e o da frente depois; cada um fica parado no chão enquanto não
 * é a vez dele. O quanto cada pé fica à frente do lugar dele no corpo e o quanto sobe. */
function pesNosRecuos(c: Coliseu, t: number): { esquerdo: [number, number]; direito: [number, number] } {
  const esquerdo: [number, number] = [0, 0]
  const direito: [number, number] = [0, 0]
  for (const [de, ate, quanto] of recuosDaTorre(c)) {
    const meio = (de + ate) / 2
    const recuo = quanto * sobe(t, de, ate)
    direito[0] += recuo - quanto * sobe(t, de, meio)
    esquerdo[0] += recuo - quanto * sobe(t, meio, ate)
    direito[1] += 0.045 * Math.sin(Math.PI * fracao(t, de, meio))
    esquerdo[1] += 0.045 * Math.sin(Math.PI * fracao(t, meio, ate))
  }
  return { esquerdo, direito }
}

/** A pose dos puxões: o tronco, quanto agacha e onde vão as mãos (no espaço da torre). */
function puxando(c: Coliseu, t: number, agora: number): { tronco: number; agacha: number; esquerda: THREE.Vector3; direita: THREE.Vector3 } {
  const { tempos } = c
  const esquerda = new THREE.Vector3(0.1, 0.4, 0.15)
  const direita = new THREE.Vector3(-0.1, 0.38, 0.12)
  let tronco = -0.28 * sobe(t, tempos.arranca, tempos.estica)
  let agacha = 0.05 * sobe(t, tempos.arranca, tempos.estica)
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  for (let i = 0; i < PUXADAS; i++) {
    const q = (t - (tempos.estica + i * PUXADA_MS)) / PUXADA_MS
    if (q < 0) continue
    // no passo pra trás depois do puxão, as duas mãos ficam onde estavam (no mundo): no corpo, vão à frente
    const passo = PASSO_ATRAS * sobe(q, 0.55, 0.9)
    esquerda.z += passo
    direita.z += passo
    // a mão da vez vai à frente pela corrente (que afrouxa), agarra e puxa de uma vez com o corpo todo, e segura, tremendo
    const daVez = i % 2 === 0 ? esquerda : direita
    const alcanca = sobe(q, 0, 0.3) * (1 - sobe(q, 0.3, 0.45))
    const puxa = sobe(q, 0.3, 0.45)
    daVez.z += ALCANCA * alcanca - PUXA * puxa
    daVez.y += 0.03 * alcanca
    if (q < 1) {
      const solta = 1 - sobe(q, 0.6, 1)
      tronco += 0.12 * alcanca - 0.22 * puxa * solta
      agacha += 0.02 * puxa * solta
      if (q > 0.45) tronco += (acaso(desenho + i) - 0.5) * 0.04 * solta
    }
  }
  // o último: as duas mãos nos quadris, o corpo todo pra trás; quando as colunas cedem, ele se endireita
  const ultimo = sobe(t, tempos.tomba, tempos.tomba + 180) * (1 - sobe(t, tempos.tomba + 0.55 * QUEDA_MS, tempos.esmaga + 600))
  esquerda.lerp(new THREE.Vector3(0.12, 0.3, -0.02), ultimo)
  direita.lerp(new THREE.Vector3(-0.12, 0.3, -0.04), ultimo)
  tronco = THREE.MathUtils.lerp(tronco, -0.7, ultimo)
  agacha += 0.04 * ultimo
  if (t > tempos.tomba + 0.55 * QUEDA_MS) {
    const solta = sobe(t, tempos.tomba + 0.55 * QUEDA_MS, tempos.esmaga + 1000)
    tronco *= 1 - solta
    agacha *= 1 - solta
  }
  return { tronco, agacha, esquerda, direita }
}

function girarTronco(peca: THREE.Object3D, angulo: number) {
  if (Math.abs(angulo) < 1e-4) return
  const giro = new THREE.Quaternion().setFromAxisAngle(LADO.clone().transformDirection(peca.matrixWorld), angulo / 2)
  for (const nome of ['Spine', 'Spine1']) {
    const osso = ossoRPG(peca, nome)
    if (osso) girarOssoNoMundo(osso, giro)
  }
}

function posarTorre(c: Coliseu, t: number, agora: number) {
  const { torre, tempos, escala } = c
  // o lugar: o recuo, a corrida, o pulo, o voo depois do acerto e o pouso (e o recuo dos puxões)
  const lugar = new THREE.Vector3()
  let altura = 0
  let agacha = 0
  let passada: Passada | null = null
  let entra = 0
  if (t < tempos.corrida) {
    let s = 0
    if (c.recuo > 0) {
      const u = fracao(t, 40, tempos.corrida)
      s = -c.recuo * suave(u)
      altura = 0.09 * escala * Math.sin(Math.PI * u)
    }
    lugar.copy(c.origem).addScaledVector(c.frente, s)
    agacha = 0.035 * sobe(t, 0, PREPARO)
  } else if (t < tempos.pulo) {
    const andou = andado(escala, t - tempos.corrida, c.sPulo + c.recuo)
    lugar.copy(c.origem).addScaledVector(c.frente, andou - c.recuo)
    // a passada começa no meio de um passo, com o pé direito no chão, e entra aos poucos
    entra = sobe(t, tempos.corrida, tempos.corrida + 260)
    const passos = andou / (PASSO * escala) + PISADA / 2
    passada = passadaEm(passos)
    if (entra > 0.5 && Math.floor(passos) > c.passos) {
      c.passos = Math.floor(passos)
      c.avisos.aoPisar()
    }
    agacha = THREE.MathUtils.lerp(0.035, passada.agacha, entra)
    c.passada = passada
    c.agachaNaCorrida = agacha
    agacha += 0.05 * sobe(t, tempos.pulo - 90, tempos.pulo)
  } else if (t < tempos.acerto) {
    const u = fracao(t, tempos.pulo, tempos.acerto)
    lugar.copy(c.noPulo).lerp(c.noAcerto, u)
    altura = c.alturaDoPulo * (1 - (1 - u) * (1 - u))
    agacha = (c.agachaNaCorrida + 0.05) * (1 - sobe(u, 0, 0.2))
  } else if (t < tempos.pousoT) {
    const u = fracao(t, tempos.acerto, tempos.pousoT)
    lugar.copy(c.noAcerto).lerp(c.torreNoChao, u)
    altura = c.alturaDoPulo * (1 - u * u) + 0.25 * escala * 4 * u * (1 - u)
  } else {
    lugar.copy(c.torreNoChao).addScaledVector(c.rumo, -recuoNoPuxao(c, t) * escala)
    // o pouso pesado, agachado, levantando devagar; e o agachar pra pegar as correntes
    agacha = 0.15 * (1 - sobe(t, tempos.pousoT + 60, tempos.pousoT + 700)) + 0.17 * sobe(t, tempos.abaixa, tempos.agarra) * (1 - sobe(t, tempos.agarra + 100, tempos.arranca))
  }
  const noChao = t >= tempos.pousoT
  const puxa = noChao ? puxando(c, t, agora) : null
  if (puxa) agacha += puxa.agacha
  torre.position.copy(lugar)
  torre.position.y = c.chao + altura - agacha * escala
  // só em volta do eixo de cima (ver `endireitarRumo`)
  torre.rotation.set(0, rumoDaTorre(c, t), 0)
  torre.updateWorldMatrix(true, true)
  const noMundo = (v: THREE.Vector3) => torre.localToWorld(v.clone())

  // o martelo (vai na frente de tudo: o lugar das costas sai do peito do clipe, antes de o tronco inclinar)
  const quadro = quadroDoMartelo(c, t, passada ? Math.cos(2 * Math.PI * passada.fase) * entra : 0)
  if (quadro?.naMao) {
    c.martelo.position.copy(quadro.naMao.pos)
    c.martelo.quaternion.copy(quadro.naMao.giro)
  }
  const tinha = c.marteloNaMao
  marteloNaMao(c, Boolean(quadro?.naMao))
  if (!tinha && c.marteloNaMao && !c.marteloDaHabilidade) c.avisos.aoSacar()
  if (tinha && !c.marteloNaMao && !c.marteloDaHabilidade) c.avisos.aoGuardar()
  if (tinha && !c.marteloNaMao && c.marteloDaHabilidade) c.avisos.aoSumirOMartelo(noMundo(lugarNasCostas(torre).pos))
  if (!tinha && c.marteloNaMao && c.marteloDaHabilidade && t < ALCANCA_ATE) c.avisos.aoSurgirOMartelo(noMundo(lugarNasCostas(torre).pos))

  // o tronco: inclinado pra frente correndo (e mais um pouco a cada pisada); o do martelo; o de agachar pras correntes e
  // o dos puxões
  let tronco = quadro ? quadro.tronco : 0
  if (passada) tronco += entra * (0.15 + (passada.fase < PISADA ? 0.05 * Math.sin((Math.PI * passada.fase) / PISADA) : 0))
  tronco += 0.6 * sobe(t, tempos.abaixa, tempos.agarra) * (1 - sobe(t, tempos.agarra + 100, tempos.arranca))
  if (puxa) tronco += puxa.tronco
  girarTronco(torre, tronco)
  // olhando as colunas, de pé dos dois lados da peça: a cabeça pra cima
  const olha = sobe(t, tempos.pousoT + 350, tempos.pousoT + 800) * (1 - sobe(t, tempos.abaixa - 100, tempos.abaixa + 200))
  const pescoco = ossoRPG(torre, 'Neck')
  if (pescoco && olha > 0.001) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(LADO.clone().transformDirection(torre.matrixWorld), -0.35 * olha))

  // as pernas
  const pe = (x: number, y: number, z: number) => noMundo(new THREE.Vector3(x, y, z))
  if (t < tempos.corrida) {
    const noAr = c.recuo > 0 && altura > 0.01
    levarPernaAte(torre, 'Left', pe(0.06, agacha + (noAr ? 0.05 : 0), 0.03), 1)
    levarPernaAte(torre, 'Right', pe(-0.06, agacha + (noAr ? 0.05 : 0), -0.03), 1)
  } else if (passada) {
    const esquerdo = [THREE.MathUtils.lerp(0.03, passada.esquerdo[0], entra), passada.esquerdo[1] * entra]
    const direito = [THREE.MathUtils.lerp(-0.03, passada.direito[0], entra), passada.direito[1] * entra]
    levarPernaAte(torre, 'Left', pe(THREE.MathUtils.lerp(0.06, 0.05, entra), agacha + esquerdo[1], esquerdo[0]), 1)
    levarPernaAte(torre, 'Right', pe(THREE.MathUtils.lerp(-0.06, -0.05, entra), agacha + direito[1], direito[0]), 1)
  } else if (t < tempos.pousoT) {
    // no ar: o joelho esquerdo sobe e a perna direita vai pra trás; perto do pouso, as duas descem pro chão
    const u = fracao(t, tempos.pulo, tempos.pousoT)
    const estende = sobe(t, tempos.pousoT - 220, tempos.pousoT)
    const esquerdo = new THREE.Vector3(0.07, 0.18, 0.1).lerp(new THREE.Vector3(0.09, 0.02, 0.12), estende)
    const direito = new THREE.Vector3(-0.07, 0.12, -0.15).lerp(new THREE.Vector3(-0.09, 0.02, -0.1), estende)
    const recolhe = sobe(u, 0, 0.15)
    // saindo do chão de onde a corrida deixou os pés
    const [ze, ye] = c.passada?.esquerdo ?? [0.03, 0]
    const [zd, yd] = c.passada?.direito ?? [-0.03, 0]
    levarPernaAte(torre, 'Left', noMundo(new THREE.Vector3(0.05, agacha + ye, ze).lerp(esquerdo, recolhe)), 1)
    levarPernaAte(torre, 'Right', noMundo(new THREE.Vector3(-0.05, agacha + yd, zd).lerp(direito, recolhe)), 1)
  } else {
    // no chão, na base de puxar: o pé esquerdo à frente, o direito atrás; cada recuo, em dois passos
    const abre = sobe(t, tempos.arranca, tempos.estica)
    const pes = pesNosRecuos(c, t)
    levarPernaAte(torre, 'Left', pe(0.09, agacha + pes.esquerdo[1], 0.12 + 0.03 * abre + pes.esquerdo[0]), 1)
    levarPernaAte(torre, 'Right', pe(-0.09, agacha + pes.direito[1], -0.1 - 0.06 * abre + pes.direito[0]), 1)
  }

  // os braços: no martelo; correndo, o esquerdo balança (contra a perna esquerda) até ir pro cabo; nas correntes
  if (quadro) {
    const pegada = (sCabo: number) => torre.localToWorld(new THREE.Vector3(0, sCabo, 0).applyQuaternion(quadro.cabo.giro).add(quadro.cabo.pos))
    if (quadro.direita > 0) levarBracoAte(torre, 'Right', pegada(quadro.pegada), quadro.direita)
    if (quadro.esquerda > 0) levarBracoAte(torre, 'Left', pegada(PEGADA_MAO_ESQUERDA), quadro.esquerda)
    if (passada && t < SACADA_ATE && quadro.esquerda < 1) {
      const vai = -0.5 * passada.esquerdo[0] * entra
      levarBracoAte(torre, 'Left', noMundo(new THREE.Vector3(0.13, 0.44 + 0.1 * Math.abs(vai), 0.02 + vai)), 1 - quadro.esquerda, new THREE.Vector3(0.3, -0.5, -1))
    }
    // a direita abre indo às costas e fecha no cabo; a esquerda, correndo, vai meio fechada até pegar o cabo
    maoNoCabo(torre, 'Right', quadro.direita, Boolean(quadro.naMao) || (t > ALCANCA_ATE * 0.8 && t < ALCANCA_ATE))
    if (passada && quadro.esquerda < 0.5) pedirMao(torre, 'Left', 'corrida')
    else maoNoCabo(torre, 'Left', quadro.esquerda)
  } else if (passada) pedirMao(torre, 'ambas', 'corrida')
  if (noChao && t >= tempos.abaixa) {
    const segura = sobe(t, tempos.abaixa, tempos.agarra) * (1 - sobe(t, tempos.esmaga, tempos.esmaga + 450))
    if (segura > 0.001 && puxa) {
      // abaixada, as mãos vão às pontas das correntes no chão; agarradas, sobem com elas até a altura do peito
      const levanta = sobe(t, tempos.agarra + 60, tempos.arranca)
      const pontas = pontasNoChao(c)
      const esquerda = pontas[0].clone().lerp(noMundo(puxa.esquerda), levanta)
      const direita = pontas[1].clone().lerp(noMundo(puxa.direita), levanta)
      levarBracoAte(torre, 'Left', esquerda, segura, new THREE.Vector3(1, -0.6, -0.6))
      levarBracoAte(torre, 'Right', direita, segura, new THREE.Vector3(-1, -0.6, -0.6))
      // abertas indo às pontas, fechadas com força nos elos, e abrem ao largar as correntes
      pedirMao(torre, 'ambas', t < tempos.agarra - 40 || t > tempos.esmaga ? 'aberta' : 'punho')
    }
  }
}

/** As pontas das correntes no chão, na frente da torre pousada: a esquerda e a direita. */
function pontasNoChao(c: Coliseu): [THREE.Vector3, THREE.Vector3] {
  const daTorre = c.torreNoChao.clone().addScaledVector(c.rumo, 0.3 * c.escala)
  return [daTorre.clone().addScaledVector(c.ladoDoRumo, 0.1 * c.escala).setY(TAMPO), daTorre.clone().addScaledVector(c.ladoDoRumo, -0.1 * c.escala).setY(TAMPO)]
}

/** A mão que segura a corrente da coluna `i`: a da esquerda da torre (0) tem a argola à direita, e vai pela direita. */
function maoDaCorrente(c: Coliseu, i: number): THREE.Vector3 | undefined {
  return ossoRPG(c.torre, i === 0 ? 'RightHand' : 'LeftHand')?.getWorldPosition(new THREE.Vector3())
}

// --- a vítima -------------------------------------------------------------------------------------------------------

/** Põe a vítima com o meio do corpo em `meio`, girada `angulo` pra trás (em volta da esquerda do voo) a partir de
 * `giroDe`, sem nenhuma ponta abaixo do chão. */
function colocarVitima(c: Coliseu, meio: THREE.Vector3, angulo: number, giroDe: THREE.Quaternion) {
  const giro = new THREE.Quaternion().setFromAxisAngle(c.ladoDoRumo, angulo).multiply(giroDe)
  c.vitima.quaternion.copy(giro)
  const doPeAoMeio = new THREE.Vector3(0, c.meioDaVitima, 0).applyQuaternion(giro)
  const doMeioAoAlto = new THREE.Vector3(0, c.alturaDaVitima - c.meioDaVitima, 0).applyQuaternion(giro)
  const pe = meio.clone().sub(doPeAoMeio)
  const alto = meio.clone().add(doMeioAoAlto)
  const maisBaixo = Math.min(pe.y, alto.y)
  if (maisBaixo < c.chao) pe.y += c.chao - maisBaixo
  c.vitima.position.copy(pe)
}

/** O giro todo no ar: cai de costas depois de uma volta inteira. */
const GIRO_NO_AR = Math.PI / 2 + Math.PI * 2
const ARCO_DO_VOO = 1.25

function posarVitima(c: Coliseu, t: number, agora: number) {
  const { vitima, tempos } = c
  if (!vitima.visible || !vitima.parent) return
  const s = vitima.scale.y
  const meiaGrossura = 0.08 * s
  if (t < tempos.acerto) {
    // vira de frente pro golpe e, vendo o pulo, se encolhe com os braços na frente do rosto
    const de = vitima.quaternion.clone()
    vitima.quaternion.copy(de.slerp(c.giroDaVitima, Math.min(1, fracao(t, 0, 400) * 0.35 + 0.05)))
    vitima.updateWorldMatrix(true, true)
    const medo = sobe(t, tempos.pulo - 260, tempos.pulo + 80)
    if (medo > 0.001) {
      const lado = LADO.clone().transformDirection(vitima.matrixWorld)
      const frente = new THREE.Vector3(0, 0, 1).transformDirection(vitima.matrixWorld)
      const cabeca = vitima.position.clone().add(new THREE.Vector3(0, 0.72 * c.alturaDaVitima, 0)).addScaledVector(frente, 0.13 * s)
      corpoLargado(vitima, { pratras: -0.25 * medo, abertura: 0, arco: -0.3 * medo }, agora)
      levarBracoAte(vitima, 'Left', cabeca.clone().addScaledVector(lado, 0.05 * s), medo, new THREE.Vector3(1, -0.8, 0.2))
      levarBracoAte(vitima, 'Right', cabeca.clone().addScaledVector(lado, -0.05 * s), medo, new THREE.Vector3(-1, -0.8, 0.2))
      if (medo > 0.3) pedirMao(vitima, 'ambas', 'espalmada')
    }
    return
  }
  if (c.esmagada) {
    restaurarOssos(c.esmagada.pose)
    const a = Math.min(1, (t - tempos.esmaga) / 80)
    const e = c.esmagada.escala
    // deitada, a vertical do mundo é a frente da peça: achata nela
    vitima.scale.set(e.x * (1 + 0.2 * a), e.y * (1 + 0.12 * a), e.z * (1 - 0.75 * a))
    vitima.position.y = THREE.MathUtils.lerp(c.esmagada.altura, c.chao - 0.02 + 0.03 * s, a) - afundou(c, t)
    if (vitima.position.y < -0.6) vitima.visible = false
    return
  }
  if (t < tempos.pousoV) {
    // no ar: o meio do corpo num arco, girando pra trás (e virando pra torre), os braços e as pernas arrastados
    const u = fracao(t, tempos.acerto, tempos.pousoV)
    const anda = 1 - Math.pow(1 - u, 1.4)
    const de = c.posVitima.clone().add(new THREE.Vector3(0, c.meioDaVitima, 0))
    const ate = c.pouso.clone().setY(c.chao + meiaGrossura)
    const meio = de.lerp(ate, anda).addScaledVector(CIMA, 4 * ARCO_DO_VOO * u * (1 - u))
    colocarVitima(c, meio, GIRO_NO_AR * (1 - Math.pow(1 - u, 1.5)), c.giroDaVitima.clone().slerp(c.giroNoVoo, sobe(u, 0, 0.4)))
    corpoLargado(vitima, { pratras: 0.9, abertura: 0.25 + 0.2 * u, arco: 0.5 }, agora)
    pedirMao(vitima, 'ambas', 'aberta')
    // o rastro, uns 25 por segundo
    if (!c.ultimoRastro || t - c.ultimoRastro.t >= 40) {
      if (c.ultimoRastro) c.avisos.aoRastro(meio, meio.clone().sub(c.ultimoRastro.ponto).multiplyScalar(1000 / (t - c.ultimoRastro.t)))
      c.ultimoRastro = { ponto: meio, t }
    }
    return
  }
  // no chão: o quique, o deslize e o corpo esparramado
  const noChao = t - tempos.pousoV
  const quique = noChao < 200 ? Math.sin((Math.PI * noChao) / 200) * 0.05 : 0
  const desliza = 1 - Math.pow(1 - fracao(noChao, 0, 320), 2)
  const meio = c.pouso.clone().lerp(c.deitada, desliza).setY(c.chao + meiaGrossura + quique)
  colocarVitima(c, meio, GIRO_NO_AR - 0.12 * Math.sin(Math.PI * fracao(noChao, 0, 260)), c.giroNoVoo)
  vitima.position.y -= afundou(c, t)
  vitima.updateWorldMatrix(true, true)
  const esparrama = fracao(noChao, 0, 140)
  // tonta, olha pra uma coluna e pra outra e tenta se erguer, cai de novo; nos puxões, treme; e, quando elas tombam,
  // ergue os braços pra elas
  const ergue = 0.4 * sobe(t, tempos.pousoV + 450, tempos.pousoV + 1000) * (1 - sobe(t, tempos.agarra, tempos.agarra + 400))
  const tenta = tempos.estica <= t && t < tempos.tomba ? 0.18 * Math.max(0, Math.sin(((t - tempos.estica) / PUXADA_MS) * Math.PI)) : 0
  const terror = sobe(t, tempos.tomba + 100, tempos.tomba + 400)
  corpoLargado(vitima, { pratras: 0.9 * (1 - esparrama), abertura: 0.45 + 0.4 * esparrama - 0.3 * terror, arco: 0.5 * (1 - esparrama) }, agora)
  const ladoDela = LADO.clone().transformDirection(vitima.matrixWorld)
  const aoLongo = CIMA.clone().transformDirection(vitima.matrixWorld)
  const girar = (nome: string, eixo: THREE.Vector3, angulo: number) => {
    const osso = ossoRPG(vitima, nome)
    if (osso && Math.abs(angulo) > 1e-4) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
  }
  const levanta = ergue + tenta + 0.25 * terror
  girar('Spine', ladoDela, 0.5 * levanta)
  girar('Spine1', ladoDela, 0.35 * levanta)
  girar('Neck', ladoDela, 0.5 * levanta)
  // a cabeça de um lado pro outro, olhando as colunas
  const olhar = Math.sin((t - tempos.pousoV) / 420) * sobe(t, tempos.pousoV + 500, tempos.pousoV + 1000) * (1 - sobe(t, tempos.tomba, tempos.tomba + 300))
  girar('Neck', aoLongo, 0.6 * olhar)
  if (terror > 0.001) {
    const desenho = Math.floor(agora / QUADRO_EM_DOIS)
    const treme = (acaso(desenho + 5) - 0.5) * 0.04 * s
    const peito = ossoRPG(vitima, 'Spine2')?.getWorldPosition(new THREE.Vector3()) ?? vitima.position.clone()
    levarBracoAte(vitima, 'Left', peito.clone().add(new THREE.Vector3(0, 0.28 * s + treme, 0)).addScaledVector(ladoDela, 0.1 * s), terror)
    levarBracoAte(vitima, 'Right', peito.clone().add(new THREE.Vector3(0, 0.28 * s - treme, 0)).addScaledVector(ladoDela, -0.1 * s), terror)
    pedirMao(vitima, 'ambas', 'espalmada')
  } else if (ergue + tenta > 0.05) pedirMao(vitima, 'ambas', 'garra')
}

// --- as colunas, as correntes e a muralha, a cada quadro -----------------------------------------------------------

/** O quanto tudo já afundou no chão no fim. */
const afundou = (c: Coliseu, t: number) => 1.8 * Math.pow(fracao(t, c.tempos.afunda, c.tempos.afunda + AFUNDA_MS), 2)

/**
 * Os puxões inclinam as colunas (pedido do usuário, 10/12: as correntes seguindo o que a torre puxa). A corrente de cada
 * uma tem o comprimento de quando a torre a esticou, do olhal à mão, passando pela argola: quando a mão a puxa pra além
 * dele, a coluna inclina pro lado da argola até a corrente caber (e não volta). A mão que vai à frente, ao contrário, só
 * a afrouxa.
 */
function puxarAsColunas(c: Coliseu, t: number) {
  const { tempos } = c
  if (t < tempos.estica || t >= tempos.tomba) return
  for (const [i, coluna] of c.colunas.entries()) {
    const mao = maoDaCorrente(c, i)
    if (!mao) continue
    const argola = naArgola(coluna)
    const daMao = argola.distanceTo(mao)
    const doAlto = (angulo: number) => olhalInclinado(coluna, angulo).distanceTo(argola)
    if (coluna.comprimento === null) {
      coluna.comprimento = doAlto(coluna.inclinacao) + daMao + 0.002
      continue
    }
    const cabe = coluna.comprimento - daMao
    if (doAlto(coluna.inclinacao) <= cabe) continue
    let nova = INCLINACAO_MAXIMA
    if (doAlto(INCLINACAO_MAXIMA) <= cabe) {
      let baixo = coluna.inclinacao
      for (let k = 0; k < 14; k++) {
        const meio = (baixo + nova) / 2
        if (doAlto(meio) > cabe) baixo = meio
        else nova = meio
      }
    }
    if (nova - coluna.inclinacao > 0.004 && t - coluna.tranco > 300) coluna.tranco = t
    coluna.inclinacao = Math.max(coluna.inclinacao, nova)
  }
}

/** A inclinação de uma coluna agora: a dos puxões, balançando um pouco a cada tranco, e a queda, acelerando. */
function inclinacao(c: Coliseu, coluna: Coluna, t: number): number {
  const { tempos } = c
  if (t >= tempos.tomba) {
    coluna.naQueda ??= coluna.inclinacao
    const u = fracao(t, tempos.tomba, tempos.esmaga)
    return coluna.naQueda + (Math.PI / 2 - coluna.naQueda) * Math.pow(u, 2.2)
  }
  const desde = t - coluna.tranco
  return coluna.inclinacao + (desde >= 0 ? 0.012 * Math.exp(-desde / 170) * Math.sin(desde / 30) : 0)
}

function moverColunas(c: Coliseu, t: number, agora: number) {
  const { tempos } = c
  if (t < tempos.colunas) return
  const sobem = fracao(t, tempos.colunas, tempos.colunas + COLUNAS_MS)
  // sobem do chão desacelerando, tremendo, e assentam com um tranco
  const abaixo = ALTURA_DA_COLUNA * Math.pow(1 - sobem, 2.2) - 0.03 * Math.sin(Math.PI * fracao(t, tempos.colunas + COLUNAS_MS, tempos.colunas + COLUNAS_MS + 160))
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const tremor = sobem < 1 ? 0.015 : t >= tempos.estica && t < tempos.esmaga ? 0.004 : 0
  // na queda, cravam no chão, quicam um pouco e assentam
  const desdeAQueda = t - tempos.esmaga
  const crava = desdeAQueda >= 0 ? CRAVA * Math.min(1, desdeAQueda / 70) : 0
  const quica = desdeAQueda >= 0 ? 0.04 * Math.exp(-desdeAQueda / 120) * Math.sin(desdeAQueda / 30) : 0
  puxarAsColunas(c, t)
  for (const [i, coluna] of c.colunas.entries()) {
    coluna.grupo.visible = true
    const treme = new THREE.Vector3(acaso(desenho + i * 7) - 0.5, 0, acaso(desenho + i * 7 + 3) - 0.5).multiplyScalar(2 * tremor)
    porColuna(coluna, abaixo + crava + afundou(c, t), inclinacao(c, coluna, t) - quica, treme)
    coluna.argola.visible = true
    coluna.argola.position.y = TAMPO - 0.3 * Math.pow(1 - sobem, 2) - afundou(c, t)
  }
}

function moverCorrentes(c: Coliseu, t: number, agora: number) {
  const { tempos, correntes } = c
  const m = correntes.malha
  if (t < tempos.colunas) return
  const pontas = pontasNoChao(c)
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const segura = t >= tempos.agarra && t < tempos.esmaga + 60
  const arrancou = fracao(t, tempos.agarra, tempos.arranca)
  const estica = sobe(t, tempos.arranca, tempos.estica)
  const abaixo = afundou(c, t)
  const cede = sobe(t, tempos.tomba + 0.45 * QUEDA_MS, tempos.esmaga)
  let elos = 0
  c.colunas.forEach((coluna, i) => {
    const indiceDaMao = i === 0 ? 1 : 0
    // no fim, a corrente afunda com as colunas: as contas são feitas no chão de antes, e `abaixo` desce tudo junto
    const olhal = olhalDa(coluna)
    olhal.y += abaixo
    const argola = naArgola(coluna)
    // da argola à mão: enterrada até a torre arrancar (só a ponta pra fora); arrancada aos poucos, da mão pra argola
    const mao = maoDaCorrente(c, i)
    let ponta = pontas[indiceDaMao].clone()
    if (segura && mao) ponta = ponta.lerp(mao, sobe(t, tempos.agarra, tempos.agarra + 80))
    else if (t >= tempos.esmaga + 60 && mao) ponta = mao.clone().lerp(ponta.clone().setY(TAMPO), sobe(t, tempos.esmaga + 60, tempos.esmaga + 300))
    const doAlto = olhal.distanceTo(argola)
    const daMao = argola.distanceTo(ponta)
    let folgaNoAlto: number
    let folgaNoChao: number
    if (t < tempos.estica || coluna.comprimento === null) {
      // solta, balançando, até a torre esticar
      folgaNoAlto = THREE.MathUtils.lerp(0.5, 0.03, estica)
      folgaNoChao = THREE.MathUtils.lerp(0.3, 0.015, estica)
    } else if (t < tempos.tomba) {
      // o que sobra da corrente (a mão à frente) vira folga, metade em cada trecho; esticada, quase reta
      const sobra = Math.max(0, coluna.comprimento - doAlto - daMao)
      folgaNoAlto = Math.max(0.012, folgaDoArco(doAlto + 0.5 * sobra, doAlto))
      folgaNoChao = Math.max(0.008, folgaDoArco(daMao + 0.5 * sobra, daMao))
    } else {
      // na queda, o trecho do alto mantém o comprimento (o alto chega perto da argola e ele deita no chão); a torre larga
      coluna.noAltoNaQueda ??= doAlto
      folgaNoAlto = Math.max(0.03, folgaDoArco(coluna.noAltoNaQueda, doAlto))
      folgaNoChao = 0.015 + 0.3 * cede
    }
    // o balanço da corrente solta; o tranco de cada puxão desta corrente, correndo da mão até o olhal; e, esticada, o
    // tremor de quem segura
    const balanca = t < tempos.estica ? 0.06 * Math.sin(agora / 430 + i * 1.9) * (1 - estica) : 0
    const trancos: number[] = []
    for (let j = 0; j < PUXADAS; j++) if ((j % 2 === 0 ? 0 : 1) === indiceDaMao) trancos.push(tempos.estica + (j + 0.3) * PUXADA_MS)
    const tensa = t >= tempos.estica && t < tempos.tomba ? 1 : 0
    const tremor = tensa * (acaso(desenho * 3 + i) - 0.5)
    const desvio = (x: number) => {
      let lateral = x < 1 ? balanca * Math.sin(Math.PI * x) : 0
      let cima = 0
      for (const tranco of trancos) {
        const desde = t - tranco
        if (desde < 0 || desde > 600) continue
        const onda = 0.07 * Math.exp(-desde / 260) * Math.exp(-(((x - (2 - desde / 180)) / 0.22) ** 2))
        lateral += onda
        cima += 0.5 * onda
      }
      cima += 0.008 * tremor * Math.sin(Math.PI * (x % 1))
      return { lateral, cima }
    }
    const fora = t < tempos.agarra ? 0.06 : 0.06 + 0.94 * arrancou
    elos += porCorrente(m, elos, [
      { a: olhal, b: argola, folga: folgaNoAlto, abaixo, x0: 0, desvio },
      { a: argola, b: ponta, folga: folgaNoChao, abaixo, x0: 1, desvio, enterrada: fora < 1 ? (u: number) => sobe(1 - u, fora, fora + 0.08) : undefined },
    ])
  })
  m.count = elos
  m.instanceMatrix.needsUpdate = true
}

/** As outras peças afundam nas casas quando a muralha começa a subir (acelerando, e somem embaixo do tampo) e, no fim,
 * voltam do chão (desacelerando), cada uma no lugar dela. */
function moverOutras(c: Coliseu, t: number) {
  const { tempos } = c
  const voltam = tempos.afunda + OUTRAS_VOLTAM_DEPOIS
  for (const [i, { peca, altura, atraso }] of c.outras.entries()) {
    if (!peca.parent) continue
    const some = fracao(t, tempos.muralha + atraso, tempos.muralha + atraso + OUTRAS_SOMEM_MS)
    const volta = fracao(t, voltam + atraso, voltam + atraso + OUTRAS_VOLTAM_MS)
    const abaixo = OUTRAS_AFUNDAM * (volta > 0 ? Math.pow(1 - volta, 2) : some * some)
    peca.position.y = altura - abaixo
    peca.visible = abaixo < OUTRAS_AFUNDAM - 1e-3
    if (primeiraVez(c, `some${i}`, t, tempos.muralha + atraso)) c.avisos.aoTirarUmaPeca(peca.position.clone().setY(c.chao))
    if (primeiraVez(c, `volta${i}`, t, voltam + atraso)) c.avisos.aoVoltarUmaPeca(peca.position.clone().setY(c.chao))
  }
}

/** A muralha sobe da mesa em volta do tabuleiro (uma parte depois da outra), assenta e, no fim, desce. A parte que fica
 * entre a câmera e a luta (a torre, a peça e as colunas) esmaece, pra não esconder a luta. */
function moverMuralha(c: Coliseu, t: number, agora: number, camera?: THREE.Camera) {
  const { tempos } = c
  const desce = Math.pow(fracao(t, tempos.afunda + 200, tempos.afunda + 200 + MURALHA_DESCE_MS), 2)
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const noCaminho = camera ? partesNoCaminho(c, camera.getWorldPosition(new THREE.Vector3())) : new Set<number>()
  const passo = Math.min(1, Math.max(0, agora - c.ultimoQuadro) / 140)
  c.ultimoQuadro = agora
  for (const [k, parte] of c.muralha.entries()) {
    const de = tempos.muralha + parte.atraso
    const u = fracao(t, de, de + MURALHA_MS)
    const assenta = 0.04 * Math.sin(Math.PI * fracao(t, de + MURALHA_MS, de + MURALHA_MS + 160))
    const abaixo = (ALTURA_DA_MURALHA + 0.05) * (Math.pow(1 - u, 2.4) + desce) - assenta
    parte.malha.position.y = MESA - abaixo
    const treme = u > 0 && u < 1 ? 0.03 : 0
    parte.malha.position.x = (acaso(desenho + k * 5) - 0.5) * treme
    parte.malha.position.z = (acaso(desenho + k * 5 + 2) - 0.5) * treme
    parte.malha.visible = u > 0 && desce < 1
    parte.opacidade += ((noCaminho.has(k) ? ESMAECIDA : 1) - parte.opacidade) * passo
    parte.material.opacity = parte.opacidade
  }
}

/** As partes da muralha que a linha da câmera até a luta atravessa (com a câmera de fora da roda dela e mais baixa que
 * o alto da muralha onde cruza), e as vizinhas. */
function partesNoCaminho(c: Coliseu, camera: THREE.Vector3): Set<number> {
  const partes = new Set<number>()
  if (Math.hypot(camera.x, camera.z) <= RAIO_DA_MURALHA) return partes
  const alvos = [
    c.torre.position.clone().setY(c.chao + 0.5),
    c.deitada.clone().setY(c.chao + 0.3),
    c.colunas[0].base.clone().lerp(c.colunas[1].base, 0.5).setY(1.2),
    c.colunas[0].base.clone().setY(1.6),
    c.colunas[1].base.clone().setY(1.6),
  ]
  for (const alvo of alvos) {
    const d = alvo.clone().sub(camera)
    const a = d.x * d.x + d.z * d.z
    const b = 2 * (camera.x * d.x + camera.z * d.z)
    const resto = camera.x * camera.x + camera.z * camera.z - RAIO_DA_MURALHA * RAIO_DA_MURALHA
    const disc = b * b - 4 * a * resto
    if (a < 1e-9 || disc < 0) continue
    const u = (-b - Math.sqrt(disc)) / (2 * a)
    if (u < 0 || u > 1 || camera.y + u * d.y > MESA + ALTURA_DA_MURALHA + 0.3) continue
    const angulo = Math.atan2(camera.x + u * d.x, camera.z + u * d.z)
    for (const [k, parte] of c.muralha.entries()) if (Math.abs(diferencaAngular(angulo, parte.angulo)) < Math.PI / PARTES_DA_MURALHA + 0.35) partes.add(k)
  }
  return partes
}

// --- os avisos ------------------------------------------------------------------------------------------------------

function avisar(c: Coliseu, t: number) {
  const { tempos, torre, escala } = c
  const pontoDaTorre = (altura: number) => torre.position.clone().setY(torre.position.y + altura * escala)
  if (primeiraVez(c, 'brilho', t, BRILHO)) {
    const cabeca = ossoRPG(torre, 'Head')
    c.avisos.aoBrilhar(cabeca ? cabeca.getWorldPosition(new THREE.Vector3()).addScaledVector(c.frente, 0.07 * escala) : pontoDaTorre(0.7))
  }
  const bases = c.colunas.map((coluna) => coluna.base.clone())
  if (primeiraVez(c, 'muralha', t, tempos.muralha)) c.avisos.aoErguerAMuralha()
  if (primeiraVez(c, 'colunas', t, tempos.colunas)) c.avisos.aoErguerColunas(bases)
  if (primeiraVez(c, 'pulo', t, tempos.pulo)) c.avisos.aoSaltar(torre.position.clone().setY(c.chao))
  // o ar do martelo passando por baixo: as meias-luas no plano do balanço, cada vez mais fortes
  const ladoDoGolpe = new THREE.Vector3().crossVectors(CIMA, c.golpe).normalize()
  for (const [i, u] of [0.55, 0.75, 0.92].entries()) {
    if (primeiraVez(c, `balanco${i}`, t, tempos.pulo + u * PULO_MS)) {
      const cabeca = c.martelo.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, COMPRIMENTO_CABO_MARRETA * 0.5 * escala, 0).applyQuaternion(c.martelo.getWorldQuaternion(new THREE.Quaternion())))
      c.avisos.aoBalancar(cabeca, ladoDoGolpe, 0.5 + 0.25 * i)
    }
  }
  if (primeiraVez(c, 'acerto', t, tempos.acerto)) {
    const peito = c.posVitima.clone().setY(c.chao + ALTURA_DO_PEITO * c.alturaDaVitima).addScaledVector(c.golpe, -0.1 * c.vitima.scale.x)
    c.avisos.aoAcertar(peito, c.rumo.clone().setY(0.35).normalize())
    const inicio = agoraDoJogo()
    c.avisos.aoVoo({ pouso: c.deitada.clone(), foraDoTabuleiro: false, progresso: () => Math.min(1, (agoraDoJogo() - inicio) / VOO_DA_VITIMA) })
  }
  if (primeiraVez(c, 'pousoT', t, tempos.pousoT)) {
    const cabeca = c.martelo.localToWorld(new THREE.Vector3(0, COMPRIMENTO_CABO_MARRETA, 0))
    c.avisos.aoPousarATorre(cabeca.setY(c.chao))
  }
  if (primeiraVez(c, 'pousoV', t, tempos.pousoV)) c.avisos.aoPousarAVitima(c.pouso.clone().setY(c.chao))
  if (primeiraVez(c, 'enquadra', t, tempos.pousoV + 120)) {
    // a câmera olha as colunas de frente (pela linha do voo), com a torre, a peça e onde elas caem
    const alto = new THREE.Vector3(0, ALTURA_DA_COLUNA, 0)
    const torreNoChao = c.torreNoChao.clone().addScaledVector(c.rumo, -0.6)
    const caem = (ALTURA_DA_COLUNA - AO_LADO) * 0.85
    c.avisos.aoEnquadrar(
      [
        ...bases,
        ...bases.map((base) => base.clone().add(alto)),
        torreNoChao,
        torreNoChao.clone().setY(0.9 * escala),
        c.deitada.clone().addScaledVector(c.ladoDoRumo, caem).setY(0.4),
        c.deitada.clone().addScaledVector(c.ladoDoRumo, -caem).setY(0.4),
      ],
      c.ladoDoRumo,
    )
  }
  if (primeiraVez(c, 'dePe', t, tempos.colunas + COLUNAS_MS)) c.avisos.aoColunasDePe(bases)
  if (primeiraVez(c, 'agarra', t, tempos.agarra)) c.avisos.aoAgarrar(pontasNoChao(c))
  // a corrente saindo do chão: a poeira corre por ela, da mão até a argola
  if (t >= tempos.agarra && t < tempos.arranca) {
    const vez = Math.floor((t - tempos.agarra) / 110)
    if (primeiraVez(c, `arranca${vez}`, t, 0)) {
      const u = 0.06 + 0.94 * fracao(t, tempos.agarra, tempos.arranca)
      const pontas = pontasNoChao(c)
      for (const [i, coluna] of c.colunas.entries()) c.avisos.aoArrancar(pontas[i === 0 ? 1 : 0].clone().lerp(coluna.noChao, u).setY(TAMPO + 0.02))
    }
  }
  if (primeiraVez(c, 'estica', t, tempos.estica - 60)) c.avisos.aoEsticar()
  for (let i = 0; i < PUXADAS; i++) {
    if (primeiraVez(c, `puxa${i}`, t, tempos.estica + i * PUXADA_MS + 0.38 * PUXADA_MS)) {
      // a mão esquerda (puxões pares) segura a corrente da coluna da direita
      const coluna = c.colunas[i % 2 === 0 ? 1 : 0]
      c.avisos.aoPuxar(i, [olhalDa(coluna)], [coluna.base.clone()])
    }
  }
  if (primeiraVez(c, 'tomba', t, tempos.tomba + 120)) c.avisos.aoTombar(c.colunas.map((coluna) => olhalDa(coluna)))
  // o ar empurrado pelas colunas caindo
  for (const [i, u] of [0.5, 0.72, 0.9].entries()) {
    if (primeiraVez(c, `vento${i}`, t, tempos.tomba + u * QUEDA_MS)) {
      for (const coluna of c.colunas) {
        const meio = coluna.grupo.localToWorld(new THREE.Vector3(0, ALTURA_DA_COLUNA * 0.6, 0))
        c.avisos.aoVentoDaQueda(meio, 0.6 + 0.3 * i, coluna.eixo, 0.45 + 0.25 * i)
      }
    }
  }
  if (primeiraVez(c, 'esmaga', t, tempos.esmaga)) {
    const peito = c.deitada.clone().setY(c.chao + 0.12 * c.vitima.scale.y)
    c.esmagada = { pose: salvarOssos(c.vitima, OSSOS_DA_VITIMA), escala: c.vitima.scale.clone(), altura: c.vitima.position.y }
    const pontos = c.colunas.map((coluna) => coluna.base.clone().addScaledVector(coluna.queda, AO_LADO).setY(c.chao))
    c.avisos.aoEsmagar(peito, pontos)
  }
  if (primeiraVez(c, 'afunda', t, tempos.afunda)) c.avisos.aoAfundar([c.deitada.clone(), ...c.colunas.map((coluna) => coluna.base.clone().addScaledVector(coluna.queda, ALTURA_DA_COLUNA * 0.5))])
}

// --- o laço ---------------------------------------------------------------------------------------------------------

function encerrar(c: Coliseu) {
  coliseus.delete(c)
  restaurarOssos(c.ossosDaTorre)
  restaurarOssos(c.ossosDaVitima)
  marteloNaMao(c, false)
  c.martelo.removeFromParent()
  delete c.torre.userData.poseDeHabilidade
  delete c.vitima.userData.poseDeHabilidade
  // a torre fica onde terminou, de pé no chão e virada só em volta do eixo de cima: o lance a leva dali pra casa
  c.torre.position.y = c.chao
  endireitarRumo(c.torre)
  for (const coluna of c.colunas) {
    coluna.grupo.removeFromParent()
    coluna.argola.removeFromParent()
  }
  c.correntes.malha.removeFromParent()
  c.correntes.malha.dispose()
  for (const parte of c.muralha) {
    parte.malha.removeFromParent()
    parte.material.dispose()
  }
  // as outras peças de volta (já voltaram do chão; com outro tabuleiro no meio, na hora)
  for (const { peca, altura } of c.outras) {
    peca.position.y = altura
    peca.visible = true
    delete peca.userData.foraDoColiseu
  }
}

/** Antes dos clipes, a cada quadro. */
export function desfazerPosesDosColiseus() {
  for (const c of coliseus) {
    restaurarOssos(c.ossosDaVitima)
    restaurarOssos(c.ossosDaTorre)
  }
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). A câmera diz que parte da muralha esmaece. */
export function atualizarColiseus(agora: number, camera?: THREE.Camera) {
  for (const c of [...coliseus]) {
    if (!c.continua() || !c.torre.parent) {
      encerrar(c)
      continue
    }
    const t = agora - c.inicio
    c.ossosDaTorre = salvarOssos(c.torre, OSSOS_DA_TORRE)
    c.ossosDaVitima = c.vitima.visible && c.vitima.parent ? salvarOssos(c.vitima, OSSOS_DA_VITIMA) : []
    posarTorre(c, t, agora)
    moverColunas(c, t, agora)
    posarVitima(c, t, agora)
    moverCorrentes(c, t, agora)
    moverMuralha(c, t, agora, camera)
    moverOutras(c, t)
    avisar(c, t)
    if (t >= c.tempos.fim) {
      encerrar(c)
      c.avisos.aoTerminar()
    }
  }
}

/** A poeira miúda (a corrente saindo do chão): poucos grãos baixos, da cor da areia. */
export function poeirinha(cena: THREE.Object3D, ponto: THREE.Vector3, cor: THREE.ColorRepresentation) {
  const agora = performance.now()
  const particulas: Particula[] = []
  for (let i = 0, n = naDensidade(6, 3); i < n; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaBrilho, color: cor, transparent: true, depthWrite: false }))
    const tamanho = 0.14 + Math.random() * 0.12
    sprite.scale.setScalar(tamanho)
    sprite.position.copy(ponto)
    cena.add(sprite)
    const angulo = Math.random() * Math.PI * 2
    particulas.push({ objeto: sprite, nasceu: agora, vida: 420 + Math.random() * 300, velocidade: new THREE.Vector3(Math.cos(angulo) * 0.35, 0.3 + Math.random() * 0.4, Math.sin(angulo) * 0.35), tamanho })
  }
  animarParticulas(cena, particulas)
}

/** Os pedaços de pedra que saltam quando as colunas batem no chão (na cor delas): sobem, caem e somem. */
export function lascasDePedra(cena: THREE.Object3D, pontos: THREE.Vector3[], cor: 'w' | 'b') {
  const porPonto = naDensidade(14, 6)
  const total = porPonto * pontos.length
  const malha = new THREE.InstancedMesh(osRecursos().lasca, materialDaPedra(cor), total)
  malha.frustumCulled = false
  cena.add(malha)
  const pedras = Array.from({ length: total }, (_, i) => {
    const angulo = Math.random() * Math.PI * 2
    const forca = 0.8 + Math.random() * 1.8
    return {
      lugar: pontos[Math.floor(i / porPonto)].clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.2, (Math.random() - 0.5) * 1.6)),
      velocidade: new THREE.Vector3(Math.cos(angulo) * forca, 1.5 + Math.random() * 2.5, Math.sin(angulo) * forca),
      giro: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      tamanho: 0.5 + Math.random() * 1.1,
    }
  })
  const inicio = performance.now()
  let anterior = inicio
  const VIDA = 1300
  const passo = (agora: number) => {
    const dt = Math.min(0.05, (agora - anterior) / 1000)
    anterior = agora
    const u = (agora - inicio) / VIDA
    if (u >= 1) {
      malha.removeFromParent()
      malha.dispose()
      return
    }
    pedras.forEach((p, i) => {
      p.velocidade.y -= 9 * dt
      p.lugar.addScaledVector(p.velocidade, dt)
      if (p.lugar.y < TAMPO + 0.04) {
        p.lugar.y = TAMPO + 0.04
        p.velocidade.multiplyScalar(0.35)
        p.velocidade.y = Math.abs(p.velocidade.y) * 0.3
      }
      p.giro.x += dt * 4
      p.giro.z += dt * 3
      tamanhoDoElo.setScalar(p.tamanho * (u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25))
      matriz.compose(p.lugar, giroDoElo.setFromEuler(p.giro), tamanhoDoElo)
      malha.setMatrixAt(i, matriz)
    })
    malha.instanceMatrix.needsUpdate = true
    requestAnimationFrame(passo)
  }
  requestAnimationFrame(passo)
}
