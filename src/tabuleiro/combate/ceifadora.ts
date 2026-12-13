import * as THREE from 'three'
import { aroSoltoDaCeifadora, CABO, correnteSolta, foiceSoltaDaCeifadora, GANCHO, PRESO_NO_ARO, type CorrenteSolta } from '../pecas/ceifadora'
import type { CeifadoraDoPeao } from '../pecas/equipamentos'
import { materiaisDaPeca } from '../pecas/materiais'
import type { EspadaRPG } from '../pecas/modelosRPG'
import { levarBracoAte, levarPernaAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { faisca, linhasDeVelocidade, rastroDeBrilho, redemoinhoDeAr } from './efeitosDeAnime'
import { pedirMao } from '../pecas/dedos'

// O golpe da Ceifadora (pedido do usuário, 12/12). O peão gira no lugar com a arma: o braço direito estendido segura o
// aro e a foice roda na ponta da corrente, que vai saindo; duas voltas de preparação, acelerando, e a terceira é o
// "parafuso" da capoeira: ele salta girando, o corpo inclinado, uma perna chutando pra fora e a outra recolhida.
//
// O giro é inclinado (pedido do usuário, 12/12: mais dinâmico): a foice roda num círculo deitado de lado, rente ao chão
// num ponto e, do lado oposto, tão acima do ombro quanto lá ficou abaixo. O ponto baixo fica parado no mundo enquanto o
// corpo gira, como no lançamento de martelo, e o corpo rola junto com ela (o ombro da mão desce quando ela desce), um
// pouco agachado, com os pés firmes no chão.
//
// - Até duas casas (`PERTO`): terminando o giro, ele ergue o braço e a foice passa por cima e desce num arco inclinado
//   até o chão, com a corrente do tamanho da distância (quanto mais longe, mais ela estica): atravessa a peça na
//   diagonal (o corte segue o plano do arco) e crava no chão. Ele puxa a corrente e a foice volta pra mão.
// - Mais longe: no fim do terceiro giro ele a arremessa. A foice voa com a corrente esticando atrás, engancha entre o
//   ombro e o pescoço da peça, ele puxa, ela rasga o corpo na diagonal (do ombro pro quadril do outro lado) e volta pra
//   mão; a peça, cortada, cai no tabuleiro.
//
// Com as casas de trás livres, um sorteio (no lance, `casaDoRecuo`) faz ele recuar antes: até duas casas, em pulinhos
// pra trás (um por casa) sem tirar os olhos da vítima, e o golpe sai de lá, de longe (pedido do usuário, 12/12: a captura
// do peão é sempre na casa vizinha, e assim o arremesso também aparece).
//
// A pose do peão vai por cima do clipe, desfeita antes dele e refeita depois (como o iaido); o corpo inteiro gira e salta
// pelo grupo da peça, que volta virado pra vítima no fim. A foice da mão some e uma solta (fora do esqueleto, nas cores
// da peça) faz o golpe, com o aro na mão e a corrente de elos instanciados entre os dois; no fim, a solta volta pro lugar
// da da mão e as duas trocam de novo.

/** Até quantas casas a foice desce no arco; mais longe, é arremessada. */
const PERTO = 2

/** Os instantes do giro, em ms desde o começo (o peão já virado pra vítima, a foice na mão). */
const SOLTA_ATE = 320
const GIRO_DE = 120
const GIRO_ATE = 1900
const VOLTAS = 3
/** O parafuso: o salto na terceira volta. */
const PULO_DE = 1480
const PULO_ATE = GIRO_ATE
const ALTURA_DO_PULO = 0.3
/** O arco de perto: começa terminando o giro e bate no chão; a foice fica cravada e volta pra mão. */
const ARCO_DE = 1760
const ARCO_ATE = 2140
const CRAVADA_ATE = 2500
const RECOLHE_MS = 440
/** De longe: o voo (casas por segundo), quanto depois de enganchar ele puxa, o rasgo e a volta. */
const VOO = 9
const PUXA_DEPOIS = 240
const RASGA_MS = 160
const VOLTA = 10
/** Quanto do giro falta quando ele solta, de longe. */
const SOLTA_ANTES = 0.45

/** O recuo: cada pulinho pra trás (uma casa), a altura dele e o instante parado depois do último. */
const PULINHO_MS = 430
const ALTURA_DO_PULINHO = 0.2
const ASSENTA_MS = 110

/** A inclinação do arco de perto (de lado, a partir do de pé): o corte sai na diagonal. */
const INCLINACAO_DO_ARCO = 0.62
/** De onde o arco começa (atrás e embaixo) e o mais longe que ele vai, se não achar o chão. */
const ARCO_COMECA = THREE.MathUtils.degToRad(-120)
const ARCO_NO_MAXIMO = THREE.MathUtils.degToRad(170)
/** A corrente no giro: de quanto a quanto ela sai. */
const RAIO_DO_GIRO_DE = 0.2
const RAIO_DO_GIRO_ATE = 0.62
/** O círculo inclinado do giro (no espaço da peça): o centro na altura do ombro, o pé do cabo no ponto mais baixo (a
 * cabeça da foice passa mais rente ainda) e a distância do eixo do corpo até a mão estendida. */
const CENTRO_DO_GIRO = 0.58
const PE_NO_PONTO_BAIXO = 0.11
const ATE_A_MAO = 0.28
/** O corpo no giro: o quanto rola de lado (o tanto de sempre, pra longe da foice, e o que acompanha a altura dela),
 * inclina pra trás e agacha. */
const ROLA = 0.12
const ROLA_COM_A_FOICE = 0.3
const PRA_TRAS = 0.06
const AGACHA = 0.035
/** O tampo, onde a foice crava. */
const CHAO = 0.06

/** As mãos (no espaço da peça): o braço direito estendido de lado no giro, erguido no arco, à frente no arremesso, e
 * puxando de volta pro quadril; o esquerdo aberto pra equilibrar e depois em guarda. */
const MAO_NO_GIRO = new THREE.Vector3(-0.295, 0.56, 0.06)
const MAO_ERGUIDA = new THREE.Vector3(-0.13, 0.72, 0.06)
const MAO_EMBAIXO = new THREE.Vector3(-0.06, 0.5, 0.17)
const MAO_A_FRENTE = new THREE.Vector3(-0.05, 0.6, 0.19)
const MAO_PUXANDO = new THREE.Vector3(-0.2, 0.48, -0.05)
const OUTRA_NO_GIRO = new THREE.Vector3(0.27, 0.58, 0.05)
const OUTRA_EM_GUARDA = new THREE.Vector3(0.09, 0.55, 0.15)
/** Os pés no parafuso: o direito chutando pra fora, o esquerdo recolhido. */
const PE_CHUTANDO = new THREE.Vector3(-0.21, 0.2, 0.16)
const PE_RECOLHIDO = new THREE.Vector3(0.06, 0.22, -0.05)
/** O aro na palma, no espaço do modelo (a mão fecha nele, como no cabo). */
const ARO_NA_PALMA = new THREE.Matrix4().compose(new THREE.Vector3(-0.385, 0.565, 0.006), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), new THREE.Vector3(0.85, 0.85, 0.85))

