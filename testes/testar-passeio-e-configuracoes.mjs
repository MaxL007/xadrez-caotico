// O passeio da primeira vez (6 passos, cada botão em destaque, Pular, não volta depois e some para quem já jogou), a
// página de privacidade (pelas Configurações e na criação de conta, sem perder o que foi digitado), os volumes por
// categoria nas Configurações e a tela inicial (o cartão, o Jogar/Continuar, a barra de atalhos, a conta pelas
// Configurações e a câmera que dá a volta no tabuleiro). Precisa do site no ar (npm run dev); o 3D fica desligado.
import { execFileSync } from 'child_process'
import fs from 'fs'
import { createRequire } from 'module'
import path from 'path'
import { fileURLToPath } from 'url'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const SITE = 'http://127.0.0.1:5184/xadrez-caotico/'
let falhas = 0
const conferir = (nome, cond, extra = '') => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${nome}${extra ? ' — ' + extra : ''}`)
  if (!cond) falhas++
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function abrir({ comPasseio = true, voltaNoMenu = false, viewport = { width: 1100, height: 760 } } = {}) {
  const contexto = await browser.newContext({ viewport })
  const page = await contexto.newPage()
  page.setDefaultTimeout(120000)
  await page.addInitScript(([com, volta]) => {
    window.__semDesenho = true
    window.__comPasseio = com
    window.__comVoltaNoMenu = volta
    if (!localStorage.getItem('xadrez:config')) localStorage.setItem('xadrez:config', JSON.stringify({ qualidade: 'baixa', qualidadeEscolhida: true, som: false, ambiente: false }))
  }, [comPasseio, voltaNoMenu])
  await page.goto(SITE, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { polling: 500 })
  return { contexto, page }
}

try {
  // --- o passeio, do começo ao fim -----------------------------------------------------------------------------------
  {
    const { contexto, page } = await abrir()
    await page.locator('[data-passeio-passo="0"]').waitFor({ timeout: 15000 })
    conferir('o passeio aparece sozinho na primeira vez', true)
    const alvos = [null, 'novoJogo', 'amigos', 'loja', 'perfil', null]
    for (let passo = 0; passo < alvos.length; passo++) {
      await page.locator(`[data-passeio-passo="${passo}"]`).waitFor()
      const alvo = alvos[passo]
      if (alvo) {
        await page.waitForTimeout(450) // o anel desliza até o botão
        // o anel em destaque fica em volta do botão do passo
        const caixa = await page.locator(`[data-passeio="${alvo}"]`).boundingBox()
        const anel = await page.locator('[data-passeio-passo] .ring-2').boundingBox()
        const emVolta = caixa && anel && anel.x <= caixa.x && anel.y <= caixa.y && anel.x + anel.width >= caixa.x + caixa.width && anel.y + anel.height >= caixa.y + caixa.height
        conferir(`passo ${passo + 1}: destaque em "${alvo}"`, !!emVolta)
      }
      await page.locator('[data-passeio-proximo]').click()
    }
    await page.locator('[data-passeio-passo]').waitFor({ state: 'detached' })
    conferir('"Começar a jogar" fecha o passeio', true)
    conferir('fica marcado como visto', (await page.evaluate(() => localStorage.getItem('xadrez:passeioVisto'))) === '1')
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { polling: 500 })
    await page.waitForTimeout(2500)
    conferir('não volta ao abrir de novo', (await page.locator('[data-passeio-passo]').count()) === 0)

    // Configurações: rever o passeio, a privacidade e os volumes
    const abaConfiguracoes = () => page.getByRole('tab', { name: 'Configurações' }).click()
    await page.locator('[data-passeio="perfil"]').click()
    await abaConfiguracoes()
    await page.locator('[data-rever-passeio]').click()
    await page.locator('[data-passeio-passo="0"]').waitFor()
    conferir('"Ver de novo" nas Configurações abre o passeio', true)
    await page.locator('[data-passeio-pular]').click()
    await page.locator('[data-passeio-passo]').waitFor({ state: 'detached' })
    conferir('Pular fecha', true)

    await page.locator('[data-passeio="perfil"]').click()
    await abaConfiguracoes()
    const volumes = page.locator('[data-volumes] input[type=range]')
    conferir('três volumes por categoria', (await volumes.count()) === 3)
    conferir('sem som, os volumes ficam desligados', await volumes.nth(1).isDisabled())
    await page.getByRole('switch', { name: 'Som', exact: true }).click()
    await volumes.nth(1).fill('0.3')
    const config = await page.evaluate(() => JSON.parse(localStorage.getItem('xadrez:config')))
    conferir('o volume dos passos fica guardado', config.volumePassos === 0.3, String(config.volumePassos))
    // a escolha do golpe na captura (5/12): ligada de começo, e desligar fica guardado
    const escolherGolpe = page.getByRole('switch', { name: 'Escolher o golpe na captura', exact: true })
    conferir('a escolha do golpe na captura vem ligada', (await escolherGolpe.getAttribute('aria-checked')) === 'true')
    await escolherGolpe.click()
    conferir('desligada, fica guardada', (await page.evaluate(() => JSON.parse(localStorage.getItem('xadrez:config')).escolherGolpe)) === false)
    await escolherGolpe.click()
    await page.locator('[data-abrir-privacidade]').click()
    await page.locator('[data-privacidade]').waitFor()
    const titulos = await page.locator('[data-privacidade] h4').allTextContents()
    conferir('a privacidade abre pelas Configurações', titulos.length >= 8, titulos.join(' / '))
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    conferir('Voltar leva de volta às Configurações do Perfil', (await page.locator('[data-rever-passeio]').count()) === 1)
    await contexto.close()
  }

  // --- a tela inicial: o cartão, o Jogar, a barra, a conta pelas Configurações e a câmera que dá a volta ---------------
  {
    const { contexto, page } = await abrir({ comPasseio: false, voltaNoMenu: true })
    await page.locator('[data-novo-jogo]').waitFor()
    conferir('sem partida, o botão grande é o Jogar e começa um jogo novo', (await page.locator('[data-jogar][data-novo-jogo]').innerText()).trim() === 'Jogar')
    conferir('o cartão de cima mostra o Convidado', (await page.locator('[data-cartao-do-jogador]').innerText()).includes('Convidado'))
    const atalhos = await page.locator('[data-barra-do-menu] [data-atalho]').evaluateAll((botoes) => botoes.map((b) => b.dataset.atalho))
    conferir('a barra tem os cinco atalhos', atalhos.join(',') === 'amigos,loja,personalizacao,conquistas,configuracoes', atalhos.join(','))
    const caixas = await page.locator('[data-barra-do-menu] [data-atalho]').evaluateAll((botoes) => botoes.map((b) => b.getBoundingClientRect().toJSON()))
    conferir('os atalhos cabem na tela, numa fila só', caixas.every((c) => c.left >= 0 && c.right <= 1100 && Math.abs(c.top - caixas[0].top) < 2), JSON.stringify(caixas.map((c) => Math.round(c.left))))

    // a câmera rodeia o tabuleiro devagar (uma volta a cada dois minutos)
    const angulo = async () => {
      const camera = await page.evaluate(() => window.__xadrez.camera())
      return Math.atan2(camera.x, camera.z)
    }
    const giro = async (ms) => {
      const antes = await angulo()
      await page.waitForTimeout(ms)
      return Math.abs(((await angulo()) - antes + 3 * Math.PI) % (2 * Math.PI) - Math.PI)
    }
    const andou = await giro(2000)
    conferir('na tela inicial a câmera dá a volta no tabuleiro, devagar', andou > 0.02 && andou < 0.4, andou.toFixed(3))

    // a engrenagem abre as Configurações direto, e a conta mora nelas
    await page.locator('[data-atalho="configuracoes"]').click()
    await page.locator('[data-configuracoes] [data-abrir-conta]').click()
    await page.getByRole('button', { name: 'Criar uma conta' }).waitFor()
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    conferir('a conta abre pelas Configurações e volta pra elas', (await page.locator('[data-configuracoes] [data-abrir-conta]').count()) === 1)
    await page.getByRole('switch', { name: 'Menos movimento', exact: true }).click()
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    await page.locator('[data-barra-do-menu]').waitFor()
    const parada = await giro(1500)
    conferir('com menos movimento, a câmera da tela inicial fica parada', parada < 0.002, parada.toFixed(4))

    // o troféu abre as Conquistas
    await page.locator('[data-atalho="conquistas"]').click()
    await page.locator('[data-patamares]').waitFor()
    conferir('o troféu abre as Conquistas', true)
    await contexto.close()
  }

  // --- a privacidade na criação de conta, sem perder o que foi digitado ----------------------------------------------
  {
    const { contexto, page } = await abrir({ comPasseio: false })
    await page.getByRole('button', { name: 'Entrar', exact: true }).first().click()
    await page.getByRole('button', { name: 'Criar uma conta' }).click()
    await page.getByLabel('Nome de jogador').fill('Leitor')
    await page.locator('[data-aceite-privacidade] [data-abrir-privacidade]').click()
    await page.locator('[data-privacidade]').waitFor()
    conferir('a criação de conta abre a privacidade ali mesmo', true)
    await page.locator('[data-voltar-conta]').click()
    conferir('volta com o nome digitado', (await page.getByLabel('Nome de jogador').inputValue()) === 'Leitor')
    conferir('e ainda criando conta', (await page.locator('[data-aceite-privacidade]').count()) === 1)
    await contexto.close()
  }

  // --- quem já jogou não vê o passeio --------------------------------------------------------------------------------
  {
    // começa uma partida sem o passeio; depois o passeio fica liberado e a página abre de novo
    const { contexto, page } = await abrir({ comPasseio: false })
    await page.locator('[data-passeio="novoJogo"]').click()
    await page.getByRole('button', { name: /Brancas/ }).first().click()
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.getByRole('button', { name: 'Continuar partida' }).waitFor()
    const resumo = await page.locator('[data-resumo-da-partida]').innerText()
    conferir('com partida, o botão grande é o Continuar, com o lance e a máquina', /^Lance 1 · (Fácil|Intermediário|Difícil)$/.test(resumo), resumo)
    conferir('e o Novo jogo fica embaixo dele', (await page.locator('main').getByRole('button', { name: 'Novo jogo', exact: true }).count()) === 1)
    await page.evaluate(() => localStorage.removeItem('xadrez:passeioVisto'))
    await page.addInitScript(() => (window.__comPasseio = true))
    await page.reload({ waitUntil: 'load' })
    await page.locator('[data-passeio="novoJogo"]').waitFor()
    await page.waitForTimeout(3000)
    conferir('com partida, o passeio não aparece', (await page.locator('[data-passeio-passo]').count()) === 0)
    conferir('e fica marcado como visto', (await page.evaluate(() => localStorage.getItem('xadrez:passeioVisto'))) === '1')
    await contexto.close()
  }

  // --- no celular, o cartão cabe na tela -----------------------------------------------------------------------------
  {
    const { contexto, page } = await abrir({ viewport: { width: 360, height: 740 } })
    for (let passo = 0; passo < 6; passo++) {
      await page.locator(`[data-passeio-passo="${passo}"]`).waitFor({ timeout: 15000 })
      const cartao = await page.locator('[data-passeio-passo] [aria-live]').boundingBox()
      conferir(`celular, passo ${passo + 1}: o cartão cabe na tela`, !!cartao && cartao.x >= 0 && cartao.y >= 0 && cartao.x + cartao.width <= 360 && cartao.y + cartao.height <= 740, JSON.stringify(cartao))
      await page.locator('[data-passeio-proximo]').click()
    }
    await contexto.close()
  }
} finally {
  await browser.close()
}

// as fotos da tela inicial, no log (ver fotos-tela-inicial.mjs): só com o testes.yml rodado à mão ou com "[fotos]" na
// mensagem do commit. Não contam como falha do teste
const evento = process.env.GITHUB_EVENT_PATH ? JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')) : null
if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch' || evento?.head_commit?.message?.includes('[fotos]')) {
  try {
    execFileSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'fotos-tela-inicial.mjs')], {
      stdio: 'inherit',
      env: { ...process.env, FOTOS_NO_LOG: '1' },
      timeout: 15 * 60000,
    })
  } catch (e) {
    console.log('as fotos da tela inicial falharam:', e.message.split('\n')[0])
  }
}

console.log(falhas ? `\n${falhas} conferência(s) falharam` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
