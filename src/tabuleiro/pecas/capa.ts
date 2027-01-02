import * as THREE from 'three'
import type { Capa as PerfilNasCostas, Talabarte } from './suporteNasCostas'

const lerp = THREE.MathUtils.lerp
const v2 = (x: number, y: number) => new THREE.Vector2(x, y)

// A capa (pedido do usuário, 19/12: "Faça com que a capa seja uma parte equipável, e que ela se mova de acordo com a
// peça"). A da rainha e a do rei vinham no modelo como uma placa dura nas costas (a malha do detalhe, presa ao quadril
// e ao peito), e o cavaleiro tinha uma tira menor. Agora a capa é uma parte da personalização, de qualquer peça, e é
// de pano: uma malha com ossos próprios, filhos do osso do peito, mexidos a cada quadro por uma simulação de tecido.
//
// A simulação é uma grade de pontos (`COLUNAS` × `LINHAS`) no mundo, por Verlet: a linha de cima fica presa nos ombros
// e o resto cai pela gravidade, freado pelo ar, preso aos vizinhos por varetas (as do lado, as de baixo, as das
// diagonais e as de dois em dois, que seguram a dobra). O corpo empurra o pano pra fora: cápsulas presas aos ossos (o
// tronco, a cabeça, as coxas, as canelas e os braços; no cavalo, o corpo dele), e o chão embaixo da peça. A peça que
// corre deixa a capa pra trás, a que pula a vê subir, a que gira a vê abrir. Cada ponto é um osso: a posição é a do
// ponto, e o giro sai dos vizinhos (o rumo de lado e o de cima), então a luz acompanha as dobras.
//
// Os ossos são do esqueleto da peça (como os dos dedos), pra a capa continuar numa malha só com o resto do mesmo
// material (juntarMalhas.ts). Fora da simulação (a vitrine parada, a peça capturada na mesa), a capa fica como foi
// montada, presa ao peito.

/** Os papéis de material que a capa usa (os de MateriaisDaPeca). */
export type PapelDaCapa = 'detalhe' | 'coroa' | 'palha' | 'armadura' | 'brilho' | 'vidro'

export interface ModeloDaCapa {
  /** A meia largura nos ombros e na barra. */
  largura: [number, number]
  /** A altura da barra, no espaço do modelo (o alto fica nos ombros, em `ALTO`). */
  barra: number
  /** O quanto a barra fica atrás do alto, parada (a capa abre um pouco pra trás). */
  abre: number
  /** A barra recortada em pontas (a capa de guerra). */
  rasgada?: boolean
  /** A faixa das bordas (o dourado do manto real). */
  debrum?: PapelDaCapa
  /** A gola de pele em volta do pescoço (o manto real). */
  gola?: boolean
  /** Os broches nos cantos de cima. */
  broches?: PapelDaCapa
  /** O papel do pano por fora (sem dizer, o detalhe) e o do forro, por dentro (sem dizer, o do pano). */
  pano?: PapelDaCapa
  forro?: PapelDaCapa
  /** A barra em ponta: o meio desce até o fim, e os lados ficam o tanto dado mais curtos (em v). */
  ponta?: number
  /** A barra em dentes iguais (a capa do Jester): as colunas pares descem até o fim, e as ímpares ficam o tanto dado mais
   * curtas (em v). */
  dentes?: number
  /** Os guizos na ponta de cada dente, presos ao pano: balançam com ele. */
  guizos?: PapelDaCapa
  /** As pregas do pano pendurado: o fundo delas na barra (somem no alto, onde o pano fica preso). */
  pregas?: number
  /** O cordão entre os broches, na frente do pescoço (fica duro, no peito). */
  cordao?: PapelDaCapa
  /** O emblema bordado nas costas, que dobra com o pano: a cruz larga (pátea), o sol (o disco com a pedra acesa no
   * meio e os raios), com o meio a `v` e o braço (ou o raio comprido) de `tamanho`, ou os remendos costurados (três,
   * em volta de `v`, do lado de `tamanho`). Os losangos de arlequim cobrem o pano inteiro até a raiz dos dentes: o
   * losango do meio de cada casa (quatro na largura, de `tamanho` de altura) no papel do emblema, com o friso dourado,
   * e os dos cantos ficam com o pano (`v` não conta). A coroa de louros: os dois ramos no círculo de diâmetro `tamanho`
   * em volta de `v`, abertos em cima, com o laço embaixo. */
  emblema?: { papel: PapelDaCapa; v: number; tamanho: number; forma?: 'cruz' | 'sol' | 'remendos' | 'losangos' | 'louros' }
  /** O manto de penas: as fileiras de penas deitadas por fora do pano (no papel `papel`, a haste no `haste`), cada uma
   * por cima da de baixo, e a última passando da barra em franja. */
  penas?: { papel: PapelDaCapa; haste: PapelDaCapa }
}

/** As capas da Loja. Os nomes são nossos. */
const CAPAS: Record<string, ModeloDaCapa> = {
  manto: { largura: [0.088, 0.125], barra: 0.07, abre: 0.02, broches: 'coroa' },
  rasgada: { largura: [0.085, 0.112], barra: 0.17, abre: 0.015, rasgada: true, broches: 'armadura' },
  real: { largura: [0.1, 0.15], barra: 0.025, abre: 0.03, debrum: 'coroa', gola: true, broches: 'coroa' },
  // o manto do Templário (25/12): comprido, com o forro de couro, as pregas, o cordão dourado e a cruz bordada nas costas
  templario: { largura: [0.098, 0.142], barra: 0.05, abre: 0.025, forro: 'palha', pregas: 0.0055, broches: 'coroa', cordao: 'coroa', emblema: { papel: 'coroa', v: 0.27, tamanho: 0.05 } },
  // a capa do Assassino (25/12, pedido do usuário: "uma capa com capuz que vai praticamente até os pés"): quase no chão,
  // a barra em ponta com a faixa escura, o forro preto, as pregas fundas e o cordão de couro
  assassino: { largura: [0.094, 0.136], barra: 0.022, abre: 0.02, forro: 'vidro', debrum: 'vidro', ponta: 0.09, pregas: 0.0065, broches: 'armadura', cordao: 'palha' },
  // o manto do Paladino (25/12): largo e comprido, o forro claro, a barra dourada, as pedras acesas nos broches, o cordão
  // dourado e o sol bordado nas costas
  paladino: { largura: [0.102, 0.15], barra: 0.042, abre: 0.028, forro: 'armadura', debrum: 'coroa', pregas: 0.005, broches: 'brilho', cordao: 'coroa', emblema: { papel: 'coroa', v: 0.26, tamanho: 0.06, forma: 'sol' } },
  // a capa do Gatuno (25/12): curta, até o meio da coxa, esfarrapada, com o forro escuro, os remendos de couro
  // costurados e o cordão de couro
  gatuno: { largura: [0.086, 0.116], barra: 0.29, abre: 0.018, rasgada: true, forro: 'vidro', pregas: 0.004, broches: 'coroa', cordao: 'palha', emblema: { papel: 'palha', v: 0.42, tamanho: 0.032, forma: 'remendos' } },
  // o manto de penas da Valquíria (25/12): largo e comprido, coberto de penas de prata com a haste dourada, a barra em
  // franja de penas, os broches e o cordão dourados
  valquiria: { largura: [0.1, 0.146], barra: 0.075, abre: 0.026, pregas: 0.0035, broches: 'coroa', cordao: 'coroa', penas: { papel: 'armadura', haste: 'coroa' } },
  // o manto do Jester (26/12): até a canela, coberto de losangos pretos com o friso dourado, o forro preto, a barra em
  // dentes com um guizo em cada ponta, os broches e o cordão dourados
  // o manto do Centurião (2/1/2027): o manto militar de lã, até a canela, com as pregas, as fíbulas douradas nos ombros
  // e a coroa de louros bordada nas costas
  centuriao: { largura: [0.1, 0.142], barra: 0.13, abre: 0.024, pregas: 0.005, broches: 'coroa', emblema: { papel: 'coroa', v: 0.3, tamanho: 0.072, forma: 'louros' } },
  coringa: { largura: [0.094, 0.13], barra: 0.11, abre: 0.022, forro: 'vidro', dentes: 0.075, guizos: 'coroa', pregas: 0.003, broches: 'coroa', cordao: 'coroa', emblema: { papel: 'vidro', v: 0.5, tamanho: 0.07, forma: 'losangos' } },
}
/** A capa que vem no modelo (o padrão), do tamanho da placa de antes: a da rainha, a do rei e a do cavaleiro. */
const DE_SEMPRE: Record<string, ModeloDaCapa> = {
  q: { largura: [0.078, 0.085], barra: 0.18, abre: 0.01 },
  k: { largura: [0.08, 0.09], barra: 0.14, abre: 0.01 },
  n: { largura: [0.045, 0.05], barra: 0.41, abre: 0.005 },
}
/** No cavaleiro a capa acaba na sela: mais comprida, entraria no cavalo. */
const BARRA_DO_CAVALEIRO = 0.36

/** A capa que a peça veste com essa escolha (null: sem capa). */
export function modeloDaCapa(tipo: string, opcao: string | undefined): ModeloDaCapa | null {
  const modelo = opcao && opcao !== 'padrao' ? CAPAS[opcao] : DE_SEMPRE[tipo]
  if (!modelo) return null
  return tipo === 'n' && modelo.barra < BARRA_DO_CAVALEIRO ? { ...modelo, barra: BARRA_DO_CAVALEIRO } : modelo
}

/** Esconde do modelo a capa que vinha nele (a placa da rainha e do rei, a tira do cavaleiro): o detalhe preso ao quadril
 * e ao peito, atrás das costas (a túnica, que também é o detalhe, fica na frente dessa linha). */
export function ehACapaDoModelo(tipo: string, v: { material: string; osso: string; y: number; z: number }): boolean {
  if (!DE_SEMPRE[tipo] || v.material !== 'Detalhe' || (v.osso !== 'Hips' && v.osso !== 'Spine2')) return false
  return tipo === 'n' ? v.z < -0.07 : v.z < -0.075 - (v.y - 0.14) * 0.08
}

// --- a forma -------------------------------------------------------------------------------------------
/** A altura dos ombros, onde a capa se prende, e a distância das costas até o meio do pano ali. */
const ALTO = 0.618
const FUNDO = 0.112
/** Com a couraça do brasão, que é mais larga nas costas. */
const FUNDO_COM_COURACA = 0.124
/** A grossura do pano. */
const GROSSURA = 0.006
/** Os ossos: a grade da simulação. A linha 0 é a dos ombros. */
const COLUNAS = 5
const LINHAS = 5
/** A grade da malha, mais fina que a dos ossos (cada vértice segue os quatro ossos em volta). */
const COLUNAS_DA_MALHA = 17
const LINHAS_DA_MALHA = 13
/** A largura do debrum. */
const DEBRUM = 0.016
/** O alto da capa dobrado por cima dos ombros: o comprimento do pano que dobra, e quanto o alto avança e sobe. */
const DOBRA = { comprimento: 0.055, avanca: 0.05, sobe: 0.012 }

/** A distância das costas ao pano: com a couraça, mais longe; com uma arma por baixo (a Espada Antiga), pelo menos o
 * `minimo` que ela pede. */
const fundoDe = (couraca: boolean, minimo = 0) => Math.max(couraca ? FUNDO_COM_COURACA : FUNDO, minimo)

