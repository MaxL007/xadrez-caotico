import type { Traduzir } from '../textos/idiomas'
import { Oticoin } from '../telas/ElementosDoJogador'
import { BONUS_DO_TUTORIAL, type BonusDoTutorial } from '../conta/tutorial'
import { AULAS } from './fluxo/aulas'

/** A aula aberta no tabuleiro: qual, quantos lances já foram e como está (jogando, cumprida ou não). */
export interface EstadoDaAula {
  indice: number
  feitos: number
  situacao: 'jogando' | 'concluida' | 'falhou'
  /** Na última aula cumprida: o que aconteceu com o bônus (null enquanto o servidor responde). */
  bonus?: BonusDoTutorial | null
}

const botao = 'rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675]'
const botaoForte = `${botao} bg-[#c9a24a] text-[#1c120a] hover:bg-[#e6c675]`
const botaoFraco = `${botao} border border-[#c9a24a]/50 text-[#f5e6c8] hover:bg-[#3a2614]`

/** O cartão da aula, embaixo do tabuleiro: o que fazer, os lances que restam e, no fim, o próximo passo. */
export function CartaoDaAula({
  t,
  aula,
  onRecomecar,
  onProxima,
  onJogar,
  onMenu,
}: {
  t: Traduzir
  aula: EstadoDaAula
  onRecomecar: () => void
  onProxima: () => void
  onJogar: () => void
  onMenu: () => void
}) {
  const definicao = AULAS[aula.indice]
  const ultima = aula.indice === AULAS.length - 1
  const terminou = ultima && aula.situacao === 'concluida'
  return (
    <div
      className="pointer-events-auto w-full max-w-md rounded-2xl border border-[#e6c675] bg-[#1c120a]/95 p-4 text-[#f5e6c8] shadow-2xl"
      role="region"
      aria-label={t('aula.rotulo')}
      aria-live="polite"
      data-aula={definicao.id}
      data-situacao-da-aula={aula.situacao}
    >
      <p className="text-[0.7rem] font-semibold uppercase tracking-wide text-[#c9b48a]">
        {t('aula.passo', { n: aula.indice + 1, total: AULAS.length })}
        {aula.situacao === 'jogando' && definicao.limite > 1 && ` · ${t('aula.lances', { n: aula.feitos, limite: definicao.limite })}`}
      </p>
      <h3 className="mt-1 font-display text-base font-semibold text-[#e6c675]">{terminou ? t('aula.concluido') : t(definicao.titulo)}</h3>
      {aula.situacao === 'jogando' && <p className="mt-1.5 text-sm leading-relaxed">{t(definicao.texto)}</p>}
      {aula.situacao === 'falhou' && <p className="mt-1.5 text-sm font-semibold text-[#f2c94c]">{t('aula.falhou')}</p>}
      {aula.situacao === 'concluida' && !terminou && <p className="mt-1.5 text-sm font-semibold text-[#9af0ae]">{t('aula.muitoBem')}</p>}
      {terminou && (
        <>
          <p className="mt-1.5 text-sm leading-relaxed">{t('aula.concluidoTexto')}</p>
          {aula.bonus && (
            <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#e6c675]" data-bonus-da-aula={aula.bonus.tipo}>
              {aula.bonus.tipo === 'pago' && <Oticoin tamanho={28} girando />}
              {aula.bonus.tipo === 'pago'
                ? t('aula.bonus', { n: BONUS_DO_TUTORIAL })
                : aula.bonus.tipo === 'jaRecebido'
                  ? t('aula.bonusJaRecebido')
                  : aula.bonus.tipo === 'semConta'
                    ? t('aula.bonusEntrar', { n: BONUS_DO_TUTORIAL })
                    : t('aula.bonusSemConexao')}
            </p>
          )}
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {terminou ? (
          <>
            <button type="button" className={botaoFraco} onClick={onMenu}>
              {t('menu.menu')}
            </button>
            <button type="button" className={botaoForte} onClick={onJogar} autoFocus data-aula-jogar>
              {t('aula.jogar')}
            </button>
          </>
        ) : aula.situacao === 'concluida' ? (
          <button type="button" className={botaoForte} onClick={onProxima} autoFocus data-aula-proxima>
            {t('aula.proxima')}
          </button>
        ) : (
          // sem pular: as aulas são curtas, e o bônus é de quem passou por todas (sair é pelo Menu, em cima)
          <button type="button" className={aula.situacao === 'falhou' ? botaoForte : botaoFraco} onClick={onRecomecar} data-aula-recomecar>
            {t(aula.situacao === 'falhou' ? 'aula.tentarDeNovo' : 'aula.recomecar')}
          </button>
        )}
      </div>
    </div>
  )
}
