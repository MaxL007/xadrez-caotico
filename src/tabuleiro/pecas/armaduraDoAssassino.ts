import * as THREE from 'three'
import { chifre, fio, LADOS, lerp, naSuperficie, noLugar, placa, raioDoTronco, TRONCO, v3, VOLTA, type Osso, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import {
  aoLongoDeU,
  bastao,
  caixa,
  cano,
  cintaNoTronco,
  conta,
  emVoltaDaCanela,
  emVoltaDaCoxa,
  emVoltaDoBraco,
  fivela,
  laminas,
  meioDaCoxa,
  naCoxa,
  noTronco,
  orientado,
  ossoDoPainel,
  PESCOCO,
  pontoDoPainel,
  punho,
  rebite,
  uDeCimaDoBraco,
  volta,
  Y_DA_MAO,
} from './formasDeArmadura'

// A armadura do Assassino (pedido do usuário, 25/12: "uma armadura de assassino furtiva com destaque em uma capa com
// capuz que vai praticamente até os pés"; o desenho é nosso, sem nada de outro jogo). O capuz fundo com a aba sobre o
// rosto e o forro escuro, a máscara de pano e a gola em volta do pescoço; a ombreira de lâminas num ombro e a de couro
// no outro; as braçadeiras com as facas de arremesso; o gibão de couro trespassado com as lâminas na barriga, a faixa, o
// cinto, a bandoleira de facas, o punhal e as abas compridas; a calça com as faixas na canela e a faca na coxa; as botas
// macias com o punho dobrado. A capa comprida é a parte `capa` (capa.ts, `assassino`): pano de verdade, simulado. As
// cores são os papéis: o pano no detalhe, o couro na palha, o couro preto, a máscara e as barras no vidro, as placas na
// armadura e o aço das facas na lâmina.

type Geo = THREE.BufferGeometry
const naCabeca = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })

/** Uma faca deitada: o pomo, o cabo, a guarda e a lâmina em losango achatado, da base (o pomo) até a ponta (`rumo`), com
 * o chato da lâmina virado pra `fora`. */
export function faca(base: THREE.Vector3, rumo: THREE.Vector3, fora: THREE.Vector3, { cabo = 0.016, lamina = 0.03, largura = 0.0042, cor = 'palha' as Papel } = {}): [Geo, Papel][] {
  const r = rumo.clone().normalize()
  const f = fora.clone().addScaledVector(r, -fora.dot(r)).normalize()
  const lado = r.clone().cross(f).normalize()
  const em = (d: number) => base.clone().addScaledVector(r, d)
  const folha = new THREE.ConeGeometry(largura, lamina, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.32)
  return [
    [conta(largura * 0.62, em(0)), 'armadura'],
    [bastao(largura * 0.5, em(0.002), em(cabo), 6), cor],
    [orientado(new THREE.BoxGeometry(largura * 3, largura * 0.55, largura * 0.7), em(cabo + 0.001), lado, f), 'lamina'],
    [orientado(folha, em(cabo + 0.002 + lamina / 2), lado, f), 'lamina'],
  ]
}

/** A bainha de uma faca, da boca (perto da guarda) até a ponta, chata e afinando, com a ponteira de aço. */
function bainha(boca: THREE.Vector3, rumo: THREE.Vector3, fora: THREE.Vector3, comprimento: number, largura: number): [Geo, Papel][] {
  const r = rumo.clone().normalize()
  const f = fora.clone().addScaledVector(r, -fora.dot(r)).normalize()
  const lado = r.clone().cross(f).normalize()
  const corpo = new THREE.CylinderGeometry(largura * 0.55, largura, comprimento, 10).rotateY(Math.PI / 2).scale(1, 1, 0.42)
  const ponteira = new THREE.ConeGeometry(largura * 0.62, comprimento * 0.16, 8).scale(1, 1, 0.45)
  return [
    [orientado(corpo, boca.clone().addScaledVector(r, comprimento / 2), lado, f), 'vidro'],
    [orientado(new THREE.CylinderGeometry(largura * 1.08, largura * 1.08, comprimento * 0.08, 10).scale(1, 1, 0.46), boca.clone().addScaledVector(r, comprimento * 0.04), lado, f), 'lamina'],
    [orientado(ponteira, boca.clone().addScaledVector(r, comprimento * 1.05), lado, f), 'lamina'],
  ]
}

// --- a cabeça ----------------------------------------------------------------------------------------
const CAPUZ = { centro: 0.705, raio: 0.095, nuca: 0.62, testa: 0.756 }
/** A gola em volta do pescoço: o alto dela (debaixo da máscara e do capuz). */
const GOLA_ALTO = 0.652
/** Onde a gola acaba embaixo: em ponta na frente, mais curta nas costas e só em volta do pescoço dos lados, por cima
 * da bola do ombro (que vai até x 0,155 e y 0,615). */
function baixoDaGola(a: number): number {
  const c = Math.cos(a)
  return c >= 0 ? lerp(0.628, 0.563, c * c) - 0.013 * Math.exp(-((a / 0.3) ** 2)) : lerp(0.628, 0.594, c * c)
}
/** O raio da gola: em cima, rente ao pescoço; embaixo do disco do alto do tronco (0,612), por fora do peito e da
 * couraça. */