/** O meio do pano no ponto (u, v) da capa parada: u de -1 (o lado direito da peça, -X) a 1, v de 0 (os ombros) a 1 (a
 * barra). Os cantos de cima abraçam os ombros (mais pra frente e um pouco mais baixos), e o alto dobra por cima deles até
 * a base do pescoço (`DOBRA`): sem isso, o topo do tronco aparecia acima da capa. */
function pontoDaCapa(m: ModeloDaCapa, fundo: number, u: number, v: number, alvo = new THREE.Vector3()): THREE.Vector3 {
  const meia = m.largura[0] + (m.largura[1] - m.largura[0]) * v
  const alto = ALTO - 0.015 * u * u
  const abraca = 0.03 * u * u * (1 - v) * (1 - v)
  const dobra = Math.max(0, 1 - (v * (ALTO - m.barra)) / DOBRA.comprimento) ** 2
  return alvo.set(u * meia, alto + (m.barra - alto) * v + DOBRA.sobe * dobra, -fundo + abraca - m.abre * v + DOBRA.avanca * dobra)
}

/** A normal pra fora (pra trás da peça) no ponto (u, v). */
function normalDaCapa(m: ModeloDaCapa, fundo: number, u: number, v: number): THREE.Vector3 {
  const e = 1e-3
  const du = pontoDaCapa(m, fundo, Math.min(1, u + e), v).sub(pontoDaCapa(m, fundo, Math.max(-1, u - e), v))
  const dv = pontoDaCapa(m, fundo, u, Math.min(1, v + e)).sub(pontoDaCapa(m, fundo, u, Math.max(0, v - e)))
  const n = du.cross(dv).normalize()
  return n.z > 0 ? n.negate() : n
}

/** O ponto da malha com as pregas (só a malha as tem: os ossos ficam na capa lisa, e a pele as carrega junto). */
function pontoComPregas(m: ModeloDaCapa, fundo: number, u: number, v: number, alvo = new THREE.Vector3()): THREE.Vector3 {
  pontoDaCapa(m, fundo, u, v, alvo)
  if (!m.pregas) return alvo
  return alvo.addScaledVector(normalDaCapa(m, fundo, u, v), m.pregas * Math.sin(Math.PI * 3.5 * u) * Math.pow(Math.min(1, v), 0.8))
}

/** A normal pra fora no ponto (u, v) da malha com as pregas. */
function normalComPregas(m: ModeloDaCapa, fundo: number, u: number, v: number): THREE.Vector3 {
  if (!m.pregas) return normalDaCapa(m, fundo, u, v)
  const e = 1e-3
  const du = pontoComPregas(m, fundo, Math.min(1, u + e), v).sub(pontoComPregas(m, fundo, Math.max(-1, u - e), v))
  const dv = pontoComPregas(m, fundo, u, Math.min(1, v + e)).sub(pontoComPregas(m, fundo, u, Math.max(0, v - e)))
  const n = du.cross(dv).normalize()
  return n.dot(normalDaCapa(m, fundo, u, v)) < 0 ? n.negate() : n
}

/** Até onde vai a coluna da malha: na capa de guerra, a barra em pontas, uma comprida e outra curta. */
function fimDaColuna(m: ModeloDaCapa, j: number): number {
  if (m.ponta) return 1 - m.ponta * Math.abs(-1 + (2 * j) / (COLUNAS_DA_MALHA - 1)) ** 1.6
  if (m.dentes) return j % 2 === 0 ? 1 : 1 - m.dentes
  if (!m.rasgada) return 1
  if (j % 2 === 0) return 1 - 0.04 * Math.abs(Math.sin(j * 2.3))
  return 0.8 + 0.07 * Math.sin(j * 1.7)
}

/** Como a capa parada passa nas costas, pra a tira das armas passar por cima dela (suporteNasCostas.ts). */
export function perfilDaCapa(m: ModeloDaCapa, couraca: boolean, fundoMinimo = 0): PerfilNasCostas {
  const fundo = fundoDe(couraca, fundoMinimo)
  return {
    meiaLargura: m.largura[0] + (m.largura[1] - m.largura[0]) * 0.35,
    fundo: (y) => {
      if (y < m.barra) return 0
      const v = THREE.MathUtils.clamp((ALTO - y) / (ALTO - m.barra), 0, 1)
      return fundo + m.abre * v + GROSSURA / 2 + 0.002
    },
  }
}

/** Monta as malhas: o pano por papel (as duas faces e a borda) e o que fica duro, preso ao peito (a gola e os broches).
 * `osso` dá o índice do osso da grade (linha, coluna) no esqueleto; sem ele, a malha sai sem pele (o expositor). */
function montarCapa(m: ModeloDaCapa, couraca: boolean, osso?: (linha: number, coluna: number) => number, fundoMinimo = 0) {
  const fundo = fundoDe(couraca, fundoMinimo)
  const comprimento = ALTO - m.barra
  const porPapel = new Map<PapelDaCapa, Montagem>()
  const montagem = (papel: PapelDaCapa) => {
    let montada = porPapel.get(papel)
    if (!montada) {
      montada = new Montagem(osso)
      porPapel.set(papel, montada)
    }
    return montada
  }
  // as linhas de cada coluna: iguais até a barra; com o debrum, a última bem perto da barra (a faixa de baixo)
  const vs = (fim: number): number[] => {
    const lista: number[] = []
    const faixa = m.debrum ? DEBRUM / comprimento : 0
    const ate = fim - faixa
    for (let i = 0; i < LINHAS_DA_MALHA; i++) lista.push((ate * i) / (LINHAS_DA_MALHA - 1))
    if (faixa) lista.push(fim)
    return lista
  }
  const us: number[] = []
  for (let j = 0; j < COLUNAS_DA_MALHA; j++) us.push(-1 + (2 * j) / (COLUNAS_DA_MALHA - 1))
  // no debrum, a primeira e a última coluna são a faixa dos lados: a coluna vizinha fica a `DEBRUM` da borda
  const uDaColuna = (j: number, v: number) => {
    if (!m.debrum || (j !== 1 && j !== COLUNAS_DA_MALHA - 2)) return us[j]
    const meia = m.largura[0] + (m.largura[1] - m.largura[0]) * v
    return Math.sign(us[j]) * (1 - DEBRUM / meia)
  }
  const colunas = us.map((_, j) => vs(fimDaColuna(m, j)))
  const p = new THREE.Vector3()
  const pontos = colunas.map((linhas, j) => linhas.map((v) => ({ u: uDaColuna(j, v), v })))
  const pano = m.pano ?? 'detalhe'
  const papelDoQuadro = (j: number, i: number, ultima: number, lado: number) =>
    m.debrum && (j === 0 || j === COLUNAS_DA_MALHA - 2 || i === ultima - 1) ? m.debrum : lado > 0 ? pano : (m.forro ?? pano)

  for (const lado of [1, -1] as const) {
    // as duas faces: a de fora (pra trás da peça) e o forro, cada uma meia grossura pro seu lado
    const indices = pontos.map((linhas) =>
      linhas.map(({ u, v }) => {
        const n = normalComPregas(m, fundo, u, v)
        pontoComPregas(m, fundo, u, v, p).addScaledVector(n, (lado * GROSSURA) / 2)
        return { p: p.clone(), n: n.multiplyScalar(lado), u, v }
      }),
    )
    // cada ponto da grade vira um vértice por papel (a faixa do debrum e o pano dividem a beira entre eles)
    const feitos = new Map<string, number>()
    const vertice = (papel: PapelDaCapa, j: number, i: number) => {
      const chave = `${papel}:${j}:${i}`
      let feito = feitos.get(chave)
      if (feito === undefined) {
        const q = indices[j][i]
        feito = montagem(papel).vertice(q.p, q.n, q.u, q.v)
        feitos.set(chave, feito)
      }
      return feito
    }
    for (let j = 0; j < COLUNAS_DA_MALHA - 1; j++) {
      const ultima = indices[j].length - 1
      for (let i = 0; i < ultima; i++) {
        const papel = papelDoQuadro(j, i, ultima, lado)
        const quer = indices[j][i].n
        const montada = montagem(papel)
        montada.triangulo(vertice(papel, j, i), vertice(papel, j + 1, i), vertice(papel, j, i + 1), quer)
        montada.triangulo(vertice(papel, j + 1, i), vertice(papel, j + 1, i + 1), vertice(papel, j, i + 1), quer)
      }
    }
  }
  // a borda: as duas faces ligadas em volta (dos lados, embaixo e em cima)
  const borda: { u: number; v: number }[] = []
  for (let j = 0; j < COLUNAS_DA_MALHA; j++) borda.push(pontos[j][0])
  for (const ponto of pontos[COLUNAS_DA_MALHA - 1].slice(1)) borda.push(ponto)
  for (let j = COLUNAS_DA_MALHA - 2; j >= 0; j--) borda.push(pontos[j][pontos[j].length - 1])
  for (const ponto of pontos[0].slice(1, -1).reverse()) borda.push(ponto)
  const meio = pontoDaCapa(m, fundo, 0, 0.5)
  const daBorda = montagem(m.debrum ?? pano)
  for (let k = 0; k < borda.length; k++) {
    const a = borda[k]
    const b = borda[(k + 1) % borda.length]
    const quinas = [a, b].flatMap(({ u, v }) => {
      const n = normalComPregas(m, fundo, u, v)
      const centro = pontoComPregas(m, fundo, u, v)
      const fora = centro.clone().sub(meio).projectOnPlane(n).normalize()
      return [1, -1].map((lado) => ({ p: centro.clone().addScaledVector(n, (lado * GROSSURA) / 2), fora, u, v }))
    })
    const [a1, a2, b1, b2] = quinas.map((q) => daBorda.vertice(q.p, q.fora, q.u, q.v))
    daBorda.triangulo(a1, b1, a2, quinas[0].fora)
    daBorda.triangulo(b1, b2, a2, quinas[0].fora)
  }

  if (m.emblema) bordarOEmblema(m, fundo, montagem(m.emblema.papel), montagem('brilho'), montagem('vidro'), montagem('coroa'))
  if (m.guizos) pendurarGuizos(m, fundo, montagem(m.guizos), montagem('vidro'))
  if (m.penas) emplumar(m, fundo, montagem(m.penas.papel), montagem(m.penas.haste))

  // o que fica duro, preso ao peito
  const duras: { geo: THREE.BufferGeometry; papel: PapelDaCapa }[] = []
  if (m.gola) duras.push({ geo: geometriaDaGola(fundo), papel: 'palha' })
  if (m.broches) {
    for (const u of [-1, 1]) {
      const n = normalDaCapa(m, fundo, u * 0.86, 0.02)
      const centro = pontoDaCapa(m, fundo, u * 0.86, 0.02).addScaledVector(n, GROSSURA / 2 + 0.003)
      const giro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)
      const disco = new THREE.CylinderGeometry(0.017, 0.017, 0.006, 14)
      disco.applyQuaternion(giro)
      disco.translate(centro.x, centro.y, centro.z)
      duras.push({ geo: disco, papel: m.broches })
      if (m.debrum) {
        const joia = new THREE.SphereGeometry(0.0075, 10, 8)
        joia.translate(centro.x + n.x * 0.004, centro.y + n.y * 0.004, centro.z + n.z * 0.004)
        duras.push({ geo: joia, papel: 'brilho' })
      }
    }
    if (m.cordao) duras.push({ geo: geometriaDoCordao(m, fundo, couraca), papel: m.cordao })
  }
  return { porPapel, duras }
}

/** O centro de cada broche, um pouco pra fora do pano. */
function centroDoBroche(m: ModeloDaCapa, fundo: number, u: number): THREE.Vector3 {
  return pontoDaCapa(m, fundo, u * 0.86, 0.02).addScaledVector(normalDaCapa(m, fundo, u * 0.86, 0.02), GROSSURA / 2 + 0.003)
}

