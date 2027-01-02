import * as THREE from 'three'
import { engrenagem, mostrador } from '../formasDeArmadura'
import { Corda, malhasDasPartes, soltaComDesenho } from './flexiveis'
import { anelEmX, caixaEm, chapa, cilindroEmX, coneEmX, esferaEm, type ArmaNova, type PecaDaArma, type Papel, prontas, tuboPor, umaVez, type V3 } from './tipos'

// O Arco do peão (pedido do usuário, 2/1/2027: "Troque o nome do arco da aurora para arco", maior, com um pouco de
// steampunk e a aljava nas costas). O arco recurvo de braços longos, o corpo de metal com a engrenagem, o mostrador, a
// luneta e os pistões, as polias dentadas nas pontas; a aljava de couro com as cintas de latão atravessada nas costas.
// O golpe, de longe: ele vai por cima do ombro até a aljava, tira uma flecha, traz por cima do ombro e a encaixa na
// corda devagar; puxa até o rosto respirando fundo, a mira fecha na vítima, ele segura tremendo e solta uma flecha só,
// que rompe a barreira do som. No cavalo, a mira é o cavaleiro, e o cavalo foge do tabuleiro.
//
// O referencial: a pegada na origem, +X o braço de cima do arco, +Y pra onde a flecha vai (a barriga do arco) e a corda
// atrás, em -Y, atrás do punho.

/** As pontas do arco (onde a corda sai das polias), no referencial dele. */
const PONTA_DE_CIMA = new THREE.Vector3(0.252, -0.0165, 0)
const PONTA_DE_BAIXO = new THREE.Vector3(-0.252, -0.0165, 0)
/** O ponto da corda onde a flecha encaixa, na reta entre as pontas, na altura do apoio da flecha. */
const CORDA_PARADA = new THREE.Vector3(0.05, -0.0165, 0)
/** O comprimento da flecha. */
const FLECHA = 0.32
/** O fundo da aljava (a boca na origem, +X pra dentro). */
const FUNDO = 0.2

/** O braço de cima, da ponta do corpo até a polia; o de baixo é o espelho. */
const LINHA_DE_CIMA: V3[] = [
  [0.078, 0.034, 0],
  [0.11, 0.035, 0],
  [0.15, 0.027, 0],
  [0.19, 0.011, 0],
  [0.222, -0.002, 0],
  [0.244, -0.004, 0],
  [0.256, 0.003, 0],
]
const RAIOS_DO_BRACO = [0.0085, 0.008, 0.007, 0.006, 0.0052, 0.0046, 0.0042]
/** Os braços são mais largos (Z) que grossos (Y). */
const LARGURA = 1.7

const espelhoEmX = (p: V3): V3 => [-p[0], p[1], p[2]]

/** Um cilindro de `a` a `b`. */
function cilindroEntre(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, lados = 8): THREE.BufferGeometry {
  const rumo = b.clone().sub(a)
  const geo = new THREE.CylinderGeometry(r1, r0, rumo.length(), lados).translate(0, rumo.length() / 2, 0)
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), rumo.normalize()))
  return geo.translate(a.x, a.y, a.z)
}

/** Um braço do arco (`s` 1 o de cima, -1 o de baixo): a lâmina recurva, as luvas de latão com os rebites, o pistão
 * do corpo até o meio dele e a polia dentada da ponta. */