const OSSOS = ['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']

const CIMA = new THREE.Vector3(0, 1, 0)
const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

/** Quanto o corpo já girou no instante `t` (começa devagar e acelera: a terceira volta é a mais rápida). */
const giroEm = (t: number) => VOLTAS * Math.PI * 2 * Math.pow(fracao(t, GIRO_DE, GIRO_ATE), 1.6)

/** O corte que a foice fez: o plano (a normal pra cima: a parte de cima é a que cai) e um ponto dele. */
export interface CorteDaCeifadora {
  normal: THREE.Vector3
  ponto: THREE.Vector3
}

export interface AvisosDaCeifadora {
  /** A cada meia volta do giro (`numero` conta desde 0). */
  aoGirar: (numero: number) => void
  aoSaltar: () => void
  aoPousar: () => void
  /** O arco começa (de perto) ou a foice sai da mão (de longe). */
  aoSoltar: (deLonge: boolean) => void
  /** De longe: a foice engancha na peça. */
  aoPrender: (ponto: THREE.Vector3, rumo: THREE.Vector3) => void
  /** A lâmina atravessa a peça: o golpe que decide. */
  aoCortar: (corte: CorteDaCeifadora) => void
  /** De perto: a foice crava no chão. */
  aoBaterNoChao: (ponto: THREE.Vector3) => void
  /** Ele puxa a corrente e a foice volta. */
  aoRecolher: () => void
  /** A foice de volta na mão: pode guardar. */
  aoTerminar: () => void
}

/** A conta da pele da foice e do aro: do referencial deles pro osso da mão. */
interface ContaDaCeifadora {
  espada: EspadaRPG
  mao: THREE.Object3D
  naMao: THREE.Matrix4
  aroNaPalma: THREE.Matrix4
}

function contaDaCeifadora(peca: THREE.Object3D): ContaDaCeifadora | null {
  const ceifadora = peca.userData.ceifadoraDoPeao as CeifadoraDoPeao | undefined
  const espada = peca.userData.espadaRPG as EspadaRPG | undefined
  const malha = espada?.naMao.find((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh)
  const mao = ossoRPG(peca, 'RightHand')
  if (!ceifadora || !espada || espada.semLamina || !malha || !mao) return null
  const indice = (malha.skeleton.bones as THREE.Object3D[]).indexOf(mao)
  if (indice < 0) return null
  const daPele = malha.skeleton.boneInverses[indice].clone().multiply(malha.bindMatrix)
  return { espada, mao, naMao: daPele.clone().multiply(ceifadora.naMao), aroNaPalma: daPele.clone().multiply(ARO_NA_PALMA) }
}

/** Onde a foice e o aro estão na mão, no mundo, agora. */
const foiceNaMao = (c: ContaDaCeifadora) => c.mao.matrixWorld.clone().multiply(c.naMao)
const aroNaMao = (c: ContaDaCeifadora) => c.mao.matrixWorld.clone().multiply(c.aroNaPalma)

/** O lugar da foice: o pé do cabo e o giro. */
interface Lugar {
  pe: THREE.Vector3
  giro: THREE.Quaternion
}

/** A foice com o cabo no rumo `fora` (do pé pra cabeça) e a lâmina pro rumo `lamina`. */
function lugarComRumos(pe: THREE.Vector3, fora: THREE.Vector3, lamina: THREE.Vector3): Lugar {
  const x = fora.clone().normalize()
  const y = lamina.clone().addScaledVector(x, -lamina.dot(x)).normalize().negate()
  const z = new THREE.Vector3().crossVectors(x, y)
  return { pe: pe.clone(), giro: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)) }
}

const lugarDaMatriz = (m: THREE.Matrix4): Lugar => {
  const pe = new THREE.Vector3()
  const giro = new THREE.Quaternion()
  m.decompose(pe, giro, new THREE.Vector3())
  return { pe, giro }
}

const misturar = (a: Lugar, b: Lugar, t: number): Lugar => ({ pe: a.pe.clone().lerp(b.pe, t), giro: a.giro.clone().slerp(b.giro, t) })

/** Um ponto do referencial da foice no mundo. */
const naFoice = (l: Lugar, p: THREE.Vector3) => p.clone().applyQuaternion(l.giro).add(l.pe)

