import * as THREE from 'three'
import { fio, LADOS, lerp, naSuperficie, noLugar, placa, raioDoTronco, TRONCO, v3, VOLTA, type Osso, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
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
  engrenagem,
  fivela,
  meioDaCoxa,
  mostrador,
  naCoxa,
  noTronco,
  orientado,
  ossoDoPainel,
  pontoDaCupula,
  pontoDoPainel,
  punho,
  rebite,
  uDeCimaDoBraco,
  volta,
  Y_DA_MAO,
} from './formasDeArmadura'

// A armadura Steampunk (25/12, no lugar do Astronauta, que o usuário não gostou; aproveita a cúpula, a ombreira, o
// traje e as botas dele): o escafandro de metal com a vigia da frente, as vigias dos lados, as costuras rebitadas, o
// volante e o cano de ar; as ombreiras de domo com a engrenagem e as lâminas no braço; os braceletes de couro com os
// pistões; o colete com o peitoral, o reator de engrenagens, os manômetros, os suspensórios e, nas costas, a caldeira
// (os dois tanques, a fornalha e a chaminé); a calça com a joelheira de engrenagem e a bolsa da chave; as botas de couro
// com a caneleira, as tiras e o pistão da panturrilha. As cores são os papéis: o metal na armadura, o pano no detalhe,
// o latão na coroa, o fogo e os ponteiros no brilho, o couro na palha, os vidros e as borrachas no vidro, as hastes
// polidas na lâmina.

type Geo = THREE.BufferGeometry
const naCabeca = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })

/** Uma tira chata ao longo de um caminho (os suspensórios), deitada na superfície cujo lado de fora `fora` dá. */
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

/** Um volante de válvula deitado no plano XY: o aro, quatro raios e o cubo. Leve-o ao lugar com `orientado`. */
function volante(raio: number, grossura: number): Geo[] {
  return [
    new THREE.TorusGeometry(raio, grossura, 6, 20),
    bastao(grossura * 0.8, v3(-raio, 0, 0), v3(raio, 0, 0), 5),
    bastao(grossura * 0.8, v3(0, -raio, 0), v3(0, raio, 0), 5),
    new THREE.SphereGeometry(grossura * 1.8, 8, 6),
  ]
}

// --- a cabeça ----------------------------------------------------------------------------------------
const BAIXO_DO_ELMO = 0.628

/** O escafandro: a bola de metal até o pescoço (abre na boca do chapéu da peça), a faixa de latão embaixo com os
 * rebites, as costuras rebitadas, a vigia grande da frente (a flange com os parafusos, o vidro, a grade e os olhos
 * acesos por trás), as vigias dos lados, o volante da válvula, o cano de ar atrás e a gola aparafusada no peito. Cobre o
 * rosto. */
