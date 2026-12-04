import { pedirBilhete, pedirReservas, sessaoAtual } from '../dados/servidor'
import { resultadoDaPartida, salvarPartida, type PartidaXadrez } from '../dados/xadrezRepo'

/** O bilhete é do começo da partida: o servidor só aceita até o 2º lance. */
const LANCES_ATE_O_BILHETE = 2
const pedindo = new Set<string>()

/**
 * O bilhete da partida contra a máquina: o servidor anota quando ela começou, e a vitória só paga óticoins se tiver
 * passado tempo para os lances dela. Pede no começo; sem conexão, tenta de novo a cada lance, até o 2º. Passou do 2º
 * sem o servidor saber (começou sem internet), a partida usa um bilhete de reserva guardado no aparelho, e a vitória
 * paga quando a internet voltar. Sem conta (ou numa partida de teste), não pede.
 */
export function garantirBilhete(partida: PartidaXadrez, lances: number) {
  if (partida.bilhete || partida.bilheteReserva || !partida.dificuldade || partida.demonstracao || !sessaoAtual()) return
  if (lances > LANCES_ATE_O_BILHETE) {
    if (usarReserva(partida)) void salvarPartida(partida)
    return
  }
  if (pedindo.has(partida.id)) return
  pedindo.add(partida.id)
  pedirBilhete(partida.id, partida.dificuldade, partida.relogio?.ritmo ?? null, lances)
    .then(() => {
      partida.bilhete = true
      return salvarPartida(partida)
    })
    .catch(() => {
      // sem conexão: tenta no próximo lance
    })
    .finally(() => pedindo.delete(partida.id))
}

// --- bilhetes de reserva (pedido do usuário, 4/12: a vitória jogada sem internet não pagava) -------------------------
// Enquanto há internet, o aparelho guarda os bilhetes livres que o servidor emite (6 por conta). A partida que passa do
// começo sem o bilhete de sempre fica com o mais velho deles (`bilheteReserva`, que sobe pra nuvem com ela); a vitória
// paga quando chegar ao servidor, que confere o bilhete. Os que ficaram com partidas perdidas (ou que acabaram tendo o
// bilhete de sempre) são devolvidos na renovação seguinte, pra o servidor emitir outros no lugar.

interface Reserva {
  id: string
  /** Quando o servidor o emitiu, no relógio deste aparelho. */
  criadoEm: number
}

/** O aparelho usa os de até 7 dias (o servidor deixa de contá-los como livres; a vitória que usou um, ele aceita até 30). */
const RESERVA_USO_MS = 7 * 24 * 60 * 60 * 1000
const chaveDasReservas = (usuario: string) => `xadrezCaotico:bilhetesReserva:${usuario}`
/** Os usados por este aparelho: o bilhete e a partida que ficou com ele. */
const chaveDasUsadas = (usuario: string) => `xadrezCaotico:bilhetesReservaUsados:${usuario}`

function ler<T>(chave: string, padrao: T): T {
  try {
    const lido = localStorage.getItem(chave)
    return lido ? (JSON.parse(lido) as T) : padrao
  } catch {
    return padrao
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor))
  } catch {
    // sem localStorage: sem reservas neste aparelho
  }
}

/** Dá à partida que começou sem internet o bilhete de reserva mais velho que ainda vale. Falso se não há nenhum. */
function usarReserva(partida: PartidaXadrez): boolean {
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return false
  const usadas = ler<Record<string, string>>(chaveDasUsadas(usuario), {})
  const agora = Date.now()
  const reserva = ler<Reserva[]>(chaveDasReservas(usuario), [])
    .filter((r) => typeof r?.id === 'string' && !usadas[r.id] && agora - r.criadoEm < RESERVA_USO_MS)
    .sort((a, b) => a.criadoEm - b.criadoEm)[0]
  if (!reserva) return false
  usadas[reserva.id] = partida.id
  gravar(chaveDasUsadas(usuario), usadas)
  partida.bilheteReserva = reserva.id
  return true
}

/** Quantos bilhetes de reserva este aparelho tem livres agora (pra dizer se a vitória sem internet vai pagar). */
export function reservasLivres(): number {
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return 0
  const usadas = ler<Record<string, string>>(chaveDasUsadas(usuario), {})
  const agora = Date.now()
  return ler<Reserva[]>(chaveDasReservas(usuario), []).filter((r) => !usadas[r.id] && agora - r.criadoEm < RESERVA_USO_MS).length
}

/**
 * Com internet: devolve ao servidor os bilhetes de reserva que ficaram sem uso (os das partidas que terminaram sem
 * vitória, ou que acabaram tendo o bilhete de sempre) e guarda os livres que ele manda. Chamar depois de receber as
 * vitórias, que gastam os delas. Os usados que o servidor não lista mais (pagos, devolvidos ou vencidos) saem da lista.
 */
export async function renovarReservas(partidas: PartidaXadrez[]) {
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return
  const usadas = ler<Record<string, string>>(chaveDasUsadas(usuario), {})
  const porId = new Map(partidas.map((p) => [p.id, p]))
  const descartar = Object.entries(usadas)
    .filter(([, idDaPartida]) => {
      const partida = porId.get(idDaPartida)
      return partida?.status === 'FINALIZADA' && (resultadoDaPartida(partida) !== 'venceu' || partida.bilhete)
    })
    .map(([id]) => id)
    .slice(0, 50)
  const resposta = await pedirReservas(descartar)
  const livresNoServidor = new Set(resposta.reservas.map((r) => r.id))
  for (const id of Object.keys(usadas)) if (!livresNoServidor.has(id) || descartar.includes(id)) delete usadas[id]
  gravar(chaveDasUsadas(usuario), usadas)
  // a hora de cada um no relógio deste aparelho
  const diferenca = Date.now() - resposta.agora
  gravar(
    chaveDasReservas(usuario),
    resposta.reservas.map((r) => ({ id: r.id, criadoEm: r.criadoEm + diferenca })),
  )
}
