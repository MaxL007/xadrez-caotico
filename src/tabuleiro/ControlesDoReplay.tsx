import type { ChaveTexto, Traduzir } from '../textos/idiomas'
import type { LanceAnalisado, MarcaDoLance } from '../jogo/analise'
import type { EstadoDoReplay } from './fluxo/replay'
import { COR_DA_MARCA, LanceNaTela } from './PainelDeLances'

/** A análise do replay com o Stockfish: andando (quantas posições já foram), pronta ou sem o motor. */
export interface EstadoDaAnalise {
  feitas: number
  total: number
  lances: LanceAnalisado[] | null
  falhou: boolean
}

const ROTULO_DA_MARCA: Record<MarcaDoLance, ChaveTexto> = { '??': 'replay.marcaGrave', '?': 'replay.marcaErro', '?!': 'replay.marcaImprecisao' }
const ROTULO_DO_DESFECHO: Record<EstadoDoReplay['partida']['desfecho'], ChaveTexto> = { venceu: 'online.listaVenceu', perdeu: 'online.listaPerdeu', empate: 'online.listaEmpate' }

const botao = 'rounded-lg px-2.5 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675] disabled:opacity-40'
const botaoFraco = `${botao} border border-[#c9a24a]/50 text-[#f5e6c8] hover:bg-[#3a2614]`
const botaoForte = `${botao} bg-[#c9a24a] text-[#1c120a] hover:bg-[#e6c675]`
const alternar = (ligado: boolean) =>
  `rounded-full border px-2.5 py-1 text-xs font-semibold transition ${ligado ? 'border-[#e6c675] bg-[#c9a24a] text-[#1c120a]' : 'border-[#c9a24a]/50 text-[#f5e6c8] hover:bg-[#3a2614]'}`

/** Marca o lugar do lance no texto traduzido (um caractere que nenhum texto tem). */
const LUGAR_DO_LANCE = '\u2063'

/** "O melhor era <lance>.", com o lance desenhado como na aba de lances: o texto é cortado onde o lance entra. */
function MelhorLance({ t, san, dasBrancas }: { t: Traduzir; san: string; dasBrancas: boolean }) {
  const [antes, depois = ''] = t('replay.melhorEra', { lance: LUGAR_DO_LANCE }).split(LUGAR_DO_LANCE)
  return (
    <span data-melhor-lance={san}>
      {antes}
      <LanceNaTela t={t} san={san} dasBrancas={dasBrancas} />
      {depois}
    </span>
  )
}

export interface ComandosDoReplay {
  tocar: () => void
  pausar: () => void
  proximo: () => void
  anterior: () => void
  irPara: (n: number) => void
  pularLuta: () => void
  mudarRapido: (rapido: boolean) => void
  mudarSoCapturas: (soCapturas: boolean) => void
}

/**
 * Os controles do replay, embaixo do tabuleiro (pedido do usuário, 12/12): em que lance está, a barra pra ir direto a um
 * lance, voltar e avançar, reproduzir e pausar, pular a luta, o modo rápido (sem as lutas) e o de só as capturas. Por
 * último, a análise com o Stockfish: os erros de quem joga, e o que o lance de agora tinha de melhor.
 */
