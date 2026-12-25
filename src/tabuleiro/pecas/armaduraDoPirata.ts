import * as THREE from 'three'
import { chifre, fio, LADOS, lerp, naSuperficie, noLugar, placa, raioDoTronco, TRONCO, v3, VOLTA, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import {
  aoLongoDeU,
  aoLongoDeV,
  bastao,
  caixa,
  cano,
  cintaNoTronco,
  conta,
  cupula,
  emFaixas,
  emVoltaDaCanela,
  emVoltaDaCoxa,
  emVoltaDoBraco,
  fivela,
  orientado,
  ossoDoPainel,
  pontoDaCupula,
  pontoDoPainel,
  punho,
  volta,
} from './formasDeArmadura'

// A armadura do Pirata (uma das cinco armaduras novas, 25/12): o chapéu de três pontas com o debrum, o laço e a pluma;
// as dragonas com a franja; os punhos largos de couro com o babado; a casaca aberta na frente com as lapelas, os botões,
// as abas e o babado da camisa, o cinto da fivela grande e o boldrié; o calção listrado; as botas altas de cano largo.
// As cores são os papéis da peça: a camisa, as lapelas e as listras claras na armadura, a casaca e o chapéu no
// detalhe, os botões, as fivelas e os debruns na coroa, o couro na palha, as botas e o boldrié no vidro.

const naCabeca = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
const suave = THREE.MathUtils.smoothstep

// --- a cabeça ----------------------------------------------------------------------------------------
const BASE_DO_CHAPEU = 0.733
/** O chapéu de três pontas: a copa, que abre na boca do chapéu da peça, e a aba virada pra cima entre as pontas (uma na
 * frente e duas atrás), com o debrum dourado, o laço do lado esquerdo e a pluma. */
export function tricornioDoPirata(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { raio: 0.09, fechada: 0.115 })
  const copa = pontoDaCupula(c, () => BASE_DO_CHAPEU)
  const dentro = c.raioEm(BASE_DO_CHAPEU)
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(48, 10, copa, 0.005, true), 'detalhe')]
  if (boca) pedacos.push(naCabeca(fio(volta(copa, 1, 24, 0.001), 0.003, true), 'coroa'))
  // a aba (u dá a volta ao contrário; v de dentro pra fora): as pontas em 0 e ±120°, levantada entre elas
  const aba = (u: number, v: number) => {
    const a = (0.5 - u) * VOLTA
    const tres = Math.cos(3 * a)
    const r = lerp(dentro - 0.002, 0.14 + 0.03 * tres, v)
    const y = BASE_DO_CHAPEU - 0.002 + (0.012 + 0.05 * (1 - tres) * 0.5) * v ** 1.7
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(72, 6, aba, 0.004, true), 'detalhe'), naCabeca(fio(volta(aba, 1, 72, 0.001), 0.0032, true), 'coroa'))
  // o laço na parede da esquerda, e a pluma saindo dele pra trás
  const laco = naSuperficie(aba, 0.5 - Math.PI / 3 / VOLTA, 0.72)
  const fora = laco.n.clone().negate()
  pedacos.push(
    naCabeca(orientado(new THREE.CylinderGeometry(0.014, 0.014, 0.003, 12).rotateX(Math.PI / 2), laco.p.clone().addScaledVector(fora, 0.003), v3(0, 1, 0), fora), 'armadura'),
    naCabeca(orientado(new THREE.SphereGeometry(0.0045, 8, 6), laco.p.clone().addScaledVector(fora, 0.005), v3(0, 1, 0), fora), 'coroa'),
  )
  const p = (x: number, y: number, z: number) => laco.p.clone().addScaledVector(fora, 0.006).add(v3(x, y, z))
  pedacos.push(naCabeca(chifre([p(0, 0, 0), p(0.008, 0.026, -0.02), p(0.02, 0.05, -0.058), p(0.026, 0.056, -0.098), p(0.022, 0.042, -0.128)], 0.011, 8), 'palha'))
  // a caveira com os ossos cruzados na parede da direita, do outro lado do laço (na copa não cabe: a da torre é baixa)
  const naParede = naSuperficie(aba, 0.5 + Math.PI / 3 / VOLTA, 0.6)
  const paraFora = naParede.n.clone().negate()
  const x = new THREE.Vector3().crossVectors(v3(0, 1, 0), paraFora).normalize()
  const naCaveira = (geo: THREE.BufferGeometry, h: number, papel: Papel = 'armadura') => naCabeca(orientado(geo.scale(1.35, 1.35, 1.35), naParede.p.clone().addScaledVector(paraFora, h * 1.35), x, paraFora), papel)
  pedacos.push(
    naCaveira(new THREE.SphereGeometry(0.0082, 12, 8).scale(1, 0.92, 0.42).translate(0, 0.003, 0), 0.0025),
    naCaveira(new THREE.BoxGeometry(0.0085, 0.0052, 0.0034).translate(0, -0.0052, 0), 0.0025),
    naCaveira(new THREE.SphereGeometry(0.0021, 6, 4).translate(-0.0031, 0.0022, 0), 0.0055, 'vidro'),
    naCaveira(new THREE.SphereGeometry(0.0021, 6, 4).translate(0.0031, 0.0022, 0), 0.0055, 'vidro'),
    naCaveira(new THREE.SphereGeometry(0.0011, 5, 4).translate(0, -0.0012, 0), 0.0055, 'vidro'),
  )
  for (const d of [1, -1]) {
    const a = v3(-0.0135 * d, -0.0115, 0)
    const b = v3(0.0135 * d, 0.006, 0)
    pedacos.push(naCaveira(bastao(0.0015, a, b, 5), 0.001))
    for (const ponta of [a, b]) for (const lado of [-1, 1]) pedacos.push(naCaveira(new THREE.SphereGeometry(0.0021, 6, 4).translate(ponta.x + lado * 0.0016 * d, ponta.y - lado * 0.0012, 0), 0.001))
  }
  return pedacos
}

