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
  emVoltaDaCanela,
  emVoltaDaCoxa,
  emVoltaDoBraco,
  laminas,
  meioDaCanela,
  naCoxa,
  orientado,
  ossoDoPainel,
  PESCOCO,
  pontoDaCupula,
  pontoDoPainel,
  punho,
  uDeCimaDoBraco,
  volta,
  Y_DA_MAO,
} from './formasDeArmadura'

// A armadura do Samurai (uma das cinco armaduras novas, 25/12): o elmo de gomos com a gola de lâminas e o crescente na
// testa, a meia máscara, as placas largas dos ombros, as mangas com as talas, a couraça de lâminas atadas com a saia de
// painéis, a calça larga com o avental de placas e as caneleiras com as sandálias de palha. As cores são os papéis da
// peça: as placas na armadura, as lâminas atadas e o pano no detalhe, os frisos, o crescente e os nós na coroa, a máscara
// e a faixa da cintura no vidro, as sandálias na palha.

const naCabeca = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
const noPescoco = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: PESCOCO })
const suave = THREE.MathUtils.smoothstep

// --- a cabeça ----------------------------------------------------------------------------------------
/** O elmo: a cúpula de gomos, que abre na boca do chapéu da peça, a gola de três lâminas atrás (a de cima virada pra
 * fora na frente), a aba sobre a testa, o crescente dourado e a meia máscara com a gola da garganta. */
export function kabutoDoSamurai(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { raio: 0.088, fechada: 0.095 })
  const baixo = (a: number) => lerp(0.738, 0.7, suave(Math.abs(a), 0.7, 1.4))
  const gomos = (a: number, y: number) => 0.0016 * Math.cos(a * 18) * THREE.MathUtils.clamp((c.yDoAlto - y) / 0.02, 0, 1)
  const ponto = pontoDaCupula(c, baixo, gomos)
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(72, 10, ponto, 0.005, true), 'armadura'), naCabeca(fio(volta(ponto, 0, 72, 0.0018), 0.0034, true), 'coroa')]
  if (boca) pedacos.push(naCabeca(fio(volta(ponto, 1, 24, 0.001), 0.003, true), 'coroa'))
  else pedacos.push(naCabeca(noLugar(new THREE.TorusGeometry(0.011, 0.0035, 6, 16), v3(0, c.yDoAlto, 0), [Math.PI / 2, 0, 0]), 'coroa'))
  // a gola de lâminas, em volta da nuca e dos lados; a de cima vira pra fora na frente, como asas
  for (let i = 0; i < 3; i++) {
    const topo = 0.708 - i * 0.024
    const r0 = 0.093 + i * 0.011
    const a0 = i === 0 ? 0.8 : 1.0
    const lamina = (u: number, v: number, mais = 0) => {
      const a = lerp(a0, VOLTA - a0, u)
      const aa = a > Math.PI ? a - VOLTA : a
      const vira = i === 0 ? 0.032 * (1 - suave(Math.abs(aa), a0, a0 + 0.4)) : 0
      const r = lerp(r0 + 0.014, r0, v) + vira + mais
      return v3(Math.sin(a) * r, lerp(topo - 0.03, topo, v), Math.cos(a) * r)
    }
    const junto = i === 0 ? naCabeca : noPescoco
    pedacos.push(junto(placa(40, 2, lamina, 0.004), 'detalhe'), junto(fio(aoLongoDeU(lamina, 0, 40, 0.0015), 0.0026), 'coroa'))
  }
  // a aba sobre a testa, seguindo a borda da cúpula
  const aba = (u: number, v: number) => {
    const a = (0.5 - u) * 2
    const y0 = baixo(a)
    const r = c.raioEm(y0) + 0.001 + v * 0.024 * Math.cos(a * 0.7)
    return v3(Math.sin(a) * r, y0 - 0.009 * v, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(20, 2, aba, 0.0035), 'armadura'), naCabeca(fio(aoLongoDeU(aba, 1, 20, 0.001), 0.0025), 'coroa'))
  // o crescente na testa: dois chifres finos que abrem pros lados e sobem, com o disco no meio
  const yDaBase = Math.min(0.752, c.yDoAlto - 0.004)
  const frente = naSuperficie(ponto, 0.5, (yDaBase - baixo(0)) / (c.yDoAlto - baixo(0)))
  for (const [s] of LADOS) {
    const p = (x: number, y: number, z: number) => frente.p.clone().add(v3(s * x, y, z))
    pedacos.push(naCabeca(chifre([p(0.004, 0.002, 0.006), p(0.024, 0.012, 0.013), p(0.046, 0.04, 0.017), p(0.058, 0.08, 0.014), p(0.052, 0.118, 0.006)], 0.0068, 8), 'coroa'))
  }
  pedacos.push(
    naCabeca(orientado(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 16).rotateX(Math.PI / 2), frente.p.clone().addScaledVector(frente.n, 0.005), v3(1, 0, 0), frente.n), 'coroa'),
    naCabeca(orientado(new THREE.SphereGeometry(0.0055, 8, 6), frente.p.clone().addScaledVector(frente.n, 0.0075), v3(1, 0, 0), frente.n), 'brilho'),
  )
  // a meia máscara, do nariz ao queixo, e a gola da garganta em duas lâminas
  const mascara = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * 2.3
    const y = lerp(0.643, 0.69, v)
    const nariz = 0.006 * Math.exp(-((a / 0.18) ** 2)) * Math.exp(-(((y - 0.684) / 0.01) ** 2))
    const r = Math.sqrt(Math.max(0, 0.07 ** 2 - (y - 0.7) ** 2)) + 0.009 + nariz + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(20, 6, mascara, 0.004), 'vidro'), naCabeca(fio(aoLongoDeU(mascara, 1, 20, 0.001), 0.0022), 'coroa'))
  // o bigode, de baixo do nariz, curvando pros lados e pra baixo
  for (const [s] of LADOS) {
    const naMascara = (a: number, y: number, fora: number) => {
      const r = Math.sqrt(Math.max(0, 0.07 ** 2 - (y - 0.7) ** 2)) + 0.009 + fora
      return v3(Math.sin(s * a) * r, y, Math.cos(s * a) * r)
    }
    pedacos.push(naCabeca(chifre([naMascara(0.02, 0.6755, 0.0035), naMascara(0.13, 0.6745, 0.004), naMascara(0.28, 0.669, 0.0035), naMascara(0.42, 0.659, 0.0025), naMascara(0.5, 0.648, 0.002)], 0.0042, 6), 'coroa'))
  }
  const garganta = (u: number, v: number) => {
    const a = (u - 0.5) * 2
    const y = lerp(0.603, 0.648, v)
    const r = lerp(0.104, 0.052, v) + laminas(y + 0.0005, 0.648, 0.0225, 0.004)
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(noPescoco(placa(18, 6, garganta, 0.004), 'detalhe'), noPescoco(fio(aoLongoDeU(garganta, 0, 18, 0.0012), 0.0024), 'coroa'))
  return pedacos
}

