import { anelEmX, caixaEm, chapa, cilindroEmX, esferaEm, type ArmaNova, type PecaDaArma, prontas, tuboPor, umaVez, type V3 } from './tipos'

// A Rapieira da Corte da rainha: a lâmina longa e estreita, o punho em cesta de arcos dourados. Ela saúda a peça com a
// lâmina em pé na frente do queixo, entra em guarda de lado (o pé direito à frente, a mão esquerda no alto atrás), finge
// no rosto, estoca o ombro e as costelas, roda a lâmina num círculo do lado do corpo, recolhe tudo tremendo e sai na
// estocada longa, com o corpo inteiro, no peito: a peça voa. Saúda de novo.
//
// O referencial: a pegada na origem, +X a lâmina, +Y o fio de cima (o lado dos nós dos dedos) e +Z a chata.

const PONTA = 0.4

/** Um tubo pelos pontos com o mesmo raio (os arcos da cesta). */
const arco = (pontos: V3[], raio = 0.0028) => tuboPor(pontos, raio, 5)

const pecas = umaVez((): PecaDaArma[] =>
  prontas([
    // a lâmina: o talão e a lâmina em losango, afinando até a ponta
    {
      geo: chapa(
        [
          [0.03, -0.0065],
          [0.07, -0.0055],
          [PONTA - 0.06, -0.0028],
          [PONTA, 0],
          [PONTA - 0.06, 0.0028],
          [0.07, 0.0055],
          [0.03, 0.0065],
        ],
        0.0042,
        0.0019,
      ),
      papel: 'lamina',
    },
    { geo: caixaEm(0.18, 0.0018, 0.0044, 0.16), papel: 'vidro' },
    // os gavilhões retos com as bolas
    { geo: cilindroEmX(0.0032, 0.0032, -0.07, 0.07, 6).rotateZ(Math.PI / 2).translate(0.028, 0, 0), papel: 'coroa' },
    { geo: esferaEm(0.0062, 0.028, 0.072, 0, 8, 6), papel: 'coroa' },
    { geo: esferaEm(0.0062, 0.028, -0.072, 0, 8, 6), papel: 'coroa' },
    { geo: esferaEm(0.006, 0.028, 0, 0.006, 6, 4), papel: 'brilho' },
    // os anéis dos dois lados da lâmina e a cesta: o arco dos dedos até o pomo e os dois que o cruzam
    { geo: anelEmX(0.016, 0.0024, 0, 12).rotateZ(Math.PI / 2).translate(0.042, 0, 0), papel: 'coroa' },
    {
      geo: arco([
        [0.028, 0.012, 0],
        [0.02, 0.04, 0],
        [-0.025, 0.048, 0],
        [-0.065, 0.026, 0],
        [-0.075, 0.006, 0],
      ]),
      papel: 'coroa',
    },
    ...[-1, 1].map((lado) => ({
      geo: arco([
        [0.036, -0.008, 0.0],
        [0.03, 0.02, 0.022 * lado],
        [-0.002, 0.044, 0.026 * lado],
        [-0.03, 0.046, 0.0],
      ]),
      papel: 'coroa' as const,
    })),
    // o punho de fio enrolado e o pomo
    { geo: cilindroEmX(0.0078, 0.007, -0.064, 0.022, 8), papel: 'detalhe' },
    ...[-0.05, -0.034, -0.018, -0.002, 0.014].map((x) => ({ geo: anelEmX(0.0078, 0.0013, x, 8), papel: 'coroa' as const })),
    { geo: esferaEm(0.013, -0.077, 0, 0, 10, 8).scale(1.15, 1, 1), papel: 'coroa' },
    { geo: esferaEm(0.0055, -0.091, 0, 0, 6, 4), papel: 'brilho' },
  ]),
)

/** A guarda: de lado, o pé direito à frente, a lâmina pra peça e a mão esquerda no alto atrás. */
const GUARDA = { mao: [-0.1, 0.58, 0.2] as V3, arma: [0.05, 0.15, 1] as V3, fio: [0, 1, 0] as V3, outra: [0.17, 0.78, -0.1] as V3, torce: 0.5, agacha: 0.4, base: -0.16 }

