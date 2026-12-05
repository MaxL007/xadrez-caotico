import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { criarLivro, livroSozinho, type Livro } from './livroFlutuante'
import { linhaDaBainhaDaKatana, type LinhaDaBainha } from './bainha'

// Armaduras e armas da personalização. Todas as peças têm o mesmo corpo e o mesmo esqueleto do Mixamo, em
// pose de braços abertos: as medidas abaixo são as desse corpo, no espaço do modelo (frente em +Z, braço
// esquerdo em +X). Cada parte nova vira malha com esqueleto, presa ao osso da parte do corpo que cobre: assim
// acompanha os clipes (andar, golpes, mortais) sem conta nenhuma por quadro. As partes de mesmo material
// viram uma malha só, pra 16 peças vestidas não pesarem no celular.

export interface MateriaisDaPeca {
  armadura: THREE.Material
  detalhe: THREE.Material
  brilho: THREE.Material
  coroa: THREE.Material
  lamina: THREE.Material
}
type Papel = keyof MateriaisDaPeca

/** Um osso só, ou dois misturados pela altura do vértice (o tronco dobra entre o quadril e o peito). */
type Osso = string | { baixo: string; alto: string; y0: number; y1: number }

/** `naMao`/`naBainha`: a espada do peão, que aparece e some conforme ele saca e guarda; `naMao` também é a arma de mão do
 * bispo, da rainha e do rei, que vai pras costas na luta de mãos (armaNasCostas.ts). */
type Camada = 'fixa' | 'naMao' | 'naBainha'

interface Parte {
  geo: THREE.BufferGeometry
  papel: Papel
  osso: Osso
  pos: [number, number, number]
  rot?: [number, number, number]
  esc?: [number, number, number]
  camada?: Camada
  /** Matriz pronta, quando a parte segue uma linha qualquer (a bainha). Substitui pos/rot/esc. */
  matriz?: THREE.Matrix4
  /** A parte da personalização de onde ela vem (cabeca, arma, sela…): vestida com `porParte`, cada uma vira malha
   * própria, que pode aparecer sozinha. */
  parte?: string
}

type Lado = 'Left' | 'Right'
/** O braço e a perna esquerdos ficam em +X. */
const LADOS: [1 | -1, Lado][] = [
  [1, 'Left'],
  [-1, 'Right'],
]
const porLado = (montar: (s: 1 | -1, lado: Lado) => Parte[]) => LADOS.flatMap(([s, lado]) => montar(s, lado))

const caixa = (x: number, y: number, z: number, raio = 0.006) => new RoundedBoxGeometry(x, y, z, 2, Math.min(raio, x / 2, y / 2, z / 2) * 0.99)
const cilindro = (cima: number, baixo: number, altura: number, lados = 12) => new THREE.CylinderGeometry(cima, baixo, altura, lados)
const esfera = (raio: number, largura = 10, altura = 8) => new THREE.SphereGeometry(raio, largura, altura)
const cone = (raio: number, altura: number, lados = 8) => new THREE.ConeGeometry(raio, altura, lados)
const TRONCO: Osso = { baixo: 'Hips', alto: 'Spine2', y0: 0.31, y1: 0.61 }

// --- cabeça: o elmo fica por baixo do chapéu, da coroa ou da mitra, que dizem qual peça é ----------
function elmo(): Parte[] {
  return [
    { geo: cilindro(0.074, 0.079, 0.155), papel: 'armadura', osso: 'Head', pos: [0, 0.696, 0] },
    { geo: caixa(0.108, 0.018, 0.022), papel: 'detalhe', osso: 'Head', pos: [0, 0.712, 0.073] },
    { geo: caixa(0.016, 0.062, 0.016, 0.004), papel: 'coroa', osso: 'Head', pos: [0, 0.688, 0.081] },
    { geo: esfera(0.011), papel: 'brilho', osso: 'Head', pos: [0.078, 0.7, 0] },
    { geo: esfera(0.011), papel: 'brilho', osso: 'Head', pos: [-0.078, 0.7, 0] },
  ]
}

const CABECA: Record<string, () => Parte[]> = {
  elmo,
}

// --- ombros: trocam as ombreiras redondas do modelo -----------------------------------------------
const OMBROS: Record<string, () => Parte[]> = {
  placas: () =>
    porLado((s, lado) => [
      { geo: caixa(0.118, 0.028, 0.112), papel: 'armadura', osso: `${lado}Arm`, pos: [s * 0.115, 0.607, 0], rot: [0, 0, -s * 0.32] },
      { geo: caixa(0.104, 0.024, 0.102), papel: 'detalhe', osso: `${lado}Arm`, pos: [s * 0.138, 0.584, 0], rot: [0, 0, -s * 0.58] },
      { geo: esfera(0.011), papel: 'coroa', osso: `${lado}Arm`, pos: [s * 0.105, 0.626, 0] },
    ]),
  espinhos: () =>
    porLado((s, lado) => [
      { geo: new THREE.SphereGeometry(0.058, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), papel: 'armadura', osso: `${lado}Arm`, pos: [s * 0.112, 0.572, 0] },
      { geo: cone(0.014, 0.06), papel: 'detalhe', osso: `${lado}Arm`, pos: [s * 0.108, 0.648, 0], rot: [0, 0, -s * 0.15] },
      { geo: cone(0.012, 0.05), papel: 'detalhe', osso: `${lado}Arm`, pos: [s * 0.142, 0.628, 0.03], rot: [0.35, 0, -s * 0.55] },
      { geo: cone(0.012, 0.05), papel: 'detalhe', osso: `${lado}Arm`, pos: [s * 0.142, 0.628, -0.03], rot: [-0.35, 0, -s * 0.55] },
    ]),
}

// --- mãos: o modelo não tem mão, o antebraço termina no punho ---------------------------------------
function manoplas(): Parte[] {
  return porLado((s, lado) => [
    { geo: caixa(0.075, 0.064, 0.064, 0.01), papel: 'armadura', osso: `${lado}Hand`, pos: [s * 0.362, 0.565, 0] },
    { geo: cilindro(0.041, 0.047, 0.03, 10), papel: 'detalhe', osso: `${lado}ForeArm`, pos: [s * 0.312, 0.565, 0], rot: [0, 0, Math.PI / 2] },
    { geo: caixa(0.02, 0.07, 0.068, 0.005), papel: 'coroa', osso: `${lado}Hand`, pos: [s * 0.398, 0.565, 0] },
  ])
}

const MAOS: Record<string, () => Parte[]> = {
  manoplas,
  garras: () => [
    ...manoplas(),
    ...porLado((s, lado) =>
      [-0.02, 0, 0.02].map(
        (dy): Parte => ({ geo: cone(0.009, 0.058, 6), papel: 'detalhe', osso: `${lado}Hand`, pos: [s * 0.435, 0.565 + dy, 0.012], rot: [0, 0, -s * (Math.PI / 2)] }),
      ),
    ),
  ],
}

/** As mãos de sempre (pedido do usuário, 5/12: o modelo não tinha mão, o braço acabava no punho): a palma, os quatro
 * dedos meio dobrados (os do meio mais compridos) e o polegar pra frente, em blocos como o resto da peça e na cor do
 * corpo. Presas no osso da mão: seguem os clipes, os golpes e as pegadas das armas. As manoplas e as garras cobrem a mão
 * e ficam no lugar delas. Sem `parte`: não são equipamento (a promoção não as esconde, a vitrine não as lista). */
function maosDeSempre(): Parte[] {
  // [z, comprimento] de cada dedo, do mínimo (atrás) ao indicador (na frente)
  const dedos: [number, number][] = [
    [-0.0225, 0.038],
    [-0.0075, 0.046],
    [0.0075, 0.047],
    [0.0225, 0.042],
  ]
  return porLado((s, lado) => {
    const osso = `${lado}Hand`
    return [
      { geo: caixa(0.062, 0.034, 0.064, 0.01), papel: 'armadura', osso, pos: [s * 0.356, 0.565, 0.002] },
      ...dedos.map(
        ([z, comprimento]): Parte => ({ geo: caixa(comprimento, 0.021, 0.0142, 0.005), papel: 'armadura', osso, pos: [s * (0.381 + comprimento / 2), 0.558, z], rot: [0, 0, -s * 0.38] }),
      ),
      { geo: caixa(0.04, 0.021, 0.017, 0.005), papel: 'armadura', osso, pos: [s * 0.35, 0.56, 0.04], rot: [0, -s * 0.6, 0] },
    ]
  })
}