function bracoDoArco(s: 1 | -1): PecaDaArma[] {
  const linha = s > 0 ? LINHA_DE_CIMA : LINHA_DE_CIMA.map(espelhoEmX)
  const curva = new THREE.CatmullRomCurve3(linha.map((p) => new THREE.Vector3(...p)))
  const raioEm = (u: number) => {
    const i = u * (RAIOS_DO_BRACO.length - 1)
    const a = Math.floor(i)
    return THREE.MathUtils.lerp(RAIOS_DO_BRACO[a], RAIOS_DO_BRACO[Math.min(RAIOS_DO_BRACO.length - 1, a + 1)], i - a)
  }
  const pecas: PecaDaArma[] = [{ geo: tuboPor(linha, RAIOS_DO_BRACO, 8).scale(1, 1, LARGURA), papel: 'detalhe' }]
  // as luvas de latão em volta do braço, cada uma com dois rebites de cada lado
  for (const u of [0.2, 0.55]) {
    const pontos = [u - 0.045, u, u + 0.045].map((v) => curva.getPointAt(v).toArray() as V3)
    const r = raioEm(u) * 1.22
    pecas.push({ geo: tuboPor(pontos, r, 8).scale(1, 1, LARGURA), papel: 'coroa' })
    for (const v of [u - 0.025, u + 0.025]) {
      const p = curva.getPointAt(v)
      for (const z of [-1, 1]) pecas.push({ geo: esferaEm(0.0022, p.x, p.y, z * r * LARGURA, 6, 4), papel: 'armadura' })
    }
  }
  // o pistão na barriga: a camisa presa no corpo e a haste no braço, com as cabeças de latão
  const noCorpo = new THREE.Vector3(s * 0.07, 0.058, 0)
  const noBraco = curva.getPointAt(0.42).add(new THREE.Vector3(0, raioEm(0.42) + 0.004, 0))
  const meio = noCorpo.clone().lerp(noBraco, 0.55)
  pecas.push(
    { geo: cilindroEntre(noCorpo, meio, 0.0044), papel: 'armadura' },
    { geo: cilindroEntre(meio, noBraco, 0.0026), papel: 'lamina' },
    { geo: esferaEm(0.0052, noCorpo.x, noCorpo.y, 0, 8, 6), papel: 'coroa' },
    { geo: esferaEm(0.004, noBraco.x, noBraco.y, 0, 8, 6), papel: 'coroa' },
    { geo: cilindroEntre(meio.clone().addScaledVector(noBraco.clone().sub(noCorpo).normalize(), -0.004), meio.clone().addScaledVector(noBraco.clone().sub(noCorpo).normalize(), 0.002), 0.0054), papel: 'coroa' },
  )
  // a polia dentada da ponta, com o eixo e a tampa; a corda sai por trás dela
  const polia = new THREE.Vector3(s * 0.252, -0.003, 0)
  pecas.push(
    { geo: engrenagem(0.0135, 10, 0.0045, { furo: 0.3 }).translate(polia.x, polia.y, 0), papel: 'coroa' },
    { geo: new THREE.CylinderGeometry(0.0034, 0.0034, 0.016, 8).rotateX(Math.PI / 2).translate(polia.x, polia.y, 0), papel: 'armadura' },
    ...[-1, 1].map((z) => ({ geo: esferaEm(0.0038, polia.x, polia.y, z * 0.008, 8, 5), papel: 'coroa' as const })),
  )
  // o parafuso que prende o braço no corpo
  pecas.push({ geo: new THREE.CylinderGeometry(0.0062, 0.0062, 0.021, 10).rotateX(Math.PI / 2).translate(s * 0.082, 0.033, 0), papel: 'coroa' })
  return pecas
}

