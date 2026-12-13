import * as THREE from 'three'
import { voltarAoDescanso } from '../animacoes/gestos'
import { novaSequenciaRPG } from '../pecas/modelosRPG'
import { apontarOsso, girarOssoNoMundo, levarBracoAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { abrirCratera, type Cratera } from './cratera'
import { acaso, QUADRO_EM_DOIS } from './efeitosDeAnime'
import { naDensidade } from '../sensacao/densidade'
import { pedirMao, seguraArma } from '../pecas/dedos'

// A Presença do Rei, habilidade do rei (ideia e descrição do usuário, 1/12). Vale com ou sem o cetro: o rei não sai do
// lugar, estende a mão pra peça e a gravidade daquele lugar vai aumentando aos poucos.
//
//  1. O rei estende a mão, de palma pra baixo, e ela acende (o "tiin").
//  2. A gravidade cresce no lugar da peça: o chão escurece, anéis se fecham pro meio e riscos caem do alto, cada vez mais.
//     A peça vira pro rei e vai se curvando pra ele; tenta reagir (se ergue um pouco, tremendo), mas não aguenta.
//  3. Os joelhos cedem: ela se ajoelha, as mãos vão ao chão, e ela se curva até a cabeça encostar no chão (a mão do rei
//     vai descendo junto, como se apertasse).
//  4. A gravidade aumenta de uma vez: a mão do rei desce num tranco, a peça é esmagada contra o chão, que cede numa
//     cratera, e a gravidade a engole (o golpe que decide).
//
// As poses vão por cima do clipe, desfeitas antes dos clipes e refeitas depois, no relógio do jogo (no congelamento do
// impacto, tudo para).
//
// No cavalo (pedido do usuário, 11/12), o peso dobra as pernas: primeiro as da frente (os joelhos vão ao chão e ele
// fica de focinho pra baixo), depois as de trás, até deitar; e o corpo vai sendo achatado aos poucos, com o cavaleiro
// apertado contra o pescoço do cavalo, abraçado a ele. O esmagamento vem por cima disso.

const BRILHO = 260
const PESA_DE = 380
/** Curvada pro rei, de pé. */
const CURVA_ATE = 1500
/** Os joelhos cedendo, até ajoelhada. */
const AJOELHA_DE = 1400
const AJOELHA_ATE = 2300
/** Curvando até a cabeça no chão. */
const ENCOSTA_ATE = 3150
/** A gravidade aumenta de uma vez: o esmagamento. */
const ESMAGA = 3400
/** As tentativas de reagir: quando começam (ms) e quanto duram. */
const REAGE = [1050, 1950, 2780]
const REAGE_MS = 340
/** Depois do esmagamento: o tempo achatada no buraco e a gravidade que a puxa pra dentro do chão (casas/s²). */
const ACHATADA_MS = 520
const GRAVIDADE = 3

// A pose com a cabeça no chão (medidas no tamanho natural da peça; todas as seis têm a mesma cabeça: uma esfera de raio
// 0,07, com o centro 0,039 acima do osso da cabeça, e o chapéu, a mitra ou a coroa por cima dela)
/** O quanto a coxa tomba pra trás quando o quadril recua pros calcanhares. */
const RECUO_DA_COXA = 0.5
/** O quanto os joelhos se abrem (a coxa gira pro lado, radianos). */
const ABRE_OS_JOELHOS = 0.5
/** O quanto as costas se endireitam com a cabeça no chão (da curva de pé). */
const ENDIREITA = 0.6
/** O raio da canela: com ela deitada, o joelho fica a essa altura do chão. */
const JOELHO = 0.05
const RAIO_DA_CABECA = 0.07
const CENTRO_DA_CABECA = 0.039
const FOLGA_DA_CABECA = 0.004
/** O pescoço desce do peito até a cabeça; a cabeça quase deitada, o rosto pro chão e o chapéu rente a ele. */
const PESCOCO_ABAIXO = 0.75
const CABECA_ABAIXO = 0.1
/** As mãos espalmadas no chão, dos lados da cabeça. */
const MAO_AO_LADO_DA_CABECA = 0.13
const MAO_ATRAS_DA_CABECA = 0.03
/** Até onde a mão vai, na fração do braço esticado: perto do fim do alcance, um nada a mais na distância joga o cotovelo
 * longe (o braço estalava ao alcançar o chão). */
const ALCANCE = 0.93
/** O quanto o cavaleiro se deita sobre o pescoço do cavalo (radianos, além da curva). */
const CAVALEIRO_DEITA = 0.45

// As pernas do cavalo dobrando (ângulos no mundo, a partir da vertical): a de cima com o joelho pra frente (as da frente)
// ou pra trás (as de trás), e a canela deitando pro outro lado, até o casco passar da altura do joelho
const JOELHO_DO_CAVALO = 0.8
const CANELA_DO_CAVALO = 1.75
/** O quanto as da frente já cedem na curva, antes de dobrar. */
const CEDE_NA_CURVA = 0.12
/** A grossura da canela deitada (na fração do comprimento dela): o joelho fica a essa altura do chão. */
const CANELA_DEITADA = 0.21
/** Meio casco (na fração da canela): com a canela inclinada, a ponta dele é que desce mais. */
const PONTA_DO_CASCO = 0.14
/** Achatado aos poucos, antes do esmagamento: o quanto baixa e o quanto se espalha pros lados. */
const AMASSA = 0.24
const ESPALHA = 0.1
/** O pescoço do cavalo baixando com o peso, e o rabo entre as pernas. */
const PESCOCO_DO_CAVALO = 0.45
/** Inclinado pra frente, ele ergue a cabeça (o quanto da inclinação), como o cavalo de verdade ao ajoelhar: senão o
 * focinho entrava no chão. */
const CABECA_ERGUIDA = 0.8
const RABO_DO_CAVALO = 0.6
/** O cavaleiro apertado: o quanto as costas se curvam mais, e a cabeça deitada de lado no pescoço do cavalo. */
const CAVALEIRO_CURVA = 0.18
const CAVALEIRO_DE_LADO = 0.45

const CIMA = new THREE.Vector3(0, 1, 0)
const LADO = new THREE.Vector3(1, 0, 0)
const OSSOS_DA_VITIMA = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot']
const OSSOS_DO_CAVALO = ['Pata_DD', 'Canela_DD', 'Pata_DE', 'Canela_DE', 'Pata_TD', 'Canela_TD', 'Pata_TE', 'Canela_TE', 'Pescoco', 'Cauda']
const OSSOS_DO_REI = ['RightArm', 'RightForeArm', 'RightHand']

const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

interface AvisosDaPresenca {
  aoBrilhar: (mao: THREE.Vector3) => void
  /** A gravidade começa a crescer (o impulso de anime). */
  aoPesar: (centro: THREE.Vector3) => void
  /** Cada tentativa de reagir que não aguenta. */
  aoReagir: (numero: number) => void
  /** Os joelhos batem no chão. */
  aoAjoelhar: (onde: THREE.Vector3) => void
  /** O ar sendo puxado pra baixo, girando (`forca` de 0 a 1). */
  aoVento: (centro: THREE.Vector3, raio: number, giro: number, forca: number) => void
  /** A gravidade aumenta de uma vez: a peça esmagada (o golpe que decide). */
  aoEsmagar: (peito: THREE.Vector3, chao: THREE.Vector3) => void
  /** A peça já sumiu no chão e a cratera fechou. */
  aoTerminar: () => void
}

interface Presenca {
  rei: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.ColorRepresentation
  inicio: number
  ossosDoRei: OssoSalvo[]
  ossosDaVitima: OssoSalvo[]
  base: THREE.Vector3
  /** Da vítima pro rei, no chão. */
  praORei: THREE.Vector3
  giroDaVitima: { de: number; ate: number }
  alturaDaVitima: number
  /** O comprimento da canela (do joelho ao pé), no mundo: o quanto o corpo desce ao ajoelhar. */
  canela: number
  /** O comprimento da coxa (do quadril ao joelho), no mundo. */
  coxa: number
  /** O comprimento do braço esticado (do ombro ao pulso), no mundo. */
  braco: number
  cavalo: boolean
  /** As medidas das pernas do cavalo (só nele). */
  pernas: PernasDoCavalo | null
  /** A escala da peça antes de ser achatada. */
  escala: THREE.Vector3
  campo: CampoDeGravidade
  marcos: Set<string>
  ventos: number
  cratera: Cratera | null
  /** Esmagada: a pose de quando a gravidade saltou (ela fica assim, achatada), a escala e o quanto a peça estava abaixo
   * do chão naquela hora (o que estava no chão vai pro fundo da cratera). */
  esmagada: { desde: number; escala: THREE.Vector3; pose: OssoSalvo[]; abaixo: number } | null
  sumiu: boolean
  continua: () => boolean
  avisos: AvisosDaPresenca
}

/** As pernas do cavalo no espaço da peça (sem a escala dela): o comprimento dos dois pedaços e onde ficam as juntas de
 * cima, as da frente e as de trás. */
interface PernasDoCavalo {
  /** Da junta de cima (a Pata) à do meio (a Canela). */
  cima: number
  /** Da junta do meio ao casco, no chão. */
  baixo: number
  /** A altura das juntas de cima. */
  altura: number
  /** O quanto as juntas de cima ficam pra frente do centro da peça (as de trás, negativo). */
  naFrente: number
  atras: number
}

function medirPernasDoCavalo(vitima: THREE.Object3D): PernasDoCavalo | null {
  const naPeca = (nome: string) => {
    const osso = ossoRPG(vitima, nome)
    return osso ? vitima.worldToLocal(osso.getWorldPosition(new THREE.Vector3())) : null
  }
  const [pata, canela, pataDeTras] = ['Pata_DE', 'Canela_DE', 'Pata_TE'].map(naPeca)
  if (!pata || !canela || !pataDeTras) return null
  return { cima: pata.distanceTo(canela), baixo: canela.y, altura: (pata.y + pataDeTras.y) / 2, naFrente: pata.z, atras: pataDeTras.z }
}

const presencas = new Set<Presenca>()

// --- o campo de gravidade: o chão escurecendo, os anéis se fechando e os riscos caindo ---------------------------------

interface CampoDeGravidade {
  grupo: THREE.Group
  sombra: THREE.Mesh
  aneis: { malha: THREE.Mesh; fase: number }[]
  riscos: THREE.InstancedMesh
  dadosDosRiscos: { x: number; z: number; fase: number; velocidade: number }[]
  materialDosAneis: THREE.MeshBasicMaterial
  materialDosRiscos: THREE.MeshBasicMaterial
}

const RAIO_DO_CAMPO = 0.52
const RISCOS = 46

function criarCampo(cena: THREE.Object3D, base: THREE.Vector3, cor: THREE.ColorRepresentation): CampoDeGravidade {
  const grupo = new THREE.Group()
  grupo.position.copy(base)
  const sombra = new THREE.Mesh(new THREE.CircleGeometry(RAIO_DO_CAMPO * 1.15, 40), new THREE.MeshBasicMaterial({ color: 0x0b0614, transparent: true, opacity: 0, depthWrite: false }))
  sombra.rotation.x = -Math.PI / 2
  sombra.position.y = 0.007
  sombra.renderOrder = 1
  grupo.add(sombra)
  const materialDosAneis = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).lerp(new THREE.Color(0x7a3cff), 0.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  const aneis = Array.from({ length: 4 }, (_, i) => {
    const malha = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48), materialDosAneis)
    malha.rotation.x = -Math.PI / 2
    malha.position.y = 0.012
    grupo.add(malha)
    return { malha, fase: i / 4 }
  })
  const materialDosRiscos = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).lerp(new THREE.Color(0xd8c8ff), 0.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  const quantosRiscos = naDensidade(RISCOS, 20)
  const riscos = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.16, 0.006), materialDosRiscos, quantosRiscos)
  riscos.frustumCulled = false
  grupo.add(riscos)
  const dadosDosRiscos = Array.from({ length: quantosRiscos }, (_, i) => {
    const angulo = acaso(i + 3) * Math.PI * 2
    const r = Math.sqrt(acaso(i + 7)) * RAIO_DO_CAMPO
    return { x: Math.cos(angulo) * r, z: Math.sin(angulo) * r, fase: acaso(i + 11), velocidade: 0.8 + acaso(i + 13) * 0.6 }
  })
  cena.add(grupo)
  return { grupo, sombra, aneis, riscos, dadosDosRiscos, materialDosAneis, materialDosRiscos }
}

