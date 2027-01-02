import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { criarLivro, livroSozinho, type Livro } from './livroFlutuante'
import { linhaDaBainhaDaKatana, type LinhaDaBainha } from './bainha'
import { dedosNoModelo, nomeDaFalange, prepararDedos } from './dedos'
import { ARMAS_DA_TORRE, matrizDoMarteloNasCostas, matrizNasCostasDaTorre, pedacosDaArmaDaTorre, raioDoCaboDaTorre, raioDoCaboDoMartelo } from './armasDaTorre'
import { fundoDoTalabarte, geometriaDaPresilha, geometriaDoTalabarte, type Capa as PerfilDaCapa, type Talabarte } from './suporteNasCostas'
import { capaSozinha, ehACapaDoModelo, malhasDaCapa, modeloDaCapa, perfilDaCapa, prenderNaTira, prepararCapa } from './capa'
import { CABO as CABO_DA_CEIFADORA, ceifadoraSozinha, elosEmEspiral, geometriaDoElo, pecasDaCeifadora, pecasDoAro } from './ceifadora'
import { BASTAO as BASTAO_DO_NUNCHAKU, LADO_A_LADO, nunchakuSozinho, pecasDoNunchakuDobrado } from './nunchaku'
import { CABO as CABO_DA_TONFA, parDeTonfas, pecasDaTonfa, RAIO as RAIO_DA_TONFA } from './tonfa'
import { foiceSozinha, pecasDaFoice } from './foiceDosCaminhos'
import { botasDoMedico, calcaDoMedico, capuzDoMedico, coleteDoMedico, ombrosDoMedico } from './armaduraDoMedico'
import { doDoSamurai, hakamaDoSamurai, kabutoDoSamurai, koteDoSamurai, sodeDoSamurai, suneateDoSamurai } from './armaduraDoSamurai'
import { botasViking, bracadeirasViking, calcaViking, cotaViking, elmoViking, peleViking } from './armaduraViking'
import { braceletesDoFarao, colarDoFarao, nemesDoFarao, saiaDoFarao, sandaliasDoFarao, tunicaDoFarao } from './armaduraDoFarao'
import { botasSteampunk, bracadeirasSteampunk, calcaSteampunk, couracaSteampunk, elmoSteampunk, ombreirasSteampunk } from './armaduraSteampunk'
import { botasDoPirata, calcaoDoPirata, casacaDoPirata, dragonasDoPirata, punhosDoPirata, tricornioDoPirata } from './armaduraDoPirata'
import { botasDoAssassino, bracadeirasDoAssassino, calcaDoAssassino, capuzDoAssassino, gibaoDoAssassino, ombreirasDoAssassino } from './armaduraDoAssassino'
import { botasTemplarias, calcaTemplaria, cotaTemplaria, elmoTemplario, manoplasTemplarias, ombreirasTemplarias } from './armaduraTemplaria'
import { botasDoPaladino, calcaDoPaladino, couracaDoPaladino, elmoDoPaladino, manoplasDoPaladino, ombreirasDoPaladino } from './armaduraDoPaladino'
import { botasDoGatuno, calcaDoGatuno, coleteDoGatuno, luvasDoGatuno, ombreirasDoGatuno, toucaDoGatuno } from './armaduraDoGatuno'
import { botasDaValquiria, bracaisDaValquiria, calcaDaValquiria, couracaDaValquiria, elmoDaValquiria, ombreirasDaValquiria } from './armaduraDaValquiria'
import { daPeca, juntarGeometrias } from './juntarMalhas'
import { armaNova } from './arsenal'
import { AFASTA_DA_CAPA, aljavaNoLugar, matrizNaMao, type ArmaNova, type ArmaNovaVestida } from './arsenal/tipos'
import { comDetalhe, detalheDasFormas, quantosPedacos } from './detalhe'
import { botasDoJester, calcaDoJester, capuzDoJester, couracaDoJester, luvasDoJester, ombreirasDoJester } from './armaduraDoJester'
import { botasDoCenturiao, bracadeirasDoCenturiao, calcaDoCenturiao, couracaDoCenturiao, elmoDoCenturiao, ombreirasDoCenturiao } from './armaduraDoCenturiao'
import { botasDoTirano, calcaDoTirano, capaceteDoTirano, manoplasDoTirano, ombreirasDoTirano, peitoralDoTirano, raioDoTronco, type PedacoDaArmadura } from './armaduraDoTirano'

// Armaduras e armas da personalização. Todas as peças têm o mesmo corpo e o mesmo esqueleto do Mixamo, em
// pose de braços abertos: as medidas abaixo são as desse corpo, no espaço do modelo (frente em +Z, braço
// esquerdo em +X). Cada parte nova vira malha com esqueleto, presa ao osso da parte do corpo que cobre: assim
// acompanha os clipes (andar, golpes, mortais) sem conta nenhuma por quadro. As partes de mesmo material
// viram uma malha só, pra 16 peças vestidas não pesarem no celular.

export interface MateriaisDaPeca {
  armadura: THREE.Material
  detalhe: THREE.Material
  brilho: THREE.Material
  coroa: THREE.Material
  lamina: THREE.Material
  /** A palha do chapéu de palha, na cor da peça. */
  palha: THREE.Material
  /** Vidro preto: as lentes da máscara da serpente, o rosto do capacete da lua. */
  vidro: THREE.Material
}
type Papel = keyof MateriaisDaPeca

/** Um osso só, ou dois misturados pela altura do vértice (o tronco dobra entre o quadril e o peito). */
type Osso = string | { baixo: string; alto: string; y0: number; y1: number }

/** `naMao`/`naBainha`: a espada do peão, que aparece e some conforme ele saca e guarda; `naMao` também é a arma de mão do
 * bispo, da rainha e do rei, que vai pras costas na luta de mãos (armaNasCostas.ts). `nasCostas`: a arma da torre, que
 * some enquanto ela a tem na mão, no golpe (combate/marreta.ts). `suporte`: a tira que segura nas costas a arma de mão do
 * bispo, da rainha e do rei, escondida até a arma ir pra lá (suporteNasCostas.ts). */
type Camada = 'fixa' | 'naMao' | 'naBainha' | 'nasCostas' | 'nasCostas2' | 'suporte' | 'arsenal'

/** A tira das costas do bispo, da rainha e do rei (escondida) e por onde ela passa, pra a presilha da arma achar onde
 * se apoiar. */
export interface SuporteNasCostas {
  malhas: THREE.SkinnedMesh[]
  talabarte: Talabarte
}

/** A arma da torre vestida nas costas: as malhas (que somem quando ela saca) e o lugar dela no espaço do modelo, pra a
 * arma da mão sair de onde ela está. */
export interface ArmaDaTorreNasCostas {
  malhas: THREE.SkinnedMesh[]
  noModelo: THREE.Matrix4
}

/** O quanto a arma das costas se afasta a mais com cada coisa da cabeça: por fora da aba do chapéu de palha, que o cabo
 * atravessaria. As presilhas do suporte crescem junto. */
const ARMA_LONGE_DAS_COSTAS: Record<string, number> = { palha: 0.035 }

/** A tira da arma da torre: segue a reta do cabo nas costas, por cima da capa, se houver. */
function talabarteDoCabo(noModelo: THREE.Matrix4, couraca: boolean, capa?: PerfilDaCapa): Talabarte {
  const base = new THREE.Vector3().setFromMatrixPosition(noModelo)
  const eixo = new THREE.Vector3().setFromMatrixColumn(noModelo, 1).normalize()
  return { ombro: eixo.x > 0 ? 1 : -1, yCostas: base.y - (base.x * eixo.y) / eixo.x, subidaCostas: Math.abs(eixo.y / eixo.x), couraca, capa }
}

/** O suporte da arma da torre (pedido do usuário, 8/12): a tira por baixo do cabo, nas costas, subindo pro ombro
 * esquerdo e descendo pela frente até o quadril direito, e duas presilhas abraçando o cabo, acima da pegada. */
function suporteDaArmaDaTorre(noModelo: THREE.Matrix4, couraca: boolean, capa?: PerfilDaCapa, presilhas = [0.245, 0.345], raioDoCabo = raioDoCaboDaTorre): Parte[] {
  const base = new THREE.Vector3().setFromMatrixPosition(noModelo)
  const eixo = new THREE.Vector3().setFromMatrixColumn(noModelo, 1).normalize()
  const talabarte = talabarteDoCabo(noModelo, couraca, capa)
  const { tira, fivela } = geometriaDoTalabarte(talabarte)
  const partes: Parte[] = [noLugar(tira, 'detalhe', TRONCO), noLugar(fivela, 'coroa', TRONCO)]
  for (const t of presilhas) {
    const centro = base.clone().addScaledVector(eixo, t)
    for (const geo of geometriaDaPresilha(centro, eixo, raioDoCabo(t), fundoDoTalabarte(talabarte, centro.y))) partes.push(noLugar(geo, 'coroa', 'Spine2'))
  }
  return partes
}

/** A tira das costas da arma de mão do bispo, da rainha e do rei. A arma vai pras costas atravessada, com o enfeite pro
 * lado do ombro da mão vazia (armaNasCostas.ts): a tira passa pelo ombro da mão da arma e cruza com ela em X no meio das
 * costas, por cima da capa. É de couro (a palha): a túnica dessas peças já é o detalhe, e a tira sumiria nela. */
function talabarteDaArmaDeMao(lado: 1 | -1, couraca: boolean, capa?: PerfilDaCapa): Talabarte {
  return { ombro: lado, yCostas: 0.47, subidaCostas: 2, capa, couraca }
}

/** A arma da torre nas costas, presa ao peito, `longe` a mais das costas. Os Martelos do Juízo são dois, em V (o da mão
 * direita na camada `nasCostas` e o da esquerda na `nasCostas2`, pra cada um sumir sozinho quando sai na mão). */
function armaDaTorreNasCostas(arma: string, longe = 0): { partes: Parte[]; noModelo: THREE.Matrix4; noModeloEsquerdo?: THREE.Matrix4 } {
  const nasCostas = (noModelo: THREE.Matrix4, camada: Camada) =>
    pedacosDaArmaDaTorre(arma).map(({ geo, papel, matriz }): Parte => ({ geo, papel, osso: 'Spine2', pos: [0, 0, 0], matriz: noModelo.clone().multiply(matriz), camada }))
  if (arma === 'martelos') {
    const noModelo = matrizDoMarteloNasCostas('Right', longe)
    const noModeloEsquerdo = matrizDoMarteloNasCostas('Left', longe)
    return { partes: [...nasCostas(noModelo, 'nasCostas'), ...nasCostas(noModeloEsquerdo, 'nasCostas2')], noModelo, noModeloEsquerdo }
  }
  const noModelo = matrizNasCostasDaTorre(longe)
  return { partes: nasCostas(noModelo, 'nasCostas'), noModelo }
}

/** O suporte dos martelos: uma tira pra cada um, pela reta do cabo (as duas cruzam no peito e nas costas, como
 * suspensórios), com as presilhas no aço, entre a corda e a cabeça. */
function suporteDosMartelos(noModelo: THREE.Matrix4, noModeloEsquerdo: THREE.Matrix4, couraca: boolean, capa?: PerfilDaCapa): Parte[] {
  return [noModelo, noModeloEsquerdo].flatMap((matriz) => suporteDaArmaDaTorre(matriz, couraca, capa, [0.23, 0.29], raioDoCaboDoMartelo))
}

interface Parte {
  geo: THREE.BufferGeometry
  papel: Papel
  osso: Osso
  pos: [number, number, number]
  rot?: [number, number, number]
  esc?: [number, number, number]
  camada?: Camada
  /** Matriz pronta, quando a parte segue uma linha qualquer (a bainha). Substitui pos/rot/esc. */
  matriz?: THREE.Matrix4
  /** A parte da personalização de onde ela vem (cabeca, arma, sela…): vestida com `porParte`, cada uma vira malha
   * própria, que pode aparecer sozinha. */
  parte?: string
  /** Nas partes em par feitas já no lugar (as armaduras do Tirano e do Médico da Peste), o lado; nas outras, vale o lado da posição. */
  lado?: 1 | -1
  /** O que fica nas costas por fora do pano da capa (o cantil do Médico da Peste): sai quando a peça veste capa. */
  soSemCapa?: boolean
}

/** O lado de uma parte em par: o expositor mostra só a do lado esquerdo, e a promoção faz voar uma pra cada lado. */
const ladoDaParte = (parte: Parte) => parte.lado ?? (parte.pos[0] >= 0 ? 1 : -1)
/** As armas do arsenal (pecas/arsenal): na mão (as duas, nas de par) ou guardadas, na camada delas, que o golpe esconde
 * (combate/arsenal.ts põe a arma solta no lugar). `afastaAAljava`: com capa (`AFASTA_DA_CAPA`). */
function partesDoArsenal(arma: ArmaNova, afastaAAljava = 0): Parte[] {
  const pecas = arma.pecas()
  // a aljava do arco fica nas costas também no golpe (a flecha sai dela): na camada fixa
  const aljava = arma.aljava ? pecasNaMatriz(arma.aljava.pecas(), aljavaNoLugar(arma.aljava, afastaAAljava), arma.aljava.osso, 'fixa') : []
  if (arma.guardada) {
    // as tiras que a prendem nas costas: o que fica, e as abas, que somem com ela no golpe (o motor as abre no lugar)
    const { osso, matriz, saque } = arma.guardada
    const tiras = saque?.tiras
    const presas = tiras ? [...pecasNaMatriz(tiras.fixas(), matriz(), osso, 'fixa'), ...tiras.abas.flatMap((aba) => pecasNaMatriz(aba.pecas(), matriz(), osso, 'arsenal'))] : []
    return [...pecasNaMatriz(pecas, matriz(), osso, 'arsenal'), ...presas, ...aljava]
  }
  const lados: Lado[] = arma.emPar ? ['Right', 'Left'] : [arma.lado]
  return [
    ...lados.flatMap((lado) =>
      pecasNaMatriz(pecas, matrizNaMao(lado, arma.naMao.eixo, arma.naMao.giro ?? 0, arma.naMao.desloca ?? 0), `${lado}Hand`, 'arsenal').map((p): Parte => ({ ...p, lado: lado === 'Left' ? 1 : -1 })),
    ),
    ...aljava,
  ]
}

/** A tira da aljava, ou a da arma guardada com tiras (a Espada Antiga): pela reta dela nas costas, com o X descendo (o
 * `talabarteDoCabo` lê o eixo na segunda coluna, pra cima). */
function talabarteDaAljava(arma: ArmaNova, couraca: boolean, capa?: PerfilDaCapa): Talabarte | null {
  const lugar = arma.aljava ?? (arma.guardada?.saque?.tiras ? arma.guardada : undefined)
  if (!lugar) return null
  // só o x e o y do lugar contam: afastada das costas, a aljava tem a mesma tira
  const m = lugar.matriz()
  const pracima = new THREE.Vector3().setFromMatrixColumn(m, 0).negate()
  return talabarteDoCabo(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), pracima, new THREE.Vector3(1, 0, 0)).setPosition(new THREE.Vector3().setFromMatrixPosition(m)), couraca, capa)
}

/** Os pedaços das armaduras feitas já no lugar (armaduraDoTirano.ts, armaduraDoMedico.ts). */
const daArmadura = (pedacos: PedacoDaArmadura[]): Parte[] => pedacos.map((pedaco) => ({ ...pedaco, pos: [0, 0, 0] }))

/** As partes de cada armadura, geradas uma vez por peça e guardadas (pedido do usuário, 25/12: a Loja e a
 * Personalização travavam gerando de novo as mesmas armaduras a cada vista; só gerar uma coleção inteira leva uns
 * 180 ms no celular, e a Personalização gerava duas vezes, a peça e os quadrados). Quem usa não muda o que está
 * guardado: `geometriaComOssos` copia a geometria antes de mexer, e os expositores (`equipamentoSozinho`,
 * `pecasDoEquipamento`) só a desenham. A que não depende da peça (sem parâmetro) fica uma vez só. Passando do teto de
 * vértices (`VERTICES_GUARDADOS`, uns 36 MB), saem as usadas há mais tempo. */
const VERTICES_GUARDADOS = 1_500_000
const partesProntas = new Map<string, { partes: Parte[]; vertices: number }>()
let verticesGuardados = 0
function umaVez<T extends Record<string, (tipo?: string) => Parte[]>>(parte: string, catalogo: T): T {
  const guardado: Record<string, (tipo?: string) => Parte[]> = {}
  for (const [opcao, montar] of Object.entries(catalogo)) {
    guardado[opcao] = (tipo) => {
      // o detalhe entra na chave: a peça do tabuleiro leve não leva a armadura da Loja, nem o contrário
      const chave = `${parte}:${opcao}:${montar.length > 0 ? (tipo ?? '') : ''}:${detalheDasFormas()}`
      const pronta = partesProntas.get(chave)
      if (pronta) {
        // a usada agora vai pro fim da fila (as do começo são as que saem)
        partesProntas.delete(chave)
        partesProntas.set(chave, pronta)
        return pronta.partes
      }
      const partes = montar(tipo)
      const vertices = partes.reduce((soma, p) => soma + p.geo.attributes.position.count, 0)
      partesProntas.set(chave, { partes, vertices })
      verticesGuardados += vertices
      for (const [velha, guardada] of partesProntas) {
        if (verticesGuardados <= VERTICES_GUARDADOS || velha === chave) break
        partesProntas.delete(velha)
        verticesGuardados -= guardada.vertices
      }
      return partes
    }
  }
  return guardado as T
}

type Lado = 'Left' | 'Right'
/** O braço e a perna esquerdos ficam em +X. */
const LADOS: [1 | -1, Lado][] = [
  [1, 'Left'],
  [-1, 'Right'],
]
const porLado = (montar: (s: 1 | -1, lado: Lado) => Parte[]) => LADOS.flatMap(([s, lado]) => montar(s, lado))

/**
 * As formas básicas dos equipamentos, feitas uma vez por medida: cada peça leva uma cópia (pedido do usuário, 11/12:
 * carregar mais rápido no celular). Montar de novo a caixa arredondada, o cilindro e a esfera em cada uma das 32 peças
 * era boa parte do tempo de vestir. A cópia é uma BufferGeometry simples (o `clone` da caixa arredondada montava uma
 * caixa padrão inteira antes de copiar por cima) e pode ser mexida à vontade: a guardada não muda.
 */
