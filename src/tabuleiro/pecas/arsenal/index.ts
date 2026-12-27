import { alabarda } from './alabarda'
import { ancora } from './ancora'
import { arco } from './arco'
import { baculo } from './baculo'
import { bicoDeCorvo } from './bicoDeCorvo'
import { boleadeira } from './boleadeira'
import { chicote } from './chicote'
import { escudo } from './escudo'
import { incensario } from './incensario'
import { leques } from './leques'
import { mangual } from './mangual'
import { montante } from './montante'
import { rapieira } from './rapieira'
import { sabre } from './sabre'
import { tridente } from './tridente'
import type { ArmaNova } from './tipos'

// As armas do arsenal (pedido do usuário, 27/12), cada uma no arquivo dela. Pra pôr uma nova: o arquivo, a linha aqui, o
// catálogo (`armas` e `loja` em personalizacao.json), os textos (o nome e o `loja.acao`) e os sons (`<id>:<momento>`).
export const ARSENAL: readonly ArmaNova[] = [
  // o peão
  arco,
  mangual,
  // a torre
  montante,
  escudo,
  ancora,
  // o cavalo
  sabre,
  boleadeira,
  bicoDeCorvo,
  // o bispo
  incensario,
  baculo,
  // a rainha
  leques,
  chicote,
  rapieira,
  // o rei
  tridente,
  alabarda,
]

const PELA_CHAVE = new Map(ARSENAL.map((arma) => [`${arma.peca}:${arma.id}`, arma]))

/** A arma do arsenal com esse id, na peça desse tipo. */
export function armaNova(tipo: string, id: string): ArmaNova | undefined {
  return PELA_CHAVE.get(`${tipo}:${id}`)
}
