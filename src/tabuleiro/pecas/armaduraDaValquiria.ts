import * as THREE from 'three'
import { LADOS, lerp, naSuperficie, placa, raioDoTronco, TRONCO, tubo, v3, VOLTA, type Osso, type Papel, type PedacoDaArmadura } from './armaduraDoTirano'
import {
  aoLongoDeU,
  aoLongoDeV,
  caixa,
  cano,
  cintaNoTronco,
  cupula,
  emVoltaDaCanela,
  emVoltaDaCoxa,
  emVoltaDoBraco,
  naCoxa,
  noTronco,
  orientado,
  PESCOCO,
  pontoDoPainel,
  punho,
  rebite,
  uDeCimaDoBraco,
  volta,
  Y_DA_MAO,
} from './formasDeArmadura'

// A armadura da Valquíria (pedido do usuário, 25/12: "Adicione a skin de Valkiria ao jogo"; o desenho é nosso, a
// guerreira alada das lendas nórdicas, sem nada de outro jogo ou filme). Neutra como as outras: lembra a valquíria pelas
// asas e pelas penas, não por um corpo. O elmo prateado de rosto aberto, com o nasal, as bochechas, a faixa dourada com o
// entrelaçado, a pedra na testa, a nuca de duas lâminas, as asas grandes nas têmporas e a gola de pano; as ombreiras de
// três lâminas com a beira recortada em pontas de pena e o leque dourado; os braçais com as runas acesas e as penas em pé
// perto do cotovelo, e a manopla; a couraça de escamas com o peito liso, o emblema alado e as asas recolhidas nas costas,
// o cinto da fivela redonda e a saia de lâminas em pena sobre a túnica; os coxotes de escamas e a joelheira com a asinha;
// as grevas com a pena dourada, as asinhas no tornozelo e os sapatos de lâminas. O manto de penas é a parte `capa`
// (capa.ts, `valquiria`). As cores são os papéis: o metal na armadura; os frisos, as hastes e os enfeites na coroa; o pano
// no detalhe; o couro na palha; as pedras e as runas no brilho; o entrelaçado no vidro; os rebites na lâmina.

type Geo = THREE.BufferGeometry
type Ponto = (u: number, v: number, mais?: number) => THREE.Vector3
const naCabeca = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Head' })
const suave = THREE.MathUtils.smoothstep

/** Um fio leve (cinco lados), pras beiras compridas. */
const beira = (pontos: THREE.Vector3[], raio: number, fechado = false) => tubo(pontos, () => raio, { lados: 5, passos: Math.max(8, Math.round(pontos.length * 1.5)), fechado })

/** A volta pela beira de uma placa (u em cima e embaixo, v dos lados), pro friso. */
const contorno = (p: Ponto, nu: number, nv: number, mais = 0.001) => [
  ...aoLongoDeU(p, 0, nu, mais),
  ...aoLongoDeV(p, 1, nv, mais).slice(1),
  ...aoLongoDeU(p, 1, nu, mais, 1, 0).slice(1),
  ...aoLongoDeV(p, 0, nv, mais, 1, 0).slice(1),
]

/** A normal pra fora de uma superfície num ponto, conferida contra um centro de dentro. */
function normalPraFora(p: Ponto, u: number, v: number, dentro: THREE.Vector3) {
  const s = naSuperficie((uu, vv) => p(uu, vv), u, v)
  if (s.n.dot(s.p.clone().sub(dentro)) < 0) s.n.negate()
  return s
}

// --- as penas ----------------------------------------------------------------------------------------
/** A meia largura da pena ao longo dela (0 na raiz, 1 na ponta): fina na raiz, cheia no meio, redonda na ponta. */
const perfilDaPena = (t: number) => Math.max(0.08, (Math.sqrt(t) * Math.sqrt(Math.max(0, 1 - t ** 4))) / 0.72)

interface FeitioDaPena {
  /** O quanto a ponta levanta pra fora. */
  ergue?: number
  /** O quanto a ponta vira de lado. */
  curva?: number
  espessura?: number
}

/** Uma pena: a lâmina da raiz (`base`) ao longo de `rumo`, deitada no plano de normal `normal`, com a meia largura
 * `largura`, a quilha no meio (as duas metades caem um pouco) e a ponta levantada; e a haste por cima, no papel
 * `haste` (sem ele, só a lâmina). */
function pena(base: THREE.Vector3, rumo: THREE.Vector3, normal: THREE.Vector3, comprimento: number, largura: number, papel: Papel, haste?: Papel, feitio: FeitioDaPena = {}): [Geo, Papel][] {
  const { ergue = 0, curva = 0, espessura = 0.0014 } = feitio
  const d = rumo.clone().normalize()
  const n = normal.clone().addScaledVector(d, -normal.dot(d)).normalize()
  const w = new THREE.Vector3().crossVectors(n, d)
  const em = (t: number, lado: number, mais = 0) => {
    const meia = largura * perfilDaPena(t)
    return base
      .clone()
      .addScaledVector(d, comprimento * t)
      .addScaledVector(w, meia * lado + curva * comprimento * t * t)
      .addScaledVector(n, ergue * t * t - Math.abs(lado) * meia * 0.2 + mais)
  }
  const pedacos: [Geo, Papel][] = [[placa(10, 2, (u, v) => em(u, 2 * v - 1), espessura), papel]]
  if (haste) pedacos.push([beira(Array.from({ length: 6 }, (_, i) => em(lerp(0.02, 0.86, i / 5), 0, 0.0008)), Math.max(0.0005, largura * 0.09)), haste])
  return pedacos
}

/** Uma asa aberta, num plano: o braço dourado sobe da raiz pra trás (`atras`) e pra cima (`cima`), curvando, e as penas
 * saem dele em leque (as da ponta mais compridas e mais pra cima), com uma fileira de penas curtas por cima, perto do
 * braço. As penas ficam viradas pra `fora`; `tamanho` é a altura do braço. */
