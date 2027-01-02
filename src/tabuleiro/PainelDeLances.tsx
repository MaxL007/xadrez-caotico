import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Traduzir } from '../textos/idiomas'
import type { LanceAnalisado, MarcaDoLance } from '../jogo/analise'
import { IconeDaPeca, type TipoDePeca } from './IconeDaPeca'

// A aba flutuante dos lances: uma lingueta que abre, por cima do tabuleiro, os lances da partida numa coluna pra cada lado
// (quem joga, a máquina ou o amigo). Serve na tela normal e na tela cheia do celular. Começa na borda direita, e quem joga
// a arrasta (ou o alto da lista) pra onde achar melhor; o lugar fica guardado no aparelho.

const PECA_DA_LETRA: Record<string, TipoDePeca> = { K: 'k', Q: 'q', R: 'r', B: 'b', N: 'n' }

export interface LanceEmPartes {
  /** A peça que andou (no roque, o rei). */
  peca: TipoDePeca
  /** A casa aonde ela foi. */
  casa: string
  /** Na promoção, a peça nova. */
  promocao?: TipoDePeca
  captura: boolean
}

/**
 * O lance como a pessoa lê: a peça que andou, o peão também (pedido do usuário, 13/12), e a casa aonde ela foi, que não
 * dependem do idioma. Sem os sinais da notação (o x da captura, o + do xeque, o # do mate, o = da promoção) e sem as
 * letras que só desempatam (a coluna do peão que captura, a coluna ou a fila de onde a peça sai), que pareciam a mais no
 * registro (pedido do usuário, 4/12). O roque é o rei indo pra casa dele; a promoção, a casa e a peça nova. Sem conseguir
 * ler o lance, `null`.
 */
export function lanceEmPartes(san: string, dasBrancas: boolean): LanceEmPartes | null {
  const roque = /^O-O(-O)?/.exec(san)
  if (roque) return { peca: 'k', casa: `${roque[1] ? 'c' : 'g'}${dasBrancas ? 1 : 8}`, captura: false }
  const lance = /^([KQRBN])?[a-h]?[1-8]?(x)?([a-h][1-8])(?:=([QRBN]))?/.exec(san)
  if (!lance) return null
  const [, peca, captura, casa, promocao] = lance
  return { peca: peca ? PECA_DA_LETRA[peca] : 'p', casa, promocao: promocao ? PECA_DA_LETRA[promocao] : undefined, captura: Boolean(captura) }
}

const SUBLINHADO_DA_CAPTURA = 'underline decoration-[#e0664a] decoration-2 underline-offset-[3px]'

/**
 * O lance na tela: o desenho da peça que andou, na cor de quem jogou, e a casa (sublinhada na captura); na promoção, a
 * peça nova depois. O leitor de tela lê o nome da peça e a casa ("Peão e4").
 */
