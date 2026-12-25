import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { voltarAoDescanso } from '../animacoes/gestos'
import { DESENHO_NA_MEMORIA } from '../casas'
import { pedirMao, seguraArma } from '../pecas/dedos'
import { novaSequenciaRPG, tocarClipeRPGUmaVez } from '../pecas/modelosRPG'
import { girarOssoNoMundo, levarBracoAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { desenharRachaduras } from './efeitosDasArmas'
import { acaso, QUADRO_EM_DOIS } from './efeitosDeAnime'

// A Palma Budista, habilidade de qualquer peça (pedido do usuário, 25/12: a técnica da palma de um filme de kung fu como
// referência, num desenho nosso; uma habilidade de campo, que usa boa parte do tabuleiro). De longe: o lance só vira a
// peça pra vítima, e o resto é daqui.
//
//  1. A saudação de uma palma: a mão em pé na frente do peito, e ela acende (o "tiin"). As outras peças afundam nas
//     casas, como no Coliseu: a palma vai cobrir boa parte do tabuleiro.
//  2. As nuvens se juntam lá no alto, em cima da peça capturada. Quem ataca agacha e salta pro céu, até sumir.
//  3. As nuvens se abrem: a coluna de luz dourada desce, a roda de luz gira no alto e, dentro dela, se forma a palma
//     gigante (a mão de quem ataca, só que do tamanho de meio tabuleiro). A peça capturada olha pro céu, tremendo.
//  4. O "ma": quem atacou reaparece no ar, atrás do pulso da palma gigante, com a palma estendida; os dois parados,
//     tremendo em dois.
//  5. A descida: a palma e quem ataca caem juntos, acelerando, e a palma esmaga a peça contra o tabuleiro (o golpe que
//     decide). Quem atacou pousa agachado atrás do pulso, com a palma no chão.
//  6. A palma se desfaz em luz, subindo, e fica no tabuleiro a marca funda da mão, com a beira em brasa, e a peça
//     achatada no fundo da palma, que a gravidade engole. A marca fecha da beira pro meio e as outras peças voltam.
//
// A mão é uma conta (`distanciaDaMao`: a palma de cantos redondos e os cinco dedos, cápsulas afinando, unidas de leve):
// dela sai a palma gigante em 3D e a marca no chão, com o mesmo contorno. A marca é como a cratera (cratera.ts): a tigela
// embaixo do tampo e uma tampa que só escreve profundidade, só que no feitio da mão (a grade cortada no contorno). As
// poses vão por cima do clipe, desfeitas antes dele e refeitas depois, no relógio do jogo.

/** Os instantes, em ms desde o começo. */
const VIRA_ATE = 450
const BRILHO = 380
const SAUDA_ATE = 420
const OUTRAS_DE = 450
const NUVENS_DE = 650
const NUVENS_ATE = 1900
const AGACHA_DE = 1250
const SALTA = 1520
const SUMIU = 1980
const OLHA_DE = 1850
const OLHA_ATE = 2350
const ABRE_DE = 2150
const ABRE_ATE = 2950
const PALMA_DE = 2550
const PALMA_ATE = 3350
const REAPARECE = 3250
const DESCE = 3800
/** A palma no tabuleiro: o golpe que decide. */
const ACERTA = 4250
const LEVANTA_DE = ACERTA + 1500
const PALMA_SOME_DE = ACERTA + 450
const PALMA_SOME_ATE = ACERTA + 1350
const LUZ_SOME_DE = ACERTA + 150
const LUZ_SOME_ATE = ACERTA + 1100
const NUVENS_SOME_DE = ACERTA + 500
const NUVENS_SOME_ATE = ACERTA + 1900
/** A beira da marca em brasa, esfriando. */
const BRASA_ATE = ACERTA + 2600
/** A marca fecha (da beira pro meio) e, depois, as outras peças voltam. */
const FECHA_DE = ACERTA + 2500
const FECHA_MS = 650
const VOLTAM_DE = FECHA_DE + FECHA_MS + 80
/** As outras peças, como no Coliseu: somem em `OUTRAS_SOMEM_MS`, a mais longe de quem ataca `OUTRAS_EM_VOLTA` depois, e
 * descem `OUTRAS_AFUNDAM` (somem embaixo do tampo). */
const OUTRAS_SOMEM_MS = 380
const OUTRAS_EM_VOLTA = 250
const OUTRAS_VOLTAM_MS = 420
const OUTRAS_AFUNDAM = 1.6
const FIM = VOLTAM_DE + OUTRAS_EM_VOLTA + OUTRAS_VOLTAM_MS + 60
/** A peça achatada no fundo da marca: quanto tempo fica até a gravidade puxar, e quanto puxa (casas/s²). */
const ACHATADA_MS = 650
const GRAVIDADE = 2.4

/** Até onde quem ataca sobe (casas): bem acima de onde a câmera alcança. */
const ALTURA_DO_CEU = 7
/** A palma se forma no alto da luz e desce até o "ma", onde para tremendo antes de cair. */
const ALTO_DA_FORMA = 4.5
const ALTURA_DO_MA = 3.2
const ALTURA_DAS_NUVENS = 5.6
const ALTURA_DA_RODA = 4.6
/** O clipe do salto ("Mortal") no ritmo de cada fase (s): agachar, decolar, o corpo em pé descendo, os pés tocando o
 * chão e o agachado do pouso. O cavalo tem o salto dele, de nariz pra cima e pra baixo. */
const CLIPE = { agacha: 0.2, decola: 0.45, desce: 1.02, toca: 1.1, pouso: 1.3 }
const CLIPE_DO_CAVALO = { agacha: 0.2, decola: 0.42, desce: 0.85, toca: 1.15, pouso: 1.25 }

const OSSOS_DOS_BRACOS = ['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand']
const OSSOS_DA_VITIMA = ['Spine2', 'Neck', 'Head', 'LeftArm', 'RightArm']

const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
const FRENTE = new THREE.Vector3(0, 0, 1)
/** O ouro da palma; a borda e os raios levam um pouco da cor da facção. */
const OURO = 0xffc44d
const OURO_FUNDO = 0xff9a1f

const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

// --- a mão --------------------------------------------------------------------------------------------------------
// No plano da mão: u de lado (+u, o lado do dedo mínimo da mão direita) e v ao longo dos dedos (+v, as pontas), em
// unidades da mão; `ESCALA` a leva ao tamanho do tabuleiro (uns 4,6 de comprido por 3,8 de largo, em casas). A palma
// fica em volta da origem: a peça capturada, no meio dela.

interface Dedo {
  base: [number, number]
  /** Pra que lado ele aponta (radianos a partir de +v, positivo pro lado do mínimo). */
  angulo: number
  comprimento: number
  raio: number
}

const PALMA = { meiaLargura: 0.98, baixo: -1.0, cima: 0.92, canto: 0.42, grossura: 0.36 }
const DEDOS: Dedo[] = [
  // o indicador, o médio, o anelar e o mínimo, abrindo em leque, e o polegar, de lado
  { base: [-0.62, 0.86], angulo: -0.16, comprimento: 1.42, raio: 0.205 },
  { base: [-0.2, 0.92], angulo: -0.04, comprimento: 1.62, raio: 0.215 },
  { base: [0.22, 0.9], angulo: 0.07, comprimento: 1.5, raio: 0.205 },
  { base: [0.62, 0.8], angulo: 0.2, comprimento: 1.15, raio: 0.18 },
  { base: [-0.8, -0.3], angulo: -0.95, comprimento: 1.22, raio: 0.235 },
]
/** Os dedos afinam até a ponta (a fração do raio que a ponta perde). */
const AFINA = 0.14
const ESCALA = 1.18
/** O retângulo que a mão ocupa (com folga), em unidades da mão. */
const CAIXA_DA_MAO = { u0: -2.15, u1: 1.15, v0: -1.1, v1: 2.9 }

const uniaoSuave = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

function distanciaDoDedo({ base, angulo, comprimento, raio }: Dedo, u: number, v: number): number {
  const dx = Math.sin(angulo)
  const dy = Math.cos(angulo)
  const px = u - base[0]
  const py = v - base[1]
  const t = Math.min(1, Math.max(0, (px * dx + py * dy) / comprimento))
  return Math.hypot(px - dx * comprimento * t, py - dy * comprimento * t) - raio * (1 - AFINA * t)
}

/** A distância (com sinal: negativa dentro) do ponto (u, v) até o contorno da mão, em unidades da mão. */
function distanciaDaMao(u: number, v: number): number {
  const meio = (PALMA.baixo + PALMA.cima) / 2
  const qx = Math.abs(u) - (PALMA.meiaLargura - PALMA.canto)
  const qy = Math.abs(v - meio) - ((PALMA.cima - PALMA.baixo) / 2 - PALMA.canto)
  let d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - PALMA.canto
  for (const dedo of DEDOS) d = uniaoSuave(d, distanciaDoDedo(dedo, u, v), 0.14)
  return d
}

/** Pontos de dentro da mão, pra conferir onde ela cai. */
const AMOSTRAS: [number, number][] = (() => {
  const pontos: [number, number][] = []
  for (let u = CAIXA_DA_MAO.u0; u <= CAIXA_DA_MAO.u1; u += 0.22) for (let v = CAIXA_DA_MAO.v0; v <= CAIXA_DA_MAO.v1; v += 0.22) if (distanciaDaMao(u, v) < -0.02) pontos.push([u, v])
  return pontos
})()

// --- onde a mão cai ----------------------------------------------------------------------------------------------

export interface LugarDaPalma {
  /** O meio da palma, no chão (a origem da mão). */
  centro: THREE.Vector3
  /** Pra onde os dedos apontam e o lado +u da mão, no chão. */
  frente: THREE.Vector3
  direita: THREE.Vector3
  /** 1 a mão direita, -1 a esquerda (espelhada): a mão livre de quem ataca. */
  sinal: number
  /** O giro do grupo da mão (o z dele vai pra `frente`). */
  giro: number
  /** Onde quem ataca pousa (atrás do pulso, ou do lado dele). */
  pouso: THREE.Vector3
  /** O meio da mão inteira, no chão, e os cantos do retângulo dela. */
  meio: THREE.Vector3
  cantos: THREE.Vector3[]
}

/** Até onde a marca pode ir (as casas vão de -4 a 4) e onde quem ataca pode pousar. */
const BEIRA_DA_MARCA = 3.96
const BEIRA_DO_POUSO = 3.8
/** Onde a peça capturada pode ficar dentro da palma (unidades da mão). */
const DESVIOS: [number, number][] = [0, -0.45, 0.45].flatMap((u): [number, number][] => [0, -0.25, 0.3, -0.55].map((v): [number, number] => [u, v]))

const naMao = (centro: THREE.Vector3, frente: THREE.Vector3, direita: THREE.Vector3, sinal: number, u: number, v: number) =>
  centro.clone().addScaledVector(frente, v * ESCALA).addScaledVector(direita, u * ESCALA * sinal)

/** A mão livre de quem ataca: a direita, a não ser que ela segure a arma. */
export const ladoDaPalma = (atacante: THREE.Object3D): 'Left' | 'Right' => (seguraArma(atacante, 'Right') && !seguraArma(atacante, 'Left') ? 'Left' : 'Right')

/**
 * Onde a palma cai: com a peça capturada dentro da palma, os dedos o mais perto possível do rumo do ataque, e a mão
 * inteira dentro das casas (na beira, ela gira e a peça vai pra outro ponto da palma). Quem ataca pousa atrás do pulso
 * ou do lado dele, também dentro do tabuleiro.
 */
export function ondeAPalmaCai(atacante: THREE.Object3D, vitima: THREE.Object3D): LugarDaPalma {
  const sinal = ladoDaPalma(atacante) === 'Right' ? 1 : -1
  const alvo = vitima.position.clone().setY(0)
  const de = atacante.position.clone().setY(0)
  const rumo = alvo.x - de.x || alvo.z - de.z ? Math.atan2(alvo.x - de.x, alvo.z - de.z) : atacante.rotation.y
  const recuo = (String(atacante.userData.tipo) === 'n' ? 0.62 : 0.42) * Math.max(0.6, atacante.scale.x)
  const foraDaBeira = (p: THREE.Vector3, beira: number) => Math.max(0, Math.abs(p.x) - beira) + Math.max(0, Math.abs(p.z) - beira)
  let melhor: { nota: number; lugar: LugarDaPalma } | null = null
  for (let k = 0; k < 24; k++) {
    // 0, +15°, -15°, +30°… (o mais perto do rumo primeiro)
    const desvio = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12)
    const angulo = rumo + desvio
    const frente = new THREE.Vector3(Math.sin(angulo), 0, Math.cos(angulo))
    const direita = new THREE.Vector3(-frente.z, 0, frente.x)
    for (const [ou, ov] of DESVIOS) {
      const centro = alvo.clone().sub(naMao(new THREE.Vector3(), frente, direita, sinal, ou, ov))
      let fora = 0
      for (const [u, v] of AMOSTRAS) if (foraDaBeira(naMao(centro, frente, direita, sinal, u, v), BEIRA_DA_MARCA) > 0) fora++
      // o pouso: atrás do pulso ou, sem lugar ali, do lado da base da palma
      const pousos = [
        naMao(centro, frente, direita, sinal, 0, PALMA.baixo).addScaledVector(frente, -recuo),
        naMao(centro, frente, direita, sinal, PALMA.meiaLargura, PALMA.baixo + 0.25).addScaledVector(direita, sinal * recuo),
        naMao(centro, frente, direita, sinal, -PALMA.meiaLargura, PALMA.baixo + 0.1).addScaledVector(direita, -sinal * recuo),
      ]
      const notas = pousos.map((p, i) => foraDaBeira(p, BEIRA_DO_POUSO) * 12 + (foraDaBeira(p, BEIRA_DO_POUSO) > 0 ? 6 : 0) + i * 0.9)
      const qual = notas.indexOf(Math.min(...notas))
      const nota = (fora / AMOSTRAS.length) * 30 + Math.abs(desvio) * 0.8 + Math.hypot(ou, ov) * 0.6 + notas[qual]
      if (melhor && nota >= melhor.nota) continue
      const meioU = (CAIXA_DA_MAO.u0 + CAIXA_DA_MAO.u1) / 2
      const meioV = (CAIXA_DA_MAO.v0 + CAIXA_DA_MAO.v1) / 2
      melhor = {
        nota,
        lugar: {
          centro,
          frente,
          direita,
          sinal,
          giro: Math.atan2(frente.x, frente.z),
          pouso: pousos[qual].setY(atacante.position.y),
          meio: naMao(centro, frente, direita, sinal, meioU, meioV),
          cantos: [
            [CAIXA_DA_MAO.u0, CAIXA_DA_MAO.v0],
            [CAIXA_DA_MAO.u1, CAIXA_DA_MAO.v0],
            [CAIXA_DA_MAO.u0, CAIXA_DA_MAO.v1],
            [CAIXA_DA_MAO.u1, CAIXA_DA_MAO.v1],
          ].map(([u, v]) => naMao(centro, frente, direita, sinal, u, v)),
        },
      }
    }
  }
  return melhor!.lugar
}

