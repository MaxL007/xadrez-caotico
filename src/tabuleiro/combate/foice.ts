import * as THREE from 'three'
import { pedirMao } from '../pecas/dedos'
import { matrizDaFoice } from '../pecas/equipamentos'
import { CABO, destaqueDaFoice, foiceSolta, LAMINA, MEIO_DO_FIO, PONTA, type DestaqueDaFoice } from '../pecas/foiceDosCaminhos'
import { materiaisDaPeca } from '../pecas/materiais'
import { imobilizar } from '../pecas/modelosRPG'
import { girarOssoNoMundo, levarBracoAte, levarPernaAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { criarCorteDeVento, type CorteDeVento } from './corteDeVento'
import { acaso, linhasDeVelocidade, QUADRO_EM_DOIS, rastroDeBrilho, redemoinhoDeAr } from './efeitosDeAnime'
import { dobrarAsPernas, medirPernasDoCavalo, posturaDoCavalo, type PernasDoCavalo } from './pernasDoCavalo'

// O golpe da Foice dos Caminhos do bispo (pedido do usuário, 14/12; refeito em 15/12: de longe, com cortes de vento).
// O bispo não sai do lugar: cada golpe da foice solta um corte de vento (`corteDeVento.ts`), a meia-lua que se destaca
// do arco da lâmina quando ela passa pela frente dele e voa até a peça.
// 1. Ele passa a foice pra mão direita erguendo-a por cima do ombro direito (a lâmina brilha) e corta em diagonal, de
//    cima à direita pra baixo à esquerda: o corte, do tamanho da lâmina, acerta a perna direita da peça, que cede.
// 2. No embalo, a lâmina desce até embaixo e ele gira o cabo, virando-a pra peça; corta subindo, de baixo à esquerda pro
//    alto à direita: o corte acerta o ombro esquerdo da peça (o do lado direito do bispo), que é jogado pra trás.
// 3. Ele ergue a foice inteira com a mão acima da cabeça, dá dois giros com ela por cima da cabeça (o tronco pende pro
//    outro lado, pra a lâmina passar acima da mitra) e desce com tudo, de novo de cima à direita pra baixo à esquerda: o
//    corte, do tamanho da foice, atravessa a peça em diagonal, do ombro à virilha do outro lado. A peça é cortada nesse
//    plano e o vento joga as duas partes longe (`cortarAoMeio` com o voo).
// Depois ele fica um instante no fim do golpe e a foice volta pra mão esquerda.
//
// Uma mão só: o braço do bispo (0,195) não deixa as duas mãos no cabo com a lâmina pra frente. A foice da mão (presa ao
// antebraço esquerdo) some e uma solta faz o golpe; a mão direita vai ao cabo pelo IK. Os golpes são arcos (`ARCOS`):
// o cabo gira em volta de um eixo, saindo da mão, com a ponta da lâmina na frente, e a mão anda por uma curva. Tudo no
// espaço da peça e no relógio do jogo, por cima do clipe (desfeito e refeito no laço do ChessBoard3D); a vítima também,
// até o corte final, quando fica imóvel na pose em que estava.

/** Os instantes (ms desde o começo, o bispo já virado pra peça). */
const T = {
  brilho: 300,
  arma1: 380,
  corte1: 600,
  baixo: 860,
  corte2: 1080,
  giro: 1300,
  giroFim: 1950,
  corte3: 2230,
  firme: 2480,
  fim: 2950,
}
/** Da cabeça da foice à mão direita, ao longo do cabo (a mão perto do pé). */
const NA_MAO = 0.55
/** A velocidade dos cortes de vento (casas por segundo) e o quanto passam da peça antes de sumir. */
const VELOCIDADE = [7.5, 7.5, 9.5]
const PASSA = [0.22, 0.22, 0.55]
/** O tamanho dos cortes (a corda, no tamanho da peça): os dois primeiros do tamanho da lâmina, o último da foice. */
const TAMANHO = [LAMINA * 1.1, LAMINA * 1.1, CABO + 0.08]

const CIMA = new THREE.Vector3(0, 1, 0)
const FRENTE = new THREE.Vector3(0, 0, 1)
const LADO = new THREE.Vector3(1, 0, 0)
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

type Chave<T> = [number, T]
/** O valor de uma trilha de chaves no instante `t`, indo de uma à outra com a curva suave. */
function naTrilha(chaves: Chave<number>[], t: number): number {
  if (t <= chaves[0][0]) return chaves[0][1]
  for (let i = 0; i + 1 < chaves.length; i++) {
    const [de, a] = chaves[i]
    const [ate, b] = chaves[i + 1]
    if (t < ate) return a + (b - a) * sobe(t, de, ate)
  }
  return chaves[chaves.length - 1][1]
}
function naTrilhaV(chaves: Chave<THREE.Vector3>[], t: number): THREE.Vector3 {
  if (t <= chaves[0][0]) return chaves[0][1].clone()
  for (let i = 0; i + 1 < chaves.length; i++) {
    const [de, a] = chaves[i]
    const [ate, b] = chaves[i + 1]
    if (t < ate) return a.clone().lerp(b, sobe(t, de, ate))
  }
  return chaves[chaves.length - 1][1].clone()
}

// --- a foice: os arcos dos golpes e o giro por cima da cabeça ---------------------------------------------------------

/** O estado da foice no espaço da peça: a mão direita, o rumo do cabo (da mão pra cabeça) e o da lâmina. */
interface Estado {
  mao: THREE.Vector3
  cabo: THREE.Vector3
  lamina: THREE.Vector3
}

/** Uma pose da foice no espaço da peça: o alto (onde o cabo encontra a lâmina) e o giro do referencial dela. */
interface Pose {
  alto: THREE.Vector3
  giro: THREE.Quaternion
}

function daMatriz(m: THREE.Matrix4): Pose {
  const alto = new THREE.Vector3()
  const giro = new THREE.Quaternion()
  m.decompose(alto, giro, new THREE.Vector3())
  return { alto, giro }
}
const entre = (a: Pose, b: Pose, t: number): Pose => ({ alto: a.alto.clone().lerp(b.alto, t), giro: a.giro.clone().slerp(b.giro, t) })

/** A pose da foice com a mão em `mao`, segurando o cabo a `NA_MAO` da cabeça: o referencial da foice tem o cabo em +X
 * (da cabeça pro pé) e a lâmina em +Z. */
function naPose(e: Estado): Pose {
  const x = e.cabo.clone().negate().normalize()
  const y = new THREE.Vector3().crossVectors(e.lamina, x).normalize()
  const z = new THREE.Vector3().crossVectors(x, y)
  return { alto: e.mao.clone().addScaledVector(e.cabo, NA_MAO), giro: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) }
}

