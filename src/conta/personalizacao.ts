import { useSyncExternalStore } from 'react'
import { comprarNaLoja, lerMeuPerfil, ouvirSessao, salvarEscolhaDaPeca, sessaoAtual, type EscolhasDasPecas, type EscolhasPorCor } from '../dados/servidor'
import catalogo from '../catalogos/personalizacao.json'
import { BLOCOS_DE_HABILIDADE, habilidadesDaPeca, numeroDoBloco, PRECO_DO_BLOCO } from './habilidades'

// O que cada peça de quem joga veste e o que a conta pode usar. O catálogo é o mesmo JSON que o servidor confere:
// o básico é livre, o resto libera com uma conquista ou com a compra na Loja. As escolhas ficam guardadas também no
// aparelho, pra peça já nascer vestida enquanto o servidor responde. Brancas e pretas se vestem separadas (pedido do
// usuário, 13/12: a configuração de uma não vale pra outra); o que se compra continua valendo pras duas.

export type Peca = 'p' | 'r' | 'n' | 'b' | 'q' | 'k'
export const PECAS = catalogo.pecas as Peca[]

export interface ParteDaPeca {
  parte: string
  /** A primeira é a de sempre. */
  opcoes: string[]
}

/** As habilidades especiais de cada peça (a parte 'golpe'): por enquanto, só o retalhamento do peão. */
const HABILIDADES = catalogo.habilidades as Partial<Record<Peca, string[]>>

/** O corpo de cima a baixo, a montaria (só no cavalo), a arma e, na peça que tem, a habilidade especial. */
export function partesDaPeca(peca: Peca): ParteDaPeca[] {
  const corpo = Object.entries(catalogo.corpo).map(([parte, opcoes]) => ({ parte, opcoes }))
  const montaria = peca === 'n' ? Object.entries(catalogo.montaria).map(([parte, opcoes]) => ({ parte, opcoes })) : []
  const habilidades = HABILIDADES[peca]
  const habilidade = habilidades ? [{ parte: 'golpe', opcoes: habilidades }] : []
  return [...corpo, ...montaria, { parte: 'arma', opcoes: catalogo.armas[peca] }, ...habilidade]
}

/** Equipamentos que saem por conquista: valem pra toda peça que usa aquela parte. */
/** `antigas`: conquistas que saíram do catálogo e liberavam o item: quem as recebeu continua com ele. */
const POR_CONQUISTA = catalogo.itens as Record<string, { conquista: string; antigas?: string[] }>
/** As armaduras (cabeça, ombros, mãos, peito, calça e botas) e o preço: uma compra vale pras seis peças (pedido do
 * usuário, 15/12), item 'todas:parte:opção'. */
export const ARMADURAS = catalogo.armaduras as Record<string, number>
const ehArmadura = (parte: string, opcao: string) => Object.prototype.hasOwnProperty.call(ARMADURAS, `${parte}:${opcao}`)
/** As habilidades de qualquer peça (o Ás, pedido do usuário, 18/12) e o preço: como as armaduras, uma compra vale pras
 * seis, item 'todas:golpe:opção'; equipar continua sendo por peça e por cor, num dos blocos. */
export const HABILIDADES_DE_TODAS = catalogo.habilidadesDeTodas as Record<string, number>
const ehHabilidadeDeTodas = (parte: string, opcao: string) => parte === 'golpe' && Object.prototype.hasOwnProperty.call(HABILIDADES_DE_TODAS, opcao)
/** O que se compra uma vez pras seis peças: as armaduras e as habilidades de qualquer peça. */
const valePraTodas = (parte: string, opcao: string) => ehArmadura(parte, opcao) || ehHabilidadeDeTodas(parte, opcao)

/** O que cada peça veste comprado na Loja e o preço em óticoins: as armaduras e as habilidades de qualquer peça (as
 * mesmas nas seis, compradas uma vez pra todas) e o que é só daquela peça (as armas, as habilidades e a montaria do
 * cavalo). Os blocos de habilidade
 * (`bloco:2`, `bloco:3`) entram em toda peça que tem alguma habilidade (os três, como no peão), como o servidor confere. */
