import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { quantosPedacos } from './detalhe'
import type { MateriaisDaPeca } from './equipamentos'

// A armadura do Tirano (pedido do usuário, 19/12, a partir da imagem de uma armadura de outro jogo; o peito e os ombros
// foram refeitos em 26/12, a pedido do usuário, pra se afastar da imagem). O desenho é nosso: a coroa do Tirano (no peito, na
// testa e no pano) é o símbolo; o peitoral com a beira em arco, a gola alta, as lâminas da cintura, os coxotes e o pano
// em ponta; as ombreiras de calota com a crista de três chifres varrendo pra trás e as lâminas no braço. As cores são os
// papéis da peça (as placas na armadura, o pano no detalhe, os chifres e as bordas no dourado, as joias no brilho e o
// fundo do escudete no vidro). O capacete, as manoplas, a calça e as botas completam o conjunto no mesmo feitio. Cada
// parte se compra e se veste sozinha.
//
// As formas daqui (o tubo, a placa, o fio…) servem também às outras armaduras feitas assim (armaduraDoMedico.ts).
//
// As medidas são as do corpo de todas as peças, no espaço do modelo (frente em +Z, braço esquerdo em +X): o tronco é um
// cone de raio 0,07 em y 0,31 a 0,1 em 0,62, a cabeça uma esfera de raio 0,07 em 0,70.

export type Papel = keyof MateriaisDaPeca
export type Osso = string | { baixo: string; alto: string; y0: number; y1: number }
/** Um pedaço já no lugar, no espaço do modelo, o osso que ele segue e, nas partes em par, o lado. */
export interface PedacoDaArmadura {
  geo: THREE.BufferGeometry
  papel: Papel
  osso: Osso
  lado?: 1 | -1
  /** Fica nas costas por fora da capa: sai quando a peça veste uma. */
  soSemCapa?: boolean
}

export const LADOS: [1 | -1, 'Left' | 'Right'][] = [
  [1, 'Left'],
  [-1, 'Right'],
]
export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
export const lerp = THREE.MathUtils.lerp
export const VOLTA = Math.PI * 2
/** O tronco dobra entre o quadril e o peito, como a couraça. */
export const TRONCO: Osso = { baixo: 'Hips', alto: 'Spine2', y0: 0.31, y1: 0.61 }
export const raioDoTronco = (y: number) => 0.07 + (y - 0.31) * (0.03 / 0.31)
/** A altura do braço aberto (o T do modelo), onde ficam as manoplas e as lâminas dos ombros. */
const Y_DA_MAO = 0.565

/** Um tubo pela curva dos pontos, com o raio em cada trecho (0 na base, 1 na ponta): o chifre, que afina até a ponta, a
 * borda dourada, a argola (`fechado`). Liso, com as tampas nas pontas. Os lados e os passos seguem o detalhe
 * (detalhe.ts). */
