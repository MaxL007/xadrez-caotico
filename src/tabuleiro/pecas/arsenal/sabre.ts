import { anelEmX, caixaEm, chapa, cilindroEmX, esferaEm, type ArmaNova, type PecaDaArma, prontas, tuboPor, umaVez, type V3 } from './tipos'

// O Sabre do Galope do cavaleiro: a lâmina curva, a guarda que fecha em volta dos dedos. Ele ergue o sabre pro alto, a
// ponta pra trás, como na carga; corta em diagonal no ombro, volta de baixo pra cima nas costelas, gira o sabre num
// círculo por cima da cabeça e, depois de um instante parado de lado, corta reto no peito: a peça cai cortada.
//
// O referencial: a pegada na origem, +X a lâmina, +Y o fio (o lado de fora da curva) e +Z a chata.

const PONTA = 0.33

/** O meio da lâmina a `x`: ela curva pra trás (pro lado sem fio) até a ponta. */
const curva = (x: number) => -0.32 * Math.max(0, x - 0.03) ** 2

const pecas = umaVez((): PecaDaArma[] => {
  const fio: [number, number][] = []
  const costas: [number, number][] = []
  for (let i = 0; i <= 10; i++) {
    const x = 0.03 + ((PONTA - 0.03) * i) / 10
    const largura = 0.012 * (1 - 0.45 * (i / 10))
    fio.push([x, curva(x) + largura])
    costas.push([x, curva(x) - 0.006])
  }
  const ponta: [number, number] = [PONTA + 0.008, curva(PONTA) - 0.004]
  const guarda: V3[] = [
    [0.03, 0.013, 0],
    [0.024, 0.045, 0],
    [-0.02, 0.055, 0],
    [-0.065, 0.034, 0],
    [-0.072, 0.012, 0],
  ]
  return prontas([
    { geo: chapa([...fio, ponta, ...costas.reverse()], 0.006), papel: 'lamina' },
    // o sulco perto das costas
    { geo: caixaEm(0.16, 0.003, 0.0065, 0.13, -0.002), papel: 'vidro' },
    // a guarda: a cruz curta, a volta em cima dos dedos e o pomo
    { geo: caixaEm(0.012, 0.05, 0.014, 0.03, 0.005), papel: 'coroa' },
    { geo: tuboPor(guarda, 0.0042, 6), papel: 'coroa' },
    { geo: cilindroEmX(0.0085, 0.0095, -0.065, 0.024, 8), papel: 'detalhe' },
    ...[-0.045, -0.015, 0.012].map((x) => ({ geo: anelEmX(0.0096, 0.0018, x, 8), papel: 'coroa' as const })),
    { geo: esferaEm(0.012, -0.072, 0.004, 0, 8, 6).scale(1, 1, 0.8), papel: 'coroa' },
    { geo: esferaEm(0.005, 0.032, 0.03, 0.006, 6, 4), papel: 'brilho' },
  ])
})

export const sabre: ArmaNova = {
  id: 'sabre',
  peca: 'n',
  lado: 'Right',
  pecas,
  naMao: { eixo: 'dedos' },
  ponta: PONTA,
  peso: 1,
  expositor: { giro: [0, 0, Math.PI / 2] },
  golpe: {
    alcance: 0.5,
    entra: 200,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // a carga: o sabre no alto, a ponta pra trás
      { t: 320, curva: 'saida', mao: [-0.1, 0.94, 0.02], arma: [0, 0.8, -0.6], fio: [0, 0.6, 0.8], torce: -0.25, inclina: -0.1, segura: 260, treme: 0.003 },
      // a diagonal no ombro
      { t: 840, curva: 'entrada', mao: { alvo: 'ombroD', com: 0.26 }, arma: [0.45, -0.25, 0.86], fio: [0.6, -0.8, 0], torce: 0.2, inclina: 0.35 },
      { t: 980, curva: 'saida', mao: [0.08, 0.66, 0.2], arma: [0.8, -0.45, 0.4], fio: [0.3, -0.9, -0.3], torce: 0.35, inclina: 0.3 },
      // de baixo pra cima nas costelas do outro lado
      { t: 1210, curva: 'entrada', mao: { alvo: 'costelaE', com: 0.25 }, arma: [-0.5, 0.3, 0.8], fio: [-0.7, 0.7, 0], torce: -0.1, inclina: 0.3 },
      { t: 1360, curva: 'saida', mao: [-0.14, 0.86, 0.12], arma: [-0.5, 0.8, -0.3], fio: [-0.6, -0.2, -0.75], torce: -0.3, inclina: 0.05 },
      // o círculo por cima da cabeça
      { t: 1480, curva: 'linear', mao: [-0.07, 0.96, 0.04], arma: [0, 0.18, -1], fio: [1, 0, 0] },
      { t: 1580, curva: 'linear', mao: [-0.07, 0.96, 0.04], arma: [1, 0.18, 0], fio: [0, 0, 1] },
      { t: 1680, curva: 'linear', mao: [-0.07, 0.96, 0.04], arma: [0, 0.18, 1], fio: [-1, 0, 0] },
      { t: 1780, curva: 'linear', mao: [-0.08, 0.95, 0.04], arma: [-1, 0.18, 0], fio: [0, 0, -1] },
      // de lado, parado, a lâmina pra trás
      { t: 1960, curva: 'suave', mao: [-0.16, 0.8, 0.0], arma: [-0.7, 0.1, -0.7], fio: [0.7, 0, -0.7], torce: -0.45, inclina: 0.1, segura: 230, treme: 0.003 },
      // e corta reto no peito
      { t: 2400, curva: 'entrada', mao: { alvo: 'peito', com: 0.27 }, arma: [0.3, 0, 1], fio: [1, 0, -0.3], torce: 0.25, inclina: 0.3 },
      { t: 2560, curva: 'saida', mao: [0.12, 0.7, 0.16], arma: [0.9, 0, 0.4], fio: [0.4, 0, -0.9], torce: 0.45, inclina: 0.2, segura: 320 },
      { t: 3300, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 330, tipo: 'som', nome: 'arsenal:saca', tom: 1.1 },
      { t: 440, tipo: 'brilho', com: 0.3 },
      { t: 720, tipo: 'rastro', ate: 980 },
      { t: 760, tipo: 'som', nome: 'arsenal:corte' },
      { t: 840, tipo: 'acerto', onde: 'ombroD', forca: 0.8, efeito: 'corte', empurra: [1, 0, 0.4] },
      { t: 1100, tipo: 'rastro', ate: 1360 },
      { t: 1140, tipo: 'som', nome: 'arsenal:corte', tom: 1.1 },
      { t: 1210, tipo: 'acerto', onde: 'costelaE', forca: 0.7, efeito: 'corte', empurra: [-1, 0, 0.3] },
      { t: 1480, tipo: 'rastro', ate: 1800 },
      { t: 1500, tipo: 'som', nome: 'arsenal:gira', tom: 1.2 },
      { t: 1650, tipo: 'vento', forca: 0.6 },
      { t: 2050, tipo: 'brilho', com: 0.3 },
      { t: 2300, tipo: 'impulso' },
      { t: 2300, tipo: 'rastro', ate: 2560 },
      { t: 2320, tipo: 'som', nome: 'arsenal:corte', tom: 0.9 },
      { t: 2380, tipo: 'vento', forca: 0.9 },
      { t: 2400, tipo: 'final', onde: 'peito', forca: 1.1, efeito: 'corte', reacao: 'corte', plano: [0.15, 1, 0.1], altura: 0.5 },
      { t: 3200, tipo: 'som', nome: 'arsenal:guarda' },
    ],
  },
}
