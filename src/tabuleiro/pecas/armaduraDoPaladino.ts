import * as THREE from 'three'
import { fio, LADOS, lerp, naSuperficie, noLugar, placa, raioDoTronco, TRONCO, v3, VOLTA, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import {
  aoLongoDeU,
  aoLongoDeV,
  caixa,
  cano,
  cintaNoTronco,
  cupula,
  emVoltaDaCanela,
  emVoltaDaCoxa,
  emVoltaDoBraco,
  fivela,
  naCoxa,
  noTronco,
  orientado,
  ossoDoPainel,
  PESCOCO,
  ponta,
  pontoDoPainel,
  punho,
  rebite,
  uDeCimaDoBraco,
  volta,
  Y_DA_MAO,
} from './formasDeArmadura'

// A armadura do Paladino (pedido do usuário, 25/12: "uma armadura de paladino"; o desenho é nosso, do cavaleiro sagrado
// de armadura inteira, sem nada de outro jogo). O elmo fechado com a viseira em quilha, as frestas acesas, os respiros, a
// testeira dourada com as flores-de-lis e a pedra, a crista e as asas douradas nas têmporas, e o gorjal; as ombreiras
// grandes de três lâminas com a gola alta e o sol; os braçais com o sol, a cotoveleira de leque e a manopla de punho em
// ponta; a couraça com a quilha e o sol no peito (e nas costas), a placa de baixo em ogiva, as faldas, os coxotes
// pendurados, o tabardo na frente e atrás, o cinto e o livro de orações na corrente; os coxotes de duas lâminas e a
// joelheira com o leque e o sol; as grevas com o sol e os sapatos de lâminas com o bico. O manto é a parte `capa`
// (capa.ts, `paladino`). As cores são os papéis: as placas na armadura, o pano no detalhe, os frisos, as asas e os sóis
// na coroa, as pedras no brilho, o couro na palha, as frestas no vidro e os rebites na lâmina.

type Geo = THREE.BufferGeometry
type Ponto = (u: number, v: number, mais?: number) => THREE.Vector3
const naCabeca = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
const suave = THREE.MathUtils.smoothstep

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

/** O sol dourado deitado numa superfície: o disco com o anel, os raios (um comprido e um curto) e a pedra acesa no
 * meio. `x` é um rumo na superfície e `normal`, pra fora. */
function solDourado(centro: THREE.Vector3, x: THREE.Vector3, normal: THREE.Vector3, raio: number, raios = 12): [Geo, Papel][] {
  const n = normal.clone().normalize()
  const xx = x.clone().addScaledVector(n, -x.dot(n)).normalize()
  const y = new THREE.Vector3().crossVectors(n, xx)
  const pedacos: [Geo, Papel][] = [
    [orientado(new THREE.CylinderGeometry(raio, raio, 0.0024, 24).rotateX(Math.PI / 2), centro.clone().addScaledVector(n, 0.0012), xx, n), 'coroa'],
    [orientado(new THREE.TorusGeometry(raio * 0.74, raio * 0.09, 4, 24), centro.clone().addScaledVector(n, 0.0026), xx, n), 'coroa'],
    [orientado(new THREE.SphereGeometry(raio * 0.48, 12, 8).scale(1, 1, 0.5), centro.clone().addScaledVector(n, 0.0026), xx, n), 'brilho'],
  ]
  for (let k = 0; k < raios; k++) {
    const angulo = (k / raios) * VOLTA
    const rumo = xx.clone().multiplyScalar(Math.cos(angulo)).addScaledVector(y, Math.sin(angulo))
    const comprido = k % 2 === 0
    pedacos.push([ponta(raio * (comprido ? 0.2 : 0.16), raio * (comprido ? 0.85 : 0.55), centro.clone().addScaledVector(rumo, raio * 0.92).addScaledVector(n, 0.0012), rumo, 4), 'coroa'])
  }
  return pedacos
}

/** A asa em leque da cotoveleira e da joelheira: o meio disco aberto pra `frente`, com as nervuras, a beira dourada e o
 * botão no meio. `fora` é a normal dele. */
function leque(centro: THREE.Vector3, frente: THREE.Vector3, fora: THREE.Vector3, raio: number): [Geo, Papel][] {
  const z = fora.clone().normalize()
  const x = frente.clone().addScaledVector(z, -frente.dot(z)).normalize()
  const y = new THREE.Vector3().crossVectors(z, x)
  const pedacos: [Geo, Papel][] = [
    [orientado(new THREE.CylinderGeometry(raio, raio, 0.003, 18, 1, false, 0, Math.PI).rotateX(Math.PI / 2), centro.clone(), x, z), 'armadura'],
    [orientado(new THREE.TorusGeometry(raio, 0.0015, 4, 16, Math.PI).rotateZ(-Math.PI / 2), centro.clone().addScaledVector(z, 0.0016), x, z), 'coroa'],
    [rebite(centro.clone().addScaledVector(z, 0.002), 0.0034), 'coroa'],
  ]
  for (let k = 0; k < 5; k++) {
    const t = -Math.PI / 2 + ((k + 0.5) / 5) * Math.PI
    const rumo = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t))
    const em = (r: number) => centro.clone().addScaledVector(rumo, r).addScaledVector(z, 0.0021)
    pedacos.push([fio([em(raio * 0.2), em(raio * 0.86)], 0.0011), 'coroa'])
  }
  return pedacos
}

// --- a cabeça ----------------------------------------------------------------------------------------
const ELMO = { centro: 0.705, raio: 0.088, faixa: 0.732, fendas: 0.707 }

/** O elmo fechado e o gorjal. Recebe a boca do chapéu da peça ([y, raio]): o alto abre nela, pra o que diz qual peça é
 * sair por ali; sem ela (o expositor), fecha. Cobre o rosto: os olhos acesos aparecem nas frestas da viseira. */