const matriz = new THREE.Matrix4()
const semGiro = new THREE.Quaternion()
const escalaDoRisco = new THREE.Vector3()
const lugarDoRisco = new THREE.Vector3()

/** O campo na força de agora (0 a 1, e acima de 1 no esmagamento). */
function moverCampo(c: CampoDeGravidade, forca: number, agora: number, alturaDaVitima: number) {
  ;(c.sombra.material as THREE.MeshBasicMaterial).opacity = 0.45 * Math.min(1, forca)
  c.materialDosAneis.opacity = 0.75 * Math.min(1, forca)
  for (const anel of c.aneis) {
    // cada anel nasce na borda e se fecha pro meio, mais depressa quanto mais forte
    const u = (agora / (1400 - 700 * Math.min(1, forca)) + anel.fase) % 1
    anel.malha.scale.setScalar(Math.max(0.02, RAIO_DO_CAMPO * (1 - u)))
    anel.malha.visible = forca > 0.02
  }
  c.materialDosRiscos.opacity = 0.8 * Math.min(1, forca)
  const total = c.dadosDosRiscos.length
  const quantos = Math.round(total * Math.min(1, forca))
  const alto = alturaDaVitima * 2.2
  for (let i = 0; i < total; i++) {
    const d = c.dadosDosRiscos[i]
    const u = (agora / (700 / d.velocidade / (0.6 + Math.min(1.4, forca))) + d.fase) % 1
    lugarDoRisco.set(d.x, alto * (1 - u), d.z)
    escalaDoRisco.setScalar(i < quantos ? 1 : 0)
    escalaDoRisco.y = i < quantos ? 1 + Math.min(1.5, forca) : 0
    matriz.compose(lugarDoRisco, semGiro, escalaDoRisco)
    c.riscos.setMatrixAt(i, matriz)
  }
  c.riscos.instanceMatrix.needsUpdate = true
}

