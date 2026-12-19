import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { MateriaisDaPeca } from './equipamentos'

// A armadura do Tirano (pedido do usuário, 19/12, com a imagem de uma armadura de outro jogo). Da imagem, só a forma: o
// peitoral que afina até a cintura, com o medalhão e a pedra escura em cima; as ombreiras largas que sobem pra fora, com
// o chifre dourado curvando pra cima, os espinhos e o chifre de baixo; o cinto com a fivela e as três faixas de pano
// penduradas. As cores são os papéis da peça (as placas na armadura, o pano no detalhe, os chifres, os espinhos e as
// bordas no dourado, as joias no brilho e a pedra no vidro) e o nome é nosso. O capacete, as manoplas, a calça e as botas
// completam o conjunto no mesmo feitio. Cada parte se compra e se veste sozinha.
//
// As medidas são as do corpo de todas as peças, no espaço do modelo (frente em +Z, braço esquerdo em +X): o tronco é um
// cone de raio 0,07 em y 0,31 a 0,1 em 0,62, a cabeça uma esfera de raio 0,07 em 0,70.

type Papel = keyof MateriaisDaPeca
type Osso = string | { baixo: string; alto: string; y0: number; y1: number }
/** Um pedaço já no lugar, no espaço do modelo, o osso que ele segue e, nas partes em par, o lado. */
export interface PedacoDaArmadura {
  geo: THREE.BufferGeometry
  papel: Papel
  osso: Osso
  lado?: 1 | -1
}

const LADOS: [1 | -1, 'Left' | 'Right'][] = [
  [1, 'Left'],
  [-1, 'Right'],
]
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const lerp = THREE.MathUtils.lerp
const VOLTA = Math.PI * 2
/** O tronco dobra entre o quadril e o peito, como a couraça. */
const TRONCO: Osso = { baixo: 'Hips', alto: 'Spine2', y0: 0.31, y1: 0.61 }
const raioDoTronco = (y: number) => 0.07 + (y - 0.31) * (0.03 / 0.31)

/** Um tubo pela curva dos pontos, com o raio em cada trecho (0 na base, 1 na ponta): o chifre, que afina até a ponta, a
 * borda dourada, a argola (`fechado`). Liso, com as tampas nas pontas. */
function tubo(pontos: THREE.Vector3[], raio: (t: number) => number, { lados = 8, passos = 20, fechado = false } = {}): THREE.BufferGeometry {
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
const chifre = (pontos: THREE.Vector3[], raio: number, lados = 8) => tubo(pontos, (t) => raio * (1 - t) ** 0.85 + 0.0008, { lados, passos: 18 })
/** A borda dourada: um fio de grossura igual pelos pontos. */
const fio = (pontos: THREE.Vector3[], raio: number, fechado = false) => tubo(pontos, () => raio, { lados: 6, passos: Math.max(8, pontos.length * 3), fechado })

/** Uma placa com grossura: a face de fora é `ponto(u, v)`, virada pro lado de u × v, e a de dentro fica `espessura`
 * pra dentro; as beiradas fecham a volta. `fechadoU`: a placa dá a volta (u = 1 é u = 0), sem beirada ali. Cada
 * triângulo com a própria normal: as facetas aparecem, como no resto da peça. */
function placa(nu: number, nv: number, ponto: (u: number, v: number) => THREE.Vector3, espessura: number, fechadoU = false): THREE.BufferGeometry {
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
function noLugar(geo: THREE.BufferGeometry, pos: THREE.Vector3, giro: [number, number, number] = [0, 0, 0], escala: [number, number, number] = [1, 1, 1]): THREE.BufferGeometry {
  geo.deleteAttribute('uv')
  geo.applyMatrix4(new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(...giro)), new THREE.Vector3(...escala)))
  return geo
}

/** Um ponto da superfície e a normal pra fora, pela conta da placa. */
function naSuperficie(ponto: (u: number, v: number) => THREE.Vector3, u: number, v: number): { p: THREE.Vector3; n: THREE.Vector3 } {
  const h = 1e-4
  const du = ponto(u + h, v).sub(ponto(u - h, v))
  const dv = ponto(u, v + h).sub(ponto(u, v - h))
  return { p: ponto(u, v), n: du.cross(dv).normalize() }
}

/** O giro que leva o +Z da forma pra `normal`. */
const deFrentePara = (normal: THREE.Vector3) => new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), normal)

