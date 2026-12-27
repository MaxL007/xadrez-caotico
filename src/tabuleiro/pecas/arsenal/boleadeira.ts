import * as THREE from 'three'
import { Corda, cordaParada, malhasDasPartes, soltaComDesenho } from './flexiveis'
import { anelEmX, esferaEm, inicioPara, type ArmaNova, type Orbita, type PecaDaArma, type Papel, prontas, umaVez } from './tipos'

// As Boleadeiras do Vento do cavaleiro: três bolas de ferro presas em cordas, juntas num nó na mão. De longe: ele as
// ergue e gira por cima da cabeça, cada volta mais depressa, as três abrindo em leque no giro; solta no rumo da peça, e
// elas voam girando, enrolam as pernas dela e a derrubam.
//
// O referencial: o nó na origem e as três cordas caídas em +X, com as bolas na ponta.

const CORDA = 0.17
const RAIO = 0.019
/** As três bolas paradas, em volta do fim das cordas. */
const PARADAS = [0, 1, 2].map((i) => new THREE.Vector3(CORDA, 0.014 * Math.cos((i * Math.PI * 2) / 3), 0.014 * Math.sin((i * Math.PI * 2) / 3)))

const bolaSo = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: new THREE.IcosahedronGeometry(RAIO, 1), papel: 'armadura' },
    { geo: anelEmX(RAIO * 1.02, 0.0028, 0, 12), papel: 'coroa' },
    { geo: anelEmX(RAIO * 1.02, 0.0028, 0, 12).rotateZ(Math.PI / 2), papel: 'coroa' },
  ]),
)

const no = umaVez((): PecaDaArma[] => prontas([{ geo: esferaEm(0.011, 0, 0, 0, 8, 6), papel: 'coroa' }, { geo: esferaEm(0.005, 0.01, 0, 0, 6, 4), papel: 'brilho' }]))

/** O giro por cima da cabeça: as bolas na frente dela no instante de soltar (1650 ms). */
const GIRO: Orbita = { centro: [-0.05, 1.04, 0.0], raio: 0.2, eixo: [0, 1, 0], voltasPorS: 1.3, acelera: 1.6, inicio: inicioPara(Math.PI, 1650, 1.3, 1.6) }

/** As três bolas voando (o nó no meio, as cordas esticadas), girando em volta do rumo. */
function bolasNoAr(materiais: Record<Papel, THREE.Material>): THREE.Object3D {
  const grupo = new THREE.Group()
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3
    const onde = new THREE.Vector3(0, Math.cos(a) * 0.075, Math.sin(a) * 0.075)
    const bola = malhasDasPartes(bolaSo(), materiais)
    bola.position.copy(onde)
    grupo.add(bola, new THREE.Mesh(cordaParada(new THREE.Vector3(), onde, 0.0022), materiais.palha))
  }
  grupo.add(malhasDasPartes(no(), materiais))
  return grupo
}