/** O cordão que prende os dois broches, caído em U na frente do peito, rente a ele (e por fora da couraça). */
function geometriaDoCordao(m: ModeloDaCapa, fundo: number, couraca: boolean): THREE.BufferGeometry {
  const pontos = [centroDoBroche(m, fundo, 1)]
  for (let k = 0; k <= 12; k++) {
    const a = lerp(1.75, -1.75, k / 12)
    const t = (a / 1.75) ** 2
    const y = 0.568 + 0.036 * t
    // rente ao peito (o cone do tronco, 0,07 em 0,31 e 0,1 em 0,62), por fora da couraça
    const raio = 0.07 + (y - 0.31) * 0.0968 + (couraca ? 0.026 : 0.007) + 0.006 * t
    pontos.push(new THREE.Vector3(Math.sin(a) * raio, y, Math.cos(a) * raio))
  }
  pontos.push(centroDoBroche(m, fundo, -1))
  const curva = new THREE.CatmullRomCurve3(pontos, false, 'centripetal')
  const geo = new THREE.TubeGeometry(curva, 40, 0.0021, 6, false)
  geo.deleteAttribute('uv')
  return geo
}


/** O emblema bordado nas costas. A cruz larga: o quadrado do meio e os quatro braços que abrem até a ponta. O sol: o
 * disco, a pedra acesa no meio (`acesa`) e os dezesseis raios, um comprido e um curto. Os remendos: três pedaços tortos
 * com os pontos da costura (`linha`) atravessando a beira. Cada pedaço é uma grade que deita no pano (com as pregas) e
 * leva a mesma pele dele, um fio acima da face de fora. As medidas são no pano: x de lado e s descendo pelo
 * comprimento. */
function bordarOEmblema(m: ModeloDaCapa, fundo: number, montada: Montagem, acesa: Montagem, linha: Montagem, ouro: Montagem) {
  const { v: vDoMeio, tamanho, forma = 'cruz' } = m.emblema!
  const comprimento = ALTO - m.barra
  const sDoMeio = vDoMeio * comprimento
  const miolo = tamanho * 0.13
  const larguraNaPonta = tamanho * 0.52
  const ACIMA = GROSSURA / 2 + 0.0012
  const noPano = (x: number, s: number) => {
    const v = THREE.MathUtils.clamp(s / comprimento, 0, 1)
    const meia = m.largura[0] + (m.largura[1] - m.largura[0]) * v
    const u = THREE.MathUtils.clamp(x / meia, -1, 1)
    const n = normalComPregas(m, fundo, u, v)
    return { p: pontoComPregas(m, fundo, u, v).addScaledVector(n, ACIMA), n, u, v }
  }
  const grade = (ponto: (a: number, b: number) => [number, number], na: number, nb: number, em = montada, acima = 0) => {
    const ids: number[][] = []
    const ns: THREE.Vector3[][] = []
    for (let i = 0; i <= na; i++) {
      ids.push([])
      ns.push([])
      for (let j = 0; j <= nb; j++) {
        const [x, s] = ponto(i / na, j / nb)
        const q = noPano(x, s)
        ids[i].push(em.vertice(q.p.addScaledVector(q.n, acima), q.n, q.u, q.v))
        ns[i].push(q.n)
      }
    }
    for (let i = 0; i < na; i++) {
      for (let j = 0; j < nb; j++) {
        em.triangulo(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], ns[i][j])
        em.triangulo(ids[i][j], ids[i + 1][j + 1], ids[i][j + 1], ns[i][j])
      }
    }
  }
  if (forma === 'losangos') {
    // até a raiz dos dentes, em casas de quatro na largura; cada losango vai de meia casa a meia casa (em u, que abre
    // com a capa), e o friso dourado corre pelos quatro lados dele, um fio acima
    const ate = comprimento * (1 - (m.dentes ?? 0)) - 0.004
    const COLUNAS_DOS_LOSANGOS = 4
    const fileiras = Math.max(2, Math.round(ate / tamanho))
    const hu = 1 / COLUNAS_DOS_LOSANGOS
    const hs = ate / fileiras / 2
    const noCampo = (u: number, s: number): [number, number] => {
      const v = THREE.MathUtils.clamp(s / comprimento, 0, 1)
      return [u * (m.largura[0] + (m.largura[1] - m.largura[0]) * v), s]
    }
    for (let i = 0; i < COLUNAS_DOS_LOSANGOS; i++) {
      for (let j = 0; j < fileiras; j++) {
        const uc = -1 + (2 * i + 1) * hu
        const sc = (2 * j + 1) * hs
        // (a, b) de 0 a 1: (0, 0) é a ponta de cima, (1, 1) a de baixo
        const losango = (a: number, b: number) => noCampo(uc + (a - b) * hu, sc + (a + b - 1) * hs)
        grade(losango, 3, 3)
        const cantos: [number, number][] = [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ]
        for (let k = 0; k < 4; k++) {
          const [a0, b0] = cantos[k]
          const [a1, b1] = cantos[(k + 1) % 4]
          const de = v2(...losango(a0, b0))
          const ao = v2(...losango(a1, b1)).sub(de)
          const meia = v2(-ao.y, ao.x).normalize().multiplyScalar(0.0011)
          grade(
            (t, w) => {
              const [x, sAqui] = losango(lerp(a0, a1, t), lerp(b0, b1, t))
              return [x + meia.x * (2 * w - 1), sAqui + meia.y * (2 * w - 1)]
            },
            4,
            1,
            ouro,
            0.0005,
          )
        }
      }
    }
    return
  }
  if (forma === 'remendos') {
    for (const [x0, dv, largura, altura, giro] of [
      [-0.036, -0.2, 1.1, 0.95, 0.12],
      [0.042, 0, 0.9, 1.05, -0.16],
      [-0.012, 0.21, 1, 0.85, 0.06],
    ]) {
      const s0 = (vDoMeio + dv) * comprimento
      const [c, sn] = [Math.cos(giro), Math.sin(giro)]
      // (a, b) de 0 a 1 no remendo; fora disso, a beira de fora
      const noRemendo = (a: number, b: number): [number, number] => {
        const dx = (a - 0.5) * largura * tamanho
        const ds = (b - 0.5) * altura * tamanho
        return [x0 + dx * c - ds * sn, s0 + dx * sn + ds * c]
      }
      grade(noRemendo, 3, 3)
      const PONTOS = 4
      for (let k = 0; k < PONTOS; k++) {
        const t = (k + 0.5) / PONTOS
        for (const [[a0, b0], [a1, b1]] of [
          [[t, 0.14], [t + 0.05, -0.12]],
          [[t, 0.86], [t - 0.05, 1.12]],
          [[0.14, t], [-0.12, t - 0.05]],
          [[0.86, t], [1.12, t + 0.05]],
        ]) {
          const de = v2(...noRemendo(a0, b0))
          const ate = v2(...noRemendo(a1, b1))
          const ao = ate.clone().sub(de)
          const meia = v2(-ao.y, ao.x).normalize().multiplyScalar(0.0006)
          grade((t2, w) => [de.x + ao.x * t2 + meia.x * (2 * w - 1), de.y + ao.y * t2 + meia.y * (2 * w - 1)], 2, 1, linha, 0.0005)
        }
      }
    }
    return
  }
  if (forma === 'louros') {
    // dois ramos subindo pelos lados de um círculo, de baixo até perto do alto (que fica aberto), cada um com o talo e as
    // folhas em pares (uma pra fora e uma pra dentro), as de cima menores, e a folha da ponta; embaixo, o laço com as duas
    // pontas caídas. Em (x, s), s desce pelo pano: o alto é s menor. `angulo` é o do ramo da direita (x > 0), de -π/2
    // (embaixo) a π/2 (em cima); o da esquerda é o espelho dele
    const raio = tamanho * 0.5
    const DE = -Math.PI / 2 + 0.16
    const ATE = Math.PI / 2 - 0.42
    for (const lado of [1, -1]) {
      const noRamo = (angulo: number, r = raio): [number, number] => [lado * r * Math.cos(angulo), sDoMeio - r * Math.sin(angulo)]
      // o talo
      grade((t, w) => noRamo(lerp(DE, ATE + 0.1, t), raio + (2 * w - 1) * 0.0009), 14, 1)
      const folha = (angulo: number, rumo: THREE.Vector2, comprimento: number) => {
        const [bx, bs] = noRamo(angulo)
        const de = v2(-rumo.y, rumo.x)
        const largura = comprimento * 0.3
        grade(
          (a, b) => {
            const meia = largura * Math.sin(Math.PI * a) ** 0.8 * (2 * b - 1)
            return [bx + rumo.x * comprimento * a + de.x * meia, bs + rumo.y * comprimento * a + de.y * meia]
          },
          4,
          2,
        )
      }
      const FOLHAS = 8
      for (let k = 0; k < FOLHAS; k++) {
        const t = (k + 0.4) / FOLHAS
        const angulo = lerp(DE + 0.05, ATE, t)
        // ao longo do ramo, pro alto, e pra fora do círculo
        const ao = v2(-lado * Math.sin(angulo), -Math.cos(angulo))
        const fora = v2(lado * Math.cos(angulo), -Math.sin(angulo))
        const comprimento = tamanho * lerp(0.21, 0.14, t)
        for (const [f, menor] of [
          [1, 1],
          [-1, 0.82],
        ]) {
          folha(angulo, ao.clone().multiplyScalar(Math.cos(0.62)).addScaledVector(fora, f * Math.sin(0.62)).normalize(), comprimento * menor)
        }
      }
      folha(ATE + 0.1, v2(-lado * Math.sin(ATE + 0.1), -Math.cos(ATE + 0.1)), tamanho * 0.15)
      // a alça do laço e a ponta caída
      grade((a, b) => {
        const angulo = a * Math.PI * 2
        const r = lerp(0.45, 1, b)
        return [lado * (0.0085 + 0.0075 * Math.cos(angulo) * r), sDoMeio + raio - 0.001 + 0.0045 * Math.sin(angulo) * r]
      }, 12, 1)
      grade((a, b) => {
        const largura = lerp(0.0035, 0.0016, a) * (2 * b - 1)
        // de través da ponta, que desce pro lado
        return [lado * lerp(0.002, 0.014, a) - largura * 0.92, sDoMeio + raio + lerp(0.002, 0.03, a) + largura * 0.39 * lado]
      }, 5, 1)
    }
    // o nó
    grade((a, b) => [lerp(-0.0035, 0.0035, a), sDoMeio + raio + lerp(-0.0035, 0.0035, b)], 1, 1)
    return
  }
  if (forma === 'sol') {
    const disco = tamanho * 0.34
    const noDisco = (r: number, angulo: number): [number, number] => [r * Math.cos(angulo), sDoMeio + r * Math.sin(angulo)]
    grade((a, b) => noDisco(lerp(0.0004, disco, b), a * Math.PI * 2), 32, 3)
    grade((a, b) => noDisco(lerp(0.0004, disco * 0.48, b), a * Math.PI * 2), 24, 2, acesa, 0.0006)
    // os raios, que começam um pouco fora do disco e afinam até a ponta
    const RAIOS = 16
    for (let k = 0; k < RAIOS; k++) {
      const angulo = (k / RAIOS) * Math.PI * 2 + Math.PI / 2
      const comprido = k % 2 === 0
      const ate = comprido ? tamanho : tamanho * 0.7
      const meiaBase = disco * (comprido ? 0.17 : 0.13)
      const ao = v2(Math.cos(angulo), Math.sin(angulo))
      const de = v2(-Math.sin(angulo), Math.cos(angulo))
      grade(
        (t, w) => {
          const r = lerp(disco * 1.12, ate, t)
          const meia = lerp(meiaBase, 0.0005, t) * (2 * w - 1)
          return [ao.x * r + de.x * meia, sDoMeio + ao.y * r + de.y * meia]
        },
        6,
        1,
      )
    }
    return
  }
  // o miolo
  grade((a, b) => [lerp(-miolo, miolo, a), sDoMeio + lerp(-miolo, miolo, b)], 2, 2)
  // os quatro braços: de `miolo` até `tamanho`, abrindo em curva; a ponta um pouco funda no meio
  for (const [dx, ds] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    grade(
      (t, w) => {
        const largura = lerp(miolo, larguraNaPonta, t ** 1.7)
        const ao = lerp(miolo, tamanho - tamanho * 0.08 * (1 - (2 * w - 1) ** 2), t)
        const de = (2 * w - 1) * largura
        return [dx * ao + ds * de, sDoMeio + ds * ao + dx * de]
      },
      8,
      4,
    )
  }
}

