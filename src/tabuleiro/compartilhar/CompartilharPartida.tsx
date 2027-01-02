import { useEffect, useRef, useState } from 'react'
import { useFecharComEsc } from '../../app/teclaEsc'
import type { Traduzir } from '../../textos/idiomas'
import type { FimDaPartida } from '../ResultadoDaPartida'
import type { TipoDeFoto } from './fotosDoFim'

// A escolha da imagem pra compartilhar no fim da partida (pedido do usuário, 2/1/2027): as três, montadas uma depois da
// outra (cada uma leva um instante), a escolhida grande, e o Compartilhar do aparelho (o do Android manda pra qualquer
// aplicativo) ou o Baixar, onde o navegador não compartilha arquivos. Sem vencedor (o empate), sem a rendição.

interface Foto {
  tipo: TipoDeFoto
  estado: 'preparando' | 'pronta' | 'falhou'
  blob?: Blob
  url?: string
}

const NOMES = { tabuleiro: 'compartilhar.tabuleiro', rendicao: 'compartilhar.rendicao', cartao: 'compartilhar.cartao' } as const

export function CompartilharPartida({ t, fim, gerar, onFechar }: { t: Traduzir; fim: FimDaPartida; gerar: (tipo: TipoDeFoto) => Promise<Blob | null>; onFechar: () => void }) {
  const [fotos, setFotos] = useState<Foto[]>(() =>
    (fim === 'empate' ? (['tabuleiro', 'cartao'] as const) : (['tabuleiro', 'rendicao', 'cartao'] as const)).map((tipo) => ({ tipo, estado: 'preparando' })),
  )
  const [escolhida, setEscolhida] = useState<TipoDeFoto>('tabuleiro')
  const [aviso, setAviso] = useState<string | null>(null)
  const urls = useRef<string[]>([])
  useFecharComEsc(onFechar, true)

  useEffect(() => {
    let cancelada = false
    void (async () => {
      for (const { tipo } of fotos) {
        if (cancelada) return
        let blob: Blob | null = null
        try {
          blob = await gerar(tipo)
        } catch {
          blob = null
        }
        if (cancelada) return
        const url = blob ? URL.createObjectURL(blob) : undefined
        if (url) urls.current.push(url)
        setFotos((antes) => antes.map((foto) => (foto.tipo === tipo ? { tipo, estado: blob ? 'pronta' : 'falhou', blob: blob ?? undefined, url } : foto)))
      }
    })()
    return () => {
      cancelada = true
    }
    // as fotos são montadas uma vez, ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), [])

  const atual = fotos.find((foto) => foto.tipo === escolhida) ?? fotos[0]
  const arquivo = atual.blob ? new File([atual.blob], `xadrez-caotico-${atual.tipo}.jpg`, { type: 'image/jpeg' }) : null
  const podeCompartilhar = Boolean(arquivo && typeof navigator.canShare === 'function' && navigator.canShare({ files: [arquivo] }))

  const compartilhar = async () => {
    if (!arquivo) return
    setAviso(null)
    try {
      await navigator.share({ files: [arquivo], title: t('compartilhar.texto') })
    } catch (erro) {
      // cancelar a escolha do aplicativo não é erro
      if ((erro as Error)?.name !== 'AbortError') setAviso(t('compartilhar.naoDeu'))
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={t('compartilhar.titulo')} data-compartilhar-partida>
      <button type="button" aria-label={t('resultado.fechar')} className="absolute inset-0 cursor-default" onClick={onFechar} />
      <div className="relative flex max-h-full w-full max-w-sm flex-col gap-3 overflow-y-auto rounded-2xl border border-[#c9a24a]/70 bg-[#1c120a]/95 p-4 text-[#f5e6c8] shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-[#e6c675]">{t('compartilhar.titulo')}</h3>
          <button type="button" onClick={onFechar} aria-label={t('resultado.fechar')} className="rounded-full px-2.5 py-1 text-sm font-semibold text-[#f5e6c8] hover:bg-[#3a2614]">
            ✕
          </button>
        </div>
        {/* a escolhida, grande */}
        <div className="relative mx-auto aspect-[4/5] w-full max-w-[17rem] overflow-hidden rounded-xl border border-[#c9a24a]/60 bg-[#2a1a0e]" data-foto-escolhida={atual.tipo}>
          {atual.url ? (
            <img src={atual.url} alt={t(NOMES[atual.tipo])} className="h-full w-full object-cover" />
          ) : (
            <p className="flex h-full items-center justify-center px-4 text-center text-sm text-[#c9b48a]">
              {atual.estado === 'falhou' ? t('compartilhar.falhou') : t('compartilhar.preparando')}
            </p>
          )}
        </div>
        {/* as três, pra escolher */}
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('compartilhar.titulo')}>
          {fotos.map((foto) => (
            <button
              key={foto.tipo}
              type="button"
              role="radio"
              aria-checked={foto.tipo === atual.tipo}
              onClick={() => setEscolhida(foto.tipo)}
              data-foto={foto.tipo}
              data-estado={foto.estado}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-lg border p-1 text-xs font-semibold transition ${
                foto.tipo === atual.tipo ? 'border-[#f2c94c] bg-[#3a2614] text-[#f2c94c]' : 'border-[#c9a24a]/40 text-[#e6c675] hover:bg-[#2a1a0e]'
              }`}
            >
              <span className="block aspect-[4/5] w-full overflow-hidden rounded bg-[#2a1a0e]">
                {foto.url ? (
                  <img src={foto.url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full items-center justify-center text-[#c9b48a]">{foto.estado === 'falhou' ? '—' : '…'}</span>
                )}
              </span>
              <span className="max-w-full truncate">{t(NOMES[foto.tipo])}</span>
            </button>
          ))}
        </div>
        {atual.blob && <p className="text-center text-xs text-[#c9b48a]">{t('compartilhar.tamanho', { n: Math.max(1, Math.round(atual.blob.size / 1024)) })}</p>}
        {aviso && <p className="text-center text-xs text-rose-300">{aviso}</p>}
        <div className="flex flex-wrap justify-center gap-2">
          {podeCompartilhar && (
            <button
              type="button"
              onClick={() => void compartilhar()}
              className="rounded-xl border border-[#e6c675] bg-[#c9a24a] px-5 py-2 font-display text-sm font-semibold text-[#1c120a] shadow-lg transition hover:bg-[#e6c675]"
              data-enviar-foto
            >
              {t('compartilhar.botao')}
            </button>
          )}
          {atual.url && (
            <a
              href={atual.url}
              download={`xadrez-caotico-${atual.tipo}.jpg`}
              className={`rounded-xl border px-5 py-2 font-display text-sm font-semibold transition ${
                podeCompartilhar ? 'border-[#c9a24a]/70 text-[#e6c675] hover:bg-[#3a2614]' : 'border-[#e6c675] bg-[#c9a24a] text-[#1c120a] hover:bg-[#e6c675]'
              }`}
              data-baixar-foto
            >
              {t('compartilhar.baixar')}
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
