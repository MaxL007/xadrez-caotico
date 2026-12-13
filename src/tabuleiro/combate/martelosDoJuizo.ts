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
//
//  1. As duas mãos vão às costas e sacam os martelos. O esquerdo vai pra trás do quadril, armando, e é arremessado por
//     baixo, girando pra cima, rumo à peça a ser capturada; o direito fica na mão.
//  2. A torre corre até a peça (no ritmo das corridas, RITMO_DAS_CORRIDAS) e bate com o direito: no ombro (a peça fica
//     tonta) e no peito (a peça cai de costas).
//  3. O martelo do alto cai em cima do peito da peça deitada logo depois: com o impacto, a cabeça, os braços e as pernas
//     dela sobem. O chão cede (a cratera e o afundar ficam com quem chama, no `aoEsmagar`).
//  4. O martelo quica e volta voando pra mão esquerda da torre, que assume a pose com os dois cruzados enquanto a peça
//     some no chão, e os guarda nas costas.
//
// Na captura de perto, a corrida é curta e o martelo do alto não teria tempo de subir e cair: entra um terceiro golpe,
// com as costas da mão, no ombro oposto ao primeiro, antes do peito (pedido do usuário).
//
// Como a Ceifadora, a pose vai por cima do clipe (desfeita antes dele e refeita depois), no relógio do jogo: no
// congelamento de cada pancada, tudo para junto. Os martelos da mão são outros, soltos (os das costas somem enquanto
// eles estão fora); o arremessado voa no mundo. Tudo no espaço da torre (o modelo, frente em +Z e o lado direito da
// peça em -X), menos o voo.

// ---------------------------------------------------------------------------
// O tempo (ms desde o começo; os golpes, a queda e o voo saem da distância da corrida, em `agendar`)
// ---------------------------------------------------------------------------
/** As mãos chegam nos cabos, nas costas. */
const PEGA_ATE = 240
/** Os martelos saem das costas: o direito pra frente do corpo, o esquerdo pra trás do quadril (armando o arremesso). */
const SACA_ATE = 640
const ARMA_ATE = 880
/** O esquerdo sai da mão. */
const SOLTA = 1000
const CORRE_DE = 1080
/** O golpe começa (o martelo armando) um pouco antes da torre parar. */
const ARMA_ANTES_DE_CHEGAR = 200
const DESCE = 150
/** A peça caindo de costas, do golpe no peito até o chão; o martelo do alto pousa logo depois. */
const QUEDA = 560
const POUSA_DEPOIS = 60
/** A descida do martelo do alto, acelerando; a subida (com o quanto ele sobe) e o mínimo que ele fica parado lá em cima. */
const CAI_MS = 720
const SOBE_MIN = 1100
const SOBE_MAX = 2600
const PAIRA_MIN = 350
/** Depois de bater: o pulo do martelo, o voo dele até a mão esquerda, os dois cruzando, a pose e a volta às costas. */
const QUICA_MS = 170
const VOLTA_MS = 470
const CRUZA_MS = 300
const POSE_MS = 1500
const GUARDA_MS = 600
const LARGA_MS = 240

// ---------------------------------------------------------------------------
// Os lugares (no espaço da torre)
// ---------------------------------------------------------------------------
const FRENTE = new THREE.Vector3(0, 0, 1)
const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
const OMBRO_DIREITO = new THREE.Vector3(-0.117, 0.543, 0)
/** Até onde a mão vai a partir do ombro (o braço mede ~0,195). */
const ALCANCE_DO_BRACO = 0.185
/** O direito, levado na corrida: a mão do lado do quadril e o martelo em pé, a cabeça pra frente e pra fora. */
const MAO_CARREGA = new THREE.Vector3(-0.15, 0.44, 0.1)
const CABO_CARREGA = new THREE.Vector3(-0.12, 0.75, 0.62).normalize()
/** O arremesso, por baixo: armado atrás do quadril esquerdo (a cabeça pra baixo e pra trás), passa embaixo, na frente, e
 * sai da mão na frente do ombro, o cabo já apontando pra frente e pra cima. O giro é em volta do lado (`lugarGirado`). */