export function tubo(pontos: THREE.Vector3[], raio: (t: number) => number, { lados: ladosPedidos = 8, passos: passosPedidos = 20, fechado = false } = {}): THREE.BufferGeometry {
  const lados = quantosPedacos(ladosPedidos, 3)
  const passos = quantosPedacos(passosPedidos, fechado ? 6 : 2)
  const curva = new THREE.CatmullRomCurve3(pontos, fechado, 'centripetal')
  const quadros = curva.computeFrenetFrames(passos, fechado)
  const posicoes: number[] = []
  const indices: number[] = []
  const aneis = fechado ? passos : passos + 1
  for (let i = 0; i < aneis; i++) {
    const t = i / passos
    const p = curva.getPointAt(t)
    const r = raio(t)
    for (let j = 0; j < lados; j++) {
      const a = (j / lados) * VOLTA
      const n = quadros.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(quadros.binormals[i], Math.sin(a))
      posicoes.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r)
    }
  }
  for (let i = 0; i < passos; i++) {
    const i1 = fechado ? (i + 1) % aneis : i + 1
    for (let j = 0; j < lados; j++) {
      const j1 = (j + 1) % lados
      const a = i * lados + j
      const b = i * lados + j1
      const c = i1 * lados + j
      const d = i1 * lados + j1
      indices.push(a, b, c, b, d, c)
    }
  }
  if (!fechado) {
    const base = posicoes.length / 3
    const inicio = curva.getPointAt(0)
    const fim = curva.getPointAt(1)
    posicoes.push(inicio.x, inicio.y, inicio.z, fim.x, fim.y, fim.z)
    for (let j = 0; j < lados; j++) {
      const j1 = (j + 1) % lados
      indices.push(base, j1, j, base + 1, passos * lados + j, passos * lados + j1)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Um chifre: da base à ponta pelos pontos, afinando do raio da base a quase nada. */
export const chifre = (pontos: THREE.Vector3[], raio: number, lados = 8) => tubo(pontos, (t) => raio * (1 - t) ** 0.85 + 0.0008, { lados, passos: 18 })
/** A borda dourada: um fio de grossura igual pelos pontos. */
export const fio = (pontos: THREE.Vector3[], raio: number, fechado = false) => tubo(pontos, () => raio, { lados: 6, passos: Math.max(8, pontos.length * 3), fechado })

/** Uma placa com grossura: a face de fora é `ponto(u, v)`, virada pro lado de u × v, e a de dentro fica `espessura`
 * pra dentro; as beiradas fecham a volta. `fechadoU`: a placa dá a volta (u = 1 é u = 0), sem beirada ali. Cada
 * triângulo com a própria normal: as facetas aparecem, como no resto da peça. A grade segue o detalhe (detalhe.ts): no
 * tabuleiro do aparelho fraco, a metade em cada direção. */
export function placa(nuPedido: number, nvPedido: number, ponto: (u: number, v: number) => THREE.Vector3, espessura: number, fechadoU = false): THREE.BufferGeometry {
  const nu = quantosPedacos(nuPedido, fechadoU ? 6 : 2)
  const nv = quantosPedacos(nvPedido, 1)
  const h = 1e-4
  const fora: THREE.Vector3[][] = []
  const dentro: THREE.Vector3[][] = []
  for (let i = 0; i <= nu; i++) {
    fora.push([])
    dentro.push([])
    for (let j = 0; j <= nv; j++) {
      const u = i / nu
      const v = j / nv
      const p = ponto(u, v)
      const du = ponto(fechadoU ? u + h : Math.min(1, u + h), v).sub(ponto(fechadoU ? u - h : Math.max(0, u - h), v))
      const dv = ponto(u, Math.min(1, v + h)).sub(ponto(u, Math.max(0, v - h)))
      const n = du.cross(dv).normalize()
      fora[i].push(p)
      dentro[i].push(p.clone().addScaledVector(n, -espessura))
    }
  }
  const posicoes: number[] = []
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => posicoes.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const [p00, p10, p11, p01] = [fora[i][j], fora[i + 1][j], fora[i + 1][j + 1], fora[i][j + 1]]
      const [q00, q10, q11, q01] = [dentro[i][j], dentro[i + 1][j], dentro[i + 1][j + 1], dentro[i][j + 1]]
      tri(p00, p10, p11)
      tri(p00, p11, p01)
      tri(q00, q11, q10)
      tri(q00, q01, q11)
    }
    // as beiradas de baixo (v = 0) e de cima (v = 1)
    tri(fora[i][0], dentro[i][0], fora[i + 1][0])
    tri(fora[i + 1][0], dentro[i][0], dentro[i + 1][0])
    tri(fora[i][nv], fora[i + 1][nv], dentro[i][nv])
    tri(fora[i + 1][nv], dentro[i + 1][nv], dentro[i][nv])
  }
  if (!fechadoU) {
    for (let j = 0; j < nv; j++) {
      tri(fora[0][j], fora[0][j + 1], dentro[0][j])
      tri(fora[0][j + 1], dentro[0][j + 1], dentro[0][j])
      tri(fora[nu][j], dentro[nu][j], fora[nu][j + 1])
      tri(fora[nu][j + 1], dentro[nu][j], dentro[nu][j + 1])
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geo.computeVertexNormals()
  return geo
}

/** Uma forma pronta do three.js levada ao lugar: o giro (Euler), a escala e a posição. */
export function noLugar(geo: THREE.BufferGeometry, pos: THREE.Vector3, giro: [number, number, number] = [0, 0, 0], escala: [number, number, number] = [1, 1, 1]): THREE.BufferGeometry {
  geo.deleteAttribute('uv')
  geo.applyMatrix4(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(...giro)), new THREE.Vector3(...escala)))
  return geo
}

/** Um ponto da superfície e a normal pra fora, pela conta da placa. */
export function naSuperficie(ponto: (u: number, v: number) => THREE.Vector3, u: number, v: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const h = 1e-4
  const du = ponto(u + h, v).sub(ponto(u - h, v))
  const dv = ponto(u, v + h).sub(ponto(u, v - h))
  return { p: ponto(u, v), n: du.cross(dv).normalize() }
}

/** O giro que leva o +Z da forma pra `normal`. */
export const deFrentePara = (normal: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), normal)

/** Uma forma plana (no plano XY, a frente em +Z) levada pra cima de uma superfície: no `centro`, virada pra `normal`. */
function naPlaca(geo: THREE.BufferGeometry, centro: THREE.Vector3, normal: THREE.Vector3, fora = 0): THREE.BufferGeometry {
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv')
  geo.applyMatrix4(new THREE.Matrix4().compose(centro.clone().addScaledVector(normal, fora), deFrentePara(normal), v3(1, 1, 1)))
  return geo
}
type PedacoComPapel = { geo: THREE.BufferGeometry; papel: Papel }

