import { anelEmX, caixaEm, chapa, cilindroEmX, coneEmX, esferaEm, type ArmaNova, type PecaDaArma, prontas, umaVez, type V3 } from './tipos'

// A Alabarda do Rei: a haste comprida com o machado em meia-lua, o gancho atrás e a lança em cima. Ele baixa a guarda,
// arma de lado e gira o corpo inteiro com a alabarda deitada rente ao chão, que varre os joelhos da peça; firma, ergue
// a alabarda por cima da cabeça com as duas mãos, tremendo, e desce o machado de cima: a peça cai partida, e a lâmina
// segue até o chão.
//
// O referencial: a pegada na origem, +X a lança, +Y o fio do machado (o gancho fica em -Y) e +Z a chata.

const PE = -0.32
const MACHADO = 0.31
const PONTA = 0.485

const pecas = umaVez((): PecaDaArma[] =>
  prontas([
    // a haste, as faixas das duas pegadas e os anéis
    { geo: cilindroEmX(0.0078, 0.0072, PE, 0.27, 8), papel: 'detalhe' },
    { geo: cilindroEmX(0.0088, 0.0088, -0.045, 0.045, 8), papel: 'vidro' },
    { geo: cilindroEmX(0.0088, 0.0088, -0.265, -0.175, 8), papel: 'vidro' },
    ...[-0.27, -0.17, -0.05, 0.05, 0.2].map((x) => ({ geo: anelEmX(0.0094, 0.0022, x, 10), papel: 'coroa' as const })),
    // o alvado e as talas que descem pela haste
    { geo: cilindroEmX(0.0098, 0.009, 0.255, 0.37, 8), papel: 'armadura' },
    { geo: caixaEm(0.09, 0.006, 0.0025, 0.225, 0, 0.0085), papel: 'armadura' },
    { geo: caixaEm(0.09, 0.006, 0.0025, 0.225, 0, -0.0085), papel: 'armadura' },
    // o machado em meia-lua, com o furo e os rebites
    {
      geo: chapa(
        [
          [0.27, 0.007],
          [0.262, 0.035],
          [0.236, 0.07],
          [0.232, 0.094],
          [0.262, 0.098],
          [0.3, 0.102],
          [0.34, 0.1],
          [0.375, 0.094],
          [0.392, 0.076],
          [0.37, 0.05],
          [0.365, 0.007],
        ],
        0.005,
        0.0021,
      ),
      papel: 'lamina',
    },
    { geo: chapa([[0.3, 0.03], [0.33, 0.03], [0.335, 0.055], [0.315, 0.068], [0.295, 0.055]], 0.0056, 0), papel: 'vidro' },
    { geo: esferaEm(0.0042, 0.285, 0.018, 0, 6, 4).scale(1, 1, 1.6), papel: 'coroa' },
    { geo: esferaEm(0.0042, 0.35, 0.018, 0, 6, 4).scale(1, 1, 1.6), papel: 'coroa' },
    // o gancho de trás, curvado pra baixo
    {
      geo: chapa(
        [
          [0.29, -0.006],
          [0.297, -0.03],
          [0.29, -0.058],
          [0.274, -0.078],
          [0.3, -0.064],
          [0.318, -0.034],
          [0.335, -0.006],
        ],
        0.0048,
        0.002,
      ),
      papel: 'armadura',
    },
    // a lança em folha e a bola com a pedra
    { geo: esferaEm(0.011, 0.375, 0, 0, 8, 6), papel: 'coroa' },
    { geo: esferaEm(0.005, 0.375, 0, 0.009, 6, 4), papel: 'brilho' },
    {
      geo: chapa(
        [
          [0.382, -0.004],
          [0.41, -0.014],
          [0.445, -0.01],
          [PONTA, 0],
          [0.445, 0.01],
          [0.41, 0.014],
          [0.382, 0.004],
        ],
        0.005,
        0.0022,
      ),
      papel: 'lamina',
    },
    // o pé
    { geo: coneEmX(0.0088, PE, PE - 0.035, 8), papel: 'coroa' },
  ]),
)

/** Deitada rente ao chão pra frente e pra direita, nas duas mãos, enquanto o corpo gira. */
const VARRE = { mao: [-0.17, 0.46, 0.12] as V3, arma: [-0.65, -0.32, 0.7] as V3, fio: [-0.7, 0, -0.65] as V3, outra: 'cabo' as const, agacha: 0.6, base: 0.12, inclina: 0.2 }

