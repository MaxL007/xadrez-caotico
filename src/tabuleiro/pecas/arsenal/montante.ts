import * as THREE from 'three'
import { anelEmX, caixaEm, chapa, cilindroEmX, esferaEm, type ArmaNova, type PecaDaArma, prontas, tuboPor, umaVez, type V3 } from './tipos'

// A Espada Antiga da torre (o id continua `montante`; pedido do usuário, 2/1/2027, com a imagem de uma espada grande
// nas costas, que deu só a forma: as cores são os papéis): a lâmina larga e reta como uma laje, gasta, com os dentes no
// fio, os riscos e a ponta cortada em cinzel; a placa rebitada na base, a guarda grossa com as duas argolas, o cabo
// comprido trançado de couro e o pomo pesado, facetado. Mora atravessada nas costas, o cabo por cima do ombro direito,
// presa por duas tiras com fivela no talabarte (equipamentos.ts).
//
// O saque segue o roteiro do usuário: as fivelas abrem, o suporte empurra a espada pra cima ao longo dela (a ponta sai
// da tira de baixo), a mão chega ao cabo, a espada passa das costas pra mão sem salto (`troca`) e sai num arco por cima
// do ombro, a lâmina longe da cabeça (`folga`). Daí a guarda do teto, a carga tremendo e o corte vertical que racha a
// peça e crava a ponta no chão; o zanshin, e a volta: a espada desce pelo suporte e as fivelas fecham.

/** O tamanho da espada (pedido do usuário, 2/1/2027: maior): as medidas abaixo são as de antes, e a forma inteira, as
 * tiras, a pegada e as cápsulas da capa crescem juntas. */
const E = 1.2
/** Do meio da pegada (a mão direita, perto da guarda) até a ponta (no tamanho de antes). */
const PONTA = 0.42
/** A meia largura e a grossura da lâmina. */
const MEIA = 0.036
const GROSSA = 0.013
const GUARDA_DE = 0.03
const GUARDA_ATE = 0.052
const PLACA_ATE = 0.112
const CABO_DE = -0.092

/** O contorno da lâmina: os dentes no fio (a espada que já lutou muito) e a ponta cortada em cinzel. */
const CONTORNO: [number, number][] = [
  [0.1, -MEIA],
  [0.252, -MEIA],
  [0.256, -MEIA + 0.0045],
  [0.261, -MEIA],
  [PONTA - 0.066, -MEIA],
  [PONTA, MEIA - 0.012],
  [PONTA - 0.007, MEIA],
  [0.322, MEIA],
  [0.317, MEIA - 0.005],
  [0.311, MEIA],
  [0.2, MEIA],
  [0.196, MEIA - 0.0035],
  [0.191, MEIA],
  [0.1, MEIA],
]

/** Os riscos de cada face: o meio (x, y), o comprimento e o ângulo no plano da lâmina. */
const RISCOS: [number, number, number, number][] = [
  [0.16, 0.018, 0.04, 0.5],
  [0.235, -0.02, 0.05, -0.35],
  [0.28, 0.016, 0.03, 0.9],
  [0.345, -0.012, 0.045, 0.25],
  [0.19, -0.019, 0.025, -0.8],
]

/** O couro do cabo, trançado: uma hélice pra cada lado. */
function trancaDoCabo(sentido: 1 | -1): THREE.BufferGeometry {
  const pontos: V3[] = []
  const passos = 20
  for (let i = 0; i <= passos; i++) {
    const u = i / passos
    const a = sentido * u * 4 * Math.PI * 2
    pontos.push([CABO_DE + 0.006 + u * (GUARDA_DE - CABO_DE - 0.012), Math.cos(a) * 0.0108, Math.sin(a) * 0.0108])
  }
  return tuboPor(pontos, 0.0021, 4)
}

/** O pomo: um bloco de oito faces que abre do cabo e fecha em ponta baixa, com a normal de cada face (facetado). */
function pomo(): THREE.BufferGeometry {
  const perfil: [number, number][] = [
    [0.0098, CABO_DE],
    [0.021, CABO_DE - 0.007],
    [0.023, CABO_DE - 0.026],
    [0.014, CABO_DE - 0.035],
    [0, CABO_DE - 0.038],
  ]
  const geo = new THREE.LatheGeometry(
    perfil.map(([r, x]) => new THREE.Vector2(r, x)),
    8,
  ).rotateZ(-Math.PI / 2)
  const facetado = geo.toNonIndexed()
  facetado.computeVertexNormals()
  return facetado
}

/** As partes no tamanho da espada. */
const emEscala = (pecas: PecaDaArma[]): PecaDaArma[] => prontas(pecas.map((p) => ({ ...p, geo: p.geo.scale(E, E, E) })))