/** A coroa do Tirano, o símbolo dele (no peito, na testa e no pano): a faixa e as cinco pontas, a do meio mais alta, com
 * as bolinhas douradas nas três maiores, a pedra acesa no meio da faixa e as duas escuras dos lados. `l` é a largura;
 * deitada no plano XY, de frente pra +Z, com a base em y 0. */
function coroaDoTirano(l: number, espessura = 0.0025): PedacoComPapel[] {
  const h = l * 0.78
  const pontas: [number, number][] = [
    [0.5, 0.8],
    [0.25, 0.64],
    [0, 1],
    [-0.25, 0.64],
    [-0.5, 0.8],
  ]
  const forma = new THREE.Shape()
  forma.moveTo(-0.5 * l, 0)
  forma.lineTo(0.5 * l, 0)
  pontas.forEach(([x, y], i) => {
    if (i > 0) forma.lineTo((x + 0.125) * l, 0.4 * h)
    forma.lineTo(x * l, y * h)
  })
  forma.closePath()
  const pedacos: PedacoComPapel[] = [{ geo: new THREE.ExtrudeGeometry(forma, { depth: espessura, bevelEnabled: false }), papel: 'coroa' }]
  for (const i of [0, 2, 4]) {
    const [x, y] = pontas[i]
    pedacos.push({ geo: noLugar(new THREE.SphereGeometry(l * 0.075, 6, 4), v3(x * l, y * h + l * 0.05, espessura * 0.5)), papel: 'coroa' })
  }
  pedacos.push({ geo: noLugar(new THREE.OctahedronGeometry(1, 0), v3(0, 0.19 * h, espessura), [0, 0, 0], [l * 0.1, l * 0.13, l * 0.06]), papel: 'brilho' })
  for (const x of [-0.3, 0.3]) pedacos.push({ geo: noLugar(new THREE.OctahedronGeometry(1, 0), v3(x * l, 0.19 * h, espessura), [0, 0, 0], [l * 0.065, l * 0.085, l * 0.04]), papel: 'vidro' })
  return pedacos
}

/** O escudete de ponta embaixo (o fundo escuro da coroa no peito): `l` de largura e `a` de altura, no meio em y 0. */
function formaDoEscudete(l: number, a: number): THREE.Shape {
  const f = new THREE.Shape()
  f.moveTo(-l / 2, a / 2)
  f.lineTo(l / 2, a / 2)
  f.lineTo(l / 2, a * 0.04)
  f.quadraticCurveTo(l / 2, -a * 0.3, 0, -a / 2)
  f.quadraticCurveTo(-l / 2, -a * 0.3, -l / 2, a * 0.04)
  f.closePath()
  return f
}

// --- o peitoral --------------------------------------------------------------------------------------
// Redesenhado em 26/12 (pedido do usuário: se afastar da imagem de onde veio): a beira de baixo em arco, as duas lâminas
// e o cinto embaixo, a gola alta, a coroa do Tirano no escudete, a fivela quadrada, os coxotes e o pano em ponta.
const PEITORAL = { folga: 0.013, alto: 0.604, baixo: 0.49, arco: 0.017, espessura: 0.006 }
/** A borda de baixo do peitoral: reta nos lados e nas costas e subindo em arco na frente, mostrando as lâminas. */
const baixoDoPeitoral = (a: number) => PEITORAL.baixo + PEITORAL.arco * Math.max(0, Math.cos(a)) ** 3
/** O peitoral (u dá a volta, com a frente em u = 0,5; v sobe da borda de baixo até a gola): o tronco com folga, o peito
 * um pouco estufado na frente e o vinco do meio. */
function pontoDoPeitoral(u: number, v: number, mais = 0): THREE.Vector3 {
  const a = (u - 0.5) * VOLTA
  const y = lerp(baixoDoPeitoral(a), PEITORAL.alto, v)
  const frente = Math.max(0, Math.cos(a))
  const r = raioDoTronco(y) + PEITORAL.folga + 0.007 * frente ** 2 * Math.exp(-(((y - 0.53) / 0.05) ** 2)) + 0.003 * Math.exp(-((a / 0.12) ** 2)) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}
/** As lâminas da cintura, de cima pra baixo: [baixo, alto]. A de cima entra por baixo do peitoral, e a de baixo, por
 * baixo da de cima; cada uma abre um pouco na beira de baixo, que fica à vista. */
