import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { MateriaisDaPeca } from './equipamentos'
import { elosPelaLinha, geometriaDoElo } from './ceifadora'

// O Oito Encadeado do peão, um nunchaku (pedido do usuário, 14/12, da imagem dele): dois bastões de aço lisos, com a ponta
// arredondada; perto da corrente, a faixa escura e o anel canelado; no pé, a tampa com o olhal, e a corrente curta
// entre os dois olhais. A forma é a da imagem; as cores são os papéis da peça (toda arma segue as cores da peça): o
// bastão na armadura, a faixa no detalhe, o anel, a tampa, o olhal e a corrente no dourado.
//
// O referencial de um bastão: o pé (onde a corrente se prende) na origem, e o bastão pra +X até a ponta (`BASTAO`).

type Papel = keyof MateriaisDaPeca

export interface PecaDoNunchaku {
  geo: THREE.BufferGeometry
  papel: Papel
}

/** O comprimento de cada bastão (o antebraço das peças tem 0,1). */
export const BASTAO = 0.125
export const RAIO = 0.0088
/** Onde a corrente se prende, no pé do bastão (o olhal). */
export const OLHAL = new THREE.Vector3(-0.006, 0, 0)

function noEixoX(geo: THREE.BufferGeometry, de: number, ate: number): THREE.BufferGeometry {
  // os cilindros do three.js ficam em pé (Y): deitados em X, do `de` ao `ate`
  return geo.rotateZ(-Math.PI / 2).translate((de + ate) / 2, 0, 0)
}

let pecasProntas: PecaDoNunchaku[] | null = null

/** Um bastão, no referencial dele. */
export function pecasDoBastao(): PecaDoNunchaku[] {
  if (pecasProntas) return pecasProntas
  const anel = (x: number, raio: number, grossura: number) => new THREE.TorusGeometry(raio, grossura, 6, 18).rotateY(Math.PI / 2).translate(x, 0, 0)
  const pecas: PecaDoNunchaku[] = [
    // o bastão liso, com a ponta arredondada
    { geo: noEixoX(new THREE.CylinderGeometry(RAIO, RAIO, BASTAO - 0.034, 14), 0.03, BASTAO - 0.004), papel: 'armadura' },
    { geo: new THREE.SphereGeometry(RAIO, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).translate(BASTAO - 0.004, 0, 0), papel: 'armadura' },
    // a faixa escura
    { geo: noEixoX(new THREE.CylinderGeometry(RAIO * 1.04, RAIO * 1.04, 0.006, 14), 0.024, 0.03), papel: 'detalhe' },
    // o anel canelado: o miolo e os frisos em volta
    { geo: noEixoX(new THREE.CylinderGeometry(RAIO * 1.02, RAIO * 1.02, 0.02, 14), 0.004, 0.024), papel: 'coroa' },
    ...[0.007, 0.0115, 0.016, 0.0205].map((x) => ({ geo: anel(x, RAIO * 1.02, 0.0013), papel: 'coroa' as const })),
    // a tampa do pé e o olhal
    { geo: noEixoX(new THREE.CylinderGeometry(RAIO * 0.8, RAIO * 0.95, 0.005, 12), -0.001, 0.004), papel: 'coroa' },
    { geo: new THREE.TorusGeometry(0.0035, 0.0012, 5, 10).rotateX(Math.PI / 2).translate(OLHAL.x, 0, 0), papel: 'coroa' },
  ]
  for (const { geo } of pecas) geo.computeVertexNormals()
  pecasProntas = pecas
  return pecas
}

/** O elo do Nunchaku perto do da Ceifadora: do comprimento da grossura do bastão, como na imagem. */
const ELO = 0.6

/** Os elos da corrente por um caminho (do olhal de um bastão ao do outro): o caminho é esticado, os elos postos no passo
 * da Ceifadora, e tudo encolhido de volta, pra os elos menores ficarem juntos como os dela. */