// --- os ombros ---------------------------------------------------------------------------------------
/** A placa larga de um ombro (u de trás pra frente no lado esquerdo, ao contrário no direito; v de baixo pra cima): cinco
 * lâminas, um pouco abauladas e abrindo pra fora embaixo, rentes por fora do braço caído (o osso do ombro quase não gira
 * no Parado: quem cai é o braço). */
function pontoDoSode(s: 1 | -1, u: number, v: number, mais = 0): THREE.Vector3 {
  const y = lerp(0.5, 0.627, v)
  const t = s > 0 ? 1 - u : u
  const bojo = 0.01 * (1 - (2 * t - 1) ** 2)
  const x = 0.163 + (0.627 - y) * 0.12 + bojo + laminas(y + 0.0005, 0.627, 0.0254, 0.0045) + mais
  return v3(s * x, y, lerp(-0.058, 0.062, t))
}

/** As placas dos ombros, presas no osso do ombro como as do Tirano: as lâminas, os cordões que as atam, o friso dourado
 * em cima e a tira de pano que passa por cima do ombro. */
export function sodeDoSamurai(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const ponto = (u: number, v: number, mais = 0) => pontoDoSode(s, u, v, mais)
    const pedacos = [daqui(placa(10, 20, ponto, 0.005), 'armadura'), daqui(fio(aoLongoDeU(ponto, 1, 10, 0.002), 0.0042), 'coroa')]
    for (const u of [0.28, 0.72]) pedacos.push(daqui(fio(aoLongoDeV(ponto, u, 20, 0.0016), 0.0022), 'detalhe'))
    // os cordões de través embaixo de cada lâmina, a borda de baixo e os nós em X na última
    for (let k = 1; k < 5; k++) pedacos.push(daqui(fio(aoLongoDeU(ponto, 1 - (k * 0.0254 - 0.0012) / 0.127, 10, 0.0014), 0.0017), 'detalhe'))
    pedacos.push(daqui(fio(aoLongoDeU(ponto, 0, 10, 0.0016), 0.0028), 'coroa'))
    for (const u of [0.15, 0.5, 0.85]) {
      const meio = ponto(u, 0.1, 0.0022)
      for (const d of [-1, 1]) pedacos.push(daqui(bastao(0.0013, meio.clone().add(v3(0, -0.006, -0.006 * d)), meio.clone().add(v3(0, 0.006, 0.006 * d)), 4), 'detalhe'))
    }
    const tira = (u: number, v: number) => v3(s * lerp(0.07, 0.17, u), 0.621 + 0.004 * Math.sin(Math.PI * v) + 0.006 * u, lerp(0.035 * s, -0.035 * s, v))
    pedacos.push(daqui(placa(6, 2, tira, 0.003), 'detalhe'))
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** As mangas: o pano do antebraço com as três talas de placa em cima, os aros dourados e a placa no dorso da mão. A mão
 * de sempre continua por baixo. */
export function koteDoSamurai(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const antebraco = `${lado}ForeArm`
    const daqui = (geo: THREE.BufferGeometry, papel: Papel, osso = antebraco): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const pedacos = [daqui(punho(s, 0.333, 0.236, 0.041, 0.045), 'detalhe')]
    const cima = uDeCimaDoBraco(s)
    for (const d of [-0.085, 0, 0.085]) {
      pedacos.push(daqui(placa(2, 3, (u, v) => emVoltaDoBraco(s, lerp(0.322, 0.248, v), lerp(0.0455, 0.0495, v), cima + d + (u - 0.5) * 0.06), 0.004), 'armadura'))
    }
    for (const [x, r] of [
      [0.334, 0.0428],
      [0.238, 0.0468],
    ]) {
      pedacos.push(daqui(fio(Array.from({ length: 16 }, (_, i) => emVoltaDoBraco(s, x, r, i / 16)), 0.0028, true), 'coroa'))
    }
    const dorso = (u: number, v: number) =>
      v3(s * 0.357 + (u - 0.5) * 0.054, Y_DA_MAO + 0.0185 + 0.007 * (1 - (2 * v - 1) ** 2) + 0.003 * (1 - (2 * u - 1) ** 2), lerp(0.033, -0.033, s > 0 ? v : 1 - v))
    pedacos.push(daqui(placa(6, 6, dorso, 0.004), 'armadura', `${lado}Hand`), daqui(conta(0.0045, v3(s * 0.357, Y_DA_MAO + 0.03, 0)), 'coroa', `${lado}Hand`))
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const DO = { baixo: 0.4375, lamina: 0.0275, alto: 0.575, gola: 0.605, folga: 0.014 }
/** A couraça (u dá a volta, com a frente em u = 0,5; v sobe da barra até a gola): cinco lâminas, cada uma saindo um
 * pouco embaixo, e o peito estufado na frente. */
function pontoDoDo(u: number, v: number, mais = 0): THREE.Vector3 {
  const a = (u - 0.5) * VOLTA
  const y = lerp(DO.baixo, DO.alto, v)
  const frente = Math.max(0, Math.cos(a))
  const r = raioDoTronco(y) + DO.folga + 0.005 * frente ** 2 * Math.exp(-(((y - 0.53) / 0.05) ** 2)) + laminas(y + 0.0005, DO.alto, DO.lamina, 0.0042) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** A couraça de lâminas atadas, a placa do peito com o brasão, a faixa da cintura com o nó e a saia de painéis de
 * lâminas. No cavalo, sem o painel de trás (a sela) e com os outros mais curtos. */
export function doDoSamurai(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const pedacos: PedacoDaArmadura[] = [noPeito(placa(48, 25, pontoDoDo, 0.005, true), 'detalhe'), noPeito(fio(volta(pontoDoDo, 0, 48, 0.0015), 0.003, true), 'coroa')]
  // as bordas de cada lâmina, de placa
  for (let k = 1; k < 5; k++) {
    const v = (DO.alto - k * DO.lamina + 0.0012 - DO.baixo) / (DO.alto - DO.baixo)
    pedacos.push(noPeito(fio(volta(pontoDoDo, v, 48, 0.0012), 0.0021, true), 'armadura'))
  }
  // a placa do peito, lisa, com o friso em cima e o brasão
  const peito = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(0.57, DO.gola, v)
    const r = raioDoTronco(y) + DO.folga + 0.005
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(noPeito(placa(48, 2, peito, 0.005, true), 'armadura'), noPeito(fio(volta(peito, 1, 48, 0.0015), 0.0035, true), 'coroa'))
  const brasao = naSuperficie(peito, 0.5, 0.5)
  const e1 = v3(1, 0, 0)
  const e2 = new THREE.Vector3().crossVectors(brasao.n, e1).normalize()
  const noBrasao = (raio: number, ang: number, h: number) => brasao.p.clone().addScaledVector(e1, Math.cos(ang) * raio).addScaledVector(e2, Math.sin(ang) * raio).addScaledVector(brasao.n, h)
  pedacos.push(
    noPeito(orientado(new THREE.CylinderGeometry(0.0135, 0.0135, 0.003, 20).rotateX(Math.PI / 2), brasao.p.clone().addScaledVector(brasao.n, 0.001), e1, brasao.n), 'coroa'),
    noPeito(orientado(new THREE.TorusGeometry(0.0118, 0.0012, 4, 24), brasao.p.clone().addScaledVector(brasao.n, 0.0027), e1, brasao.n), 'vidro'),
  )
  // as três vírgulas, girando em volta do meio
  for (let k = 0; k < 3; k++) {
    const ang = (k / 3) * VOLTA + 0.4
    pedacos.push(
      noPeito(conta(0.0031, noBrasao(0.0042, ang, 0.0028), [1, 1, 0.5]), 'vidro'),
      noPeito(chifre(Array.from({ length: 5 }, (_, i) => noBrasao(lerp(0.0042, 0.0088, i / 4), ang - (i / 4) * 1.9, 0.0028)), 0.0028, 5), 'vidro'),
    )
  }
  // o laço grande nas costas: o nó, as quatro alças e as duas pontas com as borlas (sai com a capa: o pano passaria
  // por ele)
  const zDoLaco = -(raioDoTronco(0.535) + DO.folga + 0.0085)
  const laco = v3(0, 0.535, zDoLaco)
  const atras = v3(0, 0, -1)
  pedacos.push({ geo: conta(0.0068, laco, [1, 1, 0.7]), papel: 'coroa', osso: TRONCO, soSemCapa: true })
  for (const ang of [0.6, Math.PI - 0.6, -0.75, Math.PI + 0.75]) {
    const rumo = v3(Math.cos(ang), Math.sin(ang), 0)
    const alca = orientado(new THREE.TorusGeometry(0.0125, 0.0028, 6, 16).scale(1, 0.5, 1), laco.clone().addScaledVector(rumo, 0.0135), rumo, atras)
    pedacos.push({ geo: alca, papel: 'coroa', osso: TRONCO, soSemCapa: true })
  }
  for (const s of [1, -1]) {
    const ponta = Array.from({ length: 5 }, (_, i) => {
      const t = i / 4
      const y = lerp(0.53, 0.452, t)
      const x = s * lerp(0.004, 0.022, t)
      return v3(x, y, -(raioDoTronco(y) + DO.folga + 0.0085 + 0.003 * t))
    })
    pedacos.push({ geo: fio(ponta, 0.0024), papel: 'coroa', osso: TRONCO, soSemCapa: true })
    pedacos.push({ geo: noLugar(new THREE.ConeGeometry(0.0055, 0.016, 8), ponta[4].clone().add(v3(0, -0.006, 0))), papel: 'coroa', osso: TRONCO, soSemCapa: true })
  }
  // a faixa da cintura, com o nó e as pontas do lado esquerdo da frente
  pedacos.push(noPeito(cintaNoTronco(0.41, 0.44, 0.02, { nu: 40 }), 'vidro'))
  const no = v3(Math.sin(0.5) * (raioDoTronco(0.425) + 0.026), 0.425, Math.cos(0.5) * (raioDoTronco(0.425) + 0.026))
  pedacos.push({ geo: conta(1, no, [0.011, 0.012, 0.008], [0, 0.5, 0]), papel: 'vidro', osso: 'Hips' })
  for (const [dx, dz] of [
    [-0.006, 0.004],
    [0.008, -0.003],
  ]) {
    pedacos.push({ geo: placa(1, 4, (u, v) => no.clone().add(v3(dx + (u - 0.5) * 0.012 * Math.cos(0.5), -0.05 * (1 - v), dz - (u - 0.5) * 0.012 * Math.sin(0.5) + 0.004 * (1 - v))), 0.003), papel: 'vidro', osso: 'Hips' })
  }
  // a saia: dois painéis na frente (um em cada coxa), um de cada lado e um atrás
  const cavalo = tipo === 'n'
  const r0 = raioDoTronco(0.425) + 0.024
  for (const a0 of cavalo ? [-0.62, 0.62, -1.75, 1.75] : [-0.62, 0.62, -1.75, 1.75, Math.PI]) {
    const baixoDoPainel = cavalo ? 0.33 : 0.29
    const altura = (0.425 - baixoDoPainel) / 4
    const ponto = pontoDoPainel(a0, 0.42, 0.425, baixoDoPainel, r0, 0.2, (_u, v) => laminas(lerp(baixoDoPainel, 0.425, v) + 0.0005, 0.425, altura, 0.004))
    const osso = ossoDoPainel(a0)
    pedacos.push({ geo: placa(8, 16, ponto, 0.004), papel: 'detalhe', osso }, { geo: fio(aoLongoDeU(ponto, 0, 8, 0.0012), 0.0028), papel: 'coroa', osso })
    for (let k = 1; k < 4; k++) pedacos.push({ geo: fio(aoLongoDeU(ponto, (k * altura + 0.0012) / (0.425 - baixoDoPainel), 8, 0.0012), 0.0019), papel: 'armadura', osso })
  }
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** A calça larga de pregas até a canela, com o avental de placas na frente da coxa (as tachas douradas). */
export function hakamaDoSamurai(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const perna = `${lado}Leg`
    const prega = (y: number, a: number) => 0.007 + 0.0035 * Math.abs(Math.sin(a * 4)) + (0.355 - y) * 0.06
    const pedacos: PedacoDaArmadura[] = [
      { geo: naCoxa(s, 0.198, 0.355, prega), papel: 'armadura', osso: coxa, lado: s },
      { geo: cano(s, 0.15, 0.215, (y, a) => 0.058 + 0.003 * Math.abs(Math.sin(a * 4)) + (0.215 - y) * 0.03, { espessura: 0.004 }), papel: 'armadura', osso: perna, lado: s },
    ]
    const avental = (u: number, v: number) => {
      const y = lerp(0.225, 0.335, v)
      const uu = 0.5 + (u - 0.5) * 0.34
      return emVoltaDaCoxa(s, y, prega(y, (uu - 0.5) * VOLTA) + 0.006, uu)
    }
    pedacos.push({ geo: placa(8, 4, avental, 0.004), papel: 'detalhe', osso: coxa, lado: s })
    for (const u of [0.2, 0.5, 0.8]) for (const v of [0.2, 0.5, 0.8]) pedacos.push({ geo: conta(0.0032, avental(u, v).add(v3(0, 0, 0.002))), papel: 'coroa', osso: coxa, lado: s })
    pedacos.push({ geo: fio(aoLongoDeU(avental, 0, 8, 0.0015), 0.0024), papel: 'coroa', osso: coxa, lado: s })
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** As caneleiras de três talas sobre o pano, os aros dourados, o pé de pano e a sandália de palha. Seguem o osso da
 * perna (o pé do modelo é o fim dela). */
export function suneateDoSamurai(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const pedacos = [daqui(cano(s, 0.04, 0.165, () => 0.058), 'detalhe')]
    for (const [a0, a1] of [
      [-0.62, -0.24],
      [-0.17, 0.17],
      [0.24, 0.62],
    ]) {
      const tala = (u: number, v: number) => {
        const a = lerp(a0, a1, u)
        const y = lerp(0.05, 0.168, v)
        return v3(meioDaCanela(s, y) + Math.sin(a) * 0.0635, y, Math.cos(a) * 0.0635)
      }
      pedacos.push(daqui(placa(2, 4, tala, 0.004), 'armadura'))
    }
    for (const y of [0.075, 0.148]) pedacos.push(daqui(fio(Array.from({ length: 20 }, (_, i) => emVoltaDaCanela(s, y, 0.0675, i / 20)), 0.0026, true), 'coroa'))
    pedacos.push(
      daqui(caixa(0.09, 0.044, 0.13, 0.013, v3(s * 0.1, 0.028, 0.022)), 'detalhe'),
      daqui(caixa(0.098, 0.011, 0.142, 0.004, v3(s * 0.1, 0.0035, 0.024)), 'palha'),
      daqui(caixa(0.094, 0.006, 0.012, 0.002, v3(s * 0.1, 0.05, 0.068)), 'palha'),
      daqui(fio(Array.from({ length: 20 }, (_, i) => emVoltaDaCanela(s, 0.048, 0.061, i / 20)), 0.0028, true), 'palha'),
    )
    return pedacos
  })
}