function descartarCampo(c: CampoDeGravidade) {
  c.grupo.removeFromParent()
  c.sombra.geometry.dispose()
  ;(c.sombra.material as THREE.Material).dispose()
  for (const anel of c.aneis) anel.malha.geometry.dispose()
  c.materialDosAneis.dispose()
  c.riscos.geometry.dispose()
  c.materialDosRiscos.dispose()
  c.riscos.dispose()
}

// --- a habilidade --------------------------------------------------------------------------------------------------

export function presencaDoRei(rei: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDaPresenca) {
  voltarAoDescanso(vitima)
  novaSequenciaRPG(vitima)
  const base = vitima.position.clone()
  const praORei = new THREE.Vector3(rei.position.x - base.x, 0, rei.position.z - base.z)
  if (praORei.lengthSq() < 1e-6) praORei.set(0, 0, 1)
  praORei.normalize()
  // a vítima vira pro rei
  const de = vitima.rotation.y
  const alvo = Math.atan2(praORei.x, praORei.z)
  const ate = de + Math.atan2(Math.sin(alvo - de), Math.cos(alvo - de))
  const alturaDaVitima = Math.max(0.5, new THREE.Box3().setFromObject(vitima).max.y - base.y)
  vitima.updateWorldMatrix(true, true)
  const coxaDe = ossoRPG(vitima, 'LeftUpLeg')
  const joelho = ossoRPG(vitima, 'LeftLeg')
  const pe = ossoRPG(vitima, 'LeftFoot')
  const canela = joelho && pe ? joelho.getWorldPosition(new THREE.Vector3()).distanceTo(pe.getWorldPosition(new THREE.Vector3())) : alturaDaVitima * 0.2
  const coxa = coxaDe && joelho ? coxaDe.getWorldPosition(new THREE.Vector3()).distanceTo(joelho.getWorldPosition(new THREE.Vector3())) : alturaDaVitima * 0.2
  const [ombro, cotovelo, pulso] = ['LeftArm', 'LeftForeArm', 'LeftHand'].map((nome) => ossoRPG(vitima, nome)?.getWorldPosition(new THREE.Vector3()))
  const braco = ombro && cotovelo && pulso ? ombro.distanceTo(cotovelo) + cotovelo.distanceTo(pulso) : alturaDaVitima * 0.22
  const cavalo = vitima.userData.tipo === 'n'
  rei.userData.poseDeHabilidade = true
  vitima.userData.poseDeHabilidade = true
  presencas.add({
    rei,
    vitima,
    cena,
    cor,
    inicio: agoraDoJogo(),
    ossosDoRei: [],
    ossosDaVitima: [],
    base,
    praORei,
    giroDaVitima: { de, ate },
    alturaDaVitima,
    canela,
    coxa,
    braco,
    cavalo,
    pernas: cavalo ? medirPernasDoCavalo(vitima) : null,
    escala: vitima.scale.clone(),
    campo: criarCampo(cena, base, cor),
    marcos: new Set(),
    ventos: 0,
    cratera: null,
    esmagada: null,
    sumiu: false,
    continua,
    avisos,
  })
}