export function elosDaCorrente(caminho: THREE.Vector3[]): THREE.Matrix4[] {
  const encolhe = new THREE.Matrix4().makeScale(ELO, ELO, ELO)
  return elosPelaLinha(caminho.map((p) => p.clone().divideScalar(ELO))).map((m) => m.premultiply(encolhe))
}

/** Os elos juntos numa geometria só. */
export function correnteJunta(elos: THREE.Matrix4[]): THREE.BufferGeometry {
  const elo = geometriaDoElo().index ? geometriaDoElo().toNonIndexed() : geometriaDoElo().clone()
  elo.deleteAttribute('uv')
  return mergeGeometries(elos.map((m) => elo.clone().applyMatrix4(m))) as THREE.BufferGeometry
}

/** A distância entre os dois bastões dobrados, lado a lado. */
export const LADO_A_LADO = RAIO * 2.3

/** O nunchaku dobrado, no referencial do primeiro bastão: o segundo do lado dele (em +Z), com os pés juntos, e a
 * corrente fazendo a volta pra fora dos pés. */
export function pecasDoNunchakuDobrado(): PecaDoNunchaku[] {
  const segundo = new THREE.Matrix4().makeTranslation(0, 0, LADO_A_LADO)
  return [
    ...pecasDoBastao(),
    ...pecasDoBastao().map(({ geo, papel }) => ({ geo: geo.clone().applyMatrix4(segundo), papel })),
    { geo: correnteJunta(elosDaCorrente(voltaDaCorrenteDobrada(24))), papel: 'coroa' },
  ]
}

/** A volta da corrente com o nunchaku dobrado, em `n + 1` pontos, no referencial do primeiro bastão: do olhal dele pra
 * fora dos pés e de volta ao olhal do segundo. */
export function voltaDaCorrenteDobrada(n: number): THREE.Vector3[] {
  const a = OLHAL.clone()
  const b = OLHAL.clone().add(new THREE.Vector3(0, 0, LADO_A_LADO))
  return new THREE.CatmullRomCurve3([a, new THREE.Vector3(-0.02, 0, -0.006), new THREE.Vector3(-0.034, 0, LADO_A_LADO / 2), new THREE.Vector3(-0.02, 0, LADO_A_LADO + 0.006), b]).getPoints(n)
}

/** O comprimento da corrente esticada, de olhal a olhal (o da volta dobrada). */
export const CORRENTE = 0.07

let bastaoJunto: Map<Papel, THREE.BufferGeometry> | null = null

/** Um bastão fora do esqueleto (no referencial dele), nas cores da peça, com uma malha por papel: os do golpe. */
export function bastaoSolto(materiais: Record<Papel, THREE.Material>): THREE.Group {
  if (!bastaoJunto) {
    const porPapel = new Map<Papel, THREE.BufferGeometry[]>()
    for (const { geo, papel } of pecasDoBastao()) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone()
      g.deleteAttribute('uv')
      porPapel.set(papel, [...(porPapel.get(papel) ?? []), g])
    }
    bastaoJunto = new Map([...porPapel].map(([papel, geos]) => [papel, mergeGeometries(geos) as THREE.BufferGeometry]))
  }
  const grupo = new THREE.Group()
  for (const [papel, geo] of bastaoJunto) {
    const malha = new THREE.Mesh(geo, materiais[papel])
    malha.castShadow = true
    grupo.add(malha)
  }
  return grupo
}

/** O nunchaku no expositor, como na imagem: os dois bastões deitados lado a lado, a corrente fazendo a volta à
 * esquerda; um pouco inclinado, pra os dois aparecerem. */
export function nunchakuSozinho(materiais: Record<Papel, THREE.Material>): THREE.Object3D {
  const grupo = new THREE.Group()
  for (const { geo, papel } of pecasDoNunchakuDobrado()) grupo.add(new THREE.Mesh(geo, materiais[papel]))
  // deitado em X, os dois bastões um em cima do outro na tela (o segundo, em +Z, sobe pra +Y)
  grupo.rotation.set(-Math.PI / 2 + 0.35, 0, 0)
  grupo.position.set(-BASTAO / 2, 0, 0)
  const fora = new THREE.Group()
  fora.add(grupo)
  return fora
}
