import * as THREE from 'three'
import { fio, LADOS, lerp, naSuperficie, noLugar, placa, raioDoTronco, TRONCO, v3, VOLTA, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import {
  aoLongoDeU,
  aoLongoDeV,
  bastao,
  caixa,
  cano,
  cintaNoTronco,
  emVoltaDaCanela,
  emVoltaDaCoxa,
  emVoltaDoBraco,
  fivela,
  meioDaCanela,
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

// A armadura do Templário (pedido do usuário, 25/12: "uma armadura de assassino templário"; o desenho é nosso, dos
// cavaleiros dos séculos XII e XIII, sem nada de outro jogo). O elmo de balde com a cruz de reforço, as fendas dos olhos
// acesos e os furos de respiro, e a malha do pescoço; as ombreiras de duas lâminas com as aletas em pé, de pano com a
// cruz, e a malha no braço; a malha no antebraço com a placa de cima, o cotoveleiro e a manopla; a cota de malha com a
// sobreveste por cima, a cruz pátea no peito e nas costas, o cinto, o punhal e o escudo nas costas; as calças de malha
// com o coxote acolchoado, a joelheira com a asa e a liga; os sapatos de lâminas com a caneleira e a espora. O manto
// comprido é a parte `capa` (capa.ts, `templario`). As cores são os papéis: o ferro e a malha na armadura, o pano no
// detalhe, as cruzes, os frisos e a espora na coroa, o couro na palha, o punho e os furos no vidro, os rebites na lâmina.

type Geo = THREE.BufferGeometry
const naCabeca = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })

/** As fileiras de anéis da malha: o quanto a superfície sai em cada ponto (a altura `y` faz as fileiras, o ângulo `a`
 * desencontra os anéis de uma fileira pra outra). */
const malha = (a: number, y: number) => 0.0011 * Math.abs(Math.sin(y * 571)) * (0.6 + 0.4 * Math.abs(Math.sin(a * 34 + Math.floor(y / 0.0055) * 1.57)))

/**
 * A cruz pátea (os quatro braços estreitos no meio, abrindo em curva até a ponta), deitada numa superfície: `ponto(x,
 * y)` leva o ponto do desenho (x de lado, y pra cima, a normal saindo da superfície no lado de x × y) até ela, já um
 * fio pra fora. `tamanho` é do meio até a ponta de um braço.
 */
export function cruzPatea(ponto: (x: number, y: number) => THREE.Vector3, tamanho: number, espessura = 0.0015): Geo[] {
  const miolo = tamanho * 0.15
  const naPonta = tamanho * 0.5
  const geos = [placa(2, 2, (u, v) => ponto(lerp(-miolo, miolo, u), lerp(-miolo, miolo, v)), espessura)]
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    // u ao longo do braço e v de través (dx, dy) × (-dy, dx) = +1: a face de fora fica pra fora
    geos.push(
      placa(
        8,
        3,
        (u, v) => {
          const largura = lerp(miolo, naPonta, u ** 1.8)
          const ao = lerp(miolo, tamanho - tamanho * 0.09 * (1 - (2 * v - 1) ** 2), u)
          const de = (2 * v - 1) * largura
          return ponto(dx * ao - dy * de, dy * ao + dx * de)
        },
        espessura,
      ),
    )
  }
  return geos
}

/** Um plano: o ponto (x, y) com os eixos dados, `fora` acima dele. */
const noPlano = (centro: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, normal: THREE.Vector3, fora = 0) => (a: number, b: number) =>
  centro.clone().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(normal, fora)

// --- a cabeça ----------------------------------------------------------------------------------------
const ELMO = { baixo: 0.614, raio: 0.089, fechado: 0.79, fendas: 0.7125, testa: 0.733 }

/** O elmo de balde e a malha do pescoço. Recebe a boca do chapéu da peça ([y, raio]): o alto do elmo é chato e abre
 * nela, pra o que diz qual peça é sair por ali; sem ela (o expositor), fecha num domo baixo. Cobre o rosto: os olhos
 * acesos aparecem nas fendas. */
