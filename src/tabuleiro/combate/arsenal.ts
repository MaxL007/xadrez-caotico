import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { armaNova } from '../pecas/arsenal'
import type { ArmaNova, ArmaNovaVestida, ArmaSolta, Curva, EstadoDoDesenho, Evento, FolgaDaLamina, Lado, NoAlvo, OndeNaVitima, Orbita, Papel, Pose, V3 } from '../pecas/arsenal/tipos'
import { aljavaNoLugar, matrizNaMao } from '../pecas/arsenal/tipos'
import { pedirMao } from '../pecas/dedos'
import { materiaisDaPeca } from '../pecas/materiais'
import { dobraDoCotovelo, girarOssoNoMundo, levarBracoAte, levarPernaAte, ossoRPG, restaurarOssos, salvarOssos, type OssoSalvo } from '../pecas/ossos'
import { cabecaDoCavalo, ehCavalo } from '../sensacao/realismo'
import { agoraDoJogo } from '../sensacao/relogioDoJogo'
import { anelDeChoque, arRasgado, coneDeVapor } from './barreiraDoSom'
import { acaso, QUADRO_EM_DOIS, rastroDeBrilho, redemoinhoDeAr } from './efeitosDeAnime'
import { bordaDaVitima } from './lutaSemArma'

// O motor do arsenal (pedido do usuário, 27/12: 15 armas novas, "com detalhes focados na execução do movimento da arma").
// Cada arma diz a coreografia dela (pecas/arsenal/*.ts): as poses-chave da pegada, do rumo da arma, do fio, da outra
// mão e do tronco, e o que acontece em cada instante. O motor anda as poses por cima do clipe, no relógio do jogo
// (desfeito antes dos clipes e refeito depois, como as tonfas):
// - o corpo: o passo pra frente, o agachar (o quadril desce e os pés ficam no chão) e o tronco (torce, inclina, tomba);
// - a mão da pegada vai por IK até onde a arma pede e gira pra ela apontar pra onde a pose diz; a arma solta (fora do
//   esqueleto) segue a mão de verdade, então nunca se solta dela, e a vestida fica escondida até o fim;
// - a pegada anda por uma curva (Catmull-Rom) entre as poses, com a curva de chegada de cada uma (o estalo do anime, a
//   pancada que acelera), e o rumo da arma gira junto; a pose parada treme em dois;
// - a outra mão segura a arma na segunda pegada (as de duas mãos), vai a um ponto ou fica no clipe;
// - nas flexíveis (o turíbulo, a âncora, o chicote, as boleadeiras), a cabeça segue a pose (um ponto, a
//   vítima ou uma volta) e o desenho da arma liga a pegada a ela;
// - os eventos: o som, o brilho, o impulso, o rastro de luz, o vento, os acertos, o final, a vítima presa na arma e os
//   projéteis. O lance (lanceAnimado) faz os efeitos e a reação da vítima.

const OSSOS = [
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'LeftUpLeg', 'LeftLeg', 'LeftFoot',
]
const CIMA = new THREE.Vector3(0, 1, 0)
const FRENTE = new THREE.Vector3(0, 0, 1)
const LADO = new THREE.Vector3(1, 0, 0)
/** O quanto o quadril desce no `agacha` 1. */
const AGACHA = 0.09

const suave = (u: number) => u * u * (3 - 2 * u)
const CURVAS: Record<Curva, (u: number) => number> = {
  suave,
  saida: (u) => 1 - Math.pow(1 - u, 3),
  entrada: (u) => u * u * u,
  linear: (u) => u,
  segura: (u) => (u < 0.85 ? 0 : suave((u - 0.85) / 0.15)),
}
const v3 = (v: V3) => new THREE.Vector3(v[0], v[1], v[2])
const outroLado = (lado: Lado): Lado => (lado === 'Right' ? 'Left' : 'Right')

/** A pegada de verdade (o cabo atravessando o punho, a ponta pro lado do polegar e o fio pro lado dos nós dos dedos), na
 * pose de ligação: é como a mão gira no golpe. A da arma parada (`naMao`) é a que fica bonita no clipe. */
function pegadaNoGolpe(lado: Lado): THREE.Matrix4 {
  const s = lado === 'Left' ? 1 : -1
  const x = new THREE.Vector3(0, 0, 1)
  const y = new THREE.Vector3(s, 0, 0)
  const z = new THREE.Vector3().crossVectors(x, y)
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(s * 0.36, 0.553, 0.004)
}

export interface AcertoDoArsenal {
  numero: number
  ponto: THREE.Vector3
  /** Pra onde a pancada empurra (no mundo, deitado). */
  rumo: THREE.Vector3
  forca: number
  efeito: 'pancada' | 'corte' | 'perfura' | 'estalo'
  /** Só no final. */
  reacao?: 'nocaute' | 'corte' | 'tomba' | 'arremesso'
  /** No corte: o plano (no mundo). */
  plano?: { normal: THREE.Vector3; ponto: THREE.Vector3 }
  /** Onde o golpe pega, de 0 (os pés) a 1 (a cabeça). */
  altura: number
  /** Só no final, no cavalo: o animal foge sem ninguém montado (o cavaleiro leva o golpe sozinho). */
  cavaloFoge?: boolean
}

export interface AvisosDoArsenal {
  aoSom: (nome: string, tom?: number) => void
  aoBrilho: (ponto: THREE.Vector3) => void
  aoImpulso: (ponto: THREE.Vector3) => void
  aoAcerto: (acerto: AcertoDoArsenal) => void
  aoFinal: (acerto: AcertoDoArsenal) => void
  aoChao: (ponto: THREE.Vector3, forca: number) => void
  /** O golpe terminou: a arma voltou pro lugar e a pose soltou. */
  aoTerminar: () => void
}

/** A conta da pele de uma mão: do referencial da arma pro osso, parada e no golpe. */
interface Mao {
  lado: Lado
  osso: THREE.Object3D
  parada: THREE.Matrix4
  noGolpe: THREE.Matrix4
}

interface Projetil {
  qual: string
  objeto: THREE.Object3D
  de: THREE.Vector3
  onde: OndeNaVitima
  inicio: number
  ms: number
  arco: number
  gira: number
  crava: boolean
  volta: boolean
  chegou: boolean
  /** Rompendo a barreira do som: o cone de vapor no disparo e os anéis de choque no caminho. */
  supersonico: boolean
  ultimoAnel: THREE.Vector3 | null
}

/** A mira: o fio de luz até a vítima e o retículo fechando nela. */
interface Mira {
  ate: number
  desde: number
  onde: OndeNaVitima
  de: THREE.Vector3
  grupo: THREE.Group
  fio: THREE.Mesh
  reticulo: THREE.Mesh
  materiais: THREE.Material[]
}

interface Golpe {
  arma: ArmaNova
  peca: THREE.Object3D
  vitima: THREE.Object3D
  cena: THREE.Object3D
  cor: THREE.Color
  continua: () => boolean
  avisos: AvisosDoArsenal
  inicio: number
  duracao: number
  poses: Pose[]
  eventos: Evento[]
  solta: ArmaSolta
  soltaPar: ArmaSolta | null
  maos: Record<Lado, Mao>
  /** A arma guardada: o osso e a conta da pele, pra achar onde ela descansa. */
  guardada: { osso: THREE.Object3D; matriz: THREE.Matrix4 } | null
  /** A aljava nas costas (o arco), do mesmo jeito. */
  aljava: { osso: THREE.Object3D; matriz: THREE.Matrix4 } | null
  /** As abas das tiras que prendem a arma guardada (soltas, fora do esqueleto), com a dobradiça de cada uma. */
  abas: { grupo: THREE.Group; ponto: THREE.Vector3; eixo: THREE.Vector3; angulo: number }[]
  /** A arma na mão no último quadro em que a mão a segurava, pra a volta às costas sair dali sem salto. */
  naMaoAntes: THREE.Matrix4 | null
  /** Pra onde cada cotovelo dobrou no quadro anterior (no espaço da peça), pra ele não saltar de um lado pro outro. */
  dobras: Partial<Record<Lado, THREE.Vector3>>
  miras: Mira[]
  escondidas: THREE.Object3D[]
  ossos: OssoSalvo[]
  quadril: { osso: THREE.Object3D; posicao: THREE.Vector3 } | null
  base: THREE.Vector3
  /** A frente da peça no começo (no mundo, deitada) e o giro dela: o `vira` gira por cima. */
  frente: THREE.Vector3
  giroBase: number
  /** O lugar de cada pé no espaço da peça: o do Parado (`pesDoParado`), em que as poses abrem a base. */
  pes: Partial<Record<Lado, THREE.Vector3>>
  /** Onde cada pé pisou (no mundo), a altura do chão dele (a do Parado) e o passo em andamento (de onde, pra onde e quando
   * começou): o pé fica preso no chão e dá um passo quando o corpo o deixa longe (`pesDoGolpe`). */
  passos: Partial<Record<Lado, { no: THREE.Vector3; chao: number; de: THREE.Vector3 | null; para: THREE.Vector3 | null; inicio: number }>>
  ultimoT: number
  numeroDoAcerto: number
  rastros: { ate: number; com: number; naCabeca: boolean; ultimo: THREE.Vector3 | null }[]
  presa: { ate: number; com: number; naCabeca: boolean; deslocamento: THREE.Vector3 } | null
  projeteis: Projetil[]
  disparados: Set<string>
  ultimaCabeca: THREE.Vector3 | null
  ultimaMatriz: THREE.Matrix4 | null
}
const golpes = new Set<Golpe>()