/** O que a câmera tem de mostrar: a marca inteira, o pouso, de onde quem ataca sai e a palma parada no alto. */
export function areaDaPalma(atacante: THREE.Object3D, vitima: THREE.Object3D): { pontos: THREE.Vector3[]; rumo: THREE.Vector3 } {
  const lugar = ondeAPalmaCai(atacante, vitima)
  const pontos = [...lugar.cantos.map((p) => p.setY(0.02)), lugar.pouso.clone().setY(0.6), atacante.position.clone().setY(0.6), lugar.meio.clone().setY(ALTURA_DO_MA + 0.9)]
  return { pontos, rumo: lugar.frente.clone() }
}

// --- as formas, feitas uma vez (pra cada mão) --------------------------------------------------------------------

/** A grade da mão, cortada no contorno: cada triângulo da grade fica com a parte dele em que todos os `campos` são
 * negativos (o corte pela interpolação nas arestas). `altura` dá o y de cada ponto (no mundo, já no tamanho), e `brilho`
 * a cor do vértice. No espaço do grupo da mão: x = -sinal · u, z = v (vezes a escala). */
function regiaoDaMao(
  sinal: number,
  campos: ((u: number, v: number) => number)[],
  altura: (u: number, v: number) => number,
  { passo = 0.055, cor, uv = false }: { passo?: number; cor?: (u: number, v: number) => number; uv?: boolean } = {},
): THREE.BufferGeometry {
  const posicoes: number[] = []
  const normais: number[] = []
  const cores: number[] = []
  const uvs: number[] = []
  const h = 0.012
  const vertice = (u: number, v: number) => {
    const x = -sinal * u * ESCALA
    const z = v * ESCALA
    const y = altura(u, v)
    // a normal pela inclinação do fundo: dy/du e dy/dv, levadas pro x e o z
    const dydx = ((altura(u + h, v) - altura(u - h, v)) / (2 * h)) * (-1 / (sinal * ESCALA))
    const dydz = (altura(u, v + h) - altura(u, v - h)) / (2 * h) / ESCALA
    const normal = new THREE.Vector3(-dydx, 1, -dydz).normalize()
    return { p: new THREE.Vector3(x, y, z), n: normal, c: cor ? cor(u, v) : 1 }
  }
  const emitir = (a: [number, number], b: [number, number], c: [number, number]) => {
    const va = vertice(...a)
    let vb = vertice(...b)
    let vc = vertice(...c)
    // virado pra cima (de frente pra câmera, que olha de cima)
    const lado = new THREE.Vector3().subVectors(vb.p, va.p).cross(new THREE.Vector3().subVectors(vc.p, va.p))
    if (lado.y < 0) [vb, vc] = [vc, vb]
    for (const v of [va, vb, vc]) {
      posicoes.push(v.p.x, v.p.y, v.p.z)
      normais.push(v.n.x, v.n.y, v.n.z)
      cores.push(v.c, v.c, v.c)
      if (uv) uvs.push(v.p.x / 1.5, v.p.z / 1.5)
    }
  }
  const cortar = (poligono: [number, number][], campo: (u: number, v: number) => number): [number, number][] => {
    const valores = poligono.map(([u, v]) => campo(u, v))
    const saida: [number, number][] = []
    for (let i = 0; i < poligono.length; i++) {
      const j = (i + 1) % poligono.length
      const [a, b] = [poligono[i], poligono[j]]
      const [fa, fb] = [valores[i], valores[j]]
      if (fa < 0) saida.push(a)
      if (fa < 0 !== fb < 0) {
        const t = fa / (fa - fb)
        saida.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
      }
    }
    return saida
  }
  const { u0, u1, v0, v1 } = CAIXA_DA_MAO
  const colunas = Math.ceil((u1 - u0) / passo)
  const linhas = Math.ceil((v1 - v0) / passo)
  for (let i = 0; i < colunas; i++)
    for (let j = 0; j < linhas; j++) {
      const ua = u0 + i * passo
      const va = v0 + j * passo
      const quadrado: [number, number][] = [
        [ua, va],
        [ua + passo, va],
        [ua + passo, va + passo],
        [ua, va + passo],
      ]
      for (const triangulo of [
        [quadrado[0], quadrado[1], quadrado[2]],
        [quadrado[0], quadrado[2], quadrado[3]],
      ]) {
        let poligono: [number, number][] = triangulo
        for (const campo of campos) {
          poligono = cortar(poligono, campo)
          if (poligono.length < 3) break
        }
        for (let k = 1; k + 1 < poligono.length; k++) emitir(poligono[0], poligono[k], poligono[k + 1])
      }
    }
  const geometria = new THREE.BufferGeometry()
  geometria.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geometria.setAttribute('normal', new THREE.Float32BufferAttribute(normais, 3))
  geometria.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3))
  if (uv) geometria.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  return geometria
}

