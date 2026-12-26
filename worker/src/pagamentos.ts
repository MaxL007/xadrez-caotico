// Os pacotes de óticoins pagos pelo Mercado Pago (pedido do usuário, 26/12). O jogo cria o pedido aqui e abre a página
// de pagamento do Mercado Pago (o Checkout Pro: Pix, cartão ou o saldo de lá), que cuida de quem paga: este servidor não
// vê nem guarda e-mail, CPF ou cartão. Quando o pagamento muda, o Mercado Pago avisa (`/pagamentos/aviso`), e o
// servidor nunca acredita no aviso: busca o pagamento na API com o token e só então credita, uma vez por pedido, se o
// pedido é nosso, o valor bate e a moeda é o real. O aparelho também pergunta (`/oticoins/compras/<id>`), e a pergunta
// confere na API se o aviso não chegou.
//
// O token (`MERCADO_PAGO_TOKEN`) fica nos segredos da Cloudflare; sem ele, os pacotes aparecem e o pagamento fica
// desligado. O segredo da assinatura dos avisos (`MERCADO_PAGO_ASSINATURA`) é opcional: com ele, o aviso assinado
// errado é recusado.

import catalogo from '../../src/catalogos/oticoins.json'
import { somarTentativa } from './conta'
import { Falha } from './falha'
import type { Ambiente } from './index'

export interface Pacote {
  id: string
  oticoins: number
  bonus: number
  centavos: number
  umaVez?: boolean
}

export const PACOTES: ReadonlyMap<string, Pacote> = new Map((catalogo.pacotes as Pacote[]).map((p) => [p.id, p]))
const API_PADRAO = 'https://api.mercadopago.com'
const UMA_HORA = 60 * 60 * 1000
const COMPRAS_POR_HORA = 20
/** A pergunta do aparelho confere na API no máximo uma vez a cada tanto, por pedido. */
const CONFERIR_A_CADA_MS = 8000
/** Os avisos de um endereço: o Mercado Pago manda poucos; muitos seguidos são abuso (cada um vira um pedido pra fora). */
const AVISOS_POR_DEZ_MINUTOS = 300
/** A página de pagamento vale esse tempo. */
const PEDIDO_VALE_MS = 2 * UMA_HORA

export type StatusDaCompra = 'aberta' | 'paga' | 'devolvida'

interface Compra {
  id: string
  usuario_id: string
  pacote: string
  oticoins: number
  centavos: number
  status: StatusDaCompra
  situacao_mp: string | null
  pagamento_id: string | null
  conferida_em: number | null
}

/** O pagamento como a API do Mercado Pago o devolve (só o que usamos). */
interface PagamentoDoMP {
  id: number | string
  status: string
  external_reference: string | null
  transaction_amount: number
  currency_id: string
}

export const pagamentosLigados = (env: Ambiente) => !!env.MERCADO_PAGO_TOKEN
const apiDoMP = (env: Ambiente) => (env.MERCADO_PAGO_API || API_PADRAO).replace(/\/$/, '')

