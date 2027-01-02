// "O golpe que pesa" e o cadastro das habilidades. Na captura:
// - a câmera chega perto da luta e volta;
// - a borda escurece;
// - o ambiente abaixa;
// - o golpe congela um instante no impacto, com o grunhido de quem bate e o gemido de quem apanha.
// No xeque do rei de quem joga, a borda fica vermelha e o ambiente abaixa. Na blitz, o coração bate abaixo de 20 s e o
// tique sobe nos últimos 10. Com "Menos movimento", a câmera fica parada. E toda habilidade do catálogo tem cadastro,
// animação, símbolo, preço e textos. O replay (12/12): a partida guarda o golpe de cada captura e o que as peças vestiam,
// e o Assistir do Perfil a passa de novo, com o mesmo golpe, sem salvar nada, e com a análise do Stockfish.
// Precisa do site no ar (npm run dev). O desenho 3D fica desligado; os efeitos rodam do mesmo jeito.
import { createRequire } from 'module'
import { mkdirSync, writeFileSync } from 'fs'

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

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const erros = []

/** `desenhar`: com o desenho 3D ligado (a placa de vídeo de mentira do navegador), pra conferir os programas dela. */
async function abrir(config = {}, { desenhar = false } = {}) {
  // desenhando, a janela pequena: a placa de vídeo de mentira desenha pixel a pixel no processador, e em 1100 × 800 dava
  // 1 quadro por segundo, pouco pra luta acabar em 120 s (visto no CI, 26/12). O que se confere ali são os programas
  // da placa, que não dependem do tamanho
  const page = await (await browser.newContext({ viewport: desenhar ? { width: 480, height: 360 } : { width: 1100, height: 800 } })).newPage()
  page.setDefaultTimeout(120000)
  page.on('pageerror', (e) => erros.push(e.message.slice(0, 300)))
  await page.addInitScript(({ extra, desenhar }) => {
    window.__semDesenho = !desenhar
    localStorage.setItem('xadrez:config', JSON.stringify({ qualidade: 'baixa', qualidadeEscolhida: true, som: true, ambiente: true, ...extra }))
  }, { extra: config, desenhar })
  await page.goto(SITE, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { polling: 300 }).catch(() => {
    throw new Error(`a página não montou o jogo em 120 s (desenhando: ${desenhar})`)
  })
  // o primeiro clique libera o som, como faria quem joga
  await page.mouse.click(5, 5)
  return page
}

const h = (page, fn, ...args) => page.evaluate(({ fn, args }) => window.__xadrez[fn](...args), { fn, args })
const esperarParar = async (page, onde = '', limite = 120000) => {
  await page.waitForTimeout(400)
  // sem parar, o erro diz o que ainda andava: o lance, a vez da máquina, a preparação e se o desenho segue
  await page.waitForFunction(() => !window.__xadrez.ocupado(), null, { timeout: limite, polling: 250 }).catch(async () => {
    // os quadros lidos com 1 s entre eles: iguais, o desenho parou; a página travada nem responde (10 s)
    const lido = page.evaluate(async () => {
      const antes = window.__xadrez.quadros()
      await new Promise((pronto) => setTimeout(pronto, 1000))
      return { lance: window.__xadrez.lanceAndando(), etapas: window.__xadrez.etapasDoLance(), aquecimento: window.__xadrez.aquecimento(), quadros: [antes, window.__xadrez.quadros()] }
    })
    const estado = await Promise.race([lido, new Promise((pronto) => setTimeout(() => pronto('a página não respondeu em 10 s'), 10000))]).catch((e) => e.message.split('\n')[0])
    throw new Error(`o lance não parou em ${limite / 1000} s${onde ? ` (${onde})` : ''}: ${JSON.stringify(estado)}`)
  })
  await page.waitForTimeout(600)
}