/** A marca: quão funda (no tamanho do tabuleiro) e a largura da parede (unidades da mão). */
const PROFUNDIDADE = 0.42
const PAREDE = 0.15
/** A beira em brasa: a faixa de dentro do contorno (unidades da mão). */
const BRASA = 0.17

/** O fundo da marca inteira (o y, no tamanho, sem ceder): a parede íngreme na beira e a palma um pouco mais funda no
 * meio. Fora da mão, rente ao tampo (escondido pelas casas). */
function fundoDaMarca(u: number, v: number): number {
  const dentro = -distanciaDaMao(u, v)
  if (dentro <= 0) return -0.002
  return -0.002 - PROFUNDIDADE * (0.84 * suave(Math.min(1, dentro / PAREDE)) + 0.16 * suave(Math.min(1, dentro / 0.75)))
}

interface FormasDaMao {
  tampa: THREE.BufferGeometry
  tigela: THREE.BufferGeometry
  brasa: THREE.BufferGeometry
  palma: THREE.BufferGeometry
}
const formasDaMao = new Map<number, FormasDaMao>()

/** A mesma forma vista no espelho (x trocado de sinal), com as faces viradas de volta pra fora. */
function espelhada(geometria: THREE.BufferGeometry): THREE.BufferGeometry {
  const copia = geometria.clone()
  const troca = (lista: THREE.TypedArray, tamanho: number, a: number, b: number) => {
    for (let k = 0; k < tamanho; k++) {
      const guardado = lista[a * tamanho + k]
      lista[a * tamanho + k] = lista[b * tamanho + k]
      lista[b * tamanho + k] = guardado
    }
  }
  if (copia.index) {
    const indices = copia.index.array
    for (let t = 0; t + 2 < indices.length; t += 3) troca(indices, 1, t + 1, t + 2)
  } else {
    for (const atributo of Object.values(copia.attributes) as THREE.BufferAttribute[])
      for (let t = 0; t + 2 < atributo.count; t += 3) troca(atributo.array, atributo.itemSize, t + 1, t + 2)
  }
  for (const nome of ['position', 'normal']) {
    const atributo = copia.getAttribute(nome) as THREE.BufferAttribute | undefined
    if (!atributo) continue
    for (let i = 0; i < atributo.count; i++) atributo.setX(i, -atributo.getX(i))
  }
  copia.computeBoundingBox()
  copia.computeBoundingSphere()
  return copia
}

function formasDa(sinal: number): FormasDaMao {
  const prontas = formasDaMao.get(sinal)
  if (prontas) return prontas
  // a mão do outro lado é o espelho da direita: montar de novo levaria uns 300 ms no meio do lance
  if (sinal < 0) {
    const direita = formasDa(1)
    const espelho: FormasDaMao = {
      tampa: espelhada(direita.tampa),
      tigela: espelhada(direita.tigela),
      brasa: espelhada(direita.brasa),
      palma: espelhada(direita.palma),
    }
    formasDaMao.set(sinal, espelho)
    return espelho
  }
  const formas: FormasDaMao = {
    tampa: regiaoDaMao(sinal, [distanciaDaMao], () => 0.005),
    // a tigela passa um pouco do contorno (embaixo das casas), pra não abrir fresta na beira
    tigela: regiaoDaMao(sinal, [(u, v) => distanciaDaMao(u, v) - 0.03], fundoDaMarca, {
      uv: true,
      cor: (u, v) => {
        const dentro = Math.max(0, -distanciaDaMao(u, v))
        return 0.95 - 0.35 * suave(Math.min(1, dentro / PAREDE)) - 0.2 * suave(Math.min(1, dentro / 0.9))
      },
    }),
    brasa: regiaoDaMao(sinal, [distanciaDaMao, (u, v) => -(distanciaDaMao(u, v) + BRASA)], (u, v) => fundoDaMarca(u, v) + 0.006, {
      passo: 0.04,
      cor: (u, v) => Math.pow(Math.max(0, 1 + distanciaDaMao(u, v) / BRASA), 1.5),
    }),
    palma: palmaGigante(sinal),
  }
  formasDaMao.set(sinal, formas)
  return formas
}

/** As partes da palma juntas pedem todas sem índice (a extrudada já vem assim). */
const semIndice = (geometria: THREE.BufferGeometry) => (geometria.index ? geometria.toNonIndexed() : geometria)

/** A palma gigante em 3D, no espaço do grupo da mão (o chão da palma em y = 0): a palma de cantos redondos com a
 * espessura e o bisel, os dedos (cápsulas afinando, deitados no chão), as juntas no dorso e as unhas. */
function palmaGigante(sinal: number): THREE.BufferGeometry {
  const partes: THREE.BufferGeometry[] = []
  const x = (u: number) => -sinal * u * ESCALA
  const z = (v: number) => v * ESCALA
  // a palma: o contorno de cantos redondos (encolhido do bisel), extrudado e deitado
  const bisel = 0.09 * ESCALA
  const l = PALMA.meiaLargura * ESCALA - bisel
  const [baixo, cima] = [PALMA.baixo * ESCALA + bisel, PALMA.cima * ESCALA - bisel]
  const r = PALMA.canto * ESCALA - bisel
  const forma = new THREE.Shape()
  forma.moveTo(-l + r, baixo)
  forma.lineTo(l - r, baixo)
  forma.absarc(l - r, baixo + r, r, -Math.PI / 2, 0, false)
  forma.lineTo(l, cima - r)
  forma.absarc(l - r, cima - r, r, 0, Math.PI / 2, false)
  forma.lineTo(-l + r, cima)
  forma.absarc(-l + r, cima - r, r, Math.PI / 2, Math.PI, false)
  forma.lineTo(-l, baixo + r)
  forma.absarc(-l + r, baixo + r, r, Math.PI, (Math.PI * 3) / 2, false)
  const grossura = PALMA.grossura * ESCALA
  const palma = new THREE.ExtrudeGeometry(forma, { depth: grossura, bevelEnabled: true, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 3, curveSegments: 10 })
  palma.deleteAttribute('uv')
  // o y da forma vai pro z (os dedos), a espessura pra baixo; depois o chão da palma em 0
  palma.rotateX(Math.PI / 2)
  palma.computeBoundingBox()
  palma.translate(0, -palma.boundingBox!.min.y, 0)
  partes.push(semIndice(palma))
  // os dedos: cápsulas afinando até a ponta, deitadas, a de baixo rente ao chão
  for (const [i, dedo] of DEDOS.entries()) {
    const raio = dedo.raio * ESCALA
    const comprimento = dedo.comprimento * ESCALA
    const capsula = new THREE.CapsuleGeometry(raio, comprimento, 6, 14)
    const posicoes = capsula.attributes.position
    for (let k = 0; k < posicoes.count; k++) {
      const t = Math.min(1, Math.max(0, (posicoes.getY(k) + comprimento / 2) / comprimento))
      const afina = 1 - AFINA * t
      posicoes.setX(k, posicoes.getX(k) * afina)
      posicoes.setZ(k, posicoes.getZ(k) * afina)
    }
    capsula.computeVertexNormals()
    const rumo = new THREE.Vector3(x(Math.sin(dedo.angulo)), 0, z(Math.cos(dedo.angulo))).normalize()
    capsula.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(CIMA, rumo))
    const base = new THREE.Vector3(x(dedo.base[0]), raio, z(dedo.base[1]))
    capsula.translate(base.x + (rumo.x * comprimento) / 2, base.y, base.z + (rumo.z * comprimento) / 2)
    capsula.deleteAttribute('uv')
    partes.push(semIndice(capsula))
    // a unha, perto da ponta, por cima
    const ponta = base.clone().addScaledVector(rumo, comprimento - raio * 0.35)
    const unha = new THREE.SphereGeometry(1, 12, 6)
    unha.scale(raio * 0.62, raio * 0.16, raio * 0.85)
    unha.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(FRENTE, rumo))
    unha.translate(ponta.x, raio * 1.86 * (1 - AFINA), ponta.z)
    unha.deleteAttribute('uv')
    partes.push(semIndice(unha))
    // a junta no dorso, na base do dedo (o polegar não: ela fica embaixo, do lado da palma)
    if (i < 4) {
      const junta = new THREE.SphereGeometry(1, 12, 8)
      junta.scale(raio * 1.05, raio * 0.55, raio * 1.1)
      junta.translate(base.x + rumo.x * raio * 0.4, grossura + bisel * 1.4, base.z + rumo.z * raio * 0.4)
      junta.deleteAttribute('uv')
      partes.push(semIndice(junta))
    }
  }
  // o monte do polegar, que liga o polegar à palma
  const monte = new THREE.SphereGeometry(1, 16, 10)
  monte.scale(0.5 * ESCALA, 0.3 * ESCALA, 0.62 * ESCALA)
  monte.translate(x(-0.6), 0.3 * ESCALA, z(-0.38))
  monte.deleteAttribute('uv')
  partes.push(semIndice(monte))
  const geometria = mergeGeometries(partes, false)
  for (const parte of partes) parte.dispose()
  return geometria
}