function entreRumos(a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 {
  const q = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize())
  return a.clone().normalize().applyQuaternion(new THREE.Quaternion().slerp(q, t))
}

/** De um rumo a outro dando a volta em torno de `eixo` (no sentido da mão direita), a altura ao longo do eixo indo
 * junto: a lâmina passa por fora, pela frente, não pelo caminho mais curto. */
function pelaVolta(de: THREE.Vector3, para: THREE.Vector3, eixo: THREE.Vector3, u: number): THREE.Vector3 {
  const noPlano = (r: THREE.Vector3) => r.clone().addScaledVector(eixo, -r.dot(eixo))
  const a = noPlano(de).normalize()
  const b = noPlano(para).normalize()
  let angulo = Math.atan2(new THREE.Vector3().crossVectors(a, b).dot(eixo), a.dot(b))
  if (angulo < 0) angulo += Math.PI * 2
  const altura = THREE.MathUtils.lerp(de.dot(eixo), para.dot(eixo), u)
  return a
    .applyAxisAngle(eixo, angulo * u)
    .multiplyScalar(Math.sqrt(Math.max(0, 1 - altura * altura)))
    .addScaledVector(eixo, altura)
    .normalize()
}

/** Um ponto na curva de três pontos (Bézier quadrática que passa pelo do meio). */
function naCurva(pontos: [THREE.Vector3, THREE.Vector3, THREE.Vector3], u: number): THREE.Vector3 {
  const [a, m, b] = pontos
  const controle = m.clone().multiplyScalar(2).addScaledVector(a, -0.5).addScaledVector(b, -0.5)
  const w = 1 - u
  return a.clone().multiplyScalar(w * w).addScaledVector(controle, 2 * w * u).addScaledVector(b, u * u)
}

/** O giro por cima da cabeça: o cabo sobe da mão inclinado (`ELEVACAO`) e roda em volta dela, no sentido da frente pra
 * esquerda. O rumo 0 é a frente. */
const ELEVACAO = 0.76
const noCone = (rumo: number) => v(Math.sin(rumo) * Math.cos(ELEVACAO), Math.sin(ELEVACAO), Math.cos(rumo) * Math.cos(ELEVACAO))
/** O rumo em que o giro começa e termina: atrás e à direita, de onde saem o primeiro e o terceiro golpes. */
const RUMO_DO_GIRO = Math.atan2(-0.537, -0.5)
const MAO_NO_GIRO = v(-0.12, 0.71, 0.06)
const VOLTAS = 2

/** Um golpe: o cabo gira de `de` a `ate` em volta de `eixo`, a mão anda pelos três pontos e `curva` dá o andamento. */
interface Arco {
  de: THREE.Vector3
  ate: THREE.Vector3
  eixo: THREE.Vector3
  maos: [THREE.Vector3, THREE.Vector3, THREE.Vector3]
  /** A corda do corte de vento: o rumo do golpe, de onde ele vem pra onde vai. */
  corda: THREE.Vector3
  curva: (u: number) => number
}

/** Acelera e acaba freando: a lâmina passa pela frente na rapidez maior. */
const acelerando = (u: number) => (u < 0.75 ? 0.8 * Math.pow(u / 0.75, 1.7) : 0.8 + 0.2 * (1 - Math.pow(1 - (u - 0.75) / 0.25, 2)))
/** Já sai rápido (vem do giro) e freia. */
const freando = (u: number) => 1 - (1 - u) * (1 - u)

/** De cima à direita pra baixo à esquerda (o primeiro e o terceiro). */
const DESCE = v(0.62, -0.78, 0).normalize()
/** De baixo à esquerda pro alto à direita (o segundo). */
const SOBE = v(-0.55, 0.83, 0).normalize()
/** O eixo que leva o rumo de um lado ao outro passando pela frente: o de onde vem × a frente. */
const eixoDe = (rumo: THREE.Vector3) => new THREE.Vector3().crossVectors(rumo.clone().negate(), FRENTE).normalize()
const passado = (rumo: THREE.Vector3, angulo: number) => rumo.clone().multiplyScalar(Math.cos(angulo)).addScaledVector(FRENTE, -Math.sin(angulo)).normalize()

const ARCOS: Arco[] = [
  {
    de: noCone(RUMO_DO_GIRO),
    ate: passado(DESCE, 0.35),
    eixo: eixoDe(DESCE),
    maos: [v(-0.14, 0.68, 0.04), v(-0.06, 0.53, 0.17), v(0.01, 0.42, 0.13)],
    corda: DESCE,
    curva: acelerando,
  },
  {
    // a lâmina parte de baixo, na frente, virada pra peça
    de: SOBE.clone().negate().multiplyScalar(Math.cos(0.87)).addScaledVector(FRENTE, Math.sin(0.87)).normalize(),
    ate: passado(SOBE, 0.52),
    eixo: eixoDe(SOBE),
    maos: [v(-0.02, 0.45, 0.14), v(-0.07, 0.55, 0.17), v(-0.14, 0.67, 0.05)],
    corda: SOBE,
    curva: acelerando,
  },
  {
    de: noCone(RUMO_DO_GIRO),
    ate: passado(DESCE, 0.7),
    eixo: eixoDe(DESCE),
    maos: [MAO_NO_GIRO, v(-0.05, 0.52, 0.18), v(0.02, 0.4, 0.13)],
    corda: DESCE,
    curva: freando,
  },
]