function asa(raiz: THREE.Vector3, atras: THREE.Vector3, cima: THREE.Vector3, fora: THREE.Vector3, tamanho: number, penas = 9): [Geo, Papel][] {
  const x = atras.clone().normalize()
  const y = cima.clone().addScaledVector(x, -cima.dot(x)).normalize()
  const n = new THREE.Vector3().crossVectors(x, y)
  if (n.dot(fora) < 0) n.negate()
  const braco = (t: number) =>
    raiz
      .clone()
      .addScaledVector(x, tamanho * (0.08 * t + 0.4 * t * t))
      .addScaledVector(y, tamanho * (0.95 * t - 0.1 * t * t))
      .addScaledVector(n, tamanho * 0.06 * Math.sin(Math.PI * t))
  const rumoEm = (angulo: number) => x.clone().multiplyScalar(Math.cos(angulo)).addScaledVector(y, Math.sin(angulo))
  const pedacos: [Geo, Papel][] = []
  for (let k = 0; k < penas; k++) {
    const t = lerp(0.12, 1, k / (penas - 1))
    const comprimento = tamanho * lerp(0.55, 0.85, t)
    pedacos.push(...pena(braco(t).addScaledVector(n, 0.0011 * k), rumoEm(lerp(-0.6, 0.5, t)), n, comprimento, comprimento * 0.17, 'armadura', 'coroa', { ergue: comprimento * 0.05 }))
  }
  // as cobertas: curtas, por cima da raiz das grandes
  for (let k = 0; k < penas - 1; k++) {
    const t = lerp(0.18, 0.95, k / (penas - 2))
    const comprimento = tamanho * lerp(0.26, 0.36, t)
    pedacos.push(...pena(braco(t).addScaledVector(n, 0.0011 * penas + 0.0018 + 0.0008 * k), rumoEm(lerp(-0.45, 0.45, t)), n, comprimento, comprimento * 0.24, 'armadura', undefined, { ergue: comprimento * 0.06 }))
  }
  const noBraco = Array.from({ length: 9 }, (_, i) => braco(i / 8).addScaledVector(n, 0.0011 * penas + 0.0045))
  pedacos.push([tubo(noBraco, (t) => tamanho * lerp(0.03, 0.012, t), { lados: 6, passos: 16 }), 'coroa'])
  return pedacos
}

// --- as escamas --------------------------------------------------------------------------------------
/** O contorno de uma escama em (x, t): x de -1 a 1 na largura, t de 0 (o alto) a 1 (a ponta da barra redonda). */
const CONTORNO_DA_ESCAMA: [number, number][] = [
  [-1, 0],
  [-1, 0.5],
  ...Array.from({ length: 7 }, (_, i): [number, number] => {
    const t = Math.PI + ((i + 1) / 8) * Math.PI
    return [Math.cos(t), 0.5 - 0.5 * Math.sin(t)]
  }),
  [1, 0.5],
  [1, 0],
]

interface Escamado {
  /** O alto da primeira fileira e o mais baixo que a barra da última chega. */
  alto: number
  baixo: number
  /** Quantas escamas cabem entre `de` e `ate` (o ângulo; sem eles, a volta inteira). */
  porFileira: number
  /** A altura de cada escama; cada fileira desce `passo` dela. */
  altura: number
  de?: number
  ate?: number
  passo?: number
}

/** Escamas sobrepostas em fileiras, cada fileira meia escama deslocada da de cima: `ponto` dá a superfície no ângulo `a`
 * e na altura `y`, com `mais` de folga. Cada escama é uma face só, deitada por cima de uma placa: o alto reto (fica
 * embaixo da fileira de cima), os lados, a barra redonda levantada e a quilha no meio. Leve: umas dez faces por escama. */
