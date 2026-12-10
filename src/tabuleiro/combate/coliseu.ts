import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { voltarAoDescanso } from '../animacoes/gestos'
import { DESENHO_NA_MEMORIA } from '../casas'
import type { ArenaAberta } from '../cena/arenaDaHabilidade'
import { COMPRIMENTO_CABO_MARRETA } from '../pecas/armasDaTorre'
import type { ArmaDaTorreNasCostas } from '../pecas/equipamentos'
import { materiaisDaPeca } from '../pecas/materiais'
import { mostrarEspadaRPG, novaSequenciaRPG } from '../pecas/modelosRPG'
import { girarOssoNoMundo, levarBracoAte, levarPernaAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { naDensidade } from '../sensacao/densidade'
import { corpoLargado, OSSOS_DO_CORPO_LARGADO } from '../sensacao/realismo'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { acaso, QUADRO_EM_DOIS } from './efeitosDeAnime'
import { bordaDaVitima } from './lutaSemArma'
import { ARMAS_DA_TORRE, criarMarreta, entreLugares, lugarNasCostas, PEGADA_MAO_DIREITA, PEGADA_MAO_ESQUERDA, PEGADA_NAS_COSTAS, type LugarDaArma } from './marreta'
import type { VooDoNocaute } from './nocaute'
import { animarParticulas, texturaBrilho, type Particula } from './poderes'

// O Coliseu, habilidade da torre (ideia, descrição, desenho e preço do usuário, 9/12). Na arena da habilidade:
//
//  1. A torre sai correndo pra peça e, correndo, saca o martelo das costas (a arma da torre que ela tiver; sem nenhuma,
//     a marreta surge nas costas num brilho) e o leva nas duas mãos.
//  2. Pula com o impulso da corrida: o martelo vai pra trás, passa por baixo e sobe no peito da peça, que voa longe,
//     girando, e cai de costas. A torre segue no embalo e pousa perto dela, batendo o martelo no chão.
//  3. A arena vira um coliseu: a areia cobre o chão e as muralhas de arcos sobem em volta; duas colunas gigantes, como as
//     antigas (a base em molduras, o fuste canelado e rachado, o capitel redondo), sobem do chão dos dois lados de onde a
//     peça caiu, à mesma distância. A torre guarda o martelo.
//  4. Do alto de cada coluna desce uma corrente até uma argola no chão, ao pé da outra (as duas cruzam em X, como no
//     desenho), e dali a corrente segue enterrada até a torre. A torre se abaixa, agarra as duas e as arranca do chão.
//  5. Recua até esticá-las e puxa com força, uma mão por vez: a cada puxão as colunas rangem e inclinam um pouco. No
//     último, com o corpo todo, elas passam do ponto e tombam uma sobre a outra, em cima da peça (o golpe que decide).
//  6. As colunas e a peça esmagada afundam no chão, e a torre fica.
//
// As poses vão por cima do clipe, desfeitas antes dos clipes e refeitas depois, no relógio do jogo (no congelamento do
// impacto, tudo para). O lugar no rumo da luta: `frente` vai da torre pra peça, `lado` é a esquerda da torre.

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
/** As colunas sobem do chão. */
const COLUNAS_DEPOIS = 260
const COLUNAS_MS = 1200
/** A torre se abaixa, agarra as correntes e as arranca do chão; recua até esticá-las. */
const ABAIXA_MS = 340
const ARRANCA_MS = 560
const ESTICA_MS = 650
/** Os puxões, uma mão por vez; cada um inclina mais as colunas. */
const PUXADAS = 3
const PUXADA_MS = 560
const INCLINACAO = [0.035, 0.08, 0.14]
/** O último puxão: as colunas passam do ponto e caem. */
const QUEDA_MS = 780
/** Depois do esmagamento: as colunas e a peça ficam um tempo e afundam no chão. */
const FICA_MS = 1000
const AFUNDA_MS = 900
/** A muralha do coliseu sobe a partir do acerto. */
const MURALHA_DEPOIS = 150
const MURALHA_MS = 1700

// --- as medidas (no mundo; as do corpo da torre no tamanho do modelo) --------------------------------------------------
/** Do lugar da peça até onde ela cai, e da torre até ela no pouso. */
const VOO = 3.3
const TORRE_ANTES = 1.75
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
/** A corrida (como a luta sem arma). */
const VELOCIDADE = 2.6
const ACELERA_MS = 400
const PASSOS_POR_S = 3.4
const PASSADA = 0.52
/** A muralha: o raio (a câmera fica dentro) e a altura; a areia cobre o chão até ela. */
const RAIO_DA_MURALHA = 19
const ALTURA_DA_MURALHA = 6
/** Os elos das correntes: do alto da coluna até a argola e da argola até a mão. */
const ELOS_NO_ALTO = 50
const ELOS_NO_CHAO = 40

const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
const OSSOS_DA_TORRE = ['Spine', 'Spine1', 'Spine2', 'Neck', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg']
const OSSOS_DA_VITIMA = [...OSSOS_DO_CORPO_LARGADO, 'Head']

const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))
/** A cor de um papel da peça (os materiais delas são todos MeshStandardMaterial). */
const corDoPapel = (material: THREE.Material) => (material as THREE.MeshStandardMaterial).color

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

const lugarDa = (p: PoseDoMartelo): LugarDaArma => ({ pos: p.ponta.clone(), giro: new THREE.Quaternion().setFromUnitVectors(CIMA, p.rumo) })

function entrePoses(a: PoseDoMartelo, b: PoseDoMartelo, t: number): { lugar: LugarDaArma; tronco: number } {
  const de = lugarDa(a)
  const ate = lugarDa(b)
  return { lugar: { pos: de.pos.lerp(ate.pos, t), giro: de.giro.slerp(ate.giro, t) }, tronco: a.tronco + (b.tronco - a.tronco) * t }
}

/** Onde fica o centro da cabeça do martelo numa pose (no espaço da torre). */
const cabecaNa = (p: PoseDoMartelo) => p.ponta.clone().addScaledVector(p.rumo, COMPRIMENTO_CABO_MARRETA)

// --- as colunas, as correntes e o cenário (geometrias e texturas feitas uma vez) -----------------------------------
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

/** A muralha do coliseu: quatro vãos (repetidos em volta), cada um com o arco de baixo, a cornija, o arco de cima e o
 * ático; o alto de dois deles quebrado. Os arcos são vazados (o céu da arena aparece por eles). */
