import * as THREE from 'three'
import { girarOssoNoMundo, levarBracoAte, levarPernaAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { fecharPunhos } from '../pecas/punhos'
import { cabecaDoCavalo } from '../sensacao/realismo'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { pedirMao } from '../pecas/dedos'
import { RITMO_DAS_CORRIDAS } from '../animacoes/ritmoDasCorridas'

// A luta de quem não tem arma (ou escolheu os socos ou o chute na captura). A pose vai por cima do clipe da peça, osso
// por osso, como a marreta da torre, e o lugar e o giro da peça inteira também são da luta enquanto ela dura.
// Os dois golpes são uma corrida desde a casa de quem bate até a vítima, por mais longe que ela esteja, e acabam num pulo
// (pedido do usuário, 9/12; antes a peça andava até perto e só corria o fim), de punho fechado (punhos.ts):
// - o soco: no fim da corrida a peça pula com o joelho de trás subindo, a mão da frente apontando e o punho de trás
//   puxado com o tronco torcido; no ar o tronco gira de uma vez e o punho sai com o corpo todo, de cima pra baixo, e
//   joga a vítima longe. Ela pousa um pouco adiante, agachada, e volta à guarda;
// - o chute é uma voadora: no pulo os joelhos recolhem, o corpo deita pra trás e as duas pernas esticam juntas no peito
//   da vítima. Do peito, a peça quica pra trás, vira de pé no ar e pousa agachada.
// A vítima é jogada pela força (nocaute.ts), e o lance a manda bem mais longe que antes.

export type GolpeSemArma = 'socos' | 'chute'

/** Só nos testes e nas fotos: o golpe que sai sempre, sem sorteio. */
let golpeForcado: GolpeSemArma | null = null
export function forcarGolpeSemArma(golpe: GolpeSemArma | null) {
  golpeForcado = golpe
}

export const sortearGolpeSemArma = (): GolpeSemArma => golpeForcado ?? (Math.random() < 0.5 ? 'socos' : 'chute')

/** Até onde o golpe chega, do centro de quem bate (no tamanho do modelo): o braço é curto, a perna vai mais longe. A
 * Oito Encadeado para no alcance dos socos. */
const ALCANCE: Record<GolpeSemArma, number> = { socos: 0.27, chute: 0.4 }
/** O quanto o pulo cobre, se der (no tamanho do modelo); o resto é corrida. */
const PULO: Record<GolpeSemArma, number> = { socos: 0.42, chute: 0.5 }
/** A velocidade da corrida, em tamanhos do modelo por segundo: sai parada, chega nela em `ACELERA_MS` e segue nela até o
 * pulo (antes a corrida durava no máximo 1 s, e de longe a peça voaria). */
const VELOCIDADE = 2.6 * RITMO_DAS_CORRIDAS
const ACELERA_MS = 400
/** A peça se agacha e inclina antes de sair correndo. */
const PREPARO_MS = 120
/** Os passos da corrida por segundo, no começo; rápida, a passada acompanha o chão (`PASSADA`), pro pé não deslizar. */
const PASSOS_POR_S = 3.4 * RITMO_DAS_CORRIDAS
/** O quanto o corpo anda numa volta das pernas (dois passos, no tamanho do modelo): os pés vão 0,13 pra frente e pra trás. */
const PASSADA = 0.52
/** O cavalo visto de cima (no tamanho do modelo): a cabeça vai até 0,45 na frente, o rabo até 0,32 atrás, e de lado ele
 * tem 0,2. */
const CAVALO_FRENTE = 0.45
const CAVALO_TRAS = 0.32
const CAVALO_LADO = 0.2

/** Do centro da vítima até a borda do corpo dela, no rumo de quem vem (no tamanho do modelo). O cavalo é comprido e
 * estreito: de frente, quem bate para diante da cabeça dele, não dentro dela (antes era 0,2 de qualquer lado, e o peão
 * socava de dentro da cabeça do cavalo); de lado, perto do flanco. */
export function bordaDaVitima(vitima: THREE.Object3D, atacante: THREE.Object3D): number {
  if (vitima.userData.tipo !== 'n') return 0.1
  vitima.updateWorldMatrix(true, false)
  const rumo = vitima.worldToLocal(atacante.getWorldPosition(new THREE.Vector3())).setY(0)
  if (rumo.lengthSq() < 1e-8) return CAVALO_FRENTE
  rumo.normalize()
  const comprido = rumo.z >= 0 ? CAVALO_FRENTE : CAVALO_TRAS
  return 1 / Math.hypot(rumo.z / comprido, rumo.x / CAVALO_LADO)
}

/** A que distância do centro da vítima quem bate fica no golpe, pra ele chegar nela esticado. */
export function distanciaDaLuta(golpe: GolpeSemArma, atacante: THREE.Object3D, vitima: THREE.Object3D): number {
  return ALCANCE[golpe] * atacante.scale.x + bordaDaVitima(vitima, atacante) * vitima.scale.x
}

/** Quanto dura a corrida de `corrida` (no mundo), em ms: acelerando até a `VELOCIDADE` e, se ainda faltar, nela. */
function duracaoDaCorrida(corrida: number, escala: number): number {
  const v = (VELOCIDADE * escala) / 1000
  const acelerando = (v * ACELERA_MS) / 2
  if (corrida <= acelerando) return Math.sqrt((2 * corrida * ACELERA_MS) / v)
  return ACELERA_MS + (corrida - acelerando) / v
}

/** O quanto a peça andou `ms` depois de sair correndo (no mundo). */
function andadoNaCorrida(l: Luta, ms: number): number {
  const v = (VELOCIDADE * l.peca.scale.x) / 1000
  const t = Math.min(Math.max(0, ms), l.correndo)
  const andado = t <= ACELERA_MS ? (v * t * t) / (2 * ACELERA_MS) : (v * ACELERA_MS) / 2 + v * (t - ACELERA_MS)
  return Math.min(l.corrida, andado)
}

/** Os instantes de cada luta, em ms desde o começo: o pulo, o acerto, o pouso e o fim. A corrida dura o que a distância
 * pede. */
interface Tempos {
  pulo: number
  acerto: number
  pouso: number
  fim: number
}

function temposDoGolpe(golpe: GolpeSemArma, corrida: number): Tempos {
  const pulo = PREPARO_MS + corrida
  if (golpe === 'socos') return { pulo, acerto: pulo + 250, pouso: pulo + 360, fim: pulo + 840 }
  return { pulo, acerto: pulo + 300, pouso: pulo + 680, fim: pulo + 1130 }
}

const OSSOS = ['Spine', 'Spine1', 'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']

// as poses, no espaço da peça (ela olha pra +z, o lado esquerdo fica em +x, e o modelo tem uns 0,75 de altura)
const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
/** Os punhos na frente do queixo. */
const GUARDA_ESQ = new THREE.Vector3(0.06, 0.55, 0.12)
const GUARDA_DIR = new THREE.Vector3(-0.06, 0.53, 0.1)
/** O cotovelo de quem corre vai pra trás. */
const COTOVELO_ESQ = new THREE.Vector3(0.3, -0.5, -1)
const COTOVELO_DIR = new THREE.Vector3(-0.3, -0.5, -1)
/** No soco: a mão da frente apontando pra vítima no pulo, e depois recolhida no peito. */
const MIRA_ESQ = new THREE.Vector3(0.07, 0.6, 0.24)
const RECOLHE_ESQ = new THREE.Vector3(0.09, 0.5, 0.05)
/** O punho direito puxado pra trás, carregando o soco. */
const CARGA_DIR = new THREE.Vector3(-0.15, 0.57, -0.1)
/** O soco passa do ponto de contato: atravessa a vítima (no tamanho do modelo). */
const ATRAVESSA = 0.07
/** No pulo do soco, o joelho de trás sobe na frente e a outra perna fica pra trás. */
const JOELHO_NO_PULO = new THREE.Vector3(-0.06, 0.2, 0.1)
const PERNA_DE_TRAS = new THREE.Vector3(0.06, 0.07, -0.16)
/** Pousando: um pé na frente do outro. */
const POUSO_DIR = new THREE.Vector3(-0.06, 0, 0.1)
const POUSO_ESQ = new THREE.Vector3(0.06, 0, -0.1)
/** Na voadora: os joelhos recolhidos no começo do pulo, e as pernas esticadas juntas (no corpo deitado, pra frente). */
const RECOLHIDO = 0.2
const ESTICADA = new THREE.Vector3(0.045, 0.0, 0.06)
/** Na voadora, os braços abertos pra trás e pra cima, pra equilibrar. */
const BRACO_ABERTO = new THREE.Vector3(0.21, 0.6, -0.1)
/** O quanto o corpo deita pra trás na voadora (rad). */
const DEITA = 1.3
/** A volta da voadora: do peito da vítima, a peça quica pra trás isso (no tamanho do modelo). */
const QUICA = 0.2
/** A altura do pulo do soco (no tamanho do modelo). */
const ALTURA_DO_PULO = 0.16

export interface AvisosDaLuta {
  /** A peça saiu do chão (o pulo do fim da corrida). */
  antes?: () => void
  /** O golpe chegou na vítima. */
  aoAcertar: () => void
  /** Um pé pisou: os passos da corrida e o pouso. */
  aoPisar?: () => void
}

interface Luta {
  peca: THREE.Object3D
  golpe: GolpeSemArma
  inicio: number
  tempos: Tempos
  /** Os ossos como o clipe deixou neste quadro: a pose da luta é desfeita pra eles antes do quadro seguinte. */
  ossos: OssoSalvo[]
  /** Onde a peça estava e pra onde olhava: a corrida parte daqui, e o giro volta pra cá no fim. */
  base: THREE.Vector3
  giro: THREE.Quaternion
  frente: THREE.Vector3
  /** O ponto do mundo onde o golpe acerta: a cabeça no soco, o peito na voadora. */
  alvo: THREE.Vector3
  /** O quanto a peça anda até o pulo, e até o acerto (no soco, o centro dela; na voadora, os pés). */
  corrida: number
  noAcerto: number
  /** A duração da corrida, em ms. */
  correndo: number
  pisadas: number
  avisou: boolean
  acertou: boolean
  pousou: boolean
  /** A peça já estava em pose de habilidade antes: não é a luta que tira a marca no fim. */
  jaEmPose: boolean
  continua: () => boolean
  avisos: AvisosDaLuta
}

const lutas = new Set<Luta>()

const suave = (t: number) => t * t * (3 - 2 * t)
/** 0 antes de `de`, 1 depois de `ate`, suave no meio. */
const sobe = (t: number, de: number, ate: number) => suave(Math.min(1, Math.max(0, (t - de) / (ate - de))))
const entre = (a: THREE.Vector3, b: THREE.Vector3, t: number) => a.clone().lerp(b, t)
/** Sai de uma vez e assenta no fim (o golpe estalando), entre `de` e `ate`. */
const estala = (t: number, de: number, ate: number) => 1 - (1 - Math.min(1, Math.max(0, (t - de) / (ate - de)))) ** 3
/** De 0 a 1 entre `de` e `ate`, sem curva. */
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / Math.max(1, ate - de)))