export function elmoDoPaladino(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { centro: ELMO.centro, raio: ELMO.raio, fechada: 0.096, abreEmbaixo: -0.12 })
  // a borda de baixo: mais baixa no queixo, mais alta na nuca
  const baixo = (a: number) => lerp(0.628, 0.616, (Math.cos(a) + 1) / 2)
  // a viseira: o rosto sai pra frente, com a quilha no meio, e some em cima e dos lados
  const viseira = (a: number, y: number) => {
    const frente = Math.max(0, Math.cos(a)) ** 3
    return frente * (0.006 + 0.006 * Math.exp(-((a / 0.11) ** 2))) * suave(y, 0.62, 0.645) * (1 - suave(y, 0.718, 0.742))
  }
  const naCasca = (a: number, y: number, mais = 0) => {
    const r = c.raioEm(y) + viseira(a, y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const casca: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    return naCasca(a, lerp(baixo(a), c.yDoAlto, v), mais)
  }
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(64, 20, casca, 0.005, true), 'armadura')]
  pedacos.push(naCabeca(fio(volta(casca, 0, 72, 0.0015), 0.0032, true), 'coroa'))
  if (boca) pedacos.push(naCabeca(fio(volta(casca, 1, 48, 0.001), 0.0022, true), 'coroa'))

  // a beira da viseira (por cima e dos lados), a quilha dourada e os pinos da viseira com a roseta
  const LADO_DA_VISEIRA = 1.35
  const beira = [
    ...Array.from({ length: 6 }, (_, i) => naCasca(-LADO_DA_VISEIRA, lerp(baixo(-LADO_DA_VISEIRA) + 0.004, 0.724, i / 5), 0.0012)),
    ...Array.from({ length: 24 }, (_, i) => naCasca(lerp(-LADO_DA_VISEIRA, LADO_DA_VISEIRA, (i + 1) / 25), 0.724, 0.0012)),
    ...Array.from({ length: 6 }, (_, i) => naCasca(LADO_DA_VISEIRA, lerp(0.724, baixo(LADO_DA_VISEIRA) + 0.004, i / 5), 0.0012)),
  ]
  pedacos.push(naCabeca(fio(beira, 0.0018), 'coroa'))
  pedacos.push(naCabeca(fio(Array.from({ length: 10 }, (_, i) => naCasca(0, lerp(0.626, 0.718, i / 9), 0.0008)), 0.0017), 'coroa'))
  for (const s of [1, -1]) {
    const a = s * LADO_DA_VISEIRA
    const p = naCasca(a, 0.705, 0.0015)
    const fora = v3(Math.sin(a), 0, Math.cos(a))
    pedacos.push(
      naCabeca(orientado(new THREE.CylinderGeometry(0.0078, 0.0078, 0.0025, 16).rotateX(Math.PI / 2), p, v3(Math.cos(a), 0, -Math.sin(a)), fora), 'coroa'),
      naCabeca(rebite(p.clone().addScaledVector(fora, 0.0016), 0.0032), 'lamina'),
    )
  }

  // as frestas dos olhos, puxadas pra cima nos cantos de fora, com os olhos acesos dentro, e os respiros de cada lado
  for (const [s] of LADOS) {
    pedacos.push(naCabeca(placa(12, 1, (u, v) => naCasca(s * lerp(0.1, 0.68, u), ELMO.fendas + 0.006 * u + (v - 0.5) * 0.0085, 0.0007), 0.0012), 'vidro'))
    const a = s * 0.36
    pedacos.push(naCabeca(noLugar(new THREE.SphereGeometry(0.0072, 12, 6), naCasca(a, ELMO.fendas + 0.0028, 0.0012), [0, a, s * 0.12], [1, 0.34, 0.3]), 'brilho'))
    for (const a0 of [0.3, 0.42, 0.54]) pedacos.push(naCabeca(placa(1, 4, (u, v) => naCasca(s * (a0 + (u - 0.5) * 0.035), lerp(0.642, 0.668, v), 0.0007), 0.0012), 'vidro'))
  }

  // a testeira dourada com a pedra na frente e as flores-de-lis em cima
  pedacos.push(naCabeca(placa(72, 1, (u, v) => naCasca((u - 0.5) * VOLTA, lerp(ELMO.faixa - 0.005, ELMO.faixa + 0.005, v), 0.0018), 0.002, true), 'coroa'))
  pedacos.push(
    naCabeca(orientado(new THREE.SphereGeometry(0.0062, 12, 8).scale(1, 1, 0.55), naCasca(0, ELMO.faixa, 0.0036), v3(1, 0, 0), v3(0, 0, 1)), 'brilho'),
    naCabeca(orientado(new THREE.TorusGeometry(0.0068, 0.0013, 4, 16), naCasca(0, ELMO.faixa, 0.0034), v3(1, 0, 0), v3(0, 0, 1)), 'coroa'),
  )
  for (const a of [0, 0.75, -0.75, 2.5, -2.5, Math.PI]) {
    const grande = a === 0 ? 1.35 : 1
    const base = naCasca(a, ELMO.faixa + 0.004 + (a === 0 ? 0.0035 : 0), 0.0018)
    const fora = v3(Math.sin(a), 0, Math.cos(a))
    const lado = v3(Math.cos(a), 0, -Math.sin(a))
    const cima = v3(0, 1, 0).addScaledVector(fora, 0.25)
    pedacos.push(naCabeca(ponta(0.0042 * grande, 0.012 * grande, base, cima, 4), 'coroa'))
    for (const l of [1, -1]) pedacos.push(naCabeca(ponta(0.0026 * grande, 0.0075 * grande, base, cima.clone().addScaledVector(lado, 0.85 * l).addScaledVector(fora, 0.2), 4), 'coroa'))
  }
  // a crista: da testeira até o alto, na frente e atrás
  if (c.yDoAlto - ELMO.faixa > 0.012) {
    for (const a of [0, Math.PI]) pedacos.push(naCabeca(fio(Array.from({ length: 10 }, (_, i) => naCasca(a, lerp(ELMO.faixa + 0.007, c.yDoAlto - 0.002, i / 9), 0.0025)), 0.0026), 'coroa'))
  }

  // as asas nas têmporas: as penas compridas douradas, abertas pra trás e pra cima, as de cima de prata, e o botão
  for (const [s] of LADOS) {
    const a = s * 1.85
    const fora = v3(Math.sin(a), 0, Math.cos(a))
    const atras = v3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(s)
    const cima = v3(0, 1, 0)
    const raiz = naCasca(a, 0.72, 0.004)
    const pena = (angulo: number, comprimento: number, largura: number, afasta: number, papel: Papel) => {
      const d = atras.clone().multiplyScalar(Math.cos(angulo)).addScaledVector(cima, Math.sin(angulo)).addScaledVector(fora, 0.28).normalize()
      const w = new THREE.Vector3().crossVectors(fora, d).normalize()
      const base = raiz.clone().addScaledVector(fora, afasta)
      pedacos.push(naCabeca(placa(8, 2, (u, v) => base.clone().addScaledVector(d, comprimento * u).addScaledVector(w, largura * Math.sin(Math.PI * Math.min(1, u ** 0.7 + 0.04)) * (2 * v - 1)), 0.0018), papel))
    }
    ;[
      [0.2, 0.052],
      [0.5, 0.064],
      [0.8, 0.073],
      [1.08, 0.075],
      [1.34, 0.066],
    ].forEach(([angulo, comprimento], k) => pena(angulo, comprimento, 0.0095, 0.0013 * k, 'coroa'))
    ;[0.42, 0.78, 1.14].forEach((angulo) => pena(angulo, 0.034, 0.0078, 0.0082, 'armadura'))
    pedacos.push(
      naCabeca(orientado(new THREE.CylinderGeometry(0.011, 0.011, 0.003, 16).rotateX(Math.PI / 2), raiz.clone().addScaledVector(fora, 0.0098), atras, fora), 'coroa'),
      naCabeca(orientado(new THREE.SphereGeometry(0.0055, 10, 6).scale(1, 1, 0.55), raiz.clone().addScaledVector(fora, 0.0118), atras, fora), 'brilho'),
    )
  }

  // o gorjal: duas lâminas em volta do pescoço (mais altas dos lados, por cima da bola do ombro), com a beira e os rebites
  const baixoDoGorjal = (a: number) => lerp(0.616, 0.597, Math.cos(a) ** 2)
  const raioDoGorjal = (y: number) => (y <= 0.612 ? raioDoTronco(y) + 0.013 : lerp(raioDoTronco(0.612) + 0.013, 0.079, Math.min(1, (y - 0.612) / 0.024)))
  const gorjal =
    (de: number, ate: (a: number) => number, mais: number): Ponto =>
    (u, v, m = 0) => {
      const a = (u - 0.5) * VOLTA
      const y = lerp(baixoDoGorjal(a) + de, ate(a), v)
      const r = raioDoGorjal(y) + mais + m
      return v3(Math.sin(a) * r, y, Math.cos(a) * r)
    }
  const debaixo = gorjal(0, (a) => baixoDoGorjal(a) + 0.014, 0.003)
  const decima = gorjal(0.011, () => 0.636, 0)
  pedacos.push(
    { geo: placa(56, 6, decima, 0.003, true), papel: 'armadura', osso: PESCOCO },
    { geo: placa(56, 2, debaixo, 0.003, true), papel: 'armadura', osso: PESCOCO },
    { geo: fio(volta(debaixo, 0, 64, 0.0014), 0.0024, true), papel: 'coroa', osso: PESCOCO },
    { geo: fio(volta(decima, 0, 64, 0.0012), 0.0018, true), papel: 'coroa', osso: PESCOCO },
  )
  for (let i = 0; i < 12; i++) pedacos.push({ geo: rebite(debaixo((i + 0.5) / 12, 0.5, 0.0016), 0.0019), papel: 'lamina', osso: PESCOCO })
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