/** A pedra escura em losango, com a ponta pra baixo, deitada na placa, e o espinho dourado embaixo dela. */
function pedraComEspinho(centro: THREE.Vector3, normal: THREE.Vector3, tamanho: number, espinho: number): PedacoComPapel[] {
  const pedra = new THREE.OctahedronGeometry(1, 0)
  pedra.deleteAttribute('uv')
  pedra.applyMatrix4(new THREE.Matrix4().compose(centro.clone().addScaledVector(normal, tamanho * 0.25), deFrentePara(normal), v3(tamanho * 0.65, tamanho, tamanho * 0.38)))
  const baixo = centro.clone().add(v3(0, -tamanho * 0.95, 0)).addScaledVector(normal, tamanho * 0.1)
  return [
    { geo: pedra, papel: 'vidro' },
    { geo: chifre([baixo, baixo.clone().add(v3(0, -espinho * 0.5, 0)).addScaledVector(normal, 0.002), baixo.clone().add(v3(0, -espinho, 0)).addScaledVector(normal, 0.001)], tamanho * 0.32, 6), papel: 'coroa' },
  ]
}
type PedacoComPapel = { geo: THREE.BufferGeometry; papel: Papel }

// --- o peitoral --------------------------------------------------------------------------------------
const PEITORAL = { folga: 0.013, alto: 0.604, baixo: 0.458, ponta: 0.03, espessura: 0.006 }
/** A borda de baixo do peitoral: reta nos lados e nas costas e descendo em ponta no meio da frente, como na imagem. */
const baixoDoPeitoral = (a: number) => PEITORAL.baixo - PEITORAL.ponta * Math.max(0, 1 - Math.abs(a) / 0.9) ** 1.6
/** O peitoral (u dá a volta, com a frente em u = 0,5; v sobe da borda de baixo até a gola): o tronco com folga, o peito
 * um pouco estufado na frente e o vinco do meio. */
function pontoDoPeitoral(u: number, v: number, mais = 0): THREE.Vector3 {
  const a = (u - 0.5) * VOLTA
  const y = lerp(baixoDoPeitoral(a), PEITORAL.alto, v)
  const frente = Math.max(0, Math.cos(a))
  const r = raioDoTronco(y) + PEITORAL.folga + 0.007 * frente ** 2 * Math.exp(-(((y - 0.53) / 0.05) ** 2)) + 0.003 * Math.exp(-((a / 0.12) ** 2)) + mais
  return v3(Math.sin(a) * r, y, Math.cos(a) * r)
}

/** As três faixas de pano: a do meio, mais curta, segue o quadril; as dos lados, as coxas, pra acompanhar o passo. No
 * cavalo, o cavaleiro vai sentado: só as dos lados, por cima das coxas. */
function faixas(tipo?: string): PedacoDaArmadura[] {
  const pedacos: PedacoDaArmadura[] = []
  const alturas: [number, number, number][] = tipo === 'n' ? [] : [[0, 0.398, 0.262]]
  const lista: [number, number, number, Osso, (1 | -1)?][] = alturas.map(([x, alto, baixo]) => [x, alto, baixo, 'Hips'])
  for (const [s, lado] of LADOS) lista.push([s * 0.043, 0.402, tipo === 'n' ? 0.27 : 0.205, { baixo: `${lado}UpLeg`, alto: 'Hips', y0: 0.28, y1: 0.38 }, s])
  for (const [x0, alto, baixo, osso, lado] of lista) {
    const largura = 0.031
    const abre = lado ? lado * 0.018 : 0
    const ponto = (u: number, v: number) => {
      const y = lerp(baixo, alto, v)
      const desce = (alto - y) / (alto - 0.205)
      const x = x0 + abre * desce + (u - 0.5) * largura * (1 + 0.18 * desce)
      const z = 0.058 + (y - 0.2) * 0.18 + 0.004 * Math.sin(u * Math.PI) + (lado ? 0 : 0.004)
      return v3(x, y, z)
    }
    pedacos.push({ geo: placa(3, 8, ponto, 0.0035), papel: 'detalhe', osso, lado })
    // a barra dourada perto da ponta, como na imagem
    const barra = [0, 0.5, 1].map((u) => ponto(u, 0.07).add(v3(0, 0, 0.0012)))
    pedacos.push({ geo: fio(barra, 0.0019), papel: 'coroa', osso, lado })
  }
  return pedacos
}

