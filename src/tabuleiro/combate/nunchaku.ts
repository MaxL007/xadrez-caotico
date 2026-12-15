import * as THREE from 'three'
import { geometriaDoElo } from '../pecas/ceifadora'
import { pedirMao } from '../pecas/dedos'
import type { NunchakuDoPeao } from '../pecas/equipamentos'
import { materiaisDaPeca } from '../pecas/materiais'
import type { EspadaRPG } from '../pecas/modelosRPG'
import { BASTAO, bastaoSolto, CORRENTE, elosDaCorrente, LADO_A_LADO, OLHAL, voltaDaCorrenteDobrada } from '../pecas/nunchaku'
import { girarOssoNoMundo, levarBracoAte, levarPernaAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { acaso, QUADRO_EM_DOIS, rastroDeBrilho, redemoinhoDeAr } from './efeitosDeAnime'
import { bordaDaVitima } from './lutaSemArma'
import { dobrarAsPernas, medirPernasDoCavalo, posturaDoCavalo, type PernasDoCavalo } from './pernasDoCavalo'

// O golpe do Nunchaku (pedido do usuário, 14/12, refeito em 15/12). Sacado, o peão o põe na guarda das artes marciais:
// a mão direita segura um bastão atravessado na frente do peito e o outro fica preso embaixo do braço esquerdo, a mão
// esquerda em guarda; vai até a peça assim. Perto, três golpes, com o corpo todo acompanhando o nunchaku:
// 1. solta o bastão de baixo do braço e, agachando, bate de cima pra baixo vindo da direita, embaixo da costela: o
//    choque (a peça se encolhe e leva a mão à costela). No cavalo, nas patas da frente: elas dobram até os joelhos
//    baterem no chão, o cavalo fica inclinado pra frente e o cavaleiro, exposto, balança tentando se manter firme;
// 2. o bastão rebate na peça, passa por cima da cabeça do peão pro outro lado e vem de revés, no alto da costela: a
//    peça (ou o cavaleiro) cambaleia;
// 3. a finalização: o bastão rebate de novo e passa por cima da cabeça pra direita; o peão gira o corpo inteiro com o
//    nunchaku esticado atrás e acerta a cabeça vindo da direita; a peça voa uma casa, do jeito que estava (o cavalo
//    ainda inclinado nos joelhos), e a pose dela se desfaz no começo do voo.
// Entre os golpes o bastão nunca passa por dentro da peça nem na frente dela.
// No fim, um oito rápido com o rastro de luz e o bastão volta pra baixo do braço: a guarda de novo, um instante parado,
// e o nunchaku dobra na mão pra ser guardado.
//
// A pose vai por cima do clipe (o da corrida, no caminho), desfeita antes dele e refeita depois, como a Ceifadora; a da
// vítima também, até o golpe final (daí o nocaute cuida dela, e a nossa some em `DESFAZ_NO_VOO`). O nunchaku da mão
// some e um solto toma o lugar: o primeiro bastão preso na mão (a mão gira pra ele apontar pra onde a pose pede), a
// corrente de elos instanciados e o segundo bastão na ponta dela, reto, no rumo que o golpe dá. Cada golpe gira o rumo do segundo em volta de um eixo até ele
// apontar pro ponto do acerto, de onde quer que ele esteja: acerta mesmo com a peça indo pra trás.

/** A guarda: o segundo bastão vai pra baixo do braço (ms desde que o peão sacou), e o mínimo dela antes dos golpes. */
const GUARDA_MS = 380
const GUARDA_MINIMA = 480

/** Os instantes do ataque (ms desde o começo dele): cada golpe arma (até `solta`), bate (até `acerto`) e passa (até
 * `volta`); o giro do corpo vai do fim do segundo ao acerto do terceiro; depois o oito, o bastão de volta pra baixo do
 * braço (`pega` a `pegou`), a guarda parada e o nunchaku dobrando (`firme` a `fim`). */
const T = {
  solta1: 230,
  acerto1: 380,
  volta1: 500,
  solta2: 650,
  acerto2: 770,
  volta2: 870,
  solta3: 1260,
  acerto3: 1350,
  volta3: 1470,
  pega: 1960,
  pegou: 2150,
  firme: 2560,
  fim: 2820,
}
const GOLPES = [
  { de: 0, solta: T.solta1, acerto: T.acerto1, volta: T.volta1 },
  { de: T.volta1, solta: T.solta2, acerto: T.acerto2, volta: T.volta2 },
  { de: T.volta2, solta: T.solta3, acerto: T.acerto3, volta: T.volta3 },
]
/** De onde o segundo bastão parte em cada golpe: o ângulo em volta do eixo do golpe, a partir do rumo do acerto (o
 * primeiro e o terceiro vêm da direita, o segundo da esquerda), e o quanto passa do acerto. */
const PREPARO = [-2.1, 2.1, -2.1]
/** Depois do acerto: os dois primeiros rebatem na peça e voltam um pouco pra onde vieram; o terceiro passa (ela voa). */
const REBOTE = 0.45
/** Quanto a pose da vítima leva pra se desfazer depois de solta pro voo (ms). */
const DESFAZ_NO_VOO = 220
const PASSA = 0.7
/** O oito do fim: voltas por segundo e o quanto cada volta se abre pro lado. */
const VOLTAS_DO_OITO = 4
const ABRE = 0.9

/** A guarda, no espaço da peça: o primeiro bastão atravessado no peito, da mão direita pra esquerda, e o segundo pra trás,
 * embaixo do braço esquerdo. */
const GUARDA_A = new THREE.Vector3(0.88, 0.08, -0.48).normalize()
const GUARDA_B = new THREE.Vector3(0.24, -0.08, -0.97).normalize()
const MAO_NA_GUARDA = new THREE.Vector3(-0.04, 0.48, 0.15)
/** A mão esquerda em guarda na frente do peito, o antebraço pra frente: o cotovelo desce junto ao corpo
 * (`COTOVELO_NA_GUARDA`) e o braço prende o bastão na axila. */
const OUTRA_NA_GUARDA = new THREE.Vector3(0.12, 0.5, 0.15)
const COTOVELO_NA_GUARDA = new THREE.Vector3(0.25, -1, -0.15)
/** O cotovelo esquerdo nos golpes: pra fora e pra baixo, como o de sempre. */
const COTOVELO_SOLTO = new THREE.Vector3(1, -0.8, -0.4)
/** No giro do corpo, o segundo bastão vai esticado atrás da mão (no espaço da peça). */
const ATRAS_NO_GIRO = new THREE.Vector3(-0.72, 0.05, -0.7).normalize()
/** Da mão ao ponto do acerto, com o bastão, a corrente e o outro bastão esticados. */
const DA_MAO_AO_ACERTO = 0.29
/** Quanto a mão pode andar pra frente ou pra trás pra acertar onde o ponto está, e até onde o peão avança. */
const AJUSTE_DA_MAO = 0.07
const AVANCO_MAXIMO = 0.3
/** Até onde o peão vai antes dos golpes: do centro da vítima, a borda dela e isto. */
const ALCANCE = 0.42

const OSSOS = ['Spine', 'Spine1', 'Neck', 'RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']
const OSSOS_DA_VITIMA = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand']
const OSSOS_DO_CAVALO = ['Pata_DD', 'Canela_DD', 'Pata_DE', 'Canela_DE', 'Pata_TD', 'Canela_TD', 'Pata_TE', 'Canela_TE', 'Pescoco']

const CIMA = new THREE.Vector3(0, 1, 0)
const FRENTE = new THREE.Vector3(0, 0, 1)
const LADO = new THREE.Vector3(1, 0, 0)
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
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** O corpo do peão no ataque: o giro do tronco (pra esquerda, positivo), a inclinação pra frente, o quanto agacha e as
 * duas mãos (no espaço da peça). No cavalo, o primeiro golpe é bem mais baixo, nas patas. */
function trilhasDoCorpo(cavalo: boolean) {
  // entre os golpes, o nunchaku passa por cima da cabeça: a mão sobe no meio do caminho
  const porCima1 = (T.volta1 + T.solta2) / 2
  const porCima2 = T.volta2 + 110
  return {
    torce: [[0, 0.15], [T.solta1, -0.55], [T.acerto1, 0.35], [T.volta1, 0.3], [porCima1, 0.45], [T.solta2, 0.55], [T.acerto2, -0.3], [T.volta2, -0.3], [T.solta3, -0.35], [T.acerto3, 0.4], [T.volta3, 0.5], [T.volta3 + 160, 0], [T.pega, 0], [T.pegou, 0.15], [T.firme, 0.15], [T.fim, 0]] as Chave<number>[],
    inclina: [[0, 0.05], [T.solta1, 0.12], [T.acerto1, cavalo ? 0.42 : 0.3], [T.volta1, cavalo ? 0.32 : 0.24], [porCima1, 0.02], [T.solta2, 0.08], [T.acerto2, 0.18], [T.volta2, 0.14], [porCima2, 0], [T.solta3, -0.05], [T.acerto3, 0.28], [T.volta3, 0.2], [T.volta3 + 200, 0.05], [T.firme, 0.05], [T.fim, 0]] as Chave<number>[],
    agacha: [[0, 0.03], [T.solta1, 0.06], [T.acerto1, cavalo ? 0.15 : 0.1], [T.volta1, cavalo ? 0.12 : 0.08], [porCima1, 0.03], [T.solta2, 0.04], [T.acerto2, 0.05], [T.volta2, 0.05], [porCima2, 0.02], [T.solta3, 0.02], [T.acerto3, 0.08], [T.volta3, 0.07], [T.volta3 + 250, 0.03], [T.pegou, 0.06], [T.firme, 0.05], [T.fim, 0]] as Chave<number>[],
    mao: [
      [0, MAO_NA_GUARDA],
      [T.solta1, cavalo ? v(-0.2, 0.55, 0.05) : v(-0.21, 0.6, 0.02)],
      [T.acerto1, cavalo ? v(-0.04, 0.33, 0.24) : v(-0.05, 0.44, 0.22)],
      [T.volta1, cavalo ? v(-0.07, 0.36, 0.2) : v(-0.08, 0.47, 0.2)],
      [porCima1, v(-0.02, 0.76, 0.08)],
      [T.solta2, v(0.08, 0.6, 0.1)],
      [T.acerto2, v(-0.03, 0.56, 0.22)],
      [T.volta2, v(0, 0.58, 0.18)],
      [porCima2, v(-0.05, 0.78, 0.04)],
      [T.volta2 + 230, v(-0.22, 0.62, 0)],
      [T.solta3, v(-0.22, 0.64, 0)],
      [T.acerto3, v(-0.05, 0.62, 0.22)],
      [T.volta3, v(0.05, 0.56, 0.18)],
      [T.volta3 + 120, v(-0.08, 0.56, 0.16)],
      [T.pega, v(-0.08, 0.52, 0.16)],
      [T.pegou, MAO_NA_GUARDA],
    ] as Chave<THREE.Vector3>[],
    outra: [
      [0, OUTRA_NA_GUARDA],
      [T.solta1, v(0.1, 0.52, 0.14)],
      [T.acerto1, v(0.13, 0.45, -0.03)],
      [T.volta1, v(0.12, 0.48, 0.04)],
      [porCima1, v(0.11, 0.52, 0.08)],
      [T.solta2, v(0.12, 0.5, 0.06)],
      [T.acerto2, v(0.11, 0.5, 0.02)],
      [T.volta2, v(0.1, 0.52, 0.08)],
      [porCima2, v(0.08, 0.5, 0.06)],
      [T.solta3, v(0.12, 0.55, 0.12)],
      [T.acerto3, v(0.13, 0.46, -0.04)],
      [T.volta3, v(0.1, 0.5, 0.06)],
      [T.volta3 + 120, v(0.08, 0.55, 0.14)],
      [T.pega, v(0.13, 0.56, 0.1)],
      [T.pegou, OUTRA_NA_GUARDA],
    ] as Chave<THREE.Vector3>[],
  }
}

export interface AvisosDoNunchaku {
  /** O bastão sai de baixo do braço, e cada giro dele com força (`numero` conta desde 0). */
  aoGirar: (numero: number) => void
  /** O primeiro golpe (0, embaixo da costela, ou nas patas do cavalo) ou o segundo (1, no alto da costela). `rumo` é pra
   * onde o bastão empurra. */
  aoAcertar: (numero: number, ponto: THREE.Vector3, rumo: THREE.Vector3, nasPatas: boolean) => void
  /** Os joelhos do cavalo batem no chão. */
  aoAjoelhar: (onde: THREE.Vector3) => void
  /** O golpe na cabeça: o que decide. `rumo` é pra onde a peça voa. */
  aoGolpeFinal: (ponto: THREE.Vector3, rumo: THREE.Vector3) => void
  /** O bastão volta pra baixo do braço. */
  aoPegar: () => void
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

/** A vítima nos golpes: onde e como estava antes do primeiro (as reações vão por cima disso) e as pernas, no cavalo. */
interface Vitima {
  peca: THREE.Object3D
  base: THREE.Vector3
  giro: THREE.Quaternion
  escala: THREE.Vector3
  pernas: PernasDoCavalo | null
  ossos: OssoSalvo[]
  /** Depois do golpe final, o nocaute cuida dela. */
  solta: boolean
  ajoelhou: boolean
  /** Onde o primeiro golpe acertou, no espaço dela (a mão vai ali). */
  doiAqui: THREE.Vector3 | null
}

interface Ataque {
  vitima: THREE.Object3D
  inicio: number
  /** Onde e como o peão estava ao começar: o avanço e o giro do corpo vão por cima disso. */
  base: THREE.Vector3
  giro: THREE.Quaternion
  /** A direita e a frente do peão no chão, ao começar. */
  direita: THREE.Vector3
  frente: THREE.Vector3
  cavalo: boolean
  corpo: ReturnType<typeof trilhasDoCorpo>
  /** O avanço do peão no acerto de cada golpe (medido quando ele arma), e o de antes do primeiro. */
  avancos: number[]
  /** O rumo do acerto de cada golpe (do olhal ao ponto), refeito a cada quadro até o acerto. */
  rumos: (THREE.Vector3 | null)[]
  /** O rumo do segundo bastão quando cada trecho começou. */
  deRumo: Map<string, THREE.Vector3>
  alvo: Vitima | null
  /** Os giros com força já avisados, e as voltas do oito do fim. */
  giros: number
  voltasDoOito: number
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
  ataque: Ataque | null
  /** O rumo do segundo bastão no quadro anterior e o olhal do primeiro (no mundo), de onde os golpes miram. */
  rumoB: THREE.Vector3 | null
  olhal: THREE.Vector3 | null
  acertos: number
  ultimoRastro: THREE.Vector3 | null
  terminou: boolean
}
const golpes = new Set<Golpe>()

/** Até onde o peão vai antes dos golpes, do centro da vítima. */
export function alcanceDoNunchaku(peca: THREE.Object3D, vitima: THREE.Object3D): number {
  return ALCANCE * peca.scale.x + bordaDaVitima(vitima, peca) * vitima.scale.x
}

/** O que os golpes pedem ao lance: começar quando o peão chegar perto. */
export interface NunchakuNaGuarda {
  atacar: (vitima: THREE.Object3D) => void
}

/** Põe o nunchaku na guarda (o peão já com ele na mão). Devolve null (e não faz nada) se não der. */
export function empunharONunchaku(peca: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDoNunchaku): NunchakuNaGuarda | null {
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
    olhal: null,
    acertos: 0,
    ultimoRastro: null,
    terminou: false,
  }
  golpes.add(golpe)
  return {
    atacar: (vitima) => {
      if (!golpes.has(golpe) || golpe.ataque) return
      const cavalo = Boolean(ossoRPG(vitima, 'Pata_DD'))
      peca.updateWorldMatrix(true, false)
      const frente = FRENTE.clone().transformDirection(peca.matrixWorld).setY(0).normalize()
      golpe.ataque = {
        vitima,
        inicio: Math.max(agoraDoJogo(), golpe.inicio + GUARDA_MINIMA),
        base: peca.position.clone(),
        giro: peca.quaternion.clone(),
        direita: new THREE.Vector3().crossVectors(frente, CIMA).normalize(),
        frente,
        cavalo,
        corpo: trilhasDoCorpo(cavalo),
        avancos: [0],
        rumos: [null, null, null],
        deRumo: new Map(),
        alvo: null,
        giros: 0,
        voltasDoOito: 0,
      }
    },
  }
}

/** Os soltos saem, o nunchaku da mão volta e a vítima fica como estava (se o golpe parou no meio). */
function encerrar(g: Golpe) {
  golpes.delete(g)
  for (const objeto of [g.bastaoA, g.bastaoB, g.corrente]) objeto.removeFromParent()
  g.corrente.dispose()
  for (const malha of g.conta.espada.naMao) malha.visible = g.conta.espada.fora
  delete g.peca.userData.poseDeHabilidade
  const alvo = g.ataque?.alvo
  if (alvo && !alvo.solta) {
    restaurarOssos(alvo.ossos)
    alvo.peca.position.copy(alvo.base)
    alvo.peca.quaternion.copy(alvo.giro)
    alvo.peca.scale.copy(alvo.escala)
    delete alvo.peca.userData.poseDeHabilidade
  }
}

/** Antes dos clipes, a cada quadro: tira as poses (a da vítima também, até ela ser solta pro nocaute). */
export function desfazerPosesDosNunchakus() {
  for (const g of golpes) {
    restaurarOssos(g.ossos)
    const alvo = g.ataque?.alvo
    if (alvo) {
      restaurarOssos(alvo.ossos)
      alvo.ossos = []
    }
  }
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarNunchakus(agora: number) {
  for (const g of [...golpes]) {
    if (!g.continua() || !g.peca.parent) {
      encerrar(g)
      continue
    }
    g.ossos = salvarOssos(g.peca, OSSOS)
    const ataque = g.ataque && agora >= g.ataque.inicio ? g.ataque : null
    if (ataque) posarVitima(ataque, agora - ataque.inicio, agora, g)
    posar(g, agora, ataque)
    if (g.terminou) {
      encerrar(g)
      g.avisos.aoTerminar()
    }
  }
}

// --- a vítima: o choque, o cambaleio e, no cavalo, as patas cedendo ---------------------------------------------------

/** Inclina o osso pro alto dele ir na direção `rumo` (no chão, no mundo). */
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

function posarVitima(a: Ataque, tau: number, agora: number, g: Golpe) {
  const { vitima } = a
  // pega a vítima logo antes do primeiro acerto: até lá ela pode estar terminando de virar pro peão
  if (!a.alvo) {
    if (tau < T.acerto1 - 40) return
    vitima.updateWorldMatrix(true, true)
    a.alvo = { peca: vitima, base: vitima.position.clone(), giro: vitima.quaternion.clone(), escala: vitima.scale.clone(), pernas: a.cavalo ? medirPernasDoCavalo(vitima) : null, ossos: [], solta: false, ajoelhou: false, doiAqui: null }
    vitima.userData.poseDeHabilidade = true
  }
  const alvo = a.alvo
  // solta pro voo, a pose desfaz aos poucos por cima do corpo largado (sem o lugar nem o giro, que são do voo): o cavalo
  // não fica de pé de uma vez
  const fica = alvo.solta ? 1 - sobe(tau, T.acerto3, T.acerto3 + DESFAZ_NO_VOO) : 1
  if (fica <= 0) return
  alvo.ossos = salvarOssos(vitima, alvo.pernas ? [...OSSOS_DA_VITIMA, ...OSSOS_DO_CAVALO] : OSSOS_DA_VITIMA)
  const vs = alvo.escala.y
  const t1 = tau - T.acerto1
  const t2 = tau - T.acerto2
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const treme = acaso(desenho + 17) - 0.5
  const { direita, frente } = a
  const esquerda = direita.clone().negate()
  const paraOPeao = frente.clone().negate()
  // o cambaleio do segundo golpe: o empurrão e o balanço que vai sumindo
  const tonto = t2 < 0 ? 0 : sobe(t2, 0, 90) * (1 - 0.35 * sobe(t2, 300, 650)) * fica
  const balanco = t2 < 0 ? 0 : Math.sin(t2 / 85) * Math.exp(-t2 / 450) * fica

  if (alvo.pernas) {
    // o cavalo: as da frente cedem de uma vez com o golpe e quicam um pouco nos joelhos
    const ajoelha = t1 < 0 ? 0 : sobe(t1, 0, 150) * (1 - 0.1 * Math.sin(Math.PI * fracao(t1, 150, 340))) * fica
    const postura = posturaDoCavalo(alvo.pernas, 0.92 * ajoelha, 0)
    if (!alvo.solta) {
      vitima.position.copy(alvo.base).setY(alvo.base.y - postura.desce * vs)
      vitima.quaternion.copy(alvo.giro).multiply(new THREE.Quaternion().setFromAxisAngle(LADO, postura.inclina))
    }
    vitima.updateWorldMatrix(true, true)
    const lado = LADO.clone().transformDirection(vitima.matrixWorld)
    dobrarAsPernas(vitima, postura, lado, 0.06 * treme * ajoelha)
    // inclinado, ele ergue a cabeça (senão o focinho ia no chão)
    const pescoco = ossoRPG(vitima, 'Pescoco')
    if (pescoco) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(lado, -0.8 * postura.inclina))
    if (!alvo.ajoelhou && t1 >= 150) {
      alvo.ajoelhou = true
      const joelhos = ['Canela_DD', 'Canela_DE'].map((nome) => noMundo(vitima, nome)).filter((p): p is THREE.Vector3 => Boolean(p))
      const meio = joelhos.reduce((soma, p) => soma.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, joelhos.length))
      g.avisos.aoAjoelhar(meio.setY(alvo.base.y))
    }
    // o cavaleiro tenta se manter firme: as costas voltam pra trás contra a inclinação, os braços abrem pro equilíbrio
    // e ele balança de um lado pro outro, tremendo
    const firme = ajoelha
    const frenteDoCavalo = FRENTE.clone().transformDirection(vitima.matrixWorld).setY(0).normalize()
    const ladoDoCavalo = new THREE.Vector3().crossVectors(CIMA, frenteDoCavalo).normalize()
    const quadril = ossoRPG(vitima, 'Spine')
    if (quadril && firme > 0) girarOssoNoMundo(quadril, new THREE.Quaternion().setFromAxisAngle(lado, -0.6 * postura.inclina))
    const balancaNaSela = t1 < 0 ? 0 : (0.16 * Math.sin(t1 / 110) * Math.exp(-t1 / 1100) + 0.05 * treme) * firme
    inclinarPara(vitima, 'Spine1', ladoDoCavalo, balancaNaSela)
    inclinarPara(vitima, 'Spine2', direita, 0.3 * tonto + 0.14 * balanco)
    inclinarPara(vitima, 'Head', direita, 0.3 * tonto + 0.2 * balanco)
    for (const [nome, sinal] of [
      ['Left', 1],
      ['Right', -1],
    ] as const) {
      const ombro = noMundo(vitima, `${nome}Arm`)
      if (!ombro) continue
      const fora = ladoDoCavalo.clone().multiplyScalar(sinal)
      const alvoDaMao = ombro.addScaledVector(fora, 0.17 * vs).addScaledVector(CIMA, (0.03 + 0.04 * tonto * sinal) * vs).addScaledVector(frenteDoCavalo, 0.03 * vs)
      levarBracoAte(vitima, nome, alvoDaMao, 0.8 * firme, new THREE.Vector3(sinal, -0.5, -0.5))
    }
    if (firme > 0.3) pedirMao(vitima, 'ambas', 'aberta')
    return
  }

  // a peça: o choque do primeiro (encolhe pro lado da costela, se curva e leva a mão lá) e o cambaleio do segundo
  const dor = t1 < 0 ? 0 : (t1 < 70 ? sobe(t1, 0, 70) : 1 - 0.35 * sobe(t1, 70, 320)) * (1 - 0.5 * sobe(t2, 0, 220)) * fica
  const empurrao = esquerda
    .clone()
    .multiplyScalar(0.035 * sobe(t1, 0, 80))
    .addScaledVector(frente, 0.02 * sobe(t1, 0, 80) + 0.04 * sobe(t2, 0, 140))
    .addScaledVector(direita, 0.09 * sobe(t2, 0, 140))
  if (!alvo.solta) {
    vitima.position.copy(alvo.base).addScaledVector(empurrao, vs)
    vitima.quaternion.copy(alvo.giro)
  }
  vitima.updateWorldMatrix(true, true)
  const tremor = 0.04 * treme * Math.max(dor, tonto)
  inclinarPara(vitima, 'Spine', paraOPeao, 0.22 * dor + tremor)
  inclinarPara(vitima, 'Spine1', direita, 0.2 * dor)
  inclinarPara(vitima, 'Spine2', direita, 0.1 * dor)
  inclinarPara(vitima, 'Spine', direita, 0.16 * tonto + 0.12 * balanco)
  inclinarPara(vitima, 'Neck', paraOPeao, 0.2 * dor)
  inclinarPara(vitima, 'Head', direita, 0.3 * tonto + 0.22 * balanco + tremor)
  // o braço do lado do golpe vai à costela; no cambaleio, os dois abrem tentando o equilíbrio
  const ladoDoChoque = (noMundo(vitima, 'LeftArm')?.dot(direita) ?? 0) > (noMundo(vitima, 'RightArm')?.dot(direita) ?? 0) ? 'Left' : 'Right'
  if (alvo.doiAqui && dor > 0.01) {
    const naCostela = vitima.localToWorld(alvo.doiAqui.clone()).addScaledVector(direita, -0.02 * vs)
    levarBracoAte(vitima, ladoDoChoque, naCostela, 0.85 * dor * (1 - 0.6 * tonto))
  }
  for (const [nome, sinal] of [
    ['Left', 1],
    ['Right', -1],
  ] as const) {
    const ombro = noMundo(vitima, `${nome}Arm`)
    if (!ombro || tonto < 0.01) continue
    const fora = vitima.localToWorld(new THREE.Vector3(sinal, 0, 0)).sub(vitima.getWorldPosition(new THREE.Vector3())).setY(0).normalize()
    levarBracoAte(vitima, nome, ombro.addScaledVector(fora, 0.16 * vs).addScaledVector(CIMA, 0.04 * vs).addScaledVector(paraOPeao, 0.03 * vs), 0.7 * tonto, new THREE.Vector3(sinal, -0.5, -0.5))
  }
  if (Math.max(dor, tonto) > 0.3) pedirMao(vitima, 'ambas', 'aberta')
}

