import * as THREE from 'three'
import { type OssoSalvo, restaurarOssos } from './ossos'
import { emblemaDaHabilidade, emblemaDoBloco } from './emblemas'
import { cajadoDoModelo, equipamentoSozinho, vestirPeca, type VitrineDaPeca } from './equipamentos'
import { ARMAS_DA_TORRE, criarMarreta, posarComMarreta, POSE_MARRETA_GUARDA, salvarOssosDoGolpe } from '../combate/marreta'
import { materiaisDaPeca } from './materiais'
import { buildPecaRPG, modelosRPG, mostrarEspadaRPG } from './modelosRPG'
import { posarMaoNaBainha } from '../animacoes/maoNaBainha'
import { moverLivro } from './livroFlutuante'

// A peça sozinha da vitrine da Personalização e o equipamento sozinho dos expositores (Personalização e Loja).

/** A peça sozinha, vestida, pra vitrine da Personalização: o peão com a espada na mão, a torre com a arma na pose
 * de guarda do golpe, na cor escolhida (as brancas ou as pretas). Null enquanto os modelos não chegaram. */
export function montarVitrine(tipo: string, escolhas: Record<string, string>, cor: 'w' | 'b' = 'w'): VitrineDaPeca | null {
  const modelo = modelosRPG[tipo]
  if (!modelo) return null
  const grupo = buildPecaRPG(modelo, cor)
  vestirPeca(grupo, tipo, escolhas, materiaisDaPeca(cor))
  mostrarEspadaRPG(grupo, true)
  const mixer = grupo.userData.mixer as THREE.AnimationMixer
  if (tipo !== 'r' || !ARMAS_DA_TORRE.includes(grupo.userData.arma as string)) {
    // o peão com a katana ou a espada apoia a mão esquerda na bainha, como no tabuleiro
    let mao: OssoSalvo[] = []
    return {
      grupo,
      atualizar(delta) {
        restaurarOssos(mao)
        mixer.update(delta)
        mao = posarMaoNaBainha(grupo)
        // o livro de magia do bispo flutuando ao lado dele
        moverLivro(grupo, performance.now())
      },
    }
  }
  const marreta = criarMarreta(cor, grupo.userData.arma as string | undefined)
  marreta.position.set(0, POSE_MARRETA_GUARDA.y, POSE_MARRETA_GUARDA.z)
  marreta.rotation.x = POSE_MARRETA_GUARDA.angulo
  grupo.add(marreta)
  let ossos: OssoSalvo[] = []
  return {
    grupo,
    atualizar(delta) {
      // o clipe só regrava o osso que muda: a pose com a arma é desfeita antes do clipe e refeita depois
      restaurarOssos(ossos)
      mixer.update(delta)
      ossos = salvarOssosDoGolpe(grupo)
      posarComMarreta(grupo, POSE_MARRETA_GUARDA, 1)
    },
  }
}

/** O equipamento sozinho, pro expositor da Personalização: a marreta vem de criarMarreta, a katana e os cajados de
 * sempre são recortados do próprio modelo, e o resto é montado em código. */
export function montarExpositor(tipo: string, parte: string, opcao: string, cor: 'w' | 'b' = 'w'): THREE.Object3D | null {
  if (parte === 'arma' && tipo === 'r') return ARMAS_DA_TORRE.includes(opcao) ? criarMarreta(cor, opcao) : null
  // a habilidade especial aparece como o símbolo dela
  if (parte === 'golpe') return emblemaDaHabilidade(opcao)
  if (parte === 'bloco') return emblemaDoBloco(Number(opcao))
  const modelo = modelosRPG[tipo]
  // o cajado vem do modelo; a katana é feita em código (equipamentoSozinho)
  if (parte === 'arma' && modelo && opcao === 'cajado') return cajadoDoModelo(buildPecaRPG(modelo, cor), tipo)
  return equipamentoSozinho(tipo, parte, opcao, materiaisDaPeca(cor))
}