export const NA_LOJA = Object.fromEntries(
  PECAS.map((peca) => {
    const deTodas = Object.fromEntries(Object.entries(HABILIDADES_DE_TODAS).map(([opcao, preco]) => [`golpe:${opcao}`, preco]))
    const daPeca: Record<string, number> = { ...ARMADURAS, ...((catalogo.loja as Record<string, Record<string, number>>)[peca] ?? {}), ...deTodas }
    if (habilidadesDaPeca(peca).length > 0) for (const [numero, preco] of Object.entries(PRECO_DO_BLOCO)) daPeca[`bloco:${numero}`] = preco
    return [peca, daPeca]
  }),
) as Record<Peca, Record<string, number>>

/** O item que se compra pra vestir a opção na peça: 'peça:parte:opção' ou, nas armaduras e nas habilidades de qualquer
 * peça, 'todas:parte:opção'. */
export const itemDaCompra = (peca: Peca, parte: string, opcao: string) => `${valePraTodas(parte, opcao) ? 'todas' : peca}:${parte}:${opcao}`

/** Como a opção se libera: é livre, sai por conquista ou se compra na Loja (`item`, de `itemDaCompra`). Na armadura,
 * `antes` é a compra de antes da unificação, só daquela peça ('p:cabeca:elmo'), que continua valendo. */
export type Acesso =
  | { tipo: 'livre' }
  | { tipo: 'conquista'; conquista: string; antigas?: string[] }
  | { tipo: 'loja'; preco: number; item: string; antes?: string; conquista?: string; antigas?: string[] }

export function acessoDaOpcao(peca: Peca, parteDaPeca: string, opcao: string): Acesso {
  // a habilidade é a mesma em qualquer bloco
  const parte = numeroDoBloco(parteDaPeca) > 1 ? 'golpe' : parteDaPeca
  const preco = NA_LOJA[peca]?.[`${parte}:${opcao}`]
  const porConquista = POR_CONQUISTA[`${parte}:${opcao}`]
  // a arma vendida na Loja também sai pela conquista dela
  if (preco !== undefined) {
    const item = itemDaCompra(peca, parte, opcao)
    const antes = ehArmadura(parte, opcao) ? `${peca}:${parte}:${opcao}` : undefined
    return { tipo: 'loja', preco, item, antes, conquista: porConquista?.conquista, antigas: porConquista?.antigas }
  }
  if (porConquista) return { tipo: 'conquista', conquista: porConquista.conquista, antigas: porConquista.antigas }
  return { tipo: 'livre' }
}

const CHAVE = 'xadrezCaotico:personalizacao'

interface Estado {
  /** Só com conta dá pra personalizar: a escolha fica guardada nela. */
  conta: boolean
  /** A conta usa tudo, sem conquista nem compra. */
  tudoLiberado: boolean
  /** O que as peças de cada cor vestem. */
  porCor: EscolhasPorCor
  /** Comprados na Loja. */
  itens: string[]
  /** O preço pago em cada item comprado (os comprados antes de o servidor guardar o preço não estão aqui). */
  pagos: Record<string, number>
  /** Conquistas recebidas: cada uma libera os itens dela. */
  conquistas: string[]
}

const SEM_CONTA: Estado = { conta: false, tudoLiberado: false, porCor: { w: {}, b: {} }, itens: [], pagos: {}, conquistas: [] }

function lerDoAparelho(): Estado {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as (Partial<Estado> & { usuario?: string; escolhas?: EscolhasDasPecas }) | null
    if (salvo && sessaoAtual() && salvo.usuario === sessaoAtual()?.usuario.id) {
      // guardado antes dos dois blocos: o bloco único vale pras duas cores, como no servidor
      const porCor = salvo.porCor ?? { w: salvo.escolhas ?? {}, b: salvo.escolhas ?? {} }
      return { conta: true, tudoLiberado: Boolean(salvo.tudoLiberado), porCor, itens: salvo.itens ?? [], pagos: salvo.pagos ?? {}, conquistas: salvo.conquistas ?? [] }
    }
  } catch {
    // sem localStorage: tudo chega do servidor
  }
  return SEM_CONTA
}

let estado = lerDoAparelho()
const ouvintes = new Set<() => void>()

function mudarEstado(novo: Estado) {
  estado = novo
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ ...novo, usuario: sessaoAtual()?.usuario.id }))
  } catch {
    // vale só até fechar a página
  }
  ouvintes.forEach((ouvinte) => ouvinte())
}

// saiu da conta: as peças voltam a ser as de sempre
ouvirSessao(() => {
  if (!sessaoAtual()) mudarEstado(SEM_CONTA)
})