/** Os guizos na ponta de cada dente da barra: a bola e a fenda em volta, cada vértice com a pele do pano na ponta do
 * dente (balançam e giram com ele). */
function pendurarGuizos(m: ModeloDaCapa, fundo: number, bola: Montagem, fenda: Montagem) {
  const RAIO = 0.0068
  const juntar = (geo: THREE.BufferGeometry, centro: THREE.Vector3, u: number, montada: Montagem) => {
    const pos = geo.getAttribute('position')
    const ids: number[] = []
    for (let i = 0; i < pos.count; i++) {
      const d = new THREE.Vector3().fromBufferAttribute(pos, i)
      ids.push(montada.vertice(centro.clone().add(d), d.clone().normalize(), u, 1))
    }
    const indice = geo.index!.array
    for (let t = 0; t < indice.length; t += 3) {
      const [a, b, c] = [indice[t], indice[t + 1], indice[t + 2]]
      const meio = new THREE.Vector3().fromBufferAttribute(pos, a).add(new THREE.Vector3().fromBufferAttribute(pos, b)).add(new THREE.Vector3().fromBufferAttribute(pos, c))
      montada.triangulo(ids[a], ids[b], ids[c], meio)
    }
  }
  for (let j = 0; j < COLUNAS_DA_MALHA; j += 2) {
    const u = -1 + (2 * j) / (COLUNAS_DA_MALHA - 1)
    const centro = pontoComPregas(m, fundo, u, fimDaColuna(m, j)).add(new THREE.Vector3(0, -RAIO * 1.1, 0))
    juntar(new THREE.SphereGeometry(RAIO, 10, 6), centro, u, bola)
    juntar(new THREE.TorusGeometry(RAIO * 0.97, RAIO * 0.16, 4, 14).rotateX(Math.PI / 2), centro, u, fenda)
  }
}

/** A meia largura da pena ao longo dela (0 na raiz, 1 na ponta): fina na raiz, cheia no meio, redonda na ponta. */
const perfilDaPena = (t: number) => Math.max(0.08, (Math.sqrt(t) * Math.sqrt(Math.max(0, 1 - t ** 4))) / 0.72)

/** As penas do manto, em fileiras do alto até a barra: cada fileira começa um pouco acima de onde a de cima acaba e
 * fica por baixo dela (a ponta de cada pena levanta do pano), as colunas desencontradas de uma fileira pra outra e as
 * penas mais compridas embaixo. A última passa da barra em franja (as pontas viram a beira da capa) e tem o avesso, pra
 * ser vista por dentro. Cada pena é uma grade deitada no pano, com a pele dele (dobra e balança com ele). */
function emplumar(m: ModeloDaCapa, fundo: number, penas: Montagem, hastes: Montagem) {
  const comprimento = ALTO - m.barra
  const ACIMA = GROSSURA / 2 + 0.0004
  // o ponto no pano a x de lado e s descendo; passando da barra, segue reto pra baixo, como o pano chega nela
  const noPano = (x: number, s: number) => {
    const v = s / comprimento
    const vv = THREE.MathUtils.clamp(v, 0, 1)
    const meia = m.largura[0] + (m.largura[1] - m.largura[0]) * vv
    const u = THREE.MathUtils.clamp(x / meia, -1, 1)
    const n = normalComPregas(m, fundo, u, vv)
    const p = pontoComPregas(m, fundo, u, vv)
    if (v > 1) p.addScaledVector(p.clone().sub(pontoComPregas(m, fundo, u, 0.97)).normalize(), s - comprimento)
    return { p: p.addScaledVector(n, ACIMA), n, u, v: vv }
  }
  const pena = (x0: number, s0: number, L: number, largura: number, acima: number, avesso: boolean) => {
    const NT = 5
    const ids: number[][] = []
    const ns: THREE.Vector3[][] = []
    for (let i = 0; i <= NT; i++) {
      const t = i / NT
      ids.push([])
      ns.push([])
      for (const w of [-1, 0, 1]) {
        const q = noPano(x0 + w * largura * perfilDaPena(t), s0 + L * t)
        const levanta = acima + 0.0022 * t * t + 0.0004 * (1 - Math.abs(w))
        ids[i].push(penas.vertice(q.p.addScaledVector(q.n, levanta), q.n, q.u, q.v))
        ns[i].push(q.n)
      }
    }
    for (const lado of avesso ? [1, -1] : [1]) {
      for (let i = 0; i < NT; i++) {
        for (let j = 0; j < 2; j++) {
          const quer = ns[i][j].clone().multiplyScalar(lado)
          penas.triangulo(ids[i][j], ids[i + 1][j], ids[i + 1][j + 1], quer)
          penas.triangulo(ids[i][j], ids[i + 1][j + 1], ids[i][j + 1], quer)
        }
      }
    }
    // a haste: uma tira fina no meio, um fio acima da pena
    const haste: number[][] = []
    for (let i = 0; i <= 3; i++) {
      const t = lerp(0.04, 0.84, i / 3)
      haste.push(
        [-1, 1].map((w) => {
          const q = noPano(x0 + w * 0.0007, s0 + L * t)
          return hastes.vertice(q.p.addScaledVector(q.n, acima + 0.0022 * t * t + 0.0008), q.n, q.u, q.v)
        }),
      )
    }
    const n = noPano(x0, s0 + L * 0.5).n
    for (let i = 0; i < 3; i++) {
      hastes.triangulo(haste[i][0], haste[i + 1][0], haste[i + 1][1], n)
      hastes.triangulo(haste[i][0], haste[i + 1][1], haste[i][1], n)
    }
  }
  // as fileiras: cada uma desce 55% do comprimento da de cima; a última fica com a ponta a 40% da pena abaixo da barra
  const fileiras: [number, number][] = []
  for (let s = 0.045; ; ) {
    const L = 0.038 + 0.034 * Math.min(1, s / comprimento)
    const ultima = s + L >= comprimento + 0.4 * L
    fileiras.push([ultima ? comprimento - 0.6 * L : s, L])
    if (ultima) break
    s += 0.55 * L
  }
  fileiras.forEach(([s0, L], k) => {
    const largura = L * 0.27
    const v = THREE.MathUtils.clamp((s0 + L / 2) / comprimento, 0, 1)
    const ate = m.largura[0] + (m.largura[1] - m.largura[0]) * v - largura * 0.7
    const passo = largura * 1.45
    const quantas = Math.ceil((2 * ate) / passo)
    const ultima = k === fileiras.length - 1
    for (let c = 0; c <= quantas; c++) {
      const x = -ate + ((c + (k % 2 ? 0.5 : 0)) * 2 * ate) / quantas
      if (x > ate + 1e-6) continue
      pena(x, s0, L, largura, 0.0003 * (c % 2), ultima)
    }
  })
}

/** A gola de pele: um rolo grosso em volta do pescoço, pelas costas e pelos ombros, aberto na frente, mais fino nas
 * pontas e com uns tufos. */
function geometriaDaGola(fundo: number): THREE.BufferGeometry {
  const VOLTA = 26
  const TUBO = 10
  const ABRE = 0.62 * Math.PI
  const raio = fundo - 0.012
  const posicoes: number[] = []
  const indices: number[] = []
  for (let k = 0; k <= VOLTA; k++) {
    const t = k / VOLTA
    const angulo = -ABRE + 2 * ABRE * t
    const fora = new THREE.Vector3(Math.sin(angulo), 0, -Math.cos(angulo))
    const centro = fora.clone().multiplyScalar(raio).setY(ALTO + 0.012)
    const grossura = 0.024 * Math.pow(Math.sin(Math.PI * t), 0.35)
    for (let i = 0; i < TUBO; i++) {
      const a = (2 * Math.PI * i) / TUBO
      const tufo = 1 + 0.16 * Math.sin(7 * angulo + 3 * a) * Math.sin(5 * a)
      const ponto = centro
        .clone()
        .addScaledVector(fora, Math.cos(a) * grossura * tufo)
        .addScaledVector(new THREE.Vector3(0, 1, 0), Math.sin(a) * grossura * tufo * 0.85)
      posicoes.push(ponto.x, ponto.y, ponto.z)
    }
  }
  for (let k = 0; k < VOLTA; k++) {
    for (let i = 0; i < TUBO; i++) {
      const a = k * TUBO + i
      const b = k * TUBO + ((i + 1) % TUBO)
      const c = (k + 1) * TUBO + i
      const d = (k + 1) * TUBO + ((i + 1) % TUBO)
      // a volta do tubo × a volta da gola: a normal pra fora do tubo
      indices.push(a, b, c, b, d, c)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

/** Junta vértices e triângulos de um papel, com a pele: cada vértice segue os quatro ossos da grade em volta dele. */
class Montagem {
  posicoes: number[] = []
  normais: number[] = []
  indices: number[] = []
  ossos: number[] = []
  pesos: number[] = []
  constructor(private osso?: (linha: number, coluna: number) => number) {}

  vertice(p: THREE.Vector3, n: THREE.Vector3, u: number, v: number): number {
    this.posicoes.push(p.x, p.y, p.z)
    this.normais.push(n.x, n.y, n.z)
    if (this.osso) {
      const fl = THREE.MathUtils.clamp(v, 0, 1) * (LINHAS - 1)
      const l0 = Math.min(LINHAS - 2, Math.floor(fl))
      const t = fl - l0
      const fc = ((THREE.MathUtils.clamp(u, -1, 1) + 1) / 2) * (COLUNAS - 1)
      const c0 = Math.min(COLUNAS - 2, Math.floor(fc))
      const s = fc - c0
      this.ossos.push(this.osso(l0, c0), this.osso(l0, c0 + 1), this.osso(l0 + 1, c0), this.osso(l0 + 1, c0 + 1))
      this.pesos.push((1 - t) * (1 - s), (1 - t) * s, t * (1 - s), t * s)
    }
    return this.posicoes.length / 3 - 1
  }

  /** O triângulo virado pro lado de `quer`. */
  triangulo(a: number, b: number, c: number, quer: THREE.Vector3) {
    const ponto = (i: number) => new THREE.Vector3(this.posicoes[i * 3], this.posicoes[i * 3 + 1], this.posicoes[i * 3 + 2])
    const pa = ponto(a)
    const normal = ponto(b).sub(pa).cross(ponto(c).sub(pa))
    if (normal.lengthSq() < 1e-14) return
    if (normal.dot(quer) >= 0) this.indices.push(a, b, c)
    else this.indices.push(a, c, b)
  }

  geometria(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.posicoes, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normais, 3))
    if (this.osso) {
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.ossos, 4))
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.pesos, 4))
    }
    geo.setIndex(this.indices)
    return geo
  }
}