export const alabarda: ArmaNova = {
  id: 'alabarda',
  peca: 'k',
  lado: 'Right',
  pecas,
  // parada em pé ao lado do braço, a lança no alto
  naMao: { eixo: 'ombro' },
  segundaPegada: -0.22,
  ponta: PONTA,
  peso: 1.3,
  expositor: { giro: [0, 0, Math.PI / 2] },
  golpe: {
    alcance: 0.55,
    entra: 220,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // a guarda baixa, nas duas mãos
      { t: 320, curva: 'suave', mao: [-0.12, 0.5, 0.1], arma: [-0.15, 0.15, 1], fio: [0, 1, 0], outra: 'cabo', agacha: 0.35, base: 0.14 },
      // arma de lado, o corpo torcido pra trás
      { t: 650, curva: 'suave', mao: [-0.2, 0.52, -0.04], arma: [-0.8, -0.15, -0.5], fio: [0.5, 0, -0.8], outra: 'cabo', torce: -0.5, agacha: 0.5, base: 0.12, vira: -0.5, segura: 100, treme: 0.002 },
      // o giro inteiro, rente ao chão, até varrer os joelhos
      { t: 950, curva: 'entrada', ...VARRE, vira: 2.0 },
      { t: 1230, curva: 'linear', ...VARRE, vira: 5.0 },
      { t: 1400, curva: 'saida', mao: { alvo: 'joelhos', folga: -0.03 }, arma: [-0.65, -0.3, 0.7], fio: [-0.7, 0, -0.65], outra: 'cabo', agacha: 0.6, base: 0.14, inclina: 0.25, avanca: 0.1, vira: Math.PI * 2 + 0.79 },
      // firma
      { t: 1650, curva: 'suave', mao: [-0.12, 0.54, 0.12], arma: [-0.2, 0.3, 1], fio: [0, 1, 0], outra: 'cabo', agacha: 0.35, base: 0.14, vira: Math.PI * 2 + 0.3 },
      // por cima da cabeça, tremendo
      { t: 1950, curva: 'suave', mao: [-0.06, 0.78, -0.02], arma: [0, 0.6, -0.8], fio: [0, 0.8, 0.6], outra: 'cabo', inclina: -0.15, agacha: 0.3, base: 0.16, vira: Math.PI * 2, segura: 200, treme: 0.003 },
      // e desce o machado na cabeça
      { t: 2300, curva: 'entrada', mao: { alvo: 'cabeca', com: MACHADO, folga: -0.02 }, arma: [0, 0.3, 1], fio: [0, -1, 0.3], outra: 'cabo', inclina: 0.25, agacha: 0.45, base: 0.2, avanca: 0.08, vira: Math.PI * 2 },
      // segue até o chão
      { t: 2440, curva: 'saida', mao: [-0.06, 0.4, 0.2], arma: [0, -0.7, 0.7], fio: [0, -0.7, -0.7], outra: 'cabo', inclina: 0.35, agacha: 0.6, base: 0.2, avanca: 0.08, vira: Math.PI * 2, segura: 260 },
      { t: 2950, curva: 'suave', mao: 'repouso', arma: 'repouso', vira: Math.PI * 2 },
    ],
    eventos: [
      { t: 320, tipo: 'som', nome: 'arsenal:saca', tom: 0.85 },
      { t: 700, tipo: 'brilho', com: MACHADO },
      { t: 820, tipo: 'impulso' },
      { t: 820, tipo: 'rastro', ate: 1420, com: MACHADO },
      ...[850, 1050, 1250].map((t, i) => ({ t, tipo: 'som' as const, nome: 'arsenal:gira', tom: 0.85 + 0.08 * i })),
      { t: 950, tipo: 'vento', forca: 0.9, eixo: 'y' as const },
      { t: 1230, tipo: 'vento', forca: 1, eixo: 'y' as const },
      { t: 1400, tipo: 'acerto', onde: 'joelhos', forca: 0.8, efeito: 'corte', empurra: [-1, 0, 0.4] },
      { t: 1400, tipo: 'som', nome: 'arsenal:corte', tom: 0.9 },
      { t: 1980, tipo: 'brilho', com: MACHADO },
      { t: 1980, tipo: 'som', nome: 'arsenal:carga', tom: 0.9 },
      { t: 2180, tipo: 'impulso' },
      { t: 2180, tipo: 'rastro', ate: 2400, com: MACHADO },
      { t: 2300, tipo: 'final', onde: 'cabeca', forca: 1.5, efeito: 'corte', reacao: 'corte', plano: [1, 0.35, 0] },
      { t: 2300, tipo: 'som', nome: 'arsenal:corte', tom: 0.7 },
      { t: 2440, tipo: 'chao', forca: 0.7 },
      { t: 2440, tipo: 'som', nome: 'arsenal:chao' },
    ],
  },
}
