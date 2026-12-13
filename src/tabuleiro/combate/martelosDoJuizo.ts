import * as THREE from 'three'
import { CABO_DO_MARTELO, FACE_DO_MARTELO, PEGADA_DO_MARTELO } from '../pecas/armasDaTorre'
import type { ArmaDaTorreNasCostas } from '../pecas/equipamentos'
import { pedirMao, type PoseDaMao } from '../pecas/dedos'
import { type DadosRPG, desligarClipesRPG, imobilizar } from '../pecas/modelosRPG'
import { girarOssoNoMundo, levarBracoAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { RITMO_DAS_CORRIDAS } from '../animacoes/ritmoDasCorridas'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { cabecaDoCavalo, corpoLargado, ehCavalo, OSSOS_DO_CORPO_LARGADO } from '../sensacao/realismo'
import { ritmoDosPassos, tocarUmPasso } from '../../som/sons'
import { linhasDeVelocidade, rastroDeBrilho } from './efeitosDeAnime'
import { criarMarreta, lugarNasCostas, type LugarDaArma } from './marreta'

// Os Martelos do Juízo (pedido do usuário, 12/12, com a imagem dele): a torre usa os dois martelos, um em cada mão.
// Refeitos em 13/12 (pedido do usuário): um golpe só, no peito, e o martelo arremessado seguindo a física.
//
//  1. As duas mãos vão às costas e sacam os martelos, e a torre corre com os dois (no ritmo das corridas,
//     RITMO_DAS_CORRIDAS) até uma casa da peça (de perto, fica onde está).
//  2. Ali, parada, arremessa o esquerdo por baixo, num arco por cima da peça, e sai correndo atrás dele.
//  3. Chegando, bate com o direito no peito, de cima pra baixo: a peça é jogada pra trás e cai de costas, de peito pra
//     cima (o cavalo, comprido, cai de lado).
//  4. O martelo arremessado cai em cima do peito dela logo depois: com o impacto, a cabeça, os braços e as pernas dela
//     sobem. O chão cede (a cratera e o afundar ficam com quem chama, no `aoEsmagar`).
//  5. O martelo quica e volta voando pra mão esquerda da torre, que assume a pose com os dois cruzados enquanto a peça
//     some no chão, e os guarda nas costas.
//
// O voo segue a física. A mão roda em volta do ombro acelerando e solta na frente, um pouco abaixo dele, onde o arco do
// braço vai pra frente e pra cima; a cabeça do martelo sai na velocidade da mão (mais o giro) e faz uma parábola até o
// peito, na gravidade de verdade no tamanho das peças (`GRAVIDADE`). Gira sempre na mesma rapidez, pra trás (no
// sentido do balanço), a rapidez com que saiu da mão, e quica perdendo velocidade. O tempo no ar vai do arremesso até
// logo depois de a peça cair, e a altura do arco é a que cabe nele (uma vez a altura da torre, mais ou menos).
//
// Como a Ceifadora, a pose vai por cima do clipe (desfeita antes dele e refeita depois), no relógio do jogo: no
// congelamento da pancada, tudo para junto. Os martelos da mão são outros, soltos (os das costas somem enquanto eles
// estão fora); o arremessado voa no mundo. Tudo no espaço da torre (o modelo, frente em +Z e o lado direito da peça em
// -X), menos o voo.

// ---------------------------------------------------------------------------
// O tempo (ms desde o começo; o resto sai da distância da corrida, em `agendar`)
// ---------------------------------------------------------------------------
/** As mãos chegam nos cabos, nas costas. */
const PEGA_ATE = 240
/** Os martelos saem das costas. */
const SACA_ATE = 640
/** O balanço do arremesso, da mão armada atrás do quadril até soltar, e o braço seguindo depois (freando). */
const BALANCO_MS = 200
const SEGUE_MS = 110
/** A torre sai correndo logo depois de sacar. */
const CORRE_DEPOIS_DE_SACAR = 700
/** Ela arremessa logo depois de parar no lugar do arremesso (sem essa corrida, depois de sacar e armar) e sai correndo
 * logo depois de soltar. */
const SOLTA_DEPOIS_DE_PARAR = 100
const SOLTA_MINIMA = 1000
const CORRE_DEPOIS_DE_SOLTAR = 80
/** A mão esquerda vai da corrida pro armado este tanto antes do balanço. */
const ARMA_EM = 300
/** O golpe começa (o martelo direito armando) um pouco antes de a torre parar na peça, e nunca antes de o outro sair
 * da mão. */
const ARMA_ANTES_DE_CHEGAR = 200
const GOLPE_DEPOIS_DE_SOLTAR = 80
const DESCE = 150
/** A peça jogada, do golpe no peito até o chão; o martelo arremessado pousa logo depois. */
const QUEDA = 560
const POUSA_DEPOIS = 60
/** O zunido da descida, este tanto antes de o martelo pousar (nunca antes do alto do arco). */
const DESCIDA_SOA = 600
/** Depois de bater: o quique, o voo dele até a mão esquerda, os dois cruzando, a pose e a volta às costas. */
const QUICA_MS = 170
const VOLTA_MS = 470
const CRUZA_MS = 300
const POSE_MS = 1500
const GUARDA_MS = 600
const LARGA_MS = 240

// ---------------------------------------------------------------------------
// A física do voo
// ---------------------------------------------------------------------------
/** A gravidade no tamanho das peças (unidades do tabuleiro por s²): a peça tem a altura de uma pessoa (uns 0,8 pra
 * 1,75 m), então os 9,8 m/s² viram uns 4,5. */
const GRAVIDADE = 4.5
/** De onde ela arremessa: a esta distância da peça (no tamanho da torre; uma casa), ou de onde está, se já está mais
 * perto. */
const DISTANCIA_DO_ARREMESSO = 0.9
/** Quanto da velocidade sobra no quique. */
const QUIQUE = 0.3
/** As voltas que ele dá no ar (pra trás, no sentido do balanço): um martelo pesado jogado por baixo gira devagar. */
const VOLTAS_NO_AR = 1

// ---------------------------------------------------------------------------
// Os lugares (no espaço da torre)
// ---------------------------------------------------------------------------
const FRENTE = new THREE.Vector3(0, 0, 1)
const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
const OMBRO_DIREITO = new THREE.Vector3(-0.117, 0.543, 0)
const OMBRO_ESQUERDO = new THREE.Vector3(0.117, 0.543, 0)
/** Até onde a mão vai a partir do ombro (o braço mede ~0,195). */
const ALCANCE_DO_BRACO = 0.185
/** O levado na corrida: a mão do lado do quadril e o martelo em pé, a cabeça pra frente e pra fora. */
const CARREGA = {
  Right: { mao: new THREE.Vector3(-0.15, 0.44, 0.1), cabo: new THREE.Vector3(-0.12, 0.75, 0.62).normalize() },
  Left: { mao: new THREE.Vector3(0.15, 0.44, 0.1), cabo: new THREE.Vector3(0.12, 0.75, 0.62).normalize() },
}
/** O arremesso por baixo: a mão roda em volta do ombro esquerdo (no plano de frente pra trás), de trás e de baixo do
 * quadril até a frente, um pouco abaixo do ombro, onde solta: ali o arco do braço vai pra frente e pra cima. O martelo
 * gira com ela em volta do lado (`lugarGirado`), da cabeça pra baixo e pra trás até o cabo pra frente e pra cima. */
const RAIO_DO_BALANCO = 0.18
const ANGULO_ARMADO = -2
const ANGULO_SOLTO = -0.5
const ANGULO_DEPOIS = 0.3
const GIRO_ARMADO = 3.74
const GIRO_SOLTO = 0.5
/** A mão no balanço, `angulo` acima da frente (negativo, abaixo do ombro), `x` pro lado. */
const maoNoBalanco = (angulo: number, x: number) => new THREE.Vector3(x, OMBRO_ESQUERDO.y + RAIO_DO_BALANCO * Math.sin(angulo), RAIO_DO_BALANCO * Math.cos(angulo))
const MAO_SOLTA = maoNoBalanco(ANGULO_SOLTO, 0.11)
const MAO_DEPOIS = maoNoBalanco(ANGULO_DEPOIS, 0.1)
/** A esquerda em guarda, fechada, enquanto a direita bate. */
const MAO_EM_GUARDA = new THREE.Vector3(0.1, 0.52, 0.14)
/** Onde a esquerda pega o martelo que volta. */
const MAO_PEGA = new THREE.Vector3(0.12, 0.67, 0.17)
const GIRO_PEGA = 0.64
/** A pose: os dois cruzados na frente do peito, as cabeças em cima e as faces pra frente. */
const CRUZADO = {
  Right: { mao: new THREE.Vector3(-0.05, 0.6, 0.17), cabo: new THREE.Vector3(0.55, 0.8, 0.15).normalize() },
  Left: { mao: new THREE.Vector3(0.05, 0.6, 0.19), cabo: new THREE.Vector3(-0.55, 0.8, 0.15).normalize() },
}
/** Onde a mão pega o cabo nas costas (do pé dele) e o quanto o martelo sobe ao longo do cabo antes de sair do lugar. */
const PEGADA_NAS_COSTAS = 0.3
const PUXA_DAS_COSTAS = 0.22

// ---------------------------------------------------------------------------
// O golpe
// ---------------------------------------------------------------------------
interface Tronco {
  /** Em volta do eixo do corpo: positivo vira o peito pra esquerda (o ombro esquerdo vai pra trás). */
  giro: number
  /** Pra frente (positivo) ou pra trás. */
  inclina: number
}
/** O golpe no peito, no espaço da torre: por cima da cabeça, descendo na frente do peito, o braço esticado no fim (como
 * quem prega um prego na parede). O rumo em que a face bate, onde a mão fica em relação ao ponto acertado, o quanto o
 * martelo volta pra armar (em volta do eixo do golpe), os tempos e o tronco armado e na pancada. */
const GOLPE = {
  rumo: new THREE.Vector3(0, -0.7, 0.7).normalize(),
  daMao: new THREE.Vector3(-0.03, -0.09, -0.3),
  arco: 2.3,
  armar: 380,
  tranco: 150,
  armado: { giro: -0.15, inclina: -0.35 },
  batido: { giro: 0.05, inclina: 0.45 },
}
/** O tranco do martelo depois de bater: volta um pouco. */
const TRANCO = 0.22
/** A torre para com o peito da peça a esta distância do quadril dela, à frente (no tamanho do modelo). */
const PARADA = 0.457
/** A peça jogada pelo golpe: o quanto ela vai pra trás até o chão e o quanto sobe no caminho (no tamanho dela). */
const RECUO_DA_VITIMA = 0.28
const PULO_DA_VITIMA = 0.07

interface GeoDoGolpe {
  /** O martelo no instante da pancada. */
  impacto: LugarDaArma
  /** O golpe gira em volta deste ponto (entre o ombro e a mão) e deste eixo. */
  pivo: THREE.Vector3
  eixo: THREE.Vector3
  /** O ponto acertado e o rumo da face, no mundo. */
  alvo: THREE.Vector3
  rumo: THREE.Vector3
}

interface Golpe {
  inicio: number
  impacto: number
  fim: number
  /** De onde o martelo sai pra armar. */
  de: LugarDaArma | null
  geo: GeoDoGolpe | null
}

/** A parábola da cabeça do martelo arremessado, no mundo: de onde sai, a velocidade no chão e a de subida (por
 * segundo), a gravidade e o giro (por ms, em volta do lado da torre). */
interface Voo {
  de: THREE.Vector3
  noChao: THREE.Vector3
  subida: number
  gravidade: number
  giro: number
}

export interface QuedaDosMartelos {
  /** Onde o martelo bateu, no peito (no flanco, no cavalo). */
  ponto: THREE.Vector3
  /** O meio do corpo deitado, o rumo da cabeça, o comprimento e a metade da grossura (pra cratera e o afundar). */
  meio: THREE.Vector3
  rumo: THREE.Vector3
  comprimento: number
  meiaGrossura: number
  /** O cavalo cai de lado: quem afunda achata no eixo x dele (o que ficou de pé), não no z. */
  deLado: boolean
}

export interface AvisosDosMartelos {
  /** Os dois saem das costas. */
  aoSacar: () => void
  /** O esquerdo sai da mão, girando. */
  aoArremessar: (ponto: THREE.Vector3) => void
  /** Ele chega no alto do arco. */
  aoChegarNoAlto: (ponto: THREE.Vector3) => void
  /** O golpe da direita no peito, que derruba. */
  aoGolpear: (ponto: THREE.Vector3, rumo: THREE.Vector3) => void
  /** A peça bate no chão, de costas. */
  aoCair: (ponto: THREE.Vector3) => void
  /** O martelo arremessado vem descendo. */
  aoDescer: () => void
  /** Ele cai em cima do peito: a pancada que decide. */
  aoEsmagar: (queda: QuedaDosMartelos) => void
  /** A esquerda pega o martelo de volta. */
  aoPegar: () => void
  /** Os dois voltam pras costas. */
  aoGuardar: () => void
  /** Já nas costas, as mãos livres: pode seguir. */
  aoTerminar: () => void
}

/** Um trecho de corrida: de onde, até onde, quando sai (ms desde o começo), a velocidade e os tempos (s). */
interface Corrida {
  de: THREE.Vector3
  ate: THREE.Vector3
  sai: number
  distancia: number
  velocidade: number
  acelera: number
  total: number
}

interface Martelada {
  torre: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.Color
  continua: () => boolean
  avisos: AvisosDosMartelos
  inicio: number
  ossos: OssoSalvo[]
  ossosDaVitima: OssoSalvo[]
  costas: { Right?: ArmaDaTorreNasCostas; Left?: ArmaDaTorreNasCostas }
  /** Os martelos da mão (filhos da torre) e o arremessado (no mundo). */
  direito: THREE.Group
  esquerdo: THREE.Group
  voador: THREE.Group
  /** De onde a torre sai, de onde arremessa, onde para pra bater e o rumo (da torre pra vítima, no chão). */
  de: THREE.Vector3
  lancamento: THREE.Vector3
  ate: THREE.Vector3
  rumo: THREE.Vector3
  giroDaTorre: THREE.Quaternion
  /** As duas corridas: até o lugar do arremesso e de lá até a peça (cada uma pode ser nula), e quando ela chega. */
  corridas: Corrida[]
  chega: number
  /** O balanço do arremesso começa em `arma` e o martelo sai da mão em `solta`. */
  arma: number
  solta: number
  golpe: Golpe
  /** A peça no chão, o alto do arco, o zunido da descida, o martelo pousando e a pega na esquerda. */
  noChao: number
  noAlto: number
  desce: number
  pousa: number
  pega: number
  guarda: number
  fim: number
  voo: Voo
  /** Onde a cabeça do martelo pousa, em cima do peito da peça deitada (no mundo). */
  pouso: THREE.Vector3
  /** A vítima: de frente pra torre, no lugar dela; cai de costas (o cavalo, de lado). */
  cavalo: boolean
  base: { pos: THREE.Vector3; giro: THREE.Quaternion }
  meiaGrossura: number
  /** Os avisos que já saíram e o que já foi feito. */
  feito: Set<string>
  proximoPasso: number
  ultimoRastro: number
}
const marteladas = new Set<Martelada>()

// ---------------------------------------------------------------------------
// As contas
// ---------------------------------------------------------------------------
const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

/** O martelo pela mão: a pegada em `mao`, o cabo no rumo `cabo` e a face o mais perto possível de `frente`. */
function lugarPelaMao(mao: THREE.Vector3, cabo: THREE.Vector3, frente = FRENTE): LugarDaArma {
  const y = cabo.clone().normalize()
  const z = frente.clone().addScaledVector(y, -frente.dot(y)).normalize()
  const x = y.clone().cross(z)
  return { pos: mao.clone().addScaledVector(y, -PEGADA_DO_MARTELO), giro: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) }
}
/** O martelo girado em volta do lado da torre: `beta` 0 em pé, π/2 deitado com o cabo pra frente e a face pra baixo. */
const lugarGirado = (mao: THREE.Vector3, beta: number) => lugarPelaMao(mao, new THREE.Vector3(0, Math.cos(beta), Math.sin(beta)), new THREE.Vector3(0, -Math.sin(beta), Math.cos(beta)))
/** Onde a mão segura o martelo (`pegada` a partir do pé do cabo). */
const ondeSegura = (l: LugarDaArma, pegada = PEGADA_DO_MARTELO) => new THREE.Vector3(0, pegada, 0).applyQuaternion(l.giro).add(l.pos)
/** A cabeça do martelo (a ponta do cabo), no mesmo espaço do lugar. */
const cabecaDe = (l: LugarDaArma) => new THREE.Vector3(0, CABO_DO_MARTELO, 0).applyQuaternion(l.giro).add(l.pos)
const misturar = (a: LugarDaArma, b: LugarDaArma, t: number): LugarDaArma => ({ pos: a.pos.clone().lerp(b.pos, t), giro: a.giro.clone().slerp(b.giro, t) })

