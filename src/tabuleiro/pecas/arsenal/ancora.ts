import * as THREE from 'three'
import { Corrente, correnteParada, linhaPendente, malhasDasPartes, soltaComDesenho } from './flexiveis'
import { anelEmX, caixaEm, cilindroEmX, coneEmX, esferaEm, type ArmaNova, type PecaDaArma, type Papel, prontas, tuboPor, umaVez } from './tipos'

// A Âncora Abissal da torre: a âncora de ferro na ponta de uma corrente, pendurada nas costas. A torre a arranca por
// cima do ombro, gira no lugar com ela no braço estendido, cada volta mais depressa, e a solta na peça: a âncora crava no
// peito. Puxa a corrente com as duas mãos, a peça vem arrastada pelo ar, passa por cima dela e é esmagada no chão, na
// frente. A âncora volta pras costas.
//
// O referencial: a pegada (a argola da corrente) na origem e a âncora pendurada em +X: a corrente até o olhal, a haste,
// a cruz e os braços curvos em Y.

const OLHAL = 0.2
const COROA = 0.44
const CORRENTE = 0.46

/** A argola da mão e os primeiros elos (a parte rígida). */
const argola = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: anelEmX(0.017, 0.004, 0, 12).rotateY(0).rotateZ(Math.PI / 2), papel: 'coroa' },
    { geo: cilindroEmX(0.007, 0.007, -0.02, 0.025, 6), papel: 'detalhe' },
    { geo: anelEmX(0.007, 0.002, 0.03, 8), papel: 'armadura' },
  ]),
)

/** A âncora, com a coroa (o que bate) na origem e a haste subindo em -X até o olhal. */
const ancoraSo = umaVez((): PecaDaArma[] => {
  const haste = COROA - OLHAL
  const braco = (s: number) =>
    tuboPor(
      [
        [0, 0, 0],
        [-0.01, s * 0.05, 0],
        [-0.045, s * 0.09, 0],
        [-0.095, s * 0.1, 0],
      ],
      [0.014, 0.012, 0.01, 0.006],
      7,
    )
  const pata = (s: number) => new THREE.ConeGeometry(0.022, 0.05, 4).scale(1, 1, 0.35).rotateZ(s > 0 ? Math.PI * 0.62 : Math.PI * 0.38).translate(-0.1, s * 0.105, 0)
  return prontas([
    { geo: cilindroEmX(0.011, 0.013, -haste, 0, 8), papel: 'armadura' },
    { geo: anelEmX(0.018, 0.005, -haste - 0.012, 12).rotateX(0), papel: 'armadura' },
    // a cruz, atravessada (em Z), com as bolas nas pontas
    { geo: cilindroEmX(0.008, 0.008, -0.085, 0.085, 6).rotateY(Math.PI / 2).translate(-haste + 0.04, 0, 0), papel: 'detalhe' },
    ...[1, -1].map((s) => ({ geo: esferaEm(0.012, -haste + 0.04, 0, s * 0.088, 8, 6), papel: 'coroa' as const })),
    // os braços curvos, as patas e a ponta da coroa
    ...[1, -1].flatMap((s) => [
      { geo: braco(s), papel: 'armadura' as const },
      { geo: pata(s), papel: 'lamina' as const },
    ]),
    { geo: coneEmX(0.014, 0, 0.035, 6), papel: 'lamina' },
    // a faixa dourada com a pedra
    { geo: anelEmX(0.0135, 0.004, -0.06, 10), papel: 'coroa' },
    { geo: caixaEm(0.02, 0.012, 0.03, -haste + 0.09), papel: 'coroa' },
    { geo: esferaEm(0.008, -haste + 0.09, 0, 0.016, 8, 6), papel: 'brilho' },
  ])
})

