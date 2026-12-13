import * as THREE from 'three'
import { voltarAoDescanso } from '../animacoes/gestos'
import { novaSequenciaRPG, tocarClipeRPGUmaVez } from '../pecas/modelosRPG'
import { apontarOsso, girarOssoNoMundo, levarBracoAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { abrirCratera, type Cratera } from './cratera'
import { acaso, QUADRO_EM_DOIS } from './efeitosDeAnime'
import { pedirMao, seguraArma } from '../pecas/dedos'

// O Trovão Divino, habilidade do cavalo (ideia e descrição do usuário, 30/11). Vale com ou sem a arma: quem sobe e desce
// é o cavalo inteiro, com o cavaleiro (o "peão dele").
//
//  1. O cavaleiro ergue o braço pro céu e a mão acende (o "tiin").
//  2. Um relâmpago cai do céu no cavalo, e os dois sobem com ele, rápido, até sumir lá no alto.
//  3. Uma nuvem escura se forma em cima da peça que vai ser capturada, com relâmpagos piscando dentro e a sombra no
//     chão; a peça olha pra cima, tremendo.
//  4. Uns segundos depois, um relâmpago sai da nuvem e o cavalo desce dentro dele, mergulhando, com uma pata só, a
//     dianteira direita, esticada no peito da peça (pedido do usuário, 30/11), e a esquerda encolhida: o golpe que decide. A peça é esmagada no chão, que cede numa cratera, e a gravidade a engole.
//  5. O cavalo pousa na casa e a nuvem se desfaz. A eletricidade continua em volta do cavalo e do cavaleiro por um bom
//     tempo, mesmo depois do lance (`eletrizar`).
//
// O cavalo usa o salto do próprio clipe ("Mortal"), tocado no ritmo de cada fase: a decolagem de nariz pra cima na
// subida, e o mergulho de nariz um pouco pra baixo na queda. Na queda, a pata dianteira direita estica até o peito (IK de
// dois ossos, com o casco na ponta da canela) e a esquerda fica encolhida, na pose do topo do salto. As poses do cavaleiro e da vítima vão por cima do clipe,
// desfeitas antes dos clipes e refeitas depois. Os instantes andam no relógio do jogo: no congelamento do impacto, tudo
// para junto.

/** Os instantes, em ms desde o começo. */
const ERGUE_ATE = 380
const BRILHO = 300
/** O relâmpago do céu: o cavalo sai do chão. */
const SOBE = 460
const SUMIU = 980
const NUVEM_DE = 700
const NUVEM_ATE = 1800
const OLHA_DE = 1050
const OLHA_ATE = 1550
/** O relâmpago sai da nuvem e o cavalo desce nele. */
const DESCE = 3050
/** As patas no peito: o golpe que decide. */
const ACERTA = 3230
const POUSA_ATE = 3750
const NUVEM_SOME_DE = 3450
const NUVEM_SOME_ATE = 4400
/** Depois do esmagamento: o tempo achatada no buraco e o quanto a gravidade puxa (casas/s²) até sumir. */
const ACHATADA_MS = 520
const GRAVIDADE = 2.6

/** O tempo do clipe do salto (s) em cada fase: agachar e decolar, subir de nariz pra cima, e o mergulho da descida (o
 * nariz um pouco pra baixo), que fica parado até o acerto; depois o clipe segue sozinho até o pouso. */
const CLIPE = { decola: 0.42, subindo: 0.6, descendo: 0.85 }
/** As patas da frente encolhidas, no topo do salto: a esquerda fica assim na descida. */
const PATAS_ENCOLHIDAS = 0.76
/** A pata dianteira direita no mergulho, no espaço do cavalo (medidas no clipe, sem a escala): o ombro dela, o comprimento
 * da perna até o casco, quanto ela estica e o rumo em que vai pro peito (graus abaixo da frente). */
const PATA_DIREITA = { ombro: new THREE.Vector3(-0.055, 0.577, 0.167), comprimento: 0.302, estica: 0.93, inclinacao: 35 }
/** O joelho (o carpo) da pata da frente dobra pra frente, no espaço do cavalo. */
const DOBRA_DA_PATA = new THREE.Vector3(0, 0.3, 1)
const OSSOS_DAS_PATAS = ['Pata_DD', 'Canela_DD', 'Pata_DE', 'Canela_DE']
/** A vítima vira pro cavalo no começo (ms). */
const VIRA_ATE = 450
/** Até onde o cavalo sobe (casas): bem acima de onde a câmera alcança. */
const ALTURA_DO_CEU = 7
const OSSOS_DO_CAVALEIRO = ['RightArm', 'RightForeArm', 'RightHand']
const OSSOS_DA_VITIMA = ['Spine2', 'Neck', 'Head', 'LeftArm', 'RightArm']

const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
const FRENTE = new THREE.Vector3(0, 0, 1)
/** O relâmpago: o miolo quase branco, azulado. */
const COR_DO_RAIO = 0xdcecff

const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

// --- o relâmpago ----------------------------------------------------------------------------------------------------
// Um zigue-zague de cilindros finos (o miolo branco e o halo da cor), redesenhado de desenho em desenho (12 por
// segundo, como no anime), com galhos curtos. Instanciado: um relâmpago inteiro é desenhado de uma vez só.

const SEGMENTO = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true)

export interface Relampago {
  grupo: THREE.Group
  miolo: THREE.InstancedMesh
  halo: THREE.InstancedMesh
  /** Desenha de `de` a `ate`: `desvio` é o quanto ele ziguezagueia (em casas), `grossura` o raio do miolo, `semente` o
   * desenho (o mesmo número, o mesmo zigue-zague) e `galhos` quantos galhos curtos saem dele. */
  desenhar: (de: THREE.Vector3, ate: THREE.Vector3, desvio: number, grossura: number, semente: number, galhos?: number) => void
  /** De 0 (apagado) a 1. */
  brilho: (valor: number) => void
  descartar: () => void
}

