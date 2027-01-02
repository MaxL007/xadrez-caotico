import * as THREE from 'three'
import { armaNova } from '../pecas/arsenal'
import { atualizarCapas } from '../pecas/capa'
import { poseNaHora } from '../pecas/dedos'
import { vestirPeca } from '../pecas/equipamentos'
import { ESCALA_MODELO_RPG, ESCALA_POR_TIPO } from '../pecas/geometricas'
import { juntarMalhasPorMaterial, soltarPeca } from '../pecas/juntarMalhas'
import { materiaisDaPeca } from '../pecas/materiais'
import { buildPecaRPG, modelosRPG } from '../pecas/modelosRPG'
import { dobraDoCotovelo, girarOssoNoMundo, levarBracoAte, ossoRPG } from '../pecas/ossos'
import { montarExpositor } from '../pecas/vitrine'

// A foto da rendição (pedido do usuário, 2/1/2027): a peça que deu o mate com a arma dela apontada pro pescoço do rei, e
// o rei de mãos pra cima. As duas peças são cópias montadas só pra foto, fora do tabuleiro: as de verdade continuam
// onde estão. A arma vai solta na mão (não a vestida, que em cada peça fica num lugar): a do arsenal no referencial dela
// (a pegada na origem e a ponta em +X); as de sempre, pelo comprimento da peça solta do expositor.

const CIMA = new THREE.Vector3(0, 1, 0)
/** O braço das seis peças (o do ombro até o pulso, no tamanho do modelo). */
const BRACO = 0.195
/** Do pulso ao meio da mão fechada, onde a arma é segura. */
const ATE_A_PEGADA = 0.035
/** O braço quase esticado na ameaça. */
const ALCANCE = 0.9
/** Entre a ponta da arma e o pescoço. */
const FOLGA_NO_PESCOCO = 0.012
/** O raio do pescoço, pra ponta ficar na frente dele e não dentro. */
const RAIO_DO_PESCOCO = 0.034
/** As armas de cabeça grande (medida perto da ponta, de 0,18 a 0,51 de largura; a cabeça do rei tem 0,14): encostam
 * por baixo do queixo, a cabeça em pé contra o peito do rei. Na frente do pescoço, ela tampava o rosto dele (visto pelo
 * usuário, 2/1/2027, com a marreta). */
const CABECA_GRANDE = new Set(['marreta', 'machado', 'maca', 'martelos', 'ancora', 'bicoDeCorvo'])
/** Quanto o peito do rei fica na frente do pescoço: a cabeça da arma encosta nele, não dentro. */
const PEITO_A_FRENTE = 0.05
/** Entre o alto da cabeça da arma e o queixo. */
const ABAIXO_DO_QUEIXO = 0.02

export interface ArmaDaFoto {
  objeto: THREE.Object3D
  /** No referencial do objeto, no tamanho do modelo. */
  pegada: THREE.Vector3
  ponta: THREE.Vector3
  /** A largura da arma (a lâmina de lado, a cabeça do martelo): fica pra cima na foto. */
  largura: THREE.Vector3
  /** Nas de `CABECA_GRANDE`, a largura da cabeça (no referencial do objeto); nas outras, 0. */
  cabeca: number
  descartar: () => void
}

/** As armas de sempre, como vêm no expositor (de pé): qual filho é a arma (no par, uma só; a katana sem a saya), de que
 * lado do comprimento fica o que ameaça (1 é o de cima) e onde a mão pega, do cabo pra ponta. O comprimento é o de pé
 * (o Y do expositor); nas tortas (`medir`), o eixo em que os vértices mais se espalham: nas de cabeça pesada, esse é o
 * da cabeça (a da marreta tem mais vértices que o cabo). */
