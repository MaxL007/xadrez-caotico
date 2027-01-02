// Testa o jogo de verdade: dois navegadores, duas contas e uma partida inteira entre elas, do convite de
// amizade ao xeque-mate, mais a queda de conexão, e o jogador sem conta salvando no aparelho e levando as
// partidas pra conta ao entrar.
// Precisa do simulador (worker: npm run dev) e do site (npm run dev) no ar.
import { createRequire } from 'module'
import { execFileSync } from 'child_process'
import fs from 'fs'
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

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const FOTOS = path.join(AQUI, 'saidas')
fs.mkdirSync(FOTOS, { recursive: true })
const SITE = process.env.SITE ?? 'http://127.0.0.1:5184/xadrez-caotico/'

let falhas = 0
let certos = 0
function conferir(nome, ok, detalhe = '') {
  if (ok) certos++
  else falhas++
  console.log(`${ok ? 'ok  ' : 'FALHOU'} ${nome}${detalhe ? ` — ${detalhe}` : ''}`)
}

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const erros = []

async function novoJogador(viewport = { width: 1100, height: 760 }) {
  const contexto = await browser.newContext({ viewport })
  const page = await contexto.newPage()
  page.setDefaultTimeout(120000)
  page.on('pageerror', (e) => erros.push(e.message.slice(0, 300)))
  // sem placa de vídeo, dois tabuleiros 3D ao mesmo tempo travam a máquina: aqui importa a lógica, e a
  // aparência é conferida à parte
  await page.addInitScript(() => {
    window.__semDesenho = true
    if (!localStorage.getItem('xadrez:config')) localStorage.setItem('xadrez:config', JSON.stringify({ qualidade: 'baixa', qualidadeEscolhida: true, som: false, ambiente: false }))
  })
  return page
}

const botao = (page, nome) => page.locator('main').getByRole('button', { name: nome, exact: true })

/** Liga "tudo liberado" na conta direto no banco do simulador, do mesmo jeito que se faz na conta do dono do jogo. */
function liberarTudo(nome) {
  const pastaDoServidor = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'worker')
  const comando = `UPDATE usuarios SET tudo_liberado = 1 WHERE nome = '${nome}'`
  execFileSync(process.execPath, [path.join(pastaDoServidor, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'd1', 'execute', 'xadrez-caotico', '--local', '--command', comando], { cwd: pastaDoServidor, stdio: 'pipe' })
}
// o botão ganha um número quando há novidade
const abrirAmigos = (page) => page.locator('main').getByRole('button', { name: /^Amigos/ }).click()
const foto = (page, nome) => page.screenshot({ path: path.join(FOTOS, nome), timeout: 150000 }).catch((e) => console.log(`  (sem foto ${nome}: ${e.message.split('\n')[0]})`))
const h = (page, fn, ...args) => page.evaluate(({ fn, args }) => window.__xadrez[fn](...args), { fn, args })

/** A tela inicial preenche a página inteira. */
const ocupaAPagina = (page) =>
  page.evaluate(() => {
    const quadro = document.querySelector('canvas').getBoundingClientRect()
    return quadro.left === 0 && quadro.top === 0 && quadro.width === innerWidth && quadro.height === innerHeight && document.documentElement.scrollTop === 0
  })

async function abrir(page, url = SITE) {
  await page.goto(url, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { timeout: 120000, polling: 300 })
}

async function criarConta(page, nome, senha) {
  await page.getByRole('button', { name: 'Criar uma conta' }).click()
  await page.getByLabel('Nome de jogador').fill(nome)
  await page.getByLabel('Senha', { exact: true }).fill(senha)
  await page.getByLabel('Repita a senha').fill(senha)
  await botao(page, 'Criar conta').click()
  await page.locator('[data-codigo-recuperacao]').waitFor()
  const codigo = await page.locator('[data-codigo-recuperacao]').innerText()
  await botao(page, 'Já guardei').click()
  return codigo
}

async function esperarVez(page, n) {
  for (let t = 0; t < 120000; t += 200) {
    const pronto = await page.evaluate((n) => {
      const x = window.__xadrez
      return !x.ocupado() && x.sala()?.lances.length === n
    }, n)
    if (pronto) return
    await page.waitForTimeout(200)
  }
  throw new Error(`não chegou ao lance ${n}`)
}

