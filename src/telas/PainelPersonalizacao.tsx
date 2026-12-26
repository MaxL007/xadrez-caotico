import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { reflexoDoAmbiente } from '../tabuleiro/cena/reflexoDoAmbiente'
import type { ChaveTexto, Traduzir } from '../textos/idiomas'
import { desenhoDosPaineis, ritmoDoPainel } from '../jogo/configXadrez'
import type { VitrineDaPeca } from '../tabuleiro/pecas/equipamentos'
import { CONQUISTAS } from '../conta/conquistas'
import { acessoDaOpcao, blocoLiberado, escolhaDaParte, escolherOpcao, opcaoLiberada, partesDaPeca, PECAS, usePersonalizacao, type ParteDaPeca, type Peca } from '../conta/personalizacao'
import { nomeDaConquista } from './PainelConquistas'
import { BLOCOS_DE_HABILIDADE, HABILIDADES, habilidadesDaPeca, numeroDoBloco, PRECO_DO_BLOCO, textoDoQueFaz } from '../conta/habilidades'
import { criarExpositor, desenharNoExpositor, noSuporte } from '../tabuleiro/pecas/expositor'
import { useCorDaVitrine, type CorDaVitrine } from './corDaVitrine'
import { SeletorDeCor } from './SeletorDeCor'
import { Oticoin } from './ElementosDoJogador'
import { comAColecao, NOMES_DAS_COLECOES, oQueFalta, partesDaColecao } from '../conta/colecoes'
import { IconeDaPeca } from '../tabuleiro/IconeDaPeca'

// Personalização, como no desenho do peão: a peça no meio e, dos lados, um quadrado por parte, ligado a ela por um
// traço. O quadrado é um expositor: o equipamento daquela parte sozinho, girando sobre um pedestal, ou vazio. Na peça
// do meio dá pra ver como ele fica vestido. Tocar num quadrado abre as opções da parte embaixo; o que ainda não foi
// liberado mostra a conquista que libera e o preço na Loja.

const ALTURA_MINIMA = 340
/** Uma linha de quadrados com folga embaixo, quando passa de 4 linhas (o cavalo). */
const ALTURA_POR_QUADRADO = 88
const LADO_DO_QUADRADO = 58
const GIRO_INICIAL = 0.55
/** A câmera da vitrine: de quase de frente (a inclinação, em radianos) até quase de cima, e de perto até o rosto. */
const INCLINACAO_INICIAL = 0.03
const INCLINACAO_MINIMA = -0.45
const INCLINACAO_MAXIMA = 1.25
/** A menor distância, em fração da que mostra a peça inteira. */
const ZOOM_MINIMO = 0.16
/** Até onde o dedo anda (em pixels) e ainda é um toque, não um arraste. */
const TOQUE = 8

/** Osso que o traço do quadrado aponta na peça. */
function ossoDaParte(peca: Peca, parte: string): string {
  if (parte === 'arma') return peca === 'b' ? 'mixamorigLeftHand' : 'mixamorigRightHand'
  // a habilidade especial sai do braço da arma
  if (parte === 'golpe') return 'mixamorigRightForeArm'
  const ossos: Record<string, string> = {
    cabeca: 'mixamorigHead',
    ombros: 'mixamorigLeftArm',
    maos: 'mixamorigLeftHand',
    peito: 'mixamorigSpine2',
    capa: 'mixamorigNeck',
    calca: 'mixamorigLeftLeg',
    botas: 'mixamorigLeftFoot',
    cavalo: 'Cavalo',
    sela: 'mixamorigHips',
    cabresto: 'Pescoco',
  }
  return ossos[parte]
}

type MontarExpositor = (tipo: string, parte: string, opcao: string, cor?: CorDaVitrine) => THREE.Object3D | null
type MontarVitrine = (tipo: string, escolhas: Record<string, string>, cor?: CorDaVitrine) => VitrineDaPeca | null
/** Quantas peças vestidas a vitrine guarda pra voltar a elas sem montar de novo. */
const VITRINES_GUARDADAS = 4

// a arma de cada peça se chama só "Arma" (pedido do usuário, 1/12: com o livro no bispo, "Cajado" não batia)
/** O nome da parte; os blocos 2 e 3 da habilidade (`golpe2`, `golpe3`) não têm o deles, e são "Habilidade 2" e 3 (sem
 * isso, o texto que faltava quebrava a tela ao abrir a Habilidade com os blocos liberados, visto pelo usuário, 26/12). */
const rotuloDaParte = (t: Traduzir, _peca: Peca, parte: string) =>
  numeroDoBloco(parte) > 1 ? t('personalizacao.bloco', { n: numeroDoBloco(parte) }) : t(`personalizacao.parte.${parte}` as ChaveTexto)
/** Embaixo do quadrado cabe pouco: a habilidade especial vira só "Habilidade". */
const rotuloDoQuadrado = (t: Traduzir, peca: Peca, parte: string) => (parte === 'golpe' ? t('personalizacao.parte.golpeCurto') : rotuloDaParte(t, peca, parte))

/** Metade dos quadrados em cada coluna, a esquerda com o que sobrar: o corpo de cima à esquerda, até a capa, e o de
 * baixo, a arma e a habilidade à direita (5 e 4); no cavalo, o cavaleiro até a calça à esquerda e as botas, a montaria,
 * a arma e a habilidade à direita (6 e 6). Antes a esquerda tinha sempre 4, e no cavalo a direita ficava com 7, um
 * encostado no outro (pedido do usuário, 18/12: separados e equilibrados). */
const linhasDaVitrine = (peca: Peca) => Math.ceil(partesDaPeca(peca).length / 2)
const ladoDoQuadrado = (peca: Peca, indice: number) => (indice < linhasDaVitrine(peca) ? 'esquerda' : 'direita')

/** Alta o bastante pra coluna mais cheia de quadrados, com folga entre um e outro. */
const alturaDaVitrine = (peca: Peca) => {
  const linhas = linhasDaVitrine(peca)
  return linhas <= 4 ? ALTURA_MINIMA : linhas * ALTURA_POR_QUADRADO + 22
}

/** O expositor fica vazio quando a parte está no padrão (e a arma, quando a peça está sem arma). */
const temAlgoVestido = (parte: ParteDaPeca, escolha: string) => escolha !== parte.opcoes[0]

