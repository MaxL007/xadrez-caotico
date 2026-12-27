import * as THREE from 'three'

// Os dedos das peças (pedido do usuário, 12/12: "as mãos e os dedos devem se mover de acordo com tudo que for
// executado"). As mãos de sempre (equipamentos.ts, `maosDeSempre`) eram blocos presos ao osso da mão, com os dedos meio
// dobrados, e o punho fechado uma segunda mão trocada de uma vez. Agora cada dedo tem ossos próprios, filhos do osso da
// mão: três falanges nos quatro dedos e duas no polegar, cada uma uma junta que dobra pra palma. Os ossos entram no
// esqueleto da peça (o mesmo de todas as malhas dela, pra continuarem juntas numa malha só, juntarMalhas.ts), e cada
// pedaço do dedo segue o osso da falange dele.
//
// A mão tem poses (`POSES`: solta, segurando, punho, aberta, espalmada, garra, mole, a da corrida), e os dedos vão de
// uma pra outra a cada quadro (`atualizarDedos`), depressa mas sem saltar. A pose de cada mão sai do que a peça faz:
//  - quem pede, a cada quadro (`pedirMao`): as habilidades e os golpes que mexem nas mãos (a palma aberta do Puxão, o
//    punho que fecha na Prisão, a mão que abre pra pegar o martelo no ar…);
//  - senão, o de sempre (`poseDeSempre`): o punho fechado da luta de mãos (`fecharPunhos`), a mão que segura a arma (a
//    do cajado, do cetro, da lança, a espada sacada), a peça derrotada de mão mole e o clipe que está tocando (a
//    corrida, a comemoração, os gestos, a morte).
// Nada disso muda os ossos do clipe: os dos dedos não estão nos clipes, e a pose deles fica até a próxima mudança.

export type PoseDaMao = 'solta' | 'mole' | 'segura' | 'punho' | 'corrida' | 'aberta' | 'espalmada' | 'garra'
export type LadoDaMao = 'Left' | 'Right'
const LADOS: LadoDaMao[] = ['Left', 'Right']

interface ParametrosDaMao {
  /** Do polegar ao mínimo: 0 esticado, 1 fechado de todo (menos de 0 passa um pouco do reto, a palma bem aberta). */
  curva: number[]
  /** 1: as juntas de cima dobram mais que a de baixo (a mão em garra, apertando uma bola). */
  garra: number
  /** A abertura entre os dedos (em radianos, do meio pra fora). */
  abre: number
}

export const POSES: Record<PoseDaMao, ParametrosDaMao> = {
  solta: { curva: [0.22, 0.26, 0.3, 0.34, 0.38], garra: 0, abre: 0.02 },
  mole: { curva: [0.1, 0.12, 0.14, 0.18, 0.22], garra: 0, abre: 0.05 },
  segura: { curva: [0.64, 0.7, 0.72, 0.74, 0.76], garra: 0, abre: -0.03 },
  punho: { curva: [0.85, 1, 1, 1, 1], garra: 0, abre: -0.04 },
  corrida: { curva: [0.45, 0.55, 0.58, 0.6, 0.62], garra: 0, abre: -0.02 },
  aberta: { curva: [0.05, 0.07, 0.06, 0.08, 0.11], garra: 0, abre: 0.12 },
  espalmada: { curva: [-0.04, -0.06, -0.06, -0.06, -0.05], garra: 0, abre: 0.22 },
  garra: { curva: [0.42, 0.55, 0.58, 0.6, 0.62], garra: 1, abre: 0.14 },
}

/** Os ângulos de cada junta com o dedo fechado de todo (a de baixo, a do meio e a da ponta); o polegar tem duas. */
const FECHADO = [1.45, 1.6, 1.15]
const FECHADO_POLEGAR = [1.15, 1.3]