/** As ombreiras grandes: a placa de cima e duas lâminas por baixo, cada uma com a beira dourada, os rebites e o friso; o
 * sol virado pra frente e pra fora; a gola alta em pé do lado do pescoço; e a placa do braço em duas lâminas (no osso
 * do braço). */
export function ombreirasDoPaladino(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const noOmbro = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const pedacos: PedacoDaArmadura[] = []
    const centro = v3(s * 0.112, 0.566, 0)
    const LAMINAS: [number, number, number][] = [
      [0, 0.62, 0.062],
      [0.56, 0.82, 0.064],
      [0.76, 1.02, 0.0665],
    ]
    const principal: Ponto = (u, vv, mais = 0) => naOmbreira(s, u, lerp(0, 0.62, vv), 0.062 + 0.006 * vv + mais)
    for (const [k, [v0, v1, r0]] of LAMINAS.entries()) {
      const lamina: Ponto = (u, vv, mais = 0) => naOmbreira(s, u, lerp(v0, v1, vv), r0 + 0.006 * vv + mais)
      pedacos.push(noOmbro(placa(32, k ? 4 : 10, lamina, 0.004, true), 'armadura'), noOmbro(fio(volta(lamina, 1, 40, 0.001), 0.0025, true), 'coroa'))
      if (k) for (let i = 0; i < 10; i++) pedacos.push(noOmbro(rebite(lamina((i + 0.5) / 10, 0.55, 0.0012), 0.0019), 'lamina'))
    }
    // o friso de dentro da placa de cima
    pedacos.push(noOmbro(fio(volta(principal, 0.82, 40, 0.0011), 0.0013, true), 'coroa'))
    // o sol, virado pra frente e pra fora
    const uDoSol = ((s * 0.55) / VOLTA + 1) % 1
    const sol = normalPraFora(principal, uDoSol, 0.42, centro)
    for (const [geo, papel] of solDourado(sol.p, v3(0, 1, 0), sol.n, 0.0125)) pedacos.push(noOmbro(geo, papel))
    // a gola alta: em pé do lado do pescoço, saindo de dentro da ombreira, mais alta no meio
    const gola: Ponto = (u, v, mais = 0) => {
      const phi = lerp(-0.42, 0.42, u)
      const topo = 0.638 + 0.014 * Math.cos((phi / 0.42) * (Math.PI / 2))
      const r = 0.104 + 0.012 * v + mais
      return v3(s * r * Math.cos(phi), lerp(0.612, topo, v), r * Math.sin(phi))
    }
    pedacos.push(noOmbro(placa(16, 4, gola, 0.0035), 'armadura'), noOmbro(fio(aoLongoDeU(gola, 1, 16, 0.0012), 0.0022), 'coroa'))
    for (const u of [0.2, 0.5, 0.8]) pedacos.push(noOmbro(rebite(gola(u, 0.62, 0.0022), 0.0018), 'lamina'))

    // a placa do braço, em duas lâminas, com os anéis dourados
    const noBraco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Arm`, lado: s })
    for (const [x0, x1, r] of [
      [0.15, 0.192, 0.0435],
      [0.188, 0.232, 0.0455],
    ]) {
      pedacos.push(noBraco(punho(s, x0, x1, r, r + 0.001, { espessura: 0.0035, nu: 22, nv: 3 }), 'armadura'))
      pedacos.push(noBraco(fio(Array.from({ length: 22 }, (_, i) => emVoltaDoBraco(s, x1, r + 0.0012, i / 22)), 0.0018, true), 'coroa'))
    }
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** Os braçais fechados com a aresta de cima, os anéis dourados, as dobradiças embaixo e o sol; a cotoveleira com o
 * leque; a manopla de punho largo com a ponta de cima, a beira dourada e a pedra; as lâminas no dorso da mão e os nós
 * dourados. A mão de sempre continua por baixo. */
export function manoplasDoPaladino(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const cima = uDeCimaDoBraco(s)
    const raioEm = (x: number) => lerp(0.041, 0.046, (0.33 - x) / (0.33 - 0.24))
    const aresta = (u: number) => {
      const d = Math.abs(((u - cima + 1.5) % 1) - 0.5)
      return 0.003 * Math.exp(-((d / 0.06) ** 2))
    }
    const pedacos: PedacoDaArmadura[] = [daqui(punho(s, 0.33, 0.24, 0.041, 0.046, { espessura: 0.0035, nu: 24, nv: 6, relevo: (u) => aresta(u) }), 'armadura')]
    for (const x of [0.33, 0.24]) pedacos.push(daqui(fio(Array.from({ length: 24 }, (_, i) => emVoltaDoBraco(s, x, raioEm(x) + aresta(i / 24) + 0.0012, i / 24)), 0.0021, true), 'coroa'))
    pedacos.push(daqui(fio(Array.from({ length: 8 }, (_, i) => { const x = lerp(0.324, 0.302, i / 7); return emVoltaDoBraco(s, x, raioEm(x) + 0.0038, cima) }), 0.0014), 'coroa'))
    pedacos.push(daqui(fio(Array.from({ length: 8 }, (_, i) => { const x = lerp(0.268, 0.246, i / 7); return emVoltaDoBraco(s, x, raioEm(x) + 0.0038, cima) }), 0.0014), 'coroa'))
    for (const x of [0.25, 0.27, 0.29, 0.31]) pedacos.push(daqui(rebite(emVoltaDoBraco(s, x, raioEm(x) + 0.001, (cima + 0.5) % 1), 0.0022), 'lamina'))
    // o sol em cima do braçal
    {
      const x = 0.285
      const p = emVoltaDoBraco(s, x, raioEm(x) + 0.0032, cima)
      for (const [geo, papel] of solDourado(p, v3(s, 0, 0), p.clone().sub(v3(s * x, Y_DA_MAO, 0)).setX(0), 0.0105, 10)) pedacos.push(daqui(geo, papel))
    }
    // a cotoveleira: a concha na ponta do cotovelo e o leque do lado de fora, aberto pra dobra do braço
    const atras = s > 0 ? 0 : 1
    const eixo = v3(s * 0.236, Y_DA_MAO, 0)
    const pontaDoCotovelo = emVoltaDoBraco(s, 0.236, 0.046, atras)
    const foraDaPonta = pontaDoCotovelo.clone().sub(eixo).setX(0).normalize()
    pedacos.push(
      daqui(orientado(new THREE.SphereGeometry(0.02, 14, 7, 0, VOLTA, 0, Math.PI / 2).rotateX(Math.PI / 2), pontaDoCotovelo, v3(1, 0, 0), foraDaPonta), 'armadura'),
      daqui(orientado(new THREE.TorusGeometry(0.02, 0.0018, 5, 18), pontaDoCotovelo, v3(1, 0, 0), foraDaPonta), 'coroa'),
      daqui(rebite(pontaDoCotovelo.clone().addScaledVector(foraDaPonta, 0.02), 0.0028), 'coroa'),
    )
    const naAsa = emVoltaDoBraco(s, 0.236, 0.052, cima)
    const dobra = emVoltaDoBraco(s, 0.236, 1, (atras + 0.5) % 1).sub(eixo).setX(0).normalize()
    for (const [geo, papel] of leque(naAsa, dobra, naAsa.clone().sub(eixo).setX(0), 0.022)) pedacos.push(daqui(geo, papel))
    // a manopla: o punho largo com a ponta em cima, a beira dourada e a pedra
    pedacos.push(
      daqui(punho(s, 0.352, 0.318, 0.058, 0.046, { espessura: 0.0035, nu: 22, nv: 2 }), 'armadura'),
      daqui(fio(Array.from({ length: 24 }, (_, i) => emVoltaDoBraco(s, 0.352, 0.0592, i / 24)), 0.0025, true), 'coroa'),
    )
    const pontaDoPunho: Ponto = (u, v, mais = 0) => {
      const x = lerp(0.32, 0.294, v)
      return emVoltaDoBraco(s, x, raioEm(x) + 0.0048 + 0.001 * (1 - v) + mais, cima + (u - 0.5) * 0.32 * (1 - v * 0.92))
    }
    pedacos.push(daqui(placa(6, 4, pontaDoPunho, 0.0028), 'armadura'), daqui(fio([...aoLongoDeV(pontaDoPunho, 0, 4, 0.001), ...aoLongoDeV(pontaDoPunho, 1, 4, 0.001, 1, 0).slice(1)], 0.0017), 'coroa'))
    {
      const p = emVoltaDoBraco(s, 0.337, 0.0545, cima)
      const n = p.clone().sub(v3(s * 0.337, Y_DA_MAO, 0)).setX(0)
      pedacos.push(
        daqui(orientado(new THREE.SphereGeometry(0.0058, 10, 6).scale(1, 1, 0.55), p, v3(s, 0, 0), n), 'brilho'),
        daqui(orientado(new THREE.TorusGeometry(0.0064, 0.0013, 4, 14), p, v3(s, 0, 0), n), 'coroa'),
      )
    }
    // as lâminas no dorso da mão, a barra dos nós e os nós dourados
    const naMao = `${lado}Hand`
    for (const [k, x] of [0.357, 0.37, 0.383].entries()) {
      pedacos.push(daqui(caixa(0.016, 0.006, 0.047 - k * 0.002, 0.0025, v3(s * x, Y_DA_MAO + 0.021 + k * 0.0006, 0)), 'armadura', naMao))
      pedacos.push(daqui(caixa(0.0024, 0.0024, 0.047 - k * 0.002, 0.001, v3(s * (x + 0.0075), Y_DA_MAO + 0.0236 + k * 0.0006, 0)), 'coroa', naMao))
    }
    for (const z of [-0.016, -0.0055, 0.0055, 0.016]) pedacos.push(daqui(rebite(v3(s * 0.393, Y_DA_MAO + 0.025, z), 0.0024), 'coroa', naMao))
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const COURACA = { baixo: 0.388, alto: 0.606, folga: 0.013 }

/** A folga da couraça em cada ponto: a quilha no meio do peito e o bojo da frente. */
const folgaDaCouraca = (a: number, y: number) => {
  const frente = Math.max(0, Math.cos(a))
  const quilha = 0.006 * Math.exp(-((a / 0.16) ** 2)) * suave(y, 0.39, 0.45) * (1 - suave(y, 0.57, 0.606))
  const bojo = 0.008 * frente ** 2 * Math.sin(Math.PI * suave(y, 0.4, 0.6))
  return COURACA.folga + quilha + bojo
}
const naCouraca = (a: number, y: number, mais = 0) => noTronco(a, y, folgaDaCouraca(a, y) + mais)

/** O sol no peito (ou nas costas, `meio` π): o disco, o anel e os raios deitados na couraça e a pedra acesa no meio. */
function solNaCouraca(meio: number, y0: number, tamanho: number): [Geo, Papel][] {
  const lado = Math.cos(meio) > 0 ? 1 : -1
  const r0 = raioDoTronco(y0) + folgaDaCouraca(meio, y0)
  const em = (x: number, y: number, mais: number) => naCouraca(meio + (lado * x) / r0, y0 + y, mais)
  const disco = tamanho * 0.42
  const pedacos: [Geo, Papel][] = [[placa(24, 2, (u, v) => em(Math.cos(u * VOLTA) * disco * v, Math.sin(u * VOLTA) * disco * v, 0.0016), 0.0018), 'coroa']]
  pedacos.push([fio(Array.from({ length: 28 }, (_, i) => em(Math.cos((i / 28) * VOLTA) * disco * 1.05, Math.sin((i / 28) * VOLTA) * disco * 1.05, 0.0026)), 0.0014, true), 'coroa'])
  const RAIOS = 16
  for (let k = 0; k < RAIOS; k++) {
    const angulo = (k / RAIOS) * VOLTA + Math.PI / 2
    const ate = k % 2 === 0 ? tamanho : tamanho * 0.72
    const meia = (k % 2 === 0 ? 0.0044 : 0.0033) * (tamanho / 0.04)
    const c = Math.cos(angulo)
    const sn = Math.sin(angulo)
    pedacos.push([
      placa(
        5,
        1,
        (u, v) => {
          const r = lerp(disco * 1.15, ate, u)
          const w = lerp(meia, 0.0004, u) * (2 * v - 1)
          return em(c * r - sn * w, sn * r + c * w, 0.0016)
        },
        0.0016,
      ),
      'coroa',
    ])
  }
  const n = naSuperficie((u, v) => em((u - 0.5) * 0.02, (v - 0.5) * 0.02, 0), 0.5, 0.5).n
  if (n.z * lado < 0) n.negate()
  pedacos.push([orientado(new THREE.SphereGeometry(disco * 0.55, 12, 8).scale(1, 1, 0.55), em(0, 0, 0.003), v3(lado, 0, 0), n), 'brilho'])
  return pedacos
}

/** A couraça com a quilha e o bojo, a beira de cima e de baixo, os sóis no peito e nas costas e a placa de baixo em
 * ogiva; as três faldas abrindo no quadril; o cinto com a fivela e as tachas e o livro de orações pendurado na corrente
 * do lado esquerdo; os coxotes de duas lâminas sobre as coxas e o tabardo aberto no meio, na frente e atrás. No
 * cavalo, sem o tabardo de trás e com o resto mais curto; com a capa, também sem o de trás. */
export function couracaDoPaladino(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const noQuadril = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Hips' })
  const couraca: Ponto = (u, v, mais = 0) => naCouraca((u - 0.5) * VOLTA, lerp(COURACA.baixo, COURACA.alto, v), mais)
  const pedacos: PedacoDaArmadura[] = [
    noPeito(placa(56, 18, couraca, 0.005, true), 'armadura'),
    noPeito(fio(volta(couraca, 1, 64, 0.0016), 0.0035, true), 'coroa'),
    noPeito(fio(volta(couraca, 0, 64, 0.0016), 0.003, true), 'coroa'),
  ]
  // a quilha dourada do peito e a aresta das costas
  pedacos.push(noPeito(fio(Array.from({ length: 9 }, (_, i) => naCouraca(0, lerp(0.565, 0.6, i / 8), 0.001)), 0.0016), 'coroa'))
  pedacos.push(noPeito(fio(Array.from({ length: 12 }, (_, i) => naCouraca(Math.PI, lerp(0.395, 0.6, i / 11), 0.001)), 0.0016), 'armadura'))
  for (const [geo, papel] of solNaCouraca(0, 0.535, 0.04)) pedacos.push(noPeito(geo, papel))
  for (const [geo, papel] of solNaCouraca(Math.PI, 0.52, 0.034)) pedacos.push(noPeito(geo, papel))

  // a placa de baixo, em ogiva: a ponta sobe no meio, por cima da couraça, com a beira dourada e os rebites
  const LARGURA = 1.25
  const placaDeBaixo: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * 2 * LARGURA
    const topo = 0.45 + 0.038 * Math.cos((a / LARGURA) * (Math.PI / 2)) ** 1.5
    return naCouraca(a, lerp(COURACA.baixo, topo, v), 0.0042 + mais)
  }
  pedacos.push(noPeito(placa(26, 5, placaDeBaixo, 0.0035), 'armadura'))
  pedacos.push(noPeito(fio(aoLongoDeU(placaDeBaixo, 1, 26, 0.001), 0.0022), 'coroa'), noPeito(fio(aoLongoDeU(placaDeBaixo, 0.72, 26, 0.0011, 0.12, 0.88), 0.0012), 'coroa'))
  for (const u of [0.04, 0.96]) for (const v of [0.25, 0.65]) pedacos.push(noPeito(rebite(placaDeBaixo(u, v, 0.0012), 0.0021), 'lamina'))

  // as faldas: três lâminas abrindo pra baixo, com a beira dourada; atrás abrem menos e o cinto fica mais justo, pra
  // capa não passar por eles
  const naFrente = (a: number) => (Math.cos(a) + 1) / 2
  for (const [y0, y1] of [
    [0.372, 0.392],
    [0.356, 0.376],
    [0.34, 0.36],
  ]) {
    const falda: Ponto = (u, v, mais = 0) => {
      const a = (u - 0.5) * VOLTA
      const y = lerp(y0, y1, v)
      return noTronco(a, y, COURACA.folga + 0.002 + 0.002 * naFrente(a) + (0.392 - y) * lerp(0.08, 0.25, naFrente(a)) + mais)
    }
    pedacos.push(noQuadril(placa(48, 2, falda, 0.0035, true), 'armadura'), noQuadril(fio(volta(falda, 0, 56, 0.0012), 0.002, true), 'coroa'))
  }

  // o cinto com a fivela dourada e as tachas
  const folgaDoCinto = (a: number) => lerp(0.0185, 0.024, naFrente(a))
  pedacos.push(noQuadril(cintaNoTronco(0.378, 0.391, folgaDoCinto, { nu: 48 }), 'palha'))
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10 - 0.5) * VOLTA
    if (Math.abs(a) > 0.35) pedacos.push(noQuadril(rebite(noTronco(a, 0.3845, folgaDoCinto(a) + 0.0022), 0.0022), 'coroa'))
  }
  {
    const a = 0.12
    const naFivela = noTronco(a, 0.3845, 0.028)
    const n = v3(Math.sin(a), 0, Math.cos(a))
    const x = v3(Math.cos(a), 0, -Math.sin(a))
    pedacos.push(noQuadril(orientado(fivela(0.0095, 0.0024), naFivela, x, n), 'coroa'), noQuadril(orientado(new THREE.BoxGeometry(0.0026, 0.016, 0.003), naFivela.clone().addScaledVector(n, 0.001), x, n), 'coroa'))
  }

  // o livro de orações do lado esquerdo, pendurado do cinto na corrente: a capa de couro com os cantos e a cruz dourados,
  // as folhas e o fecho
  {
    const a = 1.15
    const osso = ossoDoPainel(a)
    const fora = v3(Math.sin(a), 0, Math.cos(a))
    const lado = v3(Math.cos(a), 0, -Math.sin(a))
    const doCinto = noTronco(a, 0.379, 0.027)
    const centro = noTronco(a, 0.3, 0.06)
    const topo = centro.clone().add(v3(0, 0.019, 0))
    for (let k = 0; k < 5; k++) {
      const p = doCinto.clone().lerp(topo, (k + 0.5) / 5)
      pedacos.push({ geo: orientado(new THREE.TorusGeometry(0.0034, 0.0008, 4, 10), p, v3(0, 1, 0), k % 2 ? fora : lado), papel: 'coroa', osso })
    }
    const caixaNoLivro = (l: number, h: number, f: number, onde: THREE.Vector3) => orientado(new THREE.BoxGeometry(l, h, f), onde, lado, fora)
    pedacos.push(
      { geo: caixaNoLivro(0.031, 0.038, 0.0125, centro), papel: 'detalhe', osso },
      { geo: caixaNoLivro(0.0322, 0.034, 0.0095, centro.clone().addScaledVector(lado, 0.0006)), papel: 'armadura', osso },
      { geo: caixaNoLivro(0.0026, 0.016, 0.0012, centro.clone().addScaledVector(fora, 0.0068)), papel: 'coroa', osso },
      { geo: caixaNoLivro(0.012, 0.0026, 0.0012, centro.clone().addScaledVector(fora, 0.0068).add(v3(0, 0.003, 0))), papel: 'coroa', osso },
      { geo: caixaNoLivro(0.004, 0.012, 0.014, centro.clone().addScaledVector(lado, 0.0165)), papel: 'coroa', osso },
    )
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) pedacos.push({ geo: caixaNoLivro(0.006, 0.006, 0.0136, centro.clone().addScaledVector(lado, dx * 0.0135).add(v3(0, dy * 0.0165, 0))), papel: 'coroa', osso })
  }

  // os coxotes: duas lâminas penduradas das faldas sobre cada coxa, com a beira dourada e os rebites
  const cavalo = tipo === 'n'
  for (const a0 of [0.76, -0.76]) {
    const osso = ossoDoPainel(a0)
    const ate = cavalo ? 0.31 : 0.262
    for (const [k, [alto, baixo]] of [
      [0.346, 0.3],
      [0.305, ate],
    ].entries()) {
      if (baixo >= alto) continue
      const r0 = raioDoTronco(0.346) + COURACA.folga + 0.017 + k * 0.004
      const lamina = pontoDoPainel(a0, 0.38, alto, baixo, r0 + (0.346 - alto) * 0.12, 0.12, (u) => 0.0025 * Math.sin(Math.PI * u))
      pedacos.push({ geo: placa(12, 4, lamina, 0.0035), papel: 'armadura', osso }, { geo: fio(aoLongoDeU(lamina, 0, 12, 0.0012), 0.0021), papel: 'coroa', osso })
      for (const u of [0.15, 0.5, 0.85]) pedacos.push({ geo: rebite(lamina(u, 0.75, 0.0014), 0.0019), papel: 'lamina', osso })
    }
  }

  // o tabardo, na frente e atrás: o pano pendurado de baixo das faldas, aberto no meio como o de montar, cada metade
  // presa entre o quadril e a coxa do lado dela (segue o passo e abre a fenda), com a barra em ponta, a beira dourada e
  // o sol. O de trás sai com a capa: ela passaria por ele.
  const MEIA_DO_TABARDO = 0.33
  for (const meio of [0, Math.PI]) {
    if (cavalo && meio) continue
    const ate = cavalo ? 0.3 : 0.205
    for (const metade of [1, -1]) {
      const a0 = meio + (metade * MEIA_DO_TABARDO) / 2
      const lado = Math.sin(a0) > 0 ? 'Left' : 'Right'
      const daqui = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: { baixo: `${lado}UpLeg`, alto: 'Hips', y0: 0.24, y1: 0.36 }, soSemCapa: meio !== 0 })
      const barra = (u: number) => ate + 0.028 * Math.abs(metade * 0.5 + (u - 0.5))
      const pano = pontoDoPainel(a0, MEIA_DO_TABARDO / 2, 0.352, barra, raioDoTronco(0.352) + 0.024, meio ? 0.07 : 0.16, (u, v) => 0.0012 * Math.sin(u * Math.PI * 3) * (1 - v))
      pedacos.push(daqui(placa(7, 10, pano, 0.003), 'detalhe'))
      pedacos.push(daqui(fio([...aoLongoDeV(pano, 0, 10, 0.0012, 1, 0), ...aoLongoDeU(pano, 0, 7, 0.0012).slice(1), ...aoLongoDeV(pano, 1, 10, 0.0012).slice(1)], 0.0019), 'coroa'))
      if (!cavalo) {
        const sol = normalPraFora((u, v) => pano(u, v), 0.5, 0.55, v3(0, 0.28, 0))
        for (const [geo, papel] of solDourado(sol.p, v3(Math.cos(a0), 0, -Math.sin(a0)), sol.n, 0.0085, 10)) pedacos.push(daqui(geo, papel))
      }
    }
  }
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** O pano da calça (na coxa e na canela, por baixo da greva), os coxotes de duas lâminas com a aresta, a beira e os
 * rebites, e a joelheira com o sol no meio e o leque do lado de fora. */
export function calcaDoPaladino(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const perna = `${lado}Leg`
    const naCoxaDe = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: coxa, lado: s })
    const naPerna = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: perna, lado: s })
    const pedacos: PedacoDaArmadura[] = [
      naCoxaDe(naCoxa(s, 0.198, 0.355, (y, a) => 0.004 + 0.0006 * Math.sin(a * 6 + y * 80)), 'detalhe'),
      naPerna(cano(s, 0.1, 0.214, () => 0.056), 'detalhe'),
    ]
    // os coxotes: a frente e os lados da coxa, em duas lâminas, com a aresta no meio
    for (const [k, [y0, y1]] of [
      [0.222, 0.322],
      [0.316, 0.35],
    ].entries()) {
      const meia = 2.1
      const coxote: Ponto = (u, v, mais = 0) => {
        const a = (u - 0.5) * 2 * meia
        const y = lerp(y0, y1, v)
        return emVoltaDaCoxa(s, y, 0.011 + k * 0.003 + 0.0028 * Math.exp(-((a / 0.3) ** 2)) + mais, 0.5 + a / VOLTA)
      }
      pedacos.push(naCoxaDe(placa(26, 6, coxote, 0.0035), 'armadura'), naCoxaDe(fio(aoLongoDeU(coxote, 0, 26, 0.001), 0.0022), 'coroa'))
      if (k) pedacos.push(naCoxaDe(fio(aoLongoDeU(coxote, 1, 26, 0.001), 0.0018), 'coroa'))
      for (const u of [0.1, 0.9]) pedacos.push(naCoxaDe(rebite(coxote(u, 0.5, 0.0012), 0.002), 'lamina'))
    }
    // a joelheira: a concha redonda na frente do joelho, com a beira, o sol no meio e o leque do lado de fora
    const joelheira: Ponto = (u, v, mais = 0) => {
      const a = (u - 0.5) * 2 * 0.95
      const y = lerp(0.166, 0.234, v)
      const bojo = 0.013 * Math.sin(Math.PI * v) * Math.cos(a * 0.85)
      return emVoltaDaCanela(s, y, 0.0605 + bojo + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(naPerna(placa(14, 8, joelheira, 0.004), 'armadura'), naPerna(fio(contorno(joelheira, 14, 8), 0.0022, true), 'coroa'))
    const meio = naSuperficie((u, v) => joelheira(u, v), 0.5, 0.5)
    if (meio.n.z < 0) meio.n.negate()
    for (const [geo, papel] of solDourado(meio.p, v3(1, 0, 0), meio.n, 0.0105, 10)) pedacos.push(naPerna(geo, papel))
    const naAsa = emVoltaDaCanela(s, 0.2, 0.069, 0.5 + s * 0.25)
    for (const [geo, papel] of leque(naAsa, v3(0, 0.35, 1), v3(s, 0, 0.2), 0.021)) pedacos.push(naPerna(geo, papel))
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** A greva fechada com a aresta, as beiras douradas, o friso da frente e o sol; a placa do tornozelo e a roseta com a
 * pedra; o pé de placa com as lâminas por cima, a sola de couro e o bico. */
export function botasDoPaladino(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const x = s * 0.1
    const raioDaGreva = (_y: number, a: number) => 0.0605 + 0.004 * Math.max(0, Math.cos(a)) ** 2
    const pedacos = [
      daqui(cano(s, 0.072, 0.17, raioDaGreva, { nu: 26, nv: 6, espessura: 0.004 }), 'armadura'),
      daqui(cano(s, 0.04, 0.076, () => 0.0585, { nu: 22, nv: 2 }), 'armadura'),
      daqui(caixa(0.098, 0.05, 0.14, 0.016, v3(x, 0.028, 0.022)), 'armadura'),
      daqui(caixa(0.104, 0.01, 0.146, 0.004, v3(x, 0.002, 0.022)), 'palha'),
    ]
    for (const y of [0.072, 0.17]) pedacos.push(daqui(fio(Array.from({ length: 26 }, (_, i) => emVoltaDaCanela(s, y, raioDaGreva(y, (i / 26 - 0.5) * VOLTA) + 0.0012, i / 26)), 0.0024, true), 'coroa'))
    pedacos.push(daqui(fio(Array.from({ length: 8 }, (_, i) => emVoltaDaCanela(s, lerp(0.08, 0.12, i / 7), 0.0652, 0.5)), 0.0014), 'coroa'))
    {
      const p = emVoltaDaCanela(s, 0.142, 0.0658, 0.5)
      for (const [geo, papel] of solDourado(p, v3(1, 0, 0), v3(0, 0.2, 1), 0.0115, 12)) pedacos.push(daqui(geo, papel))
    }
    // a roseta do tornozelo, do lado de fora
    {
      const p = emVoltaDaCanela(s, 0.055, 0.06, 0.5 + s * 0.25)
      pedacos.push(
        daqui(orientado(new THREE.CylinderGeometry(0.011, 0.011, 0.003, 16).rotateX(Math.PI / 2), p, v3(0, 0, 1), v3(s, 0, 0)), 'coroa'),
        daqui(orientado(new THREE.SphereGeometry(0.005, 10, 6).scale(1, 1, 0.55), p.clone().add(v3(s * 0.002, 0, 0)), v3(0, 0, 1), v3(s, 0, 0)), 'brilho'),
      )
    }
    // as lâminas por cima do pé, cada uma por cima da de trás, e o bico
    for (let k = 0; k < 4; k++) {
      const z = 0.004 + k * 0.018
      pedacos.push(daqui(caixa(0.094 - k * 0.003, 0.008, 0.022, 0.0035, v3(x, 0.0565 - k * 0.0014, z), [-0.22, 0, 0]), 'armadura'))
      pedacos.push(daqui(caixa(0.095 - k * 0.003, 0.0026, 0.0032, 0.001, v3(x, 0.0585 - k * 0.0014 - 0.0024, z + 0.0105), [-0.22, 0, 0]), 'coroa'))
    }
    pedacos.push(daqui(noLugar(new THREE.ConeGeometry(0.037, 0.042, 16).rotateX(Math.PI / 2), v3(x, 0.024, 0.103), [0, 0, 0], [1, 0.62, 1]), 'armadura'))
    pedacos.push(daqui(fio(Array.from({ length: 17 }, (_, i) => { const t = (i / 16) * Math.PI; return v3(x + Math.cos(t) * 0.0376, 0.024 + Math.sin(t) * 0.0236, 0.0825) }), 0.0018), 'coroa'))
    return pedacos
  })
}
