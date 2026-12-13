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
import fs from 'fs'
import os from 'os'
import { execSync } from 'child_process'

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
 * O processador por linha de execução (thread), lido do /proc (só no Linux): o tempo de cada uma desde a leitura
 * anterior. Diz qual processo do Chrome (o navegador, a placa de vídeo simulada, cada página) e qual parte dele ocupa a
 * máquina, o que o perfil do V8 (só a linha principal da página) não vê.
 */
function lerLinhasDeExecucao() {
  const linhas = new Map()
  let pids = []
  try {
    pids = fs.readdirSync('/proc').filter((nome) => /^\d+$/.test(nome))
  } catch {
    return linhas
  }
  for (const pid of pids) {
    let comando
    try {
      // o Chrome reescreve a linha de comando dos processos filhos com espaços no lugar dos separadores
      comando = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8').split(/[\0 ]/)
    } catch {
      continue
    }
    const programa = comando[0] ?? ''
    const tipoDoChrome = comando.find((parte) => parte.startsWith('--type='))?.slice(7)
    const subtipo = comando.find((parte) => parte.startsWith('--utility-sub-type='))?.slice(19).split('.').pop()
    const tipo = programa.includes('chrome')
      ? `${tipoDoChrome ?? 'navegador'}${subtipo ? `:${subtipo}` : ''}`
      : programa.includes('workerd')
        ? 'workerd'
        : comando.some((parte) => parte.includes('vite'))
          ? 'vite'
          : null
    if (!tipo) continue
    let tids = []
    try {
      tids = fs.readdirSync(`/proc/${pid}/task`)
    } catch {
      continue
    }
    for (const tid of tids) {
      try {
        const stat = fs.readFileSync(`/proc/${pid}/task/${tid}/stat`, 'utf8')
        const fim = stat.lastIndexOf(')')
        const campos = stat.slice(fim + 2).split(' ')
        linhas.set(`${pid}/${tid}`, { pid, tipo, nome: stat.slice(stat.indexOf('(') + 1, fim), ticks: Number(campos[11]) + Number(campos[12]) })
      } catch {
        // a linha acabou no meio da leitura
      }
    }
  }
  return linhas
}
let leituraAnterior = { quando: Date.now(), linhas: lerLinhasDeExecucao() }
const comecoDoTeste = Date.now()
/** As linhas que mais usaram o processador desde a leitura anterior, em % de um núcleo (100 ticks por segundo). */
function processadorPorLinha(rotulo) {
  const agora = { quando: Date.now(), linhas: lerLinhasDeExecucao() }
  const segundos = (agora.quando - leituraAnterior.quando) / 1000
  const usos = []
  const porProcesso = new Map()
  for (const [chave, linha] of agora.linhas) {
    const antes = leituraAnterior.linhas.get(chave)?.ticks ?? 0
    const uso = (linha.ticks - antes) / segundos
    if (uso <= 0) continue
    usos.push({ ...linha, uso })
    const processo = `${linha.tipo} ${linha.pid}`
    porProcesso.set(processo, (porProcesso.get(processo) ?? 0) + uso)
  }
  leituraAnterior = agora
  const total = usos.reduce((soma, linha) => soma + linha.uso, 0)
  const processos = [...porProcesso].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([nome, uso]) => `${Math.round(uso)}% ${nome}`)
  const quentes = usos.sort((x, y) => y.uso - x.uso).slice(0, 5).map((linha) => `${Math.round(linha.uso)}% ${linha.nome} (${linha.tipo} ${linha.pid})`)
  console.log(`  [processador ${Math.round((Date.now() - comecoDoTeste) / 1000)}s ${rotulo}] ${Math.round(total)}% — ${processos.join(', ')} | ${quentes.join(', ')}`)
}
// a cada 10 s, do começo ao fim: a base pra comparar com a hora em que algo trava
const vigiaDoProcessador = setInterval(() => processadorPorLinha('a cada 10 s'), 10000)

/** O que cada página pediu e ainda não recebeu, e os avisos do console: pra explicar uma página que não termina de abrir. */
const vigiadas = new Map()
function vigiar(page) {
  const pedidos = new Map()
  const avisos = []
  vigiadas.set(page, { pedidos, avisos })
  page.on('request', (pedido) => pedidos.set(pedido, Date.now()))
  page.on('requestfinished', (pedido) => pedidos.delete(pedido))
  page.on('requestfailed', (pedido) => pedidos.delete(pedido))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') avisos.push(`${m.type()}: ${m.text().slice(0, 160)}`)
  })
}
/**
 * O que a página fez com o processador durante `ms`: as funções com mais amostras (o tempo delas mesmas), cada uma com
 * quem a chamou, e quanto ficou à toa. Pelo protocolo do Chrome (o perfilador do V8).
 */
