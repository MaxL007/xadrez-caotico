import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {
  chifre,
  deFrentePara,
  fio,
  LADOS,
  lerp,
  naSuperficie,
  noLugar,
  placa,
  raioDoTronco,
  TRONCO,
  tubo,
  v3,
  VOLTA,
  type Osso,
  type Papel,
  type PedacoDaArmadura,
} from './armaduraDoTirano'

// A armadura do Médico da Peste (pedido do usuário, 19/12, com o vídeo de uma roupa de outro jogo; o nome é o do
// usuário, um termo comum). Do vídeo, só a forma: o capuz pontudo com a ponta caída pra trás, a máscara com o bico e os
// óculos redondos, o cachecol no pescoço; uma ombreira quadrada acolchoada num ombro e a capinha de pano no outro; o
// colete trespassado com os botões, a bandoleira com os frascos, o cinto com as poções, o cantil redondo nas costas e os
// panos pendurados na frente e atrás; a calça com as tiras na coxa; as botas altas com o cano dobrado. As cores são os
// papéis da peça: o metal (a máscara, o bico, a ombreira, o colete, a calça e o cano dobrado) na armadura; o pano e o
// couro (o capuz, a capinha, os cintos, os panos e as botas) no detalhe; as fivelas, os botões e os frisos no dourado; as
// lentes, os frascos e as poções no brilho; o cachecol e as bolsas na palha; a sola, as tiras das botas e a mangueira no
// vidro. Não tem mãos (o usuário pediu cinco partes). Cada parte se compra e se veste sozinha.

const PESCOCO: Osso = { baixo: 'Spine2', alto: 'Head', y0: 0.6, y1: 0.69 }
const h = 1e-4

/** Uma forma pronta levada a um lugar com os eixos dados: o X dela no rumo `x`, o Z na `normal` (pra fora) e o Y no
 * que sobra. Pra o que deita numa superfície seguindo uma tira. */
function orientado(geo: THREE.BufferGeometry, centro: THREE.Vector3, x: THREE.Vector3, normal: THREE.Vector3): THREE.BufferGeometry {
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv')
  const z = normal.clone().normalize()
  const xx = x.clone().addScaledVector(z, -x.dot(z)).normalize()
  const y = new THREE.Vector3().crossVectors(z, xx)
  geo.applyMatrix4(new THREE.Matrix4().makeBasis(xx, y, z).setPosition(centro))
  return geo
}

/** A fivela: um quadrado dourado (o toro de quatro lados), deitado no plano XY. */
const fivela = (tamanho: number, grossura: number) => new THREE.TorusGeometry(tamanho, grossura, 4, 4).rotateZ(Math.PI / 4)

// --- o capuz, a máscara e o cachecol ------------------------------------------------------------------
const CAPUZ = { centro: 0.705, raio: 0.093, testa: 0.768, nuca: 0.628, espessura: 0.005 }

/** O capuz e a máscara. Recebe a boca do chapéu da peça ([y, raio]): o capuz passa por ela e abre ali, e o que diz qual
 * peça é sai por ela e faz a ponta do capuz; sem ela (o expositor), fecha em cima, com a ponta virada pra trás. */