// A mão no espaço do modelo, na pose de ligação (os braços abertos): a palma pra baixo (-y) e os dedos saindo do braço
// (+x na mão esquerda, -x na direita). As medidas são as da mão de antes (equipamentos.ts).
/** Do mínimo (atrás) ao indicador (na frente): o z e o comprimento de cada dedo. */
const DEDOS: [number, number][] = [
  [-0.0225, 0.038],
  [-0.0075, 0.046],
  [0.0075, 0.047],
  [0.0225, 0.042],
]
/** Onde as três falanges começam, em frações do dedo. */
const FALANGES = [0, 0.42, 0.75]
export const NO_DA_MAO = { x: 0.381, y: 0.558 }
/** O polegar: a base na beira da palma, do lado do indicador, apontando pra frente e pra fora; as duas falanges. */
const POLEGAR = { base: [0.334, 0.556, 0.03] as const, giro: 0.6, falanges: [0.022, 0.02] }

export const nomeDaFalange = (lado: LadoDaMao, dedo: number, junta: number) => `Dedo${lado}${dedo}_${junta}`

/** Um dedo no espaço do modelo: as juntas (onde cada falange começa), a ponta, o rumo dele (da base pra ponta) e quanto
 * ele abre (o indicador pra frente, o mínimo pra trás). `dedo` 0 é o polegar, 1 o indicador … 4 o mínimo. */
export interface DedoNoModelo {
  dedo: number
  juntas: THREE.Vector3[]
  ponta: THREE.Vector3
  rumo: THREE.Vector3
  abre: number
}

export function dedosNoModelo(lado: LadoDaMao): DedoNoModelo[] {
  const s = lado === 'Left' ? 1 : -1
  const rumo = new THREE.Vector3(s, 0, 0)
  const dedos: DedoNoModelo[] = DEDOS.map(([z, comprimento], i) => {
    const base = new THREE.Vector3(s * NO_DA_MAO.x, NO_DA_MAO.y, z)
    return {
      dedo: 4 - i,
      juntas: FALANGES.map((f) => base.clone().addScaledVector(rumo, f * comprimento)),
      ponta: base.clone().addScaledVector(rumo, comprimento),
      rumo: rumo.clone(),
      abre: z / 0.0225,
    }
  })
  const rumoDoPolegar = new THREE.Vector3(s * Math.cos(POLEGAR.giro), 0, Math.sin(POLEGAR.giro))
  const base = new THREE.Vector3(s * POLEGAR.base[0], POLEGAR.base[1], POLEGAR.base[2])
  const meio = base.clone().addScaledVector(rumoDoPolegar, POLEGAR.falanges[0])
  dedos.unshift({ dedo: 0, juntas: [base, meio], ponta: meio.clone().addScaledVector(rumoDoPolegar, POLEGAR.falanges[1]), rumo: rumoDoPolegar, abre: 1.4 })
  return dedos.sort((a, b) => a.dedo - b.dedo)
}

interface DedoDaPeca {
  dedo: number
  ossos: THREE.Bone[]
  /** Os eixos no espaço do osso da mão (as falanges, paradas, têm o mesmo giro dela): dobrar pra palma e abrir. */
  dobra: THREE.Vector3
  abre: THREE.Vector3
  quantoAbre: number
}

interface MaoDaPeca {
  dedos: DedoDaPeca[]
  atual: ParametrosDaMao
  /** A pose posta nos ossos por último (pra não regravar a mesma a cada quadro). */
  posta: ParametrosDaMao | null
}

export type DedosDaPeca = Partial<Record<LadoDaMao, MaoDaPeca>>

const nomeDoOsso = (osso: THREE.Bone) => osso.name.replace(/^mixamorig:?/, '')
const quase = (a: THREE.Matrix4, b: THREE.Matrix4) => a.elements.every((x, i) => Math.abs(x - b.elements[i]) < 1e-5)