function raioDaGola(y: number): number {
  const noDisco = raioDoTronco(0.612) + 0.025
  if (y <= 0.612) return raioDoTronco(y) + 0.025 + (0.612 - y) * 0.1
  return lerp(noDisco, 0.069, ((y - 0.612) / (GOLA_ALTO - 0.612)) ** 0.75)
}
function pontoDaGola(u: number, v: number, mais = 0): THREE.Vector3 {
  const a = (u - 0.5) * VOLTA
  const y = lerp(baixoDaGola(a), GOLA_ALTO, v)
  const r = raioDaGola(y) + 0.0014 * Math.sin(a * 9) * (1 - v) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** O capuz fundo, a máscara e a gola. Recebe a boca do chapéu da peça ([y, raio]): o capuz passa por ela e abre ali, e
 * o que diz qual peça é sai por ela; sem ela (o expositor), fecha em cima com a ponta caída pra trás. A aba avança
 * sobre a testa e o forro preto deixa o rosto na sombra; os olhos acesos ficam à vista, entre a aba e a máscara. */
export function capuzDoAssassino(boca?: [number, number]): PedacoDaArmadura[] {
  const { centro, raio } = CAPUZ
  const abertura = boca ? boca[1] - 0.003 : 0.003
  const altura = boca ? (boca[0] - centro) / Math.sqrt(1 - (boca[1] / raio) ** 2) : 0.112
  const yDoAlto = centro + altura * Math.sqrt(1 - (abertura / raio) ** 2)
  const raioEm = (y: number) => (y >= centro ? raio * Math.sqrt(Math.max(0, 1 - ((y - centro) / altura) ** 2)) : raio + (centro - y) * 0.26)
  // a borda do rosto: a ponta em V no meio da testa, descendo pelos lados do rosto até a nuca (na torre, de boca baixa,
  // a testa desce, mas fica acima dos olhos)
  const testa = Math.min(CAPUZ.testa, yDoAlto - 0.014)
  const baixo = (a: number) => lerp(testa - 0.011 * Math.exp(-((a / 0.22) ** 2)), CAPUZ.nuca, THREE.MathUtils.smoothstep(Math.abs(a), 0.42, 1.3))
  // a aba: a frente avança sobre o rosto, mais perto da borda
  const aba = (a: number, v: number) => 0.012 * Math.max(0, Math.cos(a)) ** 2 * (1 - v) ** 2.5
  const ponto = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(baixo(a), yDoAlto, v)
    const r = raioEm(y) + aba(a, Math.min(1, v * 3)) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const pedacos: PedacoDaArmadura[] = [
    naCabeca(placa(56, 16, ponto, 0.005, true), 'detalhe'),
    // o forro escuro, de dentro da frente: o rosto fica na sombra
    naCabeca(placa(24, 8, (u, v) => ponto(lerp(0.23, 0.77, u), v * 0.62, -0.0056), 0.0015), 'vidro'),
    // a barra escura em volta do rosto, e a beira enrolada
    naCabeca(placa(36, 2, (u, v) => ponto(lerp(0.25, 0.75, u), v * 0.07, 0.0012), 0.002), 'vidro'),
    naCabeca(fio(volta(ponto, 0, 72, 0.0016), 0.0027, true), 'vidro'),
    // as costuras do alto, da testa até a nuca
    naCabeca(fio(Array.from({ length: 14 }, (_, i) => ponto(0.5, lerp(0.1, 1, i / 13), 0.0008)), 0.0015), 'vidro'),
    naCabeca(fio(Array.from({ length: 14 }, (_, i) => ponto(0, lerp(1, 0.08, i / 13), 0.0008)), 0.0015), 'vidro'),
  ]
  // a ponta, no capuz fechado: sobe do alto e cai pra trás
  if (!boca) {
    const ponta = [
      [0, yDoAlto - 0.024, -0.008],
      [0, yDoAlto + 0.012, -0.026],
      [0, yDoAlto + 0.03, -0.056],
      [0, yDoAlto + 0.026, -0.09],
      [0, yDoAlto + 0.008, -0.112],
    ].map(([x, y, z]) => v3(x, y, z))
    pedacos.push(naCabeca(chifre(ponta, 0.044, 12), 'detalhe'))
  }

  // a máscara: do nariz ao pescoço, rente ao rosto em cima e caindo em pano embaixo, com as dobras de lado; o alto sobe
  // um pouco no nariz e passa abaixo dos olhos (0,713)
  const topoDaMascara = (a: number) => 0.692 + 0.008 * Math.exp(-((a / 0.28) ** 2))
  const pontoDaMascara = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * 2.5
    const y = lerp(0.638, topoDaMascara(a), v)
    const rosto = Math.sqrt(Math.max(0, 0.0049 - (y - 0.7) ** 2))
    const nariz = 0.005 * Math.exp(-((a / 0.35) ** 2) - ((y - 0.69) / 0.012) ** 2)
    const r = Math.max(rosto, 0.05 + (0.7 - y) * 0.15) + 0.0062 + nariz + 0.0008 * Math.sin((y - 0.638) * 560) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(
    naCabeca(placa(18, 10, pontoDaMascara, 0.003), 'vidro'),
    naCabeca(fio(aoLongoDeU(pontoDaMascara, 1, 18, 0.001), 0.0022), 'vidro'),
  )
  // a sombra do rosto entre a máscara e a aba, e os olhos acesos nela, puxados pra cima nos cantos de fora
  const sombra = (u: number, v: number) => {
    const a = (u - 0.5) * 2.3
    const y = lerp(0.688, Math.min(testa + 0.004, 0.752), v)
    const r = Math.sqrt(Math.max(0, 0.0049 - (y - 0.7) ** 2)) + 0.0016
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(16, 6, sombra, 0.0015), 'vidro'))
  for (const [s] of LADOS) {
    const y = 0.714
    const a = s * 0.39
    const r = Math.sqrt(0.0049 - (y - 0.7) ** 2) + 0.0036
    pedacos.push(naCabeca(noLugar(new THREE.SphereGeometry(0.0078, 12, 6), v3(Math.sin(a) * r, y, Math.cos(a) * r), [0, a, s * 0.28], [1, 0.42, 0.35]), 'brilho'))
  }

  // a gola (segue o pescoço: embaixo o peito, em cima a cabeça), com a barra escura e o fecho na garganta
  const naGola = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: PESCOCO })
  pedacos.push(naGola(placa(64, 8, pontoDaGola, 0.004, true), 'detalhe'), naGola(fio(volta(pontoDaGola, 0, 80, 0.0012), 0.003, true), 'vidro'))
  const fecho = naSuperficie((u, v) => pontoDaGola(u, v), 0.5, 0.42)
  pedacos.push(
    naGola(orientado(new THREE.CylinderGeometry(0.008, 0.008, 0.003, 14).rotateX(Math.PI / 2), fecho.p.clone().addScaledVector(fecho.n, 0.002), v3(1, 0, 0), fecho.n), 'armadura'),
    naGola(orientado(new THREE.TorusGeometry(0.0062, 0.0013, 5, 14, Math.PI * 1.4), fecho.p.clone().addScaledVector(fecho.n, 0.0038), v3(1, 0, 0), fecho.n), 'lamina'),
  )
  return pedacos
}