/** As partes da arma numa malha por papel (a arma solta de sempre). */
const juntadas = new Map<string, Map<Papel, THREE.BufferGeometry>>()
function soltaDeSempre(arma: ArmaNova, materiais: Record<Papel, THREE.Material>): ArmaSolta {
  let porPapel = juntadas.get(arma.id)
  if (!porPapel) {
    const listas = new Map<Papel, THREE.BufferGeometry[]>()
    for (const { geo, papel } of arma.pecas()) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone()
      if (g.attributes.uv) g.deleteAttribute('uv')
      listas.set(papel, [...(listas.get(papel) ?? []), g])
    }
    porPapel = new Map([...listas].map(([papel, geos]) => [papel, mergeGeometries(geos) as THREE.BufferGeometry]))
    juntadas.set(arma.id, porPapel)
  }
  const grupo = new THREE.Group()
  for (const [papel, geo] of porPapel) {
    const malha = new THREE.Mesh(geo, materiais[papel])
    malha.castShadow = true
    grupo.add(malha)
  }
  return { grupo, rigida: grupo }
}

function contaDaMao(peca: THREE.Object3D, malha: THREE.SkinnedMesh, lado: Lado, arma: ArmaNova): Mao | null {
  const osso = ossoRPG(peca, `${lado}Hand`)
  if (!osso) return null
  const indice = (malha.skeleton.bones as THREE.Object3D[]).indexOf(osso)
  if (indice < 0) return null
  const daPele = malha.skeleton.boneInverses[indice].clone().multiply(malha.bindMatrix)
  const ladoDaArma = arma.emPar ? lado : arma.lado
  const parada = daPele.clone().multiply(matrizNaMao(lado, arma.naMao.eixo, (ladoDaArma === lado ? 1 : -1) * (arma.naMao.giro ?? 0), arma.naMao.desloca ?? 0))
  return { lado, osso, parada, noGolpe: daPele.clone().multiply(pegadaNoGolpe(lado)) }
}


/** A peça com uma arma do arsenal na mão (ou guardada). */
export function temArmaNova(peca: THREE.Object3D): boolean {
  const vestida = peca.userData.armaNova as ArmaNovaVestida | undefined
  return Boolean(vestida && armaNova(String(peca.userData.tipo ?? ''), vestida.id))
}

/** Esconde a arma do arsenal que está na mão (a luta de mãos, as habilidades de mãos livres); devolve o que a mostra de
 * novo. */
export function esconderArmaNova(peca: THREE.Object3D): (() => void) | null {
  const vestida = peca.userData.armaNova as ArmaNovaVestida | undefined
  if (!vestida || vestida.maos.length === 0) return null
  const escondidas = vestida.malhas.filter((m) => m.visible)
  for (const m of escondidas) m.visible = false
  return () => {
    for (const m of escondidas) m.visible = true
  }
}

/** De longe: a arma que não vai até a vítima (a peça só vira pra ela). */
export function armaNovaDeLonge(tipo: string, id: string): boolean {
  const arma = armaNova(tipo, id)
  return Boolean(arma && arma.golpe.alcance === undefined)
}

/** Até onde a peça vai antes do golpe, do centro da vítima. */
export function alcanceDaArmaNova(peca: THREE.Object3D, vitima: THREE.Object3D): number | undefined {
  const arma = armaNova(String(peca.userData.tipo ?? ''), String(peca.userData.arma ?? ''))
  if (!arma || arma.golpe.alcance === undefined) return undefined
  return arma.golpe.alcance * peca.scale.x + bordaDaVitima(vitima, peca) * vitima.scale.x
}

/** O peso da arma no golpe que pesa. */
export function pesoDaArmaNova(tipo: string, id: string): number | undefined {
  return armaNova(tipo, id)?.peso
}

/** Começa o golpe (a peça já perto da vítima, ou virada pra ela nas de longe). Null se a peça não tem a arma. */
export function golpearComArmaNova(peca: THREE.Object3D, vitima: THREE.Object3D, cena: THREE.Object3D, cor: THREE.ColorRepresentation, continua: () => boolean, avisos: AvisosDoArsenal): boolean {
  const tipo = String(peca.userData.tipo ?? '')
  const vestida = peca.userData.armaNova as ArmaNovaVestida | undefined
  const arma = vestida ? armaNova(tipo, vestida.id) : undefined
  // a conta da pele é a da própria arma vestida (o esqueleto do corpo)
  const pele = vestida?.malhas.find((m): m is THREE.SkinnedMesh => m instanceof THREE.SkinnedMesh)
  if (!arma || !vestida || !pele) return false
  const direita = contaDaMao(peca, pele, 'Right', arma)
  const esquerda = contaDaMao(peca, pele, 'Left', arma)
  if (!direita || !esquerda) return false
  // o que fica nas costas (a arma guardada, a aljava): o osso e a conta da pele
  const nasCostas = (lugar: { osso: string; matriz: () => THREE.Matrix4 }) => {
    const osso = ossoRPG(peca, lugar.osso)
    const indice = osso ? (pele.skeleton.bones as THREE.Object3D[]).indexOf(osso) : -1
    return osso && indice >= 0 ? { osso, matriz: pele.skeleton.boneInverses[indice].clone().multiply(pele.bindMatrix).multiply(lugar.matriz()) } : null
  }
  const guardada = arma.guardada ? nasCostas(arma.guardada) : null
  if (arma.guardada && !guardada) return false
  // com capa, a aljava fica afastada das costas (equipamentos.ts, `aljavaNoLugar`)
  const lugarDaAljava = arma.aljava
  const aljava = lugarDaAljava ? nasCostas({ osso: lugarDaAljava.osso, matriz: () => aljavaNoLugar(lugarDaAljava, Number(peca.userData.aljavaAfastada ?? 0)) }) : null
  const materiais = materiaisDaPeca(peca.userData.cor === 'b' ? 'b' : 'w') as unknown as Record<Papel, THREE.Material>
  const solta = arma.solta ? arma.solta(materiais) : soltaDeSempre(arma, materiais)
  // as abas das tiras das costas: a malha vestida some com a arma, e estas abrem e fecham no lugar dela
  // debaixo da capa, as abas abrem deitadas nas costas, por baixo do pano
  const comCapa = Boolean(peca.userData.capa && arma.guardada?.debaixoDaCapa)
  const abas = (guardada ? (arma.guardada?.saque?.tiras?.abas ?? []) : []).map((aba) => {
    const grupo = new THREE.Group()
    for (const { geo, papel } of aba.pecas()) {
      const malha = new THREE.Mesh(geo, materiais[papel])
      malha.castShadow = true
      grupo.add(malha)
    }
    grupo.matrixAutoUpdate = false
    cena.add(grupo)
    const abre = comCapa && aba.debaixoDaCapa ? aba.debaixoDaCapa : aba
    return { grupo, ponto: v3(aba.ponto), eixo: v3(abre.eixo).normalize(), angulo: abre.angulo }
  })
  const soltaPar = arma.emPar ? (arma.solta ? arma.solta(materiais) : soltaDeSempre(arma, materiais)) : null
  for (const s of [solta, soltaPar]) {
    if (!s) continue
    s.rigida.matrixAutoUpdate = false
    s.grupo.matrixAutoUpdate = false
    cena.add(s.grupo)
  }
  const escondidas = vestida.malhas.filter((m) => m.visible)
  for (const m of escondidas) m.visible = false
  peca.userData.poseDeHabilidade = true
  // os pés: onde estão agora e o lugar deles no Parado (o cavaleiro fica na sela: sem pés no chão). A peça pode chegar
  // correndo (a prévia da Loja, a torre que corre até a peça), com um pé no ar e os dois no meio da passada: preso onde
  // estava, aquele pé ficava no ar o golpe inteiro (pedido do usuário, 2/1/2027). O do ar pisa primeiro (`pesDoGolpe`)
  peca.updateWorldMatrix(true, true)
  const noParado = tipo === 'n' ? null : pesDoParado(peca)
  const pes: Golpe['pes'] = {}
  const passos: Golpe['passos'] = {}
  for (const lado of ['Left', 'Right'] as const) {
    const pe = tipo === 'n' ? undefined : ossoRPG(peca, `${lado}Foot`)
    if (!pe) continue
    const noMundo = pe.getWorldPosition(new THREE.Vector3())
    const lugar = noParado?.[lado] ?? peca.worldToLocal(noMundo.clone())
    pes[lado] = lugar
    const chao = Math.min(noMundo.y, peca.localToWorld(lugar.clone()).y)
    passos[lado] = { no: noMundo, chao, de: null, para: null, inicio: 0 }
  }
  const quadril = ossoRPG(peca, 'Hips')
  const poses = completarPoses(arma.golpe.poses)
  const ultima = poses[poses.length - 1]
  golpes.add({
    arma,
    peca,
    vitima,
    cena,
    cor: new THREE.Color(cor),
    continua,
    avisos,
    inicio: agoraDoJogo(),
    duracao: ultima.t + (ultima.segura ?? 0) + (arma.golpe.sai ?? 220),
    poses,
    eventos: [...arma.golpe.eventos].sort((a, b) => a.t - b.t),
    solta,
    soltaPar,
    maos: { Right: direita, Left: esquerda },
    guardada,
    aljava,
    abas,
    naMaoAntes: null,
    dobras: {},
    miras: [],
    escondidas,
    ossos: [],
    quadril: quadril ? { osso: quadril, posicao: quadril.position.clone() } : null,
    base: peca.position.clone(),
    frente: FRENTE.clone().transformDirection(peca.matrixWorld).setY(0).normalize(),
    giroBase: peca.rotation.y,
    pes,
    passos,
    ultimoT: -1,
    numeroDoAcerto: 0,
    rastros: [],
    presa: null,
    projeteis: [],
    disparados: new Set(),
    ultimaCabeca: null,
    ultimaMatriz: null,
  })
  return true
}

