import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { malhasDasPartes, soltaComDesenho } from './flexiveis'
import { anelEmX, chapa, esferaEm, type ArmaNova, type PecaDaArma, type Papel, prontas, umaVez } from './tipos'

// Os Leques de Aço da rainha, um em cada mão: as varetas de aço, o pano entre elas e a beira afiada. Ela abre os dois
// de uma vez na frente do rosto, gira o corpo inteiro com eles abertos como lâminas, corta o rosto com o da direita e
// as costelas com o da esquerda; arma o braço e atira o da direita girando, que corta a peça ao meio e volta pra mão.
// Fecha os dois num estalo.
//
// O referencial: a pegada na origem, o pino do leque logo abaixo do punho (em -X) e as varetas abrindo pra +X no plano
// XY (+Y é o lado pra onde o leque abre; a face é Z).

const PINO = -0.035
const VARETA = 0.2
const PANO_DE = 0.085
const PANO_ATE = 0.188
const VARETAS = 9
/** O leque aberto inteiro (rad) e o que cada gomo do pano cobre. */
const ABERTO = 2.6
const GOMO = ABERTO / (VARETAS - 1)

/** O ângulo de cada vareta com o leque aberto `abre` (0 a 1): fechado, todas juntas no meio. */
function angulos(abre: number): number[] {
  return Array.from({ length: VARETAS }, (_, i) => (i / (VARETAS - 1) - 0.5) * ABERTO * abre - (1 - abre) * (GOMO / 2))
}

/** Um anel achatado de `r0` a `r1`, de 0 a `ate` (rad), no plano XY. */
function arcoChato(r0: number, r1: number, ate: number, grossura: number, bisel?: number): THREE.BufferGeometry {
  const contorno: [number, number][] = []
  const n = 5
  for (let i = 0; i <= n; i++) contorno.push([Math.cos((ate * i) / n) * r1, Math.sin((ate * i) / n) * r1])
  for (let i = n; i >= 0; i--) contorno.push([Math.cos((ate * i) / n) * r0, Math.sin((ate * i) / n) * r0])
  return chapa(contorno, grossura, bisel)
}

/** Um gomo do pano, de 0 a `GOMO`, com a dobra do meio levantada; as duas faces, pra se ver dos dois lados. */
function gomoDobrado(): THREE.BufferGeometry {
  const ponto = (r: number, a: number, z: number) => [Math.cos(a) * r, Math.sin(a) * r, z]
  const a0 = ponto(PANO_DE, 0, 0)
  const a1 = ponto(PANO_ATE, 0, 0)
  const m0 = ponto(PANO_DE, GOMO / 2, 0.07 * PANO_DE)
  const m1 = ponto(PANO_ATE, GOMO / 2, 0.07 * PANO_ATE)
  const b0 = ponto(PANO_DE, GOMO, 0)
  const b1 = ponto(PANO_ATE, GOMO, 0)
  const frente = [a0, a1, m1, a0, m1, m0, m0, m1, b1, m0, b1, b0]
  const costas: number[][] = []
  for (let i = 0; i < frente.length; i += 3) costas.push(frente[i], frente[i + 2], frente[i + 1])
  const todos = [...frente, ...costas]
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(todos.flat(), 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(todos.length * 2).fill(0), 2))
  geo.computeVertexNormals()
  return geo
}

/** As formas de uma vareta e do gomo dela, com o pino na origem e a vareta em +X. */
const formas = umaVez(() => {
  const vareta = chapa(
    [
      [0, -0.003],
      [VARETA * 0.7, -0.0028],
      [VARETA, 0],
      [VARETA * 0.7, 0.0028],
      [0, 0.003],
    ],
    0.0026,
    0.0006,
  )
  // o gomo dobrado: duas metades, a dobra no meio levantada (o pano pregueado)
  const gomo = gomoDobrado()
  // a beira afiada de aço, por fora do pano
  const beira = arcoChato(PANO_ATE - 0.004, PANO_ATE + 0.014, GOMO, 0.0022, 0.0009)
  return { vareta, gomo, beira }
})

