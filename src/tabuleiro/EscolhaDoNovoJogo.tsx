import { useId, useState, type ReactNode } from 'react'
import { PREMIO_DA_VITORIA } from '../conta/conquistas'
import type { ConfigXadrez } from '../jogo/configXadrez'
import { DIFICULDADES } from '../jogo/engine'
import { RITMOS } from '../jogo/relogio'
import { Oticoin } from '../telas/ElementosDoJogador'
import type { Traduzir } from '../textos/idiomas'

/** A força de cada dificuldade, em tracinhos (de 1 a 4). */
const FORCA: Record<(typeof DIFICULDADES)[number], number> = { facil: 1, intermediario: 2, dificil: 3, mestre: 4 }

/** O dourado e o escuro do jogo (os mesmos da pergunta do nível, na tela inicial). */
const OPCAO = 'border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675]'
const MARCADA = 'border-[#e6c675] bg-[#e6c675]/[0.13] shadow-[0_0_0_1px_#e6c675,0_6px_18px_rgba(230,198,117,0.18)]'
const SOLTA = 'border-[#c9a24a]/25 bg-[#24170d]/70 hover:border-[#c9a24a]/70 hover:bg-[#3a2614]'

/**
 * O "Novo jogo": a cor e, contra a máquina, a dificuldade (com o que a vitória paga) e o modo (normal ou blitz, com o
 * ritmo). Na revanche contra outra pessoa, só a cor. Redesenhada a pedido do usuário (12/12) nas cores do jogo: o fundo
 * escuro com o dourado, como a pergunta do nível. Tocar na cor só a escolhe (pedido do usuário, 13/12): a partida começa
 * no "Iniciar partida" (`data-iniciar-partida`), com o resumo do que foi escolhido em cima.
 */