const MAO_ARMADA = new THREE.Vector3(0.15, 0.37, -0.08)
const MAO_EMBAIXO = new THREE.Vector3(0.15, 0.4, 0.13)
const MAO_SOLTA = new THREE.Vector3(0.1, 0.69, 0.12)
const MAO_DEPOIS = new THREE.Vector3(0.09, 0.75, 0.15)
const GIRO_ARMADO = 3.74
const GIRO_SOLTO = 0.5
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
// Os golpes
// ---------------------------------------------------------------------------
type TipoDeGolpe = 'ombro' | 'outroOmbro' | 'peito'
interface Tronco {
  /** Em volta do eixo do corpo: positivo vira o peito pra esquerda (o ombro esquerdo vai pra trás). */
  giro: number
  /** Pra frente (positivo) ou pra trás. */
  inclina: number
}
/** Cada golpe no espaço da torre: o rumo em que a face bate, onde a mão fica em relação ao ponto acertado, o quanto o
 * martelo volta pra armar (em volta do eixo do golpe), os tempos e o tronco armado e na pancada.
 * - ombro: de cima e de fora, no ombro esquerdo da peça (que fica do lado direito da torre);
 * - outroOmbro: com as costas da mão, cruzando o corpo, no ombro direito dela;
 * - peito: por cima da cabeça, descendo na frente do peito, o braço esticado no fim (como quem prega um prego na parede). */
const GOLPES: Record<TipoDeGolpe, { rumo: THREE.Vector3; daMao: THREE.Vector3; arco: number; armar: number; tranco: number; armado: Tronco; batido: Tronco }> = {
  ombro: { rumo: new THREE.Vector3(0.45, -0.8, 0.4).normalize(), daMao: new THREE.Vector3(-0.02, 0.02, -0.317), arco: 1.7, armar: 300, tranco: 130, armado: { giro: -0.4, inclina: -0.1 }, batido: { giro: 0.15, inclina: 0.25 } },
  outroOmbro: { rumo: new THREE.Vector3(-0.45, -0.8, 0.4).normalize(), daMao: new THREE.Vector3(-0.116, 0.07, -0.307), arco: 1.6, armar: 300, tranco: 130, armado: { giro: 0.5, inclina: -0.05 }, batido: { giro: -0.1, inclina: 0.2 } },
  peito: { rumo: new THREE.Vector3(0, -0.7, 0.7).normalize(), daMao: new THREE.Vector3(-0.03, -0.09, -0.3), arco: 2.3, armar: 380, tranco: 150, armado: { giro: -0.15, inclina: -0.35 }, batido: { giro: 0.05, inclina: 0.45 } },
}
/** O tranco do martelo depois de bater: volta um pouco. */
const TRANCO = 0.22
/** A torre para com o primeiro ombro a esta distância do quadril dela, à frente (no tamanho do modelo). */
const PARADA = 0.457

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
  tipo: TipoDeGolpe
  inicio: number
  impacto: number
  fim: number
  /** De onde o martelo sai pra armar. */
  de: LugarDaArma | null
  geo: GeoDoGolpe | null
  bateu: boolean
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
  /** Ele chega no alto (e fica girando devagar lá em cima). */
  aoChegarNoAlto: (ponto: THREE.Vector3) => void
  /** Cada pancada da direita (`numero` desde 0); `derruba`, a do peito. */
  aoGolpear: (numero: number, ponto: THREE.Vector3, rumo: THREE.Vector3, derruba: boolean) => void
  /** A peça bate no chão, de costas. */
  aoCair: (ponto: THREE.Vector3) => void
  /** O martelo do alto começa a descer. */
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
  /** A corrida: de onde, até onde, o rumo (da torre pra vítima, no chão), a velocidade e os tempos (s). */
  de: THREE.Vector3
  ate: THREE.Vector3
  rumo: THREE.Vector3
  giroDaTorre: THREE.Quaternion
  corrida: { distancia: number; velocidade: number; acelera: number; total: number }
  chega: number
  golpes: Golpe[]
  /** A pancada no peito, a peça no chão, o martelo do alto começando a descer e pousando, e a pega na esquerda. */
  peito: number
  noChao: number
  cai: number
  pousa: number
  pega: number
  guarda: number
  fim: number
  /** O voo: quanto ele sobe (ms), o ponto mais alto e onde a cabeça dele pousa (no mundo), e o giro em volta do lado. */
  sobe: number
  apice: THREE.Vector3
  pouso: THREE.Vector3
  cabecaNaSolta: THREE.Vector3 | null
  giroTotal: number
  pesoDoGiro: number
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

/** A distância da vítima onde a torre para (do meio de uma ao da outra): o primeiro ombro à mão. No cavalo, de frente,
 * o golpe é no pescoço, que fica mais perto. */
export function paradaDosMartelos(torre: THREE.Object3D, vitima: THREE.Object3D): number {
  return PARADA * torre.scale.x + (ehCavalo(vitima) ? 0.18 * vitima.scale.x : 0)
}

