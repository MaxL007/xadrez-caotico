import * as THREE from 'three'
import { fio, LADOS, lerp, naSuperficie, noLugar, placa, raioDoTronco, TRONCO, tubo, v3, VOLTA, type Osso, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import { faca, foraDoTronco } from './armaduraDoAssassino'
import {
  aoLongoDeU,
  aoLongoDeV,
  bastao,
  caixa,
  cano,
  cintaNoTronco,
  conta,
  cupula,
  emVoltaDaCanela,
  emVoltaDaCoxa,
  emVoltaDoBraco,
  fivela,
  meioDaCoxa,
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

// A armadura do Gatuno (pedido do usuário, 25/12: "uma armadura de gatuno"; o desenho é nosso, o ladrão de telhado, sem
// nada de outro jogo). A touca de lã com a dobra e o remendo, a máscara de olhos de gato com os olhos acesos e o lenço
// sobre o nariz, com o nó e as pontas soltas na nuca; as ombreiras de couro de duas camadas; as luvas sem dedos, as
// faixas no pulso e as braçadeiras com as gazuas (na esquerda) e a bolsinha (na direita); o colete de couro amarrado na
// frente sobre a camisa, a corda enrolada a tiracolo com o gancho de três pontas, o molho de chaves, a bolsa de moedas,
// as bolsas do cinto, as fraldas da camisa e o saco do roubo nas costas, com o cálice e o colar aparecendo; a calça
// larga remendada com as joelheiras de couro e a bolsa na coxa; as botas macias enfaixadas. A capa curta e esfarrapada é
// a parte `capa` (capa.ts, `gatuno`). As cores são os papéis: o pano no detalhe, o couro na palha, a máscara, o cinto,
// as faixas e as costuras no vidro, o ouro na coroa, o aço das gazuas e do gancho na lâmina e os olhos no brilho.

type Geo = THREE.BufferGeometry
type Ponto = (u: number, v: number, mais?: number) => THREE.Vector3
const naCabeca = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
const suave = THREE.MathUtils.smoothstep
/** O raio da esfera do rosto (0,07, com o centro em 0,7) em cada altura. */
const rosto = (y: number) => Math.sqrt(Math.max(0, 0.0049 - (y - 0.7) ** 2))

/** Um remendo costurado: o pano (ou couro) por cima da superfície que `ponto` dá (u e v de 0 a 1 no remendo; um pouco
 * fora disso, a beira de fora) e os pontos da costura atravessando a beira. */
function remendo(ponto: Ponto, papel: Papel, { porLado = 4, linha = 'vidro' as Papel } = {}): [Geo, Papel][] {
  const pedacos: [Geo, Papel][] = [[placa(3, 3, (u, v) => ponto(u, v, 0.0022), 0.0015), papel]]
  for (let k = 0; k < porLado; k++) {
    const t = (k + 0.5) / porLado
    for (const [dentro, fora] of [
      [
        [t, 0.12],
        [t + 0.04, -0.1],
      ],
      [
        [t, 0.88],
        [t - 0.04, 1.1],
      ],
      [
        [0.12, t],
        [-0.1, t - 0.04],
      ],
      [
        [0.88, t],
        [1.1, t + 0.04],
      ],
    ])
      pedacos.push([fio([ponto(dentro[0], dentro[1], 0.0042), ponto(fora[0], fora[1], 0.0016)], 0.00065), linha])
  }
  return pedacos
}

// --- a cabeça ----------------------------------------------------------------------------------------
const TOUCA = { centro: 0.703, raio: 0.079 }

/** A touca de lã (com as nervuras, a dobra e o remendo), a máscara de olhos de gato e o lenço sobre o nariz. Recebe a
 * boca do chapéu da peça ([y, raio]): a touca abre nela, pra o que diz qual peça é sair por ali; sem ela (o expositor),
 * fecha em cima e cai um pouco pra trás. Cobre o rosto: a máscara e o lenço deixam só a testa e os olhos acesos. */
export function toucaDoGatuno(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { centro: TOUCA.centro, raio: TOUCA.raio, fechada: 0.094, abreEmbaixo: 0.04 })
  // a borda de baixo: na testa acima da máscara, descendo nas orelhas e na nuca
  const baixo = (a: number) => lerp(0.737, 0.668, suave(Math.abs(a), 1.3, 2.7))
  // fechada, o alto cai pra trás (a lã frouxa)
  const cai = (a: number, y: number) => (boca ? 0 : -0.006 * suave(y, 0.75, c.yDoAlto) * Math.cos(a))
  const touca: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(baixo(a), c.yDoAlto, v)
    const r = c.raioEm(y) + 0.0009 * Math.abs(Math.sin(a * 22)) * (1 - v * 0.6) + cai(a, y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(88, 14, touca, 0.004, true), 'detalhe')]
  if (boca) pedacos.push(naCabeca(fio(volta(touca, 1, 48, 0.0008), 0.0022, true), 'detalhe'))
  // a dobra de baixo, mais grossa e de nervuras mais fundas, com a beira enrolada
  const DOBRA = 0.019
  const dobra: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = baixo(a) - 0.001 + v * DOBRA
    const r = c.raioEm(y) + 0.0042 + 0.0014 * Math.abs(Math.sin(a * 26)) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(104, 3, dobra, 0.004, true), 'detalhe'))
  pedacos.push(naCabeca(fio(volta(dobra, 1, 96, 0.0012), 0.0022, true), 'detalhe'), naCabeca(fio(volta(dobra, 0, 96, 0.0012), 0.0018, true), 'vidro'))
  // o remendo de couro no lado esquerdo, torto, com a costura
  {
    const a0 = 1.35
    const ponto: Ponto = (u, v, mais = 0) => {
      const a = a0 + (u - 0.5) * 0.5 + (v - 0.5) * 0.08
      const y = 0.76 + (v - 0.5) * 0.026 - (u - 0.5) * 0.006
      const r = c.raioEm(y) + 0.0012 + cai(a, y) + mais
      return v3(Math.sin(a) * r, y, Math.cos(a) * r)
    }
    for (const [geo, papel] of remendo(ponto, 'palha', { porLado: 3 })) pedacos.push(naCabeca(geo, papel))
  }

  // a máscara de olhos de gato: a faixa preta em volta dos olhos, com a ponta virada pra cima nas têmporas e um bico na
  // ponte do nariz; as pontas entram por baixo da touca
  const MEIA = 1.28
  const mascara: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * 2 * MEIA
    const t = Math.abs(a) / MEIA
    const cima = 0.727 + 0.015 * suave(t, 0.5, 1) - 0.0015 * Math.exp(-((a / 0.12) ** 2))
    const embaixo = 0.7005 - 0.0035 * Math.exp(-((a / 0.13) ** 2)) + 0.0385 * suave(t, 0.58, 1) ** 1.4
    const y = lerp(embaixo, cima, v)
    const r = rosto(y) + 0.0024 + 0.0012 * Math.exp(-((a / 0.2) ** 2)) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(40, 5, mascara, 0.0022), 'vidro'))
  pedacos.push(naCabeca(fio([...aoLongoDeU(mascara, 0, 40, 0.0009), ...aoLongoDeU(mascara, 1, 40, 0.0009, 1, 0)], 0.0011), 'vidro'))
  // os olhos acesos, amendoados e puxados pra cima, com a pupila em risco
  for (const [s] of LADOS) {
    const y = 0.7135
    const a = s * 0.39
    const r = rosto(y) + 0.0052
    pedacos.push(naCabeca(noLugar(new THREE.SphereGeometry(0.0083, 14, 6), v3(Math.sin(a) * r, y, Math.cos(a) * r), [0, a, s * 0.32], [1, 0.4, 0.32]), 'brilho'))
    const rp = r + 0.0024
    pedacos.push(naCabeca(noLugar(new THREE.SphereGeometry(0.0062, 8, 6), v3(Math.sin(a) * rp, y, Math.cos(a) * rp), [0, a, 0], [0.15, 0.5, 0.25]), 'vidro'))
  }

  // o lenço sobre o nariz: em cima rente ao rosto (um pouco mais alto no nariz), embaixo caindo do queixo em ponta sobre
  // o peito, e atrás estreitando até o nó na nuca. Segue a cabeça em cima e o peito embaixo (o osso do pescoço).
  const LADO = 2.72
  const altoDoLenco = (a: number) => 0.6955 - 0.029 * suave(Math.abs(a), 0.7, LADO)
  const baixoDoLenco = (a: number) => {
    const t = Math.abs(a)
    return lerp(0.619 + 0.033 * Math.min(1, t / 0.95) ** 1.2, 0.657, suave(t, 1.6, LADO))
  }
  // embaixo do queixo o pano cai quase reto, na frente do pescoço, e a ponta pousa no alto do peito
  const perfil = (y: number) => (y >= 0.667 ? rosto(y) + 0.0052 : lerp(0.1, rosto(0.667) + 0.0052, ((y - 0.619) / 0.048) ** 0.8))
  const lenco: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * 2 * LADO
    const y = lerp(baixoDoLenco(a), altoDoLenco(a), v)
    const nariz = 0.0045 * Math.exp(-((a / 0.32) ** 2) - ((y - 0.688) / 0.011) ** 2)
    // as dobras do pano caindo do queixo
    const dobras = 0.0016 * Math.sin(a * 9) * suave(0.667 - y, 0, 0.05)
    const r = perfil(y) + nariz + dobras + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const noLenco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: PESCOCO })
  pedacos.push(noLenco(placa(48, 10, lenco, 0.0024), 'detalhe'))
  // a barra costurada e os pontos dela
  pedacos.push(noLenco(fio(aoLongoDeU(lenco, 0, 48, 0.0008), 0.0014), 'detalhe'), noLenco(fio(aoLongoDeU(lenco, 1, 48, 0.0008), 0.0012), 'detalhe'))
  for (let i = 0; i < 9; i++) {
    const u = 0.5 + (i - 4) * 0.045
    pedacos.push(noLenco(noLugar(new THREE.SphereGeometry(0.0011, 4, 3), lenco(u, 0.1, 0.0014)), 'armadura'))
  }
  // o estampado: as florzinhas claras (um ponto e quatro em volta)
  for (const [u, v] of [
    [0.5, 0.5],
    [0.42, 0.7],
    [0.58, 0.7],
    [0.44, 0.28],
    [0.56, 0.28],
    [0.36, 0.5],
    [0.64, 0.5],
    [0.3, 0.75],
    [0.7, 0.75],
  ]) {
    const meio = naSuperficie(lenco, u, v)
    const x = v3(0, 1, 0).cross(meio.n).normalize()
    const y = meio.n.clone().cross(x)
    pedacos.push(noLenco(noLugar(new THREE.SphereGeometry(0.0012, 5, 3), meio.p.clone().addScaledVector(meio.n, 0.0012)), 'armadura'))
    for (let k = 0; k < 4; k++) {
      const f = (k / 4) * VOLTA + 0.4
      const p = meio.p.clone().addScaledVector(meio.n, 0.001).addScaledVector(x, 0.0026 * Math.cos(f)).addScaledVector(y, 0.0026 * Math.sin(f))
      pedacos.push(noLenco(noLugar(new THREE.SphereGeometry(0.0011, 5, 3), p, [0, 0, 0], [1, 1, 0.5]), 'armadura'))
    }
  }
  // o nó na nuca e as duas pontas soltas, caindo pras costas (embaixo seguem o peito)
  const no = v3(0, 0.662, -(perfil(0.662) + 0.009))
  pedacos.push(noLenco(conta(0.0085, no, [1.25, 0.85, 0.8]), 'detalhe'))
  for (const s of [1, -1]) {
    const pontaDoLenco: Ponto = (u, v, mais = 0) => {
      const y = lerp(0.62, 0.661, v)
      const meia = lerp(0.0015, 0.0065, v ** 0.7)
      const x = s * (0.004 + (1 - v) * 0.011) + (u - 0.5) * 2 * meia
      const z = -(lerp(0.104, perfil(0.661) + 0.012, v) + 0.0012 * Math.sin(v * 9 + s) + mais)
      return v3(x, y, z)
    }
    pedacos.push(noLenco(placa(2, 7, pontaDoLenco, 0.0018), 'detalhe'))
  }
  return pedacos
}