/** O fio e a outra mão que faltam numa pose vêm da anterior. */
function completarPoses(poses: Pose[]): Pose[] {
  const ordenadas = [...poses].sort((a, b) => a.t - b.t)
  let fio: V3 | undefined
  let fioDoPar: V3 | undefined
  return ordenadas.map((p) => {
    fio = p.fio ?? fio
    const par = p.par ? { ...p.par, fio: p.par.fio ?? fioDoPar } : undefined
    fioDoPar = par?.fio ?? fioDoPar
    return { ...p, fio, par }
  })
}

function encerrar(g: Golpe) {
  golpes.delete(g)
  for (const s of [g.solta, g.soltaPar]) {
    if (!s) continue
    s.grupo.removeFromParent()
    s.liberar?.()
  }
  for (const a of g.abas) a.grupo.removeFromParent()
  delete g.peca.userData.matrizDaArmaNova
  delete g.peca.userData.armaNaCapa
  for (const m of g.escondidas) m.visible = true
  for (const p of g.projeteis) if (!p.crava) p.objeto.removeFromParent()
  for (const m of g.miras) tirarMira(m)
  g.miras = []
  if (g.quadril) g.quadril.osso.position.copy(g.quadril.posicao)
  g.peca.rotation.y = g.giroBase
  delete g.peca.userData.poseDeHabilidade
  if (g.presa) delete g.vitima.userData.poseDeHabilidade
}

/** Antes dos clipes, a cada quadro: tira as poses. */
export function desfazerPosesDoArsenal() {
  for (const g of golpes) {
    restaurarOssos(g.ossos)
    if (g.quadril) g.quadril.osso.position.copy(g.quadril.posicao)
  }
}

/** Depois dos clipes, a cada quadro (no relógio do jogo). */
export function atualizarArsenal(agora: number) {
  for (const g of [...golpes]) {
    if (!g.continua() || !g.peca.parent) {
      // a peça tirada da cena no meio (o lance ainda valendo) não segura o lance: ele segue
      const seguir = g.continua()
      encerrar(g)
      if (seguir) g.avisos.aoTerminar()
      continue
    }
    const t = agora - g.inicio
    g.ossos = salvarOssos(g.peca, OSSOS)
    if (g.quadril) g.quadril.posicao.copy(g.quadril.osso.position)
    posar(g, Math.min(t, g.duracao))
    if (t >= g.duracao) {
      encerrar(g)
      g.avisos.aoTerminar()
    }
  }
}

// --- os lugares -------------------------------------------------------------------------------------------------

const ALTURAS: Record<OndeNaVitima, number> = { cabeca: 0.7, rosto: 0.7, pescoco: 0.61, peito: 0.52, barriga: 0.43, quadril: 0.37, joelhos: 0.2, pes: 0.04, ombroD: 0.56, ombroE: 0.56, costelaD: 0.47, costelaE: 0.47 }
const ALTURAS_DO_CAVALO: Partial<Record<OndeNaVitima, number>> = { peito: 0.42, barriga: 0.36, quadril: 0.4, joelhos: 0.18, pes: 0.04, costelaD: 0.4, costelaE: 0.4 }

/** Um lugar da vítima, no mundo. Os lados são os de quem ataca. */
function pontoNaVitima(g: Golpe, onde: OndeNaVitima): THREE.Vector3 {
  const { vitima, peca } = g
  vitima.updateWorldMatrix(true, true)
  const vs = vitima.scale.x
  const alto = vitima.scale.y
  const daPeca = peca.position.clone().sub(vitima.position).setY(0)
  if (daPeca.lengthSq() < 1e-8) daPeca.copy(FRENTE).transformDirection(vitima.matrixWorld).setY(0)
  daPeca.normalize()
  const direita = new THREE.Vector3().crossVectors(daPeca, CIMA).normalize()
  const borda = bordaDaVitima(vitima, peca) * vs
  const cavalo = ehCavalo(vitima)
  const naAltura = (onde: OndeNaVitima, frente: number) => vitima.position.clone().addScaledVector(CIMA, ((cavalo ? ALTURAS_DO_CAVALO[onde] : undefined) ?? ALTURAS[onde]) * alto).addScaledVector(daPeca, frente * borda)
  // no cavalo, a arma que mira o cavaleiro (o arco) acerta o peito e a cabeça dele
  if (cavalo && g.arma.miraNoCavaleiro) {
    const noCavaleiro = (nome: string, frente: number, acima = 0) => {
      const osso = ossoRPG(vitima, nome)
      return osso ? osso.getWorldPosition(new THREE.Vector3()).addScaledVector(daPeca, frente * vs).addScaledVector(CIMA, acima * alto) : null
    }
    const ponto =
      onde === 'cabeca' ? noCavaleiro('Head', 0, 0.039) : onde === 'rosto' ? noCavaleiro('Head', 0.06, 0.039) : onde === 'peito' ? noCavaleiro('Spine2', 0.07) : onde === 'barriga' ? noCavaleiro('Spine', 0.07) : onde === 'pescoco' ? noCavaleiro('Neck', 0.03) : null
    if (ponto) return ponto
  }
  const cabeca = () => {
    const doCavalo = cavalo ? cabecaDoCavalo(vitima) : null
    if (doCavalo) return doCavalo
    const osso = ossoRPG(vitima, 'Head')
    return osso ? osso.getWorldPosition(new THREE.Vector3()).addScaledVector(CIMA, 0.039 * alto) : naAltura('cabeca', 0)
  }
  switch (onde) {
    case 'cabeca':
      return cabeca()
    case 'rosto':
      return cabeca().addScaledVector(daPeca, 0.06 * vs)
    case 'pescoco': {
      const osso = ossoRPG(vitima, 'Neck')
      return (osso ? osso.getWorldPosition(new THREE.Vector3()) : naAltura('pescoco', 0)).addScaledVector(daPeca, 0.03 * vs)
    }
    case 'ombroD':
    case 'ombroE': {
      const osso = ossoRPG(vitima, 'Spine2')
      const base = osso ? osso.getWorldPosition(new THREE.Vector3()).addScaledVector(CIMA, 0.02 * alto) : naAltura(onde, 0)
      return base.addScaledVector(direita, (onde === 'ombroD' ? -1 : 1) * 0.1 * vs).addScaledVector(daPeca, 0.03 * vs)
    }
    case 'costelaD':
    case 'costelaE':
      return naAltura(onde, 0.6).addScaledVector(direita, (onde === 'costelaD' ? -1 : 1) * 0.075 * vs)
    case 'peito':
      return naAltura('peito', 0.9)
    case 'barriga':
      return naAltura('barriga', 0.85)
    case 'quadril':
      return naAltura('quadril', 0.75)
    default:
      return naAltura(onde, 0.5)
  }
}

/** Um ponto da arma (o X no referencial dela), no mundo. */
const pontoDaArma = (matriz: THREE.Matrix4, x: number) => new THREE.Vector3(x, 0, 0).applyMatrix4(matriz)

/** O giro da arma, no mundo, pelo rumo e pelo fio (no espaço da peça). */
function giroDaArma(peca: THREE.Object3D, rumo: V3, fio: V3 | undefined, giro: number): THREE.Quaternion {
  const x = v3(rumo).transformDirection(peca.matrixWorld).normalize()
  let y = fio ? v3(fio).transformDirection(peca.matrixWorld) : CIMA.clone()
  y.addScaledVector(x, -y.dot(x))
  if (y.lengthSq() < 1e-6) {
    y = FRENTE.clone().transformDirection(peca.matrixWorld)
    y.addScaledVector(x, -y.dot(x))
  }
  y.normalize()
  const z = new THREE.Vector3().crossVectors(x, y)
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
  return giro ? q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), giro)) : q
}

/** O fim das poses: a arma guardada volta pro lugar. */
const fimDasPosesDe = (g: Golpe) => g.poses[g.poses.length - 1].t + (g.poses[g.poses.length - 1].segura ?? 0)
/** Quanto a arma guardada leva pra descer pelo suporte depois de voltar, e as abas pra abrir e fechar (ms). */
const DESCE_MS = 160
const ABAS_MS = 110
const ABAS_FECHAM_DE = 130

/** O quanto a arma guardada já subiu pelo suporte (0 a 1): sobe antes de a mão a pegar e desce depois de ela a devolver. */
function quantoDesliza(g: Golpe, t: number): number {
  const d = g.arma.guardada?.saque?.desliza
  if (!d) return 0
  const fim = fimDasPosesDe(g)
  if (t >= fim) return 1 - suave(Math.min(1, (t - fim) / DESCE_MS))
  return suave(THREE.MathUtils.clamp((t - d.de) / Math.max(1, d.ate - d.de), 0, 1))
}

/** O quanto as abas das tiras estão abertas (0 a 1): abrem no começo e fecham com a arma já de volta. */
function quantoAbrem(g: Golpe, t: number): number {
  const fim = fimDasPosesDe(g)
  if (t >= fim + ABAS_FECHAM_DE) return 1 - suave(Math.min(1, (t - fim - ABAS_FECHAM_DE) / ABAS_MS))
  return suave(THREE.MathUtils.clamp((t - (g.arma.guardada?.saque?.soltaEm ?? 0)) / ABAS_MS, 0, 1))
}

/** Onde a arma descansa agora (na mão, no clipe; ou guardada, já com o que subiu pelo suporte), no mundo. */
function matrizDeRepouso(g: Golpe, mao: Mao, t = 0): THREE.Matrix4 {
  if (g.guardada) {
    const nasCostas = g.guardada.osso.matrixWorld.clone().multiply(g.guardada.matriz)
    const desliza = g.arma.guardada?.saque?.desliza
    return desliza ? nasCostas.multiply(new THREE.Matrix4().makeTranslation(desliza.quanto * quantoDesliza(g, t), 0, 0)) : nasCostas
  }
  return mao.osso.matrixWorld.clone().multiply(mao.parada)
}

