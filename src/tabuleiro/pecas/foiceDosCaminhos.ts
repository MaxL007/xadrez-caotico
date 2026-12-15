import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { MateriaisDaPeca } from './equipamentos'

// A Foice dos Caminhos do bispo (pedido do usuário, 14/12, da imagem dele; o nome é de 15/12): o cabo comprido, um galho
// de árvore antiga (pedido do usuário, 15/12), com as amarras perto da cabeça e no pé; a cabeça de osso, com os chifres
// pra trás; e a lâmina comprida e estreita, saindo da cabeça e curvando de volta pro lado do cabo, com o fio do lado de
// dentro. A forma é a da imagem; as cores são os papéis da peça (toda arma segue as cores da peça): o galho na palha (a
// madeira), as amarras no detalhe, a cabeça na armadura, a lâmina na armadura com o fio de aço.
//
// O referencial da foice: a origem é o alto do cabo, onde a cabeça fica; o cabo vai pra +X até o pé (`CABO`), e a
// lâmina sai da cabeça pra +Z (`LAMINA`), curvando pra +X. Y é a grossura da lâmina.

type Papel = keyof MateriaisDaPeca

export interface PecaDaFoice {
  geo: THREE.BufferGeometry
  papel: Papel
}

export const CABO = 0.64
export const LAMINA = 0.25
/** O quanto a ponta da lâmina curva pro lado do cabo. */
const CURVA = 0.085
const LARGURA = 0.05
const GROSSURA = 0.007
const FIO = 0.0055

/** O meio da lâmina em `t` (0 na cabeça, 1 na ponta), no plano XZ. */
const meioEm = (t: number) => new THREE.Vector2(0.012 + CURVA * t * t, 0.018 + (LAMINA - 0.018) * t)
const larguraEm = (t: number) => LARGURA * Math.pow(1 - t, 0.85) + 0.0015
/** A normal da curva, pro lado de dentro (+X, o do cabo). */
function normalEm(t: number): THREE.Vector2 {
  const d = new THREE.Vector2(2 * CURVA * t, LAMINA - 0.018).normalize()
  return new THREE.Vector2(d.y, -d.x)
}

/** A ponta da lâmina e o meio do fio, no referencial da foice (o golpe mede o corte por eles). */
export const PONTA = (() => {
  const p = meioEm(1)
  return new THREE.Vector3(p.x, 0, p.y)
})()
export const MEIO_DO_FIO = (() => {
  const p = meioEm(0.5).add(normalEm(0.5).multiplyScalar(larguraEm(0.5) * 0.45))
  return new THREE.Vector3(p.x, 0, p.y)
})()

/** Uma forma do plano XZ extrudada em Y (a grossura), centrada. */
function chapa(contorno: THREE.Vector2[], grossura: number, bisel = 0.0018): THREE.BufferGeometry {
  const forma = new THREE.Shape(contorno)
  const geo = new THREE.ExtrudeGeometry(forma, { depth: grossura, curveSegments: 4, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel * 0.7, bevelSegments: 1 })
  // a forma fica no plano XY do three.js, com a grossura em Z: o Y dela vira o Z da foice, e a grossura, o Y
  geo.translate(0, 0, -grossura / 2)
  geo.rotateX(Math.PI / 2)
  return geo
}

/** A lâmina: o dorso do lado de fora da curva e o lado de dentro até o fio; o fio, à parte, de aço; e a lâmina inteira numa
 * peça só (a do destaque, que não pode ter as duas encostadas). */
function geometriasDaLamina(): { corpo: THREE.BufferGeometry; fio: THREE.BufferGeometry; inteira: THREE.BufferGeometry } {
  const N = 32
  const dorso: THREE.Vector2[] = []
  const dentro: THREE.Vector2[] = []
  const gume: THREE.Vector2[] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const m = meioEm(t)
    const n = normalEm(t)
    const w = larguraEm(t)
    dorso.push(m.clone().addScaledVector(n, -w * 0.55))
    dentro.push(m.clone().addScaledVector(n, w * 0.45 - FIO * (1 - t * 0.7)))
    gume.push(m.clone().addScaledVector(n, w * 0.45))
  }
  // a base da lâmina, larga, abraçando o alto do cabo
  const base = [new THREE.Vector2(0.03, 0.0), new THREE.Vector2(-0.012, 0.0)]
  const corpo = chapa([...base, ...dorso, ...dentro.slice().reverse()], GROSSURA)
  const fio = chapa([...dentro, ...gume.slice().reverse()], GROSSURA * 0.45, 0.0008)
  const inteira = chapa([...base, ...dorso, ...gume.slice().reverse()], GROSSURA)
  return { corpo, fio, inteira }
}

