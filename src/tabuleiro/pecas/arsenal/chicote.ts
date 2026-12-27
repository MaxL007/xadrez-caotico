import * as THREE from 'three'
import { Corda, linhaPendente, malhasDasPartes, soltaComDesenho } from './flexiveis'
import { anelEmX, cilindroEmX, coneEmX, esferaEm, type ArmaNova, type PecaDaArma, type Papel, prontas, umaVez } from './tipos'

// O Chicote Real da rainha: o cabo trançado com o pomo de pedra e o couro comprido, afinando até a ponta. Ela solta o
// rolo, gira o couro por cima da cabeça e estala no ombro da peça (a ponta passa do som); depois o laça no pescoço, puxa
// a peça pra si arrastando, gira com ela presa e a arremessa longe com um tranco do braço.
//
// O referencial: a pegada na origem, o cabo em +X até a raiz do couro; o couro, desenhado a cada quadro, vai da raiz até
// a ponta (a `cabeca` das poses).

const RAIZ = 0.105
const COURO = 0.56
const PONTA = RAIZ + COURO

const cabo = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: cilindroEmX(0.0085, 0.0075, -0.03, RAIZ - 0.01, 8), papel: 'vidro' },
    // a trança do cabo: anéis inclinados, alternados
    ...[-0.015, 0.008, 0.031, 0.054, 0.077].map((x, i) => ({ geo: anelEmX(0.0088, 0.0016, 0, 8).rotateZ(i % 2 ? 0.25 : -0.25).translate(x, 0, 0), papel: 'detalhe' as const })),
    { geo: anelEmX(0.0098, 0.0022, -0.03, 10), papel: 'coroa' },
    { geo: esferaEm(0.012, -0.043, 0, 0, 10, 7), papel: 'coroa' },
    { geo: esferaEm(0.0065, -0.054, 0, 0, 6, 4), papel: 'brilho' },
    { geo: anelEmX(0.0085, 0.002, RAIZ - 0.012, 10), papel: 'coroa' },
    { geo: coneEmX(0.0078, RAIZ - 0.012, RAIZ + 0.012, 8), papel: 'detalhe' },
  ]),
)

/** O rolo do couro, pendurado do cabo (na mão parada e no começo e no fim do golpe). */
const rolo = umaVez((): PecaDaArma[] =>
  prontas(
    [0, 1, 2].map((i) => ({
      geo: new THREE.TorusGeometry(0.058 - 0.006 * i, 0.0042, 5, 18).translate(RAIZ + 0.05 + 0.004 * i, 0.004 * i, 0.006 * (i - 1)),
      papel: 'detalhe' as const,
    })),
  ),
)