const formasProntas = new Map<string, THREE.BufferGeometry>()
function forma(chave: string, montar: () => THREE.BufferGeometry): THREE.BufferGeometry {
  // cada detalhe (detalhe.ts) tem as formas dele
  const comDetalhe = `${chave}@${detalheDasFormas()}`
  let pronta = formasProntas.get(comDetalhe)
  if (!pronta) {
    pronta = montar()
    formasProntas.set(comDetalhe, pronta)
  }
  return new THREE.BufferGeometry().copy(pronta)
}
const caixa = (x: number, y: number, z: number, raio = 0.006) => forma(`caixa:${x}:${y}:${z}:${raio}`, () => new RoundedBoxGeometry(x, y, z, quantosPedacos(2, 1), Math.min(raio, x / 2, y / 2, z / 2) * 0.99))
const cilindro = (cima: number, baixo: number, altura: number, lados = 12) => forma(`cilindro:${cima}:${baixo}:${altura}:${lados}`, () => new THREE.CylinderGeometry(cima, baixo, altura, quantosPedacos(lados, 6)))
const esfera = (raio: number, largura = 10, altura = 8) => forma(`esfera:${raio}:${largura}:${altura}`, () => new THREE.SphereGeometry(raio, quantosPedacos(largura, 6), quantosPedacos(altura, 4)))
const cone = (raio: number, altura: number, lados = 8) => forma(`cone:${raio}:${altura}:${lados}`, () => new THREE.ConeGeometry(raio, altura, quantosPedacos(lados, 5)))
const TRONCO: Osso = { baixo: 'Hips', alto: 'Spine2', y0: 0.31, y1: 0.61 }

// --- cabeça: o elmo fica por baixo do chapéu, da coroa ou da mitra, que dizem qual peça é ----------
function elmo(): Parte[] {
  return [
    { geo: cilindro(0.074, 0.079, 0.155), papel: 'armadura', osso: 'Head', pos: [0, 0.696, 0] },
    { geo: caixa(0.108, 0.018, 0.022), papel: 'detalhe', osso: 'Head', pos: [0, 0.712, 0.073] },
    { geo: caixa(0.016, 0.062, 0.016, 0.004), papel: 'coroa', osso: 'Head', pos: [0, 0.688, 0.081] },
    { geo: esfera(0.011), papel: 'brilho', osso: 'Head', pos: [0.078, 0.7, 0] },
    { geo: esfera(0.011), papel: 'brilho', osso: 'Head', pos: [-0.078, 0.7, 0] },
  ]
}

/** Uma superfície em grade: `ponto(u, v)`, com u e v de 0 a 1, em `nu` × `nv` quadrados. A frente é o lado de onde u
 * cresce pra direita e v pra cima; `dupla` põe o verso também, pra ver dos dois lados. Cada triângulo com a própria
 * normal: as facetas e as dobras aparecem, como no resto da peça. */
function superficie(nu: number, nv: number, ponto: (u: number, v: number) => THREE.Vector3, dupla = false): THREE.BufferGeometry {
  const posicoes: number[] = []
  const triangulo = (...pontos: THREE.Vector3[]) => pontos.forEach((p) => posicoes.push(p.x, p.y, p.z))
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = ponto(i / nu, j / nv)
      const b = ponto((i + 1) / nu, j / nv)
      const c = ponto((i + 1) / nu, (j + 1) / nv)
      const d = ponto(i / nu, (j + 1) / nv)
      triangulo(a, b, c)
      triangulo(a, c, d)
      if (dupla) {
        triangulo(a, c, b)
        triangulo(a, d, c)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geo.computeVertexNormals()
  return geo
}

type Linha = [number, number][]
/** A linha inteira, de -x a x, a partir da metade da direita (de x = 0 pra fora): os enfeites são simétricos. */
const espelhar = (metade: Linha): Linha => [...metade.filter(([x]) => x > 0).map(([x, y]): [number, number] => [-x, y]).reverse(), ...metade]
/** O y da linha no x dado, entre os dois pontos em volta. */
function naLinha(linha: Linha, x: number): number {
  const i = linha.findIndex(([xi]) => xi >= x)
  if (i < 0) return linha[linha.length - 1][1]
  if (i === 0) return linha[0][1]
  const [xa, ya] = linha[i - 1]
  const [xb, yb] = linha[i]
  return xb === xa ? yb : ya + ((yb - ya) * (x - xa)) / (xb - xa)
}

/** Uma placa fina presa na cabeça e dobrada em volta dela (as lentes, os enfeites da máscara, o rosto do capacete): entre
 * as linhas `cima` e `baixo`, desenhada como se a cabeça fosse chata, com o x medido em volta dela. Fica `folga` pra fora
 * da superfície de raio `raio(y)`, com a espessura pra fora. Em tiras estreitas, pra seguir a curva da cabeça. */
function placaNaCabeca(cima: Linha, baixo: Linha, raio: (y: number) => number, { folga = 0.001, espessura = 0.0025, passo = 0.004 } = {}): THREE.BufferGeometry {
  const x0 = cima[0][0]
  const x1 = cima[cima.length - 1][0]
  const marcas = new Set([...cima, ...baixo].map(([x]) => x))
  for (let x = x0; x < x1; x += passo) marcas.add(x)
  const xs = [...marcas].filter((x) => x >= x0 && x <= x1).sort((a, b) => a - b)
  const ponto = (x: number, y: number, fora: number) => {
    const r = raio(y)
    const angulo = x / r
    return new THREE.Vector3(Math.sin(angulo) * (r + folga + fora), y, Math.cos(angulo) * (r + folga + fora))
  }
  const posicoes: number[] = []
  const triangulo = (...pontos: THREE.Vector3[]) => pontos.forEach((p) => posicoes.push(p.x, p.y, p.z))
  const quatro = (x: number) => {
    const c = naLinha(cima, x)
    const b = naLinha(baixo, x)
    return { fc: ponto(x, c, espessura), fb: ponto(x, b, espessura), vc: ponto(x, c, 0), vb: ponto(x, b, 0) }
  }
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = quatro(xs[i])
    const b = quatro(xs[i + 1])
    triangulo(a.fc, a.fb, b.fb)
    triangulo(a.fc, b.fb, b.fc)
    triangulo(a.vc, b.vb, a.vb)
    triangulo(a.vc, b.vc, b.vb)
    triangulo(a.fc, b.fc, b.vc)
    triangulo(a.fc, b.vc, a.vc)
    triangulo(a.fb, b.vb, b.fb)
    triangulo(a.fb, a.vb, b.vb)
  }
  const inicio = quatro(xs[0])
  const fim = quatro(xs[xs.length - 1])
  triangulo(inicio.fc, inicio.vb, inicio.fb)
  triangulo(inicio.fc, inicio.vc, inicio.vb)
  triangulo(fim.fc, fim.fb, fim.vb)
  triangulo(fim.fc, fim.vb, fim.vc)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geo.computeVertexNormals()
  return geo
}

/** Uma geometria já no lugar: a parte vai com pos zero. Pra quando a conta da posição é mais fácil feita na geometria. */
const noLugar = (geo: THREE.BufferGeometry, papel: Papel, osso: Osso = 'Head'): Parte => ({ geo, papel, osso, pos: [0, 0, 0] })

/** Onde o chapéu de palha de cada peça termina em cima: [y, raio] da boca, logo por dentro do que diz qual peça é (o cone
 * do peão e do cavalo, a ameia da torre, a mitra do bispo, as coroas), que sai por ela e vira a ponta do chapéu. Medido
 * no modelo. Sem a peça (o expositor), o chapéu inteiro, com a ponta. */
const BOCA_DO_CHAPEU: Record<string, [number, number]> = {
  p: [0.785, 0.039],
  n: [0.785, 0.039],
  r: [0.745, 0.07],
  b: [0.79, 0.045],
  q: [0.77, 0.062],
  k: [0.768, 0.066],
}
const ABA_DA_PALHA = 0.185
/** Quanto o chapéu desce por metro que abre: um cone largo e baixo, como o da imagem. */
const CAIDA_DA_PALHA = 0.58

/** O chapéu de palha (pedido do usuário, 6/12): o cone largo e baixo de palha trançada, com a borda escura. A trama vira
 * relevo (as varetas do topo à aba e os anéis em volta), porque o equipamento não leva textura. A palha segue a cor da
 * peça (clara nas brancas, tostada nas pretas) e a borda é o detalhe dela. */
function chapeuDeLavrador(tipo?: string): Parte[] {
  const boca = tipo ? BOCA_DO_CHAPEU[tipo] : undefined
  const [yBoca, rBoca] = boca ?? [0.82, 0]
  const yAba = yBoca - CAIDA_DA_PALHA * (ABA_DA_PALHA - rBoca)
  const espessura = 0.006
  const naCopa = (t: number) => new THREE.Vector2(rBoca + (ABA_DA_PALHA - rBoca) * t, yBoca + (yAba - yBoca) * t)
  // por fora (da aba pra boca, de baixo pra cima) e por dentro (ao contrário, olhando pra baixo); a boca fecha a casca
  const fora = new THREE.LatheGeometry([naCopa(1), naCopa(0)], 32)
  const dentro = new THREE.LatheGeometry([naCopa(0).setY(yBoca - espessura), naCopa(1).setY(yAba - espessura)], 32)
  const partes: Parte[] = [noLugar(fora, 'palha'), noLugar(dentro, 'palha')]
  if (rBoca > 0) partes.push(noLugar(new THREE.LatheGeometry([new THREE.Vector2(rBoca, yBoca), new THREE.Vector2(rBoca, yBoca - espessura)], 32), 'palha'))
  // a trama: varetas do topo à aba, por cima da copa, e anéis em volta
  const inclinacao = Math.atan2(yBoca - yAba, ABA_DA_PALHA - rBoca)
  const comprimento = Math.hypot(yBoca - yAba, ABA_DA_PALHA - rBoca)
  const meio = naCopa(0.5)
  const VARETAS = 28
  for (let i = 0; i < VARETAS; i++) {
    const vareta = new THREE.BoxGeometry(0.0034, 0.0022, comprimento)
    vareta.rotateX(inclinacao)
    vareta.translate(0, meio.y + 0.0008 * Math.cos(inclinacao), meio.x + 0.0008 * Math.sin(inclinacao))
    vareta.rotateY((i / VARETAS) * Math.PI * 2)
    partes.push(noLugar(vareta, 'palha'))
  }
  for (const t of [0.3, 0.55, 0.8]) {
    const ponto = naCopa(t)
    if (ponto.x < 0.02) continue
    const anel = new THREE.TorusGeometry(ponto.x, 0.0017, 4, 40)
    anel.rotateX(Math.PI / 2)
    anel.translate(0, ponto.y + 0.0006, 0)
    partes.push(noLugar(anel, 'palha'))
  }
  // a borda da aba
  const borda = new THREE.TorusGeometry(ABA_DA_PALHA, 0.0052, 6, 48)
  borda.rotateX(Math.PI / 2)
  borda.translate(0, yAba - espessura / 2, 0)
  partes.push(noLugar(borda, 'detalhe'))
  return partes
}

/** O capuz da máscara da serpente: uma bola um pouco maior que a cabeça (raio 0,07 em y 0,70), mais alta que larga. */
const CAPUZ = { y: 0.697, raio: 0.075, alto: 0.0825 }
const raioDoCapuz = (y: number) => CAPUZ.raio * Math.sqrt(Math.max(0, 1 - ((y - CAPUZ.y) / CAPUZ.alto) ** 2))

/** Uma lente da máscara: um retângulo bem arredondado, centrado em (x, y), na linha de cima e na de baixo. */
function lente(x: number, y: number, largura: number, altura: number): [Linha, Linha] {
  const cima: Linha = []
  const baixo: Linha = []
  for (let i = 0; i <= 16; i++) {
    const t = -1 + i / 8
    const meia = (altura / 2) * (1 - Math.abs(t) ** 3) ** (1 / 3)
    cima.push([x + (t * largura) / 2, y + meia])
    baixo.push([x + (t * largura) / 2, y - meia])
  }
  return [cima, baixo]
}

/** A máscara da serpente (pedido do usuário, 6/12): o capuz de pano cobrindo a cabeça toda, a faixa na testa com o
 * morcego dourado na frente, os dois óculos pretos grandes e o enfeite dourado de asas por baixo deles. O pano é o
 * detalhe da peça, a faixa é a armadura, o dourado é a coroa e as lentes são de vidro preto. */
function mascaraDaSerpente(): Parte[] {
  const partes: Parte[] = [
    { geo: esfera(CAPUZ.raio, 18, 12), papel: 'detalhe', osso: 'Head', pos: [0, CAPUZ.y, 0], esc: [1, CAPUZ.alto / CAPUZ.raio, 1] },
    // a faixa da testa, rente ao capuz
    { geo: cilindro(raioDoCapuz(0.735) + 0.0025, raioDoCapuz(0.719) + 0.0025, 0.016, 22), papel: 'armadura', osso: 'Head', pos: [0, 0.727, 0] },
  ]
  // os óculos: grandes, dobrando em volta da cara
  for (const lado of [1, -1]) {
    const [cima, baixo] = lente(lado * 0.042, 0.705, 0.07, 0.03)
    partes.push(noLugar(placaNaCabeca(cima, baixo, raioDoCapuz, { folga: 0.0005, espessura: 0.002, passo: 0.005 }), 'vidro'))
  }
  // o enfeite de baixo: asas por baixo dos óculos, pontudas nos cantos de fora, e o bico no meio
  const enfeiteDeBaixo = placaNaCabeca(
    espelhar([[0, 0.699], [0.01, 0.693], [0.02, 0.6915], [0.042, 0.6915], [0.062, 0.6925], [0.072, 0.697], [0.084, 0.712]]),
    espelhar([[0, 0.663], [0.012, 0.676], [0.026, 0.6715], [0.042, 0.6805], [0.058, 0.6785], [0.072, 0.689], [0.084, 0.712]]),
    raioDoCapuz,
    { folga: 0.0012, espessura: 0.003 },
  )
  // o morcego da testa: as asas abertas por cima da faixa, as orelhas no meio e o bico pra baixo
  const morcego = placaNaCabeca(
    espelhar([[0, 0.738], [0.005, 0.741], [0.008, 0.747], [0.012, 0.74], [0.026, 0.741], [0.04, 0.744], [0.05, 0.75]]),
    espelhar([[0, 0.713], [0.009, 0.724], [0.02, 0.719], [0.031, 0.729], [0.041, 0.727], [0.05, 0.75]]),
    (y) => raioDoCapuz(y) + 0.0025,
    { folga: 0.0006, espessura: 0.003 },
  )
  partes.push(noLugar(enfeiteDeBaixo, 'coroa'), noLugar(morcego, 'coroa'))
  return partes
}

// --- o capacete da lua (pedido do usuário, 6/12; refeito em 7/12, mais perto do desenho da imagem; a máscara voltou em 8/12)
// A cabeça da imagem, sem o pano que desce pelo corpo, nas cores do jogo: a cúpula grande coberta de círculos
// (armadura, os círculos no dourado), a faixa em lua crescente que passa na frente dela, reta no meio e subindo depressa
// até as pontas finas dos lados (detalhe, com a listra e a beira de baixo no dourado; de cima também é uma lua
// crescente), a franja recortada em volta da base da cúpula (detalhe), o colar de contas pendurado na faixa (brilho, com
// a gota dourada embaixo) e, embaixo, a máscara: o rosto escuro e as placas em V dos lados. Medido na imagem: a faixa tem 2,5 vezes a
// largura da cúpula, as pontas sobem 0,43 da meia largura, e a subida se concentra no fim (curva 4).
/** A cúpula: meia esfera mais larga que a cabeça (raio 0,07 em 0,70). Na peça, aberta em cima na boca do chapéu
 * (`BOCA_DO_CHAPEU`), pra o que diz qual peça é sair por ela. */
const CUPULA = { y: 0.7, raio: 0.095 }
/** A faixa: a metade da frente de uma elipse em volta da cúpula (`lado` em X, `frente` em Z), com o meio em `y` e as
 * pontas subindo `sobe` (`curva`); `altura` e `grossura` são as metades da seção no meio, que afina até `ponta` nas
 * pontas. */
const FAIXA_DA_LUA = { lado: 0.24, frente: CUPULA.raio + 0.013, y: 0.697, sobe: 0.105, curva: 4, altura: 0.0195, grossura: 0.0135, ponta: 0.2 }
const VOLTA_DA_FAIXA = 72
const volta = (u: number) => u * Math.PI * 2
/** A máscara desce até o peito: em cima segue a cabeça, embaixo o peito, pra a cabeça virar sem enfiar a máscara no
 * corpo. */
const PESCOCO: Osso = { baixo: 'Spine2', alto: 'Head', y0: 0.6, y1: 0.69 }
/** O rosto e as placas em volta dele ficam num cone que abre pra baixo, pra passar na frente do peito. */
const raioDoRosto = (y: number) => 0.082 + Math.max(0, 0.705 - y) * 0.27

/** A faixa num ângulo (0 na frente, π/2 na ponta do lado +X): o centro da seção, a direção pra fora (deitada), a de
 * cima da seção (que nas pontas, onde a faixa sobe, fica de lado) e o quanto ela afinou. */
function naFaixa(angulo: number) {
  const { lado, frente, y, sobe, curva, ponta } = FAIXA_DA_LUA
  const ponto = (a: number) => new THREE.Vector3(Math.sin(a) * lado, y + sobe * Math.abs(Math.sin(a)) ** curva, Math.cos(a) * frente)
  const centro = ponto(angulo)
  const tangente = ponto(angulo + 1e-4).sub(centro).normalize()
  const fora = new THREE.Vector3(Math.sin(angulo) / lado, 0, Math.cos(angulo) / frente).normalize()
  const cima = new THREE.Vector3().crossVectors(fora, tangente).normalize()
  const afina = 1 - (1 - ponta) * (Math.abs(Math.sin(angulo)) ** curva) ** 1.5
  return { centro, fora, cima, afina }
}

/** Um ponto da superfície da faixa: o ângulo dela, o da seção (0 pra fora, π/2 em cima) e o quanto sai a mais. */
function pontoDaFaixa(angulo: number, secao: number, mais = 0): THREE.Vector3 {
  const { centro, fora, cima, afina } = naFaixa(angulo)
  return centro
    .addScaledVector(fora, (FAIXA_DA_LUA.grossura * afina + mais) * Math.cos(secao))
    .addScaledVector(cima, (FAIXA_DA_LUA.altura * afina + mais) * Math.sin(secao))
}

/** Uma peça redonda e chata (argola ou ponto) deitada na cúpula, de frente pra fora, no rumo `normal`. */
function naCupula(geo: THREE.BufferGeometry, normal: THREE.Vector3): THREE.BufferGeometry {
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal))
  const centro = normal.clone().multiplyScalar(CUPULA.raio + 0.0006)
  geo.translate(centro.x, centro.y + CUPULA.y, centro.z)
  return geo
}

/** O capacete da lua (pedido do usuário, 6/12, da imagem dele). Recebe a peça: a cúpula abre em cima na boca do chapéu
 * dela; sem ela (o expositor), a cúpula vem fechada. */