const arcoSemCorda = umaVez((): PecaDaArma[] => {
  const corpo = (s: 1 | -1) =>
    chapa(
      [
        [s * 0.034, 0.013],
        [s * 0.07, 0.02],
        [s * 0.092, 0.026],
        [s * 0.094, 0.042],
        [s * 0.07, 0.05],
        [s * 0.034, 0.047],
      ],
      0.013,
      0.002,
    )
  return prontas([
    // o corpo de metal, em cima e embaixo da empunhadura
    { geo: corpo(1), papel: 'armadura' },
    { geo: corpo(-1), papel: 'armadura' },
    // a empunhadura de couro, com os dois colares de latão e as voltas do couro
    { geo: cilindroEmX(0.0145, 0.0145, -0.034, 0.034, 10).translate(0, 0.03, 0), papel: 'palha' },
    ...[-0.036, 0.036].map((x) => ({ geo: anelEmX(0.0142, 0.003, x, 12).translate(0, 0.03, 0), papel: 'coroa' as const })),
    ...[-0.018, 0, 0.018].map((x) => ({ geo: anelEmX(0.0146, 0.0014, x, 10).translate(0, 0.03, 0), papel: 'palha' as const })),
    // o apoio da flecha, do lado da corda que a mão puxa (-Z)
    { geo: caixaEm(0.007, 0.024, 0.012, 0.047, 0.031, -0.0095), papel: 'coroa' },
    // a engrenagem grande do lado de fora, com o miolo aceso
    { geo: engrenagem(0.019, 12, 0.005, { alivios: 4 }).translate(0.062, 0.034, 0.0088), papel: 'coroa' },
    { geo: esferaEm(0.0042, 0.062, 0.034, 0.0115, 8, 6), papel: 'brilho' },
    // o mostrador embaixo
    ...mostrador(0.0105, new THREE.Vector3(-0.062, 0.034, 0.0068), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), 0.5).map(([geo, papel]) => ({ geo, papel })),
    // a luneta de latão do lado da flecha, com a lente acesa na frente
    { geo: new THREE.CylinderGeometry(0.0046, 0.0052, 0.044, 10).translate(0, 0.038, 0).translate(0.082, 0, -0.0135), papel: 'coroa' },
    { geo: esferaEm(0.0038, 0.082, 0.061, -0.0135, 8, 6), papel: 'brilho' },
    { geo: caixaEm(0.006, 0.01, 0.008, 0.082, 0.038, -0.008), papel: 'armadura' },
    ...bracoDoArco(1),
    ...bracoDoArco(-1),
  ])
})

/** A flecha: a ponta na origem, o corpo pra trás (-X). A ponta de aço com as duas lâminas, o colar de latão, a haste,
 * o anel aceso, as três penas e o encaixe. */
const flecha = umaVez((): PecaDaArma[] =>
  prontas([
    { geo: cilindroEmX(0.0036, 0.0036, -FLECHA + 0.012, -0.05, 6), papel: 'palha' },
    { geo: cilindroEmX(0.0052, 0.0045, -0.064, -0.044, 8), papel: 'coroa' },
    { geo: anelEmX(0.0042, 0.0012, -0.07, 8), papel: 'coroa' },
    { geo: coneEmX(0.0085, -0.046, 0, 6), papel: 'lamina' },
    ...[0, Math.PI / 2].map((giro) => ({ geo: chapa([[-0.046, 0], [-0.038, 0.0135], [-0.026, 0.004], [0, 0]], 0.0012, 0).rotateX(giro), papel: 'lamina' as const })),
    ...[0, Math.PI / 2].map((giro) => ({ geo: chapa([[-0.046, 0], [-0.038, -0.0135], [-0.026, -0.004], [0, 0]], 0.0012, 0).rotateX(giro), papel: 'lamina' as const })),
    { geo: cilindroEmX(0.0043, 0.0043, -FLECHA + 0.085, -FLECHA + 0.093, 6), papel: 'brilho' },
    ...[0, 1, 2].map((i) => ({
      geo: chapa([[-FLECHA + 0.01, 0], [-FLECHA + 0.075, 0], [-FLECHA + 0.058, 0.0165], [-FLECHA + 0.004, 0.0175]], 0.0014, 0).rotateX((i * Math.PI * 2) / 3 + Math.PI / 6),
      papel: 'detalhe' as const,
    })),
    { geo: cilindroEmX(0.0048, 0.0048, -FLECHA, -FLECHA + 0.012, 6), papel: 'coroa' },
  ]),
)