function escamas(ponto: (a: number, y: number, mais: number) => THREE.Vector3, { alto, baixo, porFileira, altura, de = -Math.PI, ate = Math.PI, passo = 0.62 }: Escamado): Geo {
  const posicoes: number[] = []
  const largura = (ate - de) / porFileira
  const daVolta = Math.abs(ate - de - VOLTA) < 1e-6
  for (let fileira = 0, yAlto = alto; yAlto - altura >= baixo - 1e-6; fileira++, yAlto -= altura * passo) {
    for (let k = 0; k <= porFileira; k++) {
      const a0 = de + (k + (fileira % 2 ? 0 : 0.5)) * largura
      if (daVolta ? k === porFileira : a0 < de + largura * 0.25 || a0 > ate - largura * 0.25) continue
      const em = (x: number, t: number) => ponto(a0 + x * largura * 0.56, yAlto - t * altura, 0.0006 + 0.0024 * t + 0.0008 * (1 - Math.abs(x)))
      const centro = em(0, 0.42)
      const fora = ponto(a0, yAlto - altura * 0.42, 0.01).sub(ponto(a0, yAlto - altura * 0.42, 0))
      for (let i = 0; i < CONTORNO_DA_ESCAMA.length; i++) {
        let b = em(...CONTORNO_DA_ESCAMA[i])
        let c = em(...CONTORNO_DA_ESCAMA[(i + 1) % CONTORNO_DA_ESCAMA.length])
        if (b.clone().sub(centro).cross(c.clone().sub(centro)).dot(fora) < 0) [b, c] = [c, b]
        posicoes.push(centro.x, centro.y, centro.z, b.x, b.y, b.z, c.x, c.y, c.z)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geo.computeVertexNormals()
  return geo
}

/** As linhas de uma runa, em (p, q): p de 0 a 1 no comprimento, q de -1 a 1 na largura. */
const RUNAS: [number, number, number, number][][] = [
  // a seta (ᛏ)
  [
    [0, 0, 1, 0],
    [1, 0, 0.62, -0.7],
    [1, 0, 0.62, 0.7],
  ],
  // os galhos pra cima (ᛉ)
  [
    [0, 0, 1, 0],
    [0.45, 0, 1, -0.7],
    [0.45, 0, 1, 0.7],
  ],
  // o raio (ᛊ)
  [
    [1, -0.55, 0.62, 0.55],
    [0.62, 0.55, 0.38, -0.55],
    [0.38, -0.55, 0, 0.55],
  ],
]

// --- a cabeça ----------------------------------------------------------------------------------------
const ELMO = { centro: 0.705, raio: 0.087, faixa: 0.729 }

/** O elmo de rosto aberto. Recebe a boca do chapéu da peça ([y, raio]): o alto abre nela, pra o que diz qual peça é sair
 * por ali; sem ela (o expositor), fecha. A casca desce nas bochechas e na nuca e deixa o rosto aberto, com o nasal no
 * meio; a faixa dourada da testa com o entrelaçado escuro e a pedra no losango; a crista baixa; as asas grandes nas
 * têmporas; a nuca de duas lâminas e a gola de pano, no osso do pescoço. */
export function elmoDaValquiria(boca?: [number, number]): PedacoDaArmadura[] {
  const c = cupula(boca, { centro: ELMO.centro, raio: ELMO.raio, fechada: 0.095, abreEmbaixo: -0.1 })
  // a borda de baixo: logo acima dos olhos na frente, descendo nas bochechas e mais um pouco na nuca
  const baixo = (a: number) => lerp(0.721, 0.646, suave(Math.abs(a), 0.48, 0.8)) - 0.017 * suave(Math.abs(a), 1.3, 2.9)
  // a crista baixa, na frente e atrás, só acima da faixa
  const crista = (a: number, y: number) =>
    0.0024 * (Math.exp(-((a / 0.09) ** 2)) + Math.exp(-(((Math.abs(a) - Math.PI) / 0.09) ** 2))) * suave(y, ELMO.faixa + 0.004, ELMO.faixa + 0.014)
  const naCasca = (a: number, y: number, mais = 0) => {
    const r = c.raioEm(y) + crista(a, y) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  const casca: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    return naCasca(a, lerp(baixo(a), c.yDoAlto, v), mais)
  }
  const pedacos: PedacoDaArmadura[] = [naCabeca(placa(96, 18, casca, 0.0045, true), 'armadura')]
  pedacos.push(naCabeca(beira(volta(casca, 0, 120, 0.0014), 0.0024, true), 'coroa'))
  if (boca) pedacos.push(naCabeca(beira(volta(casca, 1, 48, 0.001), 0.002, true), 'coroa'))

  // a faixa da testa, dourada, com o entrelaçado escuro (duas ondas cruzando) e a pedra no losango da frente
  pedacos.push(naCabeca(placa(96, 1, (u, v) => naCasca((u - 0.5) * VOLTA, lerp(ELMO.faixa - 0.0055, ELMO.faixa + 0.0055, v), 0.0018), 0.002, true), 'coroa'))
  for (const fase of [0, Math.PI]) {
    const onda = Array.from({ length: 160 }, (_, i) => {
      const a = (i / 160 - 0.5) * VOLTA
      return naCasca(a, ELMO.faixa + 0.0031 * Math.sin(a * 12 + fase), 0.0024)
    })
    pedacos.push(naCabeca(tubo(onda, () => 0.0007, { lados: 4, passos: 200, fechado: true }), 'vidro'))
  }
  {
    const p = naCasca(0, ELMO.faixa, 0.0032)
    pedacos.push(
      naCabeca(orientado(new THREE.CylinderGeometry(0.0105, 0.0105, 0.003, 4).rotateX(Math.PI / 2), p, v3(1, 0, 0), v3(0, 0, 1)), 'coroa'),
      naCabeca(orientado(new THREE.SphereGeometry(0.0056, 10, 6).scale(1, 1, 0.55), p.clone().add(v3(0, 0, 0.0016)), v3(1, 0, 0), v3(0, 0, 1)), 'brilho'),
    )
  }

  // o nasal: da faixa até a ponta do nariz, mais largo em cima e um pouco pra frente embaixo, com a beira e o rebite
  const nasal: Ponto = (u, v, mais = 0) => {
    const y = lerp(0.664, ELMO.faixa - 0.004, v)
    const a = (u - 0.5) * 2 * lerp(0.048, 0.072, v)
    const r = c.raioEm(y) + 0.0012 + 0.0028 * (1 - v) ** 2 + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push(naCabeca(placa(4, 10, nasal, 0.003), 'armadura'), naCabeca(beira(contorno(nasal, 4, 10), 0.0013, true), 'coroa'))
  pedacos.push(naCabeca(rebite(nasal(0.5, 0.78, 0.0012), 0.0019), 'lamina'))

  for (const [s] of LADOS) {
    // os rebites da beira da bochecha e a pena dourada deitada nela
    for (const y of [0.662, 0.68, 0.698]) pedacos.push(naCabeca(rebite(naCasca(s * 0.9, y, 0.0012), 0.0018), 'lamina'))
    {
      const a = s * 1.12
      const base = naCasca(a, 0.712, 0.0016)
      const fora = v3(Math.sin(a), 0, Math.cos(a))
      const atras = v3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(s)
      for (const [geo, papel] of pena(base, v3(0, -1, 0).addScaledVector(atras, 0.55), fora, 0.042, 0.0068, 'coroa', undefined, { ergue: 0.0035 })) pedacos.push(naCabeca(geo, papel))
    }
    // a asa da têmpora: grande, subindo pra trás, com a roseta dourada e a pedra na raiz
    {
      const a = s * 1.57
      const fora = v3(Math.sin(a), 0, Math.cos(a))
      // pra trás e aberta pra fora: de frente, a asa mostra as penas, não o fio
      const atras = v3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(s * Math.cos(0.6)).addScaledVector(fora, Math.sin(0.6))
      const raiz = naCasca(a, ELMO.faixa - 0.002, 0.004)
      for (const [geo, papel] of asa(raiz, atras, v3(0, 1, 0).addScaledVector(fora, 0.28), fora, 0.1)) pedacos.push(naCabeca(geo, papel))
      pedacos.push(
        naCabeca(orientado(new THREE.CylinderGeometry(0.0115, 0.0115, 0.003, 16).rotateX(Math.PI / 2), raiz.clone().addScaledVector(fora, 0.0105), atras, fora), 'coroa'),
        naCabeca(orientado(new THREE.TorusGeometry(0.0098, 0.0012, 4, 16), raiz.clone().addScaledVector(fora, 0.0122), atras, fora), 'coroa'),
        naCabeca(orientado(new THREE.SphereGeometry(0.0058, 10, 6).scale(1, 1, 0.55), raiz.clone().addScaledVector(fora, 0.0125), atras, fora), 'brilho'),
      )
    }
  }

  // a nuca: duas lâminas abrindo pra baixo, atrás, com a beira dourada (no osso do pescoço: embaixo seguem o peito)
  for (const [k, [y0, y1]] of [
    [0.638, 0.618],
    [0.625, 0.606],
  ].entries()) {
    const lamina: Ponto = (u, v, mais = 0) => {
      const a = Math.PI + (u - 0.5) * 2 * 1.3
      const y = lerp(y1, y0, v)
      const r = c.raioEm(y) + 0.003 + k * 0.0032 + (y0 - y) * 0.4 + mais
      return v3(Math.sin(a) * r, y, Math.cos(a) * r)
    }
    pedacos.push({ geo: placa(20, 2, lamina, 0.003), papel: 'armadura', osso: PESCOCO }, { geo: beira(aoLongoDeU(lamina, 0, 24, 0.0012), 0.0017), papel: 'coroa', osso: PESCOCO })
  }

  // a gola de pano em volta do pescoço, com as dobras e o friso dourado em cima
  const raioDaGola = (y: number) => (y <= 0.612 ? raioDoTronco(y) + 0.011 : lerp(raioDoTronco(0.612) + 0.011, 0.077, Math.min(1, (y - 0.612) / 0.024)))
  const gola: Ponto = (u, v, mais = 0) => {
    const a = (u - 0.5) * VOLTA
    const y = lerp(0.598, 0.636, v)
    const r = raioDaGola(y) + 0.0014 * Math.sin(a * 14) * (1 - v * 0.5) + mais
    return v3(Math.sin(a) * r, y, Math.cos(a) * r)
  }
  pedacos.push({ geo: placa(56, 5, gola, 0.003, true), papel: 'detalhe', osso: PESCOCO }, { geo: beira(volta(gola, 1, 56, 0.0012), 0.0017, true), papel: 'coroa', osso: PESCOCO })
  return pedacos
}

// --- os ombros ---------------------------------------------------------------------------------------
/** Um ponto da ombreira: a calota com o polo virado pra cima e pra fora (u dá a volta no polo; v vai dele até a
 * borda). Fica em pé por fora do braço caído. */
function naOmbreira(s: 1 | -1, u: number, v: number, raio: number): THREE.Vector3 {
  const inclina = 0.55
  const polo = v3(s * Math.sin(inclina), Math.cos(inclina), 0)
  const fora = v3(s * Math.cos(inclina), -Math.sin(inclina), 0)
  const t = v * 1.75
  const f = u * VOLTA
  const d = polo
    .multiplyScalar(Math.cos(t))
    .addScaledVector(fora, Math.sin(t) * Math.cos(f))
    .add(v3(0, 0, s * Math.sin(t) * Math.sin(f) * 1.1))
  return v3(s * 0.112, 0.566, 0).addScaledVector(d, raio)
}

/** As ombreiras: a placa de cima e duas lâminas por baixo, com a beira recortada em nove pontas de pena, o friso dourado
 * e os rebites; o leque de três penas douradas com a pedra na raiz, virado pra frente e pra fora; e a placa do braço em
 * duas lâminas (no osso do braço). */
export function ombreirasDaValquiria(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const noOmbro = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Shoulder`, lado: s })
    const pedacos: PedacoDaArmadura[] = []
    const centro = v3(s * 0.112, 0.566, 0)
    const pontas = (u: number) => (0.5 + 0.5 * Math.cos(u * VOLTA * 9)) ** 1.5
    const LAMINAS: [number, number, number, number][] = [
      [0, 0.6, 0.061, 0],
      [0.52, 0.8, 0.0638, 0.09],
      [0.72, 0.98, 0.0666, 0.1],
    ]
    let principal: Ponto | null = null
    for (const [k, [v0, v1, r0, fundo]] of LAMINAS.entries()) {
      const lamina: Ponto = (u, vv, mais = 0) => naOmbreira(s, u, lerp(v0, v1 + fundo * pontas(u), vv), r0 + 0.006 * vv + mais)
      if (k === 0) principal = lamina
      pedacos.push(noOmbro(placa(k ? 72 : 36, k ? 4 : 10, lamina, 0.0038, true), 'armadura'), noOmbro(beira(volta(lamina, 1, k ? 108 : 48, 0.001), 0.0019, true), 'coroa'))
      if (k) for (let i = 0; i < 9; i++) pedacos.push(noOmbro(rebite(lamina(i / 9 + 1 / 18, 0.35, 0.0011), 0.0017), 'lamina'))
    }
    // o leque: três penas douradas descendo da pedra, abertas
    if (principal) {
      const uDoLeque = s > 0 ? 0.11 : 0.89
      const meio = normalPraFora(principal, uDoLeque, 0.32, centro)
      const desce = principal(uDoLeque, 0.62).sub(principal(uDoLeque, 0.32)).normalize()
      const deLado = new THREE.Vector3().crossVectors(meio.n, desce)
      const raiz = meio.p.clone().addScaledVector(meio.n, 0.0015)
      for (const [angulo, comprimento] of [
        [-0.5, 0.03],
        [0, 0.035],
        [0.5, 0.03],
      ]) {
        const rumo = desce.clone().multiplyScalar(Math.cos(angulo)).addScaledVector(deLado, Math.sin(angulo))
        for (const [geo, papel] of pena(raiz, rumo, meio.n, comprimento, 0.0058, 'coroa', undefined, { ergue: 0.004 })) pedacos.push(noOmbro(geo, papel))
      }
      pedacos.push(
        noOmbro(orientado(new THREE.TorusGeometry(0.0062, 0.0013, 4, 14), raiz.clone().addScaledVector(meio.n, 0.0016), desce, meio.n), 'coroa'),
        noOmbro(orientado(new THREE.SphereGeometry(0.0054, 10, 6).scale(1, 1, 0.55), raiz.clone().addScaledVector(meio.n, 0.0016), desce, meio.n), 'brilho'),
      )
    }

    // a manga de pano por baixo (o braço nu aparecia entre a ombreira e o braçal) e a placa do braço, em duas lâminas,
    // com os anéis dourados
    const noBraco = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Arm`, lado: s })
    pedacos.push(noBraco(punho(s, 0.118, 0.243, 0.0385, 0.0395, { espessura: 0.002, nu: 20, nv: 4 }), 'detalhe'))
    for (const [x0, x1, r] of [
      [0.15, 0.192, 0.0435],
      [0.188, 0.232, 0.0455],
    ]) {
      pedacos.push(noBraco(punho(s, x0, x1, r, r + 0.001, { espessura: 0.0035, nu: 22, nv: 3 }), 'armadura'))
      pedacos.push(noBraco(beira(Array.from({ length: 22 }, (_, i) => emVoltaDoBraco(s, x1, r + 0.0012, i / 22)), 0.0017, true), 'coroa'))
    }
    return pedacos
  })
}

