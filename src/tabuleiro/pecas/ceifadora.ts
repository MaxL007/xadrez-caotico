import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// A Ceifadora do peão (pedido do usuário, 12/12, da imagem dele): a foice de lâmina em crescente, com o dorso
// serrilhado, as pontas na cabeça e as tachas ao longo da lâmina; o cabo com a fita em espiral; a corrente presa no pé
// do cabo e, na outra ponta dela, o aro com as lâminas em volta. A forma é a da imagem; as cores são os papéis da peça
// (pedido do usuário, 30/11: toda arma segue as cores da peça): a lâmina no dourado com o fio de aço, as tachas e a
// espiral no brilho, o cabo e o aro no detalhe, a corrente e as pontas do aro no dourado.
//
// O referencial da Ceifadora: a origem é o pé do cabo (onde a corrente se prende), o cabo vai pra +X até a cabeça
// (`CABO`), e a lâmina desce da cabeça pra -Y, curvando de volta pro lado do cabo: o fio (o lado de dentro da curva)
// fica virado pro cabo. Z é a grossura.

type Papel = 'armadura' | 'detalhe' | 'brilho' | 'coroa' | 'lamina'

export interface PecaDaArma {
  geo: THREE.BufferGeometry
  papel: Papel
}

/** Do pé à cabeça do cabo. */
export const CABO = 0.125
/** O centro e o raio do arco da lâmina, e de onde até onde ela vai (em ângulo, da cabeça à ponta). */
const CENTRO_DA_LAMINA = new THREE.Vector2(CABO - 0.075, -0.015)
const RAIO_DA_LAMINA = 0.095
const LAMINA_DE = THREE.MathUtils.degToRad(12)
const LAMINA_ATE = THREE.MathUtils.degToRad(-100)
/** A largura da lâmina junto da cabeça (afina até a ponta). */
const LARGURA = 0.034
const GROSSURA = 0.006

const larguraEm = (u: number) => LARGURA * Math.pow(1 - u, 0.75) + 0.0012
const anguloEm = (u: number) => LAMINA_DE + (LAMINA_ATE - LAMINA_DE) * u
const noArco = (u: number, raio: number) => {
  const a = anguloEm(u)
  return new THREE.Vector2(CENTRO_DA_LAMINA.x + raio * Math.cos(a), CENTRO_DA_LAMINA.y + raio * Math.sin(a))
}
/** O raio do lado de fora (o dorso) e o de dentro (o fio) em cada ponto da lâmina. */
const foraEm = (u: number) => RAIO_DA_LAMINA + 0.6 * larguraEm(u)
const dentroEm = (u: number) => RAIO_DA_LAMINA - 0.4 * larguraEm(u)
/** O fio de aço, no lado de dentro: a lâmina dourada começa um pouco depois dele. */
const FIO = 0.005

/** O ponto do fio no meio da curva, onde a lâmina engancha (no referencial da Ceifadora). */
export const GANCHO = (() => {
  const p = noArco(0.55, dentroEm(0.55))
  return new THREE.Vector3(p.x, p.y, 0)
})()
/** A ponta da lâmina. */
export const PONTA = (() => {
  const p = noArco(1, RAIO_DA_LAMINA)
  return new THREE.Vector3(p.x, p.y, 0)
})()

function extrudar(forma: THREE.Shape, grossura: number, bisel = 0.0015): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(forma, { depth: grossura, curveSegments: 6, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel * 0.8, bevelSegments: 1 })
  geo.translate(0, 0, -grossura / 2)
  return geo
}

/** A lâmina: o dorso serrilhado do meio pra cabeça, as pontas da cabeça e o lado de dentro (sem o fio). */
function geometriaDaLamina(): THREE.BufferGeometry {
  const AMOSTRAS = 40
  const pontos: THREE.Vector2[] = []
  // as pontas da cabeça, por cima do cabo, como na imagem: duas pra cima e pra fora
  pontos.push(noArco(0, dentroEm(0) + FIO), new THREE.Vector2(CABO - 0.012, 0.012), new THREE.Vector2(CABO - 0.004, 0.036), new THREE.Vector2(CABO + 0.006, 0.014), new THREE.Vector2(CABO + 0.02, 0.03), new THREE.Vector2(CABO + 0.02, 0.012))
  // o dorso, da cabeça à ponta, com os dentes do serrilhado
  for (let i = 0; i <= AMOSTRAS; i++) {
    const u = i / AMOSTRAS
    pontos.push(noArco(u, foraEm(u)))
    const dente = u > 0.06 && u < 0.62 && i % 4 === 2
    if (dente) {
      const meio = (i + 0.6) / AMOSTRAS
      pontos.push(noArco(meio, foraEm(meio) + 0.009))
    }
  }
  // o lado de dentro, da ponta de volta à cabeça (o fio de aço fica por dentro dele)
  for (let i = AMOSTRAS; i >= 0; i--) {
    const u = i / AMOSTRAS
    pontos.push(noArco(u, Math.min(foraEm(u) - 0.0008, dentroEm(u) + FIO * (1 - u * 0.85))))
  }
  return extrudar(new THREE.Shape(pontos), GROSSURA)
}