/** A aljava, no referencial dela: a boca na origem, +X descendo pro fundo, +Y pra fora das costas. O tubo de couro um
 * pouco achatado nas costas, a boca e as cintas de latão, a placa de metal com a engrenagem e o mostrador, o cano de
 * cobre, as argolas da tira, o fundo de latão e quatro flechas saindo pela boca (só o que aparece delas). */
const aljava = umaVez((): PecaDaArma[] => {
  const raio = (x: number) => THREE.MathUtils.lerp(0.027, 0.022, x / FUNDO)
  const achata = (geo: THREE.BufferGeometry) => geo.scale(1, 0.82, 1)
  const pecas: PecaDaArma[] = [
    { geo: achata(cilindroEmX(raio(0), raio(FUNDO), 0, FUNDO, 14)), papel: 'palha' },
    // a boca: o aro de latão e o forro escuro por dentro
    { geo: achata(anelEmX(raio(0), 0.0036, 0.002, 16)), papel: 'coroa' },
    { geo: achata(new THREE.CircleGeometry(raio(0) * 0.95, 14).rotateY(Math.PI / 2).translate(0.012, 0, 0)), papel: 'vidro' },
    // as cintas
    ...[0.055, 0.145].map((x) => ({ geo: achata(anelEmX(raio(x) + 0.0006, 0.0024, x, 14)), papel: 'coroa' as const })),
    // o fundo de latão com o pino
    { geo: achata(cilindroEmX(raio(FUNDO) + 0.001, 0.015, FUNDO - 0.004, FUNDO + 0.016, 14)), papel: 'coroa' },
    { geo: esferaEm(0.0055, FUNDO + 0.017, 0, 0, 8, 6), papel: 'armadura' },
  ]
  // a placa de fora, com os rebites, a engrenagem e o mostrador
  const fora = (x: number) => raio(x) * 0.82
  pecas.push({ geo: caixaEm(0.07, 0.003, 0.02, 0.1, fora(0.1) + 0.001, 0), papel: 'armadura' })
  for (const x of [0.07, 0.13]) for (const z of [-0.0075, 0.0075]) pecas.push({ geo: esferaEm(0.0018, x, fora(0.1) + 0.003, z, 6, 4), papel: 'coroa' })
  pecas.push(
    { geo: engrenagem(0.011, 9, 0.003).rotateX(-Math.PI / 2).translate(0.112, fora(0.1) + 0.004, 0), papel: 'coroa' },
    { geo: esferaEm(0.0028, 0.112, fora(0.1) + 0.006, 0, 6, 4), papel: 'brilho' },
    ...mostrador(0.0075, new THREE.Vector3(0.08, fora(0.08) + 0.0025, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0), -0.4).map(([geo, papel]) => ({ geo, papel })),
  )
  // o cano de cobre do lado, da boca até a placa
  pecas.push({ geo: tuboPor([[0.008, 0.004, 0.028], [0.04, 0.01, 0.027], [0.085, 0.016, 0.02], [0.1, 0.02, 0.013]], 0.0019, 6), papel: 'coroa' })
  // as argolas da tira, em cima e embaixo, dos dois lados
  for (const [x, z] of [[0.03, 1], [0.03, -1], [0.17, 1], [0.17, -1]] as const) {
    pecas.push({ geo: new THREE.TorusGeometry(0.0055, 0.0014, 5, 10).translate(x, 0, z * (raio(x) + 0.004)), papel: 'coroa' })
  }
  // as flechas: as pontas lá no fundo, as penas saindo da boca, um pouco abertas
  const saindo = prontas([
    { geo: cilindroEmX(0.0034, 0.0034, -FLECHA + 0.012, -0.17, 6), papel: 'palha' },
    { geo: cilindroEmX(0.0041, 0.0041, -FLECHA + 0.085, -FLECHA + 0.093, 6), papel: 'brilho' },
    ...[0, 1, 2].map((i) => ({
      geo: chapa([[-FLECHA + 0.01, 0], [-FLECHA + 0.075, 0], [-FLECHA + 0.058, 0.0165], [-FLECHA + 0.004, 0.0175]], 0.0014, 0).rotateX((i * Math.PI * 2) / 3 + Math.PI / 6),
      papel: 'detalhe' as const,
    })),
    { geo: cilindroEmX(0.0046, 0.0046, -FLECHA, -FLECHA + 0.012, 6), papel: 'coroa' },
  ])
  const lugares: [number, number, number, number][] = [
    // y, z, o giro em volta de Y (abre pros lados) e em volta de Z (abre pra fora)
    [-0.006, -0.009, 0.05, -0.03],
    [0.007, 0.006, -0.04, 0.05],
    [-0.004, 0.012, -0.08, -0.01],
    [0.008, -0.01, 0.07, 0.07],
  ]
  for (const [y, z, gy, gz] of lugares) {
    const m = new THREE.Matrix4().makeTranslation(FUNDO - 0.012, y, z).multiply(new THREE.Matrix4().makeRotationY(gy)).multiply(new THREE.Matrix4().makeRotationZ(gz))
    for (const p of saindo) pecas.push({ geo: p.geo.clone().applyMatrix4(m), papel: p.papel })
  }
  return prontas(pecas)
})