// --- as mãos -----------------------------------------------------------------------------------------
/** Os braçais: o cano de placa com os anéis dourados, a faixa escura em cima com as três runas acesas, as três penas em
 * pé perto do cotovelo (caído, o braço as leva pra fora e pra cima, como asas) e a concha do cotovelo; a manopla de
 * punho largo com a beira dourada e as lâminas no dorso da mão, com os nós dourados. A mão de sempre continua por baixo. */
export function bracaisDaValquiria(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel, osso = `${lado}ForeArm`): PedacoDaArmadura => ({ geo, papel, osso, lado: s })
    const cima = uDeCimaDoBraco(s)
    const raioEm = (x: number) => lerp(0.041, 0.045, (0.335 - x) / (0.335 - 0.245))
    const pedacos: PedacoDaArmadura[] = [
      daqui(punho(s, 0.335, 0.245, 0.041, 0.045, { espessura: 0.0035, nu: 24, nv: 6 }), 'armadura'),
      // a manga de pano continua por dentro do braçal (pela boca dele aparecia o braço nu)
      daqui(punho(s, 0.33, 0.238, 0.0365, 0.0385, { espessura: 0.002, nu: 18, nv: 3 }), 'detalhe'),
    ]
    for (const x of [0.335, 0.245]) pedacos.push(daqui(beira(Array.from({ length: 24 }, (_, i) => emVoltaDoBraco(s, x, raioEm(x) + 0.0012, i / 24)), 0.002, true), 'coroa'))
    // a faixa escura em cima e as runas acesas nela
    const meiaFaixa = 0.0075 / (VOLTA * 0.043)
    const faixa: Ponto = (u, v, mais = 0) => {
      const x = lerp(0.322, 0.256, v)
      return emVoltaDoBraco(s, x, raioEm(x) + 0.0007 + mais, cima + (u - 0.5) * 2 * meiaFaixa)
    }
    pedacos.push(daqui(placa(4, 6, faixa, 0.0012), 'vidro'))
    RUNAS.forEach((linhas, k) => {
      const x0 = lerp(0.313, 0.265, k / (RUNAS.length - 1))
      const naRuna = (p: number, q: number) => {
        const x = x0 + (p - 0.5) * 0.015
        return emVoltaDoBraco(s, x, raioEm(x) + 0.0016, cima + q * meiaFaixa * 0.62)
      }
      for (const [p0, q0, p1, q1] of linhas) {
        const de = naRuna(p0, q0)
        const ate = naRuna(p1, q1)
        const fora = de.clone().sub(v3(de.x, Y_DA_MAO, 0)).normalize()
        const deLado = new THREE.Vector3().crossVectors(fora, ate.clone().sub(de)).normalize().multiplyScalar(0.00055)
        pedacos.push(daqui(placa(1, 1, (u, v) => de.clone().lerp(ate, u).addScaledVector(deLado, 2 * v - 1), 0.0006), 'brilho'))
      }
    })
    // as três penas em pé, perto do cotovelo, abertas pra trás
    for (const [k, [angulo, comprimento]] of [
      [0.3, 0.046],
      [0.58, 0.041],
      [0.86, 0.035],
    ].entries()) {
      const base = emVoltaDoBraco(s, 0.262 - k * 0.006, raioEm(0.262) - 0.002, cima)
      const rumo = v3(-s * Math.cos(angulo), Math.sin(angulo), 0)
      for (const [geo, papel] of pena(base, rumo, v3(0, 0, 1), comprimento, 0.0072, 'armadura', 'coroa', { ergue: 0.002 + k * 0.001, espessura: 0.0016 })) pedacos.push(daqui(geo, papel))
    }
    // a concha do cotovelo
    {
      const atras = s > 0 ? 0 : 1
      const eixo = v3(s * 0.236, Y_DA_MAO, 0)
      const ponta = emVoltaDoBraco(s, 0.236, 0.045, atras)
      const fora = ponta.clone().sub(eixo).setX(0).normalize()
      pedacos.push(
        daqui(orientado(new THREE.SphereGeometry(0.019, 14, 7, 0, VOLTA, 0, Math.PI / 2).rotateX(Math.PI / 2), ponta, v3(1, 0, 0), fora), 'armadura'),
        daqui(orientado(new THREE.TorusGeometry(0.019, 0.0016, 5, 18), ponta, v3(1, 0, 0), fora), 'coroa'),
        daqui(rebite(ponta.clone().addScaledVector(fora, 0.019), 0.0026), 'coroa'),
      )
    }
    // a manopla: o punho largo com a beira dourada, as lâminas no dorso da mão e os nós dourados
    pedacos.push(
      daqui(punho(s, 0.354, 0.32, 0.057, 0.045, { espessura: 0.0035, nu: 22, nv: 2 }), 'armadura'),
      daqui(beira(Array.from({ length: 24 }, (_, i) => emVoltaDoBraco(s, 0.354, 0.0582, i / 24)), 0.0023, true), 'coroa'),
    )
    const naMao = `${lado}Hand`
    for (const [k, x] of [0.358, 0.371, 0.384].entries()) {
      pedacos.push(daqui(caixa(0.016, 0.006, 0.046 - k * 0.002, 0.0025, v3(s * x, Y_DA_MAO + 0.021 + k * 0.0006, 0)), 'armadura', naMao))
      pedacos.push(daqui(caixa(0.0024, 0.0024, 0.046 - k * 0.002, 0.001, v3(s * (x + 0.0075), Y_DA_MAO + 0.0236 + k * 0.0006, 0)), 'coroa', naMao))
    }
    for (const z of [-0.016, -0.0055, 0.0055, 0.016]) pedacos.push(daqui(rebite(v3(s * 0.394, Y_DA_MAO + 0.025, z), 0.0023), 'coroa', naMao))
    return pedacos
  })
}

