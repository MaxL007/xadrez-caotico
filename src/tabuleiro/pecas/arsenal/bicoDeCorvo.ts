import { anelEmX, caixaEm, cilindroEmX, coneEmX, esferaEm, type ArmaNova, type PecaDaArma, prontas, tuboPor, umaVez } from './tipos'

// O Bico de Corvo do cavaleiro: o martelo de guerra com o bico curvo de um lado e a cabeça de martelo do outro. Ele
// ergue a arma, desce o martelo no elmo da peça; gira a arma na mão (o bico pra frente), segura no alto, brilhando, e
// crava o bico no ombro: puxa a peça pra junto do cavalo e a arremessa pra trás, de lado.
//
// O referencial: a pegada na origem, +X o cabo até a cabeça, +Y o bico e -Y a face do martelo.

const CABECA = 0.27

const pecas = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: cilindroEmX(0.009, 0.01, -0.085, CABECA + 0.02, 8), papel: 'detalhe' },
    ...[-0.075, -0.035, 0.2].map((x) => ({ geo: anelEmX(0.0105, 0.0022, x, 10), papel: 'coroa' as const })),
    { geo: esferaEm(0.012, -0.09, 0, 0, 8, 6), papel: 'coroa' },
    // as chapas que prendem a cabeça
    ...[1, -1].map((s) => ({ geo: caixaEm(0.08, 0.012, 0.004, CABECA - 0.04, 0, s * 0.011), papel: 'coroa' as const })),
    // a cabeça: o miolo, o martelo (a face quadrada em -Y) e o bico curvo (+Y)
    { geo: caixaEm(0.03, 0.03, 0.026, CABECA), papel: 'armadura' },
    { geo: caixaEm(0.034, 0.03, 0.03, CABECA, -0.03), papel: 'armadura' },
    { geo: caixaEm(0.038, 0.006, 0.034, CABECA, -0.047), papel: 'lamina' },
    {
      geo: tuboPor(
        [
          [CABECA, 0.012, 0],
          [CABECA, 0.05, 0],
          [CABECA - 0.012, 0.09, 0],
          [CABECA - 0.035, 0.125, 0],
        ],
        [0.012, 0.009, 0.005, 0.0012],
        6,
      ),
      papel: 'lamina',
    },
    // a ponta de cima e a pedra
    { geo: coneEmX(0.008, CABECA + 0.015, CABECA + 0.06, 6), papel: 'lamina' },
    { geo: esferaEm(0.006, CABECA, 0, 0.014, 6, 4), papel: 'brilho' },
  ]),
)

export const bicoDeCorvo: ArmaNova = {
  id: 'bicoDeCorvo',
  peca: 'n',
  lado: 'Right',
  pecas,
  naMao: { eixo: 'dedos' },
  ponta: CABECA,
  peso: 1.2,
  expositor: { giro: [0, 0, Math.PI / 2] },
  golpe: {
    alcance: 0.48,
    entra: 200,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // erguida pra trás, o martelo na frente
      { t: 320, curva: 'saida', mao: [-0.1, 0.95, -0.02], arma: [0, 0.5, -0.87], fio: [0, -0.87, -0.5], torce: -0.2, inclina: -0.1 },
      // o martelo desce no elmo
      { t: 650, curva: 'entrada', mao: { alvo: 'cabeca', com: CABECA, folga: 0.03 }, arma: [0, 0.1, 1], fio: [0, 1, -0.1], torce: 0.1, inclina: 0.3 },
      // volta pra cima girando na mão: agora o bico na frente
      { t: 840, curva: 'saida', mao: [-0.08, 0.86, 0.08], arma: [0, 0.7, -0.5], fio: [0, 0.6, 0.8], torce: -0.15, inclina: 0.05 },
      { t: 1020, curva: 'suave', mao: [-0.09, 0.94, 0.0], arma: [0, 0.55, -0.84], fio: [0, 0.84, 0.55], torce: -0.25, inclina: -0.1, segura: 220, treme: 0.003 },
      // crava o bico no ombro
      { t: 1380, curva: 'entrada', mao: { alvo: 'ombroD', com: CABECA, folga: -0.02 }, arma: [0.1, -0.2, 1], fio: [0, -1, -0.2], torce: 0.1, inclina: 0.35 },
      // puxa pro lado do cavalo, fora do caminho dele
      { t: 1720, curva: 'saida', mao: [-0.3, 0.72, 0.18], arma: [-0.7, -0.28, 0.66], fio: [0, -1, -0.3], torce: -0.45, inclina: -0.05 },
      // e a arremessa pro lado, com o braço indo pra trás
      { t: 1900, curva: 'saida', mao: [-0.24, 0.86, -0.04], arma: [-0.9, 0.35, -0.15], fio: [0.3, 0.3, -0.9], torce: -0.6, inclina: -0.15, segura: 300 },
      { t: 2800, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 330, tipo: 'som', nome: 'arsenal:sopro', tom: 0.9 },
      { t: 560, tipo: 'rastro', ate: 700 },
      { t: 650, tipo: 'acerto', onde: 'cabeca', forca: 0.8, efeito: 'estalo', empurra: [0, -0.3, 1] },
      { t: 650, tipo: 'som', nome: 'arsenal:metal', tom: 0.8 },
      { t: 760, tipo: 'som', nome: 'arsenal:gira', tom: 1.2 },
      { t: 1080, tipo: 'brilho', com: CABECA },
      { t: 1280, tipo: 'impulso' },
      { t: 1280, tipo: 'rastro', ate: 1400 },
      { t: 1380, tipo: 'acerto', onde: 'ombroD', forca: 0.7, efeito: 'perfura', empurra: [0, -0.3, 1] },
      { t: 1380, tipo: 'prende', onde: 'ombroD', com: CABECA, ate: 1720 },
      { t: 1380, tipo: 'som', nome: 'arsenal:crava' },
      { t: 1560, tipo: 'som', nome: 'arsenal:puxa' },
      { t: 1720, tipo: 'som', nome: 'arsenal:sopro', tom: 0.8 },
      { t: 1720, tipo: 'final', onde: 'ombroD', forca: 1.2, efeito: 'perfura', reacao: 'arremesso', empurra: [-1, 0.3, 0.1], altura: 0.55 },
    ],
  },
}