function noArco(arco: Arco, p: number): Estado {
  const cabo = pelaVolta(arco.de, arco.ate, arco.eixo, p)
  // a ponta da lâmina na frente: o rumo em que o cabo gira
  const lamina = new THREE.Vector3().crossVectors(arco.eixo, cabo).normalize()
  return { mao: naCurva(arco.maos, p), cabo, lamina }
}

/** Onde, no andamento de cada arco, a lâmina passa mais pela frente: ali o corte de vento se solta. */
const SOLTA = ARCOS.map((arco) => {
  let melhor = 0
  let frente = -Infinity
  for (let i = 0; i <= 200; i++) {
    const p = i / 200
    const f = pelaVolta(arco.de, arco.ate, arco.eixo, p).dot(FRENTE)
    if (f > frente) {
      frente = f
      melhor = p
    }
  }
  return melhor
})

function noGiro(rumo: number): Estado {
  const cabo = noCone(rumo)
  return {
    // o punho faz um círculo pequeno, girando a foice
    mao: MAO_NO_GIRO.clone().add(v(Math.sin(rumo) * 0.015, 0, Math.cos(rumo) * 0.015)),
    cabo,
    lamina: v(Math.cos(rumo), 0, -Math.sin(rumo)),
  }
}

/** De um estado a outro: a mão anda, o cabo vira pelo caminho mais curto e a lâmina gira em volta do cabo (o "gira o
 * cabo" do segundo golpe). */
function entreEstados(a: Estado, b: Estado, u: number): Estado {
  const cabo = entreRumos(a.cabo, b.cabo, u)
  const naoCabo = (r: THREE.Vector3) => r.clone().addScaledVector(cabo, -r.dot(cabo)).normalize()
  const la = naoCabo(a.lamina)
  const lb = naoCabo(b.lamina)
  const angulo = Math.atan2(new THREE.Vector3().crossVectors(la, lb).dot(cabo), la.dot(lb))
  return { mao: a.mao.clone().lerp(b.mao, u), cabo, lamina: la.applyAxisAngle(cabo, angulo * u) }
}

/** O rumo do giro por cima da cabeça no instante `t`: duas voltas, acelerando. */
const rumoNoGiro = (t: number) => RUMO_DO_GIRO + VOLTAS * Math.PI * 2 * Math.pow(fracao(t, T.giro, T.giroFim), 1.5)

/** A foice no instante `t` (sem a do clipe, que entra só no começo e no fim). */
function estadoEm(t: number): Estado {
  if (t < T.corte1) return noArco(ARCOS[0], ARCOS[0].curva(fracao(t, T.arma1, T.corte1)))
  if (t < T.baixo) return entreEstados(noArco(ARCOS[0], 1), noArco(ARCOS[1], 0), sobe(t, T.corte1, T.baixo))
  if (t < T.corte2) return noArco(ARCOS[1], ARCOS[1].curva(fracao(t, T.baixo, T.corte2)))
  if (t < T.giro) return entreEstados(noArco(ARCOS[1], 1), noGiro(RUMO_DO_GIRO), sobe(t, T.corte2, T.giro))
  if (t < T.giroFim) return noGiro(rumoNoGiro(t))
  return noArco(ARCOS[2], ARCOS[2].curva(fracao(t, T.giroFim, T.corte3)))
}

/** O andamento do golpe `n` no instante `t` (0 a 1), pra saber quando o corte de vento se solta. */
function andamentoDoGolpe(n: number, t: number): number {
  const [de, ate] = [
    [T.arma1, T.corte1],
    [T.baixo, T.corte2],
    [T.giroFim, T.corte3],
  ][n]
  if (t < de) return -1
  return ARCOS[n].curva(fracao(t, de, ate))
}

// --- o corpo do bispo -------------------------------------------------------------------------------------------------

/** O tronco gira (pra esquerda, positivo), inclina pra frente, pende pro lado (pra esquerda, positivo), agacha e avança;
 * a mão esquerda vai pro lado, no equilíbrio, com o peso dela. */
