import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { elosPelaLinha, geometriaDoElo } from '../ceifadora'
import type { ArmaSolta, PecaDaArma, Papel } from './tipos'

// O que as armas flexíveis dividem (o mangual, a âncora, o turíbulo, as boleadeiras, o chicote): a corrente e a corda
// desenhadas a cada quadro do golpe, em coordenadas do mundo, e a linha que liga a mão à cabeça da arma, caída pelo peso
// e puxada pra trás quando a cabeça anda.

const BAIXO = new THREE.Vector3(0, -1, 0)

/** Os pontos de uma linha de `comprimento` de `de` até `ate`: reta quando esticada; mais curta, cai no meio (e fica
 * pra trás de `rumo`, o andar da cabeça por ms). */
export function linhaPendente(de: THREE.Vector3, ate: THREE.Vector3, comprimento: number, rumo: THREE.Vector3 | null = null, pontos = 10): THREE.Vector3[] {
  const reta = de.distanceTo(ate)
  const folga = Math.sqrt(Math.max(0, comprimento * comprimento - reta * reta)) * 0.5
  const meio = de.clone().lerp(ate, 0.5).addScaledVector(BAIXO, folga)
  // a cabeça rápida deixa a corrente pra trás (um tanto, no máximo metade do comprimento)
  if (rumo) meio.addScaledVector(rumo.clone().normalize(), -Math.min(comprimento * 0.5, rumo.length() * 60 * comprimento))
  const linha: THREE.Vector3[] = []
  for (let i = 0; i <= pontos; i++) {
    const u = i / pontos
    linha.push(new THREE.Vector3().addScaledVector(de, (1 - u) * (1 - u)).addScaledVector(meio, 2 * u * (1 - u)).addScaledVector(ate, u * u))
  }
  return linha
}

/** Uma corrente desenhada pela linha (os elos da Ceifadora, virados 90° um do outro). */
export class Corrente {
  readonly malha: THREE.InstancedMesh
  constructor(material: THREE.Material, maximo = 80) {
    this.malha = new THREE.InstancedMesh(geometriaDoElo(), material, maximo)
    this.malha.frustumCulled = false
    this.malha.castShadow = true
    this.malha.count = 0
  }
  desenhar(linha: THREE.Vector3[]) {
    const elos = elosPelaLinha(linha)
    const n = Math.min(elos.length, this.malha.instanceMatrix.count)
    for (let i = 0; i < n; i++) this.malha.setMatrixAt(i, elos[i])
    this.malha.count = n
    this.malha.instanceMatrix.needsUpdate = true
  }
}

const CILINDRO = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0)
const X = new THREE.Vector3(1, 0, 0)

/** Uma corda (ou o couro do chicote): um cilindro por trecho da linha, afinando de `raio0` a `raio1`. */
export class Corda {
  readonly malha: THREE.InstancedMesh
  constructor(material: THREE.Material, maximo = 40) {
    this.malha = new THREE.InstancedMesh(CILINDRO, material, maximo)
    this.malha.frustumCulled = false
    this.malha.count = 0
  }
  desenhar(linha: THREE.Vector3[], raio0: number, raio1 = raio0) {
    const n = Math.min(linha.length - 1, this.malha.instanceMatrix.count)
    const m = new THREE.Matrix4()
    for (let i = 0; i < n; i++) {
      const a = linha[i]
      const b = linha[i + 1]
      const trecho = Math.max(1e-5, a.distanceTo(b))
      const raio = THREE.MathUtils.lerp(raio0, raio1, i / Math.max(1, n - 1))
      const giro = new THREE.Quaternion().setFromUnitVectors(X, b.clone().sub(a).divideScalar(trecho))
      // um tico mais comprido, pra não abrir fresta nas dobras
      this.malha.setMatrixAt(i, m.compose(a, giro, new THREE.Vector3(trecho * 1.08, raio, raio)))
    }
    this.malha.count = n
    this.malha.instanceMatrix.needsUpdate = true
  }
}

/** As partes de um papel numa malha só (cada papel com o material da peça). */
export function malhasDasPartes(pecas: PecaDaArma[], materiais: Record<Papel, THREE.Material>): THREE.Group {
  const grupo = new THREE.Group()
  for (const { geo, papel } of pecas) {
    const malha = new THREE.Mesh(geo, materiais[papel])
    malha.castShadow = true
    grupo.add(malha)
  }
  return grupo
}

/** A arma solta com uma parte rígida (o cabo, na mão) e o resto desenhado no mundo. */
export function soltaComDesenho(rigida: THREE.Object3D, outras: THREE.Object3D[], desenhar: ArmaSolta['desenhar'], liberar?: () => void): ArmaSolta {
  const grupo = new THREE.Group()
  grupo.add(rigida, ...outras)
  rigida.matrixAutoUpdate = false
  return { grupo, rigida, desenhar, liberar }
}

/** Uma corrente parada (a da arma vestida), numa geometria só, pelos pontos dados (no referencial da arma). */
export function correnteParada(pontos: THREE.Vector3[]): THREE.BufferGeometry {
  const elo = geometriaDoElo()
  return mergeGeometries(elosPelaLinha(pontos).map((m) => elo.clone().applyMatrix4(m))) as THREE.BufferGeometry
}

/** Uma corda parada, de `de` até `ate` (no referencial da arma). */
export function cordaParada(de: THREE.Vector3, ate: THREE.Vector3, raio: number, lados = 5): THREE.BufferGeometry {
  const comprimento = de.distanceTo(ate)
  const geo = new THREE.CylinderGeometry(raio, raio, comprimento, lados, 1, true).rotateZ(-Math.PI / 2).translate(comprimento / 2, 0, 0)
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), ate.clone().sub(de).normalize()))
  return geo.translate(de.x, de.y, de.z)
}