function texturaDaMuralha(): THREE.CanvasTexture {
  const [canvas, ctx] = tela(1024, 320)
  ctx.fillStyle = '#cfcfcf'
  ctx.fillRect(0, 0, 1024, 320)
  // as juntas dos blocos
  ctx.strokeStyle = 'rgba(90,90,90,0.35)'
  ctx.lineWidth = 1.5
  for (let y = 12; y < 320; y += 18) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(1024, y)
    ctx.stroke()
    for (let x = (y / 18) % 2 ? 0 : 20; x < 1024; x += 40) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x, y + 18)
      ctx.stroke()
    }
  }
  for (let vao = 0; vao < 4; vao++) {
    const meio = vao * 256 + 128
    // as pilastras e a cornija, mais escuras
    ctx.fillStyle = 'rgba(70,70,70,0.25)'
    ctx.fillRect(vao * 256, 0, 14, 320)
    ctx.fillRect(vao * 256 + 242, 0, 14, 320)
    ctx.fillRect(vao * 256, 150, 256, 14)
    ctx.fillRect(vao * 256, 36, 256, 8)
    // a sombra em volta dos arcos
    ctx.strokeStyle = 'rgba(40,40,40,0.55)'
    ctx.lineWidth = 10
    for (const [raio, centro, embaixo] of [
      [70, 245, 320],
      [50, 105, 150],
    ]) {
      ctx.beginPath()
      ctx.moveTo(meio - raio, embaixo)
      ctx.lineTo(meio - raio, centro)
      ctx.arc(meio, centro, raio, Math.PI, 0)
      ctx.lineTo(meio + raio, embaixo)
      ctx.stroke()
    }
    // os vãos
    ctx.globalCompositeOperation = 'destination-out'
    for (const [raio, centro, embaixo] of [
      [64, 245, 320],
      [45, 105, 146],
    ]) {
      ctx.beginPath()
      ctx.moveTo(meio - raio, embaixo)
      ctx.lineTo(meio - raio, centro)
      ctx.arc(meio, centro, raio, Math.PI, 0)
      ctx.lineTo(meio + raio, embaixo)
      ctx.closePath()
      ctx.fill()
    }
    // as janelinhas do ático e, em dois vãos, o alto quebrado
    for (const x of [-60, 0, 60]) ctx.fillRect(meio + x - 9, 10, 18, 18)
    if (vao % 2 === 1) {
      ctx.beginPath()
      ctx.moveTo(vao * 256, 0)
      for (let i = 0; i <= 8; i++) ctx.lineTo(vao * 256 + i * 32, (vao === 1 ? 30 : 60) * (0.4 + acaso(vao * 9 + i) * 0.9))
      ctx.lineTo(vao * 256 + 256, 0)
      ctx.closePath()
      ctx.fill()
    }
    ctx.globalCompositeOperation = 'source-over'
  }
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.wrapS = THREE.RepeatWrapping
  textura.repeat.x = 5
  return textura
}

/** A areia: grãos e marcas, repetida; e a borda dela, que some aos poucos perto da muralha. */
function texturaDaAreia(): THREE.CanvasTexture {
  const [canvas, ctx] = tela(256, 256)
  ctx.fillStyle = '#c8c8c8'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) {
    const tom = 150 + Math.floor(acaso(i + 40) * 105)
    ctx.fillStyle = `rgba(${tom},${tom},${tom},0.5)`
    ctx.fillRect(acaso(i + 41) * 256, acaso(i + 42) * 256, 1 + acaso(i + 43) * 3, 1 + acaso(i + 44) * 3)
  }
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping
  textura.repeat.set(14, 14)
  return textura
}

function texturaDaBordaDaAreia(): THREE.CanvasTexture {
  const [canvas, ctx] = tela(128, 128)
  const gradiente = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradiente.addColorStop(0, '#ffffff')
  gradiente.addColorStop(0.82, '#ffffff')
  gradiente.addColorStop(1, '#000000')
  ctx.fillStyle = gradiente
  ctx.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(canvas)
}

interface Recursos {
  coluna: THREE.BufferGeometry
  aneis: THREE.BufferGeometry
  argola: THREE.BufferGeometry
  elo: THREE.BufferGeometry
  lasca: THREE.BufferGeometry
  pedra: THREE.CanvasTexture
  muralha: THREE.CanvasTexture
  areia: THREE.CanvasTexture
  bordaDaAreia: THREE.CanvasTexture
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
    muralha: texturaDaMuralha(),
    areia: texturaDaAreia(),
    bordaDaAreia: texturaDaBordaDaAreia(),
    materialDaPedra: {},
  })
}

/** A pedra na cor da peça (a armadura, sem o brilho do metal): clara nas brancas, escura nas pretas. */
function materialDaPedra(cor: 'w' | 'b'): THREE.MeshStandardMaterial {
  const r = osRecursos()
  return (r.materialDaPedra[cor] ??= new THREE.MeshStandardMaterial({ color: corDoPapel(materiaisDaPeca(cor).armadura), map: r.pedra, roughness: 0.82, metalness: 0.06 }))
}

/** Um objeto de cada material do Coliseu, pra `aquecerEfeitos` preparar os programas antes. */
export function objetosDoColiseuParaAquecer(): THREE.Object3D[] {
  const r = osRecursos()
  const minima = new THREE.PlaneGeometry(0.01, 0.01)
  return [
    new THREE.Mesh(minima, materialDaPedra('w')),
    new THREE.InstancedMesh(minima, materialDaPedra('w'), 1),
    new THREE.InstancedMesh(minima, materiaisDaPeca('w').armadura, 1),
    new THREE.Mesh(minima, new THREE.MeshStandardMaterial({ map: r.muralha, alphaTest: 0.5, side: THREE.DoubleSide })),
    new THREE.Mesh(minima, new THREE.MeshStandardMaterial({ map: r.areia, alphaMap: r.bordaDaAreia, transparent: true, depthWrite: false })),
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
}

function criarColuna(cena: THREE.Object3D, cor: 'w' | 'b', base: THREE.Vector3, queda: THREE.Vector3, noChao: THREE.Vector3, frente: THREE.Vector3): Coluna {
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
  argola.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), frente)
  argola.visible = false
  cena.add(argola)
  return {
    grupo,
    base: base.clone(),
    queda: queda.clone(),
    eixo: new THREE.Vector3().crossVectors(CIMA, queda).normalize(),
    pivo: base.clone().addScaledVector(queda, RAIO_DA_BASE),
    // o +X da coluna (o olhal) pro lado em que ela cai
    giroDeLado: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), queda),
    argola,
    noChao: noChao.clone(),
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

/** As correntes: elos instanciados, cada um virado 90° do anterior. */
interface Correntes {
  malha: THREE.InstancedMesh
}