/** Começa o golpe, com quem bate já virado pra vítima, de onde ele estiver: corre até ela, pula e acerta. `continua`
 * falso (outro lance entrou no meio) larga a pose sem acertar. */
export function lutarSemArma(peca: THREE.Object3D, vitima: THREE.Object3D, golpe: GolpeSemArma, continua: () => boolean, avisos: AvisosDaLuta) {
  peca.updateWorldMatrix(true, true)
  vitima.updateWorldMatrix(true, true)
  const daPeca = peca.getWorldPosition(new THREE.Vector3())
  const daVitima = vitima.getWorldPosition(new THREE.Vector3())
  const frente = daVitima.clone().sub(daPeca).setY(0)
  const distancia = frente.length()
  if (distancia > 1e-4) frente.divideScalar(distancia)
  else frente.set(0, 0, 1).transformDirection(peca.matrixWorld).setY(0).normalize()
  const escala = peca.scale.x
  const tamanho = vitima.scale.y
  // no cavalo, o golpe pega na cabeça dele, que vem na frente; nos outros, o soco vai na cabeça e a voadora no peito
  const cabecaDoCavaloAqui = cabecaDoCavalo(vitima)
  const cabeca = ossoRPG(vitima, 'Head')
  const alvo =
    golpe === 'socos'
      ? (cabecaDoCavaloAqui ?? (cabeca ? cabeca.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.03 * tamanho, 0)) : daVitima.clone().add(new THREE.Vector3(0, 0.66 * tamanho, 0))))
      : (cabecaDoCavaloAqui?.sub(new THREE.Vector3(0, 0.1 * tamanho, 0)) ?? daVitima.clone().add(new THREE.Vector3(0, 0.42 * tamanho, 0)))
  const borda = bordaDaVitima(vitima, peca) * vitima.scale.x
  const noAcerto = golpe === 'socos' ? Math.max(0, distancia - distanciaDaLuta('socos', peca, vitima)) : Math.max(0.1 * escala, distancia - borda - 0.02 * tamanho)
  const corrida = Math.max(0, noAcerto - PULO[golpe] * escala)
  const correndo = corrida > 0.01 * escala ? duracaoDaCorrida(corrida, escala) : 0
  const jaEmPose = Boolean(peca.userData.poseDeHabilidade)
  // a inércia de quem anda não mexe na peça que corre e pula aqui
  peca.userData.poseDeHabilidade = true
  fecharPunhos(peca, true)
  lutas.add({
    peca,
    golpe,
    inicio: agoraDoJogo(),
    tempos: temposDoGolpe(golpe, correndo),
    ossos: salvarOssos(peca, OSSOS),
    base: peca.position.clone(),
    giro: peca.quaternion.clone(),
    frente,
    alvo,
    corrida,
    noAcerto,
    correndo,
    pisadas: 0,
    avisou: false,
    acertou: false,
    pousou: false,
    jaEmPose,
    continua,
    avisos,
  })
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

