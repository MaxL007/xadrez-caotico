import * as THREE from 'three'
import { fio, LADOS, lerp, naSuperficie, noLugar, placa, raioDoTronco, TRONCO, v3, VOLTA, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import { bastao, caixa, cano, cintaNoTronco, conta, cupula, emVoltaDaCanela, emVoltaDoBraco, meioDaCoxa, naCoxa, orientado, pontoDaCupula, punho, volta, Y_DA_MAO } from './formasDeArmadura'

// A armadura do Astronauta (uma das cinco armaduras novas, 25/12): o capacete redondo com o visor escuro, o aro do
// pescoço, as lanternas e a antena; as ombreiras acolchoadas; os punhos grossos das luvas; o traje acolchoado com a
// caixa de controle, as mangueiras e a mochila; a calça acolchoada com as joelheiras e o bolso; as botas grandes de
// sola grossa. As cores são os papéis da peça: o traje na armadura, as faixas e os painéis no detalhe, os aros e as
// fivelas na coroa, as luzes e os botões no brilho, o visor, as mangueiras e as solas no vidro.

const naCabeca = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
/** O acolchoado: gomos em volta, a cada `passo` de altura. */
const gomos = (y: number, passo: number, quanto: number) => quanto * Math.abs(Math.sin((y / passo) * Math.PI))

// --- a cabeça ----------------------------------------------------------------------------------------
/** O capacete: a bola que desce até o pescoço (abre na boca do chapéu da peça), o visor escuro com o aro dourado, as
 * lanternas dos lados e a antena com a luz na ponta. Cobre o rosto. */
export function capaceteDoAstronauta(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { raio: 0.1, fechada: 0.105, abreEmbaixo: -0.15 })
  const ponto = pontoDaCupula(c, () => 0.625)
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(48, 14, ponto, 0.005, true), 'armadura'), naCabeca(fio(volta(ponto, 0, 48, 0.0015), 0.0035, true), 'coroa')]
  if (boca) pedacos.push(naCabeca(fio(volta(ponto, 1, 24, 0.001), 0.003, true), 'coroa'))
  // o visor, na frente, e o aro em volta dele
  const alto = Math.min(0.755, c.yDoAlto - 0.012)
  const visor = (u: number, v: number, mais = 0.0025) => {
    const a = (u - 0.5) * 2
    const y = lerp(0.655, alto, v)
    const r = c.raioEm(y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(20, 8, (u, v) => visor(u, v), 0.003), 'vidro'))
  const aro = [
    ...Array.from({ length: 12 }, (_, i) => visor(i / 12, 0, 0.004)),
    ...Array.from({ length: 6 }, (_, i) => visor(1, i / 6, 0.004)),
    ...Array.from({ length: 12 }, (_, i) => visor(1 - i / 12, 1, 0.004)),
    ...Array.from({ length: 6 }, (_, i) => visor(0, 1 - i / 6, 0.004)),
  ]
  pedacos.push(naCabeca(fio(aro, 0.003, true), 'coroa'))
  // as lanternas
  for (const [s] of LADOS) {
    const a = s * 1.45
    const r = c.raioEm(0.712)
    const base = v3(Math.sin(a) * r + s * 0.01, 0.712, Math.cos(a) * r + 0.004)
    pedacos.push(
      naCabeca(noLugar(new THREE.CylinderGeometry(0.0105, 0.0105, 0.022, 10), base, [Math.PI / 2, 0, 0]), 'armadura'),
      naCabeca(noLugar(new THREE.CylinderGeometry(0.008, 0.008, 0.003, 10), base.clone().add(v3(0, 0, 0.0115)), [Math.PI / 2, 0, 0]), 'brilho'),
    )
  }
  // a antena, do lado esquerdo
  const yDaAntena = Math.min(0.742, c.yDoAlto - 0.008)
  const rDaAntena = c.raioEm(yDaAntena)
  const pe = v3(Math.sin(1.35) * rDaAntena, yDaAntena, Math.cos(1.35) * rDaAntena - 0.01)
  const ponta = pe.clone().add(v3(0.012, 0.075, -0.012))
  pedacos.push(
    naCabeca(noLugar(new THREE.CylinderGeometry(0.0065, 0.0075, 0.008, 8), pe, [0, 0, -0.5]), 'coroa'),
    naCabeca(bastao(0.0017, pe, ponta, 5), 'armadura'),
    naCabeca(conta(0.0048, ponta), 'brilho'),
  )
  // o aro do pescoço, preso no traje
  const anel = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    return v3(Math.sin(a) * 0.097, lerp(0.6, 0.628, v), Math.cos(a) * 0.097)
  }
  pedacos.push({ geo: placa(36, 1, anel, 0.006, true), papel: 'detalhe', osso: 'Spine2' }, { geo: fio(volta(anel, 1, 36, 0.001), 0.0032, true), papel: 'coroa', osso: 'Spine2' })
  return pedacos
}

