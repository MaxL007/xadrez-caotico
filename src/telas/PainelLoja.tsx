import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import * as THREE from 'three'
import { reflexoDoAmbiente } from '../tabuleiro/cena/reflexoDoAmbiente'
import type { ChaveTexto, Traduzir } from '../textos/idiomas'
import { desenhoDosPaineis, ritmoDoPainel } from '../jogo/configXadrez'
import { urlDoAvatar } from '../conta/aparencia'
import { acessoDaOpcao, blocoLiberado, comprarItem, HABILIDADES_DE_TODAS, itemDaCompra, NA_LOJA, opcaoLiberada, PECAS, usePersonalizacao, type Peca } from '../conta/personalizacao'
import { CONQUISTAS, maisPerto, type SituacaoDasConquistas } from '../conta/conquistas'
import { BarraDaConquista, nomeDaConquista } from './PainelConquistas'
import { useCorDaVitrine, type CorDaVitrine } from './corDaVitrine'
import { SeletorDeCor } from './SeletorDeCor'
import { temPrevia } from '../tabuleiro/fluxo/previaDaLoja'
import { ErroDoServidor } from '../dados/servidor'
import { Oticoin } from './ElementosDoJogador'
import { PacotesDeOticoins } from './PacotesDeOticoins'
import { criarExpositor, desenharNoExpositor, noSuporte } from '../tabuleiro/pecas/expositor'
import type { VitrineDaPeca } from '../tabuleiro/pecas/equipamentos'
import { HABILIDADES, textoDoQueFaz } from '../conta/habilidades'
import { colecaoDaOpcao, comAColecao, NOMES_DAS_COLECOES, oQueFalta, partesDaColecao } from '../conta/colecoes'

// A Loja tem três abas: Armaduras, peça por peça; Armas e Habilidades especiais, cada uma numa lista só, separada pela
// peça que usa. A compra vale só pra aquela peça (o item é 'peça:parte:opção'): cada arma é de uma peça só. Cada equipamento aparece em 3D num expositor (a habilidade, pelo símbolo dela);
// tocar abre ele grande, pra girar com o dedo.
// As armas e as habilidades têm a prévia ("Ver em ação"): a captura de verdade no tabuleiro, com o item na peça de quem
// joga. Aberto grande, o item diz o que faz, como sair (o preço e, na arma, a conquista que também libera, com o
// progresso) e, pra quem ainda não tem as óticoins, as conquistas mais perto de sair: a vontade de jogar mais.

/** O giro sozinho dos equipamentos (radianos por segundo) e quanto tempo depois de soltar o dedo ele volta. */
const GIRO_POR_SEGUNDO = 1000 / 1400
const VOLTA_A_GIRAR_MS = 3000

type MontarExpositor = (tipo: string, parte: string, opcao: string, cor?: CorDaVitrine) => THREE.Object3D | null
type MontarVitrine = (tipo: string, escolhas: Record<string, string>, cor?: CorDaVitrine) => VitrineDaPeca | null
/** O item vestido na peça (pedido do usuário, 29/11: ver na Loja o equipamento na peça, mais chamativo): o mesmo item
 * com este final, no palco, é a peça inteira vestida com o que a pessoa já escolheu e o item no lugar. */
const NA_PECA = '#naPeca'
/** A vista de uma coleção no palco: 'peça:colecao:nome' é a peça vestida com o conjunto inteiro. */
const COLECAO = 'colecao'
/** A armadura que faz parte de uma coleção fica dentro dela, não na grade das outras. */
const daColecao = (id: string) => {
  const [parte, opcao] = id.split(':')
  return !!colecaoDaOpcao(parte, opcao)
}
type Aba = 'armaduras' | 'armas' | 'habilidades' | 'oticoins'
/** As abas que são uma lista só, separada por peça. */
type AbaPorPeca = Exclude<Aba, 'armaduras' | 'oticoins'>

const ABAS: Aba[] = ['armaduras', 'armas', 'habilidades', 'oticoins']
const ICONE_DA_ABA: Record<Exclude<Aba, 'oticoins'>, string> = { armaduras: '🛡️', armas: '⚔️', habilidades: '✨' }
const AVATAR_DA_PECA: Record<Peca, string> = { p: 'peao-brancas', r: 'torre-brancas', n: 'cavalo-brancas', b: 'bispo-brancas', q: 'dama-brancas', k: 'rei-brancas' }

/** As partes de cada aba por peça: as armas; as habilidades especiais ('golpe') e os blocos pra ter mais de uma. */
const PARTES_DA_ABA: Record<AbaPorPeca, string[]> = { armas: ['arma'], habilidades: ['golpe', 'bloco'] }
const daAbaPorPeca = (id: string) => Object.values(PARTES_DA_ABA).flat().includes(id.split(':')[0])

/** A habilidade de qualquer peça (o Ás): o cartão fica no alto das Habilidades, uma vez só, no peão (o expositor é o
 * símbolo, igual em toda peça; o "Ver em ação" sorteia a peça a cada vez, `itemDaPrevia`); a compra vale pras seis. */
const DE_TODAS = Object.entries(HABILIDADES_DE_TODAS).map(([opcao, preco]): [string, number] => [`p:golpe:${opcao}`, preco])
const ehDeTodas = (id: string) => id.startsWith('golpe:') && Object.prototype.hasOwnProperty.call(HABILIDADES_DE_TODAS, id.split(':')[1])

/** Por peça, os itens daquelas partes, na ordem do catálogo (os blocos depois das habilidades), sem as habilidades de
 * qualquer peça; só as peças que têm algum. */
function porPeca(partes: string[]) {
  return PECAS.map((peca) => ({
    peca,
    itens: Object.entries(NA_LOJA[peca])
      .filter(([id]) => partes.includes(id.split(':')[0]) && !ehDeTodas(id))
      .map(([id, preco]): [string, number] => [`${peca}:${id}`, preco]),
  })).filter(({ itens }) => itens.length > 0)
}

