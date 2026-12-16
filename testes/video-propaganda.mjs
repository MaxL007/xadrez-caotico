// O vídeo de propaganda (`?propaganda`) gravado quadro a quadro, pra quando não há placa de vídeo (o CI): cada quadro
// leva mais que o tempo dele, então o relógio da página fica parado (clock do Playwright) e só anda quando o script
// manda. Fora das tomadas ele anda sem desenhar (__semDesenho); dentro, a cada 32 ms do jogo, um quadro desenhado vira
// uma imagem, e o vídeo sai a 31,25 quadros por segundo, liso. O som é o do jogo: os sons pedidos ficam anotados e, no
// fim, cada trecho é tocado de novo fora do tempo (`__somDoVideo`, em app/propaganda/somDoVideo.ts). O ffmpeg junta
// tudo num MP4 (H.264 e AAC) em testes/saidas/propaganda, com uma folha de quadros pra conferir.
//
//   node testes/video-propaganda.mjs                      # em pé, em 1080
//   FORMATO=deitado|os-dois EM_720=1 IDIOMA=en ...         # os outros cortes
//   ANCORAS='{"trovao":3438,...}'                         # sem o ensaio (os tempos das capturas já medidos)
//   IMPRIMIR=1 ...                                        # também no log, em base64 (o CI não guarda os arquivos)
//   TOMADAS=trovao,xadrez PARTE=a ...                     # só essas tomadas (o vídeo em partes, pra caber no CI)
import { createRequire } from 'module'
import { spawn, spawnSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const SAIDA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'saidas', 'propaganda')
fs.mkdirSync(SAIDA, { recursive: true })
const SITE = 'http://127.0.0.1:5184/xadrez-caotico/?propaganda'
const FORMATO = process.env.FORMATO ?? 'em-pe'
const EM_720 = process.env.EM_720 === '1'
const IDIOMA = process.env.IDIOMA ?? 'pt-BR'
const IMPRIMIR = process.env.IMPRIMIR === '1'
const ANCORAS = process.env.ANCORAS ? JSON.parse(process.env.ANCORAS) : null
const ENDERECO = process.env.ENDERECO ?? 'maxl007.github.io/xadrez-caotico'
const TOMADAS = process.env.TOMADAS ? process.env.TOMADAS.split(',') : null
const PARTE = process.env.PARTE ? `-parte-${process.env.PARTE}` : ''
const NOME_DO_BOTAO = { 'em-pe': 'Em pé (9:16)', deitado: 'Deitado (16:9)', 'os-dois': 'Os dois' }
const NOME_DO_IDIOMA = { 'pt-BR': 'Português', en: 'Inglês', es: 'Espanhol' }
const SUFIXO = { 'pt-BR': 'pt', en: 'en', es: 'es' }
/** O requestAnimationFrame do relógio parado vem a cada 16 ms; um quadro do vídeo a cada dois. */
const PASSO = 16
const QUADRO = 32
const QUADROS_POR_SEGUNDO = 1000 / QUADRO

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
const contexto = await browser.newContext({ viewport: { width: 1000, height: 1000 } })
await contexto.clock.install()
const page = await contexto.newPage()
page.setDefaultTimeout(240000)
page.on('pageerror', (e) => console.log('ERRO:', e.message.slice(0, 300)))
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text().slice(0, 300)))
await page.goto(SITE, { waitUntil: 'load', timeout: 240000 })
await page.locator('[data-gravar]:not([disabled])').waitFor({ timeout: 300000 })
console.log(relogio(), 'painel pronto')
await page.evaluate(
  ({ endereco, ancoras, tomadas }) => {
    window.__semDesenho = true
    window.__quadroAQuadro = true
    window.__enderecoDoVideo = endereco
    if (ancoras) window.__ancorasDaPropaganda = ancoras
    if (tomadas) window.__tomadasDaPropaganda = tomadas
  },
  { endereco: ENDERECO, ancoras: ANCORAS, tomadas: TOMADAS },
)
for (let margem = 3000; ; margem *= 2) {
  try {
    await page.clock.pauseAt(Math.max(Date.now(), await page.evaluate(() => Date.now())) + margem)
    break
  } catch (e) {
    if (margem > 400000) throw e
  }
}

await page.getByRole('radio', { name: NOME_DO_BOTAO[FORMATO] }).click()
await page.getByRole('radio', { name: NOME_DO_IDIOMA[IDIOMA] }).click()
const em720 = page.locator('label', { hasText: 'Em 720' }).locator('input')
if (EM_720) await em720.check()
else await em720.uncheck()
await page.locator('[data-gravar]').click()

/** O formato que está sendo gravado: a pasta dos quadros e os trechos (o primeiro quadro e quantos). */
const formatos = new Map()
let feitos = 0