try {
  const sufixo = Date.now().toString(36).slice(-5)
  const nomeAna = `Ana ${sufixo}`
  const nomeBia = `Bia ${sufixo}`

  // =================== sem conta: joga e salva neste aparelho ===================
  const ana = await novoJogador()
  await abrir(ana)
  conferir('abre no título do jogo', (await ana.getByRole('heading', { name: 'Xadrez Caótico' }).count()) === 1)
  conferir('a tela inicial preenche a página', await ocupaAPagina(ana))

  // o que as conquistas contam: só os lances de quem joga, contra a máquina
  const partida = (id, pgn, corJogador, status, resultado) => ({ id, pgn, corJogador, status, resultado, jogador: 'x', criadaEm: 1, atualizadaEm: 1 })
  const contagem = await h(ana, 'contarConquistas', [
    partida('pastor', '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#', 'w', 'FINALIZADA', 'Você venceu (xeque-mate)'),
    partida('roque', '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. Nf3 Nf6 5. d4 c6 6. Bc4 Bf5 7. O-O e6 8. Bd2 Bb4 9. a3 Bxc3 10. Bxc3', 'w', 'EM_ANDAMENTO'),
    partida('de-pretas', '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Bxc6 dxc6', 'b', 'FINALIZADA', 'A máquina venceu (você desistiu)'),
  ])
  const esperado = { peoes: 2, torres: 0, cavalos: 0, bispos: 2, rainhas: 0, roques: 1, xeques: 1, ascensoes: 0, vitorias: 1, vitoriasDificil: 1, vitoriasMestre: 0, vitoriasSemAjuda: 1, enPassant: 0, mateRelampago: 1, mateComCavalo: 0, mateComPeao: 0, ascensaoACavalo: 0, mateComAscensao: 0, mateComRoque: 0, capturasComHabilidade: 0, habilidadesDiferentes: 0, convites: 0 }
  conferir('as conquistas contam capturas, xeques, roques e vitórias só de quem joga', JSON.stringify(contagem) === JSON.stringify(esperado), JSON.stringify(contagem))
  // a ascensão (a promoção) conta pra quem jogou o peão, não pra máquina
  const comAscensao = '1. h4 g5 2. hxg5 h6 3. gxh6 Nf6 4. h7 Ng8 5. hxg8=Q'
  const deBrancas = await h(ana, 'contarConquistas', [partida('ascensao-b', comAscensao, 'w', 'EM_ANDAMENTO')])
  const dePretas = await h(ana, 'contarConquistas', [partida('ascensao-p', comAscensao, 'b', 'EM_ANDAMENTO')])
  conferir('as conquistas contam as ascensões de quem joga', deBrancas.ascensoes === 1 && dePretas.ascensoes === 0, `${deBrancas.ascensoes} / ${dePretas.ascensoes}`)
  conferir('as partidas finalizadas saíram da tela inicial', (await ana.getByText('Partidas finalizadas').count()) === 0)
  await botao(ana, 'Perfil').click()
  await ana.getByText('Entre na sua conta para ter ID').waitFor()
  conferir('as partidas começam recolhidas', (await ana.locator('[data-historico]').count()) === 0 && (await ana.getByRole('button', { name: /^Partidas \(/ }).getAttribute('aria-expanded')) === 'false')
  await ana.getByRole('button', { name: /^Partidas \(/ }).click()
  await ana.getByText('Nenhuma partida terminada ainda.').waitFor()
  conferir('sem conta, o perfil mostra as partidas do aparelho e convida a entrar', (await ana.locator('[data-secao-do-perfil="partidas"] [data-historico]').count()) === 1)
  // as Configurações e as conquistas inteiras ficam nos atalhos (6/12): no perfil, só o resumo das conquistas
  await ana.locator('[data-resumo-das-conquistas]').waitFor()
  conferir(
    'o perfil não repete as Configurações nem a lista das conquistas, só o resumo delas',
    (await ana.getByRole('tab', { name: 'Configurações', exact: true }).count()) === 0 && (await ana.locator('[data-configuracoes]').count()) === 0 && (await ana.locator('[data-conquista]').count()) === 0,
  )
  await botao(ana, 'Voltar').click()
  conferir('a barra da tela inicial tem Personalização, Conquistas e Configurações', (await botao(ana, 'Personalização').count()) === 1 && (await botao(ana, 'Conquistas').count()) === 1 && (await botao(ana, 'Configurações').count()) === 1)
  await botao(ana, 'Configurações').click()
  conferir('a engrenagem abre as Configurações direto', (await ana.locator('[data-configuracoes]').getByText('Qualidade do jogo').count()) === 1)
  await botao(ana, 'Voltar').click()
  await botao(ana, 'Conquistas').click()
  await ana.getByText('Só contam as partidas contra a máquina.', { exact: false }).first().waitFor()
  conferir('o troféu abre as Conquistas', true)
  await botao(ana, 'Voltar').click()
  await botao(ana, 'Personalização').click()
  await ana.locator('[data-vitrine="p"]').waitFor()
  await ana.waitForFunction(() => !document.querySelector('[data-vitrine]').textContent.includes('Carregando'), null, { timeout: 120000, polling: 300 })
  conferir('a personalização mostra a peça em 3D com um quadrado por parte, e o peão tem a habilidade especial', (await ana.locator('[data-vitrine] canvas').count()) === 1 && (await ana.locator('[data-caixa]').count()) === 9 && (await ana.locator('[data-caixa="capa"]').count()) === 1 && (await ana.locator('[data-caixa="golpe"]').count()) === 1)
  await ana.locator('[data-caixa="golpe"]').click()
  conferir('a habilidade especial: o retalhamento trancado, com o que ele faz', (await ana.locator('[data-opcoes="golpe"]').getByRole('radio', { name: '🔒 Retalhamento', exact: true }).isDisabled()) && (await ana.locator('[data-dica-habilidade]').innerText()).includes('katana'))
  await ana.locator('[data-caixa="cabeca"]').click()
  conferir('sem nada vestido, o quadrado fica vazio', (await ana.locator('[data-caixa="cabeca"]').getByText('Vazio').count()) === 1)
  await ana.getByText('Entre na sua conta para personalizar').waitFor()
  conferir('sem conta, as opções ficam trancadas', await ana.locator('[data-opcoes]').getByRole('radio', { name: '🔒 Elmo', exact: true }).isDisabled())
  await ana.getByRole('tab', { name: 'Cavalo', exact: true }).click()
  await ana.locator('[data-vitrine="n"]').waitFor()
  conferir('o cavalo tem a montaria, a arma e a habilidade: cavalo, sela, cabresto, arma e habilidade', (await ana.locator('[data-caixa]').count()) === 12 && (await ana.locator('[data-caixa="cabresto"]').count()) === 1 && (await ana.locator('[data-caixa="arma"]').count()) === 1)
  // os quadrados do cavalo em duas colunas de 6 e 6 (com a capa, 19/12), sem um encostar no outro (pedido do usuário, 18/12)
  const quadradosDoCavalo = await ana.locator('[data-caixa]').evaluateAll((els) => els.map((el) => ({ x: el.offsetLeft, y: el.offsetTop, alto: el.offsetHeight })))
  const colunasDoCavalo = [quadradosDoCavalo.filter((q) => q.x < 100), quadradosDoCavalo.filter((q) => q.x >= 100)].map((c) => c.sort((a, b) => a.y - b.y))
  const folgaDoCavalo = Math.min(...colunasDoCavalo.flatMap((c) => c.slice(1).map((q, i) => q.y - (c[i].y + c[i].alto))))
  conferir(`os quadrados do cavalo ficam em 6 e 6, separados (${colunasDoCavalo.map((c) => c.length).join(' e ')}, folga de ${folgaDoCavalo} px)`, colunasDoCavalo[0].length === 6 && colunasDoCavalo[1].length === 6 && folgaDoCavalo >= 8)
  await botao(ana, 'Voltar').click()
  await botao(ana, 'Loja').click()
  await ana.locator('[data-loja] [data-item]').first().waitFor()
  await ana.getByRole('tab', { name: 'Rainha', exact: true }).click()
  // as armaduras de um conjunto ficam dentro da coleção (19/12): o Elmo e as Manoplas, no Cavaleiro
  conferir('a loja tem as quinze coleções (Tirano, Cavaleiro, Médico da Peste, Samurai, Viking, Faraó, Steampunk, Pirata, Templário, Assassino, Paladino, Gatuno, Valquíria, Jester e Centurião), fechadas', (await ana.locator('button[data-colecao]').count()) === 15 && (await ana.locator('[data-colecao-aberta]').count()) === 0 && (await ana.locator('[data-item="q:cabeca:elmo"]').count()) === 0)
  await ana.locator('button[data-colecao="cavaleiro"]').click()
  await ana.locator('[data-item="q:cabeca:elmo"]').waitFor()
  conferir('sem conta, o Cavaleiro não se compra de uma vez', (await ana.locator('[data-comprar-o-que-falta="cavaleiro"]').innerText()).includes('650') && (await ana.locator('[data-comprar-o-que-falta="cavaleiro"]').isDisabled()))
  // as armaduras têm um preço só, que vale pras seis peças (15/12)
  conferir('a loja tem o preço da tabela das armaduras', (await ana.locator('[data-item="q:cabeca:elmo"]').innerText()).includes('110') && (await ana.locator('[data-item="q:maos:manoplas"]').innerText()).includes('50'))
  conferir('sem conta, a loja não vende', await ana.locator('[data-item="q:cabeca:elmo"]').getByRole('button', { name: /Comprar/ }).isDisabled())
  await ana.getByRole('tab', { name: 'Cavalo', exact: true }).click()
  await ana.locator('[data-item="n:sela:guerra"]').waitFor()
  // as 8 armaduras fora das coleções, as 6 do Cavaleiro (que continua aberto) e as 3 da montaria
  conferir('o cavalo vende também a armadura, a sela e o cabresto; a lança fica nas Armas', (await ana.locator('[data-loja] [data-item]').count()) === 17 && (await ana.locator('[data-item="n:arma:lanca"]').count()) === 0 && (await ana.locator('[data-item="n:cavalo:armadura"]').innerText()).includes('40') && (await ana.locator('[data-item="n:cabresto:guerra"]').innerText()).includes('15'))
  await botao(ana, 'Arma do cavalo →').click()
  await ana.locator('[data-armas-da-peca]').first().waitFor()
  await ana.waitForTimeout(300)
  const lancaAVista = await ana.evaluate(() => {
    const painel = document.querySelector('section[role=dialog]').getBoundingClientRect()
    const lanca = document.querySelector('[data-item="n:arma:lanca"]').getBoundingClientRect()
    return lanca.top >= painel.top && lanca.bottom <= painel.bottom
  })
  conferir('o atalho do cavalo abre a aba Armas já na lança', (await ana.getByRole('tab', { name: 'Armas', exact: true }).getAttribute('aria-selected')) === 'true' && lancaAVista)
  const cartoesDasArmas = await ana.locator('[data-loja] [data-item]').evaluateAll((cartoes) => cartoes.map((c) => c.dataset.item))
  conferir(
    'a aba Armas separa as armas por peça: o cajado e o livro só no bispo, o cristal só na rainha (30/11)',
    (await ana.locator('[data-armas-da-peca]').count()) === 6 &&
      cartoesDasArmas.length === 12 &&
      cartoesDasArmas.filter((item) => item.endsWith(':arma:cajado')).join() === 'b:arma:cajado' &&
      cartoesDasArmas.filter((item) => item.endsWith(':arma:cristal')).join() === 'q:arma:cristal' &&
      cartoesDasArmas.includes('b:arma:livro'),
    cartoesDasArmas.join(', '),
  )
  conferir('o retalhamento saiu das armas: é habilidade', !cartoesDasArmas.some((item) => item.includes(':golpe:')), cartoesDasArmas.join(', '))
  conferir(
    'cada arma mostra de qual peça é, com o preço da tabela',
    (await ana.locator('[data-item="q:arma:cristal"] [data-peca-da-arma]').innerText()) === 'Rainha' &&
      (await ana.locator('[data-item="b:arma:livro"]').innerText()).includes('100') &&
      (await ana.locator('[data-item="k:arma:cetro"] [data-peca-da-arma]').innerText()) === 'Rei' &&
      (await ana.locator('[data-item="k:arma:cetro"]').innerText()).includes('50'),
  )
  // a cor das peças na Loja e na Personalização (30/11): escolhida ali e guardada no aparelho
  await ana.locator('[data-cor-da-vitrine] [role=radio]').nth(1).click()
  conferir(
    'a Loja mostra as peças nas pretas, e a cor fica guardada pra próxima vez',
    (await ana.locator('[data-cor-da-vitrine]').first().getAttribute('data-cor-da-vitrine')) === 'b' && (await ana.evaluate(() => localStorage.getItem('xadrezCaotico:corDaVitrine'))) === 'b',
  )
  await ana.locator('[data-cor-da-vitrine] [role=radio]').nth(0).click()
  conferir('a lista comprida não aumenta o desenho além da parte à vista', await ana.evaluate(() => document.querySelector('[data-loja] > canvas').getBoundingClientRect().height <= document.querySelector('section[role=dialog]').getBoundingClientRect().height + 1))
  await ana.locator('[data-item="b:arma:livro"] button').first().click()
  await ana.locator('[data-item-aberto="b:arma:livro"]').waitFor()
  conferir('a arma aberta grande diz de qual peça é', (await ana.locator('[data-item-aberto] [data-peca-da-arma]').innerText()) === 'Bispo')
  await botao(ana, 'Voltar para a Loja').click()
  await ana.locator('[data-item="b:arma:livro"]').waitFor()
  await ana.getByRole('tab', { name: 'Habilidades', exact: true }).click()
  await ana.locator('[data-habilidades-da-peca="p"]').waitFor()
  const habilidadesNaLoja = await ana.locator('[data-loja] [data-item]').evaluateAll((cartoes) => cartoes.map((c) => c.dataset.item))
  conferir(
    'a aba Habilidades vende o retalhamento do peão (sem depender da katana), o Oito Encadeado do peão por 300, o Espiral Absoluto do peão por 250, o Trovão Divino do cavalo por 300, a Presença do Rei por 200, a Prisão de Areia do bispo por 200, o Puxão Divino e a Expansão Divina da rainha por 500, e o 2º e o 3º bloco de cada peça com habilidade',
    habilidadesNaLoja.join(',') === 'p:golpe:retalhamento,p:golpe:dempsey,p:golpe:espiral,p:bloco:2,p:bloco:3,n:golpe:trovao,n:bloco:2,n:bloco:3,b:golpe:caixao,b:bloco:2,b:bloco:3,q:golpe:puxao,q:golpe:empurrao,q:bloco:2,q:bloco:3,k:golpe:presenca,k:bloco:2,k:bloco:3' &&
      (await ana.locator('[data-item="b:golpe:caixao"]').innerText()).includes('200') &&
      (await ana.locator('[data-item="n:golpe:trovao"]').innerText()).includes('300') &&
      (await ana.locator('[data-item="k:golpe:presenca"]').innerText()).includes('200') &&
      (await ana.locator('[data-item="n:golpe:trovao"] [data-peca-da-arma]').innerText()) === 'Cavalo' &&
      (await ana.locator('[data-item="p:golpe:espiral"]').innerText()).includes('250') &&
      (await ana.locator('[data-item="p:bloco:3"]').innerText()).includes('70') &&
      (await ana.locator('[data-item="q:golpe:empurrao"]').innerText()).includes('500') &&
      (await ana.locator('[data-item="q:golpe:empurrao"] [data-peca-da-arma]').innerText()) === 'Rainha' &&
      (await ana.locator('[data-item="p:bloco:2"]').innerText()).includes('50') &&
      (await ana.locator('[data-item="p:golpe:dempsey"]').innerText()).includes('300') &&
      (await ana.locator('[data-item="p:golpe:dempsey"] [data-peca-da-arma]').innerText()) === 'Peão' &&
      (await ana.locator('[data-item="q:golpe:puxao"]').innerText()).includes('500') &&
      (await ana.locator('[data-item="q:golpe:puxao"] [data-peca-da-arma]').innerText()) === 'Rainha' &&
      (await ana.locator('[data-item="p:golpe:retalhamento"]').innerText()).includes('80') &&
      (await ana.locator('[data-item="p:golpe:retalhamento"] [data-peca-da-arma]').innerText()) === 'Peão',
    habilidadesNaLoja.join(', '),
  )
  await ana.getByRole('tab', { name: 'Armaduras', exact: true }).click()
  await ana.getByRole('tab', { name: 'Peão', exact: true }).click()
  await botao(ana, 'Habilidades do peão →').click()
  await ana.locator('[data-habilidades-da-peca="p"]').waitFor()
  conferir('o peão tem atalho pras armas e pras habilidades', (await ana.getByRole('tab', { name: 'Habilidades', exact: true }).getAttribute('aria-selected')) === 'true')
  await botao(ana, 'Voltar').click()
  conferir('joga sem conta: o menu oferece entrar, sem obrigar', (await botao(ana, 'Entrar').count()) === 1 && (await botao(ana, 'Jogar').count()) === 1)
  await ana.locator('[data-novo-jogo]').click()
  await ana.getByRole('heading', { name: 'Com qual peça você quer jogar?' }).waitFor()
  await ana.getByRole('radio', { name: 'Brancas', exact: true }).click()
  await ana.locator('[data-iniciar-partida]').click()
  await ana.waitForFunction(() => !window.__xadrez.cena().menu && !window.__xadrez.ocupado() && window.__xadrez.lancesDoJogador().length === 20, null, { timeout: 120000, polling: 300 })
  await h(ana, 'jogar', 'e2', 'e4')
  await ana.waitForFunction(() => window.__xadrez.fen().includes(' b ') || window.__xadrez.fen().split(' ')[5] === '2', null, { timeout: 120000, polling: 300 })
  await ana.waitForTimeout(1500)
  await ana.reload({ waitUntil: 'load' })
  await ana.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { timeout: 120000, polling: 300 })
  await botao(ana, 'Continuar partida').waitFor()
  conferir('sem conta, a partida fica salva neste aparelho', true)

  // =================== conta ===================
  await botao(ana, 'Entrar').click()
  const codigo = await criarConta(ana, nomeAna, 'senha-da-ana')
  conferir('criar conta mostra o código de recuperação', /^[A-Z0-9-]{19}$/.test(codigo), codigo)
  await ana.waitForFunction(() => window.__dadosJogo.resumo().estado === 'conectado' && window.__dadosJogo.resumo().pendentes === 0, null, { timeout: 30000, polling: 300 })
  conferir('a partida de convidado foi junto pra conta e subiu pra nuvem', (await botao(ana, 'Continuar partida').count()) === 1)
  conferir('o nome aparece no cartão da tela inicial', (await ana.locator('[data-cartao-do-jogador]').innerText()).includes(nomeAna))

  // outro aparelho da mesma pessoa
  const anaOutro = await novoJogador()
  await abrir(anaOutro)
  await botao(anaOutro, 'Entrar').click()
  await anaOutro.getByLabel('Nome de jogador').fill(nomeAna)
  await anaOutro.getByLabel('Senha', { exact: true }).fill('senha-errada')
  await anaOutro.locator('main form').getByRole('button', { name: 'Entrar', exact: true }).click()
  await anaOutro.getByRole('alert').waitFor()
  conferir('senha errada avisa', (await anaOutro.getByRole('alert').innerText()).includes('incorretos'))
  await anaOutro.getByLabel('Senha', { exact: true }).fill('senha-da-ana')
  await anaOutro.locator('main form').getByRole('button', { name: 'Entrar', exact: true }).click()
  await botao(anaOutro, 'Continuar partida').waitFor({ timeout: 30000 })
  conferir('em outro aparelho, a mesma conta traz a partida', true)
  await anaOutro.context().close()

  // =================== amigos ===================
  await abrirAmigos(ana)
  await ana.locator('[data-meu-id]').waitFor()
  const idAna = await ana.locator('[data-meu-id]').innerText()
  conferir('Jogar com um amigo virou Amigos, com o ID do jogador', /^[A-Z2-9]{8}$/.test(idAna), idAna)
  await ana.getByText('Você ainda não tem amigos').waitFor()
  conferir('sem amigos, a lista explica como convidar', true)

  const bia = await novoJogador({ width: 390, height: 844 })
  await abrir(bia)
  conferir('no celular em pé a tela inicial também preenche a página', await ocupaAPagina(bia))
  conferir('no celular em pé o tabuleiro aparece de lado, como no computador', Math.abs((await h(bia, 'camera')).z) < 0.5, String((await h(bia, 'camera')).z))
  await abrirAmigos(bia)
  await bia.getByText('Entre na sua conta para adicionar amigos').waitFor()
  conferir('sem conta, Amigos pede a conta e deixa criar ali', true)
  await criarConta(bia, nomeBia, 'senha-da-bia')
  await bia.locator('[data-meu-id]').waitFor()
  const idBia = await bia.locator('[data-meu-id]').innerText()
  conferir('cada um tem o seu ID', idBia !== idAna, idBia)

  await ana.getByPlaceholder('Nome ou ID do jogador').fill('Ninguem Com Esse Nome')
  await botao(ana, 'Convidar').click()
  await ana.getByText('Não achei nenhum jogador com esse nome ou ID.').waitFor()
  conferir('nome errado avisa', true)
  await ana.getByPlaceholder('Nome ou ID do jogador').fill(nomeBia)
  await botao(ana, 'Convidar').click()
  await ana.getByText(`Convite enviado para ${nomeBia}.`).waitFor()
  await ana.getByText('Convites enviados').waitFor()
  conferir('convida pelo nome', true)

  // a Bia, sem ninguém, está na aba Adicionar: o pedido que chega a leva pra aba Amigos, com ele no alto
  await bia.getByText('Esperando você').waitFor({ timeout: 30000 })
  conferir('o convite chega sozinho, sem recarregar a página', true)
  await botao(bia, 'Confirmar').click()
  await bia.locator(`[data-amigo="${idAna}"]`).waitFor()
  // a Ana mexeu na aba Adicionar (o convite pelo nome), então ela fica lá até tocar na aba Amigos
  await ana.locator('[data-aba-amigos="amigos"]').click()
  await ana.locator(`[data-amigo="${idBia}"]`).waitFor({ timeout: 30000 })
  conferir('aceitou: os dois se veem na lista de amigos', true)
  await ana.locator(`[data-amigo="${idBia}"] [data-online="sim"]`).waitFor({ timeout: 30000 })
  conferir('a bolinha verde mostra que a amiga está com o jogo aberto', true)
  conferir('cada amigo tem o Desafiar e abre o perfil', (await botao(ana, 'Desafiar').count()) === 1 && (await botao(ana, `Ver perfil de ${nomeBia}`).count()) === 1)

  await botao(ana, `Ver perfil de ${nomeBia}`).click()
  await ana.locator('[data-perfil]').getByText(`ID: ${idBia}`).waitFor()
  await ana.locator('[data-perfil]').getByText('Joga desde').waitFor()
  conferir('o perfil mostra o ID e desde quando joga', true)
  conferir('o perfil do amigo também tem a bolinha verde', (await ana.locator('[data-perfil] [data-online="sim"]').count()) === 1)
  await ana.locator('[data-perfil]').getByRole('tab', { name: /^Conquistas \(\d+\/34\)$/ }).click()
  await ana.locator('[data-conquistas="amigo"]').waitFor()
  conferir(
    'o perfil do amigo mostra as conquistas dele, com o progresso e sem o saldo',
    (await ana.locator('[data-conquistas="amigo"] [data-conquista]').count()) === 34 && (await ana.locator('[data-conquistas="amigo"] [data-saldo]').count()) === 0,
  )
  await ana.locator('[data-perfil]').getByRole('tab', { name: 'Perfil', exact: true }).click()
  await foto(ana, 'amigos-perfil.png')
  await botao(ana, 'Voltar para os amigos').click()
  await foto(ana, 'amigos-lista.png')

  // =================== partida amistosa ===================
  await botao(ana, 'Desafiar').click()
  await botao(ana, 'Brancas').click()
  await ana.locator('[data-convite]').waitFor()
  await foto(ana, 'amigos-esperando.png')
  await ana.getByText(`Esperando ${nomeBia} aceitar a partida…`).first().waitFor()
  conferir('quem chamou espera o amigo aceitar', true)
  await h(ana, 'jogar', 'f2', 'f3')
  await ana.waitForTimeout(600)
  conferir('sem o amigo não dá pra mexer', (await h(ana, 'fen')).startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP'))

  await botao(bia, 'Voltar').click()
  await bia.locator('[data-atalho="amigos"] [data-selo]').filter({ hasText: /^1$/ }).waitFor({ timeout: 30000 })
  conferir('a chamada aparece como novidade no botão Amigos', true)
  await abrirAmigos(bia)
  await bia.getByText(`${nomeAna} chamou você`).waitFor()
  await foto(bia, 'amigos-chamada-celular.png')
  await botao(bia, 'Jogar').click()
  await bia.waitForFunction(() => window.__xadrez.sala()?.status === 'andamento', null, { timeout: 30000, polling: 300 })
  conferir('aceitou e já caiu na partida, com a outra cor', (await h(bia, 'sala')).minhaCor === 'b')
  await ana.waitForFunction(() => window.__xadrez.sala()?.status === 'andamento', null, { timeout: 30000, polling: 300 })
  conferir('quem chamou vê o amigo chegar', (await h(ana, 'sala')).pretas === nomeBia)
  await ana.locator('[data-convite]').waitFor({ state: 'detached' })
  conferir('a espera some quando a partida começa', true)
  conferir('cada um vê contra quem joga', (await ana.locator('[data-adversario]').innerText()) === `Contra ${nomeBia}` && (await bia.locator('[data-adversario]').innerText()) === `Contra ${nomeAna}`)
  await bia.waitForFunction(() => !window.__xadrez.camera().girando, null, { timeout: 30000, polling: 300 })
  conferir('o tabuleiro de quem joga de pretas fica virado', (await h(bia, 'camera')).z < 0, String((await h(bia, 'camera')).z))
  const vista = await h(bia, 'camera')
  conferir('saindo da tela cheia do menu, o tabuleiro fica do tamanho certo', Math.abs(vista.distancia - vista.distanciaIdeal) < 0.6, `${vista.distancia.toFixed(1)} / ${vista.distanciaIdeal.toFixed(1)}`)

  // =================== partida ===================
  await h(bia, 'jogar', 'e7', 'e5')
  await bia.waitForTimeout(500)
  conferir('fora da vez o tabuleiro não mexe', (await h(bia, 'fen')).split(' ')[1] === 'w')

  await esperarVez(ana, 0)
  await h(ana, 'jogar', 'f2', 'f3')
  await esperarVez(bia, 1)
  conferir('o lance chega no outro navegador', (await h(bia, 'fen')).startsWith('rnbqkbnr/pppppppp/8/8/8/5P2/PPPPP1PP'), await h(bia, 'fen'))
  conferir('nome do adversário na vez', (await bia.getByText('Sua vez').count()) >= 1)

  await h(bia, 'jogar', 'e7', 'e5')
  await esperarVez(ana, 2)
  conferir('e volta', (await h(ana, 'fen')).includes('4p3'), await h(ana, 'fen'))
  await foto(bia, 'online-celular.png')

  // internet cai no meio: o lance feito enquanto isso entra quando voltar
  await bia.context().setOffline(true)
  await h(ana, 'jogar', 'g2', 'g4')
  await bia.waitForTimeout(2500)
  await bia.context().setOffline(false)
  await esperarVez(bia, 3)
  conferir('caiu a internet: ao voltar, o lance perdido aparece sozinho', (await h(bia, 'fen')).split(' ')[1] === 'b', await h(bia, 'fen'))

  await h(bia, 'jogar', 'd8', 'h4')
  await bia.waitForFunction(() => window.__xadrez.sala()?.status === 'fim', null, { timeout: 120000, polling: 300 })
  await esperarVez(ana, 4)
  await ana.waitForFunction(() => window.__xadrez.sala()?.status === 'fim', null, { timeout: 120000, polling: 300 })
  await ana.waitForFunction(() => !window.__xadrez.ocupado(), null, { polling: 300 })
  await ana.locator('[data-resultado="perdeu"]').getByText('Derrota').waitFor({ timeout: 60000 })
  await bia.locator('[data-resultado="venceu"]').getByText('Vitória').waitFor({ timeout: 60000 })
  conferir('xeque-mate: no centro da tela, um vê a taça da vitória e o outro a derrota', (await bia.locator('[data-resultado="venceu"] [data-taca]').count()) === 1)
  const pecasAna = await h(ana, 'problemasDoTabuleiro')
  const pecasBia = await h(bia, 'problemasDoTabuleiro')
  conferir('depois das animações, cada peça está na casa certa nos dois lados', pecasAna.length === 0 && pecasBia.length === 0, [...pecasAna, ...pecasBia].join('; '))
  conferir('os dois tabuleiros terminam iguais', (await h(ana, 'fen')) === (await h(bia, 'fen')), await h(ana, 'fen'))
  await foto(bia, 'online-fim.png')

  // nova partida, chamada pelo perfil: desistência e lista
  await irAoMenu(ana.locator('main'))
  conferir('voltando ao menu, ele preenche a página de novo', await ocupaAPagina(ana))
  await ana.locator('[data-aviso-conquista]').waitFor({ timeout: 30000 })
  conferir('convidar um amigo que aceitou rende uma conquista, com aviso no menu', (await ana.locator('[data-aviso-conquista]').innerText()).includes('Convidar um amigo'), await ana.locator('[data-aviso-conquista]').innerText())

  // =================== perfil ===================
  await botao(ana, 'Perfil').click()
  await ana.locator('[data-meu-id]').waitFor()
  await ana.locator('[data-saldo-perfil]').waitFor()
  conferir('o perfil mostra o saldo de óticoins', (await ana.locator('[data-saldo-perfil]').innerText()).includes('10 óticoins'), await ana.locator('[data-saldo-perfil]').innerText())
  conferir('o resumo das conquistas mostra quantas saíram e a mais perto de sair', (await ana.locator('[data-resumo-das-conquistas]').innerText()).includes('Conquistas (') && (await ana.locator('[data-resumo-das-conquistas] [data-mais-perto] [data-progresso-conquista]').count()) === 1, await ana.locator('[data-resumo-das-conquistas]').innerText())
  // o "Ver todas" abre a tela do atalho; o convite agora é o patamar I da conquista Amigos: o tracinho dele fica marcado
  await ana.locator('[data-ver-conquistas]').click()
  await ana.locator('[data-serie="amigos"] [data-conquista="convite-1"][data-alcancado]').waitFor()
  conferir('as conquistas aparecem só nos cartões com patamares (nenhuma solta, nenhuma repetida), com a do convite recebida', (await ana.locator('[data-nivel]').count()) === 0 && (await ana.locator('[data-serie]').count()) === 10 && (await ana.locator('[data-conquista]').count()) === 34)
  await botao(ana, 'Voltar').click()
  await ana.locator('[data-meu-id]').waitFor()
  conferir('o Voltar das conquistas volta pro perfil', (await ana.locator('[data-resumo-das-conquistas]').count()) === 1)
  conferir('o perfil mostra o nome e o ID', (await ana.locator('[data-meu-id]').innerText()) === idAna && (await ana.getByText(nomeAna, { exact: true }).count()) >= 1)
  conferir('o perfil não mostra mais o placar', (await ana.locator('[data-placar]').count()) === 0)
  await ana.locator('[data-historico]').getByText(`Contra ${nomeBia}`).waitFor()
  conferir('a partida amistosa está na aba Partidas, com o resultado', (await ana.locator('[data-historico]').getByText('Perdeu', { exact: true }).count()) === 1)
  await ana.locator('[data-opcao-filtro="venceu"]').click()
  conferir('o filtro de vitórias tira a derrota', (await ana.locator('[data-historico] button').count()) === 0 && (await ana.locator('[data-sem-partidas-no-filtro]').count()) === 1)
  await ana.locator('[data-opcao-filtro="perdeu"]').click()
  await ana.locator('[data-opcao-filtro="maquina"]').click()
  conferir('o filtro da máquina tira a amistosa', (await ana.locator('[data-historico] button').count()) === 0)
  await ana.locator('[data-opcao-filtro="amigos"]').click()
  conferir('e o de amigos a mostra', (await ana.locator('[data-historico] button[data-partida="amigos"]').count()) === 1)
  await ana.locator('[data-opcao-filtro="todas"]').click()
  await ana.locator('[data-opcao-filtro="todos"]').click()

  await botao(ana, 'Mudar foto e moldura').click()
  await ana.locator('[data-editor-perfil]').waitFor()
  await foto(ana, 'perfil-editor.png')
  const quadroDaFoto = await ana.screenshot({ type: 'png', timeout: 150000 })
  await ana.locator('[data-editor-perfil] input[type=file]').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: quadroDaFoto })
  const retrato = ana.locator('section[role=dialog] img').first()
  await ana.waitForFunction(() => document.querySelector('section[role=dialog] img')?.src.includes('/fotos/'), null, { timeout: 30000, polling: 300 })
  await ana.waitForFunction(() => document.querySelector('section[role=dialog] img').naturalWidth > 0, null, { timeout: 30000, polling: 300 })
  conferir('a foto do aparelho vira a foto do perfil, reduzida', (await retrato.evaluate((img) => img.naturalWidth)) === 256, String(await retrato.evaluate((img) => img.naturalWidth)))
  await ana.locator('[data-editor-perfil] input[type=file]').setInputFiles({ name: 'texto.png', mimeType: 'image/png', buffer: Buffer.from('isto não é uma imagem') })
  await ana.getByText('Não consegui usar essa imagem').waitFor()
  conferir('arquivo que não é imagem avisa, sem trocar a foto', (await retrato.getAttribute('src')).includes('/fotos/'))

  await ana.getByText('Molduras bloqueadas por enquanto.').waitFor()
  conferir('as molduras aparecem trancadas pra conta comum', await botao(ana, 'Ouro (bloqueada)').isDisabled())
  liberarTudo(nomeAna)
  await botao(ana, 'Voltar').click()
  await botao(ana, 'Perfil').click()
  await botao(ana, 'Mudar foto e moldura').click()
  await botao(ana, 'Ouro').click()
  await ana.locator('section[role=dialog] [data-moldura="ouro"]').first().waitFor()
  conferir('com tudo liberado na conta, as molduras abrem', (await ana.getByText('Molduras bloqueadas por enquanto.').count()) === 0)
  await ana.waitForTimeout(500)
  await botao(ana, 'Usar o avatar 11').click()
  await ana.waitForFunction(() => document.querySelector('section[role=dialog] img').src.includes('rei-brancas'), null, { timeout: 30000, polling: 300 })
  conferir('escolhe uma sugestão do jogo e uma moldura', true)
  await foto(ana, 'perfil-pronto.png')
  await ana.reload({ waitUntil: 'load' })
  await ana.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { timeout: 120000, polling: 300 })
  await botao(ana, 'Perfil').click()
  await ana.locator('section[role=dialog] [data-moldura="ouro"]').first().waitFor()
  conferir('as partidas voltam abertas, como ficaram, mesmo depois de recarregar', (await ana.getByRole('button', { name: /^Partidas \(/ }).getAttribute('aria-expanded')) === 'true')
  conferir('a aparência continua depois de recarregar', (await ana.locator('section[role=dialog] img').first().getAttribute('src')).includes('rei-brancas'))
  await ana.getByRole('button', { name: /^Títulos \(/ }).click()
  await ana.locator('[data-titulo="metamorfo"]').getByRole('button', { name: 'Usar', exact: true }).click()
  await ana.locator('[data-titulo="metamorfo"]').getByText('Em uso', { exact: false }).waitFor()
  conferir('com tudo liberado, o Metamorfo é liberado e escolhido no Perfil', true)
  await ana.locator('[data-historico] button').first().click()
  await ana.waitForFunction(() => window.__xadrez.sala()?.status === 'fim', null, { timeout: 30000, polling: 300 })
  conferir('clicar no histórico abre a partida terminada', true)
  await ana.locator('[data-placa-do-jogador] [data-titulo-na-partida="metamorfo"]').waitFor({ timeout: 30000 })
  conferir('na partida, o título aparece embaixo do nome', (await ana.locator('[data-placa-do-jogador]').innerText()).includes('Metamorfo'), await ana.locator('[data-placa-do-jogador]').innerText())
  await ana.locator('main [data-voltar-ao-perfil]').getByText('Voltar', { exact: true }).click()
  await ana.locator('[data-secao-do-perfil="partidas"] [data-historico] button').first().waitFor()
  conferir('o Voltar da partida volta pro Perfil, nas partidas', true)
  await botao(ana, 'Voltar').click()

  // =================== personalização ===================
  await botao(ana, 'Personalização').click()
  await ana.locator('[data-vitrine="p"]').waitFor()
  conferir('com tudo liberado, até os equipamentos da Loja abrem', !(await ana.locator('[data-opcoes]').getByRole('radio', { name: 'Elmo', exact: true }).isDisabled()))
  conferir('sem escolha, o peão do tabuleiro fica sem arma', (await h(ana, 'vestimentaDaCasa', 'a2')).length === 0 && (await h(ana, 'katanaDaCasa', 'a2')).length === 0)
  await ana.locator('[data-opcoes]').getByRole('radio', { name: 'Elmo', exact: true }).click()
  await ana.locator('[data-caixa="arma"]').click()
  await ana.locator('[data-opcoes="arma"]').getByRole('radio', { name: 'Espada', exact: true }).click()
  await ana.waitForFunction(() => window.__xadrez.vestimentaDaCasa('a2').length > 0, null, { timeout: 30000, polling: 300 })
  const vestida = await h(ana, 'vestimentaDaCasa', 'a2')
  conferir('o peão do tabuleiro veste na hora o que foi escolhido', vestida.includes('vestimenta:fixa:armadura') && vestida.includes('vestimenta:naMao:lamina'), vestida.join(', '))
  conferir('a peça do outro lado não veste', (await h(ana, 'vestimentaDaCasa', 'a7')).length === 0)
  await ana.waitForTimeout(800)
  await ana.reload({ waitUntil: 'load' })
  await ana.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { timeout: 120000, polling: 300 })
  await ana.waitForFunction(() => window.__xadrez.vestimentaDaCasa('a2').length > 0, null, { timeout: 60000, polling: 300 })
  conferir('a escolha fica na conta e volta depois de recarregar', (await h(ana, 'vestimentaDaCasa', 'a2')).includes('vestimenta:fixa:armadura'))
  await botao(ana, 'Personalização').click()
  await ana.locator('[data-caixa="cabeca"]').click()
  await ana.locator('[data-opcoes="cabeca"]').getByRole('radio', { name: 'Padrão', exact: true }).click()
  await ana.waitForFunction(() => !window.__xadrez.vestimentaDaCasa('a2').includes('vestimenta:fixa:armadura'), null, { timeout: 30000, polling: 300 })
  conferir('voltar ao padrão tira a peça nova', true)
  await ana.locator('[data-caixa="golpe"]').click()
  await ana.locator('[data-opcoes="golpe"]').getByRole('radio', { name: 'Retalhamento', exact: true }).click()
  // o retalhamento deixou de ser da katana (30/11): com a espada na mão, fica equipado sem aviso
  await ana.waitForFunction(() => document.querySelector('[data-opcoes="golpe"] [role=radio][aria-checked=true]')?.textContent.includes('Retalhamento'), null, { timeout: 30000, polling: 300 })
  conferir('o retalhamento fica equipado com a espada na mão, sem aviso de katana', !(await ana.locator('[data-dica-habilidade]').innerText().catch(() => '')).includes('Vista a katana'))
  await botao(ana, 'Voltar').click()
  await botao(ana, 'Loja').click()
  await ana.locator('[data-loja] [data-item]').first().waitFor()
  await ana.locator('[data-saldo-loja]').waitFor({ timeout: 30000 }).catch(() => {})
  const naLoja = [await ana.locator('[data-loja] [data-item]').count(), await ana.locator('[data-loja] > canvas').count(), await ana.locator('[data-saldo-loja]').count()]
  conferir('a loja do peão lista as armaduras em 3D, com o saldo de óticoins', naLoja.join(',') === '14,1,1', `itens, canvas, saldo: ${naLoja.join(', ')}`)
  await ana.locator('[data-item="p:ombros:espinhos"] button').first().click()
  await ana.locator('[data-item-aberto="p:ombros:espinhos"]').waitFor()
  conferir('tocar no equipamento abre ele grande', (await ana.locator('[data-loja] [data-item]').count()) === 0)
  await botao(ana, 'Voltar para a Loja').click()
  await ana.locator('[data-loja] [data-item]').first().waitFor()
  await botao(ana, 'Voltar').click()

  await abrirAmigos(ana)
  await botao(ana, `Ver perfil de ${nomeBia}`).click()
  await ana.locator('[data-entre-voces="0-1-0"]').waitFor()
  conferir('o perfil mostra o placar entre os dois', true)
  await botao(ana, 'Partida amistosa').click()
  await botao(ana, 'Pretas').click()
  await ana.locator('[data-convite]').waitFor()
  await irAoMenu(bia.locator('main'))
  await abrirAmigos(bia)
  await botao(bia, 'Jogar').click({ timeout: 30000 })
  await bia.waitForFunction(() => window.__xadrez?.sala?.()?.status === 'andamento', null, { timeout: 60000, polling: 300 })
  conferir('do perfil também dá pra chamar, e o amigo pega a outra cor', (await h(bia, 'sala')).minhaCor === 'w')
  await ana.waitForFunction(() => window.__xadrez.sala()?.status === 'andamento', null, { timeout: 30000, polling: 300 })
  await abrirMenuDaPartida(ana.locator('main'))
  await ana.locator('main [data-desistir]').first().click()
  await ana.locator('main').getByRole('button', { name: 'Sim, desistir', exact: true }).first().click()
  await bia.waitForFunction(() => window.__xadrez.sala()?.motivo === 'desistencia', null, { timeout: 60000, polling: 300 })
  await bia.getByText('desistiu. Você venceu!').first().waitFor({ timeout: 30000 })
  await ana.getByText('Você desistiu').first().waitFor({ timeout: 30000 })
  conferir('desistir: os dois veem o fim', true)

  // "Novo jogo" numa partida amistosa chama o mesmo amigo, não a máquina
  const novoJogoDaBia = bia.locator('main').getByRole('button', { name: 'Novo jogo', exact: true }).first()
  await novoJogoDaBia.click({ timeout: 30000 }).catch(async (erro) => {
    await foto(bia, 'online-novo-jogo-erro.png')
    const caixa = await novoJogoDaBia.boundingBox()
    const porCima = caixa && (await bia.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.outerHTML.slice(0, 300), { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 }))
    throw new Error(`Novo jogo não clicável: ${JSON.stringify(caixa)} | por cima: ${porCima} | ${erro.message.split('\n')[0]}`)
  })
  await bia.getByText(`Nova partida contra ${nomeAna}`).waitFor()
  await bia.getByRole('radio', { name: 'Brancas', exact: true }).click()
  await bia.locator('[data-iniciar-partida]').click()
  await bia.waitForFunction(() => window.__xadrez.sala()?.status === 'aguardando', null, { timeout: 30000, polling: 300 })
  conferir('novo jogo numa partida amistosa chama o amigo, não a máquina', (await h(bia, 'sala')).minhaCor === 'w')
  await ana.locator('[data-revanche]').getByText(`${nomeBia} chamou você pra outra partida.`).waitFor({ timeout: 30000 })
  conferir('o amigo vê o pedido na hora, ainda na partida', true)
  await ana.locator('[data-revanche]').getByRole('button', { name: 'Jogar', exact: true }).click()
  await ana.waitForFunction(() => window.__xadrez.sala()?.status === 'andamento', null, { timeout: 30000, polling: 300 })
  await bia.waitForFunction(() => window.__xadrez.sala()?.status === 'andamento', null, { timeout: 30000, polling: 300 })
  conferir('aceitou: os dois na partida nova, com as cores trocadas', (await h(ana, 'sala')).minhaCor === 'b')

  // empate combinado entre os dois
  const pedirEmpate = async (page) => {
    await abrirMenuDaPartida(page.locator('main'))
    await page.locator('[data-pedir-empate]').first().click()
  }
  await pedirEmpate(bia)
  const pedidoNaAna = ana.locator('[data-pedido-empate]')
  await pedidoNaAna.waitFor({ timeout: 30000 })
  conferir('o pedido de empate chega ao amigo na hora', (await pedidoNaAna.innerText()).includes(`${nomeBia} propõe empate.`))
  conferir(
    'quem pediu vê que foi enviado, e não pede de novo no mesmo lance',
    (await bia.locator('[data-aviso-empate]').first().innerText()).includes(`Pedido de empate enviado para ${nomeAna}.`) && (await bia.locator('[data-pedir-empate]').count()) === 0,
  )
  await pedidoNaAna.getByRole('button', { name: 'Recusar', exact: true }).click()
  await bia.locator('[data-aviso-empate]').getByText(`${nomeAna} recusou o empate.`).first().waitFor({ timeout: 30000 })
  conferir('a recusa avisa quem pediu', (await pedidoNaAna.count()) === 0)
  await h(bia, 'jogar', 'e2', 'e4')
  await esperarVez(ana, 1)
  await pedirEmpate(ana)
  await bia.locator('[data-pedido-empate]').getByRole('button', { name: 'Aceitar empate', exact: true }).click({ timeout: 30000 })
  await ana.waitForFunction(() => window.__xadrez.sala()?.motivo === 'acordo', null, { timeout: 60000, polling: 300 })
  await bia.waitForFunction(() => window.__xadrez.sala()?.motivo === 'acordo', null, { timeout: 60000, polling: 300 })
  await ana.locator('[data-resultado="empate"]').waitFor({ timeout: 30000 })
  await bia.locator('[data-resultado="empate"]').waitFor({ timeout: 30000 })
  conferir('aceito, os dois veem o empate por acordo no centro da tela', (await ana.getByText(`Empate por acordo com ${nomeBia}.`).count()) >= 1)

  // recusar e cancelar
  await irAoMenu(ana.locator('main'))
  await abrirAmigos(ana)
  await botao(ana, 'Desafiar').click()
  await botao(ana, 'Brancas').click()
  await ana.locator('[data-convite]').waitFor()
  await irAoMenu(bia.locator('main'))
  await abrirAmigos(bia)
  await botao(bia, 'Recusar').click({ timeout: 30000 })
  await ana.getByText(`${nomeBia} não aceitou a partida.`).first().waitFor({ timeout: 30000 })
  conferir('recusar avisa quem chamou, na hora', (await ana.locator('[data-convite]').count()) === 0)
  conferir('recusada, a partida não oferece desistir', (await ana.locator('main').getByRole('button', { name: 'Desistir', exact: true }).count()) === 0)
  await irAoMenu(ana.locator('main'))
  await abrirAmigos(ana)
  await botao(ana, 'Desafiar').click()
  await botao(ana, 'Sortear').click()
  await ana.locator('[data-convite]').waitFor()
  // a Bia, com os Amigos abertos, vê o convite chegar; o cancelamento chega pra ela quase junto (pedido do usuário)
  const conviteDaBia = bia.locator('main [data-partida-recebida]')
  await conviteDaBia.waitFor({ timeout: 30000 })
  await botao(ana, 'Cancelar convite').click()
  const cancelouEm = Date.now()
  await conviteDaBia.waitFor({ state: 'detached', timeout: 20000 })
  conferir('o amigo vê o cancelamento quase junto (até 5 s)', Date.now() - cancelouEm < 5000, `${Date.now() - cancelouEm} ms`)
  await abrirAmigos(ana)
  await ana.locator('[data-meu-id]').waitFor()
  await ana.waitForTimeout(1000)
  conferir('cancelar volta ao menu e a partida some', (await ana.getByText('Aguardando', { exact: true }).count()) === 0)
  await botao(ana, 'Voltar').click()

  // contra a máquina continua igual, depois de uma partida online
  await botao(ana, 'Continuar partida').click()
  await ana.waitForFunction(() => window.__xadrez.sala() === null && !window.__xadrez.ocupado(), null, { polling: 300 })
  conferir('a partida contra a máquina continua de onde parou', (await h(ana, 'fen')).includes('4P3'), await h(ana, 'fen'))
  await abrirMenuDaPartida(ana.locator('main'))
  await ana.locator('main [data-desistir]').first().click()
  await ana.locator('main').getByRole('button', { name: 'Sim, desistir', exact: true }).first().click()
  await irAoMenu(ana.locator('main'))
  await botao(ana, 'Perfil').click()
  await ana.locator('[data-historico]').getByText('Contra a máquina').waitFor()
  await ana.locator('[data-opcao-filtro="maquina"]').click()
  conferir('o filtro da máquina mostra só ela', (await ana.locator('[data-historico] button[data-partida="amigos"]').count()) === 0 && (await ana.locator('[data-historico] button[data-partida="maquina"]').count()) >= 1)
  conferir('a partida contra a máquina entra no histórico, como derrota', (await ana.locator('[data-opcao-filtro="perdeu"]').innerText()).includes('(1)'), await ana.locator('[data-opcao-filtro="perdeu"]').innerText())
  await ana.locator('[data-historico]').getByText('Contra a máquina').first().click()
  await ana.waitForFunction(() => window.__xadrez.cena().menu === false, null, { timeout: 30000, polling: 300 })
  conferir('e abre ao clicar', (await h(ana, 'fen')).includes('4P3'), await h(ana, 'fen'))
  await ana.locator('main [data-voltar-ao-perfil]').click()
  await ana.locator('[data-opcao-filtro="maquina"][aria-checked="true"]').waitFor()
  conferir('de volta ao Perfil, o filtro continua como estava', true)
  await botao(ana, 'Voltar').click()

  // remover um amigo pede confirmação
  await abrirAmigos(ana)
  await botao(ana, `Ver perfil de ${nomeBia}`).click()
  await botao(ana, 'Remover amigo').click()
  await ana.waitForTimeout(300)
  conferir('o primeiro clique em remover não remove', (await botao(ana, 'Clique de novo para remover').count()) === 1)
  await botao(ana, 'Clique de novo para remover').click()
  await ana.getByText('Você ainda não tem amigos').waitFor()
  conferir('removeu: o amigo sai da lista', true)
  await botao(ana, 'Voltar').click()

  // sair da conta: pelas Configurações (o cartão de cima abre o Perfil)
  await botao(ana, 'Configurações').click()
  await ana.locator('[data-abrir-conta]').click()
  await botao(ana, 'Sair da conta').click()
  await botao(ana, 'Voltar').click()
  await ana.locator('[data-abrir-conta]').waitFor()
  conferir('a conta volta pras Configurações', true)
  await botao(ana, 'Voltar').click()
  await botao(ana, 'Entrar').waitFor()
  await ana.waitForTimeout(800)
  conferir('ao sair, as partidas da conta somem da tela', (await botao(ana, 'Continuar partida').count()) === 0)

  conferir('sem erros de JavaScript', erros.length === 0, erros.join(' | '))
} catch (e) {
  falhas++
  console.log('FALHOU (parou):', e.message.split('\n')[0])
  console.log('erros JS:', erros.join(' | ').slice(0, 400))
} finally {
  await browser.close()
}
console.log(falhas ? `\n${falhas} FALHA(S), ${certos} certos` : `\nTUDO OK (${certos} verificações)`)
process.exit(falhas ? 1 : 0)