async function pedirAoMP<T>(env: Ambiente, metodo: 'GET' | 'POST', caminho: string, corpo?: unknown): Promise<T> {
  const resposta = await fetch(`${apiDoMP(env)}${caminho}`, {
    method: metodo,
    headers: { Authorization: `Bearer ${env.MERCADO_PAGO_TOKEN}`, ...(corpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
    signal: AbortSignal.timeout(10000),
  })
  if (!resposta.ok) {
    console.error('mercado pago', metodo, caminho.split('?')[0], resposta.status, (await resposta.text()).slice(0, 300))
    // o pagamento que não existe pra este token (o aviso de teste do painel, o do outro modo) não é falha de lá
    if (resposta.status === 404) throw new Falha(404, 'pagamento-nao-encontrado')
    throw new Falha(502, 'pagamento-indisponivel')
  }
  return (await resposta.json()) as T
}

const totalDe = (p: Pacote) => p.oticoins + p.bonus
const novoId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')

/** Os pacotes de uma vez que a pessoa já comprou (pra Loja não oferecer de novo). */
async function jaComprados(env: Ambiente, usuarioId: string): Promise<string[]> {
  const unicos = [...PACOTES.values()].filter((p) => p.umaVez).map((p) => p.id)
  if (!unicos.length) return []
  const linhas = await env.DB.prepare(
    `SELECT DISTINCT pacote FROM compras_de_oticoins WHERE usuario_id = ?1 AND status = 'paga' AND pacote IN (${unicos.map((_, i) => `?${i + 2}`).join(', ')})`,
  )
    .bind(usuarioId, ...unicos)
    .all<{ pacote: string }>()
  return linhas.results.map((l) => l.pacote)
}

/** O que a Loja precisa: se o pagamento está ligado e os pacotes de uma vez já comprados. */
export async function situacaoDosPacotes(env: Ambiente, usuarioId: string | null) {
  return { ligado: pagamentosLigados(env), jaComprados: usuarioId ? await jaComprados(env, usuarioId) : [] }
}

/** A volta do Mercado Pago: só pra um endereço do próprio jogo (as origens aceitas), nunca pra um site qualquer. */
function voltaValida(env: Ambiente, voltar: unknown): string {
  if (typeof voltar !== 'string' || voltar.length > 300) throw new Falha(422, 'volta-invalida')
  let url: URL
  try {
    url = new URL(voltar)
  } catch {
    throw new Falha(422, 'volta-invalida')
  }
  if (!env.ORIGENS.split(',').includes(url.origin)) throw new Falha(422, 'volta-invalida')
  return `${url.origin}${url.pathname}`
}

/** Cria o pedido e a página de pagamento do Mercado Pago. `servidor` é o endereço deste servidor (pro aviso). */
export async function comprarOticoins(env: Ambiente, usuarioId: string, corpo: { pacote?: unknown; voltar?: unknown }, servidor: string, agora = Date.now()) {
  if (!pagamentosLigados(env)) throw new Falha(503, 'pagamentos-desligados')
  const pacote = typeof corpo.pacote === 'string' ? PACOTES.get(corpo.pacote) : undefined
  if (!pacote) throw new Falha(422, 'pacote-invalido')
  const voltar = voltaValida(env, corpo.voltar)
  if ((await somarTentativa(env, `compra-oticoins:${usuarioId}`, UMA_HORA)) > COMPRAS_POR_HORA) throw new Falha(429, 'muitas-tentativas')
  if (pacote.umaVez && (await jaComprados(env, usuarioId)).includes(pacote.id)) throw new Falha(409, 'ja-comprado')
  const id = novoId()
  await env.DB.prepare('INSERT INTO compras_de_oticoins (id, usuario_id, pacote, oticoins, centavos, criada_em) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
    .bind(id, usuarioId, pacote.id, totalDe(pacote), pacote.centavos, agora)
    .run()
  const volta = `${voltar}?compra=${id}`
  const preferencia = await pedirAoMP<{ id: string; init_point: string; sandbox_init_point?: string }>(env, 'POST', '/checkout/preferences', {
    items: [{ id: pacote.id, title: `${totalDe(pacote)} óticoins (Xadrez Caótico)`, quantity: 1, currency_id: 'BRL', unit_price: pacote.centavos / 100 }],
    external_reference: id,
    notification_url: `${servidor}/pagamentos/aviso`,
    back_urls: { success: volta, pending: volta, failure: volta },
    auto_return: 'approved',
    statement_descriptor: 'XADREZ CAOTICO',
    // o boleto e o caixa eletrônico levam dias: só Pix, cartão e o saldo do Mercado Pago, à vista
    payment_methods: { excluded_payment_types: [{ id: 'ticket' }, { id: 'atm' }], installments: 1 },
    expires: true,
    expiration_date_from: new Date(agora - 60000).toISOString(),
    expiration_date_to: new Date(agora + PEDIDO_VALE_MS).toISOString(),
  })
  await env.DB.prepare('UPDATE compras_de_oticoins SET preferencia_id = ?2 WHERE id = ?1').bind(id, preferencia.id).run()
  // as credenciais de teste antigas (TEST-…) pagam na página de teste
  const endereco = env.MERCADO_PAGO_TOKEN?.startsWith('TEST-') && preferencia.sandbox_init_point ? preferencia.sandbox_init_point : preferencia.init_point
  return { compra: id, endereco }
}

/** Aplica o que o Mercado Pago diz de um pagamento: aprovado credita (uma vez por pedido); estornado devolve. */
export async function aplicarPagamento(env: Ambiente, pagamento: PagamentoDoMP, agora = Date.now()): Promise<'creditada' | 'devolvida' | 'nada'> {
  const id = pagamento.external_reference
  if (!id || !/^[0-9a-f]{24}$/.test(id)) return 'nada'
  const compra = await env.DB.prepare('SELECT * FROM compras_de_oticoins WHERE id = ?1').bind(id).first<Compra>()
  if (!compra) return 'nada'
  const pagamentoId = String(pagamento.id)
  if (pagamento.status === 'approved') {
    if (pagamento.currency_id !== 'BRL' || Math.round(pagamento.transaction_amount * 100) !== compra.centavos) {
      console.error('pagamento com valor diferente do pedido', id, pagamento.currency_id, pagamento.transaction_amount)
      return 'nada'
    }
    const [marcada] = await env.DB.batch([
      env.DB.prepare("UPDATE compras_de_oticoins SET status = 'paga', situacao_mp = 'approved', pagamento_id = ?2, paga_em = ?3 WHERE id = ?1 AND status = 'aberta'").bind(id, pagamentoId, agora),
      env.DB.prepare('UPDATE usuarios SET oticoins = oticoins + ?1 * changes() WHERE id = ?2').bind(compra.oticoins, compra.usuario_id),
    ])
    return marcada.meta.changes ? 'creditada' : 'nada'
  }
  if (pagamento.status === 'refunded' || pagamento.status === 'charged_back') {
    const [devolvida] = await env.DB.batch([
      env.DB.prepare("UPDATE compras_de_oticoins SET status = 'devolvida', situacao_mp = ?3 WHERE id = ?1 AND status = 'paga' AND pagamento_id = ?2").bind(id, pagamentoId, pagamento.status),
      env.DB.prepare('UPDATE usuarios SET oticoins = MAX(0, oticoins - ?1 * changes()) WHERE id = ?2').bind(compra.oticoins, compra.usuario_id),
    ])
    return devolvida.meta.changes ? 'devolvida' : 'nada'
  }
  // pendente (o Pix esperando), recusado ou cancelado: o pedido continua aberto (dá pra tentar de novo na mesma página)
  if (compra.status === 'aberta') await env.DB.prepare("UPDATE compras_de_oticoins SET situacao_mp = ?2 WHERE id = ?1 AND status = 'aberta'").bind(id, pagamento.status).run()
  return 'nada'
}

/** Confere a assinatura do aviso (x-signature: "ts=…,v1=…", o HMAC-SHA256 de "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"). */
async function assinaturaConfere(segredo: string, pedido: Request, dataId: string): Promise<boolean> {
  const partes = Object.fromEntries((pedido.headers.get('x-signature') ?? '').split(',').map((p) => p.trim().split('=') as [string, string]))
  if (!partes.ts || !partes.v1) return false
  const requestId = pedido.headers.get('x-request-id') ?? ''
  const manifesto = `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};request-id:${requestId};ts:${partes.ts};`
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const assinatura = new Uint8Array(await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(manifesto)))
  const hex = Array.from(assinatura, (b) => b.toString(16).padStart(2, '0')).join('')
  return hex.length === partes.v1.length && hex === partes.v1.toLowerCase()
}

/** O aviso do Mercado Pago (o webhook, `?data.id=…&type=payment`, e o IPN antigo, `?id=…&topic=payment`). Só usa o id: o
 * pagamento de verdade vem da API. */
export async function receberAvisoDoPagamento(env: Ambiente, pedido: Request, url: URL, endereco: string): Promise<number> {
  if (!pagamentosLigados(env)) return 200
  if ((await somarTentativa(env, `aviso-mp:${endereco}`, 10 * 60 * 1000)) > AVISOS_POR_DEZ_MINUTOS) return 429
  let corpo: { type?: string; data?: { id?: unknown } } = {}
  try {
    corpo = (await pedido.json()) as typeof corpo
  } catch {
    // o IPN pode vir sem corpo
  }
  const tipo = url.searchParams.get('type') ?? url.searchParams.get('topic') ?? corpo.type
  if (tipo !== 'payment') return 200
  const id = String(url.searchParams.get('data.id') ?? (url.searchParams.get('topic') ? url.searchParams.get('id') : null) ?? corpo.data?.id ?? '')
  if (!/^\d{1,20}$/.test(id)) return 200
  if (env.MERCADO_PAGO_ASSINATURA && pedido.headers.has('x-signature') && !(await assinaturaConfere(env.MERCADO_PAGO_ASSINATURA, pedido, id))) return 401
  let pagamento: PagamentoDoMP
  try {
    pagamento = await pedirAoMP<PagamentoDoMP>(env, 'GET', `/v1/payments/${id}`)
  } catch (erro) {
    // o que não existe é ignorado com 200 (senão o Mercado Pago reenvia a cada 15 minutos); com ele fora do ar, o erro
    // faz o aviso voltar depois
    if (erro instanceof Falha && erro.status === 404) return 200
    throw erro
  }
  await aplicarPagamento(env, pagamento)
  return 200
}

/** A compra pro aparelho que voltou do pagamento: ainda aberta e sem conferir há um tempo, pergunta ao Mercado Pago. */
export async function situacaoDaCompra(env: Ambiente, usuarioId: string, id: string, agora = Date.now()) {
  const buscar = () => env.DB.prepare('SELECT * FROM compras_de_oticoins WHERE id = ?1 AND usuario_id = ?2').bind(id, usuarioId).first<Compra>()
  let compra = await buscar()
  if (!compra) throw new Falha(404, 'compra-nao-encontrada')
  if (compra.status === 'aberta' && pagamentosLigados(env) && (compra.conferida_em ?? 0) < agora - CONFERIR_A_CADA_MS) {
    await env.DB.prepare('UPDATE compras_de_oticoins SET conferida_em = ?2 WHERE id = ?1').bind(id, agora).run()
    const achados = await pedirAoMP<{ results: PagamentoDoMP[] }>(env, 'GET', `/v1/payments/search?external_reference=${id}&sort=date_created&criteria=desc`)
    // o aprovado primeiro: uma tentativa recusada antes não esconde o Pix que caiu depois
    for (const pagamento of [...achados.results].sort((a, b) => Number(b.status === 'approved') - Number(a.status === 'approved'))) {
      if (pagamento.external_reference === id) await aplicarPagamento(env, pagamento, agora)
    }
    compra = (await buscar()) ?? compra
  }
  const conta = await env.DB.prepare('SELECT oticoins FROM usuarios WHERE id = ?1').bind(usuarioId).first<{ oticoins: number }>()
  return { status: compra.status, situacao: compra.situacao_mp, pacote: compra.pacote, oticoins: compra.oticoins, saldo: conta?.oticoins ?? 0 }
}
