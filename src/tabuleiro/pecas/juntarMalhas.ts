import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Menos desenhos por quadro (pedido do usuário, 4/12: o jogo leve no celular fraco sem perder o visual). Cada malha é
// um desenho pra placa de vídeo, e cada peça vestida tinha de 5 a 11: as do modelo (o corpo, os detalhes, o brilho) e
// as dos equipamentos, cada grupo de material à parte. No celular fraco, o custo de cada desenho pesa mais que os
// triângulos. Aqui, as malhas da peça que usam o mesmo material e o mesmo esqueleto viram uma só: a peça desenha 4 vezes
// (o tabuleiro inteiro, de ~210 pra ~130), com a mesma imagem.
//
// Ficam de fora as que acendem e apagam no jogo: a arma na mão, na bainha e nas costas da torre (as camadas `naMao`,
// `naBainha`, `nasCostas` e `nasCostas2`, o martelo esquerdo, dos equipamentos, e a `arsenal`, as armas novas), a katana do modelo e a peça da
// promoção, vestida parte por parte (cada parte aparece sozinha). O `nasCostas2` ficou de fora até 13/12: o martelo
// esquerdo virava parte do corpo, não sumia, e na luta havia três martelos (visto pelo usuário).
//
// As mãos entram junto: os dedos são ossos do mesmo esqueleto da peça (dedos.ts), não malhas que acendem e apagam.

/** Junta geometrias com índice e os mesmos atributos (simples, do mesmo tipo), em arrays tipados de uma vez. O
 * `mergeGeometries` do three.js monta o índice numa lista comum, número por número: com a armadura inteira (uns 250 mil
 * vértices), era o que mais pesava ao vestir a peça (pedido do usuário, 26/12: o jogo pesado). Null se alguma não serve
 * (sem índice, com outros atributos, intercalada ou com morph): quem chama junta pelo three.js. Os grupos (as tampas do
 * cone e do cilindro) ficam de fora, como no `mergeGeometries` sem `useGroups`: a malha junta tem um material só. */
export function juntarGeometrias(geometrias: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!geometrias.length) return null
  const nomes = Object.keys(geometrias[0].attributes)
  let vertices = 0
  let indices = 0
  for (const g of geometrias) {
    if (!g.index || Object.keys(g.morphAttributes).length || Object.keys(g.attributes).length !== nomes.length) return null
    for (const nome of nomes) {
      const atributo = g.getAttribute(nome)
      const primeiro = geometrias[0].getAttribute(nome)
      if (!(atributo instanceof THREE.BufferAttribute) || !(primeiro instanceof THREE.BufferAttribute)) return null
      if (atributo.itemSize !== primeiro.itemSize || atributo.normalized !== primeiro.normalized || atributo.array.constructor !== primeiro.array.constructor) return null
    }
    vertices += g.attributes.position.count
    indices += g.index.count
  }
  const junta = new THREE.BufferGeometry()
  for (const nome of nomes) {
    const primeiro = geometrias[0].getAttribute(nome) as THREE.BufferAttribute
    const Tipo = primeiro.array.constructor as new (n: number) => Float32Array | Uint16Array | Uint32Array
    const valores = new Tipo(vertices * primeiro.itemSize)
    let k = 0
    for (const g of geometrias) {
      const atributo = g.getAttribute(nome) as THREE.BufferAttribute
      const tamanho = atributo.count * atributo.itemSize
      valores.set((atributo.array as Float32Array | Uint16Array | Uint32Array).subarray(0, tamanho), k)
      k += tamanho
    }
    junta.setAttribute(nome, new THREE.BufferAttribute(valores, primeiro.itemSize, primeiro.normalized))
  }
  const lista = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices)
  let i = 0
  let base = 0
  for (const g of geometrias) {
    const indice = g.index!
    const origem = indice.array
    for (let j = 0; j < indice.count; j++) lista[i++] = origem[j] + base
    base += g.attributes.position.count
  }
  junta.setIndex(new THREE.BufferAttribute(lista, 1))
  return junta
}