/** Onde a peça está: `anda` pra frente desde a base, `sobe` do chão (no mundo) e `deita` pra trás em volta dos pés. */
function porNoLugar(l: Luta, anda: number, sobe: number, deita = 0) {
  l.peca.position.copy(l.base).addScaledVector(l.frente, anda)
  l.peca.position.y += sobe
  l.peca.quaternion.copy(l.giro)
  if (deita) l.peca.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(LADO, -deita))
  l.peca.updateWorldMatrix(true, true)
}

/** Os pés correndo: cada um vai pra frente no ar e volta pelo chão; `agacha` desce o corpo (os pés ficam no chão). */
function pernasCorrendo(l: Luta, fase: number, peso: number, agacha: number) {
  const noMundo = (v: THREE.Vector3) => l.peca.localToWorld(v)
  for (const [lado, x, desvio] of [
    ['Left', 0.06, 0],
    ['Right', -0.06, Math.PI],
  ] as const) {
    const f = fase + desvio
    levarPernaAte(l.peca, lado, noMundo(new THREE.Vector3(x, agacha + 0.1 * Math.max(0, Math.cos(f)), 0.13 * Math.sin(f))), peso)
  }
}

/** Os braços de quem corre: cotovelo dobrado, cada mão indo com a perna do outro lado. */
function bracosCorrendo(l: Luta, fase: number, peso: number) {
  const noMundo = (v: THREE.Vector3) => l.peca.localToWorld(v)
  levarBracoAte(l.peca, 'Left', noMundo(new THREE.Vector3(0.13, 0.44 + 0.03 * Math.sin(fase + Math.PI), 0.02 + 0.11 * Math.sin(fase + Math.PI))), peso, COTOVELO_ESQ)
  levarBracoAte(l.peca, 'Right', noMundo(new THREE.Vector3(-0.13, 0.44 + 0.03 * Math.sin(fase), 0.02 + 0.11 * Math.sin(fase))), peso, COTOVELO_DIR)
}