/** A capa parada, sem pele: o expositor da Personalização e da Loja (`deFrente`: a face de fora virada pra câmera) e a
 * que voa na promoção. */
export function capaSozinha(m: ModeloDaCapa, materiais: Record<PapelDaCapa, THREE.Material>, deFrente = true): THREE.Group {
  const { porPapel, duras } = montarCapa(m, false)
  const grupo = new THREE.Group()
  for (const [papel, montada] of porPapel) grupo.add(new THREE.Mesh(montada.geometria(), materiais[papel]))
  for (const { geo, papel } of duras) grupo.add(new THREE.Mesh(geo, materiais[papel]))
  if (deFrente) grupo.rotation.y = Math.PI
  return grupo
}

// --- os ossos e a simulação -------------------------------------------------------------------------------

/** Uma cápsula do corpo que empurra o pano: os dois pontos e o raio no espaço do modelo, presa a um osso. */
interface ColisorNoModelo {
  osso: string
  a: [number, number, number]
  b: [number, number, number]
  raio: number
  /** O tronco: o pano não passa pra frente dele (`Colisor.frente`). */
  tronco?: boolean
}
const espelhar = (c: ColisorNoModelo): ColisorNoModelo => ({ ...c, osso: c.osso.replace('Left', 'Right'), a: [-c.a[0], c.a[1], c.a[2]], b: [-c.b[0], c.b[1], c.b[2]] })
const DE_UM_LADO: ColisorNoModelo[] = [
  { osso: 'LeftUpLeg', a: [0.05, 0.36, 0], b: [0.07, 0.18, 0], raio: 0.05 },
  { osso: 'LeftLeg', a: [0.07, 0.18, 0], b: [0.105, 0.01, 0], raio: 0.048 },
  { osso: 'LeftArm', a: [0.137, 0.576, 0], b: [0.232, 0.566, 0], raio: 0.036 },
  { osso: 'LeftForeArm', a: [0.232, 0.566, 0], b: [0.332, 0.562, 0], raio: 0.032 },
  { osso: 'LeftHand', a: [0.332, 0.562, 0], b: [0.385, 0.558, 0], raio: 0.03 },
]
const DO_CORPO: ColisorNoModelo[] = [
  { osso: 'Spine', a: [0, 0.33, 0], b: [0, 0.49, 0], raio: 0.086, tronco: true },
  { osso: 'Spine2', a: [0, 0.49, 0], b: [0, 0.585, 0], raio: 0.1, tronco: true },
  { osso: 'Head', a: [0, 0.7, 0], b: [0, 0.7, 0], raio: 0.08 },
  ...DE_UM_LADO,
  ...DE_UM_LADO.map(espelhar),
]
/** O corpo do cavalo, por baixo do cavaleiro (medido no modelo: uma caixa de 0,16 por 0,15 por 0,46, e a sela). */
const DO_CAVALO: ColisorNoModelo[] = [{ osso: 'Cavalo', a: [0, 0.41, -0.16], b: [0, 0.41, 0.16], raio: 0.095 }]
/** Com a couraça, o peito é mais largo. */
const RAIO_COM_COURACA = 0.115
/** A folga do pano até o corpo (além da meia grossura). */
const FOLGA = 0.004
/** Acima do quadril (no espaço do modelo, pelo peito), o pano não passa pra frente do plano do tronco: preso nas
 * costas, ele não tem como chegar na frente do peito sem atravessar o corpo. Abaixo, cai livre (atrás das pernas, na
 * reverência, no cavalo). Dos ombros pra cima, o plano recua pra trás da cabeça: no mortal, o pano passava por cima
 * dela, ficava na frente do peito e voltava por dentro do corpo; com o plano no meio da cabeça, ficava equilibrado em
 * pé em cima dela. */
const PLANO_DO_TRONCO = { acimaDe: 0.33, frente: -0.02, ombros: 0.6, cabeca: 0.7, atrasDaCabeca: -0.1 }
function frenteDoPlano(y: number): number {
  const { frente, ombros, cabeca, atrasDaCabeca } = PLANO_DO_TRONCO
  return frente + (atrasDaCabeca - frente) * THREE.MathUtils.clamp((y - ombros) / (cabeca - ombros), 0, 1)
}

interface Colisor {
  osso: THREE.Bone
  /** Os pontos no espaço do osso e, a cada quadro, no mundo. */
  a: THREE.Vector3
  b: THREE.Vector3
  raio: number
  noMundoA: THREE.Vector3
  noMundoB: THREE.Vector3
  raioNoMundo: number
  /** No passo da simulação (o corpo entre o quadro de antes e o de agora). */
  noPassoA: THREE.Vector3
  noPassoB: THREE.Vector3
  /** Nas cápsulas da arma guardada debaixo da capa: as pontas no referencial da arma. No golpe, seguem a arma solta
   * (`userData.matrizDaArmaNova`, no mundo), e o pano é empurrado por ela saindo de baixo dele. */
  daArma?: { a: THREE.Vector3; b: THREE.Vector3 }
  /** No tronco: a frente do corpo no espaço do osso (e, a cada quadro, no mundo). O pano não passa pra frente dele: nas
   * cápsulas redondas, com o corpo inclinado (a corrida, o mortal, a queda), ele escorregava pelos lados e terminava
   * pendurado na frente da barriga, como se atravessasse o corpo. */
  frente?: THREE.Vector3
  frenteNoMundo?: THREE.Vector3
  frenteNoPasso: THREE.Vector3
  /** No passo: o meio da cápsula e até onde ela alcança dele (o teste rápido antes da conta). */
  meio: THREE.Vector3
  alcance: number
  /** O corpo do cavalo: sai quando o cavalo foge e o cavaleiro fica sozinho (`userData.semCavalo`). */
  doCavalo?: boolean
  /** A arma guardada debaixo do pano e o suporte dela: a `frente` aponta pro corpo, e o pano fica sempre do lado de fora
   * (também nos trechos entre os pontos). Na corrida, o tronco inclina e a ponta da Espada Antiga, presa no peito, sai
   * pra trás das pernas: empurrado pro lado mais perto, o pano passava pra dentro dela e a lâmina aparecia por cima da
   * capa (pedido do usuário, 2/1/2027). */
  debaixo?: boolean
  /** Neste quadro, o pano só sai pra um lado (`frente`): o tronco sempre, a arma guardada fora do golpe. */
  umLado?: boolean
  /** A arma do golpe (`userData.armaNaCapa`, do motor do arsenal): do cabo até a ponta, no mundo; sem golpe, desligada. */
  naMao?: boolean
  desligado?: boolean
}

/** A arma guardada debaixo da capa (a Espada Antiga): o osso, o referencial dela no espaço do modelo, o fundo da capa
 * por cima dela e as cápsulas em que o pano esbarra (no referencial da arma). */
export interface ArmaDebaixoDaCapa {
  osso: string
  matriz: THREE.Matrix4
  fundo: number
  colisores: { a: [number, number, number]; b: [number, number, number]; raio: number }[]
  /** O que fica nas costas com a arma fora (as tiras, as abas abertas): presas ao osso, não seguem a arma. */
  suporte?: { a: [number, number, number]; b: [number, number, number]; raio: number }[]
}

/** O que fica nas costas por cima do pano (a aljava do arco): o osso, o referencial no espaço do modelo e as cápsulas
 * (nele) em que o pano solto esbarra. */
export interface CoisaPorCimaDaCapa {
  osso: string
  matriz: THREE.Matrix4
  colisores: { a: [number, number, number]; b: [number, number, number]; raio: number }[]
}

/** A capa viva de uma peça (`userData.capa`). */
interface CapaViva {
  pai: THREE.Bone
  /** Do espaço do modelo pro do osso do peito, na pose de ligação. */
  doModelo: THREE.Matrix4
  ossos: THREE.Bone[]
  /** Cada ponto da grade parado, no espaço do modelo. */
  descanso: Float32Array
  /** Os pontos acima da tira das costas (`prenderNaTira`): presos nas costas enquanto a tira está lá. */
  presos: Uint8Array
  /** A tira está sempre lá (a arma da torre), ou só quando a arma de mão vai pras costas. */
  tiraSempre: boolean
  /** A tira estava lá no quadro de antes (o pano preso agora começa de onde ele está). */
  naTiraAntes: boolean
  pos: Float32Array
  ant: Float32Array
  alvo: Float32Array
  alvoAntes: Float32Array
  livre: Float32Array
  varetas: { a: Uint16Array; b: Uint16Array; comprimento: Float32Array; rigidez: Float32Array }
  /** Os trechos da grade (de lado e de cima pra baixo) que também batem nas cápsulas: a malha entre dois pontos é
   * quase a reta entre eles, e ela atravessava a cabeça e o tronco com os dois pontos do lado de fora (no mortal, o
   * pano passando por cima da cabeça). */
  trechos: { a: Uint16Array; b: Uint16Array }
  colisores: Colisor[]
  /** A simulação começou (senão, a próxima começa da capa parada). */
  viva: boolean
  /** Do espaço do modelo pro mundo no quadro de antes (o corpo anda de lá até o de agora em passos). */
  mAntes: THREE.Matrix4
  fase: number
}

const nomeDoOsso = (osso: THREE.Bone) => osso.name.replace(/^mixamorig:?/, '')
const quase = (a: THREE.Matrix4, b: THREE.Matrix4) => a.elements.every((x, i) => Math.abs(x - b.elements[i]) < 1e-5)

/** O giro do pano num ponto da grade, pelos vizinhos: x pro lado (+u), y pra cima (-v) e z saindo da face de dentro. */
function giroDaGrade(pontos: Float32Array, linha: number, coluna: number, alvo: THREE.Quaternion): THREE.Quaternion {
  const i = (l: number, c: number) => (l * COLUNAS + c) * 3
  const cE = Math.max(0, coluna - 1)
  const cD = Math.min(COLUNAS - 1, coluna + 1)
  const lC = Math.max(0, linha - 1)
  const lB = Math.min(LINHAS - 1, linha + 1)
  const ie = i(linha, cE)
  const id = i(linha, cD)
  const ic = i(lC, coluna)
  const ib = i(lB, coluna)
  _x.set(pontos[id] - pontos[ie], pontos[id + 1] - pontos[ie + 1], pontos[id + 2] - pontos[ie + 2]).normalize()
  _y.set(pontos[ic] - pontos[ib], pontos[ic + 1] - pontos[ib + 1], pontos[ic + 2] - pontos[ib + 2])
  _z.crossVectors(_x, _y).normalize()
  _y.crossVectors(_z, _x)
  _base.makeBasis(_x, _y, _z)
  return alvo.setFromRotationMatrix(_base)
}
const _x = new THREE.Vector3()
const _y = new THREE.Vector3()
const _z = new THREE.Vector3()
const _base = new THREE.Matrix4()

/**
 * Põe os ossos da capa na peça e estende o esqueleto das malhas do modelo com eles. Chamada ao vestir, antes de as
 * partes se ligarem aos ossos. Devolve o índice do osso de cada ponto da grade, pra pele da malha da capa.
 */