const DE_SEMPRE: Record<string, { filho?: number; ponta: 1 | -1; pegada: number; medir?: boolean }> = {
  'p:katana': { filho: 0, ponta: 1, pegada: 0.08 },
  'p:espada': { ponta: 1, pegada: 0.08 },
  'p:kunai': { filho: 0, ponta: -1, pegada: 0.3, medir: true },
  'p:ceifadora': { filho: 0, ponta: -1, pegada: 0.15, medir: true },
  'r:marreta': { ponta: 1, pegada: 0.12 },
  'r:machado': { ponta: 1, pegada: 0.12 },
  'r:maca': { ponta: 1, pegada: 0.12 },
  'r:martelos': { filho: 0, ponta: 1, pegada: 0.15 },
  'n:lanca': { ponta: 1, pegada: 0.3 },
  'b:cajado': { ponta: 1, pegada: 0.3 },
  'b:foice': { ponta: -1, pegada: 0.15, medir: true },
  'q:cristal': { ponta: 1, pegada: 0.25 },
  'q:lua': { ponta: 1, pegada: 0.25 },
  'q:tonfa': { filho: 0, ponta: 1, pegada: 0.3, medir: true },
  'k:cetro': { ponta: 1, pegada: 0.25 },
}
/** As do arsenal que não apontam (o arco, o escudo e as de corda): a peça ameaça com o punho. */
const SEM_PONTA = new Set(['arco', 'escudo', 'boleadeira', 'chicote', 'incensario'])

/** A arma solta pra foto, ou null (sem arma, ou uma que não aponta: a peça ameaça com o punho). */
export function armaDaFoto(tipo: string, arma: string | undefined, cor: 'w' | 'b'): ArmaDaFoto | null {
  if (!arma || arma === 'nenhuma' || SEM_PONTA.has(arma)) return null
  const nova = armaNova(tipo, arma)
  if (nova) {
    const materiais = materiaisDaPeca(cor)
    const objeto = new THREE.Group()
    const geometrias: THREE.BufferGeometry[] = []
    for (const { geo, papel } of nova.pecas()) {
      geometrias.push(geo)
      const malha = new THREE.Mesh(geo, materiais[papel])
      malha.castShadow = true
      objeto.add(malha)
    }
    const pegada = new THREE.Vector3()
    const ponta = new THREE.Vector3(nova.ponta, 0, 0)
    const largura = new THREE.Vector3(0, 1, 0)
    return {
      objeto,
      pegada,
      ponta,
      largura,
      cabeca: CABECA_GRANDE.has(arma) ? larguraDaCabeca(objeto, pegada, ponta, largura) : 0,
      descartar: () => geometrias.forEach((g) => g.dispose()),
    }
  }
  const jeito = DE_SEMPRE[`${tipo}:${arma}`]
  const expositor = jeito && montarExpositor(tipo, 'arma', arma, cor)
  if (!jeito || !expositor) return null
  const escolhido = jeito.filho !== undefined ? expositor.children[jeito.filho] : expositor
  if (!escolhido) return null
  // o referencial do expositor; a geometria dele pode ser de outros usos (a marreta da torre): não é descartada aqui
  const objeto = new THREE.Group()
  objeto.add(escolhido)
  objeto.updateMatrixWorld(true)
  const eixos = eixosDaArma(objeto, jeito.medir ? null : CIMA)
  if (!eixos) return null
  const { meio, comprimento, largura, de, ate } = eixos
  const naPonta = meio.clone().addScaledVector(comprimento, jeito.ponta > 0 ? ate : de)
  const noCabo = meio.clone().addScaledVector(comprimento, jeito.ponta > 0 ? de : ate)
  const pegada = noCabo.clone().lerp(naPonta, jeito.pegada)
  const cabeca = CABECA_GRANDE.has(arma) ? larguraDaCabeca(objeto, pegada, naPonta, largura) : 0
  return { objeto, pegada, ponta: naPonta, largura, cabeca, descartar: () => {} }
}

/** A largura da cabeça da arma: o que fica nos 40% do comprimento perto da ponta, medido na largura. */
function larguraDaCabeca(objeto: THREE.Object3D, pegada: THREE.Vector3, ponta: THREE.Vector3, largura: THREE.Vector3): number {
  objeto.updateMatrixWorld(true)
  const ao = ponta.clone().sub(pegada)
  const comprimento = ao.length()
  ao.normalize()
  const lado = largura.clone().addScaledVector(ao, -largura.dot(ao)).normalize()
  let de = Infinity
  let ate = -Infinity
  const v = new THREE.Vector3()
  objeto.traverse((filho) => {
    const posicoes = (filho as THREE.Mesh).isMesh ? ((filho as THREE.Mesh).geometry.attributes.position as THREE.BufferAttribute | undefined) : undefined
    if (!posicoes) return
    for (let i = 0; i < posicoes.count; i++) {
      v.fromBufferAttribute(posicoes, i).applyMatrix4(filho.matrixWorld).sub(pegada)
      if (v.dot(ao) < 0.6 * comprimento) continue
      const x = v.dot(lado)
      de = Math.min(de, x)
      ate = Math.max(ate, x)
    }
  })
  return ate > de ? ate - de : 0
}