export function elmoSteampunk(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { raio: 0.1, fechada: 0.108, abreEmbaixo: -0.15 })
  const ponto = pontoDaCupula(c, () => BAIXO_DO_ELMO)
  const alturaDaCasca = c.yDoAlto - BAIXO_DO_ELMO
  const naCasca = (a: number, y: number, mais = 0) => {
    const r = c.raioEm(y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const sobre = (a: number, y: number) => naSuperficie((u, v) => ponto(u, v), a / VOLTA + 0.5, (y - BAIXO_DO_ELMO) / alturaDaCasca)
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(48, 16, ponto, 0.005, true), 'armadura')]

  // a faixa de latão embaixo, com a borda e os rebites
  pedacos.push(
    naCabeca(placa(48, 1, (u, v) => naCasca((u - 0.5) * VOLTA, lerp(BAIXO_DO_ELMO, 0.646, v), 0.003), 0.004, true), 'coroa'),
    naCabeca(fio(volta(ponto, 0, 48, 0.004), 0.0032, true), 'coroa'),
  )
  for (let i = 0; i < 16; i++) pedacos.push(naCabeca(rebite(naCasca(((i + 0.5) / 16) * VOLTA, 0.637, 0.0062), 0.0026), 'armadura'))
  if (boca) pedacos.push(naCabeca(fio(volta(ponto, 1, 24, 0.001), 0.0032, true), 'coroa'))

  // as costuras: as tiras de latão dos lados da frente e a de trás, rebitadas
  const topoDasCosturas = Math.min(c.yDoAlto - 0.006, 0.79)
  for (const a of [0.82, -0.82, Math.PI]) {
    const linha = Array.from({ length: 13 }, (_, i) => naCasca(a, lerp(0.646, topoDasCosturas, i / 12), 0.0016))
    pedacos.push(naCabeca(fio(linha, 0.0026), 'coroa'))
    for (let i = 1; i < 7; i++) pedacos.push(naCabeca(rebite(naCasca(a, lerp(0.652, topoDasCosturas - 0.01, i / 7), 0.0042), 0.0021), 'armadura'))
  }

  // as vigias: a flange de latão rente à casca, o colar, o aro, o vidro escuro e os parafusos
  const vigia = (a: number, y: number, raio: number, parafusos: number, grade: boolean) => {
    const { p, n } = sobre(a, y)
    const e1 = v3(Math.cos(a), 0, -Math.sin(a))
    const e2 = new THREE.Vector3().crossVectors(n, e1).normalize()
    const local = (x: number, yy: number, h: number) => p.clone().addScaledVector(e1, x).addScaledVector(e2, yy).addScaledVector(n, h)
    const naFlange = (rho: number, f: number, mais: number) => {
      const q = local(Math.cos(f) * rho, Math.sin(f) * rho, 0)
      return naCasca(Math.atan2(q.x, q.z), q.y, mais)
    }
    const em = (geo: Geo, h: number) => orientado(geo, local(0, 0, h), e1, n)
    pedacos.push(
      naCabeca(placa(28, 1, (u, v) => naFlange(lerp(raio * 0.92, raio * 1.32, v), (1 - u) * VOLTA, 0.003), 0.004, true), 'coroa'),
      naCabeca(em(new THREE.CylinderGeometry(raio * 0.95, raio, 0.018, 24).rotateX(Math.PI / 2), 0.001), 'coroa'),
      naCabeca(em(new THREE.TorusGeometry(raio * 0.92, raio * 0.11, 8, 28), 0.0105), 'coroa'),
      naCabeca(em(new THREE.CylinderGeometry(raio * 0.86, raio * 0.86, 0.004, 24).rotateX(Math.PI / 2), 0.009), 'vidro'),
    )
    for (let i = 0; i < parafusos; i++) {
      const f = ((i + 0.5) / parafusos) * VOLTA
      pedacos.push(naCabeca(rebite(naFlange(raio * 1.13, f, 0.0072), raio * 0.09), 'armadura'))
    }
    if (grade) {
      pedacos.push(
        naCabeca(bastao(0.0022, local(0, -raio * 0.88, 0.0125), local(0, raio * 0.88, 0.0125), 6), 'coroa'),
        naCabeca(bastao(0.0022, local(-raio * 0.88, -raio * 0.12, 0.0125), local(raio * 0.88, -raio * 0.12, 0.0125), 6), 'coroa'),
      )
      // os olhos acesos por trás do vidro
      for (const x of [-1, 1]) pedacos.push(naCabeca(orientado(new THREE.SphereGeometry(raio * 0.16, 10, 6).scale(1, 0.75, 0.35), local(x * raio * 0.42, raio * 0.3, 0.0115), e1, n), 'brilho'))
    } else {
      pedacos.push(naCabeca(bastao(0.0018, local(0, -raio * 0.86, 0.0122), local(0, raio * 0.86, 0.0122), 6), 'coroa'))
    }
  }
  vigia(0, 0.703, 0.038, 8, true)
  for (const s of [1, -1]) vigia(s * 1.52, 0.703, 0.021, 4, false)

  // em cima, fechado (o expositor): o bocal com o volante
  if (!boca) {
    const topo = v3(0, c.yDoAlto, 0)
    pedacos.push(naCabeca(noLugar(new THREE.CylinderGeometry(0.011, 0.014, 0.014, 14), topo.clone().add(v3(0, 0.004, 0))), 'coroa'))
    for (const geo of volante(0.016, 0.0022)) pedacos.push(naCabeca(orientado(geo, topo.clone().add(v3(0, 0.014, 0)), v3(1, 0, 0), v3(0, 1, 0)), 'coroa'))
  }

  // o volante da válvula, do lado esquerdo atrás
  {
    const { p, n } = sobre(2.2, 0.718)
    const x = v3(0, 1, 0)
    pedacos.push(naCabeca(bastao(0.0048, p.clone().addScaledVector(n, -0.003), p.clone().addScaledVector(n, 0.015), 8), 'armadura'))
    for (const geo of volante(0.012, 0.0019)) pedacos.push(naCabeca(orientado(geo, p.clone().addScaledVector(n, 0.016), x, n), 'coroa'))
  }

  // o cano de ar, atrás do lado direito: a flange, a saída e o cotovelo que desce
  {
    const { p, n } = sobre(-2.45, 0.676)
    const saida = p.clone().addScaledVector(n, 0.02)
    const fim = saida.clone().add(v3(0, -0.04, 0))
    pedacos.push(
      naCabeca(orientado(new THREE.CylinderGeometry(0.015, 0.015, 0.006, 16).rotateX(Math.PI / 2), p.clone().addScaledVector(n, 0.001), v3(0, 1, 0), n), 'coroa'),
      naCabeca(bastao(0.0075, p, saida, 10), 'coroa'),
      naCabeca(conta(0.0085, saida), 'coroa'),
      naCabeca(bastao(0.0075, saida, fim, 10), 'coroa'),
      naCabeca(noLugar(new THREE.TorusGeometry(0.0085, 0.0022, 6, 14), fim.clone().add(v3(0, 0.004, 0)), [Math.PI / 2, 0, 0]), 'armadura'),
    )
  }

  // a gola aparafusada no peito
  const gola = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const r = lerp(0.1, 0.094, v) + mais
    return v3(Math.sin(a) * r, lerp(0.598, 0.63, v), Math.cos(a) * r)
  }
  pedacos.push({ geo: placa(36, 2, gola, 0.006, true), papel: 'detalhe', osso: 'Spine2' }, { geo: fio(volta(gola, 1, 36, 0.0012), 0.003, true), papel: 'coroa', osso: 'Spine2' })
  for (let i = 0; i < 12; i++) pedacos.push({ geo: conta(0.0042, gola((i + 0.5) / 12, 0.45, 0.003), [1, 0.8, 1]), papel: 'coroa', osso: 'Spine2' })
  return pedacos
}