export function ouvirPersonalizacao(ouvinte: () => void) {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

export const personalizacaoAtual = () => estado

export function usePersonalizacao() {
  return useSyncExternalStore(ouvirPersonalizacao, personalizacaoAtual)
}

/** O que a peça veste naquela parte; uma opção que saiu do catálogo volta a ser a de sempre. */
export function escolhaDaParte(escolhas: EscolhasDasPecas, peca: Peca, { parte, opcoes }: ParteDaPeca) {
  const escolhida = escolhas[peca]?.[parte]
  return escolhida && opcoes.includes(escolhida) ? escolhida : opcoes[0]
}

/** A conta pode vestir essa opção na peça: é do básico, veio de uma conquista ou foi comprada (a armadura, pras seis
 * ou, antes, pra ela). */
export function opcaoLiberada(atual: Estado, peca: Peca, parte: string, opcao: string): boolean {
  if (!atual.conta) return false
  if (atual.tudoLiberado) return true
  const acesso = acessoDaOpcao(peca, parte, opcao)
  const pelaConquista = (conquista: string | undefined, antigas: string[] = []) => !!conquista && [conquista, ...antigas].some((c) => atual.conquistas.includes(c))
  if (acesso.tipo === 'loja') return atual.itens.includes(acesso.item) || (!!acesso.antes && atual.itens.includes(acesso.antes)) || pelaConquista(acesso.conquista, acesso.antigas)
  if (acesso.tipo === 'conquista') return pelaConquista(acesso.conquista, acesso.antigas)
  return true
}

/** O bloco de habilidade `numero` da peça está aberto: o 1º sempre, o 2º e o 3º depois de comprados. */
export function blocoLiberado(atual: Estado, peca: Peca, numero: number): boolean {
  if (numero <= 1) return true
  return atual.tudoLiberado || atual.itens.includes(`${peca}:bloco:${numero}`)
}

/** Traz da conta o que cada peça veste e o que ela pode usar. */
export async function carregarPersonalizacao() {
  if (!sessaoAtual()) return
  try {
    const perfil = await lerMeuPerfil()
    // o servidor de antes, de um bloco só, manda só `personalizacao`: vale pras duas cores
    const porCor = perfil.personalizacaoPorCor ?? { w: perfil.personalizacao, b: perfil.personalizacao }
    mudarEstado({ conta: true, tudoLiberado: perfil.tudoLiberado, porCor, itens: perfil.itens, pagos: perfil.pagos ?? {}, conquistas: perfil.conquistas })
  } catch {
    // sem conexão: fica o que estava no aparelho
  }
}

let fila: Promise<unknown> = Promise.resolve()

/** Veste na hora as peças daquela cor e salva na conta, uma escolha de cada vez, pra uma não passar por cima da outra no
 * servidor. */
export function escolherOpcao(cor: 'w' | 'b', peca: Peca, parte: ParteDaPeca, opcao: string): Promise<void> {
  const daPeca = { ...estado.porCor[cor][peca] }
  if (opcao === parte.opcoes[0]) delete daPeca[parte.parte]
  else daPeca[parte.parte] = opcao
  // a habilidade escolhida num bloco sai do outro em que estava (o servidor faz o mesmo)
  if (numeroDoBloco(parte.parte) > 0 && opcao !== parte.opcoes[0]) {
    for (const outro of BLOCOS_DE_HABILIDADE) if (outro !== parte.parte && daPeca[outro] === opcao) delete daPeca[outro]
  }
  const escolhas = { ...estado.porCor[cor] }
  if (Object.keys(daPeca).length > 0) escolhas[peca] = daPeca
  else delete escolhas[peca]
  mudarEstado({ ...estado, porCor: { ...estado.porCor, [cor]: escolhas } })

  const salvar = fila.then(() => salvarEscolhaDaPeca(cor, peca, parte.parte, opcao))
  fila = salvar.catch(() => undefined)
  return salvar.then(
    () => undefined,
    async (erro: unknown) => {
      // o servidor não aceitou: volta ao que está na conta
      await carregarPersonalizacao()
      throw erro
    },
  )
}

/** Compra o item na Loja; devolve o saldo novo. */
export async function comprarItem(item: string): Promise<number> {
  const resposta = await comprarNaLoja(item)
  mudarEstado({ ...estado, itens: resposta.itens, pagos: resposta.pagos ?? estado.pagos })
  return resposta.oticoins
}