/** O comprimento da arma (o dado, ou o eixo em que os vértices mais se espalham, com o sinal pra cima, ou pra +X na
 * deitada), a largura (o eixo em que mais se espalham de través) e até onde ela vai nos dois sentidos a partir do meio. */
function eixosDaArma(objeto: THREE.Object3D, dado: THREE.Vector3 | null) {
  const pontos: THREE.Vector3[] = []
  objeto.traverse((filho) => {
    if (!(filho instanceof THREE.Mesh)) return
    const posicoes = filho.geometry.attributes.position as THREE.BufferAttribute | undefined
    if (!posicoes) return
    const passo = Math.max(1, Math.floor(posicoes.count / 800))
    for (let i = 0; i < posicoes.count; i += passo) pontos.push(new THREE.Vector3().fromBufferAttribute(posicoes, i).applyMatrix4(filho.matrixWorld))
  })
  if (pontos.length < 3) return null
  const meio = pontos.reduce((soma, p) => soma.add(p), new THREE.Vector3()).divideScalar(pontos.length)
  const c = new THREE.Matrix3()
  const e = c.elements
  for (const p of pontos) {
    const x = p.x - meio.x
    const y = p.y - meio.y
    const z = p.z - meio.z
    e[0] += x * x
    e[1] += x * y
    e[2] += x * z
    e[4] += y * y
    e[5] += y * z
    e[8] += z * z
  }
  e[3] = e[1]
  e[6] = e[2]
  e[7] = e[5]
  const principal = (inicio: THREE.Vector3, tirar?: THREE.Vector3) => {
    const v = inicio.clone().normalize()
    for (let i = 0; i < 40; i++) {
      if (tirar) v.addScaledVector(tirar, -v.dot(tirar))
      v.applyMatrix3(c).normalize()
    }
    if (tirar) v.addScaledVector(tirar, -v.dot(tirar)).normalize()
    return v
  }
  const comprimento = dado ? dado.clone() : principal(new THREE.Vector3(0.13, 1, 0.07))
  if (comprimento.dot(Math.abs(comprimento.y) >= 0.5 ? CIMA : new THREE.Vector3(1, 0, 0)) < 0) comprimento.negate()
  const largura = principal(new THREE.Vector3(1, 0.05, 0.11), comprimento)
  let de = Infinity
  let ate = -Infinity
  for (const p of pontos) {
    const ao = p.clone().sub(meio).dot(comprimento)
    de = Math.min(de, ao)
    ate = Math.max(ate, ao)
  }
  return { meio, comprimento, largura, de, ate }
}

/** A peça pra foto, vestida como no tabuleiro, no tamanho da casa; sem a arma (a da rendição vai solta), a não ser com
 * `comArma`. Null sem o modelo. */
export function pecaDaFoto(tipo: string, cor: 'w' | 'b', escolhas: Record<string, string>, { comArma = false } = {}): THREE.Group | null {
  const modelo = modelosRPG[tipo]
  if (!modelo) return null
  const grupo = buildPecaRPG(modelo, cor)
  const vestir = { ...escolhas }
  if (!comArma) delete vestir.arma
  vestirPeca(grupo, tipo, vestir, materiaisDaPeca(cor), { detalhe: 1 })
  juntarMalhasPorMaterial(grupo)
  grupo.userData.tipo = tipo
  grupo.userData.cor = cor
  grupo.scale.setScalar((ESCALA_POR_TIPO[tipo] ?? 1) * (ESCALA_MODELO_RPG[tipo] ?? 1))
  return grupo
}