export const chicote: ArmaNova = {
  id: 'chicote',
  peca: 'q',
  lado: 'Right',
  pecas: umaVez(() => [...cabo(), ...rolo()]),
  naMao: { eixo: 'dedos' },
  ponta: PONTA,
  peso: 0.8,
  expositor: { giro: [0, 0, -Math.PI / 2], escala: 1.3 },
  solta: (materiais: Record<Papel, THREE.Material>) => {
    const rigida = malhasDasPartes(cabo(), materiais)
    const enrolado = malhasDasPartes(rolo(), materiais)
    rigida.add(enrolado)
    const couro = new Corda(materiais.detalhe, 18)
    // a ponta trançada (o estalo) e a volta no pescoço da presa
    const estalo = new THREE.Mesh(coneEmX(0.006, 0, 0.04, 6), materiais.palha)
    const laco = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.004, 5, 16).rotateX(Math.PI / 2), materiais.detalhe)
    const raiz = new THREE.Vector3()
    return soltaComDesenho(
      rigida,
      [couro.malha, estalo, laco],
      ({ matriz, cabeca, rumoDaCabeca, abre, presa, escala }) => {
        const solto = abre >= 0.5
        enrolado.visible = !solto
        couro.malha.visible = solto
        estalo.visible = solto
        laco.visible = solto && presa
        if (!solto || !cabeca) return
        raiz.set(RAIZ, 0, 0).applyMatrix4(matriz)
        const linha = linhaPendente(raiz, cabeca, COURO * escala, rumoDaCabeca, 16)
        couro.desenhar(linha, 0.0062 * escala, 0.0018 * escala)
        const ultimo = linha[linha.length - 1]
        const rumo = ultimo.clone().sub(linha[linha.length - 2]).normalize()
        estalo.position.copy(ultimo)
        estalo.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), rumo)
        estalo.scale.setScalar(escala)
        laco.position.copy(cabeca)
        laco.scale.setScalar(escala)
      },
      () => couro.malha.dispose(),
    )
  },
  golpe: {
    alcance: 0.55,
    entra: 200,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso', abre: 0 },
      // solta o rolo: o couro cai
      { t: 240, curva: 'suave', mao: [-0.13, 0.6, 0.12], arma: [-0.2, 1, 0.3], fio: [0, 0, 1], cabeca: [-0.17, 0.2, 0.2], abre: 1 },
      // sobe e gira por cima da cabeça
      { t: 480, curva: 'suave', mao: [-0.1, 0.86, -0.02], arma: [0, 1, -0.3], fio: [0, 0, 1], cabeca: [-0.2, 0.42, -0.42], torce: -0.3, abre: 1 },
      { t: 680, curva: 'suave', mao: [-0.06, 0.9, 0.0], arma: [0.1, 1, 0], fio: [0, 0, 1], cabeca: [0.2, 1.15, -0.25], torce: -0.2, abre: 1 },
      { t: 840, curva: 'suave', mao: [-0.08, 0.78, 0.14], arma: [0, 0.5, 1], fio: [0, 1, 0], cabeca: [-0.1, 1.2, 0.25], torce: 0.05, inclina: 0.1, abre: 1 },
      // o estalo no ombro
      { t: 950, curva: 'entrada', mao: [-0.06, 0.6, 0.24], arma: [0, 0, 1], fio: [0, 1, 0], cabeca: { alvo: 'ombroD', folga: 0.06, de: [-0.5, 0.3, -1] }, torce: 0.25, inclina: 0.2, agacha: 0.2, base: 0.1, abre: 1 },
      { t: 1100, curva: 'saida', mao: [-0.12, 0.64, 0.12], arma: [-0.3, 0.5, 1], fio: [0, 1, 0], cabeca: [-0.22, 0.5, 0.3], torce: 0.1, agacha: 0.2, base: 0.1, abre: 1 },
      // de lado, pro laço
      { t: 1280, curva: 'suave', mao: [-0.22, 0.72, 0.04], arma: [-0.6, 0.6, 0.5], fio: [0, 1, 0], cabeca: [-0.45, 0.78, 0.25], torce: -0.4, agacha: 0.25, base: 0.12, abre: 1 },
      // laça o pescoço
      { t: 1450, curva: 'entrada', mao: [-0.04, 0.62, 0.2], arma: [0.2, 0.1, 1], fio: [0, 1, 0], cabeca: { alvo: 'pescoco' }, torce: 0.3, agacha: 0.25, base: 0.12, abre: 1 },
      // puxa pra si, a peça arrastando
      { t: 1720, curva: 'saida', mao: [-0.13, 0.6, 0.0], arma: [-0.2, 0.25, 1], fio: [0, 1, 0], cabeca: [-0.04, 0.58, 0.47], inclina: -0.25, agacha: 0.35, base: 0.14, abre: 1, segura: 120, treme: 0.002 },
      // gira com ela presa
      { t: 2050, curva: 'suave', mao: [-0.16, 0.66, 0.06], arma: [-0.4, 0.3, 1], fio: [0, 1, 0], cabeca: [-0.12, 0.68, 0.5], torce: -0.35, agacha: 0.3, base: 0.12, vira: -0.6, abre: 1 },
      // e a arremessa
      { t: 2300, curva: 'saida', mao: [0.06, 0.74, 0.18], arma: [0.6, 0.6, 0.6], fio: [0, 1, 0], cabeca: [0.2, 0.82, 0.48], torce: 0.45, agacha: 0.3, base: 0.12, vira: 0.3, abre: 1 },
      { t: 2520, curva: 'suave', mao: [-0.08, 0.6, 0.16], arma: [-0.1, 0.3, 1], fio: [0, 1, 0], cabeca: [-0.1, 0.12, 0.45], torce: 0.1, abre: 1 },
      // recolhe o couro
      { t: 2760, curva: 'suave', mao: [-0.14, 0.5, 0.1], arma: [-0.2, 1, 0.3], fio: [0, 0, 1], cabeca: [-0.16, 0.3, 0.12], abre: 1 },
      { t: 2800, curva: 'linear', mao: [-0.14, 0.5, 0.1], arma: [-0.2, 1, 0.3], fio: [0, 0, 1], cabeca: [-0.16, 0.3, 0.12], abre: 0 },
      { t: 3200, curva: 'suave', mao: 'repouso', arma: 'repouso', abre: 0 },
    ],
    eventos: [
      { t: 240, tipo: 'som', nome: 'arsenal:corda', tom: 0.9 },
      { t: 480, tipo: 'som', nome: 'arsenal:sopro', tom: 1.2 },
      { t: 480, tipo: 'rastro', ate: 960, naCabeca: true },
      { t: 680, tipo: 'vento', forca: 0.7, naCabeca: true },
      { t: 860, tipo: 'impulso' },
      { t: 950, tipo: 'brilho', naCabeca: true },
      { t: 950, tipo: 'som', nome: 'arsenal:estalo' },
      { t: 950, tipo: 'acerto', onde: 'ombroD', forca: 0.6, efeito: 'estalo', empurra: [-0.3, 0, 1] },
      { t: 1300, tipo: 'som', nome: 'arsenal:sopro', tom: 1.4 },
      { t: 1450, tipo: 'prende', onde: 'pescoco', naCabeca: true, ate: 2300 },
      { t: 1450, tipo: 'acerto', onde: 'pescoco', forca: 0.5, efeito: 'estalo', empurra: [0, 0, -1] },
      { t: 1450, tipo: 'som', nome: 'arsenal:estalo', tom: 0.85 },
      { t: 1480, tipo: 'som', nome: 'arsenal:puxa' },
      { t: 2060, tipo: 'som', nome: 'arsenal:gira' },
      { t: 2060, tipo: 'vento', forca: 0.8, naCabeca: true },
      { t: 2200, tipo: 'impulso' },
      { t: 2300, tipo: 'final', onde: 'pescoco', forca: 1.5, efeito: 'estalo', reacao: 'arremesso', empurra: [1, 0.4, 0.6], altura: 0.7 },
      { t: 2300, tipo: 'som', nome: 'arsenal:estalo', tom: 0.7 },
      { t: 2780, tipo: 'som', nome: 'arsenal:corda', tom: 1.1 },
    ],
  },
}