// --- peito ----------------------------------------------------------------------------------------
function couraca(): Parte[] {
  return [
    { geo: cilindro(0.112, 0.09, 0.2, 14), papel: 'armadura', osso: TRONCO, pos: [0, 0.495, 0] },
    { geo: cilindro(0.095, 0.095, 0.028, 14), papel: 'detalhe', osso: TRONCO, pos: [0, 0.392, 0] },
    { geo: caixa(0.036, 0.028, 0.012, 0.004), papel: 'coroa', osso: TRONCO, pos: [0, 0.392, 0.097] },
    { geo: caixa(0.018, 0.17, 0.02, 0.005), papel: 'coroa', osso: TRONCO, pos: [0, 0.5, 0.103], rot: [0.11, 0, 0] },
  ]
}

const PEITO: Record<string, () => Parte[]> = {
  brasao: () => [
    ...couraca(),
    { geo: caixa(0.088, 0.092, 0.016, 0.008), papel: 'detalhe', osso: TRONCO, pos: [0, 0.522, 0.11], rot: [0.11, 0, 0] },
    { geo: esfera(0.02), papel: 'brilho', osso: TRONCO, pos: [0, 0.527, 0.12] },
  ],
}

// --- calça ----------------------------------------------------------------------------------------
const CALCA: Record<string, () => Parte[]> = {
  grevas: () =>
    porLado((s, lado) => [
      { geo: caixa(0.076, 0.13, 0.035, 0.01), papel: 'armadura', osso: `${lado}Leg`, pos: [s * 0.09, 0.092, 0.045] },
      { geo: esfera(0.032), papel: 'coroa', osso: `${lado}Leg`, pos: [s * 0.09, 0.178, 0.04] },
      { geo: caixa(0.07, 0.12, 0.03, 0.01), papel: 'detalhe', osso: `${lado}UpLeg`, pos: [s * 0.056, 0.265, 0.04] },
    ]),
}

// --- botas: o pé do modelo é o fim da perna, que segue o osso da perna -------------------------------
function ferro(): Parte[] {
  return porLado((s, lado) => [
    { geo: caixa(0.086, 0.07, 0.14, 0.012), papel: 'armadura', osso: `${lado}Leg`, pos: [s * 0.09, 0.025, 0.025] },
    { geo: cilindro(0.05, 0.055, 0.035, 10), papel: 'detalhe', osso: `${lado}Leg`, pos: [s * 0.09, 0.076, 0] },
    { geo: caixa(0.082, 0.04, 0.03, 0.008), papel: 'coroa', osso: `${lado}Leg`, pos: [s * 0.09, 0.021, 0.094] },
  ])
}

const BOTAS: Record<string, () => Parte[]> = { ferro }

// --- cajados do bispo, da rainha e do rei -----------------------------------------------------------
// Ficam na mão como os do modelo: ao longo do braço aberto, com o enfeite do lado do corpo, que fica em
// cima quando o braço desce.
const Y_MAO = 0.565
const Z_CAJADO = 0.04