/** A peça parada num instante do clipe, sem mistura com outro. */
export function naPose(peca: THREE.Object3D, clipe: string, segundo: number) {
  const acoes = peca.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  const mixer = peca.userData.mixer as THREE.AnimationMixer | undefined
  const acao = acoes?.[clipe] ?? acoes?.Parado
  if (!acoes || !mixer || !acao) return
  for (const outra of Object.values(acoes)) outra.stop()
  acao.reset().setEffectiveWeight(1).play()
  mixer.setTime(Math.min(segundo, acao.getClip().duration * 0.999))
  peca.updateMatrixWorld(true)
}

/** Vira a peça (os modelos olham pra +Z) pro rumo dado, no chão. */
function virarPara(peca: THREE.Object3D, rumo: THREE.Vector3) {
  peca.rotation.set(0, Math.atan2(rumo.x, rumo.z), 0)
  peca.updateMatrixWorld(true)
}

const noMundo = (peca: THREE.Object3D, nome: string) => ossoRPG(peca, nome)?.getWorldPosition(new THREE.Vector3()) ?? null
/** Um rumo da peça (no espaço dela) no mundo. */
const rumoDaPeca = (peca: THREE.Object3D, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).transformDirection(peca.matrixWorld)

/** O rei de mãos pra cima, com o queixo erguido e o corpo um pouco pra trás. */
function maosPraCima(rei: THREE.Group) {
  const escala = rei.scale.y
  const lateral = rumoDaPeca(rei, 1, 0, 0)
  const coluna = ossoRPG(rei, 'Spine1')
  if (coluna) girarOssoNoMundo(coluna, new THREE.Quaternion().setFromAxisAngle(lateral, -0.12))
  for (const lado of ['Left', 'Right'] as const) {
    const ombro = noMundo(rei, `${lado}Arm`)
    if (!ombro) continue
    const fora = rumoDaPeca(rei, lado === 'Right' ? -1 : 1, 0, 0)
    const frente = rumoDaPeca(rei, 0, 0, 1)
    const braco = BRACO * escala
    const alvo = ombro.addScaledVector(CIMA, 0.8 * braco).addScaledVector(fora, 0.4 * braco).addScaledVector(frente, 0.12 * braco)
    levarBracoAte(rei, lado, alvo, 1, dobraDoCotovelo(rei, lado, alvo))
  }
  const cabeca = ossoRPG(rei, 'Head')
  if (cabeca) girarOssoNoMundo(cabeca, new THREE.Quaternion().setFromAxisAngle(lateral, -0.22))
  poseNaHora(rei, 'ambas', 'aberta')
  rei.updateMatrixWorld(true)
}

/** O ponto na frente do pescoço do rei, virado pra quem ameaça. */
function pescocoDoRei(rei: THREE.Group, de: THREE.Vector3): THREE.Vector3 {
  const pescoco = noMundo(rei, 'Neck') ?? rei.getWorldPosition(new THREE.Vector3()).addScaledVector(CIMA, 0.6 * rei.scale.y)
  const cabeca = noMundo(rei, 'Head')
  if (cabeca) pescoco.lerp(cabeca, 0.5)
  const paraQuemAmeaca = de.clone().sub(pescoco).setY(0).normalize()
  return pescoco.addScaledVector(paraQuemAmeaca, RAIO_DO_PESCOCO * rei.scale.y)
}

export interface Rendicao {
  /** As duas peças e a arma, no mundo. */
  grupo: THREE.Group
  rei: THREE.Group
  atacante: THREE.Group
  /** A arma na mão de quem ameaça (null no punho). */
  arma: THREE.Object3D | null
  /** Os pontos que a foto tem de mostrar (as cabeças, os pés, a arma). */
  pontos: THREE.Vector3[]
  /** A ponta da arma (ou o punho) junto do pescoço. */
  ameaca: THREE.Vector3
  /** Do atacante pro rei, no chão. */
  rumo: THREE.Vector3
  descartar: () => void
}

/**
 * Põe as duas cópias na foto: o rei em `ondeORei`, virado pra quem ameaça, e o atacante vindo de `rumo` (no chão, do
 * atacante pro rei), longe o bastante pra o braço quase esticado e a arma chegarem ao pescoço (e nunca dentro do rei).
 * O cavalo fica de lado, com o lado direito do cavaleiro pro rei: de frente, a cabeça do cavalo batia nele.
 */