export function capuzDoMedico(boca?: [number, number]): PedacoDaArmadura[] {
  const { centro, raio } = CAPUZ
  const abertura = boca ? boca[1] - 0.003 : 0.003
  const altura = boca ? (boca[0] - centro) / Math.sqrt(1 - (boca[1] / raio) ** 2) : 0.105
  const yDoAlto = centro + altura * Math.sqrt(1 - (abertura / raio) ** 2)
  // embaixo do meio o pano abre um pouco, em volta do pescoço
  const raioEm = (y: number) => (y >= centro ? raio * Math.sqrt(Math.max(0, 1 - ((y - centro) / altura) ** 2)) : raio + (centro - y) * 0.2)
  // a borda do rosto: na testa em cima e descendo pelos lados até a nuca; na torre, de boca larga e baixa, a testa desce
  const testa = Math.min(CAPUZ.testa, yDoAlto - 0.012)
  const baixo = (a: number) => lerp(testa, CAPUZ.nuca, THREE.MathUtils.smoothstep(Math.abs(a), 0.55, 1.5))
  const ponto = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(baixo(a), yDoAlto, v)
    const r = raioEm(y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const pedacos: PedacoDaArmadura[] = []
  const naCabeca = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
  pedacos.push(naCabeca(placa(48, 14, ponto, CAPUZ.espessura, true), 'detalhe'))
  // a beira do rosto, dobrada pra fora
  pedacos.push(naCabeca(fio(Array.from({ length: 64 }, (_, i) => ponto(i / 64, 0, 0.002)), 0.0055, true), 'detalhe'))
  // a ponta, no capuz fechado: sobe do alto e vira pra trás
  if (!boca) {
    const ponta = [
      [0, yDoAlto - 0.022, -0.004],
      [0, yDoAlto + 0.016, -0.02],
      [0, yDoAlto + 0.045, -0.048],
      [0, yDoAlto + 0.058, -0.085],
    ].map(([x, y, z]) => v3(x, y, z))
    pedacos.push(naCabeca(chifre(ponta, 0.042, 12), 'detalhe'))
  }

  // a máscara: uma placa curva na frente do rosto, larga nos olhos e estreita no queixo
  const raioDaMascara = (y: number) => 0.08 * Math.sqrt(1 - ((y - 0.7) / 0.1) ** 2)
  // o alto da máscara fica por baixo do capuz (na torre, a testa desce)
  const altoDaMascara = Math.min(0.762, testa - 0.002)
  const pontoDaMascara = (u: number, v: number) => {
    const y = lerp(0.646, altoDaMascara, v)
    const a = (u - 0.5) * lerp(1.25, 1.75, Math.sqrt(v))
    const r = raioDaMascara(y)
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(12, 10, pontoDaMascara, 0.004), 'armadura'))
  // o friso dourado em volta da máscara
  const contorno = [
    ...Array.from({ length: 12 }, (_, i) => pontoDaMascara(i / 12, 0)),
    ...Array.from({ length: 10 }, (_, i) => pontoDaMascara(1, i / 10)),
    ...Array.from({ length: 12 }, (_, i) => pontoDaMascara(1 - i / 12, 1)),
    ...Array.from({ length: 10 }, (_, i) => pontoDaMascara(0, 1 - i / 10)),
  ].map((p) => {
    const k = 1 + 0.0015 / Math.hypot(p.x, p.z)
    return v3(p.x * k, p.y, p.z * k)
  })
  pedacos.push(naCabeca(fio(contorno, 0.0022, true), 'coroa'))
  // os óculos redondos: o copo dourado, a lente que brilha e o aro
  const vDosOlhos = (0.716 - 0.646) / (altoDaMascara - 0.646)
  const largura = lerp(1.25, 1.75, Math.sqrt(vDosOlhos))
  for (const [s] of LADOS) {
    const { p, n } = naSuperficie(pontoDaMascara, 0.5 + (s * 0.36) / largura, vDosOlhos)
    const giro = deFrentePara(n)
    const aqui = (geo: THREE.BufferGeometry, fora: number) => {
      if (geo.getAttribute('uv')) geo.deleteAttribute('uv')
      geo.applyMatrix4(new THREE.Matrix4().compose(p.clone().addScaledVector(n, fora), giro, v3(1, 1, 1)))
      return geo
    }
    pedacos.push(
      naCabeca(aqui(new THREE.CylinderGeometry(0.0185, 0.02, 0.012, 16).rotateX(Math.PI / 2), 0.004), 'coroa'),
      naCabeca(aqui(new THREE.CylinderGeometry(0.0145, 0.0145, 0.004, 16).rotateX(Math.PI / 2), 0.0085), 'brilho'),
      naCabeca(aqui(new THREE.TorusGeometry(0.0165, 0.003, 6, 18), 0.0105), 'coroa'),
    )
  }
  // o bico, comprido e curvando pra baixo, com o anel dourado na base e as duas narinas
  const bico = [
    [0, 0.684, 0.07],
    [0, 0.678, 0.095],
    [0, 0.666, 0.118],
    [0, 0.647, 0.135],
    [0, 0.624, 0.143],
    [0, 0.608, 0.141],
  ].map(([x, y, z]) => v3(x, y, z))
  pedacos.push(naCabeca(chifre(bico, 0.021, 12), 'armadura'))
  const rumoNaBase = bico[2].clone().sub(bico[0]).normalize()
  pedacos.push(naCabeca(noLugar(new THREE.TorusGeometry(0.0185, 0.0032, 6, 18), v3(0, 0.68, 0.087), [Math.atan2(-rumoNaBase.y, rumoNaBase.z), 0, 0]), 'coroa'))
  for (const [s] of LADOS) pedacos.push(naCabeca(noLugar(new THREE.SphereGeometry(0.0042, 6, 5), v3(s * 0.0125, 0.674, 0.101)), 'vidro'))

  // o cachecol enrolado no pescoço, com as dobras (segue o pescoço: em cima a cabeça, embaixo o peito)
  const cachecol = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(0.603, 0.648, v)
    const r = lerp(0.104, 0.084, v) + 0.003 * Math.sin(a * 6 + v * 3)
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push({ geo: placa(36, 3, cachecol, 0.006, true), papel: 'palha', osso: PESCOCO })
  return pedacos
}