const matriz = new THREE.Matrix4()
const giro = new THREE.Quaternion()
const escala = new THREE.Vector3()
const meio = new THREE.Vector3()

export function criarRelampago(cena: THREE.Object3D, cor: THREE.ColorRepresentation, maximo = 40): Relampago {
  const grupo = new THREE.Group()
  const materialDoMiolo = new THREE.MeshBasicMaterial({ color: COR_DO_RAIO, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  const materialDoHalo = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).lerp(new THREE.Color(0x8fb8ff), 0.35), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
  const miolo = new THREE.InstancedMesh(SEGMENTO, materialDoMiolo, maximo)
  const halo = new THREE.InstancedMesh(SEGMENTO, materialDoHalo, maximo)
  for (const malha of [miolo, halo]) {
    malha.frustumCulled = false
    malha.count = 0
    grupo.add(malha)
  }
  cena.add(grupo)
  let usados = 0
  const segmento = (a: THREE.Vector3, b: THREE.Vector3, raio: number) => {
    if (usados >= maximo) return
    const comprimento = a.distanceTo(b)
    if (comprimento < 1e-5) return
    meio.copy(a).add(b).multiplyScalar(0.5)
    giro.setFromUnitVectors(CIMA, b.clone().sub(a).divideScalar(comprimento))
    matriz.compose(meio, giro, escala.set(raio, comprimento, raio))
    miolo.setMatrixAt(usados, matriz)
    matriz.compose(meio, giro, escala.set(raio * 3.4, comprimento, raio * 3.4))
    halo.setMatrixAt(usados, matriz)
    usados++
  }
  const zigueZague = (de: THREE.Vector3, ate: THREE.Vector3, partes: number, desvio: number, raio: number, semente: number): THREE.Vector3[] => {
    const rumo = ate.clone().sub(de)
    const lado1 = new THREE.Vector3().crossVectors(rumo, Math.abs(rumo.y) > 0.9 * rumo.length() ? LADO : CIMA).normalize()
    const lado2 = new THREE.Vector3().crossVectors(rumo, lado1).normalize()
    const pontos: THREE.Vector3[] = []
    for (let i = 0; i <= partes; i++) {
      const u = i / partes
      const amplitude = i === 0 || i === partes ? 0 : desvio * Math.sqrt(Math.sin(Math.PI * u))
      pontos.push(
        de
          .clone()
          .addScaledVector(rumo, u)
          .addScaledVector(lado1, (acaso(semente + i * 3.1) - 0.5) * 2 * amplitude)
          .addScaledVector(lado2, (acaso(semente + i * 7.7 + 1) - 0.5) * 2 * amplitude),
      )
    }
    for (let i = 0; i < partes; i++) segmento(pontos[i], pontos[i + 1], raio * (1 - 0.35 * (i / partes)))
    return pontos
  }
  return {
    grupo,
    miolo,
    halo,
    desenhar(de, ate, desvio, grossura, semente, galhos = 0) {
      usados = 0
      const partes = Math.max(4, Math.min(14, Math.round(de.distanceTo(ate) / Math.max(0.05, desvio * 1.6))))
      const pontos = zigueZague(de, ate, partes, desvio, grossura, semente)
      for (let g = 0; g < galhos; g++) {
        const onde = pontos[1 + Math.floor(acaso(semente + g * 13) * (pontos.length - 2))]
        const rumo = ate.clone().sub(de).normalize()
        const fora = new THREE.Vector3(acaso(semente + g * 5) - 0.5, acaso(semente + g * 9) - 0.5, acaso(semente + g * 11) - 0.5).normalize()
        const fim = onde.clone().addScaledVector(rumo.add(fora.multiplyScalar(1.4)).normalize(), de.distanceTo(ate) * (0.12 + 0.1 * acaso(semente + g)))
        zigueZague(onde, fim, 3, desvio * 0.5, grossura * 0.5, semente + 50 + g * 17)
      }
      miolo.count = usados
      halo.count = usados
      miolo.instanceMatrix.needsUpdate = true
      halo.instanceMatrix.needsUpdate = true
    },
    brilho(valor) {
      grupo.visible = valor > 0.01
      materialDoMiolo.opacity = Math.min(1, valor)
      materialDoHalo.opacity = 0.5 * Math.min(1, valor)
    },
    descartar() {
      grupo.removeFromParent()
      miolo.dispose()
      halo.dispose()
      materialDoMiolo.dispose()
      materialDoHalo.dispose()
    },
  }
}

// --- a nuvem ----------------------------------------------------------------------------------------------------------

interface Nuvem {
  grupo: THREE.Group
  material: THREE.MeshStandardMaterial
  bolhas: { malha: THREE.Mesh; tamanho: number; atraso: number; fase: number }[]
  sombra: THREE.Mesh
  raio: number
}

const BOLHA = new THREE.IcosahedronGeometry(1, 1)

/** A nuvem de tempestade: bolhas escuras juntas, achatadas embaixo, com a sombra redonda no chão. */
function criarNuvem(cena: THREE.Object3D, centro: THREE.Vector3, raio: number, chao: number): Nuvem {
  const grupo = new THREE.Group()
  grupo.position.copy(centro)
  const material = new THREE.MeshStandardMaterial({ color: 0x2b2e38, roughness: 1, metalness: 0, flatShading: true, emissive: 0x7f9cff, emissiveIntensity: 0, transparent: true, opacity: 0 })
  const bolhas: Nuvem['bolhas'] = []
  const lugares: [number, number, number, number][] = [
    // [ângulo (voltas), distância, altura, tamanho], em frações do raio
    [0, 0, 0.05, 0.5],
    ...Array.from({ length: 7 }, (_, k): [number, number, number, number] => [k / 7, 0.62, -0.02 + 0.06 * (k % 2), 0.36 + 0.06 * (k % 3)]),
    ...Array.from({ length: 5 }, (_, k): [number, number, number, number] => [k / 5 + 0.1, 0.34, 0.26, 0.34 + 0.04 * (k % 2)]),
    ...Array.from({ length: 3 }, (_, k): [number, number, number, number] => [k / 3 + 0.2, 0.14, 0.46, 0.28]),
  ]
  lugares.forEach(([volta, distancia, altura, tamanho], i) => {
    const malha = new THREE.Mesh(BOLHA, material)
    const angulo = volta * Math.PI * 2
    malha.position.set(Math.cos(angulo) * distancia * raio, altura * raio, Math.sin(angulo) * distancia * raio)
    malha.rotation.set(acaso(i) * 3, acaso(i + 4) * 3, 0)
    grupo.add(malha)
    bolhas.push({ malha, tamanho: tamanho * raio, atraso: (distancia * 0.6 + acaso(i + 9) * 0.4) * 0.55, fase: acaso(i + 2) * 6 })
  })
  cena.add(grupo)
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(raio * 1.15, 40), new THREE.MeshBasicMaterial({ color: 0x05060a, transparent: true, opacity: 0, depthWrite: false }))
  sombra.rotation.x = -Math.PI / 2
  sombra.position.set(centro.x, chao + 0.006, centro.z)
  sombra.renderOrder = 1
  cena.add(sombra)
  return { grupo, material, bolhas, sombra, raio }
}