const caixaDaParte = new THREE.Box3()
const praPeca = new THREE.Matrix4()
const naPecaInversa = new THREE.Matrix4()
/** A caixa da peça no espaço dela (`caixa`) e o raio do giro em volta do eixo, só com o que está à vista. A caixa do
 * grupo inteiro (`setFromObject`) contava as camadas escondidas: a katana da mão do peão guardada esticava o raio de
 * 0,18 pra 0,67, e ele aparecia com um quarto da altura da vitrine (visto nas fotos, 25/12). O raio é o dos cantos da
 * caixa de cada parte, não da caixa de tudo, que juntava a largura de uma com a profundidade de outra. */
function medirAPeca(grupo: THREE.Object3D, caixa: THREE.Box3): number {
  grupo.updateWorldMatrix(true, true)
  naPecaInversa.copy(grupo.matrixWorld).invert()
  caixa.makeEmpty()
  let raio = 0
  grupo.traverseVisible((objeto) => {
    const malha = objeto as THREE.Mesh | THREE.SkinnedMesh | THREE.InstancedMesh
    if (!malha.isMesh) return
    // a malha com esqueleto e a instanciada têm a caixa própria (a pose de agora, as cópias); as outras, a da geometria
    if ('boundingBox' in malha) {
      if (!malha.boundingBox) malha.computeBoundingBox()
      caixaDaParte.copy(malha.boundingBox!)
    } else {
      if (!malha.geometry.boundingBox) malha.geometry.computeBoundingBox()
      caixaDaParte.copy(malha.geometry.boundingBox!)
    }
    if (caixaDaParte.isEmpty()) return
    caixaDaParte.applyMatrix4(praPeca.multiplyMatrices(naPecaInversa, malha.matrixWorld))
    caixa.union(caixaDaParte)
    for (const x of [caixaDaParte.min.x, caixaDaParte.max.x])
      for (const z of [caixaDaParte.min.z, caixaDaParte.max.z]) raio = Math.max(raio, Math.hypot(x, z))
  })
  if (caixa.isEmpty()) caixa.set(new THREE.Vector3(-0.15, 0, -0.15), new THREE.Vector3(0.15, 1, 0.15))
  return raio || 0.15
}

interface CenaDaVitrine {
  trocar: (vitrine: VitrineDaPeca, tipo: Peca, expositores: (THREE.Object3D | null)[]) => void
  /** Volta a câmera pro começo e enquadra de novo. */
  reenquadrar: () => void
  /** Aproxima (fator < 1) ou afasta a câmera, mirando o meio da caixa. */
  aproximar: (fator: number) => void
}

interface PropsDaVitrine {
  t: Traduzir
  peca: Peca
  escolhas: Record<string, string>
  selecionada: string
  onSelecionar: (parte: string) => void
  montarVitrine: MontarVitrine
  montarExpositor: MontarExpositor
  /** A cor das peças e dos equipamentos (as brancas ou as pretas). */
  cor: CorDaVitrine
}

