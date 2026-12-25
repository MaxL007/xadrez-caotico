import * as THREE from 'three'
import { chifre, fio, LADOS, lerp, naSuperficie, noLugar, placa, raioDoTronco, TRONCO, v3, VOLTA, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import {
  aoLongoDeU,
  aoLongoDeV,
  caixa,
  cano,
  cintaNoTronco,
  conta,
  cupula,
  emVoltaDaCanela,
  emVoltaDoBraco,
  naCoxa,
  orientado,
  ossoDoPainel,
  PESCOCO,
  ponta,
  pontoDaCupula,
  pontoDoPainel,
  punho,
  rebite,
  uDeCimaDoBraco,
  volta,
} from './formasDeArmadura'

// A armadura Viking (uma das cinco armaduras novas, 25/12): o elmo redondo com as faixas, a guarda dos olhos e a cortina
// de malha na nuca, as peles nos ombros com os broches, as braçadeiras de couro com as tachas e a gola de pele, a cota
// de malha com a saia, o cinto e o medalhão, a calça com as faixas cruzadas na canela e as botas com a pele no cano.
// As cores são os papéis da peça: o ferro e a malha na armadura, o couro e o pano no detalhe, os frisos, as tachas e os
// broches na coroa, a pele e as faixas na palha, a cortina de malha e a sola no vidro.

const naCabeca = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
const suave = THREE.MathUtils.smoothstep

// --- a cabeça ----------------------------------------------------------------------------------------
/** O elmo: a cúpula de ferro com o aro e as quatro faixas douradas, a guarda dos olhos com o nasal, a cortina de malha
 * em volta da nuca e, fechado (o expositor), o botão no alto. Abre na boca do chapéu da peça. */
export function elmoViking(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { raio: 0.087, fechada: 0.105 })
  const baixo = (a: number) => lerp(0.73, 0.7, suave(Math.abs(a), 0.8, 1.6))
  const ponto = pontoDaCupula(c, baixo)
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(48, 12, ponto, 0.005, true), 'armadura'), naCabeca(fio(volta(ponto, 0, 48, 0.002), 0.0042, true), 'coroa')]
  if (boca) pedacos.push(naCabeca(fio(volta(ponto, 1, 24, 0.001), 0.003, true), 'coroa'))
  else pedacos.push(naCabeca(conta(0.009, v3(0, c.yDoAlto + 0.003, 0)), 'coroa'))
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    pedacos.push(naCabeca(fio(aoLongoDeV(ponto, 0.5 + a / VOLTA, 10, 0.0018, 0, boca ? 1 : 0.96), 0.0034), 'coroa'))
    for (const v of [0.18, 0.42, 0.66]) pedacos.push(naCabeca(rebite(ponto(0.5 + a / VOLTA, v, 0.0052), 0.0024), 'armadura'))
  }
  // os rebites no aro
  for (let i = 0; i < 16; i++) if (Math.abs(((i + 0.5) / 16 - 0.5) * VOLTA) > 0.35) pedacos.push(naCabeca(rebite(ponto((i + 0.5) / 16, 0, 0.0055), 0.0022), 'armadura'))
  // a guarda dos olhos: os dois aros em volta dos olhos e o nasal, presos no aro do elmo
  for (const [s] of LADOS) {
    const x = s * 0.028
    const y = 0.711
    const naCara = v3(x, y, Math.sqrt(0.07 ** 2 - x ** 2 - (y - 0.7) ** 2))
    const n = naCara.clone().sub(v3(0, 0.7, 0)).normalize()
    pedacos.push(naCabeca(orientado(new THREE.TorusGeometry(0.0158, 0.0034, 6, 18), naCara.addScaledVector(n, 0.009), v3(1, 0, 0), n), 'coroa'))
  }
  pedacos.push(naCabeca(fio([v3(0, baixo(0), c.raioEm(baixo(0)) + 0.001), v3(0, 0.71, 0.0775), v3(0, 0.686, 0.076)], 0.0042), 'coroa'))
  // a cortina de malha, do aro até o pescoço, em volta da nuca e dos lados
  const malha = (u: number, v: number, mais = 0) => {
    const a = lerp(1.0, VOLTA - 1.0, u)
    const topo = baixo(a) + 0.004
    const y = lerp(0.625, topo, v)
    const fileira = Math.floor(y / 0.0055)
    const anel = 0.0013 * Math.abs(Math.sin(y * 571)) * (0.6 + 0.4 * Math.abs(Math.sin(a * 34 + fileira * 1.57)))
    const r = lerp(0.099, c.raioEm(topo) - 0.002, v) + anel + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(
    { geo: placa(60, 16, malha, 0.003), papel: 'armadura', osso: PESCOCO },
    { geo: fio(aoLongoDeU(malha, 0, 40, 0.0014), 0.0028), papel: 'coroa', osso: PESCOCO },
  )
  return pedacos
}