// --- os ombros -----------------------------------------------------------------------------------------
/** A ombreira acolchoada do ombro direito (u de dentro pra fora; v da frente, por cima do ombro, até as costas): uma
 * caixa de cantos redondos por cima do ombro, descendo um pouco pra fora, que o braço caído deixa por baixo. */
function pontoDaAlmofada(u: number, v: number, mais = 0): THREE.Vector3 {
  const s = -1
  const x = lerp(0.06, 0.2, u)
  const centro = lerp(0.595, 0.555, u)
  const alto = lerp(0.05, 0.036, u) + mais
  const fundo = lerp(0.09, 0.07, u) + mais
  const f = lerp(-0.6, Math.PI + 0.6, 1 - v)
  const quadrado = (t: number) => Math.sign(t) * Math.abs(t) ** 0.6
  return v3(s * x, centro + alto * quadrado(Math.sin(f)), fundo * quadrado(Math.cos(f)))
}

/** A capinha de pano do ombro esquerdo (u das costas pela lateral até a frente; v do pescoço até a barra): cai do pescoço
 * por cima do ombro, mais comprida atrás, com uma ponta. */
function pontoDaCapinha(u: number, v: number, mais = 0): THREE.Vector3 {
  const t = lerp(2.6, 0.35, u)
  const lateral = Math.max(0, Math.sin(t)) ** 1.5
  const r = lerp(0.085, 0.125 + 0.065 * lateral, v) + mais
  const bainha =
    (t < Math.PI / 2 ? lerp(0.552, 0.53, THREE.MathUtils.smoothstep(t, 0.35, Math.PI / 2)) : lerp(0.53, 0.47, THREE.MathUtils.smoothstep(t, Math.PI / 2, 2.6))) -
    0.03 * Math.exp(-(((t - 2.3) / 0.22) ** 2))
  const y = 0.633 - (0.633 - bainha) * v ** 2.3
  return v3(Math.sin(t) * r, y, Math.cos(t) * r)
}

