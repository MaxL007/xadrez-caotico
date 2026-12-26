import * as THREE from 'three'
import { chifre, LADOS, lerp, naSuperficie, noLugar, placa, raioDoTronco, TRONCO, tubo, v3, VOLTA, type Osso, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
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
  PESCOCO,
  ponta,
  pontoDoPainel,
  punho,
  rebite,
  volta,
  Y_DA_MAO,
} from './formasDeArmadura'

// A armadura do Coringa (pedido do usuário, 26/12: "uma armadura de palhaço, mas um palhaço com uma skin bonita, mais
// agressiva, nada parecido com palhaços que fazem show, quero algo próprio para nosso jogo"). O desenho é nosso, e o
// nome, do usuário (o coringa do baralho, a carta do bobo): o bobo da corte de guerra, que cabe no xadrez (a corte do rei
// e da rainha). Nada de nariz vermelho, peruca ou gola de babado:
// o traje partido ao meio (o lado esquerdo no pano da cor da peça, o direito no preto), os losangos de arlequim, o capuz
// de três pontas duras como chifres com os guizos de espinhos, a máscara de porcelana com os olhos acesos, as marcas em
// losango e o sorriso de dentes de aço, a gola de pontas, as ombreiras com o espinho, os punhos de pontas e os nós de
// espinhos, a couraça de losangos com a máscara sorridente no peito e a varinha de bobo nas costas, a saia de pontas com
// os guizos, as joelheiras de espinho e os sapatos de bico enrolado com o guizo na ponta. O manto de losangos com a barra
// de pontas é a parte `capa` (capa.ts, `coringa`). As cores são os papéis: o metal e a porcelana na armadura; o pano no
// detalhe e no vidro (o preto); os frisos, os guizos e os enfeites na coroa; os olhos e as pedras no brilho; o couro na
// palha; os espinhos e os dentes na lâmina.

type Geo = THREE.BufferGeometry
type Ponto = (u: number, v: number, mais?: number) => THREE.Vector3
const naCabeca = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
const suave = THREE.MathUtils.smoothstep

/** O traje partido ao meio: o lado esquerdo (x positivo) no pano da cor da peça, o direito no preto. */
const metade = (s: number): Papel => (s > 0 ? 'detalhe' : 'vidro')
/** A cor do outro lado, pro que enfeita uma metade. */
const outra = (s: number): Papel => (s > 0 ? 'vidro' : 'detalhe')

/** Um fio leve (cinco lados), pras beiras compridas. */
const beira = (pontos: THREE.Vector3[], raio: number, fechado = false) => tubo(pontos, () => raio, { lados: 5, passos: Math.max(8, Math.round(pontos.length * 1.5)), fechado })

/** A volta pela beira de uma placa (u em cima e embaixo, v dos lados), pro friso. */
const contorno = (p: Ponto, nu: number, nv: number, mais = 0.001) => [
  ...aoLongoDeU(p, 0, nu, mais),
  ...aoLongoDeV(p, 1, nv, mais).slice(1),
  ...aoLongoDeU(p, 1, nu, mais, 1, 0).slice(1),
  ...aoLongoDeV(p, 0, nv, mais, 1, 0).slice(1),
]

// --- os losangos e os guizos -------------------------------------------------------------------------
interface Losangos {
  /** As colunas e as fileiras das casas: um losango no meio de cada casa e outro em cada canto, como no tabuleiro do
   * arlequim (os do meio na primeira cor, os dos cantos na segunda). */
  nu: number
  nv: number
  /** A superfície dá a volta em u (sem os cantos repetidos na emenda). */
  fechadoU?: boolean
  mais?: number
  espessura?: number
  /** As divisões de cada losango, pra deitar na curva. */
  passos?: number
}

/** Os losangos de arlequim deitados na superfície `p` (u e v de 0 a 1), um fio acima dela: os do meio das casas no
 * primeiro papel e os dos cantos no segundo (sem ele, os cantos ficam com a cor de baixo). Na beira, os losangos viram
 * triângulos. */
function losangos(p: Ponto, papeis: [Papel, Papel?], { nu, nv, fechadoU = false, mais = 0.0012, espessura = 0.001, passos = 2 }: Losangos): [Geo, Papel][] {
  const pedacos: [Geo, Papel][] = []
  const hu = 0.5 / nu
  const hv = 0.5 / nv
  const um = (uc: number, vc: number, papel: Papel) => {
    const em = (a: number, b: number) => {
      const u = uc + (a - b) * hu
      const v = THREE.MathUtils.clamp(vc + (a + b - 1) * hv, 0, 1)
      return p(fechadoU ? u : THREE.MathUtils.clamp(u, 0, 1), v, mais)
    }
    pedacos.push([placa(passos, passos, em, espessura), papel])
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) um((i + 0.5) / nu, (j + 0.5) / nv, papeis[0])
  const segunda = papeis[1]
  if (segunda) for (let i = 0; i <= (fechadoU ? nu - 1 : nu); i++) for (let j = 0; j <= nv; j++) um(i / nu, j / nv, segunda)
  return pedacos
}

/** Os pontos em que quatro losangos se encontram, por dentro da superfície (pras tachas douradas da treliça). */
function cantosDosLosangos(p: Ponto, nu: number, nv: number, mais: number, fechadoU = false): THREE.Vector3[] {
  const pontos: THREE.Vector3[] = []
  for (let i = 0; i < nu; i++) for (let j = 1; j < nv; j++) pontos.push(p((i + 0.5) / nu, j / nv, mais))
  for (let i = fechadoU ? 0 : 1; i < nu; i++) for (let j = 0; j < nv; j++) pontos.push(p(i / nu, (j + 0.5) / nv, mais))
  return pontos
}

/** As oito direções dos espinhos do guizo (as diagonais do cubo), no espaço dado. */
const DIAGONAIS = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => [a, b, c].map((k) => k / Math.sqrt(3)))))

