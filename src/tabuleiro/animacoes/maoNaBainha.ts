import * as THREE from 'three'
import { linhaDaBainhaDaKatana } from '../pecas/bainha'
import { levarBracoAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'

// A mão esquerda do peão descansa na bainha (pedido do usuário, 30/11: o braço passava por cima da katana e da espada
// guardadas e ficava bugado). O braço do peão pendurado encosta no tronco, e a bainha atravessa o quadril bem ali: não
// há como ela passar sem cruzar o braço. Então, como o samurai, ele apoia a mão nela, logo depois da guarda, com o
// antebraço na horizontal e o cotovelo pra trás. Vale nos clipes em que o braço fica solto (o descanso e a
// reverência), na proporção do peso deles na mistura: ao andar, ao golpear e nos gestos (em que o braço já sai da
// bainha, ou as duas mãos vão ao cabo) a mão solta aos poucos, e volta quando o clipe de descanso retorna.
//
// É uma pose por cima do clipe, como as da luta: antes do clipe o quadro desfaz, e depois dele posa de novo.

const CLIPES_COM_A_MAO_NA_BAINHA = new Set(['Parado', 'Reverencia', 'Sacrificio'])
const OSSOS = ['LeftArm', 'LeftForeArm', 'LeftHand']
/** O cotovelo dobra pra baixo e pra trás (no espaço da peça). */
const DOBRA = new THREE.Vector3(0.35, -1, -0.7)
/** Quanto depois da boca o pulso apoia: na espada, depois da cruzeta, que é larga. */
const DEPOIS_DA_BOCA: Record<string, number> = { katana: 0.05, espada: 0.075 }
/** A distância do pulso ao eixo da bainha: o raio da saya e o do pulso. */
const ACIMA_DO_EIXO = 0.049

const sayas = new WeakMap<THREE.Object3D, THREE.SkinnedMesh | null>()

function sayaDa(peca: THREE.Object3D): THREE.SkinnedMesh | null {
  let saya = sayas.get(peca)
  if (saya === undefined) {
    saya = null
    peca.traverse((filho) => {
      if (!saya && filho instanceof THREE.SkinnedMesh && filho.userData.material === 'BainhaKatana') saya = filho
    })
    sayas.set(peca, saya)
  }
  return saya
}

/** A parte da mistura que é de clipe com o braço solto. */
function pesoDoDescanso(peca: THREE.Object3D): number {
  const acoes = peca.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  if (!acoes) return 0
  let total = 0
  let soltos = 0
  for (const [nome, acao] of Object.entries(acoes)) {
    if (!acao.isScheduled()) continue
    const peso = acao.getEffectiveWeight()
    total += peso
    if (CLIPES_COM_A_MAO_NA_BAINHA.has(nome)) soltos += peso
  }
  return total > 0 ? soltos / total : 0
}

/**
 * Leva a mão esquerda do peão com a katana ou a espada até a bainha, no peso do descanso. Chamar depois do clipe;
 * devolve os ossos como o clipe deixou, pra restaurar antes do clipe seguinte (vazio quando não posou).
 */
export function posarMaoNaBainha(peca: THREE.Object3D): OssoSalvo[] {
  const arma = peca.userData.arma as string | undefined
  const depoisDaBoca = arma ? DEPOIS_DA_BOCA[arma] : undefined
  if (depoisDaBoca === undefined) return []
  const saya = sayaDa(peca)
  // a katana: a saya tem de estar à vista (a promoção e o cavaleiro a escondem). A espada usa a linha da saya escondida
  if (!saya || (arma === 'katana' && !saya.visible)) return []
  const linha = linhaDaBainhaDaKatana(saya)
  const quadril = ossoRPG(peca, 'Hips')
  if (!linha || !quadril) return []
  const peso = pesoDoDescanso(peca)
  if (peso < 0.01) return []
  const indice = saya.skeleton.bones.indexOf(quadril as THREE.Bone)
  if (indice < 0) return []
  // a saya só segue o quadril: da malha pro mundo pelo mesmo caminho do esqueleto
  saya.updateWorldMatrix(true, false)
  quadril.updateWorldMatrix(true, false)
  const naMalhaParaMundo = saya.matrixWorld
    .clone()
    .multiply(saya.bindMatrixInverse)
    .multiply(quadril.matrixWorld)
    .multiply(saya.skeleton.boneInverses[indice])
    .multiply(saya.bindMatrix)
  const boca = linha.boca.clone().applyMatrix4(naMalhaParaMundo)
  const rumo = linha.rumo.clone().transformDirection(naMalhaParaMundo)
  const apoio = linha.apoio.clone().transformDirection(naMalhaParaMundo)
  const escala = new THREE.Vector3().setFromMatrixScale(naMalhaParaMundo).x
  const alvo = boca.addScaledVector(rumo, depoisDaBoca * escala).addScaledVector(apoio, ACIMA_DO_EIXO * escala)
  const ossos = salvarOssos(peca, OSSOS)
  levarBracoAte(peca, 'Left', alvo, peso, DOBRA)
  return ossos
}

let posadas: OssoSalvo[] = []

/** O tabuleiro: antes dos clipes, a cada quadro. */
export function desfazerMaosNasBainhas() {
  restaurarOssos(posadas)
  posadas = []
}

/** O tabuleiro: logo depois dos clipes, antes das outras poses (elas partem do que esta deixou). */
export function posarMaosNasBainhas(pecas: Iterable<THREE.Object3D>) {
  for (const peca of pecas) posadas.push(...posarMaoNaBainha(peca))
}