// --- soltar a peça que sai do tabuleiro ---------------------------------------------------------------------------
// A geometria do modelo é de todas as peças do mesmo tipo, mas a juntada (`juntas:`), a dos equipamentos
// (`vestimenta:`) e a do corpo com o que a armadura esconde são só de uma. O tabuleiro tirava as peças sem soltar nada
// (pedido do usuário, 26/12: o jogo pesado e lento): cada tabuleiro novo, a prévia da Loja e a tela inicial deixavam a
// peça vestida inteira na placa de vídeo (o peão de Paladino, uns 20 MB), e o three.js segura a geometria desenhada até
// o `dispose`.

/** As geometrias que só uma peça usa, fora as que o nome da malha já diz (`juntas:` e `vestimenta:`). */
const SO_DE_UMA_PECA = new WeakSet<THREE.BufferGeometry>()
/** Marca a geometria feita pra uma peça só (uma cópia, sem atributo dividido com o modelo): sai com ela. */
export function daPeca(geometria: THREE.BufferGeometry): THREE.BufferGeometry {
  SO_DE_UMA_PECA.add(geometria)
  return geometria
}

/** Tira a peça da cena e solta o que é só dela: as malhas juntadas, as dos equipamentos, o corpo recortado, o mixer e a
 * textura dos ossos. Os materiais e a geometria do modelo são de todas e ficam. Soltar o que ainda está à vista só faz o
 * three.js mandar de novo pra placa no próximo desenho. */
export function soltarPeca(peca: THREE.Object3D) {
  peca.removeFromParent()
  const mixer = peca.userData.mixer as THREE.AnimationMixer | undefined
  mixer?.stopAllAction()
  mixer?.uncacheRoot(peca)
  peca.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return
    if (obj.name.startsWith('juntas:') || obj.name.startsWith('vestimenta:') || SO_DE_UMA_PECA.has(obj.geometry)) obj.geometry.dispose()
    if (obj instanceof THREE.SkinnedMesh) obj.skeleton.dispose()
  })
}

/** As malhas do modelo que acendem e apagam (a katana do modelo e a bainha dela). */
const DO_MODELO_QUE_ALTERNAM = new Set(['EspadaLamina', 'EspadaCabo', 'CaboBainha', 'BainhaKatana'])

/** O material usa as coordenadas de textura? Sem textura, elas não vão pra malha junta. */
function usaTextura(material: THREE.Material): boolean {
  const m = material as THREE.MeshStandardMaterial
  return Boolean(m.map || m.normalMap || m.roughnessMap || m.metalnessMap || m.aoMap || m.emissiveMap || m.alphaMap || m.bumpMap || m.lightMap)
}

/** Uma cópia só com o que o desenho usa, nos mesmos tipos em todas (o juntar exige) e sempre com índice. */
function prepararGeometria(geometria: THREE.BufferGeometry, nomes: string[]): THREE.BufferGeometry | null {
  if (Object.keys(geometria.morphAttributes).length) return null
  const copia = new THREE.BufferGeometry()
  const vertices = geometria.getAttribute('position')?.count ?? 0
  if (!vertices) return null
  for (const nome of nomes) {
    const original = geometria.getAttribute(nome)
    if (!original) return null
    const tamanho = original.itemSize
    const valores = nome === 'skinIndex' ? new Uint16Array(vertices * tamanho) : new Float32Array(vertices * tamanho)
    // o atributo simples (nem intercalado nem normalizado) vai de uma vez; os outros, valor por valor (o getComponent
    // desfaz a normalização)
    if (original instanceof THREE.BufferAttribute && !original.normalized) valores.set(original.array.subarray(0, vertices * tamanho))
    else for (let i = 0; i < vertices; i++) for (let k = 0; k < tamanho; k++) valores[i * tamanho + k] = original.getComponent(i, k)
    copia.setAttribute(nome, new THREE.BufferAttribute(valores, tamanho))
  }
  // o índice num array tipado, de uma vez (a lista comum, número por número, pesava ao juntar no celular)
  const indice = geometria.getIndex()
  const total = indice ? indice.count : vertices
  const lista = vertices > 65535 ? new Uint32Array(total) : new Uint16Array(total)
  if (indice) lista.set(indice.array.subarray(0, total))
  else for (let i = 0; i < total; i++) lista[i] = i
  copia.setIndex(new THREE.BufferAttribute(lista, 1))
  return copia
}