const pecas = umaVez((): PecaDaArma[] =>
  emEscala([
    // o pomo, com o anel dourado onde ele é mais largo
    { geo: pomo(), papel: 'armadura' },
    { geo: anelEmX(0.0225, 0.0024, CABO_DE - 0.016, 8), papel: 'coroa' },
    // o cabo comprido (as duas mãos), o couro trançado e as virolas
    { geo: cilindroEmX(0.0102, 0.0108, CABO_DE, GUARDA_DE, 8), papel: 'detalhe' },
    { geo: trancaDoCabo(1), papel: 'palha' },
    { geo: trancaDoCabo(-1), papel: 'palha' },
    ...[CABO_DE + 0.003, GUARDA_DE - 0.003].map((x) => ({ geo: anelEmX(0.0112, 0.0022, x, 10), papel: 'coroa' as const })),
    // a guarda: um bloco grosso de cantos quebrados, as tachas nas pontas e as duas argolas penduradas
    {
      geo: chapa(
        [
          [GUARDA_DE, -0.072],
          [GUARDA_DE + 0.004, -0.08],
          [GUARDA_ATE - 0.004, -0.08],
          [GUARDA_ATE, -0.074],
          [GUARDA_ATE, 0.074],
          [GUARDA_ATE - 0.004, 0.08],
          [GUARDA_DE + 0.004, 0.08],
          [GUARDA_DE, 0.072],
        ],
        0.03,
        0.004,
      ),
      papel: 'armadura',
    },
    ...[1, -1].flatMap((y) => [1, -1].map((z) => ({ geo: esferaEm(0.0042, (GUARDA_DE + GUARDA_ATE) / 2, y * 0.066, z * 0.0152, 6, 4), papel: 'coroa' as const }))),
    ...[1, -1].map((y) => ({ geo: new THREE.TorusGeometry(0.012, 0.0027, 5, 14).rotateX(Math.PI / 2).translate(GUARDA_ATE + 0.008, y * 0.066, 0), papel: 'coroa' as const })),
    // a placa rebitada na base da lâmina, logo abaixo da guarda
    {
      geo: chapa(
        [
          [GUARDA_ATE, -0.043],
          [PLACA_ATE - 0.008, -0.043],
          [PLACA_ATE, -0.035],
          [PLACA_ATE, 0.035],
          [PLACA_ATE - 0.008, 0.043],
          [GUARDA_ATE, 0.043],
        ],
        0.021,
        0.003,
      ),
      papel: 'armadura',
    },
    ...[0.066, 0.098].flatMap((x) => [1, -1].flatMap((y) => [1, -1].map((z) => ({ geo: esferaEm(0.0042, x, y * 0.028, z * 0.0105, 6, 4), papel: 'coroa' as const })))),
    // a lâmina larga, reta, com o sulco do meio e os riscos nas duas faces
    { geo: chapa(CONTORNO, GROSSA, 0.004), papel: 'lamina' },
    { geo: caixaEm(0.17, 0.0055, GROSSA + 0.0004, 0.21), papel: 'vidro' },
    ...[1, -1].flatMap((z) =>
      RISCOS.map(([x, y, comprido, angulo]) => ({
        geo: new THREE.BoxGeometry(comprido, 0.0016, 0.0006).rotateZ(z * angulo).translate(x, z * y, z * (GROSSA / 2 + 0.0002)),
        papel: 'vidro' as const,
      })),
    ),
  ]),
)

// --- as tiras das costas ------------------------------------------------------------------------------------------

/** Onde as duas tiras abraçam a lâmina (no X dela, parada nas costas): logo abaixo da placa e perto da ponta, que sai da
 * de baixo quando a espada sobe pelo suporte. */
const TIRAS = [0.135, 0.35]
const LARGURA_DA_TIRA = 0.017
const COURO = 0.003
/** As paredes de cada tira: dos lados da lâmina, na frente dela (+Z, pra fora das costas) e atrás, por cima do talabarte. */
const Y_DA_TIRA = MEIA + 0.004 + COURO / 2
const Z_FRENTE = GROSSA / 2 + 0.0015 + COURO / 2
const Z_FUNDO = -(GROSSA / 2 + 0.011 + COURO / 2)
/** A fivela na aba da frente. */
const Y_DA_FIVELA = -0.012
/** Com capa, as abas abrem deitadas nas costas, girando em volta da normal delas, pra fora da lâmina: a de cima pro lado
 * da ponta e a de baixo pro lado do cabo, as duas entre as tiras (abrindo pra fora das costas, furavam o pano). */
const ABRE_DEITADA = 1.9
const GIRO_DEITADA = [ABRE_DEITADA, -ABRE_DEITADA]
/** Onde a ponta da aba aberta deitada fica, a partir da dobradiça. */
const pontaDaAbaDeitada = (giro: number): [number, number] => [2 * Y_DA_TIRA * Math.sin(giro), -2 * Y_DA_TIRA * Math.cos(giro)]

