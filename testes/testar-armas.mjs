// O ataque de cada arma na captura: o som de cada efeito toca e o tabuleiro termina em ordem (a vítima some, quem
// capturou fica na casa). Também os passos no ritmo dos pés e o som do saque da katana e da espada.
// Precisa do site no ar (npm run dev). O desenho 3D fica desligado; os efeitos rodam do mesmo jeito.
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const SITE = 'http://127.0.0.1:5184/xadrez-caotico/'
let falhas = 0
const conferir = (nome, cond, extra = '') => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${nome}${extra ? ' — ' + extra : ''}`)
  if (!cond) falhas++
}

// o som precisa tocar de verdade (é como se confere qual efeito rodou): o navegador libera sem gesto
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const page = await (await browser.newContext({ viewport: { width: 1100, height: 800 } })).newPage()
page.setDefaultTimeout(120000)
const erros = []
page.on('pageerror', (e) => erros.push(e.message.slice(0, 300)))
await page.addInitScript(() => {
  window.__semDesenho = true
  localStorage.setItem('xadrez:config', JSON.stringify({ qualidade: 'baixa', qualidadeEscolhida: true, som: true, ambiente: false }))
})
const h = (fn, ...args) => page.evaluate(({ fn, args }) => window.__xadrez[fn](...args), { fn, args })
const esperarParar = async () => {
  await page.waitForTimeout(400)
  await page.waitForFunction(() => !window.__xadrez.ocupado(), null, { timeout: 120000, polling: 250 })
  await page.waitForTimeout(600)
}
const sons = () => page.evaluate(() => [...window.__sonsTocados])
const limparSons = () => page.evaluate(() => (window.__sonsTocados.length = 0))
/** A luta sem arma: o jab antes do direto, ou a perna no ar antes do chute, e a vítima caindo. */
// os dois golpes de mãos correm e pulam (o vento do pulo, `chute:ar`) antes de acertar
const socou = ({ tocados }) => tocados.indexOf('chute:ar') >= 0 && tocados.indexOf('chute:ar') < tocados.indexOf('soco') && tocados.some((s) => s.startsWith('queda:'))
const chutou = ({ tocados }) => tocados.indexOf('chute:ar') >= 0 && tocados.indexOf('chute:ar') < tocados.indexOf('chute') && tocados.some((s) => s.startsWith('queda:'))

/** Monta a posição com a peça de quem joga vestida, captura e devolve os sons tocados e o estado do tabuleiro. */
/** `vigiar`: anota por onde a vítima passou (o `caminho` volta com o quanto ela andou, o mais longe do meio do
 * tabuleiro e o mais baixo). */
async function capturar(nome, { pgn, vestir, de, para, promocao = null, vigiar = false }) {
  await h('vestirParaTeste', vestir)
  await h('carregarTeste', pgn, 'w')
  await esperarParar()
  await limparSons()
  if (vigiar) await h('vigiarPeca', para)
  await h('jogar', de, para)
  if (promocao) {
    await page.locator('[role=dialog] button').first().waitFor({ timeout: 20000 })
    await h('escolherPromocao', promocao)
  }
  await esperarParar()
  const tocados = await sons()
  const problemas = await h('problemasDoTabuleiro')
  const pecaNaCasa = (await h('fen')).split(' ')[0]
  let caminho = null
  if (vigiar) {
    const pontos = await page.evaluate(() => window.__pecaVigiada ?? [])
    const [x0, , z0] = pontos[0] ?? [0, 0, 0]
    caminho = {
      andou: Math.max(0, ...pontos.map(([x, , z]) => Math.hypot(x - x0, z - z0))),
      longe: Math.max(0, ...pontos.map(([x, , z]) => Math.max(Math.abs(x), Math.abs(z)))),
      baixo: Math.min(...pontos.map(([, y]) => y)),
      alto: Math.max(...pontos.map(([, y]) => y)),
      /** Pra que lado foi (o último ponto, em relação ao primeiro). */
      rumo: pontos.length ? [pontos[pontos.length - 1][0] - x0, pontos[pontos.length - 1][2] - z0] : [0, 0],
    }
  }
  return { nome, tocados, problemas, pecaNaCasa, caminho }
}

try {
  await page.goto(SITE, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { timeout: 120000, polling: 300 })
  // o primeiro clique libera o som, como faria quem joga
  await page.mouse.click(5, 5)
  await page.waitForFunction(() => window.__xadrez.somLiberado?.() ?? true, null, { timeout: 10000, polling: 200 }).catch(() => {})

  // =================== torre ===================
  // os sons em ordem (cada um depois do anterior)
  const naOrdem = (tocados, sons) => sons.every((som, i) => i === 0 || tocados.indexOf(sons[i - 1]) < tocados.indexOf(som)) && sons.every((som) => tocados.includes(som))
  const COM_TORRE = { pgn: '1. a4 h5 2. a5 h4 3. a6 bxa6', de: 'a1', para: 'a6' }
  const marreta = await capturar('marreta', { ...COM_TORRE, vestir: { r: { arma: 'marreta' } } })
  conferir('marreta: a pancada com rachaduras e tremor, e o tabuleiro em ordem', marreta.tocados.includes('marreta:impacto') && marreta.problemas.length === 0, `${marreta.tocados.join(' ')} | ${marreta.problemas.join('; ')}`)
  const machado = await capturar('machado', { ...COM_TORRE, vestir: { r: { arma: 'machado' } } })
  conferir('machado: corta a peça ao meio, com som próprio', machado.tocados.includes('machado:corte') && !machado.tocados.includes('marreta:impacto') && machado.problemas.length === 0, `${machado.tocados.join(' ')} | ${machado.problemas.join('; ')}`)
  const maca = await capturar('maca', { ...COM_TORRE, vestir: { r: { arma: 'maca' } } })
  conferir(
    'maça: a peça presa nos espinhos, sacudida e solta, cada parte com som',
    ['maca:espinhos', 'maca:sacode', 'maca:solta'].every((s) => maca.tocados.includes(s)) && maca.problemas.length === 0,
    `${maca.tocados.join(' ')} | ${maca.problemas.join('; ')}`,
  )
  const macaNoCavalo = await capturar('maça no cavalo', { pgn: '1. a4 Nc6 2. a5 Nxa5', de: 'a1', para: 'a5', vestir: { r: { arma: 'maca' } } })
  conferir(
    'maça num cavalo: o cavaleiro fica preso, e o cavalo relincha e foge',
    ['maca:espinhos', 'fuga:n', 'maca:solta'].every((s) => macaNoCavalo.tocados.includes(s)) && macaNoCavalo.problemas.length === 0,
    `${macaNoCavalo.tocados.join(' ')} | ${macaNoCavalo.problemas.join('; ')}`,
  )
  conferir('numa peça que não é cavalo, nada foge', !maca.tocados.includes('fuga:n'), maca.tocados.join(' '))
  // os Martelos do Juízo: um golpe só, no peito, de longe (a1xa6: a torre para a uma casa, arremessa e corre o resto) e
  // de perto (o cavalo em h2, vizinho da torre: arremessa da casa dela)
  const ordemDosMartelos = ['martelos:saca', 'martelos:arremessa', 'martelos:peito', 'martelos:desce', 'martelos:esmaga', 'martelos:pega', 'marreta:guarda']
  const umGolpeSo = (tocados) => tocados.filter((som) => som === 'martelos:peito').length === 1 && !tocados.includes('martelos:ombro')
  const martelos = await capturar('martelos de longe', { ...COM_TORRE, vestir: { r: { arma: 'martelos' } } })
  conferir(
    'martelos de longe: saca, arremessa, corre, bate no peito, o arremessado esmaga, volta pra mão e guarda',
    naOrdem(martelos.tocados, ordemDosMartelos) && umGolpeSo(martelos.tocados) && martelos.problemas.length === 0,
    `${martelos.tocados.join(' ')} | ${martelos.problemas.join('; ')}`,
  )
  const martelosDePerto = await capturar('martelos de perto', { pgn: '1. Nc3 Nf6 2. Nb1 Ng4 3. Nc3 Nxh2', de: 'h1', para: 'h2', vestir: { r: { arma: 'martelos' } } })
  conferir(
    'martelos de perto (num cavalo): o mesmo golpe só, na testa do cavalo',
    naOrdem(martelosDePerto.tocados, ordemDosMartelos) && umGolpeSo(martelosDePerto.tocados) && martelosDePerto.problemas.length === 0,
    `${martelosDePerto.tocados.join(' ')} | ${martelosDePerto.problemas.join('; ')}`,
  )
  await h('forcarGolpeSemArma', 'chute')
  const torreSemArma = await capturar('torre sem arma', { ...COM_TORRE, vestir: {} })
  conferir('torre sem arma: chuta, sem marreta', chutou(torreSemArma) && !torreSemArma.tocados.includes('marreta:impacto') && torreSemArma.problemas.length === 0, `${torreSemArma.tocados.join(' ')} | ${torreSemArma.problemas.join('; ')}`)
  // o Coliseu (ideia do usuário, 9/12), no próprio tabuleiro (10/12): a torre corre sacando o martelo (sem arma, uma
  // marreta surge nas costas) enquanto a muralha e as colunas sobem do chão, pula e acerta o peito da peça, que voa longe
  // (no rumo que cabe no tabuleiro); a torre arranca as correntes do chão, estica, puxa e as colunas tombam em cima da
  // peça, que afunda com elas
  const COLISEU = ['anime:brilho', 'coliseu:muralha', 'coliseu:ergue', 'coliseu:salta', 'coliseu:acerta', 'coliseu:pousa', 'coliseu:arranca', 'coliseu:estica', 'coliseu:range', 'coliseu:tomba', 'coliseu:esmaga', 'coliseu:afunda']
  const coliseu = await capturar('coliseu', { ...COM_TORRE, vestir: { r: { golpe: 'coliseu' } }, vigiar: true })
  conferir('coliseu: a muralha e as colunas subindo, o pulo com o martelo, o voo, as correntes e o esmagamento', naOrdem(coliseu.tocados, COLISEU) && coliseu.tocados.includes('marreta:saca') && coliseu.problemas.length === 0, `${coliseu.tocados.join(' ')} | ${coliseu.problemas.join('; ')}`)
  conferir('no coliseu, a peça voa longe e afunda no chão', coliseu.caminho.andou > 1.5 && coliseu.caminho.baixo < -0.3, JSON.stringify(coliseu.caminho))
  const coliseuComMachado = await capturar('coliseu com o machado', { ...COM_TORRE, vestir: { r: { arma: 'machado', golpe: 'coliseu' } } })
  conferir('com o machado, o coliseu continua valendo (sem o corte do machado)', naOrdem(coliseuComMachado.tocados, COLISEU) && !coliseuComMachado.tocados.includes('machado:corte') && coliseuComMachado.problemas.length === 0, `${coliseuComMachado.tocados.join(' ')} | ${coliseuComMachado.problemas.join('; ')}`)
  // o Ás (18/12), de qualquer peça: a quadra subindo, o saque, a recepção, o levantamento, o bloqueio, o corte pela
  // paralela, a peça capturada jogada pra fora do tabuleiro e a festa do time
  const AS = ['anime:brilho', 'as:quadra', 'as:lanca', 'as:saque', 'as:manchete', 'as:levanta', 'as:bloqueio', 'as:corte', 'as:acerta', 'as:grito', 'as:quica', 'as:festa', 'as:desce']
  const asDoPeao = await capturar('ás do peão', { pgn: '1. e4 d5', de: 'e4', para: 'd5', vestir: { p: { golpe: 'as' } }, vigiar: true })
  conferir('ás: a quadra, o saque, a recepção, o levantamento, o corte, a bolada, os quiques e a festa, e o tabuleiro em ordem', naOrdem(asDoPeao.tocados, AS) && asDoPeao.problemas.length === 0, `${asDoPeao.tocados.join(' ')} | ${asDoPeao.problemas.join('; ')}`)
  conferir('no ás, a peça capturada vai pra quadra e voa longe', asDoPeao.caminho.andou > 2, JSON.stringify(asDoPeao.caminho))
  const asDaTorre = await capturar('ás da torre', { ...COM_TORRE, vestir: { r: { golpe: 'as' } } })
  conferir('o ás vale em qualquer peça (a torre)', naOrdem(asDaTorre.tocados, AS) && asDaTorre.problemas.length === 0, `${asDaTorre.tocados.join(' ')} | ${asDaTorre.problemas.join('; ')}`)
  // a Palma Celestial (25/12), de qualquer peça: as outras peças afundam, as nuvens se juntam, quem captura salta pro céu,
  // a luz abre as nuvens, a palma gigante se forma e desce, e a marca da mão fica no tabuleiro com a peça achatada no
  // fundo; a marca fecha e as outras voltam
  const PALMA = ['anime:brilho', 'palma:saudacao', 'palma:afundam', 'palma:nuvens', 'palma:salta', 'palma:ceu', 'palma:forma', 'palma:desce', 'palma:esmaga', 'palma:desfaz', 'palma:fecha']
  const palmaDoPeao = await capturar('palma do peão', { pgn: '1. e4 d5', de: 'e4', para: 'd5', vestir: { p: { golpe: 'palma' } }, vigiar: true })
  conferir('palma: as nuvens, o salto, a palma gigante descendo, a marca fechando e o tabuleiro em ordem', naOrdem(palmaDoPeao.tocados, PALMA) && palmaDoPeao.problemas.length === 0, `${palmaDoPeao.tocados.join(' ')} | ${palmaDoPeao.problemas.join('; ')}`)
  conferir('na palma, a peça é achatada no fundo da marca, na casa dela', palmaDoPeao.caminho.andou < 0.3 && palmaDoPeao.caminho.baixo < -0.3, JSON.stringify(palmaDoPeao.caminho))
  // com a lança na mão direita, o cavaleiro usa a esquerda (a palma espelhada)
  const palmaDoCavalo = await capturar('palma do cavalo', { pgn: '1. Nc3 d5', de: 'c3', para: 'd5', vestir: { n: { arma: 'lanca', golpe: 'palma' } } })
  conferir('a palma vale em qualquer peça (o cavalo com a lança, a mão esquerda)', naOrdem(palmaDoCavalo.tocados, PALMA) && palmaDoCavalo.problemas.length === 0, `${palmaDoCavalo.tocados.join(' ')} | ${palmaDoCavalo.problemas.join('; ')}`)
  await h('forcarGolpeSemArma', null)

  // =================== peão ===================
  // a vítima é um cavalo
  const COM_PEAO = { pgn: '1. e4 Nc6 2. d4 a6 3. d5 a5', de: 'd5', para: 'c6' }
  const katana = await capturar('katana', { ...COM_PEAO, vestir: { p: { arma: 'katana' } } })
  conferir('a katana tem som ao sair da bainha', katana.tocados.includes('katana:saca') && !katana.tocados.includes('espada:saca'), katana.tocados.join(' '))
  conferir('a katana sem a habilidade equipada não retalha', !katana.tocados.includes('retalho:corte'), katana.tocados.join(' '))
  const espada = await capturar('espada', { ...COM_PEAO, vestir: { p: { arma: 'espada' } } })
  conferir('a espada tem outro som ao sair da bainha', espada.tocados.includes('espada:saca') && !espada.tocados.includes('katana:saca'), espada.tocados.join(' '))
  // a kunai (29/11): uma em cada mão, sacadas das bolsas das coxas e arremessadas de longe, com o som delas
  // os sons na ordem dada (cada um depois do anterior), todos tocados
  const kunai = await capturar('kunai', { ...COM_PEAO, vestir: { p: { arma: 'kunai' } } })
  conferir(
    'a kunai é de longe: o peão saca as duas, arremessa e elas cravam na peça (sem o som da katana nem da espada)',
    naOrdem(kunai.tocados, ['kunai:saca', 'kunai:arremessa', 'kunai:crava']) && !kunai.tocados.includes('katana:saca') && !kunai.tocados.includes('espada:saca') && kunai.problemas.length === 0,
    `${kunai.tocados.join(' ')} | ${kunai.problemas.join('; ')}`,
  )
  // a Ceifadora (12/12): o peão gira com ela; com a casa de trás ocupada, usa dali: a foice desce no arco cortando a peça,
  // crava no chão e volta (dxe3, a dama em d1)
  const semCeifadoraDaKatana = (r) => !r.tocados.includes('katana:saca') && !r.tocados.includes('espada:saca') && r.problemas.length === 0
  const ceifadora = await capturar('ceifadora de perto', { pgn: '1. Nf3 e5 2. a3 e4 3. a4 e3', de: 'd2', para: 'e3', vestir: { p: { arma: 'ceifadora' } } })
  conferir(
    'a Ceifadora de perto: o peão gira, a foice corta a peça, crava no chão e volta pra mão (sem o som da katana nem da espada)',
    naOrdem(ceifadora.tocados, ['ceifadora:saca', 'ceifadora:gira', 'ceifadora:solta', 'ceifadora:corta', 'ceifadora:chao', 'ceifadora:recolhe']) && !ceifadora.tocados.includes('ceifadora:crava') && semCeifadoraDaKatana(ceifadora),
    `${ceifadora.tocados.join(' ')} | ${ceifadora.problemas.join('; ')}`,
  )
  // com as casas de trás livres, o sorteio do lance (casaDoRecuo; neste, d3) o faz recuar e usar de longe: a foice
  // voa, engancha entre o ombro e o pescoço e ele puxa, cortando
  const ceifadoraDeLonge = await capturar('ceifadora de longe', { ...COM_PEAO, vestir: { p: { arma: 'ceifadora' } } })
  conferir(
    'a Ceifadora de longe: o peão recua, gira, arremessa, a foice engancha, corta e volta',
    naOrdem(ceifadoraDeLonge.tocados, ['ceifadora:saca', 'ceifadora:gira', 'ceifadora:solta', 'ceifadora:crava', 'ceifadora:corta', 'ceifadora:recolhe']) && !ceifadoraDeLonge.tocados.includes('ceifadora:chao') && semCeifadoraDaKatana(ceifadoraDeLonge),
    `${ceifadoraDeLonge.tocados.join(' ')} | ${ceifadoraDeLonge.problemas.join('; ')}`,
  )
  await h('forcarGolpeSemArma', 'socos')
  const semArma = await capturar('sem arma', { ...COM_PEAO, vestir: {} })
  conferir('sem arma, não há som de saque', !semArma.tocados.some((s) => s.endsWith(':saca')), semArma.tocados.join(' '))
  conferir('o peão sem arma luta com os punhos: um jab e o direto', socou(semArma) && semArma.problemas.length === 0, `${semArma.tocados.join(' ')} | ${semArma.problemas.join('; ')}`)
  await h('forcarGolpeSemArma', 'chute')
  const peaoChuta = await capturar('peão chuta', { ...COM_PEAO, vestir: {} })
  conferir('ou com um chute', chutou(peaoChuta) && peaoChuta.problemas.length === 0, `${peaoChuta.tocados.join(' ')} | ${peaoChuta.problemas.join('; ')}`)
  await h('forcarGolpeSemArma', null)
  const retalho = await capturar('retalhamento', { ...COM_PEAO, vestir: { p: { arma: 'katana', golpe: 'retalhamento' } } })
  conferir(
    'retalhamento equipado: vários cortes e a peça em pedaços',
    retalho.tocados.filter((s) => s === 'retalho:corte').length >= 3 && retalho.tocados.includes('retalho:pedacos') && retalho.problemas.length === 0,
    `${retalho.tocados.join(' ')} | ${retalho.problemas.join('; ')}`,
  )
  // com a katana, o iaido antes (pedido do usuário, 12/12): a lâmina desliza um pouco, o fôlego e o saque; depois dos
  // cortes, a katana gira na mão e volta pra bainha
  conferir(
    'com a katana, o iaido antes dos cortes e o giro depois, e ela termina guardada',
    ['iaido:desliza', 'iaido:inspira', 'iaido:expira', 'katana:saca'].every((som) => retalho.tocados.includes(som)) &&
      retalho.tocados.indexOf('iaido:expira') < retalho.tocados.indexOf('retalho:corte') &&
      retalho.tocados.filter((s) => s === 'katana:gira').length >= 3 &&
      (await h('katanasNaMao')) === 0,
    retalho.tocados.join(' '),
  )
  // o retalhamento vale com qualquer arma (30/11): com a espada, corta com ela; sem arma, com a lâmina de energia (sem socos)
  const retalhou = (r) => r.tocados.filter((s) => s === 'retalho:corte').length >= 3 && r.tocados.includes('retalho:pedacos') && r.problemas.length === 0
  const retalhoDeEspada = await capturar('retalhamento com espada', { ...COM_PEAO, vestir: { p: { arma: 'espada', golpe: 'retalhamento' } } })
  conferir('com a espada na mão, retalha com ela', retalhou(retalhoDeEspada) && retalhoDeEspada.tocados.includes('espada:saca'), retalhoDeEspada.tocados.join(' '))
  const retalhoSemArma = await capturar('retalhamento sem arma', { ...COM_PEAO, vestir: { p: { golpe: 'retalhamento' } } })
  conferir('sem arma, retalha com a lâmina de energia, sem socos', retalhou(retalhoSemArma) && !retalhoSemArma.tocados.some((s) => s.startsWith('soco') || s.startsWith('chute')), retalhoSemArma.tocados.join(' '))
  const retalhoDeKunai = await capturar('retalhamento com kunai', { ...COM_PEAO, vestir: { p: { arma: 'kunai', golpe: 'retalhamento' } } })
  conferir('com as kunais, vai até a peça e retalha com elas (sem arremessar)', retalhou(retalhoDeKunai) && !retalhoDeKunai.tocados.includes('kunai:arremessa'), retalhoDeKunai.tocados.join(' '))

  // =================== os blocos de habilidade e a katana ===================
  // duas habilidades equipadas: a captura pergunta qual usar; escolhido o Oito Encadeado, a katana fica na bainha
  await h('vestirParaTeste', { p: { arma: 'katana', golpe: 'retalhamento', golpe2: 'dempsey' } })
  await h('carregarTeste', COM_PEAO.pgn, 'w')
  await esperarParar()
  await limparSons()
  await h('jogar', COM_PEAO.de, COM_PEAO.para)
  await page.locator('[data-escolha-de-habilidade]').waitFor({ timeout: 10000 })
  const opcoesDaEscolha = await page.locator('[data-escolher-habilidade]').evaluateAll((botoes) => botoes.map((b) => b.dataset.escolherHabilidade))
  conferir('com duas habilidades equipadas, a captura pergunta qual usar', opcoesDaEscolha.join(',') === 'retalhamento,dempsey', opcoesDaEscolha.join(','))
  await h('escolherHabilidade', 'dempsey')
  await esperarParar()
  const escolhida = await sons()
  conferir('escolhido o Oito Encadeado, ele sai (e não o retalhamento)', escolhida.includes('dempsey:final') && !escolhida.includes('retalho:corte') && !escolhida.includes('katana:saca'), escolhida.join(' '))
  // a katana que ficou fora da bainha (um gesto com ela cortado pela captura) volta pra ela antes dos ganchos
  await h('vestirParaTeste', { p: { arma: 'katana', golpe: 'dempsey' } })
  await h('carregarTeste', COM_PEAO.pgn, 'w')
  await esperarParar()
  await h('sacarKatanaParaTeste', COM_PEAO.de)
  const antesDaCaptura = await h('katanasNaMao')
  await limparSons()
  await h('jogar', COM_PEAO.de, COM_PEAO.para)
  conferir('com uma habilidade só, a captura não pergunta', (await page.locator('[data-escolha-de-habilidade]').count()) === 0)
  await page.waitForFunction(() => window.__sonsTocados.includes('dempsey:gancho'), null, { timeout: 30000, polling: 50 })
  const naHoraDosGanchos = await h('katanasNaMao')
  await esperarParar()
  conferir('a katana que estava na mão volta pra bainha antes do Oito Encadeado', antesDaCaptura === 1 && naHoraDosGanchos === 0, `${antesDaCaptura} → ${naHoraDosGanchos}`)
  // e no passo de sempre
  await h('vestirParaTeste', { p: { arma: 'katana' } })
  await h('carregarTeste', '1. e4 a6', 'w')
  await esperarParar()
  await h('sacarKatanaParaTeste', 'e4')
  await h('jogar', 'e4', 'e5')
  await esperarParar()
  conferir('andando, a katana que estava na mão também volta pra bainha', (await h('katanasNaMao')) === 0)

  // =================== a escolha do golpe (5/12) ===================
  // em toda captura, "Como capturar?": as habilidades, o golpe da arma, os socos e o chute (o cavalo, as patas), com o
  // último daquela peça marcado. Com a escolha desligada (o `jogar` de sempre dos testes), só as habilidades
  /** Joga perguntando o golpe e devolve as opções e a marcada. */
  const perguntarGolpe = async (pgn, de, para) => {
    await h('carregarTeste', pgn, 'w')
    await esperarParar()
    await limparSons()
    await h('jogar', de, para, true)
    await page.locator('[data-escolha-de-habilidade]').waitFor({ timeout: 10000 })
    const opcoes = await page.locator('[data-escolher-habilidade]').evaluateAll((botoes) => botoes.map((b) => b.dataset.escolherHabilidade))
    const marcada = await page.locator('[data-escolher-habilidade][data-marcada]').getAttribute('data-escolher-habilidade')
    return { opcoes, marcada }
  }
  const BISPO_CAPTURA = { pgn: '1. e4 e5 2. Bc4 d6', de: 'c4', para: 'f7' }
  await page.evaluate(() => localStorage.removeItem('xadrez:ultimoGolpe'))
  await h('vestirParaTeste', { b: { arma: 'cajado', golpe: 'caixao' } })
  const primeira = await perguntarGolpe(BISPO_CAPTURA.pgn, BISPO_CAPTURA.de, BISPO_CAPTURA.para)
  conferir('a captura pergunta como capturar: a habilidade, a arma, os socos e o chute', primeira.opcoes.join(',') === 'caixao,normal,socos,chute', primeira.opcoes.join(','))
  conferir('da primeira vez, a habilidade vem marcada', primeira.marcada === 'caixao', String(primeira.marcada))
  await h('escolherHabilidade', 'socos')
  await page.waitForFunction(() => window.__sonsTocados.includes('chute:ar'), null, { timeout: 30000, polling: 50 })
  const nasCostas = await h('armasNasCostas')
  await esperarParar()
  const deSocos = await sons()
  conferir('escolhidos os socos, o bispo de cajado soca (sem o raio nem o caixão)', socou({ tocados: deSocos }) && !deSocos.includes('raio:q') && !deSocos.some((s) => s.startsWith('caixao')), deSocos.join(' '))
  conferir('nos socos, o cajado vai pras costas e volta pra mão na casa', nasCostas === 1 && (await h('armasNasCostas')) === 0, `${nasCostas} → ${await h('armasNasCostas')}`)
  conferir('o tabuleiro termina em ordem', (await h('problemasDoTabuleiro')).length === 0, (await h('problemasDoTabuleiro')).join('; '))
  const segunda = await perguntarGolpe(BISPO_CAPTURA.pgn, BISPO_CAPTURA.de, BISPO_CAPTURA.para)
  conferir('na captura seguinte, o último golpe da peça vem marcado', segunda.marcada === 'socos', String(segunda.marcada))
  await h('escolherHabilidade', 'normal')
  await esperarParar()
  const doCajado = await sons()
  conferir('escolhido o golpe normal, sai o da arma (o raio), sem a habilidade', doCajado.includes('raio:q') && !doCajado.some((s) => s.startsWith('caixao') || s.startsWith('soco')), doCajado.join(' '))
  await h('vestirParaTeste', { k: { arma: 'cetro' } })
  const doRei = await perguntarGolpe('1. e4 d5 2. Ke2 dxe4 3. Ke3 a6', 'e3', 'e4')
  conferir('o rei de cetro, sem habilidade: o golpe normal, os socos e o chute', doRei.opcoes.join(',') === 'normal,socos,chute', doRei.opcoes.join(','))
  await h('escolherHabilidade', 'chute')
  await esperarParar()
  const chuteDoRei = await sons()
  conferir('escolhido o chute, o rei chuta (sem a bola de fogo)', chutou({ tocados: chuteDoRei }) && !chuteDoRei.includes('magia:b'), chuteDoRei.join(' '))
  await h('vestirParaTeste', { n: { arma: 'lanca' } })
  const doCavalo = await perguntarGolpe('1. Nc3 d5', 'c3', 'd5')
  conferir('o cavalo de lança: o golpe normal e as patas', doCavalo.opcoes.join(',') === 'normal,patas', doCavalo.opcoes.join(','))
  await h('escolherHabilidade', 'patas')
  await esperarParar()
  const dasPatas = await sons()
  conferir('escolhidas as patas, o cavalo salta (sem a lança)', dasPatas.includes('golpe:n') && !dasPatas.includes('golpe:lanca'), dasPatas.join(' '))
  await h('vestirParaTeste', {})
  await h('carregarTeste', '1. e4 d5', 'w')
  await esperarParar()
  await h('jogar', 'e4', 'd5', true)
  await page.locator('[data-escolha-de-habilidade]').waitFor({ timeout: 10000 })
  conferir('o peão sem arma e sem habilidade, só com os socos e o chute, também pergunta', (await page.locator('[data-escolher-habilidade]').count()) === 2)
  await h('escolherHabilidade', 'socos')
  await esperarParar()
  await page.evaluate(() => localStorage.removeItem('xadrez:ultimoGolpe'))

  // =================== bispo, rainha e rei ===================
  const COM_BISPO = { pgn: '1. e4 e5 2. Bc4 d6', de: 'c4', para: 'f7' }
  // o livro de magia do bispo (30/11): voa pra frente, abre, as folhas viram e o feitiço sai das páginas e derruba a peça
  const livro = await capturar('livro de magia', { ...COM_BISPO, vestir: { b: { arma: 'livro' } } })
  conferir(
    'livro de magia: abre, as folhas viram, o feitiço sai e explode na peça — sem o raio do cajado',
    naOrdem(livro.tocados, ['livro:abre', 'livro:folheia', 'livro:feitico', 'explosao:b']) && !livro.tocados.includes('raio:q') && livro.problemas.length === 0,
    `${livro.tocados.join(' ')} | ${livro.problemas.join('; ')}`,
  )
  const cajado = await capturar('cajado', { ...COM_BISPO, vestir: { b: { arma: 'cajado' } } })
  conferir('cajado: o raio', cajado.tocados.includes('raio:q') && cajado.problemas.length === 0, cajado.tocados.join(' '))
  // a Prisão de Areia (bispo, ideia do usuário, 29/11): a areia forma um cristal em volta da peça, ele sobe um pouco e o
  // bispo compacta, esmagando; de longe, sem sair do lugar, com ou sem a arma
  const CAIXAO = ['anime:brilho', 'caixao:junta', 'caixao:sobe', 'caixao:aperta', 'caixao:esmaga', 'caixao:desfaz']
  const ateOAperto = (tocados) => tocados.slice(0, tocados.indexOf('caixao:esmaga'))
  const caixao = await capturar('caixão de areia', { ...COM_BISPO, vestir: { b: { golpe: 'caixao' } }, vigiar: true })
  conferir(
    'caixão de areia: o brilho, a areia juntando, a subida, o aperto, o esmagamento e a areia caindo — sem socos nem raio',
    naOrdem(caixao.tocados, CAIXAO) && !ateOAperto(caixao.tocados).some((som) => som.startsWith('soco') || som.startsWith('chute') || som === 'raio:q') && caixao.problemas.length === 0,
    `${caixao.tocados.join(' ')} | ${caixao.problemas.join('; ')}`,
  )
  conferir('no caixão, a peça sobe um pouco do chão, sem sair da casa', caixao.caminho.alto > 0.25 && caixao.caminho.alto < 1.2 && caixao.caminho.andou < 0.3, JSON.stringify(caixao.caminho))
  const caixaoComCajado = await capturar('caixão com o cajado', { ...COM_BISPO, vestir: { b: { arma: 'cajado', golpe: 'caixao' } } })
  conferir(
    'com o cajado na mão, o caixão de areia continua valendo (sem o raio)',
    naOrdem(caixaoComCajado.tocados, CAIXAO) && !ateOAperto(caixaoComCajado.tocados).includes('raio:q') && caixaoComCajado.problemas.length === 0,
    `${caixaoComCajado.tocados.join(' ')} | ${caixaoComCajado.problemas.join('; ')}`,
  )
  await h('forcarGolpeSemArma', 'chute')
  const bispoSemArma = await capturar('bispo sem arma', { ...COM_BISPO, vestir: {} })
  conferir('bispo sem arma: vai até a peça e chuta, sem poder', chutou(bispoSemArma) && !bispoSemArma.tocados.includes('magia:b') && bispoSemArma.problemas.length === 0, `${bispoSemArma.tocados.join(' ')} | ${bispoSemArma.problemas.join('; ')}`)
  const COM_RAINHA = { pgn: '1. e4 e5 2. Qh5 Nc6', de: 'h5', para: 'f7' }
  await h('forcarGolpeSemArma', 'socos')
  const rainhaSemArma = await capturar('rainha sem arma', { ...COM_RAINHA, vestir: {} })
  conferir('rainha sem arma: socos, sem o raio', socou(rainhaSemArma) && !rainhaSemArma.tocados.includes('raio:q') && rainhaSemArma.problemas.length === 0, `${rainhaSemArma.tocados.join(' ')} | ${rainhaSemArma.problemas.join('; ')}`)
  const COM_REI = { pgn: '1. e4 d5 2. Ke2 dxe4 3. Ke3 a6', de: 'e3', para: 'e4' }
  await h('forcarGolpeSemArma', 'chute')
  const reiSemArma = await capturar('rei sem arma', { ...COM_REI, vestir: {} })
  conferir('rei sem arma: chute, sem a onda', chutou(reiSemArma) && !reiSemArma.tocados.includes('onda:k') && reiSemArma.problemas.length === 0, `${reiSemArma.tocados.join(' ')} | ${reiSemArma.problemas.join('; ')}`)
  await h('forcarGolpeSemArma', null)
  // o Puxão Divino: a rainha puxa a peça pela gravidade, segura pela cabeça e esmaga no chão; com ou sem arma
  const PUXAO = ['puxao:chama', 'puxao:arrasta', 'puxao:agarra', 'puxao:esmaga']
  // só o que tocou até a pancada do puxão: depois vem a resposta da máquina (o rei tomando a rainha, por exemplo)
  const ateAPancada = (tocados) => tocados.slice(0, tocados.indexOf('puxao:esmaga'))
  // o Puxão inteiro, até a rainha andar pra casa
  const doPuxao = (tocados) => {
    const pancada = tocados.indexOf('puxao:esmaga')
    const anda = tocados.findIndex((som, i) => i > pancada && som.startsWith('passo:'))
    return tocados.slice(0, anda < 0 ? tocados.length : anda)
  }
  const puxao = await capturar('puxão universal', { ...COM_RAINHA, vestir: { q: { golpe: 'puxao' } } })
  conferir(
    'puxão universal: chama, arrasta, agarra pela cabeça e esmaga no chão — sem socos',
    naOrdem(puxao.tocados, PUXAO) && !ateAPancada(puxao.tocados).some((som) => som.startsWith('soco')) && puxao.problemas.length === 0,
    `${puxao.tocados.join(' ')} | ${puxao.problemas.join('; ')}`,
  )
  const vozesNoPuxao = doPuxao(puxao.tocados).filter((som) => som.startsWith('dor:') || som.startsWith('voz:') || som === 'esmagado')
  conferir('no Puxão, a vítima geme uma vez só, e mais nenhuma voz por cima do som dele', vozesNoPuxao.join(',') === 'dor:p', vozesNoPuxao.join(','))
  const puxaoComLua = await capturar('puxão com a lua', { ...COM_RAINHA, vestir: { q: { arma: 'lua', golpe: 'puxao' } } })
  conferir(
    'com a lua na outra mão, o puxão continua valendo (sem o tornado)',
    naOrdem(puxaoComLua.tocados, PUXAO) && !ateAPancada(puxaoComLua.tocados).includes('tornado') && puxaoComLua.problemas.length === 0,
    `${puxaoComLua.tocados.join(' ')} | ${puxaoComLua.problemas.join('; ')}`,
  )
  // a Expansão Divina: a rainha vai até a peça, carrega a bolha de vento entre as palmas, empurra e a bolha estoura no
  // peito dela, que voa por cima de tudo pra fora do tabuleiro e cai na mesa
  const EMPURRAO = ['anime:brilho', 'empurrao:carrega', 'empurrao:solta', 'empurrao:estouro']
  const ateOEstouro = (tocados) => tocados.slice(0, tocados.indexOf('empurrao:estouro'))
  const empurrao = await capturar('empurrão universal', { ...COM_RAINHA, vestir: { q: { golpe: 'empurrao' } }, vigiar: true })
  conferir(
    'empurrão universal: o brilho, a carga da bolha, as palmas e o estouro — sem socos',
    naOrdem(empurrao.tocados, EMPURRAO) && !ateOEstouro(empurrao.tocados).some((som) => som.startsWith('soco')) && empurrao.problemas.length === 0,
    `${empurrao.tocados.join(' ')} | ${empurrao.problemas.join('; ')}`,
  )
  conferir('a peça empurrada voa pra fora do tabuleiro e cai na mesa', empurrao.caminho.longe > 4.7 && empurrao.caminho.baixo < -0.2, JSON.stringify(empurrao.caminho))
  // o cristal ficou só da rainha (30/11)
  const cristal = await capturar('cristal', { ...COM_RAINHA, vestir: { q: { arma: 'cristal' } } })
  conferir('cristal: convocado e quebrado na peça', cristal.tocados.includes('cristal:convoca') && cristal.tocados.includes('cristal:quebra') && cristal.problemas.length === 0, `${cristal.tocados.join(' ')} | ${cristal.problemas.join('; ')}`)
  const empurraoComCristal = await capturar('empurrão com o cristal', { ...COM_RAINHA, vestir: { q: { arma: 'cristal', golpe: 'empurrao' } } })
  conferir(
    'com o cristal na mão, o empurrão continua valendo (sem o cristal convocado)',
    naOrdem(empurraoComCristal.tocados, EMPURRAO) && !ateOEstouro(empurraoComCristal.tocados).includes('cristal:convoca') && empurraoComCristal.problemas.length === 0,
    `${empurraoComCristal.tocados.join(' ')} | ${empurraoComCristal.problemas.join('; ')}`,
  )
  // o Espiral Absoluto (peão, ideia do usuário): o chute no queixo joga a peça bem alto, o peão pula, agarra, os dois
  // caem girando e ela bate no chão de costas; vale com ou sem arma, e com a katana na mão ela fica na bainha
  const ESPIRAL = ['anime:brilho', 'espiral:chute', 'espiral:salta', 'espiral:agarra', 'espiral:gira', 'espiral:colide', 'espiral:pouso']
  const ateAColisao = (tocados) => tocados.slice(0, tocados.indexOf('espiral:colide'))
  const PEAO_CAPTURA = { pgn: '1. e4 d5', de: 'e4', para: 'd5' }
  const espiral = await capturar('espiral absoluto', { ...PEAO_CAPTURA, vestir: { p: { golpe: 'espiral' } }, vigiar: true })
  conferir(
    'espiral absoluto: o brilho, o chute, o salto, a pegada, a espiral, a pancada no chão e o pouso — sem socos',
    naOrdem(espiral.tocados, ESPIRAL) && !ateAColisao(espiral.tocados).some((som) => som.startsWith('soco')) && espiral.problemas.length === 0,
    `${espiral.tocados.join(' ')} | ${espiral.problemas.join('; ')}`,
  )
  conferir('no espiral, a peça sobe bem alto e cai na casa dela', espiral.caminho.alto > 1.5 && espiral.caminho.andou < 1.3, JSON.stringify(espiral.caminho))
  const espiralComKatana = await capturar('espiral com a katana', { ...PEAO_CAPTURA, vestir: { p: { arma: 'katana', golpe: 'espiral' } } })
  conferir(
    'com a katana, o espiral continua valendo, sem sacar a katana',
    naOrdem(espiralComKatana.tocados, ESPIRAL) && !ateAColisao(espiralComKatana.tocados).includes('katana:saca') && espiralComKatana.problemas.length === 0,
    `${espiralComKatana.tocados.join(' ')} | ${espiralComKatana.problemas.join('; ')}`,
  )
  const lua = await capturar('lua', { ...COM_RAINHA, vestir: { q: { arma: 'lua' } } })
  conferir('lua: o tornado que arremessa a peça longe', lua.tocados.includes('tornado') && lua.problemas.length === 0, `${lua.tocados.join(' ')} | ${lua.problemas.join('; ')}`)
  const cetro = await capturar('cetro', { ...COM_REI, vestir: { k: { arma: 'cetro' } } })
  // o cetro lança a bola de fogo (1/12; a gravidade virou a Presença do Rei)
  conferir('cetro: a bola de fogo que explode na peça', naOrdem(cetro.tocados, ['magia:b', 'explosao:b']) && !cetro.tocados.includes('gravidade') && cetro.problemas.length === 0, `${cetro.tocados.join(' ')} | ${cetro.problemas.join('; ')}`)
  // a Presença do Rei (ideia do usuário, 1/12): a gravidade crescendo, a peça tentando reagir, ajoelhando e esmagada no
  // chão; de longe, com ou sem o cetro (sem a bola de fogo)
  const PRESENCA = ['anime:brilho', 'presenca:pesa', 'presenca:range', 'presenca:esmaga']
  const presenca = await capturar('presença do rei', { ...COM_REI, vestir: { k: { golpe: 'presenca' } }, vigiar: true })
  conferir('presença do rei: o brilho, a gravidade crescendo, a peça tentando reagir e esmagada', naOrdem(presenca.tocados, PRESENCA) && presenca.problemas.length === 0, `${presenca.tocados.join(' ')} | ${presenca.problemas.join('; ')}`)
  conferir('na presença do rei, a peça é esmagada pra dentro do chão, na casa dela', presenca.caminho.andou < 0.3 && presenca.caminho.baixo < -0.05, JSON.stringify(presenca.caminho))
  // no cavalo (11/12), as pernas dobram: os joelhos da frente batem no chão antes do esmagamento
  const presencaNoCavalo = await capturar('presença no cavalo', { pgn: '1. e4 Nf6 2. Ke2 Nxe4 3. Kd3 a6', de: 'd3', para: 'e4', vestir: { k: { golpe: 'presenca' } }, vigiar: true })
  conferir(
    'presença no cavalo: os joelhos batem no chão, e ele é esmagado na casa dele',
    naOrdem(presencaNoCavalo.tocados, ['presenca:pesa', 'queda:n', 'presenca:esmaga']) && presencaNoCavalo.problemas.length === 0 && presencaNoCavalo.caminho.andou < 0.3 && presencaNoCavalo.caminho.baixo < -0.05,
    `${presencaNoCavalo.tocados.join(' ')} | ${presencaNoCavalo.problemas.join('; ')} | ${JSON.stringify(presencaNoCavalo.caminho)}`,
  )
  const presencaComCetro = await capturar('presença com o cetro', { ...COM_REI, vestir: { k: { arma: 'cetro', golpe: 'presenca' } } })
  conferir('com o cetro, a presença do rei continua valendo (sem a bola de fogo)', naOrdem(presencaComCetro.tocados, PRESENCA) && !presencaComCetro.tocados.includes('magia:b') && presencaComCetro.problemas.length === 0, presencaComCetro.tocados.join(' '))

  // =================== cavalo ===================
  // com a lança: vem a galope (sem o salto), espeta o peito, puxa a lança e a vítima desaba ali mesmo
  const COM_CAVALO = { pgn: '1. Nc3 d5', de: 'c3', para: 'd5' }
  const lanca = await capturar('lança', { ...COM_CAVALO, vestir: { n: { arma: 'lanca' } }, vigiar: true })
  const ordemDaLanca = ['golpe:lanca', 'lanca:perfura', 'lanca:puxa', 'queda:p']
  conferir(
    'lança: o cavalo vem a galope (sem saltar), espeta pelo peito, puxa a lança e a peça cai',
    naOrdem(lanca.tocados, ordemDaLanca) && !lanca.tocados.includes('salto:n') && lanca.problemas.length === 0,
    `${lanca.tocados.join(' ')} | ${lanca.problemas.join('; ')}`,
  )
  conferir('a peça espetada desaba ali mesmo, sem voar', lanca.caminho.andou < 0.5, JSON.stringify(lanca.caminho))
  // o Trovão Divino (ideia do usuário, 30/11): o cavaleiro ergue o braço, o raio do céu leva o cavalo pro alto, a nuvem se
  // forma em cima da peça e ele desce num raio com as patas no peito dela, esmagando no chão; de longe (sem o salto do lance
  // nem o galope da lança), com ou sem a lança
  const TROVAO = ['anime:brilho', 'trovao:invoca', 'trovao:sobe', 'trovao:nuvem', 'trovao:desce', 'trovao:esmaga', 'pouso:n']
  const ateOAcerto = (tocados) => tocados.slice(0, tocados.indexOf('trovao:esmaga'))
  const semOGolpeDeSempre = (tocados) => !ateOAcerto(tocados).some((som) => ['salto:n', 'golpe:n', 'golpe:lanca'].includes(som))
  const trovao = await capturar('trovão divino', { ...COM_CAVALO, vestir: { n: { golpe: 'trovao' } }, vigiar: true })
  conferir(
    'trovão divino: o brilho, o raio que leva o cavalo pro céu, a nuvem, a descida, o esmagamento e o pouso — sem o salto de sempre',
    naOrdem(trovao.tocados, TROVAO) && semOGolpeDeSempre(trovao.tocados) && trovao.problemas.length === 0,
    `${trovao.tocados.join(' ')} | ${trovao.problemas.join('; ')}`,
  )
  conferir('no trovão, a peça é esmagada pra dentro do chão, na casa dela', trovao.caminho.andou < 0.3 && trovao.caminho.baixo < -0.05, JSON.stringify(trovao.caminho))
  const trovaoComLanca = await capturar('trovão com a lança', { ...COM_CAVALO, vestir: { n: { arma: 'lanca', golpe: 'trovao' } } })
  conferir(
    'com a lança, o trovão divino continua valendo (sem o galope nem a estocada)',
    naOrdem(trovaoComLanca.tocados, TROVAO) && semOGolpeDeSempre(trovaoComLanca.tocados) && trovaoComLanca.problemas.length === 0,
    `${trovaoComLanca.tocados.join(' ')} | ${trovaoComLanca.problemas.join('; ')}`,
  )
  // sem a lança: o salto, e as patas acertam o peito ainda no ar; a força joga a vítima longe, pro lado do salto
  const salto = await capturar('cavalo', { ...COM_CAVALO, vestir: {}, vigiar: true })
  const rumoDoSalto = salto.caminho ? salto.caminho.rumo[0] * 1 + salto.caminho.rumo[1] * -2 : 0
  conferir(
    'cavalo: as patas acertam o peito no ar, antes do pouso, e a vítima voa pro lado do salto',
    salto.tocados.indexOf('golpe:n') >= 0 &&
      salto.tocados.indexOf('golpe:n') < salto.tocados.indexOf('pouso:n') &&
      salto.tocados.includes('queda:p') &&
      salto.caminho.andou > 0.3 &&
      salto.problemas.length === 0,
    `${salto.tocados.join(' ')} | ${JSON.stringify(salto.caminho)} | ${salto.problemas.join('; ')}`,
  )
  console.log('  (o rumo da vítima do salto, no sentido de c3 pra d5:', rumoDoSalto.toFixed(2), ')')

  // =================== promoção com equipamentos ===================
  // o peão captura o cavalo em g8 e promove: os equipamentos surgem e se prendem na peça nova; no cavalo, vão pro
  // peão, um cavalo chega, recebe a montaria e o peão monta
  const PROMOVE = { pgn: '1. h4 g5 2. hxg5 h6 3. gxh6 Nf6 4. h7 Ng8', de: 'h7', para: 'g8' }
  const encaixes = ({ tocados }) => tocados.filter((s) => s === 'encaixe').length
  // a máquina joga logo depois e pode tomar a peça nova: o que estava à vista em g8 é anotado enquanto ela é branca
  const vigiarG8 = () =>
    page.evaluate(() => {
      window.__vistoEmG8 = ''
      window.__vigia = setInterval(() => {
        const oitava = window.__xadrez.fen().split(' ')[0].split('/')[0].replace(/\d/g, (n) => '.'.repeat(Number(n)))
        if (/[A-Z]/.test(oitava[6])) window.__vistoEmG8 = window.__xadrez.partesVisiveis('g8').join(',')
      }, 80)
    })
  const vistoEmG8 = () => page.evaluate(() => (clearInterval(window.__vigia), window.__vistoEmG8))
  await h('forcarGolpeSemArma', 'socos')
  await vigiarG8()
  const rainha = await capturar('promoção à rainha com equipamentos', { ...PROMOVE, promocao: 'q', vestir: { q: { cabeca: 'elmo', ombros: 'placas', arma: 'lua' } } })
  conferir(
    'promoção: os equipamentos surgem em volta da rainha e cada um se prende (elmo, duas placas, lua)',
    rainha.tocados.includes('equipamento:surge') && encaixes(rainha) === 4 && rainha.problemas.length === 0 && (rainha.visto = await vistoEmG8()) === 'arma,cabeca,ombros',
    `${rainha.tocados.join(' ')} | ${rainha.problemas.join('; ')} | à vista: ${rainha.visto}`,
  )
  await vigiarG8()
  const cavalo = await capturar('promoção ao cavalo com equipamentos', { ...PROMOVE, promocao: 'n', vestir: { n: { cabeca: 'elmo', sela: 'guerra', arma: 'lanca' } } })
  conferir(
    'promoção ao cavalo: o elmo e a lança vão pro peão, o cavalo chega a galope, recebe a sela e o peão monta',
    ['equipamento:surge', 'cavalo:chega', 'montar'].every((s) => cavalo.tocados.includes(s)) &&
      encaixes(cavalo) === 3 &&
      cavalo.tocados.indexOf('cavalo:chega') < cavalo.tocados.indexOf('montar') &&
      cavalo.problemas.length === 0 &&
      (cavalo.visto = await vistoEmG8()) === 'arma,cabeca,sela',
    `${cavalo.tocados.join(' ')} | ${cavalo.problemas.join('; ')} | à vista: ${cavalo.visto}`,
  )
  const cavaloSemNada = await capturar('promoção ao cavalo sem equipamento', { ...PROMOVE, promocao: 'n', vestir: {} })
  conferir(
    'sem equipamento, o cavalo chega e o peão monta do mesmo jeito',
    cavaloSemNada.tocados.includes('cavalo:chega') && cavaloSemNada.tocados.includes('montar') && encaixes(cavaloSemNada) === 0 && cavaloSemNada.problemas.length === 0,
    `${cavaloSemNada.tocados.join(' ')} | ${cavaloSemNada.problemas.join('; ')}`,
  )
  await h('forcarGolpeSemArma', null)

  // =================== passos ===================
  await h('vestirParaTeste', null)
  await h('carregarTeste', '', 'w')
  await esperarParar()
  await limparSons()
  await h('jogar', 'e2', 'e4')
  await esperarParar()
  const passos = (await sons()).filter((s) => s === 'passo:p').length
  conferir('o peão andando duas casas pisa no ritmo dos pés', passos >= 2 && passos <= 12, `${passos} passos`)
  conferir('sem erros de JavaScript', erros.length === 0, erros.join(' | '))
} catch (e) {
  falhas++
  console.log('FALHOU (parou):', e.message.split('\n')[0])
} finally {
  await browser.close()
}
console.log(falhas ? `${falhas} FALHA(S)` : 'TUDO OK')
process.exit(falhas ? 1 : 0)
