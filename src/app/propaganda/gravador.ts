import { somParaGravar } from '../../som/sons'
import type { Formato } from './roteiro'
import type { QuadroDaPropaganda } from './tipos'

// O gravador do vídeo de propaganda: junta, a cada quadro do tabuleiro, o desenho 3D, as linhas de foco, o quadro de
// impacto e a vinheta (o que a tela do jogo mostra por cima do 3D) numa tela 2D do tamanho do vídeo, põe as legendas e
// a tela final por cima e grava essa tela com o som do jogo (MediaRecorder). Entre as tomadas a gravação fica pausada:
// o vídeo sai com os cortes secos, sem o tempo de montar cada cena.

/** O que aparece por cima do jogo: a legenda e, embaixo dela, o nome da habilidade ou da arma. */
export interface Legenda {
  texto: string
  nome?: string
}

/** Os textos da tela final. */
export interface TextosDaTelaFinal {
  titulo: string
  chamada: string
  endereco: string
}

export interface Gravador {
  /** A tela do vídeo: também é a que o painel mostra, ao vivo. */
  tela: HTMLCanvasElement
  /** Junta o quadro que o tabuleiro acabou de desenhar. */
  quadro(quadro: QuadroDaPropaganda): void
  legenda(legenda: Legenda | null): void
  /** A tela final, a partir do instante `desde` (performance.now); null tira. */
  telaFinal(desde: number | null): void
  /** Grava (a primeira vez começa; depois, continua de onde pausou), com o som entrando em 50 ms. */
  continuar(): void
  /** O som sai em 60 ms e a gravação pausa. */
  pausar(): Promise<void>
  /** Termina e devolve o vídeo. */
  terminar(): Promise<{ video: Blob; extensao: 'mp4' | 'webm' }>
  descartar(): void
}

const QUADROS_POR_SEGUNDO = 30

/** O MP4 (H.264 e AAC) quando o navegador grava nele (o Chrome novo grava): é o que as redes e as lojas aceitam sem
 * converter. Senão, o WebM. */