const TORCE: Chave<number>[] = [[0, 0], [T.arma1, -0.5], [T.corte1, 0.45], [T.baixo, 0.3], [T.corte2, -0.45], [T.giro, -0.15], [T.giroFim, -0.5], [T.corte3, 0.6], [T.firme, 0.55], [T.fim, 0]]
const INCLINA: Chave<number>[] = [[0, 0], [T.arma1, -0.08], [T.corte1, 0.25], [T.baixo, 0.3], [T.corte2, -0.04], [T.giro, -0.06], [T.giroFim, -0.1], [T.corte3, 0.34], [T.firme, 0.3], [T.fim, 0]]
const PENDE: Chave<number>[] = [[0, 0], [T.corte2, 0], [T.giro, 0.16], [T.giroFim, 0.16], [T.corte3, -0.04], [T.firme, -0.03], [T.fim, 0]]
const AGACHA: Chave<number>[] = [[0, 0], [T.arma1, 0.015], [T.corte1, 0.06], [T.baixo, 0.08], [T.corte2, 0.02], [T.giro, 0], [T.giroFim, 0.02], [T.corte3, 0.1], [T.firme, 0.09], [T.fim, 0]]
const AVANCA: Chave<number>[] = [[0, 0], [T.giroFim, 0], [T.corte3, 0.05], [T.firme, 0.05], [T.fim, 0]]
const OUTRA: Chave<THREE.Vector3>[] = [
  [0, v(0.11, 0.35, 0)],
  [T.arma1, v(0.24, 0.5, 0.02)],
  [T.corte1, v(0.2, 0.42, -0.1)],
  [T.baixo, v(0.22, 0.45, -0.05)],
  [T.corte2, v(0.24, 0.5, 0.05)],
  [T.giro, v(0.28, 0.56, 0.06)],
  [T.giroFim, v(0.27, 0.58, 0.04)],
  [T.corte3, v(0.2, 0.4, -0.12)],
  [T.firme, v(0.2, 0.42, -0.1)],
]
const PESO_DA_OUTRA: Chave<number>[] = [[0, 0], [200, 0], [T.arma1, 0.7], [T.giro, 0.8], [T.corte3, 0.7], [T.firme, 0.6], [T.fim - 200, 0]]
/** A mão direita no cabo: pega a foice no começo e a devolve à esquerda no fim. */
const PESO_DA_DIREITA: Chave<number>[] = [[0, 0], [80, 0], [300, 1], [T.firme + 150, 1], [T.fim - 60, 0]]

const OSSOS = ['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand', 'Spine', 'Spine1', 'Neck', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']
const OSSOS_DA_VITIMA = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']
const OSSOS_DO_CAVALO = ['Pata_DD', 'Canela_DD', 'Pata_DE', 'Canela_DE', 'Pata_TD', 'Canela_TD', 'Pata_TE', 'Canela_TE', 'Pescoco']

function girarTronco(peca: THREE.Object3D, eixoNaPeca: THREE.Vector3, angulo: number) {
  if (Math.abs(angulo) < 1e-4) return
  const giro = new THREE.Quaternion().setFromAxisAngle(eixoNaPeca.clone().transformDirection(peca.matrixWorld), angulo / 2)
  for (const nome of ['Spine', 'Spine1']) {
    const osso = ossoRPG(peca, nome)
    if (osso) girarOssoNoMundo(osso, giro)
  }
}

/** Inclina o osso pro alto dele ir na direção `rumo` (no mundo). */
function inclinarPara(peca: THREE.Object3D, nome: string, rumo: THREE.Vector3, angulo: number) {
  const osso = ossoRPG(peca, nome)
  if (!osso || Math.abs(angulo) < 1e-4) return
  const eixo = new THREE.Vector3().crossVectors(CIMA, rumo).normalize()
  girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
}

function noMundo(peca: THREE.Object3D, nome: string): THREE.Vector3 | null {
  const osso = ossoRPG(peca, nome)
  return osso ? osso.getWorldPosition(new THREE.Vector3()) : null
}

// --- o golpe ----------------------------------------------------------------------------------------------------------

export interface AvisosDaFoice {
  /** Erguida, a lâmina brilha (`ponta`, no mundo). */
  aoErguer: (ponta: THREE.Vector3) => void
  /** O corte de vento `numero` (0 a 2) se solta da lâmina, em `ponto`, voando pra `rumo`. */
  aoSoltar: (numero: number, ponto: THREE.Vector3, rumo: THREE.Vector3) => void
  /** Cada volta do giro por cima da cabeça (0 e 1). */
  aoGirar: (volta: number) => void
  /** O primeiro e o segundo cortes acertam a peça. */
  aoAcertar: (numero: number, ponto: THREE.Vector3, rumo: THREE.Vector3) => void
  /** O terceiro atravessa a peça: o plano do corte (a normal pra cima) e o rumo do vento, no chão. */
  aoGolpeFinal: (plano: { normal: THREE.Vector3; ponto: THREE.Vector3 }, rumo: THREE.Vector3) => void
  /** A foice de volta na mão esquerda e os cortes de vento acabaram: o lance pode seguir. */
  aoTerminar: () => void
}

/** Um corte de vento voando. */
interface Vento {
  numero: number
  corte: CorteDeVento
  de: THREE.Vector3
  rumo: THREE.Vector3
  corda: THREE.Vector3
  /** Até a peça, e até sumir (já passada dela). */
  ate: number
  inicio: number
  acertou: boolean
  ultimo: THREE.Vector3 | null
}

/** A vítima: como estava quando o primeiro corte chegou (a pose vai por cima disso). */
interface Alvo {
  base: THREE.Vector3
  giro: THREE.Quaternion
  escala: number
  pes: (THREE.Vector3 | null)[]
  pernas: PernasDoCavalo | null
  ossos: OssoSalvo[]
  solta: boolean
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
  /** O contorno de luz em volta da foice solta (pedido do usuário, 15/12). */
  destaque: DestaqueDaFoice
  escondidas: THREE.Object3D[]
  antebraco: THREE.Object3D
  naMao: THREE.Matrix4
  base: THREE.Vector3
  giro: THREE.Quaternion
  cavalo: boolean
  alvo: Alvo | null
  ventos: Vento[]
  soltos: number
  chegou: number[]
  ergueu: boolean
  voltas: number
  meiasVoltas: number
  fimDoGolpe: Estado | null
  ultimoRastro: THREE.Vector3 | null
  terminou: boolean
}
const golpes = new Set<Golpe>()

/** A foice na mão do bispo: as malhas dela, o antebraço que a segura e onde ela fica no espaço do osso (o referencial
 * da foice: o osso × a conta da pele × `matrizDaFoice`). Null sem a foice. */
function foiceDaMao(peca: THREE.Object3D): { malhas: THREE.Object3D[]; antebraco: THREE.Object3D; noOsso: THREE.Matrix4 } | null {
  if (peca.userData.arma !== 'foice') return null
  const malhas = (peca.userData.armaNaMao as THREE.Object3D[] | undefined) ?? []
  const malha = malhas.find((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh)
  const antebraco = ossoRPG(peca, 'LeftForeArm')
  if (!malha || !antebraco) return null
  const indice = (malha.skeleton.bones as THREE.Object3D[]).indexOf(antebraco)
  if (indice < 0) return null
  return { malhas, antebraco, noOsso: malha.skeleton.boneInverses[indice].clone().multiply(malha.bindMatrix).multiply(matrizDaFoice(1)) }
}

interface DestaqueNaMao {
  destaque: DestaqueDaFoice
  malhas: THREE.Object3D[]
  inicio: number
  apagaEm: number
}
const destaquesNaMao = new Set<DestaqueNaMao>()

/** O contorno de luz em volta da foice na mão, enquanto o bispo usa uma habilidade com ela (pedido do usuário, 15/12):
 * preso ao antebraço, acende em 250 ms e some em 300 ms depois de apagado (ou de `ateMs`, se ninguém apagar). Devolve o
 * que apaga; null sem a foice na mão. */
export function destacarAFoiceNaMao(peca: THREE.Object3D, cor: THREE.ColorRepresentation, ateMs = 12000): (() => void) | null {
  const mao = foiceDaMao(peca)
  if (!mao) return null
  const destaque = destaqueDaFoice(cor)
  destaque.grupo.matrixAutoUpdate = false
  destaque.grupo.matrix.copy(mao.noOsso)
  mao.antebraco.add(destaque.grupo)
  const inicio = agoraDoJogo()
  const d: DestaqueNaMao = { destaque, malhas: mao.malhas, inicio, apagaEm: inicio + ateMs }
  destaquesNaMao.add(d)
  return () => {
    d.apagaEm = Math.min(d.apagaEm, agoraDoJogo())
  }
}

function atualizarDestaquesNaMao(agora: number) {
  for (const d of destaquesNaMao) {
    if (agora > d.apagaEm + 300 || !d.destaque.grupo.parent) {
      d.destaque.descartar()
      destaquesNaMao.delete(d)
      continue
    }
    // só com a foice à vista (pendurada nas costas ou trocada pela solta, não)
    const aVista = d.malhas.some((m) => m.visible)
    d.destaque.acender(aVista ? sobe(agora, d.inicio, d.inicio + 250) * (1 - sobe(agora, d.apagaEm, d.apagaEm + 300)) : 0, agora)
  }
}

/** Começa o golpe, com o bispo já virado pra vítima (de onde estiver: é de longe). Devolve false (e não faz nada) se ele
 * não tem a foice. */
export function ceifarComAFoice(peca: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDaFoice): boolean {
  const mao = foiceDaMao(peca)
  if (!mao) return false
  const solta = foiceSolta(materiaisDaPeca(peca.userData.cor === 'b' ? 'b' : 'w'))
  solta.matrixAutoUpdate = false
  solta.visible = false
  cena.add(solta)
  const destaque = destaqueDaFoice(cor)
  solta.add(destaque.grupo)
  peca.userData.poseDeHabilidade = true
  const rumo = Math.atan2(vitima.position.x - peca.position.x, vitima.position.z - peca.position.z)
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
    destaque,
    escondidas: mao.malhas.filter((m) => m.visible),
    antebraco: mao.antebraco,
    naMao: mao.noOsso,
    base: peca.position.clone(),
    giro: new THREE.Quaternion().setFromAxisAngle(CIMA, rumo),
    cavalo: Boolean(ossoRPG(vitima, 'Pata_DD')),
    alvo: null,
    ventos: [],
    soltos: 0,
    chegou: [],
    ergueu: false,
    voltas: 0,
    meiasVoltas: 0,
    fimDoGolpe: null,
    ultimoRastro: null,
    terminou: false,
  })
  return true
}