export function posarRendicao(atacante: THREE.Group, rei: THREE.Group, arma: ArmaDaFoto | null, ondeORei: THREE.Vector3, rumoDado: THREE.Vector3): Rendicao {
  const rumo = rumoDado.clone().setY(0).normalize()
  if (rumo.lengthSq() < 0.5) rumo.set(0, 0, 1)
  const grupo = new THREE.Group()
  grupo.add(rei, atacante)
  naPose(rei, 'Parado', 0.5)
  naPose(atacante, 'Parado', 0.5)
  rei.position.copy(ondeORei)
  virarPara(rei, rumo.clone().negate())
  const deLado = atacante.userData.tipo === 'n'
  virarPara(atacante, deLado ? new THREE.Vector3(rumo.z, 0, -rumo.x) : rumo)

  const escala = atacante.scale.y
  const comprimento = arma ? arma.ponta.distanceTo(arma.pegada) * escala : 0
  // onde a ponta vai: na frente do pescoço; com a cabeça grande, mais embaixo, contra o peito, com o alto dela no queixo
  const abaixo = arma?.cabeca ? (arma.cabeca / 2 + ABAIXO_DO_QUEIXO) * escala : 0
  const alvoDaArma = (de: THREE.Vector3) => {
    const pescoco = pescocoDoRei(rei, de)
    if (!abaixo) return pescoco
    const paraQuemAmeaca = de.clone().sub(pescoco).setY(0).normalize()
    return pescoco.addScaledVector(CIMA, -abaixo).addScaledVector(paraQuemAmeaca, PEITO_A_FRENTE * rei.scale.y)
  }
  const braco = BRACO * escala
  // quanto vai do ombro ao pescoço: o braço quase esticado, a mão e a arma (ou o punho encostando)
  const doOmbro = ALCANCE * braco + ATE_A_PEGADA * escala + comprimento + (arma ? FOLGA_NO_PESCOCO * escala : -0.01 * escala)
  // o mais perto que o atacante pode ficar: a frente dele (a cabeça do cavalo, o lado dele) e o corpo do rei
  const caixa = new THREE.Box3().setFromObject(atacante)
  const frenteDoAtacante = Math.max(0.1 * escala, metadeNoRumo(caixa, rumo, atacante))
  const minimo = frenteDoAtacante + 0.14 * rei.scale.y
  let distancia = Math.max(minimo, doOmbro)
  for (let i = 0; i < 4; i++) {
    atacante.position.copy(ondeORei).addScaledVector(rumo, -distancia)
    atacante.updateMatrixWorld(true)
    const ombro = noMundo(atacante, 'RightArm')
    if (!ombro) break
    const ate = alvoDaArma(ombro).sub(ombro)
    const aoLongo = ate.dot(rumo)
    const resto = ate.lengthSq() - aoLongo * aoLongo
    const preciso = Math.sqrt(Math.max(0, doOmbro * doOmbro - resto))
    distancia = Math.max(minimo, distancia + (preciso - aoLongo))
  }
  atacante.position.copy(ondeORei).addScaledVector(rumo, -distancia)
  atacante.updateMatrixWorld(true)

  maosPraCima(rei)

  const ombro = noMundo(atacante, 'RightArm') ?? atacante.position.clone()
  const pescoco = pescocoDoRei(rei, ombro)
  const alvo = alvoDaArma(ombro)
  const rumoDaArma = alvo.clone().sub(ombro).normalize()
  const ponta = alvo.clone().addScaledVector(rumoDaArma, -(arma ? FOLGA_NO_PESCOCO : 0.01) * escala)
  const pulso = ponta.clone().addScaledVector(rumoDaArma, -(comprimento + ATE_A_PEGADA * escala))
  levarBracoAte(atacante, 'Right', pulso, 1, dobraDoCotovelo(atacante, 'Right', pulso))
  const mao = ossoRPG(atacante, 'RightHand')
  const antebraco = noMundo(atacante, 'RightForeArm')
  if (mao && antebraco) {
    const rumoDaMao = mao.getWorldPosition(new THREE.Vector3()).sub(antebraco).normalize()
    girarOssoNoMundo(mao, new THREE.Quaternion().setFromUnitVectors(rumoDaMao, rumoDaArma))
  }
  poseNaHora(atacante, 'Right', arma ? 'segura' : 'punho')
  // a cabeça de quem ameaça olha pro rei
  const cabeca = ossoRPG(atacante, 'Head')
  if (cabeca) {
    const olhar = rumoDaPeca(atacante, 0, 0, 1)
    const paraORei = pescoco.clone().sub(cabeca.getWorldPosition(new THREE.Vector3())).setY(0).normalize()
    if (deLado) girarOssoNoMundo(cabeca, new THREE.Quaternion().setFromUnitVectors(olhar.setY(0).normalize(), paraORei.lerp(olhar, 0.3).normalize()))
  }
  atacante.updateMatrixWorld(true)

  const pontos = [rei.position.clone(), atacante.position.clone(), noMundo(rei, 'Head'), noMundo(atacante, 'Head')].filter((p): p is THREE.Vector3 => Boolean(p))
  // o alto das peças (a coroa, o chapéu): a cabeça mais o que vai em cima dela
  pontos.push(...[rei, atacante].map((p) => (noMundo(p, 'Head') ?? p.position.clone()).addScaledVector(CIMA, 0.16 * p.scale.y)))

  let ameaca = ponta
  let armaNaMao: THREE.Object3D | null = null
  if (arma) {
    const pulsoDeVerdade = mao?.getWorldPosition(new THREE.Vector3()) ?? pulso
    const pegada = pulsoDeVerdade.addScaledVector(rumoDaArma, ATE_A_PEGADA * escala)
    const suporte = new THREE.Group()
    suporte.position.copy(pegada)
    suporte.quaternion.copy(giroDaArma(arma, rumoDaArma))
    suporte.scale.setScalar(escala)
    arma.objeto.position.copy(arma.pegada).negate()
    suporte.add(arma.objeto)
    grupo.add(suporte)
    armaNaMao = suporte
    suporte.updateMatrixWorld(true)
    ameaca = pegada.clone().addScaledVector(rumoDaArma, comprimento)
    pontos.push(ameaca.clone(), pegada.clone())
  }

  // a capa assenta na pose, sem o vento do andar
  for (let i = 0; i < 50; i++) atualizarCapas([rei, atacante], 1 / 60, i * 16.7)

  return {
    grupo,
    rei,
    atacante,
    arma: armaNaMao,
    pontos,
    ameaca,
    rumo,
    descartar() {
      arma?.descartar()
      soltarPeca(rei)
      soltarPeca(atacante)
      grupo.removeFromParent()
    },
  }
}

