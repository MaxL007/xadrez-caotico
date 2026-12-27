import * as THREE from 'three'
import { Corda, malhasDasPartes, soltaComDesenho } from './flexiveis'
import { anelEmX, cilindroEmX, coneEmX, chapa, esferaEm, type ArmaNova, type PecaDaArma, type Papel, prontas, tuboPor, umaVez, type V3 } from './tipos'

// O Arco da Aurora do peão: o arco recurvo na mão esquerda, e as flechas de luz que nascem na corda (sem aljava: a
// flecha acende quando a mão direita a puxa). De longe: ele vira de lado pra peça, ergue o arco e solta uma flecha
// rápida, que crava no ombro; puxa a segunda devagar até a orelha, a ponta brilhando, segura tremendo e solta: a flecha
// crava no peito e joga a peça longe. A corda vibra e a mão direita voa pra trás no disparo.
//
// O referencial: a pegada na origem, +X o braço de cima do arco, +Y pra onde a flecha vai (a barriga do arco) e a corda
// atrás, em -Y.

/** As pontas do arco (onde a corda prende), no referencial dele. */
const PONTA_DE_CIMA = new THREE.Vector3(0.205, 0.004, 0)
const PONTA_DE_BAIXO = new THREE.Vector3(-0.205, 0.004, 0)
/** A corda parada, na altura da pegada. */
const CORDA_PARADA = new THREE.Vector3(0, 0.002, 0)
const FLECHA = 0.25

const LINHA: V3[] = [
  [-0.205, 0.012, 0],
  [-0.18, -0.004, 0],
  [-0.12, 0.018, 0],
  [-0.04, 0.03, 0],
  [0.04, 0.03, 0],
  [0.12, 0.018, 0],
  [0.18, -0.004, 0],
  [0.205, 0.012, 0],
]

const arcoSemCorda = umaVez((): PecaDaArma[] =>
  prontas([
    // os braços do arco, grossos no meio e finos nas pontas, recurvos
    { geo: tuboPor(LINHA, [0.004, 0.006, 0.008, 0.011, 0.011, 0.008, 0.006, 0.004], 7), papel: 'detalhe' },
    // a empunhadura enrolada, os anéis e a placa da flecha
    { geo: cilindroEmX(0.0135, 0.0135, -0.032, 0.032, 8).translate(0, 0.03, 0), papel: 'palha' },
    ...[-0.036, 0.036].map((x) => ({ geo: anelEmX(0.0135, 0.0028, x, 10).translate(0, 0.03, 0), papel: 'coroa' as const })),
    { geo: chapa([[0.032, 0.03], [0.07, 0.024], [0.07, 0.03], [0.04, 0.042]], 0.004), papel: 'coroa' },
    // as pontas douradas (onde a corda prende) e a pedra do meio
    ...[PONTA_DE_CIMA, PONTA_DE_BAIXO].map((p) => ({ geo: esferaEm(0.0065, p.x, p.y + 0.008, 0, 8, 6), papel: 'coroa' as const })),
    { geo: esferaEm(0.007, 0, 0.044, 0, 8, 6), papel: 'brilho' },
  ]),
)

/** A flecha de luz: a ponta na origem, o corpo pra trás (-X). */
const flecha = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: cilindroEmX(0.0028, 0.0028, -FLECHA, -0.03, 6), papel: 'brilho' },
    { geo: coneEmX(0.0075, -0.034, 0, 6), papel: 'lamina' },
    ...[0, 1, 2].map((i) => ({ geo: chapa([[-FLECHA, 0], [-FLECHA + 0.045, 0], [-FLECHA + 0.035, 0.011], [-FLECHA - 0.004, 0.011]], 0.0015, 0).rotateX((i * Math.PI * 2) / 3), papel: 'detalhe' as const })),
  ]),
)

