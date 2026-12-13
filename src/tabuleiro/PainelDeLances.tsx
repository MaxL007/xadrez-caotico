import { useEffect, useRef, useState } from 'react'
import type { Traduzir } from '../textos/idiomas'
import type { LanceAnalisado, MarcaDoLance } from '../jogo/analise'
import { IconeDaPeca, type TipoDePeca } from './IconeDaPeca'

// A aba flutuante dos lances: uma lingueta na borda direita do tabuleiro que abre, por cima dela, os lances da partida
// numa coluna pra cada lado (quem joga, a máquina ou o amigo). Serve na tela normal e na tela cheia do celular.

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
  const listaRef = useRef<HTMLDivElement>(null)

  // o lance mais novo sempre à vista; no replay, o de agora
  useEffect(() => {
    const lista = listaRef.current
    if (!aberto || !lista) return
    if (atual === undefined) lista.scrollTop = lista.scrollHeight
    else lista.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [aberto, lances.length, atual])

  const pares: { numero: number; branco: string; preto?: string }[] = []
  for (let i = 0; i < lances.length; i += 2) pares.push({ numero: i / 2 + 1, branco: lances[i], preto: lances[i + 1] })
  const ultimo = atual ?? lances.length - 1
  const escolher = (indice: number) => (onEscolher ? () => onEscolher(indice) : undefined)

  return (
    <div className="pointer-events-none absolute right-0 top-1/2 z-[15] flex -translate-y-1/2 items-center" data-lances>
      {aberto && (
        <div
          role="region"
          aria-label={t('lances.titulo')}
          className="pointer-events-auto mr-1 flex max-h-[min(55vh,24rem)] w-[min(15rem,62vw)] flex-col overflow-hidden rounded-xl border border-[#c9a24a]/60 bg-[#1c120a]/90 text-[#f5e6c8] shadow-2xl backdrop-blur"
          data-lista-lances
        >
          <div className="grid grid-cols-[1.75rem_1fr_1fr] gap-1 border-b border-[#c9a24a]/30 px-3 py-2 text-[0.7rem] font-semibold">
            <span className="text-[#c9b48a]">#</span>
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
        type="button"
        onClick={() => setAberto((agora) => !agora)}
        aria-expanded={aberto}
        aria-label={t('lances.titulo')}
        className="pointer-events-auto rounded-l-lg border border-r-0 border-[#c9a24a]/60 bg-[#1c120a]/85 px-1.5 py-3 text-xs font-semibold text-[#f5e6c8] shadow-lg backdrop-blur [writing-mode:vertical-rl]"
        data-aba-lances
      >
        {t('lances.aba')} · {lances.length}
      </button>
    </div>
  )
}
