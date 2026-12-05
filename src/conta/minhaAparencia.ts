import { useSyncExternalStore } from 'react'
import { ouvirSessao, sessaoAtual, type Jogador } from '../dados/servidor'

// O avatar e a moldura da conta aberta, pro cartão do jogador na tela inicial (pedido do usuário, 5/12): a sessão só
// guarda o id e o nome, e o resto vem do Perfil no servidor. O aparelho guarda uma cópia, pra tela inicial já abrir com
// a aparência certa, e o Perfil e a conferência da visita (`conferirMeuTitulo`) a mantêm em dia.

export type MinhaAparencia = Pick<Jogador, 'idJogador' | 'avatar' | 'moldura'>

const chave = (usuario: string) => `xadrezCaotico:aparencia:${usuario}`
const ouvintes = new Set<() => void>()
let copia: { usuario: string; aparencia: MinhaAparencia | null } | null = null

function lerCopia(): MinhaAparencia | null {
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return null
  if (copia?.usuario !== usuario) {
    let aparencia: MinhaAparencia | null = null
    try {
      const lida = JSON.parse(localStorage.getItem(chave(usuario)) ?? 'null') as Partial<MinhaAparencia> | null
      if (lida && typeof lida.idJogador === 'string') aparencia = { idJogador: lida.idJogador, avatar: lida.avatar ?? null, moldura: lida.moldura ?? null }
    } catch {
      // sem localStorage ou cópia estragada: espera o servidor
    }
    copia = { usuario, aparencia }
  }
  return copia.aparencia
}

/** Grava a aparência da conta aberta (veio do servidor ou a pessoa trocou no Perfil). */
export function guardarMinhaAparencia(aparencia: MinhaAparencia) {
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return
  const nova = { idJogador: aparencia.idJogador, avatar: aparencia.avatar, moldura: aparencia.moldura }
  const atual = lerCopia()
  if (atual && atual.idJogador === nova.idJogador && atual.avatar === nova.avatar && atual.moldura === nova.moldura) return
  copia = { usuario, aparencia: nova }
  try {
    localStorage.setItem(chave(usuario), JSON.stringify(nova))
  } catch {
    // fica só nesta visita
  }
  ouvintes.forEach((ouvinte) => ouvinte())
}

function ouvir(ouvinte: () => void) {
  ouvintes.add(ouvinte)
  const pararSessao = ouvirSessao(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
    pararSessao()
  }
}

/** O avatar e a moldura da conta aberta; null sem conta ou antes da primeira resposta do servidor. */
export const useMinhaAparencia = () => useSyncExternalStore(ouvir, lerCopia)