/** As abas das tiras das costas, presas ao osso da arma guardada, abertas o quanto for. */
function colocarAbas(g: Golpe, t: number) {
  if (!g.guardada || g.abas.length === 0) return
  const nasCostas = g.cena.matrixWorld.clone().invert().multiply(g.guardada.osso.matrixWorld).multiply(g.guardada.matriz)
  const abre = quantoAbrem(g, t)
  for (const a of g.abas) {
    a.grupo.matrix
      .copy(nasCostas)
      .multiply(new THREE.Matrix4().makeTranslation(a.ponto.x, a.ponto.y, a.ponto.z))
      .multiply(new THREE.Matrix4().makeRotationAxis(a.eixo, a.angulo * abre))
      .multiply(new THREE.Matrix4().makeTranslation(-a.ponto.x, -a.ponto.y, -a.ponto.z))
    a.grupo.matrixWorldNeedsUpdate = true
  }
}

/** Entre duas matrizes da arma: o lugar em linha reta e o giro pelo caminho mais curto. */
function misturar(a: THREE.Matrix4, b: THREE.Matrix4, k: number): THREE.Matrix4 {
  const pa = new THREE.Vector3()
  const qa = new THREE.Quaternion()
  const ea = new THREE.Vector3()
  const pb = new THREE.Vector3()
  const qb = new THREE.Quaternion()
  const eb = new THREE.Vector3()
  a.decompose(pa, qa, ea)
  b.decompose(pb, qb, eb)
  return new THREE.Matrix4().compose(pa.lerp(pb, k), qa.slerp(qb, k), ea.lerp(eb, k))
}

/** Quanto a folga leva pra entrar e sair nas pontas de cada janela (ms). */
const RAMPA_DA_FOLGA = 70

/** A lâmina longe do corpo (o arco por cima do ombro): gira a arma em volta da pegada, pelo menor ângulo, até a lâmina
 * ficar a `raio` de cada centro. Mexe em `giro`. */
function afastarALamina(g: Golpe, folga: FolgaDaLamina, t: number, pegada: THREE.Vector3, giro: THREE.Quaternion) {
  let peso = 0
  for (const [de, ate] of folga.janelas) {
    if (t > de && t < ate) peso = Math.max(peso, Math.min(1, (t - de) / RAMPA_DA_FOLGA, (ate - t) / RAMPA_DA_FOLGA))
  }
  if (peso <= 0) return
  const s = g.peca.scale.x
  const a = folga.lamina * s
  const b = g.arma.ponta * s
  for (const c of folga.centros) {
    const osso = ossoRPG(g.peca, c.osso)
    if (!osso) continue
    const raio = c.raio * s
    const w = osso.getWorldPosition(new THREE.Vector3()).addScaledVector(CIMA, (c.sobe ?? 0) * s).sub(pegada)
    const L = w.length()
    // a pegada dentro da esfera: girar não resolve
    if (L <= raio) continue
    const d = new THREE.Vector3(1, 0, 0).applyQuaternion(giro)
    // a menor distância do centro à lâmina, com ela a `teta` do rumo do centro (cresce com o ângulo)
    const distancia = (teta: number) => {
      const p = L * Math.cos(teta)
      if (p < a) return Math.sqrt(Math.max(0, a * a + L * L - 2 * a * L * Math.cos(teta)))
      if (p > b) return Math.sqrt(Math.max(0, b * b + L * L - 2 * b * L * Math.cos(teta)))
      return L * Math.sin(teta)
    }
    const teta = d.angleTo(w)
    if (distancia(teta) >= raio) continue
    let perto = teta
    let longe = Math.PI
    for (let i = 0; i < 20; i++) {
      const meio = (perto + longe) / 2
      if (distancia(meio) < raio) perto = meio
      else longe = meio
    }
    const eixo = new THREE.Vector3().crossVectors(d, w)
    if (eixo.lengthSq() < 1e-12) eixo.set(0, 1, 0).applyQuaternion(giro)
    giro.premultiply(new THREE.Quaternion().setFromAxisAngle(eixo.normalize(), -(longe - teta) * peso))
  }
}

/** Uma pose resolvida no mundo: a pegada e o giro da arma. */
function pegadaDa(g: Golpe, entrada: Pose['mao'], rumo: Pose['arma'], fio: V3 | undefined, giro: number, repouso: THREE.Matrix4, cabeca: THREE.Vector3 | null = null): { pegada: THREE.Vector3; giro: THREE.Quaternion } {
  // apontando pra cabeça (as flexíveis): o rumo é o da pegada até ela, no espaço da peça
  if (rumo === 'cabeca') {
    const pegada = entrada === 'repouso' ? new THREE.Vector3().setFromMatrixPosition(repouso) : Array.isArray(entrada) ? g.peca.localToWorld(v3(entrada)) : pontoNaVitima(g, (entrada as NoAlvo).alvo)
    const ate = cabeca ? g.peca.worldToLocal(cabeca.clone()).sub(g.peca.worldToLocal(pegada.clone())) : FRENTE.clone()
    return { pegada, giro: giroDaArma(g.peca, ate.lengthSq() > 1e-8 ? [ate.x, ate.y, ate.z] : [0, 0, 1], fio, giro) }
  }
  const q = rumo === 'repouso' ? new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(repouso)) : giroDaArma(g.peca, rumo, fio, giro)
  if (entrada === 'repouso') return { pegada: new THREE.Vector3().setFromMatrixPosition(repouso), giro: q }
  if (Array.isArray(entrada)) return { pegada: g.peca.localToWorld(v3(entrada)), giro: q }
  const alvo = entrada as NoAlvo
  const ponto = pontoNaVitima(g, alvo.alvo)
  const x = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
  const s = g.peca.scale.x
  return { pegada: ponto.addScaledVector(x, -((alvo.com ?? g.arma.ponta) + (alvo.folga ?? 0)) * s), giro: q }
}

/** A cabeça das flexíveis, no mundo. */
function cabecaDa(g: Golpe, cabeca: Pose['cabeca'], t: number): THREE.Vector3 | null {
  if (!cabeca) return null
  if (Array.isArray(cabeca)) return g.peca.localToWorld(v3(cabeca))
  if ('alvo' in cabeca) {
    // o meio da cabeça fica a `folga` do lugar, do lado `de` (sem ele, do lado de quem ataca): encosta, não entra
    const ponto = pontoNaVitima(g, cabeca.alvo)
    if (!cabeca.folga) return ponto
    const lado = v3(cabeca.de ?? [0, 0, -1]).transformDirection(g.peca.matrixWorld)
    return ponto.addScaledVector(lado, cabeca.folga * g.vitima.scale.x)
  }
  const o = cabeca as Orbita
  const eixo = v3(o.eixo).normalize()
  const u = Math.abs(eixo.y) < 0.9 ? new THREE.Vector3().crossVectors(eixo, CIMA).normalize() : new THREE.Vector3().crossVectors(eixo, LADO).normalize()
  const w = new THREE.Vector3().crossVectors(eixo, u)
  // o ângulo pelo tempo do golpe: a mesma volta em poses seguidas continua sem salto
  const seg = t / 1000
  const angulo = o.inicio + 2 * Math.PI * (o.voltasPorS * seg + 0.5 * (o.acelera ?? 0) * seg * seg)
  return g.peca.localToWorld(v3(o.centro).addScaledVector(u, Math.cos(angulo) * o.raio).addScaledVector(w, Math.sin(angulo) * o.raio))
}

/** Os quatro pontos em volta do trecho (o de antes, os dois do trecho e o depois): a pegada anda pela curva. */
function catmull(p0: THREE.Vector3, p1: THREE.Vector3, p2: THREE.Vector3, p3: THREE.Vector3, u: number): THREE.Vector3 {
  const u2 = u * u
  const u3 = u2 * u
  return new THREE.Vector3()
    .addScaledVector(p0, -0.5 * u3 + u2 - 0.5 * u)
    .addScaledVector(p1, 1.5 * u3 - 2.5 * u2 + 1)
    .addScaledVector(p2, -1.5 * u3 + 2 * u2 + 0.5 * u)
    .addScaledVector(p3, 0.5 * u3 - 0.5 * u2)
}

/** Inclina ou torce o tronco (repartido na coluna) em volta de um eixo da peça. */
function girarTronco(peca: THREE.Object3D, eixoNaPeca: THREE.Vector3, angulo: number) {
  if (Math.abs(angulo) < 1e-4) return
  const giro = new THREE.Quaternion().setFromAxisAngle(eixoNaPeca.clone().transformDirection(peca.matrixWorld), angulo / 3)
  for (const nome of ['Spine', 'Spine1', 'Spine2']) {
    const osso = ossoRPG(peca, nome)
    if (osso) girarOssoNoMundo(osso, giro)
  }
}

/** Em que trecho das poses `t` está, e quanto dele já andou (com a curva da pose de chegada). */
function trecho(poses: Pose[], t: number): { i: number; u: number } {
  let i = 0
  while (i < poses.length - 1 && poses[i + 1].t <= t) i++
  if (i >= poses.length - 1) return { i: poses.length - 1, u: 0 }
  const a = poses[i]
  const b = poses[i + 1]
  const de = a.t + (a.segura ?? 0)
  if (t <= de || b.t <= de) return { i, u: t <= de ? 0 : 1 }
  return { i, u: CURVAS[b.curva ?? 'suave'](Math.min(1, (t - de) / (b.t - de))) }
}

const lerp = (a: number | undefined, b: number | undefined, u: number) => THREE.MathUtils.lerp(a ?? 0, b ?? 0, u)