/** Dois eixos de lado pra `z` (os três em ângulo reto). */
function eixosEmVolta(eixo: THREE.Vector3) {
  const z = eixo.clone().normalize()
  const lado = Math.abs(z.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0)
  const x = lado.addScaledVector(z, -lado.dot(z)).normalize()
  return { x, y: new THREE.Vector3().crossVectors(z, x), z }
}

/** O guizo de espinhos: a bola dourada com a fenda escura em volta de `eixo` e os oito espinhos de aço. */
function guizo(centro: THREE.Vector3, raio: number, eixo = v3(0, 1, 0)): [Geo, Papel][] {
  const { x, y, z } = eixosEmVolta(eixo)
  const pedacos: [Geo, Papel][] = [
    [noLugar(new THREE.SphereGeometry(raio, 12, 8), centro), 'coroa'],
    [orientado(new THREE.TorusGeometry(raio * 0.97, raio * 0.16, 4, 18), centro.clone(), x, z), 'vidro'],
  ]
  for (const [a, b, c] of DIAGONAIS) {
    const rumo = x.clone().multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, c)
    pedacos.push([ponta(raio * 0.32, raio * 0.95, centro.clone().addScaledVector(rumo, raio * 0.75), rumo, 4), 'lamina'])
  }
  return pedacos
}

/** O guizo liso (sem espinhos): a bola dourada e a fenda, pros pequenos que balançam na roupa. */
const guizinho = (centro: THREE.Vector3, raio: number, eixo = v3(0, 1, 0)): [Geo, Papel][] => {
  const { x, z } = eixosEmVolta(eixo)
  return [
    [noLugar(new THREE.SphereGeometry(raio, 10, 6), centro), 'coroa'],
    [orientado(new THREE.TorusGeometry(raio * 0.96, raio * 0.17, 4, 14), centro.clone(), x, z), 'vidro'],
  ]
}

// --- a cabeça ----------------------------------------------------------------------------------------
const CAPUZ = { centro: 0.703, raio: 0.084 }
/** O raio da esfera da cabeça (0,07, com o centro em 0,7) em cada altura. */
const rosto = (y: number) => Math.sqrt(Math.max(0, 0.0049 - (y - 0.7) ** 2))

/** O capuz partido ao meio, com as três pontas duras como chifres e os guizos de espinhos; a máscara de porcelana com os
 * olhos acesos, as marcas em losango, as sobrancelhas bravas, a rachadura e o sorriso de dentes de aço; e a gola de
 * pontas no pescoço. Recebe a boca do chapéu da peça ([y, raio]): o capuz abre nela, pra o que diz qual peça é sair por
 * ali; sem ela (o expositor), fecha. Cobre o rosto. */