/** Das costas até `alvo`: primeiro sobe ao longo do cabo (sai do lugar), depois vai. */
function tirarDasCostas(costas: LugarDaArma, alvo: LugarDaArma, u: number): LugarDaArma {
  const l = misturar(costas, alvo, suave(u))
  l.pos.add(CIMA.clone().applyQuaternion(costas.giro).multiplyScalar(PUXA_DAS_COSTAS * Math.sin(Math.PI * Math.min(1, u * 1.3))))
  return l
}

/** O martelo no golpe, girado `phi` em volta do eixo dele (0 é a pancada; negativo, armado). */
function giradoNoGolpe(geo: GeoDoGolpe, phi: number): LugarDaArma {
  const q = new THREE.Quaternion().setFromAxisAngle(geo.eixo, phi)
  return { pos: geo.impacto.pos.clone().sub(geo.pivo).applyQuaternion(q).add(geo.pivo), giro: q.multiply(geo.impacto.giro) }
}

/** A distância da vítima onde a torre para (do meio de uma ao da outra): o peito ao alcance da mão. No cavalo, de
 * frente, o golpe é na testa, que fica mais perto. */
export function paradaDosMartelos(torre: THREE.Object3D, vitima: THREE.Object3D): number {
  return PARADA * torre.scale.x + (ehCavalo(vitima) ? 0.18 * vitima.scale.x : 0)
}