/** A aljava nas costas, no espaço do modelo: a boca atrás do ombro direito e o fundo descendo pro quadril esquerdo. */
function aljavaNasCostas(): THREE.Matrix4 {
  const x = new THREE.Vector3(0.36, -1, 0).normalize()
  const y = new THREE.Vector3(0, 0, -1)
  const z = new THREE.Vector3().crossVectors(x, y)
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(-0.085, 0.655, -0.114)
}

const CIMA = new THREE.Vector3(0, 1, 0)
const giro = new THREE.Quaternion()
/** O rumo de `a` virando pra `b`, o quanto `u`. */
const virando = (a: THREE.Vector3, b: THREE.Vector3, u: number) => a.clone().applyQuaternion(giro.setFromUnitVectors(a, b).slerp(new THREE.Quaternion(), 1 - u))
const passo = (de: number, ate: number, v: number) => THREE.MathUtils.smoothstep(v, de, ate)

export const arco: ArmaNova = {
  id: 'arco',
  peca: 'p',
  lado: 'Left',
  // a corda parada entra na arma vestida
  pecas: () => [...arcoSemCorda(), { geo: new THREE.CylinderGeometry(0.0017, 0.0017, PONTA_DE_CIMA.x - PONTA_DE_BAIXO.x, 4).rotateZ(Math.PI / 2).translate(0, PONTA_DE_CIMA.y, 0), papel: 'palha' }],
  naMao: { eixo: 'dedos', desloca: 0.0 },
  aljava: { osso: 'Spine2', matriz: aljavaNasCostas, pecas: aljava, colisores: [{ a: [0.01, 0, 0], b: [FUNDO, 0, 0], raio: 0.024 }] },
  miraNoCavaleiro: true,
  ponta: 0.05,
  peso: 1,
  expositor: { giro: [0, 0, Math.PI / 2] },
  solta: (materiais: Record<Papel, THREE.Material>) => {
    const rigida = malhasDasPartes(arcoSemCorda(), materiais)
    const corda = new Corda(materiais.palha, 2)
    const naMao = malhasDasPartes(flecha(), materiais)
    naMao.matrixAutoUpdate = false
    const rumoDaAljava = new THREE.Vector3()
    const foraDasCostas = new THREE.Vector3()
    return soltaComDesenho(
      rigida,
      [corda.malha, naMao],
      ({ matriz, abre, outra, escala, flecha: f, aljava: naAljava, disparados }) => {
        const cima = PONTA_DE_CIMA.clone().applyMatrix4(matriz)
        const baixo = PONTA_DE_BAIXO.clone().applyMatrix4(matriz)
        // a corda vai do ponto de encaixe até a mão direita, o quanto o arco abre
        const meio = CORDA_PARADA.clone().applyMatrix4(matriz).lerp(outra, Math.min(1, abre))
        corda.desenhar([cima, meio, baixo], 0.0017 * escala)
        // a flecha: na mão desde que sai da aljava até sair voando
        naMao.visible = f > 0.5 && !disparados.has('flecha')
        if (!naMao.visible) return
        const praFrente = new THREE.Vector3(0, 1, 0).transformDirection(matriz)
        if (naAljava) {
          rumoDaAljava.setFromMatrixColumn(naAljava, 0).normalize()
          foraDasCostas.setFromMatrixColumn(naAljava, 1).normalize()
        } else {
          rumoDaAljava.copy(praFrente)
          foraDasCostas.copy(praFrente)
        }
        // o rumo da flecha (do encaixe pra ponta): no rumo da aljava enquanto sai; depois a ponta sai pra trás das costas,
        // passa por cima (pra cima e pra frente) e desce pra frente do arco. Girando pra trás, o lado do encaixe vai pra
        // frente, por cima do ombro, longe da cabeça (de lado, ele passaria por ela)
        const porCima = CIMA.clone().multiplyScalar(1.2).add(praFrente).normalize()
        let rumo: THREE.Vector3
        if (f <= 1) rumo = rumoDaAljava.clone()
        else if (f < 1.25) rumo = virando(rumoDaAljava, foraDasCostas, passo(1, 1.25, f))
        else if (f < 1.55) rumo = virando(foraDasCostas, porCima, passo(1.25, 1.55, f))
        else rumo = virando(porCima, praFrente, passo(1.55, 2, f))
        // onde a mão segura: perto do encaixe na pegada, a flecha corre pelos dedos enquanto sai (o braço do peão é
        // curto pra tirá-la inteira) e volta pro encaixe a caminho da corda
        const segura = f <= 1 ? THREE.MathUtils.lerp(0.09, 0.22, passo(0.5, 1, f)) : 0.22 * (1 - passo(1.15, 1.6, f))
        const encaixe = outra.clone().addScaledVector(rumo, -segura * escala).lerp(meio, passo(1.7, 2, f))
        const ponta = encaixe.addScaledVector(rumo, FLECHA * escala)
        naMao.matrix.compose(ponta, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), rumo), new THREE.Vector3(escala, escala, escala))
        naMao.matrixWorldNeedsUpdate = true
      },
      () => corda.malha.dispose(),
    )
  },
  projetil: (_qual, materiais) => malhasDasPartes(flecha(), materiais),
  golpe: {
    entra: 220,
    sai: 300,
    poses: [
      { t: 0, mao: 'repouso', arma: 'repouso' },
      // o arco desce pra frente e a mão direita vai por cima do ombro até a aljava, o cotovelo pra cima
      { t: 300, curva: 'suave', mao: [0.1, 0.44, 0.12], arma: [0.35, 1, 0.3], fio: [0, 0, 1], outra: [-0.1, 0.69, -0.118], dobraOutra: [-0.6, 0.7, 0.4], torce: 0, agacha: 0.12, base: 0.08 },
      // pega uma flecha
      { t: 370, curva: 'linear', mao: [0.1, 0.44, 0.12], arma: [0.35, 1, 0.3], fio: [0, 0, 1], outra: [-0.1, 0.69, -0.118], dobraOutra: [-0.6, 0.7, 0.4], pegaOutra: true, flecha: 0.5, torce: 0, agacha: 0.12, base: 0.08 },
      // e puxa pra cima, pra fora da aljava
      { t: 540, curva: 'saida', mao: [0.09, 0.47, 0.15], arma: [0.3, 1, 0.2], fio: [0, 0, 1], outra: [-0.122, 0.735, -0.12], dobraOutra: [-0.5, 0.8, 0.3], pegaOutra: true, flecha: 1, torce: -0.05, agacha: 0.15, base: 0.1 },
      // traz por cima do ombro, a ponta virando pra frente, e o arco sobe
      { t: 780, curva: 'suave', mao: [0.06, 0.53, 0.2], arma: [0.2, 1, 0.1], fio: [0, 0.01, 1], outra: [-0.11, 0.72, 0.06], dobraOutra: [-1, 0.3, -0.1], pegaOutra: true, flecha: 1.55, torce: -0.65, agacha: 0.22, base: 0.12 },
      // encaixa na corda, com cuidado
      { t: 1100, curva: 'suave', mao: [0.035, 0.575, 0.235], arma: [0.14, 1, 0], fio: [0, 0.02, 1], outra: [0.03, 0.626, 0.205], dobraOutra: [-1, -0.2, -0.5], pegaOutra: true, flecha: 2, abre: 0.06, torce: -0.9, agacha: 0.3, base: 0.14, segura: 160 },
      // começa a puxar, devagar, enchendo o peito
      { t: 1560, curva: 'suave', mao: [0.035, 0.575, 0.235], arma: [0.14, 1, 0], fio: [0, 0.02, 1], outra: [0.02, 0.632, 0.12], dobraOutra: [-0.7, 0.3, -0.9], pegaOutra: true, flecha: 2, abre: 0.5, torce: -0.92, agacha: 0.36, base: 0.15 },
      // até o rosto, e segura: a mira fecha, tremendo
      { t: 2050, curva: 'suave', mao: [0.033, 0.578, 0.24], arma: [0.14, 1, 0], fio: [0, 0.02, 1], outra: [0.012, 0.632, 0.02], dobraOutra: [-0.5, 0.15, -1], pegaOutra: true, flecha: 2, abre: 1, torce: -0.95, agacha: 0.42, base: 0.16, inclina: -0.05, segura: 620, treme: 0.0015 },
      // solta: a corda bate, a mão abre e voa pra trás, e ele fica na pose
      { t: 2740, curva: 'saida', mao: [0.035, 0.582, 0.248], arma: [0.14, 1, 0], fio: [0, 0.02, 1], outra: [-0.135, 0.6, -0.05], dobraOutra: [-0.7, 0, -0.8], flecha: 2, abre: 0, torce: -0.95, agacha: 0.42, base: 0.16, inclina: -0.05, segura: 420 },
      { t: 3560, curva: 'suave', mao: 'repouso', arma: 'repouso' },
    ],
    eventos: [
      { t: 180, tipo: 'som', nome: 'arco:aljava' },
      { t: 380, tipo: 'som', nome: 'arco:saca' },
      { t: 1060, tipo: 'som', nome: 'arco:encaixa' },
      { t: 1150, tipo: 'som', nome: 'iaido:inspira' },
      { t: 1240, tipo: 'som', nome: 'arco:puxa' },
      { t: 1300, tipo: 'mira', ate: 2750, onde: 'peito', de: [0.05, 0.03, -0.02] },
      { t: 2000, tipo: 'som', nome: 'arsenal:carga' },
      { t: 2420, tipo: 'brilho', com: 0.05 },
      { t: 2700, tipo: 'impulso' },
      { t: 2700, tipo: 'som', nome: 'arsenal:corda', tom: 0.75 },
      { t: 2700, tipo: 'projetil', qual: 'flecha', de: 0.05, onde: 'peito', ms: 110, arco: 0.004, crava: true, supersonico: true },
      { t: 2810, tipo: 'final', onde: 'peito', forca: 1.5, efeito: 'perfura', reacao: 'nocaute', altura: 0.5, cavaloFoge: true },
      { t: 2810, tipo: 'som', nome: 'arsenal:crava', tom: 0.8 },
      { t: 3100, tipo: 'som', nome: 'iaido:expira' },
    ],
  },
}
