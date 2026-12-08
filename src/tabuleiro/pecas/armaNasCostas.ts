import * as THREE from 'three'
import type { SuporteNasCostas } from './equipamentos'
import { fundoDoTalabarte, geometriaDaPresilha } from './suporteNasCostas'

// A arma pendurada nas costas (pedido do usuário, 5/12): na captura, quem joga pode escolher os socos ou o chute mesmo
// com uma arma na mão. A espada, a katana e as kunais do peão já têm onde ficar (a bainha e as bolsas: embainharAntes,
// no lance); a arma da torre só aparece no golpe. A do bispo, da rainha e do rei (o cajado, o cristal, a lua, o cetro)
// não tem bainha: vai pras costas, atravessada, com o enfeite pra cima, e volta pra mão quando a peça chega na casa.
//
// A arma da mão é a camada `naMao` dos equipamentos (`userData.armaNaMao`, em vestirPeca): some, e uma cópia parada das
// mesmas malhas vai pro osso do peito. A cópia fica no espaço do osso, com a conta da pele: o que a malha com esqueleto
// faria com um vértice preso só a esse osso (osso no mundo × inverso da ligação × matriz de ligação), então ela segue
// o tronco quando ele dobra no soco. A arma é medida pelos triângulos dela: o cajado do bispo, recortado do modelo,
// divide os vértices com o corpo inteiro (a caixa da geometria seria a do corpo).
//
// O suporte (pedido do usuário, 8/12): com a arma nas costas aparece a tira atravessada no tronco (camada `suporte`, em
// vestirPeca), e uma presilha abraça a haste onde ela cruza a tira, no meio das costas. A arma recua o que precisar pra
// ficar por fora da tira (na rainha e no rei, a tira passa por cima da capa).

/** Onde fica o meio da arma, no espaço do modelo (frente em +Z): atrás do peito, por cima da couraça. */
const NAS_COSTAS = new THREE.Vector3(0, 0.47, -0.128)
/** O quanto ela fica deitada, a partir de em pé (o enfeite pra cima). */
const INCLINACAO = 0.95

/** Junta na caixa os vértices dos triângulos da malha, na pose de ligação (o espaço do modelo). */
function medirTriangulos(malha: THREE.SkinnedMesh, caixa: THREE.Box3) {
  const posicoes = malha.geometry.getAttribute('position')
  const indice = malha.geometry.getIndex()
  const v = new THREE.Vector3()
  const quantos = indice ? indice.count : posicoes.count
  for (let i = 0; i < quantos; i++) caixa.expandByPoint(v.fromBufferAttribute(posicoes, indice ? indice.getX(i) : i).applyMatrix4(malha.bindMatrix))
}

/** Onde a arma cruza o meio das costas (x = 0): o meio e o raio da haste ali, pelos triângulos cortados nesse plano. A
 * haste está deitada no plano das costas, então a largura em z é a grossura dela. */
function hasteNoMeio(malhas: THREE.SkinnedMesh[], noModelo: THREE.Matrix4): { y: number; z: number; raio: number } | null {
  let yMin = Infinity
  let yMax = -Infinity
  let zMin = Infinity
  let zMax = -Infinity
  const cantos = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (const malha of malhas) {
    const posicoes = malha.geometry.getAttribute('position')
    const indice = malha.geometry.getIndex()
    const matriz = noModelo.clone().multiply(malha.bindMatrix)
    const quantos = indice ? indice.count : posicoes.count
    for (let i = 0; i + 2 < quantos; i += 3) {
      for (let k = 0; k < 3; k++) cantos[k].fromBufferAttribute(posicoes, indice ? indice.getX(i + k) : i + k).applyMatrix4(matriz)
      for (let k = 0; k < 3; k++) {
        const a = cantos[k]
        const b = cantos[(k + 1) % 3]
        if (a.x > 0 === b.x > 0) continue
        const t = a.x / (a.x - b.x)
        const y = a.y + (b.y - a.y) * t
        const z = a.z + (b.z - a.z) * t
        yMin = Math.min(yMin, y)
        yMax = Math.max(yMax, y)
        zMin = Math.min(zMin, z)
        zMax = Math.max(zMax, z)
      }
    }
  }
  if (!Number.isFinite(zMin)) return null
  return { y: (yMin + yMax) / 2, z: (zMin + zMax) / 2, raio: (zMax - zMin) / 2 }
}