// --- os ombros ---------------------------------------------------------------------------------------
/** Um ponto da ombreira: a calota com o polo virado pra cima e pra fora, em volta do ombro (u dá a volta no polo; v vai
 * do polo até a borda). Fica em pé por fora do braço caído. */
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

/** As ombreiras, diferentes de cada lado: no esquerdo, três lâminas de placa sobrepostas (cada uma abrindo por cima da
 * de baixo) com a beira de couro e os rebites, a correia com a fivela e mais uma lâmina no braço; no direito, a de
 * couro, com o pesponto e a correia (a bandoleira das facas passa por esse ombro). */
export function ombreirasDoAssassino(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const noOmbro = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const pedacos: PedacoDaArmadura[] = []
    const correia = (u: number, v: number) => {
      const f = lerp(-1.4, 1.4, v)
      return naOmbreira(s, s > 0 ? 0.5 + f / VOLTA : 0.5 - f / VOLTA, 0.3 + (u - 0.5) * 0.17, 0.0655)
    }
    if (s > 0) {
      for (const [v0, v1] of [
        [0, 0.5],
        [0.44, 0.76],
        [0.7, 1],
      ]) {
        const lamina = (u: number, vv: number, mais = 0) => naOmbreira(s, u, lerp(v0, v1, vv), 0.0575 + 0.005 * vv + mais)
        pedacos.push(noOmbro(placa(28, v0 ? 3 : 8, lamina, 0.0035, true), 'armadura'), noOmbro(fio(volta(lamina, 1, 36, 0.001), 0.0022, true), 'palha'))
        for (let i = 0; i < 6; i++) pedacos.push(noOmbro(rebite(lamina((i + 0.5) / 6, 0.55, 0.0012), 0.0022), 'lamina'))
      }
      // a lâmina no braço (no osso do braço: em volta do braço aberto, por cima, que com o braço caído é o lado de fora)
      const cima = uDeCimaDoBraco(s)
      const noBraco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Arm`, lado: s })
      const doBraco = (u: number, v: number, mais = 0) => emVoltaDoBraco(s, lerp(0.176, 0.138, v), 0.052 - v * 0.003 + mais, cima + (u - 0.5) * 0.42)
      pedacos.push(noBraco(placa(14, 3, doBraco, 0.0035), 'armadura'), noBraco(fio(aoLongoDeU(doBraco, 0, 14, 0.001), 0.0022), 'palha'))
      for (const u of [0.15, 0.5, 0.85]) pedacos.push(noBraco(rebite(doBraco(u, 0.5, 0.0012), 0.0021), 'lamina'))
    } else {
      const capa = (u: number, v: number, mais = 0) => naOmbreira(s, u, v * 0.74, 0.056 + 0.004 * v + mais)
      pedacos.push(noOmbro(placa(28, 8, capa, 0.004, true), 'palha'))
      // o pesponto escuro perto da beira
      for (let i = 0; i < 22; i++) pedacos.push(noOmbro(noLugar(new THREE.SphereGeometry(0.0011, 4, 3), capa((i + 0.5) / 22, 0.9, 0.0006)), 'vidro'))
      pedacos.push(noOmbro(fio(volta(capa, 1, 36, 0.0008), 0.0018, true), 'vidro'))
    }
    // a correia por cima, da frente às costas, com a fivela
    pedacos.push(noOmbro(placa(2, 16, (u, v) => correia(u, v), 0.0025), 'vidro'))
    const naCorreia = naSuperficie((u, v) => correia(u, v), 0.5, 0.22)
    pedacos.push(noOmbro(orientado(fivela(0.0062, 0.0016), naCorreia.p.clone().addScaledVector(naCorreia.n, 0.002), v3(0, 0, 1), naCorreia.n), 'lamina'))
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** As braçadeiras: o couro do antebraço, a placa de cima com a quilha e os rebites, o cordão cruzado embaixo e o aro
 * de couro preto no pulso; no braço esquerdo, três facas de arremesso nas presilhas, e no direito a tira com a fivela.
 * No dorso da mão, a luva sem dedos com a placa dos nós. A mão de sempre continua por baixo. */
export function bracadeirasDoAssassino(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const cima = uDeCimaDoBraco(s)
    const raioEm = (x: number) => lerp(0.0425, 0.048, (0.336 - x) / (0.336 - 0.25))
    const pedacos: PedacoDaArmadura[] = [
      daqui(punho(s, 0.336, 0.25, 0.0425, 0.048, { espessura: 0.005, nu: 22, relevo: (_u, v) => 0.0007 * Math.sin(v * 40) }), 'palha'),
      daqui(fio(Array.from({ length: 20 }, (_, i) => emVoltaDoBraco(s, 0.334, 0.0452, i / 20)), 0.0032, true), 'vidro'),
      daqui(fio(Array.from({ length: 20 }, (_, i) => emVoltaDoBraco(s, 0.252, 0.0505, i / 20)), 0.0026, true), 'vidro'),
    ]
    // a placa de cima, com a quilha no meio
    const placaDeCima = (u: number, v: number, mais = 0) => {
      const x = lerp(0.328, 0.262, v)
      return emVoltaDoBraco(s, x, raioEm(x) + 0.004 + 0.0035 * Math.exp(-(((u - 0.5) / 0.14) ** 2)) + mais, cima + (u - 0.5) * 0.5)
    }
    pedacos.push(daqui(placa(14, 5, placaDeCima, 0.0035), 'armadura'), daqui(fio([...aoLongoDeU(placaDeCima, 0, 14, 0.001), ...aoLongoDeU(placaDeCima, 1, 14, 0.001, 1, 0)], 0.0016), 'vidro'))
    for (const [u, v] of [
      [0.1, 0.15],
      [0.9, 0.15],
      [0.1, 0.85],
      [0.9, 0.85],
    ])
      pedacos.push(daqui(rebite(placaDeCima(u, v, 0.001), 0.0021), 'lamina'))
    // o cordão cruzado embaixo do braço
    const baixo = cima + 0.5
    const cordao: THREE.Vector3[] = []
    for (let i = 0; i <= 8; i++) cordao.push(emVoltaDoBraco(s, lerp(0.322, 0.264, i / 8), raioEm(lerp(0.322, 0.264, i / 8)) + 0.0015, baixo + (i % 2 ? 0.045 : -0.045)))
    pedacos.push(daqui(fio(cordao, 0.0012), 'vidro'))
    if (s > 0) {
      // as facas de arremesso, lado a lado na frente de cima, de cabo pro pulso, cada uma na presilha
      for (const d of [-0.05, 0.03, 0.11]) {
        const u = 0.5 + s * d
        const base = emVoltaDoBraco(s, 0.322, raioEm(0.322) + 0.0075, u)
        const ponta = emVoltaDoBraco(s, 0.268, raioEm(0.268) + 0.0075, u)
        const fora = base.clone().sub(v3(s * 0.322, Y_DA_MAO, 0)).setX(0)
        for (const [geo, papel] of faca(base, ponta.clone().sub(base), fora, { cabo: 0.015, lamina: 0.034, largura: 0.0045, cor: 'vidro' })) pedacos.push(daqui(geo, papel))
      }
      for (const x of [0.31, 0.282]) pedacos.push(daqui(placa(18, 1, (u, v) => emVoltaDoBraco(s, x + (v - 0.5) * 0.007, raioEm(x) + 0.0095, 0.5 + s * lerp(-0.08, 0.14, u)), 0.002), 'palha'))
    } else {
      // a tira com a fivela, por cima da placa
      pedacos.push(daqui(placa(24, 1, (u, v) => emVoltaDoBraco(s, 0.295 + (v - 0.5) * 0.009, raioEm(0.295) + 0.0085, u), 0.002, true), 'vidro'))
      const naTira = emVoltaDoBraco(s, 0.295, raioEm(0.295) + 0.0105, cima - 0.16)
      pedacos.push(daqui(orientado(fivela(0.0055, 0.0015), naTira, v3(s, 0, 0), naTira.clone().sub(v3(s * 0.295, Y_DA_MAO, 0)).setX(0)), 'lamina'))
    }
    // a luva sem dedos: o couro no dorso da mão e a placa dos nós
    pedacos.push(
      daqui(caixa(0.038, 0.006, 0.044, 0.0025, v3(s * 0.355, Y_DA_MAO + 0.02, 0)), 'palha', `${lado}Hand`),
      daqui(caixa(0.012, 0.006, 0.04, 0.002, v3(s * 0.371, Y_DA_MAO + 0.024, 0)), 'armadura', `${lado}Hand`),
    )
    for (const z of [-0.013, 0, 0.013]) pedacos.push(daqui(rebite(v3(s * 0.371, Y_DA_MAO + 0.0275, z), 0.002), 'lamina', `${lado}Hand`))
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const GIBAO = { baixo: 0.39, alto: 0.613, folga: 0.011 }
/** O gibão: u dá a volta (a frente em 0,5), v sobe da cintura até o alto. */
const pontoDoGibao = (u: number, v: number, mais = 0) => noTronco((u - 0.5) * VOLTA, lerp(GIBAO.baixo, GIBAO.alto, v), GIBAO.folga + mais)
/** A beira do trespasse: do ombro esquerdo (a +X) ao quadril direito, o ângulo em cada altura. */
const beiraDoTrespasse = (y: number) => lerp(-0.62, 0.72, (y - GIBAO.baixo) / (GIBAO.alto - GIBAO.baixo))
/** O lado de fora do tronco num ponto (pras tiras): a partir do meio do peito, então em cima dos ombros é pra cima. */
export const foraDoTronco = (p: THREE.Vector3) => v3(p.x, (p.y - 0.5) * 0.9, p.z).normalize()

/** Uma tira chata ao longo de um caminho, deitada na superfície cujo lado de fora `fora` dá. */
function tira(caminho: THREE.Vector3[], largura: number, espessura: number, fora: (p: THREE.Vector3) => THREE.Vector3, passos = 28): Geo {
  const curva = new THREE.CatmullRomCurve3(caminho)
  return placa(
    1,
    passos,
    (u, v) => {
      const p = curva.getPoint(v)
      const lado = curva.getTangent(v).cross(fora(p)).normalize()
      return p.addScaledVector(lado, (u - 0.5) * largura)
    },
    espessura,
  )
}

/** O gibão de couro trespassado (a aba da direita por cima, com a beira escura e as tachas), a túnica de pano por
 * baixo, as três lâminas de placa na barriga, a faixa de pano com o nó e as pontas caídas no quadril direito, o cinto
 * de couro preto com a fivela e as bolsas, o punhal na bainha no quadril esquerdo, a bandoleira com quatro facas do
 * ombro direito ao quadril esquerdo e as abas compridas da túnica, abertas na frente e atrás, até o joelho. Nas
 * costas, por fora, o punhal atravessado (sai com a capa). No cavalo, sem as abas de trás e com as outras mais curtas. */
export function gibaoDoAssassino(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const noQuadril = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Hips' })
  const pedacos: PedacoDaArmadura[] = []
  // o couro trespassado: dá a volta inteira a partir da beira que cruza o peito e passa por baixo dela no fim (um pouco
  // mais pra dentro, pra não brigar com a aba de cima)
  const trespasse = (u: number, v: number, mais = 0) => {
    const y = lerp(GIBAO.baixo, GIBAO.alto, v)
    const a = lerp(beiraDoTrespasse(y), beiraDoTrespasse(y) - VOLTA - 0.3, u)
    return noTronco(a, y, GIBAO.folga + 0.004 * (1 - u) + 0.0006 * Math.sin(y * 300) + mais)
  }
  pedacos.push(noPeito(placa(52, 12, (u, v) => trespasse(1 - u, v), 0.004), 'palha'))
  const beira = Array.from({ length: 13 }, (_, i) => trespasse(0, i / 12, 0.001))
  pedacos.push(noPeito(fio(beira, 0.0026), 'vidro'))
  for (let i = 1; i < 12; i += 2) pedacos.push(noPeito(rebite(trespasse(0.012, i / 12, 0.0012), 0.0022), 'lamina'))
  pedacos.push(noPeito(fio(volta(pontoDoGibao, 1, 48, 0.0055), 0.0028, true), 'vidro'))

  // as lâminas da barriga: três placas sobrepostas na frente, a de cima por cima da de baixo
  const meiaDaBarriga = 1.05
  const barriga = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * 2 * meiaDaBarriga
    const y = lerp(0.425, 0.488, v)
    return noTronco(a, y, GIBAO.folga + 0.012 + laminas(y, 0.488, 0.021, 0.004) + mais)
  }
  pedacos.push(noPeito(placa(20, 9, barriga, 0.004), 'armadura'))
  for (let k = 0; k < 3; k++) {
    const v = (0.488 - 0.021 * (k + 1) + 0.0012 - 0.425) / (0.488 - 0.425)
    if (v > 0.02) pedacos.push(noPeito(fio(aoLongoDeU(barriga, v, 20, 0.0035), 0.0016), 'vidro'))
    for (const u of [0.08, 0.92]) pedacos.push(noPeito(rebite(barriga(u, Math.min(0.98, v + 0.17), 0.001), 0.0022), 'lamina'))
  }
  pedacos.push(noPeito(fio(aoLongoDeU(barriga, 1, 20, 0.0012), 0.002), 'vidro'))

  // a faixa de pano na cintura, o cinto preto por cima, a fivela e o nó da faixa com as pontas caídas
  pedacos.push(noPeito(cintaNoTronco(0.37, 0.41, 0.021, { nu: 44 }), 'detalhe'))
  pedacos.push(noPeito(cintaNoTronco(0.402, 0.42, 0.027, { nu: 44, espessura: 0.003 }), 'vidro'))
  const naCintura = (a: number, y: number, fora: number) => noTronco(a, y, fora)
  const fivelaDoCinto = naCintura(0.32, 0.411, 0.03)
  const normalDaFivela = v3(Math.sin(0.32), 0, Math.cos(0.32))
  pedacos.push(
    noPeito(orientado(fivela(0.0085, 0.0021), fivelaDoCinto, v3(Math.cos(0.32), 0, -Math.sin(0.32)), normalDaFivela), 'lamina'),
    noPeito(orientado(new THREE.BoxGeometry(0.0022, 0.016, 0.003), fivelaDoCinto.clone().addScaledVector(normalDaFivela, 0.001), v3(Math.cos(0.32), 0, -Math.sin(0.32)), normalDaFivela), 'lamina'),
  )
  const no = -1.0
  const noNo = naCintura(no, 0.39, 0.03)
  pedacos.push(noQuadril(conta(0.011, noNo, [1, 0.8, 0.75], [0, no, 0]), 'detalhe'))
  const coxaDireita: Osso = { baixo: 'RightUpLeg', alto: 'Hips', y0: 0.27, y1: 0.39 }
  for (const [d, comprimento] of [
    [-0.07, 0.15],
    [0.1, 0.12],
  ]) {
    const a0 = no + d
    const ponta = pontoDoPainel(a0, 0.085, 0.385, 0.385 - comprimento, raioDoTronco(0.39) + 0.03, 0.06, (u, v) => 0.0015 * Math.sin(u * Math.PI) * (1 - v))
    pedacos.push({ geo: placa(4, 8, ponta, 0.0025), papel: 'detalhe', osso: coxaDireita }, { geo: fio(aoLongoDeU(ponta, 0, 6, 0.0008), 0.0018), papel: 'vidro', osso: coxaDireita })
  }
  // as bolsas de couro no cinto
  for (const [a, largura] of [
    [1.25, 0.03],
    [-1.75, 0.034],
  ]) {
    const p = naCintura(a, 0.385, 0.034)
    const x = v3(Math.cos(a), 0, -Math.sin(a))
    const n = v3(Math.sin(a), 0, Math.cos(a))
    pedacos.push(
      noQuadril(orientado(caixa(largura, 0.034, 0.014, 0.004, v3(0, 0, 0)), p, x, n), 'palha'),
      noQuadril(orientado(caixa(largura + 0.002, 0.013, 0.016, 0.003, v3(0, 0, 0)), p.clone().add(v3(0, 0.013, 0)).addScaledVector(n, 0.001), x, n), 'palha'),
      noQuadril(conta(0.0026, p.clone().add(v3(0, 0.007, 0)).addScaledVector(n, 0.0095)), 'lamina'),
    )
  }
  // o punhal na bainha, no quadril esquerdo, de cabo pra cima e a ponta pra frente e pra baixo
  {
    const a = 0.82
    const boca = naCintura(a, 0.4, 0.043)
    const n = v3(Math.sin(a), 0, Math.cos(a))
    const rumo = v3(Math.cos(a) * 0.25, -1, -Math.sin(a) * 0.25 + 0.42).normalize()
    for (const [geo, papel] of bainha(boca, rumo, n, 0.085, 0.0085)) pedacos.push(noQuadril(geo, papel))
    for (const [geo, papel] of faca(boca.clone().addScaledVector(rumo, -0.033), rumo, n, { cabo: 0.03, lamina: 0.004, largura: 0.0058, cor: 'vidro' })) pedacos.push(noQuadril(geo, papel))
  }

  // a bandoleira, do ombro direito (atrás) ao quadril esquerdo (na frente), com as quatro facas de cabo pra cima
  const naBandoleira = (a: number, y: number, fora: number) => noTronco(a, y, fora)
  const caminho = [
    naBandoleira(-2.6, 0.5, 0.023),
    naBandoleira(-2.2, 0.575, 0.024),
    v3(-0.083, 0.623, -0.03),
    v3(-0.08, 0.618, 0.045),
    naBandoleira(-0.62, 0.56, 0.026),
    naBandoleira(-0.18, 0.505, 0.03),
    naBandoleira(0.3, 0.452, 0.035),
    naBandoleira(0.78, 0.414, 0.036),
  ]
  pedacos.push(noPeito(tira(caminho, 0.017, 0.003, foraDoTronco, 40), 'palha'))
  const curva = new THREE.CatmullRomCurve3(caminho)
  for (const t of [0.56, 0.64, 0.72, 0.8]) {
    const p = curva.getPoint(t)
    const n = foraDoTronco(p)
    const ao = curva.getTangent(t)
    const pela = v3(0, 1, 0).addScaledVector(n, -n.y).normalize()
    // a presilha em volta da faca e a faca de cabo pra cima
    pedacos.push(noPeito(orientado(new THREE.BoxGeometry(0.013, 0.006, 0.004), p.clone().addScaledVector(n, 0.003), ao.clone().addScaledVector(n, -ao.dot(n)), n), 'vidro'))
    for (const [geo, papel] of faca(p.clone().addScaledVector(pela, 0.02).addScaledVector(n, 0.004), pela.clone().negate(), n, { cabo: 0.014, lamina: 0.022, largura: 0.0038, cor: 'vidro' })) pedacos.push(noPeito(geo, papel))
  }
  const naFivela = curva.getPoint(0.42)
  pedacos.push(noPeito(orientado(fivela(0.0075, 0.0019), naFivela.clone().addScaledVector(foraDoTronco(naFivela), 0.0025), curva.getTangent(0.42), foraDoTronco(naFivela)), 'lamina'))

  // as abas compridas da túnica, abertas na frente e atrás, com a barra escura
  const cavalo = tipo === 'n'
  const r0 = raioDoTronco(0.39) + 0.025
  // as de trás abrem menos: a capa comprida passa logo atrás delas
  for (const [a0, meia, baixo, abre] of [
    [0.5, 0.46, 0.2, 0.13],
    [-0.5, 0.46, 0.2, 0.13],
    [1.57, 0.5, 0.22, 0.12],
    [-1.57, 0.5, 0.22, 0.12],
    [Math.PI - 0.5, 0.46, 0.2, 0.06],
    [Math.PI + 0.5, 0.46, 0.2, 0.06],
  ] as const) {
    if (cavalo && Math.cos(a0) < -0.5) continue
    const ate = cavalo ? 0.33 : baixo
    const ponto = pontoDoPainel(a0, meia, 0.39, (u) => ate + 0.012 * Math.cos((u - 0.5) * Math.PI), r0, abre, (u, v) => 0.0016 * Math.sin(u * Math.PI * 3) * (1 - v))
    const osso = ossoDoPainel(a0)
    pedacos.push({ geo: placa(8, 10, ponto, 0.003), papel: 'detalhe', osso }, { geo: placa(8, 1, (u, v) => ponto(u, v * 0.06, 0.001), 0.0015), papel: 'vidro', osso })
  }

  // nas costas, o punhal atravessado na cintura (sai com a capa: o pano passaria por ele)
  {
    const fora = v3(0, 0, -1)
    const boca = naCintura(Math.PI + 0.55, 0.43, 0.04)
    const rumo = v3(-1, -0.18, 0).normalize()
    for (const [geo, papel] of [...bainha(boca, rumo, fora, 0.1, 0.009), ...faca(boca.clone().addScaledVector(rumo, -0.036), rumo, fora, { cabo: 0.032, lamina: 0.004, largura: 0.006, cor: 'vidro' })])
      pedacos.push({ geo, papel, osso: TRONCO, soSemCapa: true })
    // as duas presilhas que prendem a bainha no cinto
    for (const d of [0.025, 0.07]) pedacos.push({ geo: orientado(new THREE.BoxGeometry(0.0065, 0.026, 0.0035), boca.clone().addScaledVector(rumo, d).addScaledVector(fora, 0.0045), rumo, fora), papel: 'vidro', osso: TRONCO, soSemCapa: true })
  }
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** A calça de pano justa; a joelheira de placa com os rebites; a tira de couro preto na coxa com a faca na bainha (a
 * direita) ou a bolsinha (a esquerda); e a faixa de couro enrolada na canela. */
export function calcaDoAssassino(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const perna = `${lado}Leg`
    const naCoxaDe = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: coxa, lado: s })
    const naPerna = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: perna, lado: s })
    const pedacos: PedacoDaArmadura[] = [
      naCoxaDe(naCoxa(s, 0.198, 0.355, (y, a) => 0.006 + 0.0007 * Math.sin(a * 7 + y * 90)), 'detalhe'),
      naPerna(cano(s, 0.108, 0.212, () => 0.056), 'detalhe'),
      // a tira na coxa
      naCoxaDe(naCoxa(s, 0.27, 0.282, () => 0.0095, { nu: 28, nv: 1, espessura: 0.0025 }), 'vidro'),
    ]
    const xFora = meioDaCoxa(s, 0.27) + s * 0.064
    if (s < 0) {
      // a faca na bainha, do lado de fora da coxa direita, de cabo pra cima
      const boca = v3(xFora, 0.285, 0.008)
      const n = v3(s, 0, 0.15).normalize()
      for (const [geo, papel] of bainha(boca, v3(0, -1, 0.08), n, 0.058, 0.0068)) pedacos.push(naCoxaDe(geo, papel))
      for (const [geo, papel] of faca(boca.clone().add(v3(0, 0.026, -0.002)), v3(0, -1, 0.08), n, { cabo: 0.023, lamina: 0.004, largura: 0.0048, cor: 'vidro' })) pedacos.push(naCoxaDe(geo, papel))
    } else {
      pedacos.push(
        naCoxaDe(caixa(0.012, 0.03, 0.03, 0.004, v3(xFora, 0.262, 0.006)), 'palha'),
        naCoxaDe(caixa(0.014, 0.011, 0.032, 0.003, v3(xFora + s * 0.001, 0.276, 0.006)), 'palha'),
        naCoxaDe(conta(0.0024, v3(xFora + s * 0.0075, 0.272, 0.006)), 'lamina'),
      )
    }
    pedacos.push(naCoxaDe(orientado(fivela(0.0055, 0.0015), emVoltaDaCoxa(s, 0.276, 0.012, 0.5 + s * 0.08), v3(s, 0, 0.25), v3(s * 0.4, 0, 1)), 'lamina'))
    // a joelheira: a concha na frente do joelho, a quilha, a beira e os rebites
    const meia = 0.95
    const joelheira = (u: number, v: number, mais = 0) => {
      const a = (u - 0.5) * 2 * meia
      const y = lerp(0.172, 0.226, v)
      const bojo = 0.009 * Math.sin(Math.PI * v) * Math.cos(a * 0.9) + 0.003 * Math.exp(-((a / 0.2) ** 2))
      return emVoltaDaCanela(s, y, 0.0595 + bojo + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(naPerna(placa(12, 6, joelheira, 0.004), 'armadura'), naPerna(fio([...aoLongoDeU(joelheira, 0, 12, 0.001), ...aoLongoDeU(joelheira, 1, 12, 0.001, 1, 0)], 0.0018), 'vidro'))
    for (const u of [0.1, 0.9]) for (const v of [0.3, 0.7]) pedacos.push(naPerna(rebite(joelheira(u, v, 0.001), 0.002), 'lamina'))
    // a faixa de couro enrolada na canela, em espiral de baixo pra cima, cada volta por cima da de baixo, e a ponta
    // presa com o cordão
    const VOLTAS = 4.2
    const PASSO = (0.17 - 0.122) / VOLTAS
    const faixa = (u: number, v: number, mais = 0) => {
      const t = u * VOLTAS
      return emVoltaDaCanela(s, 0.122 + t * PASSO + (v - 0.5) * PASSO * 1.25, 0.0592 + 0.0012 * v + mais, 0.5 + s * t)
    }
    pedacos.push(naPerna(placa(84, 1, faixa, 0.0018), 'palha'))
    pedacos.push(naPerna(fio(Array.from({ length: 13 }, (_, i) => emVoltaDaCanela(s, 0.168 + 0.0012 * Math.sin(i * 1.4), 0.0612, 0.5 + s * (VOLTAS + 0.3 * (i / 12)))), 0.0013), 'vidro'))
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** As botas macias de couro: o pé fino com a sola preta, o bico pontudo, o cano até a canela com o punho dobrado, a
 * tira preta com a fivela de aço do lado de fora e, na direita, o cabo da faca escondida no cano. */
export function botasDoAssassino(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const fora = 0.5 + s * 0.25
    const pedacos = [
      daqui(caixa(0.094, 0.046, 0.136, 0.018, v3(s * 0.1, 0.026, 0.022)), 'palha'),
      daqui(caixa(0.098, 0.01, 0.14, 0.004, v3(s * 0.1, 0.002, 0.022)), 'vidro'),
      // o bico pontudo, um pouco virado pra cima
      daqui(noLugar(new THREE.ConeGeometry(0.028, 0.04, 10), v3(s * 0.1, 0.022, 0.097), [Math.PI / 2 - 0.25, 0, 0], [1.25, 1, 0.55]), 'palha'),
      daqui(cano(s, 0.04, 0.11, (y) => lerp(0.054, 0.0575, (y - 0.04) / 0.07), { nu: 22 }), 'palha'),
      // o punho dobrado em cima do cano, mais largo
      daqui(cano(s, 0.1, 0.122, (y, a) => 0.0615 + 0.003 * ((y - 0.1) / 0.022) + 0.001 * Math.sin(a * 6), { nu: 24, nv: 2 }), 'palha'),
      daqui(fio(Array.from({ length: 24 }, (_, i) => emVoltaDaCanela(s, 0.1, 0.0622, i / 24)), 0.0018, true), 'vidro'),
    ]
    // a tira com a fivela
    for (const y of [0.062]) {
      pedacos.push(daqui(cano(s, y, y + 0.009, () => 0.0598, { espessura: 0.0025, nu: 24, nv: 1 }), 'vidro'))
      pedacos.push(daqui(orientado(fivela(0.0058, 0.0016), emVoltaDaCanela(s, y + 0.0045, 0.0618, fora), v3(0, 0, 1), v3(s, 0, 0)), 'lamina'))
    }
    // a faca escondida no cano da bota direita: só o cabo pra fora
    if (s < 0) {
      const base = emVoltaDaCanela(s, 0.142, 0.062, fora + 0.06)
      for (const [geo, papel] of faca(base, v3(0, -1, 0), v3(s, 0, 0.3), { cabo: 0.024, lamina: 0.004, largura: 0.0046, cor: 'vidro' })) pedacos.push(daqui(geo, papel))
    }
    return pedacos
  })
}