/** O ponto que o golpe acerta, no mundo, na vítima de pé: o peito (no cavalo, a testa). */
function alvoNoPeito(vitima: THREE.Object3D): THREE.Vector3 {
  vitima.updateWorldMatrix(true, true)
  const s = vitima.scale.x
  const frente = FRENTE.clone().transformDirection(vitima.matrixWorld)
  const noOsso = (nome: string) => ossoRPG(vitima, nome)?.getWorldPosition(new THREE.Vector3()) ?? vitima.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.5 * s, 0))
  if (ehCavalo(vitima)) return (cabecaDoCavalo(vitima) ?? noOsso('Pescoco')).addScaledVector(frente, 0.05 * s).addScaledVector(CIMA, 0.04 * s)
  return noOsso('Spine2').addScaledVector(frente, 0.075 * s).addScaledVector(CIMA, -0.03 * s)
}

/** Um ponto do mundo no espaço da torre já parada na frente da vítima. */
function naTorreParada(g: Martelada, ponto: THREE.Vector3): THREE.Vector3 {
  const m = new THREE.Matrix4().compose(g.ate, g.giroDaTorre, g.torre.scale)
  return ponto.clone().applyMatrix4(m.invert())
}

/** O martelo na pancada: a face no peito, a mão (dentro do alcance do braço) onde o golpe pede, e o cabo entre as duas.
 * O rumo da face é o do golpe, endireitado pra ficar em ângulo reto com o cabo. */
function montarGolpe(g: Martelada) {
  const alvo = alvoNoPeito(g.vitima)
  const t = naTorreParada(g, alvo)
  const mao = t.clone().add(GOLPE.daMao)
  const doOmbro = mao.clone().sub(OMBRO_DIREITO)
  if (doOmbro.length() > ALCANCE_DO_BRACO) mao.copy(OMBRO_DIREITO).addScaledVector(doOmbro.normalize(), ALCANCE_DO_BRACO)
  const d = GOLPE.rumo.clone()
  const r = new THREE.Vector3()
  for (let i = 0; i < 6; i++) {
    r.copy(t).addScaledVector(d, -FACE_DO_MARTELO).sub(mao).normalize()
    d.copy(GOLPE.rumo).addScaledVector(r, -GOLPE.rumo.dot(r)).normalize()
  }
  const pos = t.clone().addScaledVector(d, -FACE_DO_MARTELO).addScaledVector(r, -CABO_DO_MARTELO)
  const x = r.clone().cross(d).normalize()
  const giro = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, r, d))
  const segura = pos.clone().addScaledVector(r, PEGADA_DO_MARTELO)
  g.golpe.geo = { impacto: { pos, giro }, pivo: OMBRO_DIREITO.clone().lerp(segura, 0.3), eixo: x, alvo, rumo: d.clone().applyQuaternion(g.giroDaTorre) }
  g.golpe.de = lugarPelaMao(CARREGA.Right.mao, CARREGA.Right.cabo)
}