// --- os ombros ---------------------------------------------------------------------------------------
/** A dragona de um lado (u dá a volta; v do meio pra borda): uma placa oval abaulada em cima do ombro. */
function pontoDaDragona(s: 1 | -1, u: number, v: number, mais = 0): THREE.Vector3 {
  const f = (s > 0 ? u : 1 - u) * VOLTA
  const x = 0.13 + Math.cos(f) * 0.036 * v
  const y = 0.622 + 0.006 * (1 - v * v) - (x - 0.13) * 0.18 + mais
  return v3(s * x, y, Math.sin(f) * 0.042 * v)
}

/** As dragonas, presas no osso do ombro: a placa de pano com a borda dourada, a franja dourada do lado de fora e a
 * presilha até o pescoço com o botão. */
export function dragonasDoPirata(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const ponto = (u: number, v: number, mais = 0) => pontoDaDragona(s, u, v, mais)
    const pedacos = [daqui(placa(24, 3, ponto, 0.004, true), 'detalhe'), daqui(fio(volta(ponto, 1, 24, 0.0015), 0.0036, true), 'coroa')]
    for (let i = 0; i < 15; i++) {
      const f = -1.35 + (2.7 * i) / 14
      const borda = v3(s * (0.13 + Math.cos(f) * 0.038), 0, Math.sin(f) * 0.044)
      borda.y = 0.622 - (Math.abs(borda.x) - 0.13) * 0.18 - 0.002
      pedacos.push(daqui(bastao(0.0024, borda, borda.clone().add(v3(s * 0.005 * Math.cos(f), -0.03, 0)), 5), 'coroa'))
    }
    pedacos.push(daqui(caixa(0.034, 0.004, 0.014, 0.0015, v3(s * 0.085, 0.624, 0), [0, 0, -s * 0.05]), 'detalhe'), daqui(conta(0.0042, v3(s * 0.075, 0.628, 0)), 'coroa'))
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** Os punhos de couro abrindo até o cotovelo, com o debrum dourado, e o babado da camisa no pulso. A mão de sempre
 * continua por baixo. */
export function punhosDoPirata(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}ForeArm`, lado: s })
    return [
      daqui(punho(s, 0.318, 0.25, 0.043, 0.06, { espessura: 0.004 }), 'palha'),
      daqui(fio(Array.from({ length: 18 }, (_, i) => emVoltaDoBraco(s, 0.25, 0.0605, i / 18)), 0.003, true), 'coroa'),
      daqui(punho(s, 0.34, 0.318, 0.05, 0.0445, { espessura: 0.003, nu: 32, relevo: (u, v) => 0.004 * Math.sin(u * VOLTA * 8) * (1 - v) }), 'armadura'),
    ]
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const CASACA = { baixo: 0.42, alto: 0.607, folga: 0.015 }
/** O quanto a casaca abre na frente em cada altura (o ângulo de cada lado): pouco no pescoço, mais embaixo. */
const abertura = (y: number) => 0.32 + (CASACA.alto - y) * 2.2
/** A casaca (u vai da beira esquerda da frente, pelas costas, até a direita; v sobe da barra até a gola). */
function pontoDaCasaca(u: number, v: number, mais = 0): THREE.Vector3 {
  const y = lerp(CASACA.baixo, CASACA.alto, v)
  const ab = abertura(y)
  const a = lerp(ab, VOLTA - ab, u)
  const r = raioDoTronco(y) + CASACA.folga + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** A camisa, a casaca aberta com as lapelas, os debruns e os botões, o babado no pescoço, o cinto com a fivela grande, o
 * boldrié atravessado e as abas da casaca (no cavalo, só as dos lados, mais curtas). */
export function casacaDoPirata(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const pedacos: PedacoDaArmadura[] = [
    noPeito(cintaNoTronco(0.43, 0.607, 0.007, { nu: 40, nv: 6 }), 'armadura'),
    noPeito(placa(40, 8, pontoDaCasaca, 0.005), 'detalhe'),
    noPeito(fio(aoLongoDeU(pontoDaCasaca, 0, 40, 0.0015), 0.003), 'coroa'),
    noPeito(fio(aoLongoDeU(pontoDaCasaca, 1, 40, 0.0015), 0.003), 'coroa'),
  ]
  for (const u of [0, 1]) pedacos.push(noPeito(fio(aoLongoDeV(pontoDaCasaca, u, 8, 0.0015), 0.003), 'coroa'))
  // as lapelas, dobradas pra fora no alto da frente
  for (const s of [1, -1]) {
    const lapela = (u: number, v: number) => {
      const y = lerp(0.505, CASACA.alto, v)
      const a = s * (abertura(y) + u * 0.45 * suave(y, 0.505, CASACA.alto))
      const r = raioDoTronco(y) + CASACA.folga + 0.004
      return v3(Math.sin(a) * r, y, Math.cos(a) * r)
    }
    pedacos.push(noPeito(placa(3, 6, lapela, 0.003), 'armadura'))
    for (const y of [0.455, 0.485, 0.515, 0.545]) {
      const a = s * (abertura(y) + 0.13)
      const r = raioDoTronco(y) + CASACA.folga + 0.004
      pedacos.push(noPeito(conta(0.0046, v3(Math.sin(a) * r, y, Math.cos(a) * r)), 'coroa'))
    }
  }
  // o babado da camisa
  ;[0.592, 0.572, 0.552].forEach((y, i) => pedacos.push(noPeito(conta(1, v3(0, y, raioDoTronco(y) + 0.013), [0.017 - i * 0.002, 0.011, 0.007]), 'armadura')))
  // o cinto com a fivela grande
  const frente = raioDoTronco(0.416) + 0.028
  pedacos.push(noPeito(cintaNoTronco(0.4, 0.432, 0.024, { nu: 40 }), 'palha'), noPeito(caixa(0.03, 0.024, 0.004, 0.002, v3(0, 0.416, frente)), 'coroa'), noPeito(caixa(0.018, 0.013, 0.005, 0.0015, v3(0, 0.416, frente + 0.001)), 'palha'))
  // o boldrié, do ombro direito ao quadril esquerdo, com a fivela
  const yDoBoldrie = (a: number) => 0.515 - 0.098 * Math.sin(a)
  const boldrie = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    const y = yDoBoldrie(a) + (v - 0.5) * 0.026
    const r = raioDoTronco(y) + CASACA.folga + 0.008 + 0.007 * Math.max(0, -Math.sin(a))
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(noPeito(placa(48, 1, boldrie, 0.004, true), 'vidro'))
  const naFivela = naSuperficie(boldrie, 0.5 - 0.35 / VOLTA, 0.5)
  pedacos.push(noPeito(orientado(fivela(0.0085, 0.0022), naFivela.p.clone().addScaledVector(naFivela.n, 0.003), v3(1, 0.35, 0), naFivela.n), 'coroa'))
  // a pistola enfiada no cinto, do lado direito: o cano por cima do cinto, a coronha de madeira curvando pra fora com o
  // pomo de latão, a fecharia e o guarda-mato
  const naFrente = (a: number, y: number, fora: number) => {
    const r = raioDoTronco(y) + fora
    return v3(-Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const boca = naFrente(0.3, 0.386, 0.031)
  const culatra = naFrente(0.43, 0.452, 0.032)
  const coronha = [culatra, naFrente(0.52, 0.468, 0.034), naFrente(0.62, 0.474, 0.037)]
  pedacos.push(
    noPeito(bastao(0.0036, boca, culatra, 8), 'vidro'),
    noPeito(noLugar(new THREE.TorusGeometry(0.0036, 0.0011, 4, 10), boca), 'coroa'),
    noPeito(bastao(0.0042, boca.clone().lerp(culatra, 0.35), culatra, 6), 'palha'),
    noPeito(chifre([...coronha].reverse(), 0.0068, 8), 'palha'),
    noPeito(conta(0.0052, coronha[2], [1, 0.85, 0.85]), 'coroa'),
    noPeito(caixa(0.012, 0.007, 0.004, 0.0015, culatra.clone().add(v3(0.002, -0.004, 0.004)), [0, 0, 0.9]), 'coroa'),
    noPeito(noLugar(new THREE.TorusGeometry(0.0042, 0.0011, 4, 10, Math.PI), culatra.clone().add(v3(-0.004, -0.006, 0.003)), [0, 0, 2.2]), 'coroa'),
  )
  // as abas da casaca
  const cavalo = tipo === 'n'
  const r0 = raioDoTronco(0.425) + CASACA.folga + 0.004
  for (const a0 of cavalo ? [-1.0, 1.0] : [-1.0, 1.0, -2.3, 2.3]) {
    const ponto = pontoDoPainel(a0, 0.62, 0.425, cavalo ? 0.33 : 0.24, r0, 0.25)
    const osso = ossoDoPainel(a0)
    pedacos.push({ geo: placa(10, 6, ponto, 0.004), papel: 'detalhe', osso }, { geo: fio(aoLongoDeU(ponto, 0, 10, 0.0015), 0.003), papel: 'coroa', osso })
    // o bolso das abas da frente: a tampa recortada com o debrum e os três botões
    if (Math.abs(a0) < 1.5) {
      const alturaDaAba = 0.425 - (cavalo ? 0.33 : 0.24)
      const vDe = (y: number) => 1 - (0.425 - y) / alturaDaAba
      const tampa = (u: number, v: number, mais = 0) => {
        const uu = lerp(0.24, 0.76, u)
        const corte = 0.006 * Math.cos(Math.PI * (2 * u - 1) * 1.5) ** 2
        return ponto(uu, lerp(vDe(0.372 - corte), vDe(0.392), v), 0.0035 + mais)
      }
      pedacos.push({ geo: placa(12, 2, tampa, 0.003), papel: 'detalhe', osso }, { geo: fio(aoLongoDeU(tampa, 0, 12, 0.0012), 0.0022), papel: 'coroa', osso })
      for (const u of [0.2, 0.5, 0.8]) pedacos.push({ geo: conta(0.0034, tampa(u, 0.45, 0.002)), papel: 'coroa', osso })
    }
  }
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** O calção de listras em pé, um pouco largo, com a faixa de couro e o botão na barra, acima do joelho. */
export function calcaoDoPirata(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const folga = (y: number) => 0.007 + 0.006 * Math.sin(((y - 0.198) / 0.157) * Math.PI)
    const pano = (u: number, v: number, mais = 0) => {
      const y = lerp(0.198, 0.355, v)
      return emVoltaDaCoxa(s, y, folga(y) + mais, u)
    }
    const pedacos = emFaixas(12, 'u', pano, { nu: 36, nv: 6, espessura: 0.004 }).map((geo, i): PedacoDaArmadura => ({ geo, papel: i % 2 ? 'detalhe' : 'armadura', osso: coxa, lado: s }))
    pedacos.push({ geo: placa(24, 1, (u, v) => pano(u, v * 0.09, 0.002), 0.003, true), papel: 'palha', osso: coxa, lado: s })
    pedacos.push({ geo: conta(0.0036, pano(0.5 + s * 0.25, 0.045, 0.006)), papel: 'coroa', osso: coxa, lado: s })
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** As botas altas: o pé e o cano escuros, a sola de couro, o cano largo dobrado em cima com o debrum, e a tira no peito
 * do pé com a fivela dourada. */
export function botasDoPirata(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const boca = (y: number) => lerp(0.062, 0.075, (y - 0.14) / 0.046)
    return [
      daqui(caixa(0.092, 0.048, 0.134, 0.014, v3(s * 0.1, 0.028, 0.022)), 'vidro'),
      daqui(caixa(0.098, 0.012, 0.14, 0.004, v3(s * 0.1, 0.004, 0.023)), 'palha'),
      daqui(cano(s, 0.035, 0.15, (y) => lerp(0.054, 0.059, (y - 0.035) / 0.115)), 'vidro'),
      daqui(cano(s, 0.14, 0.186, (y) => boca(y), { espessura: 0.005 }), 'palha'),
      daqui(fio(Array.from({ length: 20 }, (_, i) => emVoltaDaCanela(s, 0.186, boca(0.186) + 0.0015, i / 20)), 0.0032, true), 'coroa'),
      daqui(caixa(0.094, 0.006, 0.016, 0.002, v3(s * 0.1, 0.052, 0.072)), 'palha'),
      daqui(orientado(fivela(0.0095, 0.0025), v3(s * 0.1, 0.0555, 0.072), v3(1, 0, 0), v3(0, 1, 0.25)), 'coroa'),
    ]
  })
}
