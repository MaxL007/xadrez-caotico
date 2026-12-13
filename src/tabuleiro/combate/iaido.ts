import * as THREE from 'three'
import { tocarSom } from '../../som/sons'
import { katanaSolta, type KatanaDoPeao } from '../pecas/equipamentos'
import { materiaisDaPeca } from '../pecas/materiais'
import { mostrarEspadaRPG, tocarClipeRPGUmaVez, type EspadaRPG } from '../pecas/modelosRPG'
import { girarOssoNoMundo, levarBracoAte, levarPernaAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { acaso, faisca, QUADRO_EM_DOIS, rastroDeBrilho, redemoinhoDeAr } from './efeitosDeAnime'
import { texturaBrilho } from './poderes'
import { pedirMao } from '../pecas/dedos'

// O iaido do retalhamento com a katana (pedido do usuário, 12/12, com a imagem do peão samurai). Antes de ir até a
// vítima, o peão carrega a habilidade: desce numa base larga, o pé esquerdo à frente e o corpo virado (a saya pro lado
// da vítima), os joelhos dobrados e o tronco um pouco à frente, a mão direita no cabo e a esquerda segurando a saya perto
// da boca; o polegar solta a guarda e um palmo da lâmina sai, correndo pela curva da saya. Ele inspira fundo (o peito e
// os ombros sobem, a cabeça um pouco pra cima) e solta o ar devagar, com o vapor saindo da boca; um instante parado,
// tremendo, o brilho na lâmina, e o saque inteiro de uma vez. Depois dos cortes, ele gira a katana na mão duas vezes, do
// lado do corpo (`girarAKatana`), e a guarda.
//
// As poses vão por cima do clipe, desfeitas antes dele e refeitas depois, como a lança do cavalo. A katana da mão é a
// de sempre (presa ao osso da mão): a mão vai aonde o cabo está, pela conta da pele (o osso do quadril leva a saya, o
// da mão leva a katana), então o pedaço que sai corre pela saya sem trocar de malha. O saque inteiro não dá pra fazer
// assim: o braço do peão (0,195) é mais curto que a lâmina (0,28), e sem a saya recuar a lâmina não sai. Ele é como no
// anime: um clarão na boca da saya e o arco do corte, a katana some por um instante e reaparece já fora, no fim do
// clipe do saque (`Desembainhar`, que termina na mesma base, o pé esquerdo à frente). No giro, a da mão some e uma
// cópia solta (fora do esqueleto) gira em volta da pegada; no fim as duas coincidem.

/** Os instantes da postura, em ms desde o começo (o peão já virado pra vítima). */
const ENTRA_ATE = 380
const SACA_UM_POUCO_ATE = 780
const INSPIRA_ATE = 1520
const EXPIRA_ATE = 2480
const MA_ATE = 2780
/** No saque, os braços voltam ao clipe depressa, a katana fica escondida no clarão e o corpo assenta na base do clipe. */
const BRACOS_SOLTOS = MA_ATE + 150
const KATANA_ESCONDIDA_ATE = MA_ATE + 100
const SOLTA_ATE = MA_ATE + 400
/** Onde o clipe do saque entra: a lâmina já fora, o braço aberto pro lado direito. */
const SEGUNDO_DO_SAQUE = 0.98
/** O quanto da lâmina sai no começo (no referencial da katana). */
const UM_POUCO = 0.085

/** A base de luta, no espaço da peça. */
const BASE = {
  /** O quadril desce e recua. */
  desce: 0.075,
  recua: 0.015,
  /** O quadril vira, o lado esquerdo (o da saya) à frente; o peito volta um pouco, pra mão direita chegar ao cabo. */
  giraQuadril: -0.42,
  torce: 0.22,
  /** O tronco vai à frente. */
  inclina: 0.2,
  /** Os pés, somados aos do clipe ([lado, frente]): o esquerdo à frente, o direito atrás e virado pra fora. */
  peEsquerdo: [0.012, 0.12] as const,
  peDireito: [-0.01, -0.125] as const,
  abrePe: -0.55,
  /** A mão esquerda na saya, perto da boca (no referencial da saya: ao longo dela e pro lado do fio, que fica em cima). */
  maoNaSaya: new THREE.Vector3(0.045, -0.035, 0),
}

/** O giro da katana: a mão sai pro lado, a katana dá `VOLTAS` em volta da pegada e a mão volta. */
const SAI_ATE = 260
const GIRA_ATE = 1240
const VOLTA_ATE = 1460
const VOLTAS = 2
/** Onde a mão segura, no eixo da katana (no referencial dela: o cabo fica em -x). */
const PEGADA = -0.045
/** Onde a mão fica no giro, no espaço da peça: do lado direito, um pouco à frente, na altura do peito. */
const MAO_NO_GIRO = new THREE.Vector3(-0.235, 0.47, 0.1)

const OSSOS = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']
const OSSOS_DO_GIRO = ['RightArm', 'RightForeArm', 'RightHand']

const suave = (t: number) => t * t * (3 - 2 * t)
const fracao = (t: number, de: number, ate: number) => Math.min(1, Math.max(0, (t - de) / (ate - de)))
const sobe = (t: number, de: number, ate: number) => suave(fracao(t, de, ate))

/** A conta da pele da katana: da katana (no referencial dela) pro osso da mão, e da saya pro osso do quadril. */
interface ContaDaKatana {
  katana: KatanaDoPeao
  espada: EspadaRPG
  quadril: THREE.Object3D
  mao: THREE.Object3D
  naMao: THREE.Matrix4
  daMao: THREE.Matrix4
  naBainha: THREE.Matrix4
  /** O giro da katana em relação ao osso da mão. */
  giroNaMao: THREE.Quaternion
}

function contaDaKatana(peca: THREE.Object3D): ContaDaKatana | null {
  const katana = peca.userData.katanaDoPeao as KatanaDoPeao | undefined
  const espada = peca.userData.espadaRPG as EspadaRPG | undefined
  const malha = espada?.naMao.find((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh)
  const quadril = ossoRPG(peca, 'Hips')
  const mao = ossoRPG(peca, 'RightHand')
  if (!katana || !espada || espada.semLamina || !malha || !quadril || !mao) return null
  const ossos = malha.skeleton.bones as THREE.Object3D[]
  const noQuadril = ossos.indexOf(quadril)
  const naMaoIndice = ossos.indexOf(mao)
  if (noQuadril < 0 || naMaoIndice < 0) return null
  const naMao = malha.skeleton.boneInverses[naMaoIndice].clone().multiply(malha.bindMatrix).multiply(katana.naMao)
  const naBainha = malha.skeleton.boneInverses[noQuadril].clone().multiply(malha.bindMatrix).multiply(katana.naBainha)
  const giroNaMao = new THREE.Quaternion()
  naMao.decompose(new THREE.Vector3(), giroNaMao, new THREE.Vector3())
  return { katana, espada, quadril, mao, naMao, daMao: naMao.clone().invert(), naBainha, giroNaMao }
}

/** A katana correndo `d` pra fora da saya pela curva dela (o círculo que o sori acompanha), no referencial da saya. */
function pelaCurva(d: number, raio: number): THREE.Matrix4 {
  return new THREE.Matrix4()
    .makeTranslation(0, raio, 0)
    .multiply(new THREE.Matrix4().makeRotationZ(-d / raio))
    .multiply(new THREE.Matrix4().makeTranslation(0, -raio, 0))
}

/** Põe o osso num giro dado no mundo. */
function giroNoMundo(osso: THREE.Object3D, giro: THREE.Quaternion) {
  const pai = (osso.parent as THREE.Object3D).getWorldQuaternion(new THREE.Quaternion())
  osso.quaternion.copy(pai.invert().multiply(giro))
  osso.updateWorldMatrix(false, true)
}

/** Os rumos da peça no mundo: pra cima, pra frente e pro lado esquerdo dela. */
function rumosDa(peca: THREE.Object3D) {
  return {
    cima: new THREE.Vector3(0, 1, 0).transformDirection(peca.matrixWorld),
    frente: new THREE.Vector3(0, 0, 1).transformDirection(peca.matrixWorld),
    lado: new THREE.Vector3(1, 0, 0).transformDirection(peca.matrixWorld),
  }
}

// --- o vapor da boca --------------------------------------------------------------------------------------------
interface Sopro {
  sprite: THREE.Sprite
  nasceu: number
  vida: number
  velocidade: THREE.Vector3
  de: number
  ate: number
  forca: number
}
const sopros = new Set<Sopro>()

function soprar(cena: THREE.Object3D, boca: THREE.Vector3, frente: THREE.Vector3, cima: THREE.Vector3, tamanho: number, forca: number, agora: number) {
  const material = new THREE.SpriteMaterial({ map: texturaBrilho, color: 0xf1f5fb, transparent: true, depthWrite: false, opacity: 0 })
  const sprite = new THREE.Sprite(material)
  sprite.position.copy(boca)
  sprite.scale.setScalar(0.02 * tamanho)
  cena.add(sprite)
  const lado = new THREE.Vector3().crossVectors(cima, frente)
  const velocidade = frente
    .clone()
    .multiplyScalar((0.1 + 0.08 * forca) * tamanho)
    .addScaledVector(cima, (0.015 + 0.02 * Math.random()) * tamanho)
    .addScaledVector(lado, (Math.random() - 0.5) * 0.06 * tamanho)
  sopros.add({ sprite, nasceu: agora, vida: 800 + 450 * Math.random(), velocidade, de: 0.03 * tamanho, ate: (0.09 + 0.06 * forca) * tamanho, forca })
}

function animarSopros(agora: number, dt: number) {
  for (const s of [...sopros]) {
    const t = (agora - s.nasceu) / s.vida
    if (t >= 1 || !s.sprite.parent) {
      s.sprite.removeFromParent()
      s.sprite.material.dispose()
      sopros.delete(s)
      continue
    }
    // o vapor sai depressa e vai parando, abrindo e sumindo
    s.velocidade.multiplyScalar(Math.exp(-2.6 * dt))
    s.sprite.position.addScaledVector(s.velocidade, dt)
    s.sprite.scale.setScalar(s.de + (s.ate - s.de) * (1 - (1 - t) ** 2))
    s.sprite.material.opacity = (0.28 + 0.22 * s.forca) * Math.min(1, t * 6) * (1 - t) ** 1.5
  }
}

// --- a postura ------------------------------------------------------------------------------------------------
interface Postura {
  peca: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.Color
  conta: ContaDaKatana
  inicio: number
  ossos: OssoSalvo[]
  quadril: THREE.Vector3 | null
  continua: () => boolean
  depois: () => void
  pegou: boolean
  deslizou: boolean
  inspirou: boolean
  expirou: boolean
  brilhou: boolean
  sacou: boolean
  saiu: boolean
  ultimoSopro: number
}
const posturas = new Set<Postura>()

/** O peão pode fazer o iaido: a katana feita em código, guardada. */
export function podeFazerIaido(peca: THREE.Object3D): boolean {
  const conta = contaDaKatana(peca)
  return Boolean(conta && !conta.espada.fora)
}

/** Começa a postura do iaido, com o peão já virado pra vítima e a katana guardada. `depois` roda com a katana na mão,
 * de volta à pose do clipe (o fim do saque), pra ele seguir até a vítima. */
export function posturaDoIaido(peca: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, depois: () => void) {
  const conta = contaDaKatana(peca)
  if (!conta || conta.espada.fora) {
    depois()
    return
  }
  peca.userData.poseDeHabilidade = true
  posturas.add({
    peca,
    cena,
    cor: new THREE.Color(cor),
    conta,
    inicio: agoraDoJogo(),
    ossos: [],
    quadril: null,
    continua,
    depois,
    pegou: false,
    deslizou: false,
    inspirou: false,
    expirou: false,
    brilhou: false,
    sacou: false,
    saiu: false,
    ultimoSopro: -Infinity,
  })
}

/** Quanto da katana já saiu da saya no instante `t` (devagar: o polegar empurrando a guarda). */
const saqueEm = (t: number) => UM_POUCO * sobe(t, ENTRA_ATE + 60, SACA_UM_POUCO_ATE)

/** A katana na mão ou na bainha, como diz a espada (depois de a postura escondê-la no clarão). */
function acertarAKatana(espada: EspadaRPG) {
  for (const malha of espada.naMao) malha.visible = espada.fora
  for (const malha of espada.naBainha) malha.visible = !espada.fora
}

function posar(p: Postura, t: number, agora: number) {
  const { peca, conta } = p
  peca.updateWorldMatrix(true, true)
  const s = peca.scale.x
  const { cima, frente, lado } = rumosDa(peca)
  const entra = sobe(t, 0, ENTRA_ATE)
  const peso = entra * (1 - sobe(t, MA_ATE, SOLTA_ATE))
  // no saque, os braços soltam primeiro, de uma vez
  const pesoDosBracos = entra * (1 - (1 - (1 - fracao(t, MA_ATE, BRACOS_SOLTOS)) ** 2))
  // o fôlego: o peito enche até o fim da inspiração e esvazia devagar
  const folego = sobe(t, SACA_UM_POUCO_ATE, INSPIRA_ATE) * (1 - sobe(t, INSPIRA_ATE + 80, EXPIRA_ATE))
  // o "ma": parado, tremendo em dois
  const treme = t > EXPIRA_ATE && t < MA_ATE ? (acaso(Math.floor(agora / QUADRO_EM_DOIS)) - 0.5) * 0.005 * s : 0

  // o que o clipe deixou, antes da pose
  const pes = (['Left', 'Right'] as const).flatMap((ladoDoPe) => {
    const osso = ossoRPG(peca, `${ladoDoPe}Foot`)
    return osso ? [{ ladoDoPe, osso, pos: osso.getWorldPosition(new THREE.Vector3()), giro: osso.getWorldQuaternion(new THREE.Quaternion()) }] : []
  })
  const cabeca = ossoRPG(peca, 'Head')
  const giroDaCabeca = cabeca?.getWorldQuaternion(new THREE.Quaternion())
  const maoNoClipe = conta.mao.getWorldPosition(new THREE.Vector3())
  const giroDaMaoNoClipe = conta.mao.getWorldQuaternion(new THREE.Quaternion())
  const maoEsquerda = ossoRPG(peca, 'LeftHand')
  const esquerdaNoClipe = maoEsquerda?.getWorldPosition(new THREE.Vector3())

  // o quadril desce, recua e vira; o tronco vai à frente e torce; o peito e os ombros sobem com o fôlego
  const quadril = conta.quadril
  const ondeFica = quadril
    .getWorldPosition(new THREE.Vector3())
    .addScaledVector(cima, (-BASE.desce * peso + 0.008 * folego) * s)
    .addScaledVector(frente, -BASE.recua * peso * s)
    .addScaledVector(lado, treme)
  quadril.position.copy((quadril.parent as THREE.Object3D).worldToLocal(ondeFica))
  quadril.updateWorldMatrix(false, true)
  girarOssoNoMundo(quadril, new THREE.Quaternion().setFromAxisAngle(cima, BASE.giraQuadril * peso))
  const girar = (nome: string, eixo: THREE.Vector3, angulo: number) => {
    const osso = ossoRPG(peca, nome)
    if (osso && angulo) girarOssoNoMundo(osso, new THREE.Quaternion().setFromAxisAngle(eixo, angulo))
  }
  girar('Spine', lado, BASE.inclina * peso)
  girar('Spine1', cima, BASE.torce * peso)
  girar('Spine2', lado, -0.13 * folego * peso)
  girar('LeftShoulder', frente, 0.11 * folego * peso)
  girar('RightShoulder', frente, -0.11 * folego * peso)

  // os pés: o direito à frente, o esquerdo atrás e virado pra fora, na altura e no giro do clipe
  for (const pe of pes) {
    const [deLado, aFrente] = pe.ladoDoPe === 'Right' ? BASE.peDireito : BASE.peEsquerdo
    const alvo = pe.pos.clone().addScaledVector(lado, deLado * peso * s).addScaledVector(frente, aFrente * peso * s)
    levarPernaAte(peca, pe.ladoDoPe, alvo, 1)
    giroNoMundo(pe.osso, new THREE.Quaternion().setFromAxisAngle(cima, pe.ladoDoPe === 'Right' ? BASE.abrePe * peso : 0).multiply(pe.giro))
  }

  // a mão direita no cabo, onde a katana está (guardada, saindo um pouco ou saindo de todo)
  const saya = quadril.matrixWorld.clone().multiply(conta.naBainha)
  const katana = saya.clone().multiply(pelaCurva(saqueEm(t), conta.katana.raioDaCurva))
  const ondeAMao = new THREE.Vector3()
  const giroDaMao = new THREE.Quaternion()
  katana.clone().multiply(conta.daMao).decompose(ondeAMao, giroDaMao, new THREE.Vector3())
  levarBracoAte(peca, 'Right', maoNoClipe.lerp(ondeAMao, pesoDosBracos), pesoDosBracos)
  giroNoMundo(conta.mao, giroDaMaoNoClipe.slerp(giroDaMao, pesoDosBracos))

  // a esquerda segura a saya perto da boca
  if (esquerdaNoClipe) levarBracoAte(peca, 'Left', esquerdaNoClipe.lerp(BASE.maoNaSaya.clone().applyMatrix4(saya), pesoDosBracos), pesoDosBracos)
  // as duas fechadas: a direita no cabo, a esquerda na saya
  if (pesoDosBracos > 0.05) pedirMao(peca, 'ambas', 'segura')

  // a cabeça olha a vítima, sem acompanhar o tronco; sobe um pouco com o fôlego
  if (cabeca && giroDaCabeca) giroNoMundo(cabeca, cabeca.getWorldQuaternion(new THREE.Quaternion()).slerp(new THREE.Quaternion().setFromAxisAngle(lado, -0.16 * folego).multiply(giroDaCabeca), peso))

  // o vapor sai da boca, mais forte no meio do expirar
  if (cabeca && t > INSPIRA_ATE + 120 && t < EXPIRA_ATE - 60 && agora - p.ultimoSopro > 45) {
    p.ultimoSopro = agora
    const boca = cabeca.getWorldPosition(new THREE.Vector3()).addScaledVector(cima, 0.006 * s).addScaledVector(frente, 0.07 * s)
    soprar(p.cena, boca, frente, cima, s, Math.sin(Math.PI * fracao(t, INSPIRA_ATE + 120, EXPIRA_ATE - 60)), agora)
  }

  // os momentos: pegar o cabo, deslizar a lâmina, o ar, o brilho e o saque
  if (!p.pegou && t >= ENTRA_ATE) {
    p.pegou = true
    mostrarEspadaRPG(peca, true)
  }
  if (!p.deslizou && t >= ENTRA_ATE + 60) {
    p.deslizou = true
    tocarSom('iaido:desliza')
  }
  if (!p.inspirou && t >= SACA_UM_POUCO_ATE) {
    p.inspirou = true
    tocarSom('iaido:inspira')
  }
  if (!p.expirou && t >= INSPIRA_ATE + 80) {
    p.expirou = true
    tocarSom('iaido:expira')
  }
  if (!p.brilhou && t >= EXPIRA_ATE + 40) {
    p.brilhou = true
    // o "tiin" no pedaço da lâmina que saiu
    tocarSom('anime:brilho')
    faisca(p.cena, new THREE.Vector3(UM_POUCO * 0.55, 0.004, 0).applyMatrix4(katana), p.cor, 0.3 * s, 300)
  }
  // o saque: o fim do clipe do saque entra por baixo e a pose solta pra ele; a katana some no clarão da boca da saya e
  // no arco do corte, e volta já fora
  if (!p.sacou && t >= MA_ATE) {
    p.sacou = true
    tocarSom('katana:saca')
    const acoes = peca.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
    if (tocarClipeRPGUmaVez(peca, 'Desembainhar', { entrada: 0.1, voltarAoParado: false }) && acoes?.Desembainhar) {
      acoes.Desembainhar.time = Math.min(SEGUNDO_DO_SAQUE, acoes.Desembainhar.getClip().duration)
    }
    for (const malha of conta.espada.naMao) malha.visible = false
    const boca = new THREE.Vector3().applyMatrix4(saya)
    faisca(p.cena, boca, p.cor, 0.55 * s, 220)
    const peito = ossoRPG(peca, 'Spine2')?.getWorldPosition(new THREE.Vector3()) ?? boca
    // o arco do saque: da boca da saya pra frente e pra direita, deitado
    redemoinhoDeAr(p.cena, peito.clone().addScaledVector(cima, -0.04 * s), 0.3 * s, Math.atan2(boca.x - peito.x, boca.z - peito.z), -1, 1, p.cor, 260, cima)
  }
  if (!p.saiu && t >= KATANA_ESCONDIDA_ATE) {
    p.saiu = true
    acertarAKatana(conta.espada)
  }
}

/** Antes dos clipes, a cada quadro: tira as poses. */
export function desfazerPosesDosIaidos() {
  for (const p of posturas) {
    restaurarOssos(p.ossos)
    if (p.quadril) p.conta.quadril.position.copy(p.quadril)
  }
  for (const g of giros) restaurarOssos(g.ossos)
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarIaidos(agora: number) {
  const dt = Math.min(0.05, Math.max(0, agora - ultimoQuadro) / 1000)
  ultimoQuadro = agora
  animarSopros(agora, dt)
  for (const p of [...posturas]) {
    const t = agora - p.inicio
    if (!p.continua() || !p.peca.parent || t >= SOLTA_ATE) {
      posturas.delete(p)
      delete p.peca.userData.poseDeHabilidade
      acertarAKatana(p.conta.espada)
      if (t >= SOLTA_ATE && p.continua() && p.peca.parent) {
        p.peca.userData.iaidoFeito = true
        p.depois()
      }
      continue
    }
    p.ossos = salvarOssos(p.peca, OSSOS)
    p.quadril = p.conta.quadril.position.clone()
    posar(p, t, agora)
  }
  for (const g of [...giros]) {
    const t = agora - g.inicio
    if (!g.continua() || !g.peca.parent || t >= VOLTA_ATE) {
      terminarGiro(g)
      continue
    }
    g.ossos = salvarOssos(g.peca, OSSOS_DO_GIRO)
    posarGiro(g, t)
  }
}
let ultimoQuadro = 0

// --- o giro da katana -----------------------------------------------------------------------------------------
interface Giro {
  peca: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.Color
  conta: ContaDaKatana
  inicio: number
  ossos: OssoSalvo[]
  solta: THREE.Group | null
  meiasVoltas: number
  girou: boolean
  continua: () => boolean
  aoGirar: () => void
}
const giros = new Set<Giro>()

/** No fim do retalhamento com a katana: a mão vai pro lado e a katana gira duas vezes em volta da pegada; `aoGirar`
 * roda quando ela para (de volta à mão, pra ser guardada), e a mão volta ao clipe por conta própria. Devolve false (e
 * não faz nada) se a peça não tem a katana na mão. */
export function girarAKatana(peca: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, aoGirar: () => void): boolean {
  const conta = contaDaKatana(peca)
  if (!conta || !conta.espada.fora) return false
  giros.add({ peca, cena, cor: new THREE.Color(cor), conta, inicio: agoraDoJogo(), ossos: [], solta: null, meiasVoltas: 0, girou: false, continua, aoGirar })
  return true
}

function terminarGiro(g: Giro) {
  giros.delete(g)
  g.solta?.removeFromParent()
  g.solta = null
  for (const malha of g.conta.espada.naMao) malha.visible = g.conta.espada.fora
  if (!g.girou && g.continua() && g.peca.parent) {
    g.girou = true
    g.aoGirar()
  }
}

function posarGiro(g: Giro, t: number) {
  const { peca, conta } = g
  peca.updateWorldMatrix(true, true)
  const s = peca.scale.x
  const { cima, frente } = rumosDa(peca)
  const peso = sobe(t, 0, SAI_ATE) * (1 - sobe(t, GIRA_ATE, VOLTA_ATE))
  const u = fracao(t, SAI_ATE, GIRA_ATE)
  // as voltas: começa devagar, acelera e freia (a ponta desce primeiro, pra frente e pra baixo)
  const angulo = -VOLTAS * Math.PI * 2 * suave(u)
  const maoNoClipe = conta.mao.getWorldPosition(new THREE.Vector3())
  const giroDaMaoNoClipe = conta.mao.getWorldQuaternion(new THREE.Quaternion())
  // a mão pro lado, rodando um pouco com a katana (o punho é que a leva)
  const alvo = peca.localToWorld(MAO_NO_GIRO.clone()).addScaledVector(frente, Math.cos(angulo) * 0.012 * s * Math.sin(Math.PI * u)).addScaledVector(cima, Math.sin(angulo) * 0.012 * s * Math.sin(Math.PI * u))
  levarBracoAte(peca, 'Right', maoNoClipe.lerp(alvo, peso), peso)
  if (peso > 0.05) pedirMao(peca, 'Right', 'segura')
  // a katana deitada à frente, a ponta um pouco abaixo, o dorso pra cima: gira no plano dela, do lado do corpo
  const rumo = frente.clone().addScaledVector(cima, -0.2).normalize()
  const dorso = cima.clone().addScaledVector(rumo, -cima.dot(rumo)).normalize()
  const giroDaKatana = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rumo, dorso, new THREE.Vector3().crossVectors(rumo, dorso)))
  giroNoMundo(conta.mao, giroDaMaoNoClipe.slerp(giroDaKatana.multiply(conta.giroNaMao.clone().invert()), peso))

  const naMao = conta.mao.matrixWorld.clone().multiply(conta.naMao)
  const girando = t >= SAI_ATE && t < GIRA_ATE
  if (girando && !g.solta) {
    // a katana da mão dá lugar à solta, no mesmo lugar
    g.solta = katanaSolta(materiaisDaPeca(peca.userData.cor === 'b' ? 'b' : 'w'))
    g.solta.matrixAutoUpdate = false
    g.cena.add(g.solta)
    for (const malha of conta.espada.naMao) malha.visible = false
  }
  if (!girando && g.solta) {
    g.solta.removeFromParent()
    g.solta = null
    for (const malha of conta.espada.naMao) malha.visible = conta.espada.fora
  }
  // parou de girar: a guarda já pode começar, com a mão voltando pro clipe
  if (t >= GIRA_ATE && !g.girou) {
    g.girou = true
    g.aoGirar()
  }
  if (!g.solta) return
  const emVolta = new THREE.Matrix4()
    .makeTranslation(PEGADA, 0, 0)
    .multiply(new THREE.Matrix4().makeRotationZ(angulo))
    .multiply(new THREE.Matrix4().makeTranslation(-PEGADA, 0, 0))
  const noMundo = naMao.clone().multiply(emVolta)
  g.cena.updateWorldMatrix(true, false)
  g.solta.matrix.copy(g.cena.matrixWorld.clone().invert().multiply(noMundo))
  g.solta.matrixWorldNeedsUpdate = true

  // o rastro na ponta, mais forte quanto mais depressa gira, e o vento e o som a cada meia volta
  const rapidez = Math.sin(Math.PI * u)
  const ponta = new THREE.Vector3(conta.katana.lamina * 0.97, 0.008, 0).applyMatrix4(noMundo)
  if (rapidez > 0.25) rastroDeBrilho(g.cena, ponta, g.cor, (0.03 + 0.05 * rapidez) * s, 180)
  const meias = Math.floor(Math.abs(angulo) / Math.PI)
  if (meias > g.meiasVoltas) {
    g.meiasVoltas = meias
    tocarSom('katana:gira', 0, 0.9 + 0.25 * rapidez)
    const pegada = new THREE.Vector3(PEGADA, 0, 0).applyMatrix4(naMao)
    const eixo = new THREE.Vector3(0, 0, 1).transformDirection(naMao)
    redemoinhoDeAr(g.cena, pegada, 0.2 * s, angulo, -1, 0.2 + 0.3 * rapidez, g.cor, 260, eixo)
  }
}

