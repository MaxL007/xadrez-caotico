import * as THREE from 'three'
import { pedirMao } from '../pecas/dedos'
import { matrizDaTonfaNaMao } from '../pecas/equipamentos'
import { materiaisDaPeca } from '../pecas/materiais'
import { girarOssoNoMundo, levarBracoAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { BASTAO, PONTA_CURTA, tonfaSolta } from '../pecas/tonfa'
import { cabecaDoCavalo } from '../sensacao/realismo'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { rastroDeBrilho, redemoinhoDeAr } from './efeitosDeAnime'
import { bordaDaVitima } from './lutaSemArma'

// O golpe dos Moinhos Gêmeos, as tonfas da rainha (pedido do usuário, 14/12). Ela vai até a peça girando as duas em volta do cabo, como
// hélices na frente do corpo; perto, bate com a ponta curta da esquerda no rosto, gira a da direita (o bastão comprido sai
// pra frente da mão) e acerta a cabeça com ele num gancho, e termina com as duas juntas no peito, os bastões pra frente,
// que joga a peça longe. As tonfas voltam a girar pro lugar (o bastão ao longo do antebraço) e a pose solta.
//
// A pose dos braços vai por cima do clipe (o da corrida, no caminho), desfeita antes dele e refeita depois, como o
// nunchaku. As tonfas da mão somem e duas soltas tomam o lugar, presas cada uma na mão dela: a mão gira pra a ponta
// curta apontar pra onde o golpe pede, com o cabo em pé (o bastão embaixo do punho, do lado do dedo mínimo), e a tonfa
// gira em volta do cabo (`giro`: 0 é a ponta curta pra frente e o bastão ao longo do antebraço; meia volta põe o bastão
// comprido pra frente).

/** A rapidez do giro no caminho (voltas por segundo) e o tempo pra chegar nela. */
const VOLTAS_POR_S = 2.4
const ACELERA_MS = 260
/** O giro no caminho, desde o começo: no mínimo isso antes dos golpes. */
const GIRO_MINIMO = 600
/** O instante em que as duas voltam pro lugar, no começo dos golpes. */
const ASSENTA_MS = 140

/** Os golpes, em ms desde o começo deles: a preparação (`de` a `solta`), o golpe (até `acerto`) e a volta. */
const PONTA = { de: 0, solta: 110, acerto: 200, volta: 340 }
const GANCHO = { de: 280, solta: 520, acerto: 620, volta: 760 }
const JUNTAS = { de: 760, solta: 1000, acerto: 1090, volta: 1240 }
/** O fim: as duas giram de volta pro lugar e a pose solta. */
const FIM_DE = 1240
const FIM_ATE = 1560

/** As mãos (no espaço da peça): a guarda do caminho, a ponta curta, o gancho e as duas juntas. */
const GUARDA = { Left: new THREE.Vector3(0.13, 0.58, 0.14), Right: new THREE.Vector3(-0.13, 0.56, 0.14) }
const PONTA_ARMANDO = new THREE.Vector3(0.1, 0.58, 0.06)
const GANCHO_ARMANDO = new THREE.Vector3(-0.23, 0.63, 0.02)
const GANCHO_PASSANDO = new THREE.Vector3(0.02, 0.6, 0.17)
const JUNTAS_ARMANDO = { Left: new THREE.Vector3(0.11, 0.47, -0.02), Right: new THREE.Vector3(-0.11, 0.47, -0.02) }
/** Da mão (o osso) até o que acerta, ao longo da tonfa: a ponta curta e o bastão comprido. */
const ATE_A_PONTA = 0.045 + PONTA_CURTA + 0.005
const ATE_O_BASTAO = 0.045 + BASTAO
/** O passo pra frente em cada golpe (somam). */
const AVANCO = [0.03, 0.02, 0.035]
/** Até onde a rainha vai: do centro da vítima, a borda dela e isto. */
const ALCANCE = 0.3

const OSSOS = ['Spine', 'Spine1', 'RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand']
const LADOS = ['Left', 'Right'] as const
type Lado = (typeof LADOS)[number]

const CIMA = new THREE.Vector3(0, 1, 0)
const FRENTE = new THREE.Vector3(0, 0, 1)
const LADO = new THREE.Vector3(1, 0, 0)
const VOLTA = Math.PI * 2
const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

export interface AvisosDasTonfas {
  /** A cada volta da tonfa da direita, no caminho. */
  aoGirar: (numero: number) => void
  /** A ponta curta no rosto (0) e o bastão na cabeça (1). `rumo` é pra onde a tonfa empurra. */
  aoAcertar: (numero: number, ponto: THREE.Vector3, rumo: THREE.Vector3) => void
  /** As duas juntas no peito: o que decide. */
  aoGolpeFinal: (ponto: THREE.Vector3, rumo: THREE.Vector3) => void
  /** As duas de volta no lugar: a pose soltou. */
  aoTerminar: () => void
}

/** A conta da pele de uma tonfa: do referencial dela pro osso da mão. */
interface Mao {
  lado: Lado
  osso: THREE.Object3D
  naMao: THREE.Matrix4
  solta: THREE.Group
  ultimoRastro: THREE.Vector3 | null
}

interface Golpe {
  peca: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.Color
  maos: Record<Lado, Mao>
  /** As malhas da mão que estavam à vista (voltam no fim). */
  escondidas: THREE.Object3D[]
  continua: () => boolean
  avisos: AvisosDasTonfas
  inicio: number
  ossos: OssoSalvo[]
  ataque: { vitima: THREE.Object3D; inicio: number; base: THREE.Vector3; giroDe: Record<Lado, number> } | null
  voltas: number
  acertos: number
  terminou: boolean
}
const golpes = new Set<Golpe>()

/** Até onde a rainha vai antes dos golpes, do centro da vítima. */
export function alcanceDasTonfas(peca: THREE.Object3D, vitima: THREE.Object3D): number {
  return ALCANCE * peca.scale.x + bordaDaVitima(vitima, peca) * vitima.scale.x
}

function contaDaMao(peca: THREE.Object3D, malha: THREE.SkinnedMesh, lado: Lado, solta: THREE.Group): Mao | null {
  const osso = ossoRPG(peca, `${lado}Hand`)
  if (!osso) return null
  const indice = (malha.skeleton.bones as THREE.Object3D[]).indexOf(osso)
  if (indice < 0) return null
  const daPele = malha.skeleton.boneInverses[indice].clone().multiply(malha.bindMatrix)
  return { lado, osso, naMao: daPele.multiply(matrizDaTonfaNaMao(lado === 'Left' ? 1 : -1)), solta, ultimoRastro: null }
}

/** O que os golpes pedem ao lance: começar quando a rainha chegar perto. */
export interface TonfasGirando {
  atacar: (vitima: THREE.Object3D) => void
}

/** Começa o giro das duas (a rainha com as tonfas na mão). Devolve null (e não faz nada) se não der. */
export function girarAsTonfas(peca: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDasTonfas): TonfasGirando | null {
  if (peca.userData.arma !== 'tonfa') return null
  const naMao = (peca.userData.armaNaMao as THREE.SkinnedMesh[] | undefined) ?? []
  const malha = naMao.find((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh)
  if (!malha) return null
  const materiais = materiaisDaPeca(peca.userData.cor === 'b' ? 'b' : 'w')
  const esquerda = contaDaMao(peca, malha, 'Left', tonfaSolta(materiais))
  const direita = contaDaMao(peca, malha, 'Right', tonfaSolta(materiais))
  if (!esquerda || !direita) return null
  for (const mao of [esquerda, direita]) {
    mao.solta.matrixAutoUpdate = false
    cena.add(mao.solta)
  }
  const escondidas = naMao.filter((m) => m.visible)
  for (const m of escondidas) m.visible = false
  peca.userData.poseDeHabilidade = true
  const golpe: Golpe = {
    peca,
    cena,
    cor: new THREE.Color(cor),
    maos: { Left: esquerda, Right: direita },
    escondidas,
    continua,
    avisos,
    inicio: agoraDoJogo(),
    ossos: [],
    ataque: null,
    voltas: 0,
    acertos: 0,
    terminou: false,
  }
  golpes.add(golpe)
  return {
    atacar: (vitima) => {
      if (!golpes.has(golpe) || golpe.ataque) return
      const inicio = Math.max(agoraDoJogo(), golpe.inicio + GIRO_MINIMO)
      const de = inicio - golpe.inicio
      golpe.ataque = { vitima, inicio, base: peca.position.clone(), giroDe: { Left: giroNoCaminho('Left', de), Right: giroNoCaminho('Right', de) } }
    },
  }
}

/** As soltas saem e as da mão voltam. */
function encerrar(g: Golpe) {
  golpes.delete(g)
  for (const mao of Object.values(g.maos)) mao.solta.removeFromParent()
  for (const m of g.escondidas) m.visible = true
  delete g.peca.userData.poseDeHabilidade
}

/** Antes dos clipes, a cada quadro: tira as poses. */
export function desfazerPosesDasTonfas() {
  for (const g of golpes) restaurarOssos(g.ossos)
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarTonfas(agora: number) {
  for (const g of [...golpes]) {
    if (!g.continua() || !g.peca.parent) {
      encerrar(g)
      continue
    }
    g.ossos = salvarOssos(g.peca, OSSOS)
    posar(g, agora)
    if (g.terminou) {
      encerrar(g)
      g.avisos.aoTerminar()
    }
  }
}

/** O giro de cada tonfa no caminho: acelera até a rapidez das voltas; a esquerda gira ao contrário e meia volta
 * adiantada, pra as duas nunca se cruzarem na frente do corpo. */
function giroNoCaminho(lado: Lado, t: number): number {
  const w = (VOLTAS_POR_S * VOLTA) / 1000
  const u = Math.max(0, t)
  const giro = u < ACELERA_MS ? (w * u * u) / (2 * ACELERA_MS) : w * (u - ACELERA_MS / 2)
  return lado === 'Right' ? giro : -giro - (u > 0 ? Math.PI * sobe(u, 0, ACELERA_MS) : 0)
}

/** O próximo lugar de descanso (um múltiplo de uma volta) no rumo em que a tonfa gira. */
const descansoDepois = (giro: number, sentido: number) => (sentido > 0 ? Math.ceil(giro / VOLTA - 1e-6) : Math.floor(giro / VOLTA + 1e-6)) * VOLTA

/** A cabeça da vítima (no cavalo, a dele). */
function cabecaDa(vitima: THREE.Object3D): THREE.Vector3 {
  const doCavalo = cabecaDoCavalo(vitima)
  if (doCavalo) return doCavalo
  const cabeca = ossoRPG(vitima, 'Head')
  return cabeca ? cabeca.getWorldPosition(new THREE.Vector3()).addScaledVector(CIMA, 0.03 * vitima.scale.y) : vitima.position.clone().addScaledVector(CIMA, 0.66 * vitima.scale.y)
}

/** Inclina ou torce o tronco (metade em cada osso da coluna) em volta de um eixo da peça. */
function girarTronco(peca: THREE.Object3D, eixoNaPeca: THREE.Vector3, angulo: number) {
  if (Math.abs(angulo) < 1e-4) return
  const giro = new THREE.Quaternion().setFromAxisAngle(eixoNaPeca.clone().transformDirection(peca.matrixWorld), angulo / 2)
  for (const nome of ['Spine', 'Spine1']) {
    const osso = ossoRPG(peca, nome)
    if (osso) girarOssoNoMundo(osso, giro)
  }
}

/** O que uma mão faz neste quadro: aonde vai (no mundo), com que peso, o giro da tonfa e pra onde a ponta curta mira
 * (null: ao longo do antebraço). */
interface PedidoDaMao {
  alvo: THREE.Vector3
  peso: number
  giro: number
  mira: THREE.Vector3 | null
}

interface Pedido {
  maos: Record<Lado, PedidoDaMao>
  torce: number
  inclina: number
}

function pedidoNoCaminho(g: Golpe, t: number): Pedido {
  const { peca } = g
  const peso = sobe(t, 0, 200)
  const giroDireita = giroNoCaminho('Right', t)
  const voltas = Math.floor(giroDireita / VOLTA)
  if (voltas > g.voltas) {
    g.voltas = voltas
    g.avisos.aoGirar(voltas)
    const eixo = CIMA.clone()
    for (const lado of LADOS) redemoinhoDeAr(g.cena, peca.localToWorld(GUARDA[lado].clone()), 0.11 * peca.scale.x, giroDireita, lado === 'Right' ? -1 : 1, 0.5, g.cor, 300, eixo)
  }
  const maos = {} as Record<Lado, PedidoDaMao>
  for (const lado of LADOS) maos[lado] = { alvo: peca.localToWorld(GUARDA[lado].clone()), peso, giro: giroNoCaminho(lado, t), mira: null }
  return { maos, torce: 0, inclina: 0.06 * peso }
}

/** Uma mão que leva a tonfa até `contato`, com o que acerta a `alcance` da mão. */
function maoAte(peca: THREE.Object3D, lado: Lado, contato: THREE.Vector3, alcance: number): THREE.Vector3 {
  const ombro = ossoRPG(peca, `${lado}Arm`)?.getWorldPosition(new THREE.Vector3()) ?? peca.localToWorld(new THREE.Vector3(lado === 'Left' ? 0.14 : -0.14, 0.56, 0))
  const rumo = contato.clone().sub(ombro).normalize()
  return contato.clone().addScaledVector(rumo, -alcance * peca.scale.x).addScaledVector(CIMA, 0.035 * peca.scale.x)
}

function pedidoNosGolpes(g: Golpe, ataque: NonNullable<Golpe['ataque']>, tau: number): Pedido {
  const { peca } = g
  const { vitima } = ataque
  vitima.updateWorldMatrix(true, true)
  const vs = vitima.scale.x
  const daRainha = peca.position.clone().sub(vitima.position).setY(0).normalize()
  const direita = LADO.clone().transformDirection(peca.matrixWorld).negate()
  const cabeca = cabecaDa(vitima)
  const rosto = cabeca.clone().addScaledVector(daRainha, 0.055 * vs)
  const ladoDaCabeca = cabeca.clone().addScaledVector(direita, 0.045 * vs).addScaledVector(daRainha, 0.03 * vs)
  const peito = vitima.position.clone().addScaledVector(CIMA, 0.52 * vitima.scale.y).addScaledVector(daRainha, 0.9 * bordaDaVitima(vitima, peca) * vs)
  const guarda = (lado: Lado) => peca.localToWorld(GUARDA[lado].clone())
  const naPeca = (v: THREE.Vector3) => peca.localToWorld(v.clone())
  const fim = sobe(tau, FIM_DE, FIM_ATE)
  const peso = 1 - fim

  // o giro de cada uma: as duas assentam no começo; a direita dá uma volta e meia no gancho (o bastão pra frente), a
  // esquerda meia volta pras duas juntas, e no fim as duas completam a volta até o lugar
  const assentaD = descansoDepois(ataque.giroDe.Right, 1)
  const assentaE = descansoDepois(ataque.giroDe.Left, -1)
  const giroD =
    ataque.giroDe.Right + (assentaD - ataque.giroDe.Right) * sobe(tau, 0, ASSENTA_MS) + 3 * Math.PI * Math.pow(fracao(tau, GANCHO.de, GANCHO.solta), 1.4) + Math.PI * sobe(tau, FIM_DE, FIM_DE + 260)
  const giroE = ataque.giroDe.Left + (assentaE - ataque.giroDe.Left) * sobe(tau, 0, ASSENTA_MS) - Math.PI * sobe(tau, JUNTAS.de, JUNTAS.solta) - Math.PI * sobe(tau, FIM_DE, FIM_DE + 260)

  // a esquerda: a ponta curta no rosto; depois em guarda; depois armando junto da cintura e as duas no peito
  let alvoE: THREE.Vector3
  let miraE: THREE.Vector3 | null = null
  const acertoDaPonta = maoAte(peca, 'Left', rosto, ATE_A_PONTA)
  if (tau < PONTA.solta) alvoE = guarda('Left').lerp(naPeca(PONTA_ARMANDO), sobe(tau, PONTA.de, PONTA.solta))
  else if (tau < PONTA.acerto) alvoE = naPeca(PONTA_ARMANDO).lerp(acertoDaPonta, sobe(tau, PONTA.solta, PONTA.acerto))
  else alvoE = acertoDaPonta.lerp(guarda('Left'), sobe(tau, PONTA.acerto, PONTA.volta))
  if (tau >= PONTA.solta && tau < PONTA.volta) miraE = rosto
  // a direita: o gancho com o bastão na cabeça, de fora pra dentro
  let alvoD: THREE.Vector3
  let miraD: THREE.Vector3 | null = null
  const acertoDoGancho = maoAte(peca, 'Right', ladoDaCabeca, ATE_O_BASTAO)
  if (tau < GANCHO.de) alvoD = guarda('Right')
  else if (tau < GANCHO.solta) alvoD = guarda('Right').lerp(naPeca(GANCHO_ARMANDO), sobe(tau, GANCHO.de, GANCHO.solta))
  else if (tau < GANCHO.acerto) alvoD = naPeca(GANCHO_ARMANDO).lerp(acertoDoGancho, sobe(tau, GANCHO.solta, GANCHO.acerto))
  else alvoD = acertoDoGancho.lerp(naPeca(GANCHO_PASSANDO), sobe(tau, GANCHO.acerto, GANCHO.volta))
  if (tau >= GANCHO.solta && tau < GANCHO.volta) miraD = ladoDaCabeca
  // as duas juntas: armando na cintura, os bastões pra frente, e no peito
  if (tau >= GANCHO.volta) {
    const armando = sobe(tau, JUNTAS.de, JUNTAS.solta)
    const bate = sobe(tau, JUNTAS.solta, JUNTAS.acerto)
    const solta = sobe(tau, JUNTAS.volta, FIM_DE + 200)
    for (const lado of LADOS) {
      const noPeito = peito.clone().addScaledVector(direita, (lado === 'Left' ? -0.045 : 0.045) * vs)
      const deOnde = lado === 'Left' ? alvoE : naPeca(GANCHO_PASSANDO)
      const alvo = deOnde.lerp(naPeca(JUNTAS_ARMANDO[lado]), armando).lerp(maoAte(peca, lado, noPeito, ATE_O_BASTAO), bate).lerp(guarda(lado), solta)
      if (lado === 'Left') alvoE = alvo
      else alvoD = alvo
      if (bate > 0 && solta < 0.5) {
        if (lado === 'Left') miraE = noPeito
        else miraD = noPeito
      }
    }
  }

  // os acertos
  if (g.acertos === 0 && tau >= PONTA.acerto) {
    g.acertos = 1
    g.avisos.aoAcertar(0, rosto, daRainha.clone().negate())
  }
  if (g.acertos === 1 && tau >= GANCHO.acerto) {
    g.acertos = 2
    g.avisos.aoAcertar(1, ladoDaCabeca, direita.clone().negate().add(daRainha.clone().multiplyScalar(-0.5)).normalize())
  }
  if (g.acertos === 2 && tau >= JUNTAS.acerto) {
    g.acertos = 3
    g.avisos.aoGolpeFinal(peito, daRainha.clone().negate())
  }

  // o tronco: torce pra direita na ponta curta (o ombro esquerdo vai), arma pra direita e vira pra esquerda no gancho,
  // e inclina pra frente nas duas juntas
  const torce =
    (0.1 * sobe(tau, PONTA.de, PONTA.solta) - 0.4 * sobe(tau, PONTA.solta, PONTA.acerto) + 0.3 * sobe(tau, PONTA.acerto, PONTA.volta)) +
    (-0.3 * sobe(tau, GANCHO.de, GANCHO.solta) + 0.65 * sobe(tau, GANCHO.solta, GANCHO.acerto) - 0.35 * sobe(tau, GANCHO.acerto, JUNTAS.solta))
  const inclina = 0.06 - 0.12 * sobe(tau, JUNTAS.de, JUNTAS.solta) + 0.36 * sobe(tau, JUNTAS.solta, JUNTAS.acerto) - 0.3 * fim
  return {
    maos: {
      Left: { alvo: alvoE, peso, giro: giroE, mira: miraE },
      Right: { alvo: alvoD, peso, giro: giroD, mira: miraD },
    },
    torce: torce * peso,
    inclina,
  }
}

/** O passo pra frente de cada golpe, somado, desde o começo deles. */
const avancoEm = (tau: number) => AVANCO[0] * sobe(tau, PONTA.solta, PONTA.acerto) + AVANCO[1] * sobe(tau, GANCHO.solta, GANCHO.acerto) + AVANCO[2] * sobe(tau, JUNTAS.solta, JUNTAS.acerto)

function posar(g: Golpe, agora: number) {
  const { peca } = g
  const s = peca.scale.x
  const t = agora - g.inicio
  const ataque = g.ataque && agora >= g.ataque.inicio ? g.ataque : null
  if (ataque) {
    // o passo pra frente de cada golpe
    const tau = agora - ataque.inicio
    peca.position.copy(ataque.base).addScaledVector(FRENTE.clone().transformDirection(peca.matrixWorld).setY(0).normalize(), avancoEm(tau) * s)
    if (tau >= FIM_ATE) g.terminou = true
  }
  peca.updateWorldMatrix(true, true)
  const p = ataque ? pedidoNosGolpes(g, ataque, agora - ataque.inicio) : pedidoNoCaminho(g, t)
  girarTronco(peca, CIMA, p.torce)
  girarTronco(peca, LADO, p.inclina)

  const paraACena = g.cena.matrixWorld.clone().invert()
  const baixo = CIMA.clone().negate()
  for (const lado of LADOS) {
    const mao = g.maos[lado]
    const pedido = p.maos[lado]
    levarBracoAte(peca, lado, pedido.alvo, pedido.peso)
    pedirMao(peca, lado, 'segura')
    // a mão gira pra a ponta curta ir pra onde mira (ou ao longo do antebraço), com o cabo em pé
    const cotovelo = ossoRPG(peca, `${lado}ForeArm`)?.getWorldPosition(new THREE.Vector3())
    const naMao = mao.osso.getWorldPosition(new THREE.Vector3())
    const aoLongo = cotovelo ? naMao.clone().sub(cotovelo).normalize() : FRENTE.clone().transformDirection(peca.matrixWorld)
    const rumo = pedido.mira ? pedido.mira.clone().sub(naMao).normalize() : aoLongo
    let y = baixo.clone().addScaledVector(rumo, -baixo.dot(rumo))
    if (y.lengthSq() < 1e-4) y = FRENTE.clone().transformDirection(peca.matrixWorld)
    y.normalize()
    const desejado = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rumo, y, new THREE.Vector3().crossVectors(rumo, y)))
    const agoraNaMao = new THREE.Quaternion()
    mao.osso.matrixWorld.clone().multiply(mao.naMao).decompose(new THREE.Vector3(), agoraNaMao, new THREE.Vector3())
    const giro = desejado.multiply(agoraNaMao.invert())
    girarOssoNoMundo(mao.osso, new THREE.Quaternion().slerp(giro, pedido.peso))
    // a tonfa solta, girada em volta do cabo
    const matriz = mao.osso.matrixWorld.clone().multiply(mao.naMao).multiply(new THREE.Matrix4().makeRotationY(pedido.giro))
    mao.solta.matrix.copy(paraACena.clone().multiply(matriz))
    mao.solta.matrixWorldNeedsUpdate = true
    // o rastro de luz na ponta do bastão, com ela girando ou batendo
    const ponta = new THREE.Vector3(-BASTAO, 0, 0).applyMatrix4(matriz)
    if (pedido.peso > 0.5 && (!mao.ultimoRastro || mao.ultimoRastro.distanceTo(ponta) > 0.025 * s)) {
      if (mao.ultimoRastro) rastroDeBrilho(g.cena, ponta, g.cor, 0.04 * s, 150)
      mao.ultimoRastro = ponta
    }
  }
}