export function prepararCapa(grupo: THREE.Object3D, corpo: THREE.SkinnedMesh, malhas: THREE.SkinnedMesh[], m: ModeloDaCapa, couraca: boolean, tipo: string, arma?: ArmaDebaixoDaCapa, porCima?: CoisaPorCimaDaCapa): ((linha: number, coluna: number) => number) | null {
  const esqueleto = corpo.skeleton
  const iPai = esqueleto.bones.findIndex((osso) => nomeDoOsso(osso) === 'Spine2')
  if (iPai < 0) return null
  const pai = esqueleto.bones[iPai]
  const doModelo = esqueleto.boneInverses[iPai].clone().multiply(corpo.bindMatrix)
  const semLigacao = corpo.bindMatrix.clone().invert()
  const fundo = fundoDe(couraca, arma?.fundo)
  const descanso = new Float32Array(COLUNAS * LINHAS * 3)
  const p = new THREE.Vector3()
  for (let l = 0; l < LINHAS; l++) {
    for (let c = 0; c < COLUNAS; c++) {
      pontoDaCapa(m, fundo, -1 + (2 * c) / (COLUNAS - 1), l / (LINHAS - 1), p).toArray(descanso, (l * COLUNAS + c) * 3)
    }
  }
  const ossos: THREE.Bone[] = []
  const inversas: THREE.Matrix4[] = []
  const giro = new THREE.Quaternion()
  const um = new THREE.Vector3(1, 1, 1)
  for (let l = 0; l < LINHAS; l++) {
    for (let c = 0; c < COLUNAS; c++) {
      // o osso parado: no ponto, com o giro do pano ali (no espaço do modelo)
      const noModelo = new THREE.Matrix4().compose(p.fromArray(descanso, (l * COLUNAS + c) * 3), giroDaGrade(descanso, l, c, giro), um)
      const osso = new THREE.Bone()
      osso.name = `Capa${l}_${c}`
      new THREE.Matrix4().multiplyMatrices(doModelo, noModelo).decompose(osso.position, osso.quaternion, osso.scale)
      pai.add(osso)
      ossos.push(osso)
      inversas.push(noModelo.clone().invert().multiply(semLigacao))
    }
  }
  const base = esqueleto.bones.length
  const estendido = new THREE.Skeleton([...esqueleto.bones, ...ossos], [...esqueleto.boneInverses, ...inversas])
  for (const malha of malhas) {
    const outro = malha.skeleton
    const igual = outro === esqueleto || (outro.bones.length === esqueleto.bones.length && outro.bones.every((osso, i) => osso === esqueleto.bones[i]) && outro.boneInverses.every((mat, i) => quase(mat, esqueleto.boneInverses[i])))
    if (igual) malha.bind(estendido, malha.bindMatrix)
  }

  // as varetas: dos lados, de baixo, as diagonais e as de dois em dois (a dobra)
  const pares: [number, number, number][] = []
  const k = (l: number, c: number) => l * COLUNAS + c
  for (let l = 0; l < LINHAS; l++) {
    for (let c = 0; c < COLUNAS; c++) {
      if (c + 1 < COLUNAS) pares.push([k(l, c), k(l, c + 1), 1])
      if (l + 1 < LINHAS) pares.push([k(l, c), k(l + 1, c), 1])
      if (l + 1 < LINHAS && c + 1 < COLUNAS) pares.push([k(l, c), k(l + 1, c + 1), 0.7], [k(l, c + 1), k(l + 1, c), 0.7])
      if (c + 2 < COLUNAS) pares.push([k(l, c), k(l, c + 2), 0.35])
      if (l + 2 < LINHAS) pares.push([k(l, c), k(l + 2, c), 0.35])
    }
  }
  // as da linha de cima, presas as duas pontas, não contam
  const varetas = pares.filter(([a, b]) => a >= COLUNAS || b >= COLUNAS)
  const trechos = varetas.filter(([, , rigidez]) => rigidez === 1)
  const comprimento = new Float32Array(varetas.length)
  varetas.forEach(([a, b], i) => {
    comprimento[i] = Math.hypot(descanso[a * 3] - descanso[b * 3], descanso[a * 3 + 1] - descanso[b * 3 + 1], descanso[a * 3 + 2] - descanso[b * 3 + 2])
  })

  const colisores: Colisor[] = []
  const indiceDoOsso = new Map(esqueleto.bones.map((osso, i) => [nomeDoOsso(osso), i]))
  for (const colisor of [...DO_CORPO, ...(tipo === 'n' ? DO_CAVALO : [])]) {
    const i = indiceDoOsso.get(colisor.osso)
    if (i === undefined) continue
    // do espaço do modelo pro do osso, na pose de ligação
    const paraOOsso = esqueleto.boneInverses[i].clone().multiply(corpo.bindMatrix)
    const raio = couraca && colisor.osso === 'Spine2' ? RAIO_COM_COURACA : colisor.raio
    const a = new THREE.Vector3(...colisor.a).applyMatrix4(paraOOsso)
    const b = new THREE.Vector3(...colisor.b).applyMatrix4(paraOOsso)
    const frente = colisor.tronco ? new THREE.Vector3(0, 0, 1).transformDirection(paraOOsso) : undefined
    colisores.push({ osso: esqueleto.bones[i], a, b, raio, noMundoA: new THREE.Vector3(), noMundoB: new THREE.Vector3(), raioNoMundo: 0, noPassoA: new THREE.Vector3(), noPassoB: new THREE.Vector3(), frente, frenteNoMundo: frente && new THREE.Vector3(), frenteNoPasso: new THREE.Vector3(), meio: new THREE.Vector3(), alcance: 0, doCavalo: colisor.osso === 'Cavalo' })
  }
  // a arma debaixo da capa: presa ao osso dela, como as do corpo (no golpe, segue a arma solta)
  const iArma = arma ? indiceDoOsso.get(arma.osso) : undefined
  if (arma && iArma !== undefined) {
    const paraOOsso = esqueleto.boneInverses[iArma].clone().multiply(corpo.bindMatrix).multiply(arma.matriz)
    // o corpo, visto da arma: o -Z dela (o +Z sai das costas)
    const praDentro = () => new THREE.Vector3(0, 0, -1).transformDirection(paraOOsso)
    for (const c of arma.colisores) {
      const naArma = { a: new THREE.Vector3(...c.a), b: new THREE.Vector3(...c.b) }
      colisores.push({ osso: esqueleto.bones[iArma], a: naArma.a.clone().applyMatrix4(paraOOsso), b: naArma.b.clone().applyMatrix4(paraOOsso), raio: c.raio, noMundoA: new THREE.Vector3(), noMundoB: new THREE.Vector3(), raioNoMundo: 0, noPassoA: new THREE.Vector3(), noPassoB: new THREE.Vector3(), frente: praDentro(), frenteNoMundo: new THREE.Vector3(), frenteNoPasso: new THREE.Vector3(), meio: new THREE.Vector3(), alcance: 0, daArma: naArma, debaixo: true })
    }
    // as tiras e as abas abertas ficam nas costas quando a arma sai: o pano cai por cima delas
    for (const c of arma.suporte ?? []) {
      colisores.push({ osso: esqueleto.bones[iArma], a: new THREE.Vector3(...c.a).applyMatrix4(paraOOsso), b: new THREE.Vector3(...c.b).applyMatrix4(paraOOsso), raio: c.raio, noMundoA: new THREE.Vector3(), noMundoB: new THREE.Vector3(), raioNoMundo: 0, noPassoA: new THREE.Vector3(), noPassoB: new THREE.Vector3(), frente: praDentro(), frenteNoMundo: new THREE.Vector3(), frenteNoPasso: new THREE.Vector3(), meio: new THREE.Vector3(), alcance: 0, debaixo: true })
    }
  }

  // o que fica por cima do pano nas costas (a aljava): presa ao osso dela, o pano solto esbarra por baixo
  const iPorCima = porCima ? indiceDoOsso.get(porCima.osso) : undefined
  if (porCima && iPorCima !== undefined) {
    const paraOOsso = esqueleto.boneInverses[iPorCima].clone().multiply(corpo.bindMatrix).multiply(porCima.matriz)
    for (const c of porCima.colisores) {
      colisores.push({ osso: esqueleto.bones[iPorCima], a: new THREE.Vector3(...c.a).applyMatrix4(paraOOsso), b: new THREE.Vector3(...c.b).applyMatrix4(paraOOsso), raio: c.raio, noMundoA: new THREE.Vector3(), noMundoB: new THREE.Vector3(), raioNoMundo: 0, noPassoA: new THREE.Vector3(), noPassoB: new THREE.Vector3(), frenteNoPasso: new THREE.Vector3(), meio: new THREE.Vector3(), alcance: 0 })
    }
  }

  // a arma do golpe (uma só, refeita a cada quadro): o osso não conta
  colisores.push({ osso: pai, a: new THREE.Vector3(), b: new THREE.Vector3(), raio: 0, noMundoA: new THREE.Vector3(), noMundoB: new THREE.Vector3(), raioNoMundo: 0, noPassoA: new THREE.Vector3(), noPassoB: new THREE.Vector3(), frenteNoPasso: new THREE.Vector3(), meio: new THREE.Vector3(), alcance: 0, naMao: true, desligado: true })

  // com a arma debaixo, o pano parado passa por trás dela (os ossos já estão ligados à capa lisa: a malha acompanha)
  if (arma) afastarDaArma(descanso, arma)

  const total = COLUNAS * LINHAS
  const viva: CapaViva = {
    pai,
    doModelo,
    ossos,
    descanso,
    presos: new Uint8Array(total),
    tiraSempre: false,
    naTiraAntes: false,
    pos: new Float32Array(total * 3),
    ant: new Float32Array(total * 3),
    alvo: new Float32Array(total * 3),
    alvoAntes: new Float32Array(total * 3),
    livre: new Float32Array(total).map((_, i) => (i < COLUNAS ? 0 : 1)),
    varetas: { a: Uint16Array.from(varetas, (v) => v[0]), b: Uint16Array.from(varetas, (v) => v[1]), comprimento, rigidez: Float32Array.from(varetas, (v) => v[2]) },
    trechos: { a: Uint16Array.from(trechos, (v) => v[0]), b: Uint16Array.from(trechos, (v) => v[1]) },
    colisores,
    viva: false,
    mAntes: new THREE.Matrix4(),
    fase: Math.random() * Math.PI * 2,
  }
  grupo.userData.capa = viva
  return (linha, coluna) => base + linha * COLUNAS + coluna
}

/** Leva pra trás da arma (pra fora das costas, -Z) cada ponto da capa parada que cairia dentro das cápsulas dela, pra o
 * pano começar por cima da arma: empurrado pro lado mais perto, o alto preso nos ombros passaria por baixo da guarda. */
function afastarDaArma(descanso: Float32Array, arma: ArmaDebaixoDaCapa) {
  const capsulas = [...arma.colisores, ...(arma.suporte ?? [])].map((c) => ({ a: new THREE.Vector3(...c.a).applyMatrix4(arma.matriz), b: new THREE.Vector3(...c.b).applyMatrix4(arma.matriz), raio: c.raio + GROSSURA / 2 + FOLGA }))
  const p = new THREE.Vector3()
  const q = new THREE.Vector3()
  const ab = new THREE.Vector3()
  for (let i = 0; i < descanso.length; i += 3) {
    p.fromArray(descanso, i)
    for (const c of capsulas) {
      ab.subVectors(c.b, c.a)
      q.subVectors(p, c.a)
      const s = ab.lengthSq() > 1e-12 ? THREE.MathUtils.clamp(q.dot(ab) / ab.lengthSq(), 0, 1) : 0
      q.copy(c.a).addScaledVector(ab, s)
      const deLado = Math.hypot(p.x - q.x, p.y - q.y)
      if (deLado >= c.raio) continue
      p.z = Math.min(p.z, q.z - Math.sqrt(c.raio * c.raio - deLado * deLado))
    }
    p.toArray(descanso, i)
  }
}