/**
 * Põe os ossos dos dedos na peça (uma vez: vestir de novo reaproveita) e estende o esqueleto das malhas do modelo com
 * eles, pras partes dos dedos (`nomeDaFalange`) seguirem cada uma o seu osso. Chamada ao vestir, antes de as partes
 * serem ligadas aos ossos.
 */
export function prepararDedos(grupo: THREE.Object3D, corpo: THREE.SkinnedMesh, malhas: THREE.SkinnedMesh[]) {
  if (grupo.userData.dedos) return
  const esqueleto = corpo.skeleton
  const novos: THREE.Bone[] = []
  const inversas: THREE.Matrix4[] = []
  const dedos: DedosDaPeca = {}
  for (const lado of LADOS) {
    const iMao = esqueleto.bones.findIndex((osso) => nomeDoOsso(osso) === `${lado}Hand`)
    if (iMao < 0) continue
    const mao = esqueleto.bones[iMao]
    // do espaço do modelo pro do osso da mão, na pose de ligação
    const paraAMao = esqueleto.boneInverses[iMao].clone().multiply(corpo.bindMatrix)
    const giroParaAMao = new THREE.Quaternion()
    paraAMao.decompose(new THREE.Vector3(), giroParaAMao, new THREE.Vector3())
    const naMao = (v: THREE.Vector3) => v.clone().transformDirection(paraAMao).normalize()
    const daMao: DedoDaPeca[] = []
    for (const dedo of dedosNoModelo(lado)) {
      let pai: THREE.Object3D = mao
      let ondeEstaOPai = new THREE.Vector3()
      const ossos: THREE.Bone[] = []
      dedo.juntas.forEach((junta, j) => {
        const aqui = junta.clone().applyMatrix4(paraAMao)
        const osso = new THREE.Bone()
        osso.name = nomeDaFalange(lado, dedo.dedo, j)
        // paradas, as falanges têm o giro da mão: a posição de cada uma é a diferença até a de antes
        osso.position.copy(aqui).sub(ondeEstaOPai)
        pai.add(osso)
        novos.push(osso)
        inversas.push(new THREE.Matrix4().makeTranslation(-aqui.x, -aqui.y, -aqui.z).multiply(esqueleto.boneInverses[iMao]))
        ossos.push(osso)
        pai = osso
        ondeEstaOPai = aqui
      })
      // dobra pra palma (-y no modelo): o eixo é o rumo do dedo × a normal da palma
      const dobra = naMao(dedo.rumo.clone().cross(new THREE.Vector3(0, -1, 0)))
      const s = lado === 'Left' ? 1 : -1
      daMao.push({ dedo: dedo.dedo, ossos, dobra, abre: naMao(new THREE.Vector3(0, -s, 0)), quantoAbre: dedo.abre })
    }
    dedos[lado] = { dedos: daMao, atual: copiar(POSES.solta), posta: null }
  }
  if (!novos.length) return
  const estendido = new THREE.Skeleton([...esqueleto.bones, ...novos], [...esqueleto.boneInverses, ...inversas])
  // as malhas do modelo com o mesmo esqueleto (cada uma tem a cópia dela, com os mesmos ossos e a mesma ligação)
  for (const malha of malhas) {
    const outro = malha.skeleton
    const igual = outro === esqueleto || (outro.bones.length === esqueleto.bones.length && outro.bones.every((osso, i) => osso === esqueleto.bones[i]) && outro.boneInverses.every((m, i) => quase(m, esqueleto.boneInverses[i])))
    if (igual) malha.bind(estendido, malha.bindMatrix)
  }
  grupo.userData.dedos = dedos
  // já com a mão solta: a peça que não passa pelo laço do jogo (a vitrine parada, a cópia cortada) não fica de dedos retos
  for (const lado of LADOS) {
    const mao = dedos[lado]
    if (mao) posar(mao)
  }
}

function copiar(p: ParametrosDaMao): ParametrosDaMao {
  return { curva: [...p.curva], garra: p.garra, abre: p.abre }
}

