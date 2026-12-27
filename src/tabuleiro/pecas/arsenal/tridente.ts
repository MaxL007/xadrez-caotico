import { anelEmX, chapa, cilindroEmX, coneEmX, esferaEm, type ArmaNova, type PecaDaArma, prontas, tuboPor, umaVez, type V3 } from './tipos'

// O Tridente do Trono do rei: a haste comprida, o colar de ouro com a pedra e as três pontas farpadas. Ele o roda em
// pé do lado do corpo, duas voltas, e bate o pé dele no chão na frente do corpo (a onda); estoca a barriga com as
// duas mãos, recua, e crava as três pontas no peito; ergue a peça espetada no alto, tremendo, e a arremessa longe.
//
// O referencial: a pegada na origem, +X as pontas, +Y o plano em que as três abrem (o fio) e +Z a chata.

const PE = -0.36
const COLAR = 0.29
const PONTA = 0.465

/** Uma ponta farpada no plano XY: de `de` até `ate` (em X), no meio `y`, larga `largura`. */
function pontaFarpada(de: number, ate: number, y: number, largura: number): [number, number][] {
  const farpa = ate - 0.05
  return [
    [de, y - largura],
    [farpa, y - largura * 0.8],
    [farpa - 0.008, y - largura * 2.2],
    [farpa + 0.012, y - largura * 0.6],
    [ate, y],
    [farpa + 0.012, y + largura * 0.6],
    [farpa - 0.008, y + largura * 2.2],
    [farpa, y + largura * 0.8],
    [de, y + largura],
  ]
}

const pecas = umaVez((): PecaDaArma[] => {
  const ladoDe = (lado: number): V3[] => [
    [COLAR + 0.03, 0.006 * lado, 0],
    [COLAR + 0.05, 0.042 * lado, 0],
    [COLAR + 0.085, 0.054 * lado, 0],
    [PONTA - 0.07, 0.05 * lado, 0],
  ]
  return prontas([
    // a haste, as faixas da pegada e da segunda pegada e os anéis
    { geo: cilindroEmX(0.0075, 0.0072, PE, COLAR, 8), papel: 'detalhe' },
    { geo: cilindroEmX(0.0085, 0.0085, -0.045, 0.045, 8), papel: 'vidro' },
    { geo: cilindroEmX(0.0085, 0.0085, -0.245, -0.155, 8), papel: 'vidro' },
    ...[-0.25, -0.15, -0.05, 0.05, 0.17].map((x) => ({ geo: anelEmX(0.0092, 0.0022, x, 10), papel: 'coroa' as const })),
    // o colar com a pedra
    { geo: esferaEm(0.016, 0, 0, 0, 10, 8).scale(1.4, 1, 1).translate(COLAR, 0, 0), papel: 'coroa' },
    { geo: esferaEm(0.0065, COLAR, 0, 0.0135, 6, 4), papel: 'brilho' },
    { geo: esferaEm(0.0065, COLAR, 0, -0.0135, 6, 4), papel: 'brilho' },
    { geo: anelEmX(0.012, 0.0028, COLAR + 0.022, 10), papel: 'coroa' },
    // a ponta do meio e as dos lados, que abrem e voltam pra frente
    { geo: chapa(pontaFarpada(COLAR + 0.02, PONTA, 0, 0.0055), 0.005, 0.0022), papel: 'lamina' },
    ...[-1, 1].flatMap((lado) => [
      { geo: tuboPor(ladoDe(lado), [0.0058, 0.0055, 0.005, 0.0045], 6), papel: 'armadura' as const },
      { geo: chapa(pontaFarpada(PONTA - 0.075, PONTA - 0.02, 0.05 * lado, 0.0045), 0.0045, 0.002), papel: 'lamina' as const },
    ]),
    // o pé: a ponteira e a bola
    { geo: coneEmX(0.0085, PE, PE - 0.03, 8), papel: 'coroa' },
    { geo: esferaEm(0.0085, PE - 0.03, 0, 0, 8, 6), papel: 'coroa' },
  ])
})

/** O molinete do lado direito do corpo, em pé: a pose de cada quarto de volta (a haste roda em volta da mão, as pontas
 * passando por cima e o pé por baixo). Por cima da cabeça não dá: a mão do rei não sobe acima da coroa. */
const MOLINETE = Array.from({ length: 9 }, (_, i) => {
  const a = (i * Math.PI) / 2
  return {
    t: 420 + 95 * i,
    curva: 'linear' as const,
    mao: [-0.25, 0.56, 0.1] as V3,
    arma: [-0.08, Math.cos(a), Math.sin(a)] as V3,
    fio: [0, -Math.sin(a), Math.cos(a)] as V3,
    torce: -0.15,
  }
})