function haste(s: number, lado: Lado, papel: Papel, de = 0.1, ate = 0.6): Parte[] {
  const osso = `${lado}ForeArm`
  return [
    { geo: cilindro(0.011, 0.013, ate - de, 8), papel, osso, pos: [s * ((de + ate) / 2), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cilindro(0.016, 0.012, 0.026, 8), papel: 'coroa', osso, pos: [s * ate, Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
  ]
}

const CAJADOS: Record<string, (s: 1 | -1, lado: Lado) => Parte[]> = {
  cristal: (s, lado) => {
    const osso = `${lado}ForeArm`
    return [
      ...haste(s, lado, 'detalhe'),
      { geo: cilindro(0.021, 0.021, 0.02, 10), papel: 'coroa', osso, pos: [s * 0.103, Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.OctahedronGeometry(0.042), papel: 'brilho', osso, pos: [s * 0.056, Y_MAO, Z_CAJADO], esc: [1.45, 1, 1] },
      ...[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map(
        (a): Parte => ({
          geo: cone(0.006, 0.05, 5),
          papel: 'coroa',
          osso,
          pos: [s * 0.083, Y_MAO + Math.cos(a) * 0.024, Z_CAJADO + Math.sin(a) * 0.024],
          rot: [0, 0, s * (Math.PI / 2)],
        }),
      ),
    ]
  },
  cetro: (s, lado) => {
    const osso = `${lado}ForeArm`
    return [
      ...haste(s, lado, 'coroa', 0.135, 0.52),
      { geo: esfera(0.035, 12, 10), papel: 'brilho', osso, pos: [s * 0.102, Y_MAO, Z_CAJADO] },
      { geo: cilindro(0.037, 0.037, 0.009, 14), papel: 'coroa', osso, pos: [s * 0.102, Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
      { geo: caixa(0.05, 0.013, 0.013, 0.003), papel: 'coroa', osso, pos: [s * 0.048, Y_MAO, Z_CAJADO] },
      { geo: caixa(0.013, 0.013, 0.038, 0.003), papel: 'coroa', osso, pos: [s * 0.058, Y_MAO, Z_CAJADO] },
    ]
  },
  lua: (s, lado) => {
    const osso = `${lado}ForeArm`
    // a lua crescente aberta pro lado do corpo: o vão do arco fica na direção -s
    const arco = Math.PI * 1.25
    const vao = s === 1 ? Math.PI : 0
    return [
      ...haste(s, lado, 'detalhe'),
      { geo: new THREE.TorusGeometry(0.045, 0.011, 6, 18, arco), papel: 'coroa', osso, pos: [s * 0.055, Y_MAO, Z_CAJADO], rot: [0, 0, vao - arco - (Math.PI * 2 - arco) / 2] },
      { geo: esfera(0.017), papel: 'brilho', osso, pos: [s * 0.05, Y_MAO, Z_CAJADO] },
    ]
  },
}

/** A lança do cavaleiro, na mão direita e ao longo do braço como os cajados: a haste passa pela mão, a guarda em cone
 * logo à frente dela e a ponta de metal lá na frente. */
function lanca(): Parte[] {
  const osso = 'RightForeArm'
  const pra = (x: number) => -x
  return [
    { geo: cilindro(0.012, 0.016, 0.68, 8), papel: 'detalhe', osso, pos: [pra(0.58), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cone(0.05, 0.11, 14), papel: 'armadura', osso, pos: [pra(0.46), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cilindro(0.02, 0.02, 0.02, 10), papel: 'coroa', osso, pos: [pra(0.4), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cilindro(0.018, 0.018, 0.016, 10), papel: 'coroa', osso, pos: [pra(0.88), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cone(0.022, 0.14, 8), papel: 'coroa', osso, pos: [pra(0.98), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
  ]
}

/** Mão que segura o cajado em cada peça. */
const MAO_DO_CAJADO: Record<string, [1 | -1, Lado]> = { b: [1, 'Left'], q: [-1, 'Right'], k: [-1, 'Right'] }

// --- espada do peão: na mão, e guardada na bainha da katana -----------------------------------------
function espadaNaMao(): Parte[] {
  const osso = 'RightHand'
  const z = 0.006
  // com as mãos (5/12), o cabo fica dentro da mão e a guarda logo depois dos dedos
  const x = (x: number) => x - 0.035
  return [
    { geo: cilindro(0.0105, 0.0105, 0.085, 8), papel: 'detalhe', osso, pos: [x(-0.3425), Y_MAO, z], rot: [0, 0, Math.PI / 2], camada: 'naMao' },
    { geo: esfera(0.017, 8, 6), papel: 'coroa', osso, pos: [x(-0.296), Y_MAO, z], camada: 'naMao' },
    { geo: caixa(0.014, 0.02, 0.096, 0.004), papel: 'coroa', osso, pos: [x(-0.39), Y_MAO, z], camada: 'naMao' },
    { geo: caixa(0.27, 0.008, 0.036, 0.003), papel: 'lamina', osso, pos: [x(-0.53), Y_MAO, z], camada: 'naMao' },
    { geo: new THREE.BoxGeometry(0.025, 0.008, 0.025), papel: 'lamina', osso, pos: [x(-0.664), Y_MAO, z], rot: [0, Math.PI / 4, 0], camada: 'naMao' },
  ]
}

// --- a kunai do peão (pedido do usuário, 29/11): uma em cada mão, e as duas guardadas em estojos nas coxas ----------
/** Uma kunai na mão do lado `s` (o braço direito vai pra -X): o anel no fim do cabo, o cabo enrolado com duas faixas e
 * a lâmina em folha, achatada, apontando pra frente do braço. */
function kunaiNaMao(s: 1 | -1, lado: Lado): Parte[] {
  const osso = `${lado}Hand`
  const z = 0.006
  // com as mãos (5/12), o cabo fica dentro da mão e a lâmina sai depois dos dedos
  const x = (x: number) => s * (x + 0.06)
  return [
    // o anel, mais grosso, e o cabo enrolado com três faixas
    { geo: new THREE.TorusGeometry(0.015, 0.0042, 6, 16), papel: 'coroa', osso, pos: [x(0.264), Y_MAO, z], camada: 'naMao' },
    { geo: cilindro(0.0075, 0.0075, 0.058, 8), papel: 'detalhe', osso, pos: [x(0.309), Y_MAO, z], rot: [0, 0, Math.PI / 2], camada: 'naMao' },
    ...[0.289, 0.309, 0.329].map((v): Parte => ({ geo: cilindro(0.0088, 0.0088, 0.005, 8), papel: 'coroa', osso, pos: [x(v), Y_MAO, z], rot: [0, 0, Math.PI / 2], camada: 'naMao' })),
    // a lâmina em folha, maior
    { geo: new THREE.OctahedronGeometry(0.02), papel: 'lamina', osso, pos: [x(0.384), Y_MAO, z], esc: [2.45, 0.36, 1.5], camada: 'naMao' },
  ]
}
const kunaisNasMaos = () => porLado(kunaiNaMao)

/** As bolsas de kunai, uma em cada coxa (pedido do usuário, 29/11: bolsas próprias pra guardar as kunais): presas
 * por duas tiras de couro em volta da perna, a bolsa por fora com a tampa e a fivela, e a kunai guardada dentro, com o
 * cabo e o anel pra fora, um pouco inclinados pra fora (é por eles que o peão saca). */
function kunaisNasBolsas(): Parte[] {
  return porLado((s, lado) => {
    const osso = `${lado}UpLeg`
    const meioDaCoxa = s * 0.056
    const x = s * 0.104
    const inclina: [number, number, number] = [0, 0, -s * 0.18]
    return [
      // as tiras em volta da coxa, deitadas
      ...[0.232, 0.292].map((y): Parte => ({ geo: new THREE.TorusGeometry(0.047, 0.0045, 6, 18), papel: 'detalhe', osso, pos: [meioDaCoxa, y, 0], rot: [Math.PI / 2, 0, 0] })),
      // a bolsa, a tampa dobrada por cima e a fivela
      { geo: caixa(0.036, 0.094, 0.06, 0.009), papel: 'detalhe', osso, pos: [x + s * 0.003, 0.256, 0] },
      { geo: caixa(0.04, 0.024, 0.064, 0.006), papel: 'coroa', osso, pos: [x + s * 0.005, 0.302, 0] },
      { geo: caixa(0.008, 0.014, 0.016, 0.002), papel: 'coroa', osso, pos: [x + s * 0.018, 0.288, 0] },
      // a kunai guardada: o cabo e o anel saindo pela tampa
      { geo: cilindro(0.0068, 0.0068, 0.04, 8), papel: 'detalhe', osso, pos: [x + s * 0.004, 0.326, 0], rot: inclina, camada: 'naBainha' },
      { geo: cilindro(0.0082, 0.0082, 0.005, 8), papel: 'coroa', osso, pos: [x + s * 0.002, 0.316, 0], rot: inclina, camada: 'naBainha' },
      { geo: new THREE.TorusGeometry(0.012, 0.003, 6, 14), papel: 'coroa', osso, pos: [x + s * 0.01, 0.357, 0], rot: [0, Math.PI / 2, -s * 0.18], camada: 'naBainha' },
      // a bolsa leva mais de uma: o cabo e o anel de outra kunai, ao lado, que fica sempre (é arma de arremesso)
      { geo: cilindro(0.006, 0.006, 0.032, 8), papel: 'detalhe', osso, pos: [x - s * 0.002, 0.322, 0.016], rot: [0.2, 0, -s * 0.1] },
      { geo: new THREE.TorusGeometry(0.0105, 0.0028, 6, 14), papel: 'coroa', osso, pos: [x + s * 0.002, 0.346, 0.02], rot: [0, Math.PI / 2, -s * 0.1] },
    ]
  })
}

/** A bandoleira de kunais (pedido do usuário, 29/11: a kunai ficava escondida no peão): uma tira de couro atravessada no
 * peito, do ombro esquerdo ao quadril direito, com três kunais presas por presilhas douradas, de lâmina pra baixo. Fica
 * sempre à vista, de frente; as kunais que o peão saca e arremessa são as das bolsas das coxas. Com a couraça, vai por
 * cima dela. */
function kunaisNaBandoleira(comCouraca: boolean): Parte[] {
  const z = comCouraca ? 0.124 : 0.1
  const de = new THREE.Vector2(0.075, 0.61)
  const ate = new THREE.Vector2(-0.085, 0.35)
  const meio = de.clone().add(ate).multiplyScalar(0.5)
  const angulo = Math.atan2(ate.y - de.y, ate.x - de.x)
  const partes: Parte[] = [
    { geo: caixa(de.distanceTo(ate) + 0.02, 0.03, 0.009, 0.003), papel: 'detalhe', osso: TRONCO, pos: [meio.x, meio.y, z], rot: [0, 0, angulo] },
    // a fivela no meio
    { geo: caixa(0.022, 0.026, 0.012, 0.003), papel: 'coroa', osso: TRONCO, pos: [meio.x, meio.y, z + 0.003], rot: [0, 0, angulo] },
  ]
  for (const u of [0.22, 0.5, 0.78]) {
    if (Math.abs(u - 0.5) < 0.01) continue
    const ponto = de.clone().lerp(ate, u)
    const x = ponto.x
    const y = ponto.y
    const frente = z + 0.008
    partes.push(
      // a presilha prendendo o cabo na tira
      { geo: caixa(0.02, 0.008, 0.012, 0.002), papel: 'coroa', osso: TRONCO, pos: [x, y, frente] },
      // o anel em cima, o cabo e a lâmina pra baixo
      { geo: new THREE.TorusGeometry(0.012, 0.0034, 6, 14), papel: 'coroa', osso: TRONCO, pos: [x, y + 0.042, frente] },
      { geo: cilindro(0.0062, 0.0062, 0.044, 8), papel: 'detalhe', osso: TRONCO, pos: [x, y + 0.012, frente] },
      { geo: new THREE.OctahedronGeometry(0.02), papel: 'lamina', osso: TRONCO, pos: [x, y - 0.04, frente], esc: [1.3, 2.1, 0.34] },
    )
  }
  // a do meio, na fivela, maior
  partes.push(
    { geo: new THREE.TorusGeometry(0.013, 0.0036, 6, 14), papel: 'coroa', osso: TRONCO, pos: [meio.x, meio.y + 0.048, z + 0.012] },
    { geo: cilindro(0.0066, 0.0066, 0.046, 8), papel: 'detalhe', osso: TRONCO, pos: [meio.x, meio.y + 0.016, z + 0.012] },
    { geo: new THREE.OctahedronGeometry(0.021), papel: 'lamina', osso: TRONCO, pos: [meio.x, meio.y - 0.038, z + 0.012], esc: [1.35, 2.2, 0.34] },
  )
  return partes
}

/** A bainha segue a linha da bainha da katana: do cabo que sai dela até a ponta. */
function espadaNaBainha(cabo: THREE.Vector3, ponta: THREE.Vector3): Parte[] {
  const direcao = ponta.clone().sub(cabo).normalize()
  const guarda = cabo.clone().addScaledVector(direcao, 0.045)
  const comprimento = ponta.distanceTo(guarda)
  const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), direcao)
  const naLinha = (x: number, rotacao?: THREE.Euler) =>
    new THREE.Matrix4().compose(guarda.clone().addScaledVector(direcao, x), rotacao ? giro.clone().multiply(new THREE.Quaternion().setFromEuler(rotacao)) : giro, new THREE.Vector3(1, 1, 1))
  const deitado = new THREE.Euler(0, 0, Math.PI / 2)
  return [
    { geo: cilindro(0.0105, 0.0105, 0.085, 8), papel: 'detalhe', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(-0.0425, deitado), camada: 'naBainha' },
    { geo: esfera(0.017, 8, 6), papel: 'coroa', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(-0.09), camada: 'naBainha' },
    { geo: caixa(0.014, 0.02, 0.096, 0.004), papel: 'coroa', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(0) },
    { geo: caixa(comprimento, 0.022, 0.042, 0.008), papel: 'detalhe', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(comprimento / 2 + 0.006) },
    { geo: caixa(0.03, 0.026, 0.046, 0.006), papel: 'coroa', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(comprimento - 0.01) },
  ]
}

// --- a katana do peão (pedido do usuário, 30/11: "siga o padrão de uma katana") ----------------------------
// A do modelo era larga e afinava até a ponta, como uma cimitarra, com o cabo curto. Esta é feita em código, como a
// espada: a lâmina estreita, de largura quase igual, com a curva leve (sori) pro dorso e a ponta angulada (kissaki); a
// habaki, a tsuba redonda, o cabo longo (um terço da lâmina) trançado em losangos, o menuki e o kashira; e a saya curva,
// com o koiguchi, o kurikata, o sageo e o kojiri. Tudo nas cores da peça: a lâmina no aço, o trançado no detalhe, os
// losangos no corpo, os metais no dourado e a saya no detalhe.
//
// Num referencial próprio: x ao longo da lâmina (a guarda em 0, a ponta em +x, o cabo em -x), y pro dorso (o fio fica
// em -y) e z a grossura. A base (`BaseDaKatana`) leva isso pra mão ou pra linha da bainha.
const KATANA = { lamina: 0.28, largura: 0.02, grossura: 0.0045, sori: 0.014, cabo: 0.115 }

interface BaseDaKatana {
  origem: THREE.Vector3
  /** Ao longo da lâmina, pro dorso e a grossura. */
  rumo: THREE.Vector3
  dorso: THREE.Vector3
}

const matrizDaBase = (base: BaseDaKatana) => {
  const lado = new THREE.Vector3().crossVectors(base.rumo, base.dorso).normalize()
  return new THREE.Matrix4().makeBasis(base.rumo, base.dorso, lado).setPosition(base.origem)
}

/** A curva da lâmina (e da saya): quanto ela sobe pro dorso em cada ponto do comprimento. */
const sori = (u: number, comprimento: number, quanto = KATANA.sori) => quanto * (Math.max(0, u) / comprimento) ** 2

/** O contorno da lâmina: o dorso até a ponta, a ponta angulada descendo até o fio e o fio de volta. */
function geometriaDaLamina(): THREE.BufferGeometry {
  const L = KATANA.lamina
  const meia = KATANA.largura / 2
  const pontos: THREE.Vector2[] = []
  for (let i = 0; i <= 14; i++) {
    const u = 0.01 + ((L - 0.01) * i) / 14
    pontos.push(new THREE.Vector2(u, meia + sori(u, L)))
  }
  const yokote = L * 0.86
  for (let i = 1; i <= 7; i++) {
    const k = i / 7
    const u = L - (L - yokote) * k
    const dorso = meia + sori(u, L)
    const fio = -meia + sori(u, L)
    pontos.push(new THREE.Vector2(u, dorso + (fio - dorso) * (1 - (1 - k) ** 2)))
  }
  for (let i = 1; i <= 14; i++) {
    const u = yokote - ((yokote - 0.01) * i) / 14
    pontos.push(new THREE.Vector2(u, -meia + sori(u, L)))
  }
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pontos), { depth: KATANA.grossura, bevelEnabled: false })
  geo.translate(0, 0, -KATANA.grossura / 2)
  return geo
}

/** Um cilindro deitado ao longo de x (o eixo da katana), achatado na grossura. */
const deitado = (raio1: number, raio2: number, comprimento: number, x: number, achata = 0.78, lados = 14) => {
  const geo = cilindro(raio1, raio2, comprimento, lados)
  geo.rotateZ(Math.PI / 2)
  geo.scale(1, 1, achata)
  geo.translate(x, 0, 0)
  return geo
}

/** O cabo e a guarda (o que fica pra fora da bainha), no referencial da katana. */
function caboDaKatana(): { geo: THREE.BufferGeometry; papel: Papel }[] {
  const C = KATANA.cabo
  const partes: { geo: THREE.BufferGeometry; papel: Papel }[] = [
    // a tsuba, redonda e um pouco oval, e o fuchi, o anel do cabo
    { geo: deitado(0.027, 0.027, 0.005, -0.0025, 0.82, 20), papel: 'coroa' },
    { geo: deitado(0.0135, 0.0135, 0.008, -0.009), papel: 'coroa' },
    // o cabo trançado e o kashira na ponta
    { geo: deitado(0.0125, 0.0118, C - 0.021, -(0.013 + (C - 0.021) / 2)), papel: 'detalhe' },
    { geo: deitado(0.0128, 0.0112, 0.008, -C + 0.004), papel: 'coroa' },
  ]
  // os losangos do trançado, dos dois lados (a pele clara aparecendo entre as fitas)
  for (let i = 0; i < 6; i++) {
    for (const lado of [1, -1]) {
      const geo = new THREE.OctahedronGeometry(1, 0)
      geo.scale(0.0075, 0.0072, 0.0016)
      geo.translate(-0.021 - i * 0.0155, 0, lado * 0.0094)
      partes.push({ geo, papel: 'armadura' })
    }
  }
  // o menuki, o enfeite no meio do cabo
  const menuki = caixa(0.013, 0.006, 0.003, 0.0012)
  menuki.translate(-0.058, 0, 0.0108)
  partes.push({ geo: menuki, papel: 'coroa' })
  return partes
}

/** A lâmina e a habaki, no referencial da katana. */
function laminaDaKatana(): { geo: THREE.BufferGeometry; papel: Papel }[] {
  const habaki = caixa(0.012, KATANA.largura + 0.006, KATANA.grossura + 0.004, 0.0015)
  habaki.translate(0.006, 0, 0)
  return [
    { geo: geometriaDaLamina(), papel: 'lamina' },
    { geo: habaki, papel: 'coroa' },
  ]
}

/** A saya: curva como a lâmina, de ponta arredondada, com o koiguchi na boca, o kurikata, o sageo e o kojiri. */
function sayaDaKatana(comprimento: number): { geo: THREE.BufferGeometry; papel: Papel }[] {
  const meia = 0.0125
  const pontos: THREE.Vector2[] = []
  for (let i = 0; i <= 12; i++) {
    const u = ((comprimento - meia) * i) / 12
    pontos.push(new THREE.Vector2(u, meia + sori(u, comprimento, KATANA.sori * 1.1)))
  }
  const fimDorso = sori(comprimento - meia, comprimento, KATANA.sori * 1.1)
  for (let i = 1; i < 8; i++) {
    const a = Math.PI / 2 - (Math.PI * i) / 8
    pontos.push(new THREE.Vector2(comprimento - meia + Math.cos(a) * meia, fimDorso + Math.sin(a) * meia))
  }
  for (let i = 12; i >= 0; i--) {
    const u = ((comprimento - meia) * i) / 12
    pontos.push(new THREE.Vector2(u, -meia + sori(u, comprimento, KATANA.sori * 1.1)))
  }
  const grossura = 0.015
  const saya = new THREE.ExtrudeGeometry(new THREE.Shape(pontos), { depth: grossura - 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 6 })
  saya.translate(0, 0, -(grossura - 0.003) / 2)
  const koiguchi = caixa(0.01, 0.029, grossura + 0.003, 0.002)
  koiguchi.translate(0.005, 0, 0)
  const kurikata = caixa(0.01, 0.007, 0.007, 0.002)
  kurikata.translate(0.06, sori(0.06, comprimento), grossura / 2 + 0.003)
  const ponta = comprimento - 0.008
  const kojiri = caixa(0.016, 0.028, grossura + 0.003, 0.003)
  kojiri.translate(ponta, sori(ponta, comprimento, KATANA.sori * 1.1), 0)
  // o sageo: o cordão preso no kurikata, caindo num laço
  const cordao = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 0.002, grossura / 2 + 0.006),
      new THREE.Vector3(0.075, -0.022, grossura / 2 + 0.012),
      new THREE.Vector3(0.1, -0.034, grossura / 2 + 0.009),
      new THREE.Vector3(0.13, -0.026, grossura / 2 + 0.004),
    ]),
    16,
    0.0022,
    5,
  )
  return [
    { geo: saya, papel: 'detalhe' },
    { geo: koiguchi, papel: 'coroa' },
    { geo: kurikata, papel: 'coroa' },
    { geo: kojiri, papel: 'coroa' },
    { geo: cordao, papel: 'brilho' },
  ]
}

/** As peças da katana como partes presas a um osso, levadas pela base. */
const naBase = (pecas: { geo: THREE.BufferGeometry; papel: Papel }[], osso: string, base: BaseDaKatana, camada?: Camada): Parte[] =>
  pecas.map(({ geo, papel }) => ({ geo, papel, osso, pos: [0, 0, 0], matriz: matrizDaBase(base), camada }))

/** Onde a katana do modelo ficava na mão (a guarda, o rumo da lâmina e o dorso), pra nova ficar na mesma pegada dos
 * clipes. Lê a pose de ligação da lâmina e do cabo do modelo. */
function baseDaKatanaNaMao(malhas: THREE.SkinnedMesh[]): BaseDaKatana | null {
  const pontos = (material: string) => {
    const malha = malhas.find((m) => m.userData.material === material)
    if (!malha) return []
    const p = malha.geometry.attributes.position
    return Array.from({ length: p.count }, (_, i) => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)))
  }
  const cabo = pontos('EspadaCabo')
  const lamina = pontos('EspadaLamina')
  if (!cabo.length || !lamina.length) return null
  const meioDoCabo = cabo.reduce((soma, p) => soma.add(p), new THREE.Vector3()).divideScalar(cabo.length)
  const ponta = lamina.reduce((longe, p) => (p.distanceTo(meioDoCabo) > longe.distanceTo(meioDoCabo) ? p : longe))
  const rumo = ponta.clone().sub(meioDoCabo).normalize()
  const guarda = meioDoCabo.clone().addScaledVector(rumo, Math.max(...cabo.map((p) => p.clone().sub(meioDoCabo).dot(rumo))))
  // o dorso pra cima (no braço aberto), como a lâmina do modelo
  const dorso = new THREE.Vector3(0, 1, 0).addScaledVector(rumo, -rumo.y).normalize()
  return { origem: guarda, rumo, dorso }
}

/** A katana na mão direita: a lâmina, a habaki e o cabo. */
function katanaNaMao(base: BaseDaKatana): Parte[] {
  return naBase([...laminaDaKatana(), ...caboDaKatana()], 'RightHand', base, 'naMao')
}

/** A katana guardada, na linha da bainha (bainha.ts): a saya da boca até a ponta, com o dorso pra baixo (no obi a
 * katana vai de fio pra cima), e o cabo pra fora da boca. */
function katanaNaBainha(linha: LinhaDaBainha, comprimento: number): Parte[] {
  const dorso = new THREE.Vector3(0, -1, 0).addScaledVector(linha.rumo, linha.rumo.y).normalize()
  const base: BaseDaKatana = { origem: linha.boca.clone(), rumo: linha.rumo.clone(), dorso }
  return [...naBase(sayaDaKatana(comprimento), 'Hips', base), ...naBase(caboDaKatana(), 'Hips', base, 'naBainha')]
}

// --- montaria do cavalo -----------------------------------------------------------------------------
const MONTARIA: Record<string, Record<string, () => Parte[]>> = {
  cavalo: {
    armadura: () => [
      { geo: caixa(0.184, 0.11, 0.42, 0.02), papel: 'armadura', osso: 'Cavalo', pos: [0, 0.395, 0] },
      { geo: caixa(0.188, 0.014, 0.424, 0.004), papel: 'coroa', osso: 'Cavalo', pos: [0, 0.345, 0] },
      { geo: caixa(0.188, 0.014, 0.424, 0.004), papel: 'coroa', osso: 'Cavalo', pos: [0, 0.446, 0] },
      { geo: caixa(0.17, 0.12, 0.026, 0.01), papel: 'detalhe', osso: 'Cavalo', pos: [0, 0.4, 0.236] },
      { geo: esfera(0.02), papel: 'brilho', osso: 'Cavalo', pos: [0, 0.405, 0.252] },
    ],
  },
  sela: {
    guerra: () => [
      { geo: caixa(0.21, 0.012, 0.19, 0.004), papel: 'detalhe', osso: 'Cavalo', pos: [0, 0.487, -0.015] },
      ...[1, -1].map((s): Parte => ({ geo: caixa(0.012, 0.075, 0.17, 0.004), papel: 'detalhe', osso: 'Cavalo', pos: [s * 0.104, 0.452, -0.015] })),
      { geo: caixa(0.12, 0.028, 0.13, 0.01), papel: 'armadura', osso: 'Cavalo', pos: [0, 0.505, -0.015] },
      { geo: caixa(0.13, 0.062, 0.022, 0.008), papel: 'coroa', osso: 'Cavalo', pos: [0, 0.53, -0.086] },
      { geo: caixa(0.09, 0.05, 0.022, 0.008), papel: 'coroa', osso: 'Cavalo', pos: [0, 0.524, 0.056] },
      ...[1, -1].map((s): Parte => ({ geo: caixa(0.012, 0.034, 0.038, 0.004), papel: 'coroa', osso: 'Cavalo', pos: [s * 0.118, 0.395, -0.01] })),
    ],
  },
  cabresto: {
    // a cabeça do cavalo desce do alto do pescoço até o focinho, inclinada uns 30 graus
    guerra: () => [
      { geo: cilindro(0.05, 0.05, 0.022, 10), papel: 'detalhe', osso: 'Pescoco', pos: [0, 0.618, 0.44], rot: [2.07, 0, 0] },
      { geo: cilindro(0.052, 0.052, 0.02, 10), papel: 'detalhe', osso: 'Pescoco', pos: [0, 0.682, 0.35], rot: [2.07, 0, 0] },
      { geo: caixa(0.062, 0.012, 0.13, 0.005), papel: 'armadura', osso: 'Pescoco', pos: [0, 0.69, 0.405], rot: [0.5, 0, 0] },
      { geo: esfera(0.014), papel: 'brilho', osso: 'Pescoco', pos: [0, 0.703, 0.39] },
    ],
  },
}

// --- o que some do modelo quando uma parte nova entra no lugar --------------------------------------
interface Vertice {
  material: string
  osso: string
  x: number
  y: number
  z: number
}
type Esconder = (v: Vertice) => boolean

const ESCONDER: Record<string, Esconder> = {
  // as ombreiras redondas do modelo
  ombros: (v) => v.material === 'Detalhe' && /^(Left|Right)Arm$/.test(v.osso) && Math.abs(v.x) < 0.16,
  // o cajado do modelo: tudo que segue o antebraço e não é o próprio antebraço
  cajado: (v) => {
    if (!/ForeArm|Hand/.test(v.osso)) return false
    const x = Math.abs(v.x)
    const noAntebraco = x >= 0.22 && x <= 0.36 && Math.abs(v.z) <= 0.036 && v.y >= 0.53 && v.y <= 0.6
    return !noAntebraco
  },
  sela: (v) => v.material === 'Detalhe' && v.osso === 'Cavalo',
}

// --- montagem ------------------------------------------------------------------------------------
const nomeDoOsso = (osso: THREE.Bone) => osso.name.replace(/^mixamorig:?/, '')

function matrizDaParte(parte: Parte): THREE.Matrix4 {
  if (parte.matriz) return parte.matriz
  const [rx, ry, rz] = parte.rot ?? [0, 0, 0]
  const [ex, ey, ez] = parte.esc ?? [1, 1, 1]
  return new THREE.Matrix4().compose(new THREE.Vector3(...parte.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(ex, ey, ez))
}

/** Geometria da parte no espaço do modelo, com os ossos que cada vértice segue. */
function geometriaComOssos(parte: Parte, indiceDoOsso: (nome: string) => number): THREE.BufferGeometry | null {
  const geo = parte.geo.clone()
  geo.applyMatrix4(matrizDaParte(parte))
  geo.deleteAttribute('uv')
  const posicoes = geo.attributes.position
  const indices = new Uint16Array(posicoes.count * 4)
  const pesos = new Float32Array(posicoes.count * 4)
  for (let i = 0; i < posicoes.count; i++) {
    if (typeof parte.osso === 'string') {
      const osso = indiceDoOsso(parte.osso)
      if (osso < 0) return null
      indices[i * 4] = osso
      pesos[i * 4] = 1
    } else {
      const { baixo, alto, y0, y1 } = parte.osso
      const a = indiceDoOsso(baixo)
      const b = indiceDoOsso(alto)
      if (a < 0 || b < 0) return null
      const t = THREE.MathUtils.clamp((posicoes.getY(i) - y0) / (y1 - y0), 0, 1)
      indices[i * 4] = a
      indices[i * 4 + 1] = b
      pesos[i * 4] = 1 - t
      pesos[i * 4 + 1] = t
    }
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4))
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(pesos, 4))
  return geo
}

/** Os triângulos da malha cujos três vértices seguem alguma das regras (`dentro`) e os outros (`fora`). */
function separarTriangulos(malha: THREE.SkinnedMesh, regras: Esconder[]): { dentro: number[]; fora: number[] } {
  const geo = malha.geometry
  const posicoes = geo.attributes.position
  const ossos = geo.attributes.skinIndex
  const pesos = geo.attributes.skinWeight
  const material = malha.userData.material as string
  const nomes = malha.skeleton.bones.map(nomeDoOsso)
  const segue = new Uint8Array(posicoes.count)
  for (let i = 0; i < posicoes.count; i++) {
    let melhor = 0
    for (let k = 1; k < 4; k++) if (pesos.getComponent(i, k) > pesos.getComponent(i, melhor)) melhor = k
    const vertice = { material, osso: nomes[ossos.getComponent(i, melhor)], x: posicoes.getX(i), y: posicoes.getY(i), z: posicoes.getZ(i) }
    if (regras.some((regra) => regra(vertice))) segue[i] = 1
  }
  const original = geo.index ? Array.from(geo.index.array) : Array.from({ length: posicoes.count }, (_, i) => i)
  const dentro: number[] = []
  const fora: number[] = []
  for (let t = 0; t < original.length; t += 3) {
    const [a, b, c] = [original[t], original[t + 1], original[t + 2]]
    ;(segue[a] && segue[b] && segue[c] ? dentro : fora).push(a, b, c)
  }
  return { dentro, fora }
}

/** Tira do modelo os triângulos que a regra manda esconder. A geometria é clonada: as outras peças do mesmo tipo
 * dividem a original. */
function esconderNaMalha(malha: THREE.SkinnedMesh, regras: Esconder[]) {
  const { dentro, fora } = separarTriangulos(malha, regras)
  if (dentro.length === 0) return
  const nova = malha.geometry.clone()
  nova.setIndex(fora)
  malha.geometry = nova
}

/** Tira do modelo o que segue a regra e põe numa malha com esqueleto própria (`nome`), no mesmo lugar e com os mesmos
 * ossos: o cajado de sempre, que precisa sumir sozinho (vai pras costas). A malha nova guarda a marca do material, pra
 * promoção ainda achar o cajado nela (`cajadoQueVoa`). */
function separarDoModelo(malhas: THREE.SkinnedMesh[], regra: Esconder, nome: string): THREE.SkinnedMesh[] {
  const separadas: THREE.SkinnedMesh[] = []
  for (const malha of malhas) {
    const { dentro, fora } = separarTriangulos(malha, [regra])
    if (dentro.length === 0 || !malha.parent) continue
    const geo = new THREE.BufferGeometry()
    for (const atributo of Object.keys(malha.geometry.attributes)) geo.setAttribute(atributo, malha.geometry.getAttribute(atributo))
    geo.setIndex(dentro)
    const parte = new THREE.SkinnedMesh(geo, malha.material)
    parte.name = nome
    parte.userData.material = malha.userData.material
    parte.castShadow = malha.castShadow
    parte.receiveShadow = malha.receiveShadow
    parte.frustumCulled = false
    parte.position.copy(malha.position)
    parte.quaternion.copy(malha.quaternion)
    parte.scale.copy(malha.scale)
    parte.bind(malha.skeleton, malha.bindMatrix)
    malha.parent.add(parte)
    const semEla = malha.geometry.clone()
    semEla.setIndex(fora)
    malha.geometry = semEla
    separadas.push(parte)
  }
  return separadas
}

/** O que do modelo segue a regra, como malha comum e parada: é o que vai pro expositor quando o equipamento é o que já
 * vem no modelo, como a katana e os cajados. */
function pedacoDoModelo(grupo: THREE.Object3D, regra: Esconder): THREE.Group {
  const pedaco = new THREE.Group()
  grupo.traverse((filho) => {
    if (!(filho instanceof THREE.SkinnedMesh) || typeof filho.userData.material !== 'string') return
    const { dentro } = separarTriangulos(filho, [regra])
    if (dentro.length === 0) return
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', filho.geometry.attributes.position)
    geo.setAttribute('normal', filho.geometry.attributes.normal)
    geo.setIndex(dentro)
    // só os pontos do pedaço: com a malha inteira, a medida do expositor seria a do corpo todo
    pedaco.add(new THREE.Mesh(geo.toNonIndexed(), filho.material))
  })
  return pedaco
}

/** Pontos da bainha e do cabo da katana no espaço do modelo, pra espada nova seguir a mesma linha. */
function linhaDaBainha(malhas: THREE.SkinnedMesh[]): { cabo: THREE.Vector3; ponta: THREE.Vector3 } | null {
  const pontos = (material: string) => {
    const malha = malhas.find((m) => m.userData.material === material)
    if (!malha) return []
    const p = malha.geometry.attributes.position
    return Array.from({ length: p.count }, (_, i) => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)))
  }
  const doCabo = pontos('CaboBainha')
  const daBainha = pontos('BainhaKatana')
  if (!doCabo.length || !daBainha.length) return null
  const cabo = doCabo.reduce((soma, p) => soma.add(p), new THREE.Vector3()).divideScalar(doCabo.length)
  const ponta = daBainha.reduce((longe, p) => (p.distanceTo(cabo) > longe.distanceTo(cabo) ? p : longe))
  return { cabo, ponta }
}

