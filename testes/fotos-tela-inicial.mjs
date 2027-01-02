// Fotos da tela inicial (refeita em 5/12), com o 3D ligado: o celular em pé, deitado e o computador, com uma conta
// de exemplo (moldura, título, saldo, um amigo online e um pedido de amizade) e uma partida em andamento, e o
// Convidado sem partida. Precisa do simulador e do site no ar. As fotos ficam em testes/saidas/tela-inicial.
//
// No GitHub não dá pra baixar arquivos (o testes.yml não guarda artefatos e o token do celular não mexe nele): com
// FOTOS_NO_LOG=1 cada foto sai também no log, em JPEG base64 entre FOTO-INICIO e FOTO-FIM. O testar-passeio-e-
// configuracoes chama este script quando o testes.yml é rodado à mão ou quando o commit diz "[fotos]".
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { fileURLToPath } from 'url'
import { noBanco } from './vitorias-de-teste.mjs'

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
const FOTOS = path.join(AQUI, 'saidas', 'tela-inicial')
fs.mkdirSync(FOTOS, { recursive: true })
const SITE = 'http://127.0.0.1:5184/xadrez-caotico/'
const API = process.env.API ?? 'http://127.0.0.1:8787'
const NO_LOG = process.env.FOTOS_NO_LOG === '1'

async function api(metodo, caminho, { token, corpo } = {}) {
  const r = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {
      Origin: 'http://127.0.0.1:5184',
      'CF-Connecting-IP': `198.19.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`,
      ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  })
  const json = await r.json().catch(() => null)
  if (!r.ok) throw new Error(`${metodo} ${caminho}: ${r.status} ${JSON.stringify(json)}`)
  return json
}
const derivar = (nome, senha) =>
  crypto.pbkdf2Sync(senha.normalize('NFC'), `xadrez-caotico:v1:${nome.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()}`, 1000, 32, 'sha256').toString('base64')
async function novaConta(nome) {
  const conta = await api('POST', '/contas', { corpo: { nome, chave: derivar(nome, 'senha-das-fotos') } })
  const perfil = await api('GET', '/perfil', { token: conta.token })
  return { ...conta, idJogador: perfil.idJogador }
}

const sufixo = Date.now().toString(36).slice(-4)
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const h = (page, fn, ...args) => page.evaluate(({ fn, args }) => window.__xadrez[fn](...args), { fn, args })

async function foto(page, nome) {
  // a câmera e as peças se acomodam depois de cada mudança de tamanho ou de tela
  await page.waitForTimeout(2500)
  const imagem = await page.screenshot({ type: 'jpeg', quality: 82, timeout: 150000 }).catch((e) => {
    console.log(`sem foto ${nome}: ${e.message.split('\n')[0]}`)
    return null
  })
  if (!imagem) return
  fs.writeFileSync(path.join(FOTOS, `${nome}.jpg`), imagem)
  console.log(`foto ${nome} (${Math.round(imagem.length / 1024)} KB)`)
  if (!NO_LOG) return
  const texto = imagem.toString('base64')
  console.log(`FOTO-INICIO ${nome}`)
  for (let i = 0; i < texto.length; i += 3000) console.log(`FOTO:${texto.slice(i, i + 3000)}`)
  console.log(`FOTO-FIM ${nome}`)
}

async function abrir(viewport, sessao, avisados) {
  const contexto = await browser.newContext({ viewport })
  const page = await contexto.newPage()
  page.setDefaultTimeout(150000)
  page.on('pageerror', (e) => console.log('erro na página:', e.message.slice(0, 200)))
  await page.addInitScript(
    ([sessao, avisados]) => {
      if (!localStorage.getItem('xadrez:config')) localStorage.setItem('xadrez:config', JSON.stringify({ qualidade: 'baixa', qualidadeEscolhida: true, som: false, ambiente: false }))
      if (sessao) localStorage.setItem('xadrezCaotico:sessao', JSON.stringify(sessao))
      // o pedido de amizade já avisado: a foto mostra o selo nos Amigos, sem o aviso por cima
      if (sessao && avisados) localStorage.setItem(`xadrezCaotico:pedidosAvisados:${sessao.usuario.id}`, JSON.stringify(avisados))
    },
    [sessao, avisados],
  )
  await page.goto(SITE, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { timeout: 150000, polling: 500 })
  await page.locator('[data-novo-jogo]').waitFor()
  // as peças 3D carregam depois do menu
  await page.waitForTimeout(8000)
  return { contexto, page }
}