/** Os ombros: diferentes de cada lado, como no vídeo. Presos no osso do ombro, como os do Tirano. */
export function ombrosDoMedico(): PedacoDaArmadura[] {
  const direito = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'RightShoulder', lado: -1 })
  const esquerdo = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'LeftShoulder', lado: 1 })
  const pedacos: PedacoDaArmadura[] = [direito(placa(10, 18, pontoDaAlmofada, 0.008), 'armadura')]
  // a barra de pano na beira de fora e nas de baixo, na frente e atrás
  pedacos.push(direito(placa(3, 18, (u, v) => pontoDaAlmofada(lerp(0.86, 1, u), v, 0.003), 0.004), 'detalhe'))
  for (const [de, ate] of [
    [0, 0.09],
    [0.91, 1],
  ]) {
    pedacos.push(direito(placa(10, 2, (u, v) => pontoDaAlmofada(u, lerp(de, ate, v), 0.003), 0.004), 'detalhe'))
  }
  // a costura dourada por dentro da barra
  pedacos.push(direito(fio(Array.from({ length: 19 }, (_, i) => pontoDaAlmofada(0.8, 0.12 + (0.76 * i) / 18, 0.0012)), 0.0017), 'coroa'))
  // a capinha, com o broche dourado na frente
  pedacos.push(esquerdo(placa(24, 10, pontoDaCapinha, 0.004), 'detalhe'))
  const broche = naSuperficie(pontoDaCapinha, 0.95, 0.18)
  pedacos.push(
    esquerdo(orientado(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 14).rotateX(Math.PI / 2), broche.p.clone().addScaledVector(broche.n, 0.002), v3(1, 0, 0), broche.n), 'coroa'),
    esquerdo(orientado(new THREE.SphereGeometry(0.0045, 8, 6), broche.p.clone().addScaledVector(broche.n, 0.004), v3(1, 0, 0), broche.n), 'brilho'),
  )
  return pedacos
}

// --- o colete, os cintos e o que vai pendurado ---------------------------------------------------------
const COLETE = { folga: 0.012, alto: 0.607, baixo: 0.43, espessura: 0.005 }
/** O colete (u dá a volta, com a frente em u = 0,5; v sobe da barra até a gola): o tronco com folga, o peito um pouco
 * estufado. */
function pontoDoColete(u: number, v: number, mais = 0): THREE.Vector3 {
  const a = (u - 0.5) * VOLTA
  const y = lerp(COLETE.baixo, COLETE.alto, v)
  const frente = Math.max(0, Math.cos(a))
  const r = raioDoTronco(y) + COLETE.folga + 0.006 * frente ** 2 * Math.exp(-(((y - 0.53) / 0.05) ** 2)) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}
const noColete = (y: number, x: number) => {
  const r = raioDoTronco(y) + COLETE.folga
  return naSuperficie(pontoDoColete, 0.5 + Math.asin(x / r) / VOLTA, (y - COLETE.baixo) / (COLETE.alto - COLETE.baixo))
}

/** A bandoleira: atravessada do ombro esquerdo ao quadril direito, na frente e nas costas (o ângulo a dá a volta, com a
 * frente em 0). */