/** A vítima no chão (`theta` de 0, de pé, a π/2, deitada) e o quanto ela já foi jogada pra trás (de 0 a 1). */
function corpoDaVitima(g: Martelada, theta: number, recua: number): { pos: THREE.Vector3; giro: THREE.Quaternion } {
  const s = g.vitima.scale.x
  const pos = g.base.pos.clone().addScaledVector(g.rumo, RECUO_DA_VITIMA * s * recua)
  pos.y += g.meiaGrossura * Math.sin(theta)
  // de costas: o alto dela vai pra longe da torre e a frente pra cima. O cavalo, comprido, tomba de lado (o flanco
  // esquerdo dele fica pra cima)
  const tomba = g.cavalo ? new THREE.Quaternion().setFromAxisAngle(FRENTE, theta) : new THREE.Quaternion().setFromAxisAngle(LADO, -theta)
  return { pos, giro: g.base.giro.clone().multiply(tomba) }
}
/** Onde o martelo bate na peça deitada, no espaço dela: o meio do peito (o flanco, no cavalo). */
const PEITO_DEITADO = new THREE.Vector3(0, 0.5, 0.08)
const FLANCO_DEITADO = new THREE.Vector3(0.12, 0.45, -0.05)

/** O quanto a torre já correu (e a velocidade), `s` segundos depois de sair: acelera, corre e freia. */
function andadoNaCorrida(c: Corrida, s: number): { andado: number; v: number } {
  const { velocidade, acelera, total, distancia } = c
  if (total <= 0) return { andado: 0, v: 0 }
  s = THREE.MathUtils.clamp(s, 0, total)
  if (s < acelera) return { andado: (velocidade * s * s) / (2 * acelera), v: (velocidade * s) / acelera }
  if (s < total - acelera) return { andado: (velocidade * acelera) / 2 + velocidade * (s - acelera), v: velocidade }
  const falta = total - s
  return { andado: distancia - (velocidade * falta * falta) / (2 * acelera), v: (velocidade * falta) / acelera }
}
/** Um trecho de corrida, saindo em `sai` (ms desde o começo): acelera, corre e freia, no ritmo das corridas. */
function correrDe(g: Martelada, de: THREE.Vector3, ate: THREE.Vector3, sai: number): Corrida {
  const dados = g.torre.userData.dadosRPG as DadosRPG | undefined
  const distancia = de.distanceTo(ate)
  const velocidade = (dados?.velocidadeRun ?? 1.88) * g.torre.scale.x * RITMO_DAS_CORRIDAS
  const acelera = distancia > 1e-3 ? Math.min(0.35, (0.5 * distancia) / velocidade) : 0
  return { de, ate, sai, distancia, velocidade, acelera, total: distancia > 1e-3 ? distancia / velocidade + acelera : 0 }
}
const fimDa = (c: Corrida) => c.sai + c.total * 1000
/** A corrida em que a torre está (ou a última que terminou) no instante `t`. */
function corridaEm(g: Martelada, t: number): Corrida | undefined {
  let achou: Corrida | undefined
  for (const c of g.corridas) if (c.sai <= t) achou = c
  return achou
}
/** Onde a torre está no instante `t` (ms desde o começo). */
function torreEm(g: Martelada, t: number): THREE.Vector3 {
  const c = corridaEm(g, t)
  if (!c) return g.de.clone()
  return c.de.clone().lerp(c.ate, Math.min(1, andadoNaCorrida(c, (t - c.sai) / 1000).andado / c.distancia))
}

/** O tempo (s) que o martelo leva no ar subindo `subida` acima da mão e descendo `subida + desnivel` até o peito. */
const tempoNoAr = (subida: number, desnivel: number, gravidade: number) => Math.sqrt((2 * subida) / gravidade) + Math.sqrt((2 * Math.max(0, subida + desnivel)) / gravidade)

/** Quanto ele sobe pra ficar `duracao` segundos no ar, na gravidade de sempre (o tempo cresce com a subida). */
function subidaPeloTempo(duracao: number, desnivel: number): number {
  let baixo = Math.max(0, -desnivel)
  let alto = 40
  for (let i = 0; i < 50; i++) {
    const meio = (baixo + alto) / 2
    if (tempoNoAr(meio, desnivel, GRAVIDADE) < duracao) baixo = meio
    else alto = meio
  }
  return (baixo + alto) / 2
}

/** A cabeça do martelo arremessado no instante `t` (ms desde o começo), e a velocidade dela (por segundo). */
function noVoo(g: Martelada, t: number): THREE.Vector3 {
  const s = (t - g.solta) / 1000
  const { de, noChao, subida, gravidade } = g.voo
  return de.clone().addScaledVector(noChao, s).add(new THREE.Vector3(0, subida * s - 0.5 * gravidade * s * s, 0))
}
const velocidadeNoVoo = (g: Martelada, t: number) => g.voo.noChao.clone().setY(g.voo.subida - (g.voo.gravidade * (t - g.solta)) / 1000)

/** Quando cada coisa acontece. A torre corre com os dois martelos até o lugar do arremesso (a uma casa da peça), para e
 * arremessa o esquerdo, e corre o resto até a peça, batendo com o direito quando chega. O martelo pousa no peito logo
 * depois de a peça cair: o tempo dele no ar sai daí, e o arco é o que cabe nesse tempo, na gravidade de verdade.
 * Arremessar parada deixa a física em ordem (correndo, o martelo teria de sair mais devagar que a torre, que o
 * passaria), e de longe da peça (parada no alcance do golpe, a cabeça do martelo saía da mão já encostando nela). */
function agendar(g: Martelada) {
  const st = g.torre.scale.x
  // onde a cabeça do martelo pousa: em cima do peito da peça já deitada (a uma face acima)
  const deitada = corpoDaVitima(g, Math.PI / 2, 1)
  const s = g.vitima.scale.x
  g.pouso = (g.cavalo ? FLANCO_DEITADO : PEITO_DEITADO).clone().multiplyScalar(s).applyQuaternion(deitada.giro).add(deitada.pos).addScaledVector(CIMA, FACE_DO_MARTELO * st)
  const ateOLancamento = correrDe(g, g.de, g.lancamento, CORRE_DEPOIS_DE_SACAR)
  g.solta = Math.max(SOLTA_MINIMA, ateOLancamento.total > 0 ? fimDa(ateOLancamento) + SOLTA_DEPOIS_DE_PARAR : 0)
  g.arma = g.solta - BALANCO_MS
  const ateAPeca = correrDe(g, g.lancamento, g.ate, g.solta + CORRE_DEPOIS_DE_SOLTAR)
  g.corridas = [ateOLancamento, ateAPeca].filter((c) => c.total > 0)
  g.chega = fimDa(ateAPeca)
  const inicio = Math.max(g.solta + GOLPE_DEPOIS_DE_SOLTAR, g.chega - ARMA_ANTES_DE_CHEGAR)
  const impacto = inicio + GOLPE.armar + DESCE
  g.golpe = { inicio, impacto, fim: impacto + GOLPE.tranco, de: null, geo: null }
  g.noChao = impacto + QUEDA
  g.pousa = g.noChao + POUSA_DEPOIS
  // a parábola, de onde a cabeça sai da mão (a torre parada no lançamento) até o peito, no tempo que tem
  const duracao = (g.pousa - g.solta) / 1000
  const de = cabecaDe(lugarGirado(MAO_SOLTA, GIRO_SOLTO)).applyMatrix4(new THREE.Matrix4().compose(g.lancamento, g.giroDaTorre, g.torre.scale))
  const subida = subidaPeloTempo(duracao, de.y - g.pouso.y)
  // o giro, sempre o mesmo e pra trás (o sentido do balanço): uma volta e o que falta pra terminar deitado, a face pra
  // baixo e o pé do cabo do lado da torre. A mão sai do balanço já nessa rapidez (`noArremesso`)
  const falta = Math.PI / 2 - GIRO_SOLTO
  const gravidade = GRAVIDADE
  g.voo = {
    de,
    noChao: g.pouso.clone().sub(de).setY(0).divideScalar(duracao),
    subida: Math.sqrt(2 * gravidade * subida),
    gravidade,
    giro: (VOLTAS_NO_AR * Math.PI * 2 - falta) / (duracao * 1000),
  }
  g.noAlto = g.solta + (g.voo.subida / gravidade) * 1000
  g.desce = Math.max(g.noAlto, g.pousa - DESCIDA_SOA)
  g.pega = g.pousa + QUICA_MS + VOLTA_MS
  g.guarda = g.pega + CRUZA_MS + POSE_MS
  g.fim = g.guarda + GUARDA_MS + LARGA_MS
}