export const tridente: ArmaNova = {
  id: 'tridente',
  peca: 'k',
  lado: 'Right',
  pecas,
  // parado, como o cajado: em pé ao lado do braço, as pontas no alto
  naMao: { eixo: 'ombro', giro: Math.PI / 2 },
  segundaPegada: -0.2,
  ponta: PONTA,
  peso: 1.1,
  expositor: { giro: [0, 0, Math.PI / 2] },
  golpe: {
    alcance: 0.5,
    entra: 220,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      { t: 300, curva: 'suave', mao: [-0.24, 0.58, 0.08], arma: [-0.08, 1, -0.05], fio: [0, 0, 1], torce: -0.1 },
      ...MOLINETE,
      // o pé no chão, na frente do corpo, as pontas pra cima
      { t: 1250, curva: 'entrada', mao: [-0.06, 0.4, 0.2], arma: [0, 1, 0.05], fio: [1, 0, 0], cabeca: [-0.06, 0, 0.2], agacha: 0.5, base: 0.12 },
      { t: 1330, curva: 'saida', mao: [-0.06, 0.42, 0.2], arma: [0, 1, 0.05], fio: [1, 0, 0], cabeca: [-0.06, 0, 0.2], agacha: 0.45, base: 0.12, segura: 120 },
      // deitado pra estocar, com as duas mãos
      { t: 1560, curva: 'suave', mao: [-0.1, 0.52, 0.05], arma: [0, 0.05, 1], fio: [1, 0, 0], outra: 'cabo', agacha: 0.35, base: 0.16, torce: 0.2 },
      { t: 1700, curva: 'saida', mao: { alvo: 'barriga', folga: -0.03 }, arma: [0, -0.12, 1], fio: [1, 0, 0], outra: 'cabo', agacha: 0.4, base: 0.2, torce: 0.05, avanca: 0.06 },
      { t: 1830, curva: 'suave', mao: [-0.1, 0.54, 0.02], arma: [0, 0.05, 1], fio: [1, 0, 0], outra: 'cabo', agacha: 0.35, base: 0.16, torce: 0.25, segura: 80 },
      // crava as três pontas no peito
      { t: 2030, curva: 'entrada', mao: { alvo: 'peito', com: PONTA - 0.04, folga: -0.03 }, arma: [0, 0.08, 1], fio: [1, 0, 0], outra: 'cabo', agacha: 0.4, base: 0.22, avanca: 0.08 },
      // ergue a peça espetada, tremendo
      { t: 2400, curva: 'suave', mao: [-0.08, 0.72, 0.12], arma: [0, 0.7, 0.72], fio: [1, 0, 0], outra: 'cabo', inclina: -0.22, agacha: 0.3, base: 0.14, segura: 260, treme: 0.004 },
      // e a arremessa
      { t: 2860, curva: 'saida', mao: [-0.04, 0.66, 0.24], arma: [0, 0.25, 1], fio: [1, 0, 0], outra: 'cabo', inclina: 0.2, agacha: 0.35, base: 0.2, avanca: 0.1 },
      { t: 3150, curva: 'suave', mao: [-0.1, 0.5, 0.16], arma: [0, 1, 0.1], fio: [1, 0, 0], agacha: 0.1 },
      { t: 3550, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 300, tipo: 'som', nome: 'arsenal:saca', tom: 0.9 },
      ...[430, 620, 810, 1000].map((t, i) => ({ t, tipo: 'som' as const, nome: 'arsenal:gira', tom: 0.9 + 0.06 * i })),
      { t: 520, tipo: 'vento', forca: 0.8 },
      { t: 900, tipo: 'vento', forca: 1 },
      { t: 420, tipo: 'rastro', ate: 1180 },
      { t: 1250, tipo: 'chao', forca: 0.7 },
      { t: 1250, tipo: 'som', nome: 'arsenal:chao', tom: 1.1 },
      { t: 1300, tipo: 'brilho', com: PONTA },
      { t: 1640, tipo: 'impulso' },
      { t: 1700, tipo: 'acerto', onde: 'barriga', forca: 0.7, efeito: 'perfura', empurra: [0, 0, 1] },
      { t: 1700, tipo: 'som', nome: 'arsenal:crava', tom: 1.1 },
      { t: 2030, tipo: 'acerto', onde: 'peito', forca: 0.6, efeito: 'perfura', empurra: [0, 0, 1] },
      { t: 2030, tipo: 'prende', onde: 'peito', com: PONTA - 0.05, ate: 2860 },
      { t: 2030, tipo: 'som', nome: 'arsenal:crava', tom: 0.9 },
      { t: 2200, tipo: 'som', nome: 'arsenal:carga' },
      { t: 2700, tipo: 'impulso' },
      { t: 2860, tipo: 'final', onde: 'peito', forca: 1.6, efeito: 'perfura', reacao: 'arremesso', empurra: [0, 0.5, 1], altura: 0.7 },
      { t: 2860, tipo: 'som', nome: 'arsenal:sopro', tom: 0.8 },
    ],
  },
}