/** Os dois pés no chão, com o corpo `agacha` mais baixo. */
function pernasNoChao(l: Luta, esquerdo: THREE.Vector3, direito: THREE.Vector3, agacha: number, peso: number) {
  levarPernaAte(l.peca, 'Left', l.peca.localToWorld(esquerdo.clone().setY(esquerdo.y + agacha)), peso)
  levarPernaAte(l.peca, 'Right', l.peca.localToWorld(direito.clone().setY(direito.y + agacha)), peso)
}

/** O preparo e a corrida, iguais nos dois golpes: devolve a fase dos passos. */
function correr(l: Luta, t: number): number {
  const escala = l.peca.scale.x
  const preparo = sobe(t, 0, PREPARO_MS)
  const andado = andadoNaCorrida(l, t - PREPARO_MS)
  // os passos começam no fim do preparo, no ritmo de quem sai e, rápida, no do chão; a fase segue no pulo, pra a pose
  // do pulo sair da passada
  const voltas = Math.max(Math.max(0, t - PREPARO_MS) * 0.001 * PASSOS_POR_S, andado / (PASSADA * escala))
  const agacha = 0.035 * preparo
  porNoLugar(l, andado, -agacha * escala)
  return voltas * 2 * Math.PI
}

function avisarPisadas(l: Luta, fase: number) {
  // um pé pisa a cada meia volta da fase (quando ele para de subir e começa a voltar pelo chão)
  const pisadas = fase < Math.PI / 2 ? 0 : Math.floor((fase - Math.PI / 2) / Math.PI) + 1
  if (pisadas > l.pisadas) {
    l.pisadas = pisadas
    l.avisos.aoPisar?.()
  }
}