// --- o cabo: um galho de árvore antiga (pedido do usuário, 15/12) ---------------------------------------------
// O galho cresceu devagar: a linha dele ondula um pouco, engrossa pro pé (a base do galho) e alarga no alto, onde segura
// a cabeça de osso. A casca é de placas compridas, separadas por sulcos estreitos e fundos que torcem em volta do galho
// (o veio da madeira velha); cada placa racha de través no passo dela. Três nós, com a borda e o miolo do olho, e três
// tocos de galhos quebrados, com a lasca da quebra. Nós e tocos ficam fora da pegada: a mão segura o cabo entre 0,4 e
// 0,6 do alto, no clipe e no golpe (`NA_MAO`, em combate/foice.ts).

const AO_LONGO = 160
const EM_VOLTA = 36
/** Quantas placas da casca em volta do galho. */
const PLACAS = 8
/** O quanto o veio torce, em radianos por unidade do cabo (pouco mais de um terço de volta no cabo todo). */
const TORCAO = 3.4
const NOS = [
  { x: 0.155, angulo: 1.2 },
  { x: 0.275, angulo: 4.1 },
  { x: 0.365, angulo: 2.3 },
]
const TOCOS = [
  { x: 0.105, angulo: 2.7, comprimento: 0.026, raio: 0.0046 },
  { x: 0.215, angulo: -0.6, comprimento: 0.032, raio: 0.005 },
  { x: 0.322, angulo: 4.9, comprimento: 0.019, raio: 0.0038 },
]

/** Um número de 0 a 1 que só depende de `n` (o mesmo galho toda vez). */
const acasoDe = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}
const suave = (x: number, de: number, ate: number) => {
  const t = THREE.MathUtils.clamp((x - de) / (ate - de), 0, 1)
  return t * t * (3 - 2 * t)
}

/** O meio do galho em `x`: a linha torta, reta no alto (onde a cabeça encaixa) e mais calma na pegada. */
function meioDoGalho(x: number): THREE.Vector3 {
  const u = x / CABO
  const solta = suave(x, 0.01, 0.08) * (1 - 0.5 * suave(x, 0.36, 0.44) * (1 - suave(x, 0.6, 0.64)))
  return new THREE.Vector3(
    x,
    (0.0052 * Math.sin(u * 9.1 + 0.4) + 0.0026 * Math.sin(u * 23 + 1.3) + 0.0012 * Math.sin(u * 47 + 0.5)) * solta,
    (0.0046 * Math.sin(u * 7.3 + 2.1) + 0.0022 * Math.sin(u * 19 + 0.2) + 0.0011 * Math.sin(u * 41 + 2.6)) * solta,
  )
}

/** Os eixos do galho em `x`: o rumo dele (do alto pro pé), e `lado` e `cima`, em volta. */
function eixosDoGalho(x: number) {
  const meio = meioDoGalho(x)
  const rumo = meioDoGalho(x + 0.002).sub(meioDoGalho(x - 0.002)).normalize()
  const lado = new THREE.Vector3(0, 1, 0).addScaledVector(rumo, -rumo.y).normalize()
  const cima = new THREE.Vector3().crossVectors(rumo, lado)
  return { meio, rumo, lado, cima }
}

/** O rumo de dentro pra fora do galho, no ângulo `angulo` em volta dele. */
const praFora = (e: ReturnType<typeof eixosDoGalho>, angulo: number) => e.lado.clone().multiplyScalar(Math.cos(angulo)).addScaledVector(e.cima, Math.sin(angulo))