const POR_PECA: Record<AbaPorPeca, ReturnType<typeof porPeca>> = { armas: porPeca(PARTES_DA_ABA.armas), habilidades: porPeca(PARTES_DA_ABA.habilidades) }
const TODOS_POR_PECA: Record<AbaPorPeca, string[]> = {
  armas: POR_PECA.armas.flatMap(({ itens }) => itens.map(([item]) => item)),
  habilidades: [...DE_TODAS.map(([item]) => item), ...POR_PECA.habilidades.flatMap(({ itens }) => itens.map(([item]) => item))],
}

function partesDoItem(item: string) {
  const [peca, parte, opcao] = item.split(':')
  return { peca: peca as Peca, parte, opcao }
}

/** O cartão é da peça ('q:cabeca:elmo': o expositor e o "Ver na peça" a vestem), mas a armadura se compra pras seis
 * ('todas:cabeca:elmo'). */
function compraDoItem(item: string) {
  const { peca, parte, opcao } = partesDoItem(item)
  return itemDaCompra(peca, parte, opcao)
}
const valePraTodas = (item: string) => compraDoItem(item).startsWith('todas:')

function precoDoItem(item: string): number | undefined {
  const { peca, parte, opcao } = partesDoItem(item)
  return NA_LOJA[peca]?.[`${parte}:${opcao}`]
}

/** O elemento que rola a Loja: o canvas cobre só a parte dela que está à vista, senão uma lista comprida passaria do
 * tamanho de canvas que o celular aceita. */
function quemRola(el: HTMLElement): HTMLElement | null {
  for (let pai = el.parentElement; pai; pai = pai.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(pai).overflowY)) return pai
  }
  return null
}

/** O giro de um item: o posto com o dedo (null: gira sozinho), se o dedo ainda arrasta e quando soltou; o quanto ele
 * ficou adiantado do giro sozinho de todos (`desvio`) e o embalo com que volta a girar depois do toque (de 0 a 1). */
interface Giro {
  manual: number | null
  arrastando: boolean
  soltoEm: number
  desvio: number
  embalo: number
}

/** O que já está montado no palco: o suporte de um item, a peça vestida (a animação de descanso anda) e a chave com o
 * que o montou (a cor e o que a peça veste): mudou, monta de novo. */
interface Montado {
  chave: string
  suporte: THREE.Group
  vitrine?: VitrineDaPeca
}

/** O tempo de montar por quadro (ms): passando dele, o resto fica pro quadro seguinte (sempre ao menos um). */
const MONTAR_POR_QUADRO_MS = 10

/** Um renderizador por cima da Loja, que só desenha dentro dos retângulos dos expositores.
 *
 * Monta só o que muda (pedido do usuário, 25/12: a Loja travava ao abrir uma coleção ou um item e ao voltar deles):
 * antes, cada mudança da lista (a coleção aberta põe as partes dela, o item aberto põe a vista dele) remontava de uma
 * vez as treze peças vestidas das coleções e todos os expositores. Agora o que já está montado fica, o que sai da lista
 * sai, e o que entra (ou mudou de cor ou de roupa) é montado aos poucos, no máximo `MONTAR_POR_QUADRO_MS` por quadro,
 * primeiro o que está à vista. Cada item gira por conta dele: o dedo gira só o que tocou. */
