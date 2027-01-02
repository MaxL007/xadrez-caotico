import * as THREE from 'three'
import { girarOssoNoMundo, ossoRPG } from '../pecas/ossos'
import { pedirMao } from '../pecas/dedos'
import { menosMovimento } from './golpeQuePesa'

// O realismo das ações (pedido do usuário): quanto da física de verdade cada ação segue. 100% seria um boneco de pano
// solto, com os membros sacudidos por cada tranco; 0% é a peça dura de desenho animado. O jogo fica no meio: a física dá
// o rumo (o corpo arrancado com o peito na frente e os braços e as pernas jogados pra trás, o embalo que continua quando
// a cabeça para, o chão que afunda conforme o peso de quem cai) e o desenho animado dá o exagero e o tempo.
// Por enquanto segue o realismo o Puxão Divino; uma ação nova usa `realismo()` e `corpoLargado()` do mesmo jeito.

/** A porcentagem de realismo (0 a 1) das ações que a seguem. */
export const REALISMO = 0.7

/** O realismo valendo agora: quem pediu menos movimento vê os membros sacudindo bem menos. */
export function realismo(): number {
  return REALISMO * (menosMovimento() ? 0.35 : 1)
}

/** O peso de cada peça, pela conta de sempre do xadrez: o rei, que não sai do tabuleiro, pesa como a rainha. */
const MASSA: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 9 }

export function massaDaPeca(tipo: unknown): number {
  return MASSA[String(tipo)] ?? 3
}

/** As patas do cavalo (a coxa e a canela de cada uma): dianteira e traseira, direita e esquerda. */
export const PATAS_DO_CAVALO = ['DD', 'DE', 'TD', 'TE'] as const

/** Os ossos que o corpo largado mexe: quem usa salva estes antes e desfaz depois, a cada quadro. No cavalo, também o
 * pescoço, o rabo e as patas dele (nas outras peças esses ossos não existem e ficam de fora). */
export const OSSOS_DO_CORPO_LARGADO = [
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'LeftArm',
  'LeftForeArm',
  'RightArm',
  'RightForeArm',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
  'Pescoco',
  'Cauda',
  ...PATAS_DO_CAVALO.flatMap((pata) => [`Pata_${pata}`, `Canela_${pata}`]),
]

/** A peça é o cavalo montado: o corpo que reage é o do cavalo, e o cavaleiro vai com ele, de pernas na sela. */
export const ehCavalo = (peca: THREE.Object3D) => peca.userData.tipo === 'n'

/** O meio da cabeça do cavalo no espaço do osso do pescoço dele (medido no modelo): segue o pescoço quando ele mexe. */
const CABECA_NO_PESCOCO = new THREE.Vector3(0, 0.246, -0.121)

/** Onde está a cabeça do cavalo agora, no mundo (null nas outras peças). Na frente da peça e mais baixa que a do
 * cavaleiro: é nela que pega o golpe de quem vem de frente. */
export function cabecaDoCavalo(peca: THREE.Object3D): THREE.Vector3 | null {
  const pescoco = ehCavalo(peca) ? ossoRPG(peca, 'Pescoco') : undefined
  if (!pescoco) return null
  pescoco.updateWorldMatrix(true, false)
  return pescoco.localToWorld(CABECA_NO_PESCOCO.clone())
}

export interface PoseLargada {
  /** O quanto os membros ficam pra trás, arrancados (1), soltos (0) ou jogados pra frente pelo embalo (negativo). */
  pratras: number
  /** O quanto braços e pernas se abrem pros lados (0 a 1): na pancada no chão, o corpo se esparrama. */
  abertura: number
  /** O peito pra frente, as costas arqueadas (0 a 1). */
  arco: number
  /** Os quatro membros jogados pro mesmo lado (-1 a 1, positivo pra esquerda da peça): girando, ficam pra trás do giro. */
  deLado?: number
}

const LADO = new THREE.Vector3(1, 0, 0)
const FRENTE = new THREE.Vector3(0, 0, 1)

function girar(peca: THREE.Object3D, nome: string, eixo: THREE.Vector3, angulo: number) {
  if (Math.abs(angulo) < 1e-4) return
  const osso = ossoRPG(peca, nome)
  if (osso) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
}