function primeiraVez(p: Presenca, marco: string, t: number, quando: number): boolean {
  if (t < quando || p.marcos.has(marco)) return false
  p.marcos.add(marco)
  return true
}

/** A força da gravidade agora: cresce aos poucos até o esmagamento, quando salta. */
function forcaDaGravidade(t: number): number {
  if (t < PESA_DE) return 0
  if (t < ESMAGA) return 0.15 + 0.85 * fracao(t, PESA_DE, ESMAGA) ** 1.3
  return 1.8 * (1 - 0.5 * fracao(t, ESMAGA, ESMAGA + 900))
}

/** O quanto a peça se ergue numa tentativa de reagir (0 a 1): sobe depressa, segura um instante e a gravidade vence,
 * cada vez mais depressa, até cair de novo, mais fundo. */
function reacao(t: number): number {
  let maior = 0
  for (const de of REAGE) {
    const u = (t - de) / REAGE_MS
    if (u <= 0 || u >= 1) continue
    const r = u < 0.4 ? Math.sin((Math.PI / 2) * (u / 0.4)) : 1 - ((u - 0.4) / 0.6) ** 2
    maior = Math.max(maior, r)
  }
  return maior
}

function posarRei(p: Presenca, t: number, agora: number) {
  const { rei } = p
  const ergue = sobe(t, 0, BRILHO)
  const solta = 1 - sobe(t, ESMAGA + 400, ESMAGA + 1000)
  const peso = ergue * solta
  if (peso <= 0.001) return
  const ombro = ossoRPG(rei, 'RightArm')
  if (!ombro) return
  const praVitima = p.praORei.clone().negate()
  // a mão estendida pra peça, de palma pra baixo, descendo com a gravidade; no esmagamento, num tranco
  const desce = t < ESMAGA ? 0.12 * fracao(t, PESA_DE, ESMAGA) : 0.12 + 0.14 * (1 - (1 - fracao(t, ESMAGA, ESMAGA + 90)) ** 3)
  const mao = ombro
    .getWorldPosition(new THREE.Vector3())
    .addScaledVector(praVitima, 0.26 * rei.scale.x)
    .add(new THREE.Vector3(0, -desce * rei.scale.y, 0))
  if (t > PESA_DE && t < ESMAGA) {
    // a mão treme, segurando a força
    const desenho = Math.floor(agora / QUADRO_EM_DOIS)
    mao.add(new THREE.Vector3(acaso(desenho) - 0.5, acaso(desenho + 2) - 0.5, acaso(desenho + 5) - 0.5).multiplyScalar(0.01 * rei.scale.x))
  }
  levarBracoAte(rei, 'Right', mao, peso)
  // a palma pra baixo bem aberta; a gravidade crescendo, os dedos vão se curvando como quem aperta, e no esmagamento a
  // mão fecha num tranco (com o cetro na mão, segura o cetro)
  if (peso > 0.05 && !seguraArma(rei, 'Right')) pedirMao(rei, 'Right', t < PESA_DE + 600 ? 'espalmada' : t < ESMAGA ? 'garra' : 'punho')
}

/** Um rumo no plano da frente: `abaixo` radianos abaixo da horizontal, pra frente. */
function rumoAbaixo(frente: THREE.Vector3, abaixo: number): THREE.Vector3 {
  return frente.clone().multiplyScalar(Math.cos(abaixo)).addScaledVector(CIMA, -Math.sin(abaixo))
}

/** O giro (em volta do lado, pra frente) que leva a ponta `v` (a partir do pivô) até a altura `alvoY` do pivô. */
function giroAteAAltura(v: THREE.Vector3, frente: THREE.Vector3, alvoY: number): number {
  const vy = v.y
  const vf = v.dot(frente)
  const raio = Math.hypot(vy, vf)
  // vy·cos(a) − vf·sin(a) = alvoY  →  a = acos(alvoY / raio) − atan2(vf, vy)
  return Math.acos(THREE.MathUtils.clamp(alvoY / raio, -1, 1)) - Math.atan2(vf, vy)
}