/** A peça sozinha pra vitrine da Personalização: `atualizar` roda a cada quadro, com o tempo desde o anterior. */
export interface VitrineDaPeca {
  grupo: THREE.Group
  atualizar: (delta: number) => void
}

export interface EspadaDoPeao {
  naMao: THREE.Object3D[]
  naBainha: THREE.Object3D[]
  fora: boolean
  semLamina?: boolean
}

/**
 * Veste a peça montada do modelo (o grupo de buildPecaRPG) com o que a pessoa escolheu pra ela. As malhas do
 * modelo trazem o nome do material original em `userData.material`. Devolve as escolhas que valeram.
 *
 * Com `porParte`, cada parte da personalização vira malha própria (com `userData.parte`), pra aparecer sozinha: é
 * como a peça da promoção recebe os equipamentos um por um. Nas outras não, porque seriam muitas malhas a mais pro
 * celular desenhar.
 */
export function vestirPeca(grupo: THREE.Object3D, tipo: string, escolhas: Record<string, string>, materiais: MateriaisDaPeca, { porParte = false } = {}) {
  const malhas: THREE.SkinnedMesh[] = []
  grupo.traverse((filho) => {
    if (filho instanceof THREE.SkinnedMesh && typeof filho.userData.material === 'string') malhas.push(filho)
  })
  const corpo = malhas.find((m) => m.userData.material === 'Corpo')
  if (!corpo) return

  const partes: Parte[] = []
  const regras: Esconder[] = []
  const escolha = (parte: string) => escolhas[parte]
  /** Cada pedaço sabe de que parte da personalização ele é. */
  const daParte = (lista: Parte[], parte: string) => lista.map((p) => ({ ...p, parte }))

  const doCorpo: [string, Record<string, () => Parte[]>][] = [
    ['cabeca', CABECA],
    ['ombros', OMBROS],
    ['maos', MAOS],
    ['peito', PEITO],
    ['calca', CALCA],
    ['botas', BOTAS],
  ]
  for (const [parte, catalogo] of doCorpo) {
    const montar = catalogo[escolha(parte) ?? '']
    if (!montar) continue
    partes.push(...daParte(montar(), parte))
    if (parte === 'ombros') regras.push(ESCONDER.ombros)
  }
  // as mãos, quando nada as cobre
  if (!MAOS[escolha('maos') ?? '']) partes.push(...maosDeSempre())

  // sem escolha, a peça fica sem arma: as armas saem pela Loja. A katana e o cajado de sempre vêm no modelo
  const arma = escolha('arma') ?? 'nenhuma'
  const maoDoCajado = MAO_DO_CAJADO[tipo]
  if (maoDoCajado && arma !== 'cajado') {
    regras.push(ESCONDER.cajado)
    // na camada da mão: a arma vai pras costas na luta de mãos (armaNasCostas.ts), e a malha dela fica à parte
    if (CAJADOS[arma]) partes.push(...daParte(CAJADOS[arma](...maoDoCajado), 'arma').map((p): Parte => ({ ...p, camada: 'naMao' })))
  }
  // o cajado de sempre, que vem no modelo, sai dele pra uma malha própria na camada da mão, pelo mesmo motivo
  const cajadoDoModeloNaMao = maoDoCajado && arma === 'cajado' ? separarDoModelo(malhas, ESCONDER.cajado, 'vestimenta:naMao:cajado') : []
  // a arma escolhida fica na peça: o golpe da captura depende dela
  grupo.userData.arma = arma
  // o livro de magia do bispo não vai na mão: flutua ao lado dele (livroFlutuante.ts), um grupo da peça fora do esqueleto
  const livroDeAntes = grupo.userData.livro as Livro | undefined
  if (livroDeAntes) {
    livroDeAntes.grupo.removeFromParent()
    delete grupo.userData.livro
  }
  if (tipo === 'b' && arma === 'livro') {
    const livro = criarLivro(materiais)
    grupo.add(livro.grupo)
    grupo.userData.livro = livro
  }
  if (tipo === 'n' && arma === 'lanca') partes.push(...daParte(lanca(), 'arma'))

  // a katana do modelo sai sempre (30/11): a katana de agora é a feita em código
  const semKatana = tipo === 'p'
  if (tipo === 'p' && arma === 'katana') {
    const naMao = baseDaKatanaNaMao(malhas)
    const saya = malhas.find((m) => m.userData.material === 'BainhaKatana')
    const linha = saya ? linhaDaBainhaDaKatana(saya) : undefined
    const comprimento = linhaDaBainha(malhas)
    if (naMao && linha && comprimento) partes.push(...daParte([...katanaNaMao(naMao), ...katanaNaBainha(linha, comprimento.ponta.distanceTo(linha.boca))], 'arma'))
  }
  if (tipo === 'p' && arma === 'espada') {
    const linha = linhaDaBainha(malhas)
    if (linha) partes.push(...daParte([...espadaNaMao(), ...espadaNaBainha(linha.cabo, linha.ponta)], 'arma'))
  }
  // as duas kunais: uma em cada mão quando o peão saca, nas bolsas das coxas quando guarda (no lugar da katana, como a espada)
  if (tipo === 'p' && arma === 'kunai') partes.push(...daParte([...kunaisNasMaos(), ...kunaisNasBolsas(), ...kunaisNaBandoleira(escolha('peito') === 'brasao')], 'arma'))

  if (tipo === 'n') {
    for (const [parte, catalogo] of Object.entries(MONTARIA)) {
      const montar = catalogo[escolha(parte) ?? '']
      if (!montar) continue
      partes.push(...daParte(montar(), parte))
      if (parte === 'sela') regras.push(ESCONDER.sela)
    }
  }

  if (regras.length) for (const malha of malhas) esconderNaMalha(malha, regras)

  // as partes novas, juntas por material e por camada (e por parte da personalização, com `porParte`)
  const indiceDoOsso = (nome: string) => corpo.skeleton.bones.findIndex((osso) => nomeDoOsso(osso) === nome)
  const porGrupo = new Map<string, { papel: Papel; camada: Camada; parte?: string; geos: THREE.BufferGeometry[] }>()
  for (const parte of partes) {
    const geo = geometriaComOssos(parte, indiceDoOsso)
    if (!geo) continue
    const camada = parte.camada ?? 'fixa'
    const chave = porParte ? `${parte.parte}:${camada}:${parte.papel}` : `${camada}:${parte.papel}`
    const grupoDaChave = porGrupo.get(chave) ?? { papel: parte.papel, camada, parte: porParte ? parte.parte : undefined, geos: [] }
    grupoDaChave.geos.push(geo)
    porGrupo.set(chave, grupoDaChave)
  }
  const naMao: THREE.Object3D[] = []
  const naBainha: THREE.Object3D[] = []
  for (const { papel, camada, parte, geos } of porGrupo.values()) {
    const geo = mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)))
    if (!geo) continue
    const malha = new THREE.SkinnedMesh(geo, materiais[papel])
    malha.name = `vestimenta:${camada}:${papel}`
    if (parte) malha.userData.parte = parte
    malha.castShadow = true
    malha.receiveShadow = true
    malha.frustumCulled = false
    malha.position.copy(corpo.position)
    malha.quaternion.copy(corpo.quaternion)
    malha.scale.copy(corpo.scale)
    malha.bind(corpo.skeleton, corpo.bindMatrix)
    corpo.parent?.add(malha)
    if (camada === 'naMao') naMao.push(malha)
    if (camada === 'naBainha') naBainha.push(malha)
  }

  // a arma de mão do bispo, da rainha e do rei (os cajados): o que vai pras costas na luta de mãos
  if (maoDoCajado) grupo.userData.armaNaMao = [...naMao, ...cajadoDoModeloNaMao]

  // a katana some de vez: a espada nova, se houver, toma o lugar dela no sacar e guardar
  const espada = grupo.userData.espadaRPG as EspadaDoPeao | undefined
  if (semKatana && espada) {
    for (const malha of malhas) {
      if (['EspadaLamina', 'EspadaCabo', 'CaboBainha', 'BainhaKatana'].includes(malha.userData.material as string)) malha.visible = false
    }
    espada.naMao = naMao
    espada.naBainha = naBainha
    // sem arma nenhuma, nada pra sacar: o peão não faz mais os movimentos da katana (bug visto pelo usuário, 29/11)
    espada.semLamina = arma === 'nenhuma'
    if (espada.semLamina) espada.fora = false
    for (const parte of naMao) parte.visible = espada.fora
    for (const parte of naBainha) parte.visible = !espada.fora
  }
}