interface Golpe {
  peca: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.Color
  conta: ContaDaCeifadora
  continua: () => boolean
  avisos: AvisosDaCeifadora
  inicio: number
  ossos: OssoSalvo[]
  /** O lugar e o giro da peça antes do golpe (ela termina virada pra vítima, no mesmo lugar). */
  lugar: THREE.Vector3
  rumo: number
  deLonge: boolean
  foice: THREE.Group
  aro: THREE.Group
  corrente: CorrenteSolta
  /** A foice ao sair da mão, pra misturar com o giro no começo. */
  daMao: Lugar | null
  /** O último lugar da foice (de onde o voo e a volta partem). */
  agora: Lugar | null
  meiasVoltas: number
  saltou: boolean
  pousou: boolean
  soltou: boolean
  cortou: boolean
  bateu: boolean
  recolheu: boolean
  prendeu: boolean
  terminou: boolean
  /** De perto: o arco (o pivô, os dois rumos do plano, o raio e onde ele bate no chão). */
  arco: { pivo: THREE.Vector3; e1: THREE.Vector3; e2: THREE.Vector3; raio: number; ate: number; doGiro: number } | null
  /** De longe: o voo, o gancho, o rasgo e a volta. */
  voo: { de: Lugar; preso: Lugar; sai: number; chega: number; puxa: number; entra: THREE.Vector3; sai2: THREE.Vector3 } | null
  /** A volta pra mão: de onde e quando. */
  volta: { de: Lugar; inicio: number; ms: number } | null
  ultimoRastro: THREE.Vector3 | null
  /** O recuo antes do golpe: de onde sai, em quantos pulinhos, o rumo de antes e quanto dura (o golpe começa no fim). */
  recuo: { de: THREE.Vector3; pulinhos: number; rumo: number; ms: number; pousos: number } | null
}
const golpes = new Set<Golpe>()

/** O peão pode girar a Ceifadora: ela vestida e na mão. */
export function podeUsarCeifadora(peca: THREE.Object3D): boolean {
  const conta = contaDaCeifadora(peca)
  return Boolean(conta && conta.espada.fora)
}

/**
 * Pra onde o peão recua antes de usar a Ceifadora, ou null (usa dali mesmo). As casas de trás dele (de onde veio), até
 * duas, livres em seguida: sem nenhuma, fica; com alguma, um sorteio (metade das vezes) o faz recuar todas elas. O sorteio
 * sai da `semente` (o lance), pra dar o mesmo em todo aparelho: o adversário da partida online e o replay veem igual.
 */
export function casaDoRecuo(origem: string, cor: 'w' | 'b', ocupada: (casa: string) => boolean, semente: string): string | null {
  const coluna = origem[0]
  const fila = Number(origem.slice(1))
  const pratras = cor === 'w' ? -1 : 1
  let livres = 0
  for (let i = 1; i <= 2; i++) {
    const outra = fila + pratras * i
    if (outra < 1 || outra > 8 || ocupada(`${coluna}${outra}`)) break
    livres = i
  }
  if (livres === 0) return null
  // FNV-1a e a mistura final do murmur (no FNV puro, o bit de baixo é só a paridade das letras ímpares da semente)
  let h = 2166136261
  for (let i = 0; i < semente.length; i++) h = Math.imul(h ^ semente.charCodeAt(i), 16777619)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  h ^= h >>> 16
  return (h & 1) === 0 ? `${coluna}${fila + pratras * livres}` : null
}

/** Começa o golpe da Ceifadora, com o peão já virado pra vítima e ela na mão. Com `recuo` (o lugar no mundo), ele recua
 * até lá antes e o golpe sai de lá. Devolve false (e não faz nada) se não der. */
export function usarACeifadora(peca: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDaCeifadora, recuo?: { x: number; z: number }): boolean {
  const conta = contaDaCeifadora(peca)
  if (!conta || !conta.espada.fora) return false
  const materiais = materiaisDaPeca(peca.userData.cor === 'b' ? 'b' : 'w')
  const foice = foiceSoltaDaCeifadora(materiais)
  const aro = aroSoltoDaCeifadora(materiais)
  const corrente = correnteSolta(materiais.coroa)
  for (const objeto of [foice, aro]) {
    objeto.matrixAutoUpdate = false
    objeto.visible = false
  }
  cena.add(foice, aro, corrente.malha)
  const lugar = recuo ? new THREE.Vector3(recuo.x, peca.position.y, recuo.z) : peca.position.clone()
  const distancia = Math.hypot(vitima.position.x - lugar.x, vitima.position.z - lugar.z)
  const rumo = Math.atan2(vitima.position.x - lugar.x, vitima.position.z - lugar.z)
  const casasDoRecuo = lugar.distanceTo(peca.position) / peca.scale.x
  const pulinhos = recuo && casasDoRecuo > 0.05 ? Math.max(1, Math.round(casasDoRecuo)) : 0
  const recuoMs = pulinhos ? pulinhos * PULINHO_MS + ASSENTA_MS : 0
  peca.userData.poseDeHabilidade = true
  golpes.add({
    peca,
    vitima,
    cena,
    cor: new THREE.Color(cor),
    conta,
    continua,
    avisos,
    inicio: agoraDoJogo() + recuoMs,
    ossos: [],
    lugar,
    rumo,
    deLonge: distancia > PERTO,
    foice,
    aro,
    corrente,
    daMao: null,
    agora: null,
    meiasVoltas: 0,
    saltou: false,
    pousou: false,
    soltou: false,
    cortou: false,
    bateu: false,
    recolheu: false,
    prendeu: false,
    terminou: false,
    arco: null,
    voo: null,
    volta: null,
    ultimoRastro: null,
    recuo: pulinhos ? { de: peca.position.clone(), pulinhos, rumo: Math.atan2(vitima.position.x - peca.position.x, vitima.position.z - peca.position.z), ms: recuoMs, pousos: 0 } : null,
  })
  return true
}