const yDaBandoleira = (a: number) => 0.515 + 0.098 * Math.sin(a)
function pontoDaBandoleira(u: number, v: number, mais = 0): THREE.Vector3 {
  const a = (u - 0.5) * VOLTA
  const y = yDaBandoleira(a) + (v - 0.5) * 0.028
  const r = raioDoTronco(y) + 0.02 + 0.007 * Math.max(0, -Math.sin(a)) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

const CINTO = { baixo: 0.402, alto: 0.446, folga: 0.018 }
const raioDoCinto = (y: number) => raioDoTronco(y) + CINTO.folga

export function coleteDoMedico(tipo?: string): PedacoDaArmadura[] {
  const pedacos: PedacoDaArmadura[] = []
  const noTronco = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const noQuadril = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Hips' })
  pedacos.push(noTronco(placa(48, 10, pontoDoColete, COLETE.espessura, true), 'armadura'))
  // a gola em pé, com o friso dourado
  const gola = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    const r = lerp(0.112, 0.102, v)
    return v3(Math.sin(a) * r, lerp(0.6, 0.627, v), Math.cos(a) * r)
  }
  pedacos.push(noTronco(placa(32, 2, gola, 0.004, true), 'armadura'))
  pedacos.push(noTronco(fio(Array.from({ length: 32 }, (_, i) => gola(i / 32, 1).multiplyScalar(1.01).setY(0.627)), 0.003, true), 'coroa'))
  // o trespasse: a beira da aba que cruza na frente, e as duas fileiras de botões dourados
  pedacos.push(noTronco(fio(Array.from({ length: 9 }, (_, i) => noColete(lerp(0.44, 0.6, i / 8), 0.044).p.multiplyScalar(1.012).setY(lerp(0.44, 0.6, i / 8))), 0.0018), 'detalhe'))
  for (const x of [-0.026, 0.026]) {
    for (const y of [0.475, 0.505, 0.535, 0.565, 0.592]) {
      const { p, n } = noColete(y, x)
      pedacos.push(noTronco(orientado(new THREE.SphereGeometry(0.0048, 8, 6).scale(1, 1, 0.6), p.addScaledVector(n, 0.002), v3(1, 0, 0), n), 'coroa'))
    }
  }

  // a bandoleira, com a fivela na frente e os frascos que brilham, três no peito e três nas costas
  pedacos.push(noTronco(placa(64, 2, pontoDaBandoleira, 0.004, true), 'detalhe'))
  const naBandoleira = (a: number) => {
    const u = 0.5 + a / VOLTA
    const { p, n } = naSuperficie(pontoDaBandoleira, u, 0.5)
    const rumo = pontoDaBandoleira(u + h, 0.5).sub(pontoDaBandoleira(u - h, 0.5)).normalize()
    return { p, n, rumo }
  }
  {
    const { p, n, rumo } = naBandoleira(-0.38)
    pedacos.push(noTronco(orientado(fivela(0.013, 0.0028).scale(0.85, 1.25, 1), p.clone().addScaledVector(n, 0.004), rumo, n), 'coroa'))
  }
  for (const a of [0.35, 0.55, 0.75, Math.PI - 0.15, Math.PI - 0.3, Math.PI - 0.45]) {
    const { p, n, rumo } = naBandoleira(a)
    // os das costas saem com a capa, que passaria por eles
    const nasCostas = Math.cos(a) < 0
    const centro = p.clone().addScaledVector(n, 0.0095)
    // o frasco atravessado na tira, com a tampa dourada em cima e a presilha de pano no meio
    const frasco = new THREE.CylinderGeometry(0.0072, 0.0072, 0.032, 10)
    const tampa = new THREE.CylinderGeometry(0.0078, 0.0078, 0.007, 10).translate(0, 0.0185, 0)
    const presilha = new THREE.TorusGeometry(0.0079, 0.0022, 5, 12).rotateX(Math.PI / 2)
    const pecasDoFrasco = [noTronco(orientado(frasco, centro, rumo, n), 'brilho'), noTronco(orientado(tampa, centro, rumo, n), 'coroa'), noTronco(orientado(presilha, centro, rumo, n), 'detalhe')]
    pedacos.push(...pecasDoFrasco.map((pedaco) => ({ ...pedaco, soSemCapa: nasCostas })))
  }

  // o cinto largo, com a fivela quadrada
  const cinto = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(CINTO.baixo, CINTO.alto, v)
    const r = raioDoCinto(y)
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(noTronco(placa(40, 2, cinto, 0.005, true), 'detalhe'))
  const yDaFivela = 0.424
  pedacos.push(
    noTronco(noLugar(fivela(0.0145, 0.0034).scale(1.2, 1, 1), v3(0, yDaFivela, raioDoCinto(yDaFivela) + 0.006)), 'coroa'),
    noTronco(noLugar(new THREE.BoxGeometry(0.024, 0.0035, 0.003), v3(0, yDaFivela, raioDoCinto(yDaFivela) + 0.006)), 'coroa'),
  )
  // as duas bolsas no cinto, do lado direito da frente, com o botão dourado na tampa
  for (const a of [-0.62, -1.02]) {
    const r = raioDoCinto(0.42) + 0.012
    const centro = v3(Math.sin(a) * r, 0.418, Math.cos(a) * r)
    pedacos.push(
      noTronco(noLugar(new RoundedBoxGeometry(0.026, 0.032, 0.016, 2, 0.004), centro, [0, a, 0]), 'palha'),
      noTronco(noLugar(new THREE.SphereGeometry(0.0035, 6, 5), centro.clone().add(v3(Math.sin(a) * 0.009, 0.008, Math.cos(a) * 0.009))), 'coroa'),
    )
  }
  // as duas poções que brilham, presas no cinto do lado esquerdo
  for (const a of [0.78, 1.1]) {
    const r = raioDoCinto(0.41) + 0.014
    const em = (y: number, mais = 0) => v3(Math.sin(a) * (r + mais), y, Math.cos(a) * (r + mais))
    pedacos.push(
      noTronco(noLugar(new THREE.SphereGeometry(0.012, 10, 8), em(0.398), [0, 0, 0], [1, 1.2, 1]), 'brilho'),
      noTronco(noLugar(new THREE.CylinderGeometry(0.0048, 0.0058, 0.013, 8), em(0.419)), 'coroa'),
      noTronco(noLugar(new THREE.CylinderGeometry(0.0044, 0.004, 0.007, 8), em(0.429)), 'palha'),
      noTronco(noLugar(new THREE.TorusGeometry(0.0062, 0.0021, 5, 10).rotateX(Math.PI / 2), em(0.42)), 'detalhe'),
    )
  }
  // o cantil redondo nas costas, com as cintas douradas, a tampa e a mangueira que desce pro quadril esquerdo; sai com a
  // capa, que passaria por ele
  const cantil = v3(0, 0.425, -(raioDoCinto(0.425) + 0.028))
  const doCantil: PedacoDaArmadura[] = []
  doCantil.push(
    noTronco(noLugar(new THREE.SphereGeometry(0.028, 14, 10), cantil, [0, 0, 0], [1.1, 0.85, 0.8]), 'brilho'),
    noTronco(noLugar(new THREE.TorusGeometry(0.0285, 0.0028, 6, 22).rotateX(Math.PI / 2), cantil, [0, 0, 0], [1.1, 1, 0.8]), 'coroa'),
    noTronco(noLugar(new THREE.TorusGeometry(0.0285, 0.0026, 6, 22).rotateY(Math.PI / 2), cantil, [0, 0, 0], [1, 0.86, 0.81]), 'coroa'),
    noTronco(noLugar(new THREE.CylinderGeometry(0.008, 0.0095, 0.01, 10), cantil.clone().add(v3(0, 0.026, 0))), 'coroa'),
  )
  const mangueira = [
    [0.026, 0.42, -0.126],
    [0.055, 0.405, -0.118],
    [0.085, 0.38, -0.095],
    [0.1, 0.345, -0.06],
    [0.104, 0.31, -0.03],
  ].map(([x, y, z]) => v3(x, y, z))
  doCantil.push(noQuadril(tubo(mangueira, () => 0.0045, { lados: 6, passos: 16 }), 'vidro'))
  doCantil.push(noQuadril(noLugar(new THREE.CylinderGeometry(0.0062, 0.0055, 0.012, 8), v3(0.104, 0.307, -0.03)), 'coroa'))
  pedacos.push(...doCantil.map((pedaco) => ({ ...pedaco, soSemCapa: true })))

  // os panos pendurados do cinto, na frente e atrás, com a marca dourada; no cavalo saem (bateriam na sela)
  if (tipo !== 'n') {
    for (const lado of [1, -1] as const) {
      const comprido = lado > 0 ? 0.262 : 0.25
      const pano = (u: number, v: number) => {
        const yBaixo = comprido - 0.018 * Math.max(0, 1 - Math.abs(2 * u - 1) * 1.2)
        const y = lerp(yBaixo, 0.418, v)
        const desce = (0.418 - y) / (0.418 - comprido)
        const x = (u - 0.5) * lerp(0.062, 0.078, desce)
        const z = lado * (0.101 - 0.024 * desce + 0.004 * Math.sin(u * Math.PI))
        return v3(lado * x, y, z)
      }
      pedacos.push(noQuadril(placa(4, 8, pano, 0.0035), 'detalhe'))
      const marca = [
        [0.32, 0.5],
        [0.32, 0.32],
        [0.4, 0.23],
        [0.6, 0.23],
        [0.68, 0.32],
        [0.68, 0.5],
      ].map(([u, v]) => pano(u, v).add(v3(0, 0, lado * 0.0016)))
      pedacos.push(noQuadril(fio(marca, 0.0021), 'coroa'))
    }
  }
  // o laço de pano no quadril direito, com as duas pontas descendo pela coxa
  const laco = -1.15
  const rLaco = raioDoCinto(0.418) + 0.01
  pedacos.push(noTronco(noLugar(new THREE.SphereGeometry(1, 10, 8), v3(Math.sin(laco) * rLaco, 0.418, Math.cos(laco) * rLaco), [0, laco, 0], [0.013, 0.011, 0.008]), 'detalhe'))
  const coxa: Osso = { baixo: 'RightUpLeg', alto: 'Hips', y0: 0.28, y1: 0.4 }
  for (const [z0, ponta, x0] of [
    [0.022, tipo === 'n' ? 0.3 : 0.285, 0.1],
    [-0.006, tipo === 'n' ? 0.32 : 0.305, 0.097],
  ]) {
    const ponto = (u: number, v: number) => {
      const y = lerp(ponta, 0.41, v)
      const desce = 1 - v
      return v3(-(x0 + 0.012 * desce), y, z0 + lerp(0, 0.03, u) - 0.012 * desce)
    }
    pedacos.push({ geo: placa(3, 8, ponto, 0.003), papel: 'detalhe', osso: coxa })
  }
  return pedacos
}