try {
  // a conta de exemplo: moldura de ouro, o título Metamorfo, 1250 óticoins, uma amiga online e um pedido de amizade
  const ana = await novaConta(`Ana ${sufixo}`)
  noBanco(`UPDATE usuarios SET tudo_liberado = 1, oticoins = 1250 WHERE nome_busca = 'Ana ${sufixo}'`)
  await api('POST', '/perfil/aparencia', { token: ana.token, corpo: { avatar: 'dama-pretas', moldura: 'ouro' } })
  await api('POST', '/perfil/titulo', { token: ana.token, corpo: { titulo: 'metamorfo' } })
  const bia = await novaConta(`Bia ${sufixo}`)
  await api('POST', '/amigos', { token: bia.token, corpo: { busca: ana.idJogador } })
  await api('POST', '/amigos', { token: ana.token, corpo: { busca: bia.idJogador } })
  const caio = await novaConta(`Caio ${sufixo}`)
  await api('POST', '/amigos', { token: caio.token, corpo: { busca: ana.idJogador } })
  const biaOnline = () => api('POST', '/presenca', { token: bia.token }).catch(() => undefined)
  await biaOnline()

  // o Convidado, sem partida: o "Jogar"
  {
    const { contexto, page } = await abrir({ width: 390, height: 844 })
    await foto(page, '1-celular-convidado')
    await contexto.close()
  }

  {
    const { contexto, page } = await abrir({ width: 390, height: 844 }, { token: ana.token, usuario: ana.usuario }, [caio.idJogador])
    // uma partida em andamento: o "Continuar" com o lance
    await page.locator('[data-novo-jogo]').click()
    await page.getByRole('radio', { name: 'Brancas', exact: true }).click()
    await page.locator('[data-iniciar-partida]').click()
    await page.waitForFunction(() => !window.__xadrez.cena().menu && !window.__xadrez.ocupado() && window.__xadrez.lancesDoJogador().length === 20, null, { timeout: 150000, polling: 500 })
    await h(page, 'jogar', 'e2', 'e4')
    await page.waitForFunction(() => window.__xadrez.fen().split(' ')[1] === 'w' && !window.__xadrez.ocupado(), null, { timeout: 150000, polling: 500 })
    await page.waitForTimeout(1500)
    await irAoMenu(page.locator('main'))
    await page.locator('[data-resumo-da-partida]').waitFor()
    await biaOnline()
    // a lista de amigos é conferida a cada 15 s
    await page.locator('[data-atalho="amigos"] [data-online]').waitFor({ timeout: 40000 }).catch(() => console.log('(a amiga online não apareceu a tempo)'))
    await foto(page, '2-celular-conta')

    await page.locator('[data-atalho="configuracoes"]').click()
    await page.locator('[data-configuracoes]').waitFor()
    await foto(page, '3-celular-configuracoes')
    await page.locator('main').getByRole('button', { name: 'Voltar', exact: true }).click()

    await page.setViewportSize({ width: 844, height: 390 })
    await foto(page, '4-celular-deitado')
    await page.setViewportSize({ width: 1280, height: 800 })
    await foto(page, '5-computador')
    await contexto.close()
  }
} catch (e) {
  console.log('FALHOU (fotos):', e.message.split('\n')[0])
  process.exitCode = 1
} finally {
  await browser.close()
}