/** A foice e o aro voltam pra mão (as da pele) e as soltas saem. */
function encerrar(g: Golpe) {
  golpes.delete(g)
  g.foice.removeFromParent()
  g.aro.removeFromParent()
  g.corrente.malha.removeFromParent()
  g.corrente.malha.dispose()
  for (const malha of g.conta.espada.naMao) malha.visible = g.conta.espada.fora
  for (const malha of g.conta.espada.naBainha) malha.visible = !g.conta.espada.fora
  // a peça no chão, no lugar dela, virada pra vítima
  g.peca.position.copy(g.lugar)
  g.peca.quaternion.setFromAxisAngle(CIMA, g.rumo)
  delete g.peca.userData.poseDeHabilidade
}

/** Antes dos clipes, a cada quadro: tira as poses. */
export function desfazerPosesDasCeifadoras() {
  for (const g of golpes) restaurarOssos(g.ossos)
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarCeifadoras(agora: number) {
  for (const g of [...golpes]) {
    if (!g.continua() || !g.peca.parent) {
      encerrar(g)
      continue
    }
    g.ossos = salvarOssos(g.peca, OSSOS)
    const t = agora - g.inicio
    if (t < 0 && g.recuo) posarRecuo(g, g.recuo, t + g.recuo.ms)
    else posar(g, t)
    if (g.terminou) {
      encerrar(g)
      g.avisos.aoTerminar()
    }
  }
}

/** O recuo: pulinhos pra trás, uma casa cada, virado pra vítima. Agacha antes de sair e ao pousar (os pés ficam no chão e
 * os joelhos dobram), e no ar recolhe as pernas e inclina um pouco pra frente. A Ceifadora fica na mão. */
function posarRecuo(g: Golpe, r: NonNullable<Golpe['recuo']>, t: number) {
  const { peca } = g
  const s = peca.scale.y
  const numero = Math.min(r.pulinhos - 1, Math.floor(t / PULINHO_MS))
  const u = Math.min(1, (t - numero * PULINHO_MS) / PULINHO_MS)
  const ar = fracao(u, 0.22, 0.8)
  const noAr = Math.sin(Math.PI * ar)
  const agacha = u < 0.22 ? Math.sin((Math.PI / 2) * (u / 0.22)) : u > 0.8 ? Math.sin(Math.PI * fracao(u, 0.8, 1)) : 0
  const de = r.de.clone().lerp(g.lugar, numero / r.pulinhos)
  const ate = r.de.clone().lerp(g.lugar, (numero + 1) / r.pulinhos)
  peca.position.copy(de.lerp(ate, suave(ar)))
  peca.position.y = g.lugar.y + ALTURA_DO_PULINHO * s * noAr - 0.05 * s * agacha
  const virada = r.rumo + diferenca(r.rumo, g.rumo) * fracao(t, 0, r.pulinhos * PULINHO_MS)
  peca.quaternion.setFromAxisAngle(CIMA, virada).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.12 * noAr + 0.08 * agacha))
  peca.updateWorldMatrix(true, true)
  // os pés: no chão, onde o clipe os põe (o corpo descendo dobra os joelhos); no ar, recolhidos
  for (const lado of ['Left', 'Right'] as const) {
    const pe = ossoRPG(peca, `${lado}Foot`)
    if (!pe) continue
    const noCorpo = peca.worldToLocal(pe.getWorldPosition(new THREE.Vector3()))
    const noChao = peca.localToWorld(noCorpo.clone()).setY(g.lugar.y + noCorpo.y * s)
    const recolhido = peca.localToWorld(noCorpo.clone().add(new THREE.Vector3(0, 0.1, -0.03)))
    levarPernaAte(peca, lado, noChao.lerp(recolhido, noAr), 1)
  }
  // o pouso de cada pulinho
  if (u >= 0.8 && r.pousos <= numero) {
    r.pousos = numero + 1
    g.avisos.aoPousar()
  }
}

/** O menor giro de `de` pra `para`. */
const diferenca = (de: number, para: number) => Math.atan2(Math.sin(para - de), Math.cos(para - de))

/** O corpo: o giro em volta do eixo, o salto e a inclinação do parafuso. */
function posarCorpo(g: Golpe, t: number) {
  const { peca } = g
  const s = peca.scale.y
  const pulo = Math.sin(Math.PI * fracao(t, PULO_DE, PULO_ATE))
  // no giro, o corpo rola com a foice: pra longe dela quando ela sobe (o ombro da mão em cima), pro lado dela quando
  // desce rente ao chão; um pouco pra trás e agachado. Entra com a corrente saindo e sai no fim do giro
  const gira = sobe(t, GIRO_DE, GIRO_DE + 600) * (1 - sobe(t, GIRO_ATE - 150, GIRO_ATE + 200))
  const altura = pontoDoGiro(g, t).altura
  peca.position.copy(g.lugar)
  peca.position.y += ALTURA_DO_PULO * s * pulo - AGACHA * s * gira * (1.3 - 0.3 * altura)
  const giro = new THREE.Quaternion().setFromAxisAngle(CIMA, g.rumo + giroEm(t))
  // o parafuso: o corpo inclina pra frente e de lado, e o eixo dele roda junto com o giro
  const rola = -(ROLA + ROLA_COM_A_FOICE * altura) * gira
  const inclinado = new THREE.Quaternion().setFromEuler(new THREE.Euler(-PRA_TRAS * gira + 0.32 * pulo, 0, rola - 0.3 * pulo))
  peca.quaternion.copy(giro.multiply(inclinado))
  peca.updateWorldMatrix(true, true)
  if (!g.saltou && t >= PULO_DE) {
    g.saltou = true
    g.avisos.aoSaltar()
  }
  if (!g.pousou && t >= PULO_ATE) {
    g.pousou = true
    g.avisos.aoPousar()
  }
  // as pernas: no chão, firmes onde o clipe as põe (o corpo inclinado e agachado dobra os joelhos); no parafuso, a direita
  // chutando e a esquerda recolhida
  // peso inteiro: sem inclinação, o alvo no chão é o próprio pé do clipe (e com meio peso, o pé do lado que desce
  // entrava no chão)
  if (gira < 1e-3 && pulo < 1e-3) return
  for (const [lado, noAr] of [['Right', PE_CHUTANDO], ['Left', PE_RECOLHIDO]] as const) {
    const pe = ossoRPG(peca, `${lado}Foot`)
    if (!pe) continue
    const noCorpo = peca.worldToLocal(pe.getWorldPosition(new THREE.Vector3()))
    const noChao = peca.localToWorld(noCorpo.clone()).setY(g.lugar.y + noCorpo.y * s)
    levarPernaAte(peca, lado, noChao.lerp(peca.localToWorld(noAr.clone()), pulo), 1)
  }
}