// --- os ombros ---------------------------------------------------------------------------------------
/** Um ponto da calota do ombro, com o polo virado pra cima e pra fora (u dá a volta no polo; v vai do polo até a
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

/** As ombreiras de couro: a calota de cima e a lâmina de baixo, cada uma com a beira costurada e as tachas, a correia
 * com a fivela; no esquerdo, o remendo; no braço direito, a tira com a bolsinha das moedas pequenas. */
export function ombreirasDoGatuno(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const noOmbro = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const pedacos: PedacoDaArmadura[] = []
    // a lâmina de baixo primeiro, e a calota por cima dela
    for (const [v0, v1, raio] of [
      [0.5, 0.98, 0.0572],
      [0, 0.62, 0.06],
    ]) {
      const camada = (u: number, v: number, mais = 0) => naOmbreira(s, u, lerp(v0, v1, v), raio + 0.004 * v + 0.0006 * Math.sin(u * 40) + mais)
      pedacos.push(noOmbro(placa(32, v0 ? 4 : 8, camada, 0.004, true), 'palha'))
      pedacos.push(noOmbro(fio(volta(camada, 1, 48, 0.0008), 0.0021, true), 'vidro'))
      // a costura perto da beira e as tachas
      for (let i = 0; i < 26; i++) pedacos.push(noOmbro(noLugar(new THREE.SphereGeometry(0.0009, 4, 3), camada((i + 0.5) / 26, 0.86, 0.0012)), 'vidro'))
      for (let i = 0; i < 7; i++) pedacos.push(noOmbro(rebite(camada((i + 0.25) / 7, v0 ? 0.45 : 0.62, 0.0012), 0.0019), 'lamina'))
    }
    // a correia por cima, da frente às costas, com a fivela
    const correia = (u: number, v: number) => {
      const f = lerp(-1.4, 1.4, v)
      return naOmbreira(s, s > 0 ? 0.5 + f / VOLTA : 0.5 - f / VOLTA, 0.3 + (u - 0.5) * 0.15, 0.0625)
    }
    pedacos.push(noOmbro(placa(2, 16, correia, 0.0025), 'vidro'))
    const naCorreia = naSuperficie(correia, 0.5, 0.24)
    pedacos.push(noOmbro(orientado(fivela(0.0058, 0.0015), naCorreia.p.clone().addScaledVector(naCorreia.n, 0.002), v3(0, 0, 1), naCorreia.n), 'lamina'))
    if (s > 0) {
      // o remendo na calota de cima, na frente
      const ponto: Ponto = (u, v, mais = 0) => naOmbreira(s, lerp(0.08, 0.22, u), lerp(0.36, 0.56, v), 0.06 + (0.004 * lerp(0.36, 0.56, v)) / 0.62 + 0.0006 + mais)
      for (const [geo, papel] of remendo(ponto, 'detalhe', { porLado: 3 })) pedacos.push(noOmbro(geo, papel))
    } else {
      // a tira no braço com a bolsinha, por fora (no osso do braço: com o braço caído, o lado de cima é o de fora)
      const cima = uDeCimaDoBraco(s)
      const noBraco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Arm`, lado: s })
      pedacos.push(noBraco(placa(28, 1, (u, v) => emVoltaDoBraco(s, 0.19 + (v - 0.5) * 0.01, 0.0505, u), 0.0022, true), 'vidro'))
      const meio = emVoltaDoBraco(s, 0.19, 0.0595, cima)
      const fora = meio.clone().sub(v3(s * 0.19, Y_DA_MAO, 0)).setX(0).normalize()
      pedacos.push(
        noBraco(orientado(caixa(0.026, 0.02, 0.011, 0.004, v3(0, 0, 0)), meio, v3(1, 0, 0), fora), 'palha'),
        noBraco(orientado(caixa(0.028, 0.008, 0.013, 0.003, v3(0, 0, 0)), meio.clone().addScaledVector(fora, 0.0012), v3(1, 0, 0), fora), 'palha'),
        noBraco(conta(0.0022, meio.clone().addScaledVector(fora, 0.0068)), 'coroa'),
      )
    }
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** Uma gazua: o anel do cabo, a haste fina e a ponta de cada jeito (o gancho, o serrilhado, o losango e a chave de
 * tensão dobrada), da base até `rumo`, deitada na superfície de normal `fora`. */
function gazua(base: THREE.Vector3, rumo: THREE.Vector3, fora: THREE.Vector3, jeito: number, comprimento: number): [Geo, Papel][] {
  const r = rumo.clone().normalize()
  const lado = r.clone().cross(fora).normalize()
  const em = (d: number, l = 0, f = 0) => base.clone().addScaledVector(r, d).addScaledVector(lado, l).addScaledVector(fora, f)
  const pedacos: [Geo, Papel][] = [
    [orientado(new THREE.TorusGeometry(0.0032, 0.0008, 4, 10), em(-0.003), r, fora), 'lamina'],
    [bastao(0.0007, em(0), em(comprimento), 4), 'lamina'],
  ]
  const ponta2 = em(comprimento)
  if (jeito === 0) pedacos.push([fio([ponta2, em(comprimento + 0.003, 0.0005), em(comprimento + 0.0045, 0.0025)], 0.0007), 'lamina'])
  else if (jeito === 1) pedacos.push([fio(Array.from({ length: 7 }, (_, i) => em(comprimento + i * 0.0012, i % 2 ? 0.0016 : 0)), 0.0006), 'lamina'])
  else if (jeito === 2) pedacos.push([orientado(new THREE.CylinderGeometry(0.0022, 0.0022, 0.0008, 4).rotateX(Math.PI / 2), em(comprimento + 0.0018), r, fora), 'lamina'])
  else pedacos.push([fio([ponta2, em(comprimento + 0.002, 0, 0.0005), em(comprimento + 0.002, 0.004, 0.0005)], 0.0008), 'lamina'])
  return pedacos
}

/** As luvas sem dedos, as faixas de pano no pulso e as braçadeiras de couro amarradas por baixo, com a beira costurada;
 * no braço esquerdo, o estojo das gazuas por cima (quatro gazuas presas, de anel pro cotovelo); no direito, a bolsinha
 * do pulso com a tampa. A mão de sempre continua por baixo. */
export function luvasDoGatuno(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const naMao = (geo: Geo, papel: Papel) => daqui(geo, papel, `${lado}Hand`)
    const cima = uDeCimaDoBraco(s)
    const X0 = 0.318
    const X1 = 0.258
    const raioEm = (x: number) => lerp(0.0425, 0.0478, (X0 - x) / (X0 - X1))
    const pedacos: PedacoDaArmadura[] = [
      daqui(punho(s, X0, X1, 0.0425, 0.0478, { espessura: 0.0045, nu: 24, relevo: (u, v) => 0.0006 * Math.sin(u * 60) + 0.0009 * Math.sin(v * 22) }), 'palha'),
      daqui(fio(Array.from({ length: 24 }, (_, i) => emVoltaDoBraco(s, X0 - 0.001, raioEm(X0) + 0.0028, i / 24)), 0.0022, true), 'vidro'),
      daqui(fio(Array.from({ length: 24 }, (_, i) => emVoltaDoBraco(s, X1 + 0.001, raioEm(X1) + 0.0028, i / 24)), 0.0022, true), 'vidro'),
    ]
    // a costura nas duas beiras da braçadeira
    for (const x of [X0 - 0.006, X1 + 0.006])
      for (let i = 0; i < 20; i++) pedacos.push(daqui(noLugar(new THREE.SphereGeometry(0.0008, 4, 3), emVoltaDoBraco(s, x, raioEm(x) + 0.0028, i / 20)), 'vidro'))
    // o cordão cruzado embaixo do braço, por ilhoses
    const baixo = cima + 0.5
    const cordao: THREE.Vector3[] = []
    for (let i = 0; i <= 8; i++) {
      const x = lerp(X0 - 0.008, X1 + 0.008, i / 8)
      cordao.push(emVoltaDoBraco(s, x, raioEm(x) + 0.0022, baixo + (i % 2 ? 0.05 : -0.05)))
    }
    pedacos.push(daqui(fio(cordao, 0.0011), 'vidro'))
    for (let i = 0; i <= 8; i++) {
      const x = lerp(X0 - 0.008, X1 + 0.008, i / 8)
      const p = emVoltaDoBraco(s, x, raioEm(x) + 0.0018, baixo + (i % 2 ? 0.05 : -0.05))
      pedacos.push(daqui(rebite(p, 0.0014), 'lamina'))
    }
    // as faixas de pano no pulso, em espiral, entre a luva e a braçadeira, com a ponta solta
    const VOLTAS = 2.6
    const passo = 0.016 / VOLTAS
    const faixa = (u: number, v: number, mais = 0) => {
      const t = u * VOLTAS
      const x = 0.337 - t * passo + (v - 0.5) * passo * 1.3
      return emVoltaDoBraco(s, x, 0.0405 + 0.0011 * v + mais, cima + s * t)
    }
    pedacos.push(daqui(placa(64, 1, faixa, 0.0016), 'detalhe'))
    const solta = emVoltaDoBraco(s, 0.322, 0.0425, baixo + 0.08)
    pedacos.push(daqui(placa(1, 4, (u, v) => solta.clone().add(v3(s * (u - 0.5) * 0.006, -v * 0.014, v * 0.002)), 0.0014), 'detalhe'))

    // a luva sem dedos: o couro no dorso e na palma, a beira cortada nos nós e a tira do pulso com a fivela
    pedacos.push(
      naMao(caixa(0.04, 0.0065, 0.046, 0.0028, v3(s * 0.355, Y_DA_MAO + 0.0195, 0)), 'palha'),
      naMao(caixa(0.034, 0.005, 0.042, 0.0022, v3(s * 0.352, Y_DA_MAO - 0.0195, 0)), 'palha'),
      naMao(noLugar(new THREE.CylinderGeometry(0.0028, 0.0028, 0.046, 8), v3(s * 0.375, Y_DA_MAO + 0.0205, 0), [Math.PI / 2, 0, 0]), 'palha'),
      naMao(placa(1, 12, (u, v) => v3(s * (0.337 + (u - 0.5) * 0.007), Y_DA_MAO + 0.0245 * Math.cos(v * VOLTA), 0.0262 * Math.sin(v * VOLTA)), 0.002, true), 'vidro'),
      naMao(orientado(fivela(0.0042, 0.0012), v3(s * 0.337, Y_DA_MAO + 0.0262, 0.004), v3(0, 0, 1), v3(0, 1, 0)), 'lamina'),
    )
    // a costura do dorso, do pulso aos nós
    for (let i = 0; i < 7; i++) pedacos.push(naMao(noLugar(new THREE.SphereGeometry(0.0008, 4, 3), v3(s * (0.342 + i * 0.0045), Y_DA_MAO + 0.0232, -0.012)), 'vidro'))
    for (let i = 0; i < 7; i++) pedacos.push(naMao(noLugar(new THREE.SphereGeometry(0.0008, 4, 3), v3(s * (0.342 + i * 0.0045), Y_DA_MAO + 0.0232, 0.012)), 'vidro'))

    if (s > 0) {
      // o estojo das gazuas em cima do antebraço: o couro com as duas presilhas e as quatro gazuas lado a lado
      const estojo = (u: number, v: number, mais = 0) => {
        const x = lerp(0.31, 0.27, v)
        return emVoltaDoBraco(s, x, raioEm(x) + 0.0052 + mais, cima + (u - 0.5) * 0.26)
      }
      pedacos.push(daqui(placa(10, 4, estojo, 0.0025), 'palha'), daqui(fio([...aoLongoDeU(estojo, 0, 10, 0.0008), ...aoLongoDeU(estojo, 1, 10, 0.0008, 1, 0)], 0.0012), 'vidro'))
      for (let k = 0; k < 4; k++) {
        const u = cima + (k - 1.5) * 0.048
        const base = emVoltaDoBraco(s, 0.312, raioEm(0.312) + 0.0098, u)
        const fim = emVoltaDoBraco(s, 0.276, raioEm(0.276) + 0.0098, u)
        const fora = base.clone().sub(v3(s * 0.312, Y_DA_MAO, 0)).setX(0).normalize()
        for (const [geo, papel] of gazua(base, fim.clone().sub(base), fora, k, 0.03)) pedacos.push(daqui(geo, papel))
      }
      for (const x of [0.302, 0.281]) pedacos.push(daqui(placa(14, 1, (u, v) => emVoltaDoBraco(s, x + (v - 0.5) * 0.0055, raioEm(x) + 0.0112, cima + (u - 0.5) * 0.3), 0.0018), 'vidro'))
    } else {
      // a bolsinha do pulso, em cima, com a tampa e o botão
      const meio = emVoltaDoBraco(s, 0.29, raioEm(0.29) + 0.009, cima)
      const fora = meio.clone().sub(v3(s * 0.29, Y_DA_MAO, 0)).setX(0).normalize()
      pedacos.push(
        daqui(orientado(caixa(0.03, 0.024, 0.012, 0.004, v3(0, 0, 0)), meio, v3(1, 0, 0), fora), 'palha'),
        daqui(orientado(caixa(0.032, 0.011, 0.014, 0.003, v3(0, 0, 0)), meio.clone().addScaledVector(fora, 0.0012), v3(1, 0, 0), fora), 'palha'),
        daqui(conta(0.0023, meio.clone().addScaledVector(fora, 0.0075)), 'lamina'),
      )
    }
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const COLETE = { baixo: 0.395, alto: 0.612, folga: 0.0115 }
/** A meia abertura da frente do colete em cada altura: mais larga em cima (o V da camisa). */
const vao = (y: number) => lerp(0.085, 0.2, (y - COLETE.baixo) / (COLETE.alto - COLETE.baixo))
/** O colete: u dá a volta da beira esquerda da frente até a direita (pelas costas), v sobe. */
const pontoDoColete: Ponto = (u, v, mais = 0) => {
  const y = lerp(COLETE.baixo, COLETE.alto, v)
  const a = lerp(vao(y), VOLTA - vao(y), u)
  return noTronco(a, y, COLETE.folga + 0.0006 * Math.sin(y * 260 + a * 3) + mais)
}

/** A corda enrolada a tiracolo, do ombro esquerdo ao quadril direito e de volta pelas costas: três voltas lado a lado,
 * cada uma de dois fios torcidos, e as amarras. */
function caminhoDaCorda(): THREE.CatmullRomCurve3 {
  const em = (a: number, y: number, folga: number) => noTronco(a, y, folga)
  return new THREE.CatmullRomCurve3(
    [
      v3(0.084, 0.627, -0.024),
      v3(0.081, 0.622, 0.047),
      em(0.6, 0.562, 0.03),
      em(0.17, 0.507, 0.034),
      em(-0.32, 0.456, 0.037),
      em(-0.8, 0.418, 0.038),
      em(-1.45, 0.405, 0.036),
      em(-2.15, 0.43, 0.026),
      em(-2.75, 0.49, 0.023),
      em(2.75, 0.555, 0.023),
      em(2.2, 0.6, 0.024),
    ],
    true,
    'centripetal',
  )
}

/** O colete de couro amarrado na frente, por cima da camisa: o cordão cruzado pelos ilhoses com o laço em cima, as
 * lapelas, as costuras e os remendos; o cinto largo com a fivela, as bolsas, a bolsa de moedas com as moedas de ouro, o
 * molho de chaves no aro, a corda a tiracolo com o gancho de três pontas pendurado no quadril direito e as fraldas da
 * camisa. Nas costas, o saco do roubo com o cálice e o colar aparecendo (sai com a capa: o pano passaria por ele). No
 * cavalo, as fraldas mais curtas. */
export function coleteDoGatuno(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const pedacos: PedacoDaArmadura[] = []
  // a camisa por baixo, à vista no V da frente
  const camisa: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * 0.76
    const y = lerp(0.39, 0.63, v)
    // em cima, a gola da camisa fecha em volta do pescoço
    const r = (y <= 0.612 ? raioDoTronco(y) + 0.0062 : lerp(raioDoTronco(0.612) + 0.0062, 0.084, (y - 0.612) / 0.018)) + 0.0011 * Math.sin(a * 30) * (1 - v * 0.5) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(noPeito(placa(16, 10, camisa, 0.0025), 'detalhe'))
  // o colete, as beiras pespontadas, a barra e as costuras dos lados
  pedacos.push(noPeito(placa(64, 12, pontoDoColete, 0.0042), 'palha'))
  for (const u of [0, 1]) {
    pedacos.push(noPeito(fio(Array.from({ length: 13 }, (_, i) => pontoDoColete(u, i / 12, 0.0012)), 0.0022), 'vidro'))
    for (let i = 0; i < 16; i++) pedacos.push(noPeito(noLugar(new THREE.SphereGeometry(0.0008, 4, 3), pontoDoColete(u ? 0.993 : 0.007, (i + 0.5) / 16, 0.0026)), 'vidro'))
  }
  pedacos.push(noPeito(fio(aoLongoDeU(pontoDoColete, 0, 64, 0.0012), 0.0024), 'vidro'))
  for (const u of [0.25, 0.75]) for (let i = 0; i < 14; i++) pedacos.push(noPeito(noLugar(new THREE.SphereGeometry(0.0008, 4, 3), pontoDoColete(u, (i + 0.5) / 14, 0.0024)), 'vidro'))
  // a gola em pé em volta do pescoço, das lapelas pras costas (cobre o alto do tronco)
  const gola: Ponto = (u, v, mais = 0) => {
    const g = vao(COLETE.alto) + 0.12
    const a = lerp(g, VOLTA - g, u)
    const y = lerp(COLETE.alto - 0.004, 0.641, v)
    const r = lerp(raioDoTronco(COLETE.alto) + COLETE.folga + 0.001, 0.075, v ** 0.8) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(noPeito(placa(40, 4, gola, 0.0035), 'palha'), noPeito(fio(aoLongoDeU(gola, 1, 40, 0.001), 0.0018), 'vidro'))
  // os ilhoses e o cordão cruzado, com o laço e as pontas em cima
  const ILHOSES = 7
  const ilhos = (lado: 1 | -1, k: number) => {
    const y = lerp(0.412, 0.585, k / (ILHOSES - 1))
    return noTronco(lado * (vao(y) + 0.028), y, COLETE.folga + 0.0034)
  }
  for (let k = 0; k < ILHOSES; k++)
    for (const lado of [1, -1] as const) {
      const p = ilhos(lado, k)
      pedacos.push(noPeito(orientado(new THREE.TorusGeometry(0.0026, 0.0008, 4, 10), p, v3(1, 0, 0), foraDoTronco(p)), 'lamina'))
    }
  for (const comeca of [1, -1] as const) {
    const cordao: THREE.Vector3[] = []
    for (let k = 0; k < ILHOSES; k++) {
      const lado = (k % 2 === 0 ? comeca : -comeca) as 1 | -1
      const p = ilhos(lado, k)
      cordao.push(p)
      if (k < ILHOSES - 1) {
        const q = ilhos(-lado as 1 | -1, k + 1)
        const meio = p.clone().add(q).multiplyScalar(0.5)
        cordao.push(meio.addScaledVector(foraDoTronco(meio), 0.004))
      }
    }
    pedacos.push(noPeito(fio(cordao, 0.0011), 'vidro'))
  }
  {
    const laco = noTronco(0, 0.594, COLETE.folga + 0.006)
    const fora = foraDoTronco(laco)
    pedacos.push(noPeito(conta(0.0028, laco), 'vidro'))
    for (const s of [1, -1]) {
      pedacos.push(noPeito(orientado(new THREE.TorusGeometry(0.0045, 0.001, 4, 10), laco.clone().add(v3(s * 0.0055, 0.0015, 0)), v3(1, 0, 0), fora), 'vidro'))
      pedacos.push(noPeito(fio([laco, laco.clone().add(v3(s * 0.003, -0.01, 0.002)), laco.clone().add(v3(s * 0.006, -0.022, 0.001))], 0.001), 'vidro'))
    }
  }
  // as lapelas dobradas pra fora no alto da frente
  for (const s of [1, -1]) {
    const lapela: Ponto = (u, v, mais = 0) => {
      const y = lerp(0.611, 0.548, v)
      const g = vao(y)
      const a = s * lerp(lerp(g, g + 0.5, u), g + 0.02, v)
      return noTronco(a, y, COLETE.folga + 0.0045 + 0.0025 * (1 - v) + mais)
    }
    pedacos.push(noPeito(placa(6, 5, lapela, 0.003), 'palha'), noPeito(fio([...aoLongoDeV(lapela, 0, 5, 0.001), ...aoLongoDeV(lapela, 1, 5, 0.001, 1, 0)], 0.0014), 'vidro'))
  }
  // os remendos: um na frente, à esquerda, e um nas costas
  for (const [a0, y0, larg, alt, giro] of [
    [0.95, 0.47, 0.42, 0.036, 0.08],
    [Math.PI - 0.55, 0.54, 0.38, 0.032, -0.1],
  ]) {
    const ponto: Ponto = (u, v, mais = 0) => {
      const a = a0 + (u - 0.5) * larg + (v - 0.5) * giro
      const y = y0 + (v - 0.5) * alt - (u - 0.5) * giro * 0.04
      return noTronco(a, y, COLETE.folga + 0.0042 + mais)
    }
    for (const [geo, papel] of remendo(ponto, 'detalhe')) pedacos.push(noPeito(geo, papel))
  }

  // o cinto largo e a fivela quadrada
  pedacos.push(noPeito(cintaNoTronco(0.374, 0.402, 0.02, { nu: 48, espessura: 0.0035 }), 'vidro'))
  pedacos.push(noPeito(fio(volta((u, v) => noTronco((u - 0.5) * VOLTA, lerp(0.376, 0.4, v), 0.0236), 0.5, 64), 0.0006, true), 'palha'))
  {
    const p = noTronco(0, 0.388, 0.025)
    pedacos.push(
      noPeito(orientado(new THREE.TorusGeometry(0.011, 0.0024, 4, 4).rotateZ(Math.PI / 4).scale(1.1, 0.95, 1), p, v3(1, 0, 0), v3(0, 0, 1)), 'armadura'),
      noPeito(orientado(new THREE.BoxGeometry(0.0024, 0.017, 0.003), p.clone().add(v3(0.002, 0, 0.001)), v3(1, 0, 0), v3(0, 0, 1)), 'armadura'),
    )
  }
  const naCintura = (a: number, y: number, fora: number) => noTronco(a, y, fora)
  const nasCostas = (a: number) => Math.cos(a) < -0.4
  // as bolsas do cinto
  for (const [a, largura, alto] of [
    [-1.95, 0.03, 0.034],
    [2.05, 0.026, 0.03],
    [-1.25, 0.022, 0.026],
  ]) {
    const p = naCintura(a, 0.378, 0.033)
    const x = v3(Math.cos(a), 0, -Math.sin(a))
    const n = v3(Math.sin(a), 0, Math.cos(a))
    const osso = ossoDoPainel(a)
    const soSemCapa = nasCostas(a)
    pedacos.push(
      { geo: orientado(caixa(largura, alto, 0.014, 0.004, v3(0, 0, 0)), p, x, n), papel: 'palha', osso, soSemCapa },
      { geo: orientado(caixa(largura + 0.002, 0.012, 0.016, 0.003, v3(0, 0, 0)), p.clone().add(v3(0, alto / 2 - 0.004, 0)).addScaledVector(n, 0.001), x, n), papel: 'palha', osso, soSemCapa },
      { geo: conta(0.0024, p.clone().add(v3(0, alto / 2 - 0.009, 0)).addScaledVector(n, 0.0095)), papel: 'lamina', osso, soSemCapa },
    )
  }

  // a bolsa de moedas no quadril esquerdo: o saquinho de veludo franzido, o cordão e as moedas de ouro na boca
  {
    const a = 1.18
    const n = v3(Math.sin(a), 0, Math.cos(a))
    const x = v3(Math.cos(a), 0, -Math.sin(a))
    const centro = naCintura(a, 0.346, 0.043)
    const osso = ossoDoPainel(a)
    const daBolsa = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso })
    const corpo = new THREE.SphereGeometry(0.0175, 16, 10)
    const pos = corpo.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i)
      const py = pos.getY(i)
      const pz = pos.getZ(i)
      const ang = Math.atan2(pz, px)
      const fundo = py < 0 ? 1 - 0.18 * (py / 0.0175) ** 2 : 1
      const dobras = 1 + 0.06 * Math.sin(ang * 7) * Math.max(0, py / 0.0175)
      pos.setXYZ(i, px * dobras * fundo * 1.05, py * 1.08, pz * dobras * 0.72)
    }
    corpo.computeVertexNormals()
    pedacos.push(daBolsa(orientado(corpo, centro, x, n), 'detalhe'))
    const boca = centro.clone().add(v3(0, 0.0215, 0))
    pedacos.push(
      daBolsa(orientado(new THREE.CylinderGeometry(0.0062, 0.0085, 0.008, 12), boca, x, n), 'detalhe'),
      daBolsa(orientado(new THREE.CylinderGeometry(0.0105, 0.0058, 0.0065, 12, 1, true), boca.clone().add(v3(0, 0.0068, 0)), x, n), 'detalhe'),
      daBolsa(orientado(new THREE.TorusGeometry(0.0065, 0.0012, 4, 12).rotateX(Math.PI / 2), boca.clone().add(v3(0, 0.001, 0)), x, n), 'coroa'),
      // o cordão subindo até o cinto
      daBolsa(fio([boca.clone().addScaledVector(n, 0.006), boca.clone().add(v3(0, 0.012, 0)).addScaledVector(n, 0.004), naCintura(a, 0.39, 0.026)], 0.001), 'coroa'),
    )
    for (const [dx, dy, giro] of [
      [-0.003, 0.009, 0.5],
      [0.0035, 0.0105, -0.35],
      [0.0005, 0.012, 0.1],
    ]) {
      const p = boca.clone().addScaledVector(x, dx).add(v3(0, dy, 0))
      pedacos.push(daBolsa(orientado(new THREE.CylinderGeometry(0.0042, 0.0042, 0.0011, 14).rotateX(Math.PI / 2).rotateY(giro), p, x, n), 'coroa'))
    }
  }

  // o molho de chaves na frente, à esquerda: a tira, o aro e quatro chaves penduradas de jeitos diferentes
  {
    const a = 0.52
    const n = v3(Math.sin(a), 0, Math.cos(a))
    const x = v3(Math.cos(a), 0, -Math.sin(a))
    const osso = ossoDoPainel(a)
    const dasChaves = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso })
    const presilha = naCintura(a, 0.383, 0.026)
    const aro = naCintura(a, 0.352, 0.04)
    pedacos.push(
      dasChaves(orientado(caixa(0.007, 0.026, 0.003, 0.0012, v3(0, 0, 0)), presilha.clone().add(v3(0, -0.008, 0)), x, n), 'vidro'),
      dasChaves(orientado(new THREE.TorusGeometry(0.0085, 0.0011, 5, 18), aro, x, n), 'coroa'),
    )
    for (const [giro, comprimento, dentes] of [
      [-0.55, 0.024, 2],
      [-0.15, 0.03, 3],
      [0.2, 0.026, 1],
      [0.55, 0.02, 2],
    ]) {
      const rumo = v3(0, -1, 0).applyAxisAngle(n, giro)
      const lado = rumo.clone().cross(n).normalize()
      const topo = aro.clone().addScaledVector(rumo, 0.0085).addScaledVector(n, 0.0012 * Math.sign(giro + 0.01))
      const em = (d: number, l = 0) => topo.clone().addScaledVector(rumo, d).addScaledVector(lado, l)
      pedacos.push(
        dasChaves(orientado(new THREE.TorusGeometry(0.0034, 0.0011, 4, 10), em(0.0035), lado, n), 'coroa'),
        dasChaves(bastao(0.0011, em(0.007), em(comprimento), 5), 'coroa'),
        dasChaves(orientado(new THREE.BoxGeometry(0.0012, 0.003, 0.0012), em(0.0085), lado, n), 'coroa'),
      )
      for (let d = 0; d < dentes; d++) pedacos.push(dasChaves(orientado(new THREE.BoxGeometry(0.004, 0.0022, 0.0013), em(comprimento - 0.0015 - d * 0.0035, 0.0025), lado, n), 'coroa'))
    }
  }

  // a corda enrolada a tiracolo: três voltas lado a lado, cada uma de dois fios torcidos, e as amarras de pano escuro
  const corda = caminhoDaCorda()
  const PONTOS = 220
  for (const desvio of [-0.0058, 0, 0.0058]) {
    for (const fase of [0, Math.PI]) {
      const pontos: THREE.Vector3[] = []
      for (let i = 0; i < PONTOS; i++) {
        const t = i / PONTOS
        const p = corda.getPoint(t)
        const f = foraDoTronco(p)
        const lado = corda.getTangent(t).cross(f).normalize()
        const giro = t * 260 + fase + desvio * 400
        pontos.push(
          p
            .addScaledVector(lado, desvio)
            .addScaledVector(lado, 0.0013 * Math.cos(giro))
            .addScaledVector(f, 0.0013 * Math.sin(giro) + 0.0008 * Math.sin(t * 40 + desvio * 300)),
        )
      }
      // fino e comprido: 5 lados e uns 8 passos por volta da torção bastam (com os 660 do `fio`, eram 47 mil triângulos)
      pedacos.push(noPeito(tubo(pontos, () => 0.00185, { lados: 5, passos: 330, fechado: true }), 'palha'))
    }
  }
  for (const t of [0.12, 0.3, 0.52, 0.86]) {
    const p = corda.getPoint(t)
    const f = foraDoTronco(p)
    const ao = corda.getTangent(t)
    const lado = ao.clone().cross(f).normalize()
    const n = lado.clone().cross(ao).normalize()
    pedacos.push(noPeito(orientado(new THREE.CylinderGeometry(1, 1, 0.0055, 12).scale(0.0118, 1, 0.0052), p, lado, n), 'vidro'))
  }

  // a ponta da corda caindo do quadril direito até o gancho de três pontas
  {
    const a = -0.86
    const osso: Osso = ossoDoPainel(a)
    const doGancho = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso })
    const n = v3(Math.sin(a), 0, Math.cos(a))
    const lado = v3(Math.cos(a), 0, -Math.sin(a))
    const de = corda.getPoint(0.42)
    const anel = naCintura(a, 0.352, 0.046)
    const pontos: THREE.Vector3[] = []
    for (let i = 0; i <= 30; i++) {
      const t = i / 30
      const p = de.clone().lerp(anel.clone().add(v3(0, 0.004, 0)), t)
      p.addScaledVector(n, 0.006 * Math.sin(t * Math.PI))
      p.addScaledVector(lado, 0.001 * Math.cos(t * 30))
      pontos.push(p)
    }
    pedacos.push(doGancho(fio(pontos, 0.0026), 'palha'))
    pedacos.push(doGancho(fio(pontos.map((p, i) => p.clone().addScaledVector(lado, 0.0017 * Math.cos(i * 1.7)).addScaledVector(n, 0.0017 * Math.sin(i * 1.7))), 0.0009), 'palha'))
    // o nó no anel
    pedacos.push(doGancho(conta(0.0042, anel.clone().add(v3(0, 0.005, 0))), 'palha'))
    pedacos.push(doGancho(orientado(new THREE.TorusGeometry(0.0042, 0.0012, 5, 12), anel, lado, n), 'lamina'))
    // a haste e as três pontas, abertas pra fora e pros lados, voltando pra cima
    const pe = anel.clone().add(v3(0, -0.038, 0))
    pedacos.push(doGancho(bastao(0.0021, anel.clone().add(v3(0, -0.004, 0)), pe, 8), 'lamina'), doGancho(conta(0.0034, pe), 'lamina'))
    for (const giro of [0, 2.0, -2.0]) {
      const d = n.clone().applyAxisAngle(v3(0, 1, 0), giro)
      const em = (fora: number, cima: number) => pe.clone().addScaledVector(d, fora).add(v3(0, cima, 0))
      const curva = [em(0, 0), em(0.006, -0.003), em(0.012, -0.0015), em(0.0155, 0.004), em(0.016, 0.011)]
      pedacos.push(doGancho(fio(curva, 0.0018), 'lamina'))
      pedacos.push(doGancho(ponta(0.0019, 0.0075, em(0.016, 0.0105), v3(0, 1, 0).addScaledVector(d, -0.35)), 'lamina'))
    }
  }

  // as fraldas da camisa embaixo do cinto, com a barra desfiada, uma por cima da outra nas beiras
  const cavalo = tipo === 'n'
  const r0 = raioDoTronco(0.39) + 0.017
  for (const [a0, meia, baixo, abre] of [
    [0, 0.8, 0.3, 0.12],
    [1.45, 0.85, 0.31, 0.13],
    [-1.45, 0.85, 0.31, 0.13],
    [Math.PI, 0.85, 0.3, 0.05],
  ] as const) {
    // no cavalo, todas mais curtas (a de trás fica, senão abria uma fresta acima da sela)
    const ate = cavalo ? 0.345 : baixo
    const ponto = pontoDoPainel(a0, meia, 0.39, (u) => ate + 0.008 * Math.sin(u * 23 + a0) + 0.005 * Math.sin(u * 9), r0, abre, (u, v) => 0.0015 * Math.sin(u * Math.PI * 4) * (1 - v))
    const osso = ossoDoPainel(a0)
    pedacos.push({ geo: placa(12, 8, ponto, 0.0025), papel: 'detalhe', osso })
  }

  // nas costas, o saco do roubo: a juta cheia e calombuda, o remendo, a boca franzida e amarrada na corda, o cálice de
  // ouro e o colar pendurados pra fora (sai com a capa)
  {
    const nasCostas2 = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO, soSemCapa: true })
    const centro = v3(-0.01, 0.47, -(raioDoTronco(0.47) + COLETE.folga + 0.0255))
    const saco = new THREE.SphereGeometry(1, 24, 16)
    const pos = saco.getAttribute('position')
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i)
      const py = pos.getY(i)
      const pz = pos.getZ(i)
      const calombo = 1 + 0.07 * Math.sin(px * 5 + py * 3) * Math.cos(pz * 4 - py * 2) + 0.05 * Math.sin(py * 7 + px * 2)
      // o lado das costas (+Z) chato, encostado; o de fora cheio, afinando em cima até a boca
      const cima = py > 0 ? 1 - 0.32 * py ** 2 : 1 - 0.1 * py ** 2
      pos.setXYZ(i, px * 0.06 * calombo * cima, py * 0.064, pz > 0 ? pz * 0.024 : pz * 0.048 * calombo * cima)
    }
    saco.computeVertexNormals()
    saco.rotateZ(0.12)
    saco.translate(centro.x, centro.y, centro.z)
    pedacos.push(nasCostas2(saco, 'palha'))
    // a costura de baixo do saco e o remendo
    for (let i = 0; i < 11; i++) {
      const t = (i - 5) / 5
      pedacos.push(nasCostas2(noLugar(new THREE.SphereGeometry(0.0011, 4, 3), centro.clone().add(v3(t * 0.04 + 0.006, -0.05 + 0.006 * t * t - t * 0.005, -0.03 + 0.008 * t * t))), 'vidro'))
    }
    {
      const ponto: Ponto = (u, v, mais = 0) => centro.clone().add(v3(lerp(-0.028, -0.004, u) + (v - 0.5) * 0.004, lerp(-0.028, -0.006, v) + (u - 0.5) * 0.003, -0.0405 - mais - 0.004 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)))
      for (const [geo, papel] of remendo(ponto, 'detalhe', { porLado: 3 })) pedacos.push(nasCostas2(geo, papel))
    }
    // a boca franzida, o cordão e a juta abrindo em cima
    const boca = centro.clone().add(v3(0.007, 0.068, -0.006))
    pedacos.push(
      nasCostas2(noLugar(new THREE.CylinderGeometry(0.0085, 0.018, 0.018, 14), boca.clone().add(v3(0, -0.009, 0)), [0, 0, 0.12], [1, 1, 0.75]), 'palha'),
      nasCostas2(noLugar(new THREE.TorusGeometry(0.0088, 0.002, 5, 14), boca, [Math.PI / 2, 0, 0.12], [1, 0.75, 1]), 'vidro'),
    )
    // a juta franzida saindo da boca: as abas amassadas abrindo pros lados
    for (let k = 0; k < 7; k++) {
      const f = (k / 7) * VOLTA + 0.3
      const rumo = v3(Math.cos(f) * 0.62, 1, Math.sin(f) * 0.5).normalize()
      const lado = v3(-Math.sin(f), 0, Math.cos(f))
      const comprimento = 0.014 + 0.004 * Math.sin(k * 2.3)
      const aba: Ponto = (u, v, mais = 0) =>
        boca
          .clone()
          .add(v3(Math.cos(f) * 0.007, 0.001, Math.sin(f) * 0.0055))
          .addScaledVector(rumo, v * comprimento)
          .addScaledVector(lado, (u - 0.5) * lerp(0.009, 0.012, v) + 0.002 * Math.sin(v * 5 + k))
          .add(v3(0, 0, mais))
      pedacos.push(nasCostas2(placa(2, 3, aba, 0.0016), 'palha'))
    }
    // o cálice de ouro aparecendo de lado, e o colar de contas caindo pela borda com o pingente aceso
    const calice = new THREE.LatheGeometry(
      [
        [0.0001, 0],
        [0.007, 0],
        [0.0068, 0.0012],
        [0.0018, 0.003],
        [0.0015, 0.011],
        [0.0045, 0.0135],
        [0.0075, 0.019],
        [0.0085, 0.025],
        [0.0078, 0.0252],
        [0.0068, 0.02],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      16,
    )
    pedacos.push(nasCostas2(noLugar(calice, boca.clone().add(v3(-0.006, 0.0, -0.002)), [-0.3, 0, 0.5], [1.35, 1.35, 1.35]), 'coroa'))
    const colar: THREE.Vector3[] = []
    for (let i = 0; i <= 12; i++) {
      const t = i / 12
      colar.push(boca.clone().add(v3(0.006 + t * 0.017, 0.012 - t * 0.05 + 0.02 * t * t, -0.008 - 0.017 * Math.sin(t * Math.PI * 0.8))))
    }
    for (const p of colar) pedacos.push(nasCostas2(conta(0.0021, p), 'coroa'))
    pedacos.push(nasCostas2(noLugar(new THREE.OctahedronGeometry(0.0042), colar[12].clone().add(v3(0.002, -0.005, -0.002)), [0, 0, 0], [1, 1.4, 0.7]), 'brilho'))
    // a tira que prende a boca do saco na corda
    pedacos.push(nasCostas2(fio([boca.clone().add(v3(0, 0.002, -0.006)), corda.getPoint(0.82), corda.getPoint(0.84)], 0.0013), 'vidro'))
  }
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** A calça larga de pano, enfiada nas botas, com as dobras; os remendos (de couro na coxa esquerda e na canela direita);
 * as joelheiras de couro costuradas, com a tira atrás e a fivela; a bolsa amarrada na coxa direita. */
export function calcaDoGatuno(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const perna = `${lado}Leg`
    const naCoxaDe = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: coxa, lado: s })
    const naPerna = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: perna, lado: s })
    const pedacos: PedacoDaArmadura[] = [
      naCoxaDe(naCoxa(s, 0.198, 0.355, (y, a) => 0.0095 + 0.0018 * Math.sin(a * 5 + y * 70) + 0.002 * suave(0.26 - y, 0, 0.06)), 'detalhe'),
      naPerna(cano(s, 0.118, 0.214, (y, a) => 0.0585 + 0.0016 * Math.sin(a * 6 + y * 90) + 0.003 * Math.sin(((y - 0.118) / 0.096) * Math.PI), { nu: 28, nv: 6 }), 'detalhe'),
    ]
    // o remendo de couro: na coxa esquerda, na frente; na canela direita, de lado
    if (s > 0) {
      const ponto: Ponto = (u, v, mais = 0) => emVoltaDaCoxa(s, lerp(0.27, 0.31, v) + (u - 0.5) * 0.006, 0.0118 + mais, 0.5 + s * lerp(0.0, 0.14, u) + (v - 0.5) * 0.02)
      for (const [geo, papel] of remendo(ponto, 'palha')) pedacos.push(naCoxaDe(geo, papel))
    } else {
      const ponto: Ponto = (u, v, mais = 0) => emVoltaDaCanela(s, lerp(0.135, 0.165, v) - (u - 0.5) * 0.005, 0.0615 + mais, 0.5 + s * lerp(0.08, 0.22, u))
      for (const [geo, papel] of remendo(ponto, 'palha', { porLado: 3 })) pedacos.push(naPerna(geo, papel))
    }
    // a joelheira de couro: a concha costurada, a tira por trás e a fivela de fora
    const meia = 0.95
    const joelheira: Ponto = (u, v, mais = 0) => {
      const a = (u - 0.5) * 2 * meia
      const y = lerp(0.17, 0.228, v)
      const bojo = 0.008 * Math.sin(Math.PI * v) * Math.cos(a * 0.9) + 0.0012 * Math.sin(u * 30)
      return emVoltaDaCanela(s, y, 0.064 + bojo + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(naPerna(placa(14, 6, joelheira, 0.0042), 'palha'))
    pedacos.push(naPerna(fio([...aoLongoDeU(joelheira, 0, 14, 0.001), ...aoLongoDeV(joelheira, 1, 6, 0.001), ...aoLongoDeU(joelheira, 1, 14, 0.001, 1, 0), ...aoLongoDeV(joelheira, 0, 6, 0.001, 1, 0)], 0.0017), 'vidro'))
    for (let i = 0; i < 12; i++) pedacos.push(naPerna(noLugar(new THREE.SphereGeometry(0.0008, 4, 3), joelheira((i + 0.5) / 12, 0.18, 0.0022)), 'vidro'))
    for (let i = 0; i < 12; i++) pedacos.push(naPerna(noLugar(new THREE.SphereGeometry(0.0008, 4, 3), joelheira((i + 0.5) / 12, 0.84, 0.0022)), 'vidro'))
    pedacos.push(naPerna(cano(s, 0.193, 0.201, () => 0.0625, { espessura: 0.002, nu: 24, nv: 1 }), 'vidro'))
    pedacos.push(naPerna(orientado(fivela(0.005, 0.0014), emVoltaDaCanela(s, 0.197, 0.0648, 0.5 + s * 0.26), v3(0, 0, 1), v3(s, 0, 0)), 'lamina'))
    if (s < 0) {
      // a bolsa amarrada na coxa direita, por fora, com as duas tiras
      const xFora = meioDaCoxa(s, 0.28) + s * 0.066
      for (const y of [0.262, 0.298]) pedacos.push(naCoxaDe(naCoxa(s, y, y + 0.008, () => 0.0128, { nu: 28, nv: 1, espessura: 0.0022 }), 'vidro'))
      pedacos.push(
        naCoxaDe(caixa(0.014, 0.036, 0.034, 0.005, v3(xFora, 0.279, 0.004)), 'palha'),
        naCoxaDe(caixa(0.016, 0.014, 0.036, 0.004, v3(xFora + s * 0.001, 0.294, 0.004)), 'palha'),
        naCoxaDe(conta(0.0025, v3(xFora + s * 0.0085, 0.289, 0.004)), 'coroa'),
      )
      for (let i = 0; i < 8; i++) pedacos.push(naCoxaDe(noLugar(new THREE.SphereGeometry(0.0008, 4, 3), v3(xFora + s * 0.0072, 0.264 + i * 0.0035, -0.013)), 'vidro'))
    }
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** As botas macias de couro: o pé de bico redondo com a sola fina e a costura em cima, o cano mole e enrugado, o punho
 * dobrado, as faixas de pano escuro cruzadas em volta do cano e por cima do peito do pé, com o nó e as pontas soltas
 * do lado de fora; na esquerda, o cabo da faquinha escondida no cano. */
export function botasDoGatuno(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const fora = 0.5 + s * 0.25
    const pedacos: PedacoDaArmadura[] = [
      daqui(caixa(0.093, 0.044, 0.132, 0.018, v3(s * 0.1, 0.025, 0.02)), 'palha'),
      daqui(caixa(0.097, 0.007, 0.138, 0.004, v3(s * 0.1, 0.0025, 0.022)), 'vidro'),
      // o bico redondo, macio
      daqui(conta(0.03, v3(s * 0.1, 0.023, 0.077), [1.02, 0.72, 1]), 'palha'),
      daqui(noLugar(new THREE.CylinderGeometry(0.031, 0.031, 0.006, 16), v3(s * 0.1, 0.0035, 0.08), [0, 0, 0], [1.04, 1, 1]), 'vidro'),
      // o cano mole, com as rugas, e o punho dobrado
      daqui(cano(s, 0.04, 0.122, (y, a) => 0.0545 + 0.0013 * Math.sin(a * 5 + y * 140) + 0.0012 * Math.sin(y * 210), { nu: 26, nv: 8 }), 'palha'),
      daqui(cano(s, 0.112, 0.134, (y, a) => 0.0612 + 0.0025 * ((y - 0.112) / 0.022) + 0.0012 * Math.sin(a * 7), { nu: 26, nv: 2 }), 'palha'),
      daqui(fio(Array.from({ length: 26 }, (_, i) => emVoltaDaCanela(s, 0.112, 0.0618, i / 26)), 0.0017, true), 'vidro'),
    ]
    // a costura em cima do pé, do tornozelo ao bico
    for (let i = 0; i < 10; i++) {
      const z = lerp(0.04, 0.1, i / 9)
      const y = z < 0.077 ? 0.048 : 0.023 + Math.sqrt(Math.max(0, 1 - ((z - 0.077) / 0.03) ** 2)) * 0.0218
      pedacos.push(daqui(noLugar(new THREE.SphereGeometry(0.0009, 4, 3), v3(s * 0.1 + 0.004, y + 0.0012, z)), 'vidro'))
      pedacos.push(daqui(noLugar(new THREE.SphereGeometry(0.0009, 4, 3), v3(s * 0.1 - 0.004, y + 0.0012, z)), 'vidro'))
    }
    // as faixas cruzadas no cano: duas espirais em sentidos contrários
    for (const sentido of [1, -1]) {
      const faixa = (u: number, v: number, mais = 0) => {
        const t = u
        const y = lerp(0.048, 0.108, t) + (v - 0.5) * 0.0075
        return emVoltaDaCanela(s, y, 0.0565 + 0.0012 * (sentido > 0 ? 1 : 0) + mais, fora + sentido * t * 1.5)
      }
      pedacos.push(daqui(placa(48, 1, faixa, 0.0017), 'vidro'))
    }
    // a faixa por cima do peito do pé e em volta do tornozelo
    pedacos.push(daqui(caixa(0.097, 0.047, 0.009, 0.005, v3(s * 0.1, 0.026, 0.05)), 'vidro'))
    pedacos.push(daqui(cano(s, 0.04, 0.048, () => 0.057, { espessura: 0.002, nu: 24, nv: 1 }), 'vidro'))
    // o nó do lado de fora e as duas pontas soltas
    const no = emVoltaDaCanela(s, 0.106, 0.06, fora)
    pedacos.push(daqui(conta(0.0045, no, [0.8, 1, 1]), 'vidro'))
    for (const [d, comprimento] of [
      [-0.004, 0.022],
      [0.004, 0.016],
    ]) {
      const base = no.clone().add(v3(s * 0.002, -0.002, d))
      pedacos.push(daqui(placa(1, 4, (u, v) => base.clone().add(v3(s * (0.002 + v * 0.002), -v * comprimento, (u - 0.5) * 0.005 + d * v)), 0.0014), 'vidro'))
    }
    // a faquinha escondida no cano da esquerda: só o cabo pra fora
    if (s > 0) {
      const base = emVoltaDaCanela(s, 0.146, 0.0625, fora + 0.08)
      for (const [geo, papel] of faca(base, v3(0, -1, 0), v3(s, 0, 0.3), { cabo: 0.022, lamina: 0.004, largura: 0.0044, cor: 'palha' })) pedacos.push(daqui(geo, papel))
    }
    return pedacos
  })
}