function posarVitima(p: Presenca, t: number, agora: number) {
  const { vitima } = p
  if (!vitima.visible) return
  vitima.rotation.y = p.giroDaVitima.de + (p.giroDaVitima.ate - p.giroDaVitima.de) * sobe(t, 0, 450)
  if (p.pernas) {
    // a inclinação do quadro anterior fica nos outros ângulos: o cavalo inclina de novo a cada quadro, a partir do giro
    vitima.rotation.x = 0
    vitima.rotation.z = 0
    posarCavalo(p, p.pernas, t, agora)
    return
  }
  const reage = reacao(t)
  // de pé, curvando pro rei; ajoelhando; e curvando até a cabeça no chão. Cada tentativa de reagir desfaz um pouco
  const curva = sobe(t, PESA_DE, CURVA_ATE) * (1 - 0.45 * reage)
  const ajoelha = p.cavalo ? 0 : sobe(t, AJOELHA_DE, AJOELHA_ATE) * (1 - 0.3 * reage)
  const encosta = sobe(t, AJOELHA_ATE - 150, ENCOSTA_ATE) * (1 - 0.35 * reage)
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const treme = (acaso(desenho + 31) - 0.5) * (0.04 + 0.08 * reage) * Math.min(1, forcaDaGravidade(t))
  const s = vitima.scale.y

  // ao ajoelhar, a canela deita pra trás e o corpo desce o que ela deixa de ficar em pé (a borda de baixo dela rente ao
  // chão o tempo todo, até deitar). Ao encostar a cabeça, os joelhos se abrem e o quadril recua e desce pros calcanhares
  // (a coxa tomba pra trás e pro lado, com o joelho no chão): o tronco afunda entre as coxas e a cabeça chega ao chão
  // na frente dos joelhos, entre eles. Com os joelhos juntos, o tronco (curto, nas peças) não passa deles, e a cabeça
  // ia parar dentro das coxas. O cavalo só afunda um pouco
  const recua = p.cavalo ? 0 : RECUO_DA_COXA * encosta
  const abre = p.cavalo ? 0 : ABRE_OS_JOELHOS * encosta
  const deita = (Math.PI / 2) * ajoelha
  const desce = p.cavalo
    ? 0.12 * p.alturaDaVitima * sobe(t, PESA_DE, ENCOSTA_ATE)
    : p.canela - (p.canela * Math.cos(deita) + JOELHO * s * Math.sin(deita)) + p.coxa * (1 - Math.cos(recua) * Math.cos(abre))
  vitima.position
    .copy(p.base)
    .addScaledVector(p.praORei, -p.coxa * Math.sin(recua))
    .add(new THREE.Vector3(0, -desce, 0))
  vitima.updateWorldMatrix(true, true)
  const lado = LADO.clone().transformDirection(vitima.matrixWorld)
  // a frente da peça é pro rei: girar em volta do lado leva o que aponta pra cima pra frente
  const frente = new THREE.Vector3().crossVectors(lado, CIMA).normalize()
  if (frente.dot(p.praORei) < 0) frente.negate()
  const girarEm = (nome: string, eixo: THREE.Vector3, angulo: number) => {
    const osso = ossoRPG(vitima, nome)
    if (osso && Math.abs(angulo) > 1e-4) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
  }
  const girar = (nome: string, angulo: number) => girarEm(nome, lado, angulo)
  // girando em volta da frente, o que aponta pra baixo vai pro lado esquerdo da peça (o "Left" do esqueleto) ou pro direito
  const praEsquerda = Math.sign(new THREE.Vector3(0, -1, 0).applyAxisAngle(frente, 0.5).dot(lado)) || 1
  // os joelhos dobram pra trás até a canela deitar no chão (e os pés acompanham, deitados); a coxa tomba com o recuo
  // do quadril e se abre pro lado, e a canela volta pra ficar deitada, reta pra trás
  for (const [ladoDoCorpo, sinal] of [
    ['Left', 1],
    ['Right', -1],
  ] as const) {
    girar(`${ladoDoCorpo}UpLeg`, -recua)
    girarEm(`${ladoDoCorpo}UpLeg`, frente, abre * sinal * praEsquerda)
    girarEm(`${ladoDoCorpo}Leg`, frente, -abre * sinal * praEsquerda)
    girar(`${ladoDoCorpo}Leg`, deita + recua)
    girar(`${ladoDoCorpo}Foot`, 0.6 * ajoelha)
  }
  // a curva de pé (o tronco pra frente, a cabeça baixa); ao deitar, as costas se endireitam: curvadas, encurtariam o
  // tronco, e a cabeça cairia em cima dos joelhos
  const endireita = 1 - ENDIREITA * encosta
  const costas = (0.22 * curva + 0.2 * curva) * endireita + treme
  girar('Spine1', 0.22 * curva * endireita + treme)
  girar('Spine2', 0.2 * curva * endireita)
  girar('Neck', 0.25 * curva * (1 - encosta))
  const tronco = ossoRPG(vitima, 'Spine')
  const pescoco = ossoRPG(vitima, 'Neck')
  const cabeca = ossoRPG(vitima, 'Head')
  const topo = ossoRPG(vitima, 'HeadTop_End')
  let centroDaCabeca: THREE.Vector3 | null = null
  let giroDoTronco = 0.12 * curva
  girar('Spine', giroDoTronco)
  if (p.cavalo) {
    // um cavalo sem as pernas do modelo: o cavaleiro deita sobre o pescoço, a cabeça erguida, sem atravessá-lo
    girar('Spine', CAVALEIRO_DEITA * encosta)
    girar('Neck', -0.2 * encosta)
    return
  }
  if (encosta > 0.001 && tronco && pescoco && cabeca && topo) {
    // o tronco gira em volta do quadril até a cabeça chegar no chão. Quem encosta é a esfera da cabeça, de rosto pro
    // chão, com o alto da cabeça (e o chapéu, a mitra ou a coroa) deitado pra frente, rente ao chão, não a ponta do
    // osso: senão a cabeça se dobra pra baixo do peito. O pescoço desce do peito até ela, e a conta acha o giro do
    // tronco que põe o pescoço na altura certa
    const rumoDoPescoco = rumoAbaixo(frente, PESCOCO_ABAIXO)
    const rumoDaCabeca = rumoAbaixo(frente, CABECA_ABAIXO)
    const noPescoco = pescoco.getWorldPosition(new THREE.Vector3())
    const comprimento = noPescoco.distanceTo(cabeca.getWorldPosition(new THREE.Vector3()))
    const alturaDoPescoco = p.base.y + (RAIO_DA_CABECA + FOLGA_DA_CABECA) * s - rumoDoPescoco.y * comprimento - rumoDaCabeca.y * CENTRO_DA_CABECA * s
    const quadril = tronco.getWorldPosition(new THREE.Vector3())
    const angulo = giroAteAAltura(noPescoco.sub(quadril), frente, alturaDoPescoco - quadril.y)
    giroDoTronco += Math.max(0, angulo) * encosta
    girar('Spine', Math.max(0, angulo) * encosta)
    // o pescoço e a cabeça: do rumo que o tronco deixou até o rosto pro chão
    apontarOsso(pescoco, cabeca, pescoco.getWorldPosition(new THREE.Vector3()).add(rumoDoPescoco), encosta)
    apontarOsso(cabeca, topo, cabeca.getWorldPosition(new THREE.Vector3()).add(rumoDaCabeca), encosta)
    const noTopo = topo.getWorldPosition(new THREE.Vector3())
    const naCabeca = cabeca.getWorldPosition(new THREE.Vector3())
    centroDaCabeca = naCabeca.addScaledVector(noTopo.sub(naCabeca).normalize(), CENTRO_DA_CABECA * s)
  }
  // os braços pendem pro chão, não pra onde o tronco curvado os levou: o tronco passa de 90° e, de lá, o braço do clipe
  // ficaria quase do lado oposto ao do alvo, e o giro mais curto até ele desvira o braço de um quadro pro outro
  for (const ladoDoCorpo of ['Left', 'Right']) girar(`${ladoDoCorpo}Arm`, -(costas + giroDoTronco))
  // as mãos: de pé, nos joelhos, fazendo força; ajoelhada, no chão; com a cabeça no chão, espalmadas dos lados dela,
  // os cotovelos pra fora e pra cima, tentando empurrar o corpo de volta
  const maosNoChao = sobe(t, AJOELHA_DE, AJOELHA_ATE)
  const maosNosJoelhos = sobe(t, PESA_DE + 200, CURVA_ATE) * (1 - maosNoChao)
  const peso = Math.max(maosNoChao, maosNosJoelhos)
  if (peso <= 0.01) return
  // agarrando os joelhos, depois as palmas no chão
  pedirMao(vitima, 'ambas', maosNoChao > 0.5 ? 'espalmada' : 'garra')
  for (const [ladoDoCorpo, sinal] of [
    ['Left', 1],
    ['Right', -1],
  ] as const) {
    const noJoelho = (ossoRPG(vitima, `${ladoDoCorpo}Leg`)?.getWorldPosition(new THREE.Vector3()) ?? p.base.clone()).addScaledVector(frente, 0.05 * s)
    const naFrente = p.base
      .clone()
      .addScaledVector(frente, 0.3 * s)
      .addScaledVector(lado, sinal * 0.11 * s)
    const aoLadoDaCabeca = centroDaCabeca
      ? centroDaCabeca
          .clone()
          .addScaledVector(frente, -MAO_ATRAS_DA_CABECA * s)
          .addScaledVector(lado, sinal * MAO_AO_LADO_DA_CABECA * s)
      : naFrente
    const noChao = naFrente.lerp(aoLadoDaCabeca, encosta).setY(p.base.y + 0.03 * s + 0.04 * s * reage)
    const dobra = new THREE.Vector3(sinal, -0.8, -0.4).lerp(new THREE.Vector3(sinal, 0.7, -0.5), encosta)
    const alvo = noJoelho.lerp(noChao, maosNoChao)
    const ombro = ossoRPG(vitima, `${ladoDoCorpo}Arm`)?.getWorldPosition(new THREE.Vector3())
    if (ombro && alvo.distanceTo(ombro) > ALCANCE * p.braco) alvo.sub(ombro).setLength(ALCANCE * p.braco).add(ombro)
    levarBracoAte(vitima, ladoDoCorpo, alvo, peso, dobra)
  }
}