/** Onde a mão direita vai (no espaço da peça) e com que peso. */
function maoDireita(g: Golpe, t: number): { alvo: THREE.Vector3; peso: number } {
  const entra = sobe(t, 0, 200)
  const noGiro = maoNoGiro(g, t)
  if (g.volta) {
    // puxando a corrente e, com a foice chegando, a mão volta pro clipe
    const u = fracao(t, g.volta.inicio, g.volta.inicio + g.volta.ms)
    const de = g.deLonge ? MAO_PUXANDO : MAO_EMBAIXO
    return { alvo: de.clone().lerp(MAO_PUXANDO, sobe(u, 0, 0.5)), peso: 1 - sobe(u, 0.55, 1) }
  }
  if (!g.deLonge) {
    if (t < ARCO_DE) return { alvo: noGiro, peso: entra }
    const ergue = sobe(t, ARCO_DE, ARCO_DE + 150)
    const desce = sobe(t, ARCO_DE + 150, ARCO_ATE)
    return { alvo: noGiro.lerp(MAO_ERGUIDA, ergue).lerp(MAO_EMBAIXO, desce), peso: 1 }
  }
  if (!g.voo) return { alvo: noGiro, peso: entra }
  const aFrente = sobe(t, g.voo.sai, g.voo.sai + 150)
  const puxa = sobe(t, g.voo.puxa, g.voo.puxa + RASGA_MS)
  return { alvo: noGiro.lerp(MAO_A_FRENTE, aFrente).lerp(MAO_PUXANDO, puxa), peso: 1 }
}

function posar(g: Golpe, t: number) {
  const { peca, conta } = g
  const s = peca.scale.x
  posarCorpo(g, t)

  const mao = maoDireita(g, t)
  levarBracoAte(peca, 'Right', peca.localToWorld(mao.alvo), mao.peso)
  const emGuarda = sobe(t, GIRO_ATE - 100, GIRO_ATE + 150)
  const outra = OUTRA_NO_GIRO.clone().lerp(OUTRA_EM_GUARDA, emGuarda)
  const pesoDaOutra = 0.85 * sobe(t, 0, 250) * (g.volta ? 1 - fracao(t, g.volta.inicio, g.volta.inicio + g.volta.ms) : 1)
  levarBracoAte(peca, 'Left', peca.localToWorld(outra), pesoDaOutra)
  peca.updateWorldMatrix(true, true)
  // a direita fechada no aro e na corrente; a esquerda aberta no giro, pro equilíbrio, e fechada na guarda
  if (mao.peso > 0.05) pedirMao(peca, 'Right', 'segura')
  if (pesoDaOutra > 0.05) pedirMao(peca, 'Left', emGuarda > 0.5 ? 'punho' : 'aberta')

  // o aro na mão e de onde a corrente sai
  const aroNoMundo = aroNaMao(conta)
  g.aro.matrix.copy(g.cena.matrixWorld.clone().invert().multiply(aroNoMundo))
  g.aro.matrixWorldNeedsUpdate = true
  const presa = PRESO_NO_ARO.clone().applyMatrix4(aroNoMundo)
  const maoNoMundo = conta.mao.getWorldPosition(new THREE.Vector3())

  // a foice: sai da mão no começo (a da pele some e a solta toma o lugar dela)
  if (!g.daMao) {
    g.daMao = lugarDaMatriz(foiceNaMao(conta))
    for (const malha of conta.espada.naMao) malha.visible = false
    g.foice.visible = true
    g.aro.visible = true
  }
  const lugar = lugarDaFoice(g, t, maoNoMundo)
  g.agora = lugar
  g.foice.matrix.copy(g.cena.matrixWorld.clone().invert().multiply(new THREE.Matrix4().compose(lugar.pe, lugar.giro, new THREE.Vector3(1, 1, 1))))
  g.foice.matrixWorldNeedsUpdate = true

  // a corrente, do aro ao pé do cabo, caindo um pouco no meio quando frouxa
  const esticada = presa.distanceTo(lugar.pe)
  const frouxa = g.volta ? 0.06 : t < GIRO_DE + 300 ? 0.04 : 0.012
  const pontos: THREE.Vector3[] = []
  for (let i = 0; i <= 16; i++) {
    const u = i / 16
    pontos.push(presa.clone().lerp(lugar.pe, u).addScaledVector(CIMA, -4 * frouxa * Math.min(1, esticada) * u * (1 - u)))
  }
  g.cena.updateWorldMatrix(true, false)
  const naCena = g.cena.matrixWorld.clone().invert()
  g.corrente.porNaLinha(pontos.map((p) => p.applyMatrix4(naCena)))

  // o rastro de luz na cabeça da foice, no giro e no voo
  const cabeca = naFoice(lugar, new THREE.Vector3(CABO, -0.04, 0))
  const rapida = (t > GIRO_DE + 250 && t < (g.deLonge ? (g.voo?.chega ?? GIRO_ATE) : ARCO_ATE)) || (g.voo && t > g.voo.puxa && t < g.voo.puxa + RASGA_MS)
  if (rapida && g.ultimoRastro && g.ultimoRastro.distanceTo(cabeca) > 0.01) rastroDeBrilho(g.cena, cabeca, g.cor, 0.07 * s, 200)
  g.ultimoRastro = cabeca

  // o vento e o som a cada meia volta do giro
  const meias = Math.floor(giroEm(t) / Math.PI)
  if (meias > g.meiasVoltas && t < GIRO_ATE) {
    g.meiasVoltas = meias
    const rapidez = Math.min(1, giroEm(t) / (VOLTAS * Math.PI * 2) + 0.3)
    g.avisos.aoGirar(meias - 1)
    const circulo = pontoDoGiro(g, t)
    redemoinhoDeAr(g.cena, circulo.centro, circulo.raio + 0.06 * s, g.rumo + giroEm(t), 1, 0.25 + 0.5 * rapidez, g.cor, 320, circulo.normal)
  }
}