function capaceteDaLua(tipo?: string): Parte[] {
  const partes: Parte[] = []
  const { raio } = CUPULA
  // a cúpula, aberta em cima logo por dentro do que diz qual peça é
  const boca = tipo ? BOCA_DO_CHAPEU[tipo] : undefined
  const abertura = boca ? Math.asin(Math.min(0.95, (boca[1] - 0.003) / raio)) : 0
  const cupula = new THREE.SphereGeometry(raio, 32, 10, 0, Math.PI * 2, abertura, Math.PI / 2 - abertura)
  cupula.translate(0, CUPULA.y, 0)
  partes.push(noLugar(cupula, 'armadura'))
  // os círculos (argola com ponto no meio), em fileiras desencontradas da base até a abertura
  const passo = 0.021
  for (let fileira = 0, elevacao = 0.1; Math.PI / 2 - elevacao > abertura + 0.011 / raio; fileira++, elevacao += passo / raio) {
    const quantos = Math.floor((Math.PI * 2 * raio * Math.cos(elevacao)) / passo)
    if (quantos < 3) break
    for (let i = 0; i < quantos; i++) {
      const azimute = ((i + (fileira % 2) * 0.5) / quantos) * Math.PI * 2
      const normal = new THREE.Vector3(Math.cos(elevacao) * Math.sin(azimute), Math.sin(elevacao), Math.cos(elevacao) * Math.cos(azimute))
      partes.push(noLugar(naCupula(new THREE.RingGeometry(0.0047, 0.0074, 8), normal), 'coroa'), noLugar(naCupula(new THREE.CircleGeometry(0.0021, 5), normal), 'coroa'))
    }
  }
  // a franja em volta da base da cúpula, recortada em arcos embaixo e abrindo um pouco
  const arcos = 36
  partes.push(
    noLugar(
      superficie(
        arcos * 4,
        1,
        (u, v) => {
          const a = volta(u)
          const r = raio + 0.003 + 0.004 * (1 - v)
          const y = CUPULA.y + 0.002 - (1 - v) * (0.016 + 0.008 * Math.abs(Math.sin(u * Math.PI * arcos)))
          return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
        },
        true,
      ),
      'detalhe',
    ),
  )
  // a faixa em lua crescente, de uma ponta à outra pela frente, a listra correndo nela e a beira de baixo
  const n = VOLTA_DA_FAIXA
  const deUmaPontaAOutra = (u: number) => (u - 0.5) * Math.PI
  partes.push(
    noLugar(superficie(n, 8, (u, v) => pontoDaFaixa(deUmaPontaAOutra(u), volta(v))), 'detalhe'),
    noLugar(superficie(n, 1, (u, v) => pontoDaFaixa(deUmaPontaAOutra(u), -0.25 + 0.4 * v, 0.0007)), 'coroa'),
    noLugar(superficie(n, 1, (u, v) => pontoDaFaixa(deUmaPontaAOutra(u), -1.25 + 0.3 * v, 0.0007)), 'coroa'),
  )
  // a bolinha que fecha a ponta de cada lado, como na imagem
  for (const lado of [1, -1]) {
    const { centro } = naFaixa((lado * Math.PI) / 2)
    partes.push({ geo: esfera(0.0045, 8, 6), papel: 'detalhe', osso: 'Head', pos: [centro.x, centro.y, centro.z] })
  }
  // o colar: as contas penduradas embaixo da faixa (a que brilha e a gota dourada), onde a imagem tem; as do meio, maiores
  for (const fracao of [0.11, 0.35, 0.54, 0.71, 0.85, 0.94]) {
    const raioDaConta = fracao < 0.2 ? 0.013 : 0.0115
    for (const angulo of [Math.asin(fracao), -Math.asin(fracao)]) {
      const { centro, cima, afina } = naFaixa(angulo)
      const y = centro.y - FAIXA_DA_LUA.altura * afina * Math.abs(cima.y) - 0.0008 - raioDaConta
      partes.push(
        { geo: esfera(raioDaConta, 8, 6), papel: 'brilho', osso: 'Head', pos: [centro.x, y, centro.z] },
        { geo: esfera(0.0046, 6, 4), papel: 'coroa', osso: 'Head', pos: [centro.x, y - raioDaConta - 0.0042, centro.z] },
      )
    }
  }
  // a máscara, embaixo da franja (pedido do usuário, 8/12: a parte de baixo da imagem, sem o pano): o rosto no escuro
  // (vidro), descendo até o peito, e as placas dos lados dele em V até o queixo (coroa), com a beira por dentro (detalhe)
  partes.push(
    noLugar(
      placaNaCabeca(espelhar([[0, 0.7], [0.1, 0.7]]), espelhar([[0, 0.556], [0.03, 0.578], [0.058, 0.595], [0.1, 0.67]]), raioDoRosto, { folga: 0, espessura: 0.002, passo: 0.006 }),
      'vidro',
      PESCOCO,
    ),
  )
  for (const lado of [1, -1]) {
    // desenhadas do lado +X; do outro, espelhadas (a linha vai sempre do x menor pro maior)
    const doLado = (linha: Linha): Linha => (lado > 0 ? linha : linha.map(([x, y]): [number, number] => [-x, y]).reverse())
    const placa = placaNaCabeca(
      doLado([[0.004, 0.566], [0.025, 0.6], [0.039, 0.635], [0.047, 0.67], [0.05, 0.7], [0.1, 0.7]]),
      doLado([[0.004, 0.566], [0.03, 0.583], [0.058, 0.6], [0.086, 0.65], [0.1, 0.68]]),
      raioDoRosto,
      { folga: 0.002, espessura: 0.005 },
    )
    const beira = placaNaCabeca(
      doLado([[0, 0.56], [0.021, 0.6], [0.035, 0.635], [0.043, 0.67], [0.046, 0.7], [0.07, 0.7]]),
      doLado([[0, 0.562], [0.03, 0.586], [0.05, 0.6], [0.07, 0.625]]),
      raioDoRosto,
      { folga: 0.001, espessura: 0.0045 },
    )
    partes.push(noLugar(placa, 'coroa', PESCOCO), noLugar(beira, 'detalhe', PESCOCO))
  }
  return partes
}