// ---------------------------------------------------------------------------
// A torre
// ---------------------------------------------------------------------------
/** Um martelo num instante: onde ele está na mão (null: nas costas, ou no ar), onde a mão vai, com que peso, e a mão. */
interface QuadroDaMao {
  lugar: LugarDaArma | null
  mao: THREE.Vector3
  peso: number
  pose: PoseDaMao
}
const segurando = (lugar: LugarDaArma): QuadroDaMao => ({ lugar, mao: ondeSegura(lugar), peso: 1, pose: 'segura' })

/** Os dois primeiros e os dois últimos momentos são iguais nas duas mãos: pegar o cabo nas costas e sacar até `alvo`; e
 * guardar, de `cruzado` de volta às costas, e largar. Null fora deles. */
function nasCostas(g: Martelada, t: number, costas: LugarDaArma, alvo: LugarDaArma, cruzado: LugarDaArma): QuadroDaMao | null {
  if (t < PEGA_ATE) return { lugar: null, mao: ondeSegura(costas, PEGADA_NAS_COSTAS), peso: sobe(t, 0, PEGA_ATE), pose: t > PEGA_ATE * 0.75 ? 'segura' : 'aberta' }
  if (t < SACA_ATE) {
    const u = fracao(t, PEGA_ATE, SACA_ATE)
    const lugar = tirarDasCostas(costas, alvo, u)
    return { lugar, mao: ondeSegura(lugar, THREE.MathUtils.lerp(PEGADA_NAS_COSTAS, PEGADA_DO_MARTELO, suave(u))), peso: 1, pose: 'segura' }
  }
  if (t < g.guarda) return null
  const u = fracao(t, g.guarda, g.guarda + GUARDA_MS)
  if (u < 1) {
    const lugar = tirarDasCostas(costas, cruzado, 1 - u)
    return { lugar, mao: ondeSegura(lugar, THREE.MathUtils.lerp(PEGADA_NAS_COSTAS, PEGADA_DO_MARTELO, suave(1 - u))), peso: 1, pose: 'segura' }
  }
  return { lugar: null, mao: ondeSegura(costas, PEGADA_NAS_COSTAS), peso: 1 - sobe(t, g.guarda + GUARDA_MS, g.fim), pose: 'aberta' }
}

/** O martelo no golpe: arma (do lugar de antes até o armado), desce acelerando até a pancada e dá o tranco. */
function lugarNoGolpe(golpe: Golpe, t: number): LugarDaArma {
  const geo = golpe.geo as GeoDoGolpe
  const desce = golpe.impacto - DESCE
  if (t < desce) return misturar(golpe.de as LugarDaArma, giradoNoGolpe(geo, -GOLPE.arco), sobe(t, golpe.inicio, desce))
  if (t < golpe.impacto) {
    const u = fracao(t, desce, golpe.impacto)
    return giradoNoGolpe(geo, -GOLPE.arco * (1 - u * u))
  }
  return giradoNoGolpe(geo, -TRANCO * Math.sin((Math.PI / 2) * fracao(t, golpe.impacto, golpe.fim)))
}

/** A mão direita: saca, leva o martelo na corrida, bate, baixa, cruza com o outro na pose e guarda. */
function quadroDoDireito(g: Martelada, t: number): QuadroDaMao {
  const carrega = lugarPelaMao(CARREGA.Right.mao, CARREGA.Right.cabo)
  const cruzado = lugarPelaMao(CRUZADO.Right.mao, CRUZADO.Right.cabo)
  const pontas = nasCostas(g, t, lugarNasCostas(g.torre, g.costas.Right), carrega, cruzado)
  if (pontas) return pontas
  const { golpe } = g
  if (t < golpe.inicio || !golpe.geo) return segurando(carrega)
  if (t < golpe.fim) return segurando(lugarNoGolpe(golpe, t))
  const batido = giradoNoGolpe(golpe.geo, -TRANCO)
  // fica um instante no fim do golpe e baixa; com a esquerda pegando o outro, os dois cruzam
  const baixo = misturar(batido, carrega, sobe(t, golpe.fim + 250, golpe.fim + 600))
  return segurando(misturar(baixo, cruzado, sobe(t, g.pega, g.pega + CRUZA_MS)))
}

/** O arremesso por baixo: a mão roda em volta do ombro acelerando até soltar (lá ela é a mais rápida, uns 15 rad/s), e o
 * martelo vira com ela, da cabeça pra baixo e pra trás até o cabo pra frente e pra cima. O giro dele vem rápido no
 * meio (o pulso) e sai da mão já na rapidez do voo: assim a cabeça sai na velocidade da parábola, pra frente e pra cima,
 * sem tranco na hora de soltar. */
function noArremesso(g: Martelada, u: number): LugarDaArma {
  const e = u * u
  const mao = maoNoBalanco(THREE.MathUtils.lerp(ANGULO_ARMADO, ANGULO_SOLTO, e), THREE.MathUtils.lerp(0.15, MAO_SOLTA.x, e))
  // de 0 a 1, parado no começo e no fim com a inclinação `k`, a do giro do voo
  const k = (g.voo.giro * BALANCO_MS) / (GIRO_ARMADO - GIRO_SOLTO)
  const h = u * u * (3 - 2 * u) + k * u * u * (u - 1)
  return lugarGirado(mao, THREE.MathUtils.lerp(GIRO_ARMADO, GIRO_SOLTO, h))
}

/** A mão esquerda: saca, leva o martelo (correndo) ou já o arma (parada), arremessa, fica em guarda enquanto a direita
 * bate, pega o martelo que volta, cruza e guarda. */