/**
 * A pose do corpo largado por cima do clipe, na medida do realismo: as costas arqueadas com o peito na frente, os
 * braços e as pernas pra trás (ou pra frente, no embalo), abertos, tremulando com o vento da velocidade. `agora` dá o
 * tremular; `fase` desencontra duas peças. Só nas peças RPG (as outras não têm ossos).
 */
export function corpoLargado(peca: THREE.Object3D, pose: PoseLargada, agora: number, fase = 0) {
  const r = realismo()
  if (r <= 0) return
  // o corpo jogado abre as mãos (quem chama depois pode pedir outra: os punhos da guarda, a palma no rosto)
  if (Math.abs(pose.pratras) + pose.abertura > 0.25) pedirMao(peca, 'ambas', 'aberta')
  peca.updateWorldMatrix(true, true)
  const lado = LADO.clone().transformDirection(peca.matrixWorld)
  const frente = FRENTE.clone().transformDirection(peca.matrixWorld)
  const pratras = pose.pratras * r
  const abertura = pose.abertura * r
  const deLado = (pose.deLado ?? 0) * r
  // o vento: os membros tremulam mais quanto mais pra trás estão
  const vento = (i: number) => Math.sin(agora / 37 + fase + i * 1.7) * 0.16 * Math.abs(pratras)
  // as costas arqueiam pra trás (o peito vai na frente); o pescoço compensa, a cabeça puxada pra frente
  const arco = pose.arco * r
  for (const nome of ['Spine', 'Spine1', 'Spine2']) girar(peca, nome, lado, -0.17 * arco)
  girar(peca, 'Neck', lado, 0.3 * arco)
  const cavalo = ehCavalo(peca)
  for (const [i, ladoDoCorpo] of (['Left', 'Right'] as const).entries()) {
    const pra = ladoDoCorpo === 'Left' ? 1 : -1
    // girar em volta do lado leva o membro pendurado pra trás (positivo) ou pra frente (negativo)
    girar(peca, `${ladoDoCorpo}Arm`, lado, 1.35 * pratras + vento(i))
    girar(peca, `${ladoDoCorpo}Arm`, frente, pra * (0.25 * Math.abs(pratras) + 0.9 * abertura) + 0.8 * deLado)
    girar(peca, `${ladoDoCorpo}ForeArm`, lado, 0.45 * pratras + vento(i + 2))
    // o cavaleiro fica de pernas na sela: soltas, elas atravessariam o cavalo
    if (cavalo) continue
    girar(peca, `${ladoDoCorpo}UpLeg`, lado, 0.7 * pratras + vento(i + 4) * 0.7)
    girar(peca, `${ladoDoCorpo}UpLeg`, frente, pra * (0.1 * Math.abs(pratras) + 0.35 * abertura) + 0.45 * deLado)
    // o joelho só dobra pra trás
    girar(peca, `${ladoDoCorpo}Leg`, lado, Math.max(0, 0.95 * pratras) + Math.abs(vento(i + 6)) * 0.6)
  }
  if (cavalo) cavaloLargado(peca, lado, frente, pratras, abertura, arco, deLado, vento)
}

/** O corpo largado do cavalo: as quatro patas pra trás e abertas (as canelas dobrando), o pescoço arqueado pra trás
 * com o peito na frente e o rabo arrastado pelo vento, como os membros de quem voa. */
function cavaloLargado(peca: THREE.Object3D, lado: THREE.Vector3, frente: THREE.Vector3, pratras: number, abertura: number, arco: number, deLado: number, vento: (i: number) => number) {
  for (const [i, pata] of PATAS_DO_CAVALO.entries()) {
    const pra = pata.endsWith('E') ? 1 : -1
    const dianteira = pata.startsWith('D')
    girar(peca, `Pata_${pata}`, lado, (dianteira ? 0.9 : 0.6) * pratras + vento(i + 8) * 0.8)
    girar(peca, `Pata_${pata}`, frente, pra * (0.1 * Math.abs(pratras) + 0.4 * abertura) + 0.4 * deLado)
    girar(peca, `Canela_${pata}`, lado, Math.max(0, 0.8 * pratras) + Math.abs(vento(i + 12)) * 0.5)
  }
  // girar em volta do lado leva o pescoço (que sobe pra frente) a baixar: arqueado e arrastado pelo vento, ele vai pra trás
  girar(peca, 'Pescoco', lado, -0.35 * arco - 0.2 * pratras + vento(15) * 0.4)
  girar(peca, 'Cauda', lado, 0.6 * pratras + vento(16))
}