// --- o peito -----------------------------------------------------------------------------------------
// embaixo, por dentro do cinto: andando, o tronco curva e a beira de trás sobe um pouco
const COURACA = { baixo: 0.384, alto: 0.606, folga: 0.012 }
/** Onde as escamas acabam e o peito liso começa. */
const ALTO_DAS_ESCAMAS = 0.553

/** A folga da couraça em cada ponto: o bojo da frente. */
const folgaDaCouraca = (a: number, y: number) => COURACA.folga + 0.007 * Math.max(0, Math.cos(a)) ** 2 * Math.sin(Math.PI * suave(y, 0.4, 0.6))
const naCouraca = (a: number, y: number, mais = 0) => noTronco(a, y, folgaDaCouraca(a, y) + mais)

/** O osso de um painel da saia: a coxa do lado dele misturada com o quadril, pra acompanhar o passo (os do meio também:
 * presos só no quadril, a coxa os atravessaria). */
const ossoDaSaia = (a0: number): Osso => ({ baixo: `${Math.sin(a0) >= 0 ? 'Left' : 'Right'}UpLeg`, alto: 'Hips', y0: 0.24, y1: 0.37 })

/** A couraça: a placa com o bojo, as escamas em doze fileiras e o peito liso em cima, com o emblema alado (a pedra e duas
 * asas de três penas); nas costas, as asas recolhidas (saem com a capa: ela passaria por elas); o cinto de couro com a
 * fivela redonda e as placas douradas; a túnica em oito painéis e, por cima, a saia de doze lâminas em pena, com a
 * haste dourada. No cavalo, sem os painéis de trás e com o resto mais curto. */