/** As tiras que passam por cima da capa nas costas (a das armas): o pano acima delas fica preso nas costas enquanto a
 * tira está lá (sempre, na torre com a arma nas costas; na luta de mãos, no bispo, na rainha e no rei). */
export function prenderNaTira(grupo: THREE.Object3D, tiras: Talabarte[], sempre: boolean) {
  const capa = grupo.userData.capa as CapaViva | undefined
  if (!capa || !tiras.length) return
  capa.tiraSempre = sempre
  for (let i = COLUNAS; i < COLUNAS * LINHAS; i++) {
    const x = capa.descanso[i * 3]
    const y = capa.descanso[i * 3 + 1]
    // a altura da tira nas costas, no lado do ponto (a reta das costas, deitada no ombro e no quadril)
    capa.presos[i] = tiras.some((t) => y >= THREE.MathUtils.clamp(t.yCostas + t.subidaCostas * 0.9 * x * t.ombro, 0.385, 0.608) - 0.015) ? 1 : 0
  }
}

/** As malhas da capa (o pano por papel, com a pele) e o que fica duro no peito (a gola, os broches), no espaço do
 * modelo. */
export function malhasDaCapa(m: ModeloDaCapa, couraca: boolean, osso: (linha: number, coluna: number) => number, fundoMinimo = 0) {
  const { porPapel, duras } = montarCapa(m, couraca, osso, fundoMinimo)
  return { pano: [...porPapel].map(([papel, montada]) => ({ papel, geo: montada.geometria() })), duras }
}

// a cada quadro
const _m = new THREE.Matrix4()
const _semPai = new THREE.Matrix4()
const _mundo = new THREE.Matrix4()
const _local = new THREE.Matrix4()
const _p = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3()
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _e = new THREE.Vector3()
const _costas = new THREE.Vector3()
const _lado = new THREE.Vector3()
const _pA = new THREE.Vector3()
const _qA = new THREE.Quaternion()
const _sA = new THREE.Vector3()
const _pB = new THREE.Vector3()
const _qB = new THREE.Quaternion()
const _sB = new THREE.Vector3()
const _pPasso = new THREE.Vector3()
const _qPasso = new THREE.Quaternion()
const _sPasso = new THREE.Vector3()
const _mPasso = new THREE.Matrix4()
const _doFim = new THREE.Matrix4()
const _inversa = new THREE.Matrix4()
const _rigido = new THREE.Matrix4()

/** A gravidade das peças, no espaço do modelo (a peça tem uns 0,77 de altura pra 1,75 m). */
const GRAVIDADE = 4.3
/** O ar freando o pano (por segundo). */
const ARRASTO = 1.6
/** O passo da simulação e o máximo de passos por quadro (no ritmo de descanso, o quadro de 0,1 s). */
const PASSO = 1 / 60
const MAXIMO_DE_PASSOS = 6
const VOLTAS_DAS_VARETAS = 3
/** O giro do corpo que o pano sente, por segundo (uma volta a cada 1,05 s). Mais rápido que isso (o dedo girando a
 * peça na Loja, o cartão que volta à vista já girado), o pano acompanha o resto duro, junto com o corpo: senão ele
 * ficava pra trás e enrolava no corpo, passando pelo peito e pelos braços (visto pelo usuário, 25/12). */
const GIRO_SENTIDO = 6
/** O giro do corpo em cada passo da simulação, no máximo: o corpo gira contínuo, não aos saltos de um quadro. */
const GIRO_POR_PASSO = 0.08

/**
 * A cada quadro, depois de todas as poses: a capa de cada peça segue o corpo. `segundos` 0 (o congelamento do impacto)
 * deixa o pano onde está.
 */
export function atualizarCapas(pecas: Iterable<THREE.Object3D>, segundos: number, agora = performance.now()) {
  if (segundos <= 0) return
  for (const peca of pecas) {
    const capa = peca.userData.capa as CapaViva | undefined
    if (!capa || !peca.visible || !capa.pai.parent) continue
    simular(capa, peca, Math.min(segundos, MAXIMO_DE_PASSOS * PASSO), agora)
  }
}

function simular(capa: CapaViva, peca: THREE.Object3D, segundos: number, agora: number) {
  peca.updateWorldMatrix(true, true)
  _m.multiplyMatrices(capa.pai.matrixWorld, capa.doModelo)
  const escala = _e.setFromMatrixColumn(_m, 0).length()
  if (!(escala > 1e-6)) return
  const { pos, ant, alvo, alvoAntes, descanso, livre, presos } = capa
  const total = COLUNAS * LINHAS
  // a primeira vez, ou a peça que mudou de lugar de uma vez (o tabuleiro montado de novo): a capa parada
  const meio = Math.floor(COLUNAS / 2) * 3
  _p.fromArray(descanso, meio).applyMatrix4(_m)
  const pulou = Math.hypot(_p.x - alvoAntes[meio], _p.y - alvoAntes[meio + 1], _p.z - alvoAntes[meio + 2]) > 0.7 * escala
  if (!capa.viva || pulou) {
    for (let i = 0; i < total; i++) {
      _p.fromArray(descanso, i * 3).applyMatrix4(_m)
      _p.toArray(pos, i * 3)
      _p.toArray(ant, i * 3)
      _p.toArray(alvo, i * 3)
    }
    alvoAntes.set(alvo)
    capa.mAntes.copy(_m)
    capa.viva = true
  }
  // o giro do corpo neste quadro: o pano sente até GIRO_SENTIDO por segundo, e o que passa disso ele acompanha duro
  // (o pano inteiro gira junto com o corpo, com a forma e o embalo que tinha)
  capa.mAntes.decompose(_pA, _qA, _sA)
  _m.decompose(_pB, _qB, _sB)
  const giro = _qA.angleTo(_qB)
  const sentido = GIRO_SENTIDO * segundos
  if (giro > sentido) {
    const resto = 1 - sentido / giro
    _pA.lerp(_pB, resto)
    _qA.slerp(_qB, resto)
    _sA.lerp(_sB, resto)
    _rigido.compose(_pA, _qA, _sA).multiply(_inversa.copy(capa.mAntes).invert())
    for (let i = COLUNAS; i < total; i++) {
      const k = i * 3
      _p.fromArray(pos, k).applyMatrix4(_rigido).toArray(pos, k)
      _p.fromArray(ant, k).applyMatrix4(_rigido).toArray(ant, k)
    }
  }
  capa.mAntes.copy(_m)
  // a tira das costas está lá?
  const suporte = peca.userData.suporteNasCostas as { malhas: THREE.Object3D[] } | undefined
  const naTira = capa.tiraSempre || Boolean(suporte?.malhas.some((malha) => malha.visible))
  /** A tira acabou de chegar: o pano que ela prende sai de onde ele está. */
  const recemPresos = naTira && !capa.naTiraAntes
  for (let i = 0; i < total; i++) {
    if (i >= COLUNAS && !(naTira && presos[i])) continue
    _p.fromArray(descanso, i * 3).applyMatrix4(_m).toArray(alvo, i * 3)
    if (i >= COLUNAS && recemPresos) for (let e = 0; e < 3; e++) alvoAntes[i * 3 + e] = pos[i * 3 + e]
  }
  capa.naTiraAntes = naTira

  // as cápsulas do corpo, no mundo (na pose de agora; em cada passo, levadas junto com o peito)
  const margem = (GROSSURA / 2 + FOLGA) * escala
  const armaNoGolpe = peca.userData.matrizDaArmaNova as THREE.Matrix4 | undefined
  const semCavalo = Boolean(peca.userData.semCavalo)
  const armaNaCapa = peca.userData.armaNaCapa as { matriz: THREE.Matrix4; ponta: number; raio: number } | undefined
  for (const c of capa.colisores) {
    if (c.naMao) {
      c.desligado = !armaNaCapa
      if (armaNaCapa) {
        c.noMundoA.set(0, 0, 0).applyMatrix4(armaNaCapa.matriz)
        c.noMundoB.set(armaNaCapa.ponta, 0, 0).applyMatrix4(armaNaCapa.matriz)
        c.raioNoMundo = armaNaCapa.raio * _e.setFromMatrixColumn(armaNaCapa.matriz, 0).length() + margem
      }
      continue
    }
    c.desligado = semCavalo && c.doCavalo
    if (c.daArma && armaNoGolpe) {
      c.noMundoA.copy(c.daArma.a).applyMatrix4(armaNoGolpe)
      c.noMundoB.copy(c.daArma.b).applyMatrix4(armaNoGolpe)
    } else {
      c.noMundoA.copy(c.a).applyMatrix4(c.osso.matrixWorld)
      c.noMundoB.copy(c.b).applyMatrix4(c.osso.matrixWorld)
    }
    if (c.frente && c.frenteNoMundo) c.frenteNoMundo.copy(c.frente).transformDirection(c.osso.matrixWorld)
    // no golpe, a arma sai de baixo do pano e o empurra pro lado mais perto
    c.umLado = Boolean(c.frenteNoMundo) && !(c.daArma && armaNoGolpe)
    c.raioNoMundo = c.raio * escala + margem
  }
  const chao = peca.getWorldPosition(_a).y + margem
  // um vento leve, pra trás da peça e de lado, que vai e volta
  _costas.set(0, 0, -1).transformDirection(_m)
  _lado.set(1, 0, 0).transformDirection(_m)
  const t = agora / 1000 + capa.fase
  const brisa = GRAVIDADE * escala * 0.08
  const ventoX = (_costas.x * (0.6 + 0.4 * Math.sin(t * 0.9)) + _lado.x * 0.35 * Math.sin(t * 1.3)) * brisa
  const ventoZ = (_costas.z * (0.6 + 0.4 * Math.sin(t * 0.9)) + _lado.z * 0.35 * Math.sin(t * 1.3)) * brisa

  const passos = Math.max(1, Math.ceil(segundos / PASSO - 1e-6), Math.ceil(Math.min(giro, sentido) / GIRO_POR_PASSO))
  const h = segundos / passos
  const freio = 1 - ARRASTO * h
  const queda = GRAVIDADE * escala * h * h
  const { a: va, b: vb, comprimento, rigidez } = capa.varetas
  _inversa.copy(_m).invert()
  for (let passo = 1; passo <= passos; passo++) {
    const f = passo / passos
    // o corpo neste passo, entre o de antes (ou de onde o pano passou a sentir o giro) e o de agora
    _mPasso.compose(_pPasso.copy(_pA).lerp(_pB, f), _qPasso.copy(_qA).slerp(_qB, f), _sPasso.copy(_sA).lerp(_sB, f))
    _doFim.multiplyMatrices(_mPasso, _inversa)
    _paraOModelo.copy(_mPasso).invert()
    for (const c of capa.colisores) {
      c.noPassoA.copy(c.noMundoA).applyMatrix4(_doFim)
      c.noPassoB.copy(c.noMundoB).applyMatrix4(_doFim)
      if (c.frenteNoMundo) c.frenteNoPasso.copy(c.frenteNoMundo).transformDirection(_doFim)
      c.meio.addVectors(c.noPassoA, c.noPassoB).multiplyScalar(0.5)
      c.alcance = c.noPassoA.distanceTo(c.noPassoB) / 2 + c.raioNoMundo * (c.umLado ? 2.5 : 1)
    }
    for (let i = 0; i < total; i++) {
      const k = i * 3
      if (i < COLUNAS || (naTira && presos[i])) {
        // presos: andam junto com o corpo; o que a tira acabou de prender vai de onde estava até o lugar dele
        ant[k] = pos[k]
        ant[k + 1] = pos[k + 1]
        ant[k + 2] = pos[k + 2]
        if (i >= COLUNAS && recemPresos) for (let e = 0; e < 3; e++) pos[k + e] = alvoAntes[k + e] + (alvo[k + e] - alvoAntes[k + e]) * f
        else _p.fromArray(descanso, k).applyMatrix4(_mPasso).toArray(pos, k)
        continue
      }
      const x = pos[k]
      const y = pos[k + 1]
      const z = pos[k + 2]
      pos[k] += (x - ant[k]) * freio + ventoX * h * h
      pos[k + 1] += (y - ant[k + 1]) * freio - queda
      pos[k + 2] += (z - ant[k + 2]) * freio + ventoZ * h * h
      ant[k] = x
      ant[k + 1] = y
      ant[k + 2] = z
    }
    for (let volta = 0; volta < VOLTAS_DAS_VARETAS; volta++) {
      for (let n = 0; n < va.length; n++) {
        const a = va[n] * 3
        const b = vb[n] * 3
        const la = naTira && presos[va[n]] ? 0 : livre[va[n]]
        const lb = naTira && presos[vb[n]] ? 0 : livre[vb[n]]
        const soma = la + lb
        if (soma === 0) continue
        const dx = pos[b] - pos[a]
        const dy = pos[b + 1] - pos[a + 1]
        const dz = pos[b + 2] - pos[a + 2]
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
        if (d < 1e-9) continue
        const corrige = (((d - comprimento[n] * escala) / d) * rigidez[n]) / soma
        pos[a] += dx * corrige * la
        pos[a + 1] += dy * corrige * la
        pos[a + 2] += dz * corrige * la
        pos[b] -= dx * corrige * lb
        pos[b + 1] -= dy * corrige * lb
        pos[b + 2] -= dz * corrige * lb
      }
    }
    // o corpo empurra o pano pra fora, e o chão o segura (o que encosta perde a velocidade contra eles)
    for (let i = COLUNAS; i < total; i++) {
      if (naTira && presos[i]) continue
      const k = i * 3
      _p.fromArray(pos, k)
      _antes.copy(_p)
      if (paraFora(_p, capa.colisores)) {
        ant[k] += _p.x - _antes.x
        ant[k + 1] += _p.y - _antes.y
        ant[k + 2] += _p.z - _antes.z
      }
      _noModelo.copy(_p).applyMatrix4(_paraOModelo)
      const limite = frenteDoPlano(_noModelo.y)
      if (_noModelo.y > PLANO_DO_TRONCO.acimaDe && _noModelo.z > limite) {
        // no plano, o pano para de ir pra frente (guardando a velocidade, ficava prensado nele, em pé)
        _noModelo.z = limite
        _p.copy(_noModelo).applyMatrix4(_mPasso)
        _antes.fromArray(ant, k).applyMatrix4(_paraOModelo)
        if (_antes.z < limite) {
          _antes.z = limite
          _antes.applyMatrix4(_mPasso).toArray(ant, k)
        }
      }
      if (_p.y < chao) {
        ant[k + 1] = chao
        _p.y = chao
        ant[k] += (_p.x - ant[k]) * 0.3
        ant[k + 2] += (_p.z - ant[k + 2]) * 0.3
      }
      _p.toArray(pos, k)
    }
    // os trechos entre os pontos: o ponto mais perto de cada cápsula sai dela, e os dois pontos andam na proporção
    const trechos = capa.trechos
    for (let n = 0; n < trechos.a.length; n++) {
      const ia = trechos.a[n]
      const ib = trechos.b[n]
      const la = ia < COLUNAS || (naTira && presos[ia]) ? 0 : 1
      const lb = ib < COLUNAS || (naTira && presos[ib]) ? 0 : 1
      if (la + lb === 0) continue
      _pA2.fromArray(pos, ia * 3)
      _pB2.fromArray(pos, ib * 3)
      if (!trechoParaFora(_pA2, _pB2, la, lb, capa.colisores, 0.05 * escala)) continue
      for (let e = 0; e < 3; e++) {
        const da = _pA2.getComponent(e) - pos[ia * 3 + e]
        const db = _pB2.getComponent(e) - pos[ib * 3 + e]
        pos[ia * 3 + e] += da
        ant[ia * 3 + e] += da
        pos[ib * 3 + e] += db
        ant[ib * 3 + e] += db
      }
    }
  }
  alvoAntes.set(alvo)

  // os ossos: no ponto, com o giro do pano ali, no tamanho da peça
  _semPai.copy(capa.pai.matrixWorld).invert()
  _s.set(escala, escala, escala)
  for (let l = 0; l < LINHAS; l++) {
    for (let c = 0; c < COLUNAS; c++) {
      const i = l * COLUNAS + c
      giroDaGrade(pos, l, c, _q)
      _mundo.compose(_p.fromArray(pos, i * 3), _q, _s)
      _local.multiplyMatrices(_semPai, _mundo)
      const osso = capa.ossos[i]
      _local.decompose(osso.position, osso.quaternion, osso.scale)
    }
  }
}