async function perfilDoProcessador(page, ms) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 1000 })
  await cdp.send('Profiler.start')
  await espera(ms)
  const { profile } = await cdp.send('Profiler.stop')
  await cdp.detach().catch(() => undefined)
  const porId = new Map(profile.nodes.map((no) => [no.id, no]))
  const pai = new Map()
  for (const no of profile.nodes) for (const filho of no.children ?? []) pai.set(filho, no.id)
  const nomeDo = (no) => {
    const f = no.callFrame
    const arquivo = f.url.replace(/^.*?\/(src|node_modules)\//, '$1/').replace(/\?.*$/, '')
    return `${f.functionName || '(anônima)'}${arquivo ? ` ${arquivo}:${f.lineNumber + 1}` : ''}`
  }
  const amostras = new Map()
  for (const id of profile.samples) amostras.set(id, (amostras.get(id) ?? 0) + 1)
  const total = profile.samples.length || 1
  return [...amostras]
    .sort((x, y) => y[1] - x[1])
    .slice(0, 8)
    .map(([id, n]) => {
      const cadeia = []
      for (let atual = pai.get(id); atual && cadeia.length < 5; atual = pai.get(atual)) {
        const no = porId.get(atual)
        if (no.callFrame.functionName !== '(root)') cadeia.push(nomeDo(no))
      }
      return `${Math.round((100 * n) / total)}% ${nomeDo(porId.get(id))}${cadeia.length ? ` ← ${cadeia.join(' ← ')}` : ''}`
    })
}

/**
 * Recarrega a página no site e espera o jogo abrir. Se não abrir, conta como falha, diz o que ficou pendente e abre uma
 * página nova da mesma conta (o tempo dela separa o que a página trazia da máquina lenta), pra o resto do teste seguir.
 */
async function recarregar(page, nome, conta) {
  // antes de sair: o que ocupa a página (o perfil do processador) e o que ela avisou no console
  const { avisos: avisosAntes } = vigiadas.get(page)
  try {
    const perfil = await perfilDoProcessador(page, 3000)
    console.log(`  ${nome}, antes de recarregar (avisos no console: ${avisosAntes.length}):\n    ${perfil.join('\n    ')}`)
    if (avisosAntes.length) console.log(`    últimos avisos: ${avisosAntes.slice(-6).join(' | ')}`)
    processadorPorLinha(`${nome}, antes de recarregar`)
  } catch (erro) {
    console.log(`  ${nome}: sem o perfil do processador (${String(erro).split('\n')[0]})`)
  }
  await desenhosDaPagina(page, nome, 3000)
  const comeco = Date.now()
  try {
    await page.goto(SITE, { waitUntil: 'commit', timeout: 60000 })
    await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { polling: 300, timeout: 60000 })
  } catch (erro) {
    const { pedidos, avisos } = vigiadas.get(page)
    const agora = Date.now()
    const pendentes = [...pedidos].map(([pedido, desde]) => `${Math.round((agora - desde) / 1000)}s ${pedido.method()} ${pedido.url().replace('http://127.0.0.1:', '')}`)
    console.log(`  ${nome} não abriu em ${Math.round((agora - comeco) / 1000)} s. Pedidos pendentes (${pendentes.length}): ${pendentes.slice(0, 30).join(' | ')}`)
    console.log(`  avisos do console (${avisos.length}): ${avisos.slice(-12).join(' | ')}`)
    const antes = Date.now()
    await page.evaluate(() => 1).catch(() => undefined)
    console.log(`  a página respondeu em ${Date.now() - antes} ms; carga da máquina ${os.loadavg().map((n) => n.toFixed(1)).join(' ')}`)
    processadorPorLinha(`${nome}, travada`)
    try {
      console.log(execSync('ps -eo pcpu,rss,etimes,comm --sort=-pcpu | head -10', { encoding: 'utf8' }))
    } catch {
      // sem ps
    }
    conferir(`${nome} abre de novo depois da partida`, false, String(erro).split('\n')[0])
    const antesDaNova = Date.now()
    const nova = await jogador(conta)
    console.log(`  uma página nova da mesma conta abriu em ${Date.now() - antesDaNova} ms`)
    await page.context().close()
    return nova
  }
  return page
}

/**
 * Roda na página, antes do jogo: conta os desenhos de cada contexto gráfico (WebGL e 2D) e as perdas da placa, pra
 * achar quem ocupa a placa de vídeo simulada (o SwiftShader, no processo da placa) com a linha principal à toa.
 */