// --- expositor da Personalização --------------------------------------------------------------------
// No quadrado de cada parte, o equipamento aparece sozinho, fora da peça, como numa vitrine de loja.

const DO_CORPO: Record<string, Record<string, () => Parte[]>> = { cabeca: CABECA, ombros: OMBROS, maos: MAOS, peito: PEITO, calca: CALCA, botas: BOTAS }
/** As que vêm em par mostram só a do lado esquerdo. */
const EM_PAR = new Set(['ombros', 'maos', 'calca', 'botas'])

/** Armas e cajados ficam ao longo do braço aberto; no expositor ficam em pé, com a ponta ou o enfeite em cima. */
const EM_PE = -Math.PI / 2

/** O equipamento montado em código, sozinho. Null pra opção que não monta nada aqui (as que vêm do modelo). */
export function equipamentoSozinho(tipo: string, parte: string, opcao: string, materiais: MateriaisDaPeca): THREE.Object3D | null {
  let partes: Parte[] = []
  if (parte === 'arma') {
    if (tipo === 'p' && opcao === 'espada') partes = espadaNaMao()
    // a kunai: o par, cruzado (vai nas duas mãos)
    else if (tipo === 'p' && opcao === 'kunai') return parDeKunais(materiais)
    // o livro de magia: meio aberto, a capa e as páginas à vista
    else if (tipo === 'b' && opcao === 'livro') return livroSozinho(materiais)
    // a katana, em pé: a ponta pra cima, com a saya do lado
    else if (tipo === 'p' && opcao === 'katana') return katanaSozinha(materiais)
    else if (tipo === 'n' && opcao === 'lanca') partes = lanca()
    else if (MAO_DO_CAJADO[tipo] && CAJADOS[opcao]) partes = CAJADOS[opcao](1, 'Left')
  } else if (tipo === 'n' && MONTARIA[parte]) {
    partes = MONTARIA[parte][opcao]?.() ?? []
  } else {
    partes = DO_CORPO[parte]?.[opcao]?.() ?? []
  }
  if (EM_PAR.has(parte)) partes = partes.filter((p) => p.pos[0] >= 0)
  if (partes.length === 0) return null
  const grupo = new THREE.Group()
  for (const p of partes) {
    const malha = new THREE.Mesh(p.geo, materiais[p.papel])
    malha.applyMatrix4(matrizDaParte(p))
    grupo.add(malha)
  }
  if (parte === 'arma') grupo.rotation.z = EM_PE
  return grupo
}