/** A mão no giro (no espaço da peça): o braço estendido do ombro pra foice, que o puxa (sobe e desce com ela). */
function maoNoGiro(g: Golpe, t: number): THREE.Vector3 {
  const { peca } = g
  const ombro = ossoRPG(peca, 'RightArm')
  if (!ombro) return MAO_NO_GIRO.clone()
  const noOmbro = ombro.getWorldPosition(new THREE.Vector3())
  const rumo = pontoDoGiro(g, t).pe.sub(noOmbro)
  if (rumo.lengthSq() < 1e-8) return MAO_NO_GIRO.clone()
  const alvo = peca.worldToLocal(noOmbro.addScaledVector(rumo.normalize(), 0.185 * peca.scale.x))
  // no começo, com a foice ainda saindo da mão, o braço vai de lado
  return MAO_NO_GIRO.clone().lerp(alvo, sobe(t, GIRO_DE, GIRO_DE + 300))
}

/** O raio da corrente no giro: vai saindo. */
const raioDoGiro = (t: number) => RAIO_DO_GIRO_DE + (RAIO_DO_GIRO_ATE - RAIO_DO_GIRO_DE) * sobe(t, GIRO_DE, 1400)

/** Um ponto do círculo inclinado do giro: o pé do cabo, o rumo em que ele anda, a altura (de -1, rente ao chão, a 1, no
 * alto) e o círculo (o centro, a normal e o raio). */
interface PontoDoGiro {
  pe: THREE.Vector3
  rumo: THREE.Vector3
  altura: number
  centro: THREE.Vector3
  normal: THREE.Vector3
  raio: number
}

/**
 * Onde a foice está no giro, no instante `t`. Ela fica do lado da mão (a direita do peão), atrasada (a velocidade a puxa
 * pra trás), e a distância do eixo do corpo é o braço mais a corrente. O círculo inclina conforme a corrente sai: o
 * ponto mais baixo fica parado no mundo, um quarto de volta antes do fim do giro (no fim, ela está subindo, como o
 * martelo antes de ser solto), com o pé do cabo a `PE_NO_PONTO_BAIXO` da base; o mais alto, do outro lado, fica tão
 * acima do ombro quanto o baixo ficou abaixo. No parafuso, o círculo sobe junto com o corpo.
 */
function pontoDoGiro(g: Golpe, t: number): PontoDoGiro {
  const s = g.peca.scale.x
  const pulo = Math.sin(Math.PI * fracao(t, PULO_DE, PULO_ATE))
  const centro = g.lugar.clone().addScaledVector(CIMA, (CENTRO_DO_GIRO + ALTURA_DO_PULO * pulo) * s)
  const lado = (rumo: number, atraso: number) => new THREE.Vector3(-Math.cos(rumo), 0, Math.sin(rumo)).applyAxisAngle(CIMA, -atraso)
  const atrasoNoFim = 0.75
  const fora = lado(g.rumo + giroEm(t), 0.5 + (atrasoNoFim - 0.5) * fracao(t, GIRO_DE, GIRO_ATE))
  const embaixo = lado(g.rumo, atrasoNoFim).applyAxisAngle(CIMA, -Math.PI / 2)
  const raio = (ATE_A_MAO + raioDoGiro(t)) * s
  const desce = (CENTRO_DO_GIRO - PE_NO_PONTO_BAIXO) * s * sobe(t, GIRO_DE + 100, 1150)
  const cos = fora.dot(embaixo)
  const sen = new THREE.Vector3().crossVectors(embaixo, fora).y
  // devagar, no começo, a corrente ainda curta cai um pouco
  const cai = 0.1 * s * (1 - fracao(t, GIRO_DE, GIRO_DE + 900))
  const pe = centro.clone().addScaledVector(fora, raio).addScaledVector(CIMA, -desce * cos - cai)
  const rumo = new THREE.Vector3().crossVectors(CIMA, fora).multiplyScalar(raio).addScaledVector(CIMA, desce * sen).normalize()
  const normal = CIMA.clone().addScaledVector(embaixo, desce / raio).normalize()
  return { pe, rumo, altura: desce > 1e-6 ? -cos * (desce / ((CENTRO_DO_GIRO - PE_NO_PONTO_BAIXO) * s)) : 0, centro, normal, raio }
}