function criarCorrentes(cena: THREE.Object3D, cor: 'w' | 'b'): Correntes {
  const malha = new THREE.InstancedMesh(osRecursos().elo, materiaisDaPeca(cor).armadura, 2 * (ELOS_NO_ALTO + ELOS_NO_CHAO))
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

/** Um trecho de corrente de `a` a `b`, caindo `folga` no meio (uma parábola), sem passar do chão (deitada nele).
 * `enterrada(u)`, de 0 a 1, afunda o elo no chão (a parte que ainda não saiu dele); `abaixo` afunda tudo. */
function trecho(m: THREE.InstancedMesh, primeiro: number, quantos: number, a: THREE.Vector3, b: THREE.Vector3, folga: number, abaixo: number, enterrada?: (u: number) => number) {
  const ponto = (u: number) => {
    const p = a.clone().lerp(b, u)
    p.y -= 4 * folga * u * (1 - u)
    p.y = Math.max(p.y, 0.018)
    if (enterrada) p.y = THREE.MathUtils.lerp(p.y, -0.14, enterrada(u))
    p.y -= abaixo
    return p
  }
  for (let i = 0; i < quantos; i++) {
    const u = (i + 0.5) / quantos
    const p = ponto(u)
    const rumo = ponto(Math.min(1, u + 0.5 / quantos)).sub(ponto(Math.max(0, u - 0.5 / quantos)))
    if (rumo.lengthSq() < 1e-10) rumo.set(0, 1, 0)
    giroDoElo.setFromUnitVectors(CIMA, rumo.normalize())
    if (i % 2) giroDoElo.multiply(torcao)
    tamanhoDoElo.setScalar(p.y < -0.03 ? 0 : 1)
    matriz.compose(p, giroDoElo, tamanhoDoElo)
    m.setMatrixAt(primeiro + i, matriz)
  }
}

/** A folga de uma corrente de comprimento `comprimento` entre dois pontos a `distancia` (a parábola de mesmo arco). */
const folgaDoArco = (comprimento: number, distancia: number) => Math.min(1.4, Math.sqrt(Math.max(0, (3 * distancia * (comprimento - distancia)) / 8)))

/** O cenário do coliseu na arena: a areia no chão e a muralha de arcos em volta, que sobe do chão. */
interface Cenario {
  grupo: THREE.Group
  muralha: THREE.Mesh
  areia: THREE.Mesh
  materialDaAreia: THREE.MeshStandardMaterial
}

function criarCenario(centro: THREE.Vector3, cor: 'w' | 'b'): Cenario {
  const r = osRecursos()
  const materiais = materiaisDaPeca(cor)
  const grupo = new THREE.Group()
  grupo.position.set(centro.x, 0, centro.z)
  const muralha = new THREE.Mesh(
    new THREE.CylinderGeometry(RAIO_DA_MURALHA, RAIO_DA_MURALHA, ALTURA_DA_MURALHA, 96, 1, true).translate(0, ALTURA_DA_MURALHA / 2, 0),
    new THREE.MeshStandardMaterial({ color: corDoPapel(materiais.armadura), map: r.muralha, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.92, metalness: 0 }),
  )
  muralha.position.y = -ALTURA_DA_MURALHA
  const materialDaAreia = new THREE.MeshStandardMaterial({ color: corDoPapel(materiais.palha), map: r.areia, alphaMap: r.bordaDaAreia, transparent: true, opacity: 0, depthWrite: false, roughness: 1, metalness: 0 })
  const areia = new THREE.Mesh(new THREE.CircleGeometry(RAIO_DA_MURALHA, 72).rotateX(-Math.PI / 2), materialDaAreia)
  // por cima do sigilo da arena (a 0,002): a areia cobre o chão todo
  areia.position.y = 0.003
  areia.receiveShadow = true
  grupo.add(muralha, areia)
  return { grupo, muralha, areia, materialDaAreia }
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
  /** A arena vira coliseu: a muralha começa a subir. */
  aoErguerAMuralha: () => void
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
  /** Cada puxão: as colunas rangem e inclinam. */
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
  guarda: number
  colunas: number
  abaixa: number
  agarra: number
  arranca: number
  estica: number
  tomba: number
  esmaga: number
  afunda: number
  fim: number
}

interface Coliseu {
  torre: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  cor: 'w' | 'b'
  inicio: number
  tempos: Tempos
  escala: number
  /** O começo, a frente (da torre pra peça) e a esquerda da torre, no chão. */
  origem: THREE.Vector3
  frente: THREE.Vector3
  lado: THREE.Vector3
  giroDaTorre: THREE.Quaternion
  /** O caminho da torre na linha da frente: o recuo, o pulo, o acerto e o pouso. */
  recuo: number
  sPulo: number
  sAcerto: number
  sPouso: number
  /** A altura do pulo no acerto (a cabeça do martelo na altura do peito). */
  alturaDoPulo: number
  /** A vítima: onde estava, o giro de frente pra torre, onde cai e onde fica depois de deslizar. */
  posVitima: THREE.Vector3
  giroDaVitima: THREE.Quaternion
  pouso: THREE.Vector3
  deitada: THREE.Vector3
  alturaDaVitima: number
  meioDaVitima: number
  ossosDaTorre: OssoSalvo[]
  ossosDaVitima: OssoSalvo[]
  martelo: THREE.Group
  /** A torre não tinha arma: a marreta é só da habilidade (surge e some num brilho). */
  marteloDaHabilidade: boolean
  marteloNaMao: boolean
  colunas: [Coluna, Coluna]
  correntes: Correntes
  cenario: Cenario
  arena: ArenaAberta | undefined
  esmagada: { pose: OssoSalvo[]; escala: THREE.Vector3; altura: number } | null
  marcos: Set<string>
  ultimoRastro: { ponto: THREE.Vector3; t: number } | null
  /** A fase da passada na corrida (um pé no chão a cada meia volta). */
  fase: number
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

export function coliseu(torre: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: 'w' | 'b', arena: ArenaAberta | undefined, continua: () => boolean, avisos: AvisosDoColiseu) {
  voltarAoDescanso(vitima)
  novaSequenciaRPG(vitima)
  mostrarEspadaRPG(vitima, false)
  const escala = torre.scale.x
  const origem = torre.position.clone().setY(0)
  const posVitima = vitima.position.clone()
  const frente = new THREE.Vector3(posVitima.x - origem.x, 0, posVitima.z - origem.z)
  const distancia = frente.length()
  if (distancia > 1e-4) frente.divideScalar(distancia)
  else frente.set(0, 0, 1).applyQuaternion(torre.quaternion).setY(0).normalize()
  const lado = new THREE.Vector3().crossVectors(CIMA, frente).normalize()
  // onde o martelo pega: a cabeça dele na pose do acerto, na frente do peito da peça, na altura dele
  const cabeca = cabecaNa(NO_PEITO)
  const alturaDaVitima = alturaDaPeca(vitima)
  const peito = ALTURA_DO_PEITO * alturaDaVitima
  const alturaDoPulo = Math.max(0.2 * escala, peito - cabeca.y * escala)
  const alcance = (cabeca.z + 0.17) * escala + bordaDaVitima(vitima, torre) * vitima.scale.x
  const sAcerto = distancia - alcance
  // o pulo cobre o fim; perto demais, a torre recua antes pra tomar distância
  const sPulo = sAcerto - PULO * escala
  const recuo = Math.max(0, -sPulo)
  const corrida = Math.max(0, sPulo)
  const comeco = PREPARO + (recuo > 0 ? RECUO_MS + (200 * recuo) / escala : 0)
  const pulo = Math.max(comeco + duracaoDaCorrida(corrida, escala), SACADA_ATE + 40)
  const acerto = pulo + PULO_MS
  const pousoT = acerto + VOO_DA_TORRE
  const pousoV = acerto + VOO_DA_VITIMA
  const colunas = pousoV + COLUNAS_DEPOIS
  const abaixa = colunas + COLUNAS_MS + 120
  const agarra = abaixa + ABAIXA_MS
  const arranca = agarra + ARRANCA_MS
  const estica = arranca + ESTICA_MS
  const tomba = estica + PUXADAS * PUXADA_MS
  const esmaga = tomba + QUEDA_MS
  const afunda = esmaga + FICA_MS
  const tempos: Tempos = { corrida: comeco, pulo, acerto, pousoT, pousoV, guarda: pousoT + GUARDA_DEPOIS, colunas, abaixa, agarra, arranca, estica, tomba, esmaga, afunda, fim: afunda + AFUNDA_MS + 150 }
  // onde tudo fica: a peça cai VOO adiante e desliza; as colunas dos dois lados de onde ela para; a torre pousa antes
  const pouso = posVitima.clone().setY(0).addScaledVector(frente, VOO)
  const deitada = pouso.clone().addScaledVector(frente, DESLIZA)
  const sPouso = distancia + VOO - TORRE_ANTES
  // a coluna da esquerda (da torre) fica na faixa de trás e cai pra direita; a da direita, na da frente, pra esquerda.
  // A corrente de cada uma desce do alto dela até a argola ao pé da outra, e dali vai pela mão do mesmo lado da argola
  const baseE = deitada.clone().addScaledVector(lado, AO_LADO).addScaledVector(frente, FAIXA)
  const baseD = deitada.clone().addScaledVector(lado, -AO_LADO).addScaledVector(frente, -FAIXA)
  const argolaE = deitada.clone().addScaledVector(lado, -AO_LADO).addScaledVector(frente, FAIXA)
  const argolaD = deitada.clone().addScaledVector(lado, AO_LADO).addScaledVector(frente, -FAIXA)
  const colunasDaTorre: [Coluna, Coluna] = [criarColuna(cena, cor, baseE, lado.clone().negate(), argolaE, frente), criarColuna(cena, cor, baseD, lado.clone(), argolaD, frente)]
  const arma = String(torre.userData.arma ?? 'nenhuma')
  const martelo = criarMarreta(cor, ARMAS_DA_TORRE.includes(arma) ? arma : 'marreta')
  martelo.visible = false
  torre.add(martelo)
  // o coliseu em volta da luta toda, do começo da corrida até as colunas
  const cenario = criarCenario(origem.clone().lerp(deitada, 0.5), cor)
  if (arena) arena.adicionar(cenario.grupo)
  else cena.add(cenario.grupo)
  torre.userData.poseDeHabilidade = true
  vitima.userData.poseDeHabilidade = true
  // a vítima vira de frente pra torre
  const giroDaVitima = new THREE.Quaternion().setFromAxisAngle(CIMA, Math.atan2(-frente.x, -frente.z))
  coliseus.add({
    torre,
    vitima,
    cena,
    cor,
    inicio: agoraDoJogo(),
    tempos,
    escala,
    origem,
    frente,
    lado,
    giroDaTorre: new THREE.Quaternion().setFromAxisAngle(CIMA, Math.atan2(frente.x, frente.z)),
    recuo,
    sPulo: Math.max(-recuo, sPulo),
    sAcerto,
    sPouso,
    alturaDoPulo,
    posVitima,
    giroDaVitima,
    pouso,
    deitada,
    alturaDaVitima,
    meioDaVitima: 0.45 * alturaDaVitima,
    ossosDaTorre: [],
    ossosDaVitima: [],
    martelo,
    marteloDaHabilidade: !ARMAS_DA_TORRE.includes(arma),
    marteloNaMao: false,
    colunas: colunasDaTorre,
    correntes: criarCorrentes(cena, cor),
    cenario,
    arena,
    esmagada: null,
    marcos: new Set(),
    ultimoRastro: null,
    fase: 0,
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

function quadroDoMartelo(c: Coliseu, t: number, faseDaCorrida: number): QuadroDoMartelo | null {
  const { tempos } = c
  const costas = lugarNasCostas(c.torre)
  if (t < SACA_DE) return null
  if (t < ALCANCA_ATE) {
    // sem arma, a marreta surge já nas costas, num brilho, pra mão ir buscar
    return { naMao: c.marteloDaHabilidade ? costas : null, cabo: costas, tronco: 0, direita: sobe(t, SACA_DE, ALCANCA_ATE), esquerda: 0, pegada: PEGADA_NAS_COSTAS }
  }
  if (t < SACADA_ATE) {
    const u = sobe(t, ALCANCA_ATE, SACADA_ATE)
    const lugar = entreLugares(costas, lugarDa(CARREGA), u, true)
    return { naMao: lugar, cabo: lugar, tronco: CARREGA.tronco * u, direita: 1, esquerda: suave(Math.min(1, Math.max(0, (u - 0.55) / 0.45))), pegada: THREE.MathUtils.lerp(PEGADA_NAS_COSTAS, PEGADA_MAO_DIREITA, u) }
  }
  const segurando = (lugar: LugarDaArma, tronco: number): QuadroDoMartelo => ({ naMao: lugar, cabo: lugar, tronco, direita: 1, esquerda: 1, pegada: PEGADA_MAO_DIREITA })
  if (t < tempos.pulo) {
    // correndo, o martelo balança um pouco com a passada
    const lugar = lugarDa(CARREGA)
    lugar.pos.y += 0.012 * Math.sin(faseDaCorrida * 2)
    return segurando(lugar, CARREGA.tronco)
  }
  if (t < tempos.acerto) {
    const u = fracao(t, tempos.pulo, tempos.acerto)
    if (u < ARMA_ATRAS) {
      const { lugar, tronco } = entrePoses(CARREGA, ATRAS, suave(u / ARMA_ATRAS))
      return segurando(lugar, tronco)
    }
    // o balanço acelera até o peito
    const w = Math.pow((u - ARMA_ATRAS) / (1 - ARMA_ATRAS), 1.6)
    const { lugar, tronco } = w < 0.5 ? entrePoses(ATRAS, EMBAIXO, w / 0.5) : entrePoses(EMBAIXO, NO_PEITO, (w - 0.5) / 0.5)
    return segurando(lugar, tronco)
  }
  if (t < tempos.acerto + SEGUE_MS) {
    const u = fracao(t, tempos.acerto, tempos.acerto + SEGUE_MS)
    const { lugar, tronco } = entrePoses(NO_PEITO, NO_ALTO, 1 - (1 - u) * (1 - u))
    return segurando(lugar, tronco)
  }
  if (t < tempos.pousoT) {
    const u = fracao(t, tempos.acerto + SEGUE_MS, tempos.pousoT)
    const { lugar, tronco } = entrePoses(NO_ALTO, NO_CHAO, u * u * u)
    return segurando(lugar, tronco)
  }
  const ergue = tempos.guarda
  if (t < ergue) {
    // batido no chão, o cabo ainda treme
    const lugar = lugarDa(NO_CHAO)
    lugar.giro.multiply(new THREE.Quaternion().setFromAxisAngle(LADO, 0.05 * Math.exp(-(t - tempos.pousoT) / 90) * Math.sin((t - tempos.pousoT) / 22)))
    return segurando(lugar, NO_CHAO.tronco * (1 - 0.4 * sobe(t, tempos.pousoT + 150, ergue)))
  }
  if (t < ergue + ERGUE_MS) {
    const { lugar, tronco } = entrePoses(NO_CHAO, ERGUIDO, sobe(t, ergue, ergue + ERGUE_MS))
    return segurando(lugar, tronco * 0.6)
  }
  if (t < ergue + ERGUE_MS + COSTAS_MS) {
    const u = sobe(t, ergue + ERGUE_MS, ergue + ERGUE_MS + COSTAS_MS)
    const lugar = entreLugares(lugarDa(ERGUIDO), costas, u, true)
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

/** Quanto a torre recuou depois do pouso: o passo pra esticar as correntes, um pouco a cada puxão, o último puxão e o
 * tropeço quando as colunas cedem. */
function recuoNoPuxao(c: Coliseu, t: number): number {
  const { tempos } = c
  let recuo = 0.22 * sobe(t, tempos.arranca + 50, tempos.estica - 80)
  for (let i = 0; i < PUXADAS; i++) {
    const de = tempos.estica + i * PUXADA_MS
    recuo += 0.05 * sobe(t, de + 0.3 * PUXADA_MS, de + 0.45 * PUXADA_MS)
  }
  recuo += 0.18 * sobe(t, tempos.tomba, tempos.tomba + 200)
  recuo += 0.1 * sobe(t, tempos.tomba + 0.55 * QUEDA_MS, tempos.esmaga + 250)
  return recuo
}

/** A pose dos puxões: o tronco, quanto agacha e onde vão as mãos (no espaço da torre). */
function puxando(c: Coliseu, t: number, agora: number): { tronco: number; agacha: number; esquerda: THREE.Vector3; direita: THREE.Vector3 } {
  const { tempos } = c
  const esquerda = new THREE.Vector3(0.1, 0.4, 0.2)
  const direita = new THREE.Vector3(-0.1, 0.38, 0.16)
  let tronco = -0.28 * sobe(t, tempos.arranca, tempos.estica)
  let agacha = 0.05 * sobe(t, tempos.arranca, tempos.estica)
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  for (let i = 0; i < PUXADAS; i++) {
    const de = tempos.estica + i * PUXADA_MS
    const q = (t - de) / PUXADA_MS
    if (q < 0 || q >= 1) continue
    // a mão da vez vai à frente pela corrente, agarra e puxa até o peito com o corpo todo; depois segura, tremendo
    const daVez = i % 2 === 0 ? esquerda : direita
    const alcanca = sobe(q, 0, 0.3) * (1 - sobe(q, 0.3, 0.45))
    const puxa = sobe(q, 0.3, 0.45)
    daVez.z += 0.16 * alcanca - 0.12 * puxa
    daVez.y += 0.03 * alcanca
    tronco += 0.12 * alcanca - 0.22 * puxa * (1 - 0.3 * sobe(q, 0.6, 1))
    agacha += 0.02 * puxa
    if (q > 0.45) tronco += (acaso(desenho + i) - 0.5) * 0.04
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
  let s = 0
  let altura = 0
  let agacha = 0
  let faseDaCorrida = 0
  if (t < tempos.corrida) {
    if (c.recuo > 0) {
      const u = fracao(t, 40, tempos.corrida)
      s = -c.recuo * suave(u)
      altura = 0.09 * escala * Math.sin(Math.PI * u)
    }
    agacha = 0.035 * sobe(t, 0, PREPARO)
  } else if (t < tempos.pulo) {
    const correu = t - tempos.corrida
    s = -c.recuo + andado(escala, correu, c.sPulo + c.recuo)
    faseDaCorrida = Math.max(correu * 0.001 * PASSOS_POR_S, (s + c.recuo) / (PASSADA * escala)) * 2 * Math.PI
    c.fase = faseDaCorrida
    agacha = 0.035 + 0.05 * sobe(t, tempos.pulo - 90, tempos.pulo)
  } else if (t < tempos.acerto) {
    const u = fracao(t, tempos.pulo, tempos.acerto)
    s = THREE.MathUtils.lerp(c.sPulo, c.sAcerto, u)
    altura = c.alturaDoPulo * (1 - (1 - u) * (1 - u))
    agacha = 0.085 * (1 - sobe(u, 0, 0.2))
  } else if (t < tempos.pousoT) {
    const u = fracao(t, tempos.acerto, tempos.pousoT)
    s = THREE.MathUtils.lerp(c.sAcerto, c.sPouso, u)
    altura = c.alturaDoPulo * (1 - u * u) + 0.25 * escala * 4 * u * (1 - u)
  } else {
    s = c.sPouso - recuoNoPuxao(c, t)
    // o pouso pesado, agachado, levantando devagar; e o agachar pra pegar as correntes
    agacha = 0.15 * (1 - sobe(t, tempos.pousoT + 60, tempos.pousoT + 700)) + 0.17 * sobe(t, tempos.abaixa, tempos.agarra) * (1 - sobe(t, tempos.agarra + 100, tempos.arranca))
  }
  const noChao = t >= tempos.pousoT
  const puxa = noChao ? puxando(c, t, agora) : null
  if (puxa) agacha += puxa.agacha
  torre.position.copy(c.origem).addScaledVector(c.frente, s)
  torre.position.y = altura - agacha * escala
  torre.quaternion.copy(c.giroDaTorre)
  torre.updateWorldMatrix(true, true)
  const noMundo = (v: THREE.Vector3) => torre.localToWorld(v.clone())

  // o martelo (vai na frente de tudo: o lugar das costas sai do peito do clipe, antes de o tronco inclinar)
  const quadro = quadroDoMartelo(c, t, faseDaCorrida)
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

  // o tronco: inclinado pra frente correndo; o do martelo; o de agachar pras correntes e o dos puxões
  let tronco = quadro ? quadro.tronco : 0
  if (t >= tempos.corrida && t < tempos.pulo) tronco += 0.15
  tronco += 0.6 * sobe(t, tempos.abaixa, tempos.agarra) * (1 - sobe(t, tempos.agarra + 100, tempos.arranca))
  if (puxa) tronco += puxa.tronco
  girarTronco(torre, tronco)
  // olhando as colunas subirem: a cabeça pra cima
  const olha = sobe(t, tempos.colunas + 200, tempos.colunas + 700) * (1 - sobe(t, tempos.abaixa - 100, tempos.abaixa + 200))
  const pescoco = ossoRPG(torre, 'Neck')
  if (pescoco && olha > 0.001) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(LADO.clone().transformDirection(torre.matrixWorld), -0.35 * olha))

  // as pernas
  const pe = (x: number, y: number, z: number) => noMundo(new THREE.Vector3(x, y, z))
  if (t < tempos.corrida) {
    const noAr = c.recuo > 0 && altura > 0.01
    levarPernaAte(torre, 'Left', pe(0.06, agacha + (noAr ? 0.05 : 0), 0.03), 1)
    levarPernaAte(torre, 'Right', pe(-0.06, agacha + (noAr ? 0.05 : 0), -0.03), 1)
  } else if (t < tempos.pulo) {
    for (const [lado, x, desvio] of [
      ['Left', 0.06, 0],
      ['Right', -0.06, Math.PI],
    ] as const) {
      const f = faseDaCorrida + desvio
      levarPernaAte(torre, lado, pe(x, agacha + 0.1 * Math.max(0, Math.cos(f)), 0.13 * Math.sin(f)), 1)
    }
  } else if (t < tempos.pousoT) {
    // no ar: o joelho esquerdo sobe e a perna direita vai pra trás; perto do pouso, as duas descem pro chão
    const u = fracao(t, tempos.pulo, tempos.pousoT)
    const estende = sobe(t, tempos.pousoT - 220, tempos.pousoT)
    const esquerdo = new THREE.Vector3(0.07, 0.18, 0.1).lerp(new THREE.Vector3(0.09, 0.02, 0.12), estende)
    const direito = new THREE.Vector3(-0.07, 0.12, -0.15).lerp(new THREE.Vector3(-0.09, 0.02, -0.1), estende)
    const recolhe = sobe(u, 0, 0.15)
    levarPernaAte(torre, 'Left', noMundo(new THREE.Vector3(0.06, agacha, 0.03).lerp(esquerdo, recolhe)), 1)
    levarPernaAte(torre, 'Right', noMundo(new THREE.Vector3(-0.06, agacha, -0.03).lerp(direito, recolhe)), 1)
  } else {
    // no chão, na base de puxar: o pé esquerdo à frente, o direito atrás; no recuo pra esticar, um passo de cada pé
    const passo = (de: number, ate: number) => 0.05 * Math.sin(Math.PI * fracao(t, de, ate))
    const meio = (tempos.arranca + tempos.estica) / 2
    const abre = sobe(t, tempos.arranca, tempos.estica)
    levarPernaAte(torre, 'Left', pe(0.09, agacha + passo(meio, tempos.estica - 60), 0.12 + 0.03 * abre), 1)
    levarPernaAte(torre, 'Right', pe(-0.09, agacha + passo(tempos.arranca + 30, meio), -0.1 - 0.06 * abre), 1)
  }

  // os braços: no martelo; correndo, o esquerdo balança até ir pro cabo; nas correntes
  if (quadro) {
    const pegada = (sCabo: number) => torre.localToWorld(new THREE.Vector3(0, sCabo, 0).applyQuaternion(quadro.cabo.giro).add(quadro.cabo.pos))
    if (quadro.direita > 0) levarBracoAte(torre, 'Right', pegada(quadro.pegada), quadro.direita)
    if (quadro.esquerda > 0) levarBracoAte(torre, 'Left', pegada(PEGADA_MAO_ESQUERDA), quadro.esquerda)
    if (t >= tempos.corrida && t < SACADA_ATE && quadro.esquerda < 1) {
      levarBracoAte(torre, 'Left', noMundo(new THREE.Vector3(0.13, 0.44 + 0.03 * Math.sin(faseDaCorrida + Math.PI), 0.02 + 0.11 * Math.sin(faseDaCorrida + Math.PI))), 1 - quadro.esquerda, new THREE.Vector3(0.3, -0.5, -1))
    }
  }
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
    }
  }
}

/** As pontas das correntes no chão, na frente da torre pousada: a esquerda e a direita. */
function pontasNoChao(c: Coliseu): [THREE.Vector3, THREE.Vector3] {
  const daTorre = c.origem.clone().addScaledVector(c.frente, c.sPouso + 0.3 * c.escala)
  return [daTorre.clone().addScaledVector(c.lado, 0.1 * c.escala).setY(0.03), daTorre.clone().addScaledVector(c.lado, -0.1 * c.escala).setY(0.03)]
}

// --- a vítima -------------------------------------------------------------------------------------------------------

/** Põe a vítima com o meio do corpo em `meio`, girada `angulo` pra trás (em volta da esquerda da torre), sem nenhuma
 * ponta abaixo do chão. */
function colocarVitima(c: Coliseu, meio: THREE.Vector3, angulo: number) {
  const giro = new THREE.Quaternion().setFromAxisAngle(c.lado, angulo).multiply(c.giroDaVitima)
  c.vitima.quaternion.copy(giro)
  const doPeAoMeio = new THREE.Vector3(0, c.meioDaVitima, 0).applyQuaternion(giro)
  const doMeioAoAlto = new THREE.Vector3(0, c.alturaDaVitima - c.meioDaVitima, 0).applyQuaternion(giro)
  const pe = meio.clone().sub(doPeAoMeio)
  const alto = meio.clone().add(doMeioAoAlto)
  const maisBaixo = Math.min(pe.y, alto.y)
  if (maisBaixo < 0.05) pe.y += 0.05 - maisBaixo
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
    // vira de frente pra torre e, vendo o pulo, se encolhe com os braços na frente do rosto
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
    }
    return
  }
  if (c.esmagada) {
    restaurarOssos(c.esmagada.pose)
    const a = Math.min(1, (t - tempos.esmaga) / 80)
    const e = c.esmagada.escala
    // deitada, a vertical do mundo é a frente da peça: achata nela
    vitima.scale.set(e.x * (1 + 0.2 * a), e.y * (1 + 0.12 * a), e.z * (1 - 0.75 * a))
    vitima.position.y = THREE.MathUtils.lerp(c.esmagada.altura, 0.03 * s, a) - afundou(c, t)
    if (vitima.position.y < -0.6) vitima.visible = false
    return
  }
  if (t < tempos.pousoV) {
    // no ar: o meio do corpo num arco, girando pra trás, os braços e as pernas arrastados
    const u = fracao(t, tempos.acerto, tempos.pousoV)
    const anda = 1 - Math.pow(1 - u, 1.4)
    const de = c.posVitima.clone().add(new THREE.Vector3(0, c.meioDaVitima, 0))
    const ate = c.pouso.clone().setY(meiaGrossura)
    const meio = de.lerp(ate, anda).addScaledVector(CIMA, 4 * ARCO_DO_VOO * u * (1 - u))
    colocarVitima(c, meio, GIRO_NO_AR * (1 - Math.pow(1 - u, 1.5)))
    corpoLargado(vitima, { pratras: 0.9, abertura: 0.25 + 0.2 * u, arco: 0.5 }, agora)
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
  const meio = c.pouso.clone().lerp(c.deitada, desliza).setY(meiaGrossura + quique)
  colocarVitima(c, meio, GIRO_NO_AR - 0.12 * Math.sin(Math.PI * fracao(noChao, 0, 260)))
  vitima.position.y -= afundou(c, t)
  vitima.updateWorldMatrix(true, true)
  const esparrama = fracao(noChao, 0, 140)
  // tonta, tenta se erguer quando as colunas sobem (olhando pra uma e pra outra), cai de novo; nos puxões, treme; e,
  // quando elas tombam, ergue os braços pra elas
  const ergue = 0.4 * sobe(t, tempos.colunas + 150, tempos.colunas + 700) * (1 - sobe(t, tempos.agarra, tempos.agarra + 400))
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
  const olhar = Math.sin((t - tempos.colunas) / 420) * sobe(t, tempos.colunas + 300, tempos.colunas + 800) * (1 - sobe(t, tempos.tomba, tempos.tomba + 300))
  girar('Neck', aoLongo, 0.6 * olhar)
  if (terror > 0.001) {
    const desenho = Math.floor(agora / QUADRO_EM_DOIS)
    const treme = (acaso(desenho + 5) - 0.5) * 0.04 * s
    const peito = ossoRPG(vitima, 'Spine2')?.getWorldPosition(new THREE.Vector3()) ?? vitima.position.clone()
    levarBracoAte(vitima, 'Left', peito.clone().add(new THREE.Vector3(0, 0.28 * s + treme, 0)).addScaledVector(ladoDela, 0.1 * s), terror)
    levarBracoAte(vitima, 'Right', peito.clone().add(new THREE.Vector3(0, 0.28 * s - treme, 0)).addScaledVector(ladoDela, -0.1 * s), terror)
  }
}

// --- as colunas, as correntes e o cenário, a cada quadro -----------------------------------------------------------

/** O quanto tudo já afundou no chão no fim. */
const afundou = (c: Coliseu, t: number) => 1.8 * Math.pow(fracao(t, c.tempos.afunda, c.tempos.afunda + AFUNDA_MS), 2)

/** A inclinação das colunas agora: os puxões (cada um um pouco mais, voltando um tico), e a queda, acelerando. */
function inclinacao(c: Coliseu, t: number): number {
  const { tempos } = c
  if (t >= tempos.tomba) {
    const u = fracao(t, tempos.tomba, tempos.esmaga)
    return INCLINACAO[PUXADAS - 1] + (Math.PI / 2 - INCLINACAO[PUXADAS - 1]) * Math.pow(u, 2.2)
  }
  let angulo = 0
  for (let i = 0; i < PUXADAS; i++) {
    const de = tempos.estica + i * PUXADA_MS
    const antes = i === 0 ? 0 : INCLINACAO[i - 1]
    const q = (t - de) / PUXADA_MS
    if (q < 0.3) continue
    // o puxão leva até a inclinação dele passando um pouco, e ela volta um tico
    const vai = sobe(q, 0.3, 0.5)
    const volta = 0.12 * (INCLINACAO[i] - antes) * sobe(q, 0.5, 1)
    angulo = antes + (INCLINACAO[i] - antes) * vai * (1 + 0.15 * (1 - vai)) - volta
  }
  return angulo
}

function moverColunas(c: Coliseu, t: number, agora: number) {
  const { tempos } = c
  if (t < tempos.colunas) return
  const sobem = fracao(t, tempos.colunas, tempos.colunas + COLUNAS_MS)
  // sobem do chão desacelerando, tremendo, e assentam com um tranco
  const abaixo = ALTURA_DA_COLUNA * Math.pow(1 - sobem, 2.2) - 0.03 * Math.sin(Math.PI * fracao(t, tempos.colunas + COLUNAS_MS, tempos.colunas + COLUNAS_MS + 160))
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const tremor = sobem < 1 ? 0.015 : t >= tempos.estica && t < tempos.esmaga ? 0.004 : 0
  const angulo = inclinacao(c, t)
  // na queda, cravam no chão, quicam um pouco e assentam
  const desdeAQueda = t - tempos.esmaga
  const crava = desdeAQueda >= 0 ? CRAVA * Math.min(1, desdeAQueda / 70) : 0
  const quica = desdeAQueda >= 0 ? 0.04 * Math.exp(-desdeAQueda / 120) * Math.sin(desdeAQueda / 30) : 0
  for (const [i, coluna] of c.colunas.entries()) {
    coluna.grupo.visible = true
    const treme = new THREE.Vector3(acaso(desenho + i * 7) - 0.5, 0, acaso(desenho + i * 7 + 3) - 0.5).multiplyScalar(2 * tremor)
    porColuna(coluna, abaixo + crava + afundou(c, t), angulo - quica, treme)
    coluna.argola.visible = true
    coluna.argola.position.y = -0.3 * Math.pow(1 - sobem, 2) - afundou(c, t)
  }
}

function moverCorrentes(c: Coliseu, t: number, agora: number) {
  const { tempos, correntes } = c
  if (t < tempos.colunas) return
  const m = correntes.malha
  m.count = 2 * (ELOS_NO_ALTO + ELOS_NO_CHAO)
  const pontas = pontasNoChao(c)
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  // as mãos que seguram (a esquerda pega a corrente da coluna da direita, cuja argola fica à esquerda)
  const maos = [ossoRPG(c.torre, 'LeftHand'), ossoRPG(c.torre, 'RightHand')].map((osso) => osso?.getWorldPosition(new THREE.Vector3()))
  const segura = t >= tempos.agarra && t < tempos.esmaga + 60
  const arrancou = fracao(t, tempos.agarra, tempos.arranca)
  const estica = sobe(t, tempos.arranca, tempos.estica)
  const abaixo = afundou(c, t)
  const cede = sobe(t, tempos.tomba + 0.45 * QUEDA_MS, tempos.esmaga)
  c.colunas.forEach((coluna, i) => {
    // a corrente desta coluna vai pela mão do lado da argola dela: a da esquerda da torre (i = 0) tem a argola à direita
    const indiceDaMao = i === 0 ? 1 : 0
    // no fim, a corrente afunda com as colunas: as contas são feitas no chão de antes, e `abaixo` desce tudo junto
    const olhal = olhalDa(coluna)
    olhal.y += abaixo
    const argola = coluna.noChao.clone().setY(0.1)
    // do alto à argola: solta e balançando antes de esticar; esticada nos puxões; na queda, a mesma corrente num arco
    // cada vez menor (o alto chega perto da argola) e deitada no chão
    const esticada = olhal.distanceTo(argola)
    let folgaNoAlto = THREE.MathUtils.lerp(0.5, 0.03, estica) + (t < tempos.arranca ? 0.04 * Math.sin(agora / 300 + i) : 0)
    if (t >= tempos.tomba) {
      const comprimento = coluna.grupo.userData.comprimentoDaCorrente as number | undefined
      if (comprimento === undefined) coluna.grupo.userData.comprimentoDaCorrente = esticada
      else folgaNoAlto = Math.max(0.03, folgaDoArco(comprimento, esticada))
    }
    trecho(m, i * (ELOS_NO_ALTO + ELOS_NO_CHAO), ELOS_NO_ALTO, olhal, argola, folgaNoAlto, abaixo)
    // da argola à mão: enterrada até a torre arrancar (só a ponta pra fora); arrancada aos poucos, da mão pra argola
    const mao = maos[indiceDaMao]
    let ponta = pontas[indiceDaMao].clone()
    if (segura && mao) ponta = ponta.lerp(mao, sobe(t, tempos.agarra, tempos.agarra + 80))
    else if (t >= tempos.esmaga + 60 && mao) ponta = mao.clone().lerp(ponta.clone().setY(0.02), sobe(t, tempos.esmaga + 60, tempos.esmaga + 300))
    const fora = t < tempos.agarra ? 0.06 : 0.06 + 0.94 * arrancou
    const enterrada = (u: number) => sobe(u, fora, fora + 0.08)
    let folgaNoChao = THREE.MathUtils.lerp(0.3, 0.015, estica) + 0.3 * cede
    if (t >= tempos.estica && t < tempos.tomba) folgaNoChao += 0.008 * (acaso(desenho + i * 3) - 0.5)
    trecho(m, i * (ELOS_NO_ALTO + ELOS_NO_CHAO) + ELOS_NO_ALTO, ELOS_NO_CHAO, ponta, argola, folgaNoChao, abaixo, fora < 1 ? enterrada : undefined)
  })
  m.instanceMatrix.needsUpdate = true
}

function moverCenario(c: Coliseu, t: number) {
  const u = fracao(t, c.tempos.acerto + MURALHA_DEPOIS, c.tempos.acerto + MURALHA_DEPOIS + MURALHA_MS)
  c.cenario.muralha.position.y = -ALTURA_DA_MURALHA * Math.pow(1 - u, 2.4)
  c.cenario.materialDaAreia.opacity = 0.95 * sobe(u, 0, 0.6)
  c.cenario.areia.visible = u > 0
  c.cenario.muralha.visible = u > 0
}

// --- os avisos ------------------------------------------------------------------------------------------------------

function avisar(c: Coliseu, t: number) {
  const { tempos, torre, escala } = c
  const pontoDaTorre = (altura: number) => torre.position.clone().setY(torre.position.y + altura * escala)
  if (primeiraVez(c, 'brilho', t, BRILHO)) {
    const cabeca = ossoRPG(torre, 'Head')
    c.avisos.aoBrilhar(cabeca ? cabeca.getWorldPosition(new THREE.Vector3()).addScaledVector(c.frente, 0.07 * escala) : pontoDaTorre(0.7))
  }
  // os passos da corrida: um pé encosta no chão a cada meia volta da passada (a partir de um quarto de volta)
  if (t >= tempos.corrida && t < tempos.pulo) {
    const passos = Math.floor(c.fase / Math.PI - 0.5) + 1
    if (primeiraVez(c, `passo${passos}`, t, 0) && passos > 0) c.avisos.aoPisar()
  }
  if (primeiraVez(c, 'pulo', t, tempos.pulo)) c.avisos.aoSaltar(torre.position.clone().setY(0))
  // o ar do martelo passando por baixo: as meias-luas no plano do balanço, cada vez mais fortes
  for (const [i, u] of [0.55, 0.75, 0.92].entries()) {
    if (primeiraVez(c, `balanco${i}`, t, tempos.pulo + u * PULO_MS)) {
      const cabeca = c.martelo.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, COMPRIMENTO_CABO_MARRETA * 0.5 * escala, 0).applyQuaternion(c.martelo.getWorldQuaternion(new THREE.Quaternion())))
      c.avisos.aoBalancar(cabeca, c.lado, 0.5 + 0.25 * i)
    }
  }
  if (primeiraVez(c, 'acerto', t, tempos.acerto)) {
    const peito = c.posVitima.clone().setY(ALTURA_DO_PEITO * c.alturaDaVitima).addScaledVector(c.frente, -0.1 * c.vitima.scale.x)
    c.avisos.aoAcertar(peito, c.frente.clone().setY(0.35).normalize())
    const inicio = agoraDoJogo()
    c.avisos.aoVoo({ pouso: c.deitada.clone(), foraDoTabuleiro: false, progresso: () => Math.min(1, (agoraDoJogo() - inicio) / VOO_DA_VITIMA) })
  }
  if (primeiraVez(c, 'muralha', t, tempos.acerto + MURALHA_DEPOIS)) c.avisos.aoErguerAMuralha()
  if (primeiraVez(c, 'pousoT', t, tempos.pousoT)) {
    const cabeca = c.martelo.localToWorld(new THREE.Vector3(0, COMPRIMENTO_CABO_MARRETA, 0))
    c.avisos.aoPousarATorre(cabeca.setY(0))
  }
  if (primeiraVez(c, 'pousoV', t, tempos.pousoV)) c.avisos.aoPousarAVitima(c.pouso.clone())
  const bases = c.colunas.map((coluna) => coluna.base.clone())
  const topos = () => c.colunas.map((coluna) => olhalDa(coluna))
  if (primeiraVez(c, 'colunas', t, tempos.colunas)) {
    c.avisos.aoErguerColunas(bases)
    // a câmera olha as colunas de frente (pela linha da frente), com a torre, a peça e onde elas caem
    const alto = new THREE.Vector3(0, ALTURA_DA_COLUNA, 0)
    const torreNoChao = c.origem.clone().addScaledVector(c.frente, c.sPouso - 0.6)
    const caem = (ALTURA_DA_COLUNA - AO_LADO) * 0.85
    c.avisos.aoEnquadrar(
      [
        ...bases,
        ...bases.map((base) => base.clone().add(alto)),
        torreNoChao,
        torreNoChao.clone().setY(0.9 * escala),
        c.deitada.clone().addScaledVector(c.lado, caem).setY(0.4),
        c.deitada.clone().addScaledVector(c.lado, -caem).setY(0.4),
      ],
      c.lado,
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
      for (const [i, coluna] of c.colunas.entries()) c.avisos.aoArrancar(pontas[i === 0 ? 1 : 0].clone().lerp(coluna.noChao, u).setY(0.02))
    }
  }
  if (primeiraVez(c, 'estica', t, tempos.estica - 60)) c.avisos.aoEsticar()
  for (let i = 0; i < PUXADAS; i++) {
    if (primeiraVez(c, `puxa${i}`, t, tempos.estica + i * PUXADA_MS + 0.38 * PUXADA_MS)) c.avisos.aoPuxar(i, topos(), bases)
  }
  if (primeiraVez(c, 'tomba', t, tempos.tomba + 120)) c.avisos.aoTombar(topos())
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
    const peito = c.deitada.clone().setY(0.12 * c.vitima.scale.y)
    c.esmagada = { pose: salvarOssos(c.vitima, OSSOS_DA_VITIMA), escala: c.vitima.scale.clone(), altura: c.vitima.position.y }
    const pontos = c.colunas.map((coluna) => coluna.base.clone().addScaledVector(coluna.queda, AO_LADO).setY(0))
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
  for (const coluna of c.colunas) {
    coluna.grupo.removeFromParent()
    coluna.argola.removeFromParent()
  }
  c.correntes.malha.removeFromParent()
  c.correntes.malha.dispose()
  // sem a arena (não deveria acontecer), o cenário sai junto; na arena, sai com ela
  if (!c.arena) {
    c.cenario.grupo.removeFromParent()
    c.cenario.muralha.geometry.dispose()
    ;(c.cenario.muralha.material as THREE.Material).dispose()
    c.cenario.areia.geometry.dispose()
    c.cenario.materialDaAreia.dispose()
  }
}

/** Antes dos clipes, a cada quadro. */
export function desfazerPosesDosColiseus() {
  for (const c of coliseus) {
    restaurarOssos(c.ossosDaVitima)
    restaurarOssos(c.ossosDaTorre)
  }
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarColiseus(agora: number) {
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
    moverCenario(c, t)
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
      if (p.lugar.y < 0.04) {
        p.lugar.y = 0.04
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