/** O leque inteiro, parado, aberto `abre`, no referencial da arma. */
function partes(abre: number): PecaDaArma[] {
  const { vareta, gomo, beira } = formas()
  const a = angulos(abre)
  const em = (geo: THREE.BufferGeometry, i: number) => geo.clone().rotateZ(a[i]).translate(PINO, 0, 0)
  const varetas = a.map((_, i) => em(vareta, i))
  const gomos = a.slice(0, -1).map((_, i) => em(gomo, i))
  const beiras = a.slice(0, -1).map((_, i) => em(beira, i))
  return prontas([
    { geo: mergeGeometries(varetas) as THREE.BufferGeometry, papel: 'armadura' },
    { geo: mergeGeometries(gomos) as THREE.BufferGeometry, papel: 'detalhe' },
    { geo: mergeGeometries(beiras) as THREE.BufferGeometry, papel: 'lamina' },
    ...pino(),
  ])
}

/** O pino com a pedra e a argola da borla. */
const pino = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: esferaEm(0.006, PINO, 0, 0, 8, 6).scale(1, 1, 1.25), papel: 'brilho' },
    { geo: anelEmX(0.006, 0.0016, PINO - 0.012, 8), papel: 'coroa' },
    { geo: esferaEm(0.005, PINO - 0.026, 0, 0, 6, 5).scale(1.6, 1, 1), papel: 'palha' },
  ]),
)

const fechado = umaVez(() => partes(0))
const aberto = umaVez(() => partes(1))