const tirasFixas = umaVez((): PecaDaArma[] =>
  emEscala(
    TIRAS.flatMap((x) => [
      { geo: caixaEm(LARGURA_DA_TIRA, 2 * Y_DA_TIRA + COURO, COURO, x, 0, Z_FUNDO), papel: 'palha' as const },
      ...[1, -1].map((y) => ({ geo: caixaEm(LARGURA_DA_TIRA, COURO, Z_FRENTE - Z_FUNDO + COURO, x, y * Y_DA_TIRA, (Z_FRENTE + Z_FUNDO) / 2), papel: 'palha' as const })),
    ]),
  ),
)

/** A aba da frente de uma tira, com a fivela (o aro e o pino): é o que abre no saque. */
const abaDaTira = (x: number) =>
  umaVez((): PecaDaArma[] => {
    const z = Z_FRENTE + COURO / 2 + 0.0012
    return emEscala([
      { geo: caixaEm(LARGURA_DA_TIRA, 2 * Y_DA_TIRA + COURO, COURO, x, 0, Z_FRENTE), papel: 'palha' },
      ...[1, -1].map((s) => ({ geo: caixaEm(0.0025, 0.016, 0.0024, x + s * 0.0095, Y_DA_FIVELA, z), papel: 'coroa' as const })),
      ...[1, -1].map((s) => ({ geo: caixaEm(0.021, 0.0025, 0.0024, x, Y_DA_FIVELA + s * 0.0068, z), papel: 'coroa' as const })),
      { geo: caixaEm(0.0022, 0.013, 0.0022, x, Y_DA_FIVELA, z + 0.0006), papel: 'coroa' },
    ])
  })

