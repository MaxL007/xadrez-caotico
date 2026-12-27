import { caixaEm, chapa, cilindroEmX, esferaEm, type ArmaNova, type PecaDaArma, prontas, umaVez } from './tipos'

// O Escudo Muralha da torre: o escudo de torre, alto, no braço esquerdo, com a ameia da torre em relevo. Ela firma a
// base atrás dele, carrega e avança de uma vez: a primeira pancada no peito, a beirada de cima subindo no queixo; recua,
// encolhe-se atrás do escudo com a outra mão o empurrando e se joga com o corpo inteiro, que arremessa a peça longe.
//
// O referencial: a pegada na origem (o punho no meio do escudo), +X o alto do escudo, +Y a face da frente e +Z a
// largura.

const ALTO = 0.22
const LARGO = 0.13
const FACE = 0.032

const pecas = umaVez((): PecaDaArma[] => {
  // a ameia em relevo: a base e os três dentes
  const ameia = chapa(
    [
      [-0.07, -0.05],
      [0.03, -0.05],
      [0.03, -0.035],
      [0.06, -0.035],
      [0.06, -0.012],
      [0.03, -0.012],
      [0.03, 0.012],
      [0.06, 0.012],
      [0.06, 0.035],
      [0.03, 0.035],
      [0.03, 0.05],
      [-0.07, 0.05],
    ],
    0.008,
  )
    .rotateX(Math.PI / 2)
    .translate(0, FACE + 0.011, 0)
  return prontas([
    // a placa, um pouco abaulada: três tábuas, a do meio mais à frente
    { geo: caixaEm(ALTO * 2, 0.012, LARGO * 0.7, 0, FACE + 0.002), papel: 'armadura' },
    ...[1, -1].map((s) => ({ geo: caixaEm(ALTO * 2, 0.012, LARGO * 0.66, 0, FACE - 0.006, s * LARGO * 0.62).rotateX(-s * 0.22), papel: 'armadura' as const })),
    // a beirada dourada em volta
    ...[1, -1].map((s) => ({ geo: caixaEm(0.018, 0.018, LARGO * 2.05, s * ALTO, FACE), papel: 'coroa' as const })),
    ...[1, -1].map((s) => ({ geo: caixaEm(ALTO * 2, 0.018, 0.016, 0, FACE - 0.018, s * LARGO * 1.0).rotateX(-s * 0.22), papel: 'coroa' as const })),
    // a ameia e a pedra no meio dela
    { geo: ameia, papel: 'detalhe' },
    { geo: esferaEm(0.012, -0.02, FACE + 0.018, 0, 8, 6), papel: 'brilho' },
    // os rebites
    ...[-0.17, 0.17].flatMap((x) => [-0.09, 0.09].map((z) => ({ geo: esferaEm(0.0055, x, FACE + 0.009, z, 6, 4), papel: 'coroa' as const }))),
    // atrás: a alça da mão e a cinta do braço
    { geo: cilindroEmX(0.009, 0.009, -0.035, 0.035, 6), papel: 'detalhe' },
    { geo: caixaEm(0.03, 0.006, 0.1, -0.09, 0.012), papel: 'palha' },
  ])
})

export const escudo: ArmaNova = {
  id: 'escudo',
  peca: 'r',
  lado: 'Left',
  pecas,
  // parado: o escudo ao lado do braço caído, a face pra fora
  naMao: { eixo: 'dedos', giro: -Math.PI / 2 },
  ponta: 0.12,
  peso: 1.4,
  expositor: { giro: [0, -Math.PI / 2, Math.PI / 2] },
  golpe: {
    alcance: 0.3,
    entra: 220,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // a guarda: o escudo na frente, a base firme atrás dele, a outra mão o empurrando
      { t: 320, curva: 'saida', mao: [0.06, 0.5, 0.2], arma: [0, 1, 0], fio: [0, 0, 1], outra: [-0.02, 0.47, 0.13], torce: -0.35, agacha: 0.5, base: 0.16, inclina: 0.1, segura: 230, treme: 0.002 },
      // a investida: o escudo no peito
      { t: 700, curva: 'saida', mao: [0.04, 0.53, 0.3], arma: [0, 1, 0], fio: [0, 0, 1], outra: [-0.02, 0.5, 0.22], torce: -0.25, agacha: 0.4, base: 0.2, inclina: 0.18, avanca: 0.14 },
      { t: 900, curva: 'suave', mao: [0.06, 0.5, 0.2], arma: [0, 1, 0], fio: [0, 0, 1], outra: [-0.02, 0.48, 0.14], torce: -0.3, agacha: 0.45, base: 0.18, inclina: 0.1, avanca: 0.08 },
      // a beirada de cima subindo no queixo
      { t: 1130, curva: 'entrada', mao: [0.03, 0.62, 0.27], arma: [0, 0.7, 0.7], fio: [0, -0.7, 0.7], torce: -0.15, agacha: 0.2, base: 0.18, inclina: -0.05, avanca: 0.1 },
      // recua, encolhida atrás do escudo, carregando
      { t: 1400, curva: 'suave', mao: [0.07, 0.47, 0.12], arma: [0, 1, 0], fio: [0, 0, 1], outra: [0.0, 0.46, 0.07], torce: -0.5, agacha: 0.75, base: 0.18, inclina: 0.25, avanca: -0.02, segura: 300, treme: 0.003 },
      // e se joga com o corpo inteiro
      { t: 1800, curva: 'entrada', mao: [0.04, 0.54, 0.32], arma: [0, 1, 0], fio: [0, 0, 1], outra: [-0.01, 0.52, 0.24], torce: -0.2, agacha: 0.35, base: 0.26, inclina: 0.15, avanca: 0.32 },
      { t: 1950, curva: 'saida', mao: [0.05, 0.53, 0.3], arma: [0, 1, 0], fio: [0, 0, 1], outra: [-0.01, 0.5, 0.22], torce: -0.2, agacha: 0.4, base: 0.26, inclina: 0.12, avanca: 0.3, segura: 300 },
      { t: 2700, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 330, tipo: 'som', nome: 'arsenal:metal', tom: 0.7 },
      { t: 420, tipo: 'brilho', com: 0.18 },
      { t: 560, tipo: 'som', nome: 'arsenal:sopro', tom: 0.8 },
      { t: 700, tipo: 'acerto', onde: 'peito', forca: 0.9, efeito: 'pancada', empurra: [0, 0, 1] },
      { t: 700, tipo: 'som', nome: 'arsenal:pancada', tom: 0.9 },
      { t: 1130, tipo: 'acerto', onde: 'rosto', forca: 0.8, efeito: 'estalo', empurra: [0, 0.4, 1] },
      { t: 1130, tipo: 'som', nome: 'arsenal:metal' },
      { t: 1450, tipo: 'som', nome: 'arsenal:carga', tom: 0.8 },
      { t: 1500, tipo: 'brilho', com: 0.18 },
      { t: 1680, tipo: 'impulso' },
      { t: 1700, tipo: 'vento', forca: 0.7, eixo: 'y' },
      { t: 1800, tipo: 'final', onde: 'peito', forca: 1.5, efeito: 'pancada', reacao: 'nocaute', empurra: [0, 0.2, 1], altura: 0.5 },
      { t: 1800, tipo: 'som', nome: 'arsenal:pancada', tom: 0.7 },
      { t: 1800, tipo: 'chao', forca: 0.4 },
    ],
  },
}
