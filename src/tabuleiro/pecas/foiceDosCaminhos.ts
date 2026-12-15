import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { MateriaisDaPeca } from './equipamentos'

// A Foice dos Caminhos do bispo (pedido do usuário, 14/12, da imagem dele; o nome é de 15/12): o cabo comprido de madeira, meio torto, com as
// amarras perto da cabeça e no pé; a cabeça de osso, com os chifres pra trás; e a lâmina comprida e estreita, saindo
// da cabeça e curvando de volta pro lado do cabo, com o fio do lado de dentro. A forma é a da imagem; as cores são os
// papéis da peça (toda arma segue as cores da peça): o cabo na palha (a madeira), as amarras no detalhe, a cabeça na
// armadura, a lâmina na armadura com o fio de aço.
//
// O referencial da foice: a origem é o alto do cabo, onde a cabeça fica; o cabo vai pra +X até o pé (`CABO`), e a
// lâmina sai da cabeça pra +Z (`LAMINA`), curvando pra +X. Y é a grossura da lâmina.

type Papel = keyof MateriaisDaPeca

export interface PecaDaFoice {
  geo: THREE.BufferGeometry
  papel: Papel
}

export const CABO = 0.64
export const LAMINA = 0.25
/** O quanto a ponta da lâmina curva pro lado do cabo. */
const CURVA = 0.085
const LARGURA = 0.05
const GROSSURA = 0.007
const FIO = 0.0055

/** O meio da lâmina em `t` (0 na cabeça, 1 na ponta), no plano XZ. */
const meioEm = (t: number) => new THREE.Vector2(0.012 + CURVA * t * t, 0.018 + (LAMINA - 0.018) * t)
const larguraEm = (t: number) => LARGURA * Math.pow(1 - t, 0.85) + 0.0015
/** A normal da curva, pro lado de dentro (+X, o do cabo). */
function normalEm(t: number): THREE.Vector2 {
  const d = new THREE.Vector2(2 * CURVA * t, LAMINA - 0.018).normalize()
  return new THREE.Vector2(d.y, -d.x)
}

/** A ponta da lâmina e o meio do fio, no referencial da foice (o golpe mede o corte por eles). */
export const PONTA = (() => {
  const p = meioEm(1)
  return new THREE.Vector3(p.x, 0, p.y)
})()
export const MEIO_DO_FIO = (() => {
  const p = meioEm(0.5).add(normalEm(0.5).multiplyScalar(larguraEm(0.5) * 0.45))
  return new THREE.Vector3(p.x, 0, p.y)
})()

/** Uma forma do plano XZ extrudada em Y (a grossura), centrada. */
function chapa(contorno: THREE.Vector2[], grossura: number, bisel = 0.0018): THREE.BufferGeometry {
  const forma = new THREE.Shape(contorno)
  const geo = new THREE.ExtrudeGeometry(forma, { depth: grossura, curveSegments: 4, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel * 0.7, bevelSegments: 1 })
  // a forma fica no plano XY do three.js, com a grossura em Z: o Y dela vira o Z da foice, e a grossura, o Y
  geo.translate(0, 0, -grossura / 2)
  geo.rotateX(Math.PI / 2)
  return geo
}

/** A lâmina: o dorso do lado de fora da curva e o lado de dentro até o fio; o fio, à parte, de aço. */
function geometriasDaLamina(): { corpo: THREE.BufferGeometry; fio: THREE.BufferGeometry } {
  const N = 32
  const dorso: THREE.Vector2[] = []
  const dentro: THREE.Vector2[] = []
  const gume: THREE.Vector2[] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const m = meioEm(t)
    const n = normalEm(t)
    const w = larguraEm(t)
    dorso.push(m.clone().addScaledVector(n, -w * 0.55))
    dentro.push(m.clone().addScaledVector(n, w * 0.45 - FIO * (1 - t * 0.7)))
    gume.push(m.clone().addScaledVector(n, w * 0.45))
  }
  // a base da lâmina, larga, abraçando o alto do cabo
  const base = [new THREE.Vector2(0.03, 0.0), new THREE.Vector2(-0.012, 0.0)]
  const corpo = chapa([...base, ...dorso, ...dentro.slice().reverse()], GROSSURA)
  const fio = chapa([...dentro, ...gume.slice().reverse()], GROSSURA * 0.45, 0.0008)
  return { corpo, fio }
}

/** O cabo meio torto: um tubo por uma curva quase reta. */
function geometriaDoCabo(): THREE.BufferGeometry {
  const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.01, 0, 0),
    new THREE.Vector3(0.17, 0.003, 0.002),
    new THREE.Vector3(0.34, -0.002, -0.003),
    new THREE.Vector3(0.5, 0.002, 0.001),
    new THREE.Vector3(CABO, 0, 0),
  ])
  return new THREE.TubeGeometry(curva, 40, 0.0095, 8, false)
}

/** As voltas de uma amarra em volta do cabo, de `de` a `ate`. */
function amarra(de: number, ate: number, voltas: number): THREE.BufferGeometry[] {
  return Array.from({ length: voltas }, (_, i) => {
    const x = de + ((ate - de) * (i + 0.5)) / voltas
    return new THREE.TorusGeometry(0.0108, 0.0022, 5, 14).rotateY(Math.PI / 2).rotateX(0.18 * (i % 2 ? 1 : -1)).translate(x, 0, 0)
  })
}