// --- a calça -------------------------------------------------------------------------------------------
/** A calça: o pano em volta da coxa e da canela, com as dobras, e na coxa esquerda as duas tiras com as fivelas e a
 * bolsa. */
export function calcaDoMedico(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const perna = `${lado}Leg`
    const centroDaCoxa = (v: number) => s * lerp(0.066, 0.05, v)
    const pano = (u: number, v: number, mais = 0) => {
      const a = (u - 0.5) * VOLTA
      const dobra = 0.0028 * Math.sin(a * 5 + v * 3)
      return v3(centroDaCoxa(v) + Math.sin(a) * (lerp(0.053, 0.045, v) + dobra + mais), lerp(0.198, 0.355, v), Math.cos(a) * (lerp(0.057, 0.051, v) + dobra + mais))
    }
    // a canela segue a perna, do joelho até o cano da bota
    const meio = (y: number) => s * (0.07 + (0.179 - y) * 0.208)
    const canela = (u: number, v: number) => {
      const a = (u - 0.5) * VOLTA
      const y = lerp(0.128, 0.218, v)
      const r = lerp(0.051, 0.054, v) + 0.0025 * Math.sin(a * 4 - v * 4)
      return v3(meio(y) + Math.sin(a) * r, y, Math.cos(a) * r)
    }
    const pedacos: PedacoDaArmadura[] = [
      { geo: placa(24, 6, pano, 0.004, true), papel: 'armadura', osso: coxa, lado: s },
      { geo: placa(20, 4, canela, 0.004, true), papel: 'armadura', osso: perna, lado: s },
    ]
    if (s > 0) {
      const naCoxa = (y: number, mais: number) => {
        const v = (y - 0.198) / (0.355 - 0.198)
        return (u: number) => pano(u, v, mais)
      }
      for (const y of [0.252, 0.31]) {
        const tira = (u: number, v: number) => naCoxa(y + v * 0.011, 0.0035)(u)
        pedacos.push({ geo: placa(20, 1, tira, 0.003, true), papel: 'detalhe', osso: coxa, lado: s })
        const { p, n } = naSuperficie(tira, 0.62, 0.5)
        pedacos.push({ geo: orientado(fivela(0.0072, 0.0018), p.addScaledVector(n, 0.0025), v3(0, 0, -1), n), papel: 'coroa', osso: coxa, lado: s })
      }
      // a bolsa do lado de fora, entre as tiras
      const v = (0.281 - 0.198) / (0.355 - 0.198)
      const fora = centroDaCoxa(v) + s * (lerp(0.053, 0.045, v) + 0.009)
      pedacos.push(
        { geo: noLugar(new RoundedBoxGeometry(0.016, 0.042, 0.036, 2, 0.005), v3(fora, 0.281, 0.004)), papel: 'palha', osso: coxa, lado: s },
        { geo: noLugar(new THREE.SphereGeometry(0.0036, 6, 5), v3(fora + s * 0.008, 0.293, 0.004)), papel: 'coroa', osso: coxa, lado: s },
      )
    }
    return pedacos
  })
}