/** O cavalo sob o peso: as pernas da frente dobram (os joelhos no chão, o focinho pra baixo), depois as de trás, até
 * deitar; o corpo vai achatando aos poucos e o cavaleiro, apertado contra o pescoço do cavalo, se agarra nele. A cada
 * tentativa de reagir, ele se ergue um pouco nas pernas. */
function posarCavalo(p: Presenca, pernas: PernasDoCavalo, t: number, agora: number) {
  const { vitima } = p
  const reage = reacao(t)
  const curva = sobe(t, PESA_DE, CURVA_ATE) * (1 - 0.45 * reage)
  const frente = (CEDE_NA_CURVA * curva + (1 - CEDE_NA_CURVA) * sobe(t, AJOELHA_DE, AJOELHA_ATE)) * (1 - 0.3 * reage)
  const tras = sobe(t, AJOELHA_ATE - 150, ENCOSTA_ATE) * (1 - 0.3 * reage)
  const amassa = sobe(t, AJOELHA_ATE - 300, ESMAGA) * (1 - 0.5 * reage)
  const aperta = sobe(t, PESA_DE, ESMAGA) * (1 - 0.4 * reage)
  const desenho = Math.floor(agora / QUADRO_EM_DOIS)
  const treme = (acaso(desenho + 31) - 0.5) * (0.04 + 0.08 * reage) * Math.min(1, forcaDaGravidade(t))

  // a altura das juntas de cima: o pedaço de cima inclinado, mais a canela (de pé) ou a grossura dela (deitada)
  const joelhoNaFrente = JOELHO_DO_CAVALO * frente
  const canelaNaFrente = CANELA_DO_CAVALO * frente
  const joelhoAtras = JOELHO_DO_CAVALO * tras
  const canelaAtras = CANELA_DO_CAVALO * tras
  const deitada = CANELA_DEITADA * pernas.baixo
  const alturaDaPerna = (joelho: number, canela: number) => pernas.cima * Math.cos(joelho) + Math.max(pernas.baixo * (Math.cos(canela) + PONTA_DO_CASCO * Math.sin(canela)), deitada)
  const alturaNaFrente = alturaDaPerna(joelhoNaFrente, canelaNaFrente)
  const alturaAtras = alturaDaPerna(joelhoAtras, canelaAtras)
  // o corpo inclina (de focinho pra baixo, com as da frente mais baixas) e desce até as juntas ficarem nessas alturas
  const inclina = Math.asin(THREE.MathUtils.clamp((alturaAtras - alturaNaFrente) / (pernas.naFrente - pernas.atras), -1, 1))
  const desce = pernas.altura * Math.cos(inclina) - pernas.naFrente * Math.sin(inclina) - alturaNaFrente

  const e = p.escala
  const baixa = 1 - AMASSA * amassa
  const largo = 1 + ESPALHA * amassa
  vitima.scale.set(e.x * largo, e.y * baixa, e.z * largo)
  vitima.position.copy(p.base).setY(p.base.y - desce * e.y * baixa)
  vitima.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(LADO, inclina))
  vitima.updateWorldMatrix(true, true)

  const lado = LADO.clone().transformDirection(vitima.matrixWorld)
  const praFrente = new THREE.Vector3().crossVectors(lado, CIMA).normalize()
  if (praFrente.dot(p.praORei) < 0) praFrente.negate()
  const girarEm = (nome: string, eixo: THREE.Vector3, angulo: number) => {
    const osso = ossoRPG(vitima, nome)
    if (osso && Math.abs(angulo) > 1e-4) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
  }
  const girar = (nome: string, angulo: number) => girarEm(nome, lado, angulo)

  // girar em volta do lado leva o que aponta pra baixo pra trás: as pernas saem do rumo que a inclinação deu a elas
  for (const qual of ['D', 'E']) {
    girar(`Pata_D${qual}`, -(joelhoNaFrente + inclina) + treme)
    girar(`Canela_D${qual}`, joelhoNaFrente + canelaNaFrente)
    girar(`Pata_T${qual}`, joelhoAtras - inclina)
    girar(`Canela_T${qual}`, -(joelhoAtras + canelaAtras))
  }
  // o pescoço baixa pro rei (na reação, ergue a cabeça) e o rabo vai pra entre as pernas
  girar('Pescoco', PESCOCO_DO_CAVALO * (0.5 * curva + 0.5 * amassa) - CABECA_ERGUIDA * inclina - 0.3 * reage)
  girar('Cauda', -RABO_DO_CAVALO * Math.max(0.4 * curva, tras))

  // o cavaleiro: curvado pro rei, depois deitado e apertado contra o pescoço do cavalo, a cabeça de lado em cima dele
  const praEsquerda = Math.sign(new THREE.Vector3(0, -1, 0).applyAxisAngle(praFrente, 0.5).dot(lado)) || 1
  girar('Spine', 0.12 * curva + CAVALEIRO_DEITA * aperta)
  girar('Spine1', 0.22 * curva + CAVALEIRO_CURVA * aperta + treme)
  girar('Spine2', 0.2 * curva + CAVALEIRO_CURVA * aperta)
  girar('Neck', 0.25 * curva * (1 - aperta) - 0.35 * aperta)
  girarEm('Head', praFrente, CAVALEIRO_DE_LADO * aperta * praEsquerda)
  // os braços abraçam o pescoço do cavalo: as mãos dos dois lados dele, os cotovelos pra fora
  const pescoco = ossoRPG(vitima, 'Pescoco')
  if (pescoco && aperta > 0.01) {
    const s = e.y * baixa
    const noPescoco = pescoco.getWorldPosition(new THREE.Vector3()).addScaledVector(praFrente, 0.05 * s)
    for (const [ladoDoCorpo, sinal] of [
      ['Left', 1],
      ['Right', -1],
    ] as const) {
      const alvo = noPescoco.clone().addScaledVector(lado, sinal * praEsquerda * 0.06 * s)
      const ombro = ossoRPG(vitima, `${ladoDoCorpo}Arm`)?.getWorldPosition(new THREE.Vector3())
      if (ombro && alvo.distanceTo(ombro) > ALCANCE * p.braco) alvo.sub(ombro).setLength(ALCANCE * p.braco).add(ombro)
      levarBracoAte(vitima, ladoDoCorpo, alvo, aperta, new THREE.Vector3(sinal, 0.2, -0.6))
    }
    // agarrado ao pescoço do cavalo
    if (aperta > 0.3) pedirMao(vitima, 'ambas', 'segura')
  }
}