/** O raio do galho em `x`, por cima da casca (os sulcos entram daí pra dentro). */
function raioDoGalho(x: number): number {
  const u = x / CABO
  let r = (0.0088 + 0.003 * u) * (1 + 0.06 * Math.sin(u * 31 + 0.7) + 0.035 * Math.sin(u * 71 + 2))
  // o alto alarga, segurando a cabeça
  r += 0.0034 * Math.exp(-(((x - 0.012) / 0.022) ** 2))
  // a madeira incha em volta de cada nó
  for (const no of NOS) r += 0.0018 * Math.exp(-(((x - no.x) / 0.016) ** 2))
  // e onde os tocos saem
  for (const toco of TOCOS) r += 0.0012 * Math.exp(-(((x - toco.x) / 0.012) ** 2))
  return r
}

/** O quanto a casca afunda (uma fração do raio) em `x`, no ângulo `angulo`. */
function casca(x: number, angulo: number): number {
  // as placas torcem com o veio e ondulam um pouco
  const fase = (angulo + x * TORCAO) * PLACAS + 0.9 * Math.sin(x * 38 + angulo * 2)
  const placa = 0.5 + 0.5 * Math.cos(fase)
  const qual = Math.round(fase / (Math.PI * 2))
  const naPlaca = Math.pow(placa, 0.5)
  // a racha de través: cada placa no passo dela
  const passo = 0.03 + 0.025 * acasoDe(qual)
  const t = x / passo + acasoDe(qual + 11)
  const racha = 1 - suave(Math.abs(t - Math.round(t)) * 2, 0, 0.25)
  const pedaco = acasoDe(qual * 3 + Math.round(t) * 17) - 0.5
  // as fibras: riscos finos ao longo de cada placa
  const fibra = 0.5 + 0.5 * Math.cos(fase * 3 + 1.7 * Math.sin(x * 61 + qual))
  return -0.26 * (1 - Math.pow(placa, 0.28)) - 0.13 * racha * naPlaca + 0.05 * pedaco * naPlaca - 0.035 * fibra * naPlaca
}

