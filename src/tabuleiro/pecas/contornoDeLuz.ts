import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// O contorno de luz em volta de uma arma quando ela vai ser usada (pedido do usuário, 15/12: primeiro a Foice dos
// Caminhos, depois as armas do tipo cajado: o cajado do bispo, o cristal e a lua da rainha e o cetro do rei). Duas
// cascas da arma estufadas pra fora (`ESTUFA`), desenhadas só do lado de dentro e somadas à luz da cena: a arma, na
// frente, esconde o meio delas, e sobra o contorno, fino e forte perto dela, largo e fraco por fora. As cascas saem da
// geometria com os pontos juntos (uma normal só em cada ponto), pra estufar sem abrir.

export const ESTUFA = [0.005, 0.017] as const

/** As cascas de uma geometria com os pontos já juntos e as normais: uma por `ESTUFA`. */
export function estufar(junta: THREE.BufferGeometry): THREE.BufferGeometry[] {
  return ESTUFA.map((estufa) => {
    const casca = junta.clone()
    const pos = casca.attributes.position as THREE.BufferAttribute
    const normal = casca.attributes.normal as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + normal.getX(i) * estufa, pos.getY(i) + normal.getY(i) * estufa, pos.getZ(i) + normal.getZ(i) * estufa)
    return casca
  })
}

export interface ContornoDeLuz {
  /** As cascas. */
  grupo: THREE.Group
  /** A força (0 some; 1 é o de sempre; acima, os pulsos) na hora `agora` (ms): a casca de dentro treme em dois e a de fora
   * pulsa devagar. */
  acender(forca: number, agora: number): void
  descartar(): void
}

const acasoDe = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** O contorno na cor `cor`: `montar` faz as malhas das cascas com os dois materiais (o de perto, mais claro, e o de fora). */
export function contornoDeLuz(cor: THREE.ColorRepresentation, montar: (perto: THREE.Material, longe: THREE.Material) => THREE.Object3D[]): ContornoDeLuz {
  const base = new THREE.Color(cor)
  const material = (c: THREE.Color) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false })
  const perto = material(base.clone().lerp(new THREE.Color(0xffffff), 0.45))
  const longe = material(base)
  const grupo = new THREE.Group()
  for (const malha of montar(perto, longe)) grupo.add(malha)
  grupo.visible = false
  return {
    grupo,
    acender(forca, agora) {
      grupo.visible = forca > 0.01
      if (!grupo.visible) return
      // em dois: um desenho a cada 83 ms
      const treme = 0.86 + 0.14 * acasoDe(Math.floor(agora / 83))
      perto.opacity = Math.min(1, 0.9 * forca * treme)
      longe.opacity = Math.min(0.7, 0.42 * forca * (0.8 + 0.2 * Math.sin(agora / 140)))
    },
    descartar() {
      grupo.removeFromParent()
      perto.dispose()
      longe.dispose()
    },
  }
}

const cascasProntas = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry[]>()

/** As cascas de uma geometria com pele, só dos triângulos dela (o cajado do modelo divide os pontos com o corpo), com os
 * ossos de cada ponto. Feitas uma vez por geometria. */
function cascasDaPele(geo: THREE.BufferGeometry): THREE.BufferGeometry[] {
  const pronta = cascasProntas.get(geo)
  if (pronta) return pronta
  const pos = geo.attributes.position
  const ossos = geo.attributes.skinIndex
  const pesos = geo.attributes.skinWeight
  const indice = geo.index
  const n = indice ? indice.count : pos.count
  const p = new Float32Array(n * 3)
  const o = new Uint16Array(n * 4)
  const w = new Float32Array(n * 4)
  for (let k = 0; k < n; k++) {
    const i = indice ? indice.getX(k) : k
    p[k * 3] = pos.getX(i)
    p[k * 3 + 1] = pos.getY(i)
    p[k * 3 + 2] = pos.getZ(i)
    for (let c = 0; c < 4; c++) {
      o[k * 4 + c] = ossos.getComponent(i, c)
      w[k * 4 + c] = pesos.getComponent(i, c)
    }
  }
  const solta = new THREE.BufferGeometry()
  solta.setAttribute('position', new THREE.BufferAttribute(p, 3))
  solta.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(o, 4))
  solta.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4))
  const junta = mergeVertices(solta, 1e-5)
  junta.computeVertexNormals()
  const cascas = estufar(junta)
  cascasProntas.set(geo, cascas)
  return cascas
}

/** O contorno das malhas com pele de uma arma (as da mão): cada casca segue os ossos da malha de onde saiu. Ligadas como
 * as malhas da peça (o lugar delas na cena não conta), então podem ficar em qualquer grupo. */
export function contornoDasMalhas(malhas: THREE.SkinnedMesh[], cor: THREE.ColorRepresentation): ContornoDeLuz {
  return contornoDeLuz(cor, (perto, longe) =>
    malhas.flatMap((malha) =>
      cascasDaPele(malha.geometry).map((geo, i) => {
        const casca = new THREE.SkinnedMesh(geo, i === 0 ? perto : longe)
        casca.bind(malha.skeleton, malha.bindMatrix)
        casca.frustumCulled = false
        return casca
      }),
    ),
  )
}
