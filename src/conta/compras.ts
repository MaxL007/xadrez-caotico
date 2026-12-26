// As compras de óticoins que estão no Mercado Pago (pedido do usuário, 26/12; o servidor em worker/src/pagamentos.ts).
// Antes de ir pra página de pagamento, o aparelho anota o pedido; na volta (`?compra=<id>`), ou na próxima vez que o jogo
// abre, pergunta ao servidor até a compra ser paga: o Pix pode cair minutos depois. Quem credita é o servidor; aqui só
// se acompanha e avisa.

import { useEffect, useRef, useState } from 'react'
import { ErroDoServidor, verCompra, type SituacaoDaCompra } from '../dados/servidor'

const CHAVE = 'xadrez:comprasPendentes'
const FORMATO = /^[0-9a-f]{24}$/
/** Depois disso, o aparelho esquece a compra aberta (a página de pagamento vale 2 horas; o Pix, menos). */
const ESQUECER_DEPOIS_MS = 24 * 60 * 60 * 1000
/** Logo depois da volta, pergunta a cada tanto; o Pix costuma cair em segundos. */
const PERGUNTA_RAPIDA_MS = 3000
const RAPIDA_ATE_MS = 90 * 1000
/** Depois, de vez em quando, enquanto o jogo está à vista. */
const PERGUNTA_LENTA_MS = 30 * 1000

/** id → quando o pedido foi feito. */
type Pendentes = Record<string, number>

function lerPendentes(): Pendentes {
  try {
    const lidas = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Pendentes
    const agora = Date.now()
    return Object.fromEntries(Object.entries(lidas).filter(([id, quando]) => FORMATO.test(id) && typeof quando === 'number' && agora - quando < ESQUECER_DEPOIS_MS))
  } catch {
    return {}
  }
}

function gravarPendentes(pendentes: Pendentes) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(pendentes))
  } catch {
    // sem localStorage, a compra é acompanhada só pela volta do Mercado Pago (o endereço)
  }
}

export function guardarCompraPendente(id: string) {
  gravarPendentes({ ...lerPendentes(), [id]: Date.now() })
}

function esquecerCompra(id: string) {
  const pendentes = lerPendentes()
  delete pendentes[id]
  gravarPendentes(pendentes)
}

/** A volta do Mercado Pago (`?compra=<id>`): sai do endereço (recarregar não volta pra ela) e entra nas pendentes. */
function compraDoEndereco(): string | null {
  const endereco = new URL(window.location.href)
  const id = endereco.searchParams.get('compra')
  if (id === null) return null
  endereco.searchParams.delete('compra')
  window.history.replaceState(window.history.state, '', endereco.pathname + endereco.search + endereco.hash)
  if (!FORMATO.test(id)) return null
  if (!lerPendentes()[id]) guardarCompraPendente(id)
  return id
}

/** A compra da volta do Mercado Pago, lida do endereço uma vez só (a renderização dupla do modo estrito leria de novo,
 * já sem ela); `null` quando já foi conferida. */
let volta: string | null | undefined
function aVolta() {
  if (volta === undefined) volta = typeof window === 'undefined' ? null : compraDoEndereco()
  return volta
}

export type AvisoDaCompra =
  | { tipo: 'conferindo' }
  | { tipo: 'paga'; oticoins: number }
  | { tipo: 'pendente' }
  | { tipo: 'recusada' }

/** Acompanha as compras pendentes com a conta aberta: devolve o aviso da tela inicial e chama `onSaldo` quando as
 * óticoins entram. */
export function useComprasDeOticoins(conta: string | null, onSaldo: (saldo: number) => void): AvisoDaCompra | null {
  const [aviso, setAviso] = useState<AvisoDaCompra | null>(null)
  const onSaldoRef = useRef(onSaldo)
  onSaldoRef.current = onSaldo
  aVolta()

  useEffect(() => {
    if (!conta) return
    let cancelado = false
    let prazo = 0
    const voltou = aVolta()
    const comecou = Date.now()
    if (voltou) setAviso({ tipo: 'conferindo' })
    const conferir = async () => {
      if (cancelado) return
      const ids = Object.keys(lerPendentes())
      if (!ids.length) return
      if (document.visibilityState === 'visible') {
        for (const id of ids) {
          let situacao: SituacaoDaCompra
          try {
            situacao = await verCompra(id)
          } catch (erro) {
            // a compra de outra conta (ou apagada) sai; sem internet, tenta de novo depois
            if (erro instanceof ErroDoServidor && erro.status === 404) esquecerCompra(id)
            continue
          }
          if (cancelado) return
          if (situacao.status !== 'aberta') {
            esquecerCompra(id)
            onSaldoRef.current(situacao.saldo)
            if (situacao.status === 'paga') setAviso({ tipo: 'paga', oticoins: situacao.oticoins })
            if (id === voltou) volta = null
          } else if (id === voltou && (situacao.situacao === 'rejected' || situacao.situacao === 'cancelled')) {
            setAviso({ tipo: 'recusada' })
            volta = null
          }
        }
      }
      if (cancelado) return
      const rapida = Date.now() - comecou < RAPIDA_ATE_MS && !!volta
      // a volta que não confirmou no tempo rápido: o aviso diz que as óticoins entram sozinhas
      if (!rapida && volta) {
        setAviso({ tipo: 'pendente' })
        volta = null
      }
      prazo = window.setTimeout(() => void conferir(), rapida ? PERGUNTA_RAPIDA_MS : PERGUNTA_LENTA_MS)
    }
    void conferir()
    return () => {
      cancelado = true
      window.clearTimeout(prazo)
    }
  }, [conta])

  // os avisos de fim somem sozinhos; o de "conferindo" fica até mudar
  useEffect(() => {
    if (!aviso || aviso.tipo === 'conferindo') return
    const prazo = window.setTimeout(() => setAviso(null), aviso.tipo === 'paga' ? 9000 : 7000)
    return () => window.clearTimeout(prazo)
  }, [aviso])

  return aviso
}