/** O ponto que cada golpe acerta, no mundo, na vítima de pé (antes de ela tremer com o golpe anterior). No cavalo, os
 * ombros são os lados do pescoço e o peito é a testa. */
function alvoDoGolpe(vitima: THREE.Object3D, tipo: TipoDeGolpe): THREE.Vector3 {
  vitima.updateWorldMatrix(true, true)
  const s = vitima.scale.x
  const lado = LADO.clone().transformDirection(vitima.matrixWorld)
  const frente = FRENTE.clone().transformDirection(vitima.matrixWorld)
  const noOsso = (nome: string) => ossoRPG(vitima, nome)?.getWorldPosition(new THREE.Vector3()) ?? vitima.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.5 * s, 0))
  if (ehCavalo(vitima)) {
    if (tipo === 'peito') return (cabecaDoCavalo(vitima) ?? noOsso('Pescoco')).addScaledVector(frente, 0.05 * s).addScaledVector(CIMA, 0.04 * s)
    return noOsso('Pescoco').addScaledVector(lado, (tipo === 'ombro' ? 0.06 : -0.06) * s).addScaledVector(CIMA, 0.06 * s)
  }
  if (tipo === 'peito') return noOsso('Spine2').addScaledVector(frente, 0.075 * s).addScaledVector(CIMA, -0.03 * s)
  const ombro = tipo === 'ombro' ? 'LeftArm' : 'RightArm'
  return noOsso(ombro).addScaledVector(CIMA, 0.045 * s).addScaledVector(lado, (tipo === 'ombro' ? 0.015 : -0.015) * s)
}

/** Um ponto do mundo no espaço da torre já parada na frente da vítima. */
function naTorreParada(g: Martelada, ponto: THREE.Vector3): THREE.Vector3 {
  const m = new THREE.Matrix4().compose(g.ate, g.giroDaTorre, g.torre.scale)
  return ponto.clone().applyMatrix4(m.invert())
}

/** O martelo na pancada: a face em `alvo`, a mão (dentro do alcance do braço) onde o golpe pede, e o cabo entre as duas.
 * O rumo da face é o do golpe, endireitado pra ficar em ângulo reto com o cabo. */
function montarGolpe(g: Martelada, golpe: Golpe) {
  const jeito = GOLPES[golpe.tipo]
  const alvo = alvoDoGolpe(g.vitima, golpe.tipo)
  const t = naTorreParada(g, alvo)
  const mao = t.clone().add(jeito.daMao)
  const doOmbro = mao.clone().sub(OMBRO_DIREITO)
  if (doOmbro.length() > ALCANCE_DO_BRACO) mao.copy(OMBRO_DIREITO).addScaledVector(doOmbro.normalize(), ALCANCE_DO_BRACO)
  const d = jeito.rumo.clone()
  const r = new THREE.Vector3()
  for (let i = 0; i < 6; i++) {
    r.copy(t).addScaledVector(d, -FACE_DO_MARTELO).sub(mao).normalize()
    d.copy(jeito.rumo).addScaledVector(r, -jeito.rumo.dot(r)).normalize()
  }
  const pos = t.clone().addScaledVector(d, -FACE_DO_MARTELO).addScaledVector(r, -CABO_DO_MARTELO)
  const x = r.clone().cross(d).normalize()
  const giro = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, r, d))
  const segura = pos.clone().addScaledVector(r, PEGADA_DO_MARTELO)
  golpe.geo = { impacto: { pos, giro }, pivo: OMBRO_DIREITO.clone().lerp(segura, 0.3), eixo: x, alvo, rumo: d.clone().applyQuaternion(g.giroDaTorre) }
}

/** A vítima no chão (`theta` de 0, de pé, a π/2, deitada) e o quanto ela já recuou com o golpe. */
function corpoDaVitima(g: Martelada, theta: number, recua: number): { pos: THREE.Vector3; giro: THREE.Quaternion } {
  const s = g.vitima.scale.x
  const pos = g.base.pos.clone().addScaledVector(g.rumo, 0.05 * s * recua)
  pos.y += g.meiaGrossura * Math.sin(theta)
  // de costas: o alto dela vai pra longe da torre e a frente pra cima. O cavalo, comprido, tomba de lado (o flanco
  // esquerdo dele fica pra cima)
  const tomba = g.cavalo ? new THREE.Quaternion().setFromAxisAngle(FRENTE, theta) : new THREE.Quaternion().setFromAxisAngle(LADO, -theta)
  return { pos, giro: g.base.giro.clone().multiply(tomba) }
}
/** Onde o martelo bate na peça deitada, no espaço dela: o meio do peito (o flanco, no cavalo). */
const PEITO_DEITADO = new THREE.Vector3(0, 0.5, 0.08)
const FLANCO_DEITADO = new THREE.Vector3(0.12, 0.45, -0.05)