/** A katana no expositor: em pé, a ponta pra cima, e a saya ao lado, inclinada. */
function katanaSozinha(materiais: MateriaisDaPeca): THREE.Object3D {
  const grupo = new THREE.Group()
  const montar = (pecas: { geo: THREE.BufferGeometry; papel: Papel }[], base: BaseDaKatana) => {
    const pedaco = new THREE.Group()
    for (const { geo, papel } of pecas) pedaco.add(new THREE.Mesh(geo, materiais[papel]))
    pedaco.applyMatrix4(matrizDaBase(base))
    grupo.add(pedaco)
  }
  const emPe = { origem: new THREE.Vector3(0, 0, 0), rumo: new THREE.Vector3(0, 1, 0), dorso: new THREE.Vector3(-1, 0, 0) }
  montar([...laminaDaKatana(), ...caboDaKatana()], emPe)
  const comprimento = KATANA.lamina + 0.012
  montar(sayaDaKatana(comprimento), { origem: new THREE.Vector3(0.075, -0.03, -0.02), rumo: new THREE.Vector3(0.12, 1, 0).normalize(), dorso: new THREE.Vector3(-1, 0.12, 0).normalize() })
  return grupo
}

/** A lâmina de energia na mão direita, pro retalhamento sem uma lâmina na mão (pedido do usuário, 30/11: a habilidade vale
 * com ou sem arma): a mesma lâmina da katana, de luz, na cor dada, presa ao osso da mão. Null se o modelo não tiver a
 * katana de onde tirar a pegada. Quem chama tira da cena e descarta o material no fim. */