function descartarNuvem(n: Nuvem) {
  n.grupo.removeFromParent()
  n.sombra.removeFromParent()
  n.sombra.geometry.dispose()
  ;(n.sombra.material as THREE.Material).dispose()
  n.material.dispose()
}

// --- a habilidade -------------------------------------------------------------------------------------------------

interface AvisosDoTrovao {
  /** A mão erguida acende (o brilho de anime). */
  aoBrilhar: (mao: THREE.Vector3) => void
  /** O relâmpago do céu cai no cavalo e ele sobe (o impulso de anime). */
  aoSubir: (onde: THREE.Vector3) => void
  /** O rastro do cavalo subindo ou descendo, a cada quadro: onde está e a velocidade (casas/s). */
  aoRastro: (ponto: THREE.Vector3, velocidade: THREE.Vector3) => void
  /** A nuvem começa a se formar (`centro` dela). */
  aoNuvem: (centro: THREE.Vector3) => void
  /** O vento girando na nuvem (`forca` de 0 a 1). */
  aoVento: (centro: THREE.Vector3, raio: number, giro: number, forca: number) => void
  /** Um relâmpago pisca dentro da nuvem. */
  aoPiscar: (ponto: THREE.Vector3) => void
  /** O relâmpago sai da nuvem e o cavalo desce. */
  aoDescer: (ponto: THREE.Vector3) => void
  /** A pata dianteira direita no peito: o golpe que decide. */
  aoAcertar: (peito: THREE.Vector3, chao: THREE.Vector3) => void
  /** O cavalo pousou na casa. */
  aoPousar: (onde: THREE.Vector3) => void
  /** A vítima já sumiu no chão e a cratera fechou. */
  aoTerminar: () => void
}

interface Trovao {
  cavalo: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.ColorRepresentation
  inicio: number
  ossos: OssoSalvo[]
  ossosDaVitima: OssoSalvo[]
  /** De onde o cavalo sai (os pés) e pra onde ele vai (a casa da vítima). */
  partida: THREE.Vector3
  base: THREE.Vector3
  /** Do cavalo pra vítima, no chão. */
  rumo: THREE.Vector3
  alturaDaVitima: number
  nuvem: Nuvem
  centroDaNuvem: THREE.Vector3
  raio: Relampago
  raiosDaNuvem: Relampago
  salto: THREE.AnimationAction | undefined
  /** Onde o cavalo fica no acerto (os pés dele), com a pata direita no peito da vítima, e o ponto do peito. */
  noAcerto: THREE.Vector3
  peito: THREE.Vector3
  ossosDasPatas: OssoSalvo[]
  /** O giro da vítima no começo e virada pro cavalo. */
  giroDaVitima: { de: number; ate: number }
  ultimaPosicao: THREE.Vector3 | null
  ultimoQuadro: number
  ventos: number
  piscadas: number
  marcos: Set<string>
  cratera: Cratera | null
  esmagada: { desde: number; escala: THREE.Vector3 } | null
  sumiu: boolean
  continua: () => boolean
  avisos: AvisosDoTrovao
}

const trovoes = new Set<Trovao>()

