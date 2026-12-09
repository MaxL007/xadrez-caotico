// O bônus das aulas (pedido do usuário, 9/12: 20 óticoins pra quem está começando e completa o tutorial de entrada).
// Concluir as aulas fica anotado no aparelho; o bônus é do servidor, uma vez por conta (rota /tutorial/concluir). Quem
// conclui sem conta recebe quando entrar: o menu confere a cada entrada. O aparelho lembra das contas que já
// receberam, pra não perguntar de novo a cada abertura.
import { receberBonusDoTutorial, sessaoAtual } from '../dados/servidor'

export const BONUS_DO_TUTORIAL = 20

const CHAVE_CONCLUIDO = 'xadrezCaotico:tutorialConcluido'
const chaveDoRecebido = (usuario: string) => `xadrezCaotico:tutorialPago:${usuario}`

function ler(chave: string): boolean {
  try {
    return localStorage.getItem(chave) === '1'
  } catch {
    return false
  }
}

function anotar(chave: string) {
  try {
    localStorage.setItem(chave, '1')
  } catch {
    // sem armazenamento: o servidor não paga duas vezes, então só pergunta de novo
  }
}

export const tutorialConcluido = () => ler(CHAVE_CONCLUIDO)

export function marcarTutorialConcluido() {
  anotar(CHAVE_CONCLUIDO)
}

/** O que aconteceu com o bônus: pago agora (e o saldo novo), já recebido antes, sem conta ou sem conexão. */
export type BonusDoTutorial = { tipo: 'pago'; oticoins: number } | { tipo: 'jaRecebido' } | { tipo: 'semConta' } | { tipo: 'semConexao' }

/** Pede o bônus, se as aulas foram concluídas neste aparelho e a conta ainda não recebeu. Null: nada a pedir. */
export async function receberBonusDasAulas(): Promise<BonusDoTutorial | null> {
  if (!tutorialConcluido()) return null
  const sessao = sessaoAtual()
  if (!sessao) return { tipo: 'semConta' }
  const chave = chaveDoRecebido(sessao.usuario.id)
  if (ler(chave)) return { tipo: 'jaRecebido' }
  try {
    const resposta = await receberBonusDoTutorial()
    anotar(chave)
    return resposta.pago > 0 ? { tipo: 'pago', oticoins: resposta.oticoins } : { tipo: 'jaRecebido' }
  } catch {
    return { tipo: 'semConexao' }
  }
}