function quadroDoEsquerdo(g: Martelada, t: number): QuadroDaMao {
  const armado = lugarGirado(maoNoBalanco(ANGULO_ARMADO, 0.15), GIRO_ARMADO)
  const carrega = lugarPelaMao(CARREGA.Left.mao, CARREGA.Left.cabo)
  // de perto não dá tempo de levar: sai das costas já armando
  const levaAntes = g.arma - ARMA_EM > SACA_ATE + 100
  const pegou = lugarGirado(MAO_PEGA, GIRO_PEGA)
  const cruzado = lugarPelaMao(CRUZADO.Left.mao, CRUZADO.Left.cabo)
  const pontas = nasCostas(g, t, lugarNasCostas(g.torre, g.costas.Left), levaAntes ? carrega : armado, cruzado)
  if (pontas) return pontas
  if (t < g.arma) return segurando(levaAntes ? misturar(carrega, armado, sobe(t, g.arma - ARMA_EM, g.arma)) : armado)
  if (t < g.solta) return segurando(noArremesso(g, fracao(t, g.arma, g.solta)))
  if (t >= g.pega) return segurando(misturar(pegou, cruzado, sobe(t, g.pega, g.pega + CRUZA_MS)))
  // solto: a mão segue o arco pra cima, freando (sai na rapidez em que soltou), e volta pro clipe; na luta, em guarda,
  // fechada; e vai à frente pegar o que volta
  const v = fracao(t, g.solta, g.solta + SEGUE_MS)
  const freia = 1 - (1 - v) * (1 - v)
  const segue = maoNoBalanco(THREE.MathUtils.lerp(ANGULO_SOLTO, ANGULO_DEPOIS, freia), THREE.MathUtils.lerp(MAO_SOLTA.x, MAO_DEPOIS.x, freia))
  let peso = 1 - sobe(t, g.solta + 200, g.solta + 600)
  const emGuarda = sobe(t, g.golpe.inicio - 200, g.golpe.inicio + 100)
  const mao = segue.lerp(MAO_EM_GUARDA, emGuarda)
  peso = Math.max(peso, 0.55 * emGuarda)
  const vaiPegar = sobe(t, g.pega - 450, g.pega - 120)
  mao.lerp(MAO_PEGA, vaiPegar)
  peso += (1 - peso) * vaiPegar
  const pose: PoseDaMao = vaiPegar > 0 || t < g.solta + 400 ? 'aberta' : emGuarda > 0.3 ? 'punho' : 'corrida'
  return { lugar: null, mao, peso, pose }
}

/** O tronco, numa corrente de poses (cada uma entra misturando com a anterior): corre inclinado, freia, arma o
 * arremesso torcido pra trás, solta torcendo pra frente, endireita olhando o martelo subir, arma e bate, e na pose fica
 * de peito aberto. */
function troncoEm(g: Martelada, t: number): Tronco {
  const agora = { giro: 0, inclina: 0 }
  const ir = (alvo: Tronco, peso: number) => {
    agora.giro += (alvo.giro - agora.giro) * peso
    agora.inclina += (alvo.inclina - agora.inclina) * peso
  }
  const correndo = { giro: 0, inclina: 0.06 }
  const [primeira, segunda] = [g.corridas.find((c) => c.sai < g.solta), g.corridas.find((c) => c.sai > g.solta)]
  if (primeira) {
    ir(correndo, sobe(t, primeira.sai, primeira.sai + 300))
    ir({ giro: 0, inclina: -0.04 }, sobe(t, fimDa(primeira) - 300, fimDa(primeira)))
  }
  ir({ giro: 0.35, inclina: 0.12 }, sobe(t, Math.max(PEGA_ATE, g.arma - ARMA_EM), g.arma))
  ir({ giro: -0.3, inclina: -0.15 }, sobe(t, g.arma, g.solta))
  ir({ giro: 0, inclina: -0.05 }, sobe(t, g.solta + 100, g.solta + 300))
  if (segunda) ir(correndo, sobe(t, segunda.sai + 150, segunda.sai + 350))
  const { golpe } = g
  ir(GOLPE.armado, sobe(t, golpe.inicio, golpe.impacto - DESCE))
  ir(GOLPE.batido, sobe(t, golpe.impacto - DESCE, golpe.impacto))
  ir({ giro: 0, inclina: 0.1 }, sobe(t, golpe.fim, golpe.fim + 400))
  ir({ giro: 0.2, inclina: -0.1 }, sobe(t, g.pega - 400, g.pega))
  ir({ giro: 0, inclina: -0.08 }, sobe(t, g.pega, g.pega + CRUZA_MS))
  ir({ giro: 0, inclina: 0 }, sobe(t, g.guarda, g.guarda + GUARDA_MS))
  return agora
}

/** Inclina e torce o tronco (metade em cada osso da coluna) e ergue a cabeça (`olha`, pra cima). */
function posarTronco(torre: THREE.Object3D, tronco: Tronco, olha: number) {
  const cima = CIMA.clone().transformDirection(torre.matrixWorld)
  const lado = LADO.clone().transformDirection(torre.matrixWorld)
  const giro = new THREE.Quaternion().setFromAxisAngle(cima, tronco.giro / 2).multiply(new THREE.Quaternion().setFromAxisAngle(lado, tronco.inclina / 2))
  for (const nome of ['Spine', 'Spine1']) {
    const osso = ossoRPG(torre, nome)
    if (osso) girarOssoNoMundo(osso, giro)
  }
  const pescoco = ossoRPG(torre, 'Neck')
  if (pescoco && Math.abs(olha) > 1e-3) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(lado, -olha))
}

/** O quanto a torre olha pra cima: o martelo subindo e, depois, descendo. */
const olharPraCima = (g: Martelada, t: number) => 0.35 * Math.sin(Math.PI * fracao(t, g.solta, g.solta + 700)) + 0.25 * Math.sin(Math.PI * fracao(t, g.desce - 200, g.pousa + 200))

/** As corridas (até o lugar do arremesso e até a peça), no relógio do jogo: acelera, corre e freia (como
 * `deslocarRPG`), com o clipe da corrida no ritmo da velocidade e o som de cada passo. */
function correr(g: Martelada, t: number) {
  const { torre } = g
  const corrida = corridaEm(g, t)
  if (!corrida) return
  const qual = g.corridas.indexOf(corrida)
  const acoes = torre.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  const clipe = acoes?.Run ?? acoes?.Walk
  if (!g.feito.has(`correu${qual}`)) {
    g.feito.add(`correu${qual}`)
    g.proximoPasso = corrida.velocidade * ritmoDosPassos('r', true) * 0.3
    if (acoes && clipe) {
      desligarClipesRPG(acoes, clipe, 0.2)
      // a segunda corrida sai logo depois de a primeira parar, com o clipe ainda sumindo: ele volta inteiro
      if (clipe.isRunning()) clipe.stopFading().setEffectiveWeight(1)
      else clipe.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.2).play()
    }
  }
  const s = Math.min(corrida.total, (t - corrida.sai) / 1000)
  const { andado, v } = andadoNaCorrida(corrida, s)
  torre.position.copy(torreEm(g, t))
  while (andado >= g.proximoPasso) {
    tocarUmPasso('r', true)
    g.proximoPasso += corrida.velocidade * ritmoDosPassos('r', true)
  }
  if (s < corrida.total) {
    clipe?.setEffectiveTimeScale(Math.max(0.35, v / corrida.velocidade) * RITMO_DAS_CORRIDAS)
    return
  }
  if (!g.feito.has(`parou${qual}`)) {
    g.feito.add(`parou${qual}`)
    torre.position.copy(corrida.ate)
    const parado = acoes?.Parado
    if (acoes && parado) {
      desligarClipesRPG(acoes, parado, 0.25)
      parado.reset().fadeIn(0.25).play()
    }
    for (const acao of Object.values(acoes ?? {})) acao.setEffectiveTimeScale(1)
  }
}

/** Põe o martelo da mão no lugar (ou o esconde). */
function mostrar(martelo: THREE.Group, lugar: LugarDaArma | null) {
  martelo.visible = Boolean(lugar)
  if (!lugar) return
  martelo.position.copy(lugar.pos)
  martelo.quaternion.copy(lugar.giro)
}