// --- o peão: o corpo e o nunchaku ------------------------------------------------------------------------------------

/** Onde cada golpe acerta: embaixo da costela (ou o joelho da pata da frente do cavalo, do lado direito do peão), no
 * alto da costela do outro lado e na cabeça, do lado direito do peão. */
function pontoDoAcerto(a: Ataque, numero: number): THREE.Vector3 {
  const { vitima, direita, frente } = a
  vitima.updateWorldMatrix(true, true)
  const vs = vitima.scale.y
  const paraOPeao = frente.clone().negate()
  if (numero === 0 && a.cavalo) {
    const joelhos = ['Canela_DD', 'Canela_DE'].map((nome) => noMundo(vitima, nome)).filter((p): p is THREE.Vector3 => Boolean(p))
    const joelho = joelhos.sort((p, q) => q.dot(direita) - p.dot(direita))[0]
    if (joelho) return joelho.addScaledVector(CIMA, 0.03 * vs).addScaledVector(direita, 0.025 * vs).addScaledVector(paraOPeao, 0.02 * vs)
  }
  const ossos = ['Spine1', 'Spine2', 'Head']
  const centro = noMundo(vitima, ossos[numero]) ?? vitima.position.clone().addScaledVector(CIMA, [0.45, 0.54, 0.68][numero] * vs)
  if (numero === 0) return centro.addScaledVector(CIMA, -0.012 * vs).addScaledVector(direita, 0.08 * vs).addScaledVector(paraOPeao, 0.03 * vs)
  if (numero === 1) return centro.addScaledVector(direita, -0.08 * vs).addScaledVector(paraOPeao, 0.03 * vs)
  return centro.addScaledVector(CIMA, 0.04 * vs).addScaledVector(direita, 0.055 * vs)
}