/** Quando cada coisa acontece: a corrida pela distância, os golpes (com o do outro ombro, se o martelo do alto precisar
 * de tempo), a queda e o voo. */
function agendar(g: Martelada) {
  const dados = g.torre.userData.dadosRPG as DadosRPG | undefined
  const distancia = Math.max(0, g.de.distanceTo(g.ate))
  const velocidade = (dados?.velocidadeRun ?? 1.88) * g.torre.scale.x * RITMO_DAS_CORRIDAS
  const acelera = distancia > 1e-3 ? Math.min(0.35, (0.5 * distancia) / velocidade) : 0
  const total = distancia > 1e-3 ? distancia / velocidade + acelera : 0
  g.corrida = { distancia, velocidade, acelera, total }
  g.chega = CORRE_DE + total * 1000
  const comeca = Math.max(SOLTA + 80, g.chega - ARMA_ANTES_DE_CHEGAR)
  const montar = (tipos: TipoDeGolpe[]) => {
    let t = comeca
    return tipos.map((tipo): Golpe => {
      const jeito = GOLPES[tipo]
      const golpe = { tipo, inicio: t, impacto: t + jeito.armar + DESCE, fim: t + jeito.armar + DESCE + jeito.tranco, de: null, geo: null, bateu: false }
      t = golpe.fim
      return golpe
    })
  }
  const caiDepois = (golpes: Golpe[]) => golpes[golpes.length - 1].impacto + QUEDA + POUSA_DEPOIS - CAI_MS - SOLTA
  g.golpes = montar(['ombro', 'peito'])
  // de perto, o martelo do alto não daria tempo de subir e cair: mais um golpe, no outro ombro
  if (caiDepois(g.golpes) < SOBE_MIN + PAIRA_MIN) g.golpes = montar(['ombro', 'outroOmbro', 'peito'])
  g.peito = g.golpes[g.golpes.length - 1].impacto
  g.noChao = g.peito + QUEDA
  g.pousa = g.noChao + POUSA_DEPOIS
  g.cai = g.pousa - CAI_MS
  const noAr = g.cai - SOLTA
  g.sobe = Math.max(400, Math.min(noAr - 100, THREE.MathUtils.clamp(noAr - PAIRA_MIN, SOBE_MIN, SOBE_MAX)))
  g.pega = g.pousa + QUICA_MS + VOLTA_MS
  g.guarda = g.pega + CRUZA_MS + POSE_MS
  g.fim = g.guarda + GUARDA_MS + LARGA_MS
  // onde o martelo pousa: em cima do peito da peça já deitada (a cabeça dele a uma face acima)
  const deitada = corpoDaVitima(g, Math.PI / 2, 1)
  const s = g.vitima.scale.x
  g.pouso = (g.cavalo ? FLANCO_DEITADO : PEITO_DEITADO).clone().multiplyScalar(s).applyQuaternion(deitada.giro).add(deitada.pos).addScaledVector(CIMA, FACE_DO_MARTELO * g.torre.scale.x)
  // sobe mais quanto mais tempo tem
  const altura = 1.25 + 0.8 * THREE.MathUtils.clamp((g.sobe - SOBE_MIN) / (SOBE_MAX - SOBE_MIN), 0, 1)
  g.apice = g.pouso.clone().setY(g.pouso.y + altura)
  // o giro em volta do lado: rápido subindo, devagar lá em cima e mais rápido descendo, terminando deitado com a face pra
  // baixo e o cabo apontando pra torre (o pé do cabo do lado dela)
  const paira = noAr - g.sobe
  g.pesoDoGiro = g.sobe + 0.25 * paira + 1.3 * CAI_MS
  const natural = (g.pesoDoGiro * Math.PI * 2) / 450
  const voltas = Math.max(1, Math.round((GIRO_SOLTO - Math.PI / 2 + natural) / (Math.PI * 2)))
  g.giroTotal = GIRO_SOLTO - (Math.PI / 2 - voltas * Math.PI * 2)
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
  const jeito = GOLPES[golpe.tipo]
  const desce = golpe.impacto - DESCE
  if (t < desce) return misturar(golpe.de as LugarDaArma, giradoNoGolpe(geo, -jeito.arco), sobe(t, golpe.inicio, desce))
  if (t < golpe.impacto) {
    const u = fracao(t, desce, golpe.impacto)
    return giradoNoGolpe(geo, -jeito.arco * (1 - u * u))
  }
  return giradoNoGolpe(geo, -TRANCO * Math.sin((Math.PI / 2) * fracao(t, golpe.impacto, golpe.fim)))
}