export function ControlesDoReplay({
  t,
  replay,
  comandos,
  analise,
  onAnalisar,
}: {
  t: Traduzir
  replay: EstadoDoReplay
  comandos: ComandosDoReplay
  analise: EstadoDaAnalise | null
  onAnalisar: () => void
}) {
  const total = replay.lances.length
  const noFim = replay.lance >= total && !replay.animando
  // o lance de agora (o último no tabuleiro) e o que a análise achou dele
  const agora = replay.lance - 1
  const doLance = agora >= 0 ? analise?.lances?.[agora] : undefined
  const meus = analise?.lances?.filter((_, i) => (i % 2 === 0 ? 'w' : 'b') === replay.partida.corJogador) ?? []
  const contar = (marca: MarcaDoLance) => meus.filter((lance) => lance.marca === marca).length
  return (
    <div
      className="pointer-events-auto w-full max-w-md space-y-2 rounded-2xl border border-[#c9a24a]/70 bg-[#1c120a]/92 p-3 text-[#f5e6c8] shadow-2xl"
      role="region"
      aria-label={t('replay.titulo')}
      data-replay={replay.partida.id}
      data-replay-lance={replay.lance}
      data-replay-total={total}
      data-replay-tocando={replay.tocando || undefined}
      data-replay-animando={replay.animando ?? undefined}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <p className="font-semibold text-[#e6c675]" aria-live="polite">
          {t('replay.lance', { n: replay.lance, total })}
        </p>
        {noFim && (
          <p className="font-semibold text-[#c9b48a]" data-replay-fim>
            {t('replay.fimDaPartida', { desfecho: t(ROTULO_DO_DESFECHO[replay.partida.desfecho]) })}
          </p>
        )}
      </div>
      <input
        type="range"
        min={0}
        max={total}
        step={1}
        value={replay.lance}
        onChange={(evento) => comandos.irPara(Number(evento.target.value))}
        aria-label={t('replay.irPara')}
        className="w-full accent-[#c9a24a]"
        data-replay-barra
      />
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button type="button" className={botaoFraco} onClick={() => comandos.irPara(0)} disabled={replay.lance === 0} aria-label={t('replay.inicio')} title={t('replay.inicio')} data-replay-inicio>
          ⏮
        </button>
        <button type="button" className={botaoFraco} onClick={comandos.anterior} disabled={replay.lance === 0} aria-label={t('replay.anterior')} title={t('replay.anterior')} data-replay-anterior>
          ◀
        </button>
        {replay.tocando ? (
          <button type="button" className={`${botaoForte} min-w-[6.5rem]`} onClick={comandos.pausar} data-replay-pausar>
            ⏸ {t('replay.pausar')}
          </button>
        ) : (
          <button type="button" className={`${botaoForte} min-w-[6.5rem]`} onClick={comandos.tocar} data-replay-tocar>
            ▶ {t('replay.tocar')}
          </button>
        )}
        <button type="button" className={botaoFraco} onClick={comandos.proximo} disabled={replay.lance >= total && !replay.animando} aria-label={t('replay.proximo')} title={t('replay.proximo')} data-replay-proximo>
          ▶▶
        </button>
        <button type="button" className={botaoFraco} onClick={() => comandos.irPara(total)} disabled={noFim} aria-label={t('replay.fim')} title={t('replay.fim')} data-replay-ir-ao-fim>
          ⏭
        </button>
        {replay.animando === 'luta' && (
          <button type="button" className={botaoFraco} onClick={comandos.pularLuta} data-replay-pular-luta>
            {t('replay.pularLuta')}
          </button>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button type="button" className={alternar(replay.rapido)} aria-pressed={replay.rapido} onClick={() => comandos.mudarRapido(!replay.rapido)} data-replay-rapido>
          {t('replay.rapido')}
        </button>
        <button type="button" className={alternar(replay.soCapturas)} aria-pressed={replay.soCapturas} onClick={() => comandos.mudarSoCapturas(!replay.soCapturas)} data-replay-so-capturas>
          {t('replay.soCapturas')}
        </button>
      </div>
      <div className="border-t border-[#c9a24a]/30 pt-2 text-center text-xs" data-analise={!analise ? undefined : analise.falhou ? 'falhou' : analise.lances ? 'pronta' : 'analisando'}>
        {!analise && (
          <button type="button" className={`${botaoFraco} text-xs`} onClick={onAnalisar} disabled={total === 0} data-analisar>
            {t('replay.analisar')}
          </button>
        )}
        {analise && !analise.lances && !analise.falhou && <p className="text-[#c9b48a]">{t('replay.analisando', { feitas: analise.feitas, total: analise.total })}</p>}
        {analise?.falhou && (
          <p className="text-[#ffb4a8]" role="alert">
            {t('replay.analiseFalhou')}
          </p>
        )}
        {analise?.lances && (
          <div className="space-y-1">
            <p className="text-[#e8dcc4]" data-resumo-da-analise>
              {contar('??') + contar('?') + contar('?!') === 0 ? t('replay.semErros') : t('replay.resumo', { graves: contar('??'), erros: contar('?'), imprecisoes: contar('?!') })}
            </p>
            {doLance?.marca && (
              <p className="font-semibold" data-marca-do-lance={doLance.marca}>
                <span className={COR_DA_MARCA[doLance.marca]}>
                  {doLance.marca} {t(ROTULO_DA_MARCA[doLance.marca])}.
                </span>
                {doLance.melhor && (
                  <span className="text-[#f5e6c8]">
                    {' '}
                    <MelhorLance t={t} san={doLance.melhor} dasBrancas={agora % 2 === 0} />
                  </span>
                )}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