const giro = new THREE.Quaternion()
const giroDeAbrir = new THREE.Quaternion()
/** Os ossos dos dedos na pose `atual` da mão. */
function posar(mao: MaoDaPeca) {
  const { curva, garra, abre } = mao.atual
  for (const dedo of mao.dedos) {
    const c = curva[dedo.dedo]
    const fechado = dedo.dedo === 0 ? FECHADO_POLEGAR : FECHADO
    dedo.ossos.forEach((osso, j) => {
      // na garra, a junta de baixo dobra menos e as de cima mais
      const peso = j === 0 ? 1 - 0.65 * garra : 1 + 0.3 * garra
      osso.quaternion.copy(giro.setFromAxisAngle(dedo.dobra, Math.min(fechado[j] * 1.15, c * fechado[j] * peso)))
      if (j === 0) osso.quaternion.premultiply(giroDeAbrir.setFromAxisAngle(dedo.abre, abre * dedo.quantoAbre))
    })
  }
  mao.posta = copiar(mao.atual)
}

// --- quem pede ------------------------------------------------------------------------------------
/** Os pedidos deste quadro (esvaziados a cada `atualizarDedos`). Um Map, não um WeakMap: a peça que pediu e saiu do
 * grupo das peças (a presa na maça, a que voa) também tem a mão posta. */
const pedidos = new Map<THREE.Object3D, Partial<Record<LadoDaMao, PoseDaMao>>>()

/** A pose da mão neste quadro (pedida de novo a cada quadro enquanto valer; sem pedido, volta a de sempre). */
export function pedirMao(peca: THREE.Object3D, lado: LadoDaMao | 'ambas', pose: PoseDaMao) {
  if (!peca.userData.dedos) return
  const pedido = pedidos.get(peca) ?? {}
  if (lado === 'ambas' || lado === 'Left') pedido.Left = pose
  if (lado === 'ambas' || lado === 'Right') pedido.Right = pose
  pedidos.set(peca, pedido)
}

/** A mão que vai a um cabo pela IK, com o peso dela (0 = o clipe): aberta chegando, fechada quando já está nele. Sem
 * peso, não pede nada. */
export function maoNoCabo(peca: THREE.Object3D, lado: LadoDaMao, peso: number, pegou = peso > 0.7) {
  if (peso > 0.05) pedirMao(peca, lado, pegou ? 'segura' : 'aberta')
}

/** A pose da mão pelo clipe que manda na peça agora (o de maior peso): os gestos, a corrida, a comemoração, a morte. */
const DO_CLIPE: Record<string, PoseDaMao | Partial<Record<LadoDaMao, PoseDaMao>>> = {
  Run: 'corrida',
  Comemorar: 'punho',
  Mortal: 'punho',
  MortalTombo: 'punho',
  Gesto1: 'aberta',
  Gesto2: 'aberta',
  Sacrificio: 'aberta',
  Morte: 'mole',
  Attack1: 'punho',
  Attack2: 'punho',
  GestoKamae: 'segura',
  GestoHasso: 'segura',
  // o saque e a guarda: a direita no cabo, a esquerda segurando a bainha
  Desembainhar: 'segura',
  Embainhar: 'segura',
}

function poseDoClipe(peca: THREE.Object3D, lado: LadoDaMao): PoseDaMao | undefined {
  const acoes = peca.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  if (!acoes) return undefined
  let maior = 0.5
  let nome = ''
  for (const [chave, acao] of Object.entries(acoes)) {
    if (!acao.enabled) continue
    const peso = acao.getEffectiveWeight()
    if (peso > maior) {
      maior = peso
      nome = chave
    }
  }
  const pose = DO_CLIPE[nome]
  return typeof pose === 'string' ? pose : pose?.[lado]
}

/** A mão que segura uma arma agora: a do cajado, do cetro, do cristal e da lua (se não foi pras costas; as tonfas da
 * rainha, nas duas), a da lança e, no peão, a espada sacada (as kunais, nas duas). */