export const ancora: ArmaNova = {
  id: 'ancora',
  peca: 'r',
  lado: 'Right',
  // vestida: a corrente reta e a âncora pendurada
  pecas: umaVez(() => [
    ...argola(),
    { geo: correnteParada([new THREE.Vector3(0.035, 0, 0), new THREE.Vector3(OLHAL - 0.03, 0, 0)]), papel: 'armadura' },
    ...ancoraSo().map(({ geo, papel }) => ({ geo: geo.clone().translate(COROA, 0, 0), papel })),
  ]),
  naMao: { eixo: 'dedos' },
  // nas costas: a argola no alto, entre os ombros, e a âncora pendurada, os braços abertos de lado
  guardada: {
    osso: 'Spine2',
    matriz: () => {
      const x = new THREE.Vector3(0.12, -1, 0).normalize()
      const y = new THREE.Vector3(1, 0.12, 0).normalize()
      const z = new THREE.Vector3().crossVectors(x, y)
      return new THREE.Matrix4().makeBasis(x, y, z).setPosition(-0.04, 0.665, -0.135)
    },
  },
  ponta: COROA,
  peso: 2,
  expositor: { giro: [0, 0, -Math.PI / 2] },
  solta: (materiais: Record<Papel, THREE.Material>) => {
    const rigida = malhasDasPartes(argola(), materiais)
    const corrente = new Corrente(materiais.armadura, 60)
    const ancoraSolta = malhasDasPartes(ancoraSo(), materiais)
    return soltaComDesenho(
      rigida,
      [corrente.malha, ancoraSolta],
      ({ matriz, cabeca, rumoDaCabeca, escala }) => {
        if (!cabeca) return
        const mao = new THREE.Vector3(0.035, 0, 0).applyMatrix4(matriz)
        // a haste aponta pra mão; os braços, pro lado de onde ela vem (a coroa na frente)
        const praMao = mao.clone().sub(cabeca)
        const distancia = praMao.length()
        praMao.normalize()
        const haste = (COROA - OLHAL) * escala
        const olhal = cabeca.clone().addScaledVector(praMao, Math.min(haste, distancia * 0.9))
        corrente.desenhar(linhaPendente(mao, olhal, Math.max(0.02, (CORRENTE - 0.035) * escala), rumoDaCabeca, 12))
        const x = praMao.clone().negate()
        let y = rumoDaCabeca && rumoDaCabeca.lengthSq() > 1e-10 ? rumoDaCabeca.clone() : new THREE.Vector3(0, 0, 1).transformDirection(matriz)
        y.addScaledVector(x, -y.dot(x))
        if (y.lengthSq() < 1e-8) y = new THREE.Vector3(0, 1, 0).addScaledVector(x, -x.y)
        y.normalize()
        const z = new THREE.Vector3().crossVectors(x, y)
        ancoraSolta.position.copy(cabeca)
        ancoraSolta.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
        ancoraSolta.scale.setScalar(escala)
      },
      () => corrente.malha.dispose(),
    )
  },
  golpe: {
    alcance: 0.62,
    entra: 240,
    sai: 300,
    poses: [
      // a mão vai à argola, nas costas
      { t: 0, mao: 'repouso', arma: 'repouso', segura: 280 },
      // arranca a âncora por cima do ombro
      { t: 620, curva: 'saida', mao: [-0.1, 0.86, -0.04], arma: 'cabeca', fio: [0, 0, 1], cabeca: [-0.22, 0.6, -0.42], torce: -0.3, agacha: 0.2 },
      // o braço estendido de lado, a âncora longe, e o corpo começa a girar
      { t: 920, curva: 'suave', mao: [-0.17, 0.6, 0.02], arma: 'cabeca', fio: [0, 1, 0], cabeca: [-0.62, 0.4, 0.04], vira: 0.3, agacha: 0.35, inclina: -0.1, torce: -0.1 },
      { t: 1700, curva: 'linear', mao: [-0.17, 0.6, 0.02], arma: 'cabeca', fio: [0, 1, 0], cabeca: [-0.64, 0.42, 0.06], vira: 0.3 + Math.PI * 2 * 1.02, agacha: 0.35, inclina: -0.12, torce: -0.1 },
      // a última volta, mais rápida, até a âncora apontar pra peça
      { t: 2150, curva: 'linear', mao: [-0.17, 0.6, 0.02], arma: 'cabeca', fio: [0, 1, 0], cabeca: [-0.66, 0.44, 0.06], vira: Math.PI * 4.5, agacha: 0.4, inclina: -0.14, torce: -0.1 },
      // solta: a âncora voa e crava no peito
      { t: 2400, curva: 'entrada', mao: [-0.21, 0.62, 0.03], arma: 'cabeca', fio: [0, 1, 0], cabeca: { alvo: 'peito', folga: 0.1 }, vira: Math.PI * 4.5, agacha: 0.3, base: 0.14, inclina: 0.1 },
      // puxa a corrente com as duas mãos, virando de volta pra frente: a peça vem pelo ar
      { t: 2760, curva: 'saida', mao: [-0.05, 0.72, 0.05], arma: 'cabeca', fio: [0, 1, 0], cabeca: [0, 0.92, 0.55], outra: [0.05, 0.68, 0.08], vira: Math.PI * 4, inclina: -0.25, agacha: 0.3, base: 0.14 },
      // por cima dela
      { t: 3010, curva: 'suave', mao: [-0.04, 0.92, 0.02], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0, 1.28, 0.18], outra: [0.04, 0.9, 0.02], vira: Math.PI * 4, inclina: -0.3, agacha: 0.1, base: 0.14, segura: 120, treme: 0.003 },
      // e esmagada no chão, na frente
      { t: 3260, curva: 'entrada', mao: [-0.03, 0.46, 0.22], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0, 0.06, 0.52], outra: [0.03, 0.46, 0.2], vira: Math.PI * 4, inclina: 0.45, agacha: 0.85, base: 0.16 },
      { t: 3400, curva: 'saida', mao: [-0.03, 0.44, 0.22], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0, 0.05, 0.54], outra: [0.03, 0.44, 0.2], vira: Math.PI * 4, inclina: 0.45, agacha: 0.85, base: 0.16, segura: 320 },
      // devolve às costas
      { t: 4300, curva: 'suave', mao: 'repouso', arma: 'repouso', vira: Math.PI * 4 },
    ],
    eventos: [
      { t: 320, tipo: 'som', nome: 'arsenal:corrente', tom: 0.8 },
      { t: 640, tipo: 'som', nome: 'arsenal:corrente', tom: 0.7 },
      ...[1000, 1350, 1650, 1880, 2060].map((t, i) => ({ t, tipo: 'som' as const, nome: 'arsenal:gira', tom: 0.7 + 0.06 * i })),
      { t: 1500, tipo: 'vento', forca: 0.7, naCabeca: true },
      { t: 1950, tipo: 'vento', forca: 0.9, naCabeca: true },
      { t: 2150, tipo: 'impulso' },
      { t: 2150, tipo: 'som', nome: 'arsenal:corrente' },
      { t: 2150, tipo: 'rastro', ate: 2400, naCabeca: true },
      { t: 2400, tipo: 'acerto', onde: 'peito', forca: 0.8, efeito: 'perfura', empurra: [0, 0, 1] },
      { t: 2400, tipo: 'prende', onde: 'peito', naCabeca: true, ate: 3260 },
      { t: 2400, tipo: 'som', nome: 'arsenal:crava', tom: 0.7 },
      { t: 2560, tipo: 'som', nome: 'arsenal:corrente', tom: 0.9 },
      { t: 3050, tipo: 'brilho', naCabeca: true },
      { t: 3150, tipo: 'rastro', ate: 3260, naCabeca: true },
      { t: 3260, tipo: 'final', onde: 'peito', forca: 1.6, efeito: 'pancada', reacao: 'tomba', altura: 0.5 },
      { t: 3260, tipo: 'som', nome: 'arsenal:pancada', tom: 0.6 },
      { t: 3260, tipo: 'chao', forca: 1 },
      { t: 3260, tipo: 'som', nome: 'arsenal:chao', tom: 0.8 },
      { t: 4000, tipo: 'som', nome: 'arsenal:corrente', tom: 0.8 },
    ],
  },
}