function usePalco(
  raiz: React.RefObject<HTMLDivElement | null>,
  montarExpositor: MontarExpositor,
  itens: string[],
  montarVitrine?: MontarVitrine,
  escolhas: Record<string, Record<string, string>> = {},
  cor: CorDaVitrine = 'w',
) {
  const escolhasRef = useRef(escolhas)
  escolhasRef.current = escolhas
  const corRef = useRef(cor)
  corRef.current = cor
  const vistasRef = useRef(new Map<string, HTMLElement>())
  /** O giro sozinho, igual pra todos, e o de cada item que o dedo já tocou. */
  const giroSozinhoRef = useRef(performance.now() / 1400)
  const girosRef = useRef(new Map<string, Giro>())
  const cenaRef = useRef<{ querer: (itens: string[]) => void } | null>(null)

  useEffect(() => {
    const caixa = raiz.current
    if (!caixa) return
    const renderer = new THREE.WebGLRenderer({ antialias: desenhoDosPaineis().antialias, alpha: true })
    renderer.setPixelRatio(desenhoDosPaineis().resolucao)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.setClearColor(0x000000, 0)
    // sem margem: o espaçamento entre os filhos da Loja empurraria o canvas pra baixo dos cartões
    Object.assign(renderer.domElement.style, { position: 'absolute', left: '0', top: '0', margin: '0', pointerEvents: 'none', zIndex: '10' })
    caixa.append(renderer.domElement)
    const rolagem = quemRola(caixa)
    // o reflexo é refeito quando o celular devolve o contexto gráfico (reflexoDoAmbiente.ts)
    const reflexo = reflexoDoAmbiente(renderer)
    const expositor = criarExpositor(reflexo.textura)
    reflexo.cenas.add(expositor.cena)
    const montados = new Map<string, Montado>()
    /** Os itens da lista de agora e os que ainda faltam montar (ou montar de novo). */
    let queridos = new Set<string>()
    const pendentes = new Set<string>()
    const relogio = new THREE.Clock()

    /** A peça vestida (o item na peça, ou a coleção) depende do que ela já veste; o resto, só da cor. */
    const vestida = (item: string) => item.endsWith(NA_PECA) || partesDoItem(item).parte === COLECAO
    const chaveDe = (item: string) => `${corRef.current}|${vestida(item) ? JSON.stringify(escolhasRef.current[partesDoItem(item).peca] ?? {}) : ''}`

    function montarUm(item: string): Montado | null {
      const chave = chaveDe(item)
      if (item.endsWith(NA_PECA)) {
        // a peça inteira, vestida com o item por cima do que ela já usa
        const { peca, parte, opcao } = partesDoItem(item.slice(0, -NA_PECA.length))
        const vitrine = montarVitrine?.(peca, { ...(escolhasRef.current[peca] ?? {}), [parte]: opcao }, corRef.current)
        if (!vitrine) return null
        vitrine.atualizar(0)
        return { chave, suporte: noSuporte(vitrine.grupo, true), vitrine }
      }
      const { peca, parte, opcao } = partesDoItem(item)
      if (parte === COLECAO) {
        // a coleção: a peça inteira, vestida com o conjunto por cima do que ela já usa
        const vitrine = montarVitrine?.(peca, comAColecao(escolhasRef.current[peca] ?? {}, opcao), corRef.current)
        if (!vitrine) return null
        vitrine.atualizar(0)
        return { chave, suporte: noSuporte(vitrine.grupo, true), vitrine }
      }
      const equipamento = montarExpositor(peca, parte, opcao, corRef.current)
      return equipamento ? { chave, suporte: noSuporte(equipamento) } : null
    }

    cenaRef.current = {
      querer(lista) {
        queridos = new Set(lista)
        for (const [item, montado] of montados) {
          if (queridos.has(item)) continue
          expositor.cena.remove(montado.suporte)
          montados.delete(item)
        }
        pendentes.clear()
        // o que mudou de chave continua à vista até o novo ficar pronto
        for (const item of queridos) if (montados.get(item)?.chave !== chaveDe(item)) pendentes.add(item)
      },
    }

    /** Monta o que falta, primeiro o que está à vista, até o tempo do quadro acabar. O que está a mais de uma tela de
     * distância (ou fora da página) espera a pessoa rolar até perto dele. */
    function montarAosPoucos(cima: number, baixo: number) {
      const tela = baixo - cima
      const aVista = (item: string) => {
        const vista = vistasRef.current.get(item)
        if (!vista?.isConnected) return 2
        const r = vista.getBoundingClientRect()
        if (r.width === 0) return 2
        if (r.bottom > cima && r.top < baixo) return 0
        return r.bottom > cima - tela && r.top < baixo + tela ? 1 : 2
      }
      const fila = [...pendentes]
        .map((item) => ({ item, ordem: aVista(item) }))
        .filter(({ ordem }) => ordem < 2)
        .sort((a, b) => a.ordem - b.ordem)
        .map(({ item }) => item)
      const comeco = performance.now()
      for (const item of fila) {
        if (performance.now() - comeco > MONTAR_POR_QUADRO_MS && item !== fila[0]) break
        pendentes.delete(item)
        const novo = montarUm(item)
        const antigo = montados.get(item)
        if (antigo) expositor.cena.remove(antigo.suporte)
        montados.delete(item)
        if (!novo) continue
        montados.set(item, novo)
        expositor.cena.add(novo.suporte)
      }
    }

    const medida = { largura: 0, altura: 0, topo: -1 }
    const desenhaAgora = ritmoDoPainel()
    const suportes = () => [...montados.values()].map((m) => m.suporte)
    let quadro = 0
    function animar() {
      quadro = requestAnimationFrame(animar)
      if (!desenhaAgora(caixa!)) return
      // o canvas acompanha a faixa da Loja que aparece dentro de quem rola
      const fora = caixa!.getBoundingClientRect()
      const janela = rolagem?.getBoundingClientRect()
      const deCima = Math.max(fora.top, janela?.top ?? 0, 0)
      const deBaixo = Math.min(fora.bottom, janela?.bottom ?? window.innerHeight, window.innerHeight)
      const topo = Math.max(0, Math.round(deCima - fora.top))
      const largura = caixa!.clientWidth
      const altura = Math.max(1, Math.round(deBaixo - deCima))
      if (medida.largura !== largura || medida.altura !== altura) {
        renderer.setSize(largura, altura, false)
        Object.assign(renderer.domElement.style, { width: `${largura}px`, height: `${altura}px` })
        medida.largura = largura
        medida.altura = altura
      }
      if (medida.topo !== topo) {
        renderer.domElement.style.top = `${topo}px`
        medida.topo = topo
      }
      const cima = fora.top + topo
      const baixo = cima + altura
      if (pendentes.size) montarAosPoucos(cima, baixo)
      renderer.setScissorTest(false)
      renderer.clear()
      renderer.setScissorTest(true)
      const delta = Math.min(relogio.getDelta(), 0.1)
      giroSozinhoRef.current += delta * GIRO_POR_SEGUNDO
      const agora = performance.now()
      for (const g of girosRef.current.values()) {
        if (g.manual !== null) {
          // solto há uns segundos, volta a girar sozinho, de onde o dedo deixou e começando devagar (pedido do usuário, 1/12)
          if (!g.arrastando && agora - g.soltoEm > VOLTA_A_GIRAR_MS) {
            g.desvio = g.manual - giroSozinhoRef.current
            g.manual = null
            g.embalo = 0
          }
        } else if (g.embalo < 1) {
          g.embalo = Math.min(1, g.embalo + delta / 0.8)
          g.desvio -= delta * GIRO_POR_SEGUNDO * (1 - g.embalo)
        }
      }
      const todos = suportes()
      for (const [item, vista] of vistasRef.current) {
        const montado = montados.get(item)
        if (!montado || !vista.isConnected) continue
        const r = vista.getBoundingClientRect()
        // fora da vista não desenha
        if (r.bottom <= cima || r.top >= baixo || r.width === 0) continue
        const g = girosRef.current.get(item)
        montado.suporte.rotation.y = g ? (g.manual ?? giroSozinhoRef.current + g.desvio) : giroSozinhoRef.current
        montado.vitrine?.atualizar(delta)
        desenharNoExpositor(renderer, expositor, montado.suporte, todos, [r.left - fora.left, baixo - r.bottom, r.width, r.height])
      }
      renderer.setScissorTest(false)
    }
    animar()

    return () => {
      cancelAnimationFrame(quadro)
      cenaRef.current = null
      reflexo.desligar()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
    // o palco é um só; os equipamentos são trocados pelo efeito de baixo
  }, [raiz, montarExpositor, montarVitrine])

  const assinatura = itens.join('|')
  // e de novo quando muda a cor ou o que as peças vestem (só o que depende disso é montado de novo)
  const assinaturaDasEscolhas = JSON.stringify(escolhas)
  useEffect(() => {
    cenaRef.current?.querer(assinatura.split('|'))
  }, [assinatura, montarExpositor, montarVitrine, cor, assinaturaDasEscolhas])

  /** O giro do dedo num item só: o de agora, segurar (o dedo encostou), levar até um ângulo e soltar. */
  const giroDe = (item: string) => {
    let g = girosRef.current.get(item)
    if (!g) {
      g = { manual: null, arrastando: false, soltoEm: 0, desvio: 0, embalo: 1 }
      girosRef.current.set(item, g)
    }
    return g
  }
  const palco = {
    angulo: (item: string) => {
      const g = girosRef.current.get(item)
      return g ? (g.manual ?? giroSozinhoRef.current + g.desvio) : giroSozinhoRef.current
    },
    segurar: (item: string, angulo: number) => Object.assign(giroDe(item), { manual: angulo, arrastando: true }),
    levar: (item: string, angulo: number) => {
      giroDe(item).manual = angulo
    },
    soltar: (item: string) => Object.assign(giroDe(item), { arrastando: false, soltoEm: performance.now() }),
  }

  return { vistasRef, palco }
}

export function PainelLoja({
  t,
  saldo,
  onSaldo,
  montarExpositor,
  situacao = null,
  onVerEmAcao,
  montarVitrine,
  colecaoInicial,
}: {
  t: Traduzir
  saldo: number | null
  onSaldo: (saldo: number) => void
  montarExpositor: MontarExpositor
  /** O progresso das conquistas: a arma que também sai por conquista e as que estão mais perto. */
  situacao?: SituacaoDasConquistas | null
  /** A prévia no tabuleiro (as armas e as habilidades). */
  onVerEmAcao?: (item: string) => void
  /** A peça vestida, pra ver o item aberto nela. */
  montarVitrine?: MontarVitrine
  /** Aberta pela Personalização ("Comprar na Loja" de uma coleção): começa nessa peça, com a coleção aberta. */
  colecaoInicial?: { peca: Peca; colecao: string } | null
}) {
  const personalizacao = usePersonalizacao()
  const corDaVitrine = useCorDaVitrine()
  const [aba, setAba] = useState<Aba>('armaduras')
  const [peca, setPeca] = useState<Peca>(colecaoInicial?.peca ?? 'p')
  /** A coleção aberta na aba Armaduras: a peça grande com o conjunto e as partes à venda. */
  const [colecaoAberta, setColecaoAberta] = useState<string | null>(colecaoInicial?.colecao ?? null)
  /** O item aberto grande, inteiro ('peça:parte:opção'). */
  const [aberto, setAberto] = useState<string | null>(null)
  /** O item aberto vestido na peça (o começo) ou sozinho. */
  const [naPeca, setNaPeca] = useState(true)
  /** Armaduras e armas aparecem na peça; as habilidades não (na peça parada não se vê), e pra elas vale o Ver em ação. */
  const podeVerNaPeca = (item: string) => !!montarVitrine && !/^(golpe|bloco)/.test(partesDoItem(item).parte)
  const vistaDoAberto = aberto && naPeca && podeVerNaPeca(aberto) ? `${aberto}${NA_PECA}` : aberto
  /** Depois de trocar de tela, rola até esse elemento: a parte de uma peça nas Armas (ou Habilidades) ou o cartão que
   * estava aberto. */
  const [rolarAte, setRolarAte] = useState<string | null>(colecaoInicial ? `[data-colecao="${colecaoInicial.colecao}"]` : null)
  const [comprando, setComprando] = useState(false)
  /** O item cuja prévia a pessoa acabou de ver: o convite pra comprar fica em destaque. */
  const [acabouDeVer, setAcabouDeVer] = useState<string | null>(null)
  const [erro, setErro] = useState<ChaveTexto | null>(null)
  const raizRef = useRef<HTMLDivElement>(null)
  /** O arrasto de agora: o item, onde o dedo encostou, o giro de antes e se já gira (no cartão, só depois de andar de
   * lado). */
  const arrasteRef = useRef<{ item: string; x: number; y: number; giro: number; girando: boolean; dedo: number } | null>(null)
  /** Quando um cartão acabou de girar: o clique que vem junto não abre o item. */
  const girouEmRef = useRef(0)
  /** As armaduras fora das coleções (as das coleções ficam dentro delas). */
  const armaduras = Object.entries(NA_LOJA[peca])
    .filter(([id]) => !daAbaPorPeca(id) && !daColecao(id))
    .map(([id, preco]): [string, number] => [`${peca}:${id}`, preco])
  const vistaDaColecao = (nome: string) => `${peca}:${COLECAO}:${nome}`
  const partesDaAberta = colecaoAberta ? partesDaColecao(personalizacao, peca, colecaoAberta) : []
  const itemDaParte = (parte: string, opcao: string) => `${peca}:${parte}:${opcao}`
  /** No fim das armaduras, os atalhos pras armas e as habilidades daquela peça. */
  const atalhos = (['armas', 'habilidades'] as AbaPorPeca[]).filter((a) => POR_PECA[a].some((daPeca) => daPeca.peca === peca))
  const listaDoPalco =
    aba === 'oticoins'
      ? []
      : aba === 'armaduras'
        ? [...NOMES_DAS_COLECOES.map(vistaDaColecao), ...partesDaAberta.map((p) => itemDaParte(p.parte, p.opcao)), ...armaduras.map(([item]) => item)]
        : TODOS_POR_PECA[aba]
  const { vistasRef, palco } = usePalco(raizRef, montarExpositor, vistaDoAberto?.endsWith(NA_PECA) ? [...listaDoPalco, vistaDoAberto] : listaDoPalco, montarVitrine, personalizacao.porCor[corDaVitrine], corDaVitrine)

  useEffect(() => {
    if (!rolarAte) return
    raizRef.current?.querySelector(rolarAte)?.scrollIntoView({ block: rolarAte.startsWith('[data-item') ? 'center' : 'start' })
    setRolarAte(null)
  }, [rolarAte])

  const vista = (item: string) => (el: HTMLElement | null) => {
    if (el) vistasRef.current.set(item, el)
    else vistasRef.current.delete(item)
  }

  async function comprar(item: string) {
    setComprando(true)
    setErro(null)
    try {
      onSaldo(await comprarItem(item))
    } catch (falha) {
      setErro(falha instanceof ErroDoServidor && falha.message === 'saldo-insuficiente' ? 'loja.semSaldo' : 'conta.erroConexao')
    } finally {
      setComprando(false)
    }
  }

  /** Compra as partes da coleção que faltam, pelo preço somado: uma compra por parte, parando no primeiro erro (as que
   * já saíram ficam). */
  async function comprarColecao(nome: string) {
    setComprando(true)
    setErro(null)
    try {
      for (const parte of oQueFalta(personalizacao, peca, nome).faltam) onSaldo(await comprarItem(parte.item))
    } catch (falha) {
      setErro(falha instanceof ErroDoServidor && falha.message === 'saldo-insuficiente' ? 'loja.semSaldo' : 'conta.erroConexao')
    } finally {
      setComprando(false)
    }
  }

  const nomeDaPeca = (p: Peca) => t(`personalizacao.peca.${p}` as ChaveTexto)
  const nomeDoItem = (item: string) => {
    const { parte, opcao } = partesDoItem(item)
    return parte === 'bloco' ? t('loja.bloco', { n: opcao }) : t(`personalizacao.opcao.${opcao}` as ChaveTexto)
  }

  /** O dedo saiu: daqui a uns segundos o item volta a girar sozinho. */
  function soltar() {
    const arraste = arrasteRef.current
    arrasteRef.current = null
    if (!arraste?.girando) return
    palco.soltar(arraste.item)
    girouEmRef.current = performance.now()
  }

  /** Girar com o dedo só o que ele toca, não os outros (pedido do usuário, 25/12: antes o giro era um só pra todos).
   * Na vista grande (o item ou a coleção aberta), qualquer arrasto gira; no cartão, só o arrasto de lado (o de cima pra
   * baixo rola a Loja, `touch-pan-y`), e o toque que girou não abre o item. */
  function giroComODedo(item: string, noCartao = false) {
    return {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        arrasteRef.current = { item, x: e.clientX, y: e.clientY, giro: palco.angulo(item), girando: !noCartao, dedo: e.pointerId }
        if (noCartao) return
        palco.segurar(item, arrasteRef.current.giro)
        e.currentTarget.setPointerCapture(e.pointerId)
      },
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        const arraste = arrasteRef.current
        if (!arraste || arraste.item !== item || arraste.dedo !== e.pointerId) return
        if (!arraste.girando) {
          const dx = e.clientX - arraste.x
          if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - arraste.y)) return
          // começa a girar daqui, sem o pulo dos primeiros pixels
          arraste.girando = true
          arraste.x = e.clientX
          palco.segurar(item, arraste.giro)
          e.currentTarget.setPointerCapture(e.pointerId)
        }
        palco.levar(item, arraste.giro + (e.clientX - arraste.x) * 0.012)
      },
      onPointerUp: soltar,
      onPointerCancel: soltar,
      onClickCapture: (e: MouseEvent<HTMLElement>) => {
        if (!noCartao || performance.now() - girouEmRef.current > 400) return
        e.preventDefault()
        e.stopPropagation()
      },
    }
  }

  function abrir(item: string) {
    setAberto(item)
  }

  /** A prévia no tabuleiro; na volta, a Loja está no item, com o convite em destaque. */
  function verEmAcao(item: string) {
    if (!onVerEmAcao) return
    abrir(item)
    setAcabouDeVer(item)
    onVerEmAcao(item)
  }

  function botaoVerEmAcao(item: string, grande = false) {
    if (!onVerEmAcao || !temPrevia(item)) return null
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          verEmAcao(item)
        }}
        className={
          grande
            ? 'flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#c9a24a] to-[#e6c675] px-4 py-2.5 text-sm font-bold text-[#1c120a] shadow transition hover:brightness-110'
            : 'mt-1 w-full rounded-lg bg-[#c9a24a]/15 px-2 py-1 text-[0.7rem] font-semibold text-[#e6c675] transition hover:bg-[#c9a24a]/30'
        }
        data-ver-em-acao={item}
      >
        ▶ {t('loja.verEmAcao')}
      </button>
    )
  }

  /** O que o item faz, como sair e, se faltar óticoins, as conquistas mais perto: só nas armas e habilidades. */
  function comoConseguir(item: string, preco: number) {
    const { peca: p, parte, opcao } = partesDoItem(item)
    if (parte === 'bloco') return <p className="text-xs leading-relaxed text-[#e9dcc0]" data-como-conseguir>{t('loja.blocoExplica', { n: opcao })}</p>
    if (parte !== 'arma' && parte !== 'golpe') return null
    const liberado = opcaoLiberada(personalizacao, p, parte, opcao)
    const acesso = acessoDaOpcao(p, parte, opcao)
    const conquistaDaArma = acesso.tipo === 'loja' && acesso.conquista ? CONQUISTAS.find((c) => c.id === acesso.conquista) : undefined
    const falta = saldo != null ? preco - saldo : null
    const perto = situacao && !liberado && (falta === null || falta > 0) ? maisPerto(situacao, 3) : []
    return (
      <div className="space-y-3" data-como-conseguir>
        <p className="text-xs leading-relaxed text-[#e9dcc0]">{t(parte === 'golpe' ? textoDoQueFaz(opcao) : (`loja.acao.${opcao}` as ChaveTexto))}</p>
        {!liberado && acabouDeVer === item && (
          <p className="rounded-lg border border-[#e6c675] bg-[#c9a24a]/15 px-3 py-2 text-center text-sm font-semibold text-[#f5e6c8] shadow-[0_0_18px_rgba(230,198,117,0.35)]" data-gostou>
            {t('loja.gostou', { n: preco })}
          </p>
        )}
        {!liberado && conquistaDaArma && (
          <div className="space-y-1.5 rounded-lg bg-[#2a1c10] p-2.5">
            <p className="text-[0.7rem] font-semibold text-[#c9b48a]">{t('loja.deGraca')}</p>
            <BarraDaConquista t={t} nome={nomeDaConquista(t, conquistaDaArma)} atual={situacao?.contagem[conquistaDaArma.medida] ?? 0} meta={conquistaDaArma.meta} />
          </div>
        )}
        {!liberado && saldo == null && <p className="text-xs text-[#c9b48a]">{t('loja.contaParaJuntar')}</p>}
        {perto.length > 0 && (
          <div className="space-y-2 rounded-lg bg-[#2a1c10] p-2.5" data-mais-perto>
            <p className="text-xs text-[#e9dcc0]">{falta !== null ? t('loja.faltam', { n: falta }) : t('loja.juntar')}</p>
            {perto.map(({ conquista, atual }) => (
              <BarraDaConquista key={conquista.id} t={t} nome={nomeDaConquista(t, conquista)} atual={atual} meta={conquista.meta} oticoins={conquista.oticoins} />
            ))}
          </div>
        )}
      </div>
    )
  }

  function irPara(destino: AbaPorPeca, p: Peca) {
    setAba(destino)
    setAberto(null)
    setRolarAte(`[data-${destino}-da-peca="${p}"]`)
  }

  /** Nas armas e habilidades, de quem é: o retrato e o nome da peça (e, na habilidade que pede uma arma, qual). */
  function etiquetaDaPeca(item: string, grande = false) {
    const { peca: p, opcao } = partesDoItem(item)
    // a habilidade de qualquer peça (o Ás) é de todas
    if (valePraTodas(item))
      return (
        <span className={`flex min-w-0 items-center gap-1 font-semibold text-[#e6c675] ${grande ? 'text-xs' : 'text-[0.65rem]'}`} data-peca-da-arma="todas">
          <span className="truncate">{t('loja.todasAsPecas')}</span>
        </span>
      )
    return (
      <span className={`flex min-w-0 items-center gap-1 font-semibold text-[#e6c675] ${grande ? 'text-xs' : 'text-[0.65rem]'}`} data-peca-da-arma={p}>
        <img src={urlDoAvatar(AVATAR_DA_PECA[p])} alt="" className={`${grande ? 'h-5 w-5' : 'h-4 w-4'} shrink-0 rounded-full bg-[#1c120a] object-cover ring-1 ring-[#c9a24a]/60`} />
        <span className="truncate">
          {nomeDaPeca(p)}
          {HABILIDADES[opcao]?.arma && ` · ${t(HABILIDADES[opcao].arma.naLoja)}`}
        </span>
      </span>
    )
  }

  function botaoDeCompra(item: string, preco: number) {
    const { peca: p, parte, opcao } = partesDoItem(item)
    const compra = compraDoItem(item)
    if (opcaoLiberada(personalizacao, p, parte, opcao)) {
      // o preço continua à vista depois de comprar (pedido do usuário, 30/11): o que foi pago ou, no que veio de graça
      // (conquista, conta liberada) e no comprado antes de o servidor guardar o preço, o de hoje. A armadura comprada
      // antes da unificação, só pra esta peça, também conta
      const comprou = [compra, item].find((i) => personalizacao.itens.includes(i))
      const pago = comprou ? personalizacao.pagos[comprou] : undefined
      const comprado = !!comprou && pago !== 0
      const valor = pago || preco
      return (
        <span className="flex flex-wrap items-center gap-x-1.5 text-xs font-semibold text-[#9fe0a8]" data-preco-pago={valor}>
          ✓ {t(comprado ? 'loja.comprado' : 'loja.liberado')}
          <span className="flex items-center gap-0.5 font-normal text-[#e9dcc0]">
            <Oticoin tamanho={14} />
            {valor}
          </span>
        </span>
      )
    }
    // o 3º bloco de habilidade pede o 2º antes
    if (parte === 'bloco' && Number(opcao) > 2 && !blocoLiberado(personalizacao, p, Number(opcao) - 1)) {
      return <span className="text-[0.65rem] font-semibold text-[#c9b48a]">🔒 {t('loja.blocoAntes', { n: Number(opcao) - 1 })}</span>
    }
    return (
      <button
        type="button"
        disabled={saldo == null || saldo < preco || comprando}
        onClick={(e) => {
          e.stopPropagation()
          void comprar(compra)
        }}
        className="flex items-center gap-1 rounded-lg border border-[#c9a24a]/60 px-2.5 py-1.5 text-xs font-semibold text-[#f5e6c8] transition enabled:hover:bg-[#3a2614] disabled:opacity-50"
      >
        {t('loja.comprar')}
        <Oticoin tamanho={16} />
        {preco}
      </button>
    )
  }

  function cartao(item: string, preco: number) {
    const { parte } = partesDoItem(item)
    return (
      <div key={item} className="rounded-lg bg-[#2a1c10] p-2" data-item={item}>
        <button type="button" aria-label={`${nomeDoItem(item)} · ${t('loja.ver')}`} onClick={() => abrir(item)} className="block w-full">
          <span ref={vista(item)} className="block aspect-square w-full touch-pan-y rounded-md bg-[radial-gradient(ellipse_at_center,#3a2614_0%,#1c120a_80%)]" {...giroComODedo(item, true)} />
          <span className="mt-1.5 block truncate text-left text-xs font-semibold">{nomeDoItem(item)}</span>
          {aba !== 'armaduras' ? (
            <span className="mt-0.5 block">{etiquetaDaPeca(item)}</span>
          ) : (
            <span className="block truncate text-left text-[0.65rem] text-[#c9b48a]">{t(`personalizacao.parte.${parte}` as ChaveTexto)}</span>
          )}
        </button>
        <div className="mt-1.5">{botaoDeCompra(item, preco)}</div>
        {botaoVerEmAcao(item)}
      </div>
    )
  }

  function cartaoDaColecao(nome: string) {
    const partes = partesDaColecao(personalizacao, peca, nome)
    const falta = oQueFalta(personalizacao, peca, nome)
    const tem = partes.length - falta.faltam.length
    const quantas = (
      <span className="block text-[0.65rem] text-[#c9b48a]" data-partes-que-tem={`${tem}-${partes.length}`}>
        {falta.faltam.length === 0 ? <span className="font-semibold text-[#9fe0a8]">✓ {t('colecao.completa')}</span> : t('colecao.partes', { n: tem, total: partes.length })}
      </span>
    )
    if (colecaoAberta !== nome)
      return (
        <button
          key={nome}
          type="button"
          aria-expanded={false}
          onClick={() => {
            setColecaoAberta(nome)
            setRolarAte(`[data-colecao="${nome}"]`)
          }}
          className="flex w-full scroll-mt-2 items-center gap-3 rounded-lg border border-[#c9a24a]/40 bg-[#2a1c10] p-2 text-left transition hover:border-[#e6c675]"
          data-colecao={nome}
        >
          <span ref={vista(vistaDaColecao(nome))} className="block aspect-square w-24 shrink-0 touch-pan-y rounded-md bg-[radial-gradient(ellipse_at_center,#3a2614_0%,#1c120a_80%)]" {...giroComODedo(vistaDaColecao(nome), true)} />
          <span className="min-w-0 flex-1 space-y-1">
            <span className="block truncate font-display text-base font-semibold">{t(`colecao.${nome}` as ChaveTexto)}</span>
            {quantas}
            {falta.faltam.length > 0 && (
              <span className="flex items-center gap-1 text-xs text-[#e9dcc0]">
                <Oticoin tamanho={14} />
                {falta.preco}
              </span>
            )}
            <span className="block text-[0.7rem] font-semibold text-[#e6c675]">{t('colecao.ver')} ▸</span>
          </span>
        </button>
      )
    return (
      <div key={nome} className="scroll-mt-2 space-y-2.5 rounded-xl border border-[#e6c675] bg-[#2a1c10] p-2.5" data-colecao={nome} data-colecao-aberta={nome}>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold">{t(`colecao.${nome}` as ChaveTexto)}</p>
            {quantas}
          </div>
          <button type="button" onClick={() => setColecaoAberta(null)} className="rounded-lg border border-[#c9a24a]/60 px-2.5 py-1 text-xs font-semibold text-[#f5e6c8] hover:bg-[#3a2614]">
            {t('colecao.fechar')}
          </button>
        </div>
        <div
          ref={vista(vistaDaColecao(nome))}
          className="mx-auto aspect-square w-full max-w-[16rem] cursor-grab touch-none rounded-xl bg-[radial-gradient(ellipse_at_center,#3a2614_0%,#1c120a_75%)] active:cursor-grabbing"
          {...giroComODedo(vistaDaColecao(nome))}
        />
        <p className="text-center text-[0.65rem] text-[#c9b48a]">{t('personalizacao.girar')}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{partes.map((p) => cartao(itemDaParte(p.parte, p.opcao), p.preco))}</div>
        {falta.faltam.length > 0 && (
          <button
            type="button"
            disabled={saldo == null || saldo < falta.preco || comprando}
            onClick={() => void comprarColecao(nome)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#c9a24a] to-[#e6c675] px-4 py-2.5 text-sm font-bold text-[#1c120a] shadow transition enabled:hover:brightness-110 disabled:opacity-50"
            data-comprar-o-que-falta={nome}
          >
            {t('colecao.comprarOQueFalta')}
            <Oticoin tamanho={16} />
            {falta.preco}
          </button>
        )}
      </div>
    )
  }

  const precoAberto = aberto ? precoDoItem(aberto) : undefined

  return (
    <div ref={raizRef} className="relative space-y-3" data-loja>
      {saldo != null ? (
        <p className="flex items-center justify-center gap-2 text-sm font-semibold" data-saldo-loja>
          <Oticoin tamanho={28} girando />
          {t('loja.saldo', { n: saldo })}
          {aba !== 'oticoins' && (
            <button
              type="button"
              onClick={() => {
                setAba('oticoins')
                setAberto(null)
              }}
              className="rounded-full border border-[#e6c675] bg-[#c9a24a] px-2 py-0.5 text-[0.65rem] font-bold text-[#1c120a] transition hover:bg-[#e6c675]"
              data-ir-para-oticoins
            >
              + {t('loja.comprarOticoins')}
            </button>
          )}
          {/* o que entra quando a internet voltar: comprar continua precisando dela (o saldo é do servidor) */}
          {!!situacao?.aReceber && (
            <span className="text-xs font-medium text-[#c9b48a]" data-a-receber>
              {t('saldo.aReceber', { n: situacao.aReceber })}
            </span>
          )}
        </p>
      ) : (
        <p className="text-xs text-[#c9b48a]">{t('loja.entrar')}</p>
      )}

      <div role="tablist" aria-label={t('menu.loja')} className="grid grid-cols-4 gap-1 rounded-xl border border-[#c9a24a]/40 bg-[#2a1c10]/60 p-1">
        {ABAS.map((a) => (
          <button
            key={a}
            type="button"
            role="tab"
            aria-selected={aba === a}
            onClick={() => {
              setAba(a)
              setAberto(null)
            }}
            className={`flex items-center justify-center gap-1 truncate rounded-lg px-1 py-2 text-[0.75rem] font-semibold transition ${aba === a ? 'bg-[#c9a24a] text-[#1c120a]' : 'text-[#f5e6c8] hover:bg-[#3a2614]'}`}
            data-aba-da-loja={a}
          >
            {a === 'oticoins' ? <Oticoin tamanho={15} /> : <span aria-hidden="true">{ICONE_DA_ABA[a]}</span>}
            <span className="truncate">{t(`loja.aba.${a}` as ChaveTexto)}</span>
          </button>
        ))}
      </div>

      {aba === 'oticoins' ? (
        <PacotesDeOticoins t={t} />
      ) : (
        <>
          {aba === 'armaduras' && (
            <div role="tablist" aria-label={t('loja.aba.armaduras')} className="grid grid-cols-6 gap-1">
              {PECAS.map((p) => (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={peca === p}
                  onClick={() => {
                    setPeca(p)
                    setAberto(null)
                  }}
                  className={`truncate rounded-lg border px-1 py-1.5 text-[0.7rem] font-semibold transition ${peca === p ? 'border-[#e6c675] bg-[#c9a24a] text-[#1c120a]' : 'border-[#c9a24a]/40 text-[#f5e6c8] hover:bg-[#3a2614]'}`}
                >
                  {nomeDaPeca(p)}
                </button>
              ))}
            </div>
          )}

          <SeletorDeCor t={t} />
          <p className="text-xs text-[#c9b48a]">{t(aba === 'armas' ? 'loja.explicacaoArmas' : aba === 'habilidades' ? 'loja.explicacaoHabilidades' : 'loja.explicacao')}</p>
          {erro && (
            <p role="alert" className="text-xs font-medium text-[#ffb4a8]">
              {t(erro)}
            </p>
          )}

          {aberto && precoAberto !== undefined ? (
            // o equipamento grande, pra ver de perto e girar com o dedo
            <div className="space-y-3" data-item-aberto={aberto}>
              {/* um botão de verdade, dourado e cheio (pedido do usuário, 1/12: o link pequeno se perdia na tela) */}
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-xl border border-[#e6c675] bg-[#c9a24a] px-4 py-2 text-sm font-bold text-[#1c120a] shadow-[0_2px_10px_rgba(0,0,0,0.45)] transition hover:bg-[#e6c675] active:scale-[0.97]"
                onClick={() => {
                  setAberto(null)
                  setRolarAte(`[data-item="${aberto}"]`)
                }}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  ←
                </span>
                {t('loja.voltar')}
              </button>
              <div
                ref={vista(vistaDoAberto ?? aberto)}
                className="mx-auto aspect-square w-full max-w-[18rem] cursor-grab touch-none rounded-xl bg-[radial-gradient(ellipse_at_center,#3a2614_0%,#1c120a_75%)] active:cursor-grabbing"
                {...giroComODedo(vistaDoAberto ?? aberto)}
              />
              <p className="text-center text-[0.65rem] text-[#c9b48a]">{t('personalizacao.girar')}</p>
              {podeVerNaPeca(aberto) && (
                <button type="button" className="mx-auto block rounded-full border border-[#c9a24a]/60 px-3 py-1 text-xs font-semibold text-[#f5e6c8] hover:bg-[#3a2614]" onClick={() => setNaPeca((agora) => !agora)} data-ver-na-peca={naPeca ? 'peca' : 'item'}>
                  {t(naPeca ? 'loja.verSoOItem' : 'loja.verNaPeca')}
                </button>
              )}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold">{nomeDoItem(aberto)}</p>
                  {aba !== 'armaduras' ? (
                    etiquetaDaPeca(aberto, true)
                  ) : (
                    <p className="text-xs text-[#c9b48a]" data-vale-pra={valePraTodas(aberto) ? 'todas' : partesDoItem(aberto).peca}>
                      {t(`personalizacao.parte.${partesDoItem(aberto).parte}` as ChaveTexto)} · {valePraTodas(aberto) ? t('loja.todasAsPecas') : nomeDaPeca(partesDoItem(aberto).peca)}
                    </p>
                  )}
                </div>
                {botaoDeCompra(aberto, precoAberto)}
              </div>
              {botaoVerEmAcao(aberto, true)}
              {comoConseguir(aberto, precoAberto)}
            </div>
          ) : aba !== 'armaduras' ? (
            <div className="space-y-5">
              {aba === 'habilidades' && DE_TODAS.length > 0 && (
                <div className="scroll-mt-2 space-y-2" data-habilidades-da-peca="todas">
                  <h4 className="flex items-center gap-2 border-b border-[#c9a24a]/30 pb-1.5 font-display text-base font-semibold">
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2a1c10] text-lg ring-1 ring-[#c9a24a]/60">
                      ♟
                    </span>
                    {t('loja.habilidadesDa.todas')}
                  </h4>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{DE_TODAS.map(([item, preco]) => cartao(item, preco))}</div>
                </div>
              )}
              {POR_PECA[aba].map(({ peca: p, itens }) => (
                <div key={p} className="scroll-mt-2 space-y-2" {...{ [`data-${aba}-da-peca`]: p }}>
                  <h4 className="flex items-center gap-2 border-b border-[#c9a24a]/30 pb-1.5 font-display text-base font-semibold">
                    <img src={urlDoAvatar(AVATAR_DA_PECA[p])} alt="" className="h-9 w-9 shrink-0 rounded-full bg-[#2a1c10] object-cover ring-1 ring-[#c9a24a]/60" />
                    {t(`loja.${aba}Da.${p}` as ChaveTexto)}
                  </h4>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{itens.map(([item, preco]) => cartao(item, preco))}</div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {NOMES_DAS_COLECOES.length > 0 && (
                <div className="space-y-2" data-colecoes>
                  <h4 className="border-b border-[#c9a24a]/30 pb-1.5 font-display text-base font-semibold">{t('colecao.titulo')}</h4>
                  <p className="text-[0.65rem] text-[#c9b48a]">{t('colecao.explicacao')}</p>
                  {NOMES_DAS_COLECOES.map(cartaoDaColecao)}
                </div>
              )}
              {NOMES_DAS_COLECOES.length > 0 && armaduras.length > 0 && <h4 className="border-b border-[#c9a24a]/30 pb-1.5 pt-1 font-display text-base font-semibold">{t('colecao.outras')}</h4>}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{armaduras.map(([item, preco]) => cartao(item, preco))}</div>
              {atalhos.map((destino) => (
                <button
                  key={destino}
                  type="button"
                  onClick={() => irPara(destino, peca)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#c9a24a]/60 px-3 py-2 text-xs font-semibold text-[#f5e6c8] transition hover:bg-[#3a2614]"
                  data-ir-para={destino}
                >
                  <span aria-hidden="true">{ICONE_DA_ABA[destino]}</span>
                  {t(`loja.${destino}Da.${peca}` as ChaveTexto)} →
                </button>
              ))}
            </>
          )}
        </>
      )}
    </div>
  )
}