// --- os ombros ---------------------------------------------------------------------------------------
/** A pele de um ombro (u de dentro pra fora; v da frente, por cima do ombro, até as costas): uma almofada felpuda
 * descendo um pouco pra fora, como as do Médico. */
function pontoDaPele(s: 1 | -1, u: number, v: number, mais = 0, felpuda = true): THREE.Vector3 {
  const x = lerp(0.05, 0.19, u)
  const centro = lerp(0.598, 0.56, u)
  const pelo = felpuda ? 0.0035 * Math.sin(u * 23 + v * 17) * Math.sin(v * 31 - u * 7) : 0.0035
  const alto = lerp(0.042, 0.03, u) + pelo + mais
  const fundo = lerp(0.1, 0.084, u) + pelo + mais
  const f = lerp(-0.7, Math.PI + 0.7, s > 0 ? v : 1 - v)
  const quadrado = (t: number) => Math.sign(t) * Math.abs(t) ** 0.7
  return v3(s * x, centro + alto * quadrado(Math.sin(f)), fundo * quadrado(Math.cos(f)))
}

/** As peles dos ombros, presas no osso do ombro: os tufos pendurados nas beiradas e o broche dourado na frente. */
export function peleViking(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const ponto = (u: number, v: number, mais = 0) => pontoDaPele(s, u, v, mais)
    const pedacos = [daqui(placa(12, 18, ponto, 0.007), 'palha')]
    const tufo = (p: THREE.Vector3, rumo: THREE.Vector3) => daqui(ponta(0.0065, 0.024, p, rumo), 'palha')
    for (let i = 0; i <= 8; i++) pedacos.push(tufo(ponto(1, 0.06 + (0.88 * i) / 8, -0.002), v3(s * 0.4, -1, 0)))
    for (let i = 0; i < 5; i++) {
      const u = 0.12 + (0.7 * i) / 4
      for (const v of [0, 1]) {
        const p = ponto(u, v, -0.002)
        pedacos.push(tufo(p, v3(0, -1, Math.sign(p.z) * 0.35)))
      }
    }
    const broche = naSuperficie((u, v) => pontoDaPele(s, u, v, 0, false), 0.22, s > 0 ? 0.16 : 0.84)
    pedacos.push(
      daqui(orientado(new THREE.TorusGeometry(0.011, 0.0032, 6, 16), broche.p.clone().addScaledVector(broche.n, 0.004), v3(1, 0, 0), broche.n), 'coroa'),
      daqui(orientado(new THREE.SphereGeometry(0.0055, 8, 6), broche.p.clone().addScaledVector(broche.n, 0.005), v3(1, 0, 0), broche.n), 'brilho'),
    )
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** As braçadeiras: o couro do antebraço com duas fileiras de tachas douradas, o aro no pulso e a gola de pele perto do
 * cotovelo. A mão de sempre continua por baixo. */
export function bracadeirasViking(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}ForeArm`, lado: s })
    const pedacos = [
      daqui(punho(s, 0.332, 0.258, 0.042, 0.046), 'detalhe'),
      daqui(fio(Array.from({ length: 16 }, (_, i) => emVoltaDoBraco(s, 0.333, 0.0435, i / 16)), 0.0028, true), 'coroa'),
      daqui(punho(s, 0.262, 0.234, 0.05, 0.053, { espessura: 0.008, nu: 20, relevo: (u, v) => 0.003 * Math.sin(u * 60 + v * 9) }), 'palha'),
    ]
    for (const d of [-0.07, 0.07]) {
      for (const x of [0.272, 0.296, 0.32]) pedacos.push(daqui(conta(0.0034, emVoltaDoBraco(s, x, 0.0465, uDeCimaDoBraco(s) + d)), 'coroa'))
    }
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const COTA = { baixo: 0.405, alto: 0.607, folga: 0.012 }
/** A cota de malha (u dá a volta, com a frente em u = 0,5; v sobe da barra até a gola), com as fileiras de anéis. */
function pontoDaCota(u: number, v: number, mais = 0, aneis = true): THREE.Vector3 {
  const a = (u - 0.5) * VOLTA
  const y = lerp(COTA.baixo, COTA.alto, v)
  const frente = Math.max(0, Math.cos(a))
  const r = raioDoTronco(y) + COTA.folga + 0.005 * frente ** 2 * Math.exp(-(((y - 0.53) / 0.05) ** 2)) + (aneis ? 0.0009 * Math.sin(y * 700) : 0.0009) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** A cota de malha com a gola dourada, a saia de malha em painéis (com a barra de anéis dourados), o cinto de couro com
 * a fivela redonda, a bolsa e o medalhão no cordão. No cavalo, sem o painel de trás e com os outros mais curtos. */
export function cotaViking(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const pedacos: PedacoDaArmadura[] = [noPeito(placa(48, 16, pontoDaCota, 0.005, true), 'armadura'), noPeito(fio(volta(pontoDaCota, 1, 48, 0.0015), 0.0036, true), 'coroa')]
  // a saia de malha
  const cavalo = tipo === 'n'
  const r0 = raioDoTronco(0.41) + 0.017
  for (const a0 of cavalo ? [-0.55, 0.55, -1.65, 1.65] : [-0.55, 0.55, -1.65, 1.65, Math.PI]) {
    const baixoDoPainel = cavalo ? 0.34 : 0.3
    const ponto = pontoDoPainel(a0, 0.58, 0.412, baixoDoPainel, r0, 0.15, (_u, v) => 0.0009 * Math.sin(lerp(baixoDoPainel, 0.412, v) * 700))
    const osso = ossoDoPainel(a0)
    pedacos.push({ geo: placa(8, 6, ponto, 0.004), papel: 'armadura', osso }, { geo: fio(aoLongoDeU(ponto, 0, 8, 0.0012), 0.003), papel: 'coroa', osso })
  }
  // o cinto, a fivela redonda e a bolsa no quadril direito
  pedacos.push(noPeito(cintaNoTronco(0.395, 0.426, 0.022, { nu: 40 }), 'detalhe'))
  const frenteDoCinto = raioDoTronco(0.41) + 0.026
  pedacos.push(
    noPeito(noLugar(new THREE.TorusGeometry(0.0135, 0.0034, 6, 18), v3(0, 0.41, frenteDoCinto + 0.002)), 'coroa'),
    noPeito(caixa(0.004, 0.024, 0.005, 0.0015, v3(0.004, 0.41, frenteDoCinto + 0.003)), 'coroa'),
  )
  const a = -1.15
  const r = raioDoTronco(0.375) + 0.03
  const bolsa = v3(Math.sin(a) * r, 0.375, Math.cos(a) * r)
  pedacos.push(
    { geo: orientado(new THREE.BoxGeometry(0.034, 0.04, 0.016), bolsa, v3(Math.cos(a), 0, -Math.sin(a)), v3(Math.sin(a), 0, Math.cos(a))), papel: 'palha', osso: 'Hips' },
    { geo: conta(0.004, bolsa.clone().add(v3(Math.sin(a) * 0.009, 0.01, Math.cos(a) * 0.009))), papel: 'coroa', osso: 'Hips' },
  )
  // o chifre de beber, pendurado do cinto no quadril esquerdo: a boca de latão, as duas cintas e a ponta
  const noQuadril = (a: number, y: number, fora: number) => v3(Math.sin(a) * (raioDoTronco(y) + fora), y, Math.cos(a) * (raioDoTronco(y) + fora))
  const chifreDeBeber = [noQuadril(1.52, 0.386, 0.042), noQuadril(1.32, 0.36, 0.044), noQuadril(1.1, 0.35, 0.045), noQuadril(0.92, 0.357, 0.043), noQuadril(0.8, 0.373, 0.04)]
  pedacos.push({ geo: chifre(chifreDeBeber, 0.0115, 10), papel: 'palha', osso: 'Hips' })
  const boca = chifreDeBeber[0]
  const rumo = chifreDeBeber[1].clone().sub(boca).normalize()
  pedacos.push({ geo: orientado(new THREE.TorusGeometry(0.0108, 0.0022, 6, 18), boca.clone().addScaledVector(rumo, 0.002), v3(0, 1, 0), rumo), papel: 'coroa', osso: 'Hips' })
  for (const [i, raio] of [
    [1, 0.0088],
    [2, 0.0062],
  ] as const) {
    const meio = chifreDeBeber[i]
    const ao = chifreDeBeber[i + 1].clone().sub(chifreDeBeber[i - 1]).normalize()
    pedacos.push({ geo: orientado(new THREE.TorusGeometry(raio, 0.0018, 5, 14), meio, v3(0, 1, 0), ao), papel: 'coroa', osso: 'Hips' })
  }
  pedacos.push(
    { geo: conta(0.0028, chifreDeBeber[4]), papel: 'coroa', osso: 'Hips' },
    { geo: fio([noQuadril(1.45, 0.408, 0.03), boca.clone().add(v3(0, 0.008, 0)), chifreDeBeber[2].clone().add(v3(0, 0.006, 0)), noQuadril(1.0, 0.408, 0.03)], 0.0016), papel: 'detalhe', osso: 'Hips' },
  )

  // o escudo redondo nas costas (sai com a capa: o pano passaria por ele): a madeira pintada em quatro gomos, o aro de
  // ferro, os rebites, a flange e o umbo dourado
  const yDoEscudo = 0.505
  const fora = v3(0, -0.0968, -1).normalize()
  const centro = v3(0, yDoEscudo, -(raioDoTronco(yDoEscudo) + COTA.folga + 0.0115))
  const noEscudo = (geo: THREE.BufferGeometry, h: number) => orientado(geo, centro.clone().addScaledVector(fora, h), v3(-1, 0, 0), fora)
  const nasCostas = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO, soSemCapa: true })
  const RAIO = 0.084
  for (let k = 0; k < 4; k++) pedacos.push(nasCostas(noEscudo(new THREE.CylinderGeometry(RAIO, RAIO, 0.006, 10, 1, false, (k * Math.PI) / 2 + Math.PI / 4, Math.PI / 2).rotateX(Math.PI / 2), 0), k % 2 ? 'palha' : 'detalhe'))
  pedacos.push(
    nasCostas(noEscudo(new THREE.TorusGeometry(RAIO, 0.0042, 6, 40), 0.0005), 'armadura'),
    nasCostas(noEscudo(new THREE.CylinderGeometry(0.023, 0.023, 0.003, 20).rotateX(Math.PI / 2), 0.0042), 'armadura'),
    nasCostas(noEscudo(new THREE.SphereGeometry(0.018, 14, 8, 0, VOLTA, 0, Math.PI / 2).rotateX(Math.PI / 2), 0.005), 'coroa'),
  )
  for (let i = 0; i < 12; i++) {
    const ang = ((i + 0.5) / 12) * VOLTA
    pedacos.push(nasCostas(noEscudo(new THREE.SphereGeometry(0.0028, 6, 4).translate(Math.cos(ang) * 0.072, Math.sin(ang) * 0.072, 0), 0.0035), 'coroa'))
  }
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * VOLTA + Math.PI / 4
    pedacos.push(nasCostas(noEscudo(new THREE.SphereGeometry(0.0026, 6, 4).translate(Math.cos(ang) * 0.0205, Math.sin(ang) * 0.0205, 0), 0.0058), 'coroa'))
  }

  // o medalhão: o cordão em V do pescoço até o peito, o disco dourado e a pedra
  const noPeitoDaCota = (a: number, y: number) => pontoDaCota(0.5 + a / VOLTA, (y - COTA.baixo) / (COTA.alto - COTA.baixo), 0.0025)
  const cordao = [...Array.from({ length: 6 }, (_, i) => noPeitoDaCota(lerp(0.62, 0, i / 5), lerp(0.605, 0.556, i / 5))), ...Array.from({ length: 5 }, (_, i) => noPeitoDaCota(lerp(0, -0.62, (i + 1) / 5), lerp(0.556, 0.605, (i + 1) / 5)))]
  pedacos.push(noPeito(fio(cordao, 0.0018), 'vidro'))
  const medalhao = naSuperficie((u, v) => pontoDaCota(u, v, 0, false), 0.5, (0.54 - COTA.baixo) / (COTA.alto - COTA.baixo))
  pedacos.push(
    noPeito(orientado(new THREE.CylinderGeometry(0.0135, 0.0135, 0.003, 18).rotateX(Math.PI / 2), medalhao.p.clone().addScaledVector(medalhao.n, 0.004), v3(1, 0, 0), medalhao.n), 'coroa'),
    noPeito(orientado(new THREE.TorusGeometry(0.0085, 0.0018, 5, 16), medalhao.p.clone().addScaledVector(medalhao.n, 0.006), v3(1, 0, 0), medalhao.n), 'coroa'),
    noPeito(orientado(new THREE.SphereGeometry(0.0045, 8, 6), medalhao.p.clone().addScaledVector(medalhao.n, 0.006), v3(1, 0, 0), medalhao.n), 'brilho'),
  )
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** A calça de pano com as dobras e, na canela, as faixas enroladas com as duas tiras cruzadas. */
export function calcaViking(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const perna = `${lado}Leg`
    const pedacos: PedacoDaArmadura[] = [
      { geo: naCoxa(s, 0.198, 0.355, (y, a) => 0.006 + 0.003 * Math.sin(a * 5 + y * 40)), papel: 'detalhe', osso: `${lado}UpLeg`, lado: s },
      { geo: cano(s, 0.112, 0.214, (y, a) => 0.055 + 0.0018 * Math.sin(a + y * 260), { espessura: 0.004 }), papel: 'palha', osso: perna, lado: s },
    ]
    for (const sentido of [1, -1]) {
      const tira = Array.from({ length: 41 }, (_, i) => emVoltaDaCanela(s, lerp(0.12, 0.205, i / 40), 0.0595, sentido * (i / 40) * 2))
      pedacos.push({ geo: fio(tira, 0.0022), papel: 'detalhe', osso: perna, lado: s })
    }
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** As botas de couro: o pé com a sola, o cano com o cordão trançado na frente e a pele em volta da boca do cano. */
export function botasViking(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const cordao = Array.from({ length: 9 }, (_, i) => emVoltaDaCanela(s, lerp(0.045, 0.102, i / 8), 0.0585, 0.5 + (i % 2 ? 1 : -1) * 0.035))
    return [
      daqui(caixa(0.092, 0.046, 0.13, 0.014, v3(s * 0.1, 0.028, 0.022)), 'detalhe'),
      daqui(caixa(0.098, 0.01, 0.138, 0.004, v3(s * 0.1, 0.003, 0.023)), 'vidro'),
      daqui(cano(s, 0.035, 0.118, (y) => lerp(0.054, 0.058, (y - 0.035) / 0.083)), 'detalhe'),
      daqui(fio(cordao, 0.0022), 'coroa'),
      daqui(cano(s, 0.104, 0.138, (y, a) => 0.064 + 0.0035 * Math.sin(a * 9) * Math.sin(y * 200), { espessura: 0.008, nu: 24, nv: 3 }), 'palha'),
    ]
  })
}
