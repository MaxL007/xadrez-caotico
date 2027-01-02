import * as THREE from 'three'
import { LADOS, lerp, naSuperficie, placa, raioDoTronco, TRONCO, tubo, v3, VOLTA, type Osso, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import {
  aoLongoDeU,
  aoLongoDeV,
  caixa,
  cano,
  cintaNoTronco,
  cupula,
  emVoltaDaCanela,
  emVoltaDoBraco,
  naCoxa,
  noTronco,
  orientado,
  PESCOCO,
  pontoDoPainel,
  punho,
  rebite,
  uDeCimaDoBraco,
  volta,
  Y_DA_MAO,
} from './formasDeArmadura'

// A armadura do Centurião (pedido do usuário, 2/1/2027: "Faça uma armadura de centurião"; o desenho é nosso, o oficial
// das legiões antigas, sem nada de outro jogo ou filme). O que o marca: o elmo com a crista atravessada de orelha a
// orelha (a que diz que é um oficial), as bochechas, a nuca larga e a aba; o lenço no pescoço; a couraça de músculos com
// as faleras (as condecorações) presas no arreio de couro e os dois torques; as tiras de couro com franja (os pteruges)
// nos ombros e na cintura, o avental de tiras com as tachas e a vara de videira no cinto; as grevas de bronze e as
// sandálias de tiras. O manto é a parte `capa` (capa.ts, `centuriao`, com a coroa de louros bordada). As cores são os
// papéis: o metal na armadura; os frisos, as faleras, as tachas e as fivelas na coroa; a crista, o lenço, a túnica, a
// calça e a franja no detalhe; o couro na palha; o miolo das faleras e os rebites na lâmina; o fundo da sandália no
// vidro.

type Geo = THREE.BufferGeometry
type Ponto = (u: number, v: number, mais?: number) => THREE.Vector3
const naCabeca = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
const suave = THREE.MathUtils.smoothstep
/** Um sino em volta de `meio`, de meia largura `largura`: o relevo dos músculos. */
const sino = (x: number, meio: number, largura: number) => Math.exp(-(((x - meio) / largura) ** 2))

/** Um fio leve (cinco lados), pras beiras compridas. */
const beira = (pontos: THREE.Vector3[], raio: number, fechado = false) => tubo(pontos, () => raio, { lados: 5, passos: Math.max(8, Math.round(pontos.length * 1.5)), fechado })

/** A volta pela beira de uma placa (u em cima e embaixo, v dos lados), pro friso. */
const contorno = (p: Ponto, nu: number, nv: number, mais = 0.001) => [
  ...aoLongoDeU(p, 0, nu, mais),
  ...aoLongoDeV(p, 1, nv, mais).slice(1),
  ...aoLongoDeU(p, 1, nu, mais, 1, 0).slice(1),
  ...aoLongoDeV(p, 0, nv, mais, 1, 0).slice(1),
]

/** A normal pra fora de uma superfície num ponto, conferida contra um centro de dentro. */
function normalPraFora(p: Ponto, u: number, v: number, dentro: THREE.Vector3) {
  const s = naSuperficie((uu, vv) => p(uu, vv), u, v)
  if (s.n.dot(s.p.clone().sub(dentro)) < 0) s.n.negate()
  return s
}

/** A falera: o disco dourado com o aro e o miolo de prata em domo, deitada na superfície (no ponto `p`, de frente pra
 * `n`). */
function falera(p: THREE.Vector3, n: THREE.Vector3, raio: number): [Geo, Papel][] {
  const x = Math.abs(n.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0).cross(n)
  return [
    [orientado(new THREE.CylinderGeometry(raio, raio, 0.0022, 16).rotateX(Math.PI / 2), p.clone().addScaledVector(n, 0.0011), x, n), 'coroa'],
    [orientado(new THREE.TorusGeometry(raio * 0.84, raio * 0.12, 4, 16), p.clone().addScaledVector(n, 0.0024), x, n), 'coroa'],
    [orientado(new THREE.SphereGeometry(raio * 0.56, 10, 4, 0, VOLTA, 0, Math.PI / 2).rotateX(Math.PI / 2), p.clone().addScaledVector(n, 0.0021), x, n), 'lamina'],
  ]
}

// --- a cabeça ----------------------------------------------------------------------------------------
const ELMO = { centro: 0.705, raio: 0.088, fechada: 0.1 }
/** Até onde a crista desce dos lados, e o raio de fora dela (o meio círculo em volta do centro do elmo). */
const CRISTA = { baixo: 0.735, raio: 0.138 }

/** O elmo. Recebe a boca do chapéu da peça ([y, raio]): o alto abre nela, pra o que diz qual peça é sair por ali; sem
 * ela (o expositor), fecha. A casca com a testeira dourada, as sobrancelhas em relevo e a aba na frente; a crista
 * atravessada, de orelha a orelha, em três camadas de crina (com a peça, aberta no meio, onde o chapéu sai); as
 * bochechas com a dobradiça, as tachas e a roseta; a nuca larga, com as nervuras; e o lenço no pescoço, com o nó. */
export function elmoDoCenturiao(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { centro: ELMO.centro, raio: ELMO.raio, fechada: ELMO.fechada, abreEmbaixo: -0.1 })
  // a altura da meia elipse da cúpula (a mesma conta do `cupula`), pra crista seguir a casca
  const altura = boca ? (boca[0] - ELMO.centro) / Math.sqrt(1 - (boca[1] / ELMO.raio) ** 2) : ELMO.fechada
  // a borda de baixo: logo acima dos olhos na frente, acima das orelhas dos lados e mais embaixo atrás, onde sai a nuca
  const baixo = (a: number) => lerp(0.724, 0.69, suave(Math.abs(a), 0.55, 0.95)) - 0.035 * suave(Math.abs(a), 1.9, 2.6)
  const naCasca = (a: number, y: number, mais = 0) => {
    const r = c.raioEm(y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const casca: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    return naCasca(a, lerp(baixo(a), c.yDoAlto, v), mais)
  }
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(72, 14, casca, 0.0045, true), 'armadura')]
  pedacos.push(naCabeca(beira(volta(casca, 0, 110, 0.0014), 0.0022, true), 'coroa'))
  if (boca) pedacos.push(naCabeca(beira(volta(casca, 1, 48, 0.001), 0.002, true), 'coroa'))

  // a testeira dourada, de têmpora a têmpora, com os rebites nas pontas
  const testeira: Ponto = (u, v, mais = 0) => naCasca((u - 0.5) * 2 * 1.5, lerp(0.733, 0.742, v), 0.0016 + mais)
  pedacos.push(naCabeca(placa(40, 1, testeira, 0.002), 'coroa'))
  for (const u of [0.02, 0.98]) pedacos.push(naCabeca(rebite(testeira(u, 0.5, 0.0012), 0.0022), 'lamina'))
  // as sobrancelhas em relevo, acima da testeira
  for (const [s] of LADOS) {
    const arco = Array.from({ length: 10 }, (_, i) => {
      const t = i / 9
      return naCasca(s * lerp(0.1, 0.78, t), 0.75 + 0.008 * Math.sin(Math.PI * t) - 0.003 * t, 0.0012)
    })
    pedacos.push(naCabeca(beira(arco, 0.0014), 'coroa'))
  }
  // a aba da frente: sai da borda de baixo e some nas pontas
  const aba: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * 2 * 1.05
    const sai = 0.011 * v * (1 - (a / 1.05) ** 4)
    return naCasca(a, 0.7235 - 0.003 * v, 0.0012 + sai + mais)
  }
  pedacos.push(naCabeca(placa(24, 2, aba, 0.0022), 'armadura'), naCabeca(beira(aoLongoDeU(aba, 1, 24, 0.0008), 0.0012), 'coroa'))

  // a crista: em cada lado, da borda da boca (ou do meio, com o elmo fechado) até acima da orelha. A base segue a casca
  // (a elipse da cúpula, no plano de lado a lado) e a crina sobe quase em pé no alto e abre um pouco pra fora dos lados,
  // até o meio círculo de fora; a ponta dos lados arredonda e a beira de cima fica desfiada. Três camadas: a do meio mais
  // alta, as da frente e de trás um pouco mais baixas
  const phiMin = boca ? Math.asin(Math.min(1, (boca[1] + 0.005) / ELMO.raio)) : 0
  const phiMax = Math.acos(Math.min(1, (CRISTA.baixo - ELMO.centro) / altura))
  if (phiMax - phiMin > 0.15) {
    const centro = v3(0, ELMO.centro, 0)
    for (const [s] of LADOS) {
      const naBase = (phi: number, mais = 0) => v3(s * (ELMO.raio + mais) * Math.sin(phi), ELMO.centro + (altura + mais) * Math.cos(phi), 0)
      const crina = (u: number, alta: number, z: number, t: number) => {
        const phi = lerp(phiMin, phiMax, u)
        const base = naBase(phi, -0.002)
        const lado = phi / (Math.PI / 2)
        const rumo = v3(0, 1, 0).lerp(base.clone().sub(centro).setZ(0).normalize(), 0.5 * lado).normalize()
        // até o círculo de fora: |base + rumo L - centro| = raio
        const p = base.clone().sub(centro)
        const b = p.dot(rumo)
        let comprimento = -b + Math.sqrt(Math.max(0, b * b - (p.lengthSq() - CRISTA.raio ** 2)))
        comprimento *= lerp(1, 0.32, suave(phi, phiMax - 0.3, phiMax)) * alta
        comprimento += 0.002 * Math.sin(u * Math.PI * 12) * (1 - suave(phi, phiMax - 0.2, phiMax))
        return base.addScaledVector(rumo, comprimento * t).setZ(z)
      }
      for (const [z, grossura, alta] of [
        [-0.0056, 0.004, 0.86],
        [0, 0.0062, 1],
        [0.0056, 0.004, 0.86],
      ]) {
        const camada: Ponto = (u, v) => crina(u, alta, z + (s * grossura) / 2, v)
        pedacos.push(naCabeca(placa(18, 4, camada, grossura), 'detalhe'))
      }
      // o suporte dourado, deitado na casca embaixo da crina
      pedacos.push(naCabeca(beira(Array.from({ length: 12 }, (_, i) => naBase(lerp(phiMin, phiMax + 0.04, i / 11), 0.0016)), 0.0034), 'coroa'))
    }
  }

  // as bochechas: da dobradiça, logo embaixo da casca, até o queixo, curvando pra dentro; a beira da frente recua em
  // cima (o olho fica livre). Com a beira dourada, a dobradiça, três tachas e a roseta no meio
  for (const [s] of LADOS) {
    const bochecha: Ponto = (uu, v, mais = 0) => {
      const u = s > 0 ? uu : 1 - uu
      const frente = lerp(0.6, 0.86, v * v)
      const a = s * lerp(frente, 1.5, u)
      const y = lerp(0.642 + 0.014 * (2 * u - 1) ** 2, 0.705, v)
      const r = 0.084 - (0.705 - y) * 0.32 + 0.004 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + mais
      return v3(Math.sin(a) * r, y, Math.cos(a) * r)
    }
    const dentro = v3(0, 0.68, 0)
    pedacos.push(naCabeca(placa(10, 10, bochecha, 0.0035), 'armadura'), naCabeca(beira(contorno(bochecha, 10, 10), 0.0017, true), 'coroa'))
    pedacos.push(naCabeca(beira(aoLongoDeU(bochecha, 0.74, 8, 0.0026, 0.15, 0.85), 0.0026), 'coroa'))
    for (const [u, v] of [
      [0.25, 0.55],
      [0.75, 0.55],
      [0.5, 0.2],
    ])
      pedacos.push(naCabeca(rebite(bochecha(u, v, 0.001), 0.0019), 'coroa'))
    const meio = normalPraFora(bochecha, 0.5, 0.48, dentro)
    for (const [geo, papel] of falera(meio.p, meio.n, 0.0075)) pedacos.push(naCabeca(geo, papel))
  }

  // a nuca: sai da borda de trás da casca, larga e quase deitada, com duas nervuras e a beira dourada
  const nuca: Ponto = (u, v, mais = 0) => {
    const a = Math.PI - (u - 0.5) * 2 * 1.25
    const topo = baixo(a) + 0.002
    const atras = lerp(0.35, 1, suave(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), 1.9, 2.6))
    const y = topo - 0.028 * atras * v
    const r = c.raioEm(topo) + 0.001 + (v * 0.028 + 0.003 * v * v) * atras + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(30, 4, nuca, 0.0035), 'armadura'), naCabeca(beira(aoLongoDeU(nuca, 1, 36, 0.0008), 0.0019), 'coroa'))
  for (const v of [0.3, 0.6]) pedacos.push(naCabeca(beira(aoLongoDeU(nuca, v, 30, 0.0012, 0.08, 0.92), 0.0013), 'coroa'))
  for (let i = 0; i < 7; i++) pedacos.push(naCabeca(rebite(nuca(0.1 + (i / 6) * 0.8, 0.12, 0.0011), 0.0017), 'lamina'))

  // o lenço no pescoço, com as dobras, o nó na frente e as duas pontas curtas por cima da couraça
  const raioDoLenco = (y: number) => (y <= 0.61 ? raioDoTronco(y) + 0.012 : lerp(raioDoTronco(0.61) + 0.012, 0.072, Math.min(1, (y - 0.61) / 0.02)))
  const lenco: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(0.599, 0.63, v)
    const r = raioDoLenco(y) + 0.0016 * Math.sin(a * 9 + v * 3) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push({ geo: placa(48, 5, lenco, 0.003, true), papel: 'detalhe', osso: PESCOCO })
  const no = lenco(0.5, 0.3, 0.003)
  pedacos.push({ geo: orientado(new THREE.SphereGeometry(0.0072, 10, 6).scale(1.35, 0.85, 0.6), no, v3(1, 0, 0), v3(0, 0, 1)), papel: 'detalhe', osso: PESCOCO })
  for (const [s] of LADOS) {
    const ponta: Ponto = (u, v, mais = 0) => {
      const a = s * lerp(0.02, 0.12, v) - (u - 0.5) * 0.09
      return noTronco(a, lerp(0.607, 0.592, v), 0.0145 + mais)
    }
    pedacos.push({ geo: placa(2, 3, ponta, 0.0022), papel: 'detalhe', osso: TRONCO })
  }
  return pedacos
}

