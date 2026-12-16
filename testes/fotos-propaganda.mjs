// Fotos do vídeo de propaganda (`?propaganda`), com o 3D ligado. Ficam em testes/saidas/propaganda.
//
// O painel do vídeo faz tudo sozinho: o ensaio, a gravação de cada tomada e a tela final. Sem placa de vídeo cada quadro
// leva mais de um segundo, então o relógio da página fica parado (clock do Playwright) e só anda quando o script manda,
// sem desenhar (__semDesenho); nos momentos de cada tomada, um quadro é desenhado e a tela do vídeo vira uma foto. O
// vídeo gravado sai sem graça (quase sem quadros), mas as fotos mostram o enquadramento, as legendas e a tela final.
//
//   node testes/fotos-propaganda.mjs                   # em pé
//   FORMATO=deitado node testes/fotos-propaganda.mjs   # ou os-dois
//   IMPRIMIR=1 ...                                     # também no log, em base64 (o CI não guarda os arquivos)
import { createRequire } from 'module'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const FOTOS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'saidas', 'propaganda')
fs.mkdirSync(FOTOS, { recursive: true })
const SITE = 'http://127.0.0.1:5184/xadrez-caotico/?propaganda'
const FORMATO = process.env.FORMATO ?? 'em-pe'
const IMPRIMIR = process.env.IMPRIMIR === '1'
const NOME_DO_BOTAO = { 'em-pe': 'Em pé (9:16)', deitado: 'Deitado (16:9)', 'os-dois': 'Os dois' }

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const contexto = await browser.newContext({ viewport: { width: 800, height: 900 } })
await contexto.clock.install()
const page = await contexto.newPage()
page.setDefaultTimeout(240000)
page.on('pageerror', (e) => console.log('ERRO:', e.message.slice(0, 300)))
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text().slice(0, 300)))
await page.goto(SITE, { waitUntil: 'load', timeout: 240000 })
await page.locator('[data-gravar]:not([disabled])').waitFor({ timeout: 300000 })
console.log('painel pronto')
await page.evaluate(() => (window.__semDesenho = true))
for (let margem = 3000; ; margem *= 2) {
  try {
    await page.clock.pauseAt(Math.max(Date.now(), await page.evaluate(() => Date.now())) + margem)
    break
  } catch (e) {
    if (margem > 400000) throw e
  }
}

await page.getByRole('radio', { name: NOME_DO_BOTAO[FORMATO] }).click()
// em 720, pra cada foto desenhar mais depressa
await page.locator('label', { hasText: 'Em 720' }).locator('input').check()
await page.locator('[data-gravar]').click()

async function foto(nome) {
  await page.evaluate(() => (window.__semDesenho = false))
  await page.clock.runFor(17)
  await page.evaluate(() => (window.__semDesenho = true))
  const dados = await page.evaluate(() => {
    const tela = document.querySelector('[data-propaganda] canvas')
    if (!tela) return null
    const s = 540 / Math.max(tela.width, tela.height)
    const menor = document.createElement('canvas')
    menor.width = Math.round(tela.width * s)
    menor.height = Math.round(tela.height * s)
    menor.getContext('2d').drawImage(tela, 0, 0, menor.width, menor.height)
    return { base64: menor.toDataURL('image/jpeg', 0.72).split(',')[1], deitado: tela.width > tela.height }
  })
  if (!dados) return
  const arquivo = `${dados.deitado ? 'deitado' : 'em-pe'}-${nome}`
  fs.writeFileSync(path.join(FOTOS, `${arquivo}.jpg`), Buffer.from(dados.base64, 'base64'))
  console.log('foto', arquivo)
  if (IMPRIMIR) {
    const PEDACO = 8000
    const n = Math.ceil(dados.base64.length / PEDACO)
    for (let i = 0; i < n; i++) console.log(`QUADRO ${arquivo} ${i + 1}/${n} ${dados.base64.slice(i * PEDACO, (i + 1) * PEDACO)}`)
  }
}

/** Os momentos de cada tomada (ms depois do começo da janela gravada) em que sai uma foto. */
const MOMENTOS = {
  coliseu: (duracao) => [250, 1500, 2800, 3700, 4300, 5000, 5600, 6600, duracao - 150],
  retalhamento: (duracao) => [200, 800, 1500, 2200, 2700, duracao - 150],
  foice: (duracao) => [200, 1000, 1800, 2500, duracao - 150],
}
const momentosDa = (id, duracao) => (MOMENTOS[id] ?? ((d) => [200, d / 2, d - 150]))(duracao)

const tiradas = new Set()
let ultimaEtapa = ''
for (let passos = 0; ; passos++) {
  await page.clock.runFor(48)
  if (passos % 20 === 0) await page.waitForTimeout(15)
  const { estado, fase, agora, andamento } = await page.evaluate(() => ({
    estado: window.__propagandaEstado ?? null,
    fase: document.querySelector('[data-propaganda]')?.getAttribute('data-propaganda'),
    agora: performance.now(),
    andamento: document.querySelector('[data-andamento]')?.textContent ?? '',
  }))
  if (andamento && andamento !== ultimaEtapa) {
    console.log(`${(passos * 0.048).toFixed(1)} s · ${andamento}`)
    ultimaEtapa = andamento
  }
  if (fase === 'feito' || fase === 'falhou') {
    console.log('fim:', fase, JSON.stringify(estado?.ancoras ?? {}))
    break
  }
  if (estado?.etapa === 'gravando') {
    const duracao = estado.fim - estado.comeco
    for (const [k, momento] of momentosDa(estado.id, duracao).entries()) {
      const nome = `${String(estado.tomada + 1).padStart(2, '0')}-${estado.id}-${k}`
      const chave = `${await page.evaluate(() => document.querySelector('[data-propaganda] canvas')?.width ?? 0)}-${nome}`
      if (!tiradas.has(chave) && agora - estado.comeco >= momento) {
        tiradas.add(chave)
        await foto(nome)
      }
    }
  }
  if (passos > 60000) throw new Error('o vídeo não terminou')
}
// o tempo de verdade pra o MediaRecorder entregar o vídeo
await page.clock.resume()
await page.waitForTimeout(3000)
const baixar = await page.locator('[data-baixar]').allTextContents()
const erro = await page.locator('[data-propaganda] [role="alert"]').allTextContents()
console.log('vídeos:', JSON.stringify(baixar), erro.length ? `erro: ${erro.join(' ')}` : '')
await browser.close()
