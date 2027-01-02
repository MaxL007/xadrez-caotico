// O adversário automático na tela, com duas pessoas em dois navegadores. Na escolha do novo jogo, a busca online
// aparece trancada com o cadeado (sem ?avancado=1) e, aberta, a ranqueada e a clássica não se misturam; as duas procuram
// na ranqueada no mesmo ritmo e caem na mesma partida, com o relógio do servidor (o nome do outro no lugar de
// "Máquina") e o rating dos dois; quem não faz o primeiro lance a tempo perde no relógio, e a partida não conta pro
// rating; denunciar e bloquear pelo menu do adversário, e desbloquear na aba Amigos. Também: a partida amistosa em blitz
// (o convite chega com o ritmo e a partida abre com o relógio) e o bilhete da partida contra a máquina. A conta do
// rating (quem ganha sobe) fica no testar-servidor: aqui o primeiro lance tem só 2 s.
// Precisa do site (npm run dev) e do servidor local (npm run dev em worker/) com ACELERAR_RELOGIO=30 em worker/.dev.vars.
import { createRequire } from 'module'
import crypto from 'crypto'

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

// a busca online fica trancada com o cadeado (um modo pra mais tarde): ?avancado=1 a abre
const SITE_TRANCADO = 'http://127.0.0.1:5184/xadrez-caotico/'
const SITE = `${SITE_TRANCADO}?avancado=1`
const API = 'http://127.0.0.1:8787'
let falhas = 0
const conferir = (nome, cond, extra = '') => {
  console.log(`${cond ? 'ok  ' : 'FALHOU'} ${nome}${extra ? ' — ' + extra : ''}`)
  if (!cond) falhas++
}

async function api(metodo, caminho, { token, corpo } = {}) {
  const r = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {
      Origin: 'http://127.0.0.1:5184',
      'CF-Connecting-IP': `198.18.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`,
      ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  })
  return { status: r.status, json: await r.json().catch(() => null) }
}
const derivar = (nome, senha) =>
  crypto.pbkdf2Sync(senha.normalize('NFC'), `xadrez-caotico:v1:${nome.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()}`, 1000, 32, 'sha256').toString('base64')
const novaConta = async (nome) => (await api('POST', '/contas', { corpo: { nome, chave: derivar(nome, 'senha-de-teste') } })).json

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const erros = []

/**
 * Abre o jogo de novo pra mesma conta: fecha a página e abre outra, como quem fecha a aba e volta. Não recarrega a
 * mesma página: no GitHub, sem placa de vídeo, o processo da placa simulada (o SwiftShader) fica nos quatro núcleos com
 * duas páginas do jogo abertas, mesmo sem nenhuma desenhando, e a recarga de uma página aberta há minutos (com os 48
 * contextos gráficos dela) esperava por ele de 1 a 3 minutos. A página nova abre em uns 10 s (medido em 13/12).
 */
async function abrirDeNovo(page, conta) {
  await page.context().close()
  return jogador(conta)
}