export function EscolhaDoNovoJogo({
  t,
  config,
  mudarConfig,
  adversario,
  revancheFalhou,
  emPartida,
  onIniciar,
  onVoltar,
}: {
  t: Traduzir
  config: ConfigXadrez
  mudarConfig: (mudanca: Partial<ConfigXadrez>) => void
  /** O nome do adversário na revanche; null contra a máquina. */
  adversario: string | null
  revancheFalhou: boolean
  /** Tem partida aberta atrás: o Voltar volta pra ela, não pro menu. */
  emPartida: boolean
  /** Começa a partida (ou chama o amigo, na revanche) com a cor escolhida. */
  onIniciar: (cor: 'w' | 'b') => Promise<void> | void
  onVoltar: () => void
}) {
  const id = useId()
  const contraAMaquina = adversario === null
  const [minutos, segundos] = config.ritmo.split('+')
  const cor = config.cor
  // na revanche o pedido vai ao servidor: um toque só
  const [iniciando, setIniciando] = useState(false)
  const iniciar = () => {
    if (iniciando) return
    setIniciando(true)
    void Promise.resolve(onIniciar(cor)).finally(() => setIniciando(false))
  }
  const resumo = [
    t(cor === 'w' ? 'cor.brancas' : 'cor.pretas'),
    ...(contraAMaquina ? [t(`dificuldade.${config.dificuldade}`), config.modo === 'blitz' ? `${t('modo.blitz')} ${config.ritmo}` : t('modo.normal')] : []),
  ]
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-[rgba(10,6,3,0.72)] p-3 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-titulo`}
      data-escolha-do-novo-jogo
    >
      <div className="flex max-h-full w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-[#e6c675]/45 bg-gradient-to-b from-[#2b1c10] via-[#1c120a] to-[#130b05] text-[#f5e6c8] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        <div aria-hidden className="h-[3px] shrink-0 bg-gradient-to-r from-transparent via-[#e6c675] to-transparent" />
        <div className="overflow-y-auto px-5 pb-5 pt-4">
          <div className="mb-4 flex flex-col items-center text-center">
            <span aria-hidden className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-[#e6c675]/60 bg-[radial-gradient(circle_at_35%_30%,#4a3218,#1c120a)] text-2xl leading-none text-[#e6c675] shadow-[0_0_18px_rgba(230,198,117,0.25)]">
              ♞
            </span>
            <h3 id={`${id}-titulo`} className="font-display text-lg font-semibold leading-tight text-[#e6c675]">
              {contraAMaquina ? t('cor.titulo') : t('online.revancheTitulo', { nome: adversario ?? '' })}
            </h3>
            <p className="mt-1 text-xs text-[#c9b48a]">{contraAMaquina ? t('cor.texto') : t('online.revancheTexto', { nome: adversario ?? '' })}</p>
          </div>
          {revancheFalhou && (
            <p role="alert" className="mb-3 rounded-lg border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-center text-xs font-medium text-rose-200">
              {t('online.revancheErro', { nome: adversario ?? '' })}
            </p>
          )}

          {contraAMaquina && (
            <Secao titulo={t('dificuldade.titulo')} data-dificuldade>
              <div role="radiogroup" aria-label={t('dificuldade.titulo')} className="grid grid-cols-2 gap-2">
                {DIFICULDADES.map((nivel) => {
                  const marcada = config.dificuldade === nivel
                  return (
                    <button
                      key={nivel}
                      type="button"
                      role="radio"
                      aria-checked={marcada}
                      aria-label={t(`dificuldade.${nivel}`)}
                      onClick={() => mudarConfig({ dificuldade: nivel })}
                      className={`${OPCAO} flex flex-col gap-1.5 rounded-xl px-3 py-2 text-left ${marcada ? MARCADA : SOLTA}`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className={`font-display text-sm font-semibold ${marcada ? 'text-[#f7e7b8]' : 'text-[#f5e6c8]'}`}>{t(`dificuldade.${nivel}`)}</span>
                        <Forca nivel={FORCA[nivel]} acesa={marcada} />
                      </span>
                      <span className="flex items-center gap-1 text-[0.7rem] font-semibold text-[#e6c675]" data-premio={nivel} title={t('dificuldade.premio', { n: PREMIO_DA_VITORIA[nivel] })}>
                        <Oticoin tamanho={13} />+{PREMIO_DA_VITORIA[nivel]}
                      </span>
                    </button>
                  )
                })}
              </div>
              <Dica>
                {t(`dificuldade.${config.dificuldade}Dica`)}
                <span className="mt-1 flex items-center gap-1 font-semibold text-[#e6c675]">
                  <Oticoin tamanho={13} />
                  {t('dificuldade.premio', { n: PREMIO_DA_VITORIA[config.dificuldade] })}
                </span>
              </Dica>
            </Secao>
          )}

          {contraAMaquina && (
            // o modo: normal, sem relógio, ou blitz, com o relógio de xadrez no ritmo escolhido
            <Secao titulo={t('modo.titulo')} data-modo>
              <div role="radiogroup" aria-label={t('modo.titulo')} className="grid grid-cols-2 gap-1 rounded-xl border border-[#c9a24a]/30 bg-black/30 p-1">
                {(['normal', 'blitz'] as const).map((modo) => {
                  const marcado = config.modo === modo
                  return (
                    <button
                      key={modo}
                      type="button"
                      role="radio"
                      aria-checked={marcado}
                      onClick={() => mudarConfig({ modo })}
                      className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675] ${marcado ? 'bg-gradient-to-b from-[#f0d58a] to-[#c9a24a] text-[#1c120a] shadow-[0_2px_10px_rgba(230,198,117,0.3)]' : 'text-[#c9b48a] hover:bg-[#3a2614] hover:text-[#f5e6c8]'}`}
                      data-modo-opcao={modo}
                    >
                      {modo === 'normal' ? <IconeSemRelogio /> : <IconeRaio />}
                      {t(`modo.${modo}`)}
                    </button>
                  )
                })}
              </div>
              {config.modo === 'blitz' && (
                <div role="radiogroup" aria-label={t('modo.ritmo')} className="mt-2 grid grid-cols-3 gap-2" data-ritmos>
                  {RITMOS.map((ritmo) => {
                    const marcado = config.ritmo === ritmo
                    return (
                      <button
                        key={ritmo}
                        type="button"
                        role="radio"
                        aria-checked={marcado}
                        onClick={() => mudarConfig({ ritmo })}
                        className={`${OPCAO} rounded-lg px-1 py-1.5 font-mono text-sm font-bold ${marcado ? 'border-[#e6c675] bg-[#e6c675] text-[#1c120a]' : 'border-[#c9a24a]/30 bg-[#24170d]/70 text-[#f5e6c8] hover:border-[#c9a24a]/70 hover:bg-[#3a2614]'}`}
                        data-ritmo={ritmo}
                      >
                        {ritmo}
                      </button>
                    )
                  })}
                </div>
              )}
              <Dica>{config.modo === 'blitz' ? t('modo.blitzDica', { minutos, segundos }) : t('modo.normalDica')}</Dica>
            </Secao>
          )}

          <Secao titulo={t('cor.suaCor')} data-cor-do-novo-jogo>
            <div role="radiogroup" aria-label={t('cor.suaCor')} className="grid grid-cols-2 gap-3">
              {(['w', 'b'] as const).map((opcao) => {
                const marcada = cor === opcao
                return (
                  <button
                    key={opcao}
                    type="button"
                    role="radio"
                    aria-checked={marcada}
                    onClick={() => mudarConfig({ cor: opcao })}
                    aria-label={t(opcao === 'w' ? 'cor.brancas' : 'cor.pretas')}
                    aria-describedby={`${id}-${opcao}`}
                    className={`${OPCAO} group relative flex flex-col items-center gap-1 rounded-xl px-3 pb-3 pt-2.5 active:scale-[0.98] ${marcada ? MARCADA : SOLTA}`}
                  >
                    {marcada && (
                      <span aria-hidden className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full bg-[#e6c675] text-[0.6rem] font-bold text-[#1c120a]">
                        ✓
                      </span>
                    )}
                    <span
                      className={`flex h-14 w-14 items-center justify-center rounded-full transition ${marcada ? 'scale-105 bg-[radial-gradient(circle_at_50%_40%,rgba(230,198,117,0.38),transparent_70%)]' : 'bg-[radial-gradient(circle_at_50%_40%,rgba(230,198,117,0.16),transparent_70%)] group-hover:scale-105'}`}
                    >
                      <Peao cor={opcao} />
                    </span>
                    <span className={`font-display text-base font-semibold ${marcada ? 'text-[#f7e7b8]' : 'text-[#f5e6c8]'}`}>{t(opcao === 'w' ? 'cor.brancas' : 'cor.pretas')}</span>
                    <span id={`${id}-${opcao}`} className="text-[0.68rem] text-[#c9b48a]">
                      {t(opcao === 'w' ? 'cor.brancasDica' : 'cor.pretasDica')}
                    </span>
                  </button>
                )
              })}
            </div>
          </Secao>

          <p className="mb-2 text-center text-[0.7rem] text-[#c9b48a]" data-resumo-do-novo-jogo>
            {resumo.join(' · ')}
          </p>
          <button
            type="button"
            onClick={iniciar}
            disabled={iniciando}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#f0d58a] bg-gradient-to-b from-[#f0d58a] to-[#c9a24a] px-4 py-3 font-display text-base font-bold text-[#1c120a] shadow-[0_6px_20px_rgba(230,198,117,0.35)] transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f7e7b8] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1c120a] active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
            data-iniciar-partida
          >
            <IconeIniciar />
            {contraAMaquina ? t('cor.iniciar') : t('cor.chamarAmigo', { nome: adversario ?? '' })}
          </button>

          <button type="button" onClick={onVoltar} className="mx-auto mt-3 block rounded px-2 py-1 text-xs text-[#c9b48a] underline-offset-4 transition hover:text-[#f5e6c8] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675]">
            {t(emPartida ? 'cor.voltarPartida' : 'cor.voltarMenu')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Um bloco da escolha: o título com o fio dourado até a borda e o conteúdo. */
function Secao({ titulo, children, ...resto }: { titulo: string; children: ReactNode } & Record<`data-${string}`, boolean>) {
  return (
    <div className="mb-4" {...resto}>
      <p className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wide text-[#e6c675]">
        <span>{titulo}</span>
        <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-[#c9a24a]/45 to-transparent" />
      </p>
      {children}
    </div>
  )
}

/** A explicação embaixo de cada escolha (muda junto com ela). */
function Dica({ children }: { children: ReactNode }) {
  return (
    <div aria-live="polite" className="mt-2 rounded-lg border border-[#c9a24a]/15 bg-black/25 px-3 py-2 text-left text-[0.72rem] leading-snug text-[#c9b48a]">
      {children}
    </div>
  )
}

/** A força da máquina em tracinhos que sobem, acesos até o nível dela. */
function Forca({ nivel, acesa }: { nivel: number; acesa: boolean }) {
  return (
    <span aria-hidden className="flex items-end gap-[2px]">
      {[1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={`w-[3px] rounded-sm ${i <= nivel ? (acesa ? 'bg-[#e6c675]' : 'bg-[#c9a24a]/80') : 'bg-[#c9a24a]/20'}`}
          style={{ height: 4 + i * 2.5 }}
        />
      ))}
    </span>
  )
}

/** O peão da cor: marfim com a borda cinza ou ébano com a borda dourada (pra aparecer no fundo escuro). */
function Peao({ cor }: { cor: 'w' | 'b' }) {
  const id = useId()
  const [claro, escuro, borda] = cor === 'w' ? ['#ffffff', '#d6cebf', '#9c9384'] : ['#4a4038', '#0d0b09', '#b8975a']
  return (
    <svg aria-hidden viewBox="0 0 40 48" className="h-11 w-11 drop-shadow-[0_3px_4px_rgba(0,0,0,0.55)]">
      <defs>
        <radialGradient id={`${id}-corpo`} cx="38%" cy="28%" r="80%">
          <stop offset="0" stopColor={claro} />
          <stop offset="1" stopColor={escuro} />
        </radialGradient>
      </defs>
      <g fill={`url(#${id}-corpo)`} stroke={borda} strokeWidth="1.4" strokeLinejoin="round">
        <path d="M8 38.5h24a2 2 0 0 1 2 2v3.2a1.3 1.3 0 0 1-1.3 1.3H7.3A1.3 1.3 0 0 1 6 43.7v-3.2a2 2 0 0 1 2-2Z" />
        <path d="M15.5 21.5c0 6.5-2.6 11.6-4.6 16.5h18.2c-2-4.9-4.6-10-4.6-16.5Z" />
        <rect x="12.5" y="18" width="15" height="4" rx="2" />
        <circle cx="20" cy="10.5" r="7" />
      </g>
    </svg>
  )
}

/** Sem relógio: o infinito. */
function IconeSemRelogio() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M12 12c-2-2.6-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.4 5.5-4Zm0 0c2 2.6 3.6 4 5.5 4a4 4 0 0 0 0-8c-1.9 0-3.5 1.4-5.5 4Z" />
    </svg>
  )
}

/** O começo da partida: o triângulo do "tocar". */
function IconeIniciar() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.4-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" />
    </svg>
  )
}

/** A blitz: o raio. */
function IconeRaio() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
      <path d="M13.5 2 4 13.5h6.2L9 22l10-12.2h-6.3L13.5 2Z" />
    </svg>
  )
}
