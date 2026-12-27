import * as THREE from 'three'
import { Corrente, correnteParada, linhaPendente, malhasDasPartes, soltaComDesenho } from './flexiveis'
import { anelEmX, caixaEm, coneEmX, esferaEm, inicioPara, type ArmaNova, type Orbita, type PecaDaArma, type Papel, prontas, umaVez } from './tipos'

// O Turíbulo Sagrado do bispo: o incensário de ouro na ponta da corrente, aceso por dentro. Ele o balança pra frente e
// pra trás, o rastro da fumaça sagrada atrás; gira em rodas na frente do corpo, cada vez mais depressa, acerta a cabeça
// da peça de lado e passa; a corrente o traz por cima, ele brilha lá em cima e desce na cabeça, que a derruba ali, e
// estoura no chão num sopro de incenso.
//
// O referencial: a argola da mão na origem e o turíbulo pendurado em +X, a tampa virada pra mão.

const CORRENTE = 0.25
const TURIBULO = CORRENTE + 0.03

const argola = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: anelEmX(0.014, 0.0035, 0, 12).rotateZ(Math.PI / 2), papel: 'coroa' },
    { geo: esferaEm(0.007, 0.016, 0, 0, 6, 4), papel: 'coroa' },
    { geo: anelEmX(0.006, 0.0018, 0.026, 8), papel: 'coroa' },
  ]),
)

/** O turíbulo, com o meio na origem e a tampa em -X (pra corrente). */
const turibulo = umaVez((): PecaDaArma[] => {
  const furos = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (i * Math.PI * 2) / 6
    return { geo: esferaEm(0.0055, -0.004, Math.cos(a) * 0.029, Math.sin(a) * 0.029, 6, 4), papel: 'brilho' as const }
  })
  return prontas([
    // o bojo e a faixa furada, acesa por dentro
    { geo: esferaEm(0.03, 0.004, 0, 0, 12, 8).scale(0.95, 1, 1), papel: 'coroa' },
    { geo: anelEmX(0.031, 0.004, -0.004, 14), papel: 'armadura' },
    ...furos,
    // a tampa em cúpula, a torrezinha e a cruz
    { geo: coneEmX(0.026, -0.012, -0.05, 10), papel: 'coroa' },
    { geo: anelEmX(0.027, 0.003, -0.013, 12), papel: 'armadura' },
    { geo: caixaEm(0.024, 0.005, 0.005, -0.062), papel: 'coroa' },
    { geo: caixaEm(0.005, 0.016, 0.005, -0.064), papel: 'coroa' },
    // o pé
    { geo: coneEmX(0.016, 0.04, 0.026, 8), papel: 'coroa' },
    { geo: anelEmX(0.016, 0.003, 0.04, 10), papel: 'armadura' },
  ])
})

/** As rodas na frente do corpo, do lado esquerdo: o turíbulo no alto aos 1900 ms, pronto pra descer de lado na cabeça. */
const RODAS: Orbita = { centro: [0.13, 0.6, 0.14], raio: 0.22, eixo: [1, 0, 0], voltasPorS: 1.1, acelera: 1.1, inicio: inicioPara(Math.PI * 1.5, 1900, 1.1, 1.1) }