export function trovaoDivino(cavalo: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDoTrovao) {
  voltarAoDescanso(vitima)
  novaSequenciaRPG(vitima)
  novaSequenciaRPG(cavalo)
  const base = vitima.position.clone()
  const partida = cavalo.position.clone()
  const rumo = new THREE.Vector3(base.x - partida.x, 0, base.z - partida.z)
  if (rumo.lengthSq() < 1e-6) rumo.set(0, 0, 1)
  rumo.normalize()
  const alturaDaVitima = Math.max(0.5, new THREE.Box3().setFromObject(vitima).max.y - base.y)
  // a nuvem: acima da peça, bem mais larga que a casa
  const centroDaNuvem = base.clone().add(new THREE.Vector3(0, alturaDaVitima * 2.1 + 0.55, 0))
  const nuvem = criarNuvem(cena, centroDaNuvem, 0.62, base.y)
  const raio = criarRelampago(cena, cor, 48)
  const raiosDaNuvem = criarRelampago(cena, cor, 24)
  raio.brilho(0)
  raiosDaNuvem.brilho(0)
  // a vítima vira pro cavalo (ele está na casa de onde sai): o casco acerta o peito pela frente
  const de = vitima.rotation.y
  const ate = de + Math.atan2(Math.sin(Math.atan2(-rumo.x, -rumo.z) - de), Math.cos(Math.atan2(-rumo.x, -rumo.z) - de))
  // a pata direita no peito: o ponto da frente do peito e, dele, pra trás, onde o cavalo fica no mergulho
  const peito = base.clone().setY(base.y + alturaDaVitima * 0.5).addScaledVector(rumo, -0.08 * vitima.scale.x)
  const noAcerto = peito.clone().sub(cascoNoMergulho(rumo, cavalo.scale.x))
  // o salto do clipe, tocado no ritmo de cada fase (o tempo dele é posto a cada quadro)
  tocarClipeRPGUmaVez(cavalo, 'Mortal', { entrada: 0.15, saida: 0.3 })
  const salto = (cavalo.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined)?.Mortal
  if (salto) salto.paused = true
  cavalo.userData.poseDeHabilidade = true
  vitima.userData.poseDeHabilidade = true
  trovoes.add({
    cavalo,
    vitima,
    cena,
    cor,
    inicio: agoraDoJogo(),
    ossos: [],
    ossosDaVitima: [],
    partida,
    base,
    rumo,
    alturaDaVitima,
    nuvem,
    centroDaNuvem,
    raio,
    raiosDaNuvem,
    salto,
    noAcerto,
    peito,
    ossosDasPatas: [],
    giroDaVitima: { de, ate },
    ultimaPosicao: null,
    ultimoQuadro: 0,
    ventos: 0,
    piscadas: 0,
    marcos: new Set(),
    cratera: null,
    esmagada: null,
    sumiu: false,
    continua,
    avisos,
  })
}

function primeiraVez(c: Trovao, marco: string, t: number, quando: number): boolean {
  if (t < quando || c.marcos.has(marco)) return false
  c.marcos.add(marco)
  return true
}

/** O tempo do clipe do salto agora (até o acerto; depois o clipe anda sozinho). Escondido lá no alto, já fica no
 * mergulho, pra aparecer nele. */
function tempoDoSalto(t: number): number {
  if (t < SOBE) return CLIPE.decola * fracao(t, 0, SOBE)
  if (t < SUMIU) return CLIPE.decola + (CLIPE.subindo - CLIPE.decola) * sobe(t, SOBE, SUMIU)
  return CLIPE.descendo
}

/** Onde fica o casco da pata direita no mergulho, a partir dos pés do cavalo virado pra `rumo` (no mundo). */
function cascoNoMergulho(rumo: THREE.Vector3, escala: number): THREE.Vector3 {
  const a = THREE.MathUtils.degToRad(PATA_DIREITA.inclinacao)
  const noCavalo = PATA_DIREITA.ombro.clone().add(new THREE.Vector3(0, -Math.sin(a), Math.cos(a)).multiplyScalar(PATA_DIREITA.comprimento * PATA_DIREITA.estica))
  // o lado esquerdo do cavalo (+X dele) no mundo
  const lado = new THREE.Vector3().crossVectors(CIMA, rumo)
  return lado.multiplyScalar(noCavalo.x).addScaledVector(CIMA, noCavalo.y).addScaledVector(rumo, noCavalo.z).multiplyScalar(escala)
}

/** O casco na ponta da canela, no espaço do osso dela (da malha com esqueleto, na pose de ligação): o ponto mais baixo
 * que ela puxa. */
const cascos = new WeakMap<THREE.Object3D, THREE.Vector3 | null>()
function cascoDaCanela(cavalo: THREE.Object3D, canela: THREE.Object3D): THREE.Vector3 | null {
  if (cascos.has(canela)) return cascos.get(canela) ?? null
  let casco: THREE.Vector3 | null = null
  cavalo.traverse((filho) => {
    if (casco || !(filho instanceof THREE.SkinnedMesh)) return
    const indice = filho.skeleton.bones.indexOf(canela as THREE.Bone)
    if (indice < 0) return
    const { position, skinIndex, skinWeight } = filho.geometry.attributes
    let maisBaixo: THREE.Vector3 | null = null
    for (let i = 0; i < position.count; i++) {
      let peso = 0
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === indice) peso += skinWeight.getComponent(i, k)
      if (peso < 0.5) continue
      const v = new THREE.Vector3().fromBufferAttribute(position, i)
      if (!maisBaixo || v.y < maisBaixo.y) maisBaixo = v
    }
    if (maisBaixo) casco = maisBaixo.applyMatrix4(filho.bindMatrix).applyMatrix4(filho.skeleton.boneInverses[indice])
  })
  cascos.set(canela, casco)
  return casco
}

/** O giro de um osso no clipe, num instante (as patas encolhidas). */
const girosDoClipe = new WeakMap<THREE.AnimationClip, Map<string, THREE.Quaternion | null>>()
function giroNoClipe(clipe: THREE.AnimationClip, osso: string, tempo: number): THREE.Quaternion | null {
  let doClipe = girosDoClipe.get(clipe)
  if (!doClipe) girosDoClipe.set(clipe, (doClipe = new Map()))
  const chave = `${osso}@${tempo}`
  if (!doClipe.has(chave)) {
    const trilha = clipe.tracks.find((k) => k.name === `${osso}.quaternion`)
    const valor = trilha ? new THREE.QuaternionLinearInterpolant(trilha.times, trilha.values, 4, new Float32Array(4)).evaluate(tempo) : null
    doClipe.set(chave, valor ? new THREE.Quaternion().fromArray(Array.from(valor)) : null)
  }
  return doClipe.get(chave) ?? null
}