// --- as botas ------------------------------------------------------------------------------------------
/** As botas altas: o pé com a sola grossa e a tira no peito do pé, o cano com rugas, as duas tiras com fivela no
 * tornozelo, o cano dobrado em cima e a tacha que brilha. Seguem o osso da perna (o pé do modelo é o fim dela). */
export function botasDoMedico(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const perna = `${lado}Leg`
    const meio = (y: number) => s * (0.07 + (0.179 - y) * 0.208)
    const emVolta = (y: number, r: number, u: number) => {
      const a = (u - 0.5) * VOLTA
      return v3(meio(y) + Math.sin(a) * r, y, Math.cos(a) * r)
    }
    const raioDoCano = (y: number) => lerp(0.053, 0.058, (y - 0.035) / 0.115)
    const cano = placa(
      20,
      5,
      (u, v) => {
        const y = lerp(0.035, 0.15, v)
        return emVolta(y, raioDoCano(y) + 0.0018 * Math.sin((u - 0.5) * VOLTA * 4 + y * 60), u)
      },
      0.005,
      true,
    )
    const dobra = placa(20, 3, (u, v) => emVolta(lerp(0.132, 0.172, v), 0.0625 + 0.0045 * Math.sin(v * Math.PI), u), 0.007, true)
    const beira = fio(Array.from({ length: 20 }, (_, i) => emVolta(0.172, 0.0628, i / 20)), 0.0038, true)
    const tacha = noLugar(new THREE.SphereGeometry(0.0078, 8, 6), emVolta(0.118, raioDoCano(0.118) + 0.004, 0.5 + s * 0.2))
    const pedacos: PedacoDaArmadura[] = [
      { geo: noLugar(new RoundedBoxGeometry(0.09, 0.046, 0.132, 2, 0.013), v3(s * 0.1, 0.029, 0.022)), papel: 'detalhe', osso: perna, lado: s },
      { geo: noLugar(new RoundedBoxGeometry(0.097, 0.013, 0.139, 2, 0.005), v3(s * 0.1, 0.0065, 0.022)), papel: 'vidro', osso: perna, lado: s },
      { geo: noLugar(new RoundedBoxGeometry(0.094, 0.006, 0.016, 1, 0.002), v3(s * 0.1, 0.051, 0.045)), papel: 'vidro', osso: perna, lado: s },
      { geo: noLugar(fivela(0.0068, 0.0018), v3(s * 0.1485, 0.04, 0.045), [0, (s * Math.PI) / 2, 0]), papel: 'coroa', osso: perna, lado: s },
      { geo: cano, papel: 'detalhe', osso: perna, lado: s },
      { geo: dobra, papel: 'armadura', osso: perna, lado: s },
      { geo: beira, papel: 'armadura', osso: perna, lado: s },
      { geo: tacha, papel: 'brilho', osso: perna, lado: s },
    ]
    for (const y of [0.052, 0.08]) {
      const tira = (u: number, v: number) => emVolta(y + v * 0.011, raioDoCano(y) + 0.0045, u)
      pedacos.push({ geo: placa(20, 1, tira, 0.003, true), papel: 'vidro', osso: perna, lado: s })
      const { p, n } = naSuperficie(tira, 0.5 + s * 0.25, 0.5)
      pedacos.push({ geo: orientado(fivela(0.0068, 0.0018), p.addScaledVector(n, 0.0025), v3(0, 0, -1), n), papel: 'coroa', osso: perna, lado: s })
    }
    return pedacos
  })
}
