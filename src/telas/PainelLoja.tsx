import { useEffect, useRef, useState, type PointerEvent } from 'react'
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
type Aba = 'armaduras' | 'armas' | 'habilidades'
/** As abas que são uma lista só, separada por peça. */
type AbaPorPeca = Exclude<Aba, 'armaduras'>

const ABAS: Aba[] = ['armaduras', 'armas', 'habilidades']
const ICONE_DA_ABA: Record<Aba, string> = { armaduras: '🛡️', armas: '⚔️', habilidades: '✨' }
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

/** Um renderizador por cima da Loja, que só desenha dentro dos retângulos dos expositores. */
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
  /** O giro posto com o dedo (null: gira sozinho), o giro que aparece agora e o toque: se ainda arrasta e quando soltou. */
  const giroManualRef = useRef<number | null>(null)
  const giroAtualRef = useRef(performance.now() / 1400)
  const toqueRef = useRef({ arrastando: false, soltoEm: 0 })
  const cenaRef = useRef<{ montar: (itens: string[]) => void } | null>(null)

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
    const equipamentos = new Map<string, THREE.Group>()
    /** As peças vestidas no palco (o item na peça): a cada quadro, a animação de descanso anda. */
    const vitrines = new Map<string, VitrineDaPeca>()
    const relogio = new THREE.Clock()
    /** De 0 a 1: o giro sozinho volta devagar depois do toque. */
    let embalo = 1

    cenaRef.current = {
      montar(lista) {
        for (const antigo of equipamentos.values()) expositor.cena.remove(antigo)
        equipamentos.clear()
        vitrines.clear()
        for (const item of lista) {
          if (item.endsWith(NA_PECA)) {
            // a peça inteira, vestida com o item por cima do que ela já usa
            const { peca, parte, opcao } = partesDoItem(item.slice(0, -NA_PECA.length))
            const vitrine = montarVitrine?.(peca, { ...(escolhasRef.current[peca] ?? {}), [parte]: opcao }, corRef.current)
            if (!vitrine) continue
            vitrine.atualizar(0)
            const suporte = noSuporte(vitrine.grupo, true)
            equipamentos.set(item, suporte)
            vitrines.set(item, vitrine)
            expositor.cena.add(suporte)
            continue
          }
          const { peca, parte, opcao } = partesDoItem(item)
          if (parte === COLECAO) {
            // a coleção: a peça inteira, vestida com o conjunto por cima do que ela já usa
            const vitrine = montarVitrine?.(peca, comAColecao(escolhasRef.current[peca] ?? {}, opcao), corRef.current)
            if (!vitrine) continue
            vitrine.atualizar(0)
            const suporte = noSuporte(vitrine.grupo, true)
            equipamentos.set(item, suporte)
            vitrines.set(item, vitrine)
            expositor.cena.add(suporte)
            continue
          }
          const equipamento = montarExpositor(peca, parte, opcao, corRef.current)
          if (!equipamento) continue
          const suporte = noSuporte(equipamento)
          equipamentos.set(item, suporte)
          expositor.cena.add(suporte)
        }
      },
    }

    const medida = { largura: 0, altura: 0, topo: -1 }
    const desenhaAgora = ritmoDoPainel()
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
      renderer.setScissorTest(false)
      renderer.clear()
      renderer.setScissorTest(true)
      const delta = Math.min(relogio.getDelta(), 0.1)
      if (giroManualRef.current !== null) {
        giroAtualRef.current = giroManualRef.current
        // solto há uns segundos, volta a girar sozinho, de onde o dedo deixou e começando devagar (pedido do usuário, 1/12)
        if (!toqueRef.current.arrastando && performance.now() - toqueRef.current.soltoEm > VOLTA_A_GIRAR_MS) {
          giroManualRef.current = null
          embalo = 0
        }
      } else {
        embalo = Math.min(1, embalo + delta / 0.8)
        giroAtualRef.current += delta * GIRO_POR_SEGUNDO * embalo
      }
      const giro = giroAtualRef.current
      for (const [item, vista] of vistasRef.current) {
        const equipamento = equipamentos.get(item)
        if (!equipamento || !vista.isConnected) continue
        const r = vista.getBoundingClientRect()
        // fora da vista não desenha
        if (r.bottom <= cima || r.top >= baixo || r.width === 0) continue
        equipamento.rotation.y = giro
        vitrines.get(item)?.atualizar(delta)
        desenharNoExpositor(renderer, expositor, equipamento, equipamentos.values(), [r.left - fora.left, baixo - r.bottom, r.width, r.height])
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
  // e de novo quando muda a cor
  useEffect(() => {
    cenaRef.current?.montar(assinatura.split('|'))
  }, [assinatura, montarExpositor, cor])

  return { vistasRef, giroManualRef, giroAtualRef, toqueRef }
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
  const arrasteRef = useRef<{ x: number; giro: number } | null>(null)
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
    aba === 'armaduras'
      ? [...NOMES_DAS_COLECOES.map(vistaDaColecao), ...partesDaAberta.map((p) => itemDaParte(p.parte, p.opcao)), ...armaduras.map(([item]) => item)]
      : TODOS_POR_PECA[aba]
  const { vistasRef, giroManualRef, giroAtualRef, toqueRef } = usePalco(raizRef, montarExpositor, vistaDoAberto?.endsWith(NA_PECA) ? [...listaDoPalco, vistaDoAberto] : listaDoPalco, montarVitrine, personalizacao.porCor[corDaVitrine], corDaVitrine)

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

  /** O dedo saiu: daqui a uns segundos o equipamento volta a girar sozinho. */
  function soltar() {
    arrasteRef.current = null
    toqueRef.current = { arrastando: false, soltoEm: performance.now() }
  }

  /** Girar com o dedo a vista grande (o item aberto ou a coleção aberta). */
  const giroComODedo = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      arrasteRef.current = { x: e.clientX, giro: giroAtualRef.current }
      giroManualRef.current = arrasteRef.current.giro
      toqueRef.current.arrastando = true
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      if (arrasteRef.current) giroManualRef.current = arrasteRef.current.giro + (e.clientX - arrasteRef.current.x) * 0.012
    },
    onPointerUp: soltar,
    onPointerCancel: soltar,
  }

  function abrir(item: string) {
    giroManualRef.current = null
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
          <span ref={vista(item)} className="block aspect-square w-full rounded-md bg-[radial-gradient(ellipse_at_center,#3a2614_0%,#1c120a_80%)]" />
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
            giroManualRef.current = null
            setColecaoAberta(nome)
            setRolarAte(`[data-colecao="${nome}"]`)
          }}
          className="flex w-full scroll-mt-2 items-center gap-3 rounded-lg border border-[#c9a24a]/40 bg-[#2a1c10] p-2 text-left transition hover:border-[#e6c675]"
          data-colecao={nome}
        >
          <span ref={vista(vistaDaColecao(nome))} className="block aspect-square w-24 shrink-0 rounded-md bg-[radial-gradient(ellipse_at_center,#3a2614_0%,#1c120a_80%)]" />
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
          {...giroComODedo}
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

      <div role="tablist" aria-label={t('menu.loja')} className="grid grid-cols-3 gap-1 rounded-xl border border-[#c9a24a]/40 bg-[#2a1c10]/60 p-1">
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
            className={`truncate rounded-lg px-1 py-2 text-[0.8rem] font-semibold transition ${aba === a ? 'bg-[#c9a24a] text-[#1c120a]' : 'text-[#f5e6c8] hover:bg-[#3a2614]'}`}
          >
            <span aria-hidden="true">{ICONE_DA_ABA[a]} </span>
            {t(`loja.aba.${a}` as ChaveTexto)}
          </button>
        ))}
      </div>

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
            {...giroComODedo}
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
    </div>
  )
}