/** O galho: um tubo pelo meio torto, com a casca (`comCasca`) ou liso (o destaque em volta). */
function geometriaDoGalho(comCasca: boolean): THREE.BufferGeometry {
  const aoLongo = comCasca ? AO_LONGO : 48
  const emVolta = comCasca ? EM_VOLTA : 12
  const de = 0.006
  const ate = CABO - 0.002
  const posicoes: number[] = []
  for (let i = 0; i <= aoLongo; i++) {
    const x = de + ((ate - de) * i) / aoLongo
    const e = eixosDoGalho(x)
    const r = raioDoGalho(x)
    for (let j = 0; j < emVolta; j++) {
      const angulo = (j / emVolta) * Math.PI * 2
      const p = e.meio.clone().addScaledVector(praFora(e, angulo), r * (1 + (comCasca ? casca(x, angulo) : 0)))
      posicoes.push(p.x, p.y, p.z)
    }
  }
  const indices: number[] = []
  for (let i = 0; i < aoLongo; i++) {
    for (let j = 0; j < emVolta; j++) {
      const a = i * emVolta + j
      const b = i * emVolta + ((j + 1) % emVolta)
      indices.push(a, b, a + emVolta, b, b + emVolta, a + emVolta)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** A base de um enfeite do galho: x ao longo dele, y pra fora no ângulo, z de lado. */
function naCasca(x: number, angulo: number, altura: number): THREE.Matrix4 {
  const e = eixosDoGalho(x)
  const fora = praFora(e, angulo)
  const deLado = new THREE.Vector3().crossVectors(e.rumo, fora)
  return new THREE.Matrix4().makeBasis(e.rumo, fora, deLado).setPosition(e.meio.addScaledVector(fora, altura))
}

/** Um nó: o calombo comprido, a borda do olho e o miolo. */
function noDoGalho(no: (typeof NOS)[number]): THREE.BufferGeometry[] {
  const base = 0.86 * raioDoGalho(no.x)
  return [
    new THREE.SphereGeometry(0.0056, 10, 8).scale(1.7, 0.7, 1.15).applyMatrix4(naCasca(no.x, no.angulo, base)),
    new THREE.TorusGeometry(0.0033, 0.0011, 6, 14).rotateX(Math.PI / 2).scale(1.45, 1, 1).applyMatrix4(naCasca(no.x, no.angulo, base + 0.0034)),
    new THREE.SphereGeometry(0.0019, 8, 6).scale(1.4, 0.6, 1).applyMatrix4(naCasca(no.x, no.angulo, base + 0.0031)),
  ]
}

/** Um toco de galho quebrado: cresce pra fora e pro alto do galho (a ponta dele), com o colar na base, o corte torto e a
 * lasca na beira do corte. */
function tocoDeGalho(toco: (typeof TOCOS)[number]): THREE.BufferGeometry[] {
  const { comprimento: h, raio } = toco
  const pau = new THREE.CylinderGeometry(raio * 0.62, raio, h, 9, 3)
  // o corte torto: o alto desce de um lado
  const pos = pau.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > h / 2 - 1e-6) pos.setY(i, h / 2 + 0.45 * pos.getX(i))
  pau.computeVertexNormals()
  pau.translate(0, h / 2, 0)
  const lasca = new THREE.ConeGeometry(raio * 0.28, raio * 1.4, 5).translate(-raio * 0.38, h - 0.45 * raio * 0.38 + raio * 0.6, 0.0004)
  // de pé em +Y, inclinado pro alto do galho (-X) e saindo da casca
  const inclina = new THREE.Matrix4().makeRotationZ(0.62)
  const base = 0.35 * raioDoGalho(toco.x)
  const colar = new THREE.SphereGeometry(raio * 1.3, 10, 8).scale(1.2, 0.75, 1).applyMatrix4(naCasca(toco.x, toco.angulo, 0.8 * raioDoGalho(toco.x)))
  const noLugar = naCasca(toco.x, toco.angulo, base).multiply(inclina)
  return [pau.applyMatrix4(noLugar), lasca.applyMatrix4(noLugar), colar]
}

/** As voltas de uma amarra em volta do galho, de `de` a `ate`, cada uma um pouco inclinada. */
function amarra(de: number, ate: number, voltas: number): THREE.BufferGeometry[] {
  return Array.from({ length: voltas }, (_, i) => {
    const x = de + ((ate - de) * (i + 0.5)) / voltas
    const e = eixosDoGalho(x)
    const volta = new THREE.TorusGeometry(raioDoGalho(x) + 0.0013, 0.0022, 5, 16).rotateY(Math.PI / 2).rotateZ(0.12 * (i % 2 ? 1 : -1))
    return volta.applyMatrix4(new THREE.Matrix4().makeBasis(e.rumo, e.lado, e.cima).setPosition(e.meio))
  })
}

/** A cabeça de osso: o nó no alto do cabo, os chifres curvos pra trás e pra cima, e as pontas em volta. */
function geometriasDaCabeca(): THREE.BufferGeometry[] {
  const chifre = (comprimento: number, raio: number, direcao: THREE.Vector3, curva: THREE.Vector3, de: THREE.Vector3) => {
    const pontos = Array.from({ length: 6 }, (_, i) => {
      const t = i / 5
      return de.clone().addScaledVector(direcao, comprimento * t).addScaledVector(curva, comprimento * 0.35 * t * t)
    })
    const tubo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), 10, raio, 6, false)
    // afinando até a ponta: encolhe cada anel pelo quanto ele já andou
    const pos = tubo.attributes.position as THREE.BufferAttribute
    const centro = new THREE.Vector3()
    const v = new THREE.Vector3()
    const curvaDoTubo = new THREE.CatmullRomCurve3(pontos)
    for (let i = 0; i < pos.count; i++) {
      const anel = Math.floor(i / 7)
      const t = anel / 10
      curvaDoTubo.getPointAt(Math.min(1, t), centro)
      v.fromBufferAttribute(pos, i).sub(centro).multiplyScalar(1 - 0.85 * t).add(centro)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    return tubo
  }
  return [
    // o nó, um pouco achatado
    new THREE.SphereGeometry(0.02, 12, 10).scale(1.25, 0.95, 1.1).translate(0.006, 0, 0.004),
    // os dois chifres grandes, pra trás (-X) e saindo pros lados da lâmina
    chifre(0.06, 0.0072, new THREE.Vector3(-1, 0.25, -0.35).normalize(), new THREE.Vector3(0.2, 0.6, 0.6), new THREE.Vector3(-0.004, 0.008, -0.004)),
    chifre(0.06, 0.0072, new THREE.Vector3(-1, -0.25, -0.35).normalize(), new THREE.Vector3(0.2, -0.6, 0.6), new THREE.Vector3(-0.004, -0.008, -0.004)),
    // as pontas menores: uma pra cima do dorso da lâmina e duas atrás
    chifre(0.03, 0.0045, new THREE.Vector3(-0.6, 0, 1).normalize(), new THREE.Vector3(-0.6, 0, 0), new THREE.Vector3(-0.008, 0, 0.012)),
    chifre(0.028, 0.004, new THREE.Vector3(-0.3, 0.5, -1).normalize(), new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0.004, 0.006, -0.014)),
    chifre(0.028, 0.004, new THREE.Vector3(-0.3, -0.5, -1).normalize(), new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0.004, -0.006, -0.014)),
  ]
}

