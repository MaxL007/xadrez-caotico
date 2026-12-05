// O último golpe escolhido na captura, peça por peça (pedido do usuário, 5/12): na próxima captura daquela peça, ele vem
// marcado na escolha. Guardado no aparelho.

const CHAVE = 'xadrez:ultimoGolpe'

function lerTodos(): Record<string, string> {
  try {
    const lidos = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as unknown
    return lidos && typeof lidos === 'object' && !Array.isArray(lidos) ? (lidos as Record<string, string>) : {}
  } catch {
    return {}
  }
}

/** O último golpe (ou habilidade) que a peça `peca` ('p', 'n', ...) usou numa captura escolhida, se houver. */
export const ultimoGolpe = (peca: string): string | undefined => lerTodos()[peca]

export function guardarUltimoGolpe(peca: string, golpe: string) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...lerTodos(), [peca]: golpe }))
  } catch {
    // sem localStorage, a escolha não é lembrada
  }
}