export function elmoTemplario(boca?: [number, number]): PedacoDaArmadura[] {
  const alto = boca ? boca[0] : ELMO.fechado
  const abertura = boca ? boca[1] - 0.002 : 0.001
  // o barril: um pouco mais largo no meio, com a quilha na frente
  const raioEm = (a: number, y: number) => ELMO.raio + 0.0035 * Math.sin((Math.PI * (y - ELMO.baixo)) / (alto - ELMO.baixo)) + 0.004 * Math.exp(-((a / 0.13) ** 2))
  const ponto = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(ELMO.baixo, alto, v)
    const r = raioEm(a, y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(56, 16, ponto, 0.005, true), 'armadura')]
  // o tampo: da beira até a boca (ou um domo baixo, fechado), com a face de cima pra cima
  const tampo = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    const r = lerp(raioEm(a, alto), abertura, v)
    return v3(Math.sin(a) * r, alto + (boca ? 0.003 * v : 0.012 * (1 - (1 - v) ** 2)), Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(56, 4, tampo, 0.004, true), 'armadura'))
  pedacos.push(naCabeca(fio(volta(ponto, 1, 64, 0.0015), 0.003, true), 'coroa'), naCabeca(fio(volta(ponto, 0, 64, 0.0015), 0.0038, true), 'armadura'))
  if (boca) pedacos.push(naCabeca(fio(volta(tampo, 1, 40), 0.0022, true), 'coroa'))
  const vDe = (y: number) => (y - ELMO.baixo) / (alto - ELMO.baixo)
  const aoDe = (a: number) => 0.5 + a / VOLTA
  // a faixa da testa e a do meio, que fazem a cruz de reforço da frente
  const faixa = (a0: number, a1: number, y0: number, y1: number) => (u: number, v: number) => ponto(aoDe(lerp(a0, a1, u)), vDe(lerp(y0, y1, v)), 0.0018)
  pedacos.push(naCabeca(placa(56, 2, (u, v) => ponto(u, vDe(lerp(ELMO.testa - 0.006, ELMO.testa + 0.006, v)), 0.0018), 0.002, true), 'coroa'))
  // as emendas rebitadas dos lados e de trás, onde as placas do balde se encontram
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) {
    pedacos.push(naCabeca(placa(2, 10, faixa(a - 0.06, a + 0.06, ELMO.baixo + 0.004, alto - 0.004), 0.0015), 'armadura'))
    for (const y of [0.632, 0.66, 0.69, 0.715, 0.755]) if (y < alto - 0.008 && Math.abs(y - ELMO.testa) > 0.01) pedacos.push(naCabeca(rebite(ponto(aoDe(a), vDe(y), 0.0035), 0.002), 'lamina'))
  }
  pedacos.push(naCabeca(placa(3, 10, faixa(-0.075, 0.075, ELMO.baixo + 0.003, ELMO.fendas - 0.0075), 0.002), 'coroa'))
  if (alto - ELMO.testa > 0.02) pedacos.push(naCabeca(placa(3, 4, faixa(-0.075, 0.075, ELMO.testa + 0.006, alto - 0.004), 0.002), 'coroa'))
  for (let i = 0; i < 26; i++) {
    const a = ((i + 0.5) / 26 - 0.5) * VOLTA
    if (Math.abs(a) > 0.1) pedacos.push(naCabeca(rebite(ponto(aoDe(a), vDe(ELMO.testa), 0.004), 0.0021), 'lamina'))
  }
  for (const y of [0.63, 0.655, 0.68]) pedacos.push(naCabeca(rebite(ponto(0.5, vDe(y), 0.0042), 0.0021), 'lamina'))
  for (let i = 0; i < 16; i++) pedacos.push(naCabeca(rebite(ponto((i + 0.5) / 16, vDe(ELMO.baixo + 0.009), 0.0012), 0.002), 'lamina'))
  // as fendas dos olhos, escuras, com os olhos acesos dentro (puxados pra cima nos cantos de fora)
  for (const [s] of LADOS) {
    pedacos.push(naCabeca(placa(10, 1, (u, v) => ponto(aoDe(s * lerp(0.11, 0.78, u)), vDe(ELMO.fendas + (v - 0.5) * 0.01), 0.0006), 0.0012), 'vidro'))
    const a = s * 0.4
    const p = ponto(aoDe(a), vDe(ELMO.fendas), 0.0013)
    pedacos.push(naCabeca(noLugar(new THREE.SphereGeometry(0.0072, 12, 6), p, [0, a, s * 0.2], [1, 0.36, 0.3]), 'brilho'))
    // os furos de respiro, em cruz, nas bochechas
    const meio = s * 0.48
    for (const [da, dy] of [
      [0, 0],
      [0.11, 0],
      [-0.11, 0],
      [0, 0.0105],
      [0, -0.0105],
      [0.11, -0.021],
      [-0.11, -0.021],
      [0, -0.021],
    ])
      pedacos.push(naCabeca(noLugar(new THREE.SphereGeometry(0.0024, 6, 4), ponto(aoDe(meio + da), vDe(0.662 + dy), 0.0002), [0, meio, 0], [1, 1, 0.4]), 'vidro'))
  }

  // a malha do pescoço, por baixo do elmo: em ponta no peito, mais curta nas costas e escondida dos lados (por cima da
  // bola do ombro), com a barra de anéis dourados
  const baixoDaMalha = (a: number) => {
    const c = Math.cos(a)
    return c >= 0 ? lerp(0.62, 0.566, c * c) - 0.01 * Math.exp(-((a / 0.3) ** 2)) : lerp(0.62, 0.572, c * c)
  }
  const raioDaMalha = (y: number) => (y <= 0.612 ? raioDoTronco(y) + 0.02 + (0.612 - y) * 0.08 : lerp(raioDoTronco(0.612) + 0.02, 0.084, Math.min(1, (y - 0.612) / 0.02)))
  const pontoDaMalha = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(baixoDaMalha(a), 0.632, v)
    const r = raioDaMalha(y) + malha(a, y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push({ geo: placa(64, 10, pontoDaMalha, 0.003, true), papel: 'armadura', osso: PESCOCO }, { geo: fio(volta(pontoDaMalha, 0, 72, 0.0014), 0.0026, true), papel: 'coroa', osso: PESCOCO })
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

/** As ombreiras: duas lâminas (a de cima por cima da de baixo) com a beira dourada e os rebites; em pé no alto, a aleta
 * de pano com a moldura e a cruz, amarrada com os cordões; e a malha em volta do braço (no osso do braço). */
export function ombreirasTemplarias(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const noOmbro = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const pedacos: PedacoDaArmadura[] = []
    for (const [v0, v1] of [
      [0, 0.62],
      [0.55, 0.98],
    ]) {
      const lamina = (u: number, vv: number, mais = 0) => naOmbreira(s, u, lerp(v0, v1, vv), 0.058 + 0.005 * vv + mais)
      pedacos.push(noOmbro(placa(28, v0 ? 4 : 9, lamina, 0.004, true), 'armadura'), noOmbro(fio(volta(lamina, 1, 36, 0.001), 0.0024, true), 'coroa'))
      for (let i = 0; i < 8; i++) pedacos.push(noOmbro(rebite(lamina((i + 0.5) / 8, 0.6, 0.0012), 0.0022), 'lamina'))
    }
    // a aleta: em pé no alto da ombreira, inclinada pra fora e virada um pouco pra frente (de frente e de lado, a cruz
    // aparece)
    const inclina = 0.2
    const vira = 0.62
    const normal = v3(s * Math.cos(inclina) * Math.cos(vira), Math.sin(inclina), Math.cos(inclina) * Math.sin(vira))
    const xDaAleta = v3(Math.sin(vira), 0, -s * Math.cos(vira))
    const yDaAleta = normal.clone().cross(xDaAleta).normalize()
    const centro = v3(s * 0.148, 0.654, -0.004)
    const LARGURA = 0.054
    const ALTURA = 0.062
    pedacos.push(noOmbro(orientado(new THREE.BoxGeometry(LARGURA, ALTURA, 0.004), centro, xDaAleta, normal), 'detalhe'))
    const quina = (x: number, y: number) => noPlano(centro, xDaAleta, yDaAleta, normal, 0.0024)(x, y)
    const mx = LARGURA / 2 - 0.002
    const my = ALTURA / 2 - 0.002
    pedacos.push(noOmbro(fio([quina(-mx, -my), quina(mx, -my), quina(mx, my), quina(-mx, my)], 0.0019, true), 'coroa'))
    for (const geo of cruzPatea(noPlano(centro, xDaAleta, yDaAleta, normal, 0.0034), 0.019)) pedacos.push(noOmbro(geo, 'coroa'))
    // os cordões que prendem a aleta na ombreira
    for (const x of [-0.016, 0.016]) {
      const de = noPlano(centro, xDaAleta, yDaAleta, normal, 0)(x, -ALTURA / 2 + 0.003)
      pedacos.push(noOmbro(fio([de, de.clone().add(v3(s * 0.004, -0.008, 0)), naOmbreira(s, x > 0 ? 0.75 : 0.25, 0.2, 0.062)], 0.0013), 'palha'))
    }
    // a malha em volta do braço, de baixo da ombreira até o cotovelo
    const noBraco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Arm`, lado: s })
    const manga = (u: number, v: number, mais = 0) => {
      const x = lerp(0.236, 0.138, v)
      return emVoltaDoBraco(s, x, 0.0425 + 0.002 * v + malha(u * VOLTA, x) + mais, u)
    }
    pedacos.push(noBraco(placa(20, 8, manga, 0.003, true), 'armadura'), noBraco(fio(Array.from({ length: 20 }, (_, i) => emVoltaDoBraco(s, 0.236, 0.0438, i / 20)), 0.0022, true), 'coroa'))
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** A malha do antebraço, a placa de cima com a beira e as tiras, o cotoveleiro com a asa, a manopla de punho largo com a
 * beira dourada e as lâminas no dorso da mão com os nós. A mão de sempre continua por baixo. */
export function manoplasTemplarias(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const cima = uDeCimaDoBraco(s)
    const raioEm = (x: number) => lerp(0.041, 0.045, (0.33 - x) / (0.33 - 0.232))
    const pedacos: PedacoDaArmadura[] = [daqui(punho(s, 0.33, 0.232, 0.041, 0.045, { espessura: 0.003, nu: 20, nv: 8, relevo: (u, v) => malha(u * VOLTA, lerp(0.33, 0.232, v)) }), 'armadura')]
    // a placa de cima, com a beira dourada e as duas tiras de couro
    const placaDeCima = (u: number, v: number, mais = 0) => {
      const x = lerp(0.318, 0.255, v)
      return emVoltaDoBraco(s, x, raioEm(x) + 0.004 + 0.0015 * Math.sin(Math.PI * u) + mais, cima + (u - 0.5) * 0.62)
    }
    pedacos.push(
      daqui(placa(16, 5, placaDeCima, 0.0035), 'armadura'),
      daqui(fio([...aoLongoDeU(placaDeCima, 0, 16, 0.001), ...aoLongoDeV(placaDeCima, 1, 5, 0.001).slice(1), ...aoLongoDeU(placaDeCima, 1, 16, 0.001, 1, 0).slice(1), ...aoLongoDeV(placaDeCima, 0, 5, 0.001, 1, 0).slice(1)], 0.0019), 'coroa'),
    )
    for (const x of [0.302, 0.27]) {
      pedacos.push(daqui(placa(24, 1, (u, v) => emVoltaDoBraco(s, x + (v - 0.5) * 0.008, raioEm(x) + 0.0062, u), 0.002, true), 'palha'))
      const naTira = emVoltaDoBraco(s, x, raioEm(x) + 0.0082, cima + 0.5)
      pedacos.push(daqui(orientado(fivela(0.0048, 0.0013), naTira, v3(s, 0, 0), naTira.clone().sub(v3(s * x, Y_DA_MAO, 0)).setX(0)), 'coroa'))
    }
    // o cotoveleiro: a concha na ponta do cotovelo (atrás, com o braço caído) e a asa do lado de fora
    const atras = s > 0 ? 0 : 1
    const ponta = emVoltaDoBraco(s, 0.236, 0.046, atras)
    const fora = ponta.clone().sub(v3(s * 0.236, Y_DA_MAO, 0)).setX(0).normalize()
    pedacos.push(
      daqui(orientado(new THREE.SphereGeometry(0.019, 14, 7, 0, VOLTA, 0, Math.PI / 2).rotateX(Math.PI / 2), ponta, v3(1, 0, 0), fora), 'armadura'),
      daqui(orientado(new THREE.TorusGeometry(0.019, 0.0018, 5, 18), ponta, v3(1, 0, 0), fora), 'coroa'),
      daqui(rebite(ponta.clone().addScaledVector(fora, 0.019), 0.0026), 'lamina'),
    )
    const naAsa = emVoltaDoBraco(s, 0.236, 0.052, cima)
    const foraDaAsa = naAsa.clone().sub(v3(s * 0.236, Y_DA_MAO, 0)).setX(0).normalize()
    pedacos.push(daqui(orientado(new THREE.CylinderGeometry(0.017, 0.017, 0.003, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2), naAsa, v3(s, 0, 0), foraDaAsa), 'armadura'), daqui(orientado(new THREE.TorusGeometry(0.017, 0.0014, 4, 14, Math.PI).rotateZ(-Math.PI / 2), naAsa.clone().addScaledVector(foraDaAsa, 0.0015), v3(s, 0, 0), foraDaAsa), 'coroa'))
    // a manopla: o punho largo sobre o pulso, com a beira dourada
    pedacos.push(
      daqui(punho(s, 0.352, 0.318, 0.056, 0.046, { espessura: 0.0035, nu: 20, nv: 2 }), 'armadura'),
      daqui(fio(Array.from({ length: 22 }, (_, i) => emVoltaDoBraco(s, 0.352, 0.0565, i / 22)), 0.0024, true), 'coroa'),
    )
    // as lâminas no dorso da mão e os nós
    const naMao = `${lado}Hand`
    for (const [k, x] of [0.358, 0.372, 0.386].entries()) pedacos.push(daqui(caixa(0.016, 0.006, 0.046 - k * 0.002, 0.0025, v3(s * x, Y_DA_MAO + 0.021 + k * 0.0006, 0)), 'armadura', naMao))
    for (const z of [-0.015, -0.005, 0.005, 0.015]) pedacos.push(daqui(rebite(v3(s * 0.392, Y_DA_MAO + 0.025, z), 0.0019), 'coroa', naMao))
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const COTA = { baixo: 0.385, alto: 0.612, folga: 0.008 }
const SOBREVESTE = { folga: 0.017, alto: 0.612 }
/** A meia largura da sobreveste em cada altura: fechada em cima dos ombros, aberta embaixo dos braços. */
const meiaDaSobreveste = (y: number) => lerp(1.18, Math.PI / 2, THREE.MathUtils.smoothstep(y, 0.548, 0.602))

/** A cota de malha e, por cima, a sobreveste de pano sem mangas (aberta dos lados, embaixo dos braços) com a cruz pátea
 * no peito e nas costas e os frisos dourados; a saia dela em quatro painéis até o joelho, abertos na frente e atrás, e a
 * saia de malha dos lados; o cinto com a fivela e a ponta caída, o punhal no quadril direito e o escudo nas costas, com
 * a cruz e as alças (sai com a capa). No cavalo, sem os painéis de trás e com os outros mais curtos. */
export function cotaTemplaria(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const noQuadril = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Hips' })
  const pontoDaCota = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(COTA.baixo, COTA.alto, v)
    return noTronco(a, y, COTA.folga + malha(a, y) + mais)
  }
  const pedacos: PedacoDaArmadura[] = [noPeito(placa(48, 16, pontoDaCota, 0.004, true), 'armadura')]

  // a sobreveste, frente (lado 1) e costas (lado -1), com as dobras leves
  const dobras = (a: number, y: number) => 0.0012 * Math.sin(a * 9) * THREE.MathUtils.smoothstep(0.56 - y, 0, 0.12)
  for (const lado of [1, -1]) {
    const meio = lado > 0 ? 0 : Math.PI
    const pano = (u: number, v: number, mais = 0) => {
      const y = lerp(COTA.baixo + 0.004, SOBREVESTE.alto, v)
      const a = meio + (u - 0.5) * 2 * meiaDaSobreveste(y)
      return noTronco(a, y, SOBREVESTE.folga + dobras(a, y) + mais)
    }
    pedacos.push(noPeito(placa(28, 14, pano, 0.003), 'detalhe'))
    // os frisos dos lados e do decote
    pedacos.push(noPeito(fio(aoLongoDeV(pano, 0, 14, 0.001), 0.0018), 'coroa'), noPeito(fio(aoLongoDeV(pano, 1, 14, 0.001), 0.0018), 'coroa'))
    // a cruz: no meio do peito (e das costas), deitada no pano liso
    const y0 = 0.515
    const r0 = raioDoTronco(y0) + SOBREVESTE.folga
    const naCruz = (x: number, y: number) => {
      const a = meio + (lado * x) / r0
      return noTronco(a, y0 + y, SOBREVESTE.folga + 0.0016 + dobras(a, y0 + y))
    }
    for (const geo of cruzPatea(naCruz, 0.042)) pedacos.push(noPeito(geo, 'coroa'))
  }
  pedacos.push(noPeito(fio(volta((u, v, mais = 0) => noTronco((u - 0.5) * VOLTA, lerp(0, SOBREVESTE.alto, v), SOBREVESTE.folga + mais), 1, 56, 0.0012), 0.0022, true), 'coroa'))

  // a saia da sobreveste, em quatro painéis com a barra dourada, e a de malha dos lados
  const cavalo = tipo === 'n'
  const r0 = raioDoTronco(0.39) + 0.022
  for (const a0 of [0.56, -0.56, Math.PI - 0.56, Math.PI + 0.56]) {
    if (cavalo && Math.cos(a0) < 0) continue
    const ate = cavalo ? 0.33 : 0.2
    const atras = Math.cos(a0) < 0
    const ponto = pontoDoPainel(a0, 0.55, 0.392, ate, r0, atras ? 0.075 : 0.11, (u, v) => 0.0018 * Math.sin(u * Math.PI * 4) * (1 - v))
    const osso = ossoDoPainel(a0)
    pedacos.push({ geo: placa(10, 10, ponto, 0.003), papel: 'detalhe', osso }, { geo: fio(aoLongoDeU(ponto, 0, 12, 0.0012), 0.0022), papel: 'coroa', osso })
  }
  for (const a0 of [1.57, -1.57]) {
    const ate = cavalo ? 0.34 : 0.27
    const ponto = pontoDoPainel(a0, 0.45, 0.394, ate, raioDoTronco(0.39) + 0.014, 0.1, (_u, v) => malha(0, lerp(ate, 0.394, v)))
    const osso = ossoDoPainel(a0)
    pedacos.push({ geo: placa(8, 10, ponto, 0.003), papel: 'armadura', osso }, { geo: fio(aoLongoDeU(ponto, 0, 10, 0.0011), 0.0022), papel: 'coroa', osso })
  }

  // o cinto, a fivela e a ponta caída com a ponteira
  pedacos.push(noPeito(cintaNoTronco(0.383, 0.401, 0.027, { nu: 44 }), 'palha'))
  const a = 0.18
  const naFivela = noTronco(a, 0.392, 0.031)
  const n = v3(Math.sin(a), 0, Math.cos(a))
  const x = v3(Math.cos(a), 0, -Math.sin(a))
  pedacos.push(
    noPeito(orientado(fivela(0.0095, 0.0022), naFivela, x, n), 'coroa'),
    noPeito(orientado(new THREE.BoxGeometry(0.0024, 0.018, 0.003), naFivela.clone().addScaledVector(n, 0.001), x, n), 'coroa'),
  )
  const ponta = (u: number, v: number) => {
    const y = lerp(0.392, 0.322, v)
    return noTronco(a - 0.06 + (u - 0.5) * 0.12, y, 0.03 + (0.392 - y) * 0.1)
  }
  pedacos.push(noQuadril(placa(2, 6, ponta, 0.0025), 'palha'), noQuadril(caixa(0.011, 0.012, 0.003, 0.001, ponta(0.5, 1).add(v3(0, 0.004, 0.001))), 'coroa'))
  // o punhal no quadril direito: a bainha de couro com a ponteira, a guarda, o punho e o pomo de roda
  {
    const lado = -1.15
    const boca = noTronco(lado, 0.39, 0.042)
    const fora = v3(Math.sin(lado), 0, Math.cos(lado))
    const rumo = v3(-Math.cos(lado) * 0.3, -1, Math.sin(lado) * 0.3 - 0.25).normalize()
    const deLado = rumo.clone().cross(fora).normalize()
    const corpo = new THREE.CylinderGeometry(0.0055, 0.009, 0.085, 10).rotateY(Math.PI / 2).scale(1, 1, 0.45)
    pedacos.push(
      noQuadril(orientado(corpo, boca.clone().addScaledVector(rumo, 0.0425), deLado, fora), 'palha'),
      noQuadril(orientado(new THREE.ConeGeometry(0.0058, 0.014, 8).scale(1, 1, 0.5), boca.clone().addScaledVector(rumo, 0.09), deLado, fora), 'coroa'),
      noQuadril(orientado(new THREE.BoxGeometry(0.028, 0.0035, 0.005), boca.clone().addScaledVector(rumo, -0.002), deLado, fora), 'lamina'),
      noQuadril(bastao(0.0032, boca.clone().addScaledVector(rumo, -0.004), boca.clone().addScaledVector(rumo, -0.03), 8), 'vidro'),
      noQuadril(orientado(new THREE.CylinderGeometry(0.0072, 0.0072, 0.004, 14).rotateX(Math.PI / 2), boca.clone().addScaledVector(rumo, -0.035), rumo, fora), 'coroa'),
    )
  }

  // o escudo nas costas (sai com a capa: o pano passaria por ele): o ferro com a cruz de pano, a beira dourada, os
  // rebites e as alças que sobem pra nuca
  {
    const nasCostas = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO, soSemCapa: true })
    const normal = v3(0, -0.0968, -1).normalize()
    const xDoEscudo = v3(-1, 0, 0)
    const yDoEscudo = v3(0, 1, -0.0968).normalize()
    const yDoMeio = 0.488
    const centro = v3(0, yDoMeio, -(raioDoTronco(yDoMeio) + SOBREVESTE.folga + 0.034))
    const MEIA = 0.054
    const meiaEm = (v: number) => (v < 0.45 ? MEIA : MEIA * Math.sqrt(Math.max(0, 1 - ((v - 0.45) / 0.55) ** 2)))
    // o escudo curvo, abaulado pra fora no meio
    const doEscudo = (x: number, y: number, fora = 0) => noPlano(centro, xDoEscudo, yDoEscudo, normal, fora - 3.5 * x * x)(x, y)
    const pontoDoEscudo = (u: number, v: number, mais = 0) => doEscudo(-(u - 0.5) * 2 * meiaEm(v), 0.058 - v * 0.136, mais)
    pedacos.push(nasCostas(placa(12, 14, pontoDoEscudo, 0.005), 'armadura'))
    const contorno = [...aoLongoDeV(pontoDoEscudo, 0, 14, 0.0008), ...aoLongoDeV(pontoDoEscudo, 1, 14, 0.0008, 1, 0).slice(1)]
    pedacos.push(nasCostas(fio(contorno, 0.0034, true), 'coroa'))
    for (const geo of cruzPatea((x, y) => doEscudo(x, y + 0.006, 0.0016), 0.04)) pedacos.push(nasCostas(geo, 'detalhe'))
    for (const [u, v] of [
      [0.08, 0.06],
      [0.92, 0.06],
      [0.1, 0.5],
      [0.9, 0.5],
    ])
      pedacos.push(nasCostas(rebite(pontoDoEscudo(u, v, 0.0012), 0.0024), 'lamina'))
    for (const s of [1, -1]) pedacos.push(nasCostas(fio([pontoDoEscudo(s > 0 ? 0.25 : 0.75, 0, -0.002), noTronco(Math.PI + s * 0.2, 0.585, 0.024), noTronco(Math.PI + s * 0.05, 0.606, 0.022)], 0.0021), 'palha'))
  }
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** As calças de malha (na coxa e na canela), o coxote acolchoado na frente da coxa com as costuras e as tachas, a
 * joelheira com a asa do lado de fora e a liga de couro com a fivela embaixo do joelho. */
export function calcaTemplaria(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const perna = `${lado}Leg`
    const naCoxaDe = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: coxa, lado: s })
    const naPerna = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: perna, lado: s })
    const fora = 0.5 + s * 0.25
    const pedacos: PedacoDaArmadura[] = [
      naCoxaDe(naCoxa(s, 0.198, 0.355, (y, a) => 0.005 + malha(a, y), { nv: 10 }), 'armadura'),
      naPerna(cano(s, 0.06, 0.214, (y, a) => 0.056 + malha(a, y), { nv: 10, espessura: 0.004 }), 'armadura'),
    ]
    // o coxote acolchoado: a frente da coxa, com as costuras de cima a baixo e as tachas
    const meia = 1.25
    const coxote = (u: number, v: number, mais = 0) => {
      const a = (u - 0.5) * 2 * meia
      const y = lerp(0.222, 0.342, v)
      return emVoltaDaCoxa(s, y, 0.011 + 0.0022 * Math.abs(Math.sin(a * 5.5)) + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(naCoxaDe(placa(22, 6, coxote, 0.004), 'detalhe'), naCoxaDe(fio(aoLongoDeU(coxote, 0, 22, 0.001), 0.002), 'coroa'))
    for (let i = 0; i < 5; i++) pedacos.push(naCoxaDe(rebite(coxote((i + 0.5) / 5, 0.5, 0.002), 0.0019), 'coroa'))
    // a joelheira: a concha redonda na frente do joelho, a asa do lado de fora, a beira e os rebites
    const joelheira = (u: number, v: number, mais = 0) => {
      const a = (u - 0.5) * 2 * 0.95
      const y = lerp(0.168, 0.232, v)
      const bojo = 0.012 * Math.sin(Math.PI * v) * Math.cos(a * 0.85)
      return emVoltaDaCanela(s, y, 0.0605 + bojo + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(naPerna(placa(14, 7, joelheira, 0.004), 'armadura'))
    pedacos.push(naPerna(fio([...aoLongoDeU(joelheira, 0, 14, 0.001), ...aoLongoDeV(joelheira, 1, 7, 0.001).slice(1), ...aoLongoDeU(joelheira, 1, 14, 0.001, 1, 0).slice(1), ...aoLongoDeV(joelheira, 0, 7, 0.001, 1, 0).slice(1)], 0.0022, true), 'coroa'))
    const meio = naSuperficie((u, v) => joelheira(u, v), 0.5, 0.5)
    pedacos.push(naPerna(rebite(meio.p.clone().addScaledVector(meio.n, 0.001), 0.0032), 'coroa'))
    for (const u of [0.12, 0.88]) pedacos.push(naPerna(rebite(joelheira(u, 0.5, 0.001), 0.0022), 'lamina'))
    const naAsa = emVoltaDaCanela(s, 0.2, 0.068, fora - s * 0.04)
    const foraDaAsa = v3(s, 0, 0.3).normalize()
    pedacos.push(
      naPerna(orientado(new THREE.CylinderGeometry(0.019, 0.019, 0.003, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2), naAsa, v3(0, 0, s), foraDaAsa), 'armadura'),
      naPerna(orientado(new THREE.TorusGeometry(0.019, 0.0015, 4, 14, Math.PI).rotateZ(-Math.PI / 2), naAsa.clone().addScaledVector(foraDaAsa, 0.0016), v3(0, 0, s), foraDaAsa), 'coroa'),
    )
    // a liga de couro embaixo do joelho, com a fivela do lado de fora
    pedacos.push(naPerna(cano(s, 0.152, 0.162, () => 0.0605, { espessura: 0.0025, nu: 24, nv: 1 }), 'palha'))
    pedacos.push(naPerna(orientado(fivela(0.0052, 0.0014), emVoltaDaCanela(s, 0.157, 0.0628, fora), v3(0, 0, 1), v3(s, 0, 0)), 'coroa'))
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** Os sapatos de malha com as lâminas por cima do pé e a ponta, a sola de couro, a caneleira de placa na frente da
 * canela com as tiras, a tira do tornozelo e a espora dourada de roseta atrás do calcanhar. */
export function botasTemplarias(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const x = s * 0.1
    const pedacos = [
      daqui(caixa(0.098, 0.05, 0.14, 0.016, v3(x, 0.028, 0.022)), 'armadura'),
      daqui(caixa(0.104, 0.01, 0.146, 0.004, v3(x, 0.002, 0.022)), 'palha'),
      daqui(cano(s, 0.04, 0.075, (y, a) => 0.0575 + malha(a, y), { nu: 22, nv: 3 }), 'armadura'),
    ]
    // as lâminas por cima do pé, cada uma por cima da de trás, e a biqueira
    for (let k = 0; k < 4; k++) {
      const z = 0.004 + k * 0.018
      pedacos.push(daqui(caixa(0.094 - k * 0.003, 0.008, 0.022, 0.0035, v3(x, 0.0565 - k * 0.0012, z), [-0.22, 0, 0]), 'armadura'))
      pedacos.push(daqui(caixa(0.095 - k * 0.003, 0.0026, 0.0032, 0.001, v3(x, 0.0585 - k * 0.0012 - 0.0024, z + 0.0105), [-0.22, 0, 0]), 'coroa'))
    }
    pedacos.push(daqui(caixa(0.084, 0.04, 0.03, 0.013, v3(x, 0.025, 0.086)), 'armadura'))
    // a caneleira de placa, na frente da canela, com a beira e as tiras
    const meia = 0.85
    const caneleira = (u: number, v: number, mais = 0) => {
      const a = (u - 0.5) * 2 * meia
      const y = lerp(0.075, 0.158, v)
      return emVoltaDaCanela(s, y, 0.0615 + 0.004 * Math.cos(a * 1.8) + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(daqui(placa(10, 6, caneleira, 0.0035), 'armadura'))
    pedacos.push(daqui(fio([...aoLongoDeU(caneleira, 0, 10, 0.001), ...aoLongoDeV(caneleira, 1, 6, 0.001).slice(1), ...aoLongoDeU(caneleira, 1, 10, 0.001, 1, 0).slice(1), ...aoLongoDeV(caneleira, 0, 6, 0.001, 1, 0).slice(1)], 0.0019, true), 'coroa'))
    for (const y of [0.09, 0.135]) pedacos.push(daqui(cano(s, y, y + 0.008, () => 0.0665, { espessura: 0.0022, nu: 24, nv: 1 }), 'palha'))
    // a tira do tornozelo e a espora: o arco em volta do calcanhar, o pescoço pra trás e a roseta de seis pontas
    pedacos.push(daqui(cano(s, 0.046, 0.054, () => 0.0605, { espessura: 0.0022, nu: 24, nv: 1 }), 'palha'))
    pedacos.push(daqui(orientado(fivela(0.0052, 0.0014), emVoltaDaCanela(s, 0.05, 0.0625, ladoDeFora(s)), v3(0, 0, 1), v3(s, 0, 0)), 'coroa'))
    const centroDoTornozelo = v3(meioDaCanela(s, 0.042), 0.042, -0.006)
    pedacos.push(daqui(noLugar(new THREE.TorusGeometry(0.058, 0.0022, 5, 20, Math.PI), centroDoTornozelo.clone(), [Math.PI / 2, 0, Math.PI]), 'coroa'))
    const calcanhar = centroDoTornozelo.clone().add(v3(0, 0, -0.058))
    const roseta = calcanhar.clone().add(v3(0, -0.004, -0.024))
    pedacos.push(daqui(bastao(0.0022, calcanhar, roseta, 6), 'coroa'), daqui(noLugar(new THREE.CylinderGeometry(0.0035, 0.0035, 0.003, 10), roseta, [0, 0, Math.PI / 2]), 'coroa'))
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * VOLTA
      const rumo = v3(0, Math.cos(ang), Math.sin(ang))
      pedacos.push(daqui(orientado(new THREE.ConeGeometry(0.0022, 0.009, 4).translate(0, 0.0075, 0), roseta, v3(1, 0, 0), rumo.clone().cross(v3(1, 0, 0))), 'coroa'))
    }
    return pedacos
  })
}

/** O lado de fora da canela (no `emVoltaDaCanela`). */
const ladoDeFora = (s: 1 | -1) => 0.5 + s * 0.25