const quase = (a: THREE.Matrix4, b: THREE.Matrix4) => a.elements.every((x, i) => Math.abs(x - b.elements[i]) < 1e-5)

/** Deformam igual: os mesmos ossos, na mesma ordem e com a mesma pose de ligação. A cópia do modelo dá a cada malha um
 * esqueleto próprio (com os mesmos ossos): o índice de osso de uma vale na outra. */
function mesmoEsqueleto(a: THREE.Skeleton, b: THREE.Skeleton): boolean {
  if (a === b) return true
  return a.bones.length === b.bones.length && a.bones.every((osso, i) => osso === b.bones[i]) && a.boneInverses.every((m, i) => quase(m, b.boneInverses[i]))
}

/** Junta, na peça vestida, as malhas com pele do mesmo material, do mesmo esqueleto e no mesmo lugar. */
export function juntarMalhasPorMaterial(peca: THREE.Object3D) {
  const porMaterial = new Map<THREE.Material, THREE.SkinnedMesh[]>()
  peca.traverse((objeto) => {
    if (!(objeto instanceof THREE.SkinnedMesh) || !objeto.visible || Array.isArray(objeto.material)) return
    if (/^vestimenta:(naMao|naBainha|nasCostas2?|suporte|arsenal):/.test(objeto.name) || DO_MODELO_QUE_ALTERNAM.has(objeto.userData.material as string)) return
    const lista = porMaterial.get(objeto.material) ?? []
    lista.push(objeto)
    porMaterial.set(objeto.material, lista)
  })
  for (const [material, todas] of porMaterial) {
    const base = todas[0]
    // só as que deformam igual: o mesmo pai, o mesmo esqueleto, a mesma pose de ligação e o mesmo lugar
    const malhas = todas.filter((m) => m.parent === base.parent && mesmoEsqueleto(m.skeleton, base.skeleton) && quase(m.bindMatrix, base.bindMatrix) && quase(m.matrix, base.matrix))
    if (malhas.length < 2 || !base.parent) continue
    const nomes = ['position', 'normal', 'skinIndex', 'skinWeight', ...(usaTextura(material) ? ['uv'] : [])]
    const geometrias = malhas.map((m) => prepararGeometria(m.geometry, nomes))
    if (geometrias.some((g) => !g)) continue
    const geometria = juntarGeometrias(geometrias as THREE.BufferGeometry[]) ?? mergeGeometries(geometrias as THREE.BufferGeometry[])
    if (!geometria) continue
    const junta = new THREE.SkinnedMesh(geometria, material)
    junta.name = `juntas:${malhas.map((m) => m.name || String(m.userData.material ?? '')).join('+')}`
    // a marca do corpo fica (a promoção mede a escala do modelo por ela)
    const doCorpo = malhas.find((m) => m.userData.material === 'Corpo')
    const marca = doCorpo ? 'Corpo' : malhas.find((m) => typeof m.userData.material === 'string')?.userData.material
    if (marca) junta.userData.material = marca
    junta.castShadow = malhas.some((m) => m.castShadow)
    junta.receiveShadow = malhas.some((m) => m.receiveShadow)
    junta.frustumCulled = false
    junta.position.copy(base.position)
    junta.quaternion.copy(base.quaternion)
    junta.scale.copy(base.scale)
    junta.bind(base.skeleton, base.bindMatrix)
    base.parent.add(junta)
    for (const m of malhas) {
      m.removeFromParent()
      // as dos equipamentos são só desta peça; as do modelo são de todas as peças do mesmo tipo
      if (m.name.startsWith('vestimenta:')) m.geometry.dispose()
    }
  }
}
