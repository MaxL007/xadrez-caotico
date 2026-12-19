import catalogo from '../catalogos/personalizacao.json'
import { ARMADURAS, itemDaCompra, opcaoLiberada, partesDaPeca, personalizacaoAtual, type Peca } from './personalizacao'

// As coleções de armadura (pedido do usuário, 19/12): as partes que formam um conjunto, vistas juntas na peça. Cada
// parte continua sendo uma armadura comum (comprada uma vez pras seis peças e vestida por peça e por cor); a coleção só
// as agrupa, na Personalização (a prévia do conjunto, vestir o que já tem e o caminho pra Loja) e na Loja (as partes
// à venda juntas, e comprar o que falta pelo preço somado, sem desconto). O servidor não lê as coleções.

/** Cada coleção: a opção de cada parte do corpo. */
export const COLECOES = catalogo.colecoes as Record<string, Record<string, string>>
export const NOMES_DAS_COLECOES = Object.keys(COLECOES)

type Estado = ReturnType<typeof personalizacaoAtual>

export interface ParteDaColecao {
  parte: string
  opcao: string
  preco: number
  /** O item da compra ('todas:parte:opção'). */
  item: string
  liberada: boolean
}

/** As partes da coleção na ordem do corpo, com o preço e se a conta já pode vestir cada uma. */
export function partesDaColecao(atual: Estado, peca: Peca, colecao: string): ParteDaColecao[] {
  const daColecao = COLECOES[colecao] ?? {}
  return partesDaPeca(peca)
    .filter(({ parte }) => daColecao[parte])
    .map(({ parte }) => {
      const opcao = daColecao[parte]
      return { parte, opcao, preco: ARMADURAS[`${parte}:${opcao}`] ?? 0, item: itemDaCompra(peca, parte, opcao), liberada: opcaoLiberada(atual, peca, parte, opcao) }
    })
}

/** O que falta pra ter a coleção inteira e quanto custa, somado. */
export function oQueFalta(atual: Estado, peca: Peca, colecao: string) {
  const faltam = partesDaColecao(atual, peca, colecao).filter((parte) => !parte.liberada)
  return { faltam, preco: faltam.reduce((soma, parte) => soma + parte.preco, 0) }
}

/** A coleção de que a armadura faz parte, se faz. */
export function colecaoDaOpcao(parte: string, opcao: string): string | undefined {
  return NOMES_DAS_COLECOES.find((nome) => COLECOES[nome][parte] === opcao)
}

/** O que a peça veste com a coleção inteira por cima do que já usa: pra prévia. */
export const comAColecao = (escolhas: Record<string, string>, colecao: string) => ({ ...escolhas, ...COLECOES[colecao] })