// --- os materiais e as texturas, feitos uma vez ------------------------------------------------------------------

/** A borda acesa da palma (o brilho de quem olha de lado): a malha um pouco inchada pela normal, somada à cena. */
const BORDA_VERTICE = `
uniform float inchar;
varying float vBorda;
void main() {
  vec4 noMundo = modelViewMatrix * vec4(position + normal * inchar, 1.0);
  vec3 n = normalize(normalMatrix * normal);
  vBorda = pow(1.0 - abs(dot(n, normalize(-noMundo.xyz))), 2.2);
  gl_Position = projectionMatrix * noMundo;
}`
const BORDA_FRAGMENTO = `
uniform vec3 cor;
uniform float forca;
varying float vBorda;
void main() {
  gl_FragColor = vec4(cor * vBorda * forca, 1.0);
}`

interface Materiais {
  palma: THREE.MeshStandardMaterial
  borda: THREE.ShaderMaterial
  coluna: THREE.MeshBasicMaterial
  roda: THREE.MeshBasicMaterial
  nuvem: THREE.MeshStandardMaterial
  sombra: THREE.MeshBasicMaterial
  tigela: THREE.MeshStandardMaterial
  brasa: THREE.MeshBasicMaterial
  tampa: THREE.MeshBasicMaterial
}
let materiais: Materiais | null = null

function canvasQuadrado(lado: number, altura = lado) {
  const canvas = document.createElement('canvas')
  canvas.width = lado
  canvas.height = altura
  // na memória comum, como as outras texturas desenhadas: o celular descarta a placa de vídeo em segundo plano
  return { canvas, ctx: canvas.getContext('2d', DESENHO_NA_MEMORIA) as CanvasRenderingContext2D }
}

/** Os raios de luz da coluna: faixas em pé, mais fortes em cima. */
function texturaDosRaios(): THREE.CanvasTexture {
  const { canvas, ctx } = canvasQuadrado(256, 128)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 256, 128)
  for (let i = 0; i < 46; i++) {
    const x = acaso(i * 3.3) * 256
    const largura = 2 + acaso(i * 5.1) * 12
    const forca = 0.25 + acaso(i * 7.7) * 0.55
    const degrade = ctx.createLinearGradient(0, 0, 0, 128)
    degrade.addColorStop(0, `rgba(255,255,255,${forca})`)
    degrade.addColorStop(0.7, `rgba(255,255,255,${forca * 0.35})`)
    degrade.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = degrade
    ctx.fillRect(x, 0, largura, 128)
    if (x + largura > 256) ctx.fillRect(x - 256, 0, largura, 128)
  }
  // por baixo de tudo, a luz que desce inteira, apagando embaixo
  const fundo = ctx.createLinearGradient(0, 0, 0, 128)
  fundo.addColorStop(0, 'rgba(255,255,255,0.35)')
  fundo.addColorStop(1, 'rgba(255,255,255,0.04)')
  ctx.fillStyle = fundo
  ctx.fillRect(0, 0, 256, 128)
  const textura = new THREE.CanvasTexture(canvas)
  textura.wrapS = THREE.RepeatWrapping
  textura.colorSpace = THREE.SRGBColorSpace
  return textura
}

/** A roda de luz: anéis, raios, pétalas e contas, em volta de um vão no meio. */
function texturaDaRoda(): THREE.CanvasTexture {
  const lado = 512
  const { canvas, ctx } = canvasQuadrado(lado)
  const m = lado / 2
  ctx.translate(m, m)
  ctx.strokeStyle = '#fff'
  ctx.fillStyle = '#fff'
  const anel = (raio: number, largura: number, alfa = 1) => {
    ctx.globalAlpha = alfa
    ctx.lineWidth = largura
    ctx.beginPath()
    ctx.arc(0, 0, raio, 0, Math.PI * 2)
    ctx.stroke()
  }
  anel(m * 0.97, 6)
  anel(m * 0.9, 2, 0.8)
  anel(m * 0.62, 4)
  anel(m * 0.56, 1.5, 0.7)
  anel(m * 0.34, 3, 0.9)
  // os raios entre os anéis de fora
  ctx.globalAlpha = 0.85
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2
    const comprido = i % 2 === 0
    ctx.lineWidth = comprido ? 3 : 1.5
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * m * 0.63, Math.sin(a) * m * 0.63)
    ctx.lineTo(Math.cos(a) * m * (comprido ? 0.9 : 0.8), Math.sin(a) * m * (comprido ? 0.9 : 0.8))
    ctx.stroke()
  }
  // as pétalas em volta do anel do meio
  for (let i = 0; i < 16; i++) {
    ctx.save()
    ctx.rotate((i / 16) * Math.PI * 2)
    ctx.globalAlpha = 0.75
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.ellipse(m * 0.46, 0, m * 0.11, m * 0.045, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 0.35
    ctx.fill()
    ctx.restore()
  }
  // as contas na beira
  ctx.globalAlpha = 1
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(Math.cos(a) * m * 0.935, Math.sin(a) * m * 0.935, i % 4 === 0 ? 5 : 2.5, 0, Math.PI * 2)
    ctx.fill()
  }
  const textura = new THREE.CanvasTexture(canvas)
  textura.colorSpace = THREE.SRGBColorSpace
  return textura
}

/** O fundo da marca: madeira esmagada, com as rachaduras de sempre por cima. */
function texturaDoFundo(): THREE.CanvasTexture {
  const { canvas, ctx } = canvasQuadrado(256)
  ctx.fillStyle = '#4a2f1a'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 60; i++) {
    ctx.globalAlpha = 0.25
    ctx.fillStyle = acaso(i) > 0.5 ? '#2a170b' : '#6b4729'
    ctx.fillRect(0, acaso(i * 4.4) * 256, 256, 1 + acaso(i * 2.2) * 3)
  }
  ctx.globalAlpha = 1
  const rachaduras = desenharRachaduras()
  ctx.drawImage(rachaduras.image as HTMLCanvasElement, 0, 0, 256, 256)
  rachaduras.dispose()
  const textura = new THREE.CanvasTexture(canvas)
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping
  textura.colorSpace = THREE.SRGBColorSpace
  return textura
}