export const incensario: ArmaNova = {
  id: 'incensario',
  peca: 'b',
  lado: 'Left',
  pecas: umaVez(() => [
    ...argola(),
    { geo: correnteParada([new THREE.Vector3(0.032, 0, 0), new THREE.Vector3(TURIBULO - 0.065, 0, 0)]), papel: 'coroa' },
    ...turibulo().map(({ geo, papel }) => ({ geo: geo.clone().translate(TURIBULO, 0, 0), papel })),
  ]),
  naMao: { eixo: 'dedos' },
  ponta: TURIBULO,
  peso: 1,
  expositor: { giro: [0, 0, -Math.PI / 2], escala: 1.2 },
  solta: (materiais: Record<Papel, THREE.Material>) => {
    const rigida = malhasDasPartes(argola(), materiais)
    const corrente = new Corrente(materiais.coroa, 30)
    const cabeca = malhasDasPartes(turibulo(), materiais)
    return soltaComDesenho(
      rigida,
      [corrente.malha, cabeca],
      ({ matriz, cabeca: ponto, rumoDaCabeca, escala }) => {
        if (!ponto) return
        const de = new THREE.Vector3(0.032, 0, 0).applyMatrix4(matriz)
        const praMao = de.clone().sub(ponto).normalize()
        const tampa = ponto.clone().addScaledVector(praMao, 0.065 * escala)
        corrente.desenhar(linhaPendente(de, tampa, (CORRENTE - 0.035) * escala, rumoDaCabeca, 8))
        cabeca.position.copy(ponto)
        cabeca.quaternion.setFromUnitVectors(new THREE.Vector3(-1, 0, 0), praMao)
        cabeca.scale.setScalar(escala)
      },
      () => corrente.malha.dispose(),
    )
  },
  golpe: {
    alcance: 0.34,
    entra: 220,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // balança pra frente e pra trás
      { t: 320, curva: 'suave', mao: [0.1, 0.55, 0.12], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0.1, 0.42, 0.38], torce: 0.2 },
      { t: 580, curva: 'suave', mao: [0.11, 0.53, 0.05], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0.12, 0.38, -0.2], torce: 0.1 },
      { t: 840, curva: 'suave', mao: [0.11, 0.6, 0.14], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0.12, 0.76, 0.32], torce: 0.2 },
      // as rodas na frente do corpo
      { t: 1060, curva: 'suave', mao: [0.13, 0.6, 0.12], arma: 'cabeca', fio: [0, 0, 1], cabeca: RODAS, torce: 0.15, agacha: 0.2 },
      { t: 1900, curva: 'linear', mao: [0.13, 0.62, 0.12], arma: 'cabeca', fio: [0, 0, 1], cabeca: RODAS, torce: 0.2, agacha: 0.25 },
      // desce de lado na cabeça
      { t: 2060, curva: 'entrada', mao: [0.07, 0.6, 0.18], arma: 'cabeca', fio: [0, 0, 1], cabeca: { alvo: 'cabeca', folga: 0.1, de: [0.8, 0.2, -0.6] }, torce: -0.3, agacha: 0.25 },
      // passa pro outro lado
      { t: 2260, curva: 'saida', mao: [0.0, 0.58, 0.16], arma: 'cabeca', fio: [0, 0, 1], cabeca: [-0.32, 0.5, 0.25], torce: -0.5 },
      // a corrente o traz por cima, e ele brilha lá em cima
      { t: 2520, curva: 'suave', mao: [0.07, 0.86, 0.03], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0.05, 1.07, -0.06], torce: 0.1, inclina: -0.15, segura: 220, treme: 0.003 },
      // e desce na cabeça
      { t: 2900, curva: 'entrada', mao: [0.04, 0.6, 0.2], arma: 'cabeca', fio: [0, 0, 1], cabeca: { alvo: 'cabeca', folga: 0.1, de: [0, 1, -0.45] }, inclina: 0.3, agacha: 0.5, base: 0.12 },
      { t: 3000, curva: 'saida', mao: [0.03, 0.44, 0.2], arma: 'cabeca', fio: [0, 0, 1], cabeca: [0, 0.04, 0.38], inclina: 0.4, agacha: 0.6, base: 0.12, segura: 320 },
      { t: 3700, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 300, tipo: 'som', nome: 'arsenal:corrente', tom: 1.3 },
      { t: 300, tipo: 'rastro', ate: 2300, naCabeca: true },
      { t: 450, tipo: 'som', nome: 'arsenal:fumaca' },
      { t: 840, tipo: 'som', nome: 'arsenal:fumaca', tom: 1.1 },
      ...[1250, 1600, 1830].map((t, i) => ({ t, tipo: 'som' as const, nome: 'arsenal:gira', tom: 1.1 + 0.07 * i })),
      { t: 1500, tipo: 'vento', forca: 0.6, naCabeca: true },
      { t: 2060, tipo: 'acerto', onde: 'cabeca', forca: 0.8, efeito: 'pancada', empurra: [-1, 0, 0.3] },
      { t: 2060, tipo: 'som', nome: 'arsenal:metal', tom: 1.3 },
      { t: 2560, tipo: 'brilho', naCabeca: true },
      { t: 2760, tipo: 'impulso' },
      { t: 2760, tipo: 'rastro', ate: 3000, naCabeca: true },
      { t: 2900, tipo: 'final', onde: 'cabeca', forca: 1.3, efeito: 'pancada', reacao: 'tomba', altura: 0.8 },
      { t: 2900, tipo: 'som', nome: 'arsenal:pancada', tom: 1.1 },
      { t: 3000, tipo: 'chao', forca: 0.5 },
      { t: 3000, tipo: 'vento', forca: 1, naCabeca: true },
      { t: 3000, tipo: 'som', nome: 'arsenal:fumaca', tom: 0.8 },
    ],
  },
}
