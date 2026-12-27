import * as THREE from 'three'
import { Corrente, correnteParada, linhaPendente, malhasDasPartes, soltaComDesenho } from './flexiveis'
import { anelEmX, cilindroEmX, coneEmX, esferaEm, inicioPara, type ArmaNova, type Orbita, type PecaDaArma, type Papel, prontas, umaVez } from './tipos'

// O Mangual Estrela do peão: o cabo curto, a corrente e a bola de espinhos. Ele ergue o cabo e a bola gira por cima da
// cabeça, cada vez mais depressa; solta a bola de lado no ombro da peça, ela passa e a corrente a traz pelo alto, por
// trás; fica um instante lá em cima, brilhando, e desce de uma vez na cabeça, que derruba a peça ali mesmo, e afunda no
// chão. A corrente segue a bola, caída pelo peso e puxada pra trás quando ela anda.

/** O cabo vai de -0.05 a 0.1, a argola na ponta; a bola fica a `CORRENTE` dela. */
const ARGOLA = 0.112
const CORRENTE = 0.13
const BOLA = ARGOLA + CORRENTE
const RAIO = 0.03

const cabo = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: cilindroEmX(0.0095, 0.011, -0.05, 0.095, 8), papel: 'detalhe' },
    { geo: esferaEm(0.014, -0.056, 0, 0, 8, 6), papel: 'coroa' },
    ...[-0.03, 0.02, 0.07].map((x) => ({ geo: anelEmX(0.0115, 0.0025, x, 10), papel: 'coroa' as const })),
    { geo: coneEmX(0.0135, 0.09, 0.106, 8), papel: 'armadura' },
    { geo: anelEmX(0.006, 0.0018, ARGOLA, 8).rotateX(Math.PI / 2), papel: 'coroa' },
  ]),
)

/** A bola de espinhos, com o centro na origem e a argola em -X (pra corrente). */
const bola = umaVez((): PecaDaArma[] => {
  const espinhos = [
    [1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
    [0.6, 0.6, 0.5],
    [0.6, -0.6, -0.5],
    [-0.3, 0.7, -0.6],
    [-0.3, -0.7, 0.6],
    [0.2, 0.5, -0.8],
    [0.2, -0.5, 0.8],
  ].map((v) => {
    const rumo = new THREE.Vector3(...(v as [number, number, number])).normalize()
    return coneEmX(0.008, RAIO * 0.8, RAIO + 0.02, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), rumo))
  })
  return prontas([
    { geo: new THREE.IcosahedronGeometry(RAIO, 1), papel: 'armadura' },
    { geo: anelEmX(RAIO * 1.01, 0.003, 0, 14).rotateZ(Math.PI / 2), papel: 'coroa' },
    ...espinhos.map((geo) => ({ geo, papel: 'lamina' as const })),
    { geo: anelEmX(0.006, 0.0018, -RAIO - 0.004, 8), papel: 'coroa' },
  ])
})

/** A volta por cima da cabeça: a bola do lado direito dela aos 1100 ms, pronta pra sair de lado. */
const POR_CIMA: Orbita = { centro: [-0.04, 0.88, 0.02], raio: 0.2, eixo: [0, 1, 0], voltasPorS: 1.1, acelera: 1.6, inicio: inicioPara(Math.PI / 2, 1100, 1.1, 1.6) }

