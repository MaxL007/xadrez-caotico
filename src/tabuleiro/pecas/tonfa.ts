import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { MateriaisDaPeca } from './equipamentos'

// Os Moinhos Gêmeos da rainha, um par de tonfas (pedido do usuário, 14/12, da imagem dele): o bastão comprido de aço com a ponta arredondada, a
// ponta curta canelada e o cabo de lado, também canelado, com o botão no fim. A forma é a da imagem; as cores são os
// papéis da peça (toda arma segue as cores da peça): o bastão na armadura, a pegada canelada e o cabo no detalhe, os
// frisos, a tampa, o colar e o botão no dourado.
//
// O referencial de uma tonfa: a origem é onde o cabo encontra o bastão, no eixo dele; a ponta curta vai pra +X
// (`PONTA_CURTA`), o bastão comprido pra -X (`BASTAO`), e o cabo desce pra -Y (`CABO`). Segurada, o cabo fica no punho e
// o bastão ao longo do antebraço, com a ponta curta passando da mão.

type Papel = keyof MateriaisDaPeca

export interface PecaDaTonfa {
  geo: THREE.BufferGeometry
  papel: Papel
}

export const RAIO = 0.0085
export const PONTA_CURTA = 0.048
export const BASTAO = 0.17
export const CABO = 0.064
const RAIO_DO_CABO = 0.0068

const deitadoEmX = (geo: THREE.BufferGeometry, de: number, ate: number) => geo.rotateZ(-Math.PI / 2).translate((de + ate) / 2, 0, 0)
const friso = (raio: number, grossura: number) => new THREE.TorusGeometry(raio, grossura, 5, 16)

let pecasProntas: PecaDaTonfa[] | null = null

export function pecasDaTonfa(): PecaDaTonfa[] {
  if (pecasProntas) return pecasProntas
  const pecas: PecaDaTonfa[] = [
    // o bastão comprido, com a ponta arredondada
    { geo: deitadoEmX(new THREE.CylinderGeometry(RAIO, RAIO, BASTAO - 0.006, 14), -BASTAO + 0.006, 0), papel: 'armadura' },
    { geo: new THREE.SphereGeometry(RAIO, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(Math.PI / 2).translate(-BASTAO + 0.006, 0, 0), papel: 'armadura' },
    // a ponta curta canelada e a tampa
    { geo: deitadoEmX(new THREE.CylinderGeometry(RAIO * 1.04, RAIO * 1.04, PONTA_CURTA, 14), 0, PONTA_CURTA), papel: 'detalhe' },
    ...Array.from({ length: 9 }, (_, i) => ({ geo: friso(RAIO * 1.04, 0.0014).rotateY(Math.PI / 2).translate(0.006 + i * 0.0047, 0, 0), papel: 'detalhe' as const })),
    { geo: deitadoEmX(new THREE.CylinderGeometry(RAIO * 0.9, RAIO * 1.08, 0.005, 14), PONTA_CURTA, PONTA_CURTA + 0.005), papel: 'coroa' },
    // o colar onde o bastão encontra a pegada
    { geo: deitadoEmX(new THREE.CylinderGeometry(RAIO * 1.12, RAIO * 1.12, 0.004, 14), -0.002, 0.002), papel: 'coroa' },
    // o cabo, descendo, canelado, com o colar em cima e o botão embaixo
    { geo: new THREE.CylinderGeometry(RAIO_DO_CABO, RAIO_DO_CABO, CABO - RAIO, 12).translate(0, -(RAIO + CABO) / 2, 0), papel: 'detalhe' },
    ...Array.from({ length: 6 }, (_, i) => ({ geo: friso(RAIO_DO_CABO, 0.0013).rotateX(Math.PI / 2).translate(0, -RAIO - 0.007 - i * 0.0055, 0), papel: 'detalhe' as const })),
    { geo: new THREE.CylinderGeometry(RAIO_DO_CABO * 1.25, RAIO_DO_CABO * 1.35, 0.004, 12).translate(0, -RAIO - 0.001, 0), papel: 'coroa' },
    { geo: new THREE.SphereGeometry(RAIO_DO_CABO * 1.35, 12, 8).scale(1, 0.75, 1).translate(0, -CABO - 0.002, 0), papel: 'coroa' },
  ]
  for (const { geo } of pecas) geo.computeVertexNormals()
  pecasProntas = pecas
  return pecas
}

let tonfaJunta: Map<Papel, THREE.BufferGeometry> | null = null

/** Uma tonfa fora do esqueleto (no referencial dela), nas cores da peça, com uma malha por papel: as do golpe. */
export function tonfaSolta(materiais: Record<Papel, THREE.Material>): THREE.Group {
  if (!tonfaJunta) {
    const porPapel = new Map<Papel, THREE.BufferGeometry[]>()
    for (const { geo, papel } of pecasDaTonfa()) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone()
      g.deleteAttribute('uv')
      porPapel.set(papel, [...(porPapel.get(papel) ?? []), g])
    }
    tonfaJunta = new Map([...porPapel].map(([papel, geos]) => [papel, mergeGeometries(geos) as THREE.BufferGeometry]))
  }
  const grupo = new THREE.Group()
  for (const [papel, geo] of tonfaJunta) {
    const malha = new THREE.Mesh(geo, materiais[papel])
    malha.castShadow = true
    grupo.add(malha)
  }
  return grupo
}

/** O par no expositor, como na imagem: as duas deitadas, uma acima da outra e desencontradas, com os cabos pra baixo e
 * as pontas curtas em lados opostos. */
export function parDeTonfas(materiais: Record<Papel, THREE.Material>): THREE.Object3D {
  const grupo = new THREE.Group()
  const uma = (x: number, y: number, espelhada: boolean) => {
    const tonfa = new THREE.Group()
    for (const { geo, papel } of pecasDaTonfa()) tonfa.add(new THREE.Mesh(geo, materiais[papel]))
    tonfa.position.set(x, y, espelhada ? 0.01 : 0)
    // a de cima com a ponta curta à esquerda (+X do referencial vai pra -X da tela); a de baixo ao contrário
    tonfa.rotation.set(0, espelhada ? 0 : Math.PI, 0)
    grupo.add(tonfa)
  }
  uma(-0.02, 0.028, false)
  uma(0.035, -0.012, true)
  return grupo
}
