import { useState } from 'react'
import type { Traduzir } from '../textos/idiomas'
import { ANEL_DA_MOLDURA, imagemDoJogador } from '../conta/aparencia'
import type { Jogador, Retrospecto } from '../dados/servidor'
import { PARTIDAS_PROVISORIAS, ratingNaTela, type RatingNaConta } from '../jogo/rating'
import { dificuldadeSugerida, type NivelContraMaquina } from '../jogo/nivelContraMaquina'

// Peças que o perfil próprio e o perfil dos amigos têm em comum.

export function Avatar({ jogador, tamanho }: { jogador: Pick<Jogador, 'idJogador' | 'avatar' | 'moldura'>; tamanho: number }) {
  const anel = jogador.moldura ? ANEL_DA_MOLDURA[jogador.moldura] : undefined
  const espessura = anel ? Math.max(3, Math.round(tamanho * 0.07)) : 0
  const lado = tamanho - espessura * 2
  return (
    <span className="relative inline-block shrink-0" style={{ width: tamanho, height: tamanho }} data-moldura={jogador.moldura ?? 'nenhuma'}>
      {anel && <span aria-hidden className={`absolute inset-0 rounded-full ${jogador.moldura === 'caos' ? 'animate-spin [animation-duration:6s] motion-reduce:animate-none' : ''}`} style={{ background: anel }} />}
      <img src={imagemDoJogador(jogador)} alt="" className="absolute rounded-full bg-[#2a1c10] object-cover" style={{ top: espessura, left: espessura, width: lado, height: lado }} />
      {jogador.moldura === 'real' && (
        <svg aria-hidden viewBox="0 0 24 16" className="absolute left-1/2 -translate-x-1/2 drop-shadow" style={{ top: -tamanho * 0.17, width: tamanho * 0.42 }}>
          <path d="M2 15 1 4l6 5 5-8 5 8 6-5-1 11Z" fill="#f7d565" stroke="#a67c1a" strokeWidth="1" strokeLinejoin="round" />
        </svg>
      )}
    </span>
  )
}

export function MeuId({ t, id }: { t: Traduzir; id: string }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-[#2a1c10] px-3 py-2">
      <p className="text-xs text-[#c9b48a]">
        {t('amigos.meuId')}{' '}
        <span className="select-all font-mono text-sm font-semibold tracking-widest text-[#f5e6c8]" data-meu-id>
          {id}
        </span>
      </p>
      <button
        type="button"
        className="text-xs font-semibold text-[#c9b48a] underline-offset-2 hover:underline"
        onClick={() => {
          void navigator.clipboard?.writeText(id).then(() => setCopiado(true))
        }}
      >
        {t(copiado ? 'conta.copiado' : 'conta.copiar')}
      </button>
    </div>
  )
}

/**
 * A óticoin, a moeda do jogo: uma moeda 3D com o peão de um lado e o rei do outro. As imagens saem do modelo da moeda
 * (scripts/gerar-oticoin.mjs): girando, é a sequência do giro tocada quadro a quadro; parada, mostra um dos lados.
 */
export function Oticoin({ tamanho = 16, figura = 'rei', girando = false }: { tamanho?: number; figura?: 'rei' | 'peao'; girando?: boolean }) {
  if (girando) {
    return (
      <span
        aria-hidden
        className="oticoin oticoin-giro inline-block shrink-0"
        style={{ width: tamanho, height: tamanho, ['--tamanho' as string]: `${tamanho}px`, backgroundImage: `url(${import.meta.env.BASE_URL}oticoin/giro.webp)` }}
      />
    )
  }
  return <img src={`${import.meta.env.BASE_URL}oticoin/${figura}.png`} alt="" aria-hidden width={tamanho} height={tamanho} className="oticoin shrink-0" />
}

function Quadro({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="rounded-lg bg-[#2a1c10] px-1 py-2 text-center">
      <p className="text-lg font-semibold">{valor}</p>
      <p className="text-[0.65rem] text-[#c9b48a]">{rotulo}</p>
    </div>
  )
}

/** O rating das ranqueadas, no perfil e no do amigo: só depois da primeira que contou (antes, todo mundo tem 1200). */
export function RatingDoJogador({ t, rating }: { t: Traduzir; rating: RatingNaConta | undefined }) {
  if (!rating || rating.partidas === 0) return null
  return (
    <p className="flex items-center gap-2 text-sm font-semibold" data-rating-do-perfil={ratingNaTela(rating.valor, rating.partidas)}>
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 text-[#e6c675]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 3.5h10v5a5 5 0 0 1-10 0v-5Z" />
        <path d="M7 5.5H4v1.5a3.5 3.5 0 0 0 3.6 3.5M17 5.5h3v1.5a3.5 3.5 0 0 1-3.6 3.5M12 13.5v3.5m-4 3.5h8l-1-3.5H9l-1 3.5Z" />
      </svg>
      {t('perfil.rating', { rating: ratingNaTela(rating.valor, rating.partidas) })}
      <span className="text-xs font-medium text-[#c9b48a]">{t('perfil.ratingPartidas', { n: rating.partidas })}</span>
    </p>
  )
}

/** O nível contra a máquina, só no meu Perfil (é do aparelho, não vale pra comparar com ninguém): o valor, quantas
 * partidas contaram e a dificuldade sugerida. Aparece depois da primeira partida que contou. */
export function NivelDoJogador({ t, nivel }: { t: Traduzir; nivel: NivelContraMaquina }) {
  if (nivel.partidas === 0) return null
  const sugerida = dificuldadeSugerida(nivel)
  return (
    <div className="space-y-0.5" data-nivel-do-perfil={ratingNaTela(nivel.valor, nivel.partidas)}>
      <p className="flex items-center gap-2 text-sm font-semibold">
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 text-[#e6c675]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" fill="currentColor" stroke="none" />
          <path d="M9 2.5V6m6-3.5V6M9 18v3.5m6-3.5v3.5M2.5 9H6m-3.5 6H6m12-6h3.5M18 15h3.5" />
        </svg>
        {t('nivelMaquina.valor', { nivel: ratingNaTela(nivel.valor, nivel.partidas) })}
        <span className="text-xs font-medium text-[#c9b48a]">{t('nivelMaquina.partidas', { n: nivel.partidas })}</span>
      </p>
      {sugerida && <p className="pl-7 text-xs font-semibold text-[#e6c675]">{t('nivelMaquina.sugestao', { dificuldade: t(`dificuldade.${sugerida}`) })}</p>}
      <p className="pl-7 text-[0.68rem] leading-snug text-[#c9b48a]">{t('nivelMaquina.explica', { n: PARTIDAS_PROVISORIAS })}</p>
    </div>
  )
}

export function Placar({ t, retrospecto }: { t: Traduzir; retrospecto: Retrospecto }) {
  return (
    <div className="grid grid-cols-4 gap-2" data-placar>
      <Quadro rotulo={t('perfil.partidas')} valor={retrospecto.partidas} />
      <Quadro rotulo={t('perfil.vitorias')} valor={retrospecto.vitorias} />
      <Quadro rotulo={t('perfil.derrotas')} valor={retrospecto.derrotas} />
      <Quadro rotulo={t('perfil.empates')} valor={retrospecto.empates} />
    </div>
  )
}