/** Pendura a arma da mão nas costas e devolve a função que a traz de volta. Sem arma de mão, não faz nada. */
export function pendurarArmaNasCostas(peca: THREE.Object3D): () => void {
  const naMao = (peca.userData.armaNaMao as THREE.SkinnedMesh[] | undefined)?.filter((m) => m.visible && m.parent)
  if (!naMao?.length) return () => {}
  const base = naMao[0]
  const osso = base.skeleton.bones.find((b) => b.name.replace(/^mixamorig:?/, '') === 'Spine2')
  if (!osso) return () => {}
  const indice = base.skeleton.bones.indexOf(osso)

  // a arma no espaço do modelo: o meio dela e o lado do enfeite (ao longo do braço, o enfeite fica do lado do corpo)
  const caixa = new THREE.Box3()
  for (const m of naMao) medirTriangulos(m, caixa)
  const meio = caixa.getCenter(new THREE.Vector3())
  // a arma na mão esquerda (x > 0) tem o enfeite pra -x; na direita, pra +x. Girando em Z, ele sobe e deita pro outro
  // lado, atravessado nas costas
  const giro = meio.x > 0 ? -(Math.PI / 2 - INCLINACAO) : Math.PI / 2 - INCLINACAO
  const noModelo = new THREE.Matrix4()
    .makeTranslation(NAS_COSTAS.x, NAS_COSTAS.y, NAS_COSTAS.z)
    .multiply(new THREE.Matrix4().makeRotationZ(giro))
    .multiply(new THREE.Matrix4().makeTranslation(-meio.x, -meio.y, -meio.z))
  // o suporte: a arma recua pra fora da tira, e a presilha vai onde ela cruza o meio das costas
  const suporte = peca.userData.suporteNasCostas as SuporteNasCostas | undefined
  const haste = suporte ? hasteNoMeio(naMao, noModelo) : null
  let presilha: THREE.BufferGeometry[] = []
  if (suporte && haste) {
    const fundo = fundoDoTalabarte(suporte.talabarte, haste.y)
    const recuo = Math.min(0, -(fundo + haste.raio + 0.008) - haste.z)
    noModelo.premultiply(new THREE.Matrix4().makeTranslation(0, 0, recuo))
    // a arma, na mão, fica ao longo do braço (em X): girada, esse é o rumo dela nas costas
    const rumo = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), giro)
    presilha = geometriaDaPresilha(new THREE.Vector3(0, haste.y, haste.z + recuo), rumo, haste.raio, fundo)
  }
  // a cópia vai pro osso: da geometria pro modelo (a ligação), a volta pras costas e do modelo pro osso
  const noOsso = base.skeleton.boneInverses[indice].clone().multiply(noModelo).multiply(base.bindMatrix)

  const copia = new THREE.Group()
  copia.name = 'armaNasCostas'
  for (const m of naMao) {
    const parte = new THREE.Mesh(m.geometry, m.material)
    parte.castShadow = m.castShadow
    copia.add(parte)
  }
  noOsso.decompose(copia.position, copia.quaternion, copia.scale)
  osso.add(copia)
  for (const m of naMao) m.visible = false

  // a tira aparece, e a presilha (no espaço do modelo) vai pro osso com a mesma conta, sem a volta da arma
  const presilhas = new THREE.Group()
  presilhas.name = 'presilhaNasCostas'
  const dourado = suporte?.malhas.find((m) => m.name.endsWith(':coroa'))?.material
  if (dourado) for (const geo of presilha) presilhas.add(Object.assign(new THREE.Mesh(geo, dourado), { castShadow: true }))
  base.skeleton.boneInverses[indice].clone().decompose(presilhas.position, presilhas.quaternion, presilhas.scale)
  osso.add(presilhas)
  for (const m of suporte?.malhas ?? []) m.visible = true

  let devolvida = false
  return () => {
    if (devolvida) return
    devolvida = true
    copia.removeFromParent()
    presilhas.removeFromParent()
    for (const geo of presilha) geo.dispose()
    for (const m of naMao) m.visible = true
    for (const m of suporte?.malhas ?? []) m.visible = false
  }
}