/** A peça esmagada: achata de uma vez, fica no buraco um instante e a gravidade a puxa pra dentro do chão. */
function esmagar(p: Presenca, t: number) {
  const { vitima } = p
  if (!p.esmagada || p.sumiu) return
  const decorrido = t - p.esmagada.desde
  const a = Math.min(1, decorrido / 80)
  const e = p.esmagada.escala
  const achata = 1 - 0.8 * a
  vitima.scale.set(e.x * (1 + 0.5 * a), e.y * achata, e.z * (1 + 0.5 * a))
  // a peça achata contra o chão: o que estava encostado nele (os joelhos, a cabeça, as mãos) fica no fundo da cratera
  const fundo = p.cratera ? p.cratera.fundoEm(p.base.x, p.base.z) : p.base.y
  let altura = fundo - p.esmagada.abaixo * achata
  const engolindo = (decorrido - ACHATADA_MS) / 1000
  if (engolindo > 0) altura -= 0.5 * GRAVIDADE * engolindo * engolindo
  vitima.position.y = altura
  if (altura < fundo - p.alturaDaVitima * 0.25 - 0.03) {
    p.sumiu = true
    vitima.visible = false
  }
}

function avisar(p: Presenca, t: number) {
  if (primeiraVez(p, 'brilho', t, BRILHO * 0.6)) {
    const mao = ossoRPG(p.rei, 'RightHand')?.getWorldPosition(new THREE.Vector3()) ?? p.rei.position.clone().setY(0.6 * p.rei.scale.y)
    p.avisos.aoBrilhar(mao)
  }
  if (primeiraVez(p, 'pesa', t, PESA_DE)) p.avisos.aoPesar(p.base.clone().setY(p.base.y + p.alturaDaVitima * 0.5))
  REAGE.forEach((de, i) => {
    if (primeiraVez(p, `reage${i}`, t, de)) p.avisos.aoReagir(i)
  })
  // no cavalo, são os joelhos da frente que batem no chão
  if (primeiraVez(p, 'ajoelha', t, AJOELHA_ATE - 120)) {
    const ondeBate = p.pernas ? p.base.clone().addScaledVector(p.praORei, p.pernas.naFrente * p.escala.z) : p.base.clone()
    p.avisos.aoAjoelhar(ondeBate)
  }
  // o ar puxado pra baixo, girando em volta da peça, cada vez mais forte
  if (t >= PESA_DE && t < ESMAGA) {
    const vez = Math.floor((t - PESA_DE) / 300)
    if (vez >= p.ventos) {
      p.ventos = vez + 1
      const forca = forcaDaGravidade(t)
      p.avisos.aoVento(p.base.clone().setY(p.base.y + p.alturaDaVitima * (0.9 - 0.6 * forca)), RAIO_DO_CAMPO * (1.1 - 0.4 * forca), vez * 1.3, Math.min(1, 0.3 + 0.6 * forca))
    }
  }
  if (primeiraVez(p, 'esmaga', t, ESMAGA)) {
    // o peito de agora (curvada, ele fica entre o quadril e a cabeça, perto do chão)
    const peito = ossoRPG(p.vitima, 'Spine2')?.getWorldPosition(new THREE.Vector3()) ?? p.vitima.position.clone().setY(p.base.y + p.alturaDaVitima * 0.25)
    p.esmagada = { desde: t, escala: p.vitima.scale.clone(), pose: salvarOssos(p.vitima, ossosDaVitima(p)), abaixo: p.base.y - p.vitima.position.y }
    p.cratera = abrirCratera(p.cena, p.vitima, p.base, p.praORei, p.alturaDaVitima * 0.8, 6)
    p.avisos.aoEsmagar(peito, p.base.clone())
  }
}

