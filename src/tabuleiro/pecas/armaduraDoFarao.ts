import * as THREE from 'three'
import { chifre, fio, LADOS, lerp, naSuperficie, placa, raioDoTronco, TRONCO, v3, VOLTA, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import {
  aoLongoDeU,
  caixa,
  cano,
  cintaNoTronco,
  conta,
  cupula,
  emFaixas,
  emVoltaDaCanela,
  emVoltaDoBraco,
  orientado,
  ossoDoPainel,
  PESCOCO,
  pontoDaCupula,
  pontoDoPainel,
  punho,
  uDeCimaDoBraco,
  volta,
} from './formasDeArmadura'

// A armadura do Faraó (uma das cinco armaduras novas, 25/12): o toucado de pano listrado com a faixa dourada e a cobra
// na testa, as abas largas dos lados e as duas pontas na frente do peito; o colar largo de anéis com as contas; os
// braceletes; a túnica de pregas com o peitoral do escaravelho, o cinto de pedras e o avental listrado; a saia de pregas
// e as sandálias. As cores são os papéis da peça: o linho na armadura, as listras e o pano no detalhe, o ouro na coroa,
// as pedras e as contas no brilho, as sandálias na palha.

const suave = THREE.MathUtils.smoothstep
/** As faixas de uma placa listrada, uma de cada papel, alternadas. */
const listrado = (geos: THREE.BufferGeometry[], papeis: Papel[], osso: PedacoDaArmadura['osso']): PedacoDaArmadura[] =>
  geos.map((geo, i) => ({ geo, papel: papeis[i % papeis.length], osso }))

// --- a cabeça ----------------------------------------------------------------------------------------
/** O toucado: a touca listrada, que abre na boca do chapéu da peça, a faixa dourada na testa com a cobra erguida, as
 * abas listradas que descem pelos lados até os ombros (seguem a cabeça em cima e o peito embaixo) e as duas pontas na
 * frente do peito. */
export function nemesDoFarao(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { raio: 0.085, fechada: 0.1 })
  const baixo = (a: number) => lerp(0.735, 0.712, suave(Math.abs(a), 0.9, 1.6))
  const touca = pontoDaCupula(c, baixo)
  const pedacos: PedacoDaArmadura[] = listrado(emFaixas(7, 'v', touca, { nu: 48, nv: 14, espessura: 0.004, fechadoU: true }), ['detalhe', 'coroa'], 'Head')
  if (boca) pedacos.push({ geo: fio(volta(touca, 1, 24, 0.001), 0.003, true), papel: 'coroa', osso: 'Head' })
  // a faixa da testa, em volta da cabeça
  const faixa = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    const y = baixo(a) - 0.004 + v * 0.012
    const r = c.raioEm(y) + 0.003
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push({ geo: placa(48, 1, faixa, 0.003, true), papel: 'coroa', osso: 'Head' })
  // a cobra erguida no meio da testa: o corpo, o capelo e a pedra
  const z0 = c.raioEm(0.737) + 0.004
  pedacos.push(
    { geo: chifre([v3(0, 0.733, z0), v3(0, 0.745, z0 + 0.007), v3(0, 0.76, z0 + 0.006), v3(0, 0.772, z0 + 0.012)], 0.0055, 6), papel: 'coroa', osso: 'Head' },
    { geo: conta(1, v3(0, 0.756, z0 + 0.009), [0.0095, 0.012, 0.0035]), papel: 'coroa', osso: 'Head' },
    { geo: conta(0.0035, v3(0, 0.756, z0 + 0.013)), papel: 'brilho', osso: 'Head' },
  )
  // as abas: em volta dos lados e da nuca, da touca até os ombros; abrem nas têmporas e caem retas
  const aba = (u: number, v: number) => {
    const a = lerp(0.85, VOLTA - 0.85, u)
    const lado = Math.abs(Math.sin(a))
    const topo = baixo(a) + 0.006
    const y = lerp(lerp(0.645, 0.625, lado), topo, v)
    const r = lerp(lerp(0.078, 0.104, lado), c.raioEm(topo) + 0.001, v) + 0.018 * lado * Math.sin(Math.PI * v ** 0.8)
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(...listrado(emFaixas(6, 'v', aba, { nu: 40, nv: 12, espessura: 0.004 }), ['coroa', 'detalhe'], PESCOCO))
  pedacos.push({ geo: fio(aoLongoDeU(aba, 0, 40, 0.0015), 0.003), papel: 'coroa', osso: PESCOCO })
  // as pontas na frente do peito
  for (const [s] of LADOS) {
    const pontaDaFrente = (u: number, v: number) => {
      const a = s * 0.66 + (u - 0.5) * 0.34
      const y = lerp(0.528, 0.645, v)
      const r = y > 0.6 ? lerp(0.126, 0.106, (y - 0.6) / 0.045) : Math.max(raioDoTronco(y) + 0.026, raioDoColar(a, y) + 0.005)
      return v3(Math.sin(a) * r, y, Math.cos(a) * r)
    }
    pedacos.push(...listrado(emFaixas(6, 'v', pontaDaFrente, { nu: 3, nv: 12, espessura: 0.004 }), ['coroa', 'detalhe'], PESCOCO))
  }
  // a trança atrás, da nuca até as costas, por fora do colar: o pano enrolado, os anéis de ouro e a ponta (sai com a
  // capa: o pano passaria por ela)
  const tranca = [v3(0, 0.655, -0.08), v3(0, 0.632, -0.1), v3(0, 0.602, -0.1135), v3(0, 0.572, -0.117), v3(0, 0.545, -0.118)]
  const atras = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: PESCOCO, soSemCapa: true })
  pedacos.push(atras(fio(tranca, 0.0078), 'detalhe'))
  const curva = new THREE.CatmullRomCurve3(tranca)
  for (let i = 1; i <= 6; i++) {
    const t = i / 7
    pedacos.push(atras(orientado(new THREE.TorusGeometry(0.0082, 0.0019, 5, 14), curva.getPoint(t), v3(1, 0, 0), curva.getTangent(t)), 'coroa'))
  }
  pedacos.push(atras(conta(1, tranca[4].clone().add(v3(0, -0.006, -0.0005)), [0.009, 0.011, 0.009]), 'coroa'))
  return pedacos
}