export function LanceNaTela({ t, san, dasBrancas }: { t: Traduzir; san: string; dasBrancas: boolean }) {
  const partes = lanceEmPartes(san, dasBrancas)
  if (!partes) return <span className={san.includes('x') ? SUBLINHADO_DA_CAPTURA : ''}>{san.replace(/[+#!?]/g, '')}</span>
  const cor = dasBrancas ? 'w' : 'b'
  return (
    <span className="inline-flex items-center gap-0.5 whitespace-nowrap align-middle" data-lance-na-tela>
      <IconeDaPeca tipo={partes.peca} cor={cor} nome={t(`personalizacao.peca.${partes.peca}`)} />
      <span className={partes.captura ? SUBLINHADO_DA_CAPTURA : ''}>{partes.casa}</span>
      {partes.promocao && <IconeDaPeca tipo={partes.promocao} cor={cor} nome={t(`personalizacao.peca.${partes.promocao}`)} />}
    </span>
  )
}

/** A cor da marca da análise do replay: o erro grave em vermelho, o erro em laranja, a imprecisão em amarelo. */
export const COR_DA_MARCA: Record<MarcaDoLance, string> = { '??': 'text-[#ff8a7a]', '?': 'text-[#f2a65a]', '?!': 'text-[#f2c94c]' }

function Lance({ t, san, dasBrancas, ultimo, marca, onEscolher }: { t: Traduzir; san: string; dasBrancas: boolean; ultimo: boolean; marca?: MarcaDoLance | null; onEscolher?: () => void }) {
  const conteudo = (
    <>
      <LanceNaTela t={t} san={san} dasBrancas={dasBrancas} />
      {marca && (
        <sup className={`ml-0.5 font-bold ${ultimo ? '' : COR_DA_MARCA[marca]}`} data-marca={marca}>
          {marca}
        </sup>
      )}
    </>
  )
  const classe = `rounded px-1 text-left ${ultimo ? 'bg-[#c9a24a] font-semibold text-[#1c120a]' : ''}`
  // no replay, tocar no lance leva o tabuleiro até ele
  if (onEscolher)
    return (
      <button type="button" title={san} onClick={onEscolher} className={`${classe} hover:bg-[#3a2614] hover:text-[#f5e6c8]`} data-ir-ao-lance aria-current={ultimo || undefined}>
        {conteudo}
      </button>
    )
  return (
    <span title={san} className={classe}>
      {conteudo}
    </span>
  )
}

/** O lugar do registro na tela (pedido do usuário, 2/1/2027: mover o registro de lances pra onde achar melhor): o meio
 * da lingueta, em frações da caixa do tabuleiro, guardado no aparelho. Sem lugar guardado, a borda direita, no meio. */
const CHAVE_DO_LUGAR = 'xadrezCaotico:lugarDoRegistro'
const LUGAR_DE_SEMPRE: Lugar = { x: 1, y: 0.5 }
/** A lingueta solta a menos disso (px) de uma borda gruda nela. */
const GRUDA = 24
/** O quanto o dedo anda antes de o toque virar arrasto (px). */
const ARRASTO = 6
/** A folga da lista até a beira da caixa (px). */
const BEIRA = 8

interface Lugar {
  x: number
  y: number
}

const entre = (v: number, de: number, ate: number) => Math.min(Math.max(v, de), Math.max(de, ate))

function lugarGuardado(): Lugar {
  try {
    const l = JSON.parse(localStorage.getItem(CHAVE_DO_LUGAR) ?? 'null') as Partial<Lugar> | null
    if (l && Number.isFinite(l.x) && Number.isFinite(l.y)) return { x: entre(Number(l.x), 0, 1), y: entre(Number(l.y), 0, 1) }
  } catch {
    // sem o armazenamento do aparelho, o lugar de sempre
  }
  return LUGAR_DE_SEMPRE
}

function guardarLugar(lugar: Lugar) {
  try {
    localStorage.setItem(CHAVE_DO_LUGAR, JSON.stringify(lugar))
  } catch {
    // sem o armazenamento do aparelho, vale só até fechar
  }
}

interface Medidas {
  caixa: { w: number; h: number }
  aba: { w: number; h: number }
  lista: { w: number; h: number }
}

/** Onde a lingueta e a lista ficam, em px na caixa: a lingueta dentro dela e, perto de uma borda, grudada; a lista do lado
 * com mais espaço, no meio da altura da lingueta, sem sair da caixa. */
function posicoes(lugar: Lugar, { caixa, aba, lista }: Medidas) {
  const cx = entre(lugar.x * caixa.w, aba.w / 2, caixa.w - aba.w / 2)
  const cy = entre(lugar.y * caixa.h, aba.h / 2, caixa.h - aba.h / 2)
  const encostada = cx >= caixa.w - aba.w / 2 - 0.5 ? 'direita' : cx <= aba.w / 2 + 0.5 ? 'esquerda' : null
  const praEsquerda = cx > caixa.w / 2
  const esquerdaDaLista = praEsquerda ? cx - aba.w / 2 - 4 - lista.w : cx + aba.w / 2 + 4
  return {
    aba: { left: cx - aba.w / 2, top: cy - aba.h / 2 },
    encostada,
    lista: { left: entre(esquerdaDaLista, BEIRA, caixa.w - lista.w - BEIRA), top: entre(cy - lista.h / 2, BEIRA, caixa.h - lista.h - BEIRA) },
  }
}

export function PainelDeLances({
  t,
  lances,
  brancas,
  pretas,
  atual,
  onEscolher,
  marcas,
}: {
  t: Traduzir
  lances: string[]
  brancas: string
  pretas: string
  /** No replay: o lance de agora (o índice; -1 no começo). Sem ele, o último. */
  atual?: number
  /** No replay: tocar no lance `indice` leva o tabuleiro até depois dele. */
  onEscolher?: (indice: number) => void
  /** No replay analisado: a marca de cada lance. */
  marcas?: LanceAnalisado[] | null
}) {
  const [aberto, setAberto] = useState(false)
  const [lugar, setLugar] = useState<Lugar>(lugarGuardado)
  const [medidas, setMedidas] = useState<Medidas | null>(null)
  const raizRef = useRef<HTMLDivElement>(null)
  const abaRef = useRef<HTMLButtonElement>(null)
  const caixaDaListaRef = useRef<HTMLDivElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)
  const arrasto = useRef<{ id: number; x: number; y: number; cx: number; cy: number; movendo: boolean } | null>(null)
  const acabouDeArrastar = useRef(false)

  // as medidas da caixa, da lingueta e da lista (muda com a tela, o número de lances e a lista aberta)
  const medir = useCallback(() => {
    const raiz = raizRef.current
    const aba = abaRef.current
    if (!raiz || !aba) return
    const lista = caixaDaListaRef.current
    const novas: Medidas = {
      caixa: { w: raiz.clientWidth, h: raiz.clientHeight },
      aba: { w: aba.offsetWidth, h: aba.offsetHeight },
      lista: { w: lista?.offsetWidth ?? 0, h: lista?.offsetHeight ?? 0 },
    }
    setMedidas((antes) => (antes && JSON.stringify(antes) === JSON.stringify(novas) ? antes : novas))
  }, [])
  useLayoutEffect(medir, [medir, aberto, lances.length])
  useEffect(() => {
    const raiz = raizRef.current
    if (!raiz) return
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', medir)
      return () => window.removeEventListener('resize', medir)
    }
    const observador = new ResizeObserver(medir)
    observador.observe(raiz)
    return () => observador.disconnect()
  }, [medir])

  // o lance mais novo sempre à vista; no replay, o de agora
  useEffect(() => {
    const lista = listaRef.current
    if (!aberto || !lista) return
    if (atual === undefined) lista.scrollTop = lista.scrollHeight
    else lista.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [aberto, lances.length, atual])

  const pos = medidas ? posicoes(lugar, medidas) : null

  // arrastar a lingueta ou o alto da lista: um toque parado abre e fecha; andando, move (e gruda na borda perto)
  const apertar = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !pos || !medidas) return
    acabouDeArrastar.current = false
    arrasto.current = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: pos.aba.left + medidas.aba.w / 2, cy: pos.aba.top + medidas.aba.h / 2, movendo: false }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const mover = (e: React.PointerEvent<HTMLElement>) => {
    const a = arrasto.current
    if (!a || a.id !== e.pointerId || !medidas) return
    const dx = e.clientX - a.x
    const dy = e.clientY - a.y
    if (!a.movendo && Math.hypot(dx, dy) < ARRASTO) return
    a.movendo = true
    setLugar({ x: (a.cx + dx) / medidas.caixa.w, y: (a.cy + dy) / medidas.caixa.h })
  }
  const soltar = (e: React.PointerEvent<HTMLElement>) => {
    const a = arrasto.current
    if (!a || a.id !== e.pointerId) return
    arrasto.current = null
    if (!a.movendo || !medidas) return
    // o clique que vem logo depois do arrasto da lingueta não abre nem fecha a lista
    if (e.currentTarget === abaRef.current) {
      acabouDeArrastar.current = true
      window.setTimeout(() => (acabouDeArrastar.current = false), 0)
    }
    setLugar((agora) => {
      const { caixa, aba } = medidas
      const cx = entre(agora.x * caixa.w, aba.w / 2, caixa.w - aba.w / 2)
      const x = cx <= aba.w / 2 + GRUDA ? 0 : cx >= caixa.w - aba.w / 2 - GRUDA ? 1 : cx / caixa.w
      const novo = { x, y: entre(agora.y, 0, 1) }
      guardarLugar(novo)
      return novo
    })
  }
  // pelo teclado: as setas movem (com Shift, mais), e o Home volta pro lugar de sempre
  const teclas = (e: React.KeyboardEvent<HTMLElement>) => {
    const passo = e.shiftKey ? 0.12 : 0.04
    const anda: Record<string, [number, number]> = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] }
    let novo: Lugar | null = null
    if (e.key === 'Home') novo = LUGAR_DE_SEMPRE
    else if (anda[e.key]) novo = { x: entre(lugar.x + anda[e.key][0], 0, 1), y: entre(lugar.y + anda[e.key][1], 0, 1) }
    if (!novo) return
    e.preventDefault()
    setLugar(novo)
    guardarLugar(novo)
  }
  const arrastavel = { onPointerDown: apertar, onPointerMove: mover, onPointerUp: soltar, onPointerCancel: soltar }

  const pares: { numero: number; branco: string; preto?: string }[] = []
  for (let i = 0; i < lances.length; i += 2) pares.push({ numero: i / 2 + 1, branco: lances[i], preto: lances[i + 1] })
  const ultimo = atual ?? lances.length - 1
  const escolher = (indice: number) => (onEscolher ? () => onEscolher(indice) : undefined)
  const bordaDaAba = pos?.encostada === 'direita' ? 'rounded-l-lg border-r-0' : pos?.encostada === 'esquerda' ? 'rounded-r-lg border-l-0' : 'rounded-lg'

  return (
    <div ref={raizRef} className="pointer-events-none absolute inset-0 z-[15]" data-lances data-lugar-dos-lances={pos?.encostada ?? 'solta'}>
      {aberto && (
        <div
          ref={caixaDaListaRef}
          role="region"
          aria-label={t('lances.titulo')}
          className="pointer-events-auto absolute flex max-h-[min(55vh,24rem)] w-[min(15rem,62vw)] flex-col overflow-hidden rounded-xl border border-[#c9a24a]/60 bg-[#1c120a]/90 text-[#f5e6c8] shadow-2xl backdrop-blur"
          style={pos ? { left: pos.lista.left, top: pos.lista.top } : { right: '2rem', top: '50%', transform: 'translateY(-50%)' }}
          data-lista-lances
        >
          {/* o alto da lista também arrasta o registro */}
          <div className="grid cursor-grab touch-none select-none grid-cols-[1.75rem_1fr_1fr] gap-1 border-b border-[#c9a24a]/30 px-3 py-2 text-[0.7rem] font-semibold" {...arrastavel}>
            <button type="button" aria-label={t('lances.mover')} title={t('lances.arraste')} onKeyDown={teclas} className="-ml-1 flex h-5 w-5 items-center justify-center rounded text-[#c9b48a] hover:text-[#f5e6c8]" data-mover-lances>
              <svg viewBox="0 0 10 16" aria-hidden className="h-3.5 w-2.5 fill-current">
                {[3, 8, 13].flatMap((y) => [2.5, 7.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.4} />))}
              </svg>
            </button>
            <span className="flex min-w-0 items-center gap-1">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#b9b2a6] bg-[#f7f4ee]" />
              <span className="truncate">{brancas}</span>
            </span>
            <span className="flex min-w-0 items-center gap-1">
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#8f7a58] bg-[#14110e]" />
              <span className="truncate">{pretas}</span>
            </span>
          </div>
          <div ref={listaRef} className="overflow-y-auto px-3 py-1.5 text-sm">
            {pares.length === 0 ? (
              <p className="py-2 text-xs text-[#c9b48a]">{t('registro.semLances')}</p>
            ) : (
              pares.map(({ numero, branco, preto }) => (
                <div key={numero} className="grid grid-cols-[1.75rem_1fr_1fr] gap-1 py-0.5 tabular-nums">
                  <span className="text-xs leading-5 text-[#c9b48a]">{numero}.</span>
                  <Lance t={t} san={branco} dasBrancas ultimo={(numero - 1) * 2 === ultimo} marca={marcas?.[(numero - 1) * 2]?.marca} onEscolher={escolher((numero - 1) * 2)} />
                  {preto ? <Lance t={t} san={preto} dasBrancas={false} ultimo={(numero - 1) * 2 + 1 === ultimo} marca={marcas?.[(numero - 1) * 2 + 1]?.marca} onEscolher={escolher((numero - 1) * 2 + 1)} /> : <span />}
                </div>
              ))
            )}
          </div>
        </div>
      )}
      <button
        ref={abaRef}
        type="button"
        onClick={() => {
          if (acabouDeArrastar.current) return
          setAberto((agora) => !agora)
        }}
        onKeyDown={teclas}
        {...arrastavel}
        aria-expanded={aberto}
        aria-label={t('lances.titulo')}
        title={t('lances.arraste')}
        className={`pointer-events-auto absolute cursor-grab touch-none select-none border border-[#c9a24a]/60 bg-[#1c120a]/85 px-1.5 py-3 text-xs font-semibold text-[#f5e6c8] shadow-lg backdrop-blur [writing-mode:vertical-rl] ${bordaDaAba}`}
        style={pos ? { left: pos.aba.left, top: pos.aba.top } : { right: 0, top: '50%', transform: 'translateY(-50%)' }}
        data-aba-lances
      >
        {t('lances.aba')} · {lances.length}
      </button>
    </div>
  )
}