async function jogador(conta, site = SITE) {
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 760 } })).newPage()
  page.setDefaultTimeout(120000)
  page.on('pageerror', (e) => erros.push(e.message.slice(0, 300)))
  await page.addInitScript((sessao) => {
    window.__semDesenho = true
    localStorage.setItem('xadrez:config', JSON.stringify({ qualidade: 'baixa', qualidadeEscolhida: true, som: false, ambiente: false }))
    localStorage.setItem('xadrezCaotico:sessao', JSON.stringify(sessao))
  }, { token: conta.token, usuario: conta.usuario })
  await page.goto(site, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { polling: 300 })
  return page
}
/** Abre o novo jogo e começa a busca online no modo e no ritmo. */
async function procurarOnline(page, modo, ritmo) {
  if (!(await page.locator('[data-escolha-do-novo-jogo]').count())) await page.locator('[data-novo-jogo]').click()
  await page.locator(`[data-adversario-opcao="${modo}"]`).click()
  await page.locator(`[data-ritmo-automatico="${ritmo}"]`).click()
  await page.locator('[data-procurar]').click()
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
const abrirAmigos = (page) => page.locator('main').getByRole('button', { name: /^Amigos/ }).click()
const h = (page, fn, ...args) => page.evaluate(({ fn, args }) => window.__xadrez[fn](...args), { fn, args })

const sufixo = Date.now().toString(36).slice(-5)
const nomeA = `Auto A ${sufixo}`
const nomeB = `Auto B ${sufixo}`
const contaA = await novaConta(nomeA)
const contaB = await novaConta(nomeB)

let a
let b
try {
  a = await jogador(contaA)
  b = await jogador(contaB)

  // =================== trancada: o cadeado (pedido do usuário, 13/12) ===================
  const trancado = await jogador(contaA, SITE_TRANCADO)
  await trancado.locator('[data-novo-jogo]').click()
  await trancado.locator('[data-adversario-opcao="maquina"]').waitFor()
  conferir('a busca online aparece, com o cadeado na ranqueada e na clássica', (await trancado.locator('[data-trancada] [data-cadeado]').count()) === 2 && (await trancado.locator('[data-adversario-opcao="ranqueada"][aria-disabled="true"]').count()) === 1)
  // o Playwright não clica no que tem aria-disabled (espera ficar habilitado); a pessoa toca e vê o aviso, então força
  await trancado.locator('[data-adversario-opcao="ranqueada"]').click({ force: true })
  await trancado.locator('[data-aviso-do-cadeado]').waitFor()
  conferir(
    'tocar nela só explica: a máquina continua escolhida e não há busca',
    (await trancado.locator('[data-adversario-opcao="maquina"]').getAttribute('aria-checked')) === 'true' && (await trancado.locator('[data-procurar]').count()) === 0 && (await trancado.locator('[data-iniciar-partida]').count()) === 1,
  )
  await trancado.context().close()

  // =================== a ranqueada e a clássica não se misturam ===================
  await procurarOnline(a, 'ranqueada', '5+0')
  await a.locator('[data-procurando]').waitFor()
  conferir('quem procura sozinho fica esperando, com o ritmo', (await a.locator('[data-procurando]').innerText()).includes('5+0'))
  // o rating vem do perfil, que pode chegar depois da tela
  await a.waitForFunction(() => document.querySelector('[data-meu-rating]')?.getAttribute('data-meu-rating'), null, { polling: 300, timeout: 15000 })
  conferir('a ranqueada mostra o meu rating, provisório', (await a.locator('[data-meu-rating]').getAttribute('data-meu-rating')) === '1200?', await a.locator('[data-meu-rating]').innerText())
  conferir('e as cores são sorteadas: sem a escolha da cor', (await a.locator('[data-cor-do-novo-jogo]').count()) === 0)
  await procurarOnline(b, 'classica', '5+0')
  await b.locator('[data-procurando]').waitFor()
  await espera(6000)
  conferir('quem está na clássica não acha quem está na ranqueada', (await a.locator('[data-procurando]').count()) === 1 && (await b.locator('[data-procurando]').count()) === 1 && !(await h(a, 'sala')))

  // =================== as duas na ranqueada caem na mesma partida ===================
  await b.locator('[data-procurando]').getByRole('button', { name: 'Parar' }).click()
  await b.locator('[data-procurar]').waitFor()
  await procurarOnline(b, 'ranqueada', '5+0')
  await Promise.all([a.locator('[data-relogio="5+0"]').waitFor({ timeout: 30000 }), b.locator('[data-relogio="5+0"]').waitFor({ timeout: 30000 })])
  conferir('as duas entram na mesma partida, com o relógio da blitz', true)
  const salaA = await h(a, 'sala')
  const salaB = await h(b, 'sala')
  conferir('a mesma sala, com cores diferentes', salaA?.codigo === salaB?.codigo && salaA.minhaCor !== salaB.minhaCor && salaA.automatica === true, `${salaA?.codigo} ${salaA?.minhaCor} / ${salaB?.codigo} ${salaB?.minhaCor}`)
  conferir('ranqueada, com o rating dos dois', salaA.ranqueada === true && salaA.ratings?.w?.valor === 1200 && salaA.ratings?.b?.valor === 1200, JSON.stringify(salaA.ratings))
  conferir('o meu rating na placa e o do outro ao lado do nome', (await a.locator('[data-meu-rating-na-partida="1200?"]').count()) === 1 && (await a.locator('[data-rating-do-adversario]').innerText()) === '1200?')
  const relogioA = await a.locator('[data-relogio]').innerText()
  conferir('o relógio mostra o nome de quem joga do outro lado', relogioA.includes(nomeB) && !relogioA.includes('Máquina'), relogioA.replace(/\s+/g, ' '))

  // ninguém joga: as brancas não fazem o primeiro lance a tempo (1 minuto, 2 s no relógio acelerado) e perdem
  const [brancas, pretas, nomeDasBrancas] = salaA.minhaCor === 'w' ? [a, b, nomeA] : [b, a, nomeB]
  // com o relógio acelerado a partida pode acabar antes de a segunda pessoa conectar: aí ela vê a partida terminada (o
  // texto, sem a taça). Por isso confere pelo estado da sala e fecha a taça só se ela estiver na tela
  for (const page of [brancas, pretas]) await page.waitForFunction(() => window.__xadrez.sala()?.status === 'fim', null, { timeout: 30000, polling: 300 })
  const fimDaSala = await h(pretas, 'sala')
  conferir('quem não jogou perde no relógio, e quem esperou vence', fimDaSala.motivo === 'tempo' && fimDaSala.resultado === 'pretas', JSON.stringify({ motivo: fimDaSala.motivo, resultado: fimDaSala.resultado }))
  conferir('sem um lance de cada um, a ranqueada não conta pro rating', fimDaSala.rating?.contou === false && fimDaSala.rating.porque === 'poucos-lances', JSON.stringify(fimDaSala.rating))
  for (const page of [brancas, pretas]) {
    // a taça (quando aparece) diz que o rating não mudou
    if (await page.locator('[data-resultado]').count()) conferir('o resultado diz que o rating não mudou', (await page.locator('[data-rating-no-fim="poucos-lances"]').count()) === 1)
    const fechar = page.locator('[data-resultado]').getByRole('button', { name: 'Fechar', exact: true })
    if (await fechar.count()) await fechar.click()
  }
  await pretas.locator('[data-status-partida]').waitFor()
  const textoDasPretas = await pretas.locator('[data-status-partida]').innerText()
  conferir('a tela diz que o tempo do outro acabou', textoDasPretas.includes(`O tempo de ${nomeDasBrancas} acabou`), textoDasPretas.replace(/\s+/g, ' '))
  conferir('e contra quem foi a partida', (await pretas.locator('[data-adversario]').innerText()).includes(nomeDasBrancas))

  // =================== denunciar e bloquear ===================
  await pretas.locator('[data-menu-adversario]').click()
  await pretas.locator('[data-denunciar]').click()
  await pretas.locator('[data-motivo="comportamento"]').click()
  await pretas.locator('[data-denunciado]').waitFor()
  conferir('a denúncia sai pelo menu do adversário', true)
  await pretas.getByRole('button', { name: 'Fechar', exact: true }).click()
  await pretas.locator('[data-menu-adversario]').click()
  await pretas.locator('[data-bloquear]').click()
  await pretas.locator('[data-confirmar-bloqueio]').click()
  await pretas.locator('[data-bloqueado]').waitFor()
  conferir('e o bloqueio também', true)
  await irAoMenu(pretas)
  await abrirAmigos(pretas)
  await pretas.locator('[data-bloqueados]').waitFor()
  conferir('quem foi bloqueado aparece em Amigos, com Desbloquear', (await pretas.locator('[data-bloqueados]').innerText()).includes(nomeDasBrancas))
  await pretas.locator('[data-desbloquear]').first().click()
  await pretas.locator('[data-bloqueados]').waitFor({ state: 'detached' })
  conferir('desbloquear tira da lista', true)
  // quem perdeu no tempo ainda está na tela da partida terminada: volta ao menu, como a pessoa faz
  await irAoMenu(brancas)
  await brancas.locator('[data-novo-jogo]').waitFor()
  conferir('quem perdeu volta ao menu', true)

  // =================== blitz entre amigos ===================
  const idA = (await api('GET', '/amigos', { token: contaA.token })).json.meuId
  const idB = (await api('GET', '/amigos', { token: contaB.token })).json.meuId
  await api('POST', '/amigos', { token: contaA.token, corpo: { busca: idB } })
  await api('POST', '/amigos', { token: contaB.token, corpo: { busca: idA } })
  // um pedido de A ainda sem resposta, pra conferir o prazo dele na tela
  const contaC = await novaConta(`Auto C ${sufixo}`)
  const idC = (await api('GET', '/amigos', { token: contaC.token })).json.meuId
  await api('POST', '/amigos', { token: contaA.token, corpo: { busca: idC } })
  a = await abrirDeNovo(a, contaA)
  b = await abrirDeNovo(b, contaB)

  // =================== o aceite, o prazo e o link novo (pedido do usuário, 5/12) ===================
  const avisoDoAceite = a.locator(`[data-aviso-aceite="${idB}"]`)
  await avisoDoAceite.waitFor({ timeout: 30000 })
  conferir('quem convidou vê o aceite na tela inicial', (await avisoDoAceite.innerText()).includes(nomeB), await avisoDoAceite.innerText())
  conferir('quem aceitou não vê esse aviso', (await b.locator('[data-aviso-aceite]').count()) === 0)
  await avisoDoAceite.locator('button').first().click()
  await a.locator(`[data-amigo="${idB}"]`).waitFor()
  conferir('tocar no aviso abre os Amigos', true)
  // os convites enviados e o link ficam na aba Adicionar
  await a.locator('[data-aba-amigos="adicionar"]').click()
  const prazo = a.locator(`[data-enviado="${idC}"] [data-prazo-do-pedido]`)
  await prazo.waitFor()
  conferir('o pedido enviado diz quando expira', (await prazo.getAttribute('data-prazo-do-pedido')) === '30' && (await prazo.innerText()).includes('Expira em 30 dias'), await prazo.innerText())
  const linkAntes = await a.locator('[data-meu-link]').innerText()
  await a.getByRole('button', { name: 'Gerar novo link' }).click()
  await a.locator('[data-troca-do-link]').getByRole('button', { name: 'Gerar outro' }).click()
  await a.waitForFunction((antes) => document.querySelector('[data-meu-link]')?.textContent !== antes, linkAntes, { polling: 300, timeout: 30000 })
  const linkDepois = await a.locator('[data-meu-link]').innerText()
  conferir('gerar novo link troca o link na tela', /convite=[A-Z2-9]{12}$/.test(linkDepois), linkDepois)
  conferir('e o antigo deixa de valer', (await api('GET', `/convites/${linkAntes.split('convite=')[1]}`)).status === 404)
  await abrirAmigos(b)
  await a.locator('[data-aba-amigos="amigos"]').click()
  await a.locator(`[data-amigo="${idB}"]`).getByRole('button', { name: 'Desafiar' }).click()
  await a.locator('[data-ritmo-amistosa] [data-ritmo="3+2"]').click()
  await a.locator(`[data-amigo="${idB}"]`).getByRole('button', { name: 'Brancas' }).click()
  await a.locator('[data-convite]').waitFor()
  conferir('quem chama em blitz espera com o relógio na tela', (await a.locator('[data-relogio="3+2"]').count()) === 1)
  await b.getByRole('button', { name: 'Voltar', exact: true }).click()
  await abrirAmigos(b)
  const recebida = b.getByText(`${nomeA} chamou você`)
  await recebida.waitFor({ timeout: 30000 })
  conferir('o convite chega dizendo o ritmo', (await recebida.innerText()).includes('Blitz 3+2'), await recebida.innerText())
  await b.getByRole('button', { name: 'Jogar', exact: true }).first().click()
  await b.locator('[data-relogio="3+2"]').waitFor()
  conferir('quem aceita entra na partida com o relógio', true)
  await irAoMenu(b)
  await irAoMenu(a)
  await a.locator('main').getByRole('button', { name: /^Amigos/ }).waitFor()
  conferir('o aviso do aceite aparece uma vez só', (await a.locator('[data-aviso-aceite]').count()) === 0)

  // =================== o bilhete da partida contra a máquina ===================
  await a.locator('[data-novo-jogo]').click()
  await a.locator('[data-adversario-opcao="maquina"]').click()
  await a.locator('[data-modo-opcao="normal"]').click()
  await a.getByRole('radio', { name: 'Brancas', exact: true }).click()
  await a.locator('[data-iniciar-partida]').click()
  await a.waitForFunction(() => window.__xadrez.partidaAtual()?.bilhete === true, null, { timeout: 30000, polling: 300 })
  conferir('a partida contra a máquina pede o bilhete ao começar', true)

  conferir('nenhum erro na página', erros.length === 0, erros.join(' | '))
} catch (e) {
  falhas++
  console.log('FALHOU (parou):', e.message.split('\n')[0])
  // a tela das duas no momento da falha, pra ver o que faltou
  for (const [nome, page] of [['a', a], ['b', b]]) {
    if (!page) continue
    await page.screenshot({ path: `testes/saidas/adversario-falha-${nome}.png` }).catch(() => undefined)
    console.log(`  tela ${nome}:`, (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400))
  }
} finally {
  await browser.close()
}
console.log(falhas ? `\n${falhas} conferência(s) falharam` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