/** O quanto as poses valem em `t`: entram e saem devagar. */
function pesoEm(g: Golpe, t: number): number {
  const entra = g.arma.golpe.entra ?? 160
  const sai = g.arma.golpe.sai ?? 220
  return Math.min(1, t / entra) * Math.min(1, Math.max(0, (g.duracao - t) / sai))
}

/** Onde o pé fica em `t` (no mundo), com a peça onde as poses a põem (o passo à frente e o giro) e a base aberta. */
function ondeFicaOPe(g: Golpe, lado: Lado, t: number): THREE.Vector3 | null {
  const pe = g.pes[lado]
  const pai = g.peca.parent
  if (!pe || !pai) return null
  const { i, u } = trecho(g.poses, t)
  const a = g.poses[i]
  const b = g.poses[Math.min(g.poses.length - 1, i + 1)]
  const peso = pesoEm(g, t)
  const base = lerp(a.base, b.base, u) * peso
  const lugar = g.base.clone().addScaledVector(g.frente, lerp(a.avanca, b.avanca, u) * g.peca.scale.x * peso)
  const giro = new THREE.Quaternion().setFromEuler(new THREE.Euler(g.peca.rotation.x, g.giroBase + lerp(a.vira, b.vira, u), g.peca.rotation.z, g.peca.rotation.order))
  const matriz = new THREE.Matrix4().compose(lugar, giro, g.peca.scale).premultiply(pai.matrixWorld)
  return pe.clone().add(new THREE.Vector3(0, 0, ((lado === 'Left' ? 1 : -1) * base) / 2)).applyMatrix4(matriz)
}

/** O passo (pedido do usuário, 2/1/2027: as pernas bugavam no golpe da Espada Antiga). Antes, os pés iam presos à peça:
 * no passo à frente e na base aberta, escorregavam pelo chão (a Espada Antiga, 18 cm; o escudo, 49). Agora cada pé fica
 * onde pisou até o lugar dele de daqui a um passo ficar longe (`longe`, no tamanho da peça); aí levanta (até `altura`,
 * menos no passo curto) e pisa em `ms` onde vai estar um pouco depois (`mira` passos à frente, pra o avanço do corte ser
 * um passo só), um pé por vez, o mais longe primeiro. Com as poses acabando, o pé volta pro lugar de sempre num passinho
 * (`noFim`), em vez de escorregar quando a pose se desfaz. */
const PASSO = { ms: 170, longe: 0.04, noFim: 0.012, altura: 0.045, mira: 1.5, noAr: 0.008 }

/** Os pés no Parado, no espaço da peça: o primeiro quadro do clipe nas pernas e no quadril, lido e desfeito na hora. Null
 * sem o clipe. */
function pesDoParado(peca: THREE.Object3D): Partial<Record<Lado, THREE.Vector3>> | null {
  const acoes = peca.userData.acoesRPG as Record<string, THREE.AnimationAction> | undefined
  const clipe = acoes?.Parado?.getClip()
  if (!clipe) return null
  const NAS_PERNAS = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']
  const mudados: { osso: THREE.Object3D; posicao: THREE.Vector3; giro: THREE.Quaternion }[] = []
  const guardar = (osso: THREE.Object3D) => {
    if (!mudados.some((m) => m.osso === osso)) mudados.push({ osso, posicao: osso.position.clone(), giro: osso.quaternion.clone() })
  }
  for (const trilha of clipe.tracks) {
    const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(trilha.name)
    const nome = NAS_PERNAS.find((n) => nodeName.endsWith(n))
    const osso = nome ? ossoRPG(peca, nome) : undefined
    if (!osso || (propertyName !== 'quaternion' && propertyName !== 'position')) continue
    guardar(osso)
    // a primeira chave da trilha é o primeiro quadro (antes dela, o clipe fica nela)
    if (propertyName === 'quaternion') osso.quaternion.fromArray(trilha.values, 0)
    else osso.position.fromArray(trilha.values, 0)
  }
  peca.updateWorldMatrix(true, true)
  const pes: Partial<Record<Lado, THREE.Vector3>> = {}
  for (const lado of ['Left', 'Right'] as const) {
    const pe = ossoRPG(peca, `${lado}Foot`)
    if (pe) pes[lado] = peca.worldToLocal(pe.getWorldPosition(new THREE.Vector3()))
  }
  for (const m of mudados) {
    m.osso.position.copy(m.posicao)
    m.osso.quaternion.copy(m.giro)
  }
  peca.updateWorldMatrix(true, true)
  return pes
}

/** Onde cada pé vai agora: o lugar em que pisou ou, no meio do passo, o arco até o próximo. */
function pesDoGolpe(g: Golpe, t: number): Partial<Record<Lado, THREE.Vector3>> {
  const s = g.peca.scale.x
  const alvos: Partial<Record<Lado, THREE.Vector3>> = {}
  for (const lado of ['Left', 'Right'] as const) {
    const p = g.passos[lado]
    if (!p) continue
    if (p.de && p.para) {
      const u = (t - p.inicio) / PASSO.ms
      if (u < 1) {
        const altura = Math.min(PASSO.altura * s, 0.8 * Math.hypot(p.para.x - p.de.x, p.para.z - p.de.z))
        alvos[lado] = p.de.clone().lerp(p.para, suave(u)).addScaledVector(CIMA, Math.sin(Math.PI * u) * altura)
        continue
      }
      p.no.copy(p.para)
      p.de = null
      p.para = null
    }
    alvos[lado] = p.no.clone()
  }
  if ((['Left', 'Right'] as const).some((lado) => g.passos[lado]?.para)) return alvos
  let passo: { lado: Lado; para: THREE.Vector3 } | null = null
  const ultima = g.poses[g.poses.length - 1]
  let maior = (t + PASSO.ms >= ultima.t ? PASSO.noFim : PASSO.longe) * s
  for (const lado of ['Left', 'Right'] as const) {
    const p = g.passos[lado]
    const daqui = p && ondeFicaOPe(g, lado, t + PASSO.ms)
    if (!p || !daqui) continue
    // o pé que ficou no ar (a peça chegou correndo) desce primeiro, mesmo perto do lugar
    const noAr = p.no.y - p.chao
    const longe = Math.hypot(daqui.x - p.no.x, daqui.z - p.no.z) + (noAr > PASSO.noAr * s ? noAr + PASSO.longe * s : 0)
    if (longe > maior) {
      maior = longe
      passo = { lado, para: (ondeFicaOPe(g, lado, t + PASSO.ms * PASSO.mira) ?? daqui).setY(p.chao) }
    }
  }
  if (passo) {
    const p = g.passos[passo.lado]
    if (p) {
      p.de = p.no.clone()
      p.para = passo.para
      p.inicio = t
    }
  }
  return alvos
}