export const rapieira: ArmaNova = {
  id: 'rapieira',
  peca: 'q',
  lado: 'Right',
  pecas,
  naMao: { eixo: 'dedos' },
  ponta: PONTA,
  peso: 0.7,
  expositor: { giro: [0, 0, Math.PI / 2] },
  golpe: {
    alcance: 0.42,
    entra: 200,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // a saudação: a lâmina em pé na frente do queixo, de chapa pra peça
      { t: 320, curva: 'suave', mao: [-0.03, 0.64, 0.11], arma: [0, 1, 0.06], fio: [1, 0, 0], segura: 260 },
      { t: 700, curva: 'suave', mao: [-0.2, 0.5, 0.12], arma: [-0.5, -0.6, 0.6], fio: [0, 0, 1] },
      // em guarda
      { t: 950, curva: 'suave', ...GUARDA, segura: 120 },
      // a finta no rosto
      { t: 1050, curva: 'saida', mao: [-0.08, 0.66, 0.26], arma: [0.02, 0.25, 1], fio: [0, 1, 0], outra: GUARDA.outra, torce: 0.5, agacha: 0.4, base: -0.18, avanca: 0.03 },
      // passa por baixo e estoca o ombro
      { t: 1140, curva: 'entrada', mao: { alvo: 'ombroD', folga: -0.035 }, arma: [0.1, 0.05, 1], fio: [0, 1, 0], outra: GUARDA.outra, torce: 0.55, agacha: 0.45, base: -0.2, avanca: 0.06 },
      { t: 1260, curva: 'saida', ...GUARDA },
      // as costelas, por baixo
      { t: 1380, curva: 'entrada', mao: { alvo: 'costelaE', folga: -0.035 }, arma: [-0.1, -0.2, 1], fio: [0, 1, 0], outra: [0.2, 0.72, -0.12], torce: 0.55, agacha: 0.6, base: -0.24, avanca: 0.08 },
      { t: 1500, curva: 'saida', ...GUARDA },
      // o molinete do lado do corpo: em pé, pra frente, pra baixo, pra trás e em pé de novo
      { t: 1600, curva: 'linear', mao: [-0.17, 0.62, 0.14], arma: [0, 1, 0.15], fio: [0, 0, 1], outra: GUARDA.outra, torce: 0.3, agacha: 0.3, base: -0.12 },
      { t: 1700, curva: 'linear', mao: [-0.17, 0.6, 0.16], arma: [0, 0.1, 1], fio: [0, -1, 0], outra: GUARDA.outra, torce: 0.3, agacha: 0.3, base: -0.12 },
      { t: 1800, curva: 'linear', mao: [-0.17, 0.62, 0.14], arma: [0, -1, 0.15], fio: [0, 0, -1], outra: GUARDA.outra, torce: 0.3, agacha: 0.3, base: -0.12 },
      { t: 1900, curva: 'linear', mao: [-0.17, 0.64, 0.12], arma: [0, 0.1, -1], fio: [0, 1, 0], outra: GUARDA.outra, torce: 0.3, agacha: 0.3, base: -0.12 },
      { t: 2000, curva: 'linear', mao: [-0.17, 0.64, 0.12], arma: [0, 1, 0.1], fio: [0, 0, 1], outra: GUARDA.outra, torce: 0.3, agacha: 0.3, base: -0.12 },
      // recolhe tudo, tremendo
      { t: 2160, curva: 'suave', mao: [-0.14, 0.62, -0.04], arma: [0.02, 0.1, 1], fio: [0, 1, 0], outra: [0.17, 0.82, -0.12], torce: 0.65, agacha: 0.55, base: -0.2, inclina: -0.05, segura: 220, treme: 0.0025 },
      // e a estocada longa no peito
      { t: 2540, curva: 'saida', mao: { alvo: 'peito', folga: -0.05 }, arma: [0, 0.03, 1], fio: [0, 1, 0], outra: [0.24, 0.5, -0.2], torce: 0.55, agacha: 0.75, base: -0.36, inclina: 0.2, avanca: 0.2, segura: 320 },
      // volta e saúda de novo
      { t: 3100, curva: 'suave', ...GUARDA },
      { t: 3350, curva: 'suave', mao: [-0.03, 0.64, 0.11], arma: [0, 1, 0.06], fio: [1, 0, 0], segura: 140 },
      { t: 3650, curva: 'suave', mao: [-0.2, 0.5, 0.12], arma: [-0.5, -0.6, 0.6], fio: [0, 0, 1] },
      { t: 3950, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 330, tipo: 'brilho', com: PONTA - 0.02 },
      { t: 600, tipo: 'som', nome: 'arsenal:corte', tom: 1.5 },
      { t: 950, tipo: 'som', nome: 'arsenal:metal', tom: 1.8 },
      { t: 1050, tipo: 'som', nome: 'arsenal:sopro', tom: 1.6 },
      { t: 1140, tipo: 'acerto', onde: 'ombroD', forca: 0.5, efeito: 'perfura', empurra: [0, 0, 1] },
      { t: 1140, tipo: 'som', nome: 'arsenal:crava', tom: 1.5 },
      { t: 1380, tipo: 'acerto', onde: 'costelaE', forca: 0.55, efeito: 'perfura', empurra: [0.2, 0, 1] },
      { t: 1380, tipo: 'som', nome: 'arsenal:crava', tom: 1.35 },
      { t: 1600, tipo: 'rastro', ate: 2000 },
      { t: 1650, tipo: 'vento', forca: 0.6, eixo: 'z' },
      { t: 1850, tipo: 'vento', forca: 0.7, eixo: 'z' },
      { t: 1700, tipo: 'som', nome: 'arsenal:gira', tom: 1.4 },
      { t: 2200, tipo: 'brilho' },
      { t: 2380, tipo: 'impulso' },
      { t: 2380, tipo: 'rastro', ate: 2540 },
      { t: 2540, tipo: 'final', onde: 'peito', forca: 1.6, efeito: 'perfura', reacao: 'nocaute', altura: 0.6 },
      { t: 2540, tipo: 'som', nome: 'arsenal:crava', tom: 1.1 },
      { t: 3350, tipo: 'som', nome: 'arsenal:corte', tom: 1.7 },
    ],
  },
}