const LAMINAS_DA_CINTURA: [number, number][] = [
  [0.466, 0.503],
  [0.437, 0.474],
]
const pontoDaLamina = (baixo: number, alto: number) => (u: number, v: number, mais = 0) => {
  const a = (u - 0.5) * VOLTA
  const y = lerp(baixo, alto, v)
  const r = raioDoTronco(y) + PEITORAL.folga + lerp(0.0065, -0.001, v) + 0.002 * Math.max(0, Math.cos(a)) ** 2 + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** Um painel pendurado da cintura, centrado no ângulo a0 com a meia abertura `meia`, de `alto` até `baixo` (que pode
 * variar com u), no raio r0 em cima e abrindo `abre` por unidade que desce. */
const pontoDoPendente =
  (a0: number, meia: number, alto: number, baixo: (u: number) => number, r0: number, abre: number) =>
  (u: number, v: number, mais = 0) => {
    const a = a0 + (u - 0.5) * 2 * meia
    const y = lerp(baixo(u), alto, v)
    const r = r0 + (alto - y) * abre + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }

/** O que pende da cintura: os coxotes de duas lâminas na frente de cada coxa (seguem a coxa, misturada com o quadril, pra
 * acompanhar o passo) e o pano do meio, em ponta, com a coroa bordada. No cavalo, sem o pano (bateria na sela) e com os
 * coxotes mais curtos. */
function pendentes(tipo?: string): PedacoDaArmadura[] {
  const pedacos: PedacoDaArmadura[] = []
  const cavalo = tipo === 'n'
  const rCinto = raioDoTronco(0.4) + 0.0095
  for (const [s, lado] of LADOS) {
    const osso: Osso = { baixo: `${lado}UpLeg`, alto: 'Hips', y0: 0.28, y1: 0.38 }
    const lista: [number, number][] = cavalo
      ? [
          [0.402, 0.36],
          [0.37, 0.33],
        ]
      : [
          [0.402, 0.346],
          [0.356, 0.292],
        ]
    lista.forEach(([alto, baixo], k) => {
      const lamina = pontoDoPendente(s * 0.66, 0.34, alto, (u) => baixo - 0.006 * Math.sin(Math.PI * u), rCinto + 0.005 + k * 0.004, 0.13)
      pedacos.push({ geo: placa(8, 2, lamina, 0.0035), papel: 'armadura', osso, lado: s })
      pedacos.push({ geo: fio(Array.from({ length: 9 }, (_, i) => lamina(i / 8, 0, 0.0012)), 0.0021), papel: 'coroa', osso, lado: s })
      for (const u of [0.2, 0.8]) pedacos.push({ geo: noLugar(new THREE.SphereGeometry(0.0024, 6, 4), lamina(u, 0.72, 0.0012)), papel: 'coroa', osso, lado: s })
    })
  }
  if (!cavalo) {
    const ponta = (u: number) => 0.243 + 0.036 * Math.abs(2 * u - 1)
    const pano = pontoDoPendente(0, 0.21, 0.4, ponta, rCinto + 0.0025, -0.1)
    pedacos.push({ geo: placa(4, 6, pano, 0.0035), papel: 'detalhe', osso: 'Hips' })
    pedacos.push({ geo: fio(Array.from({ length: 7 }, (_, i) => pano(i / 6, 0, 0.0012)), 0.0019), papel: 'coroa', osso: 'Hips' })
    // a coroa bordada perto da ponta
    const lugar = naSuperficie((u, v) => pano(u, v), 0.5, 0.3)
    for (const { geo, papel } of coroaDoTirano(0.02, 0.0012)) pedacos.push({ geo: naPlaca(geo, lugar.p.clone().add(v3(0, -0.006, 0)), lugar.n, 0.0004), papel, osso: 'Hips' })
  }
  return pedacos
}

export function peitoralDoTirano(tipo?: string): PedacoDaArmadura[] {
  const pedacos: PedacoDaArmadura[] = []
  const noTronco = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  pedacos.push(noTronco(placa(48, 10, pontoDoPeitoral, PEITORAL.espessura, true), 'armadura'))
  // as bordas douradas: a da gola e a de baixo, em arco
  const voltas = 48
  pedacos.push(
    noTronco(fio(Array.from({ length: voltas }, (_, i) => pontoDoPeitoral(i / voltas, 1, 0.0015)), 0.0042, true), 'coroa'),
    noTronco(fio(Array.from({ length: voltas }, (_, i) => pontoDoPeitoral(i / voltas, 0, 0.0012)), 0.0034, true), 'coroa'),
  )
  // a gola alta, que abre pra cima, com a beira dourada e os três rebites na frente
  const gola = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(0.597, 0.627, v)
    const r = raioDoTronco(0.6) + PEITORAL.folga + 0.002 + 0.007 * v * v + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(noTronco(placa(32, 2, gola, 0.004, true), 'armadura'))
  pedacos.push(noTronco(fio(Array.from({ length: 28 }, (_, i) => gola(i / 28, 1, 0.001)), 0.0032, true), 'coroa'))
  for (const u of [0.43, 0.5, 0.57]) pedacos.push(noTronco(noLugar(new THREE.SphereGeometry(0.0028, 6, 4), gola(u, 0.45, 0.001)), 'coroa'))
  // as duas lâminas da cintura, com a beira dourada e os rebites
  for (const [baixo, alto] of LAMINAS_DA_CINTURA) {
    const lamina = pontoDaLamina(baixo, alto)
    pedacos.push(noTronco(placa(32, 1, lamina, 0.004, true), 'armadura'))
    pedacos.push(noTronco(fio(Array.from({ length: 28 }, (_, i) => lamina(i / 28, 0, 0.0012)), 0.0026, true), 'coroa'))
    for (const u of [0.38, 0.62, 0.12, 0.88]) pedacos.push(noTronco(noLugar(new THREE.SphereGeometry(0.0026, 6, 4), lamina(u, 0.35, 0.001)), 'coroa'))
  }
  // o escudete no peito: o fundo escuro com a beira dourada e a coroa do Tirano por cima
  const meio = naSuperficie(pontoDoPeitoral, 0.5, (0.545 - baixoDoPeitoral(0)) / (PEITORAL.alto - baixoDoPeitoral(0)))
  const escudete = formaDoEscudete(0.044, 0.05)
  pedacos.push(noTronco(naPlaca(new THREE.ExtrudeGeometry(escudete, { depth: 0.003, bevelEnabled: false, curveSegments: 6 }), meio.p, meio.n, -0.0005), 'vidro'))
  const contorno = escudete.getPoints(6)
  if (contorno[0].distanceTo(contorno[contorno.length - 1]) < 1e-6) contorno.pop()
  pedacos.push(noTronco(naPlaca(fio(contorno.map((q) => v3(q.x, q.y, 0.003)), 0.0022, true), meio.p, meio.n, -0.0005), 'coroa'))
  for (const { geo, papel } of coroaDoTirano(0.03)) pedacos.push(noTronco(naPlaca(geo.translate(0, -0.012, 0), meio.p, meio.n, 0.0028), papel))
  // o cinto (largo: a parte de cima fica por baixo das lâminas)
  const cinto = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(0.394, 0.452, v)
    const r = raioDoTronco(y) + 0.0095
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(noTronco(placa(32, 2, cinto, 0.005, true), 'detalhe'))
  // a fivela quadrada: a placa com a moldura dourada e a pedra acesa em losango no meio
  const yDaFivela = 0.414
  const frente = raioDoTronco(yDaFivela) + 0.0095 + 0.004
  pedacos.push(noTronco(noLugar(new THREE.BoxGeometry(0.04, 0.028, 0.007), v3(0, yDaFivela, frente)), 'armadura'))
  const cantos = [
    [0.0175, 0.0115],
    [-0.0175, 0.0115],
    [-0.0175, -0.0115],
    [0.0175, -0.0115],
  ].flatMap(([x, y], i, todos) => {
    const [x2, y2] = todos[(i + 1) % 4]
    return [0, 1, 2].map((k) => v3(lerp(x, x2, k / 3), yDaFivela + lerp(y, y2, k / 3), frente + 0.0038))
  })
  pedacos.push(noTronco(fio(cantos, 0.0019, true), 'coroa'))
  pedacos.push(noTronco(noLugar(new THREE.OctahedronGeometry(1, 0), v3(0, yDaFivela, frente + 0.004), [0, 0, 0], [0.0062, 0.0085, 0.0035]), 'brilho'))
  pedacos.push(...pendentes(tipo))
  return pedacos
}

// --- as ombreiras ------------------------------------------------------------------------------------
// Redesenhadas em 26/12 (pedido do usuário): a calota redonda em volta do ombro, com a beira que abre e o friso no alto,
// duas lâminas descendo pelo braço e a crista de três chifres, crescendo pra fora, subindo e varrendo pra trás.
const CALOTA = { centro: v3(0.11, 0.572, 0), raio: 0.06, inclina: 0.45, largura: 1.3, ate: 1.62 }
/** A calota (u dá a volta no polo, virado pra cima e pra fora; v vai do polo até a beira, que abre um pouco). */
function pontoDaCalota(s: 1 | -1, u: number, v: number, mais = 0): THREE.Vector3 {
  const { inclina } = CALOTA
  const polo = v3(s * Math.sin(inclina), Math.cos(inclina), 0)
  const fora = v3(s * Math.cos(inclina), -Math.sin(inclina), 0)
  const t = v * CALOTA.ate
  const f = u * VOLTA
  const d = polo
    .multiplyScalar(Math.cos(t))
    .addScaledVector(fora, Math.sin(t) * Math.cos(f))
    .add(v3(0, 0, s * Math.sin(t) * Math.sin(f) * CALOTA.largura))
  const beira = 0.009 * THREE.MathUtils.smoothstep(v, 0.78, 1)
  return v3(s * CALOTA.centro.x, CALOTA.centro.y, 0).addScaledVector(d, CALOTA.raio + beira + mais)
}
/** Em volta do braço aberto (ao longo de X), a face de fora pra fora nos dois lados; u = 0,5 + s/4 é o alto. */
const emVoltaDoBraco = (s: 1 | -1, x: number, r: number, u: number) => {
  const a = s * (u - 0.5) * VOLTA
  return v3(s * x, Y_DA_MAO + r * Math.sin(a), r * Math.cos(a))
}

/** As ombreiras: a calota, com a beira, os rebites e o friso, segue o ombro (a clavícula), não o braço: os chifres ficam
 * em pé com os braços caídos. As lâminas seguem o braço: com ele caído, ficam do lado de fora. */
export function ombreirasDoTirano(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const noOmbro = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const noBraco = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Arm`, lado: s })
    const ponto = (u: number, v: number, mais = 0) => pontoDaCalota(s, u, v, mais)
    const pedacos: PedacoDaArmadura[] = [noOmbro(placa(22, 8, ponto, 0.006, true), 'armadura')]
    // a beira dourada e a linha dos rebites
    pedacos.push(noOmbro(fio(Array.from({ length: 26 }, (_, i) => ponto(i / 26, 1, 0.0012)), 0.0036, true), 'coroa'))
    for (let i = 0; i < 8; i++) pedacos.push(noOmbro(noLugar(new THREE.SphereGeometry(0.0027, 6, 4), ponto((i + 0.5) / 8, 0.8, 0.0015)), 'coroa'))
    // o friso no alto, da frente às costas, passando pelo polo
    const friso = Array.from({ length: 9 }, (_, i) => {
      const w = lerp(-1, 1, i / 8)
      return ponto(w >= 0 ? 0.25 : 0.75, Math.abs(w) * 0.72, 0.0018)
    })
    pedacos.push(noOmbro(fio(friso, 0.0028), 'coroa'))
    // a crista: três chifres de dentro pra fora, no alto da calota, cada um maior
    ;[
      [0.5, 0.36, 0.038, 0.0066],
      [0, 0.06, 0.058, 0.0092],
      [0, 0.42, 0.086, 0.0126],
    ].forEach(([u, v, L, raio]) => {
      const base = ponto(u, v, -0.004)
      const curva = [
        [0, 0, 0],
        [0.04, 0.42, -0.06],
        [0.12, 0.78, -0.33],
        [0.22, 0.98, -0.7],
        [0.32, 1.04, -1.02],
      ].map(([x, y, z]) => base.clone().add(v3(s * x * L, y * L, z * L)))
      pedacos.push(noOmbro(chifre(curva, raio, 8), 'coroa'))
    })
    // as duas lâminas pelo braço, cada uma por baixo da de cima, com a ponta no meio da beira de baixo
    const cima = 0.5 + s * 0.25
    for (const [x0, x1, r] of [
      [0.128, 0.166, 0.057],
      [0.157, 0.196, 0.054],
    ]) {
      const fim = (u: number) => x1 + 0.009 * Math.max(0, 1 - Math.abs(2 * u - 1) * 1.6)
      const lamina = (u: number, v: number, mais = 0) => emVoltaDoBraco(s, lerp(fim(u), x0, v), r - v * 0.003 + mais, cima + (u - 0.5) * 0.46)
      pedacos.push(noBraco(placa(10, 2, lamina, 0.004), 'armadura'))
      pedacos.push(noBraco(fio(Array.from({ length: 15 }, (_, i) => lamina(i / 14, 0, 0.0012)), 0.0024), 'coroa'))
      for (const u of [0.15, 0.85]) pedacos.push(noBraco(noLugar(new THREE.SphereGeometry(0.0024, 6, 4), lamina(u, 0.55, 0.0015)), 'coroa'))
    }
    return pedacos
  })
}

// --- o capacete --------------------------------------------------------------------------------------
const CAPACETE = { centro: 0.7, raio: 0.086, nuca: 0.652, testa: 0.724, ponta: 0.022, espessura: 0.005 }

/** O capacete. Recebe a boca do chapéu da peça ([y, raio], o que diz qual peça é sai por ela): a cúpula, mais alta ou
 * mais baixa conforme a peça, passa pela boca e abre ali; sem ela (o expositor), fecha em cima. */
export function capaceteDoTirano(boca?: [number, number]): PedacoDaArmadura[] {
  const { centro, raio } = CAPACETE
  const abertura = boca ? boca[1] - 0.003 : 0.003
  const altura = boca ? (boca[0] - centro) / Math.sqrt(1 - (boca[1] / raio) ** 2) : 0.1
  const yDoAlto = centro + altura * Math.sqrt(1 - (abertura / raio) ** 2)
  const raioEm = (y: number) => (y >= centro ? raio * Math.sqrt(Math.max(0, 1 - ((y - centro) / altura) ** 2)) : raio + (centro - y) * 0.12)
  // a borda de baixo: a testa na frente, com a ponta em V no meio, e a nuca descendo nos lados e atrás
  const baixo = (a: number) => {
    const testa = CAPACETE.testa - CAPACETE.ponta * Math.max(0, 1 - Math.abs(a) / 0.32)
    return lerp(testa, CAPACETE.nuca, THREE.MathUtils.smoothstep(Math.abs(a), 0.75, 1.15))
  }
  const ponto = (u: number, v: number, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(baixo(a), yDoAlto, v)
    const r = raioEm(y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const pedacos: PedacoDaArmadura[] = []
  const naCabeca = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
  pedacos.push(naCabeca(placa(48, 14, ponto, CAPACETE.espessura, true), 'armadura'))
  // a borda dourada de baixo, e a da boca
  pedacos.push(naCabeca(fio(Array.from({ length: 64 }, (_, i) => ponto(i / 64, 0, 0.0015)), 0.0034, true), 'coroa'))
  if (boca) pedacos.push(naCabeca(fio(Array.from({ length: 24 }, (_, i) => ponto(i / 24, 1, 0.0005)), 0.003, true), 'coroa'))
  // a coroa do Tirano na testa, logo acima da ponta do V
  const testa = naSuperficie(ponto, 0.5, (0.728 - baixo(0)) / (yDoAlto - baixo(0)))
  for (const { geo, papel } of coroaDoTirano(0.026, 0.002)) pedacos.push(naCabeca(naPlaca(geo, testa.p, testa.n, 0.0008), papel))
  // sem chifres (pedido do usuário, 19/12): os chifres do Tirano são os das ombreiras
  for (const [s] of LADOS) {
    // os dois espinhos de cada lado, atrás da têmpora
    for (const [a, altura] of [
      [1.95, 0.02],
      [2.35, 0.017],
    ]) {
      const u = 0.5 + (s * a) / VOLTA
      const { p, n } = naSuperficie((uu, vv) => ponto(uu, vv), u, 0.32)
      const base = p.addScaledVector(n, -0.002)
      pedacos.push(naCabeca(chifre([base, base.clone().addScaledVector(n, altura * 0.4).add(v3(0, altura * 0.4, 0)), base.clone().addScaledVector(n, altura * 0.6).add(v3(0, altura, 0))], 0.005, 6), 'coroa'))
    }
  }
  return pedacos
}

// --- as manoplas -------------------------------------------------------------------------------------

/** As manoplas: o punho que abre do antebraço até a mão, com a borda dourada, a tira de pano e o chifre curvando pro
 * cotovelo; nas costas da mão, a placa, os nós dourados e a joia. A mão de sempre fica por baixo, com os dedos que se
 * mexem. */
export function manoplasDoTirano(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const antebraco = `${lado}ForeArm`
    const mao = `${lado}Hand`
    const Y = Y_DA_MAO
    // em volta do braço, que vai ao longo de X: o giro vira com o lado, pra face de fora ficar pra fora
    const emVolta = (x: number, r: number, u: number) => {
      const a = s * (u - 0.5) * VOLTA
      return v3(s * x, Y + r * Math.sin(a), r * Math.cos(a))
    }
    const punho = placa(16, 3, (u, v) => emVolta(lerp(0.334, 0.268, v), lerp(0.047, 0.035, v), u), 0.005, true)
    const tira = placa(16, 1, (u, v) => emVolta(lerp(0.281, 0.266, v), 0.0385, u), 0.004, true)
    const borda = fio(Array.from({ length: 16 }, (_, i) => emVolta(0.334, 0.048, i / 16)), 0.0038, true)
    const chifreDoPunho = chifre(
      [
        [0.304, Y + 0.04, 0],
        [0.291, Y + 0.056, 0],
        [0.27, Y + 0.068, 0],
        [0.25, Y + 0.071, 0],
      ].map(([x, y, z]) => v3(s * x, y, z)),
      0.0085,
      6,
    )
    // a placa nas costas da mão (em cima, com os braços abertos), arqueada de um lado ao outro
    const costas = placa(
      6,
      6,
      (u, v) => v3(s * 0.357 + (u - 0.5) * 0.056, Y + 0.0185 + 0.008 * (1 - (2 * v - 1) ** 2) + 0.003 * (1 - (2 * u - 1) ** 2), lerp(0.034, -0.034, v)),
      0.005,
    )
    const nos = fio([v3(s * 0.385, Y + 0.021, 0.031), v3(s * 0.386, Y + 0.025, 0), v3(s * 0.385, Y + 0.021, -0.031)], 0.0048)
    return [
      { geo: punho, papel: 'armadura', osso: antebraco, lado: s },
      { geo: tira, papel: 'detalhe', osso: antebraco, lado: s },
      { geo: borda, papel: 'coroa', osso: antebraco, lado: s },
      { geo: chifreDoPunho, papel: 'coroa', osso: antebraco, lado: s },
      { geo: costas, papel: 'armadura', osso: mao, lado: s },
      { geo: nos, papel: 'coroa', osso: mao, lado: s },
      { geo: noLugar(new THREE.SphereGeometry(0.0062, 8, 6), v3(s * 0.355, Y + 0.0335, 0)), papel: 'brilho', osso: mao, lado: s },
    ]
  })
}

// --- a calça -----------------------------------------------------------------------------------------
/** A calça: o pano largo em volta da coxa, com as dobras e a barra dourada, e a joelheira com o espinho dourado. */
export function calcaDoTirano(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const coxa = `${lado}UpLeg`
    const perna = `${lado}Leg`
    const pano = (u: number, v: number, mais = 0) => {
      const a = (u - 0.5) * VOLTA
      const x = s * lerp(0.066, 0.05, v)
      const y = lerp(0.205, 0.352, v)
      const dobra = 0.0035 * Math.sin(a * 6 + v * 2.5)
      return v3(x + Math.sin(a) * (lerp(0.052, 0.044, v) + dobra + mais), y, Math.cos(a) * (lerp(0.056, 0.05, v) + dobra + mais))
    }
    const joelho = (u: number, v: number) => {
      const a = (u - 0.5) * 1.6
      const r = 0.05 + 0.006 * (1 - (2 * v - 1) ** 2)
      return v3(s * 0.07 + Math.sin(a) * r, lerp(0.148, 0.216, v), Math.cos(a) * r)
    }
    const espinho = chifre([v3(s * 0.07, 0.198, 0.053), v3(s * 0.07, 0.217, 0.064), v3(s * 0.07, 0.236, 0.069)], 0.0075, 6)
    return [
      { geo: placa(24, 6, pano, 0.004, true), papel: 'detalhe', osso: coxa, lado: s },
      { geo: fio(Array.from({ length: 24 }, (_, i) => pano(i / 24, 0, 0.0015)), 0.0034, true), papel: 'coroa', osso: coxa, lado: s },
      { geo: placa(6, 6, joelho, 0.006), papel: 'armadura', osso: perna, lado: s },
      { geo: fio(Array.from({ length: 7 }, (_, i) => joelho(i / 6, 1).add(v3(0, 0.0015, 0))), 0.003), papel: 'coroa', osso: perna, lado: s },
      { geo: espinho, papel: 'coroa', osso: perna, lado: s },
    ]
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** As botas: o pé de placa com a ponta dourada curvando pra cima, o cano que abre em cima com a borda dourada, a tira de
 * pano no tornozelo e o espinho do lado de fora. Seguem o osso da perna (o pé do modelo é o fim dela). */
export function botasDoTirano(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const perna = `${lado}Leg`
    // o meio da canela, do joelho ao pé
    const meio = (y: number) => s * (0.07 + (0.179 - y) * 0.208)
    const emVolta = (y: number, r: number, u: number) => {
      const a = (u - 0.5) * VOLTA
      return v3(meio(y) + Math.sin(a) * r, y, Math.cos(a) * r)
    }
    const cano = placa(20, 4, (u, v) => emVolta(lerp(0.035, 0.14, v), lerp(0.054, 0.061, v ** 2), u), 0.005, true)
    const tira = placa(20, 1, (u, v) => emVolta(lerp(0.046, 0.058, v), 0.0585, u), 0.004, true)
    const borda = fio(Array.from({ length: 20 }, (_, i) => emVolta(0.14, 0.0625, i / 20)), 0.0038, true)
    const pe = noLugar(new RoundedBoxGeometry(0.094, 0.052, 0.135, 2, 0.014), v3(s * 0.1, 0.022, 0.021))
    const ponta = chifre(
      [
        [0.1, 0.024, 0.072],
        [0.1, 0.026, 0.1],
        [0.1, 0.036, 0.118],
        [0.1, 0.052, 0.124],
        [0.1, 0.064, 0.118],
      ].map(([x, y, z]) => v3(s * x, y, z)),
      0.019,
      10,
    )
    const base = emVolta(0.12, 0.059, 0.5 + s * 0.25).add(v3(0, 0, -0.008))
    const espinho = chifre([base, base.clone().add(v3(s * 0.018, 0.012, -0.012)), base.clone().add(v3(s * 0.024, 0.032, -0.022))], 0.0075, 6)
    return [
      { geo: pe, papel: 'armadura', osso: perna, lado: s },
      { geo: ponta, papel: 'coroa', osso: perna, lado: s },
      { geo: cano, papel: 'armadura', osso: perna, lado: s },
      { geo: tira, papel: 'detalhe', osso: perna, lado: s },
      { geo: borda, papel: 'coroa', osso: perna, lado: s },
      { geo: espinho, papel: 'coroa', osso: perna, lado: s },
    ]
  })
}