/** A solta e os cortes de vento saem, a da mão volta; o bispo fica onde estava, virado pra peça. A vítima, se ainda não
 * foi cortada (o lance parou no meio), volta como estava. */
function encerrar(g: Golpe) {
  golpes.delete(g)
  g.destaque.descartar()
  g.solta.removeFromParent()
  for (const vento of g.ventos) vento.corte.descartar()
  g.ventos = []
  for (const m of g.escondidas) m.visible = true
  g.peca.position.copy(g.base)
  g.peca.quaternion.copy(g.giro)
  delete g.peca.userData.poseDeHabilidade
  const alvo = g.alvo
  if (alvo && !alvo.solta) {
    restaurarOssos(alvo.ossos)
    g.vitima.position.copy(alvo.base)
    g.vitima.quaternion.copy(alvo.giro)
    delete g.vitima.userData.poseDeHabilidade
  }
}

/** Antes dos clipes, a cada quadro: tira as poses (a da vítima também, até ela ser cortada). */
export function desfazerPosesDasFoices() {
  for (const g of golpes) {
    restaurarOssos(g.ossos)
    if (g.alvo) {
      restaurarOssos(g.alvo.ossos)
      g.alvo.ossos = []
    }
  }
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarFoices(agora: number) {
  atualizarDestaquesNaMao(agora)
  for (const g of [...golpes]) {
    if (!g.continua() || !g.peca.parent) {
      encerrar(g)
      continue
    }
    const t = agora - g.inicio
    g.ossos = salvarOssos(g.peca, OSSOS)
    // a vítima antes dos cortes que chegam neste quadro: no corte final, ela fica na pose em que está
    posarVitima(g, agora)
    posar(g, t, agora)
    voarOsVentos(g, agora)
    if (t >= T.fim && g.ventos.length === 0 && g.soltos === 3) g.terminou = true
    if (g.terminou) {
      encerrar(g)
      g.avisos.aoTerminar()
    }
  }
}

function posar(g: Golpe, t: number, agora: number) {
  const { peca } = g
  const s = peca.scale.x
  const tc = Math.min(t, T.fim)
  // o corpo: agacha e avança (os pés ficam no chão), sempre virado pra peça
  const agacha = naTrilha(AGACHA, tc)
  peca.position.copy(g.base).addScaledVector(FRENTE.clone().applyQuaternion(g.giro), naTrilha(AVANCA, tc) * s)
  peca.position.y -= agacha * s
  peca.quaternion.copy(g.giro)
  peca.updateWorldMatrix(true, true)
  // a foice da mão esquerda (a do clipe), antes de mexer no tronco: é de onde ela sai e pra onde volta
  const doClipe = daMatriz(peca.matrixWorld.clone().invert().multiply(g.antebraco.matrixWorld).multiply(g.naMao))
  const torce = naTrilha(TORCE, tc)
  girarTronco(peca, CIMA, torce)
  girarTronco(peca, LADO, naTrilha(INCLINA, tc))
  girarTronco(peca, FRENTE, -naTrilha(PENDE, tc))
  // a cabeça continua olhando pra peça
  const pescoco = ossoRPG(peca, 'Neck')
  if (pescoco && Math.abs(torce) > 1e-3) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(CIMA, -0.6 * torce))
  levarPernaAte(peca, 'Left', peca.localToWorld(v(0.065, agacha, 0.06)), 1)
  levarPernaAte(peca, 'Right', peca.localToWorld(v(-0.065, agacha, -0.05)), 1)

  // a foice: sai da mão esquerda pro primeiro golpe, os golpes, e volta pra esquerda
  let pose: Pose
  if (tc < T.arma1) pose = entre(doClipe, naPose(estadoEm(T.arma1)), sobe(tc, 0, T.arma1))
  else if (tc < T.corte3) pose = naPose(estadoEm(tc))
  else {
    g.fimDoGolpe ??= estadoEm(T.corte3)
    // parado no fim do golpe, tremendo em dois, e volta
    const fim = naPose(g.fimDoGolpe)
    if (tc < T.firme) fim.alto.y += 0.004 * (acaso(Math.floor(agora / QUADRO_EM_DOIS)) - 0.5)
    pose = entre(fim, doClipe, sobe(tc, T.firme, T.fim))
  }
  const matriz = peca.matrixWorld.clone().multiply(new THREE.Matrix4().compose(pose.alto, pose.giro, new THREE.Vector3(1, 1, 1)))
  g.solta.matrix.copy(g.cena.matrixWorld.clone().invert().multiply(matriz))
  g.solta.matrixWorldNeedsUpdate = true
  if (!g.solta.visible) {
    g.solta.visible = true
    for (const m of g.escondidas) m.visible = false
  }

  // a mão direita no cabo; a esquerda, solta, vai pro lado no equilíbrio
  const pesoDireita = naTrilha(PESO_DA_DIREITA, tc)
  if (pesoDireita > 0.01) levarBracoAte(peca, 'Right', new THREE.Vector3(NA_MAO, 0, 0).applyMatrix4(matriz), pesoDireita)
  const pesoOutra = naTrilha(PESO_DA_OUTRA, tc)
  if (pesoOutra > 0.01) levarBracoAte(peca, 'Left', peca.localToWorld(naTrilhaV(OUTRA, tc)), pesoOutra)
  if (pesoDireita > 0.4) pedirMao(peca, 'Right', 'segura')
  pedirMao(peca, 'Left', pesoOutra > 0.4 ? 'aberta' : 'segura')

  if (!g.ergueu && t >= T.brilho) {
    g.ergueu = true
    g.avisos.aoErguer(PONTA.clone().applyMatrix4(matriz))
  }
  // o contorno de luz: acende com o brilho, pulsa a cada corte de vento que sai e some com a foice voltando
  let pulso = 0
  for (const vento of g.ventos) pulso += 0.7 * Math.exp(-Math.max(0, agora - vento.inicio) / 220)
  g.destaque.acender(sobe(tc, T.brilho - 250, T.brilho + 80) * (1 - sobe(tc, T.firme, T.fim)) * (0.85 + pulso), agora)
  // o rastro da ponta nos golpes e no giro
  const ponta = PONTA.clone().applyMatrix4(matriz)
  if (t >= T.arma1 && t < T.corte3) {
    if (!g.ultimoRastro || g.ultimoRastro.distanceTo(ponta) > 0.03 * s) {
      rastroDeBrilho(g.cena, ponta, g.cor, (t >= T.giroFim ? 0.075 : 0.055) * s, 200)
      rastroDeBrilho(g.cena, MEIO_DO_FIO.clone().applyMatrix4(matriz), g.cor, 0.04 * s, 160)
      g.ultimoRastro = ponta
    }
  } else g.ultimoRastro = null
  // o giro por cima da cabeça: o vento a cada meia volta, deitado em cima da cabeça, e o aviso a cada volta
  if (t >= T.giro && t < T.giroFim) {
    const rumo = rumoNoGiro(t)
    const meias = Math.floor((rumo - RUMO_DO_GIRO) / Math.PI)
    if (meias > g.meiasVoltas) {
      g.meiasVoltas = meias
      const centro = peca.localToWorld(MAO_NO_GIRO.clone().addScaledVector(CIMA, 0.25))
      redemoinhoDeAr(g.cena, centro, 0.3 * s, rumo, 1, 0.5 + 0.15 * meias, g.cor, 360, CIMA.clone().transformDirection(peca.matrixWorld))
    }
    const volta = Math.floor((rumo - RUMO_DO_GIRO) / (Math.PI * 2))
    if (volta >= g.voltas && volta < VOLTAS) {
      g.voltas = volta + 1
      g.avisos.aoGirar(volta)
    }
  }
  // os cortes de vento: soltam quando a lâmina passa pela frente
  if (g.soltos < 3 && andamentoDoGolpe(g.soltos, t) >= SOLTA[g.soltos]) soltarVento(g, g.soltos)
}

