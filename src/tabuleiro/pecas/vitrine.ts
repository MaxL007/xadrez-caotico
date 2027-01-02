import * as THREE from 'three'
import { emblemaDaHabilidade, emblemaDoBloco } from './emblemas'
import { noMedalhao } from './medalhao'
import { cajadoDoModelo, equipamentoSozinho, vestirPeca, type VitrineDaPeca } from './equipamentos'
import { ARMAS_DA_TORRE, criarMarreta, parDeMartelos } from '../combate/marreta'
import { atualizarDedos } from './dedos'
import { atualizarCapas } from './capa'
import { materiaisDaPeca } from './materiais'
import { buildPecaRPG, modelosRPG, mostrarEspadaRPG } from './modelosRPG'
import { moverLivro } from './livroFlutuante'

// A peça sozinha da vitrine da Personalização e o equipamento sozinho dos expositores (Personalização e Loja).

/** A peça sozinha, vestida, pra vitrine da Personalização: o peão com a espada na mão e a torre com a arma nas costas,
 * como no tabuleiro, na cor escolhida (as brancas ou as pretas). Null enquanto os modelos não chegaram. */
export function montarVitrine(tipo: string, escolhas: Record<string, string>, cor: 'w' | 'b' = 'w'): VitrineDaPeca | null {
  const modelo = modelosRPG[tipo]
  if (!modelo) return null
  const grupo = buildPecaRPG(modelo, cor)
  vestirPeca(grupo, tipo, escolhas, materiaisDaPeca(cor))
  mostrarEspadaRPG(grupo, true)
  const mixer = grupo.userData.mixer as THREE.AnimationMixer
  return {
    grupo,
    atualizar(delta) {
      mixer.update(delta)
      // o livro de magia do bispo flutuando ao lado dele
      moverLivro(grupo, performance.now())
      // os dedos seguem o clipe e a arma na mão (dedos.ts)
      atualizarDedos([grupo], delta)
      // a capa balança com a peça girando na vitrine
      atualizarCapas([grupo], delta)
    },
  }
}

/** O equipamento sozinho, pro expositor da Personalização: a marreta vem de criarMarreta, a katana e os cajados de
 * sempre são recortados do próprio modelo, e o resto é montado em código. */
export function montarExpositor(tipo: string, parte: string, opcao: string, cor: 'w' | 'b' = 'w'): THREE.Object3D | null {
  // as armas de sempre da torre vêm de criarMarreta; as do arsenal (a Espada Antiga, o Escudo, a Âncora) seguem pro
  // equipamentoSozinho, como as das outras peças (antes, ficavam sem nada no expositor: visto pelo usuário, 2/1/2027)
  if (parte === 'arma' && tipo === 'r' && opcao === 'martelos') return parDeMartelos(cor)
  if (parte === 'arma' && tipo === 'r' && ARMAS_DA_TORRE.includes(opcao)) return criarMarreta(cor, opcao)
  // a habilidade especial aparece como o símbolo dela, e o bloco como as placas, num medalhão claro (no fundo escuro dos
  // cartões, o aço do símbolo sumia)
  if (parte === 'golpe') {
    const simbolo = emblemaDaHabilidade(opcao)
    return simbolo && noMedalhao(simbolo)
  }
  if (parte === 'bloco') return noMedalhao(emblemaDoBloco(Number(opcao)))
  const modelo = modelosRPG[tipo]
  // o cajado vem do modelo; a katana é feita em código (equipamentoSozinho)
  if (parte === 'arma' && modelo && opcao === 'cajado') return cajadoDoModelo(buildPecaRPG(modelo, cor), tipo)
  return equipamentoSozinho(tipo, parte, opcao, materiaisDaPeca(cor))
}