/** O fio: a faixa de aço do lado de dentro da curva, mais fina que a lâmina, até a ponta. */
function geometriaDoFio(): THREE.BufferGeometry {
  const AMOSTRAS = 36
  const pontos: THREE.Vector2[] = []
  for (let i = 1; i <= AMOSTRAS; i++) {
    const u = 0.04 + (0.96 * i) / AMOSTRAS
    pontos.push(noArco(u, dentroEm(u)))
  }
  for (let i = AMOSTRAS; i >= 1; i--) {
    const u = 0.04 + (0.96 * i) / AMOSTRAS
    pontos.push(noArco(u, dentroEm(u) + FIO * (1 - u * 0.85) + 0.0012))
  }
  return extrudar(new THREE.Shape(pontos), GROSSURA * 0.45, 0.0008)
}

/** A fita em espiral em volta do cabo. */
function geometriaDaEspiral(): THREE.BufferGeometry {
  const VOLTAS = 4.5
  const de = 0.018
  const ate = CABO - 0.018
  const pontos: THREE.Vector3[] = []
  for (let i = 0; i <= 90; i++) {
    const t = i / 90
    const a = t * VOLTAS * Math.PI * 2
    pontos.push(new THREE.Vector3(de + (ate - de) * t, 0.0098 * Math.cos(a), 0.0098 * Math.sin(a)))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), 90, 0.0022, 5, false)
}

let pecasProntas: PecaDaArma[] | null = null

/** A foice inteira (a lâmina, o fio, as tachas, o cabo, a espiral, a cabeça e o olhal da corrente), no referencial dela. */
export function pecasDaCeifadora(): PecaDaArma[] {
  if (pecasProntas) return pecasProntas
  const cabo = new THREE.CylinderGeometry(0.0095, 0.0085, CABO, 10).rotateZ(-Math.PI / 2).translate(CABO / 2, 0, 0)
  const cabeca = new THREE.CylinderGeometry(0.0135, 0.0125, 0.016, 10).rotateZ(-Math.PI / 2).translate(CABO - 0.006, 0, 0)
  const pe = new THREE.CylinderGeometry(0.0105, 0.0115, 0.01, 10).rotateZ(-Math.PI / 2).translate(0.004, 0, 0)
  const olhal = new THREE.TorusGeometry(0.0075, 0.0024, 5, 12).translate(-0.007, 0, 0)
  const tachas: THREE.BufferGeometry[] = []
  for (let i = 0; i < 7; i++) {
    const u = 0.1 + i * 0.1
    const p = noArco(u, RAIO_DA_LAMINA + 0.22 * larguraEm(u))
    tachas.push(new THREE.SphereGeometry(0.0062 - i * 0.0004, 8, 6).translate(p.x, p.y, 0))
  }
  const junta = (geos: THREE.BufferGeometry[]) => mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => (g.deleteAttribute('uv'), g))) as THREE.BufferGeometry
  pecasProntas = [
    { geo: geometriaDaLamina(), papel: 'coroa' },
    { geo: geometriaDoFio(), papel: 'lamina' },
    { geo: junta(tachas), papel: 'brilho' },
    { geo: cabo, papel: 'detalhe' },
    { geo: geometriaDaEspiral(), papel: 'brilho' },
    { geo: junta([cabeca, pe, olhal]), papel: 'coroa' },
  ]
  return pecasProntas
}

/** O raio do aro (o meio do anel) e onde a corrente se prende nele (no referencial do aro: o anel em XY, a corrente em +X). */
const RAIO_DO_ARO = 0.03
export const PRESO_NO_ARO = new THREE.Vector3(RAIO_DO_ARO + 0.011, 0, 0)

let aroPronto: PecaDaArma[] | null = null

/** O aro da outra ponta da corrente: o anel, as oito lâminas curvas em volta (um cata-vento, como na imagem), as tachas e
 * o olhal da corrente. */