async function juntar(id) {
  const f = formatos.get(id)
  if (!f || f.juntado || !f.quadros) return
  f.juntado = true
  const nome = `xadrez-caotico-${id === 'em-pe' ? '9x16' : '16x9'}-${SUFIXO[IDIOMA]}${PARTE}`
  console.log(relogio(), `${id}: ${f.quadros} quadros (${(f.quadros / QUADROS_POR_SEGUNDO).toFixed(1)} s), juntando`)
  const trechos = f.trechos.map((t) => ({ de: t.de, ate: t.de + t.quadros * QUADRO }))
  const wav = path.join(f.pasta, 'som.wav')
  let comSom = false
  try {
    const base64 = await page.evaluate((trechos) => window.__somDoVideo(trechos), trechos)
    fs.writeFileSync(wav, Buffer.from(base64, 'base64'))
    comSom = true
    // o volume a cada segundo (dB do RMS) e o pico, pra conferir que o som saiu e não estoura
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
  if (!(await ffmpegPronto)) {
    console.log('ERRO: sem o ffmpeg')
    return
  }
  const mp4 = path.join(SAIDA, `${nome}.mp4`)
  const args = ['-y', '-v', 'error', '-framerate', String(QUADROS_POR_SEGUNDO), '-i', path.join(f.pasta, '%05d.jpg')]
  if (comSom) args.push('-i', wav, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '160k', '-shortest')
  args.push('-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-maxrate', '5M', '-bufsize', '10M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4)
  const r = spawnSync('ffmpeg', args, { stdio: 'inherit' })
  if (r.status !== 0) {
    console.log('ERRO: o ffmpeg falhou')
    return
  }
  console.log(relogio(), `vídeo ${nome}.mp4: ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB`)
  // a folha de quadros: um por segundo
  const folha = path.join(SAIDA, `${nome}-folha.jpg`)
  const deitado = id === 'deitado'
  spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', mp4, '-vf', `fps=1,scale=${deitado ? 320 : 180}:-2,tile=${deitado ? '4x7' : '7x4'}`, '-frames:v', '1', '-q:v', '4', folha], { stdio: 'inherit' })
  if (IMPRIMIR) {
    if (fs.existsSync(folha)) imprimir('QUADRO', `${nome}-folha`, fs.readFileSync(folha).toString('base64'))
    imprimir('VIDEO', `${nome}.mp4`, fs.readFileSync(mp4).toString('base64'))
  }
  fs.rmSync(f.pasta, { recursive: true, force: true })
  feitos++
}

let ultimaEtapa = ''
let tomadaAtual = null
for (let passos = 0; ; passos++) {
  const e = await page.evaluate(() => {
    const tela = document.querySelector('[data-propaganda] canvas')
    return {
      estado: window.__propagandaEstado ?? null,
      fase: document.querySelector('[data-propaganda]')?.getAttribute('data-propaganda'),
      agora: performance.now(),
      andamento: document.querySelector('[data-andamento]')?.textContent ?? '',
      tela: tela ? [tela.width, tela.height] : [0, 0],
    }
  })
  if (e.andamento && e.andamento !== ultimaEtapa) {
    console.log(relogio(), e.andamento)
    ultimaEtapa = e.andamento
  }
  if (e.fase === 'feito' || e.fase === 'falhou') {
    console.log(relogio(), 'fim:', e.fase, JSON.stringify(e.estado?.ancoras ?? {}))
    break
  }
  const id = e.tela[0] > e.tela[1] ? 'deitado' : 'em-pe'
  // a tela do vídeo mudou de formato: o anterior acabou
  for (const outro of formatos.keys()) if (outro !== id) await juntar(outro)
  if (e.estado?.etapa === 'gravando' && e.agora < e.estado.fim) {
    if (!formatos.has(id)) formatos.set(id, { pasta: fs.mkdtempSync(path.join(os.tmpdir(), `propaganda-${id}-`)), quadros: 0, trechos: [] })
    const f = formatos.get(id)
    if (tomadaAtual !== `${id}-${e.estado.comeco}`) {
      tomadaAtual = `${id}-${e.estado.comeco}`
      f.trechos.push({ de: null, quadros: 0 })
      console.log(relogio(), `gravando ${id} ${e.estado.id} (${((e.estado.fim - e.estado.comeco) / 1000).toFixed(1)} s)`)
    }
    // um quadro: um requestAnimationFrame sem desenhar e o seguinte desenhando
    await page.clock.runFor(PASSO)
    await page.evaluate(() => (window.__semDesenho = false))
    await page.clock.runFor(PASSO)
    const quadro = await page.evaluate(() => {
      window.__semDesenho = true
      const tela = document.querySelector('[data-propaganda] canvas')
      return { agora: performance.now(), jpg: tela.toDataURL('image/jpeg', 0.93).split(',')[1] }
    })
    const trecho = f.trechos[f.trechos.length - 1]
    trecho.de ??= quadro.agora
    trecho.quadros++
    f.quadros++
    fs.writeFileSync(path.join(f.pasta, `${String(f.quadros).padStart(5, '0')}.jpg`), Buffer.from(quadro.jpg, 'base64'))
    continue
  }
  // fora das tomadas, sem desenhar
  await page.clock.runFor(48)
  if (passos % 20 === 0) await page.waitForTimeout(15)
  if (passos > 400000) throw new Error('o vídeo não terminou')
}
for (const id of formatos.keys()) await juntar(id)
console.log(relogio(), `vídeos prontos: ${feitos}`)
await browser.close()
if (!feitos) process.exit(1)