export function laminaDeEnergia(grupo: THREE.Object3D, cor: THREE.ColorRepresentation): THREE.SkinnedMesh | null {
  const malhas: THREE.SkinnedMesh[] = []
  grupo.traverse((filho) => {
    if (filho instanceof THREE.SkinnedMesh && typeof filho.userData.material === 'string') malhas.push(filho)
  })
  const corpo = malhas.find((m) => m.userData.material === 'Corpo')
  const base = baseDaKatanaNaMao(malhas)
  if (!corpo || !base) return null
  const indiceDoOsso = (nome: string) => corpo.skeleton.bones.findIndex((osso) => nomeDoOsso(osso) === nome)
  const geo = geometriaComOssos(naBase([{ geo: geometriaDaLamina(), papel: 'lamina' }], 'RightHand', base)[0], indiceDoOsso)
  if (!geo) return null
  const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  const malha = new THREE.SkinnedMesh(geo, material)
  malha.frustumCulled = false
  malha.position.copy(corpo.position)
  malha.quaternion.copy(corpo.quaternion)
  malha.scale.copy(corpo.scale)
  malha.bind(corpo.skeleton, corpo.bindMatrix)
  corpo.parent?.add(malha)
  return malha
}

/** O par de kunais no expositor: as duas cruzadas em X, como armas cruzadas (são de usar nas duas mãos). */
function parDeKunais(materiais: MateriaisDaPeca): THREE.Object3D {
  const par = new THREE.Group()
  for (const lado of [1, -1]) {
    const kunai = new THREE.Group()
    for (const p of kunaiNaMao(1, 'Left')) {
      const malha = new THREE.Mesh(p.geo, materiais[p.papel])
      malha.applyMatrix4(matrizDaParte(p))
      kunai.add(malha)
    }
    // o meio do cabo no centro do expositor (as partes vêm na altura da mão), e cada uma inclinada pra um lado
    kunai.position.set(-0.335, -Y_MAO, -0.006)
    const giro = new THREE.Group()
    giro.add(kunai)
    // espelhadas, cruzando no meio do comprimento: o X das armas cruzadas, as pontas pra baixo e os anéis pra cima
    giro.rotation.z = EM_PE + lado * 0.5
    giro.position.z = lado * 0.012
    par.add(giro)
  }
  return par
}

