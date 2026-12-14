import * as THREE from 'three'
import { geometriaDoElo } from '../pecas/ceifadora'
import { pedirMao } from '../pecas/dedos'
import type { NunchakuDoPeao } from '../pecas/equipamentos'
import { materiaisDaPeca } from '../pecas/materiais'
import type { EspadaRPG } from '../pecas/modelosRPG'
import { BASTAO, bastaoSolto, CORRENTE, elosDaCorrente, LADO_A_LADO, OLHAL, voltaDaCorrenteDobrada } from '../pecas/nunchaku'
import { girarOssoNoMundo, levarBracoAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { cabecaDoCavalo } from '../sensacao/realismo'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { rastroDeBrilho, redemoinhoDeAr } from './efeitosDeAnime'
import { bordaDaVitima } from './lutaSemArma'

// O golpe do Oito Encadeado (pedido do usuário, 14/12). Sacado, o peão o desdobra e vai até a peça girando o bastão
// solto num oito deitado na frente do corpo, uma volta de cada lado, com o rastro de luz desenhando o ∞. Perto, a rajada
// na cabeça dela: um golpe vindo da direita, um da esquerda e o último de cima, que a joga longe. Depois o bastão volta,
// o nunchaku dobra na mão e ele o guarda.
//
// A pose do braço direito vai por cima do clipe (o da corrida, no caminho), desfeita antes dele e refeita depois, como a
// Ceifadora. O nunchaku da mão some e um solto toma o lugar: o primeiro bastão preso na mão (a mão gira pra ele apontar
// pra onde o golpe pede), a corrente de elos instanciados e o segundo bastão na ponta dela, no rumo que o golpe dá. No
// fim os dois trocam de novo.
//
// O primeiro bastão aponta pro meio entre a frente e o segundo, como o pulso de quem gira; o segundo é quem desenha o
// oito e acerta. Os golpes giram o rumo do segundo em volta de um eixo (o de cima nos dois de lado, o do lado no de cima)
// até ele apontar pra cabeça da peça, de onde quer que ela esteja: o golpe acerta mesmo com a cabeça indo pra trás.

/** O desdobrar: o segundo bastão cai da mão. */
const DESDOBRA_MS = 220
/** O oito, desde o começo: no mínimo isso antes dos golpes (chegando antes, ele gira parado um instante). */
const OITO_MINIMO = 720
/** O oito: voltas por segundo (cada volta é um lado) e o tempo pra chegar nessa rapidez. */
const VOLTAS_POR_S = 2.8
const ACELERA_MS = 320
/** O oito: o quanto cada volta se abre pro lado (e pra cima e pra baixo), com a frente valendo 1. */
const ABRE = 0.9

type Lado = 'direita' | 'esquerda' | 'cima'
/** Os três golpes, em ms desde o começo da rajada: a preparação (`de` a `solta`), o golpe (até `acerto`) e a volta. */
const GOLPES: { lado: Lado; de: number; solta: number; acerto: number; volta: number }[] = [
  { lado: 'direita', de: 0, solta: 150, acerto: 260, volta: 370 },
  { lado: 'esquerda', de: 370, solta: 480, acerto: 590, volta: 700 },
  { lado: 'cima', de: 700, solta: 910, acerto: 1040, volta: 1190 },
]
/** O fim: o bastão volta e o nunchaku dobra na mão. */
const DOBRA_DE = 1190
const DOBRA_ATE = 1500

/** De onde o segundo bastão parte em cada golpe: o ângulo em volta do eixo, a partir do rumo da cabeça. */
const PREPARO: Record<Lado, number> = { direita: -2.1, esquerda: 2.1, cima: -2.5 }
/** A mão (no espaço da peça) em cada golpe: armando, no acerto e passando. */
const MAOS: Record<Lado, [THREE.Vector3, THREE.Vector3, THREE.Vector3]> = {
  direita: [new THREE.Vector3(-0.16, 0.62, 0.08), new THREE.Vector3(-0.07, 0.63, 0.18), new THREE.Vector3(-0.03, 0.6, 0.17)],
  esquerda: [new THREE.Vector3(0, 0.63, 0.14), new THREE.Vector3(-0.08, 0.63, 0.18), new THREE.Vector3(-0.14, 0.6, 0.15)],
  cima: [new THREE.Vector3(-0.11, 0.8, 0), new THREE.Vector3(-0.06, 0.72, 0.18), new THREE.Vector3(-0.06, 0.52, 0.17)],
}
/** O tronco em cada golpe: o giro em volta do eixo de cima e a inclinação pra frente, armando e no acerto. */
const TRONCO: Record<Lado, { torce: [number, number]; inclina: [number, number] }> = {
  direita: { torce: [-0.35, 0.25], inclina: [0, 0.08] },
  esquerda: { torce: [0.3, -0.25], inclina: [0, 0.08] },
  cima: { torce: [-0.1, 0], inclina: [-0.18, 0.3] },
}
/** A mão no oito (no espaço da peça) e a outra em guarda. */
const MAO_NO_OITO = new THREE.Vector3(-0.08, 0.58, 0.16)
const OUTRA_EM_GUARDA = new THREE.Vector3(0.08, 0.56, 0.14)
/** Da mão ao meio da cabeça no acerto: o bastão, a corrente e o outro bastão esticados até a borda dela. */
const DA_MAO_A_CABECA = 0.38
/** Quanto a mão pode andar pra frente ou pra trás pra acertar a cabeça onde ela está. */
const AJUSTE_DA_MAO = 0.08
/** Até onde o peão vai: do centro da vítima, a borda dela e isto. */
const ALCANCE = 0.42
const OSSOS = ['Spine', 'Spine1', 'RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand']

const CIMA = new THREE.Vector3(0, 1, 0)
const FRENTE = new THREE.Vector3(0, 0, 1)
const LADO = new THREE.Vector3(1, 0, 0)
const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

export interface AvisosDoNunchaku {
  /** A cada volta do oito (`numero` conta desde 0). */
  aoGirar: (numero: number) => void
  /** Um dos golpes de lado acertou a cabeça (0, o da direita; 1, o da esquerda). `rumo` é pra onde o bastão empurra. */
  aoAcertar: (numero: number, ponto: THREE.Vector3, rumo: THREE.Vector3) => void
  /** O golpe de cima: o que decide. */
  aoGolpeFinal: (ponto: THREE.Vector3, rumo: THREE.Vector3) => void
  /** O nunchaku dobrado de volta na mão: pode guardar. */
  aoTerminar: () => void
}

/** A conta da pele: do referencial do primeiro bastão pro osso da mão, e o rumo da pegada (da mão pra corrente) nele. */
interface Conta {
  espada: EspadaRPG
  mao: THREE.Object3D
  naMao: THREE.Matrix4
  praFora: THREE.Vector3
}

function contaDoNunchaku(peca: THREE.Object3D): Conta | null {
  const nunchaku = peca.userData.nunchakuDoPeao as NunchakuDoPeao | undefined
  const espada = peca.userData.espadaRPG as EspadaRPG | undefined
  const malha = espada?.naMao.find((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh)
  const mao = ossoRPG(peca, 'RightHand')
  if (!nunchaku || !espada || espada.semLamina || !malha || !mao) return null
  const indice = (malha.skeleton.bones as THREE.Object3D[]).indexOf(mao)
  if (indice < 0) return null
  const daPele = malha.skeleton.boneInverses[indice].clone().multiply(malha.bindMatrix)
  const naMao = daPele.clone().multiply(nunchaku.naMao)
  // no referencial do bastão, a corrente fica em -X (o pé) e a mão na ponta: o rumo da pegada pra fora, no osso da mão
  return { espada, mao, naMao, praFora: new THREE.Vector3(-1, 0, 0).transformDirection(naMao) }
}

interface Golpe {
  peca: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.Color
  conta: Conta
  continua: () => boolean
  avisos: AvisosDoNunchaku
  inicio: number
  ossos: OssoSalvo[]
  bastaoA: THREE.Group
  bastaoB: THREE.Group
  corrente: THREE.InstancedMesh
  /** A rajada: a vítima e quando começa (null enquanto ele vai até ela). */
  ataque: { vitima: THREE.Object3D; inicio: number } | null
  /** O rumo do segundo bastão no quadro anterior (no mundo), onde a mão estava (no espaço da peça) e o olhal do
   * primeiro bastão (no mundo), de onde a rajada mira. */
  rumoB: THREE.Vector3 | null
  mao: THREE.Vector3
  olhal: THREE.Vector3 | null
  /** Na rajada: o golpe que está armando e de onde partiram o bastão e a mão. */
  armando: { indice: number; rumo: THREE.Vector3; mao: THREE.Vector3 } | null
  voltas: number
  acertos: number
  ultimoRastro: THREE.Vector3 | null
  terminou: boolean
}
const golpes = new Set<Golpe>()

/** Até onde o peão vai antes da rajada, do centro da vítima. */
export function alcanceDoNunchaku(peca: THREE.Object3D, vitima: THREE.Object3D): number {
  return ALCANCE * peca.scale.x + bordaDaVitima(vitima, peca) * vitima.scale.x
}

/** O peão pode girar o nunchaku: ele vestido e na mão. */
export function podeGirarONunchaku(peca: THREE.Object3D): boolean {
  const conta = contaDoNunchaku(peca)
  return Boolean(conta && conta.espada.fora)
}

/** O que a rajada pede ao lance: começar quando o peão chegar perto. */
export interface NunchakuGirando {
  atacar: (vitima: THREE.Object3D) => void
}

/** Desdobra o nunchaku e começa o oito (o peão já com ele na mão). Devolve null (e não faz nada) se não der. */
export function girarONunchaku(peca: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDoNunchaku): NunchakuGirando | null {
  const conta = contaDoNunchaku(peca)
  if (!conta || !conta.espada.fora) return null
  const materiais = materiaisDaPeca(peca.userData.cor === 'b' ? 'b' : 'w')
  const bastaoA = bastaoSolto(materiais)
  const bastaoB = bastaoSolto(materiais)
  const corrente = new THREE.InstancedMesh(geometriaDoElo(), materiais.coroa, 24)
  corrente.frustumCulled = false
  corrente.castShadow = true
  corrente.count = 0
  for (const bastao of [bastaoA, bastaoB]) bastao.matrixAutoUpdate = false
  cena.add(bastaoA, bastaoB, corrente)
  for (const malha of conta.espada.naMao) malha.visible = false
  peca.userData.poseDeHabilidade = true
  const golpe: Golpe = {
    peca,
    cena,
    cor: new THREE.Color(cor),
    conta,
    continua,
    avisos,
    inicio: agoraDoJogo(),
    ossos: [],
    bastaoA,
    bastaoB,
    corrente,
    ataque: null,
    rumoB: null,
    mao: MAO_NO_OITO.clone(),
    olhal: null,
    armando: null,
    voltas: -1,
    acertos: 0,
    ultimoRastro: null,
    terminou: false,
  }
  golpes.add(golpe)
  return {
    atacar: (vitima) => {
      if (!golpes.has(golpe) || golpe.ataque) return
      golpe.ataque = { vitima, inicio: Math.max(agoraDoJogo(), golpe.inicio + OITO_MINIMO) }
    },
  }
}

/** Os soltos saem e o nunchaku da mão volta. */
function encerrar(g: Golpe) {
  golpes.delete(g)
  for (const objeto of [g.bastaoA, g.bastaoB, g.corrente]) objeto.removeFromParent()
  g.corrente.dispose()
  for (const malha of g.conta.espada.naMao) malha.visible = g.conta.espada.fora
  delete g.peca.userData.poseDeHabilidade
}

/** Antes dos clipes, a cada quadro: tira as poses. */
export function desfazerPosesDosNunchakus() {
  for (const g of golpes) restaurarOssos(g.ossos)
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarNunchakus(agora: number) {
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

/** A cabeça da vítima, onde o bastão acerta (no cavalo, a dele, que vem na frente). */
function cabecaDa(vitima: THREE.Object3D): THREE.Vector3 {
  vitima.updateWorldMatrix(true, true)
  const doCavalo = cabecaDoCavalo(vitima)
  if (doCavalo) return doCavalo
  const cabeca = ossoRPG(vitima, 'Head')
  return cabeca ? cabeca.getWorldPosition(new THREE.Vector3()).addScaledVector(CIMA, 0.04 * vitima.scale.y) : vitima.position.clone().addScaledVector(CIMA, 0.68 * vitima.scale.y)
}

/** O rumo do segundo bastão no oito, no espaço da peça: o oito deitado na frente do corpo, uma volta à direita e uma à
 * esquerda, as duas passando pela frente subindo. */
function rumoNoOito(fase: number): THREE.Vector3 {
  const volta = Math.floor(fase / (Math.PI * 2))
  const psi = fase - volta * Math.PI * 2
  // a direita da peça é -X
  const lado = volta % 2 === 0 ? -1 : 1
  return new THREE.Vector3(lado * ABRE * (1 - Math.cos(psi)), ABRE * Math.sin(psi) - 0.15, 1).normalize()
}

/** A fase do oito no instante `t` desde o começo: começa devagar e chega na rapidez das voltas. */
function faseDoOito(t: number): number {
  const w = (VOLTAS_POR_S * Math.PI * 2) / 1000
  const u = Math.max(0, t - DESDOBRA_MS * 0.5)
  return u < ACELERA_MS ? (w * u * u) / (2 * ACELERA_MS) : w * (u - ACELERA_MS / 2)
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

/** O rumo `de` girado `angulo` em volta de `eixo`. */
const girado = (de: THREE.Vector3, eixo: THREE.Vector3, angulo: number) => de.clone().applyAxisAngle(eixo, angulo)

/** Entre dois rumos, pelo caminho mais curto. */
function entreRumos(a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 {
  const q = new THREE.Quaternion().setFromUnitVectors(a, b)
  return a.clone().applyQuaternion(new THREE.Quaternion().slerp(q, t))
}

/** O que a pose pede neste quadro: o rumo do segundo bastão, a mão, o tronco, o quanto o nunchaku está aberto e o
 * quanto a pose ainda vale. */
interface Pedido {
  rumoB: THREE.Vector3
  mao: THREE.Vector3
  torce: number
  inclina: number
  aberto: number
  peso: number
  outra: number
}

function pedidoNoOito(g: Golpe, t: number): Pedido {
  const { peca } = g
  const fase = faseDoOito(t)
  const rumo = rumoNoOito(fase)
  const voltas = Math.floor(fase / (Math.PI * 2))
  if (voltas > g.voltas && t > DESDOBRA_MS) {
    // o vento de cada volta, no plano dela (a ponta do bastão roda de frente pra peça, do lado da volta)
    const lado = voltas % 2 === 0 ? -1 : 1
    const eixo = FRENTE.clone().transformDirection(peca.matrixWorld)
    redemoinhoDeAr(g.cena, peca.localToWorld(MAO_NO_OITO.clone().add(new THREE.Vector3(0.1 * lado, 0.02, 0.2))), 0.14 * peca.scale.x, fase, lado, 0.6, g.cor, 320, eixo)
    g.avisos.aoGirar(voltas)
    g.voltas = voltas
  }
  // a mão acompanha o oito: vai pro lado da volta e sobe e desce um pouco
  const mao = MAO_NO_OITO.clone().add(new THREE.Vector3(0.035 * rumo.x, 0.025 * rumo.y, 0))
  return { rumoB: rumo.transformDirection(peca.matrixWorld), mao, torce: 0.12 * rumo.x, inclina: 0.05, aberto: sobe(t, 0, DESDOBRA_MS), peso: sobe(t, 0, 200), outra: 0 }
}

function pedidoNaRajada(g: Golpe, t: number, ataque: NonNullable<Golpe['ataque']>, e: THREE.Vector3): Pedido {
  const { peca } = g
  const s = peca.scale.x
  const tau = t - ataque.inicio
  const cabeca = cabecaDa(ataque.vitima)
  const outra = sobe(tau, 0, 200) * (1 - sobe(tau, DOBRA_DE, DOBRA_ATE))
  if (tau >= DOBRA_DE) {
    // o fim: o bastão volta pra baixo e pra frente e dobra na mão, e a mão volta pro clipe
    const u = sobe(tau, DOBRA_DE, DOBRA_ATE)
    const deRumo = g.rumoB ?? FRENTE.clone().transformDirection(peca.matrixWorld)
    return {
      rumoB: entreRumos(deRumo, new THREE.Vector3(0, -0.6, 1).normalize().transformDirection(peca.matrixWorld), sobe(tau, DOBRA_DE, DOBRA_DE + 150)),
      mao: MAOS.cima[2].clone(),
      torce: 0,
      inclina: TRONCO.cima.inclina[1] * (1 - u),
      aberto: 1 - u,
      peso: 1 - u,
      outra,
    }
  }
  let indice = 0
  while (indice + 1 < GOLPES.length && tau >= GOLPES[indice + 1].de) indice++
  const golpe = GOLPES[indice]
  const { lado } = golpe
  if (!g.armando || g.armando.indice !== indice) {
    g.armando = { indice, rumo: (g.rumoB ?? FRENTE.clone().transformDirection(peca.matrixWorld)).clone(), mao: g.mao.clone() }
  }
  // o eixo do golpe: o de cima nos de lado (a direita da peça é -X: o de cima, girado pra trás, leva o bastão pra
  // direita), o do lado no de cima
  const eixo = (lado === 'cima' ? LADO.clone() : CIMA.clone()).transformDirection(peca.matrixWorld)
  // o ponto do acerto: a borda da cabeça do lado de quem vem (no de cima, o alto dela)
  const raio = 0.055 * ataque.vitima.scale.x
  const contato = lado === 'cima' ? cabeca.clone().addScaledVector(CIMA, raio) : cabeca.clone().addScaledVector(e.clone().sub(cabeca).setY(0).normalize(), raio)
  const rumoDoAcerto = contato.clone().sub(e).normalize()
  const preparo = PREPARO[lado]
  const armado = girado(rumoDoAcerto, eixo, preparo)
  let rumoB: THREE.Vector3
  if (tau < golpe.solta) rumoB = entreRumos(g.armando.rumo, armado, sobe(tau, golpe.de, golpe.solta))
  else if (tau < golpe.acerto) {
    // o golpe acelera até o acerto
    const u = fracao(tau, golpe.solta, golpe.acerto)
    rumoB = girado(rumoDoAcerto, eixo, preparo * (1 - u * u))
  } else {
    // nos de lado, o bastão volta um pouco pra onde veio; no de cima, segue pra baixo (a cabeça foi embora)
    const u = fracao(tau, golpe.acerto, golpe.volta)
    rumoB = girado(rumoDoAcerto, eixo, lado === 'cima' ? -0.45 * Math.sign(preparo) * suave(u) : 0.25 * preparo * Math.sin((Math.PI / 2) * u))
  }
  if (g.acertos <= indice && tau >= golpe.acerto) {
    g.acertos = indice + 1
    // pra onde o bastão empurra: o rumo em que a ponta anda no acerto
    const empurra = new THREE.Vector3().crossVectors(eixo, rumoDoAcerto).multiplyScalar(-Math.sign(preparo)).normalize()
    if (lado === 'cima') g.avisos.aoGolpeFinal(contato, empurra)
    else g.avisos.aoAcertar(indice, contato, empurra)
  }
  // a mão: armando, no acerto e passando. No acerto ela anda pra frente ou pra trás, pra o bastão chegar na cabeça
  const [armando, noAcerto, passando] = MAOS[lado]
  let mao: THREE.Vector3
  if (tau < golpe.solta) mao = g.armando.mao.clone().lerp(armando, sobe(tau, golpe.de, golpe.solta))
  else if (tau < golpe.acerto) mao = armando.clone().lerp(noAcerto, sobe(tau, golpe.solta, golpe.acerto))
  else mao = noAcerto.clone().lerp(passando, sobe(tau, golpe.acerto, golpe.volta))
  const ajuste = sobe(tau, golpe.de, golpe.solta) * (1 - sobe(tau, golpe.acerto, golpe.volta))
  if (ajuste > 0) {
    const naPeca = peca.worldToLocal(cabeca.clone())
    const falta = THREE.MathUtils.clamp(naPeca.distanceTo(noAcerto) - DA_MAO_A_CABECA * (ataque.vitima.scale.x / s), -AJUSTE_DA_MAO, AJUSTE_DA_MAO)
    mao.addScaledVector(naPeca.sub(noAcerto).normalize(), falta * ajuste)
  }
  const { torce, inclina } = TRONCO[lado]
  const anterior = indice > 0 ? TRONCO[GOLPES[indice - 1].lado] : { torce: [0, 0], inclina: [0, 0] }
  const arma = sobe(tau, golpe.de, golpe.solta)
  const bate = sobe(tau, golpe.solta, golpe.acerto)
  return {
    rumoB,
    mao,
    torce: anterior.torce[1] + (torce[0] - anterior.torce[1]) * arma + (torce[1] - torce[0]) * bate,
    inclina: anterior.inclina[1] + (inclina[0] - anterior.inclina[1]) * arma + (inclina[1] - inclina[0]) * bate,
    aberto: 1,
    peso: 1,
    outra,
  }
}

function posar(g: Golpe, agora: number) {
  const { peca, conta } = g
  const s = peca.scale.x
  const t = agora - g.inicio
  const ataque = g.ataque && agora >= g.ataque.inicio ? g.ataque : null
  // o olhal do primeiro bastão no quadro anterior (ou na mão, no primeiro): a rajada mira a cabeça dali
  const olhalAntes = g.olhal ?? OLHAL.clone().applyMatrix4(conta.mao.matrixWorld.clone().multiply(conta.naMao))
  const p = ataque ? pedidoNaRajada(g, agora, ataque, olhalAntes) : pedidoNoOito(g, t)
  if (ataque && agora - ataque.inicio >= DOBRA_ATE) g.terminou = true

  // o tronco e os braços
  peca.updateWorldMatrix(true, true)
  girarTronco(peca, CIMA, p.torce * p.peso)
  girarTronco(peca, LADO, p.inclina * p.peso)
  levarBracoAte(peca, 'Right', peca.localToWorld(p.mao.clone()), p.peso)
  if (p.outra > 0.01) levarBracoAte(peca, 'Left', peca.localToWorld(OUTRA_EM_GUARDA.clone()), 0.85 * p.outra)
  pedirMao(peca, 'Right', 'segura')
  if (p.outra > 0.5) pedirMao(peca, 'Left', 'punho')
  g.mao.copy(p.mao)

  // a mão gira pro primeiro bastão apontar pro meio entre a frente e o segundo (com um pouco de cima, pra não se
  // anularem com o segundo pra trás)
  const frente = FRENTE.clone().transformDirection(peca.matrixWorld)
  const rumoA = p.rumoB.clone().add(frente).addScaledVector(CIMA, 0.3).normalize()
  const agoraFora = conta.praFora.clone().transformDirection(conta.mao.matrixWorld)
  girarOssoNoMundo(conta.mao, new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(agoraFora, rumoA), p.peso))

  // o primeiro bastão, na mão
  const matrizA = conta.mao.matrixWorld.clone().multiply(conta.naMao)
  const paraACena = g.cena.matrixWorld.clone().invert()
  g.bastaoA.matrix.copy(paraACena.clone().multiply(matrizA))
  g.bastaoA.matrixWorldNeedsUpdate = true
  const olhalA = OLHAL.clone().applyMatrix4(matrizA)
  g.olhal = olhalA

  // o segundo: dobrado ao lado do primeiro, ou na ponta da corrente no rumo pedido
  const dobrado = matrizA.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, LADO_A_LADO))
  const olhalB = olhalA.clone().addScaledVector(p.rumoB, CORRENTE * s)
  const peB = olhalB.clone().addScaledVector(p.rumoB, -OLHAL.x * s)
  const y = new THREE.Vector3().crossVectors(p.rumoB, Math.abs(p.rumoB.y) > 0.9 ? FRENTE : CIMA).normalize()
  const giroB = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(p.rumoB, y, new THREE.Vector3().crossVectors(p.rumoB, y)))
  const deDobrado = { pe: new THREE.Vector3(), giro: new THREE.Quaternion() }
  dobrado.decompose(deDobrado.pe, deDobrado.giro, new THREE.Vector3())
  const matrizB = new THREE.Matrix4().compose(deDobrado.pe.lerp(peB, p.aberto), deDobrado.giro.slerp(giroB, p.aberto), new THREE.Vector3(s, s, s))
  g.bastaoB.matrix.copy(paraACena.clone().multiply(matrizB))
  g.bastaoB.matrixWorldNeedsUpdate = true
  g.rumoB = p.rumoB.clone()

  // a corrente: a volta de dobrado, esticando até a linha entre os olhais (caída um pouco no meio)
  const fimDaCorrente = OLHAL.clone().applyMatrix4(matrizB)
  const volta = voltaDaCorrenteDobrada(12).map((ponto) => ponto.applyMatrix4(matrizA))
  const pontos = volta.map((ponto, i) => {
    const f = i / (volta.length - 1)
    const reta = olhalA.clone().lerp(fimDaCorrente, f).addScaledVector(CIMA, -0.012 * s * 4 * f * (1 - f))
    return ponto.lerp(reta, p.aberto)
  })
  const elos = elosDaCorrente(pontos)
  const n = Math.min(24, elos.length)
  for (let i = 0; i < n; i++) g.corrente.setMatrixAt(i, paraACena.clone().multiply(elos[i]))
  g.corrente.count = n
  g.corrente.instanceMatrix.needsUpdate = true

  // o rastro de luz na ponta do segundo, com ele aberto e andando
  const ponta = new THREE.Vector3(BASTAO, 0, 0).applyMatrix4(matrizB)
  if (p.aberto > 0.6 && p.peso > 0.5 && (!g.ultimoRastro || g.ultimoRastro.distanceTo(ponta) > 0.012 * s)) {
    rastroDeBrilho(g.cena, ponta, g.cor, 0.045 * s, 170)
    g.ultimoRastro = ponta
  }
}