/** A cabeça de osso: o nó no alto do cabo, os chifres curvos pra trás e pra cima, e as pontas em volta. */
function geometriasDaCabeca(): THREE.BufferGeometry[] {
  const chifre = (comprimento: number, raio: number, direcao: THREE.Vector3, curva: THREE.Vector3, de: THREE.Vector3) => {
    const pontos = Array.from({ length: 6 }, (_, i) => {
      const t = i / 5
      return de.clone().addScaledVector(direcao, comprimento * t).addScaledVector(curva, comprimento * 0.35 * t * t)
    })
    const tubo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), 10, raio, 6, false)
    // afinando até a ponta: encolhe cada anel pelo quanto ele já andou
    const pos = tubo.attributes.position as THREE.BufferAttribute
    const centro = new THREE.Vector3()
    const v = new THREE.Vector3()
    const curvaDoTubo = new THREE.CatmullRomCurve3(pontos)
    for (let i = 0; i < pos.count; i++) {
      const anel = Math.floor(i / 7)
      const t = anel / 10
      curvaDoTubo.getPointAt(Math.min(1, t), centro)
      v.fromBufferAttribute(pos, i).sub(centro).multiplyScalar(1 - 0.85 * t).add(centro)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    return tubo
  }
  return [
    // o nó, um pouco achatado
    new THREE.SphereGeometry(0.02, 12, 10).scale(1.25, 0.95, 1.1).translate(0.006, 0, 0.004),
    // os dois chifres grandes, pra trás (-X) e saindo pros lados da lâmina
    chifre(0.06, 0.0072, new THREE.Vector3(-1, 0.25, -0.35).normalize(), new THREE.Vector3(0.2, 0.6, 0.6), new THREE.Vector3(-0.004, 0.008, -0.004)),
    chifre(0.06, 0.0072, new THREE.Vector3(-1, -0.25, -0.35).normalize(), new THREE.Vector3(0.2, -0.6, 0.6), new THREE.Vector3(-0.004, -0.008, -0.004)),
    // as pontas menores: uma pra cima do dorso da lâmina e duas atrás
    chifre(0.03, 0.0045, new THREE.Vector3(-0.6, 0, 1).normalize(), new THREE.Vector3(-0.6, 0, 0), new THREE.Vector3(-0.008, 0, 0.012)),
    chifre(0.028, 0.004, new THREE.Vector3(-0.3, 0.5, -1).normalize(), new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0.004, 0.006, -0.014)),
    chifre(0.028, 0.004, new THREE.Vector3(-0.3, -0.5, -1).normalize(), new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0.004, -0.006, -0.014)),
  ]
}

/** A foice no expositor, como na imagem: o cabo deitado com a cabeça à esquerda e a lâmina descendo dela e curvando
 * pro lado do cabo; inclinada, a cabeça em cima, pra caber melhor no cartão. */
export function foiceSozinha(materiais: Record<Papel, THREE.Material>): THREE.Object3D {
  const foice = new THREE.Group()
  for (const { geo, papel } of pecasDaFoice()) foice.add(new THREE.Mesh(geo, materiais[papel]))
  // o cabo pra direita (X), a lâmina pra baixo (Z do referencial vira -Y) e a grossura pra câmera
  foice.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)))
  const grupo = new THREE.Group()
  grupo.add(foice)
  grupo.rotation.z = -0.55
  return grupo
}

let foiceJunta: Map<Papel, THREE.BufferGeometry> | null = null

/** A foice fora do esqueleto (no referencial dela), nas cores da peça, com uma malha por papel: a do golpe. */
export function foiceSolta(materiais: Record<Papel, THREE.Material>): THREE.Group {
  if (!foiceJunta) {
    const porPapel = new Map<Papel, THREE.BufferGeometry[]>()
    for (const { geo, papel } of pecasDaFoice()) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone()
      if (g.getAttribute('uv')) g.deleteAttribute('uv')
      porPapel.set(papel, [...(porPapel.get(papel) ?? []), g])
    }
    foiceJunta = new Map([...porPapel].map(([papel, geos]) => [papel, mergeGeometries(geos) as THREE.BufferGeometry]))
  }
  const grupo = new THREE.Group()
  for (const [papel, geo] of foiceJunta) {
    const malha = new THREE.Mesh(geo, materiais[papel])
    malha.castShadow = true
    grupo.add(malha)
  }
  return grupo
}

let pecasProntas: PecaDaFoice[] | null = null

/** A foice inteira, no referencial dela. */
export function pecasDaFoice(): PecaDaFoice[] {
  if (pecasProntas) return pecasProntas
  const { corpo, fio } = geometriasDaLamina()
  const pecas: PecaDaFoice[] = [
    { geo: geometriaDoCabo(), papel: 'palha' },
    // a tampa do pé
    { geo: new THREE.CylinderGeometry(0.0102, 0.0115, 0.012, 10).rotateZ(-Math.PI / 2).translate(CABO - 0.004, 0, 0), papel: 'armadura' },
    ...amarra(0.03, 0.068, 7).map((geo) => ({ geo, papel: 'detalhe' as const })),
    ...amarra(0.088, 0.1, 2).map((geo) => ({ geo, papel: 'detalhe' as const })),
    ...amarra(0.57, 0.605, 6).map((geo) => ({ geo, papel: 'detalhe' as const })),
    ...geometriasDaCabeca().map((geo) => ({ geo, papel: 'armadura' as const })),
    { geo: corpo, papel: 'armadura' },
    { geo: fio, papel: 'lamina' },
  ]
  for (const { geo } of pecas) {
    if (geo.index) continue
    geo.computeVertexNormals()
  }
  pecasProntas = pecas
  return pecas
}
