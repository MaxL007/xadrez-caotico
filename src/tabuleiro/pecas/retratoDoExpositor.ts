import * as THREE from 'three'
import { reflexoDoAmbiente } from '../cena/reflexoDoAmbiente'
import { criarExpositor, desenharNoExpositor, type Expositor, noSuporte } from './expositor'
import { montarExpositor } from './vitrine'

// O retrato parado de um expositor da Loja (o pedestal com o símbolo da habilidade, ou com a arma), pra mostrar o mesmo
// desenho fora dela: a escolha do golpe na captura (pedido do usuário, 9/12: os símbolos da escolha são os da Loja).
// Cada retrato é desenhado uma vez, num renderizador à parte, e fica guardado como imagem. Os da vestimenta de quem joga
// são desenhados com antecedência, com o jogo parado (`agendarRetratos`): desenhados só na hora da pergunta, os
// símbolos demoravam a aparecer (visto pelo usuário, 9/12), porque o primeiro abre o renderizador e prepara os
// programas da placa de vídeo.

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
/** O renderizador à parte fecha um pouco depois do último retrato (os da fila saem um depois do outro). */
const FECHAR_DEPOIS_MS = 1500

const guardados = new Map<string, string>()
/** O símbolo da habilidade é igual nas duas cores; a arma, não. */
const chave =(item: ItemDoRetrato) => `${item.parte === 'golpe' ? '' : item.cor}:${item.tipo}:${item.parte}:${item.opcao}`

interface Desenho {
  renderer: THREE.WebGLRenderer
  expositor: Expositor
  desligarReflexo: () => void
}
let desenho: Desenho | null = null
let fechamento = 0
/** Sem WebGL: não tenta de novo a cada pedido. */
let semWebGL = false

function abrirDesenho(): Desenho | null {
  window.clearTimeout(fechamento)
  fechamento = window.setTimeout(fecharDesenho, FECHAR_DEPOIS_MS)
  if (desenho || semWebGL) return desenho
  try {
    // as mesmas regras do desenho da Loja (PainelLoja, usePalco): o fundo transparente, as cores e o reflexo
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(1)
    renderer.setSize(TAMANHO, TAMANHO, false)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.setClearColor(0x000000, 0)
    const reflexo = reflexoDoAmbiente(renderer)
    desenho = { renderer, expositor: criarExpositor(reflexo.textura), desligarReflexo: reflexo.desligar }
  } catch {
    semWebGL = true
  }
  return desenho
}

function fecharDesenho() {
  if (!desenho) return
  const { renderer, desligarReflexo } = desenho
  desenho = null
  desligarReflexo()
  renderer.dispose()
  renderer.forceContextLoss()
}

/** Desenha e guarda um retrato; null se não deu (sem WebGL, ou o equipamento não montou). */
function desenhar(item: ItemDoRetrato): string | null {
  const guardado = guardados.get(chave(item))
  if (guardado) return guardado
  const aberto = abrirDesenho()
  if (!aberto) return null
  try {
    const equipamento = montarExpositor(item.tipo, item.parte, item.opcao, item.cor)
    if (!equipamento) return null
    const suporte = noSuporte(equipamento)
    if (item.parte === 'arma') suporte.rotation.y = GIRO_DA_ARMA
    aberto.expositor.cena.add(suporte)
    desenharNoExpositor(aberto.renderer, aberto.expositor, suporte, [suporte], [0, 0, TAMANHO, TAMANHO])
    const imagem = aberto.renderer.domElement.toDataURL('image/png')
    // os materiais e as geometrias são os das peças (divididos): saem da cena sem `dispose`, como na Loja
    aberto.expositor.cena.remove(suporte)
    guardados.set(chave(item), imagem)
    return imagem
  } catch {
    return null
  }
}

/** Os retratos que já estão guardados, sem desenhar nada. */
export function retratosGuardados(itens: ItemDoRetrato[]): Record<string, string> {
  const retratos: Record<string, string> = {}
  for (const item of itens) {
    const guardado = guardados.get(chave(item))
    if (guardado) retratos[item.id] = guardado
  }
  return retratos
}

/** Os retratos dos itens (imagens PNG em data URL), desenhando na hora os que faltam. Sem WebGL, ou se o equipamento
 * não monta (os modelos ainda não chegaram), o item fica fora da resposta e quem pediu mostra outra coisa. */
export function retratosDoExpositor(itens: ItemDoRetrato[]): Record<string, string> {
  const retratos: Record<string, string> = {}
  for (const item of itens) {
    const imagem = desenhar(item)
    if (imagem) retratos[item.id] = imagem
  }
  return retratos
}

const fila = new Map<string, ItemDoRetrato>()
let agendado = 0

/** Desenha com antecedência os retratos que a escolha do golpe vai pedir: depois de `esperaMs` com o jogo parado, um
 * por vez, cada um num pedaço de tempo livre, pra não travar a tela. O que já está guardado ou na fila não repete. */
export function agendarRetratos(itens: ItemDoRetrato[], esperaMs = 2500) {
  if (semWebGL) return
  for (const item of itens) if (!guardados.has(chave(item))) fila.set(chave(item), item)
  if (fila.size === 0 || agendado) return
  agendado = window.setTimeout(desenharDaFila, esperaMs)
}

function desenharDaFila() {
  const [proximo] = fila.entries()
  if (!proximo) {
    agendado = 0
    return
  }
  fila.delete(proximo[0])
  // o que não montou (o modelo da peça ainda não tinha chegado) sai da fila e volta no próximo agendamento
  desenhar(proximo[1])
  // o próximo no próximo tempo livre (o navegador que não tem, logo depois do próximo quadro)
  const livre = (window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  agendado = livre ? livre(desenharDaFila, { timeout: 1000 }) : window.setTimeout(desenharDaFila, 50)
}