/** A pata direita esticada até `alvo` (o casco nele), com o joelho pra frente; a esquerda encolhida. */
function posarPatas(c: Trovao, alvo: THREE.Vector3, peso: number) {
  const { cavalo } = c
  const ombro = cavalo.getObjectByName('Pata_DD')
  const canela = cavalo.getObjectByName('Canela_DD')
  const casco = canela ? cascoDaCanela(cavalo, canela) : null
  if (ombro && canela && casco) {
    const naRaiz = ombro.getWorldPosition(new THREE.Vector3())
    const noMeio = canela.getWorldPosition(new THREE.Vector3())
    const primeiro = naRaiz.distanceTo(noMeio)
    const segundo = noMeio.distanceTo(canela.localToWorld(casco.clone()))
    const rumo = alvo.clone().sub(naRaiz)
    const distancia = Math.min(rumo.length(), (primeiro + segundo) * 0.995)
    rumo.normalize()
    const aoLongo = (primeiro * primeiro - segundo * segundo + distancia * distancia) / (2 * distancia)
    const dobra = DOBRA_DA_PATA.clone().transformDirection(cavalo.matrixWorld)
    dobra.addScaledVector(rumo, -dobra.dot(rumo)).normalize()
    const meio = naRaiz.clone().addScaledVector(rumo, aoLongo).addScaledVector(dobra, Math.sqrt(Math.max(0, primeiro * primeiro - aoLongo * aoLongo)))
    apontarOsso(ombro, canela, meio, peso)
    // a canela: o casco (que não é osso) vai pro ponto final
    const joelho = canela.getWorldPosition(new THREE.Vector3())
    const agora = canela.localToWorld(casco.clone()).sub(joelho).normalize()
    const final = naRaiz.clone().addScaledVector(rumo, distancia).sub(joelho).normalize()
    girarOssoNoMundo(canela, new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(agora, final), peso))
  }
  const clipe = c.salto?.getClip()
  if (!clipe) return
  for (const nome of ['Pata_DE', 'Canela_DE']) {
    const osso = cavalo.getObjectByName(nome)
    const encolhida = giroNoClipe(clipe, nome, PATAS_ENCOLHIDAS)
    if (osso && encolhida) osso.quaternion.slerp(encolhida, peso)
  }
  cavalo.updateWorldMatrix(true, true)
}

function salvarOssosDasPatas(cavalo: THREE.Object3D): OssoSalvo[] {
  return OSSOS_DAS_PATAS.flatMap((nome): OssoSalvo[] => {
    const osso = cavalo.getObjectByName(nome)
    return osso ? [[osso, osso.quaternion.clone()]] : []
  })
}

/** Onde o cavalo está (os pés). */
function posicaoDoCavalo(c: Trovao, t: number): THREE.Vector3 {
  if (t < SOBE) return c.partida.clone()
  if (t < DESCE) {
    // dispara pro céu, acelerando
    const u = fracao(t, SOBE, SUMIU)
    return c.partida.clone().setY(c.partida.y + ALTURA_DO_CEU * u ** 2.2)
  }
  if (t < ACERTA) {
    // desce da nuvem, reto e cada vez mais rápido, até as patas no peito da vítima
    const u = fracao(t, DESCE, ACERTA)
    const alto = c.centroDaNuvem.y - 0.1
    return c.noAcerto.clone().setY(alto + (c.noAcerto.y - alto) * u ** 1.6)
  }
  // esmagando: afunda junto com a vítima até o chão e anda até o meio da casa
  const u = sobe(t, ACERTA, POUSA_ATE)
  const chao = c.noAcerto.clone().lerp(c.base, u)
  chao.y = c.noAcerto.y + (c.base.y - c.noAcerto.y) * Math.min(1, fracao(t, ACERTA, ACERTA + 160) ** 0.7)
  return chao
}

function posarCavaleiro(c: Trovao, t: number, agora: number) {
  const { cavalo } = c
  // o braço direito erguido pro céu, chamando o raio, até o pouso
  const peso = sobe(t, 0, ERGUE_ATE) * (1 - sobe(t, ACERTA + 200, POUSA_ATE))
  if (peso <= 0.001) return
  const ombro = ossoRPG(cavalo, 'RightArm')
  if (!ombro) return
  const mao = ombro.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.27 * cavalo.scale.y, 0)).addScaledVector(c.rumo, 0.05 * cavalo.scale.x)
  // a mão treme com a força do raio, de desenho em desenho
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  if (t > SOBE) mao.add(new THREE.Vector3(acaso(desenho) - 0.5, acaso(desenho + 3) - 0.5, acaso(desenho + 6) - 0.5).multiplyScalar(0.012 * cavalo.scale.x))
  levarBracoAte(cavalo, 'Right', mao, peso)
  // a palma aberta pro céu chamando o raio; com o raio, os dedos crispados de força (com a lança, segura a lança)
  if (peso > 0.05 && !seguraArma(cavalo, 'Right')) pedirMao(cavalo, 'Right', t < SOBE ? 'espalmada' : 'garra')
}

function posarVitima(c: Trovao, t: number, agora: number) {
  const { vitima } = c
  if (!vitima.visible || c.esmagada) return
  vitima.rotation.y = c.giroDaVitima.de + (c.giroDaVitima.ate - c.giroDaVitima.de) * sobe(t, 0, VIRA_ATE)
  // olha pra nuvem: a cabeça e o pescoço pra trás, o peito arqueado, os braços um pouco abertos de medo, tremendo
  const olha = sobe(t, OLHA_DE, OLHA_ATE)
  if (olha <= 0.001) return
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const treme = (acaso(desenho + 21) - 0.5) * 0.07 * olha
  vitima.updateWorldMatrix(true, true)
  const lado = LADO.clone().transformDirection(vitima.matrixWorld)
  const frente = FRENTE.clone().transformDirection(vitima.matrixWorld)
  const girar = (nome: string, eixo: THREE.Vector3, angulo: number) => {
    const osso = ossoRPG(vitima, nome)
    if (osso) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
  }
  girar('Spine2', lado, -0.14 * olha + treme * 0.5)
  girar('Neck', lado, -0.32 * olha)
  girar('Head', lado, -0.36 * olha + treme)
  girar('LeftArm', frente, 0.32 * olha)
  girar('RightArm', frente, -0.32 * olha)
  if (olha > 0.3) pedirMao(vitima, 'ambas', 'aberta')
}