// --- os ombros ---------------------------------------------------------------------------------------
/** Um ponto da ombreira: a calota com o polo virado pra cima e pra fora (u dá a volta no polo; v vai dele até a
 * borda). Fica em pé por fora do braço caído. */
function naOmbreira(s: 1 | -1, u: number, v: number, raio: number): THREE.Vector3 {
  const inclina = 0.55
  const polo = v3(s * Math.sin(inclina), Math.cos(inclina), 0)
  const fora = v3(s * Math.cos(inclina), -Math.sin(inclina), 0)
  const t = v * 1.75
  const f = u * VOLTA
  const d = polo
    .multiplyScalar(Math.cos(t))
    .addScaledVector(fora, Math.sin(t) * Math.cos(f))
    .add(v3(0, 0, s * Math.sin(t) * Math.sin(f) * 1.1))
  return v3(s * 0.112, 0.566, 0).addScaledVector(d, raio)
}

/** As ombreiras: a calota e duas lâminas por baixo, cada uma com a beira dourada e os rebites, e a falera na calota,
 * virada pra frente e pra fora; e, no osso do braço, as tiras de couro com a franja (duas camadas desencontradas, a de
 * fora mais curta), que caem por cima do braço. */
export function ombreirasDoCenturiao(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const noOmbro = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const pedacos: PedacoDaArmadura[] = []
    const centro = v3(s * 0.112, 0.566, 0)
    const LAMINAS: [number, number, number][] = [
      [0, 0.56, 0.06],
      [0.5, 0.78, 0.0628],
      [0.73, 0.98, 0.0656],
    ]
    let calota: Ponto | null = null
    for (const [k, [v0, v1, r0]] of LAMINAS.entries()) {
      const lamina: Ponto = (u, vv, mais = 0) => naOmbreira(s, u, lerp(v0, v1, vv), r0 + 0.005 * vv + mais)
      if (k === 0) calota = lamina
      pedacos.push(noOmbro(placa(k ? 60 : 36, k ? 4 : 9, lamina, 0.0038, true), 'armadura'), noOmbro(beira(volta(lamina, 1, k ? 72 : 48, 0.001), 0.0019, true), 'coroa'))
      if (k) for (let i = 0; i < 10; i++) pedacos.push(noOmbro(rebite(lamina(i / 10 + 0.05, 0.4, 0.0011), 0.0016), 'lamina'))
    }
    if (calota) {
      const meio = normalPraFora(calota, s > 0 ? 0.11 : 0.89, 0.36, centro)
      for (const [geo, papel] of falera(meio.p, meio.n, 0.0095)) pedacos.push(noOmbro(geo, papel))
    }

    // a manga da túnica, do ombro ao cotovelo, e as tiras do braço por cima dela
    const noBraco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Arm`, lado: s })
    pedacos.push(noBraco(punho(s, 0.118, 0.243, 0.0385, 0.0395, { espessura: 0.002, nu: 20, nv: 4 }), 'detalhe'))
    for (const [camada, [x0, x1, r0, r1]] of [
      [0.125, 0.186, 0.0465, 0.053],
      [0.128, 0.205, 0.0435, 0.049],
    ].entries()) {
      const TIRAS = 8
      for (let k = 0; k < TIRAS; k++) {
        const uMeio = uDeCimaDoBraco(s) + ((k + 0.5 + (camada ? 0.5 : 0)) / TIRAS - 0.5) * 0.66
        const meia = 0.29 / TIRAS
        const tira: Ponto = (u, v, mais = 0) => emVoltaDoBraco(s, lerp(x0, x1, v), lerp(r0, r1, v) + mais, uMeio + (u - 0.5) * 2 * meia)
        pedacos.push(noBraco(placa(2, 4, (u, v) => tira(u, lerp(0, 0.8, v)), 0.002), 'palha'))
        pedacos.push(noBraco(placa(2, 1, (u, v) => tira(u, lerp(0.8, 1, v)), 0.002), 'detalhe'))
      }
    }
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** As braçadeiras: o couro em volta do antebraço com três anéis dourados, a chapa de bronze em cima com as tachas e o
 * cordão cruzado embaixo; na mão, a tira de couro com a tacha no dorso. A mão de sempre continua por baixo. */
export function bracadeirasDoCenturiao(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const cima = uDeCimaDoBraco(s)
    const baixo = cima + 0.5
    const raioEm = (x: number) => lerp(0.0398, 0.0435, (0.338 - x) / (0.338 - 0.262))
    const pedacos: PedacoDaArmadura[] = [daqui(punho(s, 0.338, 0.262, 0.0398, 0.0435, { espessura: 0.003, nu: 22, nv: 4 }), 'palha')]
    for (const x of [0.336, 0.3, 0.264]) pedacos.push(daqui(beira(Array.from({ length: 22 }, (_, i) => emVoltaDoBraco(s, x, raioEm(x) + 0.0012, i / 22)), 0.0017, true), 'coroa'))
    // a chapa de bronze em cima, abaulada, com a beira e as tachas
    const chapa: Ponto = (u, v, mais = 0) => {
      const x = lerp(0.331, 0.27, v)
      return emVoltaDoBraco(s, x, raioEm(x) + 0.0016 + 0.0022 * Math.cos((u - 0.5) * Math.PI) + mais, cima + (u - 0.5) * 0.22)
    }
    pedacos.push(daqui(placa(6, 6, chapa, 0.002), 'armadura'), daqui(beira(contorno(chapa, 6, 6), 0.0011, true), 'coroa'))
    for (const v of [0.18, 0.5, 0.82]) for (const u of [0.22, 0.78]) pedacos.push(daqui(rebite(chapa(u, v, 0.0009), 0.0015), 'coroa'))
    // o cordão cruzado embaixo
    for (let i = 0; i < 4; i++) {
      const x0 = lerp(0.33, 0.274, i / 4)
      const x1 = lerp(0.33, 0.274, (i + 1) / 4)
      for (const l of [1, -1]) pedacos.push(daqui(beira([emVoltaDoBraco(s, x0, raioEm(x0) + 0.0012, baixo - l * 0.03), emVoltaDoBraco(s, x1, raioEm(x1) + 0.0012, baixo + l * 0.03)], 0.0007), 'vidro'))
    }
    // a tira da mão, com a tacha no dorso
    const naMao = `${lado}Hand`
    pedacos.push(daqui(caixa(0.011, 0.046, 0.052, 0.006, v3(s * 0.372, Y_DA_MAO + 0.002, 0)), 'palha', naMao))
    pedacos.push(daqui(rebite(v3(s * 0.372, Y_DA_MAO + 0.0255, 0), 0.0028), 'coroa', naMao))
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const COURACA = { baixo: 0.372, alto: 0.607, folga: 0.012 }
/** Onde a metade da frente encontra a de trás (o ângulo, dos dois lados): a dobradiça com as fivelas. */
const EMENDA = 1.62

/** O relevo da couraça: os peitorais, os seis gomos da barriga, o sulco do meio e o umbigo na frente; as omoplatas e o
 * sulco da espinha atrás; e a barra da frente abrindo um pouco pra fora. */
function relevoDaCouraca(a: number, y: number) {
  let r = 0
  for (const l of [1, -1]) {
    r += 0.0095 * sino(a, l * 0.36, 0.3) * sino(y, 0.567, 0.028)
    for (const meio of [0.503, 0.47, 0.437]) r += 0.0036 * sino(a, l * 0.15, 0.085) * sino(y, meio, 0.0115)
    r += 0.004 * sino(Math.abs(a), Math.PI - 0.5, 0.35) * sino(y, 0.56, 0.03) * (Math.sign(a) === l ? 1 : 0)
  }
  r -= 0.0024 * sino(a, 0, 0.05) * suave(y, 0.42, 0.45) * (1 - suave(y, 0.58, 0.6))
  r -= 0.0016 * sino(a, 0, 0.035) * sino(y, 0.415, 0.006)
  r -= 0.0015 * sino(Math.abs(a), Math.PI, 0.07) * suave(y, 0.42, 0.5)
  r += 0.006 * (1 - suave(y, COURACA.baixo, COURACA.baixo + 0.024)) * Math.max(0, Math.cos(a)) ** 2
  return r
}
const naCouraca = (a: number, y: number, mais = 0) => noTronco(a, y, COURACA.folga + relevoDaCouraca(a, y) + mais)

/** O osso de um painel da saia: a coxa do lado dele misturada com o quadril, pra acompanhar o passo. */
const ossoDaSaia = (a0: number): Osso => ({ baixo: `${Math.sin(a0) >= 0 ? 'Left' : 'Right'}UpLeg`, alto: 'Hips', y0: 0.24, y1: 0.37 })

/** A couraça de músculos em duas metades (a da frente com mais grade, pro relevo), a dobradiça dos lados com as fivelas,
 * as alças dos ombros; o arreio de couro com as seis faleras e os dois torques; o cinto com as placas e a fivela; o
 * avental de seis tiras com as tachas e os pingentes; as tiras com franja da cintura em duas camadas e a túnica por
 * baixo; e a vara de videira presa no cinto, na frente, à direita. No cavalo, sem as tiras e os painéis de trás e com o
 * resto mais curto, e sem a vara. */
export function couracaDoCenturiao(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const noQuadril = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Hips' })
  const frente: Ponto = (u, v, mais = 0) => naCouraca((u - 0.5) * 2 * EMENDA, lerp(COURACA.baixo, COURACA.alto, v), mais)
  const costas: Ponto = (u, v, mais = 0) => naCouraca(Math.PI + (u - 0.5) * 2 * (Math.PI - EMENDA), lerp(COURACA.baixo, COURACA.alto, v), mais)
  const pedacos: PedacoDaArmadura[] = [noPeito(placa(36, 26, frente, 0.0045), 'armadura'), noPeito(placa(20, 12, costas, 0.0045), 'armadura')]
  for (const metade of [frente, costas]) {
    pedacos.push(noPeito(beira(aoLongoDeU(metade, 1, 30, 0.0012), 0.0026), 'coroa'), noPeito(beira(aoLongoDeU(metade, 0, 30, 0.0012), 0.0022), 'coroa'))
  }
  // a dobradiça dos lados, com três fivelas
  for (const [l] of LADOS) {
    const a = l * EMENDA
    const fora = v3(Math.sin(a), 0, Math.cos(a))
    const ao = v3(Math.cos(a), 0, -Math.sin(a))
    pedacos.push(noPeito(placa(1, 10, (u, v) => naCouraca(a + (u - 0.5) * 0.09, lerp(COURACA.baixo + 0.004, COURACA.alto - 0.004, v), 0.0016), 0.0016), 'coroa'))
    for (const y of [0.42, 0.49, 0.56]) pedacos.push(noPeito(orientado(new THREE.BoxGeometry(0.011, 0.008, 0.0025), naCouraca(a, y, 0.0032), ao, fora), 'coroa'))
  }
  // as alças dos ombros: de frente a trás, por cima do ombro, com a beira dourada
  for (const [s] of LADOS) {
    const alca: Ponto = (u, v, mais = 0) => {
      const angulo = lerp(0.66, -0.66, v)
      const r = 0.137 + mais
      return v3(s * (0.072 + (u - 0.5) * 0.026), 0.491 + r * Math.cos(angulo), r * Math.sin(angulo))
    }
    pedacos.push(noPeito(placa(2, 10, alca, 0.0035), 'armadura'), noPeito(beira(contorno(alca, 2, 10), 0.0012, true), 'coroa'))
    for (const v of [0.2, 0.8]) pedacos.push(noPeito(rebite(alca(0.5, v, 0.0012), 0.0022), 'lamina'))
  }

  // o arreio das faleras: duas tiras de lado a lado e três em pé, as faleras nos cruzamentos e os dois torques no alto
  const LINHAS = [0.585, 0.535]
  const COLUNAS = [-0.42, 0, 0.42]
  for (const y of LINHAS) pedacos.push(noPeito(placa(16, 1, (u, v) => naCouraca(lerp(-0.62, 0.62, u), y + (v - 0.5) * 0.0085, 0.0024), 0.0015), 'palha'))
  for (const a of COLUNAS) pedacos.push(noPeito(placa(1, 8, (u, v) => naCouraca(a + (u - 0.5) * 0.08, lerp(0.527, 0.604, v), 0.0026), 0.0015), 'palha'))
  for (const y of LINHAS) {
    for (const a of COLUNAS) {
      const p = naCouraca(a, y, 0.0038)
      const n = naSuperficie((u, v) => naCouraca(u, v), a, y).n
      if (n.dot(v3(Math.sin(a), 0, Math.cos(a))) < 0) n.negate()
      for (const [geo, papel] of falera(p, n, 0.0088)) pedacos.push(noPeito(geo, papel))
    }
  }
  for (const [l] of LADOS) {
    const a = l * 0.7
    const p = naCouraca(a, 0.572, 0.004)
    const fora = v3(Math.sin(a), 0, Math.cos(a))
    const ao = v3(Math.cos(a), 0, -Math.sin(a))
    // o torque: o aro torcido aberto embaixo, com as duas pontas em bola
    pedacos.push(noPeito(orientado(new THREE.TorusGeometry(0.0078, 0.0017, 5, 16, VOLTA - 1.1).rotateZ(-Math.PI / 2 + 0.55), p, ao, fora), 'coroa'))
    for (const lado of [1, -1]) {
      const angulo = -Math.PI / 2 + lado * 0.55
      pedacos.push(noPeito(rebite(p.clone().addScaledVector(ao, 0.0078 * Math.cos(angulo)).add(v3(0, 0.0078 * Math.sin(angulo), 0)), 0.0026), 'coroa'))
    }
  }

  // o cinto com as placas e a fivela
  const folgaDoCinto = (a: number) => lerp(0.019, 0.0245, (Math.cos(a) + 1) / 2)
  pedacos.push(noQuadril(cintaNoTronco(0.368, 0.392, folgaDoCinto, { nu: 48 }), 'palha'))
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16 - 0.5) * VOLTA
    if (Math.abs(a) < 0.3) continue
    const p = noTronco(a, 0.38, folgaDoCinto(a) + 0.0016)
    pedacos.push(noQuadril(orientado(new THREE.BoxGeometry(0.0095, 0.0135, 0.002), p, v3(Math.cos(a), 0, -Math.sin(a)), v3(Math.sin(a), 0, Math.cos(a))), 'coroa'))
    pedacos.push(noQuadril(rebite(noTronco(a, 0.38, folgaDoCinto(a) + 0.0028), 0.0018), 'lamina'))
  }
  {
    const p = noTronco(0, 0.38, 0.026)
    pedacos.push(noQuadril(orientado(new THREE.BoxGeometry(0.022, 0.016, 0.003), p, v3(1, 0, 0), v3(0, 0, 1)), 'coroa'))
    pedacos.push(noQuadril(orientado(new THREE.TorusGeometry(0.0085, 0.0013, 4, 4).rotateZ(Math.PI / 4).scale(1.2, 0.85, 1), p.clone().add(v3(0, 0, 0.0018)), v3(1, 0, 0), v3(0, 0, 1)), 'lamina'))
  }

  const cavalo = tipo === 'n'
  const atras = (a0: number) => Math.cos(a0) < -0.35
  // a túnica, em oito painéis, por baixo de tudo
  for (let k = 0; k < 8; k++) {
    const a0 = ((k + 0.5) / 8) * VOLTA
    if (cavalo && atras(a0)) continue
    const pano = pontoDoPainel(a0, (Math.PI / 8) * 1.06, 0.375, cavalo ? 0.312 : 0.25, raioDoTronco(0.375) + 0.0185, atras(a0) ? 0.03 : 0.08, (u, v) => 0.0011 * Math.sin(u * Math.PI * 4) * (1 - v))
    pedacos.push({ geo: placa(6, 6, pano, 0.0025), papel: 'detalhe', osso: ossoDaSaia(a0) })
  }
  // as tiras com franja da cintura: a camada de dentro mais comprida, a de fora desencontrada e mais curta. As de trás
  // saem com a capa: o pano passaria por elas
  for (const [camada, [alto, fim, folga, abre]] of [
    [0.38, 0.278, 0.0225, 0.085],
    [0.382, 0.3, 0.027, 0.11],
  ].entries()) {
    const TIRAS = 18
    for (let k = 0; k < TIRAS; k++) {
      const a0 = ((k + 0.5 + camada * 0.5) / TIRAS) * VOLTA
      if (cavalo && atras(a0)) continue
      const osso = ossoDaSaia(a0)
      const tira = pontoDoPainel(a0, (Math.PI / TIRAS) * 0.82, alto, cavalo ? alto - 0.06 : fim, raioDoTronco(alto) + folga, atras(a0) ? abre * 0.4 : abre)
      const soSemCapa = Math.cos(a0) < -0.25
      pedacos.push({ geo: placa(1, 4, (u, v) => tira(u, lerp(0.2, 1, v)), 0.002), papel: 'palha', osso, soSemCapa }, { geo: placa(1, 1, (u, v) => tira(u, lerp(0, 0.2, v)), 0.002), papel: 'detalhe', osso, soSemCapa })
    }
  }
  // o avental: seis tiras de couro na frente, por cima das outras, cada uma com quatro tachas e o pingente na ponta
  for (let k = 0; k < 6; k++) {
    const a0 = (k - 2.5) * 0.13
    const osso = ossoDaSaia(a0)
    const baixo = cavalo ? 0.318 : 0.262
    const tira = pontoDoPainel(a0, 0.045, 0.378, baixo, raioDoTronco(0.378) + 0.034, 0.11)
    pedacos.push({ geo: placa(1, 8, tira, 0.0022), papel: 'palha', osso })
    for (const v of [0.2, 0.42, 0.64, 0.86]) pedacos.push({ geo: rebite(tira(0.5, v, 0.0012), 0.003), papel: 'coroa', osso })
    const ponta = tira(0.5, 0, 0.0012)
    const fora = v3(Math.sin(a0), 0, Math.cos(a0))
    pedacos.push({ geo: orientado(new THREE.SphereGeometry(0.0042, 8, 5).scale(0.8, 1.35, 0.5), ponta.add(v3(0, -0.004, 0)), v3(Math.cos(a0), 0, -Math.sin(a0)), fora), papel: 'coroa', osso })
  }
  // a vara de videira: nodosa, do alto do cinto até a coxa, com o pomo e a ponteira dourados e o anel no cinto
  if (!cavalo) {
    const ossoDaVara: Osso = { baixo: 'RightUpLeg', alto: 'Hips', y0: 0.24, y1: 0.37 }
    const topo = noTronco(-0.74, 0.432, 0.034)
    const pe = noTronco(-0.96, 0.262, 0.05)
    const pontos = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8
      return topo.clone().lerp(pe, t).add(v3(0.0012 * Math.sin(t * 17), 0, 0.0012 * Math.cos(t * 13)))
    })
    pedacos.push({ geo: tubo(pontos, (t) => 0.0041 + 0.0009 * Math.max(0, Math.sin(t * Math.PI * 5)) ** 6, { lados: 6, passos: 24 }), papel: 'palha', osso: ossoDaVara })
    pedacos.push({ geo: rebite(topo, 0.0058), papel: 'coroa', osso: ossoDaVara })
    const rumo = pe.clone().sub(topo).normalize()
    pedacos.push({ geo: orientado(new THREE.ConeGeometry(0.0046, 0.011, 8).rotateX(Math.PI / 2), pe, v3(1, 0, 0), rumo), papel: 'coroa', osso: ossoDaVara })
    const noCinto = topo.clone().lerp(pe, (topo.y - 0.38) / (topo.y - pe.y))
    pedacos.push({ geo: orientado(new THREE.TorusGeometry(0.0062, 0.0013, 4, 12), noCinto, v3(1, 0, 0), rumo), papel: 'coroa', osso: ossoDaVara })
  }
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** A calça de pano até o joelho com a barra de couro, o pano da canela (por baixo da greva) e a joelheira de bronze,
 * a parte de cima da greva, com a beira e a roseta. */
export function calcaDoCenturiao(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const naCoxaDe = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}UpLeg`, lado: s })
    const naPerna = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const pedacos: PedacoDaArmadura[] = [
      naCoxaDe(naCoxa(s, 0.198, 0.355, (y, a) => 0.0035 + 0.0006 * Math.sin(a * 7 + y * 90)), 'detalhe'),
      naCoxaDe(naCoxa(s, 0.199, 0.21, () => 0.0062, { nu: 24, nv: 1, espessura: 0.003 }), 'palha'),
      naPerna(cano(s, 0.1, 0.214, () => 0.056), 'detalhe'),
    ]
    const joelheira: Ponto = (u, v, mais = 0) => {
      const a = (u - 0.5) * 2 * 0.95
      const y = lerp(0.168, 0.232, v)
      const bojo = 0.012 * Math.sin(Math.PI * v) * Math.cos(a * 0.85)
      return emVoltaDaCanela(s, y, 0.0605 + bojo + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(naPerna(placa(14, 8, joelheira, 0.004), 'armadura'), naPerna(beira(contorno(joelheira, 14, 8), 0.0021, true), 'coroa'))
    // a roseta: o miolo e seis pétalas em volta
    const meio = naSuperficie((u, v) => joelheira(u, v), 0.5, 0.5)
    if (meio.n.z < 0) meio.n.negate()
    const x = v3(1, 0, 0)
    const y = new THREE.Vector3().crossVectors(meio.n, x).normalize()
    pedacos.push(naPerna(rebite(meio.p.clone().addScaledVector(meio.n, 0.0012), 0.004), 'coroa'))
    for (let k = 0; k < 6; k++) {
      const angulo = (k / 6) * VOLTA
      const p = meio.p.clone().addScaledVector(x, 0.0075 * Math.cos(angulo)).addScaledVector(y, 0.0075 * Math.sin(angulo)).addScaledVector(meio.n, 0.0004)
      pedacos.push(naPerna(orientado(new THREE.SphereGeometry(0.0034, 8, 4).scale(1, 0.6, 0.45), p, x.clone().multiplyScalar(Math.cos(angulo)).addScaledVector(y, Math.sin(angulo)), meio.n), 'coroa'))
    }
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** A parte da volta da canela que a greva cobre, pra cada lado da frente. */
const MEIA_GREVA = 0.34

/** A greva de bronze nos dois terços da frente da canela, com a aresta no meio, a beira dourada e a palmeta em cima, e
 * as duas correias de trás com as fivelas; a sandália de tiras: a sola, o fundo escuro, a tira de baixo, as travessas
 * por cima do pé, a do meio, o calcanhar e as voltas no tornozelo. */
export function botasDoCenturiao(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const x = s * 0.1
    const raioDaGreva = (a: number) => 0.0608 + 0.0042 * Math.max(0, Math.cos(a)) ** 8
    const greva: Ponto = (u, v, mais = 0) => {
      const y = lerp(0.074, 0.174, v)
      const uu = 0.5 + (u - 0.5) * 2 * MEIA_GREVA
      return emVoltaDaCanela(s, y, raioDaGreva((uu - 0.5) * VOLTA) + mais, uu)
    }
    const pedacos: PedacoDaArmadura[] = [daqui(placa(16, 8, greva, 0.0035), 'armadura'), daqui(beira(contorno(greva, 16, 8), 0.0018, true), 'coroa')]
    // a palmeta em cima da aresta: o miolo e as três folhas abrindo pra cima
    {
      const base = greva(0.5, 0.78, 0.0012)
      const n = normalPraFora(greva, 0.5, 0.78, v3(s * 0.08, 0.15, 0)).n
      pedacos.push(daqui(rebite(base, 0.003), 'coroa'))
      for (const angulo of [-0.55, 0, 0.55]) {
        const rumo = v3(Math.sin(angulo) * s, Math.cos(angulo), 0)
        pedacos.push(daqui(orientado(new THREE.SphereGeometry(0.0046, 8, 4).scale(0.42, 1, 0.4), base.clone().addScaledVector(rumo, 0.0065), rumo.clone().cross(n), n), 'coroa'))
      }
    }
    // as correias de trás, com as fivelas nas beiras da greva
    for (const y of [0.098, 0.152]) {
      pedacos.push(daqui(placa(8, 1, (u, v) => emVoltaDaCanela(s, y + (v - 0.5) * 0.008, 0.0604, 0.5 + MEIA_GREVA + u * (1 - 2 * MEIA_GREVA)), 0.002), 'palha'))
      for (const l of [1, -1]) {
        const p = emVoltaDaCanela(s, y, 0.0628, 0.5 + l * MEIA_GREVA)
        const fora = v3(Math.sin(l * MEIA_GREVA * VOLTA), 0, Math.cos(l * MEIA_GREVA * VOLTA))
        pedacos.push(daqui(orientado(new THREE.TorusGeometry(0.0042, 0.0011, 4, 4).rotateZ(Math.PI / 4), p, v3(0, 1, 0).cross(fora), fora), 'coroa'))
      }
    }
    // a sandália
    pedacos.push(
      daqui(caixa(0.104, 0.01, 0.15, 0.004, v3(x, 0.005, 0.022)), 'vidro'),
      daqui(caixa(0.097, 0.049, 0.139, 0.016, v3(x, 0.028, 0.022)), 'vidro'),
      daqui(caixa(0.101, 0.014, 0.146, 0.006, v3(x, 0.013, 0.022)), 'palha'),
      daqui(caixa(0.1, 0.05, 0.03, 0.015, v3(x, 0.028, -0.034)), 'palha'),
      daqui(caixa(0.013, 0.004, 0.1, 0.0015, v3(x, 0.0535, 0.032)), 'palha'),
    )
    for (const z of [0.0, 0.026, 0.052, 0.078]) pedacos.push(daqui(caixa(0.1, 0.05, 0.0065, 0.015, v3(x, 0.028, z)), 'palha'))
    for (const y of [0.061, 0.069]) pedacos.push(daqui(cano(s, y - 0.0028, y + 0.0028, () => 0.0588, { nu: 20, nv: 1, espessura: 0.002 }), 'palha'))
    return pedacos
  })
}
