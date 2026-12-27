import { anelEmX, cilindroEmX, coneEmX, esferaEm, type ArmaNova, type PecaDaArma, prontas, tuboPor, umaVez } from './tipos'

// O Báculo do Pastor do bispo: o cajado comprido com a volta em espiral no alto. Ele gira o báculo na frente do corpo
// como uma hélice, duas vezes; prende a peça pelo pescoço com a volta e a puxa pra si, com as duas mãos; solta, vira o
// báculo e enfia o pé dele no peito, que a joga longe.
//
// O referencial: a pegada na origem, +X o alto (a volta), +Y o lado pra onde a volta curva.

const ALTO = 0.32
const PE = -0.3
const VOLTA = 0.42

const pecas = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: cilindroEmX(0.0085, 0.0095, PE, ALTO, 8), papel: 'detalhe' },
    ...[PE + 0.02, -0.05, 0.05, ALTO - 0.02].map((x) => ({ geo: anelEmX(0.0102, 0.0024, x, 10), papel: 'coroa' as const })),
    // o nó com a pedra e a volta em espiral, dourada, com a folha na ponta
    { geo: esferaEm(0.02, ALTO + 0.005, 0, 0, 10, 8).scale(1.2, 1, 1), papel: 'coroa' },
    { geo: esferaEm(0.0075, ALTO + 0.005, 0, 0.018, 6, 4), papel: 'brilho' },
    {
      geo: tuboPor(
        [
          [ALTO + 0.02, 0, 0],
          [ALTO + 0.07, 0.002, 0],
          [ALTO + 0.115, 0.025, 0],
          [ALTO + 0.135, 0.065, 0],
          [ALTO + 0.12, 0.1, 0],
          [ALTO + 0.085, 0.112, 0],
          [ALTO + 0.06, 0.095, 0],
          [ALTO + 0.058, 0.07, 0],
        ],
        [0.01, 0.0095, 0.009, 0.008, 0.007, 0.006, 0.005, 0.004],
        7,
      ),
      papel: 'coroa',
    },
    { geo: esferaEm(0.008, ALTO + 0.062, 0.066, 0, 6, 4), papel: 'brilho' },
    // o pé de ferro, pontudo
    { geo: coneEmX(0.0105, PE, PE - 0.045, 8), papel: 'armadura' },
  ]),
)

export const baculo: ArmaNova = {
  id: 'baculo',
  peca: 'b',
  lado: 'Left',
  pecas,
  // parado, como o cajado: em pé ao lado do braço, a volta no alto
  naMao: { eixo: 'ombro' },
  segundaPegada: -0.16,
  ponta: VOLTA,
  peso: 1,
  expositor: { giro: [0, 0, Math.PI / 2] },
  golpe: {
    alcance: 0.4,
    entra: 220,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // a hélice na frente do corpo, duas voltas
      { t: 330, curva: 'suave', mao: [0.04, 0.56, 0.2], arma: [0, 1, 0], fio: [-1, 0, 0], torce: 0.15 },
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = ((i + 1) * Math.PI) / 2
        return { t: 450 + 115 * i, curva: 'linear' as const, mao: [0.04, 0.56, 0.2] as [number, number, number], arma: [-Math.sin(a), Math.cos(a), 0] as [number, number, number], fio: [-Math.cos(a), -Math.sin(a), 0] as [number, number, number], torce: 0.15 }
      }),
      // a volta no pescoço
      { t: 1500, curva: 'entrada', mao: { alvo: 'pescoco', com: VOLTA, folga: -0.03 }, arma: [0, 0.3, 1], fio: [0, -1, 0.3], torce: 0.1, agacha: 0.2 },
      // puxa com as duas mãos
      { t: 1860, curva: 'saida', mao: [0.1, 0.5, 0.02], arma: [0, 0.12, 1], fio: [0, -1, 0.12], outra: 'cabo', inclina: -0.25, agacha: 0.3, base: 0.1 },
      // solta, vira o báculo: o pé pra frente
      { t: 2080, curva: 'suave', mao: [0.1, 0.64, 0.0], arma: [0, 0.6, -0.8], fio: [0, 0.8, 0.6], outra: 'cabo', agacha: 0.35, base: 0.14, torce: 0.2 },
      { t: 2300, curva: 'suave', mao: [0.11, 0.62, -0.02], arma: [0, 0.5, -0.86], fio: [0, 0.86, 0.5], outra: 'cabo', agacha: 0.5, base: 0.16, torce: 0.25, segura: 220, treme: 0.003 },
      // e enfia o pé no peito
      { t: 2650, curva: 'entrada', mao: { alvo: 'peito', com: PE - 0.04, folga: -0.03 }, arma: [0, 0.22, -1], fio: [0, 1, 0.22], outra: 'cabo', avanca: 0.08, agacha: 0.5, base: 0.22, torce: 0.05 },
      { t: 2800, curva: 'saida', mao: { alvo: 'peito', com: PE - 0.04, folga: 0.02 }, arma: [0, 0.22, -1], fio: [0, 1, 0.22], outra: 'cabo', avanca: 0.08, agacha: 0.5, base: 0.22, segura: 300 },
      { t: 3500, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      ...[460, 690, 920, 1150].map((t, i) => ({ t, tipo: 'som' as const, nome: 'arsenal:gira', tom: 0.95 + 0.05 * i })),
      { t: 600, tipo: 'vento', forca: 0.6 },
      { t: 1060, tipo: 'vento', forca: 0.8 },
      { t: 450, tipo: 'rastro', ate: 1380 },
      { t: 1500, tipo: 'prende', onde: 'pescoco', com: VOLTA - 0.01, ate: 1900 },
      { t: 1500, tipo: 'acerto', onde: 'pescoco', forca: 0.6, efeito: 'estalo', empurra: [0, 0, -1] },
      { t: 1500, tipo: 'som', nome: 'arsenal:metal', tom: 1.2 },
      { t: 1640, tipo: 'som', nome: 'arsenal:sopro', tom: 0.8 },
      { t: 2350, tipo: 'brilho', com: PE - 0.04 },
      { t: 2550, tipo: 'impulso' },
      { t: 2650, tipo: 'final', onde: 'peito', forca: 1.4, efeito: 'pancada', reacao: 'nocaute', altura: 0.52 },
      { t: 2650, tipo: 'som', nome: 'arsenal:pancada', tom: 1.1 },
    ],
  },
}