function posarTorre(g: Martelada, t: number) {
  const { torre } = g
  correr(g, t)
  torre.updateWorldMatrix(true, true)
  // os lugares nas costas saem do peito deste quadro, antes de o tronco inclinar
  const direito = quadroDoDireito(g, t)
  const esquerdo = quadroDoEsquerdo(g, t)
  posarTronco(torre, troncoEm(g, t), olharPraCima(g, t))
  mostrar(g.direito, direito.lugar)
  mostrar(g.esquerdo, esquerdo.lugar)
  // os das costas somem enquanto os martelos estão fora delas (na mão ou no ar)
  const foraDasCostas = t >= PEGA_ATE && t < g.guarda + GUARDA_MS
  for (const lado of ['Right', 'Left'] as const) for (const malha of g.costas[lado]?.malhas ?? []) malha.visible = !foraDasCostas
  for (const [lado, quadro] of [['Right', direito], ['Left', esquerdo]] as const) {
    if (quadro.peso > 0.001) levarBracoAte(torre, lado, torre.localToWorld(quadro.mao.clone()), quadro.peso)
    if (quadro.peso > 0.05 || quadro.pose === 'corrida') pedirMao(torre, lado, quadro.pose)
  }
}

// ---------------------------------------------------------------------------
// A vítima
// ---------------------------------------------------------------------------
function girar(peca: THREE.Object3D, nome: string, eixo: THREE.Vector3, angulo: number) {
  const osso = ossoRPG(peca, nome)
  if (osso && Math.abs(angulo) > 1e-4) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
}

/** Com medo da torre chegando, as palmas na frente. O golpe no peito a joga pra trás, de costas, os braços e as pernas
 * soltos, e ela cai de peito pra cima; deitada, o martelo arremessado faz a cabeça, os braços e as pernas subirem de uma
 * vez, e ela fica estirada. Do golpe até o martelo pousar, o lugar e o giro dela são daqui; depois, de quem a afunda. */
function posarVitima(g: Martelada, t: number, agora: number) {
  const { vitima, golpe } = g
  if (t < golpe.impacto) {
    if (t > g.chega - 600) pedirMao(vitima, 'ambas', 'espalmada')
    return
  }
  if (t < g.pousa) {
    const queda = fracao(t, golpe.impacto, g.noChao)
    // o tombo acelera; o corpo vai pra trás perdendo velocidade e sobe um pouco no caminho
    const theta = (Math.PI / 2) * (0.35 * queda + 0.65 * queda * queda)
    const corpo = corpoDaVitima(g, theta, 1 - (1 - queda) * (1 - queda))
    corpo.pos.y += PULO_DA_VITIMA * vitima.scale.x * Math.sin(Math.PI * queda)
    vitima.position.copy(corpo.pos)
    vitima.quaternion.copy(corpo.giro)
    vitima.updateWorldMatrix(true, true)
    corpoLargado(vitima, { pratras: -0.8 * Math.sin(Math.PI * queda), abertura: 0.55 * queda, arco: 0 }, agora)
    return
  }
  // o martelo no peito: dobra no meio, de uma vez, e volta a se estirar
  const dt = t - g.pousa
  const j = dt < 60 ? Math.sin(((Math.PI / 2) * dt) / 60) : Math.exp(-(dt - 60) / 260)
  vitima.updateWorldMatrix(true, true)
  corpoLargado(vitima, { pratras: -0.15 - 1.2 * j, abertura: 0.55 - 0.25 * j, arco: 0 }, agora)
  if (!g.cavalo) {
    const lado = LADO.clone().transformDirection(vitima.matrixWorld)
    for (const nome of ['Spine', 'Spine1', 'Spine2']) girar(vitima, nome, lado, 0.25 * j)
    girar(vitima, 'Neck', lado, 0.45 * j)
  }
  pedirMao(vitima, 'ambas', j > 0.3 ? 'aberta' : 'mole')
}

/** A queda pra cratera: o meio do corpo deitado, o rumo da cabeça, o comprimento e a grossura. */
function quedaDaVitima(g: Martelada): QuedaDosMartelos {
  const deitada = corpoDaVitima(g, Math.PI / 2, 1)
  const s = g.vitima.scale.x
  const meio = new THREE.Vector3(0, (g.cavalo ? 0.42 : 0.36) * s, 0).applyQuaternion(deitada.giro).add(deitada.pos)
  return {
    ponto: g.pouso.clone().addScaledVector(CIMA, -FACE_DO_MARTELO * g.torre.scale.x),
    meio,
    rumo: g.cavalo ? g.rumo.clone().negate() : g.rumo.clone(),
    comprimento: (g.cavalo ? 0.8 : 0.76) * s,
    meiaGrossura: g.meiaGrossura,
    deLado: g.cavalo,
  }
}

// ---------------------------------------------------------------------------
// O martelo arremessado
// ---------------------------------------------------------------------------
const giroNoMundo = (g: Martelada, beta: number) => g.giroDaTorre.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LADO, beta))
/** O giro dele em volta do lado da torre, desde que saiu da mão: sempre na mesma rapidez. */
const giroNoVoo = (g: Martelada, t: number) => GIRO_SOLTO - g.voo.giro * (Math.min(t, g.pousa) - g.solta)

/** A parábola até o peito, girando, com o rastro de luz na descida; o quique, perdendo velocidade; e a volta voando pra
 * mão esquerda. */
function posarVoador(g: Martelada, t: number, agora: number) {
  const { voador, torre } = g
  voador.visible = t >= g.solta && t < g.pega
  if (!voador.visible) return
  const st = torre.scale.x
  const cabeca = new THREE.Vector3()
  let giro: THREE.Quaternion
  if (t < g.pousa) {
    cabeca.copy(noVoo(g, t))
    if (t > g.noAlto && agora - g.ultimoRastro > 40) {
      g.ultimoRastro = agora
      rastroDeBrilho(g.cena, cabeca, g.cor, 0.22 * st, 200)
    }
    giro = giroNoMundo(g, giroNoVoo(g, t))
  } else {
    // o quique: o que sobra da velocidade, pra cima e pra frente, na mesma gravidade, e o giro mais lento
    const deitado = giroNoVoo(g, g.pousa)
    const chegou = velocidadeNoVoo(g, g.pousa)
    const quique = (s: number) => {
      const p = g.pouso.clone().addScaledVector(chegou.clone().setY(0), QUIQUE * s)
      p.y += Math.max(0, -chegou.y * QUIQUE * s - 0.5 * g.voo.gravidade * s * s)
      return p
    }
    if (t < g.pousa + QUICA_MS) {
      cabeca.copy(quique((t - g.pousa) / 1000))
      giro = giroNoMundo(g, deitado - 0.9 * fracao(t, g.pousa, g.pousa + QUICA_MS))
    } else {
      const u = fracao(t, g.pousa + QUICA_MS, g.pega)
      const pegou = lugarGirado(MAO_PEGA, GIRO_PEGA)
      const naMao = torre.localToWorld(cabecaDe(pegou))
      cabeca.copy(quique(QUICA_MS / 1000)).lerp(naMao, suave(u)).addScaledVector(CIMA, 0.15 * st * Math.sin(Math.PI * u))
      giro = giroNoMundo(g, deitado - 0.9 - 1.4 * u).slerp(torre.getWorldQuaternion(new THREE.Quaternion()).multiply(pegou.giro), sobe(u, 0.35, 1))
    }
  }
  voador.quaternion.copy(giro)
  voador.scale.setScalar(st)
  voador.position.copy(cabeca).sub(new THREE.Vector3(0, CABO_DO_MARTELO * st, 0).applyQuaternion(giro))
}