/** O pano pra fora das cápsulas do corpo e pra trás do tronco (`Colisor.frente`); diz se mexeu. */
function paraFora(p: THREE.Vector3, colisores: Colisor[]): boolean {
  let mexeu = false
  for (const c of colisores) {
    if (c.desligado || p.distanceToSquared(c.meio) > c.alcance * c.alcance) continue
    _b.subVectors(c.noPassoB, c.noPassoA)
    const comprimento2 = _b.lengthSq()
    const s = comprimento2 > 1e-12 ? THREE.MathUtils.clamp(_a.subVectors(p, c.noPassoA).dot(_b) / comprimento2, 0, 1) : 0
    _a.copy(c.noPassoA).addScaledVector(_b, s)
    _s.subVectors(p, _a)
    if (c.umLado && s > 0 && s < 1) {
      // na frente do meio do tronco e dentro da largura dele: vai pras costas, no mesmo lado (perto da beira do corpo,
      // onde o pano chega escorregando, o salto é pequeno). Longe na frente, é o pano voando (o mortal): fica.
      const frente = _s.dot(c.frenteNoPasso)
      if (frente > 0 && frente < c.raioNoMundo * 2.5) {
        _lado2.copy(_s).addScaledVector(c.frenteNoPasso, -frente)
        const deLado = _lado2.length()
        if (deLado < c.raioNoMundo) {
          p.copy(_a).add(_lado2).addScaledVector(c.frenteNoPasso, -Math.sqrt(c.raioNoMundo * c.raioNoMundo - deLado * deLado))
          mexeu = true
          continue
        }
      }
    }
    const d = _s.length()
    if (d >= c.raioNoMundo) continue
    if (d < 1e-9) _s.copy(_costas)
    else _s.divideScalar(d)
    p.addScaledVector(_s, c.raioNoMundo - d)
    mexeu = true
  }
  return mexeu
}
const _antes = new THREE.Vector3()
const _noModelo = new THREE.Vector3()
const _paraOModelo = new THREE.Matrix4()
const _lado2 = new THREE.Vector3()
const _pA2 = new THREE.Vector3()
const _pB2 = new THREE.Vector3()
const _d1 = new THREE.Vector3()
const _d2 = new THREE.Vector3()
const _r = new THREE.Vector3()
const _c1 = new THREE.Vector3()
const _c2 = new THREE.Vector3()

/** O trecho de `a` a `b` (o quanto cada ponta anda: `la`, `lb`, 0 na presa) pra fora das cápsulas: o ponto do trecho
 * mais perto do eixo de cada uma sai até a beira dela, e as pontas andam pelo peso delas nesse ponto (até `maximo` por
 * passo, pra ponta perto da presa não saltar). Diz se mexeu. */
function trechoParaFora(a: THREE.Vector3, b: THREE.Vector3, la: number, lb: number, colisores: Colisor[], maximo: number): boolean {
  let mexeu = false
  _d1.addVectors(a, b).multiplyScalar(0.5)
  const meioX = _d1.x
  const meioY = _d1.y
  const meioZ = _d1.z
  const metade = a.distanceTo(b) / 2
  for (const c of colisores) {
    const perto = metade + c.alcance
    if (c.desligado || (meioX - c.meio.x) ** 2 + (meioY - c.meio.y) ** 2 + (meioZ - c.meio.z) ** 2 > perto * perto) continue
    // os pontos mais perto entre o trecho e o eixo da cápsula
    _d1.subVectors(b, a)
    _d2.subVectors(c.noPassoB, c.noPassoA)
    _r.subVectors(a, c.noPassoA)
    const aa = _d1.lengthSq()
    const ee = _d2.lengthSq()
    const f = _d2.dot(_r)
    if (aa < 1e-12) continue
    const cc = _d1.dot(_r)
    let s: number
    let t = 0
    if (ee < 1e-12) s = THREE.MathUtils.clamp(-cc / aa, 0, 1)
    else {
      const bb = _d1.dot(_d2)
      const denominador = aa * ee - bb * bb
      s = denominador > 1e-12 ? THREE.MathUtils.clamp((bb * f - cc * ee) / denominador, 0, 1) : 0
      t = (bb * s + f) / ee
      if (t < 0) {
        t = 0
        s = THREE.MathUtils.clamp(-cc / aa, 0, 1)
      } else if (t > 1) {
        t = 1
        s = THREE.MathUtils.clamp((bb - cc) / aa, 0, 1)
      }
    }
    _c1.copy(a).addScaledVector(_d1, s)
    _c2.copy(c.noPassoA).addScaledVector(_d2, t)
    _s.subVectors(_c1, _c2)
    if (c.debaixo && c.umLado && t > 0 && t < 1) {
      // a arma guardada: o trecho do lado do corpo sai pro lado de fora, como os pontos (`paraFora`)
      const frente = _s.dot(c.frenteNoPasso)
      _lado2.copy(_s).addScaledVector(c.frenteNoPasso, -frente)
      const deLado2 = _lado2.lengthSq()
      if (frente > 0 && frente < c.raioNoMundo * 2.5 && deLado2 < c.raioNoMundo * c.raioNoMundo) {
        const wa = (1 - s) * la
        const wb = s * lb
        const soma = wa * (1 - s) + wb * s
        if (soma < 1e-6) continue
        const lambda = (frente + Math.sqrt(c.raioNoMundo * c.raioNoMundo - deLado2)) / soma
        a.addScaledVector(c.frenteNoPasso, -Math.min(maximo, lambda * wa))
        b.addScaledVector(c.frenteNoPasso, -Math.min(maximo, lambda * wb))
        mexeu = true
        continue
      }
    }
    const d = _s.length()
    if (d >= c.raioNoMundo) continue
    if (d < 1e-9) _s.copy(_costas)
    else _s.divideScalar(d)
    const wa = (1 - s) * la
    const wb = s * lb
    const soma = wa * (1 - s) + wb * s
    if (soma < 1e-6) continue
    const lambda = (c.raioNoMundo - d) / soma
    a.addScaledVector(_s, Math.min(maximo, lambda * wa))
    b.addScaledVector(_s, Math.min(maximo, lambda * wb))
    mexeu = true
  }
  return mexeu
}

/** A capa volta a ficar parada no corpo (a próxima simulação começa dela): a peça que muda de lugar de uma vez. */
export function assentarCapa(peca: THREE.Object3D) {
  const capa = peca.userData.capa as CapaViva | undefined
  if (capa) capa.viva = false
}