/** Captura e acompanha, a cada 100 ms, a câmera, a borda e o som até o lance acabar. */
async function capturarObservando(page, { pgn, de, para }) {
  await h(page, 'vestirParaTeste', {})
  await h(page, 'forcarGolpeSemArma', 'socos')
  await h(page, 'carregarTeste', pgn, 'w', 'facil')
  await esperarParar(page)
  await page.waitForTimeout(1500)
  await page.evaluate(() => (window.__sonsTocados.length = 0))
  const antes = { camera: (await h(page, 'camera')).distancia, golpe: await h(page, 'golpeQuePesa') }
  await h(page, 'jogar', de, para)
  const visto = { menorDistancia: antes.camera, vinheta: new Set(), abafou: false }
  // até a captura acabar (a máquina responde depois: o acompanhamento para quando a vez volta pra quem joga)
  for (let i = 0; i < 200; i++) {
    const agora = await page.evaluate(() => ({
      distancia: window.__xadrez.camera().distancia,
      vinheta: document.querySelector('[data-vinheta]')?.getAttribute('data-vinheta') ?? '',
      clima: window.__xadrez.golpeQuePesa(),
      vezDaMaquina: window.__xadrez.vezDaMaquina(),
    }))
    visto.menorDistancia = Math.min(visto.menorDistancia, agora.distancia)
    if (agora.vinheta) visto.vinheta.add(agora.vinheta)
    if (agora.clima.abafado) visto.abafou = true
    if (agora.vezDaMaquina) break
    await page.waitForTimeout(100)
  }
  await esperarParar(page)
  const depois = { camera: (await h(page, 'camera')).distancia, golpe: await h(page, 'golpeQuePesa'), vinheta: await page.locator('[data-vinheta]').getAttribute('data-vinheta') }
  const tocados = await page.evaluate(() => [...window.__sonsTocados])
  return { antes, visto, depois, tocados }
}

// a rainha, sem arma, toma o peão de f7 com socos
const RAINHA_TOMA_PEAO = { pgn: '1. e4 e5 2. Qh5 Nc6', de: 'h5', para: 'f7' }

