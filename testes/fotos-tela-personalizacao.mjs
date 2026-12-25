// Fotos da tela da Personalização (refeita em 25/12, pedido do usuário: a aba tinha ficado poluída), no celular em pé,
// com o 3D ligado: uma conta comum (a Valquíria inteira e umas peças compradas) e uma com tudo liberado. Cada foto
// "inteira" estica a tela até caber o painel todo; as outras são o que se vê no celular. Precisa do simulador e do
// site no ar. As fotos ficam em testes/saidas/tela-personalizacao; com FOTOS_NO_LOG=1, saem também no log, em JPEG
// base64 entre FOTO-INICIO e FOTO-FIM (como as da tela inicial, fotos-tela-inicial.mjs).
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { fileURLToPath } from 'url'
import { noBanco } from './vitorias-de-teste.mjs'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const FOTOS = path.join(AQUI, 'saidas', 'tela-personalizacao')
fs.mkdirSync(FOTOS, { recursive: true })
const SITE = 'http://127.0.0.1:5184/xadrez-caotico/'
const API = process.env.API ?? 'http://127.0.0.1:8787'
const NO_LOG = process.env.FOTOS_NO_LOG === '1'
const CELULAR = { width: 412, height: 915 }

const derivar = (nome, senha) =>
  crypto.pbkdf2Sync(senha.normalize('NFC'), `xadrez-caotico:v1:${nome.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()}`, 1000, 32, 'sha256').toString('base64')
async function novaConta(nome) {
  const r = await fetch(`${API}/contas`, {
    method: 'POST',
    headers: { Origin: 'http://127.0.0.1:5184', 'Content-Type': 'application/json', 'CF-Connecting-IP': `198.18.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify({ nome, chave: derivar(nome, 'senha-das-fotos') }),
  })
  if (!r.ok) throw new Error(`POST /contas: ${r.status}`)
  return r.json()
}

const sufixo = Date.now().toString(36).slice(-4)
const comum = { nome: `Ana ${sufixo}` }
const liberada = { nome: `Bia ${sufixo}` }
Object.assign(comum, await novaConta(comum.nome))
Object.assign(liberada, await novaConta(liberada.nome))
// a conta comum: a Valquíria inteira, o elmo, o brasão, a katana e o retalhamento do peão; a outra, tudo liberado
const COMPRAS = [...['cabeca', 'ombros', 'maos', 'peito', 'capa', 'calca', 'botas'].map((parte) => `todas:${parte}:valquiria`), 'todas:cabeca:elmo', 'todas:peito:brasao', 'p:arma:katana', 'p:golpe:retalhamento']
noBanco(
  `INSERT INTO itens (usuario_id, item, comprado_em) SELECT u.id, v.column1, 0 FROM usuarios u, (VALUES ${COMPRAS.map((item) => `('${item}')`).join(', ')}) v WHERE u.nome = '${comum.nome}'`,
)
noBanco(`UPDATE usuarios SET tudo_liberado = 1 WHERE nome = '${liberada.nome}'`)

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function salvar(page, nome) {
  const imagem = await page.screenshot({ type: 'jpeg', quality: 78, timeout: 150000 }).catch((e) => {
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

/** O que se vê no celular, com o painel rolado até o começo. */
async function foto(page, nome) {
  await page.locator('section[role=dialog]').evaluate((painel) => (painel.scrollTop = 0))
  await page.waitForTimeout(2000)
  await salvar(page, nome)
}

/** O painel inteiro: a tela estica até ele caber (a vitrine refaz o enquadramento), e depois volta. */
async function fotoInteira(page, nome) {
  const altura = await page.locator('section[role=dialog]').evaluate((painel) => painel.scrollHeight)
  await page.setViewportSize({ width: CELULAR.width, height: Math.min(altura + 24, 2600) })
  await page.waitForTimeout(2500)
  await salvar(page, nome)
  await page.setViewportSize(CELULAR)
  await page.waitForTimeout(800)
}

async function abrir(conta) {
  const contexto = await browser.newContext({ viewport: CELULAR, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const page = await contexto.newPage()
  page.setDefaultTimeout(150000)
  page.on('pageerror', (e) => console.log('erro na página:', e.message.slice(0, 200)))
  await page.addInitScript((sessao) => {
    localStorage.setItem('xadrez:config', JSON.stringify({ qualidade: 'baixa', qualidadeEscolhida: true, som: false, ambiente: false }))
    localStorage.setItem('xadrezCaotico:sessao', JSON.stringify(sessao))
    localStorage.setItem('xadrezCaotico:corDaVitrine', 'w')
  }, { token: conta.token, usuario: conta.usuario })
  await page.goto(SITE, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction(() => !!window.__xadrez?.carregarTeste, null, { timeout: 150000, polling: 500 })
  await page.locator('main').getByRole('button', { name: 'Personalização', exact: true }).click()
  await page.locator('[data-vitrine]').waitFor()
  await page.waitForFunction(() => !document.querySelector('[data-vitrine]')?.textContent?.includes('Carregando'), null, { timeout: 150000, polling: 500 })
  // a conta chega do servidor depois de abrir: as compras aparecem em botões
  await page.waitForTimeout(3000)
  return { contexto, page }
}

try {
  {
    const { contexto, page } = await abrir(comum)
    await foto(page, '01-ao-abrir')
    await fotoInteira(page, '02-partes')
    await page.locator('[data-mais-na-loja]').click()
    await fotoInteira(page, '03-mais-na-loja')
    await page.locator('[data-aba="colecoes"]').click()
    await fotoInteira(page, '04-colecoes')
    await page.locator('button[data-colecao="valquiria"]').click()
    await fotoInteira(page, '05-colecao-aberta')
    await page.locator('[data-vestir-colecao]').click()
    await page.waitForTimeout(1500)
    await page.locator('[data-fechar-colecao]').click()
    await fotoInteira(page, '06-colecao-vestida')
    await page.locator('[data-caixa="golpe"]').click()
    await fotoInteira(page, '07-habilidade')
    await page.locator('[data-cor-da-vitrine] [role=radio]').nth(1).click()
    await page.getByRole('tab', { name: 'Cavalo', exact: true }).click()
    await page.locator('[data-vitrine="n"]').waitFor()
    await page.locator('[data-caixa="cabeca"]').click()
    await fotoInteira(page, '08-cavalo-pretas')
    await contexto.close()
  }
  {
    const { contexto, page } = await abrir(liberada)
    await fotoInteira(page, '09-tudo-liberado')
    await contexto.close()
  }
} finally {
  await browser.close()
}