export const mangual: ArmaNova = {
  id: 'mangual',
  peca: 'p',
  lado: 'Right',
  // vestido: a corrente reta no rumo do cabo e a bola na ponta (com o braço caído, pendurada embaixo da mão)
  pecas: umaVez(() => [
    ...cabo(),
    { geo: correnteParada([new THREE.Vector3(ARGOLA + 0.006, 0, 0), new THREE.Vector3(BOLA - RAIO - 0.006, 0, 0)]), papel: 'armadura' },
    ...bola().map(({ geo, papel }) => ({ geo: geo.clone().translate(BOLA, 0, 0), papel })),
  ]),
  naMao: { eixo: 'dedos' },
  ponta: BOLA,
  peso: 1.2,
  expositor: { giro: [0, 0, -Math.PI / 2] },
  solta: (materiais: Record<Papel, THREE.Material>) => {
    const rigida = malhasDasPartes(cabo(), materiais)
    const corrente = new Corrente(materiais.armadura, 24)
    const cabeca = malhasDasPartes(bola(), materiais)
    return soltaComDesenho(
      rigida,
      [corrente.malha, cabeca],
      ({ matriz, cabeca: ponto, rumoDaCabeca, escala }) => {
        if (!ponto) return
        const argola = new THREE.Vector3(ARGOLA, 0, 0).applyMatrix4(matriz)
        const linha = linhaPendente(argola, ponto, CORRENTE * escala, rumoDaCabeca, 8)
        corrente.desenhar(linha)
        // a bola no fim da corrente, a argola dela virada pro último elo, e girando no andar
        const rumo = ponto.clone().sub(linha[linha.length - 2]).normalize()
        cabeca.position.copy(ponto)
        cabeca.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), rumo)
        cabeca.scale.setScalar(escala)
      },
      () => corrente.malha.dispose(),
    )
  },
  golpe: {
    alcance: 0.3,
    entra: 200,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // o cabo no alto e a bola girando por cima da cabeça, cada vez mais depressa
      { t: 280, curva: 'suave', mao: [-0.05, 0.8, 0.05], arma: 'cabeca', fio: [0, 0, 1], cabeca: POR_CIMA, torce: -0.1, agacha: 0.2, base: -0.08 },
      { t: 1100, curva: 'linear', mao: [-0.06, 0.8, 0.04], arma: 'cabeca', fio: [0, 0, 1], cabeca: POR_CIMA, torce: -0.25, agacha: 0.3, base: -0.1 },
      // solta de lado no ombro
      { t: 1250, curva: 'entrada', mao: [-0.05, 0.66, 0.16], arma: 'cabeca', fio: [0, 0, 1], cabeca: { alvo: 'ombroD', folga: 0.09, de: [-0.6, 0.2, -1] }, torce: 0.35, agacha: 0.35, base: -0.12 },
      // passa e segue pro outro lado
      { t: 1400, curva: 'saida', mao: [0.03, 0.6, 0.15], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0.28, 0.5, 0.18], torce: 0.55, agacha: 0.3, base: -0.12 },
      // a corrente a traz pelo alto, por trás, e ela fica lá em cima
      { t: 1680, curva: 'suave', mao: [-0.03, 0.88, 0.02], arma: 'cabeca', fio: [0, 0, 1], cabeca: [-0.05, 1.06, -0.14], torce: -0.2, inclina: -0.18, agacha: 0.15, base: -0.12, segura: 200, treme: 0.003 },
      // e desce de uma vez na cabeça
      { t: 2000, curva: 'entrada', mao: [-0.02, 0.6, 0.2], arma: 'cabeca', fio: [0, 0, 1], cabeca: { alvo: 'cabeca', folga: 0.1, de: [0, 1, -0.45] }, inclina: 0.35, agacha: 0.6, base: -0.16, avanca: 0.04 },
      // e afunda no chão na frente dela
      { t: 2110, curva: 'saida', mao: [-0.02, 0.42, 0.2], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0, 0.03, 0.36], inclina: 0.45, agacha: 0.75, base: -0.16, avanca: 0.04, segura: 320 },
      { t: 2800, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 300, tipo: 'som', nome: 'arsenal:corrente' },
      ...[520, 800, 980, 1100].map((t, i) => ({ t, tipo: 'som' as const, nome: 'arsenal:gira', tom: 0.9 + 0.08 * i })),
      { t: 1180, tipo: 'rastro', ate: 1420, naCabeca: true },
      { t: 1250, tipo: 'acerto', onde: 'ombroD', forca: 0.8, efeito: 'pancada', empurra: [1, 0, 0.3] },
      { t: 1250, tipo: 'som', nome: 'arsenal:pancada' },
      { t: 1700, tipo: 'brilho', naCabeca: true },
      { t: 1880, tipo: 'impulso' },
      { t: 1880, tipo: 'rastro', ate: 2110, naCabeca: true },
      { t: 1950, tipo: 'vento', forca: 0.8, naCabeca: true },
      { t: 2000, tipo: 'final', onde: 'cabeca', forca: 1.3, efeito: 'pancada', reacao: 'tomba', altura: 0.8 },
      { t: 2000, tipo: 'som', nome: 'arsenal:pancada', tom: 0.8 },
      { t: 2110, tipo: 'chao', forca: 0.6 },
      { t: 2110, tipo: 'som', nome: 'arsenal:chao' },
      { t: 2400, tipo: 'som', nome: 'arsenal:corrente', tom: 0.9 },
    ],
  },
}
