// O vídeo de uma habilidade, pra conferir antes de publicar (pedido do usuário, 18/12): a captura inteira, na vista de
// jogo de sempre (o enquadramento automático da luta), no celular em pé (720 × 1280), com o som do jogo. Sem placa de
// vídeo cada quadro leva mais que o tempo dele, então é gravado quadro a quadro, como o da propaganda
// (video-propaganda.mjs): o relógio da página fica parado e anda 32 ms por quadro, cada quadro desenhado vira uma
// imagem, e o vídeo sai a 31,25 quadros por segundo. Os sons pedidos ficam anotados e são tocados de novo fora do tempo
// (`__somDoVideo`, app/propaganda/somDoVideo.ts). O ffmpeg junta num MP4 (H.264 e AAC) em testes/saidas/habilidades,
// com uma folha de quadros (um a cada meio segundo).
//
//   HABILIDADE=as node testes/video-habilidade.mjs          # a cena dela em CENAS
//   CENA='{"pgn":"1. e4 d5","de":"e4","para":"d5","vestir":{"p":{"golpe":"as"}}}' NOME=as-teste ...
//   IMPRIMIR=1 ...                                          # também no log, em base64 (o CI não guarda os arquivos)
//   QUALIDADE=alta ...                                      # a qualidade do jogo (a média, a de sempre)
import { createRequire } from 'module'
import { spawn, spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const SAIDA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'saidas', 'habilidades')
fs.mkdirSync(SAIDA, { recursive: true })
const SITE = 'http://127.0.0.1:5184/xadrez-caotico/'
const IMPRIMIR = process.env.IMPRIMIR === '1'
const QUALIDADE = process.env.QUALIDADE ?? 'media'
/** A cena de cada habilidade: a posição (o lance de quem joga, de brancas, por último), a captura e o que a peça veste. */
const CENAS = {
  // o peão branco no meio do tabuleiro cheio: os seis jogadores de cada lado e o bloqueio duplo
  as: { pgn: '1. e4 d5', de: 'e4', para: 'd5', vestir: { p: { golpe: 'as' } } },
  coliseu: { pgn: '1. a4 h5 2. a5 h4 3. a6 bxa6', de: 'a1', para: 'a6', vestir: { r: { arma: 'marreta', golpe: 'coliseu' } } },
  presenca: { pgn: '1. e4 e5 2. Ke2 d5 3. Ke3 dxe4', de: 'e3', para: 'e4', vestir: { k: { golpe: 'presenca' } } },
  // o peão branco no meio do tabuleiro: a palma gigante cobrindo boa parte dele
  palma: { pgn: '1. e4 d5', de: 'e4', para: 'd5', vestir: { p: { golpe: 'palma' } } },
}
const HABILIDADE = process.env.HABILIDADE ?? 'as'
const CENA = process.env.CENA ? JSON.parse(process.env.CENA) : CENAS[HABILIDADE]
if (!CENA) throw new Error(`sem a cena de ${HABILIDADE}: ponha em CENAS ou passe CENA`)
const NOME = process.env.NOME ?? `habilidade-${HABILIDADE}`
const PASSO = 16
const QUADRO = 32
const QUADROS_POR_SEGUNDO = 1000 / QUADRO
/** Antes do lance (o tabuleiro parado) e depois de a captura acabar (a peça chegando em casa). */
const ANTES = 600
const DEPOIS = 1500
const MAXIMO = 40000

const comeco = Date.now()
const relogio = () => `${((Date.now() - comeco) / 60000).toFixed(1)} min`

// o ffmpeg: no CI, instalado enquanto a página carrega
const temFfmpeg = () => !spawnSync('ffmpeg', ['-version']).error
const ffmpegPronto = temFfmpeg()
  ? Promise.resolve(true)
  : new Promise((pronto) => {
      console.log('instalando o ffmpeg')
      const p = spawn('bash', ['-c', 'sudo apt-get update -qq && sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq ffmpeg > /dev/null'], { stdio: 'inherit' })
      p.on('exit', () => pronto(temFfmpeg()))
    })

