import * as THREE from 'three'

// A bainha da katana do peão (pedido do usuário, 30/11: "normalmente ambas ficam em um ângulo maior"). No modelo ela vem
// quase deitada, 16° pra baixo e aberta 45° pra fora, e o braço esquerdo pendurado passava por dentro dela. Ao carregar
// o modelo, a saya e o cabo que sai dela giram em volta da boca (onde a guarda encosta) até 38° pra baixo e 32° pra
// fora: a ponta desce atrás da coxa, mais rente ao corpo. A espada é guardada na mesma linha (`linhaDaBainha`, em
// equipamentos.ts, lê a geometria já girada). A mão esquerda descansa nela (`animacoes/maoNaBainha.ts`).

/** Graus pra baixo da horizontal. */
const PRA_BAIXO = 38
/** Graus pra fora, a partir de reto pra trás. */
const PRA_FORA = 32

/** A linha da bainha no espaço da malha: a boca, o rumo até a ponta e o lado de cima e de fora, onde a mão apoia. */
export interface LinhaDaBainha {
  boca: THREE.Vector3
  rumo: THREE.Vector3
  apoio: THREE.Vector3
}

function malhaDoMaterial(cena: THREE.Object3D, nome: string): THREE.SkinnedMesh | undefined {
  let achada: THREE.SkinnedMesh | undefined
  cena.traverse((filho) => {
    if (!achada && filho instanceof THREE.SkinnedMesh && !Array.isArray(filho.material) && filho.material.name === nome) achada = filho
  })
  return achada
}

/** Gira a bainha da katana do modelo do peão (uma vez, ao carregar: as peças clonadas usam a mesma geometria) e guarda
 * a linha dela na geometria da saya. */
export function inclinarBainhaDaKatana(cena: THREE.Object3D) {
  const saya = malhaDoMaterial(cena, 'BainhaKatana')
  const cabo = malhaDoMaterial(cena, 'CaboBainha')
  if (!saya || !cabo || saya.geometry.userData.linhaDaBainha) return
  const posicao = saya.geometry.attributes.position
  const pontos = Array.from({ length: posicao.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(posicao, i))
  const centro = pontos.reduce((soma, p) => soma.add(p), new THREE.Vector3()).divideScalar(pontos.length)
  // o comprimento da saya: o eixo em que os pontos mais se espalham (iteração de potência)
  let eixo = new THREE.Vector3(1, -0.3, -1).normalize()
  for (let i = 0; i < 30; i++) {
    const proximo = new THREE.Vector3()
    for (const p of pontos) {
      const q = p.clone().sub(centro)
      proximo.addScaledVector(q, q.dot(eixo))
    }
    eixo = proximo.normalize()
  }
  // da boca pra ponta, que fica atrás
  if (eixo.z > 0) eixo.negate()
  const inicio = Math.min(...pontos.map((p) => p.clone().sub(centro).dot(eixo)))
  const boca = centro.clone().addScaledVector(eixo, inicio)

  const baixo = THREE.MathUtils.degToRad(PRA_BAIXO)
  const fora = THREE.MathUtils.degToRad(PRA_FORA)
  // o braço esquerdo fica em +X: pra fora é +X
  const rumo = new THREE.Vector3(Math.sin(fora) * Math.cos(baixo), -Math.sin(baixo), -Math.cos(fora) * Math.cos(baixo))
  const giro = new THREE.Quaternion().setFromUnitVectors(eixo, rumo)
  for (const geometria of [saya.geometry, cabo.geometry]) {
    const p = geometria.attributes.position
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).sub(boca).applyQuaternion(giro).add(boca)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    p.needsUpdate = true
    const normal = geometria.attributes.normal
    if (normal) {
      for (let i = 0; i < normal.count; i++) {
        v.fromBufferAttribute(normal, i).applyQuaternion(giro)
        normal.setXYZ(i, v.x, v.y, v.z)
      }
      normal.needsUpdate = true
    }
    geometria.computeBoundingBox()
    geometria.computeBoundingSphere()
  }
  // a mão apoia em cima e um pouco por fora da saya
  const acima = new THREE.Vector3(0, 1, 0).addScaledVector(rumo, -rumo.y).normalize()
  const paraFora = new THREE.Vector3().crossVectors(rumo, acima).normalize()
  if (paraFora.x < 0) paraFora.negate()
  const apoio = acima.multiplyScalar(0.55).addScaledVector(paraFora, 0.85).normalize()
  const linha: LinhaDaBainha = { boca, rumo, apoio }
  saya.geometry.userData.linhaDaBainha = linha
}

/** A linha guardada por `inclinarBainhaDaKatana`, se a saya for a do modelo do peão. */
export function linhaDaBainhaDaKatana(saya: THREE.SkinnedMesh): LinhaDaBainha | undefined {
  return saya.geometry.userData.linhaDaBainha as LinhaDaBainha | undefined
}
