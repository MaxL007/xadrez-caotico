// A máquina Mestre (pedido do usuário, 9/12: competir com quem já é profissional): o Stockfish 19, um dos motores de
// xadrez mais fortes do mundo, na versão lite de uma linha só (public/motor, GPL-3; ver o LEIA-ME de lá). Roda num Web
// Worker, fora da tela, e conversa pelo protocolo UCI: a posição em FEN e o tempo de pensar, e ele devolve o lance.
// Os arquivos (uns 1,9 MB) só descem na primeira partida contra ele: ficam fora da lista do service worker, que os
// guarda no aparelho na primeira vez (scripts/aplicativo/sw.js). Sem o motor (sem internet na primeira vez, um
// navegador antigo), a máquina joga como o difícil (engine.ts).

const ARQUIVO = `${import.meta.env.BASE_URL}motor/stockfish-19-lite-single.js`
/** O motor tem esse tempo pra carregar e responder ao `uci`. */
const CARREGAR_MS = 20_000
/** Depois do tempo pedido, ainda espera isso pelo lance; passou, o motor é descartado (e abre de novo no próximo). */
const FOLGA_MS = 4000

let motor: Promise<Worker> | null = null

function abrirMotor(): Promise<Worker> {
  motor ??= new Promise<Worker>((resolve, reject) => {
    const worker = new Worker(ARQUIVO)
    const desistir = (erro: Error) => {
      window.clearTimeout(limite)
      worker.terminate()
      reject(erro)
    }
    const limite = window.setTimeout(() => desistir(new Error('o motor não respondeu')), CARREGAR_MS)
    worker.onerror = () => desistir(new Error('o motor não carregou'))
    worker.onmessage = (evento: MessageEvent) => {
      const linha = String(evento.data)
      if (linha === 'uciok') worker.postMessage('isready')
      else if (linha === 'readyok') {
        window.clearTimeout(limite)
        worker.onmessage = null
        worker.onerror = null
        resolve(worker)
      }
    }
    worker.postMessage('uci')
  }).catch((erro: unknown) => {
    motor = null
    throw erro
  })
  return motor
}

function descartarMotor() {
  const antes = motor
  motor = null
  void antes?.then((worker) => worker.terminate()).catch(() => undefined)
}

/** Uma busca por vez: a seguinte espera a anterior. */
let fila: Promise<unknown> = Promise.resolve()

/** Prepara o motor antes de precisar (no começo da partida contra o Mestre): o primeiro lance não espera o download. */
export function aquecerMestre() {
  void abrirMotor().catch(() => undefined)
}

/** O que o motor achou da posição: o melhor lance (UCI) e a avaliação pro lado que tem a vez, em centipeões (`cp`) ou em
 * lances até o mate (`mate`, negativo se é quem tem a vez que leva). */
export interface BuscaDoMestre {
  melhor: string | null
  cp: number | null
  mate: number | null
}

/** Uma busca na posição `fen`, pensando `ms`. Null se o motor não carregou ou não respondeu. */
function buscar(fen: string, ms: number): Promise<BuscaDoMestre | null> {
  const vez = fila.then(async (): Promise<BuscaDoMestre | null> => {
    const aberto = await abrirMotor().catch(() => null)
    if (!aberto) return null
    const worker: Worker = aberto
    return new Promise<BuscaDoMestre | null>((resolve) => {
      let cp: number | null = null
      let mate: number | null = null
      const parar = window.setTimeout(() => worker.postMessage('stop'), ms + 1000)
      const desistir = window.setTimeout(() => {
        terminar(null)
        // um lance atrasado chegaria na busca seguinte como se fosse dela: o motor vai embora
        descartarMotor()
      }, ms + FOLGA_MS)
      function terminar(busca: BuscaDoMestre | null) {
        window.clearTimeout(parar)
        window.clearTimeout(desistir)
        worker.onmessage = null
        resolve(busca)
      }
      worker.onmessage = (evento: MessageEvent) => {
        const linha = String(evento.data)
        // a avaliação vale a da busca mais funda (a última que chega antes do lance)
        const nota = /^info .*\bscore (cp|mate) (-?\d+)/.exec(linha)
        if (nota) {
          cp = nota[1] === 'cp' ? Number(nota[2]) : null
          mate = nota[1] === 'mate' ? Number(nota[2]) : null
          return
        }
        const achado = /^bestmove (\S+)/.exec(linha)
        if (achado) terminar({ melhor: achado[1] === '(none)' ? null : achado[1], cp, mate })
      }
      worker.postMessage(`position fen ${fen}`)
      worker.postMessage(`go movetime ${Math.max(50, Math.round(ms))}`)
    })
  })
  fila = vez.catch(() => undefined)
  return vez
}

/**
 * O lance do Mestre na posição `fen` (em UCI, como `e2e4` ou `e7e8q`), pensando `ms`. Null se o motor não carregou ou
 * não respondeu: aí quem chamou joga do jeito de sempre.
 */
export const lanceDoMestre = (fen: string, ms: number): Promise<string | null> => buscar(fen, ms).then((busca) => busca?.melhor ?? null)

/** A posição `fen` avaliada pelo Mestre em `ms` (a análise do replay: jogo/analise.ts). */
export const avaliarNoMestre = (fen: string, ms: number): Promise<BuscaDoMestre | null> => buscar(fen, ms)