// ---------------------------------------------------------------------------
// O golpe inteiro
// ---------------------------------------------------------------------------
const OSSOS_DA_TORRE = ['Spine', 'Spine1', 'Neck', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm']
const OSSOS_DA_VITIMA = [...OSSOS_DO_CORPO_LARGADO, 'Head']

/** A torre pode usar os Martelos do Juízo: os dois vestidos, nas costas. */
export function temOsMartelos(torre: THREE.Object3D): boolean {
  return Boolean(torre.userData.armaDaTorreNasCostas && torre.userData.marteloEsquerdoNasCostas && torre.userData.acoesRPG)
}

/** Começa os Martelos do Juízo, com a torre já virada pra vítima (e a vítima pra ela). `cor` é a do brilho da facção (o
 * rastro do martelo caindo). Devolve false (e não faz nada) se ela não tem os martelos. */
export function usarOsMartelos(torre: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDosMartelos): boolean {
  if (!temOsMartelos(torre)) return false
  const daPeca = torre.userData.cor === 'b' ? 'b' : 'w'
  const [direito, esquerdo, voador] = [0, 1, 2].map(() => {
    const martelo = criarMarreta(daPeca, 'martelos')
    martelo.visible = false
    return martelo
  })
  torre.add(direito, esquerdo)
  cena.add(voador)
  const de = torre.position.clone()
  const rumo = new THREE.Vector3(vitima.position.x - de.x, 0, vitima.position.z - de.z)
  const distancia = rumo.length()
  if (distancia > 1e-4) rumo.divideScalar(distancia)
  else rumo.set(0, 0, 1)
  const giroDaTorre = new THREE.Quaternion().setFromAxisAngle(CIMA, Math.atan2(rumo.x, rumo.z))
  torre.quaternion.copy(giroDaTorre)
  const parada = paradaDosMartelos(torre, vitima)
  const ate = distancia > parada ? vitima.position.clone().addScaledVector(rumo, -parada).setY(de.y) : de.clone()
  const arremesso = Math.max(parada, DISTANCIA_DO_ARREMESSO * torre.scale.x)
  const lancamento = distancia > arremesso ? vitima.position.clone().addScaledVector(rumo, -arremesso).setY(de.y) : de.clone()
  const cavalo = ehCavalo(vitima)
  const g: Martelada = {
    torre,
    vitima,
    cena,
    cor: new THREE.Color(cor),
    continua,
    avisos,
    inicio: agoraDoJogo(),
    ossos: [],
    ossosDaVitima: [],
    costas: { Right: torre.userData.armaDaTorreNasCostas as ArmaDaTorreNasCostas, Left: torre.userData.marteloEsquerdoNasCostas as ArmaDaTorreNasCostas },
    direito,
    esquerdo,
    voador,
    de,
    lancamento,
    ate,
    rumo,
    giroDaTorre,
    corridas: [],
    chega: 0,
    arma: 0,
    solta: 0,
    golpe: { inicio: 0, impacto: 0, fim: 0, de: null, geo: null },
    noChao: 0,
    noAlto: 0,
    desce: 0,
    pousa: 0,
    pega: 0,
    guarda: 0,
    fim: 0,
    voo: { de: new THREE.Vector3(), noChao: new THREE.Vector3(), subida: 0, gravidade: GRAVIDADE, giro: 0 },
    pouso: new THREE.Vector3(),
    cavalo,
    base: { pos: vitima.position.clone(), giro: new THREE.Quaternion().setFromAxisAngle(CIMA, Math.atan2(-rumo.x, -rumo.z)) },
    meiaGrossura: (cavalo ? 0.12 : 0.08) * vitima.scale.x,
    feito: new Set(),
    proximoPasso: 0,
    ultimoRastro: 0,
  }
  agendar(g)
  torre.userData.poseDeHabilidade = true
  marteladas.add(g)
  return true
}

/** Os martelos voltam pras costas (os das costas aparecem), os soltos saem e o corpo volta pro clipe. */
function encerrar(g: Martelada) {
  marteladas.delete(g)
  restaurarOssos(g.ossos)
  restaurarOssos(g.ossosDaVitima)
  g.direito.removeFromParent()
  g.esquerdo.removeFromParent()
  g.voador.removeFromParent()
  for (const lado of ['Right', 'Left'] as const) for (const malha of g.costas[lado]?.malhas ?? []) malha.visible = true
  delete g.torre.userData.poseDeHabilidade
  for (const acao of Object.values((g.torre.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined) ?? {})) acao.setEffectiveTimeScale(1)
}

/** Antes dos clipes, a cada quadro: tira as poses. */
export function desfazerPosesDosMartelos() {
  for (const g of marteladas) {
    restaurarOssos(g.ossos)
    restaurarOssos(g.ossosDaVitima)
  }
}

/** Roda `fn` uma vez, quando `t` passa de `quando`. */
function uma(g: Martelada, nome: string, t: number, quando: number, fn: () => void) {
  if (t < quando || g.feito.has(nome)) return
  g.feito.add(nome)
  fn()
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarMartelos(agora: number) {
  for (const g of [...marteladas]) {
    if (!g.continua() || !g.torre.parent) {
      encerrar(g)
      continue
    }
    const t = agora - g.inicio
    const comVitima = Boolean(g.vitima.parent)
    g.ossos = salvarOssos(g.torre, OSSOS_DA_TORRE)
    g.ossosDaVitima = comVitima ? salvarOssos(g.vitima, OSSOS_DA_VITIMA) : []
    // o golpe é medido na vítima de pé, quando ele começa (antes de ela sair do lugar)
    if (comVitima && t >= g.golpe.inicio && !g.golpe.geo) montarGolpe(g)
    if (comVitima) posarVitima(g, t, agora)
    posarTorre(g, t)
    uma(g, 'solta', t, g.solta, () => g.avisos.aoArremessar(g.voo.de.clone()))
    posarVoador(g, t, agora)
    uma(g, 'saca', t, PEGA_ATE, () => g.avisos.aoSacar())
    uma(g, 'alto', t, g.noAlto, () => g.avisos.aoChegarNoAlto(noVoo(g, g.noAlto)))
    const geo = g.golpe.geo
    if (geo) {
      uma(g, 'golpe', t, g.golpe.impacto, () => {
        // derrubada, ela não se mexe mais por conta própria: só a pose daqui (e o afundar)
        imobilizar(g.vitima)
        g.avisos.aoGolpear(geo.alvo.clone(), geo.rumo.clone())
      })
    }
    uma(g, 'chao', t, g.noChao, () => g.avisos.aoCair(quedaDaVitima(g).meio))
    uma(g, 'desce', t, g.desce, () => {
      linhasDeVelocidade(g.cena, noVoo(g, g.desce), velocidadeNoVoo(g, g.desce), 0.3 * g.torre.scale.x, g.cor, 3)
      g.avisos.aoDescer()
    })
    uma(g, 'esmaga', t, g.pousa, () => g.avisos.aoEsmagar(quedaDaVitima(g)))
    uma(g, 'pega', t, g.pega, () => g.avisos.aoPegar())
    uma(g, 'guarda', t, g.guarda, () => g.avisos.aoGuardar())
    if (t >= g.fim) {
      encerrar(g)
      g.avisos.aoTerminar()
    }
  }
}