/** A katana que vem no modelo do peão, sozinha e em pé. */
export function katanaDoModelo(peao: THREE.Object3D): THREE.Object3D | null {
  const katana = pedacoDoModelo(peao, (v) => v.material === 'EspadaLamina' || v.material === 'EspadaCabo')
  katana.rotation.z = EM_PE
  return katana.children.length ? katana : null
}

// --- a promoção: cada equipamento voa até a peça nova --------------------------------------------------

/** Um pedaço solto do equipamento, centrado em si mesmo, e o osso da peça em que ele se prende. */
export interface PedacoQueVoa {
  objeto: THREE.Group
  osso: string
}

/** O equipamento em pedaços soltos, pra voar até a peça na promoção: nos pares (ombros, mãos, calça, botas), um de
 * cada lado, cada um indo pro seu osso. Vazio pra opção que não monta nada aqui (o cajado de sempre, que vem no
 * modelo: ver `cajadoQueVoa`). */
export function pecasDoEquipamento(tipo: string, parte: string, opcao: string, materiais: MateriaisDaPeca): PedacoQueVoa[] {
  // o livro de magia voa fechado até o peito, e lá aparece o de verdade, flutuando
  if (tipo === 'b' && parte === 'arma' && opcao === 'livro') return [{ objeto: livroSozinho(materiais, 0.1), osso: 'Spine2' }]
  let partes: Parte[] = []
  if (parte === 'arma') {
    if (tipo === 'n' && opcao === 'lanca') partes = lanca()
    else if (MAO_DO_CAJADO[tipo] && CAJADOS[opcao]) partes = CAJADOS[opcao](...MAO_DO_CAJADO[tipo])
  } else if (tipo === 'n' && MONTARIA[parte]) {
    partes = MONTARIA[parte][opcao]?.() ?? []
  } else {
    partes = DO_CORPO[parte]?.[opcao]?.() ?? []
  }
  const lados = EM_PAR.has(parte) ? [partes.filter((p) => p.pos[0] >= 0), partes.filter((p) => p.pos[0] < 0)] : [partes]
  return lados
    .filter((lista) => lista.length > 0)
    .map((lista) => {
      const objeto = new THREE.Group()
      for (const p of lista) {
        const malha = new THREE.Mesh(p.geo, materiais[p.papel])
        malha.applyMatrix4(matrizDaParte(p))
        objeto.add(malha)
      }
      centrar(objeto)
      const osso = lista[0].osso
      return { objeto, osso: typeof osso === 'string' ? osso : osso.alto }
    })
}

/** Leva o meio do pedaço pra origem: ele gira em volta de si mesmo enquanto voa. */
function centrar(objeto: THREE.Group) {
  const meio = new THREE.Box3().setFromObject(objeto).getCenter(new THREE.Vector3())
  for (const filho of objeto.children) filho.position.sub(meio)
}

/** O cajado de sempre (o do modelo) voando até a mão: o pedaço solto e a função que o esconde da peça até ele chegar
 * (devolve a que mostra de novo). Null pra peça sem cajado. */
export function cajadoQueVoa(peca: THREE.Object3D, tipo: string): { pedaco: PedacoQueVoa; esconder: () => () => void } | null {
  const lado = MAO_DO_CAJADO[tipo]
  if (!lado) return null
  const objeto = pedacoDoModelo(peca, ESCONDER.cajado)
  if (!objeto.children.length) return null
  centrar(objeto)
  const esconder = () => {
    const originais: [THREE.SkinnedMesh, THREE.BufferGeometry][] = []
    peca.traverse((filho) => {
      if (!(filho instanceof THREE.SkinnedMesh) || typeof filho.userData.material !== 'string') return
      const { dentro, fora } = separarTriangulos(filho, [ESCONDER.cajado])
      if (dentro.length === 0) return
      originais.push([filho, filho.geometry])
      const semCajado = new THREE.BufferGeometry()
      for (const nome of Object.keys(filho.geometry.attributes)) semCajado.setAttribute(nome, filho.geometry.getAttribute(nome))
      semCajado.setIndex(fora)
      filho.geometry = semCajado
    })
    return () => {
      for (const [malha, geometria] of originais) malha.geometry = geometria
    }
  }
  return { pedaco: { objeto, osso: `${lado[1]}Hand` }, esconder }
}

/** O cajado que vem no modelo do bispo, da rainha ou do rei, sozinho e com o enfeite em cima. */
export function cajadoDoModelo(peca: THREE.Object3D, tipo: string): THREE.Object3D | null {
  const lado = MAO_DO_CAJADO[tipo]
  if (!lado) return null
  const cajado = pedacoDoModelo(peca, ESCONDER.cajado)
  // o enfeite fica do lado do corpo: na mão direita (x negativo) é +x que precisa ir pra cima
  cajado.rotation.z = lado[0] === 1 ? EM_PE : -EM_PE
  return cajado.children.length ? cajado : null
}