export const arco: ArmaNova = {
  id: 'arco',
  peca: 'p',
  lado: 'Left',
  // a corda parada entra na arma vestida
  pecas: () => [...arcoSemCorda(), { geo: new THREE.CylinderGeometry(0.0016, 0.0016, 0.41, 4).rotateZ(Math.PI / 2).translate(0, 0.004, 0), papel: 'palha' }],
  naMao: { eixo: 'dedos', desloca: 0.0 },
  ponta: 0,
  peso: 0.9,
  expositor: { giro: [0, 0, Math.PI / 2] },
  solta: (materiais: Record<Papel, THREE.Material>) => {
    const rigida = malhasDasPartes(arcoSemCorda(), materiais)
    const corda = new Corda(materiais.palha, 2)
    const naCorda = malhasDasPartes(flecha(), materiais)
    naCorda.matrixAutoUpdate = false
    return soltaComDesenho(
      rigida,
      [corda.malha, naCorda],
      ({ matriz, abre, outra, escala }) => {
        const cima = PONTA_DE_CIMA.clone().applyMatrix4(matriz)
        const baixo = PONTA_DE_BAIXO.clone().applyMatrix4(matriz)
        // a corda vai da posição parada até a mão direita, o quanto o arco abre
        const meio = CORDA_PARADA.clone().applyMatrix4(matriz).lerp(outra, Math.min(1, abre))
        corda.desenhar([cima, meio, baixo], 0.0016 * escala)
        // a flecha acende na corda, apontando pra frente do arco
        naCorda.visible = abre > 0.06
        if (naCorda.visible) {
          const rumo = new THREE.Vector3(0, 1, 0).transformDirection(matriz)
          const ponta = meio.clone().addScaledVector(rumo, FLECHA * escala)
          naCorda.matrix.compose(ponta, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), rumo), new THREE.Vector3(escala, escala, escala))
          naCorda.matrixWorldNeedsUpdate = true
        }
      },
      () => corda.malha.dispose(),
    )
  },
  projetil: (_qual, materiais) => malhasDasPartes(flecha(), materiais),
  golpe: {
    entra: 200,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // ergue o arco de lado pra peça, a mão direita vem à corda
      { t: 300, curva: 'suave', mao: [0.07, 0.5, 0.15], arma: [0.12, 1, 0], fio: [0, 0, 1], outra: [-0.03, 0.52, 0.1], torce: -0.5, agacha: 0.2, base: 0.1 },
      // a primeira, puxada depressa
      { t: 430, curva: 'saida', mao: [0.035, 0.575, 0.235], arma: [0.14, 1, 0], fio: [0, 0.02, 1], outra: [-0.01, 0.6, 0.07], abre: 0.8, torce: -0.9, agacha: 0.3, base: 0.14 },
      // e solta: a mão voa pra trás
      { t: 520, curva: 'saida', mao: [0.035, 0.58, 0.24], arma: [0.14, 1, 0], fio: [0, 0.02, 1], outra: [-0.08, 0.61, -0.03], abre: 0, torce: -0.9, agacha: 0.3, base: 0.14 },
      // a mão volta à corda e a segunda flecha acende
      { t: 780, curva: 'suave', mao: [0.035, 0.575, 0.235], arma: [0.14, 1, 0], fio: [0, 0.02, 1], outra: [0.0, 0.585, 0.19], abre: 0.09, torce: -0.9, agacha: 0.35, base: 0.14 },
      // puxa devagar até a orelha e segura, tremendo
      { t: 1180, curva: 'suave', mao: [0.03, 0.58, 0.24], arma: [0.14, 1, 0], fio: [0, 0.02, 1], outra: [-0.005, 0.635, 0.015], abre: 1, torce: -0.95, agacha: 0.45, base: 0.16, inclina: -0.05, segura: 420, treme: 0.0022 },
      // solta: a corda bate, a mão direita voa pra trás
      { t: 1660, curva: 'saida', mao: [0.035, 0.585, 0.25], arma: [0.14, 1, 0], fio: [0, 0.02, 1], outra: [-0.1, 0.63, -0.06], abre: 0, torce: -0.95, agacha: 0.45, base: 0.16, inclina: -0.05, segura: 380 },
      { t: 2500, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 330, tipo: 'som', nome: 'arsenal:puxa' },
      { t: 470, tipo: 'som', nome: 'arsenal:corda' },
      { t: 470, tipo: 'projetil', qual: 'flecha1', de: 0.03, onde: 'ombroE', ms: 170, arco: 0.015, crava: true },
      { t: 640, tipo: 'acerto', onde: 'ombroE', forca: 0.6, efeito: 'perfura', empurra: [1, 0, 0.5] },
      { t: 640, tipo: 'som', nome: 'arsenal:crava' },
      { t: 820, tipo: 'som', nome: 'arsenal:puxa', tom: 0.85 },
      { t: 1000, tipo: 'som', nome: 'arsenal:carga' },
      { t: 1300, tipo: 'brilho', com: 0.05 },
      { t: 1600, tipo: 'impulso' },
      { t: 1600, tipo: 'som', nome: 'arsenal:corda', tom: 0.8 },
      { t: 1600, tipo: 'som', nome: 'arsenal:flecha' },
      { t: 1600, tipo: 'projetil', qual: 'flecha2', de: 0.03, onde: 'peito', ms: 150, arco: 0.01, crava: true },
      { t: 1750, tipo: 'final', onde: 'peito', forca: 1.3, efeito: 'perfura', reacao: 'nocaute', altura: 0.55 },
      { t: 1750, tipo: 'som', nome: 'arsenal:crava', tom: 0.8 },
    ],
  },
}