/** A foice no giro: no círculo inclinado, o cabo na linha da corrente (pra fora da mão) e a lâmina na frente. */
function lugarNoGiro(g: Golpe, t: number, mao: THREE.Vector3): Lugar {
  const { pe, rumo } = pontoDoGiro(g, t)
  return lugarComRumos(pe, pe.clone().sub(mao), rumo)
}

function lugarDaFoice(g: Golpe, t: number, mao: THREE.Vector3): Lugar {
  if (g.volta) return lugarNaVolta(g, t)
  if (!g.deLonge && t >= ARCO_DE) return lugarNoArco(g, t, mao)
  if (g.deLonge && (g.voo || giroEm(t) >= VOLTAS * Math.PI * 2 - SOLTA_ANTES)) return lugarNoVoo(g, t, mao)
  const noGiro = lugarNoGiro(g, t, mao)
  // no começo, a foice sai da mão pro giro
  const sai = sobe(t, 0, SOLTA_ATE)
  return g.daMao && sai < 1 ? misturar(g.daMao, noGiro, sai) : noGiro
}

/** Um osso da vítima no mundo; sem ele (a peça de madeira), a fração da altura dela em cima da casa. */
function naVitima(vitima: THREE.Object3D, nome: string, fracao: number): THREE.Vector3 {
  const osso = ossoRPG(vitima, nome)
  if (osso) return osso.getWorldPosition(new THREE.Vector3())
  return vitima.position.clone().addScaledVector(CIMA, fracao * 0.9 * vitima.scale.y)
}

// --- de perto: o arco ---------------------------------------------------------------------------------------------

/** O ponto do arco no ângulo `angulo` (0 é o alto do arco, 90° é o peito da vítima). */
const noArco = (a: NonNullable<Golpe['arco']>, angulo: number, raio: number) =>
  a.pivo.clone().addScaledVector(a.e2, raio * Math.cos(angulo)).addScaledVector(a.e1, raio * Math.sin(angulo))

function montarArco(g: Golpe): NonNullable<Golpe['arco']> {
  const { peca, vitima } = g
  // o pivô: a mão erguida no fim do giro, virado pra vítima
  const virada = new THREE.Matrix4().compose(g.lugar, new THREE.Quaternion().setFromAxisAngle(CIMA, g.rumo), peca.scale)
  const pivo = MAO_ERGUIDA.clone().applyMatrix4(virada)
  vitima.updateWorldMatrix(true, true)
  const peito = naVitima(vitima, 'Spine2', 0.6)
  const e1 = peito.clone().sub(pivo).normalize()
  const emPe = CIMA.clone().addScaledVector(e1, -CIMA.dot(e1)).normalize()
  // inclinado pro lado da mão (a direita do peão): o arco vem do alto, à direita, e desce cruzando a peça
  const lado = new THREE.Vector3().crossVectors(e1, emPe).normalize()
  const e2 = emPe.multiplyScalar(Math.cos(INCLINACAO_DO_ARCO)).addScaledVector(lado, Math.sin(INCLINACAO_DO_ARCO)).normalize()
  // a cabeça da foice passa no peito: o pé do cabo fica um cabo antes
  const raio = peito.distanceTo(pivo) - CABO * peca.scale.x
  const arco = { pivo, e1, e2, raio, ate: ARCO_NO_MAXIMO, doGiro: raioDoGiro(ARCO_DE) * peca.scale.x }
  // onde a cabeça da foice chega no chão
  for (let a = Math.PI / 2; a <= ARCO_NO_MAXIMO; a += 0.01) {
    if (noArco(arco, a, raio + CABO * peca.scale.x).y <= CHAO + 0.01) {
      arco.ate = a
      break
    }
  }
  return arco
}

function lugarNoArco(g: Golpe, t: number, mao: THREE.Vector3): Lugar {
  const s = g.peca.scale.x
  if (!g.arco) {
    g.arco = montarArco(g)
    g.soltou = true
    g.avisos.aoSoltar(false)
  }
  const a = g.arco
  // acelera até o chão e fica cravada
  const u = Math.pow(fracao(t, ARCO_DE, ARCO_ATE), 1.7)
  const angulo = ARCO_COMECA + (a.ate - ARCO_COMECA) * u
  // a corrente sai do raio do giro até o da distância antes do alto do arco
  const raio = a.doGiro + (a.raio - a.doGiro) * sobe(angulo, ARCO_COMECA, THREE.MathUtils.degToRad(20))
  const pe = noArco(a, angulo, raio)
  const fora = pe.clone().sub(a.pivo)
  const rumo = a.e1.clone().multiplyScalar(Math.cos(angulo)).addScaledVector(a.e2, -Math.sin(angulo))
  let lugar = lugarComRumos(pe, fora, rumo)
  // o começo do arco sai de onde a foice estava no giro
  const doGiro = sobe(t, ARCO_DE, ARCO_DE + 110)
  if (doGiro < 1) lugar = misturar(lugarNoGiro(g, t, mao), lugar, doGiro)
  if (!g.cortou && angulo >= Math.PI / 2) {
    g.cortou = true
    const normal = new THREE.Vector3().crossVectors(a.e1, a.e2).normalize()
    if (normal.y < 0) normal.negate()
    g.avisos.aoCortar({ normal, ponto: noArco(a, Math.PI / 2, a.raio + CABO * s) })
  }
  if (!g.bateu && t >= ARCO_ATE) {
    g.bateu = true
    g.avisos.aoBaterNoChao(naFoice(lugar, new THREE.Vector3(CABO, 0, 0)))
  }
  // cravada no chão um instante; depois ele puxa e ela volta
  if (t >= CRAVADA_ATE && !g.volta) comecarAVolta(g, t, lugar)
  return lugar
}