function imprimir(rotulo, arquivo, base64) {
  const PEDACO = 8000
  const n = Math.ceil(base64.length / PEDACO)
  for (let i = 0; i < n; i++) console.log(`${rotulo} ${arquivo} ${i + 1}/${n} ${base64.slice(i * PEDACO, (i + 1) * PEDACO)}`)
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const contexto = await browser.newContext({ viewport: { width: 720, height: 1280 } })
await contexto.clock.install()
const page = await contexto.newPage()
page.setDefaultTimeout(240000)
page.on('pageerror', (e) => console.log('ERRO:', e.message.slice(0, 300)))
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text().slice(0, 300)))
await page.addInitScript((qualidade) => localStorage.setItem('xadrez:config', JSON.stringify({ qualidade, qualidadeEscolhida: true, som: true, ambiente: false })), QUALIDADE)
await page.goto(SITE, { waitUntil: 'load', timeout: 240000 })
await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { timeout: 240000, polling: 500 })
// o toque que destrava o som
await page.mouse.click(5, 5)
await page.evaluate(() => {
  window.__semDesenho = true
  window.__quadroAQuadro = true
})
// o relógio falso pode estar à frente do de verdade depois de carregar: tenta pausar cada vez mais adiante
for (let margem = 3000; ; margem *= 2) {
  try {
    await page.clock.pauseAt(Math.max(Date.now(), await page.evaluate(() => Date.now())) + margem)
    break
  } catch (e) {
    if (margem > 400000) throw e
  }
}
const h = (fn, ...args) => page.evaluate(({ fn, args }) => window.__xadrez[fn](...args), { fn, args })
async function andarAte(condicao, maximo, oQue) {
  let decorrido = 0
  while (!(await page.evaluate(condicao))) {
    await page.clock.runFor(48)
    decorrido += 48
    if (decorrido % 960 === 0) await page.waitForTimeout(30)
    if (decorrido > maximo) throw new Error(`${oQue}: não aconteceu em ${maximo} ms`)
  }
}
// os modelos das peças (sem eles, o tabuleiro fica com as peças geométricas) e a preparação dos efeitos
await andarAte(() => window.__xadrez.paginaSossegada(), 180000, 'os modelos e os efeitos')
console.log(relogio(), 'jogo pronto')
await h('vestirParaTeste', CENA.vestir)
await h('carregarTeste', CENA.pgn, CENA.cor ?? 'w', 'facil')
await andarAte(() => !window.__xadrez.ocupado(), 90000, 'a posição')
// a câmera chega na vista de jogo
await page.clock.runFor(2500)
await h('anotarSonsDoVideo')
console.log(relogio(), `gravando ${NOME}: ${CENA.pgn}, ${CENA.de}x${CENA.para}, ${JSON.stringify(CENA.vestir)}`)

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), `${NOME}-`))
let quadros = 0
let de = null
let jogou = false
let andou = false
let acabouEm = null
async function gravarQuadro() {
  await page.clock.runFor(PASSO)
  await page.evaluate(() => (window.__semDesenho = false))
  await page.clock.runFor(PASSO)
  const agora = await page.evaluate(() => performance.now())
  const jpg = await page.screenshot({ type: 'jpeg', quality: 90 })
  await page.evaluate(() => (window.__semDesenho = true))
  de ??= agora
  quadros++
  fs.writeFileSync(path.join(pasta, `${String(quadros).padStart(5, '0')}.jpg`), jpg)
  if (quadros % 60 === 0) console.log(relogio(), `${quadros} quadros (${(quadros / QUADROS_POR_SEGUNDO).toFixed(1)} s)`)
}
while (quadros * QUADRO < MAXIMO) {
  if (!jogou && quadros * QUADRO >= ANTES) {
    jogou = true
    await h('jogar', CENA.de, CENA.para)
  }
  await gravarQuadro()
  if (!jogou) continue
  const andando = await h('lanceAndando')
  if (andando) andou = true
  if (andou && !andando && acabouEm === null) acabouEm = quadros
  if (acabouEm !== null && (quadros - acabouEm) * QUADRO >= DEPOIS) break
}
if (!andou) console.log('ERRO: o lance não começou')
if (acabouEm === null) console.log(`ERRO: a captura não terminou em ${MAXIMO / 1000} s`)
const segundos = quadros / QUADROS_POR_SEGUNDO
console.log(relogio(), `${quadros} quadros (${segundos.toFixed(1)} s), a captura em ${((acabouEm ?? quadros) * QUADRO / 1000).toFixed(1)} s; juntando`)
const sonsPedidos = await page.evaluate(() => [...(window.__sonsTocados ?? [])])
if (sonsPedidos.length) console.log('sons:', sonsPedidos.join(' '))