/** A mão direita: saca, leva o martelo na corrida, bate, baixa, cruza com o outro na pose e guarda. */
function quadroDoDireito(g: Martelada, t: number): QuadroDaMao {
  const carrega = lugarPelaMao(MAO_CARREGA, CABO_CARREGA)
  const cruzado = lugarPelaMao(CRUZADO.Right.mao, CRUZADO.Right.cabo)
  const pontas = nasCostas(g, t, lugarNasCostas(g.torre, g.costas.Right), carrega, cruzado)
  if (pontas) return pontas
  if (t < g.golpes[0].inicio || !g.golpes[0].geo) return segurando(carrega)
  for (const golpe of g.golpes) if (t < golpe.fim) return segurando(lugarNoGolpe(golpe, t))
  const ultimo = g.golpes[g.golpes.length - 1]
  const batido = giradoNoGolpe(ultimo.geo as GeoDoGolpe, -TRANCO)
  // fica um instante no fim do golpe e baixa; com a esquerda pegando o outro, os dois cruzam
  const baixo = misturar(batido, carrega, sobe(t, ultimo.fim + 250, ultimo.fim + 600))
  return segurando(misturar(baixo, cruzado, sobe(t, g.pega, g.pega + CRUZA_MS)))
}

/** O arremesso por baixo: a mão passa embaixo, na frente, e sobe; o martelo vira com ela (o cabo vai de pra trás e pra
 * baixo a pra frente e pra cima), acelerando. */
function noArremesso(u: number): LugarDaArma {
  const e = u * u
  const meio = MAO_EMBAIXO.clone().multiplyScalar(2).sub(MAO_ARMADA.clone().add(MAO_SOLTA).multiplyScalar(0.5))
  const mao = MAO_ARMADA.clone()
    .multiplyScalar((1 - e) * (1 - e))
    .addScaledVector(meio, 2 * e * (1 - e))
    .addScaledVector(MAO_SOLTA, e * e)
  return lugarGirado(mao, THREE.MathUtils.lerp(GIRO_ARMADO, GIRO_SOLTO, e))
}

/** A mão esquerda: saca armando, arremessa, fica em guarda enquanto a direita bate, pega o martelo que volta, cruza e
 * guarda. */
function quadroDoEsquerdo(g: Martelada, t: number): QuadroDaMao {
  const armado = lugarGirado(MAO_ARMADA, GIRO_ARMADO)
  const pegou = lugarGirado(MAO_PEGA, GIRO_PEGA)
  const cruzado = lugarPelaMao(CRUZADO.Left.mao, CRUZADO.Left.cabo)
  const pontas = nasCostas(g, t, lugarNasCostas(g.torre, g.costas.Left), armado, cruzado)
  if (pontas) return pontas
  if (t < ARMA_ATE) return segurando(armado)
  if (t < SOLTA) return segurando(noArremesso(fracao(t, ARMA_ATE, SOLTA)))
  if (t >= g.pega) return segurando(misturar(pegou, cruzado, sobe(t, g.pega, g.pega + CRUZA_MS)))
  // solto: a mão segue pra cima e volta pro clipe; na luta, em guarda, fechada; e vai à frente pegar o que volta
  const segue = MAO_SOLTA.clone().lerp(MAO_DEPOIS, sobe(t, SOLTA, SOLTA + 200))
  let peso = 1 - sobe(t, SOLTA + 200, SOLTA + 600)
  const emGuarda = sobe(t, g.golpes[0].inicio - 200, g.golpes[0].inicio + 100)
  const mao = segue.lerp(MAO_EM_GUARDA, emGuarda)
  peso = Math.max(peso, 0.55 * emGuarda)
  const vaiPegar = sobe(t, g.pega - 450, g.pega - 120)
  mao.lerp(MAO_PEGA, vaiPegar)
  peso += (1 - peso) * vaiPegar
  const pose: PoseDaMao = vaiPegar > 0 || t < SOLTA + 400 ? 'aberta' : emGuarda > 0.3 ? 'punho' : 'corrida'
  return { lugar: null, mao, peso, pose }
}