/** Os equipamentos da cabeça. Recebem a peça: o chapéu de palha abre a boca no tamanho do chapéu de cada uma. */
const CABECA: Record<string, (tipo?: string) => Parte[]> = umaVez('cabeca', {
  elmo,
  palha: chapeuDeLavrador,
  serpente: mascaraDaSerpente,
  lunar: capaceteDaLua,
  tirano: (tipo) => daArmadura(capaceteDoTirano(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  peste: (tipo) => daArmadura(capuzDoMedico(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  samurai: (tipo) => daArmadura(kabutoDoSamurai(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  viking: (tipo) => daArmadura(elmoViking(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  farao: (tipo) => daArmadura(nemesDoFarao(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  steampunk: (tipo) => daArmadura(elmoSteampunk(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  pirata: (tipo) => daArmadura(tricornioDoPirata(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  assassino: (tipo) => daArmadura(capuzDoAssassino(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  templario: (tipo) => daArmadura(elmoTemplario(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  paladino: (tipo) => daArmadura(elmoDoPaladino(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  gatuno: (tipo) => daArmadura(toucaDoGatuno(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  valquiria: (tipo) => daArmadura(elmoDaValquiria(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  coringa: (tipo) => daArmadura(capuzDoJester(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
  centuriao: (tipo) => daArmadura(elmoDoCenturiao(tipo ? BOCA_DO_CHAPEU[tipo] : undefined)),
})

// --- ombros: trocam as ombreiras redondas do modelo -----------------------------------------------
const OMBROS: Record<string, () => Parte[]> = umaVez('ombros', {
  placas: () =>
    porLado((s, lado) => [
      { geo: caixa(0.118, 0.028, 0.112), papel: 'armadura', osso: `${lado}Arm`, pos: [s * 0.115, 0.607, 0], rot: [0, 0, -s * 0.32] },
      { geo: caixa(0.104, 0.024, 0.102), papel: 'detalhe', osso: `${lado}Arm`, pos: [s * 0.138, 0.584, 0], rot: [0, 0, -s * 0.58] },
      { geo: esfera(0.011), papel: 'coroa', osso: `${lado}Arm`, pos: [s * 0.105, 0.626, 0] },
    ]),
  espinhos: () =>
    porLado((s, lado) => [
      { geo: new THREE.SphereGeometry(0.058, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), papel: 'armadura', osso: `${lado}Arm`, pos: [s * 0.112, 0.572, 0] },
      { geo: cone(0.014, 0.06), papel: 'detalhe', osso: `${lado}Arm`, pos: [s * 0.108, 0.648, 0], rot: [0, 0, -s * 0.15] },
      { geo: cone(0.012, 0.05), papel: 'detalhe', osso: `${lado}Arm`, pos: [s * 0.142, 0.628, 0.03], rot: [0.35, 0, -s * 0.55] },
      { geo: cone(0.012, 0.05), papel: 'detalhe', osso: `${lado}Arm`, pos: [s * 0.142, 0.628, -0.03], rot: [-0.35, 0, -s * 0.55] },
    ]),
  tirano: () => daArmadura(ombreirasDoTirano()),
  peste: () => daArmadura(ombrosDoMedico()),
  samurai: () => daArmadura(sodeDoSamurai()),
  viking: () => daArmadura(peleViking()),
  farao: () => daArmadura(colarDoFarao()),
  steampunk: () => daArmadura(ombreirasSteampunk()),
  pirata: () => daArmadura(dragonasDoPirata()),
  assassino: () => daArmadura(ombreirasDoAssassino()),
  templario: () => daArmadura(ombreirasTemplarias()),
  paladino: () => daArmadura(ombreirasDoPaladino()),
  gatuno: () => daArmadura(ombreirasDoGatuno()),
  valquiria: () => daArmadura(ombreirasDaValquiria()),
  coringa: () => daArmadura(ombreirasDoJester()),
  centuriao: () => daArmadura(ombreirasDoCenturiao()),
})

// --- mãos: o modelo não tem mão, o antebraço termina no punho ---------------------------------------
function manoplas(): Parte[] {
  return porLado((s, lado) => [
    { geo: caixa(0.075, 0.064, 0.064, 0.01), papel: 'armadura', osso: `${lado}Hand`, pos: [s * 0.362, 0.565, 0] },
    { geo: cilindro(0.041, 0.047, 0.03, 10), papel: 'detalhe', osso: `${lado}ForeArm`, pos: [s * 0.312, 0.565, 0], rot: [0, 0, Math.PI / 2] },
    { geo: caixa(0.02, 0.07, 0.068, 0.005), papel: 'coroa', osso: `${lado}Hand`, pos: [s * 0.398, 0.565, 0] },
  ])
}

const MAOS: Record<string, () => Parte[]> = umaVez('maos', {
  manoplas,
  garras: () => [
    ...manoplas(),
    ...porLado((s, lado) =>
      [-0.02, 0, 0.02].map(
        (dy): Parte => ({ geo: cone(0.009, 0.058, 6), papel: 'detalhe', osso: `${lado}Hand`, pos: [s * 0.435, 0.565 + dy, 0.012], rot: [0, 0, -s * (Math.PI / 2)] }),
      ),
    ),
  ],
  tirano: () => daArmadura(manoplasDoTirano()),
  samurai: () => daArmadura(koteDoSamurai()),
  viking: () => daArmadura(bracadeirasViking()),
  farao: () => daArmadura(braceletesDoFarao()),
  steampunk: () => daArmadura(bracadeirasSteampunk()),
  pirata: () => daArmadura(punhosDoPirata()),
  assassino: () => daArmadura(bracadeirasDoAssassino()),
  templario: () => daArmadura(manoplasTemplarias()),
  paladino: () => daArmadura(manoplasDoPaladino()),
  gatuno: () => daArmadura(luvasDoGatuno()),
  valquiria: () => daArmadura(bracaisDaValquiria()),
  coringa: () => daArmadura(luvasDoJester()),
  centuriao: () => daArmadura(bracadeirasDoCenturiao()),
})
/** As que deixam a mão de sempre por baixo, com os dedos à vista. */
const DEIXAM_A_MAO = new Set(['tirano', 'samurai', 'viking', 'farao', 'steampunk', 'pirata', 'assassino', 'templario', 'paladino', 'gatuno', 'valquiria', 'coringa', 'centuriao'])

/** As mãos de sempre (pedido do usuário, 5/12: o modelo não tinha mão, o braço acabava no punho): a palma e os cinco
 * dedos em blocos como o resto da peça, na cor do corpo. Sem `parte`: não são equipamento (a promoção não as esconde, a
 * vitrine não as lista). As manoplas e as garras cobrem a mão e ficam no lugar delas.
 *
 * Os dedos se mexem (pedido do usuário, 12/12, dedos.ts): cada falange é um bloco preso ao osso dela (três nos quatro
 * dedos, os do meio mais compridos, e duas no polegar, pra frente), retas aqui, na pose de ligação; a curva vem dos
 * ossos, pela pose da mão (solta, segurando, punho, aberta…). O punho fechado da luta de mãos é a mesma mão de dedos
 * fechados (antes era uma segunda mão escondida, trocada de uma vez). Cada bloco é um tico mais comprido que a falange,
 * pra junta dobrada não abrir uma fresta. */
function maosDeSempre(): Parte[] {
  return porLado((s, lado) => {
    const palma: Parte = { geo: caixa(0.062, 0.034, 0.064, 0.01), papel: 'armadura', osso: `${lado}Hand`, pos: [s * 0.356, 0.565, 0.002] }
    const dedos = dedosNoModelo(lado).flatMap((dedo) =>
      dedo.juntas.map((junta, j): Parte => {
        const fim = dedo.juntas[j + 1] ?? dedo.ponta
        const comprimento = junta.distanceTo(fim)
        const meio = junta.clone().lerp(fim, 0.5)
        // o polegar mais grosso; os outros afinando da base pra ponta
        const [altura, largura] = dedo.dedo === 0 ? [0.019 - 0.002 * j, 0.018] : [0.021 - 0.0015 * j, 0.0142 - 0.0006 * j]
        const giro = Math.atan2(dedo.rumo.z, Math.abs(dedo.rumo.x))
        return { geo: caixa(comprimento + 0.004, altura, largura, 0.005), papel: 'armadura', osso: nomeDaFalange(lado, dedo.dedo, j), pos: [meio.x, meio.y, meio.z], rot: [0, -s * giro, 0] }
      }),
    )
    return [palma, ...dedos]
  })
}

// --- peito ----------------------------------------------------------------------------------------
function couraca(): Parte[] {
  return [
    { geo: cilindro(0.112, 0.09, 0.2, 14), papel: 'armadura', osso: TRONCO, pos: [0, 0.495, 0] },
    { geo: cilindro(0.095, 0.095, 0.028, 14), papel: 'detalhe', osso: TRONCO, pos: [0, 0.392, 0] },
    { geo: caixa(0.036, 0.028, 0.012, 0.004), papel: 'coroa', osso: TRONCO, pos: [0, 0.392, 0.097] },
    { geo: caixa(0.018, 0.17, 0.02, 0.005), papel: 'coroa', osso: TRONCO, pos: [0, 0.5, 0.103], rot: [0.11, 0, 0] },
  ]
}

const PEITO: Record<string, (tipo?: string) => Parte[]> = umaVez('peito', {
  brasao: () => [
    ...couraca(),
    { geo: caixa(0.088, 0.092, 0.016, 0.008), papel: 'detalhe', osso: TRONCO, pos: [0, 0.522, 0.11], rot: [0.11, 0, 0] },
    { geo: esfera(0.02), papel: 'brilho', osso: TRONCO, pos: [0, 0.527, 0.12] },
  ],
  tirano: (tipo) => daArmadura(peitoralDoTirano(tipo)),
  peste: (tipo) => daArmadura(coleteDoMedico(tipo)),
  samurai: (tipo) => daArmadura(doDoSamurai(tipo)),
  viking: (tipo) => daArmadura(cotaViking(tipo)),
  farao: (tipo) => daArmadura(tunicaDoFarao(tipo)),
  steampunk: (tipo) => daArmadura(couracaSteampunk(tipo)),
  pirata: (tipo) => daArmadura(casacaDoPirata(tipo)),
  assassino: (tipo) => daArmadura(gibaoDoAssassino(tipo)),
  templario: (tipo) => daArmadura(cotaTemplaria(tipo)),
  paladino: (tipo) => daArmadura(couracaDoPaladino(tipo)),
  gatuno: (tipo) => daArmadura(coleteDoGatuno(tipo)),
  valquiria: (tipo) => daArmadura(couracaDaValquiria(tipo)),
  coringa: (tipo) => daArmadura(couracaDoJester(tipo)),
  centuriao: (tipo) => daArmadura(couracaDoCenturiao(tipo)),
})
/** Os peitos de placa: a tira das costas, a bandoleira e a capa passam por fora deles. */
const COURACAS = new Set(['brasao', 'tirano', 'peste', 'samurai', 'viking', 'farao', 'steampunk', 'pirata', 'assassino', 'templario', 'paladino', 'gatuno', 'valquiria', 'coringa', 'centuriao'])

// --- calça ----------------------------------------------------------------------------------------
const CALCA: Record<string, () => Parte[]> = umaVez('calca', {
  grevas: () =>
    porLado((s, lado) => [
      { geo: caixa(0.076, 0.13, 0.035, 0.01), papel: 'armadura', osso: `${lado}Leg`, pos: [s * 0.09, 0.092, 0.045] },
      { geo: esfera(0.032), papel: 'coroa', osso: `${lado}Leg`, pos: [s * 0.09, 0.178, 0.04] },
      { geo: caixa(0.07, 0.12, 0.03, 0.01), papel: 'detalhe', osso: `${lado}UpLeg`, pos: [s * 0.056, 0.265, 0.04] },
    ]),
  tirano: () => daArmadura(calcaDoTirano()),
  peste: () => daArmadura(calcaDoMedico()),
  samurai: () => daArmadura(hakamaDoSamurai()),
  viking: () => daArmadura(calcaViking()),
  farao: () => daArmadura(saiaDoFarao()),
  steampunk: () => daArmadura(calcaSteampunk()),
  pirata: () => daArmadura(calcaoDoPirata()),
  assassino: () => daArmadura(calcaDoAssassino()),
  templario: () => daArmadura(calcaTemplaria()),
  paladino: () => daArmadura(calcaDoPaladino()),
  gatuno: () => daArmadura(calcaDoGatuno()),
  valquiria: () => daArmadura(calcaDaValquiria()),
  coringa: () => daArmadura(calcaDoJester()),
  centuriao: () => daArmadura(calcaDoCenturiao()),
})

// --- botas: o pé do modelo é o fim da perna, que segue o osso da perna -------------------------------
function ferro(): Parte[] {
  return porLado((s, lado) => [
    { geo: caixa(0.086, 0.07, 0.14, 0.012), papel: 'armadura', osso: `${lado}Leg`, pos: [s * 0.09, 0.025, 0.025] },
    { geo: cilindro(0.05, 0.055, 0.035, 10), papel: 'detalhe', osso: `${lado}Leg`, pos: [s * 0.09, 0.076, 0] },
    { geo: caixa(0.082, 0.04, 0.03, 0.008), papel: 'coroa', osso: `${lado}Leg`, pos: [s * 0.09, 0.021, 0.094] },
  ])
}

const BOTAS: Record<string, () => Parte[]> = umaVez('botas', {
  ferro,
  tirano: () => daArmadura(botasDoTirano()),
  peste: () => daArmadura(botasDoMedico()),
  samurai: () => daArmadura(suneateDoSamurai()),
  viking: () => daArmadura(botasViking()),
  farao: () => daArmadura(sandaliasDoFarao()),
  steampunk: () => daArmadura(botasSteampunk()),
  pirata: () => daArmadura(botasDoPirata()),
  assassino: () => daArmadura(botasDoAssassino()),
  templario: () => daArmadura(botasTemplarias()),
  paladino: () => daArmadura(botasDoPaladino()),
  gatuno: () => daArmadura(botasDoGatuno()),
  valquiria: () => daArmadura(botasDaValquiria()),
  coringa: () => daArmadura(botasDoJester()),
  centuriao: () => daArmadura(botasDoCenturiao()),
})

// --- cajados do bispo, da rainha e do rei -----------------------------------------------------------
// Ficam na mão como os do modelo: ao longo do braço aberto, com o enfeite do lado do corpo, que fica em
// cima quando o braço desce.
const Y_MAO = 0.565
const Z_CAJADO = 0.04

function haste(s: number, lado: Lado, papel: Papel, de = 0.1, ate = 0.6): Parte[] {
  const osso = `${lado}ForeArm`
  return [
    { geo: cilindro(0.011, 0.013, ate - de, 8), papel, osso, pos: [s * ((de + ate) / 2), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cilindro(0.016, 0.012, 0.026, 8), papel: 'coroa', osso, pos: [s * ate, Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
  ]
}

const CAJADOS: Record<string, (s: 1 | -1, lado: Lado) => Parte[]> = {
  cristal: (s, lado) => {
    const osso = `${lado}ForeArm`
    return [
      ...haste(s, lado, 'detalhe'),
      { geo: cilindro(0.021, 0.021, 0.02, 10), papel: 'coroa', osso, pos: [s * 0.103, Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
      { geo: new THREE.OctahedronGeometry(0.042), papel: 'brilho', osso, pos: [s * 0.056, Y_MAO, Z_CAJADO], esc: [1.45, 1, 1] },
      ...[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map(
        (a): Parte => ({
          geo: cone(0.006, 0.05, 5),
          papel: 'coroa',
          osso,
          pos: [s * 0.083, Y_MAO + Math.cos(a) * 0.024, Z_CAJADO + Math.sin(a) * 0.024],
          rot: [0, 0, s * (Math.PI / 2)],
        }),
      ),
    ]
  },
  cetro: (s, lado) => {
    const osso = `${lado}ForeArm`
    return [
      ...haste(s, lado, 'coroa', 0.135, 0.52),
      { geo: esfera(0.035, 12, 10), papel: 'brilho', osso, pos: [s * 0.102, Y_MAO, Z_CAJADO] },
      { geo: cilindro(0.037, 0.037, 0.009, 14), papel: 'coroa', osso, pos: [s * 0.102, Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
      { geo: caixa(0.05, 0.013, 0.013, 0.003), papel: 'coroa', osso, pos: [s * 0.048, Y_MAO, Z_CAJADO] },
      { geo: caixa(0.013, 0.013, 0.038, 0.003), papel: 'coroa', osso, pos: [s * 0.058, Y_MAO, Z_CAJADO] },
    ]
  },
  lua: (s, lado) => {
    const osso = `${lado}ForeArm`
    // a lua crescente aberta pro lado do corpo: o vão do arco fica na direção -s
    const arco = Math.PI * 1.25
    const vao = s === 1 ? Math.PI : 0
    return [
      ...haste(s, lado, 'detalhe'),
      { geo: new THREE.TorusGeometry(0.045, 0.011, 6, 18, arco), papel: 'coroa', osso, pos: [s * 0.055, Y_MAO, Z_CAJADO], rot: [0, 0, vao - arco - (Math.PI * 2 - arco) / 2] },
      { geo: esfera(0.017), papel: 'brilho', osso, pos: [s * 0.05, Y_MAO, Z_CAJADO] },
    ]
  },
  // a Foice dos Caminhos do bispo (pedido do usuário, 14/12, da imagem dele; pecas/foiceDosCaminhos.ts): o cabo pelo punho, a
  // cabeça do lado do corpo (em cima, com o braço caído) e a lâmina pra frente
  foice: (s, lado) => pecasNaMatriz(pecasDaFoice(), matrizDaFoice(s), `${lado}ForeArm`, 'naMao'),
}

/** A foice ao longo do braço aberto, a cabeça perto do corpo e a lâmina pra frente (+Z). Do lado direito, virada meia
 * volta em X (a lâmina é a mesma dos dois lados da grossura), pra não espelhar a malha. */
export function matrizDaFoice(s: 1 | -1): THREE.Matrix4 {
  const giro = s === 1 ? new THREE.Matrix4() : new THREE.Matrix4().makeRotationZ(Math.PI)
  // a cabeça bem acima do cotovelo: com o braço caído, a lâmina fica acima da cabeça da peça
  return giro.setPosition(s * -0.05, Y_MAO, Z_CAJADO)
}

/** A lança do cavaleiro, na mão direita e ao longo do braço como os cajados: a haste passa pela mão, a guarda em cone
 * logo à frente dela e a ponta de metal lá na frente. */
function lanca(): Parte[] {
  const osso = 'RightForeArm'
  const pra = (x: number) => -x
  return [
    { geo: cilindro(0.012, 0.016, 0.68, 8), papel: 'detalhe', osso, pos: [pra(0.58), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cone(0.05, 0.11, 14), papel: 'armadura', osso, pos: [pra(0.46), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cilindro(0.02, 0.02, 0.02, 10), papel: 'coroa', osso, pos: [pra(0.4), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cilindro(0.018, 0.018, 0.016, 10), papel: 'coroa', osso, pos: [pra(0.88), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
    { geo: cone(0.022, 0.14, 8), papel: 'coroa', osso, pos: [pra(0.98), Y_MAO, Z_CAJADO], rot: [0, 0, Math.PI / 2] },
  ]
}

/** Mão que segura o cajado em cada peça. */
const MAO_DO_CAJADO: Record<string, [1 | -1, Lado]> = { b: [1, 'Left'], q: [-1, 'Right'], k: [-1, 'Right'] }

// --- espada do peão: na mão, e guardada na bainha da katana -----------------------------------------
function espadaNaMao(): Parte[] {
  const osso = 'RightHand'
  const z = 0.006
  // com as mãos (5/12), o cabo fica dentro da mão e a guarda logo depois dos dedos
  const x = (x: number) => x - 0.035
  return [
    { geo: cilindro(0.0105, 0.0105, 0.085, 8), papel: 'detalhe', osso, pos: [x(-0.3425), Y_MAO, z], rot: [0, 0, Math.PI / 2], camada: 'naMao' },
    { geo: esfera(0.017, 8, 6), papel: 'coroa', osso, pos: [x(-0.296), Y_MAO, z], camada: 'naMao' },
    { geo: caixa(0.014, 0.02, 0.096, 0.004), papel: 'coroa', osso, pos: [x(-0.39), Y_MAO, z], camada: 'naMao' },
    { geo: caixa(0.27, 0.008, 0.036, 0.003), papel: 'lamina', osso, pos: [x(-0.53), Y_MAO, z], camada: 'naMao' },
    { geo: new THREE.BoxGeometry(0.025, 0.008, 0.025), papel: 'lamina', osso, pos: [x(-0.664), Y_MAO, z], rot: [0, Math.PI / 4, 0], camada: 'naMao' },
  ]
}

// --- a kunai do peão (pedido do usuário, 29/11): uma em cada mão, e as duas guardadas em estojos nas coxas ----------
/** Uma kunai na mão do lado `s` (o braço direito vai pra -X): o anel no fim do cabo, o cabo enrolado com duas faixas e
 * a lâmina em folha, achatada, apontando pra frente do braço. */
function kunaiNaMao(s: 1 | -1, lado: Lado): Parte[] {
  const osso = `${lado}Hand`
  const z = 0.006
  // com as mãos (5/12), o cabo fica dentro da mão e a lâmina sai depois dos dedos
  const x = (x: number) => s * (x + 0.06)
  return [
    // o anel, mais grosso, e o cabo enrolado com três faixas
    { geo: new THREE.TorusGeometry(0.015, 0.0042, 6, 16), papel: 'coroa', osso, pos: [x(0.264), Y_MAO, z], camada: 'naMao' },
    { geo: cilindro(0.0075, 0.0075, 0.058, 8), papel: 'detalhe', osso, pos: [x(0.309), Y_MAO, z], rot: [0, 0, Math.PI / 2], camada: 'naMao' },
    ...[0.289, 0.309, 0.329].map((v): Parte => ({ geo: cilindro(0.0088, 0.0088, 0.005, 8), papel: 'coroa', osso, pos: [x(v), Y_MAO, z], rot: [0, 0, Math.PI / 2], camada: 'naMao' })),
    // a lâmina em folha, maior
    { geo: new THREE.OctahedronGeometry(0.02), papel: 'lamina', osso, pos: [x(0.384), Y_MAO, z], esc: [2.45, 0.36, 1.5], camada: 'naMao' },
  ]
}
const kunaisNasMaos = () => porLado(kunaiNaMao)

// --- a Ceifadora do peão (pedido do usuário, 12/12, da imagem dele): a foice na mão direita, a corrente enrolada no pulso
// e o aro atrás dele; guardada, enfiada no cinto do lado esquerdo (na linha da bainha da katana), com a corrente
// enrolada no cabo e o aro pendurado. As peças são as de pecas/ceifadora.ts, no referencial dela (o pé do cabo na origem,
// o cabo pra +X, a lâmina pra -Y) ----------------------------------------------------------------------------------

/** A foice na mão direita, como a espada: o pé do cabo no pulso, o cabo na mão ao longo do braço, e a lâmina curvando
 * pra frente (+Z, na pose de ligação), com o fio virado pro cabo. */
const CEIFADORA_NA_MAO = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, -1, 0)).setPosition(-0.3325, Y_MAO, 0.006)
/** O aro atrás do pulso, achatado contra ele. */
const ARO_NA_MAO = new THREE.Matrix4().compose(new THREE.Vector3(-0.302, Y_MAO, -0.036), new THREE.Quaternion(), new THREE.Vector3(0.8, 0.8, 0.8))

const pecasNaMatriz = (pecas: { geo: THREE.BufferGeometry; papel: Papel }[], matriz: THREE.Matrix4, osso: Osso, camada: Camada): Parte[] => pecas.map(({ geo, papel }) => ({ geo, papel, osso, pos: [0, 0, 0], matriz, camada }))

/** Os elos de uma corrente, juntos numa geometria só. */
function elosJuntos(matrizes: THREE.Matrix4[]): THREE.BufferGeometry {
  const elo = geometriaDoElo().index ? geometriaDoElo().toNonIndexed() : geometriaDoElo()
  const geos = matrizes.map((m) => elo.clone().applyMatrix4(m))
  for (const g of geos) g.deleteAttribute('uv')
  return mergeGeometries(geos) as THREE.BufferGeometry
}

function ceifadoraNaMao(): Parte[] {
  const pulso = elosEmEspiral(new THREE.Vector3(-0.316, Y_MAO, 0), new THREE.Vector3(1, 0, 0), 0.026, 2.2, 0.026)
  return [
    ...pecasNaMatriz(pecasDaCeifadora(), CEIFADORA_NA_MAO, 'RightHand', 'naMao'),
    { geo: elosJuntos(pulso), papel: 'coroa', osso: 'RightForeArm', pos: [0, 0, 0], matriz: new THREE.Matrix4(), camada: 'naMao' },
    ...pecasNaMatriz(pecasDoAro(), ARO_NA_MAO, 'RightForeArm', 'naMao'),
  ]
}

/** A Ceifadora guardada no cinto, do lado esquerdo, na linha da bainha da katana: a cabeça na frente do cinto, o cabo
 * descendo pra trás, a lâmina curvando pra fora e pra baixo, por fora da coxa; a corrente enrolada no pé do cabo e o aro
 * pendurado embaixo dele. */
function ceifadoraNaCintura(cabo: THREE.Vector3, ponta: THREE.Vector3): Parte[] {
  const rumo = cabo.clone().sub(ponta).normalize()
  const fora = new THREE.Vector3(1, -0.35, 0.15)
  const lamina = fora.addScaledVector(rumo, -fora.dot(rumo)).normalize()
  const y = lamina.clone().negate()
  const z = new THREE.Vector3().crossVectors(rumo, y)
  const cabeca = cabo.clone().add(new THREE.Vector3(0.022, 0.006, 0.004))
  const pe = cabeca.clone().addScaledVector(rumo, -CABO_DA_CEIFADORA)
  const foice = new THREE.Matrix4().makeBasis(rumo, y, z).setPosition(pe)
  const enrolada = elosEmEspiral(pe.clone().addScaledVector(rumo, 0.028), rumo, 0.017, 2.6, 0.034)
  const aro = new THREE.Matrix4().makeBasis(rumo.clone().negate(), z, y.clone().negate()).setPosition(pe.clone().addScaledVector(rumo, -0.04).add(new THREE.Vector3(0.012, 0, 0)))
  aro.multiply(new THREE.Matrix4().makeScale(0.8, 0.8, 0.8))
  return [
    ...pecasNaMatriz(pecasDaCeifadora(), foice, 'Hips', 'naBainha'),
    { geo: elosJuntos(enrolada), papel: 'coroa', osso: 'Hips', pos: [0, 0, 0], matriz: new THREE.Matrix4(), camada: 'naBainha' },
    ...pecasNaMatriz(pecasDoAro(), aro, 'Hips', 'naBainha'),
  ]
}

// --- o Nunchaku do peão (pedido do usuário, 14/12, da imagem dele; pecas/nunchaku.ts): dobrado, os dois
// bastões juntos no punho direito pelas pontas, saindo da mão como a espada, com a corrente fazendo a volta lá na
// frente; guardado, enfiado no cinto do lado esquerdo, na linha da bainha da katana, com a corrente em cima ------------

/** O nunchaku na mão direita: o punho fecha nas pontas dos dois bastões, lado a lado e centrados na pegada da espada, e
 * eles saem da mão (-X na pose de ligação) até os pés, com a corrente fazendo a volta lá embaixo, à vista. */
const NUNCHAKU_NA_MAO = new THREE.Matrix4().setPosition(-0.352 - BASTAO_DO_NUNCHAKU, Y_MAO, 0.006 - LADO_A_LADO / 2)

const nunchakuNaMao = (): Parte[] => pecasNaMatriz(pecasDoNunchakuDobrado(), NUNCHAKU_NA_MAO, 'RightHand', 'naMao')

/** O nunchaku guardado no cinto, do lado esquerdo: os pés (e a corrente) na boca da bainha da katana, um pouco pra fora
 * do quadril, e os bastões descendo pela linha dela. */
function nunchakuNaCintura(cabo: THREE.Vector3, ponta: THREE.Vector3): Parte[] {
  const rumo = ponta.clone().sub(cabo).normalize()
  const fora = new THREE.Vector3(1, 0, 0)
  const y = fora.addScaledVector(rumo, -fora.dot(rumo)).normalize()
  const z = new THREE.Vector3().crossVectors(rumo, y)
  const pe = cabo.clone().add(new THREE.Vector3(0.014, 0.012, 0))
  return pecasNaMatriz(pecasDoNunchakuDobrado(), new THREE.Matrix4().makeBasis(rumo, y, z).setPosition(pe), 'Hips', 'naBainha')
}

/** O nunchaku vestido: onde o primeiro bastão fica na mão (do referencial dele pro espaço do modelo, preso ao osso da
 * mão direita), pro golpe tirar o nunchaku solto de onde ele está. */
export interface NunchakuDoPeao {
  naMao: THREE.Matrix4
}

// --- os Moinhos Gêmeos, as tonfas da rainha (pedido do usuário, 14/12, da imagem dele; pecas/tonfa.ts): uma em cada mão, o cabo
// atravessando o punho e o bastão ao longo do antebraço, por fora (do lado do dedo mínimo), com a ponta curta passando
// da mão. Não têm onde guardar, como os cajados: ficam sempre na mão --------------------------------------------------

/** A tonfa na mão do lado `s`, no espaço do modelo (pose de ligação: os braços abertos, as palmas pra baixo e os
 * polegares pra frente, +Z): a ponta curta pra fora da mão, o cabo saindo do punho pra frente (o botão do lado do
 * polegar) e o bastão atrás do antebraço. */
export function matrizDaTonfaNaMao(s: 1 | -1): THREE.Matrix4 {
  const x = new THREE.Vector3(s, 0, 0)
  // o cabo desce (-Y do referencial) pra frente (+Z)
  const y = new THREE.Vector3(0, 0, -1)
  const z = new THREE.Vector3().crossVectors(x, y)
  // o meio do cabo na pegada; o antebraço é grosso, e o bastão fica por fora dele
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(s * 0.372, Y_MAO, 0.01 - (RAIO_DA_TONFA + CABO_DA_TONFA) / 2 - 0.006)
}

const tonfaNaMao = (s: 1 | -1, lado: Lado): Parte[] => pecasNaMatriz(pecasDaTonfa(), matrizDaTonfaNaMao(s), `${lado}Hand`, 'naMao')

/** A Ceifadora vestida: onde a foice fica na mão (do referencial dela pro espaço do modelo, preso ao osso da mão direita)
 * e o aro, pro golpe (combate/ceifadora.ts) tirar a foice solta de onde ela está. */
export interface CeifadoraDoPeao {
  naMao: THREE.Matrix4
  aroNaMao: THREE.Matrix4
}

/** As bolsas de kunai, uma em cada coxa (pedido do usuário, 29/11: bolsas próprias pra guardar as kunais): presas
 * por duas tiras de couro em volta da perna, a bolsa por fora com a tampa e a fivela, e a kunai guardada dentro, com o
 * cabo e o anel pra fora, um pouco inclinados pra fora (é por eles que o peão saca). */
function kunaisNasBolsas(): Parte[] {
  return porLado((s, lado) => {
    const osso = `${lado}UpLeg`
    const meioDaCoxa = s * 0.056
    const x = s * 0.104
    const inclina: [number, number, number] = [0, 0, -s * 0.18]
    return [
      // as tiras em volta da coxa, deitadas
      ...[0.232, 0.292].map((y): Parte => ({ geo: new THREE.TorusGeometry(0.047, 0.0045, 6, 18), papel: 'detalhe', osso, pos: [meioDaCoxa, y, 0], rot: [Math.PI / 2, 0, 0] })),
      // a bolsa, a tampa dobrada por cima e a fivela
      { geo: caixa(0.036, 0.094, 0.06, 0.009), papel: 'detalhe', osso, pos: [x + s * 0.003, 0.256, 0] },
      { geo: caixa(0.04, 0.024, 0.064, 0.006), papel: 'coroa', osso, pos: [x + s * 0.005, 0.302, 0] },
      { geo: caixa(0.008, 0.014, 0.016, 0.002), papel: 'coroa', osso, pos: [x + s * 0.018, 0.288, 0] },
      // a kunai guardada: o cabo e o anel saindo pela tampa
      { geo: cilindro(0.0068, 0.0068, 0.04, 8), papel: 'detalhe', osso, pos: [x + s * 0.004, 0.326, 0], rot: inclina, camada: 'naBainha' },
      { geo: cilindro(0.0082, 0.0082, 0.005, 8), papel: 'coroa', osso, pos: [x + s * 0.002, 0.316, 0], rot: inclina, camada: 'naBainha' },
      { geo: new THREE.TorusGeometry(0.012, 0.003, 6, 14), papel: 'coroa', osso, pos: [x + s * 0.01, 0.357, 0], rot: [0, Math.PI / 2, -s * 0.18], camada: 'naBainha' },
      // a bolsa leva mais de uma: o cabo e o anel de outra kunai, ao lado, que fica sempre (é arma de arremesso)
      { geo: cilindro(0.006, 0.006, 0.032, 8), papel: 'detalhe', osso, pos: [x - s * 0.002, 0.322, 0.016], rot: [0.2, 0, -s * 0.1] },
      { geo: new THREE.TorusGeometry(0.0105, 0.0028, 6, 14), papel: 'coroa', osso, pos: [x + s * 0.002, 0.346, 0.02], rot: [0, Math.PI / 2, -s * 0.1] },
    ]
  })
}

/** A bandoleira de kunais (pedido do usuário, 29/11: a kunai ficava escondida no peão): uma tira de couro atravessada no
 * peito, do ombro esquerdo ao quadril direito, com três kunais presas por presilhas douradas, de lâmina pra baixo. Fica
 * sempre à vista, de frente; as kunais que o peão saca e arremessa são as das bolsas das coxas. Com a couraça, vai por
 * cima dela. */
function kunaisNaBandoleira(comCouraca: boolean): Parte[] {
  const z = comCouraca ? 0.124 : 0.1
  const de = new THREE.Vector2(0.075, 0.61)
  const ate = new THREE.Vector2(-0.085, 0.35)
  const meio = de.clone().add(ate).multiplyScalar(0.5)
  const angulo = Math.atan2(ate.y - de.y, ate.x - de.x)
  const partes: Parte[] = [
    { geo: caixa(de.distanceTo(ate) + 0.02, 0.03, 0.009, 0.003), papel: 'detalhe', osso: TRONCO, pos: [meio.x, meio.y, z], rot: [0, 0, angulo] },
    // a fivela no meio
    { geo: caixa(0.022, 0.026, 0.012, 0.003), papel: 'coroa', osso: TRONCO, pos: [meio.x, meio.y, z + 0.003], rot: [0, 0, angulo] },
  ]
  for (const u of [0.22, 0.5, 0.78]) {
    if (Math.abs(u - 0.5) < 0.01) continue
    const ponto = de.clone().lerp(ate, u)
    const x = ponto.x
    const y = ponto.y
    const frente = z + 0.008
    partes.push(
      // a presilha prendendo o cabo na tira
      { geo: caixa(0.02, 0.008, 0.012, 0.002), papel: 'coroa', osso: TRONCO, pos: [x, y, frente] },
      // o anel em cima, o cabo e a lâmina pra baixo
      { geo: new THREE.TorusGeometry(0.012, 0.0034, 6, 14), papel: 'coroa', osso: TRONCO, pos: [x, y + 0.042, frente] },
      { geo: cilindro(0.0062, 0.0062, 0.044, 8), papel: 'detalhe', osso: TRONCO, pos: [x, y + 0.012, frente] },
      { geo: new THREE.OctahedronGeometry(0.02), papel: 'lamina', osso: TRONCO, pos: [x, y - 0.04, frente], esc: [1.3, 2.1, 0.34] },
    )
  }
  // a do meio, na fivela, maior
  partes.push(
    { geo: new THREE.TorusGeometry(0.013, 0.0036, 6, 14), papel: 'coroa', osso: TRONCO, pos: [meio.x, meio.y + 0.048, z + 0.012] },
    { geo: cilindro(0.0066, 0.0066, 0.046, 8), papel: 'detalhe', osso: TRONCO, pos: [meio.x, meio.y + 0.016, z + 0.012] },
    { geo: new THREE.OctahedronGeometry(0.021), papel: 'lamina', osso: TRONCO, pos: [meio.x, meio.y - 0.038, z + 0.012], esc: [1.35, 2.2, 0.34] },
  )
  return partes
}

/** A bainha segue a linha da bainha da katana: do cabo que sai dela até a ponta. */
function espadaNaBainha(cabo: THREE.Vector3, ponta: THREE.Vector3): Parte[] {
  const direcao = ponta.clone().sub(cabo).normalize()
  const guarda = cabo.clone().addScaledVector(direcao, 0.045)
  const comprimento = ponta.distanceTo(guarda)
  const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), direcao)
  const naLinha = (x: number, rotacao?: THREE.Euler) =>
    new THREE.Matrix4().compose(guarda.clone().addScaledVector(direcao, x), rotacao ? giro.clone().multiply(new THREE.Quaternion().setFromEuler(rotacao)) : giro, new THREE.Vector3(1, 1, 1))
  const deitado = new THREE.Euler(0, 0, Math.PI / 2)
  return [
    { geo: cilindro(0.0105, 0.0105, 0.085, 8), papel: 'detalhe', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(-0.0425, deitado), camada: 'naBainha' },
    { geo: esfera(0.017, 8, 6), papel: 'coroa', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(-0.09), camada: 'naBainha' },
    { geo: caixa(0.014, 0.02, 0.096, 0.004), papel: 'coroa', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(0) },
    { geo: caixa(comprimento, 0.022, 0.042, 0.008), papel: 'detalhe', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(comprimento / 2 + 0.006) },
    { geo: caixa(0.03, 0.026, 0.046, 0.006), papel: 'coroa', osso: 'Hips', pos: [0, 0, 0], matriz: naLinha(comprimento - 0.01) },
  ]
}

// --- a katana do peão (pedido do usuário, 30/11: "siga o padrão de uma katana") ----------------------------
// A do modelo era larga e afinava até a ponta, como uma cimitarra, com o cabo curto. Esta é feita em código, como a
// espada: a lâmina estreita, de largura quase igual, com a curva leve (sori) pro dorso e a ponta angulada (kissaki); a
// habaki, a tsuba redonda, o cabo longo (um terço da lâmina) trançado em losangos, o menuki e o kashira; e a saya curva,
// com o koiguchi, o kurikata, o sageo e o kojiri. Tudo nas cores da peça: a lâmina no aço, o trançado no detalhe, os
// losangos no corpo, os metais no dourado e a saya no detalhe.
//
// Num referencial próprio: x ao longo da lâmina (a guarda em 0, a ponta em +x, o cabo em -x), y pro dorso (o fio fica
// em -y) e z a grossura. A base (`BaseDaKatana`) leva isso pra mão ou pra linha da bainha.
const KATANA = { lamina: 0.28, largura: 0.02, grossura: 0.0045, sori: 0.014, cabo: 0.115 }

interface BaseDaKatana {
  origem: THREE.Vector3
  /** Ao longo da lâmina, pro dorso e a grossura. */
  rumo: THREE.Vector3
  dorso: THREE.Vector3
}

const matrizDaBase = (base: BaseDaKatana) => {
  const lado = new THREE.Vector3().crossVectors(base.rumo, base.dorso).normalize()
  return new THREE.Matrix4().makeBasis(base.rumo, base.dorso, lado).setPosition(base.origem)
}

/** A curva da lâmina (e da saya): quanto ela sobe pro dorso em cada ponto do comprimento. */
const sori = (u: number, comprimento: number, quanto = KATANA.sori) => quanto * (Math.max(0, u) / comprimento) ** 2

/** O contorno da lâmina: o dorso até a ponta, a ponta angulada descendo até o fio e o fio de volta. */
function geometriaDaLamina(): THREE.BufferGeometry {
  const L = KATANA.lamina
  const meia = KATANA.largura / 2
  const pontos: THREE.Vector2[] = []
  for (let i = 0; i <= 14; i++) {
    const u = 0.01 + ((L - 0.01) * i) / 14
    pontos.push(new THREE.Vector2(u, meia + sori(u, L)))
  }
  const yokote = L * 0.86
  for (let i = 1; i <= 7; i++) {
    const k = i / 7
    const u = L - (L - yokote) * k
    const dorso = meia + sori(u, L)
    const fio = -meia + sori(u, L)
    pontos.push(new THREE.Vector2(u, dorso + (fio - dorso) * (1 - (1 - k) ** 2)))
  }
  for (let i = 1; i <= 14; i++) {
    const u = yokote - ((yokote - 0.01) * i) / 14
    pontos.push(new THREE.Vector2(u, -meia + sori(u, L)))
  }
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pontos), { depth: KATANA.grossura, bevelEnabled: false })
  geo.translate(0, 0, -KATANA.grossura / 2)
  return geo
}

/** Um cilindro deitado ao longo de x (o eixo da katana), achatado na grossura. */
const deitado = (raio1: number, raio2: number, comprimento: number, x: number, achata = 0.78, lados = 14) => {
  const geo = cilindro(raio1, raio2, comprimento, lados)
  geo.rotateZ(Math.PI / 2)
  geo.scale(1, 1, achata)
  geo.translate(x, 0, 0)
  return geo
}

/** O cabo e a guarda (o que fica pra fora da bainha), no referencial da katana. */
function caboDaKatana(): { geo: THREE.BufferGeometry; papel: Papel }[] {
  const C = KATANA.cabo
  const partes: { geo: THREE.BufferGeometry; papel: Papel }[] = [
    // a tsuba, redonda e um pouco oval, e o fuchi, o anel do cabo
    { geo: deitado(0.027, 0.027, 0.005, -0.0025, 0.82, 20), papel: 'coroa' },
    { geo: deitado(0.0135, 0.0135, 0.008, -0.009), papel: 'coroa' },
    // o cabo trançado e o kashira na ponta
    { geo: deitado(0.0125, 0.0118, C - 0.021, -(0.013 + (C - 0.021) / 2)), papel: 'detalhe' },
    { geo: deitado(0.0128, 0.0112, 0.008, -C + 0.004), papel: 'coroa' },
  ]
  // os losangos do trançado, dos dois lados (a pele clara aparecendo entre as fitas)
  for (let i = 0; i < 6; i++) {
    for (const lado of [1, -1]) {
      const geo = new THREE.OctahedronGeometry(1, 0)
      geo.scale(0.0075, 0.0072, 0.0016)
      geo.translate(-0.021 - i * 0.0155, 0, lado * 0.0094)
      partes.push({ geo, papel: 'armadura' })
    }
  }
  // o menuki, o enfeite no meio do cabo
  const menuki = caixa(0.013, 0.006, 0.003, 0.0012)
  menuki.translate(-0.058, 0, 0.0108)
  partes.push({ geo: menuki, papel: 'coroa' })
  return partes
}

/** A lâmina e a habaki, no referencial da katana. */
function laminaDaKatana(): { geo: THREE.BufferGeometry; papel: Papel }[] {
  const habaki = caixa(0.012, KATANA.largura + 0.006, KATANA.grossura + 0.004, 0.0015)
  habaki.translate(0.006, 0, 0)
  return [
    { geo: geometriaDaLamina(), papel: 'lamina' },
    { geo: habaki, papel: 'coroa' },
  ]
}

/** A saya: curva como a lâmina, de ponta arredondada, com o koiguchi na boca, o kurikata, o sageo e o kojiri. */
function sayaDaKatana(comprimento: number): { geo: THREE.BufferGeometry; papel: Papel }[] {
  const meia = 0.0125
  const pontos: THREE.Vector2[] = []
  for (let i = 0; i <= 12; i++) {
    const u = ((comprimento - meia) * i) / 12
    pontos.push(new THREE.Vector2(u, meia + sori(u, comprimento, KATANA.sori * 1.1)))
  }
  const fimDorso = sori(comprimento - meia, comprimento, KATANA.sori * 1.1)
  for (let i = 1; i < 8; i++) {
    const a = Math.PI / 2 - (Math.PI * i) / 8
    pontos.push(new THREE.Vector2(comprimento - meia + Math.cos(a) * meia, fimDorso + Math.sin(a) * meia))
  }
  for (let i = 12; i >= 0; i--) {
    const u = ((comprimento - meia) * i) / 12
    pontos.push(new THREE.Vector2(u, -meia + sori(u, comprimento, KATANA.sori * 1.1)))
  }
  const grossura = 0.015
  const saya = new THREE.ExtrudeGeometry(new THREE.Shape(pontos), { depth: grossura - 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 6 })
  saya.translate(0, 0, -(grossura - 0.003) / 2)
  const koiguchi = caixa(0.01, 0.029, grossura + 0.003, 0.002)
  koiguchi.translate(0.005, 0, 0)
  const kurikata = caixa(0.01, 0.007, 0.007, 0.002)
  kurikata.translate(0.06, sori(0.06, comprimento), grossura / 2 + 0.003)
  const ponta = comprimento - 0.008
  const kojiri = caixa(0.016, 0.028, grossura + 0.003, 0.003)
  kojiri.translate(ponta, sori(ponta, comprimento, KATANA.sori * 1.1), 0)
  // o sageo: o cordão preso no kurikata, caindo num laço
  const cordao = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 0.002, grossura / 2 + 0.006),
      new THREE.Vector3(0.075, -0.022, grossura / 2 + 0.012),
      new THREE.Vector3(0.1, -0.034, grossura / 2 + 0.009),
      new THREE.Vector3(0.13, -0.026, grossura / 2 + 0.004),
    ]),
    16,
    0.0022,
    5,
  )
  return [
    { geo: saya, papel: 'detalhe' },
    { geo: koiguchi, papel: 'coroa' },
    { geo: kurikata, papel: 'coroa' },
    { geo: kojiri, papel: 'coroa' },
    { geo: cordao, papel: 'brilho' },
  ]
}

/** As peças da katana como partes presas a um osso, levadas pela base. */
const naBase = (pecas: { geo: THREE.BufferGeometry; papel: Papel }[], osso: string, base: BaseDaKatana, camada?: Camada): Parte[] =>
  pecas.map(({ geo, papel }) => ({ geo, papel, osso, pos: [0, 0, 0], matriz: matrizDaBase(base), camada }))

/** Onde a katana do modelo ficava na mão (a guarda, o rumo da lâmina e o dorso), pra nova ficar na mesma pegada dos
 * clipes. Lê a pose de ligação da lâmina e do cabo do modelo. */
function baseDaKatanaNaMao(malhas: THREE.SkinnedMesh[]): BaseDaKatana | null {
  const pontos = (material: string) => {
    const malha = malhas.find((m) => m.userData.material === material)
    if (!malha) return []
    const p = malha.geometry.attributes.position
    return Array.from({ length: p.count }, (_, i) => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)))
  }
  const cabo = pontos('EspadaCabo')
  const lamina = pontos('EspadaLamina')
  if (!cabo.length || !lamina.length) return null
  const meioDoCabo = cabo.reduce((soma, p) => soma.add(p), new THREE.Vector3()).divideScalar(cabo.length)
  const ponta = lamina.reduce((longe, p) => (p.distanceTo(meioDoCabo) > longe.distanceTo(meioDoCabo) ? p : longe))
  const rumo = ponta.clone().sub(meioDoCabo).normalize()
  const guarda = meioDoCabo.clone().addScaledVector(rumo, Math.max(...cabo.map((p) => p.clone().sub(meioDoCabo).dot(rumo))))
  // o dorso pra cima (no braço aberto), como a lâmina do modelo
  const dorso = new THREE.Vector3(0, 1, 0).addScaledVector(rumo, -rumo.y).normalize()
  return { origem: guarda, rumo, dorso }
}

/** A katana na mão direita: a lâmina, a habaki e o cabo. */
function katanaNaMao(base: BaseDaKatana): Parte[] {
  return naBase([...laminaDaKatana(), ...caboDaKatana()], 'RightHand', base, 'naMao')
}

/** A katana guardada, na linha da bainha (bainha.ts): a saya da boca até a ponta, com o dorso pra baixo (no obi a
 * katana vai de fio pra cima), e o cabo pra fora da boca. */
function katanaNaBainha(linha: LinhaDaBainha, comprimento: number): Parte[] {
  const base = baseNaBainha(linha)
  return [...naBase(sayaDaKatana(comprimento), 'Hips', base), ...naBase(caboDaKatana(), 'Hips', base, 'naBainha')]
}

function baseNaBainha(linha: LinhaDaBainha): BaseDaKatana {
  const dorso = new THREE.Vector3(0, -1, 0).addScaledVector(linha.rumo, linha.rumo.y).normalize()
  return { origem: linha.boca.clone(), rumo: linha.rumo.clone(), dorso }
}

/**
 * Onde a katana do peão fica, no espaço do modelo (o da pose de ligação): na mão (presa ao osso da mão direita) e
 * guardada (a boca da saya, presa ao quadril), no referencial da katana (x ao longo da lâmina, a guarda em 0; y pro
 * dorso). O iaido do retalhamento (combate/iaido.ts) leva a mão até o cabo guardado e tira a lâmina pela curva da saya
 * (`raioDaCurva`, o raio do círculo que o sori acompanha).
 */
export interface KatanaDoPeao {
  naMao: THREE.Matrix4
  naBainha: THREE.Matrix4
  lamina: number
  raioDaCurva: number
  cabo: number
}

let katanaSoltaPronta: Map<Papel, THREE.BufferGeometry> | null = null

/** A katana inteira (a lâmina, a habaki e o cabo) fora do esqueleto, no referencial dela, nas cores da peça: a que gira
 * na mão no fim do retalhamento. As geometrias são feitas uma vez (juntas por papel); os materiais são os da peça. */
export function katanaSolta(materiais: MateriaisDaPeca): THREE.Group {
  if (!katanaSoltaPronta) {
    const porPapel = new Map<Papel, THREE.BufferGeometry[]>()
    for (const { geo, papel } of [...laminaDaKatana(), ...caboDaKatana()]) {
      const lista = porPapel.get(papel) ?? []
      lista.push(geo.index ? geo.toNonIndexed() : geo)
      porPapel.set(papel, lista)
    }
    katanaSoltaPronta = new Map()
    for (const [papel, geos] of porPapel) {
      for (const geo of geos) geo.deleteAttribute('uv')
      const junta = mergeGeometries(geos)
      if (junta) katanaSoltaPronta.set(papel, junta)
    }
  }
  const grupo = new THREE.Group()
  for (const [papel, geo] of katanaSoltaPronta) {
    const malha = new THREE.Mesh(geo, materiais[papel])
    malha.castShadow = true
    grupo.add(malha)
  }
  return grupo
}

// --- montaria do cavalo -----------------------------------------------------------------------------
const MONTARIA: Record<string, Record<string, () => Parte[]>> = {
  cavalo: {
    armadura: () => [
      { geo: caixa(0.184, 0.11, 0.42, 0.02), papel: 'armadura', osso: 'Cavalo', pos: [0, 0.395, 0] },
      { geo: caixa(0.188, 0.014, 0.424, 0.004), papel: 'coroa', osso: 'Cavalo', pos: [0, 0.345, 0] },
      { geo: caixa(0.188, 0.014, 0.424, 0.004), papel: 'coroa', osso: 'Cavalo', pos: [0, 0.446, 0] },
      { geo: caixa(0.17, 0.12, 0.026, 0.01), papel: 'detalhe', osso: 'Cavalo', pos: [0, 0.4, 0.236] },
      { geo: esfera(0.02), papel: 'brilho', osso: 'Cavalo', pos: [0, 0.405, 0.252] },
    ],
  },
  sela: {
    guerra: () => [
      { geo: caixa(0.21, 0.012, 0.19, 0.004), papel: 'detalhe', osso: 'Cavalo', pos: [0, 0.487, -0.015] },
      ...[1, -1].map((s): Parte => ({ geo: caixa(0.012, 0.075, 0.17, 0.004), papel: 'detalhe', osso: 'Cavalo', pos: [s * 0.104, 0.452, -0.015] })),
      { geo: caixa(0.12, 0.028, 0.13, 0.01), papel: 'armadura', osso: 'Cavalo', pos: [0, 0.505, -0.015] },
      { geo: caixa(0.13, 0.062, 0.022, 0.008), papel: 'coroa', osso: 'Cavalo', pos: [0, 0.53, -0.086] },
      { geo: caixa(0.09, 0.05, 0.022, 0.008), papel: 'coroa', osso: 'Cavalo', pos: [0, 0.524, 0.056] },
      ...[1, -1].map((s): Parte => ({ geo: caixa(0.012, 0.034, 0.038, 0.004), papel: 'coroa', osso: 'Cavalo', pos: [s * 0.118, 0.395, -0.01] })),
    ],
  },
  cabresto: {
    // a cabeça do cavalo desce do alto do pescoço até o focinho, inclinada uns 30 graus
    guerra: () => [
      { geo: cilindro(0.05, 0.05, 0.022, 10), papel: 'detalhe', osso: 'Pescoco', pos: [0, 0.618, 0.44], rot: [2.07, 0, 0] },
      { geo: cilindro(0.052, 0.052, 0.02, 10), papel: 'detalhe', osso: 'Pescoco', pos: [0, 0.682, 0.35], rot: [2.07, 0, 0] },
      { geo: caixa(0.062, 0.012, 0.13, 0.005), papel: 'armadura', osso: 'Pescoco', pos: [0, 0.69, 0.405], rot: [0.5, 0, 0] },
      { geo: esfera(0.014), papel: 'brilho', osso: 'Pescoco', pos: [0, 0.703, 0.39] },
    ],
  },
}

// --- o que some do modelo quando uma parte nova entra no lugar --------------------------------------
interface Vertice {
  material: string
  osso: string
  x: number
  y: number
  z: number
}
type Esconder = (v: Vertice) => boolean

const ESCONDER: Record<string, Esconder> = {
  // as ombreiras redondas do modelo
  ombros: (v) => v.material === 'Detalhe' && /^(Left|Right)Arm$/.test(v.osso) && Math.abs(v.x) < 0.16,
  // o cajado do modelo: tudo que segue o antebraço e não é o próprio antebraço
  cajado: (v) => {
    if (!/ForeArm|Hand/.test(v.osso)) return false
    const x = Math.abs(v.x)
    const noAntebraco = x >= 0.22 && x <= 0.36 && Math.abs(v.z) <= 0.036 && v.y >= 0.53 && v.y <= 0.6
    return !noAntebraco
  },
  sela: (v) => v.material === 'Detalhe' && v.osso === 'Cavalo',
  // o visor que brilha na cara da torre, sob o que cobre o rosto (atravessava as lentes da máscara); a joia da coroa da
  // rainha, atrás da cabeça, fica
  rosto: (v) => v.material === 'Brilho' && v.osso === 'Head' && v.z > 0.05,
}
/** O lado do tronco do modelo: o cone do anel de 0,31 (no quadril) ao de 0,61 (no peito), no corpo ou no detalhe (a
 * túnica do bispo, da rainha e do rei). Preso só nos dois anéis, cada face vira uma corda reta quando o peito se curva,
 * e a corda passa pela frente do peito da armadura (preso com o peso misturado, o `TRONCO`, que segue a curva): uns 3 cm
 * no andar, 4 na corrida e 7 a 8 na reverência e no sacrifício (medido, 25/12). */
const ladoDoTronco: Esconder = (v) =>
  (v.material === 'Corpo' || v.material === 'Detalhe') && (v.osso === 'Hips' || v.osso === 'Spine2') && v.y > 0.305 && v.y < 0.615 && Math.abs(Math.hypot(v.x, v.z) - raioDoTronco(v.y)) < 0.004
/** Em quantas partes cada lado de cada triângulo do lado do tronco é dividido. */
const DIVISOES_DO_TRONCO = 10

/** Refaz o lado do tronco do modelo (`ladoDoTronco`) debaixo de uma couraça: cada triângulo que liga os dois anéis (as
 * tampas, com os vértices num anel só, ficam como estão) vira uma grade fina no mesmo lugar, com a mesma normal e o
 * mesmo uv, presa com o peso misturado do `TRONCO`. Assim o corpo se curva junto com o peito da armadura e fica sempre
 * a folga dele por dentro, e onde a roupa tem fresta (a camisa, as abas) o corpo continua lá. Os anéis não mudam: a
 * emenda com as tampas fica fechada. */
function refazerOLadoDoTronco(malha: THREE.SkinnedMesh) {
  const { dentro, fora } = separarTriangulos(malha, [ladoDoTronco])
  const geo = malha.geometry
  const posicoes = geo.attributes.position
  const ficam = [...fora]
  const lados: number[] = []
  for (let t = 0; t < dentro.length; t += 3) {
    const triangulo = [dentro[t], dentro[t + 1], dentro[t + 2]]
    const ys = triangulo.map((i) => posicoes.getY(i))
    ;(Math.max(...ys) - Math.min(...ys) > 0.1 ? lados : ficam).push(...triangulo)
  }
  const nomes = malha.skeleton.bones.map(nomeDoOsso)
  const [quadril, peito] = [nomes.indexOf('Hips'), nomes.indexOf('Spine2')]
  if (lados.length === 0 || quadril < 0 || peito < 0) return
  const L = DIVISOES_DO_TRONCO
  const porTriangulo = ((L + 1) * (L + 2)) / 2
  const antes = posicoes.count
  const total = antes + (lados.length / 3) * porTriangulo
  // os atributos com espaço pros vértices novos, com os de antes copiados
  const nova = geo.clone()
  const atributos = Object.entries(geo.attributes).map(([nome, velho]) => {
    const Tipo = velho.array.constructor as new (n: number) => THREE.TypedArray
    const novo = new THREE.BufferAttribute(new Tipo(total * velho.itemSize), velho.itemSize, velho.normalized)
    for (let i = 0; i < antes; i++) for (let c = 0; c < velho.itemSize; c++) novo.setComponent(i, c, velho.getComponent(i, c))
    nova.setAttribute(nome, novo)
    return { nome, velho, novo }
  })
  let proximo = antes
  for (let t = 0; t < lados.length; t += 3) {
    const [a, b, c] = [lados[t], lados[t + 1], lados[t + 2]]
    const id = (i: number, j: number) => proximo + (i * (2 * L + 3 - i)) / 2 + j
    for (let i = 0; i <= L; i++) {
      for (let j = 0; j <= L - i; j++) {
        const [pa, pb, pc] = [1 - (i + j) / L, i / L, j / L]
        const v = id(i, j)
        for (const { nome, velho, novo } of atributos) {
          if (nome === 'skinIndex' || nome === 'skinWeight') continue
          for (let k = 0; k < velho.itemSize; k++) novo.setComponent(v, k, pa * velho.getComponent(a, k) + pb * velho.getComponent(b, k) + pc * velho.getComponent(c, k))
        }
        const y = pa * posicoes.getY(a) + pb * posicoes.getY(b) + pc * posicoes.getY(c)
        const w = THREE.MathUtils.clamp((y - 0.31) / (0.61 - 0.31), 0, 1)
        for (const { nome, novo } of atributos) {
          if (nome === 'skinIndex') novo.setXYZW(v, quadril, peito, 0, 0)
          if (nome === 'skinWeight') novo.setXYZW(v, 1 - w, w, 0, 0)
        }
      }
    }
    // os triângulos pequenos, na mesma volta do grande (a, b, c)
    for (let i = 0; i < L; i++) {
      for (let j = 0; j < L - i; j++) {
        ficam.push(id(i, j), id(i + 1, j), id(i, j + 1))
        if (j < L - i - 1) ficam.push(id(i + 1, j), id(i + 1, j + 1), id(i, j + 1))
      }
    }
    proximo += porTriangulo
  }
  const normais = nova.attributes.normal
  if (normais) for (let i = antes; i < total; i++) {
    const n = new THREE.Vector3().fromBufferAttribute(normais, i).normalize()
    normais.setXYZ(i, n.x, n.y, n.z)
  }
  nova.setIndex(ficam)
  nova.computeBoundingSphere()
  malha.geometry = daPeca(nova)
}

/** Os da cabeça que cobrem o rosto. */
const COBREM_O_ROSTO = new Set(['serpente', 'lunar', 'peste', 'steampunk', 'assassino', 'templario', 'paladino', 'gatuno', 'coringa'])

// --- montagem ------------------------------------------------------------------------------------
const nomeDoOsso = (osso: THREE.Bone) => osso.name.replace(/^mixamorig:?/, '')

/** O índice de cada osso pelo nome, feito uma vez por peça (procurar o nome em todos os ossos a cada vértice era o que
 * mais pesava ao vestir no celular). Com nomes repetidos, vale o primeiro, como no `findIndex`. */
function indicesDosOssos(corpo: THREE.SkinnedMesh): (nome: string) => number {
  const indices = new Map<string, number>()
  corpo.skeleton.bones.forEach((osso, i) => {
    const nome = nomeDoOsso(osso)
    if (!indices.has(nome)) indices.set(nome, i)
  })
  return (nome) => indices.get(nome) ?? -1
}

function matrizDaParte(parte: Parte): THREE.Matrix4 {
  if (parte.matriz) return parte.matriz
  const [rx, ry, rz] = parte.rot ?? [0, 0, 0]
  const [ex, ey, ez] = parte.esc ?? [1, 1, 1]
  return new THREE.Matrix4().compose(new THREE.Vector3(...parte.pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(ex, ey, ez))
}

/** O passo, na altura, dos triângulos de uma parte presa no `TRONCO`: com o peso misturado, cada vértice se curva com o
 * peito, mas um triângulo alto fica reto entre os cantos (uma corda) e passa pelo lado do tronco refeito
 * (`refazerOLadoDoTronco`), que se curva. Com 3 cm, a corda que sobra fica abaixo de meio milímetro no andar. */
const PASSO_NO_TRONCO = 0.03
/** O máximo de partes em que um lado de um triângulo é dividido. */
const DIVISOES_NA_ALTURA = 10

/** Divide em L × L cada triângulo mais alto que o `passo` (L pela altura dele); os baixos ficam como estão. A beira entre
 * dois triângulos divididos de jeitos diferentes fica com pontos diferentes dos dois lados, mas todos na mesma curva da
 * pele, então a fresta é do tamanho da corda de um passo. Os atributos vão pelo meio (as normais, normalizadas). Sai sem
 * índice, como as partes ficam pra serem juntadas. */
function dividirNaAltura(geo: THREE.BufferGeometry, passo: number): THREE.BufferGeometry {
  const posicoes = geo.attributes.position
  const lista = geo.index?.array
  const quantos = lista ? lista.length : posicoes.count
  const indice = (k: number) => (lista ? lista[k] : k)
  const divisoes = new Uint8Array(quantos / 3)
  let total = 0
  for (let t = 0; t < divisoes.length; t++) {
    const [ya, yb, yc] = [posicoes.getY(indice(t * 3)), posicoes.getY(indice(t * 3 + 1)), posicoes.getY(indice(t * 3 + 2))]
    const alto = Math.max(ya, yb, yc) - Math.min(ya, yb, yc)
    divisoes[t] = Math.min(DIVISOES_NA_ALTURA, Math.max(1, Math.ceil(alto / passo - 1e-6)))
    total += divisoes[t] * divisoes[t]
  }
  if (total === divisoes.length) return geo
  const atributos = Object.entries(geo.attributes).map(([nome, velho]) => ({
    normal: nome === 'normal',
    velho,
    tamanho: velho.itemSize,
    valores: new Float32Array(total * 3 * velho.itemSize),
  }))
  let v = 0
  const vertice = (a: number, b: number, c: number, pa: number, pb: number, pc: number) => {
    for (const { normal, velho, tamanho, valores } of atributos) {
      let comprimento = 0
      for (let k = 0; k < tamanho; k++) {
        const x = pa * velho.getComponent(a, k) + pb * velho.getComponent(b, k) + pc * velho.getComponent(c, k)
        valores[v * tamanho + k] = x
        comprimento += x * x
      }
      if (normal && comprimento > 0) for (let k = 0; k < tamanho; k++) valores[v * tamanho + k] /= Math.sqrt(comprimento)
    }
    v++
  }
  for (let t = 0; t < divisoes.length; t++) {
    const [a, b, c] = [indice(t * 3), indice(t * 3 + 1), indice(t * 3 + 2)]
    const L = divisoes[t]
    const canto = (i: number, j: number) => vertice(a, b, c, 1 - (i + j) / L, i / L, j / L)
    for (let i = 0; i < L; i++) {
      for (let j = 0; j < L - i; j++) {
        canto(i, j)
        canto(i + 1, j)
        canto(i, j + 1)
        if (j < L - i - 1) {
          canto(i + 1, j)
          canto(i + 1, j + 1)
          canto(i, j + 1)
        }
      }
    }
  }
  const nova = new THREE.BufferGeometry()
  for (const [nome, velho] of Object.entries(geo.attributes)) {
    const { valores } = atributos.find((x) => x.velho === velho)!
    nova.setAttribute(nome, new THREE.BufferAttribute(valores, velho.itemSize))
  }
  return nova
}

/** Geometria da parte no espaço do modelo, com os ossos que cada vértice segue. */
/** Com índice (pedido do usuário, 26/12: o jogo pesado). A forma que já vem com ele (o tubo, a esfera, o cone) divide
 * cada vértice entre os triângulos em volta, e a placa de vídeo passa cada um uma vez só pela pele dos ossos, no desenho
 * e na sombra. Juntar tirando o índice (`toNonIndexed`, como era) dava três vértices por triângulo: o peão de Paladino
 * tinha 433 mil, e o tabuleiro vestido passava de 5 milhões por quadro. A que vem sem (a placa) ganha o índice em ordem,
 * pra juntar com as outras. A geometria é a cópia desta peça (`geometriaComOssos`), não a guardada. */
function comIndice(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.index) return geo
  const vertices = geo.attributes.position.count
  const lista = vertices > 65535 ? new Uint32Array(vertices) : new Uint16Array(vertices)
  for (let i = 0; i < vertices; i++) lista[i] = i
  geo.setIndex(new THREE.BufferAttribute(lista, 1))
  return geo
}

function geometriaComOssos(parte: Parte, indiceDoOsso: (nome: string) => number): THREE.BufferGeometry | null {
  // os ossos da parte, procurados uma vez (e não a cada vértice)
  const osso = parte.osso
  const a = indiceDoOsso(typeof osso === 'string' ? osso : osso.baixo)
  const b = typeof osso === 'string' ? -1 : indiceDoOsso(osso.alto)
  if (a < 0 || (typeof osso !== 'string' && b < 0)) return null
  // a cópia simples (ver `forma`): o `clone` de uma forma do three.js montaria uma forma padrão antes
  let geo = new THREE.BufferGeometry().copy(parte.geo)
  geo.applyMatrix4(matrizDaParte(parte))
  geo.deleteAttribute('uv')
  // no tronco, os triângulos altos divididos, pra se curvarem com o peito (`PASSO_NO_TRONCO`)
  if (typeof osso !== 'string' && osso.baixo === 'Hips' && osso.alto === 'Spine2') geo = dividirNaAltura(geo, PASSO_NO_TRONCO)
  const posicoes = geo.attributes.position
  const indices = new Uint16Array(posicoes.count * 4)
  const pesos = new Float32Array(posicoes.count * 4)
  for (let i = 0; i < posicoes.count; i++) {
    indices[i * 4] = a
    if (typeof osso === 'string') {
      pesos[i * 4] = 1
    } else {
      const t = THREE.MathUtils.clamp((posicoes.getY(i) - osso.y0) / (osso.y1 - osso.y0), 0, 1)
      indices[i * 4 + 1] = b
      pesos[i * 4] = 1 - t
      pesos[i * 4 + 1] = t
    }
  }
  // o array já é do tipo certo: o Uint16BufferAttribute copiaria de novo
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(indices, 4))
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(pesos, 4))
  return geo
}

/** Os triângulos da malha cujos três vértices seguem alguma das regras (`dentro`) e os outros (`fora`). */
function separarTriangulos(malha: THREE.SkinnedMesh, regras: Esconder[]): { dentro: number[]; fora: number[] } {
  const geo = malha.geometry
  const posicoes = geo.attributes.position
  const ossos = geo.attributes.skinIndex
  const pesos = geo.attributes.skinWeight
  const material = malha.userData.material as string
  const nomes = malha.skeleton.bones.map(nomeDoOsso)
  const segue = new Uint8Array(posicoes.count)
  for (let i = 0; i < posicoes.count; i++) {
    let melhor = 0
    for (let k = 1; k < 4; k++) if (pesos.getComponent(i, k) > pesos.getComponent(i, melhor)) melhor = k
    const vertice = { material, osso: nomes[ossos.getComponent(i, melhor)], x: posicoes.getX(i), y: posicoes.getY(i), z: posicoes.getZ(i) }
    if (regras.some((regra) => regra(vertice))) segue[i] = 1
  }
  const original = geo.index ? Array.from(geo.index.array) : Array.from({ length: posicoes.count }, (_, i) => i)
  const dentro: number[] = []
  const fora: number[] = []
  for (let t = 0; t < original.length; t += 3) {
    const [a, b, c] = [original[t], original[t + 1], original[t + 2]]
    ;(segue[a] && segue[b] && segue[c] ? dentro : fora).push(a, b, c)
  }
  return { dentro, fora }
}

/** Tira do modelo os triângulos que a regra manda esconder. A geometria é clonada: as outras peças do mesmo tipo
 * dividem a original. */
function esconderNaMalha(malha: THREE.SkinnedMesh, regras: Esconder[]) {
  const { dentro, fora } = separarTriangulos(malha, regras)
  if (dentro.length === 0) return
  const nova = malha.geometry.clone()
  nova.setIndex(fora)
  malha.geometry = daPeca(nova)
}

/** Tira do modelo o que segue a regra e põe numa malha com esqueleto própria (`nome`), no mesmo lugar e com os mesmos
 * ossos: o cajado de sempre, que precisa sumir sozinho (vai pras costas). A malha nova guarda a marca do material, pra
 * promoção ainda achar o cajado nela (`cajadoQueVoa`). */
function separarDoModelo(malhas: THREE.SkinnedMesh[], regra: Esconder, nome: string): THREE.SkinnedMesh[] {
  const separadas: THREE.SkinnedMesh[] = []
  for (const malha of malhas) {
    const { dentro, fora } = separarTriangulos(malha, [regra])
    if (dentro.length === 0 || !malha.parent) continue
    const geo = new THREE.BufferGeometry()
    for (const atributo of Object.keys(malha.geometry.attributes)) geo.setAttribute(atributo, malha.geometry.getAttribute(atributo))
    geo.setIndex(dentro)
    const parte = new THREE.SkinnedMesh(geo, malha.material)
    parte.name = nome
    parte.userData.material = malha.userData.material
    parte.castShadow = malha.castShadow
    parte.receiveShadow = malha.receiveShadow
    parte.frustumCulled = false
    parte.position.copy(malha.position)
    parte.quaternion.copy(malha.quaternion)
    parte.scale.copy(malha.scale)
    parte.bind(malha.skeleton, malha.bindMatrix)
    malha.parent.add(parte)
    const semEla = malha.geometry.clone()
    semEla.setIndex(fora)
    malha.geometry = daPeca(semEla)
    separadas.push(parte)
  }
  return separadas
}

/** O que do modelo segue a regra, como malha comum e parada: é o que vai pro expositor quando o equipamento é o que já
 * vem no modelo, como a katana e os cajados. */
function pedacoDoModelo(grupo: THREE.Object3D, regra: Esconder): THREE.Group {
  const pedaco = new THREE.Group()
  grupo.traverse((filho) => {
    if (!(filho instanceof THREE.SkinnedMesh) || typeof filho.userData.material !== 'string') return
    const { dentro } = separarTriangulos(filho, [regra])
    if (dentro.length === 0) return
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', filho.geometry.attributes.position)
    geo.setAttribute('normal', filho.geometry.attributes.normal)
    geo.setIndex(dentro)
    // só os pontos do pedaço: com a malha inteira, a medida do expositor seria a do corpo todo
    pedaco.add(new THREE.Mesh(geo.toNonIndexed(), filho.material))
  })
  return pedaco
}

/** Pontos da bainha e do cabo da katana no espaço do modelo, pra espada nova seguir a mesma linha. */
function linhaDaBainha(malhas: THREE.SkinnedMesh[]): { cabo: THREE.Vector3; ponta: THREE.Vector3 } | null {
  const pontos = (material: string) => {
    const malha = malhas.find((m) => m.userData.material === material)
    if (!malha) return []
    const p = malha.geometry.attributes.position
    return Array.from({ length: p.count }, (_, i) => new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)))
  }
  const doCabo = pontos('CaboBainha')
  const daBainha = pontos('BainhaKatana')
  if (!doCabo.length || !daBainha.length) return null
  const cabo = doCabo.reduce((soma, p) => soma.add(p), new THREE.Vector3()).divideScalar(doCabo.length)
  const ponta = daBainha.reduce((longe, p) => (p.distanceTo(cabo) > longe.distanceTo(cabo) ? p : longe))
  return { cabo, ponta }
}

/** A peça sozinha pra vitrine da Personalização: `atualizar` roda a cada quadro, com o tempo desde o anterior. */
export interface VitrineDaPeca {
  grupo: THREE.Group
  atualizar: (delta: number) => void
}

export interface EspadaDoPeao {
  naMao: THREE.Object3D[]
  naBainha: THREE.Object3D[]
  fora: boolean
  semLamina?: boolean
}

/**
 * Veste a peça montada do modelo (o grupo de buildPecaRPG) com o que a pessoa escolheu pra ela. As malhas do
 * modelo trazem o nome do material original em `userData.material`. Devolve as escolhas que valeram.
 *
 * Com `porParte`, cada parte da personalização vira malha própria (com `userData.parte`), pra aparecer sozinha: é
 * como a peça da promoção recebe os equipamentos um por um. Nas outras não, porque seriam muitas malhas a mais pro
 * celular desenhar.
 */
/** `detalhe`: o das armaduras (detalhe.ts; 1, o inteiro). As armas ficam sempre inteiras: são pequenas, e as guardadas
 * prontas (a Ceifadora, a foice) servem à Loja também. */
export function vestirPeca(grupo: THREE.Object3D, tipo: string, escolhas: Record<string, string>, materiais: MateriaisDaPeca, { porParte = false, detalhe = 1 } = {}) {
  const malhas: THREE.SkinnedMesh[] = []
  grupo.traverse((filho) => {
    if (filho instanceof THREE.SkinnedMesh && typeof filho.userData.material === 'string') malhas.push(filho)
  })
  const corpo = malhas.find((m) => m.userData.material === 'Corpo')
  if (!corpo) return
  // os ossos dos dedos entram no esqueleto antes de as partes se ligarem a eles
  prepararDedos(grupo, corpo, malhas)

  const partes: Parte[] = []
  const regras: Esconder[] = []
  const escolha = (parte: string) => escolhas[parte]
  /** Cada pedaço sabe de que parte da personalização ele é. */
  const daParte = (lista: Parte[], parte: string) => lista.map((p) => ({ ...p, parte }))

  // a capa de pano (capa.ts): os ossos dela entram no esqueleto agora, antes de as partes se ligarem a ele, e a placa
  // que vinha no modelo (a da rainha, a do rei, a tira do cavaleiro) sai
  const comCouraca = COURACAS.has(escolha('peito') ?? '')
  const capa = modeloDaCapa(tipo, escolha('capa'))
  // a arma guardada debaixo da capa (a Espada Antiga): o pano passa por cima dela e esbarra nela
  const armaEscolhida = armaNova(tipo, escolha('arma') ?? 'nenhuma')
  const guardadaDaArma = armaEscolhida?.guardada
  const debaixoDaCapa = guardadaDaArma?.debaixoDaCapa ? { osso: guardadaDaArma.osso, matriz: guardadaDaArma.matriz(), ...guardadaDaArma.debaixoDaCapa } : undefined
  // a aljava, por cima do pano: afastada das costas, e o pano solto esbarra nela
  const aljavaDaArma = capa ? armaEscolhida?.aljava : undefined
  const afastaAAljava = aljavaDaArma ? AFASTA_DA_CAPA : 0
  grupo.userData.aljavaAfastada = afastaAAljava
  const aljavaPorCima = aljavaDaArma?.colisores ? { osso: aljavaDaArma.osso, matriz: aljavaNoLugar(aljavaDaArma, afastaAAljava), colisores: aljavaDaArma.colisores } : undefined
  const ossoDaCapa = capa ? prepararCapa(grupo, corpo, malhas, capa, comCouraca, tipo, debaixoDaCapa, aljavaPorCima) : null
  const perfilNasCostas = capa && ossoDaCapa ? perfilDaCapa(capa, comCouraca, debaixoDaCapa?.fundo) : undefined
  if (ossoDaCapa) regras.push((v) => ehACapaDoModelo(tipo, v))

  const doCorpo: [string, Record<string, (tipo?: string) => Parte[]>][] = [
    ['cabeca', CABECA],
    ['ombros', OMBROS],
    ['maos', MAOS],
    ['peito', PEITO],
    ['calca', CALCA],
    ['botas', BOTAS],
  ]
  for (const [parte, catalogo] of doCorpo) {
    const montar = catalogo[escolha(parte) ?? '']
    if (!montar) continue
    const lista = comDetalhe(detalhe, () => montar(tipo))
    partes.push(...daParte(capa ? lista.filter((p) => !p.soSemCapa) : lista, parte))
    if (parte === 'ombros') regras.push(ESCONDER.ombros)
    if (parte === 'cabeca' && COBREM_O_ROSTO.has(escolha(parte) ?? '')) regras.push(ESCONDER.rosto)
  }
  // as mãos, quando nada as cobre (as manoplas do Tirano deixam a mão por baixo)
  if (!MAOS[escolha('maos') ?? ''] || DEIXAM_A_MAO.has(escolha('maos') ?? '')) partes.push(...comDetalhe(detalhe, maosDeSempre))

  // sem escolha, a peça fica sem arma: as armas saem pela Loja. A katana e o cajado de sempre vêm no modelo
  const arma = escolha('arma') ?? 'nenhuma'
  const maoDoCajado = MAO_DO_CAJADO[tipo]
  // a mão que segura a arma de mão, pros dedos (dedos.ts)
  grupo.userData.maoDaArma = maoDoCajado?.[1]
  if (maoDoCajado && arma !== 'cajado') {
    regras.push(ESCONDER.cajado)
    // na camada da mão: a arma vai pras costas na luta de mãos (armaNasCostas.ts), e a malha dela fica à parte
    if (CAJADOS[arma]) partes.push(...daParte(CAJADOS[arma](...maoDoCajado), 'arma').map((p): Parte => ({ ...p, camada: 'naMao' })))
    // as tonfas da rainha, nas duas mãos
    if (tipo === 'q' && arma === 'tonfa') partes.push(...daParte(porLado(tonfaNaMao), 'arma'))
  }
  // o cajado de sempre, que vem no modelo, sai dele pra uma malha própria na camada da mão, pelo mesmo motivo
  const cajadoDoModeloNaMao = maoDoCajado && arma === 'cajado' ? separarDoModelo(malhas, ESCONDER.cajado, 'vestimenta:naMao:cajado') : []
  // a arma escolhida fica na peça: o golpe da captura depende dela
  grupo.userData.arma = arma
  // o livro de magia do bispo não vai na mão: flutua ao lado dele (livroFlutuante.ts), um grupo da peça fora do esqueleto
  const livroDeAntes = grupo.userData.livro as Livro | undefined
  if (livroDeAntes) {
    livroDeAntes.grupo.removeFromParent()
    delete grupo.userData.livro
  }
  if (tipo === 'b' && arma === 'livro') {
    const livro = criarLivro(materiais)
    grupo.add(livro.grupo)
    grupo.userData.livro = livro
  }
  if (tipo === 'n' && arma === 'lanca') partes.push(...daParte(lanca(), 'arma'))
  // as armas do arsenal (pedido do usuário, 27/12)
  const doArsenal = armaNova(tipo, arma)
  if (doArsenal) partes.push(...daParte(partesDoArsenal(doArsenal, afastaAAljava), 'arma'))
  // a tira da aljava, por cima da capa, segurando o pano; a da arma debaixo da capa, por baixo dele, solto
  const tiraDaAljava = doArsenal && talabarteDaAljava(doArsenal, comCouraca, debaixoDaCapa ? undefined : perfilNasCostas)
  if (doArsenal && tiraDaAljava) {
    const { tira, fivela } = geometriaDoTalabarte(tiraDaAljava)
    partes.push(...daParte([noLugar(tira, 'palha', TRONCO), noLugar(fivela, 'coroa', TRONCO)], 'arma'))
    if (!debaixoDaCapa) prenderNaTira(grupo, [talabarteDaAljava(doArsenal, comCouraca) as Talabarte], true)
  }
  // a arma da torre fica nas costas e sai delas no golpe (pedido do usuário, 6/12; antes só aparecia na mão, no golpe)
  const armaDaTorre = tipo === 'r' && ARMAS_DA_TORRE.includes(arma) ? armaDaTorreNasCostas(arma, ARMA_LONGE_DAS_COSTAS[escolha('cabeca')] ?? 0) : null
  if (armaDaTorre) {
    const { noModelo, noModeloEsquerdo } = armaDaTorre
    const suporte = noModeloEsquerdo ? suporteDosMartelos(noModelo, noModeloEsquerdo, comCouraca, perfilNasCostas) : suporteDaArmaDaTorre(noModelo, comCouraca, perfilNasCostas)
    partes.push(...daParte([...armaDaTorre.partes, ...suporte], 'arma'))
    // a tira passa por cima da capa e a segura nas costas
    prenderNaTira(grupo, [noModelo, ...(noModeloEsquerdo ? [noModeloEsquerdo] : [])].map((matriz) => talabarteDoCabo(matriz, comCouraca)), true)
  }
  // a tira que segura nas costas a arma de mão do bispo, da rainha e do rei, na luta de mãos: fora das partes da
  // personalização (a promoção mostra a parte inteira quando ela chega), escondida até a arma ir pra lá
  const talabarte = maoDoCajado && (arma === 'cajado' || CAJADOS[arma]) ? talabarteDaArmaDeMao(maoDoCajado[0], comCouraca, perfilNasCostas) : undefined
  if (talabarte) {
    // com a arma nas costas, a tira segura a capa
    prenderNaTira(grupo, [talabarte], false)
    const { tira, fivela } = geometriaDoTalabarte(talabarte)
    partes.push({ ...noLugar(tira, 'palha', TRONCO), camada: 'suporte' }, { ...noLugar(fivela, 'coroa', TRONCO), camada: 'suporte' })
  }

  // a katana do modelo sai sempre (30/11): a katana de agora é a feita em código
  const semKatana = tipo === 'p'
  delete grupo.userData.katanaDoPeao
  if (tipo === 'p' && arma === 'katana') {
    const naMao = baseDaKatanaNaMao(malhas)
    const saya = malhas.find((m) => m.userData.material === 'BainhaKatana')
    const linha = saya ? linhaDaBainhaDaKatana(saya) : undefined
    const comprimento = linhaDaBainha(malhas)
    if (naMao && linha && comprimento) {
      partes.push(...daParte([...katanaNaMao(naMao), ...katanaNaBainha(linha, comprimento.ponta.distanceTo(linha.boca))], 'arma'))
      grupo.userData.katanaDoPeao = {
        naMao: matrizDaBase(naMao),
        naBainha: matrizDaBase(baseNaBainha(linha)),
        lamina: KATANA.lamina,
        raioDaCurva: KATANA.lamina ** 2 / (2 * KATANA.sori),
        cabo: KATANA.cabo,
      } satisfies KatanaDoPeao
    }
  }
  if (tipo === 'p' && arma === 'espada') {
    const linha = linhaDaBainha(malhas)
    if (linha) partes.push(...daParte([...espadaNaMao(), ...espadaNaBainha(linha.cabo, linha.ponta)], 'arma'))
  }
  // a Ceifadora: na mão direita quando o peão saca, no cinto quando guarda (no lugar da katana, como a espada)
  delete grupo.userData.ceifadoraDoPeao
  if (tipo === 'p' && arma === 'ceifadora') {
    const linha = linhaDaBainha(malhas)
    if (linha) {
      partes.push(...daParte([...ceifadoraNaMao(), ...ceifadoraNaCintura(linha.cabo, linha.ponta)], 'arma'))
      grupo.userData.ceifadoraDoPeao = { naMao: CEIFADORA_NA_MAO.clone(), aroNaMao: ARO_NA_MAO.clone() } satisfies CeifadoraDoPeao
    }
  }
  // o Nunchaku: na mão direita quando o peão saca, no cinto quando guarda (no lugar da katana, como a espada)
  delete grupo.userData.nunchakuDoPeao
  if (tipo === 'p' && arma === 'nunchaku') {
    const linha = linhaDaBainha(malhas)
    if (linha) {
      partes.push(...daParte([...nunchakuNaMao(), ...nunchakuNaCintura(linha.cabo, linha.ponta)], 'arma'))
      grupo.userData.nunchakuDoPeao = { naMao: NUNCHAKU_NA_MAO.clone() } satisfies NunchakuDoPeao
    }
  }
  // as duas kunais: uma em cada mão quando o peão saca, nas bolsas das coxas quando guarda (no lugar da katana, como a espada)
  if (tipo === 'p' && arma === 'kunai') partes.push(...daParte([...kunaisNasMaos(), ...kunaisNasBolsas(), ...kunaisNaBandoleira(comCouraca)], 'arma'))

  if (tipo === 'n') {
    for (const [parte, catalogo] of Object.entries(MONTARIA)) {
      const montar = catalogo[escolha(parte) ?? '']
      if (!montar) continue
      partes.push(...daParte(comDetalhe(detalhe, () => montar()), parte))
      if (parte === 'sela') regras.push(ESCONDER.sela)
    }
  }

  if (regras.length) for (const malha of malhas) esconderNaMalha(malha, regras)
  if (comCouraca) for (const malha of malhas) refazerOLadoDoTronco(malha)

  // a capa: a gola e os broches ficam duros no peito; o pano segue os ossos da capa (a pele dele vem pronta)
  const daCapa = capa && ossoDaCapa ? comDetalhe(detalhe, () => malhasDaCapa(capa, comCouraca, ossoDaCapa, debaixoDaCapa?.fundo)) : null
  /** A capa que vem no modelo não é equipamento: na promoção, ela já está na peça. */
  const parteDaCapa = escolha('capa') && escolha('capa') !== 'padrao' ? 'capa' : undefined
  if (daCapa) for (const { geo, papel } of daCapa.duras) partes.push({ ...noLugar(geo, papel, 'Spine2'), parte: parteDaCapa })

  // as partes novas, juntas por material e por camada (e por parte da personalização, com `porParte`)
  const indiceDoOsso = indicesDosOssos(corpo)
  const porGrupo = new Map<string, { papel: Papel; camada: Camada; parte?: string; geos: THREE.BufferGeometry[] }>()
  for (const parte of partes) {
    const geo = geometriaComOssos(parte, indiceDoOsso)
    if (!geo) continue
    const camada = parte.camada ?? 'fixa'
    const chave = porParte ? `${parte.parte}:${camada}:${parte.papel}` : `${camada}:${parte.papel}`
    const grupoDaChave = porGrupo.get(chave) ?? { papel: parte.papel, camada, parte: porParte ? parte.parte : undefined, geos: [] }
    grupoDaChave.geos.push(geo)
    porGrupo.set(chave, grupoDaChave)
  }
  const naMao: THREE.Object3D[] = []
  const naBainha: THREE.Object3D[] = []
  const nasCostas: THREE.SkinnedMesh[] = []
  const nasCostas2: THREE.SkinnedMesh[] = []
  const suporte: THREE.SkinnedMesh[] = []
  const doArsenalNaPeca: THREE.SkinnedMesh[] = []
  for (const { papel, camada, parte, geos } of porGrupo.values()) {
    const comIndices = geos.map(comIndice)
    const geo = juntarGeometrias(comIndices) ?? mergeGeometries(comIndices)
    if (!geo) continue
    const malha = new THREE.SkinnedMesh(geo, materiais[papel])
    malha.name = `vestimenta:${camada}:${papel}`
    if (parte) malha.userData.parte = parte
    malha.castShadow = true
    malha.receiveShadow = true
    malha.frustumCulled = false
    malha.position.copy(corpo.position)
    malha.quaternion.copy(corpo.quaternion)
    malha.scale.copy(corpo.scale)
    malha.bind(corpo.skeleton, corpo.bindMatrix)
    corpo.parent?.add(malha)
    if (camada === 'naMao') naMao.push(malha)
    if (camada === 'naBainha') naBainha.push(malha)
    if (camada === 'nasCostas') nasCostas.push(malha)
    if (camada === 'nasCostas2') nasCostas2.push(malha)
    if (camada === 'arsenal') doArsenalNaPeca.push(malha)
    if (camada === 'suporte') {
      malha.visible = false
      suporte.push(malha)
    }
  }
  for (const { papel, geo } of daCapa?.pano ?? []) {
    const malha = new THREE.SkinnedMesh(geo, materiais[papel])
    malha.name = `vestimenta:fixa:capa-${papel}`
    if (porParte && parteDaCapa) malha.userData.parte = parteDaCapa
    malha.castShadow = true
    malha.receiveShadow = true
    malha.frustumCulled = false
    malha.position.copy(corpo.position)
    malha.quaternion.copy(corpo.quaternion)
    malha.scale.copy(corpo.scale)
    malha.bind(corpo.skeleton, corpo.bindMatrix)
    corpo.parent?.add(malha)
  }
  grupo.userData.suporteNasCostas = talabarte ? ({ malhas: suporte, talabarte } satisfies SuporteNasCostas) : undefined
  grupo.userData.armaDaTorreNasCostas = armaDaTorre ? ({ malhas: nasCostas, noModelo: armaDaTorre.noModelo } satisfies ArmaDaTorreNasCostas) : undefined
  // o martelo da mão esquerda, nos Martelos do Juízo (o da direita é o `armaDaTorreNasCostas`)
  grupo.userData.marteloEsquerdoNasCostas = armaDaTorre?.noModeloEsquerdo ? ({ malhas: nasCostas2, noModelo: armaDaTorre.noModeloEsquerdo } satisfies ArmaDaTorreNasCostas) : undefined

  // a arma do arsenal: as malhas (o golpe as esconde e põe a solta no lugar) e as mãos que a seguram parada
  grupo.userData.armaNova = doArsenal
    ? ({ id: doArsenal.id, malhas: doArsenalNaPeca, maos: doArsenal.guardada ? [] : doArsenal.emPar ? ['Left', 'Right'] : [doArsenal.lado] } satisfies ArmaNovaVestida)
    : undefined
  // a arma de mão do bispo, da rainha e do rei (os cajados): o que vai pras costas na luta de mãos
  if (maoDoCajado) grupo.userData.armaNaMao = [...naMao, ...cajadoDoModeloNaMao]

  // a katana some de vez: a espada nova, se houver, toma o lugar dela no sacar e guardar
  const espada = grupo.userData.espadaRPG as EspadaDoPeao | undefined
  if (semKatana && espada) {
    for (const malha of malhas) {
      if (['EspadaLamina', 'EspadaCabo', 'CaboBainha', 'BainhaKatana'].includes(malha.userData.material as string)) malha.visible = false
    }
    espada.naMao = naMao
    espada.naBainha = naBainha
    // sem arma nenhuma, nada pra sacar: o peão não faz mais os movimentos da katana (bug visto pelo usuário, 29/11)
    espada.semLamina = arma === 'nenhuma' || Boolean(doArsenal)
    if (espada.semLamina) espada.fora = false
    for (const parte of naMao) parte.visible = espada.fora
    for (const parte of naBainha) parte.visible = !espada.fora
  }
}

// --- expositor da Personalização --------------------------------------------------------------------
// No quadrado de cada parte, o equipamento aparece sozinho, fora da peça, como numa vitrine de loja.

/** Montados com a peça, o chapéu de palha abre a boca pro chapéu dela; sem a peça (o expositor), vem inteiro, com a ponta. */
const DO_CORPO: Record<string, Record<string, (tipo?: string) => Parte[]>> = { cabeca: CABECA, ombros: OMBROS, maos: MAOS, peito: PEITO, calca: CALCA, botas: BOTAS }
/** As que vêm em par mostram só a do lado esquerdo. */
const EM_PAR = new Set(['ombros', 'maos', 'calca', 'botas'])
/** As de lados diferentes mostram os dois: os ombros do Médico da Peste (a ombreira de um lado, a capinha do outro). */
const LADOS_DIFERENTES = new Set(['ombros:peste', 'ombros:assassino', 'ombros:gatuno', 'maos:gatuno', 'ombros:coringa', 'maos:coringa', 'calca:coringa', 'botas:coringa'])

/** Armas e cajados ficam ao longo do braço aberto; no expositor ficam em pé, com a ponta ou o enfeite em cima. */
const EM_PE = -Math.PI / 2

/** O equipamento montado em código, sozinho. Null pra opção que não monta nada aqui (as que vêm do modelo). */
export function equipamentoSozinho(tipo: string, parte: string, opcao: string, materiais: MateriaisDaPeca): THREE.Object3D | null {
  let partes: Parte[] = []
  const doArsenal = parte === 'arma' ? armaNova(tipo, opcao) : undefined
  if (doArsenal) return arsenalSozinho(doArsenal, materiais)
  if (parte === 'arma') {
    if (tipo === 'p' && opcao === 'espada') partes = espadaNaMao()
    // a kunai: o par, cruzado (vai nas duas mãos)
    else if (tipo === 'p' && opcao === 'kunai') return parDeKunais(materiais)
    // a Ceifadora: a foice, a corrente caindo numa volta e o aro, como na imagem
    else if (tipo === 'p' && opcao === 'ceifadora') return ceifadoraSozinha(materiais)
    // o Nunchaku: dobrado, os dois bastões deitados lado a lado, como na imagem
    else if (tipo === 'p' && opcao === 'nunchaku') return nunchakuSozinho(materiais)
    // as tonfas: o par, como na imagem
    else if (tipo === 'q' && opcao === 'tonfa') return parDeTonfas(materiais)
    // a Foice dos Caminhos: deitada como na imagem, a lâmina à vista
    else if (tipo === 'b' && opcao === 'foice') return foiceSozinha(materiais)
    // o livro de magia: meio aberto, a capa e as páginas à vista
    else if (tipo === 'b' && opcao === 'livro') return livroSozinho(materiais)
    // a katana, em pé: a ponta pra cima, com a saya do lado
    else if (tipo === 'p' && opcao === 'katana') return katanaSozinha(materiais)
    else if (tipo === 'n' && opcao === 'lanca') partes = lanca()
    else if (MAO_DO_CAJADO[tipo] && CAJADOS[opcao]) partes = CAJADOS[opcao](1, 'Left')
  } else if (parte === 'capa') {
    // a capa parada, com a face de fora pra frente (a capa de sempre da rainha e do rei é o padrão: o expositor fica vazio)
    const modelo = opcao !== 'padrao' ? modeloDaCapa(tipo, opcao) : null
    return modelo && capaSozinha(modelo, materiais)
  } else if (tipo === 'n' && MONTARIA[parte]) {
    partes = MONTARIA[parte][opcao]?.() ?? []
  } else {
    // sem a peça: o chapéu de palha vem inteiro, com a ponta, como na vitrine de loja
    partes = DO_CORPO[parte]?.[opcao]?.() ?? []
  }
  if (EM_PAR.has(parte) && !LADOS_DIFERENTES.has(`${parte}:${opcao}`)) partes = partes.filter((p) => ladoDaParte(p) > 0)
  if (partes.length === 0) return null
  const grupo = new THREE.Group()
  for (const p of partes) {
    const malha = new THREE.Mesh(p.geo, materiais[p.papel])
    malha.applyMatrix4(matrizDaParte(p))
    grupo.add(malha)
  }
  if (parte === 'arma') grupo.rotation.z = EM_PE
  return grupo
}

/** A arma do arsenal no expositor, como a arma diz (`expositor`): no referencial dela, girada e no tamanho da vitrine. */
function arsenalSozinho(arma: ArmaNova, materiais: MateriaisDaPeca): THREE.Object3D {
  const grupo = new THREE.Group()
  const dentro = new THREE.Group()
  for (const { geo, papel } of arma.pecas()) dentro.add(new THREE.Mesh(geo, materiais[papel]))
  dentro.rotation.set(...arma.expositor.giro)
  dentro.scale.setScalar(arma.expositor.escala ?? 1)
  grupo.add(dentro)
  // a aljava em pé ao lado, a boca pra cima, um pouco inclinada e atrás
  if (arma.aljava) {
    const aljava = new THREE.Group()
    for (const { geo, papel } of arma.aljava.pecas()) aljava.add(new THREE.Mesh(geo, materiais[papel]))
    aljava.rotation.set(0, -0.5, -Math.PI / 2 + 0.22)
    aljava.position.set(0.085, 0.03, -0.04)
    aljava.scale.setScalar(arma.expositor.escala ?? 1)
    grupo.add(aljava)
  }
  return grupo
}

/** A katana no expositor: em pé, a ponta pra cima, e a saya ao lado, inclinada. */
function katanaSozinha(materiais: MateriaisDaPeca): THREE.Object3D {
  const grupo = new THREE.Group()
  const montar = (pecas: { geo: THREE.BufferGeometry; papel: Papel }[], base: BaseDaKatana) => {
    const pedaco = new THREE.Group()
    for (const { geo, papel } of pecas) pedaco.add(new THREE.Mesh(geo, materiais[papel]))
    pedaco.applyMatrix4(matrizDaBase(base))
    grupo.add(pedaco)
  }
  const emPe = { origem: new THREE.Vector3(0, 0, 0), rumo: new THREE.Vector3(0, 1, 0), dorso: new THREE.Vector3(-1, 0, 0) }
  montar([...laminaDaKatana(), ...caboDaKatana()], emPe)
  const comprimento = KATANA.lamina + 0.012
  montar(sayaDaKatana(comprimento), { origem: new THREE.Vector3(0.075, -0.03, -0.02), rumo: new THREE.Vector3(0.12, 1, 0).normalize(), dorso: new THREE.Vector3(-1, 0.12, 0).normalize() })
  return grupo
}

/** A lâmina de energia na mão direita, pro retalhamento sem uma lâmina na mão (pedido do usuário, 30/11: a habilidade vale
 * com ou sem arma): a mesma lâmina da katana, de luz, na cor dada, presa ao osso da mão. Null se o modelo não tiver a
 * katana de onde tirar a pegada. Quem chama tira da cena e descarta o material no fim. */
export function laminaDeEnergia(grupo: THREE.Object3D, cor: THREE.ColorRepresentation): THREE.SkinnedMesh | null {
  const malhas: THREE.SkinnedMesh[] = []
  grupo.traverse((filho) => {
    if (filho instanceof THREE.SkinnedMesh && typeof filho.userData.material === 'string') malhas.push(filho)
  })
  const corpo = malhas.find((m) => m.userData.material === 'Corpo')
  const base = baseDaKatanaNaMao(malhas)
  if (!corpo || !base) return null
  const indiceDoOsso = indicesDosOssos(corpo)
  const geo = geometriaComOssos(naBase([{ geo: geometriaDaLamina(), papel: 'lamina' }], 'RightHand', base)[0], indiceDoOsso)
  if (!geo) return null
  const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
  const malha = new THREE.SkinnedMesh(geo, material)
  malha.frustumCulled = false
  malha.position.copy(corpo.position)
  malha.quaternion.copy(corpo.quaternion)
  malha.scale.copy(corpo.scale)
  malha.bind(corpo.skeleton, corpo.bindMatrix)
  corpo.parent?.add(malha)
  return malha
}

/** O par de kunais no expositor: as duas cruzadas em X, como armas cruzadas (são de usar nas duas mãos). */
function parDeKunais(materiais: MateriaisDaPeca): THREE.Object3D {
  const par = new THREE.Group()
  for (const lado of [1, -1]) {
    const kunai = new THREE.Group()
    for (const p of kunaiNaMao(1, 'Left')) {
      const malha = new THREE.Mesh(p.geo, materiais[p.papel])
      malha.applyMatrix4(matrizDaParte(p))
      kunai.add(malha)
    }
    // o meio do cabo no centro do expositor (as partes vêm na altura da mão), e cada uma inclinada pra um lado
    kunai.position.set(-0.335, -Y_MAO, -0.006)
    const giro = new THREE.Group()
    giro.add(kunai)
    // espelhadas, cruzando no meio do comprimento: o X das armas cruzadas, as pontas pra baixo e os anéis pra cima
    giro.rotation.z = EM_PE + lado * 0.5
    giro.position.z = lado * 0.012
    par.add(giro)
  }
  return par
}

/** A katana que vem no modelo do peão, sozinha e em pé. */
export function katanaDoModelo(peao: THREE.Object3D): THREE.Object3D | null {
  const katana = pedacoDoModelo(peao, (v) => v.material === 'EspadaLamina' || v.material === 'EspadaCabo')
  katana.rotation.z = EM_PE
  return katana.children.length ? katana : null
}

// --- a promoção: cada equipamento voa até a peça nova --------------------------------------------------

/** Um pedaço solto do equipamento, centrado em si mesmo, e o osso da peça em que ele se prende. */
export interface PedacoQueVoa {
  objeto: THREE.Group
  osso: string
}

/** O equipamento em pedaços soltos, pra voar até a peça na promoção: nos pares (ombros, mãos, calça, botas), um de
 * cada lado, cada um indo pro seu osso. Vazio pra opção que não monta nada aqui (o cajado de sempre, que vem no
 * modelo: ver `cajadoQueVoa`). */
export function pecasDoEquipamento(tipo: string, parte: string, opcao: string, materiais: MateriaisDaPeca): PedacoQueVoa[] {
  // o livro de magia voa fechado até o peito, e lá aparece o de verdade, flutuando
  if (tipo === 'b' && parte === 'arma' && opcao === 'livro') return [{ objeto: livroSozinho(materiais, 0.1), osso: 'Spine2' }]
  // a capa voa inteira pras costas
  if (parte === 'capa') {
    const modelo = opcao !== 'padrao' ? modeloDaCapa(tipo, opcao) : null
    if (!modelo) return []
    const objeto = new THREE.Group()
    objeto.add(...capaSozinha(modelo, materiais, false).children)
    centrar(objeto)
    return [{ objeto, osso: 'Spine2' }]
  }
  let partes: Parte[] = []
  if (parte === 'arma') {
    if (tipo === 'n' && opcao === 'lanca') partes = lanca()
    else if (MAO_DO_CAJADO[tipo] && CAJADOS[opcao]) partes = CAJADOS[opcao](...MAO_DO_CAJADO[tipo])
    // a arma da torre voa pras costas
    else if (tipo === 'r' && ARMAS_DA_TORRE.includes(opcao)) partes = armaDaTorreNasCostas(opcao).partes
    // a do arsenal, pra mão (as de par, uma pra cada) ou pra onde fica guardada
    else if (armaNova(tipo, opcao)) partes = partesDoArsenal(armaNova(tipo, opcao) as ArmaNova)
  } else if (tipo === 'n' && MONTARIA[parte]) {
    partes = MONTARIA[parte][opcao]?.() ?? []
  } else {
    // o que voa é o que pousa: o chapéu de palha já com a boca do chapéu da peça
    partes = DO_CORPO[parte]?.[opcao]?.(tipo) ?? []
  }
  // as tonfas voam uma pra cada mão
  const tonfas = tipo === 'q' && parte === 'arma' && opcao === 'tonfa' ? LADOS.map(([s, lado]) => tonfaNaMao(s, lado)) : null
  const emPar = EM_PAR.has(parte) || (parte === 'arma' && armaNova(tipo, opcao)?.emPar)
  const lados = tonfas ?? (emPar ? [partes.filter((p) => ladoDaParte(p) > 0), partes.filter((p) => ladoDaParte(p) < 0)] : [partes])
  return lados
    .filter((lista) => lista.length > 0)
    .map((lista) => {
      const objeto = new THREE.Group()
      for (const p of lista) {
        const malha = new THREE.Mesh(p.geo, materiais[p.papel])
        malha.applyMatrix4(matrizDaParte(p))
        objeto.add(malha)
      }
      centrar(objeto)
      const osso = lista[0].osso
      return { objeto, osso: typeof osso === 'string' ? osso : osso.alto }
    })
}

/** Leva o meio do pedaço pra origem: ele gira em volta de si mesmo enquanto voa. */
function centrar(objeto: THREE.Group) {
  const meio = new THREE.Box3().setFromObject(objeto).getCenter(new THREE.Vector3())
  for (const filho of objeto.children) filho.position.sub(meio)
}

/** O cajado de sempre (o do modelo) voando até a mão: o pedaço solto e a função que o esconde da peça até ele chegar
 * (devolve a que mostra de novo). Null pra peça sem cajado. */
export function cajadoQueVoa(peca: THREE.Object3D, tipo: string): { pedaco: PedacoQueVoa; esconder: () => () => void } | null {
  const lado = MAO_DO_CAJADO[tipo]
  if (!lado) return null
  const objeto = pedacoDoModelo(peca, ESCONDER.cajado)
  if (!objeto.children.length) return null
  centrar(objeto)
  const esconder = () => {
    const originais: [THREE.SkinnedMesh, THREE.BufferGeometry][] = []
    peca.traverse((filho) => {
      if (!(filho instanceof THREE.SkinnedMesh) || typeof filho.userData.material !== 'string') return
      const { dentro, fora } = separarTriangulos(filho, [ESCONDER.cajado])
      if (dentro.length === 0) return
      originais.push([filho, filho.geometry])
      const semCajado = new THREE.BufferGeometry()
      for (const nome of Object.keys(filho.geometry.attributes)) semCajado.setAttribute(nome, filho.geometry.getAttribute(nome))
      semCajado.setIndex(fora)
      filho.geometry = semCajado
    })
    return () => {
      for (const [malha, geometria] of originais) malha.geometry = geometria
    }
  }
  return { pedaco: { objeto, osso: `${lado[1]}Hand` }, esconder }
}

/** O cajado que vem no modelo do bispo, da rainha ou do rei, sozinho e com o enfeite em cima. */
export function cajadoDoModelo(peca: THREE.Object3D, tipo: string): THREE.Object3D | null {
  const lado = MAO_DO_CAJADO[tipo]
  if (!lado) return null
  const cajado = pedacoDoModelo(peca, ESCONDER.cajado)
  // o enfeite fica do lado do corpo: na mão direita (x negativo) é +x que precisa ir pra cima
  cajado.rotation.z = lado[0] === 1 ? EM_PE : -EM_PE
  return cajado.children.length ? cajado : null
}