// o som dos quadros gravados
const wav = path.join(pasta, 'som.wav')
let comSom = false
try {
  const base64 = await page.evaluate((trechos) => window.__somDoVideo(trechos), [{ de, ate: de + quadros * QUADRO }])
  fs.writeFileSync(wav, Buffer.from(base64, 'base64'))
  comSom = true
  const dados = fs.readFileSync(wav)
  const amostras = new Int16Array(dados.buffer, dados.byteOffset + 44, (dados.length - 44) / 2)
  const porSegundo = 48000 * 2
  const rms = []
  let pico = 0
  for (let i = 0; i < amostras.length; i += porSegundo) {
    let soma = 0
    const fim = Math.min(amostras.length, i + porSegundo)
    for (let j = i; j < fim; j++) {
      const x = amostras[j] / 32768
      soma += x * x
      pico = Math.max(pico, Math.abs(x))
    }
    rms.push(Math.round(10 * Math.log10(soma / Math.max(1, fim - i) + 1e-12)))
  }
  console.log(`som: pico ${(20 * Math.log10(pico + 1e-12)).toFixed(1)} dBFS; RMS por segundo ${rms.join(' ')}`)
} catch (falha) {
  console.log('ERRO: o som não saiu, o vídeo vai sem ele:', String(falha).slice(0, 300))
}
await browser.close()
if (!(await ffmpegPronto)) {
  console.log('ERRO: sem o ffmpeg')
  process.exit(1)
}
const mp4 = path.join(SAIDA, `${NOME}.mp4`)
const args = ['-y', '-v', 'error', '-framerate', String(QUADROS_POR_SEGUNDO), '-i', path.join(pasta, '%05d.jpg')]
if (comSom) args.push('-i', wav, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '160k', '-shortest')
args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4)
if (spawnSync('ffmpeg', args, { stdio: 'inherit' }).status !== 0) {
  console.log('ERRO: o ffmpeg falhou')
  process.exit(1)
}
console.log(relogio(), `vídeo ${NOME}.mp4: ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB, ${segundos.toFixed(1)} s`)
// a folha de quadros: um a cada meio segundo, em colunas de 8
const folha = path.join(SAIDA, `${NOME}-folha.jpg`)
const linhas = Math.ceil((segundos * 2) / 8)
spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', mp4, '-vf', `fps=2,scale=135:-2,tile=8x${linhas}`, '-frames:v', '1', '-q:v', '4', folha], { stdio: 'inherit' })
if (IMPRIMIR) {
  if (fs.existsSync(folha)) imprimir('QUADRO', `${NOME}-folha.jpg`, fs.readFileSync(folha).toString('base64'))
  imprimir('VIDEO', `${NOME}.mp4`, fs.readFileSync(mp4).toString('base64'))
}
fs.rmSync(pasta, { recursive: true, force: true })