/** Onde cada corte de vento mira, na peça de agora: a perna direita (no cavalo, a pata da frente direita), o ombro
 * esquerdo e o meio da diagonal do ombro esquerdo à virilha direita. */
function alvoDoCorte(g: Golpe, numero: number): { ponto: THREE.Vector3; corda: THREE.Vector3 | null } {
  const { vitima } = g
  vitima.updateWorldMatrix(true, true)
  const vs = vitima.scale.y
  const paraOBispo = g.peca.position.clone().sub(vitima.position).setY(0).normalize()
  const ou = (p: THREE.Vector3 | null, altura: number) => p ?? vitima.position.clone().addScaledVector(CIMA, altura * vs)
  if (numero === 0) {
    const [cima, baixo] = g.cavalo ? ['Pata_DD', 'Canela_DD'] : ['RightUpLeg', 'RightLeg']
    const a = noMundo(vitima, cima)
    const b = noMundo(vitima, baixo)
    const ponto = a && b ? a.lerp(b, 0.55) : ou(null, 0.2)
    return { ponto: ponto.addScaledVector(paraOBispo, 0.03 * vs), corda: null }
  }
  const ombro = ou(noMundo(vitima, 'LeftArm'), 0.55).addScaledVector(CIMA, 0.02 * vs)
  if (numero === 1) return { ponto: ombro.addScaledVector(paraOBispo, 0.03 * vs), corda: null }
  const virilha = ou(noMundo(vitima, 'RightUpLeg'), 0.38)
  return { ponto: ombro.clone().lerp(virilha, 0.5), corda: virilha.sub(ombro) }
}