/** O quanto a pose do pulo já entrou (no lugar da corrida) e o quanto a luta ainda segura a pose (solta no fim, pro
 * clipe assumir sem tranco). */
function pesos(l: Luta, t: number) {
  const noPulo = sobe(t, l.tempos.pulo - 60, l.tempos.pulo + 40)
  const fica = 1 - sobe(t, l.tempos.fim - 170, l.tempos.fim)
  return { noPulo, corre: sobe(t, 0, PREPARO_MS) * (1 - noPulo), fica }
}

function posarSoco(l: Luta, t: number) {
  const { peca, tempos } = l
  const escala = peca.scale.x
  const noMundo = (v: THREE.Vector3) => peca.localToWorld(v.clone())
  const fase = correr(l, t)
  const { noPulo, corre, fica } = pesos(l, t)
  if (t < tempos.pulo) avisarPisadas(l, fase)

  // o pulo: o corpo sobe e desce num arco, e anda do fim da corrida até o acerto; depois do acerto, só um pouco mais.
  // Pousando, o corpo desce dobrando os joelhos e volta a subir
  const agacha = 0.075 * estala(t, tempos.pouso, tempos.pouso + 80) * (1 - sobe(t, tempos.pouso + 130, tempos.fim - 60))
  if (t >= tempos.pulo) {
    const u = fracao(t, tempos.pulo, tempos.pouso)
    const anda = t < tempos.acerto ? l.corrida + (l.noAcerto - l.corrida) * fracao(t, tempos.pulo, tempos.acerto) : l.noAcerto + 0.05 * escala * sobe(t, tempos.acerto, tempos.pouso)
    porNoLugar(l, anda, (t < tempos.pouso ? 4 * ALTURA_DO_PULO * u * (1 - u) : -agacha) * escala)
  }
  // as pernas: correndo; no pulo, o joelho de trás sobe na frente e a outra fica pra trás; pousando, um pé na frente
  if (corre > 0.01) pernasCorrendo(l, fase, corre, 0.035 * sobe(t, 0, PREPARO_MS))
  const recolhe = noPulo * (1 - sobe(t, tempos.pouso - 110, tempos.pouso))
  if (recolhe > 0.01) {
    levarPernaAte(peca, 'Right', noMundo(JOELHO_NO_PULO), recolhe)
    levarPernaAte(peca, 'Left', noMundo(PERNA_DE_TRAS), recolhe)
  }
  const pousado = sobe(t, tempos.pouso - 110, tempos.pouso) * fica
  if (pousado > 0.01) pernasNoChao(l, POUSO_ESQ, POUSO_DIR, agacha, pousado)

  // o tronco: inclinado pra frente correndo; no pulo torce pra trás (o ombro direito carregando) e gira de uma vez no soco
  const carga = sobe(t, tempos.pulo - 30, tempos.pulo + 140) * (1 - sobe(t, tempos.acerto - 75, tempos.acerto - 20))
  const soco = estala(t, tempos.acerto - 75, tempos.acerto) * (1 - sobe(t, tempos.pouso + 180, tempos.fim))
  const guarda = sobe(t, tempos.pouso + 120, tempos.fim - 120)
  girarTronco(peca, LADO, 0.28 * corre + 0.12 * carga + 0.32 * soco)
  girarTronco(peca, CIMA, -0.75 * carga + 1.05 * soco)

  // os braços: correndo; no pulo, a esquerda aponta e a direita puxa; no soco, a direita sai e a esquerda recolhe
  if (corre > 0.01) bracosCorrendo(l, fase, corre)
  const pulo = noPulo * fica
  if (pulo > 0.01) {
    const alvoDoSoco = l.alvo.clone().addScaledVector(l.frente, ATRAVESSA * escala)
    const esquerda = entre(entre(entre(GUARDA_ESQ, MIRA_ESQ, sobe(t, tempos.pulo - 40, tempos.pulo + 120)), RECOLHE_ESQ, soco), GUARDA_ESQ, guarda)
    const direita = noMundo(entre(CARGA_DIR, GUARDA_DIR, guarda)).lerp(alvoDoSoco, soco * (1 - guarda))
    levarBracoAte(peca, 'Left', noMundo(esquerda), pulo)
    levarBracoAte(peca, 'Right', direita, pulo)
  }
}

