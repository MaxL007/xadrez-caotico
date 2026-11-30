import { useSyncExternalStore } from 'react'

// A cor em que a Personalização e a Loja mostram as peças e os equipamentos (pedido do usuário, 30/11: ver nas duas
// cores, escolhendo, e ficar a última escolhida). Uma só pras duas telas, guardada no aparelho.

export type CorDaVitrine = 'w' | 'b'

const CHAVE = 'xadrezCaotico:corDaVitrine'

function lerDoAparelho(): CorDaVitrine {
  try {
    return localStorage.getItem(CHAVE) === 'b' ? 'b' : 'w'
  } catch {
    return 'w'
  }
}

let cor = lerDoAparelho()
const ouvintes = new Set<() => void>()

function ouvir(ouvinte: () => void) {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

export const useCorDaVitrine = () => useSyncExternalStore(ouvir, () => cor)

export function escolherCorDaVitrine(nova: CorDaVitrine) {
  if (nova === cor) return
  cor = nova
  try {
    localStorage.setItem(CHAVE, nova)
  } catch {
    // vale até fechar a página
  }
  ouvintes.forEach((ouvinte) => ouvinte())
}