// --- os ombros ---------------------------------------------------------------------------------------
/** A ombreira acolchoada de um lado (u de dentro pra fora; v da frente, por cima do ombro, até as costas), como a do
 * Médico, nos dois ombros. */
function pontoDaOmbreira(s: 1 | -1, u: number, v: number, mais = 0): THREE.Vector3 {
  const x = lerp(0.06, 0.183, u)
  const centro = lerp(0.597, 0.562, u)
  const alto = lerp(0.046, 0.034, u) + mais
  const fundo = lerp(0.094, 0.076, u) + mais
  const f = lerp(-0.6, Math.PI + 0.6, s > 0 ? v : 1 - v)
  const quadrado = (t: number) => Math.sign(t) * Math.abs(t) ** 0.7
  return v3(s * x, centro + alto * quadrado(Math.sin(f)), fundo * quadrado(Math.cos(f)))
}

/** As ombreiras acolchoadas, presas no osso do ombro: a faixa por cima e o emblema redondo. */
export function ombreirasDoAstronauta(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const ponto = (u: number, v: number, mais = 0) => pontoDaOmbreira(s, u, v, mais)
    const emblema = naSuperficie((u, v) => ponto(u, v), 0.72, 0.5)
    return [
      daqui(placa(10, 18, ponto, 0.008), 'armadura'),
      daqui(placa(10, 2, (u, v) => ponto(u, lerp(0.42, 0.58, v), 0.002), 0.003), 'detalhe'),
      daqui(orientado(new THREE.CylinderGeometry(0.014, 0.014, 0.003, 16).rotateX(Math.PI / 2), emblema.p.clone().addScaledVector(emblema.n, 0.0035), v3(1, 0, 0), emblema.n), 'detalhe'),
      daqui(orientado(new THREE.TorusGeometry(0.014, 0.0022, 5, 18), emblema.p.clone().addScaledVector(emblema.n, 0.005), v3(1, 0, 0), emblema.n), 'coroa'),
      daqui(orientado(new THREE.SphereGeometry(0.004, 8, 6), emblema.p.clone().addScaledVector(emblema.n, 0.005), v3(1, 0, 0), emblema.n), 'brilho'),
    ]
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** As luvas: o punho grosso acolchoado com o aro dourado e a faixa, e a almofada no dorso da mão. A mão de sempre, na
 * cor do traje, é a luva. */
export function luvasDoAstronauta(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    return [
      daqui(punho(s, 0.336, 0.27, 0.05, 0.046, { espessura: 0.006, relevo: (_u, v) => 0.002 * Math.abs(Math.sin(v * Math.PI * 3)) }), 'armadura'),
      daqui(fio(Array.from({ length: 16 }, (_, i) => emVoltaDoBraco(s, 0.337, 0.0505, i / 16)), 0.0038, true), 'coroa'),
      daqui(punho(s, 0.302, 0.292, 0.0505, 0.05, { espessura: 0.003 }), 'detalhe'),
      daqui(caixa(0.05, 0.012, 0.056, 0.005, v3(s * 0.358, Y_DA_MAO + 0.022, 0)), 'armadura', `${lado}Hand`),
    ]
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const TRAJE = { baixo: 0.395, alto: 0.61, folga: 0.017 }
const raioDoTraje = (y: number) => raioDoTronco(y) + TRAJE.folga + gomos(y, 0.036, 0.003)
function pontoDoTraje(u: number, v: number, mais = 0): THREE.Vector3 {
  const a = (u - 0.5) * VOLTA
  const y = lerp(TRAJE.baixo, TRAJE.alto, v)
  const r = raioDoTraje(y) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** O traje acolchoado, a caixa de controle no peito com os botões, as duas mangueiras até o cinto e a mochila nas
 * costas (sai com a capa: o pano passaria por ela). */
export function trajeDoAstronauta(): PedacoDaArmadura[] {
  const noPeito = (geo: THREE.BufferGeometry, papel: Papel, soSemCapa = false): PedacoDaArmadura => ({ geo, papel, osso: TRONCO, soSemCapa })
  const pedacos: PedacoDaArmadura[] = [noPeito(placa(48, 18, pontoDoTraje, 0.005, true), 'armadura'), noPeito(fio(volta(pontoDoTraje, 1, 48, 0.0015), 0.0034, true), 'coroa')]
  // a caixa de controle
  const zDaCaixa = raioDoTraje(0.5) + 0.009
  pedacos.push(noPeito(caixa(0.07, 0.046, 0.022, 0.005, v3(0, 0.5, zDaCaixa), [0.096, 0, 0]), 'detalhe'))
  for (const x of [-0.02, 0, 0.02]) pedacos.push(noPeito(conta(0.0042, v3(x, 0.507, zDaCaixa + 0.011)), 'brilho'))
  pedacos.push(noPeito(noLugar(new THREE.CylinderGeometry(0.005, 0.005, 0.005, 10), v3(0.02, 0.49, zDaCaixa + 0.011), [Math.PI / 2, 0, 0]), 'coroa'))
  // as mangueiras, dos cantos de baixo da caixa até o cinto, dos lados
  for (const s of [1, -1]) {
    const mangueira = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8
      const a = s * lerp(0.28, 0.95, t)
      const y = lerp(0.48, 0.425, t)
      const r = raioDoTraje(y) + lerp(0.014, 0.006, t) + 0.007 * Math.sin(Math.PI * t)
      return v3(Math.sin(a) * r, y, Math.cos(a) * r)
    })
    pedacos.push(noPeito(fio(mangueira, 0.0045), 'vidro'))
  }
  // o cinto e a fivela
  pedacos.push(noPeito(cintaNoTronco(0.395, 0.425, 0.021, { nu: 40 }), 'detalhe'), noPeito(caixa(0.026, 0.02, 0.006, 0.002, v3(0, 0.41, raioDoTronco(0.41) + 0.026)), 'coroa'))
  // a mochila
  const zDaMochila = -(raioDoTronco(0.51) + TRAJE.folga + 0.024)
  pedacos.push(
    noPeito(caixa(0.13, 0.15, 0.05, 0.012, v3(0, 0.51, zDaMochila)), 'armadura', true),
    noPeito(caixa(0.09, 0.05, 0.006, 0.002, v3(0, 0.49, zDaMochila - 0.025)), 'detalhe', true),
    noPeito(conta(0.0055, v3(0.04, 0.562, zDaMochila - 0.025)), 'brilho', true),
    noPeito(conta(0.0055, v3(-0.04, 0.562, zDaMochila - 0.025)), 'brilho', true),
  )
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** A calça acolchoada até a canela, a joelheira e o bolso do lado de fora da coxa. */
export function calcaDoAstronauta(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const perna = `${lado}Leg`
    const v = (0.28 - 0.198) / (0.355 - 0.198)
    const fora = meioDaCoxa(s, 0.28) + s * (lerp(0.053, 0.045, v) + 0.0125 + 0.008)
    return [
      { geo: naCoxa(s, 0.198, 0.355, (y) => 0.009 + gomos(y, 0.034, 0.0025)), papel: 'armadura', osso: coxa, lado: s },
      { geo: cano(s, 0.125, 0.21, (y) => 0.059 + gomos(y, 0.034, 0.0025)), papel: 'armadura', osso: perna, lado: s },
      { geo: cano(s, 0.178, 0.204, () => 0.066, { espessura: 0.006 }), papel: 'detalhe', osso: perna, lado: s },
      { geo: caixa(0.014, 0.042, 0.038, 0.004, v3(fora, 0.28, 0.004)), papel: 'detalhe', osso: coxa, lado: s },
      { geo: conta(0.0036, v3(fora + s * 0.008, 0.292, 0.004)), papel: 'coroa', osso: coxa, lado: s },
    ]
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** As botas grandes: o pé largo, a sola grossa escura, o cano acolchoado, as duas tiras com as fivelas e a boca do cano
 * com a faixa. */
export function botasDoAstronauta(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const pedacos = [
      daqui(caixa(0.108, 0.058, 0.15, 0.018, v3(s * 0.1, 0.03, 0.022)), 'armadura'),
      daqui(caixa(0.114, 0.02, 0.156, 0.006, v3(s * 0.1, -0.002, 0.022)), 'vidro'),
      daqui(cano(s, 0.04, 0.132, (y) => 0.062 + gomos(y, 0.03, 0.002)), 'armadura'),
      daqui(cano(s, 0.122, 0.142, () => 0.067, { espessura: 0.006 }), 'detalhe'),
    ]
    for (const y of [0.066, 0.1]) {
      pedacos.push(daqui(cano(s, y, y + 0.01, () => 0.0655, { espessura: 0.003 }), 'detalhe'))
      pedacos.push(daqui(caixa(0.012, 0.014, 0.006, 0.002, emVoltaDaCanela(s, y + 0.005, 0.069, 0.5)), 'coroa'))
    }
    return pedacos
  })
}