function contarOsDesenhos() {
  const graficos = { contextos: [], perdas: 0, restauros: 0 }
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) {
    const contexto = getContext.call(this, tipo, ...resto)
    if (contexto && !contexto.__contado) {
      contexto.__contado = { tipo, desenhos: 0, canvas: this }
      graficos.contextos.push(contexto.__contado)
      this.addEventListener('webglcontextlost', () => graficos.perdas++)
      this.addEventListener('webglcontextrestored', () => graficos.restauros++)
    }
    return contexto
  }
  const contar = (prototipo, nomes) => {
    for (const nome of nomes) {
      const original = prototipo?.[nome]
      if (!original) continue
      prototipo[nome] = function (...args) {
        if (this.__contado) this.__contado.desenhos++
        return original.apply(this, args)
      }
    }
  }
  contar(window.WebGLRenderingContext?.prototype, ['drawElements', 'drawArrays', 'clear'])
  contar(window.WebGL2RenderingContext?.prototype, ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements', 'clear'])
  contar(window.CanvasRenderingContext2D?.prototype, ['fillRect', 'clearRect', 'fill', 'stroke', 'fillText', 'drawImage', 'putImageData'])
  window.__resumoDosGraficos = () => ({
    perdas: graficos.perdas,
    restauros: graficos.restauros,
    contextos: graficos.contextos.map((c) => ({
      tipo: c.tipo,
      desenhos: c.desenhos,
      tamanho: `${c.canvas.width}x${c.canvas.height}`,
      naTela: c.canvas.isConnected,
      onde: c.canvas.parentElement ? String(c.canvas.parentElement.getAttribute('class') || c.canvas.parentElement.tagName).slice(0, 50) : '-',
    })),
  })
}
/** Quantos desenhos cada contexto da página fez em `ms` (os que desenharam), e as perdas da placa desde o começo. */
async function desenhosDaPagina(page, nome, ms) {
  try {
    const antes = await page.evaluate(() => window.__resumoDosGraficos?.())
    await espera(ms)
    const depois = await page.evaluate(() => window.__resumoDosGraficos?.())
    if (!antes || !depois) return console.log(`  [desenhos ${nome}] sem a contagem`)
    const ativos = depois.contextos
      .map((c, i) => ({ ...c, agora: c.desenhos - (antes.contextos[i]?.desenhos ?? 0) }))
      .filter((c) => c.agora > 0)
      .map((c) => `${c.agora} ${c.tipo} ${c.tamanho}${c.naTela ? '' : ' fora da tela'} (${c.onde})`)
    console.log(`  [desenhos ${nome}, ${ms / 1000} s] ${depois.contextos.length} contextos, ${depois.perdas} perdas da placa e ${depois.restauros} voltas; desenharam: ${ativos.join(' | ') || 'nenhum'}`)
  } catch (erro) {
    console.log(`  [desenhos ${nome}] ${String(erro).split('\n')[0]}`)
  }
}

async function jogador(conta, site = SITE) {
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 760 } })).newPage()
  page.setDefaultTimeout(120000)
  page.on('pageerror', (e) => erros.push(e.message.slice(0, 300)))
  vigiar(page)
  await page.addInitScript(contarOsDesenhos)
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
  await Promise.all([desenhosDaPagina(a, 'a, logo depois de abrir', 3000), desenhosDaPagina(b, 'b, logo depois de abrir', 3000)])
  processadorPorLinha('as duas páginas abertas')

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
  await pretas.getByRole('button', { name: 'Menu', exact: true }).click()
  await abrirAmigos(pretas)
  await pretas.locator('[data-bloqueados]').waitFor()
  conferir('quem foi bloqueado aparece em Amigos, com Desbloquear', (await pretas.locator('[data-bloqueados]').innerText()).includes(nomeDasBrancas))
  await pretas.locator('[data-desbloquear]').first().click()
  await pretas.locator('[data-bloqueados]').waitFor({ state: 'detached' })
  conferir('desbloquear tira da lista', true)
  // quem perdeu no tempo ainda está na tela da partida terminada: o que ela ocupa da máquina parada ali (a recarga dali
  // travava a página por uns 150 s no GitHub) e, depois, a volta ao menu, como a pessoa faz
  processadorPorLinha('a partida terminou')
  await Promise.all([desenhosDaPagina(a, 'a', 5000), desenhosDaPagina(b, 'b', 5000)])
  processadorPorLinha('5 s parada na tela da partida terminada')
  await brancas.getByRole('button', { name: 'Menu', exact: true }).click()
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
  a = await recarregar(a, 'a tela a', contaA)
  b = await recarregar(b, 'a tela b', contaB)

  // =================== o aceite, o prazo e o link novo (pedido do usuário, 5/12) ===================
  const avisoDoAceite = a.locator(`[data-aviso-aceite="${idB}"]`)
  await avisoDoAceite.waitFor({ timeout: 30000 })
  conferir('quem convidou vê o aceite na tela inicial', (await avisoDoAceite.innerText()).includes(nomeB), await avisoDoAceite.innerText())
  conferir('quem aceitou não vê esse aviso', (await b.locator('[data-aviso-aceite]').count()) === 0)
  await avisoDoAceite.locator('button').first().click()
  await a.locator(`[data-amigo="${idB}"]`).waitFor()
  conferir('tocar no aviso abre os Amigos', true)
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
  await a.locator(`[data-amigo="${idB}"]`).getByRole('button', { name: 'Partida amistosa' }).click()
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
  await b.getByRole('button', { name: 'Menu', exact: true }).click()
  await a.getByRole('button', { name: 'Menu', exact: true }).click()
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
  clearInterval(vigiaDoProcessador)
  await browser.close()
}
console.log(falhas ? `\n${falhas} conferência(s) falharam` : '\ntudo certo')
process.exit(falhas ? 1 : 0)