function Vitrine({ t, peca, escolhas, selecionada, onSelecionar, montarVitrine, montarExpositor, cor }: PropsDaVitrine) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const quadradosRef = useRef<(HTMLButtonElement | null)[]>([])
  const tracosRef = useRef<SVGSVGElement>(null)
  const cenaRef = useRef<CenaDaVitrine | null>(null)
  const giroRef = useRef(GIRO_INICIAL)
  // de perto: só a peça, sem os quadrados, do tamanho da caixa (pedido do usuário, 6/12)
  const [dePerto, setDePerto] = useState(false)
  const dePertoRef = useRef(false)
  const [carregando, setCarregando] = useState(true)
  const partes = partesDaPeca(peca)

  // a cena da vitrine: um renderizador só dela, que desenha a peça vestida e, em cada quadrado, o expositor
  useEffect(() => {
    const caixa = caixaRef.current
    if (!caixa) return
    const renderer = new THREE.WebGLRenderer({ antialias: desenhoDosPaineis().antialias, alpha: true })
    renderer.setPixelRatio(desenhoDosPaineis().resolucao)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', touchAction: 'none' })
    caixa.prepend(renderer.domElement)
    const cena = new THREE.Scene()
    // o reflexo é refeito quando o celular devolve o contexto gráfico (reflexoDoAmbiente.ts)
    const reflexo = reflexoDoAmbiente(renderer, cena)
    cena.environmentIntensity = 0.55
    cena.add(new THREE.HemisphereLight(0xfff6e6, 0x3a2a1a, 0.6))
    const luz = new THREE.DirectionalLight(0xfff1dc, 2.6)
    luz.position.set(2, 4, 5)
    cena.add(luz)
    const contorno = new THREE.DirectionalLight(0xffe2b8, 1.4)
    contorno.position.set(-3, 3, -4)
    cena.add(contorno)
    const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 50)
    let vitrine: VitrineDaPeca | null = null
    let tipoAtual: Peca | null = null
    let ossos: (THREE.Object3D | undefined)[] = []

    // o expositor: uma cena à parte, com o pedestal, onde só o equipamento do quadrado aparece
    const expositor = criarExpositor(reflexo.textura)
    reflexo.cenas.add(expositor.cena)
    let expositores: (THREE.Group | null)[] = []

    // A câmera: a peça gira em volta do próprio eixo (o arraste de lado), e a câmera fica de frente, olhando um ponto
    // (o alvo) de uma altura (a inclinação, o arraste de cima pra baixo) e de uma distância (o zoom, a pinça ou a roda do
    // mouse). O alvo começa no meio da peça; aproximando, ele vai pra onde estão os dedos, e dá pra arrastar a vista com
    // dois dedos. Quanto mais longe, menos ele sai do meio: afastando de todo, a peça volta pro meio da caixa.
    const caixaDaPeca = new THREE.Box3()
    const centro = new THREE.Vector3()
    const desvio = new THREE.Vector3()
    const alvo = new THREE.Vector3()
    let raioDoGiro = 0
    let distanciaInteira = 1
    let zoom = 1
    let inclinacao = INCLINACAO_INICIAL

    function enquadrar() {
      if (!vitrine) return
      // a peça gira em volta do próprio eixo (a origem dela): a câmera mira o eixo, não o meio da caixa, que a arma na
      // mão, o livro do lado do bispo ou o corpo comprido do cavalo puxam pro lado (bug visto pelo usuário, 1/12: peças
      // fora do meio); a largura é a do giro inteiro
      const eixo = vitrine.grupo.getWorldPosition(new THREE.Vector3())
      raioDoGiro = medirAPeca(vitrine.grupo, caixaDaPeca)
      caixaDaPeca.translate(eixo)
      const altura = caixaDaPeca.max.y - caixaDaPeca.min.y
      centro.set(eixo.x, (caixaDaPeca.min.y + caixaDaPeca.max.y) / 2, eixo.z)
      // a peça fica no meio, entre as duas colunas de quadrados: parada, cabe entre eles, e o giro inteiro (o cavalo
      // de lado) pode chegar até o meio deles (de perto, sem os quadrados, ela usa a caixa toda)
      const largura = caixa!.clientWidth - (dePertoRef.current ? 16 : 2 * (6 + LADO_DO_QUADRADO / 2))
      const proporcao = Math.max(largura, 60) / caixa!.clientHeight
      const visivel = Math.max(altura, (2 * raioDoGiro) / proporcao) * 1.15
      distanciaInteira = visivel / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      posicionar()
    }

    function posicionar() {
      const solto = (1 - zoom) / (1 - ZOOM_MINIMO)
      const lado = raioDoGiro * solto
      desvio.x = THREE.MathUtils.clamp(desvio.x, -lado, lado)
      desvio.z = THREE.MathUtils.clamp(desvio.z, -lado, lado)
      desvio.y = THREE.MathUtils.clamp(desvio.y, (caixaDaPeca.min.y - centro.y) * solto, (caixaDaPeca.max.y - centro.y) * solto)
      alvo.copy(centro).add(desvio)
      const distancia = distanciaInteira * zoom
      camera.position.set(alvo.x, alvo.y + Math.sin(inclinacao) * distancia, alvo.z + Math.cos(inclinacao) * distancia)
      camera.lookAt(alvo)
      camera.updateMatrixWorld()
    }

    function voltarAoInicio() {
      zoom = 1
      inclinacao = INCLINACAO_INICIAL
      desvio.set(0, 0, 0)
    }

    // o ponto da cena sob um ponto da caixa (em pixels), no plano de frente pra câmera que passa pelo alvo
    const mira = new THREE.Raycaster()
    const plano = new THREE.Plane()
    const olhar = new THREE.Vector3()
    function pontoSob(x: number, y: number, saida: THREE.Vector3) {
      mira.setFromCamera(new THREE.Vector2((x / caixa!.clientWidth) * 2 - 1, 1 - (y / caixa!.clientHeight) * 2), camera)
      plano.setFromNormalAndCoplanarPoint(camera.getWorldDirection(olhar), alvo)
      return mira.ray.intersectPlane(plano, saida)
    }

    /** Aproxima (fator < 1) ou afasta, deixando parado o que está sob o ponto (x, y) da caixa. */
    const sob = new THREE.Vector3()
    function aproximar(fator: number, x = caixa!.clientWidth / 2, y = caixa!.clientHeight / 2) {
      const novo = THREE.MathUtils.clamp(zoom * fator, ZOOM_MINIMO, 1)
      if (novo === zoom) return
      // o alvo anda na reta até o ponto sob os dedos, na mesma razão da distância: o ponto fica onde está na tela
      if (pontoSob(x, y, sob)) desvio.copy(alvo).sub(sob).multiplyScalar(novo / zoom).add(sob).sub(centro)
      zoom = novo
      posicionar()
    }

    const de = new THREE.Vector3()
    const para = new THREE.Vector3()
    /** Arrasta a vista: o ponto que estava sob (x0, y0) vai pra (x1, y1). */
    function arrastarVista(x0: number, y0: number, x1: number, y1: number) {
      if (!pontoSob(x0, y0, de) || !pontoSob(x1, y1, para)) return
      desvio.add(de).sub(para)
      posicionar()
    }

    /** Se o ponto da caixa cai na peça: no retângulo que o giro inteiro dela ocupa na tela. */
    const naTelaDaPeca = new THREE.Box2()
    const canto = new THREE.Vector3()
    function naPeca(x: number, y: number) {
      if (!vitrine) return false
      naTelaDaPeca.makeEmpty()
      for (const dx of [-1, 1])
        for (const dz of [-1, 1])
          for (const altura of [caixaDaPeca.min.y, caixaDaPeca.max.y]) {
            canto.set(centro.x + dx * raioDoGiro, altura, centro.z + dz * raioDoGiro).project(camera)
            naTelaDaPeca.expandByPoint(new THREE.Vector2(((canto.x + 1) / 2) * caixa!.clientWidth, ((1 - canto.y) / 2) * caixa!.clientHeight))
          }
      return naTelaDaPeca.expandByScalar(8).containsPoint(new THREE.Vector2(x, y))
    }

    function medir() {
      const largura = caixa!.clientWidth
      renderer.setSize(largura, caixa!.clientHeight, false)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = `${caixa!.clientHeight}px`
      camera.aspect = largura / caixa!.clientHeight
      camera.updateProjectionMatrix()
      enquadrar()
    }
    const observador = new ResizeObserver(medir)
    observador.observe(caixa)

    // Os dedos: um gira a peça e inclina a câmera; dois aproximam (a pinça) e arrastam a vista. Um toque rápido na
    // peça, sem arrastar, mostra ela de perto. A roda do mouse aproxima onde está o ponteiro.
    const dedos = new Map<number, { x: number; y: number }>()
    let toque: { x: number; y: number; quando: number } | null = null
    const naCaixa = (e: MouseEvent) => {
      const r = caixa.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    function apertar(e: PointerEvent) {
      if ((e.target as HTMLElement).closest('button')) return
      caixa!.setPointerCapture(e.pointerId)
      const ponto = naCaixa(e)
      dedos.set(e.pointerId, ponto)
      toque = dedos.size === 1 ? { ...ponto, quando: performance.now() } : null
    }
    function mover(e: PointerEvent) {
      const antes = dedos.get(e.pointerId)
      if (!antes) return
      const agora = naCaixa(e)
      if (toque && Math.hypot(agora.x - toque.x, agora.y - toque.y) > TOQUE) toque = null
      if (dedos.size === 1) {
        giroRef.current += (agora.x - antes.x) * 0.012
        inclinacao = THREE.MathUtils.clamp(inclinacao + (agora.y - antes.y) * 0.008, INCLINACAO_MINIMA, INCLINACAO_MAXIMA)
        posicionar()
      } else {
        const outro = [...dedos].find(([id]) => id !== e.pointerId)?.[1]
        if (outro) {
          const longeAntes = Math.hypot(antes.x - outro.x, antes.y - outro.y)
          const longeAgora = Math.hypot(agora.x - outro.x, agora.y - outro.y)
          const meio = (a: { x: number; y: number }) => [(a.x + outro.x) / 2, (a.y + outro.y) / 2] as const
          const [x0, y0] = meio(antes)
          const [x1, y1] = meio(agora)
          if (longeAntes > 1 && longeAgora > 1) aproximar(longeAntes / longeAgora, x0, y0)
          arrastarVista(x0, y0, x1, y1)
        }
      }
      dedos.set(e.pointerId, agora)
    }
    function soltar(e: PointerEvent) {
      if (!dedos.delete(e.pointerId)) return
      if (e.type === 'pointerup' && toque && dedos.size === 0 && performance.now() - toque.quando < 500 && naPeca(toque.x, toque.y)) setDePerto(true)
      if (dedos.size === 0) toque = null
    }
    function rodar(e: WheelEvent) {
      e.preventDefault()
      const { x, y } = naCaixa(e)
      // a roda anda em linhas no Firefox
      aproximar(Math.exp(e.deltaY * (e.deltaMode === 1 ? 16 : 1) * 0.0015), x, y)
    }
    caixa.addEventListener('pointerdown', apertar)
    caixa.addEventListener('pointermove', mover)
    caixa.addEventListener('pointerup', soltar)
    caixa.addEventListener('pointercancel', soltar)
    caixa.addEventListener('wheel', rodar, { passive: false })

    cenaRef.current = {
      trocar(nova, tipo, equipamentos) {
        if (vitrine) cena.remove(vitrine.grupo)
        vitrine = nova
        nova.atualizar(0)
        cena.add(nova.grupo)
        // trocando um equipamento, a vista fica onde está (dá pra comparar de perto); trocando de peça, volta
        if (tipo !== tipoAtual) voltarAoInicio()
        tipoAtual = tipo
        enquadrar()
        ossos = partesDaPeca(tipo).map(({ parte }) => nova.grupo.getObjectByName(ossoDaParte(tipo, parte)))
        for (const antigo of expositores) if (antigo) expositor.cena.remove(antigo)
        expositores = equipamentos.map((equipamento) => (equipamento ? noSuporte(equipamento) : null))
        for (const novo of expositores) if (novo) expositor.cena.add(novo)
      },
      reenquadrar() {
        voltarAoInicio()
        enquadrar()
      },
      aproximar,
    }

    const relogio = new THREE.Clock()
    const ponto = new THREE.Vector3()
    const naTela = new THREE.Vector3()
    const desenhaAgora = ritmoDoPainel()
    let quadro = 0
    function animar() {
      quadro = requestAnimationFrame(animar)
      if (!vitrine || !desenhaAgora(caixa!)) return
      vitrine.atualizar(Math.min(relogio.getDelta(), 0.1))
      vitrine.grupo.rotation.y = giroRef.current
      const largura = caixa!.clientWidth
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, largura, caixa!.clientHeight)
      renderer.setClearColor(0x000000, 0)
      renderer.render(cena, camera)

      // os traços saem da parte e chegam no quadrado; dentro do quadrado, o equipamento sozinho, girando
      renderer.setScissorTest(true)
      renderer.setClearColor(0x2a1c10, 1)
      const tracos = tracosRef.current?.children
      const giroDoExpositor = performance.now() / 1400
      ossos.forEach((osso, i) => {
        const quadrado = quadradosRef.current[i]
        if (!quadrado || !osso) return
        osso.getWorldPosition(ponto)
        naTela.copy(ponto).project(camera)
        const traco = tracos?.[i] as SVGLineElement | undefined
        if (traco) {
          const naEsquerda = quadrado.offsetLeft < largura / 2
          traco.setAttribute('x1', String(naEsquerda ? quadrado.offsetLeft + quadrado.offsetWidth : quadrado.offsetLeft))
          traco.setAttribute('y1', String(quadrado.offsetTop + LADO_DO_QUADRADO / 2))
          traco.setAttribute('x2', String(((naTela.x + 1) / 2) * largura))
          traco.setAttribute('y2', String(((1 - naTela.y) / 2) * caixa!.clientHeight))
        }
        const equipamento = expositores[i]
        if (!equipamento) return
        const x = quadrado.offsetLeft + (quadrado.offsetWidth - LADO_DO_QUADRADO) / 2 + 2
        const y = caixa!.clientHeight - quadrado.offsetTop - LADO_DO_QUADRADO + 2
        const lado = LADO_DO_QUADRADO - 4
        equipamento.rotation.y = giroDoExpositor
        desenharNoExpositor(renderer, expositor, equipamento, expositores.filter((e): e is THREE.Group => e !== null), [x, y, lado, lado])
      })
      renderer.setScissorTest(false)
    }
    animar()

    return () => {
      cancelAnimationFrame(quadro)
      observador.disconnect()
      caixa.removeEventListener('pointerdown', apertar)
      caixa.removeEventListener('pointermove', mover)
      caixa.removeEventListener('pointerup', soltar)
      caixa.removeEventListener('pointercancel', soltar)
      caixa.removeEventListener('wheel', rodar)
      cenaRef.current = null
      reflexo.desligar()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [])

  // entrando ou saindo da vista de perto, a câmera volta pro começo (a caixa muda de tamanho e o observador reenquadra)
  useEffect(() => {
    dePertoRef.current = dePerto
    cenaRef.current?.reenquadrar()
  }, [dePerto])

  // troca a peça quando muda a escolha; enquanto os modelos não chegam, tenta de novo. As últimas peças vestidas ficam
  // guardadas (`VITRINES_GUARDADAS`): fechar a coleção (ou desfazer uma troca) volta na hora, sem montar de novo (pedido
  // do usuário, 25/12: travava ao abrir e ao fechar a coleção)
  const assinatura = JSON.stringify(escolhas)
  const vitrinesRef = useRef({ de: montarVitrine, guardadas: new Map<string, VitrineDaPeca>() })
  useEffect(() => {
    let tentativa = 0
    function montar() {
      const vestido = JSON.parse(assinatura) as Record<string, string>
      // as guardadas são de quem as montou: outro montador (os modelos chegaram) começa do zero
      if (vitrinesRef.current.de !== montarVitrine) vitrinesRef.current = { de: montarVitrine, guardadas: new Map() }
      const { guardadas } = vitrinesRef.current
      const chave = `${peca}|${cor}|${assinatura}`
      let vitrine = guardadas.get(chave) ?? null
      if (vitrine) guardadas.delete(chave)
      else vitrine = montarVitrine(peca, vestido, cor)
      if (!vitrine) {
        tentativa = window.setTimeout(montar, 400)
        return
      }
      guardadas.set(chave, vitrine)
      for (const velha of guardadas.keys()) if (guardadas.size > VITRINES_GUARDADAS) guardadas.delete(velha)
      const equipamentos = partesDaPeca(peca).map((parte) => {
        const escolha = vestido[parte.parte] ?? parte.opcoes[0]
        return temAlgoVestido(parte, escolha) ? montarExpositor(peca, parte.parte, escolha, cor) : null
      })
      cenaRef.current?.trocar(vitrine, peca, equipamentos)
      setCarregando(false)
    }
    montar()
    return () => window.clearTimeout(tentativa)
  }, [peca, assinatura, montarVitrine, montarExpositor, cor])

  const naColuna = (lado: 'esquerda' | 'direita') => partes.filter((_, i) => ladoDoQuadrado(peca, i) === lado)
  // as duas colunas no mesmo passo; a mais curta fica no meio da altura, entre as linhas da outra
  const posicao = (indice: number) => {
    const lado = ladoDoQuadrado(peca, indice)
    const coluna = naColuna(lado)
    const linhas = linhasDaVitrine(peca)
    const espaco = (alturaDaVitrine(peca) - 22) / linhas
    const linha = coluna.indexOf(partes[indice]) + (linhas - coluna.length) / 2
    return { top: 6 + espaco * linha + (espaco - LADO_DO_QUADRADO - 14) / 2, [lado === 'esquerda' ? 'left' : 'right']: 6 }
  }
  const botaoDaVista = 'absolute flex h-8 min-w-8 items-center justify-center rounded-lg border border-[#c9a24a]/60 bg-[#1c120a]/80 px-2 text-sm font-semibold text-[#f5e6c8] active:bg-[#3a2614]'

  return (
    <div
      ref={caixaRef}
      className="relative cursor-grab overflow-hidden rounded-xl bg-[radial-gradient(ellipse_at_center,#3a2614_0%,#1c120a_75%)] active:cursor-grabbing"
      style={{ height: dePerto ? `max(${alturaDaVitrine(peca)}px, min(72vh, 560px))` : alturaDaVitrine(peca) }}
      data-vitrine={peca}
      data-de-perto={dePerto || undefined}
    >
      {!dePerto && (
        <svg ref={tracosRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
          {partes.map(({ parte }) => (
            <line key={parte} stroke={parte === selecionada ? '#e6c675' : '#c9a24a'} strokeOpacity={parte === selecionada ? 0.95 : 0.55} strokeWidth={parte === selecionada ? 1.6 : 1} />
          ))}
        </svg>
      )}
      {!dePerto &&
        partes.map((parte, i) => {
          const escolha = escolhas[parte.parte] ?? parte.opcoes[0]
          const vestido = temAlgoVestido(parte, escolha)
          return (
            <button
              key={parte.parte}
              ref={(el) => {
                quadradosRef.current[i] = el
              }}
              type="button"
              onClick={() => onSelecionar(parte.parte)}
              aria-pressed={parte.parte === selecionada}
              aria-label={`${rotuloDaParte(t, peca, parte.parte)}: ${vestido ? t(`personalizacao.opcao.${escolha}` as ChaveTexto) : t('personalizacao.vazio')}`}
              className="absolute flex w-[4.5rem] flex-col items-center"
              style={posicao(i)}
              data-caixa={parte.parte}
            >
              <span
                className={`flex items-center justify-center rounded-md border-2 ${parte.parte === selecionada ? 'border-[#e6c675]' : 'border-[#c9a24a]/60'} ${vestido ? '' : 'bg-[#1c120a]/80'}`}
                style={{ width: LADO_DO_QUADRADO, height: LADO_DO_QUADRADO }}
              >
                {!vestido && <span className="text-[0.6rem] text-[#8f7a58]">{t('personalizacao.vazio')}</span>}
              </span>
              <span className="mt-0.5 max-w-full truncate text-[0.6rem] font-semibold text-[#c9b48a]">{rotuloDoQuadrado(t, peca, parte.parte)}</span>
            </button>
          )
        })}
      {dePerto && (
        <>
          <button type="button" onClick={() => setDePerto(false)} className={`${botaoDaVista} left-2 top-2 text-xs`} data-sair-de-perto>
            ← {t('personalizacao.voltarAosQuadrados')}
          </button>
          <button type="button" onClick={() => cenaRef.current?.aproximar(1 / 0.75)} aria-label={t('personalizacao.afastar')} className={`${botaoDaVista} bottom-7 right-12`}>
            −
          </button>
          <button type="button" onClick={() => cenaRef.current?.aproximar(0.75)} aria-label={t('personalizacao.aproximar')} className={`${botaoDaVista} bottom-7 right-2`}>
            +
          </button>
        </>
      )}
      {carregando && <p className="absolute inset-0 flex items-center justify-center text-xs text-[#c9b48a]">{t('personalizacao.carregando')}</p>}
      <p className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center text-[0.6rem] text-[#c9b48a]">
        {t(dePerto ? 'personalizacao.dicaDePerto' : 'personalizacao.dicaDaVitrine')}
      </p>
    </div>
  )
}

/** A coleção aberta embaixo da peça (que já mostra o conjunto inteiro): as partes, com o que a conta já tem, vestir o
 * que tem e o caminho pra Loja com o que falta. */
function ColecaoAberta({
  t,
  peca,
  colecao,
  onFechar,
  onErro,
  onComprar,
}: {
  t: Traduzir
  peca: Peca
  colecao: string
  onFechar: () => void
  onErro: () => void
  onComprar?: (peca: Peca, colecao: string) => void
}) {
  const personalizacao = usePersonalizacao()
  const cor = useCorDaVitrine()
  const partes = partesDaColecao(personalizacao, peca, colecao)
  const falta = oQueFalta(personalizacao, peca, colecao)
  const escolhas = personalizacao.porCor[cor]
  const daPeca = (parte: string) => partesDaPeca(peca).find((p) => p.parte === parte)
  // as partes que a conta tem e a peça ainda não veste
  const paraVestir = partes.filter((p) => {
    const parte = daPeca(p.parte)
    return p.liberada && parte && escolhaDaParte(escolhas, peca, parte) !== p.opcao
  })
  const vestida = partes.some((p) => p.liberada) && paraVestir.length === 0

  function vestir() {
    for (const p of paraVestir) {
      const parte = daPeca(p.parte)
      if (parte) escolherOpcao(cor, peca, parte, p.opcao).catch(onErro)
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-[#c9a24a]/50 bg-[#2a1c10]/70 p-2.5" data-colecao-aberta={colecao}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-display text-base font-semibold">{t(`colecao.${colecao}` as ChaveTexto)}</p>
        <button type="button" onClick={onFechar} className="rounded-lg border border-[#c9a24a]/60 px-2.5 py-1 text-xs font-semibold text-[#f5e6c8] hover:bg-[#3a2614]" data-fechar-colecao>
          ← {t('colecao.titulo')}
        </button>
      </div>
      <p className="text-[0.65rem] leading-snug text-[#c9b48a]">{t('colecao.previa')}</p>
      <ul className="grid grid-cols-2 gap-1.5">
        {partes.map((p) => (
          <li key={p.parte} className="flex items-center justify-between gap-1.5 rounded-lg bg-[#1c120a]/70 px-2 py-1.5" data-parte-da-colecao={p.parte} data-tem={p.liberada || undefined}>
            <span className="min-w-0">
              <span className="block truncate text-[0.6rem] text-[#c9b48a]">{rotuloDaParte(t, peca, p.parte)}</span>
              <span className="block truncate text-xs font-semibold">{t(`personalizacao.opcao.${p.opcao}` as ChaveTexto)}</span>
            </span>
            {p.liberada ? (
              <span className="shrink-0 text-xs font-semibold text-[#9fe0a8]">✓</span>
            ) : (
              <span className="flex shrink-0 items-center gap-0.5 text-[0.65rem] text-[#e9dcc0]">
                🔒
                <Oticoin tamanho={12} />
                {p.preco}
              </span>
            )}
          </li>
        ))}
      </ul>
      {personalizacao.conta && partes.some((p) => p.liberada) && (
        <div className="space-y-1">
          <button
            type="button"
            disabled={vestida}
            onClick={vestir}
            className="w-full rounded-lg border border-[#e6c675] px-3 py-2 text-sm font-semibold text-[#f5e6c8] transition enabled:hover:bg-[#3a2614] disabled:opacity-70"
            data-vestir-colecao={colecao}
          >
            {vestida ? `✓ ${t('colecao.vestida')}` : t('colecao.vestir')}
          </button>
          {!vestida && falta.faltam.length > 0 && <p className="text-[0.6rem] leading-snug text-[#c9b48a]">{t('colecao.soOQueTem')}</p>}
        </div>
      )}
      {falta.faltam.length > 0 && onComprar && (
        <button
          type="button"
          onClick={() => onComprar(peca, colecao)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#c9a24a] to-[#e6c675] px-4 py-2.5 text-sm font-bold text-[#1c120a] shadow transition hover:brightness-110"
          data-comprar-colecao={colecao}
        >
          {t('colecao.naLoja')}
          <Oticoin tamanho={16} />
          {falta.preco}
        </button>
      )}
    </div>
  )
}

/** Partes (cada parte, pelo quadrado da vitrine) ou Coleções (o conjunto inteiro). */
type Aba = 'partes' | 'colecoes'

/** As opções de uma parte (um bloco de habilidade é uma parte): o que a conta tem em botões, e o resto recolhido em
 * "Mais N na Loja", aberto um de cada vez (`lojaAberta`). Sem nada liberado (sem conta), a lista trancada fica à vista. */
function OpcoesDaParte({
  t,
  peca,
  daParte,
  cor,
  lojaAberta,
  onAbrirLoja,
  onErro,
}: {
  t: Traduzir
  peca: Peca
  daParte: ParteDaPeca
  cor: CorDaVitrine
  lojaAberta: boolean
  onAbrirLoja: (aberta: boolean) => void
  /** Falhou (true) ou começou uma escolha nova (false, o aviso sai). */
  onErro: (houve: boolean) => void
}) {
  const personalizacao = usePersonalizacao()
  const escolhas = personalizacao.porCor[cor]
  const escolhida = escolhaDaParte(escolhas, peca, daParte)
  const liberadas = daParte.opcoes.filter((opcao) => opcaoLiberada(personalizacao, peca, daParte.parte, opcao))
  const trancadas = daParte.opcoes.filter((opcao) => !liberadas.includes(opcao))
  const trancadasAVista = liberadas.length === 0 || lojaAberta
  const nome = (opcao: string) => t(`personalizacao.opcao.${opcao}` as ChaveTexto)
  return (
    <div className="space-y-1.5">
      {liberadas.length > 0 && (
        <div role="radiogroup" aria-label={rotuloDaParte(t, peca, daParte.parte)} className="grid grid-cols-3 gap-1.5">
          {liberadas.map((opcao) => {
            // a habilidade que já está noutro bloco: escolher aqui muda ela de bloco
            const emOutroBloco =
              numeroDoBloco(daParte.parte) > 0 && opcao !== 'nenhuma'
                ? BLOCOS_DE_HABILIDADE.find((outro) => outro !== daParte.parte && escolhas[peca]?.[outro] === opcao)
                : undefined
            const marcada = escolhida === opcao
            return (
              <button
                key={opcao}
                type="button"
                role="radio"
                aria-checked={marcada}
                onClick={() => {
                  onErro(false)
                  escolherOpcao(cor, peca, daParte, opcao).catch(() => onErro(true))
                }}
                className={`min-h-[2.5rem] rounded-lg border px-2 py-1.5 text-left text-xs font-semibold leading-tight transition ${
                  marcada ? 'border-[#e6c675] bg-[#c9a24a] text-[#1c120a] shadow-[0_0_0_1px_#e6c675]' : 'border-[#c9a24a]/35 bg-[#241810] text-[#f5e6c8] hover:bg-[#3a2614]'
                }`}
              >
                {nome(opcao)}
                {emOutroBloco && <span className="mt-0.5 block text-[0.55rem] font-normal leading-snug opacity-80">{t('personalizacao.noBloco', { n: numeroDoBloco(emOutroBloco) })}</span>}
              </button>
            )
          })}
        </div>
      )}
      {trancadas.length > 0 && liberadas.length > 0 && (
        <button
          type="button"
          aria-expanded={lojaAberta}
          onClick={() => onAbrirLoja(!lojaAberta)}
          className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-[0.7rem] font-semibold text-[#c9b48a] hover:text-[#f5e6c8]"
          data-mais-na-loja={trancadas.length}
        >
          <span>🔒 {t('personalizacao.maisNaLoja', { n: trancadas.length })}</span>
          <span aria-hidden="true">{lojaAberta ? '▾' : '▸'}</span>
        </button>
      )}
      {trancadas.length > 0 && trancadasAVista && (
        <div className="grid grid-cols-2 gap-1" data-trancadas>
          {trancadas.map((opcao) => {
            const acesso = acessoDaOpcao(peca, daParte.parte, opcao)
            const conquista = acesso.tipo !== 'livre' && acesso.conquista ? CONQUISTAS.find((c) => c.id === acesso.conquista) : undefined
            return (
              <button
                key={opcao}
                type="button"
                role="radio"
                aria-checked={false}
                disabled
                className="flex min-w-0 cursor-not-allowed items-center justify-between gap-1 rounded-lg border border-[#c9a24a]/15 bg-[#140d07]/70 px-2 py-1.5 text-left"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[0.7rem] text-[#c9b48a]">🔒 {nome(opcao)}</span>
                  {personalizacao.conta && acesso.tipo === 'conquista' && conquista && (
                    <span className="block truncate text-[0.55rem] text-[#8f7a58]">{t('personalizacao.pelaConquista', { conquista: nomeDaConquista(t, conquista) })}</span>
                  )}
                </span>
                {personalizacao.conta && acesso.tipo === 'loja' && (
                  <span className="flex shrink-0 items-center gap-0.5 text-[0.65rem] font-semibold text-[#e9dcc0]">
                    <Oticoin tamanho={12} />
                    {acesso.preco}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** As coleções, num cartão cada: o nome, a barra de quantas partes a conta tem e "Vestindo" na que a peça já veste
 * inteira. */
function ListaDeColecoes({ t, peca, cor, onAbrir }: { t: Traduzir; peca: Peca; cor: CorDaVitrine; onAbrir: (colecao: string) => void }) {
  const personalizacao = usePersonalizacao()
  const escolhas = personalizacao.porCor[cor]
  return (
    <div className="grid grid-cols-2 gap-1.5" data-colecoes>
      {NOMES_DAS_COLECOES.map((nome) => {
        const partes = partesDaColecao(personalizacao, peca, nome)
        const tem = partes.filter((p) => p.liberada).length
        const vestindo =
          partes.length > 0 &&
          partes.every((p) => {
            const parte = partesDaPeca(peca).find((d) => d.parte === p.parte)
            return !!parte && escolhaDaParte(escolhas, peca, parte) === p.opcao
          })
        return (
          <button
            key={nome}
            type="button"
            aria-expanded={false}
            onClick={() => onAbrir(nome)}
            className={`rounded-lg border px-2.5 py-2 text-left transition hover:bg-[#3a2614] ${vestindo ? 'border-[#e6c675] bg-[#2a1c10]' : 'border-[#c9a24a]/30 bg-[#241810]'}`}
            data-colecao={nome}
          >
            <span className="flex items-center justify-between gap-1">
              <span className="truncate text-xs font-semibold text-[#f5e6c8]">{t(`colecao.${nome}` as ChaveTexto)}</span>
              {vestindo && <span className="shrink-0 rounded bg-[#c9a24a] px-1 text-[0.55rem] font-bold text-[#1c120a]">{t('colecao.vestindo')}</span>}
            </span>
            <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-[#3a2614]" aria-hidden="true">
              <span className="block h-full rounded-full bg-gradient-to-r from-[#c9a24a] to-[#e6c675]" style={{ width: `${partes.length ? (tem / partes.length) * 100 : 0}%` }} />
            </span>
            <span className="mt-1 block text-[0.6rem] text-[#c9b48a]" data-partes-que-tem={`${tem}-${partes.length}`}>
              {tem === partes.length ? `✓ ${t('colecao.completa')}` : t('colecao.partes', { n: tem, total: partes.length })}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function PainelPersonalizacao({
  t,
  montarVitrine,
  montarExpositor,
  inicial,
  onComprarColecao,
}: {
  t: Traduzir
  montarVitrine: MontarVitrine
  /** O equipamento sozinho, fora da peça, pro expositor de cada quadrado. */
  montarExpositor: MontarExpositor
  /** Na volta da Loja aberta por uma coleção: a peça e a coleção de onde a pessoa saiu. */
  inicial?: { peca: Peca; colecao: string } | null
  /** "Comprar na Loja" de uma coleção: abre a Loja nela, com a peça à vista. */
  onComprarColecao?: (peca: Peca, colecao: string) => void
}) {
  const personalizacao = usePersonalizacao()
  const corDaVitrine = useCorDaVitrine()
  const [peca, setPeca] = useState<Peca>(inicial?.peca ?? 'p')
  const [selecionada, setSelecionada] = useState('cabeca')
  const [aba, setAba] = useState<Aba>(inicial?.colecao ? 'colecoes' : 'partes')
  /** A coleção aberta: a peça mostra o conjunto inteiro (só a prévia; nada muda até vestir) e, embaixo, as partes. */
  const [colecao, setColecao] = useState<string | null>(inicial?.colecao ?? null)
  // a prévia é da peça e da cor em que a coleção foi aberta: trocar de cor fecha (como trocar de peça, no botão dela),
  // senão a outra aparecia com o conjunto e parecia vestida (bug visto pelo usuário, 25/12)
  const [corDaColecao, setCorDaColecao] = useState(corDaVitrine)
  if (corDaColecao !== corDaVitrine) {
    setCorDaColecao(corDaVitrine)
    setColecao(null)
  }
  /** A parte (ou o bloco) com a lista do que está na Loja aberta: uma de cada vez. */
  const [lojaAberta, setLojaAberta] = useState<string | null>(null)
  const [erro, setErro] = useState(false)
  const parte = partesDaPeca(peca).find((p) => p.parte === selecionada) ?? partesDaPeca(peca)[0]
  // a cor escolhida no seletor é o bloco que se edita: brancas e pretas se vestem separadas
  const escolhas = personalizacao.porCor[corDaVitrine]
  const atual = escolhaDaParte(escolhas, peca, parte)
  const parteDaArma = partesDaPeca(peca).find((p) => p.parte === 'arma')
  // a habilidade da peça (a equipada, ou a primeira à venda) e, se ela pede uma arma, se essa arma está na mão
  const habilidadeMostrada = parte.parte === 'golpe' ? (atual !== 'nenhuma' ? atual : parte.opcoes.find((opcao) => opcao !== 'nenhuma')) : undefined
  const armaDaHabilidade = habilidadeMostrada ? HABILIDADES[habilidadeMostrada]?.arma : undefined
  const faltaAArma = atual !== 'nenhuma' && !!armaDaHabilidade && (!parteDaArma || escolhaDaParte(escolhas, peca, parteDaArma) !== armaDaHabilidade.opcao)
  const ehHabilidade = parte.parte === 'golpe'
  // quantas habilidades a peça leva pra captura: com duas ou mais, quem joga escolhe na hora
  const equipadas = new Set(BLOCOS_DE_HABILIDADE.map((bloco) => escolhas[peca]?.[bloco]).filter((id) => id && id !== 'nenhuma')).size
  const opcoes = (daParte: ParteDaPeca) => (
    <OpcoesDaParte
      t={t}
      peca={peca}
      daParte={daParte}
      cor={corDaVitrine}
      lojaAberta={lojaAberta === daParte.parte}
      onAbrirLoja={(aberta) => setLojaAberta(aberta ? daParte.parte : null)}
      onErro={setErro}
    />
  )
  function trocarDeAba(nova: Aba) {
    setAba(nova)
    // as partes mostram o que a peça veste de verdade
    if (nova === 'partes') setColecao(null)
  }

  return (
    <div className="space-y-3">
      {/* a peça (o desenho dela, na cor à vista) e a cor, que diz qual bloco se edita */}
      <div className="space-y-2">
        <div role="tablist" aria-label={t('menu.personalizacao')} className="grid grid-cols-6 gap-1">
          {PECAS.map((p) => (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={peca === p}
              onClick={() => {
                if (p !== peca) setColecao(null)
                setPeca(p)
              }}
              className={`flex min-w-0 flex-col items-center gap-0.5 rounded-lg border px-0.5 pb-1 pt-1.5 transition ${
                peca === p ? 'border-[#e6c675] bg-[#3a2614] text-[#f5e6c8] shadow-[inset_0_-2px_0_#e6c675]' : 'border-[#c9a24a]/25 text-[#c9b48a] hover:bg-[#2a1c10]'
              }`}
            >
              <IconeDaPeca tipo={p} cor={corDaVitrine} className="h-6 w-6" />
              <span className="max-w-full truncate text-[0.6rem] font-semibold">{t(`personalizacao.peca.${p}` as ChaveTexto)}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 text-[0.65rem] leading-snug text-[#c9b48a]" data-bloco-da-cor={corDaVitrine}>
            {t(corDaVitrine === 'w' ? 'personalizacao.soDasBrancas' : 'personalizacao.soDasPretas')}
          </p>
          <SeletorDeCor t={t} compacto />
        </div>
      </div>

      <Vitrine
        t={t}
        peca={peca}
        escolhas={colecao ? comAColecao(escolhas[peca] ?? {}, colecao) : (escolhas[peca] ?? {})}
        selecionada={colecao ? '' : parte.parte}
        onSelecionar={(escolhida) => {
          // tocar num quadrado volta pras opções daquela parte, no que a peça veste de verdade
          setColecao(null)
          setAba('partes')
          setSelecionada(escolhida)
        }}
        montarVitrine={montarVitrine}
        montarExpositor={montarExpositor}
        cor={corDaVitrine}
      />

      {!personalizacao.conta && <p className="text-xs text-[#c9b48a]">🔒 {t('personalizacao.entrar')}</p>}
      {erro && (
        <p role="alert" className="text-xs font-medium text-[#ffb4a8]">
          {t('conta.erroConexao')}
        </p>
      )}

      {NOMES_DAS_COLECOES.length > 0 && (
        <div role="tablist" aria-label={t('personalizacao.abas')} className="grid grid-cols-2 gap-1 rounded-xl border border-[#c9a24a]/30 bg-[#140d07] p-1" data-abas-da-personalizacao>
          {(['partes', 'colecoes'] as const).map((nome) => (
            <button
              key={nome}
              type="button"
              role="tab"
              aria-selected={aba === nome}
              onClick={() => trocarDeAba(nome)}
              className={`rounded-lg py-1.5 text-sm font-semibold transition ${aba === nome ? 'bg-[#c9a24a] text-[#1c120a]' : 'text-[#c9b48a] hover:bg-[#2a1c10]'}`}
              data-aba={nome}
            >
              {nome === 'partes' ? t('personalizacao.aba.partes') : t('colecao.titulo')}
            </button>
          ))}
        </div>
      )}

      {aba === 'colecoes' &&
        (colecao ? (
          <ColecaoAberta t={t} peca={peca} colecao={colecao} onFechar={() => setColecao(null)} onErro={() => setErro(true)} onComprar={onComprarColecao} />
        ) : (
          <ListaDeColecoes t={t} peca={peca} cor={corDaVitrine} onAbrir={setColecao} />
        ))}
      {aba === 'partes' && !ehHabilidade && (
        <div className="space-y-2" data-opcoes={parte.parte}>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-semibold">{rotuloDaParte(t, peca, parte.parte)}</p>
            <p className="min-w-0 truncate text-xs font-semibold text-[#e6c675]">{t(`personalizacao.opcao.${atual}` as ChaveTexto)}</p>
          </div>
          {opcoes(parte)}
        </div>
      )}
      {aba === 'partes' && ehHabilidade && (
        // os três blocos de habilidade: o 1º grátis, o 2º e o 3º liberados na Loja (só existem se a peça tiver
        // habilidades pra eles). Com duas ou mais equipadas, quem joga escolhe qual usar na hora da captura
        <div className="space-y-2" data-blocos-de-habilidade>
          <p className="text-sm font-semibold">{rotuloDaParte(t, peca, parte.parte)}</p>
          {BLOCOS_DE_HABILIDADE.map((bloco, i) => {
            const numero = i + 1
            const daParte: ParteDaPeca = { parte: bloco, opcoes: parte.opcoes }
            const existe = numero <= Math.max(1, habilidadesDaPeca(peca).length)
            const aberto = existe && blocoLiberado(personalizacao, peca, numero)
            return (
              <div key={bloco} className="space-y-1.5 rounded-lg border border-[#c9a24a]/25 bg-[#241810]/70 p-2" data-bloco={numero} data-opcoes={bloco}>
                <p className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span>
                    {aberto ? '' : '🔒 '}
                    {t('personalizacao.bloco', { n: numero })}
                  </span>
                  {numero === 1 && <span className="text-[0.65rem] font-normal text-[#9fe0a8]">{t('personalizacao.blocoGratis')}</span>}
                </p>
                {aberto ? (
                  opcoes(daParte)
                ) : (
                  <p className="text-[0.65rem] leading-snug text-[#c9b48a]" data-bloco-trancado>
                    {existe ? t('personalizacao.blocoNaLoja', { preco: PRECO_DO_BLOCO[numero] }) : t('personalizacao.blocoEmBreve', { n: numero })}
                  </p>
                )}
              </div>
            )
          })}
          {equipadas > 1 && <p className="text-[0.65rem] leading-snug text-[#9fe0a8]">{t('personalizacao.escolheNaCaptura')}</p>}
          {/* o que a habilidade da peça faz, e o aviso da arma que ela pede, se não estiver na mão */}
          <p className="text-[0.65rem] leading-snug text-[#c9b48a]" data-dica-habilidade>
            {habilidadeMostrada && t(textoDoQueFaz(habilidadeMostrada))}
            {faltaAArma && armaDaHabilidade && <span className="mt-0.5 block font-semibold text-[#ffcf8a]">⚠ {t(armaDaHabilidade.aviso)}</span>}
          </p>
        </div>
      )}
    </div>
  )
}
