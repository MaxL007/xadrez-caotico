import * as THREE from 'three'

// O suporte da arma das costas (pedido do usuário, 8/12: a arma ficava solta atrás da peça): um talabarte, a tira de
// couro atravessada no tronco, de um ombro ao quadril do outro lado, e presilhas douradas que abraçam a arma e a prendem
// na tira. A torre carrega a arma nas costas sempre: a tira vai junto com a arma, por baixo do cabo, e duas presilhas o
// seguram. O bispo, a rainha e o rei só põem a arma nas costas na luta de mãos (armaNasCostas.ts): a tira aparece com
// ela, cruzando a arma em X no meio das costas, onde uma presilha a segura.
//
// Tudo no espaço do modelo (frente em +Z, a esquerda da peça em +X), medido nos modelos: o tronco é um cone, do raio
// 0,07 em y 0,30 ao 0,10 em 0,62; a couraça e a placa do brasão vão por cima dele, e a capa da rainha e do rei é uma
// placa atrás das costas. A tira passa por fora de tudo isso, como uma correia esticada: ela contorna o fecho convexo do
// corte do tronco em cada altura.

const raioDoTronco = (y: number) => 0.04 + 0.1 * THREE.MathUtils.clamp(y, 0.3, 0.62)
/** A couraça (o peito do brasão): um cone de 0,09 em y 0,395 a 0,112 em 0,595, com a faixa de 0,095 embaixo. */
const raioDaCouraca = (y: number) => (y < 0.41 ? 0.097 : 0.09 + 0.022 * Math.min(1, (y - 0.395) / 0.2))

/** A capa nas costas: até onde ela vai pros lados e quão atrás das costas fica a face de fora, em cada altura. */
export interface Capa {
  meiaLargura: number
  fundo: (y: number) => number
}
/** As capas da rainha e do rei, medidas no modelo. */
export const CAPA_NAS_COSTAS: Record<string, Capa> = {
  q: { meiaLargura: 0.075, fundo: (y) => 0.11 + (y - 0.18) * 0.08 },
  k: { meiaLargura: 0.08, fundo: (y) => 0.119 + (y - 0.3) * 0.1 },
}

export interface Talabarte {
  /** O ombro por onde a tira passa: 1 o esquerdo (+X), -1 o direito. Na frente ela desce dele ao quadril do outro lado. */
  ombro: 1 | -1
  /** Nas costas: a altura da tira no meio e o quanto ela sobe por unidade de lado (sempre pro lado do ombro). */
  yCostas: number
  subidaCostas: number
  capa?: Capa
  /** Com a couraça do brasão no peito: a tira passa por cima dela e da placa. */
  couraca?: boolean
}

const TIRA = {
  meiaLargura: 0.012,
  meiaEspessura: 0.0024,
  /** Onde a tira deita em volta do tronco: embaixo do ombro e em cima do quadril (pra baixo, as pernas). */
  ombro: 0.608,
  quadril: 0.385,
  /** Na frente: a altura no meio do peito e a subida. */
  yFrente: 0.47,
  subidaFrente: 2,
  folga: 0.0008,
  voltas: 160,
}

const SUAVE = 0.014
const minSuave = (a: number, b: number) => b - SUAVE * Math.log(1 + Math.exp((b - a) / SUAVE))
const maxSuave = (a: number, b: number) => -minSuave(-a, -b)

/** O fecho convexo de pontos no plano (x, z), na ordem anti-horária. */
function fecho(pontos: THREE.Vector2[]): THREE.Vector2[] {
  const p = [...pontos].sort((a, b) => a.x - b.x || a.y - b.y)
  const vira = (o: THREE.Vector2, a: THREE.Vector2, b: THREE.Vector2) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
  const baixo: THREE.Vector2[] = []
  for (const ponto of p) {
    while (baixo.length >= 2 && vira(baixo[baixo.length - 2], baixo[baixo.length - 1], ponto) <= 0) baixo.pop()
    baixo.push(ponto)
  }
  const cima: THREE.Vector2[] = []
  for (const ponto of [...p].reverse()) {
    while (cima.length >= 2 && vira(cima[cima.length - 2], cima[cima.length - 1], ponto) <= 0) cima.pop()
    cima.push(ponto)
  }
  return [...baixo.slice(0, -1), ...cima.slice(0, -1)]
}

/** O corte do que a tira contorna na altura y: o tronco (ou a couraça), a placa do brasão e a capa. */
function corte(t: Talabarte, y: number): THREE.Vector2[] {
  const r = raioDoTronco(y)
  const pontos: THREE.Vector2[] = []
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2
    // a couraça só cobre a frente e os lados até onde a tira passa; atrás ela também está, mas é redonda igual
    const raio = t.couraca && y > 0.37 && y < 0.6 ? Math.max(r, raioDaCouraca(y)) : r
    pontos.push(new THREE.Vector2(Math.sin(a) * raio, Math.cos(a) * raio))
  }
  // a placa do brasão, na frente do peito
  if (t.couraca && y > 0.466 && y < 0.578) pontos.push(new THREE.Vector2(-0.046, 0.121), new THREE.Vector2(0.046, 0.121))
  if (t.capa) {
    const fundo = Math.max(r, t.capa.fundo(y))
    pontos.push(new THREE.Vector2(-t.capa.meiaLargura, -fundo), new THREE.Vector2(t.capa.meiaLargura, -fundo))
  }
  return fecho(pontos)
}