// --- os ombros ---------------------------------------------------------------------------------------
/** O domo da ombreira: a calota com o polo virado pra cima e pra fora, em volta do ombro (u dá a volta no polo; v vai do
 * polo até a borda). Fica em pé por fora do braço caído, como as do Samurai. */
function pontoDoDomo(s: 1 | -1, u: number, v: number, mais = 0): THREE.Vector3 {
  const inclina = 0.6
  const polo = v3(s * Math.sin(inclina), Math.cos(inclina), 0)
  const fora = v3(s * Math.cos(inclina), -Math.sin(inclina), 0)
  const t = v * 1.72
  const f = u * VOLTA
  const d = polo
    .multiplyScalar(Math.cos(t))
    .addScaledVector(fora, Math.sin(t) * Math.cos(f))
    .add(v3(0, 0, s * Math.sin(t) * Math.sin(f) * 1.12))
  return v3(s * 0.112, 0.566, 0).addScaledVector(d, 0.057 + mais)
}

/** As ombreiras: o domo de metal com a borda e os rebites de latão, a engrenagem no alto e a correia de couro por cima;
 * embaixo, duas lâminas que descem pelo braço (presas no osso do braço: em volta do braço aberto, por cima, que com o
 * braço caído é o lado de fora). */
export function ombreirasSteampunk(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const noOmbro = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const noBraco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Arm`, lado: s })
    const ponto = (u: number, v: number, mais = 0) => pontoDoDomo(s, u, v, mais)
    const pedacos: PedacoDaArmadura[] = [
      noOmbro(placa(28, 12, ponto, 0.006, true), 'armadura'),
      noOmbro(fio(volta(ponto, 1, 36, 0.0012), 0.0034, true), 'coroa'),
      noOmbro(fio(volta(ponto, 0.62, 30, 0.0012), 0.0022, true), 'coroa'),
    ]
    for (let i = 0; i < 12; i++) pedacos.push(noOmbro(rebite(ponto((i + 0.5) / 12, 0.84, 0.002), 0.0028), 'coroa'))
    // a engrenagem no alto do domo, com o cubo
    const polo = pontoDoDomo(s, 0, 0)
    const normal = polo.clone().sub(v3(s * 0.112, 0.566, 0)).normalize()
    pedacos.push(
      noOmbro(orientado(engrenagem(0.02, 12, 0.004, { furo: 0.28, alivios: 4 }), polo.clone().addScaledVector(normal, 0.002), v3(0, 0, 1), normal), 'coroa'),
      noOmbro(orientado(new THREE.SphereGeometry(0.0055, 8, 6), polo.clone().addScaledVector(normal, 0.004), v3(0, 0, 1), normal), 'lamina'),
    )
    // a correia de couro, da frente às costas, por cima do domo, com a fivela
    const correia = (u: number, v: number, mais = 0) => {
      const f = lerp(-1.45, 1.45, v)
      return pontoDoDomo(s, s > 0 ? 0.5 + f / VOLTA : 0.5 - f / VOLTA, 0.36 + (u - 0.5) * 0.2, 0.004 + mais)
    }
    pedacos.push(noOmbro(placa(2, 16, correia, 0.003), 'palha'))
    const naCorreia = naSuperficie((u, v) => correia(u, v), 0.5, 0.25)
    pedacos.push(noOmbro(orientado(fivela(0.0075, 0.002), naCorreia.p.clone().addScaledVector(naCorreia.n, 0.002), v3(0, 0, 1), naCorreia.n), 'coroa'))
    // as lâminas no braço, cada uma por baixo da de cima
    const cima = uDeCimaDoBraco(s)
    for (const [x0, x1, r] of [
      [0.13, 0.166, 0.054],
      [0.158, 0.194, 0.051],
    ]) {
      const lamina = (u: number, v: number, mais = 0) => emVoltaDoBraco(s, lerp(x1, x0, v), r - v * 0.003 + mais, cima + (u - 0.5) * 0.42)
      pedacos.push(noBraco(placa(14, 3, lamina, 0.004), 'armadura'), noBraco(fio(aoLongoDeU(lamina, 0, 14, 0.0012), 0.0024), 'coroa'))
      for (const u of [0.12, 0.5, 0.88]) pedacos.push(noBraco(rebite(lamina(u, 0.5, 0.002), 0.0024), 'coroa'))
    }
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** Os braceletes: o couro em volta do antebraço, a placa de metal por cima com a borda e os rebites, os dois pistões
 * (o cilindro de latão e a haste polida), a engrenagem entre eles, o manômetro na frente, o aro do pulso e a placa no
 * dorso da mão com os rebites dos nós. A mão de sempre continua por baixo. */
export function bracadeirasSteampunk(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const cima = uDeCimaDoBraco(s)
    const placaDeCima = (u: number, v: number, mais = 0) =>
      emVoltaDoBraco(s, lerp(0.326, 0.258, v), lerp(0.0468, 0.0508, v) + 0.0035 + 0.002 * Math.sin(Math.PI * u) + mais, cima + (u - 0.5) * 0.36)
    const pedacos = [
      daqui(punho(s, 0.336, 0.252, 0.0425, 0.047, { espessura: 0.005, nu: 20 }), 'palha'),
      daqui(fio(Array.from({ length: 18 }, (_, i) => emVoltaDoBraco(s, 0.336, 0.0445, i / 18)), 0.0032, true), 'coroa'),
      daqui(fio(Array.from({ length: 18 }, (_, i) => emVoltaDoBraco(s, 0.254, 0.049, i / 18)), 0.0026, true), 'coroa'),
      daqui(placa(10, 4, placaDeCima, 0.004), 'armadura'),
      daqui(fio([...aoLongoDeU(placaDeCima, 0, 10, 0.001), ...aoLongoDeV(placaDeCima, 1, 4, 0.001).slice(1), ...aoLongoDeU(placaDeCima, 1, 10, 0.001, 1, 0).slice(1), ...aoLongoDeV(placaDeCima, 0, 4, 0.001, 1, 0).slice(1)], 0.0022), 'coroa'),
    ]
    for (const [u, v] of [
      [0.08, 0.12],
      [0.92, 0.12],
      [0.08, 0.88],
      [0.92, 0.88],
    ])
      pedacos.push(daqui(rebite(placaDeCima(u, v, 0.001), 0.0024), 'coroa'))
    // os pistões, dos lados da placa
    for (const d of [-0.095, 0.095]) {
      const a = emVoltaDoBraco(s, 0.322, 0.061, cima + d)
      const b = emVoltaDoBraco(s, 0.292, 0.061, cima + d)
      const ponta = emVoltaDoBraco(s, 0.262, 0.0595, cima + d)
      pedacos.push(
        daqui(bastao(0.0058, a, b, 10), 'coroa'),
        daqui(bastao(0.0026, b, ponta, 6), 'lamina'),
        daqui(conta(0.0042, a), 'armadura'),
        daqui(conta(0.0038, ponta), 'armadura'),
      )
    }
    // a engrenagem entre os pistões e o manômetro na frente
    const noAlto = emVoltaDoBraco(s, 0.3, 0.0565, cima)
    pedacos.push(daqui(orientado(engrenagem(0.011, 10, 0.003, { furo: 0.3 }), noAlto, v3(1, 0, 0), v3(0, 1, 0)), 'coroa'), daqui(rebite(noAlto.clone().add(v3(0, 0.002, 0)), 0.003), 'lamina'))
    for (const [geo, papel] of mostrador(0.0088, emVoltaDoBraco(s, 0.284, 0.049, 0.5), v3(0, 0, 1), v3(s, 0, 0), 1.1)) pedacos.push(daqui(geo, papel))
    // a placa no dorso da mão
    pedacos.push(daqui(caixa(0.04, 0.007, 0.046, 0.003, v3(s * 0.356, Y_DA_MAO + 0.021, 0)), 'armadura', `${lado}Hand`))
    for (const z of [-0.014, 0, 0.014]) pedacos.push(daqui(rebite(v3(s * 0.371, Y_DA_MAO + 0.025, z), 0.0026), 'coroa', `${lado}Hand`))
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
const COLETE = { baixo: 0.395, alto: 0.607, folga: 0.01 }
const pontoDoColete = (u: number, v: number, mais = 0) => noTronco((u - 0.5) * VOLTA, lerp(COLETE.baixo, COLETE.alto, v), COLETE.folga + mais)
const PEITORAL = { meia: 1.12, alto: 0.598, folga: 0.019 }
const baixoDoPeitoral = (a: number) => 0.455 + 0.022 * (a / PEITORAL.meia) ** 2
function pontoDoPeitoral(u: number, v: number, mais = 0): THREE.Vector3 {
  const a = (u - 0.5) * 2 * PEITORAL.meia
  return noTronco(a, lerp(baixoDoPeitoral(a), PEITORAL.alto, v), PEITORAL.folga + mais)
}
/** Um ponto na frente do peito (x de lado, na altura y) e a normal pra fora. */
function naFrente(x: number, y: number, folga: number): { p: THREE.Vector3; n: THREE.Vector3; x: THREE.Vector3 } {
  const r = raioDoTronco(y) + folga
  const a = Math.asin(x / r)
  return { p: noTronco(a, y, folga), n: v3(Math.sin(a), -0.0968, Math.cos(a)).normalize(), x: v3(Math.cos(a), 0, -Math.sin(a)) }
}
/** O lado de fora do tronco num ponto (pras tiras): a partir do meio do peito, então em cima dos ombros é pra cima. */
const foraDoTronco = (p: THREE.Vector3) => v3(p.x, (p.y - 0.5) * 0.9, p.z).normalize()

/** O colete de pano, o peitoral de metal com a borda e os rebites, o reator de três engrenagens com o fogo aceso por
 * trás, os dois manômetros com os canos até ele, os suspensórios de couro com as fivelas, as mangueiras até o cinto, o
 * cinto com a fivela e as bolsas, as abas de couro rebitadas e, nas costas, a caldeira: os dois tanques com as cintas,
 * o volante e o manômetro, a fornalha com a janela acesa e a grade e a chaminé (saem com a capa: o pano passaria por
 * eles). */
export function couracaSteampunk(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: Geo, papel: Papel, soSemCapa = false): PedacoDaArmadura => ({ geo, papel, osso: TRONCO, soSemCapa })
  const pedacos: PedacoDaArmadura[] = [
    noPeito(placa(48, 10, pontoDoColete, 0.004, true), 'detalhe'),
    noPeito(fio(volta(pontoDoColete, 1, 48, 0.0012), 0.003, true), 'coroa'),
    noPeito(placa(30, 8, pontoDoPeitoral, 0.005), 'armadura'),
  ]
  // a borda do peitoral e os rebites
  const borda = [...aoLongoDeU(pontoDoPeitoral, 0, 30, 0.001), ...aoLongoDeV(pontoDoPeitoral, 1, 8, 0.001).slice(1), ...aoLongoDeU(pontoDoPeitoral, 1, 30, 0.001, 1, 0).slice(1), ...aoLongoDeV(pontoDoPeitoral, 0, 8, 0.001, 1, 0).slice(1)]
  pedacos.push(noPeito(fio(borda, 0.003, true), 'coroa'))
  for (let i = 0; i < 9; i++) {
    const u = 0.06 + (i / 8) * 0.88
    pedacos.push(noPeito(rebite(pontoDoPeitoral(u, 0.07, 0.002), 0.0026), 'coroa'), noPeito(rebite(pontoDoPeitoral(u, 0.93, 0.002), 0.0026), 'coroa'))
  }

  // o reator: a caixa redonda, o fogo, a engrenagem grande e as duas pequenas engrenadas nela
  const reator = naFrente(0, 0.515, PEITORAL.folga)
  const emReator = (geo: Geo, h: number) => orientado(geo, reator.p.clone().addScaledVector(reator.n, h), reator.x, reator.n)
  pedacos.push(
    noPeito(emReator(new THREE.CylinderGeometry(0.032, 0.034, 0.014, 28).rotateX(Math.PI / 2), 0), 'armadura'),
    noPeito(emReator(new THREE.TorusGeometry(0.033, 0.0028, 6, 28), 0.007), 'coroa'),
    noPeito(emReator(new THREE.CylinderGeometry(0.024, 0.024, 0.003, 24).rotateX(Math.PI / 2), 0.0075), 'brilho'),
    noPeito(emReator(engrenagem(0.027, 12, 0.004, { furo: 0.3, alivios: 5 }), 0.0105), 'coroa'),
    noPeito(emReator(new THREE.SphereGeometry(0.0068, 10, 8).scale(1, 1, 0.7), 0.0125), 'lamina'),
  )
  for (const [x, y, r, dentes, papel] of [
    [0.0299, 0.494, 0.015, 9, 'lamina'],
    [-0.0315, 0.5035, 0.011, 8, 'coroa'],
  ] as const) {
    const onde = naFrente(x, y, PEITORAL.folga)
    pedacos.push(
      noPeito(orientado(engrenagem(r, dentes, 0.0035, { furo: 0.28 }), onde.p.clone().addScaledVector(onde.n, 0.0035), onde.x, onde.n), papel),
      noPeito(rebite(onde.p.clone().addScaledVector(onde.n, 0.0055), r * 0.25), 'armadura'),
    )
  }
  // os manômetros e os canos até o reator
  for (const s of [1, -1]) {
    const onde = naFrente(s * 0.047, 0.574, PEITORAL.folga)
    for (const [geo, papel] of mostrador(0.0118, onde.p, onde.n, onde.x, s * 0.9)) pedacos.push(noPeito(geo, papel))
    const cano = Array.from({ length: 7 }, (_, i) => {
      const t = i / 6
      const x = lerp(s * 0.047, s * 0.021, t)
      const y = lerp(0.5622, 0.5395, t)
      return naFrente(x, y, PEITORAL.folga + 0.004).p
    })
    pedacos.push(noPeito(fio(cano, 0.0022), 'coroa'))
  }

  // os suspensórios: da frente do cinto, por cima dos ombros, até o cinto atrás, com as fivelas na frente
  for (const s of [1, -1]) {
    const f = PEITORAL.folga + 0.008
    const caminho = [
      noTronco(s * 0.74, 0.418, 0.027),
      noTronco(s * 0.7, 0.5, f),
      noTronco(s * 0.64, 0.58, f),
      v3(s * 0.088, 0.622, 0.064),
      v3(s * 0.088, 0.632, 0),
      v3(s * 0.088, 0.622, -0.064),
      noTronco(s * (Math.PI - 0.64), 0.58, f),
      noTronco(s * (Math.PI - 0.7), 0.5, f),
      noTronco(s * (Math.PI - 0.74), 0.418, 0.027),
    ]
    pedacos.push(noPeito(tira(caminho, 0.018, 0.003, foraDoTronco, 48), 'palha'))
    const naTira = naFrente(Math.sin(s * 0.7) * (raioDoTronco(0.475) + f), 0.475, f + 0.003)
    pedacos.push(noPeito(orientado(fivela(0.0088, 0.0022), naTira.p, naTira.x, naTira.n), 'coroa'))
  }

  // as mangueiras, do reator até o cinto
  for (const s of [1, -1]) {
    const mangueira = Array.from({ length: 8 }, (_, i) => {
      const t = i / 7
      return naFrente(lerp(s * 0.028, s * 0.052, t), lerp(0.488, 0.428, t), PEITORAL.folga + 0.004 + 0.006 * Math.sin(Math.PI * t)).p
    })
    pedacos.push(noPeito(fio(mangueira, 0.0042), 'vidro'))
    for (const p of [mangueira[0], mangueira[7]]) pedacos.push(noPeito(conta(0.0055, p, [1, 0.8, 1]), 'coroa'))
  }

  // o cinto, a fivela e as bolsas
  const yDoCinto = 0.41
  pedacos.push(
    noPeito(cintaNoTronco(0.395, 0.425, 0.024, { nu: 44 }), 'palha'),
    noPeito(caixa(0.03, 0.026, 0.006, 0.003, v3(0, yDoCinto, raioDoTronco(yDoCinto) + 0.028)), 'coroa'),
    noPeito(engrenagem(0.008, 8, 0.003, { furo: 0.3 }).translate(0, yDoCinto, raioDoTronco(yDoCinto) + 0.032), 'armadura'),
  )
  for (const s of [1, -1]) {
    const a = s * 1.3
    const r = raioDoTronco(0.405) + 0.036
    const giro: [number, number, number] = [0, a, 0]
    pedacos.push(
      noPeito(caixa(0.034, 0.036, 0.022, 0.005, v3(Math.sin(a) * r, 0.4, Math.cos(a) * r), giro), 'palha'),
      noPeito(caixa(0.036, 0.014, 0.024, 0.004, v3(Math.sin(a) * r, 0.417, Math.cos(a) * r), giro), 'palha'),
      noPeito(conta(0.0035, v3(Math.sin(a) * (r + 0.012), 0.409, Math.cos(a) * (r + 0.012))), 'coroa'),
    )
  }

  // as abas de couro penduradas do cinto, rebitadas (no cavalo, mais curtas: a sela)
  const cavalo = tipo === 'n'
  const r0 = raioDoTronco(0.4) + 0.028
  for (const a0 of [-0.58, 0.58, -1.75, 1.75]) {
    const ponto = pontoDoPainel(a0, 0.4, 0.4, cavalo ? 0.34 : 0.3, r0, 0.22)
    const osso: Osso = ossoDoPainel(a0)
    pedacos.push({ geo: placa(8, 5, ponto, 0.004), papel: 'palha', osso }, { geo: fio(aoLongoDeU(ponto, 0, 8, 0.0012), 0.0026), papel: 'coroa', osso })
    for (const u of [0.2, 0.5, 0.8]) pedacos.push({ geo: rebite(ponto(u, 0.82, 0.002), 0.0026), papel: 'coroa', osso })
  }

  // a caldeira nas costas: os dois tanques com as cintas, o tubo entre eles, o volante e o manômetro
  const zDoTanque = -(raioDoTronco(0.535) + COLETE.folga + 0.004 + 0.026)
  for (const s of [1, -1]) {
    const x = s * 0.034
    pedacos.push(noPeito(noLugar(new THREE.CapsuleGeometry(0.026, 0.09, 6, 16), v3(x, 0.535, zDoTanque)), 'coroa', true))
    for (const y of [0.5, 0.57]) pedacos.push(noPeito(noLugar(new THREE.TorusGeometry(0.0268, 0.0032, 6, 20), v3(x, y, zDoTanque), [Math.PI / 2, 0, 0]), 'armadura', true))
  }
  pedacos.push(noPeito(bastao(0.0042, v3(-0.034, 0.598, zDoTanque), v3(0.034, 0.598, zDoTanque), 8), 'armadura', true))
  pedacos.push(noPeito(bastao(0.003, v3(0.034, 0.6, zDoTanque), v3(0.034, 0.618, zDoTanque), 6), 'lamina', true))
  for (const geo of volante(0.009, 0.0018)) pedacos.push(noPeito(orientado(geo, v3(0.034, 0.618, zDoTanque), v3(1, 0, 0), v3(0, 1, 0)), 'coroa', true))
  for (const [geo, papel] of mostrador(0.0105, v3(-0.034, 0.535, zDoTanque - 0.0255), v3(0, 0, -1), v3(-1, 0, 0), -0.6)) pedacos.push(noPeito(geo, papel, true))
  // a fornalha, embaixo, com a janela acesa e a grade
  const zDaFornalha = -(raioDoTronco(0.444) + COLETE.folga + 0.016)
  pedacos.push(
    noPeito(caixa(0.06, 0.036, 0.028, 0.005, v3(0, 0.444, zDaFornalha)), 'armadura', true),
    noPeito(caixa(0.034, 0.016, 0.004, 0.0015, v3(0, 0.446, zDaFornalha - 0.0135)), 'brilho', true),
  )
  for (const x of [-0.011, 0, 0.011]) pedacos.push(noPeito(bastao(0.0016, v3(x, 0.437, zDaFornalha - 0.0158), v3(x, 0.455, zDaFornalha - 0.0158), 5), 'coroa', true))
  for (const x of [-0.024, 0.024]) pedacos.push(noPeito(rebite(v3(x, 0.457, zDaFornalha - 0.014), 0.0024), 'coroa', true))
  // a chaminé, entre os tanques, com o anel, a boca larga e a brasa lá dentro
  const zDaChamine = zDoTanque + 0.008
  pedacos.push(
    noPeito(noLugar(new THREE.CylinderGeometry(0.0105, 0.0105, 0.2, 12), v3(0, 0.562, zDaChamine)), 'armadura', true),
    noPeito(noLugar(new THREE.TorusGeometry(0.011, 0.0026, 6, 14), v3(0, 0.62, zDaChamine), [Math.PI / 2, 0, 0]), 'coroa', true),
    noPeito(noLugar(new THREE.CylinderGeometry(0.0145, 0.0098, 0.018, 14), v3(0, 0.668, zDaChamine)), 'coroa', true),
    noPeito(noLugar(new THREE.CylinderGeometry(0.0112, 0.0112, 0.002, 14), v3(0, 0.675, zDaChamine)), 'brilho', true),
  )
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** A calça de pano com o friso de latão do lado de fora; a bolsa de couro na coxa, com a correia, a fivela e a chave
 * inglesa; e a joelheira de metal com a borda e a engrenagem. */
export function calcaSteampunk(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const perna = `${lado}Leg`
    const naCoxaDe = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: coxa, lado: s })
    const naPerna = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: perna, lado: s })
    const fora = 0.5 + s * 0.25
    const pedacos: PedacoDaArmadura[] = [
      naCoxaDe(naCoxa(s, 0.198, 0.355, () => 0.008), 'detalhe'),
      naPerna(cano(s, 0.14, 0.212, () => 0.058), 'detalhe'),
      naCoxaDe(fio(Array.from({ length: 8 }, (_, i) => emVoltaDaCoxa(s, lerp(0.2, 0.35, i / 7), 0.0095, fora)), 0.0024), 'coroa'),
      naPerna(fio(Array.from({ length: 5 }, (_, i) => emVoltaDaCanela(s, lerp(0.142, 0.21, i / 4), 0.0592, fora)), 0.0024), 'coroa'),
      // a correia da bolsa em volta da coxa
      naCoxaDe(naCoxa(s, 0.268, 0.282, () => 0.0115, { nu: 28, nv: 1, espessura: 0.003 }), 'palha'),
    ]
    // a bolsa, do lado de fora, com a tampa e o fecho
    const v = (0.262 - 0.198) / (0.355 - 0.198)
    const xDaBolsa = meioDaCoxa(s, 0.262) + s * (lerp(0.053, 0.045, v) + 0.0125 + 0.008)
    pedacos.push(
      naCoxaDe(caixa(0.016, 0.044, 0.04, 0.005, v3(xDaBolsa, 0.262, 0.006)), 'palha'),
      naCoxaDe(caixa(0.018, 0.016, 0.042, 0.004, v3(xDaBolsa + s * 0.001, 0.281, 0.006)), 'palha'),
      naCoxaDe(conta(0.0034, v3(xDaBolsa + s * 0.009, 0.276, 0.006)), 'coroa'),
      naCoxaDe(orientado(fivela(0.0068, 0.0018), emVoltaDaCoxa(s, 0.275, 0.0145, 0.5 + s * 0.1), v3(s, 0, 0.3), v3(s * 0.6, 0, 1)), 'coroa'),
    )
    // a chave inglesa enfiada na correia, na frente da bolsa
    const cabo0 = v3(xDaBolsa - s * 0.002, 0.244, 0.034)
    const cabo1 = v3(xDaBolsa - s * 0.004, 0.29, 0.03)
    pedacos.push(
      naCoxaDe(bastao(0.0024, cabo0, cabo1, 6), 'coroa'),
      naCoxaDe(noLugar(new THREE.TorusGeometry(0.0052, 0.0018, 5, 10, 4.4), cabo1.clone().add(v3(0, 0.005, 0)), [0, Math.PI / 2, -0.6]), 'coroa'),
      naCoxaDe(noLugar(new THREE.TorusGeometry(0.0042, 0.0016, 5, 10), cabo0.clone().add(v3(0, -0.004, 0)), [0, Math.PI / 2, 0]), 'coroa'),
    )
    // a joelheira: a concha na frente do joelho, a borda e a engrenagem no meio
    const meia = 1.05
    const joelheira = (u: number, vv: number, mais = 0) => {
      const a = (u - 0.5) * 2 * meia
      const y = lerp(0.168, 0.228, vv)
      const bojo = 0.011 * Math.sin(Math.PI * vv) * Math.cos(a * 0.9)
      return emVoltaDaCanela(s, y, 0.061 + bojo + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(naPerna(placa(12, 6, joelheira, 0.005), 'armadura'))
    pedacos.push(naPerna(fio([...aoLongoDeU(joelheira, 0, 12, 0.001), ...aoLongoDeV(joelheira, 1, 6, 0.001).slice(1), ...aoLongoDeU(joelheira, 1, 12, 0.001, 1, 0).slice(1), ...aoLongoDeV(joelheira, 0, 6, 0.001, 1, 0).slice(1)], 0.0026, true), 'coroa'))
    const centro = naSuperficie((u, vv) => joelheira(u, vv), 0.5, 0.5)
    pedacos.push(
      naPerna(orientado(engrenagem(0.013, 10, 0.0035, { furo: 0.3 }), centro.p.clone().addScaledVector(centro.n, 0.0015), v3(1, 0, 0), centro.n), 'coroa'),
      naPerna(rebite(centro.p.clone().addScaledVector(centro.n, 0.004), 0.0034), 'lamina'),
    )
    for (const u of [0.1, 0.9]) pedacos.push(naPerna(rebite(joelheira(u, 0.5, 0.001), 0.0026), 'coroa'))
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** As botas de couro: o pé com a sola grossa escura e a biqueira de metal rebitada, o cano com o aro de latão em cima, a
 * caneleira de metal com a borda e os rebites, as duas tiras com as fivelas, a engrenagem do tornozelo e o pistão
 * atrás da panturrilha. */
export function botasSteampunk(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const fora = 0.5 + s * 0.25
    const pedacos = [
      daqui(caixa(0.102, 0.052, 0.142, 0.016, v3(s * 0.1, 0.029, 0.023)), 'palha'),
      daqui(caixa(0.108, 0.016, 0.148, 0.005, v3(s * 0.1, 0.001, 0.023)), 'vidro'),
      daqui(caixa(0.108, 0.034, 0.042, 0.012, v3(s * 0.1, 0.03, 0.079)), 'armadura'),
      daqui(cano(s, 0.04, 0.17, (y) => lerp(0.056, 0.06, (y - 0.04) / 0.13)), 'palha'),
      daqui(fio(Array.from({ length: 20 }, (_, i) => emVoltaDaCanela(s, 0.17, 0.0615, i / 20)), 0.0034, true), 'coroa'),
    ]
    for (const x of [-0.025, 0, 0.025]) pedacos.push(daqui(rebite(v3(s * 0.1 + x, 0.047, 0.086), 0.0026), 'coroa'))
    // a caneleira na frente do cano
    const meia = 0.95
    const caneleira = (u: number, v: number, mais = 0) => {
      const a = (u - 0.5) * 2 * meia
      const y = lerp(0.066, 0.162, v)
      return emVoltaDaCanela(s, y, 0.063 + 0.004 * Math.cos(a * 1.6) + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(daqui(placa(10, 6, caneleira, 0.004), 'armadura'))
    pedacos.push(daqui(fio([...aoLongoDeU(caneleira, 0, 10, 0.001), ...aoLongoDeV(caneleira, 1, 6, 0.001).slice(1), ...aoLongoDeU(caneleira, 1, 10, 0.001, 1, 0).slice(1), ...aoLongoDeV(caneleira, 0, 6, 0.001, 1, 0).slice(1)], 0.0024, true), 'coroa'))
    for (const u of [0.08, 0.92]) for (const v of [0.2, 0.8]) pedacos.push(daqui(rebite(caneleira(u, v, 0.001), 0.0024), 'coroa'))
    // as tiras com as fivelas, por cima da caneleira
    for (const y of [0.085, 0.135]) {
      pedacos.push(daqui(cano(s, y, y + 0.011, () => 0.0695, { espessura: 0.003, nu: 24, nv: 1 }), 'detalhe'))
      pedacos.push(daqui(orientado(fivela(0.0072, 0.0018), emVoltaDaCanela(s, y + 0.0055, 0.0715, fora), v3(0, 0, 1), v3(s, 0, 0)), 'coroa'))
    }
    // a engrenagem do tornozelo, do lado de fora
    const tornozelo = emVoltaDaCanela(s, 0.052, 0.058, fora)
    pedacos.push(daqui(orientado(engrenagem(0.013, 10, 0.003, { furo: 0.3, alivios: 3 }), tornozelo, v3(0, 0, 1), v3(s, 0, 0)), 'coroa'), daqui(rebite(tornozelo.clone().add(v3(s * 0.003, 0, 0)), 0.003), 'lamina'))
    // o pistão atrás da panturrilha
    const a = emVoltaDaCanela(s, 0.062, 0.071, 0)
    const b = emVoltaDaCanela(s, 0.112, 0.071, 0)
    const c = emVoltaDaCanela(s, 0.158, 0.069, 0)
    pedacos.push(daqui(bastao(0.0072, a, b, 10), 'coroa'), daqui(bastao(0.0028, b, c, 6), 'lamina'), daqui(conta(0.0048, a), 'armadura'), daqui(conta(0.0045, c), 'armadura'))
    return pedacos
  })
}