function ossosDaVitima(p: Presenca): string[] {
  return p.cavalo ? [...OSSOS_DA_VITIMA, ...OSSOS_DO_CAVALO] : OSSOS_DA_VITIMA
}

function encerrar(p: Presenca) {
  presencas.delete(p)
  delete p.rei.userData.poseDeHabilidade
  delete p.vitima.userData.poseDeHabilidade
  descartarCampo(p.campo)
}

/** A peça no meio de uma Presença do Rei: nessa hora não começa um gesto. */
export function estaNaPresenca(peca: THREE.Object3D): boolean {
  for (const p of presencas) if (p.rei === peca || p.vitima === peca) return true
  return false
}

/** Antes dos clipes, a cada quadro. */
export function desfazerPosesDasPresencas() {
  for (const p of presencas) {
    restaurarOssos(p.ossosDaVitima)
    restaurarOssos(p.ossosDoRei)
  }
}

/** Depois dos clipes, a cada quadro. */
export function atualizarPresencas(agora: number) {
  for (const p of [...presencas]) {
    if (!p.continua() || !p.rei.parent) {
      p.cratera?.fechar(() => undefined)
      encerrar(p)
      continue
    }
    const t = agora - p.inicio
    p.ossosDoRei = salvarOssos(p.rei, OSSOS_DO_REI)
    p.ossosDaVitima = p.vitima.visible ? salvarOssos(p.vitima, ossosDaVitima(p)) : []
    p.rei.updateWorldMatrix(true, true)
    posarRei(p, t, agora)
    // esmagada, fica na pose em que a gravidade a pegou (achatada com ela), não volta pra do clipe
    if (p.esmagada) restaurarOssos(p.esmagada.pose)
    else posarVitima(p, t, agora)
    const forca = forcaDaGravidade(t) * (1 - sobe(t, ESMAGA + 300, ESMAGA + 1100))
    moverCampo(p.campo, forca, agora, p.alturaDaVitima)
    avisar(p, t)
    esmagar(p, t)
    if (p.sumiu && t >= ESMAGA + 1100) {
      encerrar(p)
      const cratera = p.cratera
      if (cratera) window.setTimeout(() => cratera.fechar(() => p.continua() && p.avisos.aoTerminar()), 200)
      else p.avisos.aoTerminar()
    }
  }
}