function moverNuvem(c: Trovao, t: number, agora: number) {
  const { nuvem } = c
  const forma = fracao(t, NUVEM_DE, NUVEM_ATE)
  const some = sobe(t, NUVEM_SOME_DE, NUVEM_SOME_ATE)
  nuvem.material.opacity = Math.min(1, forma * 1.6) * (1 - some) * 0.96
  nuvem.grupo.visible = nuvem.material.opacity > 0.01
  ;(nuvem.sombra.material as THREE.MeshBasicMaterial).opacity = 0.32 * suave(forma) * (1 - some)
  nuvem.grupo.rotation.y = agora / 2600
  for (const b of nuvem.bolhas) {
    // cada bolha cresce no seu tempo, de dentro pra fora, e respira devagar; desfazendo, incha e some
    const cresce = suave(Math.min(1, Math.max(0, (forma - b.atraso) / (1 - b.atraso * 0.9))))
    const respira = 1 + 0.05 * Math.sin(agora / 420 + b.fase)
    const tamanho = b.tamanho * cresce * respira * (1 + 0.35 * some)
    b.malha.scale.set(tamanho, tamanho * 0.72, tamanho)
    b.malha.visible = tamanho > 1e-3
  }
  // os relâmpagos dentro da nuvem: piscadas curtas, cada vez mais seguidas até a descida
  const piscando = t >= NUVEM_DE + 400 && t < NUVEM_SOME_DE
  const ritmo = t < DESCE - 700 ? 430 : 170
  const vez = Math.floor((t - NUVEM_DE) / ritmo)
  if (piscando && vez > c.piscadas) {
    c.piscadas = vez
    const a = c.centroDaNuvem.clone().add(new THREE.Vector3((acaso(vez) - 0.5) * 1.1, -0.1 + acaso(vez + 1) * 0.25, (acaso(vez + 2) - 0.5) * 1.1).multiplyScalar(nuvem.raio))
    const b = a.clone().add(new THREE.Vector3((acaso(vez + 3) - 0.5) * 0.9, -0.25 - 0.3 * acaso(vez + 4), (acaso(vez + 5) - 0.5) * 0.9).multiplyScalar(nuvem.raio))
    c.raiosDaNuvem.desenhar(a, b, 0.06, 0.008, vez * 7.3, 1)
    c.avisos.aoPiscar(a)
  }
  const desdeAPiscada = (t - NUVEM_DE) % ritmo
  const aceso = piscando && desdeAPiscada < 110 ? 1 - desdeAPiscada / 110 : 0
  c.raiosDaNuvem.brilho(aceso)
  nuvem.material.emissiveIntensity = 0.55 * aceso + (t > DESCE && t < ACERTA + 200 ? 0.8 : 0)
}

/** O relâmpago grande: do céu até o cavalo subindo, e da nuvem até o peito da vítima na descida. */
function moverRaio(c: Trovao, t: number, agora: number) {
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const peito = c.peito
  if (t >= SOBE - 40 && t < SOBE + 380) {
    const cavalo = posicaoDoCavalo(c, t).add(new THREE.Vector3(0, 0.45 * c.cavalo.scale.y, 0))
    c.raio.desenhar(c.partida.clone().setY(c.partida.y + ALTURA_DO_CEU + 2), cavalo, 0.16, 0.016, desenho * 3.7, 3)
    c.raio.brilho(1 - fracao(t, SOBE + 180, SOBE + 380))
  } else if (t >= DESCE - 110 && t < ACERTA + 320) {
    c.raio.desenhar(c.centroDaNuvem.clone().setY(c.centroDaNuvem.y - 0.15), peito, 0.13, t < ACERTA ? 0.014 : 0.024, desenho * 5.1, 3)
    // pisca antes (o aviso), acende inteiro na descida e apaga depois do acerto
    const antes = t < DESCE ? (desenho % 2 ? 0.9 : 0.25) : 1
    c.raio.brilho(antes * (1 - fracao(t, ACERTA + 120, ACERTA + 320)))
  } else c.raio.brilho(0)
}

/** A vítima esmagada: achata de uma vez sob as patas, fica no buraco um instante e a gravidade a puxa pra dentro. */
function esmagar(c: Trovao, t: number) {
  const { vitima } = c
  if (!c.esmagada || c.sumiu) return
  const decorrido = t - c.esmagada.desde
  const a = Math.min(1, decorrido / 90)
  const e = c.esmagada.escala
  vitima.scale.set(e.x * (1 + 0.45 * a), e.y * (1 - 0.78 * a), e.z * (1 + 0.45 * a))
  const fundo = c.cratera ? c.cratera.fundoEm(c.base.x, c.base.z) : c.base.y
  let altura = c.base.y + (fundo - c.base.y) * a
  const engolindo = (decorrido - ACHATADA_MS) / 1000
  if (engolindo > 0) altura = fundo - 0.5 * GRAVIDADE * engolindo * engolindo
  vitima.position.y = altura
  if (altura < fundo - c.alturaDaVitima * 0.25 - 0.03) {
    c.sumiu = true
    vitima.visible = false
  }
}