/** O eixo de cada golpe (no mundo): o primeiro de cima pra baixo na diagonal, o segundo reto, o terceiro um pouco
 * descendo. */
function eixoDoGolpe(numero: number, frente: THREE.Vector3): THREE.Vector3 {
  return CIMA.clone()
    .addScaledVector(frente, [0.45, 0, 0.15][numero])
    .normalize()
}

/** O rumo `de` girado `angulo` em volta de `eixo`. */
const girado = (de: THREE.Vector3, eixo: THREE.Vector3, angulo: number) => de.clone().applyAxisAngle(eixo, angulo)

/** Entre dois rumos, pelo caminho mais curto. */
function entreRumos(a: THREE.Vector3, b: THREE.Vector3, t: number): THREE.Vector3 {
  const q = new THREE.Quaternion().setFromUnitVectors(a, b)
  return a.clone().applyQuaternion(new THREE.Quaternion().slerp(q, t))
}

/** De um rumo a outro dando a volta em torno de `eixo` no `sentido` pedido (1, pela regra da mão direita), a altura ao
 * longo do eixo indo junto: o bastão passa por fora, não pelo caminho mais curto (que às vezes atravessa o corpo). */
function pelaVolta(de: THREE.Vector3, para: THREE.Vector3, eixo: THREE.Vector3, sentido: 1 | -1, u: number): THREE.Vector3 {
  const noPlano = (r: THREE.Vector3) => r.clone().addScaledVector(eixo, -r.dot(eixo))
  const a = noPlano(de)
  const b = noPlano(para)
  if (a.lengthSq() < 1e-6 || b.lengthSq() < 1e-6) return entreRumos(de, para, u)
  a.normalize()
  b.normalize()
  let angulo = Math.atan2(new THREE.Vector3().crossVectors(a, b).dot(eixo), a.dot(b))
  if (sentido > 0 && angulo < 0) angulo += Math.PI * 2
  if (sentido < 0 && angulo > 0) angulo -= Math.PI * 2
  const altura = THREE.MathUtils.lerp(de.dot(eixo), para.dot(eixo), u)
  return a
    .applyAxisAngle(eixo, angulo * u)
    .multiplyScalar(Math.sqrt(Math.max(0, 1 - altura * altura)))
    .addScaledVector(eixo, altura)
    .normalize()
}

