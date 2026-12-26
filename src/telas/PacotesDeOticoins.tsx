// A aba Óticoins da Loja (pedido do usuário, 26/12): os pacotes de óticoins pagos pelo Mercado Pago. Tocar em um cria o
// pedido no servidor e abre a página de pagamento do Mercado Pago (Pix, cartão ou o saldo de lá); a volta é acompanhada
// em conta/compras.ts. Sem o pagamento ligado no servidor, os pacotes aparecem com o aviso, sem comprar.

import { useEffect, useState } from 'react'
import catalogo from '../catalogos/oticoins.json'
import { guardarCompraPendente } from '../conta/compras'
import { comprarPacote, ErroDoServidor, lerPacotes, useSessao } from '../dados/servidor'
import type { ChaveTexto, Traduzir } from '../textos/idiomas'
import { Oticoin } from './ElementosDoJogador'

interface Pacote {
  id: string
  oticoins: number
  bonus: number
  centavos: number
  umaVez?: boolean
  destaque?: 'popular' | 'valor'
}
const PACOTES = catalogo.pacotes as Pacote[]
/** O pacote comum de mesmo tamanho, pro preço riscado do de boas-vindas. */
const PRECO_COMUM = (p: Pacote) => PACOTES.find((outro) => !outro.umaVez && outro.oticoins + outro.bonus === p.oticoins + p.bonus)?.centavos

const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const ERROS: Record<string, ChaveTexto> = {
  'pagamentos-desligados': 'pacotes.desligado',
  'pagamento-indisponivel': 'pacotes.erroMP',
  'ja-comprado': 'pacotes.jaComprado',
  'muitas-tentativas': 'pacotes.muitas',
  'sem-conexao': 'pacotes.semConexao',
}

/** As moedas empilhadas do pacote: uma pirâmide, mais alta quanto maior o pacote. */
function PilhaDeMoedas({ fileiras, tamanho }: { fileiras: number[]; tamanho: number }) {
  const largura = Math.max(...fileiras) * tamanho * 0.62 + tamanho * 0.4
  const altura = tamanho + (fileiras.length - 1) * tamanho * 0.42
  return (
    <span aria-hidden="true" className="relative mx-auto block" style={{ width: largura, height: altura }}>
      {fileiras.flatMap((quantas, fileira) =>
        Array.from({ length: quantas }, (_, i) => (
          <span
            key={`${fileira}-${i}`}
            className="absolute"
            style={{ left: largura / 2 + (i - (quantas - 1) / 2) * tamanho * 0.62 - tamanho / 2, bottom: fileira * tamanho * 0.42, zIndex: fileira * 10 + i }}
          >
            <Oticoin tamanho={tamanho} figura={(i + fileira) % 2 ? 'peao' : 'rei'} />
          </span>
        )),
      )}
    </span>
  )
}

const FILEIRAS: Record<string, number[]> = { 'boas-vindas': [3, 1], punhado: [2, 1], saco: [3, 2], bau: [4, 3, 1], tesouro: [5, 4, 3, 1] }

