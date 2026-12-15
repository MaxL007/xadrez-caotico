import * as THREE from 'three'
import { acaso, QUADRO_EM_DOIS } from './efeitosDeAnime'

// O corte de vento (pedido do usuário, 15/12, pra Foice dos Caminhos): a meia-lua de vento que se solta do golpe e voa
// até a peça. É o pedaço da frente do arco da lâmina, destacado: a meia-lua fica no plano do golpe, com a barriga (o meio)
// na frente e as pontas pra trás, grossa no meio e afinando até as pontas. A borda da frente é a mais clara e a de trás
// some no ar (as cores dos vértices, somadas na cena: o preto não aparece). Três camadas: o vento largo e fraco por fora,
// a meia-lua na cor da facção e o miolo branco. Treme em dois, como o resto do anime.
//
// O referencial: X ao longo da corda, Y pra frente (o rumo do voo) e Z a normal do plano; o meio da borda da frente fica
// na origem. A corda tem 1 de comprimento: `tamanho` dá a de verdade.

const PONTOS = 28
/** A abertura do arco (rad) e a grossura no meio, na fração da corda. */
const ABERTURA = 2.1
const GROSSURA = 0.2

let geometria: THREE.BufferGeometry | null = null

/** A meia-lua de corda 1: três fileiras de pontos ao longo do arco (a borda da frente, o meio e a de trás). */
function geometriaDaMeiaLua(): THREE.BufferGeometry {
  if (geometria) return geometria
  const raio = 0.5 / Math.sin(ABERTURA / 2)
  const posicoes: number[] = []
  const cores: number[] = []
  const indices: number[] = []
  const FILEIRAS: [number, number][] = [
    [0, 1],
    [0.3, 0.72],
    [1, 0],
  ]
  for (let i = 0; i <= PONTOS; i++) {
    const s = (i / PONTOS) * 2 - 1
    const angulo = (s * ABERTURA) / 2
    const grossura = GROSSURA * Math.pow(1 - s * s, 0.75)
    // as pontas mais apagadas que o meio
    const nasPontas = 0.35 + 0.65 * Math.sqrt(1 - s * s)
    for (const [fundo, brilho] of FILEIRAS) {
      const r = raio - fundo * grossura
      posicoes.push(r * Math.sin(angulo), r * Math.cos(angulo) - raio, 0)
      const c = brilho * nasPontas
      cores.push(c, c, c)
    }
  }
  for (let i = 0; i < PONTOS; i++) {
    for (let j = 0; j < FILEIRAS.length - 1; j++) {
      const a = i * FILEIRAS.length + j
      const b = (i + 1) * FILEIRAS.length + j
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  geometria = new THREE.BufferGeometry()
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geometria.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3))
  geometria.setIndex(indices)
  return geometria
}

export interface CorteDeVento {
  grupo: THREE.Group
  /** Põe a meia-lua com o meio da borda da frente em `ponto`, a corda no rumo `corda` e voando pra `frente`; `escala`
   * multiplica o tamanho, `opacidade` vai de 0 a 1 e `agora` dá o tremor em dois. */
  colocar: (ponto: THREE.Vector3, corda: THREE.Vector3, frente: THREE.Vector3, escala: number, opacidade: number, agora: number) => void
  descartar: () => void
}

/** Uma meia-lua de vento com a corda de `tamanho`, na cor `cor` (a do brilho da facção). */
export function criarCorteDeVento(cor: THREE.ColorRepresentation, tamanho: number): CorteDeVento {
  const geo = geometriaDaMeiaLua()
  const base = new THREE.Color(cor)
  const camadas = [
    { cor: base.clone().lerp(new THREE.Color(0xffffff), 0.2), opacidade: 0.32, escala: new THREE.Vector3(1.22, 1.5, 1), atras: 0.05 },
    { cor: base.clone().lerp(new THREE.Color(0xffffff), 0.45), opacidade: 0.9, escala: new THREE.Vector3(1, 1, 1), atras: 0 },
    { cor: new THREE.Color(0xffffff), opacidade: 0.85, escala: new THREE.Vector3(0.82, 0.45, 1), atras: -0.004 },
  ].map((c) => {
    const material = new THREE.MeshBasicMaterial({ color: c.cor, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    const malha = new THREE.Mesh(geo, material)
    malha.scale.copy(c.escala)
    malha.position.y = -c.atras
    malha.frustumCulled = false
    return { ...c, material, malha }
  })
  const grupo = new THREE.Group()
  for (const c of camadas) grupo.add(c.malha)
  const normal = new THREE.Vector3()
  const giro = new THREE.Quaternion()
  const tremor = new THREE.Quaternion()
  return {
    grupo,
    colocar(ponto, corda, frente, escala, opacidade, agora) {
      const y = frente.clone().normalize()
      const x = corda.clone().addScaledVector(y, -corda.dot(y)).normalize()
      normal.crossVectors(x, y).normalize()
      giro.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, normal))
      // em dois: um tanto girada no plano e o tamanho mudando um pouco, de desenho em desenho
      const desenho = Math.floor(agora / QUADRO_EM_DOIS)
      tremor.setFromAxisAngle(new THREE.Vector3(0, 0, 1), (acaso(desenho) - 0.5) * 0.08)
      grupo.quaternion.copy(giro).multiply(tremor)
      grupo.position.copy(ponto)
      grupo.scale.setScalar(tamanho * escala * (0.96 + 0.08 * acaso(desenho + 7)))
      for (const c of camadas) c.material.opacity = c.opacidade * opacidade
    },
    descartar() {
      grupo.removeFromParent()
      for (const c of camadas) c.material.dispose()
    },
  }
}
