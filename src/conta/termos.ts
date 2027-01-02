// O aceite dos termos de uso e da privacidade. A conta nova aceita ao ser criada (`criarConta` manda a versão); a que
// já existe, quando a versão muda (VERSAO_DOS_TERMOS, em textos/responsavel.ts), vê o aviso na tela inicial e aceita
// por ele (`POST /termos/aceitar`). A versão aceita vem do perfil na conferência da visita (`conferirMeuTitulo`).
import { useSyncExternalStore } from 'react'
import { aceitarTermos, ouvirSessao, sessaoAtual } from '../dados/servidor'
import { VERSAO_DOS_TERMOS } from '../textos/responsavel'

/** A versão que cada conta aceitou, como o servidor disse nesta visita (null: nenhuma, a conta é de antes do aceite). */
const aceitas = new Map<string, string | null>()
const ouvintes = new Set<() => void>()

/** `versao` undefined é o servidor antigo, que não manda o campo: aí o aviso não aparece. */
export function anotarTermosAceitos(usuario: string, versao: string | null | undefined) {
  if (versao === undefined) return
  aceitas.set(usuario, versao)
  ouvintes.forEach((ouvinte) => ouvinte())
}

/** A conta aberta ainda não aceitou a versão de agora. */
function pendentes(): boolean {
  const usuario = sessaoAtual()?.usuario.id
  return usuario !== undefined && aceitas.has(usuario) && aceitas.get(usuario) !== VERSAO_DOS_TERMOS
}

function ouvir(ouvinte: () => void) {
  ouvintes.add(ouvinte)
  const pararSessao = ouvirSessao(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
    pararSessao()
  }
}

export const useTermosPendentes = () => useSyncExternalStore(ouvir, pendentes)

/** Aceita a versão de agora; o aviso some quando o servidor confirma. */
export async function aceitarOsTermosNovos() {
  const usuario = sessaoAtual()?.usuario.id
  if (!usuario) return
  const { termos } = await aceitarTermos()
  anotarTermosAceitos(usuario, termos)
}