/** O tronco, numa corrente de poses (cada uma entra misturando com a anterior): arma o arremesso torcido pra trás, solta
 * torcendo pra frente e olhando pra cima, corre inclinado, cada golpe arma e bate, e na pose fica de peito aberto. */
function troncoEm(g: Martelada, t: number): Tronco {
  const agora = { giro: 0, inclina: 0 }
  const ir = (alvo: Tronco, peso: number) => {
    agora.giro += (alvo.giro - agora.giro) * peso
    agora.inclina += (alvo.inclina - agora.inclina) * peso
  }
  ir({ giro: 0.35, inclina: 0.12 }, sobe(t, PEGA_ATE, ARMA_ATE))
  ir({ giro: -0.3, inclina: -0.15 }, sobe(t, ARMA_ATE, SOLTA))
  ir({ giro: 0, inclina: 0.06 }, sobe(t, SOLTA + 100, CORRE_DE + 300))
  for (const golpe of g.golpes) {
    const jeito = GOLPES[golpe.tipo]
    ir(jeito.armado, sobe(t, golpe.inicio, golpe.impacto - DESCE))
    ir(jeito.batido, sobe(t, golpe.impacto - DESCE, golpe.impacto))
  }
  const ultimo = g.golpes[g.golpes.length - 1]
  ir({ giro: 0, inclina: 0.1 }, sobe(t, ultimo.fim, ultimo.fim + 400))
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
const olharPraCima = (g: Martelada, t: number) => 0.35 * Math.sin(Math.PI * fracao(t, SOLTA, SOLTA + 700)) + 0.25 * Math.sin(Math.PI * fracao(t, g.cai - 200, g.pousa + 200))

/** A corrida até a vítima, no relógio do jogo: acelera, corre e freia (como `deslocarRPG`), com o clipe da corrida no
 * ritmo da velocidade e o som de cada passo. */
function correr(g: Martelada, t: number) {
  const { torre, corrida } = g
  const acoes = torre.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  const clipe = acoes?.Run ?? acoes?.Walk
  if (t < CORRE_DE || corrida.total <= 0) return
  if (!g.feito.has('correu')) {
    g.feito.add('correu')
    if (acoes && clipe) {
      desligarClipesRPG(acoes, clipe, 0.2)
      if (!clipe.isRunning()) clipe.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(0.2).play()
    }
  }
  const s = Math.min(corrida.total, (t - CORRE_DE) / 1000)
  const { velocidade, acelera, total, distancia } = corrida
  let andado: number
  let v: number
  if (s < acelera) {
    andado = (velocidade * s * s) / (2 * acelera)
    v = (velocidade * s) / acelera
  } else if (s < total - acelera) {
    andado = (velocidade * acelera) / 2 + velocidade * (s - acelera)
    v = velocidade
  } else {
    const falta = total - s
    andado = distancia - (velocidade * falta * falta) / (2 * acelera)
    v = (velocidade * falta) / acelera
  }
  torre.position.lerpVectors(g.de, g.ate, Math.min(1, andado / distancia))
  while (andado >= g.proximoPasso) {
    tocarUmPasso('r', true)
    g.proximoPasso += velocidade * ritmoDosPassos('r', true)
  }
  if (s < total) {
    clipe?.setEffectiveTimeScale(Math.max(0.35, v / velocidade) * RITMO_DAS_CORRIDAS)
    return
  }
  if (!g.feito.has('parou')) {
    g.feito.add('parou')
    torre.position.copy(g.ate)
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
/** O tranco de uma pancada no corpo: sobe em 90 ms e se desfaz devagar. */
const trancoEm = (dt: number) => (dt < 0 ? 0 : dt < 90 ? Math.sin(((Math.PI / 2) * dt) / 90) : Math.exp(-(dt - 90) / 220))

function girar(peca: THREE.Object3D, nome: string, eixo: THREE.Vector3, angulo: number) {
  const osso = ossoRPG(peca, nome)
  if (osso && Math.abs(angulo) > 1e-4) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
}

/** Com medo da torre chegando, as palmas na frente; cada ombro acertado joga o corpo pro lado e a cabeça estala, e ela
 * fica tonta, balançando; o peito a derruba de costas, os braços e as pernas soltos; deitada, o martelo do alto faz a
 * cabeça, os braços e as pernas subirem de uma vez, e ela fica estirada. Do primeiro golpe até o martelo pousar, o lugar
 * e o giro dela são daqui; depois, de quem a afunda. */
function posarVitima(g: Martelada, t: number, agora: number) {
  const { vitima } = g
  const primeiro = g.golpes[0]
  if (t < primeiro.inicio) {
    if (t > g.chega - 600) pedirMao(vitima, 'ambas', 'espalmada')
    return
  }
  if (t < g.pousa) {
    const queda = fracao(t, g.peito, g.noChao)
    const theta = (Math.PI / 2) * (0.2 * queda + 0.8 * queda * queda)
    let rola = 0
    let empina = 0
    let recua = 0
    let tranco = 0
    let deLado = 0
    for (const golpe of g.golpes) {
      if (golpe.tipo === 'peito') continue
      const b = trancoEm(t - golpe.impacto)
      const lado = golpe.tipo === 'ombro' ? 1 : -1
      rola -= lado * 0.24 * b
      empina -= 0.12 * b
      recua += 0.035 * b
      tranco = Math.max(tranco, b)
      deLado += lado * 0.6 * b
    }
    // tonta, entre o primeiro golpe e o do peito
    const tonto = fracao(t, primeiro.impacto + 150, primeiro.impacto + 450) * (1 - queda)
    const desde = t - primeiro.impacto
    rola += 0.05 * tonto * Math.sin(desde / 150)
    empina += 0.035 * tonto * Math.cos(desde / 190)
    const corpo = corpoDaVitima(g, theta, suave(queda))
    corpo.pos.addScaledVector(g.rumo, recua * vitima.scale.x)
    vitima.position.copy(corpo.pos)
    vitima.quaternion.copy(corpo.giro).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(empina, 0, rola)))
    vitima.updateWorldMatrix(true, true)
    if (queda > 0) {
      corpoLargado(vitima, { pratras: -0.8 * Math.sin(Math.PI * queda), abertura: 0.55 * queda, arco: 0 }, agora)
      return
    }
    if (tranco > 0.01) corpoLargado(vitima, { pratras: 0.3 * tranco, abertura: 0.2 * tranco, arco: 0, deLado: THREE.MathUtils.clamp(deLado, -1, 1) }, agora)
    if (!g.cavalo) girar(vitima, 'Neck', FRENTE.clone().transformDirection(vitima.matrixWorld), -0.5 * deLado)
    pedirMao(vitima, 'ambas', t >= primeiro.impacto ? 'mole' : 'espalmada')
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
// O martelo do alto
// ---------------------------------------------------------------------------
/** O giro dele em volta do lado da torre, desde que saiu da mão. */
function giroNoVoo(g: Martelada, t: number): number {
  const paira = g.cai - SOLTA - g.sobe
  const peso = Math.min(Math.max(0, t - SOLTA), g.sobe) + 0.25 * THREE.MathUtils.clamp(t - SOLTA - g.sobe, 0, paira) + 1.3 * THREE.MathUtils.clamp(t - g.cai, 0, CAI_MS)
  return GIRO_SOLTO - g.giroTotal * (peso / g.pesoDoGiro)
}
const giroNoMundo = (g: Martelada, beta: number) => g.giroDaTorre.clone().multiply(new THREE.Quaternion().setFromAxisAngle(LADO, beta))

/** Sobe girando até em cima de onde a peça vai cair (desacelerando, como quem foi jogado pra cima), fica lá girando
 * devagar, cai reto acelerando, com o rastro de luz, quica e volta voando pra mão esquerda. */
function posarVoador(g: Martelada, t: number, agora: number) {
  const { voador, torre } = g
  voador.visible = t >= SOLTA && t < g.pega && Boolean(g.cabecaNaSolta)
  if (!voador.visible || !g.cabecaNaSolta) return
  const st = torre.scale.x
  const cabeca = new THREE.Vector3()
  let giro: THREE.Quaternion
  if (t < g.pousa) {
    if (t < SOLTA + g.sobe) {
      const u = fracao(t, SOLTA, SOLTA + g.sobe)
      const de = g.cabecaNaSolta
      cabeca.set(THREE.MathUtils.lerp(de.x, g.apice.x, suave(u)), THREE.MathUtils.lerp(de.y, g.apice.y, 1 - (1 - u) * (1 - u)), THREE.MathUtils.lerp(de.z, g.apice.z, suave(u)))
    } else if (t < g.cai) {
      const paira = g.cai - SOLTA - g.sobe
      const balancos = Math.max(1, Math.round(paira / 450))
      cabeca.copy(g.apice).addScaledVector(CIMA, 0.03 * Math.sin(Math.PI * 2 * balancos * fracao(t, SOLTA + g.sobe, g.cai)))
    } else {
      const u = fracao(t, g.cai, g.pousa)
      cabeca.copy(g.pouso).setY(g.apice.y + (g.pouso.y - g.apice.y) * u * u)
      if (agora - g.ultimoRastro > 40) {
        g.ultimoRastro = agora
        rastroDeBrilho(g.cena, cabeca, g.cor, 0.22 * st, 200)
      }
    }
    giro = giroNoMundo(g, giroNoVoo(g, t))
  } else {
    const deitado = giroNoVoo(g, g.pousa)
    const quica = fracao(t, g.pousa, g.pousa + QUICA_MS)
    const alto = g.pouso.clone().addScaledVector(CIMA, 0.14 * st * Math.sin((Math.PI / 2) * quica))
    if (t < g.pousa + QUICA_MS) {
      cabeca.copy(alto)
      giro = giroNoMundo(g, deitado - 0.9 * quica)
    } else {
      const u = fracao(t, g.pousa + QUICA_MS, g.pega)
      const pegou = lugarGirado(MAO_PEGA, GIRO_PEGA)
      const naMao = torre.localToWorld(CIMA.clone().multiplyScalar(CABO_DO_MARTELO).applyQuaternion(pegou.giro).add(pegou.pos))
      cabeca.copy(alto).lerp(naMao, suave(u)).addScaledVector(CIMA, 0.15 * st * Math.sin(Math.PI * u))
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
    ate,
    rumo,
    giroDaTorre,
    corrida: { distancia: 0, velocidade: 1, acelera: 0, total: 0 },
    chega: 0,
    golpes: [],
    peito: 0,
    noChao: 0,
    cai: 0,
    pousa: 0,
    pega: 0,
    guarda: 0,
    fim: 0,
    sobe: 0,
    apice: new THREE.Vector3(),
    pouso: new THREE.Vector3(),
    cabecaNaSolta: null,
    giroTotal: 0,
    pesoDoGiro: 1,
    cavalo,
    base: { pos: vitima.position.clone(), giro: new THREE.Quaternion().setFromAxisAngle(CIMA, Math.atan2(-rumo.x, -rumo.z)) },
    meiaGrossura: (cavalo ? 0.12 : 0.08) * vitima.scale.x,
    feito: new Set(),
    proximoPasso: 0,
    ultimoRastro: 0,
  }
  agendar(g)
  g.proximoPasso = g.corrida.velocidade * ritmoDosPassos('r', true) * 0.3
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
    // os golpes são medidos na vítima de pé, quando o primeiro começa (antes de ela sair do lugar)
    if (comVitima && t >= g.golpes[0].inicio && !g.golpes[0].geo) {
      g.golpes.forEach((golpe, i) => {
        montarGolpe(g, golpe)
        golpe.de = i === 0 ? lugarPelaMao(MAO_CARREGA, CABO_CARREGA) : giradoNoGolpe(g.golpes[i - 1].geo as GeoDoGolpe, -TRANCO)
      })
    }
    if (comVitima) posarVitima(g, t, agora)
    posarTorre(g, t)
    uma(g, 'solta', t, SOLTA, () => {
      const solto = lugarGirado(MAO_SOLTA, GIRO_SOLTO)
      g.cabecaNaSolta = g.torre.localToWorld(CIMA.clone().multiplyScalar(CABO_DO_MARTELO).applyQuaternion(solto.giro).add(solto.pos))
      g.avisos.aoArremessar(g.cabecaNaSolta.clone())
    })
    posarVoador(g, t, agora)
    uma(g, 'saca', t, PEGA_ATE, () => g.avisos.aoSacar())
    uma(g, 'alto', t, SOLTA + g.sobe, () => g.avisos.aoChegarNoAlto(g.apice.clone()))
    g.golpes.forEach((golpe, i) => {
      if (!golpe.geo) return
      const geo = golpe.geo
      uma(g, `golpe${i}`, t, golpe.impacto, () => {
        const derruba = golpe.tipo === 'peito'
        // derrubada, ela não se mexe mais por conta própria: só a pose daqui (e o afundar)
        if (derruba) imobilizar(g.vitima)
        g.avisos.aoGolpear(i, geo.alvo.clone(), geo.rumo.clone(), derruba)
      })
    })
    uma(g, 'chao', t, g.noChao, () => g.avisos.aoCair(quedaDaVitima(g).meio))
    uma(g, 'desce', t, g.cai, () => {
      linhasDeVelocidade(g.cena, g.apice, new THREE.Vector3(0, -4, 0), 0.3 * g.torre.scale.x, g.cor, 3)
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