function soltarVento(g: Golpe, numero: number) {
  g.soltos = numero + 1
  const { peca } = g
  const s = peca.scale.x
  // o ponto e o rumo do golpe quando a lâmina passa pela frente (o quadro pode ter passado um pouco dele)
  const noPonto = naPose(noArco(ARCOS[numero], SOLTA[numero]))
  const matrizNoPonto = peca.matrixWorld.clone().multiply(new THREE.Matrix4().compose(noPonto.alto, noPonto.giro, new THREE.Vector3(1, 1, 1)))
  const de = MEIO_DO_FIO.clone().applyMatrix4(matrizNoPonto)
  const { ponto, corda } = alvoDoCorte(g, numero)
  const rumo = ponto.clone().sub(de)
  const distancia = rumo.length()
  rumo.normalize()
  const cordaNoMundo = corda ?? ARCOS[numero].corda.clone().transformDirection(peca.matrixWorld)
  const corte = criarCorteDeVento(g.cor, TAMANHO[numero] * s)
  g.cena.add(corte.grupo)
  g.ventos.push({ numero, corte, de, rumo, corda: cordaNoMundo, ate: distancia, inicio: agoraDoJogo(), acertou: false, ultimo: null })
  // o ar empurrado pelo golpe, no plano dele
  redemoinhoDeAr(g.cena, peca.localToWorld(ARCOS[numero].maos[1].clone()), 0.3 * s, 0, 1, numero === 2 ? 0.85 : 0.55, g.cor, 320, ARCOS[numero].eixo.clone().transformDirection(peca.matrixWorld))
  g.avisos.aoSoltar(numero, de.clone(), rumo.clone())
}

function voarOsVentos(g: Golpe, agora: number) {
  for (const vento of [...g.ventos]) {
    const decorrido = (agora - vento.inicio) / 1000
    const andou = decorrido * VELOCIDADE[vento.numero]
    const passou = Math.max(0, andou - vento.ate)
    const ponto = vento.de.clone().addScaledVector(vento.rumo, andou)
    // cresce ao sair da lâmina e some depois de passar da peça
    const escala = 0.6 + 0.4 * suave(Math.min(1, decorrido / 0.12))
    const opacidade = Math.min(1, decorrido / 0.05) * (1 - Math.min(1, passou / PASSA[vento.numero]))
    vento.corte.colocar(ponto, vento.corda, vento.rumo, escala, opacidade, agora)
    if (vento.ultimo && opacidade > 0.3) {
      const velocidade = vento.rumo.clone().multiplyScalar(VELOCIDADE[vento.numero])
      linhasDeVelocidade(g.cena, ponto, velocidade, TAMANHO[vento.numero] * g.peca.scale.x * 0.45, g.cor, 1)
    }
    vento.ultimo = ponto
    if (!vento.acertou && andou >= vento.ate) {
      vento.acertou = true
      acertar(g, vento, agora)
    }
    if (passou >= PASSA[vento.numero]) {
      vento.corte.descartar()
      g.ventos.splice(g.ventos.indexOf(vento), 1)
    }
  }
}

function acertar(g: Golpe, vento: Vento, agora: number) {
  const { vitima } = g
  g.chegou[vento.numero] = agora
  if (!g.alvo) {
    vitima.updateWorldMatrix(true, true)
    const pes = ['LeftFoot', 'RightFoot'].map((nome) => noMundo(vitima, nome))
    g.alvo = { base: vitima.position.clone(), giro: vitima.quaternion.clone(), escala: vitima.scale.y, pes, pernas: g.cavalo ? medirPernasDoCavalo(vitima) : null, ossos: [], solta: false }
    vitima.userData.poseDeHabilidade = true
  }
  if (vento.numero < 2) {
    g.avisos.aoAcertar(vento.numero, alvoDoCorte(g, vento.numero).ponto, vento.rumo.clone())
    return
  }
  // o corte final: o plano passa pela diagonal do ombro à virilha e pelo rumo do vento; a peça fica na pose de agora
  const { ponto, corda } = alvoDoCorte(g, 2)
  const normal = new THREE.Vector3().crossVectors(corda ?? vento.corda, vento.rumo).normalize()
  if (normal.y < 0) normal.negate()
  if (normal.lengthSq() < 0.5) normal.set(0, 1, 0)
  g.alvo.solta = true
  g.alvo.ossos = []
  imobilizar(vitima)
  g.avisos.aoGolpeFinal({ normal, ponto }, vento.rumo.clone().setY(0).normalize())
}

