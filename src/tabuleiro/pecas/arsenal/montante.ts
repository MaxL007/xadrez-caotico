import * as THREE from 'three'
import { anelEmX, caixaEm, chapa, cilindroEmX, esferaEm, type ArmaNova, type PecaDaArma, prontas, umaVez } from './tipos'

// O Montante da torre: a espada de duas mãos, maior que o braço dela. Mora atravessada nas costas, o cabo por cima do
// ombro direito. No golpe, a torre a arranca por cima do ombro, firma as duas mãos no cabo e ergue a lâmina bem alto,
// apontando pra trás (a guarda do teto), carrega tremendo e desce num corte vertical que racha a peça ao meio e crava a
// ponta no chão. Fica um instante agachada, a lâmina no chão (o zanshin), e devolve a espada às costas.

/** Do meio da pegada (a mão direita, perto da guarda) até a ponta. */
const PONTA = 0.405
const LAMINA_DE = 0.045

const pecas = umaVez((): PecaDaArma[] =>
  prontas([
    // o pomo e o cabo de couro com os anéis
    { geo: new THREE.OctahedronGeometry(0.017, 0).scale(1.2, 1, 1).translate(-0.1, 0, 0), papel: 'coroa' },
    { geo: cilindroEmX(0.0095, 0.0105, -0.088, 0.03, 8), papel: 'detalhe' },
    ...[-0.08, -0.03, 0.022].map((x) => ({ geo: anelEmX(0.011, 0.0025, x, 10), papel: 'coroa' as const })),
    // a guarda em cruz, com as pontas viradas pra lâmina, e a pedra no meio
    { geo: caixaEm(0.014, 0.13, 0.016, 0.036), papel: 'coroa' },
    ...[1, -1].map((s) => ({ geo: esferaEm(0.011, 0.044, s * 0.066, 0, 8, 6), papel: 'coroa' as const })),
    { geo: esferaEm(0.009, 0.036, 0, 0.008, 8, 6), papel: 'brilho' },
    { geo: esferaEm(0.009, 0.036, 0, -0.008, 8, 6), papel: 'brilho' },
    // a lâmina larga, com o talão (a parte sem fio perto da guarda) e as duas garras dele
    { geo: chapa([[LAMINA_DE, -0.024], [0.33, -0.02], [PONTA, 0], [0.33, 0.02], [LAMINA_DE, 0.024]], 0.009), papel: 'lamina' },
    ...[1, -1].map((s) => ({ geo: caixaEm(0.012, 0.012, 0.01, 0.1, s * 0.028), papel: 'lamina' as const })),
    { geo: caixaEm(0.05, 0.05, 0.0105, 0.07), papel: 'detalhe' },
    // o sulco no meio da lâmina, nas duas faces
    { geo: caixaEm(0.22, 0.007, 0.0102, 0.2), papel: 'vidro' },
  ]),
)

export const montante: ArmaNova = {
  id: 'montante',
  peca: 'r',
  lado: 'Right',
  pecas,
  naMao: { eixo: 'dedos' },
  // atravessada nas costas: a pegada atrás do ombro direito e a ponta descendo pro quadril esquerdo, de chapa nas costas
  guardada: {
    osso: 'Spine2',
    matriz: () => {
      const x = new THREE.Vector3(0.4, -1, 0).normalize()
      const z = new THREE.Vector3(0, 0, -1)
      const y = new THREE.Vector3().crossVectors(z, x)
      return new THREE.Matrix4().makeBasis(x, y, z).setPosition(-0.1, 0.625, -0.125)
    },
  },
  segundaPegada: -0.062,
  ponta: PONTA,
  peso: 1.6,
  expositor: { giro: [0, 0, Math.PI / 2] },
  golpe: {
    alcance: 0.36,
    entra: 220,
    sai: 260,
    poses: [
      // a mão vai ao cabo, por cima do ombro
      { t: 0, mao: 'repouso', arma: 'repouso', segura: 260 },
      // arranca a espada pra cima, a ponta pra trás
      { t: 520, curva: 'saida', mao: [-0.07, 0.8, -0.02], arma: [0.12, 0.55, -0.82], fio: [0, 0.83, 0.55], torce: -0.15 },
      // a guarda do teto: as duas mãos no cabo, a lâmina alta apontando pra trás, a base larga e baixa
      { t: 820, curva: 'suave', mao: [-0.05, 0.76, 0.03], arma: [0.1, 0.72, -0.68], fio: [0, 0.69, 0.73], outra: 'cabo', agacha: 0.45, base: 0.12, torce: -0.3, inclina: -0.08, segura: 300, treme: 0.0035 },
      // a última subida antes de soltar (a antecipação)
      { t: 1240, curva: 'suave', mao: [-0.03, 0.82, 0], arma: [0.05, 0.9, -0.43], fio: [0, 0.43, 0.9], outra: 'cabo', agacha: 0.3, base: 0.12, torce: -0.36, inclina: -0.16 },
      // o corte: a lâmina passa pela cabeça da peça, acelerando
      { t: 1360, curva: 'entrada', mao: { alvo: 'cabeca', com: 0.3 }, arma: [0, 0.18, 1], fio: [0, -1, 0.18], outra: 'cabo', agacha: 0.55, base: 0.16, torce: 0.05, inclina: 0.18, avanca: 0.05 },
      // e segue até o chão, a ponta cravada na frente da peça
      { t: 1450, curva: 'saida', mao: [0, 0.34, 0.2], arma: [0, -0.62, 0.78], fio: [0, -0.78, -0.62], outra: 'cabo', agacha: 1, base: 0.18, torce: 0.1, inclina: 0.5, avanca: 0.07, segura: 420, treme: 0.002 },
      // levanta a espada
      { t: 2150, curva: 'suave', mao: [-0.07, 0.82, -0.03], arma: [0.1, 0.62, -0.78], fio: [0, 0.78, 0.62], agacha: 0.1, torce: -0.1 },
      // e a devolve às costas
      { t: 2450, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 300, tipo: 'som', nome: 'montante:saca' },
      { t: 900, tipo: 'brilho', com: 0.3 },
      { t: 1250, tipo: 'impulso' },
      { t: 1250, tipo: 'som', nome: 'montante:corta' },
      { t: 1250, tipo: 'rastro', ate: 1450 },
      { t: 1330, tipo: 'vento', forca: 0.8 },
      { t: 1365, tipo: 'final', onde: 'cabeca', forca: 1.2, efeito: 'corte', reacao: 'corte', plano: [1, 0.18, 0], altura: 0.6 },
      { t: 1450, tipo: 'chao', forca: 0.7 },
      { t: 1450, tipo: 'som', nome: 'montante:crava' },
      { t: 2380, tipo: 'som', nome: 'montante:guarda' },
    ],
  },
}