function posarVoadora(l: Luta, t: number) {
  const { peca, tempos } = l
  const escala = peca.scale.x
  const noMundo = (v: THREE.Vector3) => peca.localToWorld(v.clone())
  const fase = correr(l, t)
  const { noPulo, corre, fica } = pesos(l, t)
  if (t < tempos.pulo) avisarPisadas(l, fase)
  // a altura dos pés no acerto: o peito da vítima
  const noPeito = l.alvo.y - l.base.y
  let anda = l.corrida
  let altura = 0
  let deita = 0
  let estica = 0
  let pousa = 0
  if (t >= tempos.pulo && t < tempos.acerto) {
    // subindo: os pés vão do chão ao peito, o corpo deita pra trás, os joelhos recolhem e esticam juntos no fim
    const u = fracao(t, tempos.pulo, tempos.acerto)
    anda = l.corrida + (l.noAcerto - l.corrida) * u
    altura = noPeito * (1 - (1 - u) * (1 - u))
    deita = DEITA * sobe(u, 0.05, 0.8)
    estica = estala(t, tempos.pulo + 0.45 * (tempos.acerto - tempos.pulo), tempos.acerto)
  } else if (t >= tempos.acerto) {
    // a volta: do peito, quica pra trás e cai, virando de pé no ar; pousa agachada e se levanta
    const v = fracao(t, tempos.acerto, tempos.pouso)
    anda = l.noAcerto - QUICA * escala * (1 - (1 - v) * (1 - v))
    altura = noPeito * (1 - v * v)
    deita = DEITA * (1 - sobe(v, 0, 0.85))
    estica = 1 - sobe(v, 0.05, 0.5)
    pousa = sobe(v, 0.35, 0.95)
  }
  const agacha = 0.09 * estala(t, tempos.pouso, tempos.pouso + 80) * (1 - sobe(t, tempos.pouso + 150, tempos.fim - 60))
  if (t >= tempos.pulo) porNoLugar(l, anda, t >= tempos.pouso ? -agacha * escala : altura, deita)
  // as pernas: correndo; recolhidas no pulo, esticadas juntas pra frente do corpo e, pousando, com os pés no chão
  if (corre > 0.01) pernasCorrendo(l, fase, corre, 0.035 * sobe(t, 0, PREPARO_MS))
  const noAr = noPulo * (1 - pousa)
  if (noAr > 0.01) {
    for (const [lado, x] of [
      ['Left', 1],
      ['Right', -1],
    ] as const) {
      const joelho = new THREE.Vector3(0.06 * x, RECOLHIDO, 0.1)
      levarPernaAte(peca, lado, noMundo(entre(joelho, new THREE.Vector3(ESTICADA.x * x, ESTICADA.y, ESTICADA.z), estica)), noAr)
    }
  }
  if (pousa * fica > 0.01) pernasNoChao(l, new THREE.Vector3(0.07, 0, -0.02), new THREE.Vector3(-0.07, 0, 0.04), agacha, pousa * fica)
  // o tronco: inclinado correndo; no ar dobra pra frente (a cabeça olha a vítima) e, pousando, segue um pouco curvado
  const curvado = sobe(t, tempos.pouso - 60, tempos.pouso) * (1 - sobe(t, tempos.pouso, tempos.fim))
  girarTronco(peca, LADO, 0.28 * corre + 0.32 * (deita / DEITA) + 0.18 * curvado)
  // os braços: correndo; abertos pra trás no ar; na guarda no pouso
  if (corre > 0.01) bracosCorrendo(l, fase, corre)
  const abertos = noPulo * (1 - sobe(t, tempos.pouso - 40, tempos.pouso + 200))
  const pulo = noPulo * fica
  if (pulo > 0.01) {
    for (const [lado, x] of [
      ['Left', 1],
      ['Right', -1],
    ] as const) {
      const guarda = lado === 'Left' ? GUARDA_ESQ : GUARDA_DIR
      levarBracoAte(peca, lado, noMundo(entre(guarda, new THREE.Vector3(BRACO_ABERTO.x * x, BRACO_ABERTO.y, BRACO_ABERTO.z), abertos)), pulo)
    }
    // os braços abertos pra trás no ar vão de mão aberta; na guarda, os punhos voltam a fechar
    if (abertos > 0.5) pedirMao(peca, 'ambas', 'aberta')
  }
}