function avisar(c: Trovao, t: number) {
  if (primeiraVez(c, 'brilho', t, BRILHO)) {
    const mao = ossoRPG(c.cavalo, 'RightHand')?.getWorldPosition(new THREE.Vector3()) ?? c.cavalo.position.clone().setY(0.9 * c.cavalo.scale.y)
    c.avisos.aoBrilhar(mao)
  }
  if (primeiraVez(c, 'sobe', t, SOBE)) c.avisos.aoSubir(c.partida.clone().setY(c.partida.y + 0.4 * c.cavalo.scale.y))
  if (primeiraVez(c, 'nuvem', t, NUVEM_DE)) c.avisos.aoNuvem(c.centroDaNuvem.clone())
  // o vento da nuvem se formando, girando
  if (t >= NUVEM_DE && t < DESCE) {
    const vez = Math.floor((t - NUVEM_DE) / 260)
    if (vez >= c.ventos) {
      c.ventos = vez + 1
      const forca = 0.3 + 0.5 * fracao(t, NUVEM_DE, DESCE)
      c.avisos.aoVento(c.centroDaNuvem.clone().setY(c.centroDaNuvem.y - 0.15), c.nuvem.raio * (1.3 + 0.2 * acaso(vez)), vez * 1.1, forca)
    }
  }
  if (primeiraVez(c, 'desce', t, DESCE)) c.avisos.aoDescer(c.centroDaNuvem.clone().setY(c.centroDaNuvem.y - 0.2))
  if (primeiraVez(c, 'acerta', t, ACERTA)) {
    const peito = c.peito.clone()
    c.esmagada = { desde: t, escala: c.vitima.scale.clone() }
    c.cratera = abrirCratera(c.cena, c.vitima, c.base, c.rumo, c.alturaDaVitima * 0.75, 4)
    c.avisos.aoAcertar(peito, c.base.clone())
  }
  if (primeiraVez(c, 'pousa', t, ACERTA + 160)) c.avisos.aoPousar(c.base.clone())
}

function encerrar(c: Trovao) {
  trovoes.delete(c)
  delete c.cavalo.userData.poseDeHabilidade
  delete c.vitima.userData.poseDeHabilidade
  descartarNuvem(c.nuvem)
  c.raio.descartar()
  c.raiosDaNuvem.descartar()
  if (c.salto) c.salto.paused = false
}

/** A peça no meio de um Trovão Divino: nessa hora não começa um gesto. */
export function estaNoTrovao(peca: THREE.Object3D): boolean {
  for (const c of trovoes) if (c.cavalo === peca || c.vitima === peca) return true
  return false
}

/** Antes dos clipes, a cada quadro. */
export function desfazerPosesDosTrovoes() {
  for (const c of trovoes) {
    restaurarOssos(c.ossosDaVitima)
    restaurarOssos(c.ossosDasPatas)
    restaurarOssos(c.ossos)
  }
}

/** Depois dos clipes, a cada quadro. */
export function atualizarTrovoes(agora: number) {
  for (const c of [...trovoes]) {
    if (!c.continua() || !c.cavalo.parent) {
      c.cavalo.visible = true
      c.cavalo.position.y = c.base.y
      c.cratera?.fechar(() => undefined)
      encerrar(c)
      continue
    }
    const t = agora - c.inicio
    // o salto do clipe no tempo da fase; depois do acerto ele segue sozinho até o pouso e volta ao descanso
    if (c.salto) {
      if (t < ACERTA) {
        c.salto.paused = true
        c.salto.time = tempoDoSalto(t)
      } else c.salto.paused = false
    }
    const onde = posicaoDoCavalo(c, t)
    c.cavalo.position.copy(onde)
    // lá no alto, fora de vista: some até descer
    c.cavalo.visible = t < SUMIU || t >= DESCE
    // o rastro de luz e as linhas de velocidade, subindo e descendo
    const voando = (t >= SOBE && t < SUMIU) || (t >= DESCE && t < ACERTA)
    if (voando && c.ultimaPosicao && agora > c.ultimoQuadro) {
      const velocidade = onde.clone().sub(c.ultimaPosicao).divideScalar((agora - c.ultimoQuadro) / 1000)
      c.avisos.aoRastro(onde.clone().add(new THREE.Vector3(0, 0.4 * c.cavalo.scale.y, 0)), velocidade)
    }
    c.ultimaPosicao = onde.clone()
    c.ultimoQuadro = agora
    c.ossos = salvarOssos(c.cavalo, OSSOS_DO_CAVALEIRO)
    c.ossosDaVitima = c.vitima.visible && !c.esmagada ? salvarOssos(c.vitima, OSSOS_DA_VITIMA) : []
    c.cavalo.updateWorldMatrix(true, true)
    posarCavaleiro(c, t, agora)
    // a pata direita no peito, da descida até o esmagamento (o casco desce com a peça achatando), e solta no pouso
    c.ossosDasPatas = []
    const pesoDaPata = t < DESCE ? 0 : 1 - sobe(t, ACERTA + 150, ACERTA + 450)
    if (pesoDaPata > 0.001) {
      c.ossosDasPatas = salvarOssosDasPatas(c.cavalo)
      const casco = t < ACERTA ? onde.clone().add(c.peito.clone().sub(c.noAcerto)) : c.peito.clone().setY(c.peito.y + (c.base.y + 0.05 - c.peito.y) * fracao(t, ACERTA, ACERTA + 160))
      posarPatas(c, casco, pesoDaPata)
    }
    posarVitima(c, t, agora)
    moverNuvem(c, t, agora)
    moverRaio(c, t, agora)
    avisar(c, t)
    esmagar(c, t)
    // acaba quando a vítima já sumiu no chão, a nuvem se desfez e o cavalo pousou
    if (c.sumiu && t >= Math.max(NUVEM_SOME_ATE, POUSA_ATE)) {
      c.cavalo.position.copy(c.base)
      encerrar(c)
      const cratera = c.cratera
      if (cratera) window.setTimeout(() => cratera.fechar(() => c.continua() && c.avisos.aoTerminar()), 200)
      else c.avisos.aoTerminar()
    }
  }
}