// --- a vítima: a perna cede, o ombro vai pra trás ---------------------------------------------------------------------

function posarVitima(g: Golpe, agora: number) {
  const alvo = g.alvo
  if (!alvo || alvo.solta) return
  const { vitima } = g
  alvo.ossos = salvarOssos(vitima, alvo.pernas ? [...OSSOS_DA_VITIMA, ...OSSOS_DO_CAVALO] : OSSOS_DA_VITIMA)
  const vs = alvo.escala
  const t1 = g.chegou[0] === undefined ? -1 : agora - g.chegou[0]
  const t2 = g.chegou[1] === undefined ? -1 : agora - g.chegou[1]
  // o choque de cada corte: sobe de uma vez e fica um pouco (a perna não se recupera)
  const k1 = t1 < 0 ? 0 : t1 < 80 ? sobe(t1, 0, 80) : 1 - 0.3 * sobe(t1, 80, 420)
  const k2 = t2 < 0 ? 0 : t2 < 90 ? sobe(t2, 0, 90) : 1 - 0.4 * sobe(t2, 90, 480)
  const treme = (acaso(Math.floor(agora / QUADRO_EM_DOIS) + 23) - 0.5) * 0.06 * Math.max(k1, k2)
  // a cabeça vai pra trás no segundo e volta com uma sacudida
  const estalo = t2 < 0 ? 0 : Math.sin(Math.min(Math.PI, t2 / 70)) * Math.exp(-t2 / 260)
  // a vítima está virada pro bispo
  const paraOBispo = FRENTE.clone().applyQuaternion(alvo.giro).setY(0).normalize()
  const esquerda = new THREE.Vector3().crossVectors(CIMA, paraOBispo).normalize()
  const pratras = paraOBispo.clone().negate()

  if (alvo.pernas) {
    // o cavalo: as patas da frente cedem um tanto e ele se inclina; o cavaleiro balança na sela
    const postura = posturaDoCavalo(alvo.pernas, 0.6 * k1, 0)
    vitima.position.copy(alvo.base).addScaledVector(CIMA, -postura.desce * vs).addScaledVector(pratras, 0.03 * k2 * vs)
    vitima.quaternion.copy(alvo.giro).multiply(new THREE.Quaternion().setFromAxisAngle(LADO, postura.inclina))
    vitima.updateWorldMatrix(true, true)
    const lado = LADO.clone().transformDirection(vitima.matrixWorld)
    dobrarAsPernas(vitima, postura, lado, treme * k1)
    const pescoco = ossoRPG(vitima, 'Pescoco')
    if (pescoco) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(lado, -0.8 * postura.inclina - 0.2 * k1))
    const balanca = t1 < 0 ? 0 : 0.14 * Math.sin(t1 / 110) * Math.exp(-t1 / 900) * k1
    inclinarPara(vitima, 'Spine1', esquerda, balanca + treme)
  } else {
    // a perna direita cede: o lado direito desce (o corpo gira em volta da frente) e os pés ficam no chão
    const desce = (0.075 * k1 + 0.015 * k2) * vs
    vitima.position.copy(alvo.base).addScaledVector(CIMA, -desce).addScaledVector(pratras, 0.05 * k2 * vs)
    vitima.quaternion.copy(alvo.giro).premultiply(new THREE.Quaternion().setFromAxisAngle(paraOBispo, 0.2 * k1))
    vitima.updateWorldMatrix(true, true)
    const [peEsquerdo, peDireito] = alvo.pes
    if (peEsquerdo) levarPernaAte(vitima, 'Left', peEsquerdo, 1)
    if (peDireito) levarPernaAte(vitima, 'Right', peDireito, 1)
    // o tronco se curva de dor e segura o equilíbrio pro outro lado; a mão direita vai à coxa
    inclinarPara(vitima, 'Spine', paraOBispo, 0.26 * k1 * (1 - 0.6 * k2) + treme)
    inclinarPara(vitima, 'Spine1', esquerda, 0.16 * k1)
    const coxa = noMundo(vitima, 'RightUpLeg')
    if (coxa && k1 > 0.01) levarBracoAte(vitima, 'Right', coxa.addScaledVector(paraOBispo, 0.05 * vs).addScaledVector(CIMA, -0.04 * vs), 0.75 * k1 * (1 - 0.7 * k2))
  }
  // o ombro esquerdo vai pra trás: o peito gira, o tronco recua, a cabeça estala e o braço é jogado pra trás
  if (k2 > 0.001) {
    for (const [nome, angulo] of [
      ['Spine1', 0.25],
      ['Spine2', 0.6],
    ] as const) {
      const osso = ossoRPG(vitima, nome)
      if (osso) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(CIMA, angulo * k2))
    }
    inclinarPara(vitima, 'Spine1', pratras, 0.28 * k2 + treme)
    inclinarPara(vitima, 'Head', pratras, 0.45 * estalo)
    const ombro = noMundo(vitima, 'LeftArm')
    if (ombro) levarBracoAte(vitima, 'Left', ombro.addScaledVector(esquerda, 0.15 * vs).addScaledVector(pratras, 0.09 * vs).addScaledVector(CIMA, -0.03 * vs), 0.75 * k2)
  }
  if (Math.max(k1, k2) > 0.3) pedirMao(vitima, 'ambas', 'aberta')
}