function posar(g: Golpe, t: number) {
  const { peca, arma, poses } = g
  const s = peca.scale.x
  const { i, u } = trecho(poses, t)
  const a = poses[i]
  const b = poses[Math.min(poses.length - 1, i + 1)]
  const antes = poses[Math.max(0, i - 1)]
  const depois = poses[Math.min(poses.length - 1, i + 2)]
  // as mãos entram no golpe e saem dele devagar
  const entra = arma.golpe.entra ?? 160
  const sai = arma.golpe.sai ?? 220
  const fimDasPoses = poses[poses.length - 1].t + (poses[poses.length - 1].segura ?? 0)
  const peso = pesoEm(g, t)
  // a pose parada treme em dois (o "ma")
  const parada = u === 0 && (a.treme ?? 0) > 0 && t >= a.t
  const desenho = Math.floor(t / QUADRO_EM_DOIS)
  const tremor = parada ? new THREE.Vector3(acaso(desenho) - 0.5, acaso(desenho + 7) - 0.5, acaso(desenho + 13) - 0.5).multiplyScalar(2 * (a.treme ?? 0) * s) : null

  // o corpo: o giro inteiro, o passo, o agachar e o tronco
  peca.rotation.y = g.giroBase + lerp(a.vira, b.vira, u)
  peca.position.copy(g.base).addScaledVector(g.frente, lerp(a.avanca, b.avanca, u) * s * peso)
  peca.updateWorldMatrix(true, true)
  const agacha = lerp(a.agacha, b.agacha, u) * peso
  if (g.quadril && (g.passos.Left || g.passos.Right)) {
    // o giro dos pés no mundo, antes de as pernas dobrarem: eles continuam chatos no chão
    const giroDosPes = (['Left', 'Right'] as const).map((lado) => {
      const pe = ossoRPG(peca, `${lado}Foot`)
      return pe ? ([pe, pe.getWorldQuaternion(new THREE.Quaternion())] as const) : null
    })
    if (agacha > 0.001) {
      const pai = g.quadril.osso.parent as THREE.Object3D
      const noMundo = g.quadril.osso.getWorldPosition(new THREE.Vector3()).addScaledVector(CIMA, -AGACHA * agacha * s)
      g.quadril.osso.position.copy(pai.worldToLocal(noMundo))
      g.quadril.osso.updateWorldMatrix(false, true)
    }
    // os pés presos onde pisaram (a base abre o esquerdo à frente e o direito atrás, ou o contrário, com ela negativa, e
    // o passo à frente leva o corpo): cada um dá o passo quando fica longe
    const alvos = pesDoGolpe(g, t)
    for (const lado of ['Left', 'Right'] as const) {
      const alvo = alvos[lado]
      if (alvo) levarPernaAte(peca, lado, alvo, peso)
    }
    for (const par of giroDosPes) {
      if (!par) continue
      const [pe, antes] = par
      girarOssoNoMundo(pe, antes.clone().multiply(pe.getWorldQuaternion(new THREE.Quaternion()).invert()))
    }
  }
  girarTronco(peca, CIMA, lerp(a.torce, b.torce, u) * peso)
  girarTronco(peca, LADO, lerp(a.inclina, b.inclina, u) * peso)
  girarTronco(peca, FRENTE, -lerp(a.tomba, b.tomba, u) * peso)
  peca.updateWorldMatrix(true, true)

  // a arma: a pegada pela curva e o giro entre as duas poses
  const mao = g.maos[arma.lado]
  const repouso = matrizDeRepouso(g, mao, t)
  colocarAbas(g, t)
  // a cabeça das flexíveis em cada pose (sem ela, a ponta da arma, decidida depois)
  const cabecaDe = (p: Pose) => cabecaDa(g, p.cabeca, t)
  const resolver = (p: Pose) => pegadaDa(g, p.mao, p.arma, p.fio, p.giro ?? 0, repouso, cabecaDe(p) ?? g.ultimaCabeca)
  const ra = resolver(a)
  const rb = resolver(b)
  const pegada = catmull(resolver(antes).pegada, ra.pegada, rb.pegada, resolver(depois).pegada, u)
  if (tremor) pegada.add(tremor)
  const giro = ra.giro.clone().slerp(rb.giro, u)
  if (arma.golpe.folga) afastarALamina(g, arma.golpe.folga, t, pegada, giro)
  const alvo = new THREE.Matrix4().compose(pegada, giro, new THREE.Vector3(s, s, s))
  // segurando: a arma segue a mão. Guardada, só depois de a mão chegar nela e até ela voltar pro lugar
  const segurando = !g.guardada || (t >= poses[0].t + (poses[0].segura ?? 0) && t < fimDasPoses)
  const noGolpe = g.guardada ? 1 : Math.min(1, t / entra) * Math.min(1, Math.max(0, (fimDasPoses - t) / sai))
  let matriz = levarAMao(g, mao, alvo, peso, noGolpe, segurando ? null : repouso)
  // a troca das costas pra mão e de volta, sem salto: a arma vai em `troca` ms de onde estava pra onde fica
  const troca = arma.guardada?.saque?.troca ?? 0
  if (g.guardada && troca > 0) {
    const pega = poses[0].t + (poses[0].segura ?? 0)
    const naMao = matriz
    if (segurando && t < pega + troca) matriz = misturar(repouso, naMao, suave((t - pega) / troca))
    else if (!segurando && t >= fimDasPoses && t < fimDasPoses + troca && g.naMaoAntes) matriz = misturar(g.naMaoAntes, naMao, suave((t - fimDasPoses) / troca))
    if (segurando) g.naMaoAntes = naMao.clone()
  }
  const naPonta = pontoDaArma(matriz, arma.ponta)
  const ca = cabecaDe(a)
  const cb = cabecaDe(b)
  const cabeca = ca || cb ? (ca ?? naPonta).lerp(cb ?? naPonta, u) : naPonta

  // a outra mão: na segunda pegada, num ponto, ou com a outra arma do par
  const outra = g.maos[outroLado(arma.lado)]
  if (arma.emPar && g.soltaPar) {
    const repousoPar = outra.osso.matrixWorld.clone().multiply(outra.parada)
    const resolverPar = (p: Pose) => (p.par ? pegadaDa(g, p.par.mao, p.par.arma, p.par.fio, 0, repousoPar) : { pegada: new THREE.Vector3().setFromMatrixPosition(repousoPar), giro: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(repousoPar)) })
    const pa = resolverPar(a)
    const pb = resolverPar(b)
    const pegadaPar = catmull(resolverPar(antes).pegada, pa.pegada, pb.pegada, resolverPar(depois).pegada, u)
    if (tremor) pegadaPar.add(tremor)
    const alvoPar = new THREE.Matrix4().compose(pegadaPar, pa.giro.clone().slerp(pb.giro, u), new THREE.Vector3(s, s, s))
    colocar(g, g.soltaPar, levarAMao(g, outra, alvoPar, peso, noGolpe, null), a, b, u, t, null)
  } else {
    const naOutra = (p: Pose) => (p.outra === 'cabo' && arma.segundaPegada !== undefined ? 'cabo' : Array.isArray(p.outra) ? p.outra : null)
    const oa = naOutra(a)
    const ob = naOutra(b)
    const pesoDaOutra = (oa ? 1 - u : 0) + (ob ? u : 0)
    if (pesoDaOutra > 0.01) {
      const ponto = (o: V3 | 'cabo' | null) => (o === 'cabo' ? new THREE.Vector3(arma.segundaPegada ?? 0, 0, 0).applyMatrix4(matriz) : o ? peca.localToWorld(v3(o)) : null)
      const pa = ponto(oa)
      const pb = ponto(ob)
      const destino = pa && pb ? pa.lerp(pb, u) : (pa ?? pb) as THREE.Vector3
      if (oa === 'cabo' || ob === 'cabo') {
        // segurando o cabo: a mão vira como a da pegada, com o punho na segunda pegada
        const segunda = matriz.clone().multiply(new THREE.Matrix4().makeTranslation(arma.segundaPegada ?? 0, 0, 0))
        segunda.setPosition(destino)
        levarAMao(g, outra, segunda, peso * pesoDaOutra, 1, null)
      } else {
        // o cotovelo: o da pose (por cima do ombro, ele sobe) ou o de sempre, pra fora e pra baixo
        const padrao = dobraPadrao(outra.lado)
        const dobra = a.dobraOutra || b.dobraOutra ? (a.dobraOutra ? v3(a.dobraOutra) : padrao).lerp(b.dobraOutra ? v3(b.dobraOutra) : padrao, u) : undefined
        levarBracoAte(peca, outra.lado, destino, peso * pesoDaOutra, dobra)
        pedirMao(peca, outra.lado, (u < 0.5 ? a.pegaOutra : b.pegaOutra) ? 'segura' : 'aberta')
      }
    }
  }

  // a arma no mundo, pra a capa esbarrar nela (a que fica debaixo da capa sai de baixo do pano empurrando-o); as outras,
  // do cabo até o que acerta, empurram o pano quando passam pelas costas (antes, atravessavam a capa)
  if (g.guardada) g.peca.userData.matrizDaArmaNova = matriz
  else g.peca.userData.armaNaCapa = { matriz, ponta: arma.ponta, raio: 0.022 }
  // o desenho da arma (a corda, a corrente) depois das duas mãos: a corda do arco vai até a outra
  colocar(g, g.solta, matriz, a, b, u, t, cabeca)
  g.ultimaCabeca = cabeca
  eventos(g, t, matriz)
  g.ultimoT = t
  g.ultimaMatriz = matriz
}

/** Leva a mão pra segurar a arma em `alvo` (a arma no mundo): o pulso por IK e o giro da mão. Devolve onde a arma fica
 * de verdade (presa na mão; `fixa`, onde ela está guardada, quando a mão ainda não a pegou). `noGolpe` mistura a
 * pegada da arma parada (0) com a do golpe (1). */
function levarAMao(g: Golpe, mao: Mao, alvo: THREE.Matrix4, peso: number, noGolpe: number, fixa: THREE.Matrix4 | null): THREE.Matrix4 {
  const { peca } = g
  const pegadaNoOsso = new THREE.Matrix4()
  {
    const p1 = new THREE.Vector3()
    const q1 = new THREE.Quaternion()
    const e1 = new THREE.Vector3()
    const p2 = new THREE.Vector3()
    const q2 = new THREE.Quaternion()
    mao.parada.decompose(p1, q1, e1)
    mao.noGolpe.decompose(p2, q2, new THREE.Vector3())
    pegadaNoOsso.compose(p1.lerp(p2, noGolpe), q1.slerp(q2, noGolpe), e1)
  }
  // o osso da mão, pra a arma ficar em `alvo` (ou onde está guardada, até a mão chegar nela)
  const destino = (fixa ?? alvo).clone().multiply(pegadaNoOsso.clone().invert())
  const pulso = new THREE.Vector3()
  const giroDoOsso = new THREE.Quaternion()
  destino.decompose(pulso, giroDoOsso, new THREE.Vector3())
  levarBracoAte(peca, mao.lado, pulso, peso, dobraComMenosTorcao(g, mao, pulso, giroDoOsso))
  repartirATorcao(g, mao, giroDoOsso, peso)
  const agora = mao.osso.getWorldQuaternion(new THREE.Quaternion())
  girarOssoNoMundo(mao.osso, new THREE.Quaternion().slerp(giroDoOsso.multiply(agora.invert()), peso))
  if (peso > 0.3) pedirMao(peca, mao.lado, 'segura')
  mao.osso.updateWorldMatrix(true, false)
  return fixa ? fixa.clone() : mao.osso.matrixWorld.clone().multiply(pegadaNoOsso)
}

/** O quanto da torção que sobra o antebraço leva (gira em volta do próprio comprimento), e o pulso, o resto. */
const TORCAO_NO_ANTEBRACO = 0.5

/** A torção que o cotovelo não resolve (a mão girada em volta do antebraço), repartida entre o antebraço e o pulso, como
 * o braço de verdade, que vira ao longo do antebraço: toda no pulso, a pele dele torcia como papel de bala (o montante
 * da torre saindo das costas ainda pedia uns 115° depois do melhor cotovelo). O antebraço gira em volta da reta do
 * cotovelo ao pulso, então o pulso não sai do lugar. */