export function couracaDaValquiria(tipo?: string): PedacoDaArmadura[] {
  const noPeito = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO })
  const noQuadril = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: 'Hips' })
  const couraca: Ponto = (u, v, mais = 0) => naCouraca((u - 0.5) * VOLTA, lerp(COURACA.baixo, COURACA.alto, v), mais)
  const pedacos: PedacoDaArmadura[] = [
    noPeito(placa(56, 18, couraca, 0.0045, true), 'armadura'),
    noPeito(beira(volta(couraca, 1, 72, 0.0016), 0.0032, true), 'coroa'),
    noPeito(beira(volta((u, v, mais = 0) => naCouraca((u - 0.5) * VOLTA, ALTO_DAS_ESCAMAS + 0.001, mais), 0, 72, 0.0034), 0.0022, true), 'coroa'),
    noPeito(escamas((a, y, mais) => naCouraca(a, y, 0.0022 + mais), { alto: ALTO_DAS_ESCAMAS, baixo: 0.398, porFileira: 30, altura: 0.02 }), 'armadura'),
  ]

  // o emblema alado no peito liso: a pedra no anel dourado e as duas asas de três penas, deitadas na couraça
  {
    const y = 0.579
    const p = naCouraca(0, y, 0.002)
    pedacos.push(
      noPeito(orientado(new THREE.CylinderGeometry(0.0082, 0.0082, 0.0024, 18).rotateX(Math.PI / 2), p, v3(1, 0, 0), v3(0, 0, 1)), 'coroa'),
      noPeito(orientado(new THREE.TorusGeometry(0.0088, 0.0013, 4, 18), p.clone().add(v3(0, 0, 0.0012)), v3(1, 0, 0), v3(0, 0, 1)), 'coroa'),
      noPeito(orientado(new THREE.SphereGeometry(0.0056, 10, 6).scale(1, 1, 0.55), p.clone().add(v3(0, 0, 0.0014)), v3(1, 0, 0), v3(0, 0, 1)), 'brilho'),
    )
    for (const [l] of LADOS) {
      const a = l * 0.085
      const base = naCouraca(a, y, 0.0022)
      const fora = v3(Math.sin(a), 0, Math.cos(a))
      const deLado = v3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(l)
      for (const [k, [angulo, comprimento]] of [
        [0.05, 0.036],
        [0.38, 0.031],
        [0.7, 0.025],
      ].entries()) {
        const rumo = deLado.clone().multiplyScalar(Math.cos(angulo)).add(v3(0, Math.sin(angulo), 0))
        for (const [geo, papel] of pena(base.clone().addScaledVector(fora, 0.0009 * k), rumo, fora, comprimento, 0.0056, 'coroa', undefined, { ergue: 0.0035 })) pedacos.push(noPeito(geo, papel))
      }
    }
  }

  // as asas recolhidas nas costas: de cada lado, as penas grandes descendo das omoplatas, as médias e as cobertas por
  // cima, e o braço dourado em cima
  for (const [s] of LADOS) {
    const nasCostas = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: TRONCO, soSemCapa: true })
    const anguloEm = (t: number) => Math.PI - s * lerp(0.16, 0.95, t)
    const raizEm = (t: number, mais: number) => naCouraca(anguloEm(t), lerp(0.594, 0.566, t), 0.004 + mais)
    for (const [fileira, [quantas, de, ate]] of [
      [7, 0.15, 0.12],
      [6, 0.085, 0.07],
      [5, 0.045, 0.04],
    ].entries()) {
      for (let k = 0; k < quantas; k++) {
        const t = (k + 0.5) / quantas
        const a = anguloEm(t)
        const fora = v3(Math.sin(a), 0, Math.cos(a))
        const praFora = v3(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(-s)
        const rumo = v3(0, -1, 0).addScaledVector(praFora, lerp(0.05, 0.4, t))
        const comprimento = lerp(de, ate, t)
        for (const [geo, papel] of pena(raizEm(t, fileira * 0.0034 + 0.0011 * k), rumo, fora, comprimento, 0.0125 - fileira * 0.0012, 'armadura', fileira === 0 ? 'coroa' : undefined, { ergue: 0.005 }))
          pedacos.push(nasCostas(geo, papel))
      }
    }
    pedacos.push(nasCostas(tubo(Array.from({ length: 9 }, (_, i) => raizEm(i / 8, 0.0125)), (t) => lerp(0.0036, 0.002, t), { lados: 6, passos: 16 }), 'coroa'))
  }

  // o cinto de couro, as placas douradas e a fivela redonda com o nó
  const folgaDoCinto = (a: number) => lerp(0.0185, 0.0235, (Math.cos(a) + 1) / 2)
  pedacos.push(noQuadril(cintaNoTronco(0.374, 0.402, folgaDoCinto, { nu: 48 }), 'palha'))
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10 - 0.5) * VOLTA
    if (Math.abs(a) < 0.4) continue
    const p = noTronco(a, 0.388, folgaDoCinto(a) + 0.0016)
    pedacos.push(noQuadril(orientado(new THREE.BoxGeometry(0.011, 0.012, 0.0022), p, v3(Math.cos(a), 0, -Math.sin(a)), v3(Math.sin(a), 0, Math.cos(a))), 'coroa'))
  }
  {
    const p = noTronco(0, 0.388, 0.0255)
    pedacos.push(
      noQuadril(orientado(new THREE.CylinderGeometry(0.0125, 0.0125, 0.003, 22).rotateX(Math.PI / 2), p, v3(1, 0, 0), v3(0, 0, 1)), 'coroa'),
      noQuadril(orientado(new THREE.TorusGeometry(0.0102, 0.0016, 5, 22), p.clone().add(v3(0, 0, 0.0016)), v3(1, 0, 0), v3(0, 0, 1)), 'coroa'),
    )
    for (const giro of [0, Math.PI / 2]) {
      pedacos.push(noQuadril(orientado(new THREE.TorusGeometry(0.0042, 0.0011, 4, 14).scale(1.6, 1, 1).rotateZ(giro + Math.PI / 4), p.clone().add(v3(0, 0, 0.002)), v3(1, 0, 0), v3(0, 0, 1)), 'vidro'))
    }
  }

  // a túnica em oito painéis e a saia de doze lâminas em pena por cima
  const cavalo = tipo === 'n'
  const atras = (a0: number) => Math.cos(a0) < -0.35
  for (let k = 0; k < 8; k++) {
    const a0 = ((k + 0.5) / 8) * VOLTA
    if (cavalo && atras(a0)) continue
    const pano = pontoDoPainel(a0, (Math.PI / 8) * 1.06, 0.384, cavalo ? 0.31 : 0.262, raioDoTronco(0.384) + 0.019, atras(a0) ? 0.05 : 0.11, (u, v) => 0.0011 * Math.sin(u * Math.PI * 4) * (1 - v))
    pedacos.push({ geo: placa(6, 6, pano, 0.0025), papel: 'detalhe', osso: ossoDaSaia(a0) })
  }
  for (let k = 0; k < 12; k++) {
    const a0 = ((k + 0.5) / 12) * VOLTA
    if (cavalo && atras(a0)) continue
    const osso = ossoDaSaia(a0)
    const ate = cavalo ? 0.318 : 0.236 + (k % 2) * 0.016
    const lamina = pontoDoPainel(a0, (Math.PI / 12) * 1.18, 0.381, (u) => ate + 0.03 * (2 * u - 1) ** 2, raioDoTronco(0.381) + 0.0255 + (k % 2) * 0.002, atras(a0) ? 0.06 : 0.13, (u) => 0.0018 * Math.sin(Math.PI * u))
    pedacos.push({ geo: placa(6, 8, lamina, 0.003), papel: 'armadura', osso }, { geo: beira(aoLongoDeU(lamina, 0, 8, 0.0012), 0.0015), papel: 'coroa', osso })
    pedacos.push({ geo: beira(aoLongoDeV(lamina, 0.5, 6, 0.0014, 0.08, 0.94), 0.0012), papel: 'coroa', osso })
  }
  return pedacos
}