/** Até onde a peça vai à frente do meio dela, no rumo dado (a caixa no espaço do mundo, já virada). */
function metadeNoRumo(caixa: THREE.Box3, rumo: THREE.Vector3, peca: THREE.Object3D): number {
  const meio = peca.getWorldPosition(new THREE.Vector3())
  let maior = 0
  for (const x of [caixa.min.x, caixa.max.x]) for (const z of [caixa.min.z, caixa.max.z]) maior = Math.max(maior, (x - meio.x) * rumo.x + (z - meio.z) * rumo.z)
  return maior
}

/** O giro que leva a arma (da pegada pra ponta) ao rumo dado, com a largura dela o mais pra cima possível. */
function giroDaArma(arma: ArmaDaFoto, rumo: THREE.Vector3): THREE.Quaternion {
  const ao = arma.ponta.clone().sub(arma.pegada).normalize()
  const lado = arma.largura.clone().addScaledVector(ao, -arma.largura.dot(ao))
  if (lado.lengthSq() < 1e-6) lado.copy(Math.abs(ao.y) < 0.9 ? CIMA : new THREE.Vector3(1, 0, 0)).addScaledVector(ao, -ao.dot(lado))
  lado.normalize()
  const daArma = new THREE.Matrix4().makeBasis(ao, lado, new THREE.Vector3().crossVectors(ao, lado))
  const cima = CIMA.clone().addScaledVector(rumo, -CIMA.dot(rumo))
  if (cima.lengthSq() < 1e-6) cima.set(1, 0, 0)
  cima.normalize()
  const noMundoDaArma = new THREE.Matrix4().makeBasis(rumo, cima, new THREE.Vector3().crossVectors(rumo, cima))
  return new THREE.Quaternion().setFromRotationMatrix(noMundoDaArma.multiply(daArma.transpose()))
}