function repartirATorcao(g: Golpe, mao: Mao, giroDaMao: THREE.Quaternion, peso: number) {
  const antebraco = ossoRPG(g.peca, `${mao.lado}ForeArm`)
  if (!antebraco) return
  const eixo = mao.osso.getWorldPosition(new THREE.Vector3()).sub(antebraco.getWorldPosition(new THREE.Vector3()))
  if (eixo.lengthSq() < 1e-10) return
  eixo.normalize()
  const falta = giroDaMao.clone().multiply(mao.osso.getWorldQuaternion(new THREE.Quaternion()).invert())
  const p = new THREE.Vector3(falta.x, falta.y, falta.z).projectOnVector(eixo)
  const torcao = new THREE.Quaternion(p.x, p.y, p.z, falta.w)
  if (torcao.lengthSq() < 1e-12) return
  torcao.normalize()
  girarOssoNoMundo(antebraco, new THREE.Quaternion().slerp(torcao, TORCAO_NO_ANTEBRACO * peso))
  antebraco.updateWorldMatrix(false, true)
}

/** O cotovelo de sempre: pra fora, pra baixo e um pouco pra trás. */
const dobraPadrao = (lado: Lado) => new THREE.Vector3(lado === 'Right' ? -1 : 1, -0.8, -0.4)

/** A torção de um giro em volta de um eixo (o que ele roda o osso em volta do próprio comprimento) e o resto (o quanto
 * ele dobra), em radianos. */
function torcaoEDobra(giro: THREE.Quaternion, eixo: THREE.Vector3): { torcao: number; dobra: number } {
  const p = new THREE.Vector3(giro.x, giro.y, giro.z).projectOnVector(eixo)
  const torcao = new THREE.Quaternion(p.x, p.y, p.z, giro.w)
  if (torcao.lengthSq() < 1e-12) return { torcao: Math.PI, dobra: Math.PI }
  torcao.normalize()
  const resto = giro.clone().multiply(torcao.clone().invert())
  return { torcao: 2 * Math.acos(Math.min(1, Math.abs(torcao.w))), dobra: 2 * Math.acos(Math.min(1, Math.abs(resto.w))) }
}

/** Pra onde o cotovelo dobra pra mão chegar girada como a arma pede (`giroDaMao`, no mundo) sem torcer o pulso. Com o
 * cotovelo sempre pra fora e pra baixo, a mão que vai por cima do ombro até a arma nas costas (o montante, a âncora da
 * torre) tinha de girar até 180° em volta do antebraço, e a pele do pulso torcia como papel de bala (visto pelo usuário,
 * 2/1/2027). Aqui o cotovelo experimenta doze lados em volta da reta do ombro ao pulso e fica no que deixa a mão com
 * menos torção, sem dobrar demais o pulso e sem entrar no corpo; ele anda aos poucos pro lado escolhido, sem saltar. */
function dobraComMenosTorcao(g: Golpe, mao: Mao, pulso: THREE.Vector3, giroDaMao: THREE.Quaternion): THREE.Vector3 | undefined {
  const { peca } = g
  const ombro = ossoRPG(peca, `${mao.lado}Arm`)
  const cotovelo = ossoRPG(peca, `${mao.lado}ForeArm`)
  if (!ombro || !cotovelo) return undefined
  const guardados = salvarOssos(peca, [`${mao.lado}Arm`, `${mao.lado}ForeArm`, `${mao.lado}Hand`])
  const naPeca = (v: THREE.Vector3) => peca.worldToLocal(v.clone())
  const eixo = naPeca(pulso).sub(naPeca(ombro.getWorldPosition(new THREE.Vector3())))
  if (eixo.lengthSq() < 1e-8) return undefined
  eixo.normalize()
  const noPlano = (v: THREE.Vector3) => v.clone().addScaledVector(eixo, -v.dot(eixo)).normalize()
  // o lado natural pra onde a mão está (mais pra cima com ela acima do ombro) é o preferido
  const padrao = noPlano(dobraDoCotovelo(peca, mao.lado, pulso))
  const anterior = g.dobras[mao.lado] ? noPlano(g.dobras[mao.lado] as THREE.Vector3) : null
  let melhor = padrao
  let menor = Infinity
  for (let k = 0; k < 12; k++) {
    const dobra = padrao.clone().applyAxisAngle(eixo, (k / 12) * Math.PI * 2)
    levarBracoAte(peca, mao.lado, pulso, 1, dobra)
    const antebraco = mao.osso.getWorldPosition(new THREE.Vector3()).sub(cotovelo.getWorldPosition(new THREE.Vector3())).normalize()
    const falta = giroDaMao.clone().multiply(mao.osso.getWorldQuaternion(new THREE.Quaternion()).invert())
    const { torcao, dobra: dobraDoPulso } = torcaoEDobra(falta, antebraco)
    // o cotovelo dentro do tronco não serve
    const c = naPeca(cotovelo.getWorldPosition(new THREE.Vector3()))
    const dentro = c.y > 0.33 && c.y < 0.64 ? Math.max(0, 0.11 - Math.hypot(c.x, c.z)) : 0
    const custo = torcao + 0.7 * Math.max(0, dobraDoPulso - 1.1) + 25 * dentro + 0.35 * (anterior ? dobra.angleTo(anterior) : 0.3 * dobra.angleTo(padrao))
    if (custo < menor) {
      menor = custo
      melhor = dobra
    }
    restaurarOssos(guardados)
    ombro.updateWorldMatrix(false, true)
  }
  // anda aos poucos pro escolhido
  let final = melhor
  if (anterior) {
    const angulo = anterior.angleTo(melhor)
    if (angulo > 0.18) {
      const eixoDoGiro = new THREE.Vector3().crossVectors(anterior, melhor)
      final = eixoDoGiro.lengthSq() > 1e-10 ? anterior.clone().applyAxisAngle(eixoDoGiro.normalize(), 0.18) : melhor
    }
  }
  g.dobras[mao.lado] = final
  return final
}

/** A arma solta no lugar (e o desenho dela: a corda, o leque, a corrente até a cabeça). */
function colocar(g: Golpe, solta: ArmaSolta, matriz: THREE.Matrix4, a: Pose, b: Pose, u: number, t: number, cabeca: THREE.Vector3 | null) {
  // o grupo fica no mundo (o que o desenho põe, a corrente, a corda, vai em coordenadas do mundo) e a parte rígida, dentro
  // dele, na matriz da arma; sem desenho, o grupo é a parte rígida
  const paraACena = g.cena.matrixWorld.clone().invert()
  if (solta.rigida !== solta.grupo) {
    solta.grupo.matrix.copy(paraACena)
    solta.grupo.matrixWorldNeedsUpdate = true
    solta.rigida.matrix.copy(matriz)
  } else solta.rigida.matrix.copy(paraACena.multiply(matriz))
  solta.rigida.matrixWorldNeedsUpdate = true
  if (!solta.desenhar) return
  const rumoDaCabeca = cabeca && g.ultimaCabeca && t > g.ultimoT ? cabeca.clone().sub(g.ultimaCabeca).divideScalar(t - g.ultimoT) : null
  // o meio do punho da outra mão
  const maoOutra = g.maos[outroLado(g.arma.lado)]
  const outra = new THREE.Vector3().setFromMatrixPosition(maoOutra.osso.matrixWorld.clone().multiply(maoOutra.noGolpe))
  const aljava = g.aljava ? g.aljava.osso.matrixWorld.clone().multiply(g.aljava.matriz) : null
  const estado: EstadoDoDesenho = { matriz, abre: lerp(a.abre, b.abre, u), outra, cabeca, rumoDaCabeca, presa: g.presa !== null, par: solta === g.soltaPar, escala: g.peca.scale.x, t, disparados: g.disparados, flecha: lerp(a.flecha, b.flecha, u), aljava }
  solta.desenhar(estado)
}

// --- os eventos -------------------------------------------------------------------------------------------------