/** Do meio do corte até a borda dele, no rumo do ângulo (0 na frente, π/2 do lado +X). */
function ateABorda(contorno: THREE.Vector2[], angulo: number): number {
  const rumo = new THREE.Vector2(Math.sin(angulo), Math.cos(angulo))
  let menor = Infinity
  for (let i = 0; i < contorno.length; i++) {
    const a = contorno[i]
    const b = contorno[(i + 1) % contorno.length]
    // a reta da aresta: normal pra fora (o fecho é anti-horário em (x, z)) e a distância dela ao meio
    const normal = new THREE.Vector2(b.y - a.y, a.x - b.x).normalize()
    const distancia = normal.dot(a)
    const indo = normal.dot(rumo)
    if (indo > 1e-6) menor = Math.min(menor, distancia / indo)
  }
  return menor
}

/** A altura da tira no ângulo: a reta da frente ou a das costas, deitada em volta do tronco no ombro e no quadril. */
function alturaDaTira(t: Talabarte, angulo: number): number {
  const lado = Math.sin(angulo) * 0.09 * t.ombro
  const reta = Math.cos(angulo) >= 0 ? TIRA.yFrente + TIRA.subidaFrente * lado : t.yCostas + t.subidaCostas * lado
  return maxSuave(minSuave(reta, TIRA.ombro), TIRA.quadril)
}

/** O meio da tira (encostada no que ela contorna) no ângulo. */
function naTira(t: Talabarte, angulo: number): THREE.Vector3 {
  const y = alturaDaTira(t, angulo)
  const raio = ateABorda(corte(t, y), angulo)
  return new THREE.Vector3(Math.sin(angulo) * raio, y, Math.cos(angulo) * raio)
}

/** O meio da tira, a direção pra fora (do tronco) e a de través (na largura dela), na fração u da volta. */
function quadroDaTira(t: Talabarte, u: number) {
  const angulo = u * Math.PI * 2
  const passo = 1e-3
  const ponto = naTira(t, angulo)
  const tangente = naTira(t, angulo + passo).sub(naTira(t, angulo - passo)).normalize()
  const fora = new THREE.Vector3(-tangente.z, 0, tangente.x).normalize()
  const traves = new THREE.Vector3().crossVectors(tangente, fora).normalize()
  fora.crossVectors(traves, tangente).normalize()
  return { ponto, tangente, fora, traves }
}

/** A tira inteira (um tubo achatado em volta do tronco) e a fivela na frente do peito. */
export function geometriaDoTalabarte(t: Talabarte): { tira: THREE.BufferGeometry; fivela: THREE.BufferGeometry } {
  const quadros = Array.from({ length: TIRA.voltas + 1 }, (_, i) => quadroDaTira(t, i / TIRA.voltas))
  const lados = 6
  const posicoes: number[] = []
  const naSecao = (i: number, j: number) => {
    const { ponto, fora, traves } = quadros[i]
    const a = (j / lados) * Math.PI * 2
    return ponto
      .clone()
      .addScaledVector(fora, TIRA.meiaEspessura + TIRA.folga + TIRA.meiaEspessura * Math.cos(a))
      .addScaledVector(traves, TIRA.meiaLargura * Math.sin(a))
  }
  for (let i = 0; i < TIRA.voltas; i++) {
    for (let j = 0; j < lados; j++) {
      const a = naSecao(i, j)
      const b = naSecao(i + 1, j)
      const c = naSecao(i + 1, j + 1)
      const d = naSecao(i, j + 1)
      for (const p of [a, c, b, a, d, c]) posicoes.push(p.x, p.y, p.z)
    }
  }
  const tira = new THREE.BufferGeometry()
  tira.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  tira.computeVertexNormals()
  // a fivela: uma placa dourada deitada na tira, no meio do peito
  const { ponto, tangente, fora, traves } = quadroDaTira(t, 0)
  const fivela = new THREE.BoxGeometry(0.03, TIRA.meiaLargura * 2 + 0.006, 0.006)
  fivela.applyMatrix4(new THREE.Matrix4().makeBasis(tangente, traves, fora).setPosition(ponto.clone().addScaledVector(fora, TIRA.meiaEspessura * 2 + 0.003)))
  return { tira, fivela }
}

/** Quão atrás das costas fica a face de fora da tira, no meio das costas, na altura y (onde a presilha se apoia). */
export function fundoDoTalabarte(t: Talabarte, y: number): number {
  return ateABorda(corte(t, y), Math.PI) + TIRA.folga + TIRA.meiaEspessura * 2
}

/** A presilha: um anel em volta da arma (o eixo dela, `eixo`, passa por `centro`; `raio` é o da haste ali) e o pé que
 * desce dele até a tira, nas costas, onde a face de fora dela está em z = -`fundo`. */
export function geometriaDaPresilha(centro: THREE.Vector3, eixo: THREE.Vector3, raio: number, fundo: number): THREE.BufferGeometry[] {
  const direcao = eixo.clone().normalize()
  const tubo = 0.0036
  const anel = new THREE.TorusGeometry(raio + tubo + 0.0008, tubo, 6, 16)
  anel.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direcao))
  anel.translate(centro.x, centro.y, centro.z)
  // o pé: da tira (z = -fundo, mais perto do corpo) até o lado de dentro do anel
  const naTira = -fundo + 0.001
  const noAnel = centro.z + raio + tubo / 2
  const comprimento = Math.max(0.004, naTira - noAnel)
  const pe = new THREE.BoxGeometry(0.016, 0.014, comprimento)
  const atravessado = new THREE.Vector3().crossVectors(direcao, new THREE.Vector3(0, 0, 1)).normalize()
  pe.applyMatrix4(new THREE.Matrix4().makeBasis(atravessado, new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, 1), atravessado), new THREE.Vector3(0, 0, 1)).setPosition(centro.x, centro.y, (naTira + noAnel) / 2))
  return [anel, pe]
}