export function peitoralDoTirano(tipo?: string): PedacoDaArmadura[] {
  const pedacos: PedacoDaArmadura[] = []
  const noTronco = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  pedacos.push(noTronco(placa(48, 10, pontoDoPeitoral, PEITORAL.espessura, true), 'armadura'))
  // as bordas douradas: a da gola e a de baixo, com a ponta
  const voltas = 48
  pedacos.push(
    noTronco(fio(Array.from({ length: voltas }, (_, i) => pontoDoPeitoral(i / voltas, 1, 0.0015)), 0.0042, true), 'coroa'),
    noTronco(fio(Array.from({ length: voltas }, (_, i) => pontoDoPeitoral(i / voltas, 0, 0.0012)), 0.0034, true), 'coroa'),
  )
  // o medalhão no peito: o disco que brilha, o nó dourado por cima e o aro
  const medalhao = naSuperficie(pontoDoPeitoral, 0.5, (0.53 - baixoDoPeitoral(0)) / (PEITORAL.alto - baixoDoPeitoral(0)))
  const giro = deFrentePara(medalhao.n)
  const aqui = (geo: THREE.BufferGeometry, fora: number, escala = 1) => {
    geo.deleteAttribute('uv')
    geo.applyMatrix4(new THREE.Matrix4().compose(medalhao.p.clone().addScaledVector(medalhao.n, fora), giro, v3(escala, escala, escala)))
    return geo
  }
  pedacos.push(
    noTronco(aqui(new THREE.CylinderGeometry(0.0165, 0.0165, 0.006, 16).rotateX(Math.PI / 2), 0.001), 'brilho'),
    noTronco(aqui(new THREE.TorusKnotGeometry(0.0085, 0.0021, 48, 5, 2, 3), 0.0045), 'coroa'),
    noTronco(aqui(new THREE.TorusGeometry(0.0185, 0.0042, 6, 20), 0.002), 'coroa'),
  )
  // a pedra escura no alto da frente, com o espinho dourado pra baixo
  const gola = naSuperficie(pontoDoPeitoral, 0.5, 0.86)
  for (const { geo, papel } of pedraComEspinho(gola.p, gola.n, 0.017, 0.022)) pedacos.push(noTronco(geo, papel))
  // o cinto (largo: a parte de cima fica por baixo do peitoral)
  const cinto = (u: number, v: number) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(0.394, 0.452, v)
    const r = raioDoTronco(y) + 0.0095
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(noTronco(placa(32, 2, cinto, 0.005, true), 'detalhe'))
  // a fivela: o corpo em elipse (armadura) com o aro e os dois caracóis dourados, e a conta que brilha no meio
  const yDaFivela = 0.41
  const frenteDoCinto = raioDoTronco(yDaFivela) + 0.0095
  const fivela = v3(0, yDaFivela, frenteDoCinto + 0.004)
  pedacos.push(
    noTronco(noLugar(new THREE.CylinderGeometry(1, 1, 1, 18), fivela, [Math.PI / 2, 0, 0], [0.026, 0.008, 0.0125]), 'armadura'),
    noTronco(fio(Array.from({ length: 18 }, (_, i) => v3(Math.sin((i / 18) * VOLTA) * 0.026, yDaFivela + Math.cos((i / 18) * VOLTA) * 0.0125, fivela.z + 0.004)), 0.0022, true), 'coroa'),
    noTronco(noLugar(new THREE.SphereGeometry(0.0066, 8, 6), v3(0, yDaFivela, fivela.z + 0.0055)), 'brilho'),
  )
  for (const s of [1, -1]) {
    pedacos.push(noTronco(noLugar(new THREE.TorusGeometry(0.0072, 0.0022, 5, 12, Math.PI * 1.6), v3(s * 0.032, yDaFivela, fivela.z + 0.001), [0, 0, s > 0 ? -0.6 : Math.PI + 0.6]), 'coroa'))
  }
  // o nó de pano embaixo da fivela, de onde as faixas saem
  if (tipo !== 'n') pedacos.push({ geo: noLugar(new THREE.SphereGeometry(1, 10, 8), v3(0, 0.393, 0.095), [0, 0, 0], [0.013, 0.011, 0.008]), papel: 'detalhe', osso: 'Hips' })
  pedacos.push(...faixas(tipo))
  return pedacos
}

// --- as ombreiras ------------------------------------------------------------------------------------
/** A ombreira de um lado (u de dentro pra fora; v da frente, por cima do ombro, até as costas): um arco largo que sobe
 * pra fora, como as asas da imagem. */