// --- a eletricidade que fica ------------------------------------------------------------------------------------------
// Depois do trovão (pedido do usuário: "por um médio período de tempo"), arcos curtos de eletricidade correm em volta do
// cavalo e do cavaleiro, piscando de desenho em desenho, cada vez mais raros até sumir. Seguem a peça aonde ela for; se
// ela sair do tabuleiro, somem junto.

const ELETRICIDADE_MS = 7500
const ARCOS = 5
/** Onde os arcos nascem, no espaço do cavalo: o corpo do cavalo e o cavaleiro em cima. */
const CORPO_DO_CAVALO = { x: 0.17, y0: 0.14, y1: 0.86, z0: -0.3, z1: 0.42 }

export function eletrizar(cena: THREE.Object3D, peca: THREE.Object3D, cor: THREE.ColorRepresentation, avisos: { aoEstalar: (ponto: THREE.Vector3) => void }) {
  const raios = criarRelampago(cena, cor, ARCOS * 5)
  // os arcos são desenhados no espaço da peça e o grupo copia a posição dela a cada quadro
  raios.grupo.matrixAutoUpdate = false
  const inicio = performance.now()
  let desenhoAnterior = -1
  let proximoEstalo = 250
  const ponto = (semente: number) =>
    new THREE.Vector3(
      (acaso(semente) - 0.5) * 2 * CORPO_DO_CAVALO.x,
      CORPO_DO_CAVALO.y0 + acaso(semente + 1) * (CORPO_DO_CAVALO.y1 - CORPO_DO_CAVALO.y0),
      CORPO_DO_CAVALO.z0 + acaso(semente + 2) * (CORPO_DO_CAVALO.z1 - CORPO_DO_CAVALO.z0),
    )
  const quadro = (agora: number) => {
    const decorrido = agora - inicio
    if (decorrido >= ELETRICIDADE_MS || !peca.parent || !peca.visible) {
      raios.descartar()
      return
    }
    peca.updateWorldMatrix(true, false)
    cena.updateWorldMatrix(true, false)
    raios.grupo.matrix.copy(cena.matrixWorld).invert().multiply(peca.matrixWorld)
    raios.grupo.matrixWorldNeedsUpdate = true
    // cada vez mais fraca: no fim, só um arco aqui e ali
    const forca = 1 - suave(decorrido / ELETRICIDADE_MS)
    const desenho = Math.floor(decorrido / QUADRO_EM_DOIS)
    if (desenho !== desenhoAnterior) {
      desenhoAnterior = desenho
      // os arcos deste desenho: cada um aparece ou não, pela força que resta
      const segmentos: [THREE.Vector3, THREE.Vector3][] = []
      for (let k = 0; k < ARCOS; k++) {
        const semente = desenho * 31.7 + k * 5.3
        if (acaso(semente + 9) > 0.25 + 0.65 * forca) continue
        const de = ponto(semente)
        const ate = de.clone().add(new THREE.Vector3(acaso(semente + 3) - 0.5, acaso(semente + 4) - 0.5, acaso(semente + 5) - 0.5).normalize().multiplyScalar(0.09 + 0.12 * acaso(semente + 6)))
        segmentos.push([de, ate])
      }
      // um relâmpago só com vários arcos: cada um é um zigue-zague curto
      let usados = 0
      for (const [de, ate] of segmentos) usados += desenharArco(raios, de, ate, desenho + usados, usados)
      raios.miolo.count = usados
      raios.halo.count = usados
      raios.miolo.instanceMatrix.needsUpdate = true
      raios.halo.instanceMatrix.needsUpdate = true
    }
    raios.brilho((0.55 + 0.45 * forca) * (desenho % 3 === 0 ? 0.7 : 1))
    if (decorrido >= proximoEstalo && forca > 0.25) {
      proximoEstalo = decorrido + 500 + 900 * (1 - forca) + Math.random() * 600
      avisos.aoEstalar(ponto(decorrido).applyMatrix4(peca.matrixWorld))
    }
    requestAnimationFrame(quadro)
  }
  requestAnimationFrame(quadro)
}

/** Um arco curto (quatro segmentos em zigue-zague) a partir da instância `primeiro`; devolve quantos usou. */
function desenharArco(raios: Relampago, de: THREE.Vector3, ate: THREE.Vector3, semente: number, primeiro: number): number {
  const partes = 4
  const rumo = ate.clone().sub(de)
  const lado = new THREE.Vector3().crossVectors(rumo, CIMA)
  if (lado.lengthSq() < 1e-8) lado.set(1, 0, 0)
  lado.normalize()
  const outro = new THREE.Vector3().crossVectors(rumo, lado).normalize()
  let anterior = de.clone()
  let usados = 0
  for (let i = 1; i <= partes; i++) {
    const u = i / partes
    const desvio = i === partes ? 0 : 0.025
    const proximo = de
      .clone()
      .addScaledVector(rumo, u)
      .addScaledVector(lado, (acaso(semente + i * 2.3) - 0.5) * 2 * desvio)
      .addScaledVector(outro, (acaso(semente + i * 4.1) - 0.5) * 2 * desvio)
    const comprimento = anterior.distanceTo(proximo)
    if (comprimento > 1e-5 && primeiro + usados < raios.miolo.instanceMatrix.count) {
      meio.copy(anterior).add(proximo).multiplyScalar(0.5)
      giro.setFromUnitVectors(CIMA, proximo.clone().sub(anterior).divideScalar(comprimento))
      matriz.compose(meio, giro, escala.set(0.0045, comprimento, 0.0045))
      raios.miolo.setMatrixAt(primeiro + usados, matriz)
      matriz.compose(meio, giro, escala.set(0.016, comprimento, 0.016))
      raios.halo.setMatrixAt(primeiro + usados, matriz)
      usados++
    }
    anterior = proximo
  }
  return usados
}
