import { useEffect, useRef, useState } from 'react'
import type { Traduzir } from '../textos/idiomas'
import type { LanceAnalisado, MarcaDoLance } from '../jogo/analise'

// A aba flutuante dos lances: uma lingueta na borda direita do tabuleiro que abre, por cima dele, os lances da partida
// numa coluna pra cada lado (quem joga, a máquina ou o amigo). Serve na tela normal e na tela cheia do celular.

const FIGURAS: Record<string, string> = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' }

/**
 * O lance como a pessoa lê: a figura da peça (o peão não tem) e a casa aonde ela foi, que não dependem do idioma. Sem os
 * sinais da notação (o x da captura, o + do xeque, o # do mate, o = da promoção) e sem as letras que só desempatam (a
 * coluna do peão que captura, a coluna ou a fila de onde a peça sai), que pareciam a mais no registro (pedido do
 * usuário, 4/12). O roque é o rei indo pra casa dele; a promoção, a casa e a figura da peça nova. A captura fica
 * marcada sublinhando o lance, e o lance completo (como o chess.js escreve) fica na dica.
 */
export function lanceSimples(san: string, dasBrancas: boolean): { texto: string; captura: boolean } {
  const roque = /^O-O(-O)?/.exec(san)
  if (roque) return { texto: `${FIGURAS.K}${roque[1] ? 'c' : 'g'}${dasBrancas ? 1 : 8}`, captura: false }
  const lance = /^([KQRBN])?[a-h]?[1-8]?(x)?([a-h][1-8])(?:=([QRBN]))?/.exec(san)
  if (!lance) return { texto: san.replace(/[+#!?]/g, ''), captura: san.includes('x') }
  const [, peca, captura, casa, promocao] = lance
  return { texto: `${peca ? FIGURAS[peca] : ''}${casa}${promocao ? FIGURAS[promocao] : ''}`, captura: Boolean(captura) }
}

/** A cor da marca da análise do replay: o erro grave em vermelho, o erro em laranja, a imprecisão em amarelo. */
export const COR_DA_MARCA: Record<MarcaDoLance, string> = { '??': 'text-[#ff8a7a]', '?': 'text-[#f2a65a]', '?!': 'text-[#f2c94c]' }

function Lance({ san, dasBrancas, ultimo, marca, onEscolher }: { san: string; dasBrancas: boolean; ultimo: boolean; marca?: MarcaDoLance | null; onEscolher?: () => void }) {
  const { texto, captura } = lanceSimples(san, dasBrancas)
  const conteudo = (
    <>
      <span className={captura ? 'underline decoration-[#e0664a] decoration-2 underline-offset-[3px]' : ''}>{texto}</span>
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
                  <Lance san={branco} dasBrancas ultimo={(numero - 1) * 2 === ultimo} marca={marcas?.[(numero - 1) * 2]?.marca} onEscolher={escolher((numero - 1) * 2)} />
                  {preto ? <Lance san={preto} dasBrancas={false} ultimo={(numero - 1) * 2 + 1 === ultimo} marca={marcas?.[(numero - 1) * 2 + 1]?.marca} onEscolher={escolher((numero - 1) * 2 + 1)} /> : <span />}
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