function pontoDaOmbreira(s: 1 | -1, u: number, v: number, mais = 0): THREE.Vector3 {
  const x = lerp(0.07, 0.195, u)
  const centro = 0.596 + 0.018 * u
  const alto = 0.032 + 0.014 * u + mais
  const fundo = 0.085 + mais
  const comeco = lerp(0.52, -0.44, u)
  const f = lerp(comeco, Math.PI - comeco, s > 0 ? v : 1 - v)
  return v3(s * x, centro + alto * Math.sin(f), fundo * Math.cos(f))
}

/** As ombreiras seguem o ombro (a clavícula), não o braço: os chifres ficam em pé com os braços caídos. */
const OSSO_DA_OMBREIRA = (lado: string) => `${lado}Shoulder`

export function ombreirasDoTirano(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const osso = OSSO_DA_OMBREIRA(lado)
    const daqui = (geo: THREE.BufferGeometry, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const ponto = (u: number, v: number) => pontoDaOmbreira(s, u, v)
    const pedacos = [daqui(placa(10, 16, ponto, 0.006), 'armadura')]
    // as bordas douradas: a de fora, em arco, e as de baixo, na frente e nas costas
    const arco = Array.from({ length: 13 }, (_, i) => pontoDaOmbreira(s, 1, i / 12, 0.001).add(v3(s * 0.0015, 0, 0)))
    pedacos.push(daqui(fio(arco, 0.0045), 'coroa'))
    for (const v of [0, 1]) pedacos.push(daqui(fio(Array.from({ length: 6 }, (_, i) => pontoDaOmbreira(s, i / 5, v, 0.0005)), 0.0032), 'coroa'))
    // o chifre grande, subindo da ponta de fora e curvando pra dentro, como na imagem
    const chifreGrande = [
      [0.175, 0.648, 0],
      [0.205, 0.672, 0],
      [0.226, 0.708, -0.004],
      [0.226, 0.75, -0.008],
      [0.207, 0.787, -0.01],
      [0.18, 0.803, -0.01],
    ].map(([x, y, z]) => v3(s * x, y, z))
    pedacos.push(daqui(chifre(chifreGrande, 0.017, 10), 'coroa'))
    // os três espinhos no alto, crescendo pra fora
    ;[0.3, 0.5, 0.7].forEach((u, i) => {
      const base = pontoDaOmbreira(s, u, 0.5).add(v3(0, -0.003, 0))
      const altura = 0.02 + 0.005 * i
      pedacos.push(daqui(chifre([base, base.clone().add(v3(s * 0.003, altura * 0.5, 0)), base.clone().add(v3(s * 0.009, altura, 0))], 0.0065, 6), 'coroa'))
    })
    // o chifre pequeno embaixo da ponta, curvando pra fora e pra baixo: na frente e nas costas
    for (const v of [0.12, 0.88]) {
      const base = pontoDaOmbreira(s, 1, v)
      const z = Math.sign(base.z)
      pedacos.push(
        daqui(
          chifre([base, base.clone().add(v3(s * 0.03, -0.006, z * 0.012)), base.clone().add(v3(s * 0.05, -0.02, z * 0.015)), base.clone().add(v3(s * 0.055, -0.04, z * 0.012))], 0.009, 6),
          'coroa',
        ),
      )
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
  // a pedra escura na testa, com o espinho até a ponta do V
  const testa = naSuperficie(ponto, 0.5, (0.736 - baixo(0)) / (yDoAlto - baixo(0)))
  for (const { geo, papel } of pedraComEspinho(testa.p, testa.n, 0.012, 0.011)) pedacos.push(naCabeca(geo, papel))
  for (const [s] of LADOS) {
    // o chifre de cada lado, saindo da têmpora por fora do que a peça tem na cabeça (a ameia da torre) e curvando pra
    // trás: os chifres que sobem são os das ombreiras
    const pontos = [
      [0.076, 0.718, 0.012],
      [0.104, 0.73, 0.004],
      [0.122, 0.758, -0.018],
      [0.126, 0.786, -0.05],
      [0.115, 0.799, -0.079],
      [0.097, 0.795, -0.096],
    ].map(([x, y, z]) => v3(s * x, y, z))
    pedacos.push(naCabeca(chifre(pontos, 0.0115, 10), 'coroa'))
    // os dois espinhos atrás do chifre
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
const Y_DA_MAO = 0.565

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