export function PacotesDeOticoins({ t }: { t: Traduzir }) {
  const sessao = useSessao()
  const [situacao, setSituacao] = useState<{ ligado: boolean; jaComprados: string[] } | null>(null)
  const [abrindo, setAbrindo] = useState<string | null>(null)
  const [erro, setErro] = useState<ChaveTexto | null>(null)

  useEffect(() => {
    let cancelado = false
    lerPacotes().then(
      (lida) => !cancelado && setSituacao(lida),
      () => !cancelado && setSituacao({ ligado: false, jaComprados: [] }),
    )
    return () => {
      cancelado = true
    }
  }, [sessao])

  const podeComprar = !!sessao && !!situacao?.ligado && !abrindo
  async function comprar(pacote: Pacote) {
    if (!podeComprar) return
    setErro(null)
    setAbrindo(pacote.id)
    try {
      const { compra, endereco } = await comprarPacote(pacote.id, `${location.origin}${location.pathname}`)
      guardarCompraPendente(compra)
      window.location.assign(endereco)
    } catch (falha) {
      setErro(ERROS[falha instanceof ErroDoServidor ? falha.message : ''] ?? 'pacotes.erro')
      setAbrindo(null)
    }
  }

  const nome = (p: Pacote) => t(`pacotes.nome.${p.id}` as ChaveTexto)
  const botao = (p: Pacote, grande = false) => (
    <button
      type="button"
      disabled={!podeComprar}
      onClick={() => void comprar(p)}
      aria-label={t('pacotes.comprarRotulo', { nome: nome(p), preco: reais(p.centavos) })}
      className={`w-full rounded-xl bg-gradient-to-r from-[#c9a24a] to-[#e6c675] px-3 font-bold text-[#1c120a] shadow transition enabled:hover:brightness-110 enabled:active:scale-[0.97] disabled:opacity-60 ${grande ? 'py-2.5 text-base' : 'py-2 text-sm'}`}
      data-comprar-pacote={p.id}
    >
      {abrindo === p.id ? t('pacotes.abrindo') : reais(p.centavos)}
    </button>
  )
  const quantidade = (p: Pacote, grande = false) => (
    <p className={`flex items-center justify-center gap-1.5 font-display font-bold text-[#f5d98a] ${grande ? 'text-3xl' : 'text-2xl'}`}>
      <Oticoin tamanho={grande ? 26 : 20} />
      {p.oticoins + p.bonus}
    </p>
  )

  const boasVindas = PACOTES.find((p) => p.umaVez && !situacao?.jaComprados.includes(p.id))
  const comuns = PACOTES.filter((p) => !p.umaVez)

  return (
    <div className="space-y-3" data-pacotes data-pagamentos={situacao ? (situacao.ligado ? 'ligado' : 'desligado') : 'lendo'}>
      <p className="text-xs text-[#c9b48a]">{t('pacotes.explicacao')}</p>
      {!sessao ? (
        <p className="rounded-lg border border-[#c9a24a]/40 bg-[#2a1c10]/70 px-3 py-2 text-xs text-[#f5e6c8]">{t('pacotes.entrar')}</p>
      ) : (
        situacao &&
        !situacao.ligado && (
          <p className="rounded-lg border border-[#c9a24a]/40 bg-[#2a1c10]/70 px-3 py-2 text-xs text-[#f5e6c8]" data-pagamentos-desligados>
            {t('pacotes.desligado')}
          </p>
        )
      )}
      {erro && (
        <p role="alert" className="text-xs font-medium text-[#ffb4a8]">
          {t(erro)}
        </p>
      )}

      {boasVindas && (
        <div
          className="relative overflow-hidden rounded-2xl border-2 border-[#e6c675] bg-[radial-gradient(ellipse_at_20%_30%,#5a3d1a_0%,#2a1c10_55%,#1c120a_100%)] p-3 shadow-[0_0_22px_rgba(230,198,117,0.25)]"
          data-pacote={boasVindas.id}
        >
          <span className="absolute right-0 top-0 rounded-bl-xl bg-[#e6c675] px-2.5 py-1 text-[0.65rem] font-bold text-[#1c120a]">{t('pacotes.umaVez')}</span>
          <div className="flex items-center gap-3">
            <div className="w-28 shrink-0 pt-3">
              <PilhaDeMoedas fileiras={FILEIRAS[boasVindas.id] ?? [2, 1]} tamanho={34} />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5 text-center">
              <p className="font-display text-base font-semibold text-[#f5e6c8]">{nome(boasVindas)}</p>
              {quantidade(boasVindas, true)}
              {PRECO_COMUM(boasVindas) && (
                <p className="text-[0.7rem] text-[#c9b48a]">
                  <s>{reais(PRECO_COMUM(boasVindas)!)}</s> {t('pacotes.desconto', { n: Math.round((1 - boasVindas.centavos / PRECO_COMUM(boasVindas)!) * 100) })}
                </p>
              )}
              {botao(boasVindas, true)}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        {comuns.map((p) => (
          <div
            key={p.id}
            className={`relative flex flex-col justify-between gap-2 overflow-hidden rounded-2xl border bg-gradient-to-b from-[#3a2614] to-[#1c120a] px-2.5 pb-2.5 pt-5 ${p.destaque ? 'border-[#e6c675] shadow-[0_0_16px_rgba(230,198,117,0.2)]' : 'border-[#c9a24a]/45'}`}
            data-pacote={p.id}
          >
            {p.destaque && (
              <span className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap rounded-b-lg bg-[#e6c675] px-2 py-0.5 text-[0.6rem] font-bold text-[#1c120a]">
                {t(p.destaque === 'popular' ? 'pacotes.popular' : 'pacotes.valor')}
              </span>
            )}
            <PilhaDeMoedas fileiras={FILEIRAS[p.id] ?? [2, 1]} tamanho={28} />
            <div className="space-y-0.5 text-center">
              <p className="text-[0.7rem] font-semibold text-[#f5e6c8]">{nome(p)}</p>
              {quantidade(p)}
              <p className={`text-[0.65rem] font-semibold ${p.bonus ? 'text-[#9fe0a0]' : 'text-transparent'}`}>{p.bonus ? t('pacotes.bonus', { n: p.bonus }) : '·'}</p>
            </div>
            {botao(p)}
          </div>
        ))}
      </div>

      <p className="flex items-start gap-2 text-[0.65rem] leading-snug text-[#c9b48a]">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-none stroke-[#c9b48a] stroke-2">
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        {t('pacotes.seguro')}
      </p>
    </div>
  )
}