/** O rumo do segundo bastão no oito do fim, no espaço da peça: uma volta à direita e uma à esquerda, as duas passando
 * pela frente subindo. */
function rumoNoOito(fase: number): THREE.Vector3 {
  const volta = Math.floor(fase / (Math.PI * 2))
  const psi = fase - volta * Math.PI * 2
  // a direita da peça é -X
  const lado = volta % 2 === 0 ? -1 : 1
  return new THREE.Vector3(lado * ABRE * (1 - Math.cos(psi)), ABRE * Math.sin(psi) - 0.15, 1).normalize()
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

/** O avanço que leva a mão do acerto a `DA_MAO_AO_ACERTO` do ponto: na base do ataque, ao longo da frente. */
function avancoPara(a: Ataque, ponto: THREE.Vector3, mao: THREE.Vector3, s: number): number {
  const base = new THREE.Matrix4().compose(a.base, a.giro, new THREE.Vector3(s, s, s))
  const d = ponto.clone().applyMatrix4(base.invert()).sub(mao)
  const L = DA_MAO_AO_ACERTO
  const disc = d.z * d.z - d.lengthSq() + L * L
  const avanco = disc >= 0 ? d.z - Math.sqrt(disc) : d.z
  return THREE.MathUtils.clamp(avanco, -0.05, AVANCO_MAXIMO)
}

/** O que a pose pede neste quadro: os rumos dos dois bastões (no mundo; o primeiro, null pro de sempre), as mãos, o
 * tronco, o quanto o nunchaku está aberto, o quanto a pose vale e se o rastro de luz corre. */
interface Pedido {
  rumoB: THREE.Vector3
  rumoA: THREE.Vector3 | null
  mao: THREE.Vector3
  outra: THREE.Vector3
  pesoDaOutra: number
  torce: number
  inclina: number
  aberto: number
  peso: number
  rastro: boolean
}

function naGuarda(g: Golpe, t: number): Pedido {
  const m = g.peca.matrixWorld
  return {
    rumoB: GUARDA_B.clone().transformDirection(m),
    rumoA: GUARDA_A.clone().transformDirection(m),
    mao: MAO_NA_GUARDA.clone(),
    outra: OUTRA_NA_GUARDA.clone(),
    pesoDaOutra: 0.9 * sobe(t, 80, GUARDA_MS),
    torce: 0.15,
    inclina: 0.05,
    aberto: sobe(t, 0, GUARDA_MS),
    peso: sobe(t, 0, 250),
    rastro: false,
  }
}

/** O corpo inteiro no ataque: o avanço, o agachar e o giro do peão (no lugar dele) e o que a pose pede. */
function noAtaque(g: Golpe, a: Ataque, tau: number): Pedido {
  const { peca } = g
  const s = peca.scale.x
  const c = a.corpo

  // os avanços: medidos quando cada golpe começa a armar, pro peão chegar no ponto (a peça pode ter ido pra trás)
  for (let i = 0; i < GOLPES.length; i++) {
    if (a.avancos.length === i + 1 && tau >= GOLPES[i].de) a.avancos.push(avancoPara(a, pontoDoAcerto(a, i), naTrilhaV(c.mao, GOLPES[i].acerto), s))
  }
  const chavesDoAvanco: Chave<number>[] = [[0, 0]]
  for (let i = 1; i < a.avancos.length; i++) chavesDoAvanco.push([GOLPES[i - 1].de, chavesDoAvanco[chavesDoAvanco.length - 1][1]], [GOLPES[i - 1].acerto, a.avancos[i]])
  chavesDoAvanco.sort((p, q) => p[0] - q[0])
  const avanco = naTrilha(chavesDoAvanco, tau)
  // o giro do corpo do terceiro golpe: uma volta inteira pra esquerda, com um pulinho no meio
  const giro = Math.PI * 2 * sobe(tau, T.volta2, T.acerto3 - 20)
  const pulo = 0.03 * Math.sin(Math.PI * fracao(tau, T.volta2 + 80, T.solta3))
  const agacha = naTrilha(c.agacha, tau)
  peca.position.copy(a.base).addScaledVector(a.frente, avanco * s)
  peca.position.y = a.base.y + (pulo - agacha) * s
  peca.quaternion.copy(a.giro).multiply(new THREE.Quaternion().setFromAxisAngle(CIMA, giro))
  peca.updateWorldMatrix(true, true)
  const m = peca.matrixWorld
  const frente = FRENTE.clone().transformDirection(m)

  // o segundo bastão
  const olhal = g.olhal ?? peca.localToWorld(MAO_NA_GUARDA.clone())
  const rumoDoAcerto = (i: number) => {
    if (tau <= GOLPES[i].acerto || !a.rumos[i]) a.rumos[i] = pontoDoAcerto(a, i).sub(olhal).normalize()
    return a.rumos[i] as THREE.Vector3
  }
  const lembrar = (chave: string) => {
    let r = a.deRumo.get(chave)
    if (!r) {
      r = (g.rumoB ?? GUARDA_B.clone().transformDirection(m)).clone()
      a.deRumo.set(chave, r)
    }
    return r
  }
  const golpeEm = (i: number) => {
    const eixo = eixoDoGolpe(i, a.frente)
    const r = rumoDoAcerto(i)
    const { solta, acerto, volta } = GOLPES[i]
    if (tau < acerto) {
      const u = fracao(tau, solta, acerto)
      return girado(r, eixo, PREPARO[i] * (1 - u * u))
    }
    return girado(r, eixo, depoisDoAcerto(i) * Math.sin((Math.PI / 2) * fracao(tau, acerto, volta)))
  }
  const depoisDoAcerto = (i: number) => (i < 2 ? Math.sign(PREPARO[i]) * REBOTE : -Math.sign(PREPARO[i]) * PASSA)
  const armado = (i: number) => girado(rumoDoAcerto(i), eixoDoGolpe(i, a.frente), PREPARO[i])
  const passou = (i: number) => girado(rumoDoAcerto(i), eixoDoGolpe(i, a.frente), depoisDoAcerto(i))
  /** O rumo de quando o trecho começou, no espaço da peça (o corpo gira no meio dele). */
  const naPeca = (chave: string, de: () => THREE.Vector3) => {
    let r = a.deRumo.get(chave)
    if (!r) {
      r = de().transformDirection(m.clone().invert()).normalize()
      a.deRumo.set(chave, r)
    }
    return r.clone()
  }

  let rumoB: THREE.Vector3
  let rumoA: THREE.Vector3 | null = null
  let rastro = true
  /** O primeiro bastão como o pulso de quem gira: entre a frente e o segundo, com um pouco de cima. */
  const doPulso = (b: THREE.Vector3) => b.clone().add(frente).addScaledVector(CIMA, 0.3).normalize()
  if (tau < T.solta1) {
    // sai de baixo do braço pela frente, pra direita, e arma o primeiro
    rumoB = pelaVolta(lembrar('solta'), armado(0), CIMA, -1, sobe(tau, 30, T.solta1))
    rumoA = entreRumos(GUARDA_A.clone().transformDirection(m), doPulso(rumoB), sobe(tau, 40, T.solta1))
    rastro = tau > 90
  } else if (tau < T.volta1) rumoB = golpeEm(0)
  else if (tau < T.solta2) {
    // do rebote, por cima da cabeça, da direita pra esquerda: arma o revés
    rumoB = pelaVolta(passou(0), armado(1), frente, -1, sobe(tau, T.volta1, T.solta2))
  } else if (tau < T.volta2) rumoB = golpeEm(1)
  else if (tau < T.solta3 - 90) {
    // o giro do corpo: do rebote, por cima da cabeça pra direita, e esticado atrás da mão
    const deRebote = naPeca('giro', () => passou(1))
    rumoB = pelaVolta(deRebote, ATRAS_NO_GIRO, FRENTE, 1, sobe(tau, T.volta2, T.volta2 + 230)).transformDirection(m)
  } else if (tau < T.solta3) rumoB = entreRumos(ATRAS_NO_GIRO.clone().transformDirection(m), armado(2), sobe(tau, T.solta3 - 90, T.solta3))
  else if (tau < T.volta3) rumoB = golpeEm(2)
  else if (tau < T.pega) {
    // o oito do fim, saindo de onde o golpe passou
    const w = (VOLTAS_DO_OITO * Math.PI * 2) / 1000
    const fase = w * (tau - T.volta3)
    const oito = rumoNoOito(fase).transformDirection(m)
    rumoB = entreRumos(passou(2), oito, sobe(tau, T.volta3, T.volta3 + 120))
    const volta = Math.floor(fase / (Math.PI * 2))
    if (volta >= a.voltasDoOito) {
      a.voltasDoOito = volta + 1
      const lado = volta % 2 === 0 ? -1 : 1
      redemoinhoDeAr(g.cena, peca.localToWorld(new THREE.Vector3(-0.08 + 0.1 * lado, 0.58, 0.36)), 0.14 * s, fase, lado, 0.6, g.cor, 300, frente)
      g.avisos.aoGirar(4 + volta)
    }
  } else if (tau < T.pegou) {
    // de volta pra baixo do braço, pela esquerda
    rumoB = pelaVolta(lembrar('pega'), GUARDA_B.clone().transformDirection(m), CIMA, 1, sobe(tau, T.pega, T.pegou))
    rumoA = entreRumos(doPulso(lembrar('pega')), GUARDA_A.clone().transformDirection(m), sobe(tau, T.pega, T.pegou))
  } else {
    rumoB = GUARDA_B.clone().transformDirection(m)
    rumoA = GUARDA_A.clone().transformDirection(m)
    rastro = false
  }
  if (tau >= T.pega && !a.deRumo.has('pega')) a.deRumo.set('pega', rumoB.clone())

  // os giros com força: o vento e o som
  const momentos = [40, T.volta1 + 40, T.volta2 + 60, T.solta3 - 60]
  while (a.giros < momentos.length && tau >= momentos[a.giros]) {
    const mao = peca.localToWorld(naTrilhaV(c.mao, tau))
    const lado = a.giros === 1 ? 1 : -1
    redemoinhoDeAr(g.cena, mao, (a.giros === 2 ? 0.3 : 0.18) * s, a.giros * 1.7, lado, a.giros === 2 ? 0.9 : 0.7, g.cor, 320, a.giros === 2 ? CIMA : eixoDoGolpe(Math.min(2, a.giros), a.frente))
    g.avisos.aoGirar(a.giros)
    a.giros++
  }

  // os acertos
  if (g.acertos < GOLPES.length && tau >= GOLPES[g.acertos].acerto) {
    const i = g.acertos
    g.acertos++
    const r = rumoDoAcerto(i)
    const ponto = pontoDoAcerto(a, i)
    const empurra = new THREE.Vector3().crossVectors(eixoDoGolpe(i, a.frente), r).multiplyScalar(-Math.sign(PREPARO[i])).normalize()
    if (i === 0 && a.alvo && !a.cavalo) a.alvo.doiAqui = a.vitima.worldToLocal(ponto.clone())
    if (i < 2) g.avisos.aoAcertar(i, ponto, empurra, i === 0 && a.cavalo)
    else {
      // a peça voa uma casa, pra trás e pro lado do golpe, do jeito que estava (o cavalo, inclinado nos joelhos)
      if (a.alvo) a.alvo.solta = true
      const voo = a.frente.clone().addScaledVector(empurra.setY(0).normalize(), 0.8).normalize()
      g.avisos.aoGolpeFinal(ponto, voo)
    }
  }
  if (tau >= T.pegou && !a.deRumo.has('pegou')) {
    a.deRumo.set('pegou', rumoB.clone())
    g.avisos.aoPegar()
  }

  // a mão, com o ajuste pro ponto do golpe que está saindo
  const mao = naTrilhaV(c.mao, tau)
  for (let i = 0; i < GOLPES.length; i++) {
    const { de, solta, acerto, volta } = GOLPES[i]
    const ajuste = sobe(tau, de, solta) * (1 - sobe(tau, acerto, volta))
    if (ajuste <= 0) continue
    const ponto = peca.worldToLocal(pontoDoAcerto(a, i))
    const noAcerto = naTrilhaV(c.mao, acerto)
    const falta = THREE.MathUtils.clamp(ponto.distanceTo(noAcerto) - DA_MAO_AO_ACERTO, -AJUSTE_DA_MAO, AJUSTE_DA_MAO)
    mao.addScaledVector(ponto.sub(noAcerto).normalize(), falta * ajuste)
  }
  // a guarda do fim: parado, firme, e o nunchaku dobra
  const dobra = sobe(tau, T.firme, T.fim)
  return {
    rumoB,
    rumoA,
    mao,
    outra: naTrilhaV(c.outra, tau),
    pesoDaOutra: 0.9 * (1 - dobra),
    torce: naTrilha(c.torce, tau),
    inclina: naTrilha(c.inclina, tau),
    aberto: 1 - dobra,
    peso: 1 - dobra,
    rastro,
  }
}

function posar(g: Golpe, agora: number, ataque: Ataque | null) {
  const { peca, conta } = g
  const s = peca.scale.x
  const tau = ataque ? agora - ataque.inicio : 0
  peca.updateWorldMatrix(true, true)
  const p = ataque ? noAtaque(g, ataque, tau) : naGuarda(g, agora - g.inicio)
  if (ataque && tau >= T.fim) g.terminou = true

  // o tronco, com a cabeça olhando pra frente apesar do giro dele, e as pernas firmes no chão
  girarTronco(peca, CIMA, p.torce * p.peso)
  girarTronco(peca, LADO, p.inclina * p.peso)
  const pescoco = ossoRPG(peca, 'Neck')
  if (pescoco && Math.abs(p.torce) > 1e-3) girarOssoNoMundo(pescoco, new THREE.Quaternion().setFromAxisAngle(CIMA.clone().transformDirection(peca.matrixWorld), -0.6 * p.torce * p.peso))
  if (ataque) {
    const agacha = naTrilha(ataque.corpo.agacha, tau)
    const passo = 0.03 * Math.sin(Math.PI * fracao(tau, 0, T.acerto1)) + 0.03 * Math.sin(Math.PI * fracao(tau, T.solta3, T.volta3))
    levarPernaAte(peca, 'Left', peca.localToWorld(new THREE.Vector3(0.065, agacha + passo, 0.06)), p.peso)
    levarPernaAte(peca, 'Right', peca.localToWorld(new THREE.Vector3(-0.065, agacha, -0.05)), p.peso)
  }
  levarBracoAte(peca, 'Right', peca.localToWorld(p.mao.clone()), p.peso)
  // na guarda, o cotovelo fica junto ao corpo, prendendo o bastão; nos golpes, solto
  const soltaOBraco = ataque ? sobe(tau, 0, T.solta1) * (1 - sobe(tau, T.pega, T.pegou)) : 0
  const cotovelo = COTOVELO_NA_GUARDA.clone().lerp(COTOVELO_SOLTO, soltaOBraco)
  if (p.pesoDaOutra > 0.01) levarBracoAte(peca, 'Left', peca.localToWorld(p.outra.clone()), p.pesoDaOutra, cotovelo)
  pedirMao(peca, 'Right', 'segura')
  if (p.pesoDaOutra > 0.5) pedirMao(peca, 'Left', ataque && tau > T.solta1 && tau < T.pegou ? 'punho' : 'aberta')

  // a mão gira pro primeiro bastão apontar pro rumo pedido (ou pro meio entre a frente e o segundo, com um pouco de
  // cima, como o pulso de quem gira)
  const frente = FRENTE.clone().transformDirection(peca.matrixWorld)
  const rumoA = p.rumoA ?? p.rumoB.clone().add(frente).addScaledVector(CIMA, 0.3).normalize()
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
  if (p.rastro && p.aberto > 0.6 && p.peso > 0.5 && (!g.ultimoRastro || g.ultimoRastro.distanceTo(ponta) > 0.012 * s)) {
    rastroDeBrilho(g.cena, ponta, g.cor, 0.045 * s, 170)
    g.ultimoRastro = ponta
  } else if (!p.rastro) g.ultimoRastro = null
}
