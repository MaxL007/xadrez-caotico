import * as THREE from 'three'
import { reflexoDoAmbiente } from '../cena/reflexoDoAmbiente'
import { criarExpositor, desenharNoExpositor, noSuporte } from './expositor'
import { montarExpositor } from './vitrine'

// O retrato parado de um expositor da Loja (o pedestal com o símbolo da habilidade, ou com a arma), pra mostrar o mesmo
// desenho fora dela: a escolha do golpe na captura (pedido do usuário, 9/12: os símbolos da escolha são os da Loja).
// Cada retrato é desenhado uma vez, num renderizador à parte que é desligado logo depois, e fica guardado como imagem.

export interface ItemDoRetrato {
  /** Por onde quem pediu acha o retrato na resposta. */
  id: string
  tipo: string
  parte: 'golpe' | 'arma'
  opcao: string
  cor: 'w' | 'b'
}

/** Em pixels: o retrato aparece com uns 64 px, e o celular tem até 3 pixels por ponto. */
const TAMANHO = 192
/** A arma parada fica de três quartos, como no meio do giro da Loja (de frente, a lança e o cetro viram um risco). O
 * símbolo da habilidade fica de frente, como foi desenhado. */
const GIRO_DA_ARMA = -0.6
const guardados = new Map<string, string>()
const chave = (item: ItemDoRetrato) => `${item.parte === 'golpe' ? '' : item.cor}:${item.tipo}:${item.parte}:${item.opcao}`

/** Os retratos que já estão guardados, sem desenhar nada. */
export function retratosGuardados(itens: ItemDoRetrato[]): Record<string, string> {
  const retratos: Record<string, string> = {}
  for (const item of itens) {
    const guardado = guardados.get(chave(item))
    if (guardado) retratos[item.id] = guardado
  }
  return retratos
}

/** Os retratos dos itens (imagens PNG em data URL), desenhando os que faltam. Sem WebGL, ou se o equipamento não monta
 * (os modelos ainda não chegaram), o item fica fora da resposta e quem pediu mostra outra coisa. */
export function retratosDoExpositor(itens: ItemDoRetrato[]): Record<string, string> {
  const retratos = retratosGuardados(itens)
  const faltam = itens.filter((item) => !retratos[item.id])
  if (faltam.length === 0) return retratos
  let renderer: THREE.WebGLRenderer | null = null
  let desligarReflexo: (() => void) | undefined
  try {
    // as mesmas regras do desenho da Loja (PainelLoja, usePalco): o fundo transparente, as cores e o reflexo
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(1)
    renderer.setSize(TAMANHO, TAMANHO, false)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.setClearColor(0x000000, 0)
    const reflexo = reflexoDoAmbiente(renderer)
    desligarReflexo = reflexo.desligar
    const expositor = criarExpositor(reflexo.textura)
    for (const item of faltam) {
      const equipamento = montarExpositor(item.tipo, item.parte, item.opcao, item.cor)
      if (!equipamento) continue
      const suporte = noSuporte(equipamento)
      if (item.parte === 'arma') suporte.rotation.y = GIRO_DA_ARMA
      expositor.cena.add(suporte)
      desenharNoExpositor(renderer, expositor, suporte, [suporte], [0, 0, TAMANHO, TAMANHO])
      const imagem = renderer.domElement.toDataURL('image/png')
      // os materiais e as geometrias são os das peças (divididos): saem da cena sem `dispose`, como na Loja
      expositor.cena.remove(suporte)
      guardados.set(chave(item), imagem)
      retratos[item.id] = imagem
    }
  } catch {
    // sem WebGL: quem pediu fica com o que tinha
  } finally {
    desligarReflexo?.()
    renderer?.dispose()
    renderer?.forceContextLoss()
  }
  return retratos
}