try {
  const page = await abrir()

  // =================== as habilidades do catálogo estão completas ===================
  const faltas = await h(page, 'habilidadesIncompletas')
  conferir('toda habilidade do catálogo tem cadastro, animação, símbolo, preço e textos', faltas.length === 0, faltas.join(' | '))

  // =================== a captura ===================
  const luta = await capturarObservando(page, RAINHA_TOMA_PEAO)
  conferir('a câmera chega perto da luta', luta.visto.menorDistancia < luta.antes.camera * 0.97, `${luta.antes.camera.toFixed(2)} → ${luta.visto.menorDistancia.toFixed(2)}`)
  conferir('e volta pra onde estava', Math.abs(luta.depois.camera - luta.antes.camera) < luta.antes.camera * 0.02, `${luta.antes.camera.toFixed(2)} → ${luta.depois.camera.toFixed(2)}`)
  conferir('a borda escurece durante a luta e some depois', luta.visto.vinheta.has('luta') && luta.depois.vinheta !== 'luta', [...luta.visto.vinheta].join(','))
  conferir('o ambiente abaixa na luta e volta', luta.visto.abafou && !luta.depois.golpe.abafado)
  conferir('o golpe congela no impacto', luta.depois.golpe.congelamentos > luta.antes.golpe.congelamentos, `${luta.antes.golpe.congelamentos} → ${luta.depois.golpe.congelamentos}`)
  conferir('quem bate grunhe e quem apanha geme', luta.tocados.includes('voz:q') && luta.tocados.includes('dor:p'), luta.tocados.join(' '))
  conferir('o tom dos golpes volta ao normal no fim', luta.depois.golpe.tomDosGolpes === 1)
  const comOGolpe = await h(page, 'partidaAtual')
  conferir('a partida guarda o golpe da captura (pro replay)', comOGolpe?.golpes?.[4] === 'socos' && JSON.stringify(comOGolpe.vestimentaDoJogador) === '{}', JSON.stringify({ golpes: comOGolpe?.golpes, vestimenta: comOGolpe?.vestimentaDoJogador }))

  // =================== a arena da habilidade ===================
  // com a arena ligada pra teste (o ?arena=1), a mesma captura: a arena abre (o tabuleiro e as outras peças somem), a
  // luta acontece nela, a arena fecha, o tabuleiro volta e a rainha chega na casa
  await page.evaluate(() => (window.__comArena = true))
  await h(page, 'vestirParaTeste', {})
  await h(page, 'forcarGolpeSemArma', 'socos')
  await h(page, 'carregarTeste', RAINHA_TOMA_PEAO.pgn, 'w', 'facil')
  await esperarParar(page)
  await page.waitForTimeout(1500)
  await page.evaluate(() => (window.__sonsTocados.length = 0))
  await h(page, 'jogar', RAINHA_TOMA_PEAO.de, RAINHA_TOMA_PEAO.para)
  const abriuArena = await page
    .waitForFunction(() => window.__xadrez.arena().aberta && !window.__xadrez.arena().tabuleiroAVista, null, { timeout: 20000, polling: 50 })
    .then(() => true, () => false)
  conferir('a captura abre a arena e o tabuleiro some', abriuArena)
  const fechouArena = await page.waitForFunction(() => !window.__xadrez.arena().aberta, null, { timeout: 60000, polling: 100 }).then(() => true, () => false)
  await esperarParar(page)
  const naVolta = await h(page, 'arena')
  conferir('a arena fecha e o tabuleiro volta', fechouArena && !naVolta.aberta && naVolta.tabuleiroAVista, JSON.stringify(naVolta))
  const sonsDaArena = await page.evaluate(() => [...window.__sonsTocados])
  conferir('a arena soa ao abrir e ao fechar', sonsDaArena.includes('arena:abre') && sonsDaArena.includes('arena:fecha'), sonsDaArena.join(' '))
  const problemasDaArena = await h(page, 'problemasDoTabuleiro')
  conferir('depois da arena, o tabuleiro em ordem (a rainha na casa)', problemasDaArena.length === 0, problemasDaArena.join('; '))
  await page.evaluate(() => (window.__comArena = false))

  // =================== o tabuleiro volta pro centro ===================
  // no celular todo toque conta como pegar a câmera: pegando no meio da aproximação da luta, o centro ficava perto da
  // luta, e o tabuleiro aparecia torto até na tela inicial
  await h(page, 'vestirParaTeste', {})
  await h(page, 'forcarGolpeSemArma', 'socos')
  await h(page, 'carregarTeste', RAINHA_TOMA_PEAO.pgn, 'w', 'facil')
  await esperarParar(page)
  await page.waitForTimeout(1500)
  const centroAntes = (await h(page, 'camera')).centro
  await h(page, 'jogar', RAINHA_TOMA_PEAO.de, RAINHA_TOMA_PEAO.para)
  await page.waitForFunction(() => window.__sonsTocados.includes('passo:q'), null, { timeout: 20000, polling: 50 })
  await page.waitForTimeout(500)
  const centroNaLuta = (await h(page, 'camera')).centro
  await h(page, 'pegarCamera')
  await esperarParar(page)
  const distanciaDoCentro = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  const centroNaPartida = (await h(page, 'camera')).centro
  conferir(
    'pegando a câmera no meio da luta, o centro volta pro lugar',
    distanciaDoCentro(centroNaLuta, centroAntes) > 0.05 && distanciaDoCentro(centroNaPartida, centroAntes) < 0.01,
    `${centroAntes.map((n) => n.toFixed(2))} → ${centroNaLuta.map((n) => n.toFixed(2))} → ${centroNaPartida.map((n) => n.toFixed(2))}`,
  )
  await irAoMenu(page)
  await page.waitForTimeout(2500)
  const noMenu = await h(page, 'camera')
  conferir('a tela inicial olha pro meio do tabuleiro', Math.hypot(noMenu.centro[0], noMenu.centro[2]) < 0.01, noMenu.centro.map((n) => n.toFixed(3)).join(','))

  // =================== a prévia da Loja ===================
  // "Ver em ação": o menu some, a captura com o item roda no tabuleiro, e a Loja volta aberta no item, com o convite.
  // A Loja volta na hora e as peças se acertam logo depois (2/1: antes o tabuleiro inteiro era montado de novo antes
  // dela voltar); as que não lutaram seguem as mesmas
  const tabuleiroAcertado = async (ms = 5000) => {
    const ate = Date.now() + ms
    let problemas = await h(page, 'problemasDoTabuleiro')
    while (problemas.length && Date.now() < ate) {
      await page.waitForTimeout(100)
      problemas = await h(page, 'problemasDoTabuleiro')
    }
    return problemas
  }
  await h(page, 'vestirParaTeste', null)
  await page.getByRole('button', { name: 'Loja', exact: true }).click()
  await page.getByRole('tab', { name: 'Habilidades', exact: true }).click()
  await page.evaluate(() => (window.__sonsTocados.length = 0))
  await page.locator('[data-ver-em-acao="p:golpe:dempsey"]').first().click()
  await page.locator('[data-previa="p:golpe:dempsey"]').waitFor({ timeout: 10000 })
  const menuEscondido = (await page.locator('[data-loja]').isVisible()) === false
  await page.locator('[data-previa]').waitFor({ state: 'detached', timeout: 45000 })
  const sonsDaPrevia = await page.evaluate(() => [...window.__sonsTocados])
  await page.locator('[data-item-aberto="p:golpe:dempsey"]').waitFor({ timeout: 10000 })
  conferir('a prévia esconde o menu e roda o Oito Encadeado no tabuleiro', menuEscondido && sonsDaPrevia.includes('dempsey:gancho') && sonsDaPrevia.includes('dempsey:final'), sonsDaPrevia.join(' '))
  conferir(
    'depois da prévia a Loja volta no item, com o que ele faz e o convite pra comprar',
    (await page.locator('[data-gostou]').count()) === 1 && (await page.locator('[data-como-conseguir]').innerText()).includes('oito'),
  )
  const depoisDaPrevia = await tabuleiroAcertado()
  conferir('e o tabuleiro volta pra tela inicial, sem partida', (await h(page, 'cena')).menu && (await h(page, 'partidaAtual')) === null && depoisDaPrevia.length === 0, JSON.stringify(depoisDaPrevia))
  // pular no meio também volta, na hora; as peças que não lutaram (os cavalos do lado do rei) não são montadas de novo
  const idsAntes = [await h(page, 'idDaPeca', 'g1'), await h(page, 'idDaPeca', 'g8')]
  await page.getByRole('tab', { name: 'Armas', exact: true }).click()
  await page.locator('[data-ver-em-acao="r:arma:marreta"]').first().click()
  await page.locator('[data-previa="r:arma:marreta"]').waitFor({ timeout: 10000 })
  const idsNaPrevia = [await h(page, 'idDaPeca', 'g1'), await h(page, 'idDaPeca', 'g8')]
  const pulou = Date.now()
  await page.getByRole('button', { name: 'Pular', exact: true }).click()
  await page.locator('[data-item-aberto="r:arma:marreta"]').waitFor({ timeout: 10000 })
  const voltaDoPular = Date.now() - pulou
  const depoisDoPular = await tabuleiroAcertado()
  const idsDepois = [await h(page, 'idDaPeca', 'g1'), await h(page, 'idDaPeca', 'g8')]
  conferir('pulando a prévia, a Loja volta na hora', voltaDoPular < 2000 && (await page.locator('[data-previa]').count()) === 0 && depoisDoPular.length === 0, `${voltaDoPular} ms ${JSON.stringify(depoisDoPular)}`)
  conferir('e as peças que não lutaram seguem as mesmas, sem montar de novo', idsAntes[0] !== null && idsAntes.every((id, i) => id === idsNaPrevia[i] && id === idsDepois[i]), JSON.stringify([idsAntes, idsNaPrevia, idsDepois]))
  await page.getByRole('button', { name: 'Voltar', exact: true }).click()

  // =================== xeque no rei de quem joga ===================
  await h(page, 'carregarTeste', '1. e4 e5 2. f3 Qh4+', 'w', 'facil')
  await page.locator('[data-vinheta="xeque"]').waitFor({ timeout: 15000 })
  conferir('xeque no seu rei: a borda fica vermelha', true)
  conferir('e o ambiente abaixa', (await h(page, 'golpeQuePesa')).abafado)
  await h(page, 'jogar', 'g2', 'g3')
  await page.waitForFunction(() => document.querySelector('[data-vinheta]')?.getAttribute('data-vinheta') !== 'xeque', null, { timeout: 15000, polling: 200 })
  conferir('saindo do xeque, a borda some', true)
  await esperarParar(page)

  // =================== blitz: o coração e o tique ===================
  await h(page, 'carregarTeste', '1. e4 e5', 'w', 'facil', '3+2')
  await esperarParar(page)
  await page.evaluate(() => (window.__sonsTocados.length = 0))
  await h(page, 'ajustarRelogio', 'w', 15_000)
  await page.waitForTimeout(2200)
  const comPoucoTempo = await page.evaluate(() => [...window.__sonsTocados])
  conferir('abaixo de 20 s, o coração bate', comPoucoTempo.includes('coracao') && !comPoucoTempo.includes('tique'), comPoucoTempo.join(' '))
  await h(page, 'ajustarRelogio', 'w', 8_000)
  await page.waitForTimeout(2600)
  const quaseNoFim = await page.evaluate(() => [...window.__sonsTocados])
  conferir('nos últimos 10 s, o tique do relógio', quaseNoFim.filter((s) => s === 'tique').length >= 2, quaseNoFim.join(' '))
  await h(page, 'carregarTeste', '1. e4 e5', 'w', 'facil')
  await page.context().close()

  // =================== o replay (12/12) ===================
  // o mate do pastor com a Expansão da rainha; depois, sem a habilidade vestida, o Assistir do Perfil passa a partida de
  // novo: a captura sai com a Expansão (o golpe e a vestimenta guardados na partida), sem partida aberta nem a taça
  const assistindo = await abrir()
  const lanceDoReplay = async () => Number(await assistindo.locator('[data-replay]').getAttribute('data-replay-lance'))
  const esperarLance = (n) => assistindo.waitForFunction((n) => document.querySelector('[data-replay]')?.getAttribute('data-replay-lance') === String(n) && !document.querySelector('[data-replay-animando]'), n, { timeout: 60000, polling: 100 })
  await h(assistindo, 'vestirParaTeste', { q: { golpe: 'empurrao' } })
  await h(assistindo, 'carregarTeste', '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6', 'w', 'facil')
  await esperarParar(assistindo)
  await h(assistindo, 'jogar', 'h5', 'f7')
  // no meio do lance, o que vem de fora (a personalização que muda, os modelos que chegam no celular lento) sincroniza as
  // peças: antes, a rainha que lutava e a vítima saíam da cena e o lance ficava andando pra sempre (o mate com a Expansão
  // preso no CI, 26/12). Agora espera o lance terminar
  await assistindo.waitForTimeout(1500)
  const andavaNaSincronizacao = await h(assistindo, 'lanceAndando')
  await h(assistindo, 'sincronizarDeFora')
  await esperarParar(assistindo, 'a Expansão com a sincronização de fora no meio')
  conferir('a sincronização de fora no meio do lance não o prende', andavaNaSincronizacao, 'o lance já tinha acabado quando ela veio')
  const doMate = await h(assistindo, 'partidaAtual')
  conferir(
    'a partida guarda o golpe e o que as peças de quem joga vestiam',
    doMate?.status === 'FINALIZADA' && doMate.golpes?.[6] === 'empurrao' && doMate.vestimentaDoJogador?.q?.golpe === 'empurrao',
    JSON.stringify({ status: doMate?.status, golpes: doMate?.golpes, vestimenta: doMate?.vestimentaDoJogador }),
  )
  await h(assistindo, 'vestirParaTeste', {})
  await irAoMenu(assistindo)
  await assistindo.locator('[data-passeio="perfil"]').click()
  const secaoDasPartidas = assistindo.getByRole('button', { name: /^Partidas \(/ })
  if ((await secaoDasPartidas.getAttribute('aria-expanded')) === 'false') await secaoDasPartidas.click()
  await assistindo.locator(`[data-assistir="${doMate.id}"]`).click()
  await assistindo.locator('[data-replay]').waitFor({ timeout: 20000 })
  conferir(
    'o Assistir abre o replay, tocando, sem partida aberta',
    (await assistindo.locator('[data-replay]').getAttribute('data-replay-total')) === '7' && (await assistindo.locator('[data-replay-tocando]').count()) === 1 && (await h(assistindo, 'partidaAtual')) === null,
  )
  await assistindo.locator('[data-replay-pausar]').click()
  await assistindo.locator('[data-replay-ir-ao-fim]').click()
  await esperarLance(7)
  conferir('no fim, o resultado da partida, sem a taça e sem o Novo jogo', (await assistindo.locator('[data-replay-fim]').innerText()).includes('Venceu') && (await assistindo.locator('[data-resultado]').count()) === 0 && (await assistindo.getByRole('button', { name: 'Novo jogo', exact: true }).count()) === 0)
  await assistindo.locator('[data-replay-anterior]').click()
  await esperarLance(6)
  conferir('voltar um lance monta a posição de antes', (await h(assistindo, 'problemasDoTabuleiro')).length === 0)
  await assistindo.evaluate(() => (window.__sonsTocados.length = 0))
  await assistindo.locator('[data-replay-proximo]').click()
  await assistindo.locator('[data-replay-animando="luta"]').waitFor({ timeout: 10000 })
  const comEmpurrao = await assistindo.waitForFunction(() => window.__sonsTocados.includes('empurrao:carrega'), null, { timeout: 30000, polling: 100 }).then(() => true, () => false)
  conferir('a captura do replay sai com o golpe guardado (a Expansão), mesmo sem ela vestida agora', comEmpurrao, (await assistindo.evaluate(() => window.__sonsTocados.join(' '))).slice(0, 300))
  await assistindo.locator('[data-replay-pular-luta]').click()
  await esperarLance(7)
  await assistindo.waitForTimeout(800)
  conferir('pular a luta termina o lance, com o tabuleiro em ordem', (await h(assistindo, 'problemasDoTabuleiro')).length === 0 && (await h(assistindo, 'partidaAtual')) === null, JSON.stringify(await h(assistindo, 'problemasDoTabuleiro')))
  await assistindo.locator('[data-aba-lances]').click()
  await assistindo.locator('[data-ir-ao-lance]').nth(2).click()
  await esperarLance(3)
  conferir('tocar num lance da aba leva até ele', (await lanceDoReplay()) === 3)
  await assistindo.locator('[data-replay-tocar]').click()
  const andou = await assistindo.waitForFunction(() => Number(document.querySelector('[data-replay]')?.getAttribute('data-replay-lance')) >= 4, null, { timeout: 20000, polling: 100 }).then(() => true, () => false)
  conferir('reproduzir anda sozinho', andou)
  await assistindo.locator('[data-replay-pausar]').click()
  // a análise: o Nf6 que deixa o mate é erro grave
  await assistindo.locator('[data-analisar]').click()
  await assistindo.locator('[data-analise="pronta"], [data-analise="falhou"]').waitFor({ timeout: 120000 })
  const analisada = await assistindo.locator('[data-analise]').getAttribute('data-analise')
  conferir('o Stockfish analisa a partida', analisada === 'pronta', (await assistindo.locator('[data-analise]').innerText()).slice(0, 200))
  conferir('o lance que deixou o mate (Nf6) fica marcado como erro grave', (await assistindo.locator('[data-ir-ao-lance]').nth(5).locator('[data-marca="??"]').count()) === 1)
  await assistindo.locator('[data-ir-ao-lance]').nth(5).click()
  await esperarLance(6)
  conferir('e no lance dele, o erro e o melhor lance', (await assistindo.locator('[data-marca-do-lance="??"]').count()) === 1 && (await assistindo.locator('[data-marca-do-lance]').innerText()).includes('O melhor era'))
  await assistindo.getByRole('button', { name: 'Voltar', exact: true }).first().click()
  await assistindo.locator('[data-historico]').waitFor({ timeout: 20000 })
  conferir('o Voltar sai do replay e reabre o Perfil', (await assistindo.locator('[data-replay]').count()) === 0 && (await h(assistindo, 'cena')).menu && (await h(assistindo, 'problemasDoTabuleiro')).length === 0)
  await assistindo.context().close()

  // =================== menos movimento ===================
  const calma = await abrir({ menosMovimento: true })
  const semMovimento = await capturarObservando(calma, RAINHA_TOMA_PEAO)
  conferir('com menos movimento, a câmera fica onde está', semMovimento.visto.menorDistancia >= semMovimento.antes.camera * 0.995, `${semMovimento.antes.camera.toFixed(2)} → ${semMovimento.visto.menorDistancia.toFixed(2)}`)
  conferir('mas o golpe ainda congela no impacto', semMovimento.depois.golpe.congelamentos > semMovimento.antes.golpe.congelamentos)
  await calma.context().close()

  // =================== os efeitos prontos antes da primeira luta (4/12) ===================
  // com o desenho ligado: depois da preparação (cena/aquecerEfeitos.ts), a primeira luta com habilidade não monta programa
  // novo na placa de vídeo (no celular fraco, montar travava a tela na primeira vez de cada efeito). A Expansão da rainha
  // no mate do pastor: a partida acaba ali, sem a resposta da máquina no meio
  const desenhando = await abrir({}, { desenhar: true })
  const comecouAPreparar = Date.now()
  // sem terminar, o erro diz em que etapa ela parou
  await desenhando.waitForFunction(() => window.__xadrez.programasDaPlaca().aquecidos, null, { timeout: 120000, polling: 500 }).catch(async () => {
    throw new Error(`a preparação dos efeitos não terminou em 120 s: ${JSON.stringify(await h(desenhando, 'aquecimento'))}`)
  })
  const { demora } = await h(desenhando, 'aquecimento')
  const preparou = ((Date.now() - comecouAPreparar) / 1000).toFixed(0) + (demora ? `, com uma espera no limite: ${demora}` : '')
  await h(desenhando, 'vestirParaTeste', { q: { golpe: 'empurrao' } })
  await h(desenhando, 'carregarTeste', '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6', 'w', 'facil')
  await esperarParar(desenhando, 'desenhando, a partida montada')
  await desenhando.waitForTimeout(1500)
  const antesDaLuta = (await h(desenhando, 'programasDaPlaca')).programas
  await h(desenhando, 'jogar', 'h5', 'f7')
  // desenhando no processador, a luta anda a uns 3 quadros por segundo e às vezes passava dos 120 s (no CI, 26/12: o
  // mesmo commit passou num ramo e não no outro); o job tem 40 min e leva uns 17
  await esperarParar(desenhando, 'desenhando, o mate com a Expansão', 300000)
  await desenhando.waitForTimeout(1500)
  const depoisDaLuta = (await h(desenhando, 'programasDaPlaca')).programas
  const novos = depoisDaLuta.filter((p) => !antesDaLuta.includes(p))
  conferir('a primeira luta com habilidade não monta programa novo na placa de vídeo (os efeitos já estavam prontos)', antesDaLuta.length > 5 && novos.length === 0, `${antesDaLuta.length} antes (preparados em ${preparou} s); novos: ${novos.join(' | ')}`)

  // as imagens do fim pra compartilhar (compartilhar/), montadas no 3D de verdade: as três, no tamanho pequeno. Saem no
  // log (FOTO <tipo> <base64>), pra serem vistas fora do CI
  const vitoria = desenhando.locator('[data-resultado="venceu"]')
  await vitoria.waitFor({ timeout: 60000 })
  await vitoria.locator('[data-compartilhar]').click()
  const folha = desenhando.locator('[data-compartilhar-partida]')
  await folha.waitFor({ timeout: 10000 })
  await desenhando.waitForFunction(() => [...document.querySelectorAll('[data-compartilhar-partida] [data-foto]')].every((b) => b.getAttribute('data-estado') !== 'preparando'), null, { timeout: 240000, polling: 500 })
  const fotos = await desenhando.evaluate(() =>
    Promise.all(
      [...document.querySelectorAll('[data-compartilhar-partida] [data-foto]')].map(async (botao) => {
        const tipo = botao.getAttribute('data-foto')
        const estado = botao.getAttribute('data-estado')
        const img = botao.querySelector('img')
        if (!img) return { tipo, estado }
        await img.decode().catch(() => {})
        const bytes = new Uint8Array(await (await fetch(img.src)).arrayBuffer())
        let binario = ''
        for (const byte of bytes) binario += String.fromCharCode(byte)
        return { tipo, estado, largura: img.naturalWidth, altura: img.naturalHeight, kb: Math.round(bytes.length / 1024), base64: btoa(binario) }
      }),
    ),
  )
  conferir(
    'as três imagens pra compartilhar saem (o tabuleiro, a rendição e o cartão), em 1080 × 1350 e abaixo de 600 KB',
    fotos.length === 3 && fotos.every((f) => f.estado === 'pronta' && f.largura === 1080 && f.altura === 1350 && f.kb < 600),
    JSON.stringify(fotos.map(({ base64: _, ...f }) => f)),
  )
  mkdirSync('testes/saidas/compartilhar', { recursive: true })
  for (const foto of fotos) {
    if (!foto.base64) continue
    writeFileSync(`testes/saidas/compartilhar/${foto.tipo}.jpg`, Buffer.from(foto.base64, 'base64'))
    console.log(`FOTO ${foto.tipo} ${foto.base64}`)
  }
  await folha.locator('[data-foto="cartao"]').click()
  conferir('tocar numa imagem a mostra grande, e o Baixar leva ela', (await folha.locator('[data-foto-escolhida]').getAttribute('data-foto-escolhida')) === 'cartao' && (await folha.locator('[data-baixar-foto]').getAttribute('download')) === 'xadrez-caotico-cartao.jpg')
  await desenhando.keyboard.press('Escape')
  await folha.waitFor({ state: 'detached', timeout: 10000 })
  await vitoria.getByRole('button', { name: 'Fechar' }).first().click()
  conferir('fechado o resultado, o Compartilhar fica no alto da partida', await desenhando.locator('[data-compartilhar-fim]').isVisible())
  await desenhando.context().close()

  conferir('nenhum erro na página', erros.length === 0, erros.join(' | '))
} catch (e) {
  falhas++
  console.log('FALHOU (parou):', e.message.split('\n')[0])
} finally {
  await browser.close()
}
console.log(falhas ? `\n${falhas} conferência(s) falharam` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
