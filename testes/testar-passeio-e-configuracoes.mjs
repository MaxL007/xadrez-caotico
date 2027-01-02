// O passeio da primeira vez (6 passos, cada botão em destaque, Pular, não volta depois e some para quem já jogou), a
// página de privacidade (pelas Configurações e na criação de conta, sem perder o que foi digitado), os volumes por
// categoria nas Configurações e a tela inicial (o cartão, o Jogar/Continuar, a barra de atalhos, a conta pelas
// Configurações e a câmera que dá a volta no tabuleiro), a pergunta do nível da primeira vez, as aulas no tabuleiro e as
// ajudas do iniciante (a peça em perigo, a Dica e o Desfazer). Precisa do site no ar (npm run dev); o 3D fica desligado.
import { execFileSync } from 'child_process'
import fs from 'fs'
import { createRequire } from 'module'
import path from 'path'
import { fileURLToPath } from 'url'

/** O Menu da partida (2/1/2027): com o empate ou a desistência à mão, o botão abre a lista, e o Menu inicial, o empate e
 * a desistência ficam dentro dela; sem eles (a partida acabada, o replay), o botão vai direto pro menu. */
async function abrirMenuDaPartida(onde) {
  const botao = onde.getByRole('button', { name: 'Menu', exact: true }).first()
  if ((await botao.getAttribute('aria-expanded')) !== 'true') await botao.click()
}
async function irAoMenu(onde) {
  const botao = onde.getByRole('button', { name: 'Menu', exact: true }).first()
  const comLista = (await botao.getAttribute('aria-haspopup')) === 'menu'
  await botao.click()
  if (comLista) await onde.locator('[data-ir-ao-menu]').first().click()
}

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const SITE = 'http://127.0.0.1:5184/xadrez-caotico/'
let falhas = 0
const conferir = (nome, cond, extra = '') => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${nome}${extra ? ' — ' + extra : ''}`)
  if (!cond) falhas++
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function abrir({ comPasseio = true, voltaNoMenu = false, comPergunta = false, viewport = { width: 1100, height: 760 } } = {}) {
  const contexto = await browser.newContext({ viewport })
  const page = await contexto.newPage()
  page.setDefaultTimeout(120000)
  await page.addInitScript(([com, volta, pergunta]) => {
    window.__semDesenho = true
    window.__comPasseio = com
    window.__comVoltaNoMenu = volta
    window.__comPerguntaDoNivel = pergunta
    if (!localStorage.getItem('xadrez:config')) localStorage.setItem('xadrez:config', JSON.stringify({ qualidade: 'baixa', qualidadeEscolhida: true, som: false, ambiente: false }))
  }, [comPasseio, voltaNoMenu, comPergunta])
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
        // o anel em destaque fica em volta do botão do passo. Ele desliza até lá (0,3 s), e no GitHub, com a máquina
        // ocupada, chegou a passar dos 450 ms que o teste esperava: confere de novo até 3 s
        let emVolta = false
        for (let espera = 0; espera < 3000 && !emVolta; espera += 150) {
          await page.waitForTimeout(150)
          const caixa = await page.locator(`[data-passeio="${alvo}"]`).boundingBox()
          const anel = await page.locator('[data-passeio-passo] .ring-2').boundingBox().catch(() => null)
          emVolta = !!(caixa && anel && anel.x <= caixa.x && anel.y <= caixa.y && anel.x + anel.width >= caixa.x + caixa.width && anel.y + anel.height >= caixa.y + caixa.height)
        }
        conferir(`passo ${passo + 1}: destaque em "${alvo}"`, emVolta)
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

    // Configurações (pelo atalho da tela inicial; o Perfil não as repete desde 6/12): rever o passeio, a privacidade e os
    // volumes
    const abrirConfiguracoes = () => page.locator('[data-atalho="configuracoes"]').click()
    await abrirConfiguracoes()
    await page.locator('[data-rever-passeio]').click()
    await page.locator('[data-passeio-passo="0"]').waitFor()
    conferir('"Ver de novo" nas Configurações abre o passeio', true)
    await page.locator('[data-passeio-pular]').click()
    await page.locator('[data-passeio-passo]').waitFor({ state: 'detached' })
    conferir('Pular fecha', true)

    await abrirConfiguracoes()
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
    await page.locator('[data-aba-documento="termos"]').click()
    const termos = await page.locator('[data-termos] h4').allTextContents()
    conferir('os termos de uso, na aba ao lado', termos.length >= 10, termos.join(' / '))
    await page.locator('[data-aba-documento="creditos"]').click()
    const creditos = await page.locator('[data-credito]').evaluateAll((itens) => itens.map((item) => item.getAttribute('data-credito')))
    conferir('os créditos nomeiam o motor e as bibliotecas', creditos.includes('Stockfish 19') && creditos.includes('three') && creditos.includes('chess.js'), creditos.join(', '))
    conferir('e o link das licenças completas', (await page.locator('[data-licencas]').count()) === 1)
    await page.getByRole('button', { name: 'Voltar', exact: true }).click()
    conferir('Voltar leva de volta às Configurações', (await page.locator('[data-rever-passeio]').count()) === 1)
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
    await page.locator('[data-aceite-privacidade] [data-abrir-termos]').click()
    await page.locator('[data-termos]').waitFor()
    conferir('a criação de conta abre os termos ali mesmo', true)
    await page.locator('[data-voltar-conta]').click()
    await page.locator('[data-aceite-privacidade] [data-abrir-privacidade]').click()
    await page.locator('[data-privacidade]').waitFor()
    conferir('e a privacidade', true)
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
    await page.getByRole('radio', { name: 'Brancas', exact: true }).click()
    await page.locator('[data-iniciar-partida]').click()
    await irAoMenu(page)
    await page.getByRole('button', { name: 'Continuar partida' }).waitFor()
    const resumo = await page.locator('[data-resumo-da-partida]').innerText()
    conferir('com partida, o botão grande é o Continuar, com o lance e a máquina', /^Lance 1 · (Fácil|Intermediário|Difícil)$/.test(resumo), resumo)
    conferir('e o Novo jogo fica embaixo dele', (await page.locator('main').getByRole('button', { name: 'Novo jogo', exact: true }).count()) === 1)
    conferir('com uma partida só, sem a escolha das outras', (await page.locator('[data-outras-partidas]').count()) === 0)
    // a segunda partida, de pretas: as duas ficam em andamento, e dá pra escolher qual continuar (2/1/2027)
    await page.locator('[data-passeio="novoJogo"]').click()
    await page.getByRole('radio', { name: 'Pretas', exact: true }).click()
    await page.locator('[data-iniciar-partida]').click()
    await page.waitForFunction(() => window.__xadrez.fen().split(' ')[1] === 'b' || window.__xadrez.fen().split(' ')[5] !== '1', null, { timeout: 60000, polling: 300 })
    await irAoMenu(page)
    await page.locator('[data-outras-partidas]').click()
    const linhas = page.locator('[data-partida-em-andamento]')
    await linhas.first().waitFor()
    conferir('com duas partidas, a escolha mostra as duas, a mais recente (de pretas) em cima', (await linhas.count()) === 2 && (await linhas.first().innerText()).includes('pretas'), await page.locator('[data-partidas-em-andamento]').innerText())
    await linhas.nth(1).click()
    await page.waitForFunction(() => !window.__xadrez.cena().menu && window.__xadrez.fen().startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w'), null, { timeout: 60000, polling: 300 })
    conferir('tocar na de baixo retoma a outra (a de brancas, ainda no começo)', true)
    await irAoMenu(page)
    await page.evaluate(() => localStorage.removeItem('xadrez:passeioVisto'))
    await page.addInitScript(() => (window.__comPasseio = true))
    await page.reload({ waitUntil: 'load' })
    await page.locator('[data-passeio="novoJogo"]').waitFor()
    // sem placa de vídeo, a chegada dos modelos e a preparação dos programas travam a página por segundos: os 3 s
    // passavam sem a partida ter sido lida (nem o prazo do passeio), e a marca de visto ainda não estava lá (CI, 13/12)
    await page.waitForFunction(() => window.__xadrez?.paginaSossegada(), null, { timeout: 120000, polling: 300 })
    await page.waitForTimeout(3000)
    conferir('com partida, o passeio não aparece', (await page.locator('[data-passeio-passo]').count()) === 0)
    conferir('e fica marcado como visto', (await page.evaluate(() => localStorage.getItem('xadrez:passeioVisto'))) === '1')
    await contexto.close()
  }

  // --- a pergunta do nível, as aulas e as ajudas do iniciante (pedido do usuário, 9/12) -----------------------------
  {
    const { contexto, page } = await abrir({ comPergunta: true })
    await page.locator('[data-pergunta-do-nivel]').waitFor({ timeout: 15000 })
    conferir('a pergunta do nível aparece na primeira vez', true)
    conferir('e o passeio espera por ela', (await page.locator('[data-passeio-passo]').count()) === 0)
    await page.locator('[data-escolher-nivel="iniciante"]').click()
    await page.locator('[data-aula="peao"]').waitFor()
    conferir('Iniciante abre a primeira aula', true)
    const config = await page.evaluate(() => JSON.parse(localStorage.getItem('xadrez:config')))
    conferir('Iniciante: a máquina fácil e as ajudas ligadas', config.nivel === 'iniciante' && config.dificuldade === 'facil' && config.ajudas === true, JSON.stringify(config))
    const esperarOLance = () => page.waitForFunction(() => !window.__xadrez.ocupado(), null, { polling: 200, timeout: 90000 })
    const lance = async (de, para) => {
      await page.evaluate(([a, b]) => window.__xadrez.jogar(a, b), [de, para])
      await esperarOLance()
    }
    await lance('e2', 'e3')
    conferir('aula 1: depois do lance, a vez volta pras brancas', (await page.evaluate(() => window.__xadrez.fen())).split(' ')[1] === 'w')
    await lance('e3', 'd4')
    await page.locator('[data-aula="peao"][data-situacao-da-aula="concluida"]').waitFor()
    conferir('aula 1: capturar o peão conclui', true)
    await page.locator('[data-aula-proxima]').click()
    await page.locator('[data-aula="torre"][data-situacao-da-aula="jogando"]').waitFor()
    // errando: os 5 lances acabam sem capturar nada
    for (const [de, para] of [['a1', 'b1'], ['b1', 'a1'], ['a1', 'b1'], ['b1', 'a1'], ['a1', 'b1']]) await lance(de, para)
    await page.locator('[data-situacao-da-aula="falhou"]').waitFor()
    conferir('aula 2: sem capturar tudo em 5 lances, a aula falha', true)
    await page.locator('[data-aula-recomecar]').click()
    await page.locator('[data-aula="torre"][data-situacao-da-aula="jogando"]').waitFor()
    conferir('e o Tentar de novo volta a posição', (await page.evaluate(() => window.__xadrez.fen())).startsWith('8/8/p4p2/8/8/8/5p2/R7 w'))
    const caminhos = {
      torre: [['a1', 'a6'], ['a6', 'f6'], ['f6', 'f2']],
      bispo: [['c1', 'e3'], ['e3', 'g5'], ['g5', 'd8']],
      dama: [['d1', 'd5'], ['d5', 'h5'], ['h5', 'e8']],
      cavalo: [['b1', 'c3'], ['c3', 'e4'], ['e4', 'f6']],
      xeque: [['h2', 'h8']],
      mate: [['a1', 'a8']],
      roque: [['e1', 'g1']],
      promocao: [['b7', 'b8']],
      desafio: [['h1', 'b7']],
    }
    for (const [id, lances] of Object.entries(caminhos)) {
      await page.locator(`[data-aula="${id}"][data-situacao-da-aula="jogando"]`).waitFor()
      for (const [de, para] of lances) {
        if (id !== 'promocao') {
          await lance(de, para)
          continue
        }
        // a promoção pergunta a peça antes do lance
        await page.evaluate(([a, b]) => window.__xadrez.jogar(a, b), [de, para])
        await page.evaluate(() => window.__xadrez.escolherPromocao('q'))
        await esperarOLance()
      }
      await page.locator(`[data-aula="${id}"][data-situacao-da-aula="concluida"]`).waitFor()
      conferir(`aula "${id}" concluída`, true)
      if (id !== 'desafio') await page.locator('[data-aula-proxima]').click()
    }
    await page.locator('[data-bonus-da-aula="semConta"]').waitFor()
    conferir('sem conta, o fim das aulas chama pra entrar e receber o bônus', true)
    conferir('o fim das aulas fica anotado no aparelho', (await page.evaluate(() => localStorage.getItem('xadrezCaotico:tutorialConcluido'))) === '1')

    // as ajudas contra a máquina fácil: o peão de e4 atacado pelo de d5 e sem defesa
    await page.evaluate(() => window.__xadrez.carregarTeste('1. e4 d5', 'w', 'facil'))
    await page.locator('[data-aviso-ajuda]').waitFor()
    conferir('a peça em perigo é avisada', /pode ser capturada/.test(await page.locator('[data-aviso-ajuda]').innerText()))
    conferir('a Dica e o Desfazer aparecem no Fácil', (await page.locator('[data-dica]').count()) === 1 && (await page.locator('[data-desfazer]').count()) === 1)
    await page.locator('[data-dica]').click()
    await page.locator('[data-aviso-ajuda]', { hasText: 'leve a peça marcada' }).waitFor()
    conferir('a Dica marca um lance no tabuleiro', true)
    await page.locator('[data-desfazer]').click()
    await page.waitForFunction(() => window.__xadrez.fen().startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w'))
    conferir('o Desfazer volta o seu lance e o da máquina', true)
    await page.evaluate(() => window.__xadrez.carregarTeste('1. e4 d5', 'w', 'dificil'))
    await page.waitForTimeout(500)
    conferir('no Difícil, sem a Dica e o Desfazer', (await page.locator('[data-dica], [data-desfazer]').count()) === 0)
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
// as fotos da Personalização no celular, no log (ver fotos-tela-personalizacao.mjs): com "[fotos-personalizacao]" na
// mensagem do commit. Também não contam como falha
if (evento?.head_commit?.message?.includes('[fotos-personalizacao]')) {
  try {
    execFileSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'fotos-tela-personalizacao.mjs')], {
      stdio: 'inherit',
      env: { ...process.env, FOTOS_NO_LOG: '1' },
      timeout: 15 * 60000,
    })
  } catch (e) {
    console.log('as fotos da Personalização falharam:', e.message.split('\n')[0])
  }
}

console.log(falhas ? `\n${falhas} conferência(s) falharam` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