export function seguraArma(peca: THREE.Object3D, lado: LadoDaMao): boolean {
  const { tipo, arma } = peca.userData as { tipo?: string; arma?: string }
  if (!arma || arma === 'nenhuma') return false
  // a do arsenal: as mãos que a seguram parada, com ela à vista
  const nova = peca.userData.armaNova as { malhas: THREE.Object3D[]; maos: LadoDaMao[] } | undefined
  if (nova) return nova.maos.includes(lado) && nova.malhas.some((malha) => malha.visible && malha.parent)
  if (tipo === 'p') {
    const espada = peca.userData.espadaRPG as { fora?: boolean; semLamina?: boolean } | undefined
    if (!espada?.fora || espada.semLamina) return false
    return arma === 'kunai' || lado === 'Right'
  }
  if (tipo === 'n') return arma === 'lanca' && lado === 'Right'
  if (peca.userData.maoDaArma !== lado && !(tipo === 'q' && arma === 'tonfa')) return false
  const naMao = peca.userData.armaNaMao as THREE.Object3D[] | undefined
  return Boolean(naMao?.some((malha) => malha.visible && malha.parent))
}

/** A pose de sempre, sem ninguém pedindo outra. */
export function poseDeSempre(peca: THREE.Object3D, lado: LadoDaMao): PoseDaMao {
  if (peca.userData.punhosFechados) return 'punho'
  if (peca.userData.imovel) return 'mole'
  if (seguraArma(peca, lado)) return 'segura'
  return poseDoClipe(peca, lado) ?? 'solta'
}

/** Quanto falta pra chegar na pose (por segundo): a mão fecha e abre em uns 60 ms. */
const RAPIDEZ = 1000 / 60

/**
 * A cada quadro, depois das poses do corpo: cada mão vai pra pose pedida (ou a de sempre). `segundos` 0 (o congelamento
 * do impacto) deixa os dedos onde estão.
 */
export function atualizarDedos(pecas: Iterable<THREE.Object3D>, segundos: number) {
  const passo = segundos > 0 ? 1 - Math.exp(-RAPIDEZ * Math.min(segundos, 0.1)) : 0
  const todas = new Set(pecas)
  for (const peca of pedidos.keys()) todas.add(peca)
  for (const peca of todas) {
    const dedos = peca.userData.dedos as DedosDaPeca | undefined
    if (!dedos) continue
    const pedido = pedidos.get(peca)
    if (passo === 0) continue
    for (const lado of LADOS) {
      const mao = dedos[lado]
      if (!mao) continue
      const alvo = POSES[pedido?.[lado] ?? poseDeSempre(peca, lado)]
      const { atual } = mao
      let mudou = false
      const chegar = (de: number, para: number) => {
        const novo = de + (para - de) * passo
        if (Math.abs(novo - de) > 1e-4) mudou = true
        return Math.abs(para - novo) < 1e-3 ? para : novo
      }
      for (let i = 0; i < 5; i++) atual.curva[i] = chegar(atual.curva[i], alvo.curva[i])
      atual.garra = chegar(atual.garra, alvo.garra)
      atual.abre = chegar(atual.abre, alvo.abre)
      if (mudou || !mao.posta) posar(mao)
    }
  }
  pedidos.clear()
}

/** A pose da mão posta na hora, sem a passagem (a peça que aparece já segurando, a foto). */
export function poseNaHora(peca: THREE.Object3D, lado: LadoDaMao | 'ambas', pose: PoseDaMao) {
  const dedos = peca.userData.dedos as DedosDaPeca | undefined
  for (const l of LADOS) {
    const mao = dedos?.[l]
    if (!mao || (lado !== 'ambas' && lado !== l)) continue
    mao.atual = copiar(POSES[pose])
    posar(mao)
  }
}