// --- os ombros: o colar largo --------------------------------------------------------------------------
const foraDoColar = (a: number) => ({ r: 0.108 + 0.058 * Math.sin(a) ** 2, y: 0.548 + 0.045 * Math.sin(a) ** 2 })
/** O raio do colar no ângulo e na altura dados (pras pontas do toucado passarem por cima dele). */
function raioDoColar(a: number, y: number): number {
  const fora = foraDoColar(a)
  const v = THREE.MathUtils.clamp((0.634 - y) / (0.634 - fora.y), 0, 1) ** (1 / 1.8)
  return lerp(0.1, fora.r, v)
}
/** O colar (u dá a volta ao contrário, com a frente em u = 0,5; v do pescoço até a borda): mais largo nos ombros, caído
 * no peito e nas costas. */
function pontoDoColar(u: number, v: number, mais = 0): THREE.Vector3 {
  const a = (0.5 - u) * VOLTA
  const fora = foraDoColar(a)
  const y = 0.634 - (0.634 - fora.y) * v ** 1.8
  const r = lerp(0.1, fora.r, v) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** O colar largo, preso no peito: quatro anéis, os de ouro lisos e os de contas em xadrez (pano e linho), a borda
 * dourada e as contas que brilham penduradas. */
export function colarDoFarao(): PedacoDaArmadura[] {
  const pedacos: PedacoDaArmadura[] = []
  const anel = (i: number) => (u: number, v: number) => pontoDoColar(u, lerp(i / 4, (i + 1) / 4, v))
  for (const i of [0, 2]) pedacos.push({ geo: placa(48, 2, anel(i), 0.004, true), papel: 'coroa', osso: 'Spine2' })
  for (const [i, contas] of [
    [1, 36],
    [3, 48],
  ]) {
    pedacos.push(...listrado(emFaixas(contas, 'u', anel(i), { nu: contas * 2, nv: 2, espessura: 0.004 }), ['detalhe', 'armadura'], 'Spine2'))
  }
  pedacos.push({ geo: fio(volta(pontoDoColar, 1, 48, 0.0015), 0.0032, true), papel: 'coroa', osso: 'Spine2' })
  for (let i = 0; i < 28; i++) {
    const p = pontoDoColar(i / 28, 1, 0.003).add(v3(0, -0.008, 0))
    pedacos.push({ geo: conta(1, p, [0.0045, 0.0075, 0.0045]), papel: 'brilho', osso: 'Spine2' })
  }
  return pedacos
}

// --- as mãos -----------------------------------------------------------------------------------------
/** Os braceletes: o largo de ouro no antebraço, com a faixa que brilha e os frisos de pano, e o aro no braço com a pedra.
 * A mão de sempre continua por baixo. */
export function braceletesDoFarao(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const braco = `${lado}Arm`
    return [
      daqui(punho(s, 0.33, 0.262, 0.0435, 0.046), 'coroa'),
      daqui(punho(s, 0.31, 0.282, 0.0468, 0.0478, { espessura: 0.002 }), 'brilho'),
      ...[0.318, 0.274].map((x) => daqui(fio(Array.from({ length: 16 }, (_, i) => emVoltaDoBraco(s, x, 0.0472, i / 16)), 0.0022, true), 'detalhe')),
      daqui(punho(s, 0.196, 0.174, 0.042, 0.043, { espessura: 0.004 }), 'coroa', braco),
      daqui(conta(0.0055, emVoltaDoBraco(s, 0.185, 0.046, uDeCimaDoBraco(s))), 'brilho', braco),
    ]
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const TUNICA = { baixo: 0.43, alto: 0.602, folga: 0.009 }
function pontoDaTunica(u: number, v: number, mais = 0, pregas = true): THREE.Vector3 {
  const a = (u - 0.5) * VOLTA
  const y = lerp(TUNICA.baixo, TUNICA.alto, v)
  const r = raioDoTronco(y) + TUNICA.folga + (pregas ? 0.0016 * Math.sin(a * 36) : 0.0016) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** A túnica de pregas, o peitoral do escaravelho com as asas, o cinto dourado com as pedras e o avental listrado na
 * frente (no cavalo, sem ele: bateria na sela). */
export function tunicaDoFarao(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const pedacos: PedacoDaArmadura[] = [noPeito(placa(72, 8, pontoDaTunica, 0.004, true), 'armadura'), noPeito(fio(volta(pontoDaTunica, 0, 48, 0.002), 0.003, true), 'coroa')]
  // o peitoral: a moldura dourada, o escaravelho que brilha e as asas abertas
  // assentado na túnica lisa: as pregas inclinariam a normal
  // assentado na túnica lisa: as pregas inclinariam a normal. O escaravelho segura o disco do sol, e as asas abrem em três
  // fileiras de penas, ouro e pano alternados
  const { p, n } = naSuperficie((u, v) => pontoDaTunica(u, v, 0, false), 0.5, (0.494 - TUNICA.baixo) / (TUNICA.alto - TUNICA.baixo))
  const aqui = (geo: THREE.BufferGeometry, fora: number, papel: Papel = 'coroa') => noPeito(orientado(geo, p.clone().addScaledVector(n, fora), v3(1, 0, 0), n), papel)
  pedacos.push(
    aqui(new THREE.BoxGeometry(0.026, 0.03, 0.004), 0.003),
    aqui(new THREE.SphereGeometry(1, 12, 8).scale(0.0105, 0.0135, 0.0062), 0.0065, 'brilho'),
    aqui(new THREE.BoxGeometry(0.0012, 0.022, 0.002).translate(0, -0.001, 0), 0.0125),
    aqui(new THREE.SphereGeometry(1, 10, 6).scale(0.0058, 0.0042, 0.004).translate(0, 0.0145, 0), 0.006),
    aqui(new THREE.TorusGeometry(0.0072, 0.0018, 6, 18).translate(0, 0.0255, 0), 0.0045),
    aqui(new THREE.CylinderGeometry(0.0058, 0.0058, 0.003, 16).rotateX(Math.PI / 2).translate(0, 0.0255, 0), 0.0045, 'brilho'),
  )
  for (const s of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const comprimento = 0.046 - k * 0.008
      pedacos.push(aqui(new THREE.BoxGeometry(comprimento, 0.0062, 0.0032).translate((s * comprimento) / 2, 0, 0).rotateZ(s * (0.3 - k * 0.12)).translate(s * 0.011, 0.007 - k * 0.0066, 0), 0.0042 + k * 0.0004, k === 1 ? 'detalhe' : 'coroa'))
    }
    // as pernas da frente segurando o disco
    pedacos.push(aqui(new THREE.BoxGeometry(0.0016, 0.012, 0.0018).rotateZ(s * 0.5).translate(s * 0.006, 0.019, 0), 0.0065))
  }
  // o cinto com as pedras
  pedacos.push(noPeito(cintaNoTronco(0.408, 0.436, 0.017, { nu: 40 }), 'coroa'))
  for (const a of [-0.55, 0, 0.55]) {
    const r = raioDoTronco(0.422) + 0.022
    pedacos.push(noPeito(conta(0.0055, v3(Math.sin(a) * r, 0.422, Math.cos(a) * r)), 'brilho'))
  }
  // o avental na frente, listrado em pé
  if (tipo !== 'n') {
    const avental = pontoDoPainel(0, 0.3, 0.41, 0.25, raioDoTronco(0.41) + 0.026, 0.25)
    pedacos.push(...listrado(emFaixas(5, 'u', avental, { nu: 10, nv: 6, espessura: 0.004 }), ['coroa', 'detalhe'], 'Hips'))
    pedacos.push({ geo: fio(aoLongoDeU(avental, 0, 10, 0.0015), 0.003), papel: 'coroa', osso: 'Hips' })
  }
  return pedacos
}

// --- a calça: a saia ---------------------------------------------------------------------------------
/** A saia de pregas em quatro painéis (dois na frente, um pouco mais curtos, e dois atrás), cada um seguindo a coxa do
 * seu lado, com a barra e o cós dourados. */
export function saiaDoFarao(): PedacoDaArmadura[] {
  const pedacos: PedacoDaArmadura[] = []
  const r0 = raioDoTronco(0.425) + 0.012
  for (const a0 of [-0.785, 0.785, -2.356, 2.356]) {
    const baixo = Math.abs(a0) < 1.5 ? 0.27 : 0.255
    const ponto = pontoDoPainel(a0, 0.81, 0.425, baixo, r0, 0.22, (u) => 0.0018 * Math.sin(u * 44))
    const osso = ossoDoPainel(a0)
    pedacos.push(
      { geo: placa(22, 4, ponto, 0.004), papel: 'armadura', osso },
      { geo: fio(aoLongoDeU(ponto, 0, 22, 0.0015), 0.0028), papel: 'coroa', osso },
      { geo: fio(aoLongoDeU(ponto, 1, 22, 0.0015), 0.0028), papel: 'coroa', osso },
    )
  }
  return pedacos
}

// --- as botas: as sandálias ------------------------------------------------------------------------------
/** As sandálias: o pé de palha trançada com a sola e as tiras douradas, a tornozeleira com as contas e as tiras que
 * sobem cruzadas pela canela. */
export function sandaliasDoFarao(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const pedacos = [
      daqui(caixa(0.09, 0.042, 0.13, 0.013, v3(s * 0.1, 0.026, 0.022)), 'palha'),
      daqui(caixa(0.096, 0.008, 0.138, 0.003, v3(s * 0.1, 0.001, 0.023)), 'coroa'),
      daqui(caixa(0.094, 0.005, 0.011, 0.002, v3(s * 0.1, 0.0475, 0.07)), 'coroa'),
      daqui(cano(s, 0.066, 0.084, () => 0.056, { espessura: 0.004 }), 'coroa'),
    ]
    for (let i = 0; i < 6; i++) pedacos.push(daqui(conta(0.0042, emVoltaDaCanela(s, 0.075, 0.0585, i / 6 + 1 / 12)), 'brilho'))
    for (const sentido of [1, -1]) {
      const tira = Array.from({ length: 25 }, (_, i) => emVoltaDaCanela(s, lerp(0.084, 0.15, i / 24), 0.046, 0.5 + sentido * (i / 24)))
      pedacos.push(daqui(fio(tira, 0.0021), 'coroa'))
    }
    pedacos.push(daqui(fio(Array.from({ length: 20 }, (_, i) => emVoltaDaCanela(s, 0.152, 0.0465, i / 20)), 0.0026, true), 'coroa'))
    return pedacos
  })
}