function eventos(g: Golpe, t: number, matriz: THREE.Matrix4) {
  const { peca, arma, avisos } = g
  const s = peca.scale.x
  const rumoNoMundo = (v: V3 | undefined) => (v ? v3(v).transformDirection(peca.matrixWorld) : FRENTE.clone().transformDirection(peca.matrixWorld)).setY(0).normalize()
  for (const e of g.eventos) {
    if (e.t <= g.ultimoT || e.t > t) continue
    switch (e.tipo) {
      case 'som':
        avisos.aoSom(e.nome, e.tom)
        break
      case 'brilho':
        avisos.aoBrilho(e.naCabeca && g.ultimaCabeca ? g.ultimaCabeca.clone() : pontoDaArma(matriz, e.com ?? arma.ponta))
        break
      case 'impulso':
        avisos.aoImpulso(pontoDaArma(matriz, arma.ponta))
        break
      case 'rastro':
        g.rastros.push({ ate: e.ate, com: e.com ?? arma.ponta, naCabeca: Boolean(e.naCabeca), ultimo: null })
        break
      case 'vento': {
        const eixo = (e.eixo === 'y' ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)).transformDirection(matriz).normalize()
        const centro = e.naCabeca && g.ultimaCabeca ? g.ultimaCabeca.clone() : new THREE.Vector3().setFromMatrixPosition(matriz)
        redemoinhoDeAr(g.cena, centro, 0.6 * arma.ponta * s, 0, 1, e.forca, g.cor, 320, eixo)
        break
      }
      case 'chao': {
        const ponto = g.ultimaCabeca ?? pontoDaArma(matriz, arma.ponta)
        avisos.aoChao(ponto.clone().setY(0), e.forca)
        break
      }
      case 'acerto':
      case 'final': {
        const ponto = pontoNaVitima(g, e.onde)
        const acerto: AcertoDoArsenal = {
          numero: g.numeroDoAcerto++,
          ponto,
          rumo: rumoNoMundo(e.empurra),
          forca: e.forca,
          efeito: e.efeito,
          altura: e.tipo === 'final' && e.altura !== undefined ? e.altura : ALTURAS[e.onde] / 0.8,
        }
        if (e.tipo === 'final') {
          acerto.reacao = e.reacao
          if (e.cavaloFoge && ehCavalo(g.vitima)) acerto.cavaloFoge = true
          if (e.plano) acerto.plano = { normal: v3(e.plano).transformDirection(peca.matrixWorld).normalize(), ponto }
          // a que estava presa na arma é solta pro arremesso
          if (g.presa) {
            g.presa = null
            delete g.vitima.userData.poseDeHabilidade
          }
          avisos.aoFinal(acerto)
        } else avisos.aoAcerto(acerto)
        break
      }
      case 'prende': {
        const naArma = pontoDaArma(matriz, e.com ?? arma.ponta)
        const lugar = pontoNaVitima(g, e.onde)
        g.presa = { ate: e.ate, com: e.com ?? arma.ponta, naCabeca: Boolean(e.naCabeca), deslocamento: g.vitima.position.clone().sub(lugar) }
        g.vitima.userData.poseDeHabilidade = true
        // a vítima vem até a arma de uma vez (o puxão)
        g.vitima.position.copy(e.naCabeca && g.ultimaCabeca ? g.ultimaCabeca : naArma).add(g.presa.deslocamento)
        break
      }
      case 'mira':
        g.miras.push(criarMira(g, e.onde, e.de ? v3(e.de) : new THREE.Vector3(arma.ponta, 0, 0), t, e.ate))
        break
      case 'projetil': {
        const objeto = arma.projetil?.(e.qual, materiaisDaPeca(peca.userData.cor === 'b' ? 'b' : 'w') as unknown as Record<Papel, THREE.Material>)
        if (!objeto) break
        const de = e.de === 'cabeca' ? (g.ultimaCabeca?.clone() ?? pontoDaArma(matriz, arma.ponta)) : pontoDaArma(matriz, e.de)
        objeto.scale.setScalar(s)
        objeto.position.copy(de)
        g.cena.add(objeto)
        g.disparados.add(e.qual)
        g.projeteis.push({ qual: e.qual, objeto, de, onde: e.onde, inicio: t, ms: e.ms, arco: e.arco ?? 0, gira: e.gira ?? 0, crava: Boolean(e.crava), volta: Boolean(e.volta), chegou: false, supersonico: Boolean(e.supersonico), ultimoAnel: null })
        if (e.supersonico) {
          // rompe o som já na saída: o cone de vapor, o anel grande e o estrondo
          const rumo = pontoNaVitima(g, e.onde).sub(de).normalize()
          coneDeVapor(g.cena, de.clone().addScaledVector(rumo, 0.05 * s), rumo, g.cor, 0.3 * s)
          anelDeChoque(g.cena, de.clone().addScaledVector(rumo, 0.03 * s), rumo, g.cor, 0.13 * s, 300)
          avisos.aoSom('arsenal:estrondo')
          avisos.aoImpulso(de.clone())
        }
        break
      }
    }
  }
  // a mira segue a arma e a vítima
  for (const m of g.miras) atualizarMira(g, m, t, matriz)
  g.miras = g.miras.filter((m) => {
    if (t <= m.ate) return true
    tirarMira(m)
    return false
  })
  // a vítima presa segue a arma
  if (g.presa) {
    if (t >= g.presa.ate) {
      g.presa = null
      delete g.vitima.userData.poseDeHabilidade
    } else g.vitima.position.copy(g.presa.naCabeca && g.ultimaCabeca ? g.ultimaCabeca : pontoDaArma(matriz, g.presa.com)).add(g.presa.deslocamento)
  }
  // o rastro de luz na ponta
  for (const r of g.rastros) {
    if (t > r.ate) continue
    const ponto = r.naCabeca && g.ultimaCabeca ? g.ultimaCabeca.clone() : pontoDaArma(matriz, r.com)
    if (!r.ultimo || r.ultimo.distanceTo(ponto) > 0.022 * s) {
      if (r.ultimo) rastroDeBrilho(g.cena, ponto, g.cor, 0.05 * s, 200)
      r.ultimo = ponto
    }
  }
  g.rastros = g.rastros.filter((r) => t <= r.ate)
  // os projéteis no ar
  for (const p of g.projeteis) voar(g, p, t, matriz)
}

function voar(g: Golpe, p: Projetil, t: number, matriz: THREE.Matrix4) {
  if (p.chegou && !p.volta) return
  const s = g.peca.scale.x
  const alvo = pontoNaVitima(g, p.onde)
  const tau = t - p.inicio
  if (tau < p.ms) {
    const u = tau / p.ms
    const ponto = p.de.clone().lerp(alvo, u).addScaledVector(CIMA, 4 * p.arco * s * u * (1 - u))
    const seguinte = p.de.clone().lerp(alvo, Math.min(1, u + 0.02)).addScaledVector(CIMA, 4 * p.arco * s * Math.min(1, u + 0.02) * (1 - Math.min(1, u + 0.02)))
    p.objeto.position.copy(ponto)
    const rumo = seguinte.sub(ponto)
    if (rumo.lengthSq() > 1e-10) p.objeto.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), rumo.normalize())
    if (p.gira) p.objeto.rotateX(u * p.gira * Math.PI * 2)
    if (p.supersonico && rumo.lengthSq() > 1e-10) {
      // um anel de choque a cada trecho, um pouco atrás da ponta, e o ar rasgado em volta
      if (!p.ultimoAnel || p.ultimoAnel.distanceTo(ponto) > 0.16 * s) {
        anelDeChoque(g.cena, ponto.clone().addScaledVector(rumo, -0.12 * s), rumo, g.cor, 0.055 * s, 220)
        p.ultimoAnel = ponto.clone()
      }
      arRasgado(g.cena, ponto, rumo, 0.035 * s, 0.22 * s, 2)
    }
    return
  }
  if (!p.chegou) {
    p.chegou = true
    p.objeto.position.copy(alvo)
    // cravado, vai junto com a vítima (no nocaute, no corte)
    if (p.crava) g.vitima.attach(p.objeto)
    else if (!p.volta) p.objeto.removeFromParent()
    return
  }
  // a que volta pra mão
  const u = Math.min(1, (tau - p.ms) / p.ms)
  const mao = pontoDaArma(matriz, 0)
  p.objeto.position.copy(alvo.lerp(mao, suave(u)))
  if (p.gira) p.objeto.rotateX(0.35)
  if (u >= 1) {
    p.objeto.removeFromParent()
    p.volta = false
    // de volta na mão: o desenho a mostra de novo
    g.disparados.delete(p.qual)
  }
}

// --- a mira -------------------------------------------------------------------------------------------------------

const geometriaDoFio = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, 0.5, 0)
const geometriaDoReticulo = (() => {
  // o anel com quatro dentes pra dentro, de frente pra +Z
  const anel = new THREE.RingGeometry(0.82, 1, 32)
  const dentes = [0, 1, 2, 3].map((k) => new THREE.PlaneGeometry(0.08, 0.42).translate(0, 0.66, 0).rotateZ((k * Math.PI) / 2))
  const geo = mergeGeometries([anel, ...dentes].map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => (g.deleteAttribute('uv'), g)))
  return geo as THREE.BufferGeometry
})()

/** A mira (pedido do usuário, 2/1/2027: encaixar a flecha e puxar "se torne um momento de concentração e precisão"): o
 * fio de luz da arma até a vítima, que acende devagar, e o retículo que fecha girando no lugar do acerto. */
function criarMira(g: Golpe, onde: OndeNaVitima, de: THREE.Vector3, desde: number, ate: number): Mira {
  const cor = g.cor.clone().lerp(new THREE.Color(0xffffff), 0.35)
  const materialDoFio = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  const materialDoReticulo = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  const grupo = new THREE.Group()
  const fio = new THREE.Mesh(geometriaDoFio, materialDoFio)
  const reticulo = new THREE.Mesh(geometriaDoReticulo, materialDoReticulo)
  grupo.add(fio, reticulo)
  g.cena.add(grupo)
  return { ate, desde, onde, de, grupo, fio, reticulo, materiais: [materialDoFio, materialDoReticulo] }
}

function atualizarMira(g: Golpe, m: Mira, t: number, matriz: THREE.Matrix4) {
  const paraACena = g.cena.matrixWorld.clone().invert()
  const s = g.peca.scale.x
  const de = m.de.clone().applyMatrix4(matriz).applyMatrix4(paraACena)
  const alvo = pontoNaVitima(g, m.onde).applyMatrix4(paraACena)
  const u = THREE.MathUtils.clamp((t - m.desde) / Math.max(1, m.ate - m.desde), 0, 1)
  const acende = Math.min(1, u * 3)
  // o fio: fino, da arma ao alvo, pulsando devagar
  const rumo = alvo.clone().sub(de)
  m.fio.position.copy(de)
  m.fio.quaternion.setFromUnitVectors(CIMA, rumo.clone().normalize())
  m.fio.scale.set(0.0022 * s, rumo.length(), 0.0022 * s)
  ;(m.materiais[0] as THREE.MeshBasicMaterial).opacity = 0.45 * acende * (0.75 + 0.25 * Math.sin(t / 60))
  // o retículo: de frente pra quem atira, fechando e girando até o tamanho do acerto
  m.reticulo.position.copy(alvo).addScaledVector(rumo.clone().normalize(), -0.02 * s)
  m.reticulo.lookAt(de.clone().applyMatrix4(g.cena.matrixWorld))
  m.reticulo.rotateZ(Math.PI * 0.75 * (1 - u))
  m.reticulo.scale.setScalar(s * (0.035 + 0.11 * (1 - u) ** 2))
  ;(m.materiais[1] as THREE.MeshBasicMaterial).opacity = 0.85 * acende
}

function tirarMira(m: Mira) {
  m.grupo.removeFromParent()
  for (const material of m.materiais) material.dispose()
}
