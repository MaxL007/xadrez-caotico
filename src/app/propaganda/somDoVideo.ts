import { ouvirSons, somDoTrecho, type EventoDeSom } from '../../som/sons'

// Só no desenvolvimento: o som do vídeo gravado quadro a quadro (testes/video-propaganda.mjs). Sem placa de vídeo, cada
// quadro leva mais que o tempo dele, e o relógio da página fica parado entre um quadro e outro: o som ao vivo sairia
// descolado da imagem. Os sons que o jogo pede ficam anotados, e no fim cada trecho gravado é tocado de novo fora do
// tempo (`somDoTrecho`) e os trechos são juntados num WAV, com a entrada e a saída de cada corte como no gravador.

/** A entrada e a saída do som em cada corte (s), as mesmas do gravador. */
const ENTRADA_S = 0.05
const SAIDA_S = 0.06

/** Um trecho gravado: do primeiro quadro (performance.now) até `ate`. */
interface Trecho {
  de: number
  ate: number
}

function juntar(trechos: AudioBuffer[]): AudioBuffer {
  const taxa = trechos[0]?.sampleRate ?? 48000
  const total = trechos.reduce((soma, t) => soma + t.length, 0)
  const tudo = new AudioBuffer({ numberOfChannels: 2, length: Math.max(1, total), sampleRate: taxa })
  let onde = 0
  for (const trecho of trechos) {
    const entrada = Math.round(ENTRADA_S * taxa)
    const saida = Math.round(SAIDA_S * taxa)
    for (let canal = 0; canal < 2; canal++) {
      const dados = trecho.getChannelData(canal).slice()
      for (let i = 0; i < Math.min(entrada, dados.length); i++) dados[i] *= i / entrada
      for (let i = 0; i < Math.min(saida, dados.length); i++) dados[dados.length - 1 - i] *= i / saida
      tudo.copyToChannel(dados, canal, onde)
    }
    onde += trecho.length
  }
  return tudo
}

/** O WAV (PCM de 16 bits) em base64, pra sair da página. */
function wavEmBase64(som: AudioBuffer): string {
  const canais = som.numberOfChannels
  const bytes = new Uint8Array(44 + som.length * canais * 2)
  const vista = new DataView(bytes.buffer)
  const texto = (onde: number, s: string) => [...s].forEach((c, i) => vista.setUint8(onde + i, c.charCodeAt(0)))
  texto(0, 'RIFF')
  vista.setUint32(4, bytes.length - 8, true)
  texto(8, 'WAVE')
  texto(12, 'fmt ')
  vista.setUint32(16, 16, true)
  vista.setUint16(20, 1, true)
  vista.setUint16(22, canais, true)
  vista.setUint32(24, som.sampleRate, true)
  vista.setUint32(28, som.sampleRate * canais * 2, true)
  vista.setUint16(32, canais * 2, true)
  vista.setUint16(34, 16, true)
  texto(36, 'data')
  vista.setUint32(40, som.length * canais * 2, true)
  const dados = Array.from({ length: canais }, (_, c) => som.getChannelData(c))
  let onde = 44
  for (let i = 0; i < som.length; i++) {
    for (let c = 0; c < canais; c++) {
      const x = Math.max(-1, Math.min(1, dados[c][i]))
      vista.setInt16(onde, x < 0 ? x * 0x8000 : x * 0x7fff, true)
      onde += 2
    }
  }
  let binario = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binario)
}

/** Começa a anotar os sons e deixa `window.__somDoVideo(trechos)`, que devolve o WAV dos trechos em base64. */
export function anotarSonsDoVideo() {
  const eventos: EventoDeSom[] = []
  ouvirSons((evento) => eventos.push(evento))
  ;(window as unknown as { __somDoVideo?: (trechos: Trecho[]) => Promise<string> }).__somDoVideo = async (trechos) => {
    const pedacos: AudioBuffer[] = []
    for (const { de, ate } of trechos) pedacos.push(await somDoTrecho(eventos, de, ate))
    return wavEmBase64(juntar(pedacos))
  }
}
