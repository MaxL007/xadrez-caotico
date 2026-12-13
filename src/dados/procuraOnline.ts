import { useEffect, useRef, useState } from 'react'
import { entrarNaFila, sairDaFila, verFila, type SituacaoNaFila } from './servidor'
import type { Ritmo } from '../jogo/relogio'

/** De quanto em quanto tempo o aparelho pergunta se já achou alguém. */
const PERGUNTA_MS = 2500

/** A busca de adversário online: a ranqueada vale rating, a clássica não. */
export type ModoOnline = 'ranqueada' | 'classica'

export interface Procura {
  desde: number
  ritmo: Ritmo
  modo: ModoOnline
}

/**
 * O adversário automático: uma blitz com alguém que também está procurando agora, no mesmo ritmo e no mesmo modo.
 * Enquanto procura, o aparelho pergunta ao servidor a cada poucos segundos; ao achar, chama `aoAchar` com a sala.
 * Parar, ou sair da tela que usa a busca, tira da fila.
 */
export function useProcuraOnline(aoAchar: (codigo: string) => void) {
  const [procura, setProcura] = useState<Procura | null>(null)
  const [segundos, setSegundos] = useState(0)
  const [entrando, setEntrando] = useState(false)
  const [erro, setErro] = useState(false)
  const aoAcharRef = useRef(aoAchar)
  aoAcharRef.current = aoAchar

  useEffect(() => {
    if (!procura) return
    let ativo = true
    const achou = (situacao: SituacaoNaFila) => {
      if (!ativo || situacao.estado !== 'achou') return false
      ativo = false
      setProcura(null)
      aoAcharRef.current(situacao.codigo)
      return true
    }
    const contar = window.setInterval(() => setSegundos(Math.round((Date.now() - procura.desde) / 1000)), 1000)
    const perguntar = window.setInterval(() => {
      verFila()
        .then((situacao) => {
          if (achou(situacao) || !ativo) return
          // a fila esqueceu (ficou muito tempo sem perguntar, outro aparelho saiu): entra de novo
          if (situacao.estado === 'fora') void entrarNaFila(procura.ritmo, procura.modo === 'ranqueada').then(achou).catch(() => undefined)
        })
        .catch(() => {
          // sem conexão por um instante: pergunta de novo na próxima
        })
    }, PERGUNTA_MS)
    return () => {
      window.clearInterval(contar)
      window.clearInterval(perguntar)
      // parou de procurar sem achar ou saiu da tela: sai da fila
      if (ativo) void sairDaFila().catch(() => undefined)
      ativo = false
    }
  }, [procura])

  async function procurar(ritmo: Ritmo, modo: ModoOnline) {
    if (entrando || procura) return
    setErro(false)
    setEntrando(true)
    try {
      const situacao = await entrarNaFila(ritmo, modo === 'ranqueada')
      if (situacao.estado === 'achou') aoAcharRef.current(situacao.codigo)
      else {
        setSegundos(0)
        setProcura({ desde: Date.now(), ritmo, modo })
      }
    } catch {
      setErro(true)
    } finally {
      setEntrando(false)
    }
  }

  return { procura, segundos, entrando, erro, procurar, parar: () => setProcura(null) }
}
