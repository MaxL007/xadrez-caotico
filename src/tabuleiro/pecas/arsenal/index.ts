import { montante } from './montante'
import type { ArmaNova } from './tipos'

// As armas do arsenal (pedido do usuário, 27/12), cada uma no arquivo dela. Pra pôr uma nova: o arquivo, a linha aqui, o
// catálogo (`armas` e `loja` em personalizacao.json), os textos (o nome e o `loja.acao`) e os sons (`<id>:<momento>`).
export const ARSENAL: readonly ArmaNova[] = [montante]

const PELA_CHAVE = new Map(ARSENAL.map((arma) => [`${arma.peca}:${arma.id}`, arma]))

/** A arma do arsenal com esse id, na peça desse tipo. */
export function armaNova(tipo: string, id: string): ArmaNova | undefined {
  return PELA_CHAVE.get(`${tipo}:${id}`)
}