export const leques: ArmaNova = {
  id: 'leques',
  peca: 'q',
  lado: 'Right',
  emPar: true,
  pecas: fechado,
  naMao: { eixo: 'dedos', giro: Math.PI / 2 },
  ponta: PINO + PANO_ATE,
  peso: 0.7,
  expositor: { giro: [0, 0, Math.PI / 2], escala: 1.6 },
  solta: (materiais: Record<Papel, THREE.Material>) => {
    const { vareta, gomo, beira } = formas()
    const instancias = (geo: THREE.BufferGeometry, papel: Papel, n: number) => {
      const malha = new THREE.InstancedMesh(geo, materiais[papel], n)
      malha.castShadow = true
      malha.frustumCulled = false
      return malha
    }
    const varetas = instancias(vareta, 'armadura', VARETAS)
    const gomos = instancias(gomo, 'detalhe', VARETAS - 1)
    const beiras = instancias(beira, 'lamina', VARETAS - 1)
    const rigida = new THREE.Group()
    rigida.add(varetas, gomos, beiras, malhasDasPartes(pino(), materiais))
    const m = new THREE.Matrix4()
    const giro = new THREE.Matrix4()
    let abriu = -1
    return soltaComDesenho(rigida, [], ({ abre, disparados, par }) => {
      // o da direita some enquanto voa
      rigida.visible = par || !disparados.has('leque')
      const agora = Math.round(THREE.MathUtils.clamp(abre, 0, 1) * 200) / 200
      if (agora === abriu) return
      abriu = agora
      angulos(agora).forEach((a, i) => {
        m.makeTranslation(PINO, 0, 0).multiply(giro.makeRotationZ(a))
        varetas.setMatrixAt(i, m)
        if (i < VARETAS - 1) {
          gomos.setMatrixAt(i, m)
          beiras.setMatrixAt(i, m)
        }
      })
      for (const malha of [varetas, gomos, beiras]) malha.instanceMatrix.needsUpdate = true
    })
  },
  projetil: (_qual, materiais) => {
    // o leque aberto, girando de chapa: o pino no meio
    const leque = malhasDasPartes(aberto(), materiais)
    leque.position.x = -(PINO + PANO_ATE / 2)
    leque.rotation.x = Math.PI / 2
    const grupo = new THREE.Group()
    grupo.add(leque)
    return grupo
  },
  golpe: {
    alcance: 0.3,
    entra: 200,
    sai: 260,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso', abre: 0 },
      // os dois fechados na frente do rosto, cruzados
      { t: 260, curva: 'suave', mao: [-0.05, 0.64, 0.14], arma: [0.5, 1, 0.1], fio: [0, 0, 1], par: { mao: [0.05, 0.62, 0.15], arma: [-0.5, 1, 0.1], fio: [0, 0, 1] }, abre: 0, agacha: 0.2 },
      // abrem de uma vez, pros lados
      { t: 380, curva: 'saida', mao: [-0.13, 0.66, 0.12], arma: [-0.45, 1, 0.2], fio: [0, 0, 1], par: { mao: [0.13, 0.66, 0.12], arma: [0.45, 1, 0.2], fio: [0, 0, 1] }, abre: 1, agacha: 0.3, segura: 200, treme: 0.002 },
      // o giro do corpo inteiro com os leques deitados, como lâminas
      { t: 700, curva: 'suave', mao: [-0.24, 0.58, 0.06], arma: [-1, 0.05, 0.25], fio: [0, 0, 1], par: { mao: [0.24, 0.58, -0.02], arma: [1, 0.05, -0.25], fio: [0, 0, -1] }, abre: 1, vira: 0.4, agacha: 0.25 },
      { t: 1000, curva: 'linear', mao: [-0.25, 0.58, 0.04], arma: [-1, 0.05, 0.2], fio: [0, 0, 1], par: { mao: [0.25, 0.58, -0.04], arma: [1, 0.05, -0.2], fio: [0, 0, -1] }, abre: 1, vira: Math.PI * 1.4, agacha: 0.25 },
      // o da direita armado do lado, deitado
      { t: 1150, curva: 'suave', mao: [-0.26, 0.66, 0.08], arma: [-0.85, 0.1, 0.5], fio: [0, 0, 1], par: { mao: [0.18, 0.56, 0.1], arma: [0.6, -0.3, 0.6], fio: [0, 1, 0] }, abre: 1, vira: Math.PI * 2, torce: -0.35, agacha: 0.3, base: 0.12 },
      // corta o rosto, da direita pra esquerda
      { t: 1300, curva: 'entrada', mao: { alvo: 'rosto', com: PINO + PANO_ATE * 0.9, folga: -0.03 }, arma: [0.15, 0.05, 1], fio: [1, 0, 0], par: { mao: [0.18, 0.56, 0.1], arma: [0.6, -0.3, 0.6], fio: [0, 1, 0] }, abre: 1, vira: Math.PI * 2, torce: 0.3, agacha: 0.3, base: 0.12 },
      { t: 1380, curva: 'saida', mao: [0.12, 0.64, 0.14], arma: [0.9, 0.1, 0.4], fio: [0, 0, -1], par: { mao: [0.16, 0.46, 0.08], arma: [0.3, -1, 0.4], fio: [0, 0, 1] }, abre: 1, vira: Math.PI * 2, torce: 0.4, agacha: 0.35, base: 0.12 },
      // o da esquerda sobe nas costelas
      { t: 1500, curva: 'entrada', mao: [0.04, 0.66, 0.1], arma: [0.6, 0.4, 0.6], fio: [0, 0, -1], par: { mao: { alvo: 'costelaE', com: PINO + PANO_ATE * 0.9, folga: -0.03 }, arma: [-0.3, 0.6, 1], fio: [-1, 0, 0] }, abre: 1, vira: Math.PI * 2, torce: -0.3, agacha: 0.35, base: 0.12 },
      { t: 1580, curva: 'saida', mao: [0.02, 0.66, 0.1], arma: [0.6, 0.4, 0.6], fio: [0, 0, -1], par: { mao: [-0.02, 0.78, 0.14], arma: [-0.5, 1, 0.2], fio: [0, 0, 1] }, abre: 1, vira: Math.PI * 2, torce: -0.4, agacha: 0.3, base: 0.12 },
      // arma o braço pra trás, o leque de chapa
      { t: 1780, curva: 'suave', mao: [-0.2, 0.72, -0.08], arma: [-0.4, 0.5, -0.75], fio: [0, 1, 0.5], par: { mao: [0.12, 0.62, 0.2], arma: [0.3, 0.5, 1], fio: [0, 1, -0.4] }, abre: 1, vira: Math.PI * 2, torce: -0.55, agacha: 0.3, base: 0.16, segura: 160, treme: 0.002 },
      // e atira
      { t: 1960, curva: 'saida', mao: [-0.06, 0.62, 0.24], arma: [0.05, -0.1, 1], fio: [-1, 0, 0], par: { mao: [0.14, 0.56, -0.02], arma: [0.6, 0.2, -0.6], fio: [0, 1, 0] }, abre: 1, vira: Math.PI * 2, torce: 0.35, inclina: 0.15, agacha: 0.35, base: 0.18 },
      // espera a volta com a mão aberta à frente
      { t: 2300, curva: 'suave', mao: [-0.08, 0.62, 0.2], arma: [0.05, 0.4, 1], fio: [-1, 0, 0], par: { mao: [0.14, 0.58, 0.02], arma: [0.6, 0.4, -0.5], fio: [0, 1, 0] }, abre: 1, vira: Math.PI * 2, torce: 0.1, agacha: 0.25, base: 0.12 },
      // fecha os dois num estalo, cruzados no peito
      { t: 2560, curva: 'suave', mao: [-0.06, 0.6, 0.14], arma: [0.5, 1, 0.1], fio: [0, 0, 1], par: { mao: [0.06, 0.58, 0.15], arma: [-0.5, 1, 0.1], fio: [0, 0, 1] }, abre: 1, vira: Math.PI * 2, agacha: 0.15 },
      { t: 2660, curva: 'saida', mao: [-0.06, 0.6, 0.14], arma: [0.5, 1, 0.1], fio: [0, 0, 1], par: { mao: [0.06, 0.58, 0.15], arma: [-0.5, 1, 0.1], fio: [0, 0, 1] }, abre: 0, vira: Math.PI * 2, agacha: 0.15, segura: 200 },
      { t: 3200, curva: 'suave', mao: 'repouso', arma: 'repouso', abre: 0, vira: Math.PI * 2 },
    ],
    eventos: [
      { t: 300, tipo: 'som', nome: 'arsenal:abre' },
      { t: 380, tipo: 'brilho', com: PINO + PANO_ATE },
      { t: 700, tipo: 'som', nome: 'arsenal:gira', tom: 1.2 },
      { t: 720, tipo: 'vento', forca: 0.9, eixo: 'y' },
      { t: 880, tipo: 'vento', forca: 1, eixo: 'y' },
      { t: 700, tipo: 'rastro', ate: 1150, com: PINO + PANO_ATE },
      { t: 1220, tipo: 'impulso' },
      { t: 1300, tipo: 'acerto', onde: 'rosto', forca: 0.6, efeito: 'corte', empurra: [1, 0, 0.3] },
      { t: 1300, tipo: 'som', nome: 'arsenal:corte', tom: 1.3 },
      { t: 1500, tipo: 'acerto', onde: 'costelaE', forca: 0.6, efeito: 'corte', empurra: [-1, 0.2, 0.3] },
      { t: 1500, tipo: 'som', nome: 'arsenal:corte', tom: 1.15 },
      { t: 1800, tipo: 'brilho', com: PINO + PANO_ATE },
      { t: 1940, tipo: 'impulso' },
      { t: 1960, tipo: 'projetil', qual: 'leque', de: PINO + PANO_ATE / 2, onde: 'peito', ms: 220, gira: 6, volta: true },
      { t: 1960, tipo: 'som', nome: 'arsenal:gira', tom: 1.5 },
      { t: 2180, tipo: 'final', onde: 'peito', forca: 1.2, efeito: 'corte', reacao: 'corte', plano: [0.15, 1, 0] },
      { t: 2180, tipo: 'som', nome: 'arsenal:corte', tom: 0.9 },
      { t: 2400, tipo: 'som', nome: 'arsenal:metal', tom: 1.6 },
      { t: 2640, tipo: 'som', nome: 'arsenal:abre', tom: 0.8 },
    ],
  },
}