/** A peça está no meio de um golpe: nessa hora não começa um gesto. */
export function estaLutando(peca: THREE.Object3D): boolean {
  for (const l of lutas) if (l.peca === peca) return true
  return false
}

/** Antes dos clipes, a cada quadro: tira a pose da luta, pro clipe partir do que ele mesmo deixou. */
export function desfazerPosesDasLutas() {
  for (const l of lutas) restaurarOssos(l.ossos)
}

/** O fim da luta (ou ela cortada no meio): a peça fica onde chegou, no chão, virada como estava, de mãos abertas. */
function terminar(l: Luta) {
  l.peca.position.y = l.base.y
  // só o rumo, pelo giro em volta do eixo de cima: o Euler tirado do quaternion vem espelhado com a peça virada pra -Z,
  // e a branca andava de costas pra casa (ver `rumoDaPeca`, em movimento.ts)
  const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(l.giro)
  l.peca.rotation.set(0, Math.atan2(frente.x, frente.z), 0)
  if (!l.jaEmPose) delete l.peca.userData.poseDeHabilidade
  fecharPunhos(l.peca, false)
  lutas.delete(l)
}

/** Depois dos clipes, a cada quadro: a pose da luta precisa ser a última a mexer nos ossos. */
export function atualizarLutas(agora: number) {
  for (const l of lutas) {
    if (!l.continua() || !l.peca.parent) {
      terminar(l)
      continue
    }
    const t = agora - l.inicio
    const { tempos } = l
    if (!l.avisou && t >= tempos.pulo) {
      l.avisou = true
      l.avisos.antes?.()
    }
    if (!l.acertou && t >= tempos.acerto) {
      l.acertou = true
      l.avisos.aoAcertar()
    }
    if (!l.pousou && t >= tempos.pouso) {
      l.pousou = true
      l.avisos.aoPisar?.()
    }
    if (t >= tempos.fim) {
      terminar(l)
      continue
    }
    l.ossos = salvarOssos(l.peca, OSSOS)
    if (l.golpe === 'socos') posarSoco(l, t)
    else posarVoadora(l, t)
  }
}