// --- a calça -----------------------------------------------------------------------------------------
/** O pano da calça (na coxa e na canela, por baixo da greva); a cinta de couro no alto da coxa com as tachas e os
 * coxotes de escamas pendurados dela, na frente e dos lados; a joelheira redonda com a beira e a asinha de três penas do
 * lado de fora. */
export function calcaDaValquiria(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const naCoxaDe = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}UpLeg`, lado: s })
    const naPerna = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const pedacos: PedacoDaArmadura[] = [
      naCoxaDe(naCoxa(s, 0.198, 0.355, (y, a) => 0.004 + 0.0007 * Math.sin(a * 6 + y * 80)), 'detalhe'),
      naPerna(cano(s, 0.1, 0.214, () => 0.056), 'detalhe'),
      naCoxaDe(naCoxa(s, 0.334, 0.348, () => 0.0085, { nu: 28, nv: 1, espessura: 0.003 }), 'palha'),
    ]
    for (let i = 0; i < 6; i++) pedacos.push(naCoxaDe(rebite(emVoltaDaCoxa(s, 0.341, 0.0098, 0.5 + (i - 2.5) * 0.09), 0.0017), 'coroa'))
    pedacos.push(naCoxaDe(escamas((a, y, mais) => emVoltaDaCoxa(s, y, 0.0085 + mais, 0.5 + a / VOLTA), { alto: 0.333, baixo: 0.236, porFileira: 7, altura: 0.018, de: -1.35, ate: 1.35 }), 'armadura'))
    // a joelheira e a asinha do lado de fora
    const joelheira: Ponto = (u, v, mais = 0) => {
      const a = (u - 0.5) * 2 * 0.95
      const y = lerp(0.168, 0.232, v)
      const bojo = 0.012 * Math.sin(Math.PI * v) * Math.cos(a * 0.85)
      return emVoltaDaCanela(s, y, 0.0605 + bojo + mais, 0.5 + a / VOLTA)
    }
    pedacos.push(naPerna(placa(14, 8, joelheira, 0.004), 'armadura'), naPerna(beira(contorno(joelheira, 14, 8), 0.0021, true), 'coroa'))
    const meio = naSuperficie((u, v) => joelheira(u, v), 0.5, 0.5)
    if (meio.n.z < 0) meio.n.negate()
    pedacos.push(naPerna(orientado(new THREE.SphereGeometry(0.0052, 10, 6).scale(1, 1, 0.55), meio.p.clone().addScaledVector(meio.n, 0.001), v3(1, 0, 0), meio.n), 'brilho'))
    pedacos.push(naPerna(orientado(new THREE.TorusGeometry(0.0058, 0.0012, 4, 14), meio.p.clone().addScaledVector(meio.n, 0.001), v3(1, 0, 0), meio.n), 'coroa'))
    const raiz = emVoltaDaCanela(s, 0.205, 0.0655, 0.5 + s * 0.25)
    for (const [k, [angulo, comprimento]] of [
      [0.35, 0.034],
      [0.75, 0.03],
      [1.15, 0.024],
    ].entries()) {
      const rumo = v3(0, Math.sin(angulo), -Math.cos(angulo))
      for (const [geo, papel] of pena(raiz.clone().add(v3(s * 0.0012 * k, 0, 0)), rumo, v3(s, 0, 0), comprimento, 0.0062, 'armadura', 'coroa', { ergue: 0.0025 })) pedacos.push(naPerna(geo, papel))
    }
    pedacos.push(naPerna(orientado(new THREE.CylinderGeometry(0.0078, 0.0078, 0.0026, 14).rotateX(Math.PI / 2), raiz.clone().add(v3(s * 0.004, 0, 0)), v3(0, 0, 1), v3(s, 0, 0)), 'coroa'))
    return pedacos
  })
}

// --- as botas ----------------------------------------------------------------------------------------
/** A greva fechada com as beiras douradas e a pena dourada deitada na frente; a roseta do tornozelo com a pedra e a
 * asinha de três penas pra trás; o sapato de couro com a sola, as lâminas por cima do pé e o bico de placa. */
export function botasDaValquiria(): PedacoDaArmadura[] {
  return LADOS.flatMap(([s, lado]): PedacoDaArmadura[] => {
    const daqui = (geo: Geo, papel: Papel): PedacoDaArmadura => ({ geo, papel, osso: `${lado}Leg`, lado: s })
    const x = s * 0.1
    const raioDaGreva = (_y: number, a: number) => 0.0605 + 0.0035 * Math.max(0, Math.cos(a)) ** 2
    const greva: Ponto = (u, v, mais = 0) => {
      const y = lerp(0.072, 0.17, v)
      return emVoltaDaCanela(s, y, raioDaGreva(y, (u - 0.5) * VOLTA) + mais, u)
    }
    const pedacos = [
      daqui(cano(s, 0.072, 0.17, raioDaGreva, { nu: 26, nv: 6, espessura: 0.004 }), 'armadura'),
      daqui(caixa(0.098, 0.05, 0.14, 0.016, v3(x, 0.028, 0.022)), 'palha'),
      daqui(caixa(0.104, 0.01, 0.146, 0.004, v3(x, 0.002, 0.022)), 'vidro'),
    ]
    for (const v of [0, 1]) pedacos.push(daqui(beira(volta(greva, v, 26, 0.0012), 0.0022, true), 'coroa'))
    // a pena dourada deitada na frente da greva, descendo, com a haste de aço
    {
      const topo = naSuperficie((u, v) => greva(u, v), 0.5, 0.93)
      if (topo.n.z < 0) topo.n.negate()
      const desce = greva(0.5, 0.18).sub(greva(0.5, 0.93))
      for (const [geo, papel] of pena(topo.p.clone().addScaledVector(topo.n, 0.0016), desce, topo.n, desce.length(), 0.0115, 'coroa', 'lamina', { ergue: 0.0012 })) pedacos.push(daqui(geo, papel))
    }
    // a roseta do tornozelo e a asinha pra trás
    {
      const p = emVoltaDaCanela(s, 0.058, 0.06, 0.5 + s * 0.25)
      pedacos.push(
        daqui(orientado(new THREE.CylinderGeometry(0.0105, 0.0105, 0.003, 16).rotateX(Math.PI / 2), p, v3(0, 0, 1), v3(s, 0, 0)), 'coroa'),
        daqui(orientado(new THREE.SphereGeometry(0.0048, 10, 6).scale(1, 1, 0.55), p.clone().add(v3(s * 0.002, 0, 0)), v3(0, 0, 1), v3(s, 0, 0)), 'brilho'),
      )
      for (const [k, [angulo, comprimento]] of [
        [0.2, 0.036],
        [0.55, 0.031],
        [0.9, 0.025],
      ].entries()) {
        const rumo = v3(0, Math.sin(angulo), -Math.cos(angulo))
        for (const [geo, papel] of pena(p.clone().add(v3(s * (0.0012 + 0.0012 * k), 0, -0.004)), rumo, v3(s, 0, 0), comprimento, 0.0062, 'armadura', 'coroa', { ergue: 0.0025 })) pedacos.push(daqui(geo, papel))
      }
    }
    // as lâminas por cima do pé, cada uma por cima da de trás, e o bico de placa
    for (let k = 0; k < 4; k++) {
      const z = 0.004 + k * 0.018
      pedacos.push(daqui(caixa(0.094 - k * 0.003, 0.008, 0.022, 0.0035, v3(x, 0.0565 - k * 0.0014, z), [-0.22, 0, 0]), 'armadura'))
      pedacos.push(daqui(caixa(0.095 - k * 0.003, 0.0026, 0.0032, 0.001, v3(x, 0.0585 - k * 0.0014 - 0.0024, z + 0.0105), [-0.22, 0, 0]), 'coroa'))
    }
    pedacos.push(daqui(orientado(new THREE.ConeGeometry(0.037, 0.042, 16).rotateX(Math.PI / 2), v3(x, 0.024, 0.103), v3(1, 0, 0), v3(0, 0, 1)), 'armadura'))
    pedacos.push(daqui(beira(Array.from({ length: 17 }, (_, i) => { const t = (i / 16) * Math.PI; return v3(x + Math.cos(t) * 0.0376, 0.024 + Math.sin(t) * 0.0236, 0.0825) }), 0.0018), 'coroa'))
    return pedacos
  })
}