function escolherOFormato(): { mime: string; extensao: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null
  const candidatos: [string, 'mp4' | 'webm'][] = [
    ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'],
    ['video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'mp4'],
    ['video/mp4;codecs=avc1,mp4a.40.2', 'mp4'],
    ['video/mp4', 'mp4'],
    ['video/webm;codecs=vp9,opus', 'webm'],
    ['video/webm;codecs=vp8,opus', 'webm'],
    ['video/webm', 'webm'],
  ]
  for (const [mime, extensao] of candidatos) if (MediaRecorder.isTypeSupported(mime)) return { mime, extensao }
  return null
}

/** O navegador sabe gravar o vídeo (o MediaRecorder com algum formato e a cópia da tela). */
export const sabeGravar = () => escolherOFormato() !== null && typeof HTMLCanvasElement.prototype.captureStream === 'function'

const suave = (u: number) => {
  const x = Math.min(1, Math.max(0, u))
  return x * x * (3 - 2 * x)
}
/** O estalo de entrada: passa um pouco do ponto e volta. */
const comEstalo = (u: number) => {
  const x = Math.min(1, Math.max(0, u))
  const c = 1.7
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2
}

function quebrarEmLinhas(ctx: CanvasRenderingContext2D, texto: string, largura: number): string[] {
  const linhas: string[] = []
  let linha = ''
  for (const palavra of texto.split(' ')) {
    const tentativa = linha ? `${linha} ${palavra}` : palavra
    if (linha && ctx.measureText(tentativa).width > largura) {
      linhas.push(linha)
      linha = palavra
    } else linha = tentativa
  }
  if (linha) linhas.push(linha)
  return linhas
}

function retanguloRedondo(ctx: CanvasRenderingContext2D, x: number, y: number, largura: number, altura: number, raio: number) {
  ctx.beginPath()
  ctx.moveTo(x + raio, y)
  ctx.arcTo(x + largura, y, x + largura, y + altura, raio)
  ctx.arcTo(x + largura, y + altura, x, y + altura, raio)
  ctx.arcTo(x, y + altura, x, y, raio)
  ctx.arcTo(x, y, x + largura, y, raio)
  ctx.closePath()
}

/** O texto grande do jogo: o creme com o contorno escuro e a sombra, que se lê em cima de qualquer cena. */
function textoComContorno(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, escala: number, cor = '#fff4dc') {
  ctx.lineJoin = 'round'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
  ctx.shadowBlur = 22 * escala
  ctx.strokeStyle = '#1c120a'
  ctx.lineWidth = 14 * escala
  ctx.strokeText(texto, x, y)
  ctx.shadowBlur = 0
  ctx.fillStyle = cor
  ctx.fillText(texto, x, y)
}

/** O botão dourado do jogo (o "Novo jogo"), com o texto escuro. */
function placaDourada(ctx: CanvasRenderingContext2D, texto: string, x: number, y: number, tamanhoDaLetra: number, escala: number) {
  ctx.font = `700 ${tamanhoDaLetra}px Sora, system-ui, sans-serif`
  const largura = ctx.measureText(texto).width + tamanhoDaLetra * 1.3
  const altura = tamanhoDaLetra * 1.75
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
  ctx.shadowBlur = 18 * escala
  const ouro = ctx.createLinearGradient(x - largura / 2, 0, x + largura / 2, 0)
  ouro.addColorStop(0, '#c9a24a')
  ouro.addColorStop(1, '#e6c675')
  ctx.fillStyle = ouro
  retanguloRedondo(ctx, x - largura / 2, y - altura / 2, largura, altura, altura / 2)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.lineWidth = 3 * escala
  ctx.strokeStyle = '#f5e6c8'
  ctx.stroke()
  ctx.fillStyle = '#1c120a'
  ctx.fillText(texto, x, y + tamanhoDaLetra * 0.05)
}

export function criarGravador(formato: Formato, textosDoFim: TextosDaTelaFinal, moeda: HTMLImageElement | null): Gravador {
  const { largura, altura } = formato
  const emPe = altura > largura
  // a medida das letras: 1 no 1080 (o lado menor), 2/3 no 720
  const escala = Math.min(largura, altura) / 1080
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  const ctx = tela.getContext('2d', { alpha: false })!
  ctx.fillStyle = '#120b06'
  ctx.fillRect(0, 0, largura, altura)

  let legendaAtual: Legenda | null = null
  let legendaDesde = 0
  let fimDesde: number | null = null
  let vinheta = 0
  let ultimoQuadro = performance.now()
  let ultimoPedido = -Infinity

  // a gravação: o vídeo é a tela (um quadro a cada pedido) e o som, a cópia da saída do jogo
  const escolhido = escolherOFormato()
  const trilhaDoVideo = tela.captureStream(0).getVideoTracks()[0] as CanvasCaptureMediaStreamTrack
  const som = somParaGravar()
  if (som) som.volume.gain.value = 0
  const fluxo = new MediaStream(som ? [trilhaDoVideo, som.trilha] : [trilhaDoVideo])
  const pedacos: Blob[] = []
  const gravacao = escolhido
    ? new MediaRecorder(fluxo, { mimeType: escolhido.mime, videoBitsPerSecond: Math.round(14_000_000 * escala * escala), audioBitsPerSecond: 192_000 })
    : null
  if (gravacao) gravacao.ondataavailable = (e) => e.data.size > 0 && pedacos.push(e.data)

  function desenharLegenda(agora: number, opacidade: number) {
    if (!legendaAtual || opacidade <= 0) return
    const u = (agora - legendaDesde) / 220
    const alfa = opacidade * suave(u * 1.4)
    if (alfa <= 0) return
    const tamanho = (emPe ? 82 : 68) * escala
    ctx.font = `800 ${tamanho}px Sora, system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const linhas = quebrarEmLinhas(ctx, legendaAtual.texto, largura * (emPe ? 0.84 : 0.7))
    const entre = tamanho * 1.14
    // em pé, abaixo da faixa de cima que os aplicativos cobrem (14%); deitado, no alto, dentro da margem segura
    const topo = altura * (emPe ? 0.16 : 0.09) + tamanho / 2
    const meio = topo + ((linhas.length - 1) * entre) / 2
    ctx.save()
    ctx.globalAlpha = alfa
    const s = 0.9 + 0.1 * comEstalo(u)
    ctx.translate(largura / 2, meio)
    ctx.scale(s, s)
    ctx.translate(-largura / 2, -meio)
    linhas.forEach((linha, i) => textoComContorno(ctx, linha, largura / 2, topo + i * entre, escala))
    if (legendaAtual.nome) {
      const y = topo + (linhas.length - 1) * entre + tamanho * 0.6 + 44 * escala
      placaDourada(ctx, legendaAtual.nome, largura / 2, y, 38 * escala, escala)
    }
    ctx.restore()
  }

  function desenharTelaFinal(agora: number) {
    if (fimDesde === null) return 0
    const u = agora - fimDesde
    const escuro = suave(u / 450)
    ctx.fillStyle = `rgba(14, 8, 4, ${(0.68 * escuro).toFixed(3)})`
    ctx.fillRect(0, 0, largura, altura)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const x = largura / 2
    // as alturas de cada parte: em pé, tudo no meio de cima (fora das faixas que os aplicativos cobrem)
    const y = emPe ? { moeda: 0.31, titulo: 0.435, chamada: 0.515, endereco: 0.585 } : { moeda: 0.29, titulo: 0.53, chamada: 0.68, endereco: 0.8 }
    // a óticoin girando (a fileira de 32 quadros do giro, 2,4 s a volta), com o estalo de entrada
    if (moeda && moeda.naturalHeight > 0) {
      const entra = comEstalo((u - 150) / 380)
      if (u > 150) {
        const lado = (emPe ? 330 : 260) * escala * entra
        const quadros = Math.max(1, Math.round(moeda.naturalWidth / moeda.naturalHeight))
        const quadro = Math.floor(((agora % 2400) / 2400) * quadros) % quadros
        const q = moeda.naturalHeight
        ctx.save()
        ctx.globalAlpha = Math.min(1, (u - 150) / 200)
        ctx.shadowColor = 'rgba(230, 198, 117, 0.55)'
        ctx.shadowBlur = 50 * escala
        // a moeda fica 2,3% abaixo do meio nas imagens dela (ver .oticoin, em index.css)
        ctx.drawImage(moeda, quadro * q, 0, q, q, x - lado / 2, altura * y.moeda - lado / 2 - lado * 0.023, lado, lado)
        ctx.restore()
      }
    }
    const aparece = (desde: number) => suave((u - desde) / 260)
    ctx.save()
    ctx.globalAlpha = aparece(320)
    ctx.font = `800 ${(emPe ? 116 : 104) * escala}px Sora, system-ui, sans-serif`
    textoComContorno(ctx, textosDoFim.titulo, x, altura * y.titulo, escala, '#f5e6c8')
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = aparece(520)
    const pulso = 1 + 0.035 * Math.sin(Math.max(0, u - 520) / 170)
    ctx.translate(x, altura * y.chamada)
    ctx.scale(pulso, pulso)
    placaDourada(ctx, textosDoFim.chamada, 0, 0, 58 * escala, escala)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = aparece(700)
    ctx.font = `600 ${38 * escala}px Inter, system-ui, sans-serif`
    textoComContorno(ctx, textosDoFim.endereco, x, altura * y.endereco, escala * 0.6, '#e9dcc0')
    ctx.restore()
    return escuro
  }

  return {
    tela,
    quadro({ tela: desenho, foco, filtro, vinheta: vinhetaDaLuta }) {
      const agora = performance.now()
      const passou = Math.min(100, agora - ultimoQuadro)
      ultimoQuadro = agora
      // o 3D, cobrindo o vídeo (o desenho já tem o tamanho dele; se não tiver, corta as sobras)
      const s = Math.max(largura / desenho.width, altura / desenho.height)
      const l = desenho.width * s
      const a = desenho.height * s
      ctx.filter = filtro || 'none'
      ctx.drawImage(desenho, (largura - l) / 2, (altura - a) / 2, l, a)
      ctx.filter = 'none'
      if (foco.width > 0 && foco.height > 0) ctx.drawImage(foco, 0, 0, largura, altura)
      // a vinheta da luta, como a da tela (Vinheta.tsx): a elipse do canto, escurecendo de 46% pra fora
      const alvo = vinhetaDaLuta === null ? 0 : 0.3 + 0.3 * vinhetaDaLuta
      vinheta += (alvo - vinheta) * Math.min(1, passou / 250)
      if (vinheta > 0.01) {
        ctx.save()
        ctx.translate(largura / 2, altura / 2)
        ctx.scale(largura / 2, altura / 2)
        const borda = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2)
        borda.addColorStop(0.46, 'rgba(8, 4, 2, 0)')
        borda.addColorStop(1, `rgba(8, 4, 2, ${vinheta.toFixed(3)})`)
        ctx.fillStyle = borda
        ctx.fillRect(-1, -1, 2, 2)
        ctx.restore()
      }
      const escuroDoFim = desenharTelaFinal(agora)
      desenharLegenda(agora, 1 - escuroDoFim)
      // um quadro do vídeo a cada 1/30 s, só gravando
      if (gravacao?.state === 'recording' && agora - ultimoPedido >= 1000 / QUADROS_POR_SEGUNDO - 4) {
        ultimoPedido = agora
        trilhaDoVideo.requestFrame()
      }
    },
    legenda(legenda) {
      if (legenda?.texto !== legendaAtual?.texto || legenda?.nome !== legendaAtual?.nome) legendaDesde = performance.now()
      legendaAtual = legenda
    },
    telaFinal(desde) {
      fimDesde = desde
    },
    continuar() {
      if (!gravacao) return
      if (som) {
        const t = som.contexto.currentTime
        som.volume.gain.cancelScheduledValues(t)
        som.volume.gain.setValueAtTime(0, t)
        som.volume.gain.linearRampToValueAtTime(1, t + 0.05)
      }
      if (gravacao.state === 'inactive') gravacao.start(1000)
      else if (gravacao.state === 'paused') gravacao.resume()
      // o primeiro quadro da tomada sai já no próximo desenho
      ultimoPedido = -Infinity
    },
    async pausar() {
      if (!gravacao || gravacao.state !== 'recording') return
      if (som) {
        const t = som.contexto.currentTime
        som.volume.gain.cancelScheduledValues(t)
        som.volume.gain.setValueAtTime(som.volume.gain.value, t)
        som.volume.gain.linearRampToValueAtTime(0, t + 0.06)
      }
      await new Promise((pronto) => window.setTimeout(pronto, 60))
      if (gravacao.state === 'recording') gravacao.pause()
    },
    terminar() {
      return new Promise((pronto, falhou) => {
        if (!gravacao || !escolhido || gravacao.state === 'inactive') {
          falhou(new Error('nada gravado'))
          return
        }
        gravacao.onstop = () => pronto({ video: new Blob(pedacos, { type: gravacao.mimeType || escolhido.mime }), extensao: escolhido.extensao })
        gravacao.stop()
      })
    },
    descartar() {
      if (gravacao && gravacao.state !== 'inactive') gravacao.stop()
      trilhaDoVideo.stop()
      som?.volume.disconnect()
    },
  }
}