export function capuzDoCoringa(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { centro: CAPUZ.centro, raio: CAPUZ.raio, fechada: 0.098, abreEmbaixo: 0.07 })
  // a borda de baixo: na testa, logo acima da máscara; desce nas faces e na nuca
  const baixo = (a: number) => lerp(0.743, 0.634, suave(Math.abs(a), 0.7, 1.55)) - 0.008 * suave(Math.abs(a), 2.2, 3.1)
  const capuz: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(baixo(a), c.yDoAlto, v)
    // as dobras do pano, mais fundas embaixo
    const r = c.raioEm(y) + 0.0009 * Math.sin(a * 11) * (1 - v) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const pedacos: PedacoDaArmadura[] = []
  // as duas metades: u de 0,5 a 1 é o lado esquerdo
  for (const [s] of LADOS) {
    const de = s > 0 ? 0.5 : 0
    pedacos.push(naCabeca(placa(44, 14, (u, v) => capuz(de + u * 0.5, v), 0.004), metade(s)))
  }
  // as costuras douradas no meio da frente e das costas, a beira de baixo e a da boca
  for (const u of [0.5, 0]) pedacos.push(naCabeca(beira(aoLongoDeV(capuz, u, 16, 0.0012), 0.0015), 'coroa'))
  pedacos.push(naCabeca(beira(volta(capuz, 0, 64, 0.0012), 0.0022, true), 'coroa'))
  if (boca) pedacos.push(naCabeca(beira(volta(capuz, 1, 48, 0.001), 0.002, true), 'coroa'))

  // as três pontas, duras como chifres: as dos lados sobem e caem pra fora, a de trás cai pras costas. Cada uma da cor
  // do outro lado do capuz, com o anel dourado na raiz e no meio e o guizo de espinhos na ponta
  const PONTAS: [number, Papel, number][] = [
    [1.5, outra(1), 0.125],
    [-1.5, outra(-1), 0.125],
    [Math.PI, 'detalhe', 0.1],
  ]
  for (const [a, papel, comprimento] of PONTAS) {
    const raiz = capuz(a / VOLTA + 0.5, 0.48, -0.004)
    const fora = v3(Math.sin(a), 0, Math.cos(a))
    const caminho = [
      [0, 0],
      [0.18, 0.22],
      [0.42, 0.42],
      [0.7, 0.45],
      [0.92, 0.28],
      [1.0, 0.08],
    ].map(([f, h]) => raiz.clone().addScaledVector(fora, f * comprimento).add(v3(0, h * comprimento, 0)))
    const grossura = comprimento * 0.16
    const raioEm = (t: number) => lerp(grossura, 0.0032, t ** 0.75)
    pedacos.push(naCabeca(tubo(caminho, raioEm, { lados: 10, passos: 28 }), papel))
    const curva = new THREE.CatmullRomCurve3(caminho, false, 'centripetal')
    for (const t of [0.12, 0.5]) {
      const rumo = curva.getTangentAt(t)
      const lado = new THREE.Vector3().crossVectors(rumo, v3(0, 1, 0)).normalize()
      pedacos.push(naCabeca(orientado(new THREE.TorusGeometry(raioEm(t) + 0.0006, 0.0016, 5, 16), curva.getPointAt(t), lado, rumo), 'coroa'))
    }
    const rumo = curva.getTangentAt(1)
    for (const [geo, p] of guizo(curva.getPointAt(1).addScaledVector(rumo, 0.0075), 0.0088, rumo)) pedacos.push(naCabeca(geo, p))
  }

  // a máscara de porcelana: do queixo em ponta (um pouco pra fora) até a testa, por baixo da beira do capuz
  const MEIA = 1.1
  const relevo = (a: number, y: number) =>
    // o nariz e o queixo
    0.005 * Math.exp(-((a / 0.2) ** 2) - ((y - 0.69) / 0.018) ** 2) + 0.4 * Math.max(0, 0.668 - y) * Math.exp(-((a / 0.5) ** 2))
  const mascara: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * 2 * MEIA
    const t = Math.abs(a) / MEIA
    const y = lerp(0.646 + 0.03 * t ** 1.6, 0.752 - 0.012 * t ** 2, v)
    const r = rosto(y) + 0.0035 + relevo(a, y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const pontoDaMascara = (a: number, y: number, mais = 0) => {
    const r = rosto(y) + 0.0035 + relevo(a, y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(36, 16, mascara, 0.003), 'armadura'))
  pedacos.push(naCabeca(beira(contorno(mascara, 36, 16, 0.0008), 0.0014, true), 'coroa'))

  for (const [s] of LADOS) {
    const aOlho = s * 0.37
    const yOlho = 0.713
    // a marca em losango atravessando o olho, da sobrancelha à face, na cor do pano
    const marca: Ponto = (u, v, mais = 0) => {
      const largura = 0.105 * (1 - Math.abs(2 * v - 1))
      return pontoDaMascara(aOlho + (u - 0.5) * 2 * largura, lerp(0.672, 0.746, v), 0.0009 + mais)
    }
    pedacos.push(naCabeca(placa(2, 8, marca, 0.0008), 'detalhe'))
    // o olho: a cavidade escura puxada pra cima do lado de fora (bravo) e a pupila acesa em risco
    const r = rosto(yOlho) + 0.0052
    pedacos.push(naCabeca(noLugar(new THREE.SphereGeometry(0.0108, 14, 6), v3(Math.sin(aOlho) * r, yOlho, Math.cos(aOlho) * r), [0, aOlho, s * 0.42], [1, 0.4, 0.3]), 'vidro'))
    const rp = r + 0.0026
    pedacos.push(naCabeca(noLugar(new THREE.SphereGeometry(0.0072, 10, 6), v3(Math.sin(aOlho) * rp, yOlho, Math.cos(aOlho) * rp), [0, aOlho, s * 0.42], [1, 0.2, 0.3]), 'brilho'))
    // a sobrancelha brava: um risco escuro descendo pro nariz
    const sobrancelha = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6
      return pontoDaMascara(s * lerp(0.66, 0.1, t), lerp(0.737, 0.724, t) + 0.004 * Math.sin(Math.PI * t), 0.0016)
    })
    pedacos.push(naCabeca(tubo(sobrancelha, (t) => lerp(0.0013, 0.0026, t), { lados: 5, passos: 12 }), 'vidro'))
  }
  // a rachadura da porcelana, descendo do olho direito
  pedacos.push(
    naCabeca(
      beira(
        [
          [-0.43, 0.703],
          [-0.47, 0.694],
          [-0.44, 0.686],
          [-0.5, 0.676],
          [-0.47, 0.668],
        ].map(([a, y]) => pontoDaMascara(a, y, 0.0012)),
        0.0007,
      ),
      'vidro',
    ),
  )
  // o sorriso: a fenda escura de ponta a ponta, subindo pras faces, com os dentes de aço em cima e embaixo
  const SORRISO = 0.6
  const meioDoSorriso = (a: number) => 0.669 + 0.024 * (a / SORRISO) ** 2
  const aberto = (a: number) => 0.0062 * Math.sqrt(Math.max(0, 1 - (a / SORRISO) ** 2)) + 0.0008
  const fenda: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * 2 * SORRISO
    return pontoDaMascara(a, meioDoSorriso(a) + (2 * v - 1) * aberto(a), 0.001 + mais)
  }
  pedacos.push(naCabeca(placa(24, 2, fenda, 0.001), 'vidro'))
  pedacos.push(naCabeca(beira(contorno(fenda, 24, 2, 0.0006), 0.0009, true), 'coroa'))
  for (let k = 0; k < 11; k++) {
    const a = lerp(-0.85, 0.85, k / 10) * SORRISO
    const meia = aberto(a)
    if (meia < 0.002) continue
    for (const lado of [1, -1]) {
      const base = pontoDaMascara(a, meioDoSorriso(a) + lado * meia, 0.0016)
      const pontaDoDente = pontoDaMascara(a, meioDoSorriso(a) + lado * meia * 0.15, 0.0016)
      pedacos.push(naCabeca(ponta(0.0019, base.distanceTo(pontaDoDente), base, pontaDoDente.clone().sub(base), 3), 'lamina'))
    }
  }

  // a gola de pontas: a cinta em volta do pescoço e as pontas duras caindo na frente e atrás (dos lados ficam as
  // ombreiras), uma de cada cor, com a beira dourada e o guizinho na ponta. Segue a cabeça em cima e o peito embaixo
  const raioDaGola = (y: number) => (y <= 0.612 ? raioDoTronco(y) + 0.012 : lerp(raioDoTronco(0.612) + 0.012, 0.078, Math.min(1, (y - 0.612) / 0.022)))
  const gola: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(0.6, 0.632, v)
    return v3(Math.sin(a) * (raioDaGola(y) + mais), y, Math.cos(a) * (raioDaGola(y) + mais))
  }
  const noPescoco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: PESCOCO })
  pedacos.push(noPescoco(placa(48, 3, gola, 0.003, true), 'vidro'), noPescoco(beira(volta(gola, 1, 48, 0.0012), 0.0017, true), 'coroa'))
  const PONTAS_DA_GOLA = 14
  for (let k = 0; k < PONTAS_DA_GOLA; k++) {
    const a0 = ((k + 0.5) / PONTAS_DA_GOLA - 0.5) * VOLTA
    if (Math.abs(Math.sin(a0)) > 0.72) continue
    const meia = (VOLTA / PONTAS_DA_GOLA) * 0.56
    const pontaDaGola: Ponto = (u, v, mais = 0) => {
      // v de cima (0) até a ponta (1): a largura fecha em triângulo, e a ponta sai pra fora do peito
      const a = a0 + (u - 0.5) * 2 * meia * (1 - v)
      const y = lerp(0.606, 0.566, v)
      const r = raioDoTronco(y) + 0.014 + 0.022 * v ** 1.3 + 0.002 * Math.sin(Math.PI * u) + mais
      return v3(Math.sin(a) * r, y, Math.cos(a) * r)
    }
    pedacos.push(noPescoco(placa(4, 6, pontaDaGola, 0.0022), k % 2 ? 'detalhe' : 'vidro'))
    pedacos.push(noPescoco(beira([...aoLongoDeV(pontaDaGola, 0, 6, 0.0008), ...aoLongoDeV(pontaDaGola, 1, 6, 0.0008, 1, 0)], 0.0011), 'coroa'))
    const fim = pontaDaGola(0.5, 1, 0.003)
    for (const [geo, p] of guizinho(fim.clone().add(v3(0, -0.004, 0)), 0.0042, v3(Math.sin(a0), 0, Math.cos(a0)))) pedacos.push(noPescoco(geo, p))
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

/** O dente de serra da beira recortada: 0 entre as pontas, 1 no meio de cada uma (`n` pontas na volta). */
const dentes = (u: number, n: number) => 1 - Math.abs((((u * n) % 1) + 1) % 1 * 2 - 1)

/** As ombreiras: a calota coberta de losangos com as tachas douradas na treliça e o espinho grande virado pra fora; duas
 * lâminas por baixo com a beira em pontas (as de uma entre as da outra) e o friso dourado; a manga do traje partido e a
 * placa do braço em duas lâminas (no osso do braço). */
export function ombreirasDoCoringa(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const noOmbro = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const pedacos: PedacoDaArmadura[] = []
    const LAMINAS: [number, number, number, number][] = [
      [0, 0.62, 0.061, 0],
      [0.5, 0.82, 0.0642, 0.13],
      [0.7, 0.98, 0.0672, 0.13],
    ]
    const PONTAS = 8
    let calota: Ponto | null = null
    for (const [k, [v0, v1, r0, fundo]] of LAMINAS.entries()) {
      const lamina: Ponto = (u, vv, mais = 0) => naOmbreira(s, u, lerp(v0, v1 + fundo * dentes(u + k * (0.5 / PONTAS), PONTAS), vv), r0 + 0.006 * vv + mais)
      if (k === 0) calota = lamina
      pedacos.push(noOmbro(placa(k ? 64 : 32, k ? 3 : 8, lamina, 0.0038, true), 'armadura'), noOmbro(beira(volta(lamina, 1, k ? 64 : 40, 0.001), 0.0018, true), 'coroa'))
      if (k) for (let i = 0; i < PONTAS; i++) pedacos.push(noOmbro(rebite(lamina((i + 0.5) / PONTAS - k * (0.5 / PONTAS), 0.3, 0.0011), 0.0016), 'lamina'))
    }
    if (calota) {
      const c = calota
      // os losangos da calota, do polo até perto da beira, e as tachas onde eles se encontram
      const campo: Ponto = (u, v, mais = 0) => c(u, lerp(0.22, 0.9, v), mais)
      for (const [geo, papel] of losangos(campo, ['detalhe', 'vidro'], { nu: 8, nv: 2, fechadoU: true, mais: 0.0009, passos: 3 })) pedacos.push(noOmbro(geo, papel))
      for (const p of cantosDosLosangos(campo, 8, 2, 0.0021, true)) pedacos.push(noOmbro(rebite(p, 0.0015), 'coroa'))
      // o espinho grande no alto, curvando pra fora, com o anel dourado na raiz
      const polo = v3(s * Math.sin(0.55), Math.cos(0.55), 0)
      const fora = v3(s, 0, 0)
      const raiz = c(0, 0, -0.003)
      const caminho = [0, 0.3, 0.6, 1].map((t) => raiz.clone().addScaledVector(polo, 0.062 * t).addScaledVector(fora, 0.034 * t * t))
      pedacos.push(noOmbro(chifre(caminho, 0.0125, 8), 'armadura'))
      pedacos.push(noOmbro(orientado(new THREE.TorusGeometry(0.0128, 0.0018, 5, 18), raiz.clone().addScaledVector(polo, 0.006), v3(0, 0, 1), polo), 'coroa'))
    }

    // a manga do traje por baixo e a placa do braço em duas lâminas, com os anéis dourados
    const noBraco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Arm`, lado: s })
    pedacos.push(noBraco(punho(s, 0.118, 0.243, 0.0385, 0.0395, { espessura: 0.002, nu: 20, nv: 4 }), metade(s)))
    for (const [x0, x1, r] of [
      [0.15, 0.192, 0.0435],
      [0.188, 0.232, 0.0455],
    ]) {
      pedacos.push(noBraco(punho(s, x0, x1, r, r + 0.001, { espessura: 0.0035, nu: 22, nv: 3 }), 'armadura'))
      pedacos.push(noBraco(beira(Array.from({ length: 22 }, (_, i) => emVoltaDoBraco(s, x1, r + 0.0012, i / 22)), 0.0017, true), 'coroa'))
    }
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** Os braçais cobertos de losangos com os anéis dourados, a manga do traje por dentro e a concha do cotovelo com o
 * espinho; o punho largo da manopla com a beira em pontas; as lâminas no dorso da mão e os quatro espinhos nos nós. A mão
 * de sempre continua por baixo. */
export function luvasDoCoringa(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const raioEm = (x: number) => lerp(0.041, 0.045, (0.335 - x) / (0.335 - 0.245))
    const pedacos: PedacoDaArmadura[] = [
      daqui(punho(s, 0.335, 0.245, 0.041, 0.045, { espessura: 0.0035, nu: 24, nv: 6 }), 'armadura'),
      // a manga continua por dentro do braçal (pela boca dele aparecia o braço nu)
      daqui(punho(s, 0.33, 0.238, 0.0365, 0.0385, { espessura: 0.002, nu: 18, nv: 3 }), metade(s)),
    ]
    for (const x of [0.335, 0.245]) pedacos.push(daqui(beira(Array.from({ length: 24 }, (_, i) => emVoltaDoBraco(s, x, raioEm(x) + 0.0012, i / 24)), 0.002, true), 'coroa'))
    const bracal: Ponto = (u, v, mais = 0) => {
      const x = lerp(0.329, 0.251, v)
      return emVoltaDoBraco(s, x, raioEm(x) + mais, u)
    }
    for (const [geo, papel] of losangos(bracal, ['detalhe', 'vidro'], { nu: 6, nv: 2, fechadoU: true, mais: 0.0008, passos: 3 })) pedacos.push(daqui(geo, papel))
    for (const p of cantosDosLosangos(bracal, 6, 2, 0.0019, true)) pedacos.push(daqui(rebite(p, 0.0014), 'coroa'))

    // a concha do cotovelo e o espinho dela, pra trás
    {
      const atras = s > 0 ? 0 : 1
      const eixo = v3(s * 0.236, Y_DA_MAO, 0)
      const pontaDaConcha = emVoltaDoBraco(s, 0.236, 0.045, atras)
      const fora = pontaDaConcha.clone().sub(eixo).setX(0).normalize()
      pedacos.push(
        daqui(orientado(new THREE.SphereGeometry(0.019, 14, 7, 0, VOLTA, 0, Math.PI / 2).rotateX(Math.PI / 2), pontaDaConcha, v3(1, 0, 0), fora), 'armadura'),
        daqui(orientado(new THREE.TorusGeometry(0.019, 0.0016, 5, 18), pontaDaConcha, v3(1, 0, 0), fora), 'coroa'),
        daqui(ponta(0.0055, 0.024, pontaDaConcha.clone().addScaledVector(fora, 0.016), fora.clone().add(v3(-s * 0.35, 0, 0)), 6), 'lamina'),
      )
    }
    // o punho da manopla: abre pra mão e termina em pontas, com a beira dourada
    const PONTAS = 8
    const punhoDaManopla: Ponto = (u, v, mais = 0) => {
      const x = lerp(0.322, 0.343 + 0.015 * dentes(u, PONTAS), v)
      return emVoltaDoBraco(s, x, lerp(0.0455, 0.058, v) + mais, u)
    }
    pedacos.push(daqui(placa(48, 2, punhoDaManopla, 0.0032, true), 'armadura'))
    pedacos.push(daqui(beira(volta(punhoDaManopla, 1, 48, 0.001), 0.0016, true), 'coroa'))
    // as lâminas no dorso da mão e os espinhos nos nós
    const naMao = `${lado}Hand`
    for (const [k, x] of [0.358, 0.371, 0.384].entries()) {
      pedacos.push(daqui(caixa(0.016, 0.006, 0.046 - k * 0.002, 0.0025, v3(s * x, Y_DA_MAO + 0.021 + k * 0.0006, 0)), 'armadura', naMao))
      pedacos.push(daqui(caixa(0.0024, 0.0024, 0.046 - k * 0.002, 0.001, v3(s * (x + 0.0075), Y_DA_MAO + 0.0236 + k * 0.0006, 0)), 'coroa', naMao))
    }
    for (const z of [-0.016, -0.0055, 0.0055, 0.016]) {
      const base = v3(s * 0.392, Y_DA_MAO + 0.025, z)
      pedacos.push(daqui(rebite(base, 0.0026), 'coroa', naMao), daqui(ponta(0.0028, 0.013, base.clone().add(v3(0, 0.0015, 0)), v3(s * 0.55, 1, 0), 5), 'lamina', naMao))
    }
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
// embaixo, por dentro do cinto: andando, o tronco curva e a beira de trás sobe um pouco
const COURACA = { baixo: 0.384, alto: 0.606, folga: 0.012 }
/** O campo de losangos: do cinto até o peito liso. */
const CAMPO = { baixo: 0.403, alto: 0.553 }

/** A folga da couraça em cada ponto: o bojo da frente. */
const folgaDaCouraca = (a: number, y: number) => COURACA.folga + 0.007 * Math.max(0, Math.cos(a)) ** 2 * Math.sin(Math.PI * suave(y, 0.4, 0.6))
const naCouraca = (a: number, y: number, mais = 0) => noTronco(a, y, folgaDaCouraca(a, y) + mais)

/** O osso de um painel da saia: a coxa do lado dele misturada com o quadril, pra acompanhar o passo. */
const ossoDaSaia = (a0: number): Osso => ({ baixo: `${Math.sin(a0) >= 0 ? 'Left' : 'Right'}UpLeg`, alto: 'Hips', y0: 0.24, y1: 0.37 })

/** A máscara sorridente do Coringa (o emblema do peito e a cabeça da varinha): o losango escuro com o aro dourado, o rosto
 * dourado, os olhos acesos puxados pra cima, o sorriso e as três pontas. No plano de `x` e `cima`, virada pra `n`. */
function mascaraSorridente(centro: THREE.Vector3, n: THREE.Vector3, tamanho: number, cor: Papel = 'coroa', comLosango = true): [Geo, Papel][] {
  const z = n.clone().normalize()
  const x = new THREE.Vector3().crossVectors(v3(0, 1, 0), z).normalize()
  const y = new THREE.Vector3().crossVectors(z, x)
  const em = (dx: number, dy: number, dz: number) => centro.clone().addScaledVector(x, dx * tamanho).addScaledVector(y, dy * tamanho).addScaledVector(z, dz * tamanho)
  const pedacos: [Geo, Papel][] = []
  if (comLosango) {
    pedacos.push(
      [orientado(new THREE.CylinderGeometry(1.75 * tamanho, 1.75 * tamanho, 0.1 * tamanho, 4).rotateX(Math.PI / 2).scale(0.8, 1.15, 1), em(0, 0, 0.05), x, z), 'vidro'],
      [orientado(fivela(1.75 * tamanho, 0.16 * tamanho).scale(0.8, 1.15, 1), em(0, 0, 0.12), x, z), 'coroa'],
    )
  }
  pedacos.push([orientado(new THREE.SphereGeometry(tamanho, 16, 10).scale(0.88, 1.05, 0.42), em(0, -0.05, 0.3), x, z), cor])
  for (const l of [1, -1]) {
    pedacos.push([orientado(new THREE.SphereGeometry(0.24 * tamanho, 8, 5).scale(1, 0.42, 0.5).rotateZ(l * 0.45), em(l * 0.36, 0.12, 0.66), x, z), 'vidro'])
    pedacos.push([orientado(new THREE.SphereGeometry(0.15 * tamanho, 8, 5).scale(1, 0.3, 0.5).rotateZ(l * 0.45), em(l * 0.36, 0.12, 0.74), x, z), 'brilho'])
  }
  pedacos.push([tubo(Array.from({ length: 7 }, (_, i) => {
    const t = (i / 6) * 2 - 1
    return em(t * 0.52, -0.42 + 0.22 * t * t, 0.62 - 0.08 * t * t)
  }), () => 0.07 * tamanho, { lados: 5, passos: 12 }), 'vidro'])
  // as três pontas, abertas pra cima e pros lados
  for (const [dx, dy, l] of [
    [-1, 0.45, 0],
    [0, 1, 1],
    [1, 0.45, 2],
  ]) {
    const base = em(dx * 0.45, 0.62 + (dx === 0 ? 0.25 : 0), 0.3)
    const rumo = x.clone().multiplyScalar(dx).addScaledVector(y, dy)
    pedacos.push([ponta(0.26 * tamanho, 0.95 * tamanho, base, rumo, 6), l === 1 ? 'detalhe' : 'vidro'])
    pedacos.push([noLugar(new THREE.SphereGeometry(0.13 * tamanho, 8, 5), base.clone().addScaledVector(rumo.normalize(), 0.98 * tamanho)), 'coroa'])
  }
  return pedacos
}

/** A couraça: a placa com o bojo, coberta de losangos do cinto até o peito, com as tachas douradas na treliça; o peito
 * liso em cima com a máscara sorridente; nas costas, a varinha de bobo atravessada (sai com a capa: ela passaria por
 * ela); o cinto de couro com as tachas e a fivela em losango; por baixo, a túnica preta, e por cima, a saia de pontas do
 * traje com o guizinho em cada ponta. No cavalo, sem os painéis de trás e com o resto mais curto. */
export function couracaDoCoringa(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const noQuadril = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Hips' })
  const couraca: Ponto = (u, v, mais = 0) => naCouraca((u - 0.5) * VOLTA, lerp(COURACA.baixo, COURACA.alto, v), mais)
  const pedacos: PedacoDaArmadura[] = [noPeito(placa(56, 18, couraca, 0.0045, true), 'armadura'), noPeito(beira(volta(couraca, 1, 72, 0.0016), 0.0032, true), 'coroa')]

  // o campo de losangos, as tachas da treliça e a faixa dourada em cima dele
  const campo: Ponto = (u, v, mais = 0) => naCouraca((u - 0.5) * VOLTA, lerp(CAMPO.baixo, CAMPO.alto, v), 0.0018 + mais)
  for (const [geo, papel] of losangos(campo, ['detalhe', 'vidro'], { nu: 14, nv: 3, fechadoU: true, passos: 3 })) pedacos.push(noPeito(geo, papel))
  for (const p of cantosDosLosangos(campo, 14, 3, 0.0032, true)) pedacos.push(noPeito(rebite(p, 0.0019), 'coroa'))
  pedacos.push(noPeito(beira(volta(campo, 1, 72, 0.0018), 0.0024, true), 'coroa'))

  // a máscara sorridente no peito liso
  {
    const y = 0.581
    for (const [geo, papel] of mascaraSorridente(naCouraca(0, y, 0.0015), v3(0, 0.12, 1), 0.0112)) pedacos.push(noPeito(geo, papel))
  }

  // a varinha de bobo atravessada nas costas: o cabo de couro com os anéis dourados e as presilhas, a bola de espinhos
  // embaixo e a cabecinha de porcelana com a máscara e as três pontas em cima
  {
    const nasCostas = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO, soSemCapa: true })
    const de = naCouraca(Math.PI + 0.5, 0.43, 0.024)
    const ate = naCouraca(Math.PI - 0.52, 0.585, 0.024)
    const rumo = ate.clone().sub(de).normalize()
    const em = (t: number) => de.clone().lerp(ate, t)
    pedacos.push(nasCostas(tubo([em(0), em(1)], () => 0.0052, { lados: 8, passos: 2 }), 'palha'))
    const lado = new THREE.Vector3().crossVectors(rumo, v3(0, 0, 1)).normalize()
    for (const t of [0.04, 0.3, 0.62, 0.9]) pedacos.push(nasCostas(orientado(new THREE.TorusGeometry(0.0059, 0.0015, 4, 12), em(t), lado, rumo), 'coroa'))
    // as presilhas: duas tiras de couro prendendo o cabo nas costas
    for (const t of [0.22, 0.74]) {
      const p = em(t)
      const dentro = v3(p.x, p.y, 0).sub(p).normalize()
      pedacos.push(nasCostas(orientado(new THREE.BoxGeometry(0.009, 0.022, 0.012), p.clone().addScaledVector(dentro, 0.002), rumo, dentro.clone().negate()), 'palha'))
    }
    for (const [geo, papel] of guizo(em(0).addScaledVector(rumo, -0.008), 0.0068, rumo)) pedacos.push(nasCostas(geo, papel))
    const cabeca = em(1).addScaledVector(rumo, 0.019)
    pedacos.push(nasCostas(noLugar(new THREE.SphereGeometry(0.0165, 14, 10), cabeca), 'armadura'))
    for (const [geo, papel] of mascaraSorridente(cabeca.clone().add(v3(0, 0, -0.012)), v3(0, 0, -1), 0.0092, 'armadura', false)) pedacos.push(nasCostas(geo, papel))
  }

  // o cinto de couro, as tachas douradas e a fivela em losango com a pedra
  const folgaDoCinto = (a: number) => lerp(0.0185, 0.0235, (Math.cos(a) + 1) / 2)
  pedacos.push(noQuadril(cintaNoTronco(0.374, 0.402, folgaDoCinto, { nu: 48 }), 'palha'))
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14 - 0.5) * VOLTA
    if (Math.abs(a) < 0.35) continue
    pedacos.push(noQuadril(rebite(noTronco(a, 0.388, folgaDoCinto(a) + 0.0012), 0.0022), 'coroa'))
  }
  {
    const p = noTronco(0, 0.388, 0.0255)
    pedacos.push(
      noQuadril(orientado(new THREE.CylinderGeometry(0.0145, 0.0145, 0.0028, 4).rotateX(Math.PI / 2).scale(0.85, 1.15, 1), p, v3(1, 0, 0), v3(0, 0, 1)), 'coroa'),
      noQuadril(orientado(fivela(0.0155, 0.0016).scale(0.85, 1.15, 1), p.clone().add(v3(0, 0, 0.0016)), v3(1, 0, 0), v3(0, 0, 1)), 'coroa'),
      noQuadril(orientado(new THREE.SphereGeometry(0.0055, 10, 6).scale(1, 1.2, 0.55), p.clone().add(v3(0, 0, 0.0018)), v3(1, 0, 0), v3(0, 0, 1)), 'brilho'),
    )
  }

  // a túnica preta por baixo e a saia de pontas por cima, cada ponta de uma cor, com o friso e o guizinho
  const cavalo = tipo === 'n'
  const atras = (a0: number) => Math.cos(a0) < -0.35
  for (let k = 0; k < 8; k++) {
    const a0 = ((k + 0.5) / 8) * VOLTA
    if (cavalo && atras(a0)) continue
    const pano = pontoDoPainel(a0, (Math.PI / 8) * 1.06, 0.384, cavalo ? 0.318 : 0.29, raioDoTronco(0.384) + 0.019, atras(a0) ? 0.05 : 0.1, (u, v) => 0.0011 * Math.sin(u * Math.PI * 4) * (1 - v))
    pedacos.push({ geo: placa(6, 5, pano, 0.0025), papel: 'vidro', osso: ossoDaSaia(a0) })
  }
  for (let k = 0; k < 12; k++) {
    const a0 = ((k + 0.5) / 12) * VOLTA
    if (cavalo && atras(a0)) continue
    const osso = ossoDaSaia(a0)
    const fundo = cavalo ? 0.312 : 0.244 + (k % 2) * 0.012
    const pontaDaSaia = pontoDoPainel(a0, (Math.PI / 12) * 1.12, 0.381, (u) => fundo + (cavalo ? 0.03 : 0.058) * Math.abs(2 * u - 1), raioDoTronco(0.381) + 0.0245, atras(a0) ? 0.06 : 0.12, (u) => 0.0015 * Math.sin(Math.PI * u))
    pedacos.push({ geo: placa(8, 8, pontaDaSaia, 0.0026), papel: k % 2 ? 'detalhe' : 'vidro', osso }, { geo: beira(aoLongoDeU(pontaDaSaia, 0, 8, 0.0011), 0.0013), papel: 'coroa', osso })
    if (!cavalo) for (const [geo, papel] of guizinho(pontaDaSaia(0.5, 0, 0.002).add(v3(0, -0.0045, 0)), 0.0046)) pedacos.push({ geo, papel, osso })
  }
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** A calça do traje partido (a perna esquerda no pano, a direita no preto), com os três losangos da outra cor descendo
 * na frente da coxa, a cinta de couro com as tachas e a joelheira com o espinho. */
export function calcaDoCoringa(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const naCoxaDe = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}UpLeg`, lado: s })
    const naPerna = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const pedacos: PedacoDaArmadura[] = [
      naCoxaDe(naCoxa(s, 0.198, 0.355, (y, a) => 0.004 + 0.0007 * Math.sin(a * 6 + y * 80)), metade(s)),
      naPerna(cano(s, 0.1, 0.214, () => 0.056), metade(s)),
      naCoxaDe(naCoxa(s, 0.334, 0.348, () => 0.0085, { nu: 28, nv: 1, espessura: 0.003 }), 'palha'),
    ]
    for (let i = 0; i < 6; i++) pedacos.push(naCoxaDe(rebite(emVoltaDaCoxa(s, 0.341, 0.0098, 0.5 + (i - 2.5) * 0.09), 0.0017), 'coroa'))
    // os três losangos na frente da coxa, com o friso dourado
    const frente: Ponto = (u, v, mais = 0) => emVoltaDaCoxa(s, lerp(0.216, 0.33, v), 0.0045 + mais, lerp(0.43, 0.57, u))
    for (const [geo, papel] of losangos(frente, [outra(s)], { nu: 1, nv: 3, mais: 0.0008, passos: 3 })) pedacos.push(naCoxaDe(geo, papel))
    for (let j = 0; j < 3; j++) {
      const vc = (j + 0.5) / 3
      const cantos = [
        [0.5, vc - 1 / 6],
        [1, vc],
        [0.5, vc + 1 / 6],
        [0, vc],
      ].map(([u, v]) => frente(u, v, 0.0018))
      pedacos.push(naCoxaDe(beira(cantos, 0.0011, true), 'coroa'))
    }
    // a joelheira com o espinho pra frente e o anel dourado
    const joelheira: Ponto = (u, v, mais = 0) => {
      const a = (u - 0.5) * 2 * 0.95
      const y = lerp(0.168, 0.232, v)
      const bojo = 0.012 * Math.sin(Math.PI * v) * Math.cos(a * 0.85)
      return emVoltaDaCanela(s, y, 0.0605 + bojo + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(naPerna(placa(14, 8, joelheira, 0.004), 'armadura'), naPerna(beira(contorno(joelheira, 14, 8), 0.0021, true), 'coroa'))
    const meio = naSuperficie((u, v) => joelheira(u, v), 0.5, 0.5)
    if (meio.n.z < 0) meio.n.negate()
    pedacos.push(
      naPerna(orientado(new THREE.TorusGeometry(0.0068, 0.0014, 5, 14), meio.p.clone().addScaledVector(meio.n, 0.0012), v3(1, 0, 0), meio.n), 'coroa'),
      naPerna(ponta(0.0058, 0.024, meio.p.clone().addScaledVector(meio.n, 0.001), meio.n.clone().add(v3(0, -0.2, 0)), 6), 'lamina'),
    )
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** A greva com as beiras douradas e os dois losangos na frente; a tira do tornozelo com a fivela; o sapato de couro com a
 * sola e o bico de metal que sobe e enrola pra trás, com o anel dourado e o guizo de espinhos na ponta. */
export function botasDoCoringa(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const x = s * 0.1
    const raioDaGreva = (_y: number, a: number) => 0.0605 + 0.0035 * Math.max(0, Math.cos(a)) ** 2
    const greva: Ponto = (u, v, mais = 0) => {
      const y = lerp(0.072, 0.17, v)
      return emVoltaDaCanela(s, y, raioDaGreva(y, (u - 0.5) * VOLTA) + mais, u)
    }
    const pedacos = [
      daqui(cano(s, 0.072, 0.17, raioDaGreva, { nu: 26, nv: 6, espessura: 0.004 }), 'armadura'),
      daqui(caixa(0.098, 0.05, 0.13, 0.016, v3(x, 0.028, 0.017)), 'palha'),
      daqui(caixa(0.104, 0.01, 0.136, 0.004, v3(x, 0.002, 0.017)), 'vidro'),
    ]
    for (const v of [0, 1]) pedacos.push(daqui(beira(volta(greva, v, 26, 0.0012), 0.0022, true), 'coroa'))
    // os dois losangos na frente da greva
    const frente: Ponto = (u, v, mais = 0) => greva(lerp(0.43, 0.57, u), lerp(0.1, 0.9, v), mais)
    for (const [geo, papel] of losangos(frente, [outra(s)], { nu: 1, nv: 2, mais: 0.0009, passos: 3 })) pedacos.push(daqui(geo, papel))
    for (let j = 0; j < 2; j++) {
      const vc = (j + 0.5) / 2
      pedacos.push(daqui(beira([[0.5, vc - 0.25], [1, vc], [0.5, vc + 0.25], [0, vc]].map(([u, v]) => frente(u, v, 0.0019)), 0.0012, true), 'coroa'))
    }
    // a tira do tornozelo e a fivela do lado de fora
    pedacos.push(daqui(cano(s, 0.056, 0.067, () => 0.0612, { nu: 24, nv: 1, espessura: 0.003 }), 'palha'))
    {
      const p = emVoltaDaCanela(s, 0.0615, 0.0645, 0.5 + s * 0.25)
      pedacos.push(daqui(orientado(fivela(0.0068, 0.0014), p, v3(0, 0, 1), v3(s, 0, 0)), 'coroa'))
    }
    // o bico: sai da frente do sapato, achatado, sobe e enrola pra trás, afinando até a ponta
    const caminho = [
      [0.026, 0.078],
      [0.022, 0.108],
      [0.03, 0.134],
      [0.05, 0.149],
      [0.069, 0.144],
      [0.075, 0.128],
    ].map(([y, z]) => v3(x, y, z))
    const curva = new THREE.CatmullRomCurve3(caminho, false, 'centripetal')
    const bico: Ponto = (u, v, mais = 0) => {
      const c = curva.getPointAt(v)
      const t = curva.getTangentAt(v)
      const n = new THREE.Vector3().crossVectors(t, v3(1, 0, 0)).normalize()
      const f = u * VOLTA
      const larga = lerp(0.044, 0.0035, Math.min(1, v * 1.15) ** 0.7)
      const alta = lerp(0.022, 0.0035, Math.min(1, v * 1.15) ** 0.6)
      return c.addScaledVector(v3(1, 0, 0), Math.cos(f) * (larga + mais)).addScaledVector(n, Math.sin(f) * (alta + mais))
    }
    pedacos.push(daqui(placa(16, 24, bico, 0.002, true), 'armadura'))
    pedacos.push(daqui(beira(volta(bico, 0.08, 24, 0.0012), 0.0018, true), 'coroa'))
    pedacos.push(daqui(beira(volta(bico, 0.55, 16, 0.001), 0.0013, true), 'coroa'))
    const rumo = curva.getTangentAt(1)
    for (const [geo, papel] of guizo(curva.getPointAt(1).addScaledVector(rumo, 0.0065), 0.0072, rumo)) pedacos.push(daqui(geo, papel))
    return pedacos
  })
}