/** A foice no expositor, como na imagem: o cabo deitado com a cabeça à esquerda e a lâmina descendo dela e curvando
 * pro lado do cabo; inclinada, a cabeça em cima, pra caber melhor no cartão. */
export function foiceSozinha(materiais: Record<Papel, THREE.Material>): THREE.Object3D {
  const foice = new THREE.Group()
  for (const { geo, papel } of pecasDaFoice()) foice.add(new THREE.Mesh(geo, materiais[papel]))
  // o cabo pra direita (X), a lâmina pra baixo (Z do referencial vira -Y) e a grossura pra câmera
  foice.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)))
  const grupo = new THREE.Group()
  grupo.add(foice)
  grupo.rotation.z = -0.55
  return grupo
}

let foiceJunta: Map<Papel, THREE.BufferGeometry> | null = null

/** A foice fora do esqueleto (no referencial dela), nas cores da peça, com uma malha por papel: a do golpe. */
export function foiceSolta(materiais: Record<Papel, THREE.Material>): THREE.Group {
  if (!foiceJunta) {
    const porPapel = new Map<Papel, THREE.BufferGeometry[]>()
    for (const { geo, papel } of pecasDaFoice()) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone()
      if (g.getAttribute('uv')) g.deleteAttribute('uv')
      porPapel.set(papel, [...(porPapel.get(papel) ?? []), g])
    }
    foiceJunta = new Map([...porPapel].map(([papel, geos]) => [papel, mergeGeometries(geos) as THREE.BufferGeometry]))
  }
  const grupo = new THREE.Group()
  for (const [papel, geo] of foiceJunta) {
    const malha = new THREE.Mesh(geo, materiais[papel])
    malha.castShadow = true
    grupo.add(malha)
  }
  return grupo
}

/** As geometrias juntas numa só, sem o que não seja a posição e a normal. */
function juntar(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const so = geos.map((geo) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    for (const nome of Object.keys(g.attributes)) if (nome !== 'position' && nome !== 'normal') g.deleteAttribute(nome)
    return g
  })
  return mergeGeometries(so) as THREE.BufferGeometry
}

/** O pé do galho: a tampa. */
const tampaDoPe = () => {
  const x = CABO - 0.004
  const r = raioDoGalho(x)
  const e = eixosDoGalho(x)
  return new THREE.CylinderGeometry(r + 0.0008, r + 0.002, 0.012, 12).rotateZ(-Math.PI / 2).applyMatrix4(new THREE.Matrix4().makeBasis(e.rumo, e.lado, e.cima).setPosition(e.meio))
}
const amarras = () => [...amarra(0.03, 0.068, 7), ...amarra(0.088, 0.1, 2), ...amarra(0.57, 0.605, 6)]

let pecasProntas: PecaDaFoice[] | null = null

/** A foice inteira, no referencial dela: uma geometria por papel (o galho com os nós e os tocos, as amarras, a cabeça
 * com a lâmina e a tampa, o fio), pra cada uma ser uma malha só na peça vestida. */