export function pecasDoAro(): PecaDaArma[] {
  if (aroPronto) return aroPronto
  const anel = new THREE.TorusGeometry(RAIO_DO_ARO, 0.0078, 6, 24)
  const laminas: THREE.BufferGeometry[] = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8
    // a lâmina sai do anel e curva pro lado do giro, afinando na ponta
    const forma = new THREE.Shape([
      new THREE.Vector2(RAIO_DO_ARO + 0.004, -0.008),
      new THREE.Vector2(RAIO_DO_ARO + 0.018, -0.006),
      new THREE.Vector2(RAIO_DO_ARO + 0.03, 0.006),
      new THREE.Vector2(RAIO_DO_ARO + 0.014, 0.004),
      new THREE.Vector2(RAIO_DO_ARO + 0.004, 0.008),
    ])
    laminas.push(extrudar(forma, 0.004, 0.0008).rotateZ(a))
  }
  const tachas: THREE.BufferGeometry[] = []
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    tachas.push(new THREE.SphereGeometry(0.0042, 6, 5).translate(RAIO_DO_ARO * Math.cos(a), RAIO_DO_ARO * Math.sin(a), 0))
  }
  const olhal = new THREE.TorusGeometry(0.0065, 0.0022, 5, 10).rotateX(Math.PI / 2).translate(RAIO_DO_ARO + 0.008, 0, 0)
  const junta = (geos: THREE.BufferGeometry[]) => mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => (g.deleteAttribute('uv'), g))) as THREE.BufferGeometry
  aroPronto = [
    { geo: anel, papel: 'detalhe' },
    { geo: junta([...laminas, olhal]), papel: 'coroa' },
    { geo: junta(tachas), papel: 'brilho' },
  ]
  return aroPronto
}

/** Um elo da corrente, comprido em X (o rumo da corrente), e a distância de um ao outro. */
export const PASSO_DO_ELO = 0.019
let eloPronto: THREE.BufferGeometry | null = null
export function geometriaDoElo(): THREE.BufferGeometry {
  eloPronto ??= new THREE.TorusGeometry(0.0074, 0.0021, 4, 10).scale(1.55, 1, 1)
  return eloPronto
}

const X = new THREE.Vector3(1, 0, 0)
/** O lugar de um elo: no ponto, comprido no rumo dado, e virado 90° a cada elo (`indice`). */
export function matrizDoElo(ponto: THREE.Vector3, rumo: THREE.Vector3, indice: number, alvo = new THREE.Matrix4()): THREE.Matrix4 {
  const giro = new THREE.Quaternion().setFromUnitVectors(X, rumo.clone().normalize())
  giro.multiply(new THREE.Quaternion().setFromAxisAngle(X, (indice % 2) * (Math.PI / 2) + 0.3))
  return alvo.compose(ponto, giro, new THREE.Vector3(1, 1, 1))
}

/** Os elos ao longo de uma linha de pontos, um a cada `PASSO_DO_ELO`. */
export function elosPelaLinha(pontos: THREE.Vector3[]): THREE.Matrix4[] {
  const elos: THREE.Matrix4[] = []
  let falta = 0
  let indice = 0
  for (let i = 1; i < pontos.length; i++) {
    const a = pontos[i - 1]
    const b = pontos[i]
    const trecho = a.distanceTo(b)
    if (trecho < 1e-6) continue
    const rumo = b.clone().sub(a).divideScalar(trecho)
    let d = falta
    while (d <= trecho) {
      elos.push(matrizDoElo(a.clone().addScaledVector(rumo, d), rumo, indice++))
      d += PASSO_DO_ELO
    }
    falta = d - trecho
  }
  return elos
}

/** Uma espiral de corrente enrolada em volta de um eixo (no pulso, no cabo guardado). */
export function elosEmEspiral(centro: THREE.Vector3, eixo: THREE.Vector3, raio: number, voltas: number, avanco: number): THREE.Matrix4[] {
  const e = eixo.clone().normalize()
  const a = new THREE.Vector3().crossVectors(e, Math.abs(e.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : X).normalize()
  const b = new THREE.Vector3().crossVectors(e, a)
  const pontos: THREE.Vector3[] = []
  const n = Math.ceil(voltas * 40)
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const ang = t * voltas * Math.PI * 2
    pontos.push(centro.clone().addScaledVector(a, raio * Math.cos(ang)).addScaledVector(b, raio * Math.sin(ang)).addScaledVector(e, (t - 0.5) * avanco))
  }
  return elosPelaLinha(pontos)
}

/** As peças juntas por papel, numa geometria por papel (pra a arma solta ser poucas malhas). */
function juntasPorPapel(pecas: PecaDaArma[]): Map<Papel, THREE.BufferGeometry> {
  const porPapel = new Map<Papel, THREE.BufferGeometry[]>()
  for (const { geo, papel } of pecas) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    g.deleteAttribute('uv')
    porPapel.set(papel, [...(porPapel.get(papel) ?? []), g])
  }
  const juntas = new Map<Papel, THREE.BufferGeometry>()
  for (const [papel, geos] of porPapel) {
    const junta = mergeGeometries(geos)
    if (junta) juntas.set(papel, junta)
  }
  return juntas
}

let foiceSolta: Map<Papel, THREE.BufferGeometry> | null = null
let aroSolto: Map<Papel, THREE.BufferGeometry> | null = null