// --- de longe: o voo, o gancho e o rasgo -------------------------------------------------------------------------------

function lugarNoVoo(g: Golpe, t: number, mao: THREE.Vector3): Lugar {
  const { peca, vitima } = g
  const s = peca.scale.x
  if (!g.voo) {
    const de = lugarNoGiro(g, t, mao)
    // o gancho: entre o ombro e o pescoço, do lado da mão do peão; o cabo no rumo do voo e a lâmina pra baixo
    const rumo = vitima.position.clone().sub(g.lugar).setY(0).normalize()
    // `lado` é a esquerda do peão: o gancho pega o ombro do lado da mão dele (a direita) e o rasgo sai do outro lado
    const lado = new THREE.Vector3().crossVectors(CIMA, rumo).normalize()
    const vx = vitima.scale.x
    vitima.updateWorldMatrix(true, true)
    const pescoco = naVitima(vitima, 'Neck', 0.68)
    const ombros = ['LeftArm', 'RightArm'].map((nome) => naVitima(vitima, nome, 0.64))
    const ombro = ombros[0].dot(lado) < ombros[1].dot(lado) ? ombros[0] : ombros[1]
    if (ombro.distanceTo(pescoco) < 0.01 * vx) ombro.addScaledVector(lado, -0.09 * vx)
    const entra = pescoco.clone().lerp(ombro, 0.55).addScaledVector(rumo, -0.02 * vx)
    // sai do outro lado, embaixo, na frente: o rasgo do ombro pro quadril
    const sai2 = naVitima(vitima, 'Hips', 0.48).addScaledVector(CIMA, -0.04 * vitima.scale.y).addScaledVector(lado, 0.09 * vx).addScaledVector(rumo, -0.08 * vx)
    const giroPreso = lugarComRumos(new THREE.Vector3(), rumo, CIMA.clone().negate()).giro
    const preso: Lugar = { pe: entra.clone().sub(GANCHO.clone().multiplyScalar(s).applyQuaternion(giroPreso)), giro: giroPreso }
    const ms = Math.max(220, (de.pe.distanceTo(preso.pe) / (VOO * s)) * 1000)
    g.voo = { de, preso, sai: t, chega: t + ms, puxa: Math.max(t + ms + PUXA_DEPOIS, GIRO_ATE + 160), entra, sai2 }
    g.soltou = true
    g.avisos.aoSoltar(true)
  }
  const v = g.voo
  if (t < v.chega) {
    const u = fracao(t, v.sai, v.chega)
    const pe = v.de.pe.clone().lerp(v.preso.pe, u).addScaledVector(CIMA, 0.12 * s * v.de.pe.distanceTo(v.preso.pe) * Math.sin(Math.PI * u))
    const lugar = { pe, giro: v.de.giro.clone().slerp(v.preso.giro, sobe(u, 0, 0.7)) }
    linhasDeVelocidade(g.cena, naFoice(lugar, new THREE.Vector3(CABO, 0, 0)), v.preso.pe.clone().sub(v.de.pe).normalize().multiplyScalar(VOO), 0.05 * s, 0xffffff, 1)
    return lugar
  }
  if (!g.prendeu) {
    g.prendeu = true
    g.avisos.aoPrender(v.entra.clone(), v.preso.pe.clone().sub(v.de.pe).normalize())
  }
  if (t < v.puxa) return v.preso
  // o rasgo: o gancho corre do ombro ao quadril do outro lado e sai
  const u = fracao(t, v.puxa, v.puxa + RASGA_MS)
  const desloca = v.sai2.clone().sub(v.entra).multiplyScalar(suave(u))
  const lugar = { pe: v.preso.pe.clone().add(desloca), giro: v.preso.giro.clone() }
  if (!g.cortou && u >= 0.4) {
    g.cortou = true
    const rumo = g.lugar.clone().sub(vitima.position).setY(0).normalize()
    const normal = new THREE.Vector3().crossVectors(v.sai2.clone().sub(v.entra), rumo).normalize()
    if (normal.y < 0) normal.negate()
    g.avisos.aoCortar({ normal, ponto: v.entra.clone().lerp(v.sai2, 0.5) })
  }
  if (u >= 1 && !g.volta) comecarAVolta(g, t, lugar)
  return lugar
}

// --- a volta pra mão ------------------------------------------------------------------------------------------------

function comecarAVolta(g: Golpe, t: number, de: Lugar) {
  const mao = g.conta.mao.getWorldPosition(new THREE.Vector3())
  g.volta = { de: { pe: de.pe.clone(), giro: de.giro.clone() }, inicio: t, ms: Math.max(RECOLHE_MS, (de.pe.distanceTo(mao) / (VOLTA * g.peca.scale.x)) * 1000) }
  if (!g.recolheu) {
    g.recolheu = true
    g.avisos.aoRecolher()
  }
}

function lugarNaVolta(g: Golpe, t: number): Lugar {
  const v = g.volta as NonNullable<Golpe['volta']>
  const u = fracao(t, v.inicio, v.inicio + v.ms)
  const naMao = lugarDaMatriz(foiceNaMao(g.conta))
  // sai do chão (ou do corpo) subindo um pouco e vem pela corrente até a mão
  const pe = v.de.pe.clone().lerp(naMao.pe, suave(u)).addScaledVector(CIMA, 0.18 * g.peca.scale.x * Math.sin(Math.PI * u))
  const lugar = { pe, giro: v.de.giro.clone().slerp(naMao.giro, sobe(u, 0.3, 1)) }
  if (u >= 1) {
    // de volta na mão: a da pele aparece e a solta some (no encerrar)
    g.terminou = true
    faisca(g.cena, naMao.pe, 0xffffff, 0.12 * g.peca.scale.x, 120)
  }
  return lugar
}