export function pecasDaFoice(): PecaDaFoice[] {
  if (pecasProntas) return pecasProntas
  const { corpo, fio } = geometriasDaLamina()
  for (const geo of [corpo, fio]) if (!geo.index) geo.computeVertexNormals()
  pecasProntas = [
    { geo: juntar([geometriaDoGalho(true), ...NOS.flatMap(noDoGalho), ...TOCOS.flatMap(tocoDeGalho)]), papel: 'palha' },
    { geo: juntar(amarras()), papel: 'detalhe' },
    { geo: juntar([tampaDoPe(), ...geometriasDaCabeca(), corpo]), papel: 'armadura' },
    { geo: juntar([fio]), papel: 'lamina' },
  ]
  return pecasProntas
}

// --- o destaque (pedido do usuário, 15/12) -----------------------------------------------------------------------
// Quando a foice vai ser usada (o golpe dela, ou uma habilidade com ela na mão), um contorno de luz em volta dela toda,
// na cor da peça: duas cascas da foice estufadas pra fora (`ESTUFA`), desenhadas só do lado de dentro e somadas à luz
// da cena. A foice, na frente, esconde o meio delas, e sobra o contorno: fino e forte perto dela, largo e fraco por fora.
// As cascas saem da foice lisa (o galho sem a casca, com os tocos, as amarras, a cabeça e a lâmina), com as normais
// juntas em cada ponto, pra estufar sem abrir.

const ESTUFA = [0.005, 0.017] as const
let cascasProntas: THREE.BufferGeometry[] | null = null

function cascasDoDestaque(): THREE.BufferGeometry[] {
  if (cascasProntas) return cascasProntas
  const lisa = juntar([geometriaDoGalho(false), ...TOCOS.flatMap(tocoDeGalho), ...amarras(), tampaDoPe(), ...geometriasDaCabeca(), geometriasDaLamina().inteira])
  lisa.deleteAttribute('normal')
  const junta = mergeVertices(lisa, 1e-5)
  junta.computeVertexNormals()
  cascasProntas = ESTUFA.map((estufa) => {
    const casca = junta.clone()
    const pos = casca.attributes.position as THREE.BufferAttribute
    const normal = casca.attributes.normal as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) + normal.getX(i) * estufa, pos.getY(i) + normal.getY(i) * estufa, pos.getZ(i) + normal.getZ(i) * estufa)
    return casca
  })
  return cascasProntas
}

export interface DestaqueDaFoice {
  /** As cascas, no referencial da foice. */
  grupo: THREE.Group
  /** A força (0 some; 1 é o de sempre; acima, os pulsos) na hora `agora` (ms): a casca de dentro treme em dois e a de fora
   * pulsa devagar. */
  acender(forca: number, agora: number): void
  descartar(): void
}

/** O destaque em volta da foice, na cor `cor`. As geometrias são feitas uma vez; os materiais, um par por destaque. */
export function destaqueDaFoice(cor: THREE.ColorRepresentation): DestaqueDaFoice {
  const [fina, larga] = cascasDoDestaque()
  const base = new THREE.Color(cor)
  const material = (c: THREE.Color) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false })
  const perto = material(base.clone().lerp(new THREE.Color(0xffffff), 0.45))
  const longe = material(base)
  const grupo = new THREE.Group()
  for (const [geo, mat] of [
    [fina, perto],
    [larga, longe],
  ] as const) {
    const malha = new THREE.Mesh(geo, mat)
    malha.frustumCulled = false
    grupo.add(malha)
  }
  grupo.visible = false
  return {
    grupo,
    acender(forca, agora) {
      grupo.visible = forca > 0.01
      if (!grupo.visible) return
      // em dois: um desenho a cada 83 ms
      const treme = 0.86 + 0.14 * acasoDe(Math.floor(agora / 83))
      perto.opacity = Math.min(1, 0.9 * forca * treme)
      longe.opacity = Math.min(0.7, 0.42 * forca * (0.8 + 0.2 * Math.sin(agora / 140)))
    },
    descartar() {
      grupo.removeFromParent()
      perto.dispose()
      longe.dispose()
    },
  }
}