const montarSolta = (juntas: Map<Papel, THREE.BufferGeometry>, materiais: Record<Papel, THREE.Material>) => {
  const grupo = new THREE.Group()
  for (const [papel, geo] of juntas) {
    const malha = new THREE.Mesh(geo, materiais[papel])
    malha.castShadow = true
    grupo.add(malha)
  }
  return grupo
}

/** A foice fora do esqueleto (no referencial dela), nas cores da peça: a que voa no golpe. */
export function foiceSoltaDaCeifadora(materiais: Record<Papel, THREE.Material>): THREE.Group {
  foiceSolta ??= juntasPorPapel(pecasDaCeifadora())
  return montarSolta(foiceSolta, materiais)
}

/** O aro fora do esqueleto, nas cores da peça: o que fica na mão no golpe. */
export function aroSoltoDaCeifadora(materiais: Record<Papel, THREE.Material>): THREE.Group {
  aroSolto ??= juntasPorPapel(pecasDoAro())
  return montarSolta(aroSolto, materiais)
}

/** A corrente que se estica no golpe: os elos instanciados, postos a cada quadro por `porNaLinha`. */
export interface CorrenteSolta {
  malha: THREE.InstancedMesh
  porNaLinha: (pontos: THREE.Vector3[]) => void
}

const ELOS_NO_MAXIMO = 640

export function correnteSolta(material: THREE.Material): CorrenteSolta {
  const malha = new THREE.InstancedMesh(geometriaDoElo(), material, ELOS_NO_MAXIMO)
  malha.frustumCulled = false
  malha.castShadow = true
  malha.count = 0
  return {
    malha,
    porNaLinha: (pontos) => {
      const elos = elosPelaLinha(pontos)
      const n = Math.min(ELOS_NO_MAXIMO, elos.length)
      for (let i = 0; i < n; i++) malha.setMatrixAt(i, elos[i])
      malha.count = n
      malha.instanceMatrix.needsUpdate = true
    },
  }
}

/** A Ceifadora no expositor, como na imagem: a foice deitada em cima, a corrente caindo do pé do cabo numa volta e o aro
 * embaixo. Em pé (a lâmina pra cima), centrada. */
export function ceifadoraSozinha(materiais: Record<Papel, THREE.Material>): THREE.Object3D {
  const grupo = new THREE.Group()
  const foice = new THREE.Group()
  for (const { geo, papel } of pecasDaCeifadora()) foice.add(new THREE.Mesh(geo, materiais[papel]))
  // a foice com a cabeça à esquerda, o cabo pra direita e a lâmina descendo da cabeça e curvando pro lado do cabo, como
  // na imagem: no referencial dela a cabeça fica em +X, então ela vira 180° em Y
  const pe = new THREE.Vector3(0.045, 0.06, 0)
  foice.rotation.set(0, Math.PI, 0)
  foice.position.copy(pe)
  grupo.add(foice)
  const aro = new THREE.Group()
  for (const { geo, papel } of pecasDoAro()) aro.add(new THREE.Mesh(geo, materiais[papel]))
  aro.position.set(0.09, -0.215, 0.012)
  aro.rotation.set(0.35, 0, Math.PI - 0.3)
  grupo.add(aro)
  aro.updateMatrix()
  const presoNoAro = PRESO_NO_ARO.clone().applyMatrix4(aro.matrix)
  // a corrente, comprida (pedido do usuário, 13/12: a de antes, com uma volta só, parecia curta): do pé do cabo pra
  // direita, descendo por esse lado, cruzando por baixo da lâmina, fazendo a curva do lado esquerdo e voltando até o aro.
  // Dá umas duas vezes e meia o comprimento de antes numa caixa pouco maior, pra a foice não encolher no cartão
  const curva = new THREE.CatmullRomCurve3([
    pe.clone().add(new THREE.Vector3(0.013, 0, 0)),
    new THREE.Vector3(0.11, 0.088, 0.004),
    new THREE.Vector3(0.165, 0.05, 0.008),
    new THREE.Vector3(0.182, -0.03, 0.012),
    new THREE.Vector3(0.155, -0.1, 0.016),
    new THREE.Vector3(0.09, -0.12, 0.02),
    new THREE.Vector3(0.03, -0.095, 0.022),
    new THREE.Vector3(-0.03, -0.12, 0.02),
    new THREE.Vector3(-0.05, -0.17, 0.016),
    new THREE.Vector3(-0.02, -0.215, 0.012),
    new THREE.Vector3(0.025, -0.222, 0.01),
    presoNoAro,
  ])
  const elos = elosPelaLinha(curva.getPoints(160))
  const corrente = new THREE.InstancedMesh(geometriaDoElo(), materiais.coroa, elos.length)
  elos.forEach((m, i) => corrente.setMatrixAt(i, m))
  grupo.add(corrente)
  return grupo
}