function materiaisDaPalma(): Materiais {
  if (materiais) return materiais
  materiais = {
    palma: new THREE.MeshStandardMaterial({ color: OURO, emissive: OURO_FUNDO, emissiveIntensity: 0.75, metalness: 0.45, roughness: 0.32, transparent: true, opacity: 0 }),
    borda: new THREE.ShaderMaterial({
      vertexShader: BORDA_VERTICE,
      fragmentShader: BORDA_FRAGMENTO,
      uniforms: { cor: { value: new THREE.Color(OURO) }, forca: { value: 0 }, inchar: { value: 0.03 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    coluna: new THREE.MeshBasicMaterial({ map: texturaDosRaios(), color: 0xffd58a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    roda: new THREE.MeshBasicMaterial({ map: texturaDaRoda(), color: OURO, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    nuvem: new THREE.MeshStandardMaterial({ color: 0xf2e4c6, roughness: 1, metalness: 0, flatShading: true, emissive: 0xffc061, emissiveIntensity: 0.1, transparent: true, opacity: 0 }),
    sombra: new THREE.MeshBasicMaterial({ color: 0x0b0704, transparent: true, opacity: 0, depthWrite: false }),
    tigela: new THREE.MeshStandardMaterial({ map: texturaDoFundo(), vertexColors: true, roughness: 0.95, metalness: 0 }),
    // a brasa é somada (aditiva) mas fica com os opacos, desenhada antes da tampa: senão a tampa a esconderia
    brasa: new THREE.MeshBasicMaterial({ color: OURO, vertexColors: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    tampa: new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }),
  }
  return materiais
}

const BOLHA = new THREE.IcosahedronGeometry(1, 1)
const COLUNA = new THREE.CylinderGeometry(2.25, 2.85, 1, 40, 1, true).translate(0, 0.5, 0)
const RODA = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)

/** A ordem de desenho da marca, como na cratera: a tigela, a brasa e a peça capturada antes da tampa, e a tampa antes das
 * casas. */
const ORDEM_DA_TIGELA = -3
const ORDEM_DA_BRASA = -2.5
const ORDEM_DA_VITIMA = -2
const ORDEM_DA_TAMPA = -1

/** Os objetos da Palma, com os materiais de verdade, pra preparar os programas antes (aquecerEfeitos). */
export function objetosDaPalmaParaAquecer(): THREE.Object3D[] {
  const mat = materiaisDaPalma()
  const formas = formasDa(1)
  const grupo = new THREE.Group()
  grupo.add(
    new THREE.Mesh(formas.palma, mat.palma),
    new THREE.Mesh(formas.palma, mat.borda),
    new THREE.Mesh(COLUNA, mat.coluna),
    new THREE.Mesh(RODA, mat.roda),
    new THREE.Mesh(BOLHA, mat.nuvem),
    new THREE.Mesh(formas.tampa, mat.sombra),
    new THREE.Mesh(formas.tigela, mat.tigela),
    new THREE.Mesh(formas.brasa, mat.brasa),
    new THREE.Mesh(formas.tampa, mat.tampa),
  )
  return [grupo]
}

// --- a habilidade ------------------------------------------------------------------------------------------------

interface AvisosDaPalma {
  /** A palma em pé na frente do peito acende (o brilho de anime). */
  aoBrilhar: (palma: THREE.Vector3) => void
  aoTirarUmaPeca: (onde: THREE.Vector3) => void
  aoVoltarUmaPeca: (onde: THREE.Vector3) => void
  /** As nuvens começam a se juntar lá no alto. */
  aoNuvens: (centro: THREE.Vector3) => void
  /** Quem ataca salta pro céu (o impulso de anime). */
  aoSaltar: (pes: THREE.Vector3) => void
  /** O rastro de quem ataca subindo ou descendo, a cada quadro: onde está e a velocidade (casas/s). */
  aoRastro: (ponto: THREE.Vector3, velocidade: THREE.Vector3) => void
  /** As nuvens se abrem e a luz desce. */
  aoAbrirOCeu: (centro: THREE.Vector3) => void
  /** A palma gigante começa a se formar na luz. */
  aoFormarAPalma: (centro: THREE.Vector3) => void
  /** Quem atacou reaparece no ar, atrás do pulso. */
  aoReaparecer: (onde: THREE.Vector3) => void
  /** A palma e quem atacou começam a cair (o impulso). */
  aoDescer: (centro: THREE.Vector3) => void
  /** O ar empurrado pela palma caindo, em volta dela (`forca` de 0 a 1). */
  aoVento: (centro: THREE.Vector3, raio: number, giro: number, forca: number) => void
  /** A palma no tabuleiro: o golpe que decide. `peito` é o da peça capturada; `pontos`, pontos da marca (pra poeira). */
  aoEsmagar: (peito: THREE.Vector3, centro: THREE.Vector3, pontos: THREE.Vector3[]) => void
  /** Quem atacou pousa agachado, com a palma no chão. */
  aoPousar: (onde: THREE.Vector3) => void
  /** A palma se desfaz em luz, subindo. */
  aoDesfazer: (pontos: THREE.Vector3[]) => void
  /** A marca começa a fechar. */
  aoFechar: (centro: THREE.Vector3) => void
  /** Tudo de volta: a peça capturada sumiu, a marca fechou e as outras peças voltaram. */
  aoTerminar: () => void
}

interface Nuvem {
  malha: THREE.Mesh
  angulo: number
  distancia: number
  altura: number
  tamanho: number
  atraso: number
  fase: number
}

interface Palma {
  atacante: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  lugar: LugarDaPalma
  inicio: number
  chao: number
  origem: THREE.Vector3
  lado: 'Left' | 'Right'
  cavalo: boolean
  alturaDaVitima: number
  base: THREE.Vector3
  escalaDaVitima: THREE.Vector3
  giroDaVitima: { de: number; ate: number }
  giroDoPouso: number
  salto: THREE.AnimationAction | undefined
  ossos: OssoSalvo[]
  ossosDaVitima: OssoSalvo[]
  /** O céu: as nuvens, a coluna de luz e a roda; a palma gigante com a borda e a sombra dela; e a marca. */
  ceu: THREE.Group
  nuvens: Nuvem[]
  coluna: THREE.Mesh
  roda: THREE.Mesh
  mao: THREE.Group
  sombra: THREE.Mesh
  marca: THREE.Group
  outras: { peca: THREE.Object3D; altura: number; atraso: number }[]
  ultimaPosicao: THREE.Vector3 | null
  ultimoQuadro: number
  ventos: number
  marcos: Set<string>
  sumiu: boolean
  continua: () => boolean
  avisos: AvisosDaPalma
}

const palmas = new Set<Palma>()

export function palmaBudista(atacante: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDaPalma) {
  voltarAoDescanso(vitima)
  novaSequenciaRPG(vitima)
  novaSequenciaRPG(atacante)
  const mat = materiaisDaPalma()
  const lugar = ondeAPalmaCai(atacante, vitima)
  const formas = formasDa(lugar.sinal)
  const base = vitima.position.clone()
  const origem = atacante.position.clone()
  const alturaDaVitima = Math.max(0.5, new THREE.Box3().setFromObject(vitima).max.y - base.y)
  // a vítima vira pra quem ataca
  const praQuemAtaca = Math.atan2(origem.x - base.x, origem.z - base.z)
  const de = vitima.rotation.y
  const ate = de + Math.atan2(Math.sin(praQuemAtaca - de), Math.cos(praQuemAtaca - de))
  // pousando, quem ataca olha pro meio da palma
  const giroDoPouso = Math.atan2(lugar.centro.x - lugar.pouso.x, lugar.centro.z - lugar.pouso.z)

  // a borda e os raios levam um pouco da cor da facção
  const corDaBorda = new THREE.Color(OURO).lerp(new THREE.Color(cor), 0.35)
  mat.borda.uniforms.cor.value.copy(corDaBorda)
  mat.roda.color.copy(new THREE.Color(OURO).lerp(new THREE.Color(cor), 0.25))

  // o céu: as nuvens em volta do meio da mão, a coluna de luz e a roda
  const ceu = new THREE.Group()
  ceu.position.copy(lugar.meio).setY(0)
  const nuvens: Nuvem[] = Array.from({ length: 22 }, (_, i) => {
    const malha = new THREE.Mesh(BOLHA, mat.nuvem)
    malha.rotation.set(acaso(i) * 3, acaso(i + 4) * 3, 0)
    ceu.add(malha)
    const anel = i < 6 ? 0 : i < 14 ? 1 : 2
    return {
      malha,
      angulo: (i / 22) * Math.PI * 2 * 3.1 + acaso(i + 7),
      distancia: [0.45, 1.25, 2.05][anel] + acaso(i + 11) * 0.35,
      altura: ALTURA_DAS_NUVENS + (acaso(i + 13) - 0.5) * 0.5 - anel * 0.12,
      tamanho: [0.85, 0.75, 0.68][anel] + acaso(i + 2) * 0.3,
      atraso: anel * 0.18 + acaso(i + 9) * 0.25,
      fase: acaso(i + 5) * 6,
    }
  })
  const coluna = new THREE.Mesh(COLUNA, mat.coluna)
  coluna.scale.set(1, ALTURA_DAS_NUVENS + 0.3, 1)
  coluna.renderOrder = 2
  ceu.add(coluna)
  const roda = new THREE.Mesh(RODA, mat.roda)
  roda.position.y = ALTURA_DA_RODA
  roda.scale.setScalar(5.8)
  roda.renderOrder = 2
  ceu.add(roda)
  cena.add(ceu)

  // a palma gigante (com a borda acesa) e a sombra dela no chão
  const mao = new THREE.Group()
  mao.position.copy(lugar.centro).setY(ALTO_DA_FORMA)
  mao.rotation.y = lugar.giro
  const corpo = new THREE.Mesh(formas.palma, mat.palma)
  const borda = new THREE.Mesh(formas.palma, mat.borda)
  borda.renderOrder = 3
  mao.add(corpo, borda)
  mao.visible = false
  cena.add(mao)
  const sombra = new THREE.Mesh(formas.tampa, mat.sombra)
  sombra.position.copy(lugar.centro).setY(0.004)
  sombra.rotation.y = lugar.giro
  sombra.renderOrder = 1
  cena.add(sombra)

  // a marca, pronta embaixo do tampo (fechada até a palma chegar)
  const marca = new THREE.Group()
  marca.position.copy(lugar.centro).setY(0)
  marca.rotation.y = lugar.giro
  const tigela = new THREE.Mesh(formas.tigela, mat.tigela)
  tigela.renderOrder = ORDEM_DA_TIGELA
  tigela.receiveShadow = false
  const brasa = new THREE.Mesh(formas.brasa, mat.brasa)
  brasa.renderOrder = ORDEM_DA_BRASA
  const tampa = new THREE.Mesh(formas.tampa, mat.tampa)
  tampa.renderOrder = ORDEM_DA_TAMPA
  marca.add(tigela, brasa, tampa)
  marca.visible = false
  cena.add(marca)

  // o salto do clipe, tocado no ritmo de cada fase (o tempo dele é posto a cada quadro)
  tocarClipeRPGUmaVez(atacante, 'Mortal', { entrada: 0.15, saida: 0.3 })
  const salto = (atacante.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined)?.Mortal
  if (salto) {
    salto.paused = true
    salto.time = 0
  }
  atacante.userData.poseDeHabilidade = true
  vitima.userData.poseDeHabilidade = true

  // as outras peças saem do tabuleiro, a mais perto de quem ataca primeiro
  const pecas = (vitima.parent?.children ?? []).filter((peca) => peca !== atacante && peca !== vitima && peca.visible && peca.userData.tipo !== undefined)
  const longe = Math.max(1e-6, ...pecas.map((peca) => peca.position.distanceTo(origem)))
  const outras = pecas.map((peca) => {
    peca.userData.foraDoColiseu = true
    return { peca, altura: peca.position.y, atraso: (OUTRAS_EM_VOLTA * peca.position.distanceTo(origem)) / longe }
  })

  palmas.add({
    atacante,
    vitima,
    cena,
    lugar,
    inicio: agoraDoJogo(),
    chao: origem.y,
    origem,
    lado: ladoDaPalma(atacante),
    cavalo: String(atacante.userData.tipo) === 'n',
    alturaDaVitima,
    base,
    escalaDaVitima: vitima.scale.clone(),
    giroDaVitima: { de, ate },
    giroDoPouso,
    salto,
    ossos: [],
    ossosDaVitima: [],
    ceu,
    nuvens,
    coluna,
    roda,
    mao,
    sombra,
    marca,
    outras,
    ultimaPosicao: null,
    ultimoQuadro: 0,
    ventos: 0,
    marcos: new Set(),
    sumiu: false,
    continua,
    avisos,
  })
}

function primeiraVez(c: Palma, marco: string, t: number, quando: number): boolean {
  if (t < quando || c.marcos.has(marco)) return false
  c.marcos.add(marco)
  return true
}

/** A altura da palma gigante (o chão dela) agora, e se ela está à vista. */
function alturaDaMao(t: number): number {
  if (t < PALMA_ATE) return ALTO_DA_FORMA + (ALTURA_DO_MA - ALTO_DA_FORMA) * sobe(t, PALMA_DE, PALMA_ATE)
  if (t < DESCE) return ALTURA_DO_MA
  if (t < ACERTA) return ALTURA_DO_MA * (1 - fracao(t, DESCE, ACERTA) ** 1.9)
  return 0.4 * sobe(t, PALMA_SOME_DE, PALMA_SOME_ATE)
}

/** O tempo do clipe do salto agora. Escondido lá no alto, já fica no corpo em pé da descida, pra aparecer nele. */
function tempoDoSalto(c: Palma, t: number): number {
  const k = c.cavalo ? CLIPE_DO_CAVALO : CLIPE
  if (t < AGACHA_DE) return 0
  if (t < SALTA) return k.agacha * sobe(t, AGACHA_DE, SALTA)
  if (t < SUMIU) return k.agacha + (k.decola - k.agacha) * fracao(t, SALTA, SALTA + 200)
  if (t < ACERTA - 90) return k.desce
  if (t < ACERTA) return k.desce + (k.toca - k.desce) * fracao(t, ACERTA - 90, ACERTA)
  return k.toca + (k.pouso - k.toca) * fracao(t, ACERTA, ACERTA + 220)
}

/** Onde quem ataca está: na casa até o salto, subindo até sumir, e do "ma" em diante no pouso, descendo com a palma. */
function posicaoDeQuemAtaca(c: Palma, t: number): THREE.Vector3 {
  if (t < SALTA) return c.origem.clone()
  if (t < REAPARECE) return c.origem.clone().setY(c.chao + ALTURA_DO_CEU * fracao(t, SALTA, SUMIU) ** 2.2)
  if (t < ACERTA) return c.lugar.pouso.clone().setY(c.chao + alturaDaMao(Math.max(t, PALMA_ATE)))
  return c.lugar.pouso.clone().setY(c.chao)
}

/** Os braços de quem ataca: a saudação no começo (a palma em pé na frente do peito); na descida, a palma estendida pra
 * baixo e a outra em pé no peito; no pouso, a palma no chão. Por cima do clipe, pela IK. */
function posarQuemAtaca(c: Palma, t: number, agora: number) {
  const { atacante, lado } = c
  const outro = lado === 'Right' ? 'Left' : 'Right'
  const escala = atacante.scale.x
  const peito = ossoRPG(atacante, 'Spine2')?.getWorldPosition(new THREE.Vector3())
  const ombro = ossoRPG(atacante, `${lado}Arm`)?.getWorldPosition(new THREE.Vector3())
  if (!peito || !ombro) return
  const frente = FRENTE.clone().transformDirection(atacante.matrixWorld).setY(0).normalize()
  const praDentro = new THREE.Vector3(-frente.z, 0, frente.x).multiplyScalar(lado === 'Right' ? 1 : -1)
  // a mão em pé na frente do peito (a saudação), um pouco pro meio do corpo
  const emPe = (quem: 'Left' | 'Right') =>
    peito
      .clone()
      .addScaledVector(CIMA, 0.07 * escala)
      .addScaledVector(frente, 0.15 * escala)
      .addScaledVector(praDentro, (quem === lado ? 1 : -1) * 0.02 * escala)
  const tremor = (desenho: number, quanto: number) => new THREE.Vector3(acaso(desenho) - 0.5, acaso(desenho + 3) - 0.5, acaso(desenho + 6) - 0.5).multiplyScalar(quanto * escala)
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const maoLivre = (quem: 'Left' | 'Right') => !seguraArma(atacante, quem)
  // 1. a saudação, até o agachar
  const sauda = sobe(t, 0, SAUDA_ATE) * (1 - sobe(t, AGACHA_DE, SALTA))
  if (sauda > 0.001) {
    levarBracoAte(atacante, lado, emPe(lado).add(t > BRILHO ? tremor(desenho, 0.006) : new THREE.Vector3()), sauda)
    if (maoLivre(lado)) pedirMao(atacante, lado, 'espalmada')
  }
  // 2. no ar e no pouso
  if (t >= REAPARECE && t < LEVANTA_DE + 400) {
    const peso = 1 - sobe(t, LEVANTA_DE, LEVANTA_DE + 400)
    const noChao = t >= ACERTA
    let alvo: THREE.Vector3
    if (!noChao) alvo = ombro.clone().addScaledVector(frente, 0.22 * escala).addScaledVector(CIMA, -0.27 * escala)
    else if (c.cavalo) alvo = ombro.clone().addScaledVector(frente, 0.26 * escala).addScaledVector(CIMA, -0.12 * escala)
    else alvo = atacante.position.clone().addScaledVector(frente, 0.3 * escala).setY(c.chao + 0.05 * escala)
    if (t < DESCE) alvo.add(tremor(desenho, 0.008))
    levarBracoAte(atacante, lado, alvo, peso)
    levarBracoAte(atacante, outro, emPe(outro), peso)
    if (maoLivre(lado)) pedirMao(atacante, lado, 'espalmada')
    if (maoLivre(outro)) pedirMao(atacante, outro, 'espalmada')
  }
}

/** A peça capturada: vira pra quem ataca, olha pro céu tremendo e, com a palma descendo, é apertada pelo ar. */
function posarVitima(c: Palma, t: number, agora: number) {
  const { vitima } = c
  if (!vitima.visible || t >= ACERTA) return
  vitima.rotation.y = c.giroDaVitima.de + (c.giroDaVitima.ate - c.giroDaVitima.de) * sobe(t, 0, VIRA_ATE)
  // o ar empurrado pela palma: ela é apertada contra o chão
  const aperta = fracao(t, DESCE, ACERTA) ** 2
  const e = c.escalaDaVitima
  vitima.scale.set(e.x * (1 + 0.1 * aperta), e.y * (1 - 0.24 * aperta), e.z * (1 + 0.1 * aperta))
  const olha = sobe(t, OLHA_DE, OLHA_ATE)
  if (olha <= 0.001) return
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const treme = (acaso(desenho + 21) - 0.5) * (0.07 + 0.08 * aperta) * olha
  vitima.updateWorldMatrix(true, true)
  const lado = LADO.clone().transformDirection(vitima.matrixWorld)
  const frente = FRENTE.clone().transformDirection(vitima.matrixWorld)
  const girar = (nome: string, eixo: THREE.Vector3, angulo: number) => {
    const osso = ossoRPG(vitima, nome)
    if (osso) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
  }
  girar('Spine2', lado, -0.14 * olha + treme * 0.5 + 0.2 * aperta)
  girar('Neck', lado, -0.32 * olha)
  girar('Head', lado, -0.36 * olha + treme)
  girar('LeftArm', frente, 0.32 * olha + 0.5 * aperta)
  girar('RightArm', frente, -0.32 * olha - 0.5 * aperta)
  if (olha > 0.3) pedirMao(vitima, 'ambas', 'aberta')
}

/** O quanto a marca cedeu (0 a 1, passando um pouco do ponto) e o quanto ainda está aberta (1 aberta, 0 fechada). */
function estadoDaMarca(t: number): { cedeu: number; aberta: number } {
  if (t < ACERTA) return { cedeu: 0, aberta: 1 }
  const depois = t - ACERTA
  const cedeu = depois < 120 ? 1 - (1 - depois / 120) ** 3 : 1 + 0.08 * Math.sin((depois - 120) / 38) * Math.exp(-(depois - 120) / 120)
  return { cedeu, aberta: 1 - sobe(t, FECHA_DE, FECHA_DE + FECHA_MS) }
}

/** A altura do fundo da marca num ponto do tabuleiro, agora (o tampo, fora dela). */
function fundoEm(c: Palma, x: number, z: number, t: number): number {
  const { cedeu, aberta } = estadoDaMarca(t)
  if (aberta <= 0.001) return 0
  const d = new THREE.Vector3(x - c.lugar.centro.x, 0, z - c.lugar.centro.z)
  const u = d.dot(c.lugar.direita) / (ESCALA * c.lugar.sinal * aberta)
  const v = d.dot(c.lugar.frente) / (ESCALA * aberta)
  return fundoDaMarca(u, v) * cedeu * aberta
}

/** O quanto a palma (no alto, a meia largura dela) fica no caminho da câmera: as nuvens do lado de cá, vistas de lado e
 * de baixo (a câmera da luta olha de 20° a 46°), ficariam na frente dela. */
const RAIO_DA_PALMA = 3.3

/** O quanto a nuvem (no mundo, do tamanho `raio`) tampa a palma vista da câmera: 0 longe dela, 1 bem na frente. */
function tampaAPalma(nuvem: THREE.Vector3, raio: number, palma: THREE.Vector3, camera: THREE.Vector3): number {
  const praNuvem = nuvem.clone().sub(camera)
  const praPalma = palma.clone().sub(camera)
  const ate = praNuvem.length()
  const atePalma = praPalma.length()
  // atrás da palma (a mão é larga: a beira de cá fica bem mais perto que o meio), ou a câmera dentro dela: não tampa
  if (ate >= atePalma + RAIO_DA_PALMA || ate < 1e-3) return 0
  const angulo = praNuvem.angleTo(praPalma)
  const daPalma = Math.atan(RAIO_DA_PALMA / atePalma)
  const daNuvem = Math.atan(raio / ate)
  return suave(Math.min(1, Math.max(0, (daPalma + daNuvem - angulo) / (1.4 * daNuvem))))
}

function moverCeu(c: Palma, t: number, agora: number, camera?: THREE.Vector3) {
  const mat = materiaisDaPalma()
  const junta = fracao(t, NUVENS_DE, NUVENS_ATE)
  const abre = sobe(t, ABRE_DE, ABRE_ATE)
  const some = sobe(t, NUVENS_SOME_DE, NUVENS_SOME_ATE)
  // com o céu abrindo, as nuvens entre a câmera e a palma parada no "ma" se abrem de vez (encolhem até sumir) e não
  // voltam: na descida e no chão, a palma fica mais baixa que elas
  const abreDeVez = camera ? sobe(t, ABRE_DE, PALMA_DE + 200) : 0
  const palma = c.lugar.meio.clone().setY(c.chao + ALTURA_DO_MA + 0.25)
  const noMundo = new THREE.Vector3()
  mat.nuvem.opacity = Math.min(1, junta * 1.8) * (1 - some) * 0.95
  mat.nuvem.emissiveIntensity = 0.1 + 0.75 * abre * (1 - some)
  for (const n of c.nuvens) {
    // cada nuvem cresce no seu tempo e respira; abrindo, vai pra fora (o vão da luz) e, no fim, incha e some
    const cresce = suave(Math.min(1, Math.max(0, (junta - n.atraso) / (1 - n.atraso * 0.8))))
    const respira = 1 + 0.05 * Math.sin(agora / 430 + n.fase)
    const tamanho = n.tamanho * cresce * respira * (1 + 0.4 * some)
    const distancia = n.distancia + abre * (2.3 + 0.3 * acaso(n.fase)) + some * 0.8
    const angulo = n.angulo + agora / 9000
    n.malha.position.set(Math.cos(angulo) * distancia, n.altura + some * 0.6, Math.sin(angulo) * distancia)
    const sai = abreDeVez > 0 && camera ? abreDeVez * tampaAPalma(noMundo.copy(n.malha.position).add(c.ceu.position), tamanho, palma, camera) : 0
    n.malha.scale.set(tamanho * (1 - sai), tamanho * 0.62 * (1 - sai), tamanho * (1 - sai))
    n.malha.visible = n.malha.scale.x > 1e-3
  }
  // a coluna de luz desce do vão das nuvens (cresce de cima pra baixo), tremula e, depois do golpe, apaga
  const desce = sobe(t, ABRE_DE + 150, ABRE_ATE + 200)
  const luz = desce * (1 - sobe(t, LUZ_SOME_DE, LUZ_SOME_ATE))
  const clarao = t >= DESCE && t < ACERTA + 200 ? 0.35 * (1 - fracao(t, ACERTA, ACERTA + 200)) : 0
  mat.coluna.opacity = (0.62 + 0.06 * Math.sin(agora / 70)) * luz + clarao
  const alto = ALTURA_DAS_NUVENS + 0.3
  c.coluna.scale.set(1, Math.max(0.001, alto * desce), 1)
  c.coluna.position.y = alto * (1 - desce)
  c.coluna.visible = mat.coluna.opacity > 0.005
  if (c.coluna.visible) (mat.coluna.map as THREE.Texture).offset.x = agora / 26000
  // a roda de luz: aparece com a palma, gira e, na descida, abre e apaga
  const roda = sobe(t, PALMA_DE - 200, PALMA_ATE) * (1 - sobe(t, DESCE + 100, ACERTA + 400))
  mat.roda.opacity = 0.85 * roda
  c.roda.visible = roda > 0.005
  c.roda.rotation.y = agora / 2400
  c.roda.scale.setScalar(5.8 * (0.7 + 0.3 * sobe(t, PALMA_DE - 200, PALMA_ATE)) * (1 + 0.35 * fracao(t, DESCE, ACERTA + 400)))
  c.ceu.visible = mat.nuvem.opacity > 0.01 || c.coluna.visible || c.roda.visible
}

function moverMao(c: Palma, t: number, agora: number) {
  const mat = materiaisDaPalma()
  const forma = sobe(t, PALMA_DE, PALMA_ATE)
  const some = sobe(t, PALMA_SOME_DE, PALMA_SOME_ATE)
  const visivel = t >= PALMA_DE && some < 1
  c.mao.visible = visivel
  mat.palma.opacity = Math.min(1, forma * 1.3) * (1 - some)
  mat.palma.emissiveIntensity = 0.75 + 0.6 * (1 - forma) + 1.4 * some + (t >= DESCE && t < ACERTA ? 0.35 : 0)
  // a borda: forte enquanto se forma, um clarão na descida e no golpe, e se desfazendo
  const clarao = t >= DESCE ? Math.exp(-Math.max(0, t - DESCE) / 500) : 0
  mat.borda.uniforms.forca.value = (1.6 * (1 - forma) + 0.9 + 1.2 * clarao) * forma * (1 - some)
  mat.borda.uniforms.inchar.value = (0.03 + 0.06 * some) * ESCALA
  // no "ma", tremendo em dois
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const treme = t >= PALMA_ATE - 150 && t < DESCE ? 0.035 : 0
  c.mao.position.set(c.lugar.centro.x + (acaso(desenho) - 0.5) * treme, c.chao + alturaDaMao(t), c.lugar.centro.z + (acaso(desenho + 2) - 0.5) * treme)
  c.mao.scale.setScalar((0.6 + 0.4 * forma) * (1 + 0.08 * some))
  // a sombra da palma no chão, mais escura quanto mais perto ela chega
  const perto = t < PALMA_DE ? 0 : 1 - alturaDaMao(Math.min(t, ACERTA)) / ALTO_DA_FORMA
  ;(c.sombra.material as THREE.MeshBasicMaterial).opacity = t < ACERTA ? 0.12 * forma + 0.45 * perto * perto : 0
  c.sombra.visible = t >= PALMA_DE && t < ACERTA
  c.sombra.scale.setScalar(0.85 + 0.15 * perto)
}

function moverMarca(c: Palma, t: number) {
  const mat = materiaisDaPalma()
  const { cedeu, aberta } = estadoDaMarca(t)
  c.marca.visible = t >= ACERTA && aberta > 0.001
  if (!c.marca.visible) return
  c.marca.scale.set(Math.max(0.001, aberta), Math.max(0.001, cedeu * aberta), Math.max(0.001, aberta))
  // a beira em brasa: acesa no golpe, esfriando até apagar
  const brasa = 1 - sobe(t, ACERTA + 200, BRASA_ATE)
  mat.brasa.color.set(OURO).multiplyScalar(1.4 * brasa)
  ;(c.marca.children[1] as THREE.Mesh).visible = brasa > 0.01
}

/** As outras peças afundam nas casas (acelerando) e, com a marca fechada, voltam do chão (desacelerando). */
function moverOutras(c: Palma, t: number) {
  for (const [i, { peca, altura, atraso }] of c.outras.entries()) {
    if (!peca.parent) continue
    const sai = fracao(t, OUTRAS_DE + atraso, OUTRAS_DE + atraso + OUTRAS_SOMEM_MS)
    const volta = fracao(t, VOLTAM_DE + atraso, VOLTAM_DE + atraso + OUTRAS_VOLTAM_MS)
    const abaixo = OUTRAS_AFUNDAM * (volta > 0 ? Math.pow(1 - volta, 2) : sai * sai)
    peca.position.y = altura - abaixo
    peca.visible = abaixo < OUTRAS_AFUNDAM - 1e-3
    if (primeiraVez(c, `sai${i}`, t, OUTRAS_DE + atraso)) c.avisos.aoTirarUmaPeca(peca.position.clone().setY(c.chao))
    if (primeiraVez(c, `volta${i}`, t, VOLTAM_DE + atraso)) c.avisos.aoVoltarUmaPeca(peca.position.clone().setY(c.chao))
  }
}

/** A peça capturada esmagada: achata de uma vez no fundo da palma, fica um instante e a gravidade a puxa pra dentro. */
function esmagar(c: Palma, t: number) {
  const { vitima } = c
  if (t < ACERTA || c.sumiu) return
  const decorrido = t - ACERTA
  const a = Math.min(1, decorrido / 90)
  const e = c.escalaDaVitima
  vitima.scale.set(e.x * (1 + 0.5 * a), e.y * (0.76 - 0.6 * a), e.z * (1 + 0.5 * a))
  const fundo = fundoEm(c, c.base.x, c.base.z, t)
  let altura = c.base.y + (fundo - c.base.y) * a
  const engolindo = (decorrido - ACHATADA_MS) / 1000
  if (engolindo > 0) altura = fundo - 0.5 * GRAVIDADE * engolindo * engolindo
  vitima.position.y = altura
  if (altura < fundo - c.alturaDaVitima * 0.25 - 0.03) {
    c.sumiu = true
    vitima.visible = false
  }
}

/** Pontos espalhados pela mão (no chão, ou na altura `y`), pra poeira e pros brilhos. */
function pontosDaMao(c: Palma, y: number, quantos: number): THREE.Vector3[] {
  const passo = Math.max(1, Math.floor(AMOSTRAS.length / quantos))
  const pontos: THREE.Vector3[] = []
  for (let i = Math.floor(passo / 2); i < AMOSTRAS.length; i += passo) {
    const [u, v] = AMOSTRAS[i]
    pontos.push(naMao(c.lugar.centro, c.lugar.frente, c.lugar.direita, c.lugar.sinal, u, v).setY(y))
  }
  return pontos
}

function avisar(c: Palma, t: number) {
  if (primeiraVez(c, 'brilho', t, BRILHO)) {
    const mao = ossoRPG(c.atacante, `${c.lado}Hand`)?.getWorldPosition(new THREE.Vector3()) ?? c.origem.clone().setY(c.chao + 0.5 * c.atacante.scale.y)
    c.avisos.aoBrilhar(mao)
  }
  const alto = c.lugar.meio.clone().setY(c.chao + ALTURA_DAS_NUVENS)
  if (primeiraVez(c, 'nuvens', t, NUVENS_DE)) c.avisos.aoNuvens(alto)
  if (primeiraVez(c, 'salta', t, SALTA)) c.avisos.aoSaltar(c.origem.clone())
  if (primeiraVez(c, 'abre', t, ABRE_DE)) c.avisos.aoAbrirOCeu(alto)
  if (primeiraVez(c, 'forma', t, PALMA_DE)) c.avisos.aoFormarAPalma(c.lugar.centro.clone().setY(c.chao + ALTO_DA_FORMA))
  if (primeiraVez(c, 'reaparece', t, REAPARECE)) c.avisos.aoReaparecer(c.lugar.pouso.clone().setY(c.chao + ALTURA_DO_MA + 0.5 * c.atacante.scale.y))
  if (primeiraVez(c, 'desce', t, DESCE)) c.avisos.aoDescer(c.lugar.centro.clone().setY(c.chao + ALTURA_DO_MA))
  // o ar empurrado pela palma caindo: em volta dela, cada vez mais forte
  if (t >= DESCE && t < ACERTA) {
    const vez = Math.floor((t - DESCE) / 75)
    if (vez >= c.ventos) {
      c.ventos = vez + 1
      const centro = c.lugar.meio.clone().setY(c.chao + alturaDaMao(t) + 0.2)
      c.avisos.aoVento(centro, 2.3 + 0.3 * acaso(vez), vez * 1.3, 0.45 + 0.55 * fracao(t, DESCE, ACERTA))
    }
  }
  if (primeiraVez(c, 'acerta', t, ACERTA)) {
    // a peça capturada fica no fundo da marca, desenhada antes da tampa, e no buraco não recebe a sombra da madeira
    c.vitima.traverse((objeto) => {
      if (!(objeto as THREE.Mesh).isMesh) return
      objeto.renderOrder = ORDEM_DA_VITIMA
      objeto.receiveShadow = false
    })
    const peito = c.base.clone().setY(c.chao + c.alturaDaVitima * 0.35)
    c.avisos.aoEsmagar(peito, c.lugar.meio.clone().setY(c.chao), pontosDaMao(c, c.chao + 0.04, 10))
    c.avisos.aoPousar(c.lugar.pouso.clone())
  }
  if (primeiraVez(c, 'desfaz', t, PALMA_SOME_DE)) c.avisos.aoDesfazer(pontosDaMao(c, c.chao + 0.5, 9))
  if (primeiraVez(c, 'fecha', t, FECHA_DE)) c.avisos.aoFechar(c.lugar.meio.clone().setY(c.chao))
}

function encerrar(c: Palma) {
  palmas.delete(c)
  delete c.atacante.userData.poseDeHabilidade
  delete c.vitima.userData.poseDeHabilidade
  for (const objeto of [c.ceu, c.mao, c.sombra, c.marca]) objeto.removeFromParent()
  // as que ficaram fora voltam já no lugar delas
  for (const { peca, altura } of c.outras) {
    peca.position.y = altura
    peca.visible = true
    delete peca.userData.foraDoColiseu
  }
  if (c.salto) c.salto.paused = false
}

/** Antes dos clipes, a cada quadro. */
export function desfazerPosesDasPalmas() {
  for (const c of palmas) {
    restaurarOssos(c.ossosDaVitima)
    restaurarOssos(c.ossos)
  }
}

/** Depois dos clipes, a cada quadro. */
/** `camera`: as nuvens na frente da palma se abrem de vez. */
export function atualizarPalmas(agora: number, camera?: THREE.Camera) {
  const deOnde = camera?.getWorldPosition(new THREE.Vector3())
  for (const c of [...palmas]) {
    if (!c.continua() || !c.atacante.parent) {
      c.atacante.visible = true
      c.atacante.position.y = c.chao
      encerrar(c)
      continue
    }
    const t = agora - c.inicio
    if (c.salto) {
      // o salto do clipe no tempo da fase; no fim do agachado do pouso, ele segue sozinho e volta ao descanso
      if (t < LEVANTA_DE) {
        c.salto.paused = true
        c.salto.time = tempoDoSalto(c, t)
      } else c.salto.paused = false
    }
    const onde = posicaoDeQuemAtaca(c, t)
    c.atacante.position.copy(onde)
    if (t >= REAPARECE) c.atacante.rotation.y = c.giroDoPouso
    // lá no alto, fora de vista: some até reaparecer atrás da palma
    c.atacante.visible = t < SUMIU || t >= REAPARECE
    const voando = (t >= SALTA && t < SUMIU) || (t >= DESCE && t < ACERTA)
    if (voando && c.ultimaPosicao && agora > c.ultimoQuadro) {
      const velocidade = onde.clone().sub(c.ultimaPosicao).divideScalar((agora - c.ultimoQuadro) / 1000)
      c.avisos.aoRastro(onde.clone().add(new THREE.Vector3(0, 0.4 * c.atacante.scale.y, 0)), velocidade)
    }
    c.ultimaPosicao = onde.clone()
    c.ultimoQuadro = agora
    c.ossos = salvarOssos(c.atacante, OSSOS_DOS_BRACOS)
    c.ossosDaVitima = c.vitima.visible && t < ACERTA ? salvarOssos(c.vitima, OSSOS_DA_VITIMA) : []
    c.atacante.updateWorldMatrix(true, true)
    posarQuemAtaca(c, t, agora)
    posarVitima(c, t, agora)
    moverCeu(c, t, agora, deOnde)
    moverMao(c, t, agora)
    moverMarca(c, t)
    moverOutras(c, t)
    avisar(c, t)
    esmagar(c, t)
    // acaba com a peça engolida, a marca fechada e as outras de volta
    if (c.sumiu && t >= FIM) {
      encerrar(c)
      c.avisos.aoTerminar()
    }
  }
}