export const boleadeira: ArmaNova = {
  id: 'boleadeira',
  peca: 'n',
  lado: 'Right',
  pecas: umaVez(() => [
    ...no(),
    ...PARADAS.flatMap((p) => [
      { geo: cordaParada(new THREE.Vector3(0.008, 0, 0), p, 0.0022), papel: 'palha' as Papel },
      ...bolaSo().map(({ geo, papel }) => ({ geo: geo.clone().translate(p.x + RAIO, p.y, p.z), papel })),
    ]),
  ]),
  naMao: { eixo: 'dedos' },
  ponta: CORDA,
  peso: 0.8,
  expositor: { giro: [0, 0, -Math.PI / 2], escala: 1.3 },
  solta: (materiais: Record<Papel, THREE.Material>) => {
    const rigida = malhasDasPartes(no(), materiais)
    const cordas = new Corda(materiais.palha, 3)
    const bolas = [0, 1, 2].map(() => malhasDasPartes(bolaSo(), materiais))
    return soltaComDesenho(
      rigida,
      [cordas.malha, ...bolas],
      ({ matriz, cabeca, t, escala, disparados }) => {
        const foram = disparados.has('bolas')
        cordas.malha.visible = !foram
        for (const b of bolas) b.visible = !foram
        if (foram || !cabeca) return
        const no = new THREE.Vector3().setFromMatrixPosition(matriz)
        const rumo = cabeca.clone().sub(no)
        const comprimento = Math.max(1e-4, rumo.length())
        rumo.divideScalar(comprimento)
        // as três abrem em volta do rumo das cordas e giram (mais abertas quanto mais esticadas)
        const u = new THREE.Vector3(0, 1, 0).addScaledVector(rumo, -rumo.y)
        if (u.lengthSq() < 1e-6) u.set(1, 0, 0)
        u.normalize()
        const w = new THREE.Vector3().crossVectors(rumo, u)
        const abertura = (0.014 + 0.05 * Math.min(1, comprimento / (CORDA * escala))) * escala
        const pontas: THREE.Vector3[] = []
        bolas.forEach((b, i) => {
          const a = (i * Math.PI * 2) / 3 + t * 0.012
          const p = cabeca.clone().addScaledVector(u, Math.cos(a) * abertura).addScaledVector(w, Math.sin(a) * abertura)
          b.position.copy(p)
          b.scale.setScalar(escala)
          pontas.push(p)
        })
        // as cordas: do nó a cada bola (um trecho cada)
        const m = new THREE.Matrix4()
        pontas.forEach((p, i) => {
          const trecho = Math.max(1e-5, p.distanceTo(no))
          const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), p.clone().sub(no).divideScalar(trecho))
          cordas.malha.setMatrixAt(i, m.compose(no, giro, new THREE.Vector3(trecho, 0.0022 * escala, 0.0022 * escala)))
        })
        cordas.malha.count = 3
        cordas.malha.instanceMatrix.needsUpdate = true
      },
      () => cordas.malha.dispose(),
    )
  },
  projetil: (_qual, materiais) => bolasNoAr(materiais),
  golpe: {
    entra: 220,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // ergue e gira por cima da cabeça, cada vez mais depressa
      { t: 320, curva: 'suave', mao: [-0.06, 1.0, 0.0], arma: 'cabeca', fio: [0, 0, 1], cabeca: GIRO, torce: -0.1, inclina: -0.05 },
      { t: 1500, curva: 'linear', mao: [-0.07, 0.99, 0.0], arma: 'cabeca', fio: [0, 0, 1], cabeca: GIRO, torce: -0.25, inclina: -0.1 },
      // solta no rumo da peça
      { t: 1650, curva: 'entrada', mao: [-0.08, 0.86, 0.2], arma: 'cabeca', fio: [0, 1, 0], cabeca: [-0.08, 0.87, 0.46], torce: 0.15, inclina: 0.15 },
      { t: 1900, curva: 'saida', mao: [0.02, 0.7, 0.22], arma: [0.2, -0.6, 0.8], fio: [0, 0.8, 0.6], torce: 0.3, inclina: 0.2, segura: 450 },
      { t: 2800, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      ...[480, 820, 1060, 1250, 1400, 1520].map((t, i) => ({ t, tipo: 'som' as const, nome: 'arsenal:gira', tom: 1 + 0.07 * i })),
      { t: 1100, tipo: 'vento', forca: 0.6, naCabeca: true },
      { t: 1450, tipo: 'vento', forca: 0.8, naCabeca: true },
      { t: 1500, tipo: 'brilho', naCabeca: true },
      { t: 1620, tipo: 'impulso' },
      { t: 1640, tipo: 'som', nome: 'arsenal:sopro', tom: 1.2 },
      { t: 1640, tipo: 'projetil', qual: 'bolas', de: 'cabeca', onde: 'joelhos', ms: 420, arco: 0.2, gira: 4, crava: true },
      { t: 2060, tipo: 'final', onde: 'joelhos', forca: 0.9, efeito: 'estalo', reacao: 'tomba', altura: 0.2 },
      { t: 2060, tipo: 'som', nome: 'arsenal:corda', tom: 0.6 },
      { t: 2060, tipo: 'som', nome: 'arsenal:pancada', tom: 1.2 },
    ],
  },
}