export const montante: ArmaNova = {
  id: 'montante',
  peca: 'r',
  lado: 'Right',
  pecas,
  naMao: { eixo: 'dedos' },
  // atravessada nas costas: a pegada atrás do ombro direito e a ponta descendo pro quadril esquerdo, de chapa nas costas
  // e chegando nelas (o tronco afina pra baixo: reta, a ponta ficava longe do corpo; inclinada demais, a ponta maior
  // entraria nas pernas andando)
  guardada: {
    osso: 'Spine2',
    matriz: () => {
      const x = new THREE.Vector3(0.4, -1, 0.06).normalize()
      const z = new THREE.Vector3(0, 0, -1)
      z.addScaledVector(x, -z.dot(x)).normalize()
      const y = new THREE.Vector3().crossVectors(z, x)
      return new THREE.Matrix4().makeBasis(x, y, z).setPosition(-0.1, 0.64, -0.12)
    },
    // debaixo da capa: o pano passa por cima dela e esbarra na lâmina, nos fios e na guarda (e, no golpe, na espada
    // saindo de baixo dele); parado, cobre a espada, e andando ou correndo levanta e a mostra
    debaixoDaCapa: {
      fundo: 0.142,
      colisores: [
        { a: [0.06 * E, 0, 0], b: [(PONTA - 0.02) * E, 0, 0], raio: 0.02 * E },
        ...[1, -1].map((y) => ({ a: [0.115 * E, y * 0.024 * E, 0] as V3, b: [(PONTA - 0.07) * E, y * 0.024 * E, 0] as V3, raio: 0.016 * E })),
        { a: [((GUARDA_DE + GUARDA_ATE) / 2) * E, -0.075 * E, 0], b: [((GUARDA_DE + GUARDA_ATE) / 2) * E, 0.075 * E, 0], raio: 0.019 * E },
      ],
      // com a espada na mão, as tiras e as abas abertas continuam nas costas: o pano cai por cima delas. As cápsulas são
      // mais grossas que as tiras (a malha do pano, entre os pontos da grade, passaria por uma cápsula fina), e uma vai
      // ao longo de onde a lâmina fica, de uma tira à outra
      suporte: [
        { a: [TIRAS[0] * E, 0, 0] as V3, b: [TIRAS[1] * E, 0, 0] as V3, raio: 0.02 * E },
        ...TIRAS.flatMap((x, i) => {
          const [px, py] = pontaDaAbaDeitada(GIRO_DEITADA[i])
          return [
            { a: [x * E, -Y_DA_TIRA * E, 0] as V3, b: [x * E, Y_DA_TIRA * E, 0] as V3, raio: 0.022 * E },
            { a: [x * E, Y_DA_TIRA * E, 0] as V3, b: [(x + px) * E, (Y_DA_TIRA + py) * E, 0] as V3, raio: 0.018 * E },
          ]
        }),
      ],
    },
    saque: {
      // a aba de cada tira gira em volta da parede do lado +Y, pra fora das costas
      tiras: {
        fixas: tirasFixas,
        abas: TIRAS.map((x, i) => ({ pecas: abaDaTira(x), ponto: [x * E, Y_DA_TIRA * E, Z_FRENTE * E] as V3, eixo: [1, 0, 0] as V3, angulo: -2, debaixoDaCapa: { eixo: [0, 0, 1] as V3, angulo: GIRO_DEITADA[i] } })),
      },
      soltaEm: 0,
      // a espada sobe um palmo pelo suporte (uns 10% da altura da peça), o cabo se oferecendo acima do ombro
      desliza: { quanto: -0.1, de: 70, ate: 250 },
      troca: 35,
    },
  },
  segundaPegada: -0.062 * E,
  ponta: PONTA * E,
  peso: 1.6,
  expositor: { giro: [0, 0, Math.PI / 2] },
  golpe: {
    alcance: 0.36,
    entra: 180,
    sai: 260,
    // o arco por cima do ombro, a espada subindo do chão e a volta: a lâmina longe da cabeça, do pescoço e do ombro
    // esquerdo
    folga: {
      janelas: [
        [300, 860],
        [1880, 2450],
      ],
      lamina: PLACA_ATE * E,
      centros: [
        { osso: 'Head', raio: 0.13, sobe: 0.04 },
        { osso: 'Neck', raio: 0.09 },
        { osso: 'LeftArm', raio: 0.085 },
      ],
    },
    poses: [
      // as fivelas abrem, a espada sobe pelo suporte e a mão chega ao cabo, por cima do ombro
      { t: 0, mao: 'repouso', arma: 'repouso', segura: 300 },
      // arranca a espada pra cima, a ponta pra trás, num arco por trás e por fora do ombro
      { t: 540, curva: 'suave', mao: [-0.07, 0.8, -0.02], arma: [0.12, 0.55, -0.82], fio: [0, 0.83, 0.55], torce: -0.15 },
      // a guarda do teto: as duas mãos no cabo, a lâmina alta apontando pra trás, a base larga e baixa
      { t: 840, curva: 'suave', mao: [-0.05, 0.76, 0.03], arma: [0.1, 0.72, -0.68], fio: [0, 0.69, 0.73], outra: 'cabo', agacha: 0.45, base: 0.12, torce: -0.3, inclina: -0.08, segura: 300, treme: 0.0035 },
      // a última subida antes de soltar (a antecipação)
      { t: 1240, curva: 'suave', mao: [-0.03, 0.82, 0], arma: [0.05, 0.9, -0.43], fio: [0, 0.43, 0.9], outra: 'cabo', agacha: 0.3, base: 0.12, torce: -0.36, inclina: -0.16 },
      // o corte: a lâmina passa pela cabeça da peça, acelerando; o pé da frente avança e o de trás fica plantado (a base
      // abre o mesmo que o corpo avança)
      { t: 1360, curva: 'entrada', mao: { alvo: 'cabeca', com: 0.3 }, arma: [0, 0.18, 1], fio: [0, -1, 0.18], outra: 'cabo', agacha: 0.55, base: 0.24, torce: 0.05, inclina: 0.18, avanca: 0.05 },
      // e segue até o chão, a ponta cravada na frente da peça
      { t: 1450, curva: 'saida', mao: [0, 0.34, 0.2], arma: [0, -0.62, 0.78], fio: [0, -0.78, -0.62], outra: 'cabo', agacha: 1, base: 0.26, torce: 0.1, inclina: 0.5, avanca: 0.07, segura: 420, treme: 0.002 },
      // levanta a espada
      { t: 2150, curva: 'suave', mao: [-0.07, 0.82, -0.03], arma: [0.1, 0.62, -0.78], fio: [0, 0.78, 0.62], agacha: 0.1, torce: -0.1 },
      // e a devolve ao suporte, que a desce de volta (e as fivelas fecham)
      { t: 2450, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 0, tipo: 'som', nome: 'montante:solta' },
      { t: 70, tipo: 'som', nome: 'montante:desliza' },
      { t: 300, tipo: 'som', nome: 'montante:saca' },
      { t: 920, tipo: 'brilho', com: 0.3 },
      { t: 1250, tipo: 'impulso' },
      { t: 1250, tipo: 'som', nome: 'montante:corta' },
      { t: 1250, tipo: 'rastro', ate: 1450 },
      { t: 1330, tipo: 'vento', forca: 0.8 },
      { t: 1365, tipo: 'final', onde: 'cabeca', forca: 1.2, efeito: 'corte', reacao: 'corte', plano: [1, 0.18, 0], altura: 0.6 },
      { t: 1450, tipo: 'chao', forca: 0.7 },
      { t: 1450, tipo: 'som', nome: 'montante:crava' },
      { t: 2380, tipo: 'som', nome: 'montante:guarda' },
      { t: 2500, tipo: 'som', nome: 'montante:prende' },
    ],
  },
}
