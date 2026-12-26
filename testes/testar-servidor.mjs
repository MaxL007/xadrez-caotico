// Testa o servidor de ponta a ponta contra o simulador da Cloudflare (wrangler dev em 127.0.0.1:8787):
// contas, senhas, dados de cada pessoa e as partidas entre pessoas, inclusive as tentativas de trapaça.
// Rodar com o simulador no ar: node testes/testar-servidor.mjs
import crypto from 'crypto'
import { execFileSync } from 'child_process'
import path from 'path'
import { fileURLToPath } from 'url'
import { bilhetesAntigos, MATE, noBanco, reservasAntigas, TEMPO_DA_MAQUINA } from './vitorias-de-teste.mjs'

const API = process.env.API ?? 'http://127.0.0.1:8787'
const WS = API.replace(/^http/, 'ws')
const ORIGEM = 'http://127.0.0.1:5184'

let falhas = 0
let certos = 0
function conferir(nome, ok, detalhe = '') {
  if (ok) certos++
  else falhas++
  console.log(`${ok ? 'ok  ' : 'FALHOU'} ${nome}${detalhe ? ` — ${detalhe}` : ''}`)
}

let enderecoFalso = 0
/** Cada conta do teste vem de um endereço, senão o limite de contas por hora barra o próprio teste. */
const novoEndereco = () => `203.0.113.${++enderecoFalso}`

async function api(metodo, caminho, { token, corpo, endereco, origem = ORIGEM } = {}) {
  const resposta = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {
      ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(origem ? { Origin: origem } : {}),
      ...(endereco ? { 'CF-Connecting-IP': endereco } : {}),
    },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  })
  const texto = await resposta.text()
  let json = null
  try {
    json = JSON.parse(texto)
  } catch {
    // resposta sem corpo
  }
  return { status: resposta.status, json, cors: resposta.headers.get('Access-Control-Allow-Origin') }
}

/** O que o site faz com a senha antes de enviar (src/conta/senha.ts). */
const derivar = (nome, senha) =>
  crypto.pbkdf2Sync(senha.normalize('NFC'), `xadrez-caotico:v1:${nome.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()}`, 1000, 32, 'sha256').toString('base64')

async function novaConta(nome, senha = 'senha-de-teste') {
  const r = await api('POST', '/contas', { corpo: { nome, chave: derivar(nome, senha) }, endereco: novoEndereco() })
  if (r.status !== 201) throw new Error(`não criou ${nome}: ${r.status} ${JSON.stringify(r.json)}`)
  return r.json
}

function conectar(codigo, token, origem = ORIGEM) {
  return new Promise((resolve) => {
    const ws = new WebSocket(`${WS}/salas/${codigo}/ws`, { protocols: ['xadrez', token], headers: { Origin: origem } })
    const mensagens = []
    const esperando = []
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data)
      mensagens.push(m)
      for (const item of [...esperando]) {
        if (item.teste(m)) {
          esperando.splice(esperando.indexOf(item), 1)
          item.resolver(m)
        }
      }
    }
    const conexao = {
      ws,
      mensagens,
      enviar: (m) => ws.send(JSON.stringify(m)),
      fechar: () => ws.close(),
      esperar(teste, prazo = 5000) {
        const ja = mensagens.find(teste)
        if (ja) {
          mensagens.splice(mensagens.indexOf(ja), 1)
          return Promise.resolve(ja)
        }
        return new Promise((ok, erro) => {
          const item = { teste, resolver: (m) => (clearTimeout(tempo), mensagens.splice(mensagens.indexOf(m), 1), ok(m)) }
          const tempo = setTimeout(() => {
            esperando.splice(esperando.indexOf(item), 1)
            erro(new Error('não chegou a mensagem esperada'))
          }, prazo)
          esperando.push(item)
        })
      },
    }
    ws.onopen = () => resolve({ aberto: true, ...conexao })
    ws.onerror = () => resolve({ aberto: false, ...conexao })
  })
}

const lance = (de, para, n, promocao) => ({ t: 'lance', n, de, para, promocao })

/** Liga "tudo liberado" na conta direto no banco do simulador, do mesmo jeito que se faz na conta do dono do jogo. */
function liberarTudo(nome) {
  const pastaDoServidor = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'worker')
  const comando = `UPDATE usuarios SET tudo_liberado = 1 WHERE nome = '${nome}'`
  execFileSync(process.execPath, [path.join(pastaDoServidor, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'd1', 'execute', 'xadrez-caotico', '--local', '--command', comando], { cwd: pastaDoServidor, stdio: 'pipe' })
}
const espera = (ms) => new Promise((r) => setTimeout(r, ms))
/** Uma consulta direto no banco do simulador (pra conferir o que a API não mostra, como as denúncias). */
function consultarBanco(sql) {
  const pastaDoServidor = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'worker')
  const saida = execFileSync(process.execPath, [path.join(pastaDoServidor, 'node_modules', 'wrangler', 'bin', 'wrangler.js'), 'd1', 'execute', 'xadrez-caotico', '--local', '--json', '--command', sql], {
    cwd: pastaDoServidor,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).toString()
  return JSON.parse(saida.slice(saida.indexOf('[')))[0].results
}
const meusAmigos = async (token) => (await api('GET', '/amigos', { token })).json
const convidar = (token, busca) => api('POST', '/amigos', { token, corpo: { busca } })

try {
  // =================== contas ===================
  conferir('o servidor responde', (await api('GET', '/saude')).status === 200)
  const sufixo = Date.now().toString(36).slice(-5)
  const ana = await novaConta(`Ana ${sufixo}`)
  const bia = await novaConta(`Bia ${sufixo}`)
  const caio = await novaConta(`Caio ${sufixo}`)
  conferir('conta nova recebe sessão e código de recuperação', !!ana.token && /^[A-Z0-9-]{19}$/.test(ana.codigoRecuperacao), ana.codigoRecuperacao)

  // os nomes valem exatos (1/12): o mesmo nome é recusado; com outra caixa, acento, espaço ou pontuação, é outro nome
  const repetido = await api('POST', '/contas', { corpo: { nome: `Ana ${sufixo}`, chave: derivar('x', 'y') }, endereco: novoEndereco() })
  conferir('o mesmo nome, exatamente igual, é recusado', repetido.status === 409 && repetido.json?.erro === 'nome-em-uso', String(repetido.status))
  const outraCaixa = await api('POST', '/contas', { corpo: { nome: `ANÁ ${sufixo}`, chave: derivar(`ANÁ ${sufixo}`, 'outra-senha') }, endereco: novoEndereco() })
  conferir('com outra caixa e acento, é outro nome', outraCaixa.status === 201, String(outraCaixa.status))
  const comPonto = await api('POST', '/contas', { corpo: { nome: `Ana.${sufixo}`, chave: derivar('x', 'y') }, endereco: novoEndereco() })
  conferir('com pontuação no lugar do espaço, também', comPonto.status === 201, String(comPonto.status))
  for (const nome of [`Аna ${sufixo}`, `Ἀνα ${sufixo}`, `アナ${sufixo}`]) {
    const r = await api('POST', '/contas', { corpo: { nome, chave: derivar('x', 'y') }, endereco: novoEndereco() })
    conferir(`nome com letras de outro alfabeto recusado: ${nome}`, r.status === 422 && r.json?.erro === 'nome-invalido', String(r.status))
  }
  for (const nome of ['a', '<script>', 'x'.repeat(25), '  ', 'ad\nmin', 'ad\u0000min']) {
    const r = await api('POST', '/contas', { corpo: { nome, chave: derivar('x', 'y') }, endereco: novoEndereco() })
    conferir(`nome inválido recusado: ${JSON.stringify(nome.slice(0, 12))}`, r.status === 422, String(r.status))
  }
  const semChave = await api('POST', '/contas', { corpo: { nome: `Dan ${sufixo}`, chave: 'minha-senha-em-texto' }, endereco: novoEndereco() })
  conferir('senha em texto puro é recusada: só a chave derivada entra', semChave.status === 422, String(semChave.status))

  const nomeAna = `Ana ${sufixo}`
  const certo = await api('POST', '/sessoes', { corpo: { nome: nomeAna, chave: derivar(nomeAna, 'senha-de-teste') }, endereco: novoEndereco() })
  conferir('entra com a senha certa', certo.status === 200 && !!certo.json?.token)
  const nomeDoCaioDiferente = `cAIO ${sufixo}`
  const caixaDiferente = await api('POST', '/sessoes', { corpo: { nome: nomeDoCaioDiferente, chave: derivar(nomeDoCaioDiferente, 'senha-de-teste') }, endereco: novoEndereco() })
  conferir('com uma conta só com aquele nome parecido, entra escrevendo com outra caixa', caixaDiferente.status === 200 && caixaDiferente.json?.usuario?.nome === `Caio ${sufixo}`, String(caixaDiferente.status))
  const nomeAmbiguo = `ana ${sufixo}`
  const ambiguo = await api('POST', '/sessoes', { corpo: { nome: nomeAmbiguo, chave: derivar(nomeAmbiguo, 'senha-de-teste') }, endereco: novoEndereco() })
  conferir('com duas contas parecidas (Ana e ANÁ), só o nome exato entra', ambiguo.status === 401, String(ambiguo.status))
  const errada = await api('POST', '/sessoes', { corpo: { nome: nomeAna, chave: derivar(nomeAna, 'outra') }, endereco: novoEndereco() })
  const ninguem = await api('POST', '/sessoes', { corpo: { nome: 'Ninguem Mesmo', chave: derivar('x', 'y') }, endereco: novoEndereco() })
  conferir('senha errada e conta inexistente dão a mesma resposta', errada.status === 401 && ninguem.status === 401 && errada.json.erro === ninguem.json.erro, errada.json?.erro)
  conferir('sem sessão não vê nada', (await api('GET', '/eu')).status === 401)
  conferir('token inventado não vale', (await api('GET', '/eu', { token: 'inventado' })).status === 401)
  conferir('a sessão diz quem é', (await api('GET', '/eu', { token: ana.token })).json?.usuario?.nome === nomeAna)

  let bloqueou = false
  const nomeBia = `Bia ${sufixo}`
  for (let i = 0; i < 12; i++) {
    const r = await api('POST', '/sessoes', { corpo: { nome: nomeBia, chave: derivar(nomeBia, `chute${i}`) }, endereco: novoEndereco() })
    if (r.status === 429) bloqueou = true
  }
  conferir('muitas senhas erradas na mesma conta bloqueiam, mesmo vindo de vários endereços', bloqueou)
  const naConta = await api('POST', '/sessoes', { corpo: { nome: nomeBia, chave: derivar(nomeBia, 'senha-de-teste') }, endereco: novoEndereco() })
  conferir('durante o bloqueio nem a senha certa entra', naConta.status === 429, String(naConta.status))

  const nomeCaio = `Caio ${sufixo}`
  const recuperado = await api('POST', '/contas/recuperar', { corpo: { nome: nomeCaio, codigo: caio.codigoRecuperacao.toLowerCase(), chaveNova: derivar(nomeCaio, 'nova-senha') }, endereco: novoEndereco() })
  conferir('o código de recuperação troca a senha', recuperado.status === 200 && !!recuperado.json?.token, String(recuperado.status))
  conferir('e derruba as sessões antigas', (await api('GET', '/eu', { token: caio.token })).status === 401)
  const reuso = await api('POST', '/contas/recuperar', { corpo: { nome: nomeCaio, codigo: caio.codigoRecuperacao, chaveNova: derivar(nomeCaio, 'de-novo') }, endereco: novoEndereco() })
  conferir('o código usado não vale de novo', reuso.status === 401, String(reuso.status))
  const tokenCaio = recuperado.json.token

  // =================== origem ===================
  const estranha = await api('GET', '/saude', { origem: 'https://site-malicioso.example' })
  conferir('site de fora não recebe liberação de CORS', estranha.cors === null, String(estranha.cors))
  conferir('o site do jogo recebe', (await api('GET', '/saude')).cors === ORIGEM)

  // =================== dados de cada pessoa ===================
  const partida = { id: 'p1', pgn: '1. e4', atualizadaEm: 1 }
  const gravou = await api('POST', '/registros', { token: ana.token, corpo: { registros: [{ store: 'xadrezPartidas', dados: partida }] } })
  conferir('grava a partida', gravou.status === 200 && gravou.json?.gravados === 1)
  conferir('sem sessão não grava', (await api('POST', '/registros', { corpo: { registros: [] } })).status === 401)
  const minha = await api('GET', '/registros', { token: ana.token })
  conferir('a dona lê a partida', minha.json?.registros?.[0]?.dados?.pgn === '1. e4')
  conferir('outra pessoa não vê', (await api('GET', '/registros', { token: bia.token })).json?.registros?.length === 0)
  await api('POST', '/registros', { token: bia.token, corpo: { registros: [{ store: 'xadrezPartidas', dados: { id: 'p1', pgn: 'da bia' } }] } })
  conferir('o mesmo id de outra pessoa não sobrescreve', (await api('GET', '/registros', { token: ana.token })).json?.registros?.[0]?.dados?.pgn === '1. e4')
  const posterior = await api('GET', `/registros?desde=${minha.json.registros[0].atualizadoEm}`, { token: ana.token })
  conferir('leitura incremental não repete o que já veio', posterior.json?.registros?.length === 0)
  conferir('store desconhecido recusado', (await api('POST', '/registros', { token: ana.token, corpo: { registros: [{ store: 'usuarios', dados: { id: 'x' } }] } })).status === 422)
  conferir('registro gigante recusado', (await api('POST', '/registros', { token: ana.token, corpo: { registros: [{ store: 'xadrezPartidas', dados: { id: 'x', pgn: 'a'.repeat(20000) } }] } })).status === 422)
  conferir('lote gigante recusado', (await api('POST', '/registros', { token: ana.token, corpo: { registros: Array.from({ length: 201 }, (_, i) => ({ store: 'xadrezPartidas', dados: { id: `x${i}` } })) } })).status === 422)

  // =================== amigos ===================
  conferir('sem sessão não vê amigos', (await api('GET', '/amigos')).status === 401)
  const dadosAna = await meusAmigos(ana.token)
  const dadosBia = await meusAmigos(bia.token)
  const dadosCaio = await meusAmigos(tokenCaio)
  const idAna = dadosAna.meuId
  const idBia = dadosBia.meuId
  const idCaio = dadosCaio.meuId
  conferir('cada jogador tem um ID próprio de 8 caracteres', [idAna, idBia, idCaio].every((id) => /^[A-Z2-9]{8}$/.test(id ?? '')) && new Set([idAna, idBia, idCaio]).size === 3, idAna)
  conferir('conta nova começa sem amigos', dadosAna.amigos.length === 0 && dadosAna.convitesRecebidos.length === 0)

  const naoTem = await convidar(ana.token, 'Ninguem Com Esse Nome')
  conferir('nome que não existe não é encontrado', naoTem.status === 404 && naoTem.json?.erro === 'jogador-nao-encontrado', String(naoTem.status))
  conferir('não dá pra convidar a si mesmo pelo ID', (await convidar(ana.token, idAna)).json?.erro === 'voce-mesmo')
  conferir('nem pelo nome', (await convidar(ana.token, nomeAna)).json?.erro === 'voce-mesmo')
  conferir('pedaço do nome não acha: a busca não lista jogadores', (await convidar(ana.token, nomeBia.slice(0, 5))).status === 404)
  conferir('busca gigante recusada', (await convidar(ana.token, 'x'.repeat(41))).status === 422)

  const porNome = await convidar(ana.token, nomeBia.toUpperCase())
  conferir('convida pelo nome, sem ligar pra maiúsculas', porNome.status === 201 && porNome.json?.status === 'pendente' && porNome.json?.nome === nomeBia, JSON.stringify(porNome.json))
  conferir('convidar de novo não duplica', (await convidar(ana.token, idBia)).json?.status === 'pendente' && (await meusAmigos(ana.token)).convitesEnviados.length === 1)
  const recebeu = await meusAmigos(bia.token)
  conferir('o convite aparece pra quem recebeu', recebeu.convitesRecebidos[0]?.idJogador === idAna && recebeu.convitesRecebidos[0]?.nome === nomeAna)
  conferir('e como enviado pra quem convidou', (await meusAmigos(ana.token)).convitesEnviados[0]?.idJogador === idBia)
  const prazoDoPedido = (await meusAmigos(ana.token)).convitesEnviados[0]?.expiraEm
  conferir('o pedido diz até quando vale (30 dias), pros dois lados', Math.abs(prazoDoPedido - (Date.now() + 30 * 86_400_000)) < 120_000 && recebeu.convitesRecebidos[0]?.expiraEm === prazoDoPedido, String(prazoDoPedido))
  conferir('convite pendente ainda não é amizade', (await meusAmigos(ana.token)).amigos.length === 0)
  conferir('sem aceitar não vê o perfil', (await api('GET', `/amigos/${idBia}`, { token: ana.token })).status === 403)
  conferir('sem aceitar não chama pra jogar', (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'w', amigo: idBia } })).json?.erro === 'nao-e-amigo')

  await api('POST', `/amigos/${idAna}/remover`, { token: bia.token })
  conferir('recusar apaga o convite dos dois lados', (await meusAmigos(bia.token)).convitesRecebidos.length === 0 && (await meusAmigos(ana.token)).convitesEnviados.length === 0)
  await convidar(ana.token, idBia)
  await api('POST', `/amigos/${idBia}/remover`, { token: ana.token })
  conferir('quem convidou pode cancelar', (await meusAmigos(bia.token)).convitesRecebidos.length === 0)

  conferir('convida pelo ID, em minúsculas e com espaço', (await convidar(ana.token, ` ${idBia.toLowerCase()} `)).json?.nome === nomeBia)
  const aceitou = await convidar(bia.token, idAna)
  conferir('aceitar é convidar de volta', aceitou.status === 200 && aceitou.json?.status === 'aceita', JSON.stringify(aceitou.json))
  const listaAna = await meusAmigos(ana.token)
  const listaBia = await meusAmigos(bia.token)
  conferir('virou amizade dos dois lados', listaAna.amigos[0]?.nome === nomeBia && listaBia.amigos[0]?.nome === nomeAna && listaAna.convitesEnviados.length === 0 && listaBia.convitesRecebidos.length === 0)
  conferir('quem convidou fica sabendo do aceite, e quem aceitou não', listaAna.amigos[0]?.aceitouEm > Date.now() - 120_000 && !('aceitouEm' in (listaBia.amigos[0] ?? {})), JSON.stringify(listaAna.amigos[0]))
  conferir('convidar quem já é amigo avisa', (await convidar(ana.token, idBia)).json?.erro === 'ja-amigos')
  conferir('nenhum identificador interno sai na lista de amigos', !JSON.stringify(listaAna).includes(bia.usuario.id) && !JSON.stringify(listaBia).includes(ana.usuario.id))
  conferir('quem não é amigo não vê o perfil', (await api('GET', `/amigos/${idBia}`, { token: tokenCaio })).status === 403)

  // nome igual ao ID de outra pessoa não rouba o convite
  const impostor = await novaConta(idBia)
  conferir('um nome igual ao ID de alguém perde pro ID', (await convidar(tokenCaio, idBia)).json?.nome === nomeBia)
  await api('POST', `/amigos/${idBia}/remover`, { token: tokenCaio })

  // =================== convite por link e QR Code ===================
  const conviteAna = dadosAna.meuConvite
  const convites = [conviteAna, dadosBia.meuConvite, dadosCaio.meuConvite]
  conferir('cada jogador tem um código de convite de 12 caracteres', convites.every((c) => /^[A-Z2-9]{12}$/.test(c ?? '')) && new Set(convites).size === 3, conviteAna)
  conferir('o código do convite é fixo', (await meusAmigos(ana.token)).meuConvite === conviteAna)
  conferir('o código não sai na lista de amigos dos outros', !JSON.stringify(listaBia).includes(conviteAna))
  const doLink = await api('GET', `/convites/${conviteAna}`)
  conferir('sem conta, o link mostra quem convidou', doLink.status === 200 && doLink.json?.nome === nomeAna && doLink.json?.idJogador === idAna && !('id' in (doLink.json ?? {})), JSON.stringify(doLink.json))
  conferir('código de convite que não existe', (await api('GET', '/convites/AAAAAAAAAAAA')).status === 404)
  conferir('o ID público não serve de convite', (await api('GET', `/convites/${idAna}`)).status === 404)
  const abrirConvite = (token, codigo) => api('POST', '/amigos/convite', { token, corpo: { codigo } })
  conferir('sem sessão o pedido do link não sai', (await abrirConvite(undefined, conviteAna)).status === 401)
  for (const [nome, codigo] of [['curto', 'ABC'], ['o ID público', idAna], ['número', 123], ['minúsculas', conviteAna.toLowerCase()]]) {
    conferir(`convite recusado: ${nome}`, (await abrirConvite(tokenCaio, codigo)).status === 422)
  }
  conferir('o próprio convite não vale', (await abrirConvite(ana.token, conviteAna)).json?.erro === 'voce-mesmo')
  conferir('convite que não existe não vale', (await abrirConvite(tokenCaio, 'AAAAAAAAAAAA')).status === 404)
  const peloLink = await abrirConvite(tokenCaio, conviteAna)
  conferir('abrir o link faz o pedido do dono chegar pra quem abriu', peloLink.status === 201 && peloLink.json?.status === 'pendente' && peloLink.json?.nome === nomeAna, JSON.stringify(peloLink.json))
  conferir(
    'o pedido aparece pra confirmar ou recusar, e como enviado pro dono',
    (await meusAmigos(tokenCaio)).convitesRecebidos.some((j) => j.idJogador === idAna) && (await meusAmigos(ana.token)).convitesEnviados.some((j) => j.idJogador === idCaio),
  )
  conferir('abrir de novo não duplica', (await abrirConvite(tokenCaio, conviteAna)).json?.status === 'pendente' && (await meusAmigos(tokenCaio)).convitesRecebidos.filter((j) => j.idJogador === idAna).length === 1)
  conferir('confirmar o pedido do link vira amizade', (await convidar(tokenCaio, idAna)).json?.status === 'aceita')
  conferir('o link de quem já é amigo avisa', (await abrirConvite(tokenCaio, conviteAna)).json?.erro === 'ja-amigos')
  await api('POST', `/amigos/${idAna}/remover`, { token: tokenCaio })
  await convidar(tokenCaio, idAna)
  const jaQueria = await abrirConvite(tokenCaio, conviteAna)
  conferir('quem já tinha convidado o dono do link vira amigo na hora', jaQueria.json?.status === 'aceita' && (await meusAmigos(ana.token)).amigos.some((a) => a.idJogador === idCaio), JSON.stringify(jaQueria.json))
  conferir('e o dono do link fica sabendo', (await meusAmigos(ana.token)).amigos.find((a) => a.idJogador === idCaio)?.aceitouEm > 0 && !('aceitouEm' in ((await meusAmigos(tokenCaio)).amigos.find((a) => a.idJogador === idAna) ?? {})))
  await api('POST', `/amigos/${idCaio}/remover`, { token: ana.token })
  conferir('recusar o pedido do link apaga ele', (await abrirConvite(tokenCaio, conviteAna)).status === 201 && (await api('POST', `/amigos/${idAna}/remover`, { token: tokenCaio })).status === 200 && (await meusAmigos(ana.token)).convitesEnviados.every((j) => j.idJogador !== idCaio))

  // o link novo (5/12): o antigo deixa de valer na hora, e os pedidos que ele já fez continuam
  conferir('sem sessão não troca o link', (await api('POST', '/amigos/convite/novo')).status === 401)
  await abrirConvite(tokenCaio, conviteAna)
  const linkNovo = (await api('POST', '/amigos/convite/novo', { token: ana.token })).json?.meuConvite
  conferir('gera um link novo', /^[A-Z2-9]{12}$/.test(linkNovo ?? '') && linkNovo !== conviteAna && (await meusAmigos(ana.token)).meuConvite === linkNovo, linkNovo)
  conferir('o link antigo deixa de valer', (await api('GET', `/convites/${conviteAna}`)).status === 404 && (await abrirConvite(tokenCaio, conviteAna)).status === 404)
  conferir('os pedidos que ele já fez continuam', (await meusAmigos(tokenCaio)).convitesRecebidos.some((j) => j.idJogador === idAna))
  conferir('o novo funciona', (await api('GET', `/convites/${linkNovo}`)).json?.nome === nomeAna)
  await api('POST', `/amigos/${idAna}/remover`, { token: tokenCaio })

  // o prazo (5/12): o pedido sem resposta vence em 30 dias e sai das listas; pedir de novo faz um novo
  await convidar(tokenCaio, idAna)
  const contaPeloId = (idJogador) => `(SELECT id FROM usuarios WHERE id_jogador = '${idJogador}')`
  noBanco(`UPDATE amizades SET criada_em = ${Date.now() - 31 * 86_400_000} WHERE status = 'pendente' AND solicitante_id = ${contaPeloId(idCaio)} AND destinatario_id = ${contaPeloId(idAna)}`)
  conferir(
    'o pedido vencido some da lista dos dois',
    (await meusAmigos(ana.token)).convitesRecebidos.every((j) => j.idJogador !== idCaio) && (await meusAmigos(tokenCaio)).convitesEnviados.every((j) => j.idJogador !== idAna),
  )
  const pedidoDeNovo = await convidar(tokenCaio, idAna)
  conferir(
    'pedir de novo faz um pedido novo, de 30 dias',
    pedidoDeNovo.status === 201 && (await meusAmigos(ana.token)).convitesRecebidos.find((j) => j.idJogador === idCaio)?.expiraEm > Date.now() + 29 * 86_400_000,
    String(pedidoDeNovo.status),
  )
  await api('POST', `/amigos/${idCaio}/remover`, { token: ana.token })

  // =================== bolinha verde e progresso das conquistas ===================
  const presenca = (token) => api('POST', '/presenca', { token })
  const sairDaPresenca = (token) => api('POST', '/presenca/sair', { corpo: { token } })
  const anaNaListaDaBia = async () => (await meusAmigos(bia.token)).amigos.find((a) => a.idJogador === idAna)
  conferir('sem sessão não marca presença', (await api('POST', '/presenca')).status === 401)
  conferir('quem não abriu o jogo aparece fora', (await anaNaListaDaBia())?.online === false)
  conferir('com o jogo aberto, a amiga aparece online', (await presenca(ana.token)).status === 200 && (await anaNaListaDaBia())?.online === true)
  conferir('no perfil também', (await api('GET', `/amigos/${idAna}`, { token: bia.token })).json?.online === true)
  conferir('token errado não tira ninguém do jogo', (await sairDaPresenca('token-falso')).status === 401 && (await anaNaListaDaBia())?.online === true)
  conferir('ao sair do jogo, apaga na hora', (await sairDaPresenca(ana.token)).status === 200 && (await anaNaListaDaBia())?.online === false)
  await presenca(ana.token)
  conferir('voltar ao jogo acende de novo', (await anaNaListaDaBia())?.online === true)
  const pedidoDoCaio = await convidar(tokenCaio, idAna)
  conferir('quem ainda não é amigo não vê se a pessoa está online', !('online' in (pedidoDoCaio.json ?? {})) && (await meusAmigos(ana.token)).convitesRecebidos.every((j) => !('online' in j)))
  await api('POST', `/amigos/${idAna}/remover`, { token: tokenCaio })

  const progresso = (token, contagem) => api('POST', '/conquistas/progresso', { token, corpo: { contagem } })
  const contada = { peoes: 37, torres: 12, cavalos: 3, bispos: 0, rainhas: 1, roques: 2, xeques: 9, ascensoes: 4, vitorias: 1, vitoriasDificil: 1, vitoriasMestre: 0, vitoriasSemAjuda: 1, enPassant: 1, mateRelampago: 1, mateComCavalo: 0, mateComPeao: 0, ascensaoACavalo: 0, mateComAscensao: 0, mateComRoque: 0, capturasComHabilidade: 2, habilidadesDiferentes: 1 }
  const antesDoProgresso = (await api('GET', `/amigos/${idAna}`, { token: bia.token })).json?.conquistas
  conferir('o perfil da amiga traz as conquistas, mesmo antes de o aparelho mandar o progresso', Array.isArray(antesDoProgresso?.recebidas) && antesDoProgresso?.contagem?.peoes === 0, JSON.stringify(antesDoProgresso))
  conferir('guarda o progresso contado no aparelho', (await progresso(ana.token, contada)).status === 200)
  const comProgresso = (await api('GET', `/amigos/${idAna}`, { token: bia.token })).json?.conquistas
  conferir('a amiga vê o progresso no perfil', comProgresso?.contagem?.peoes === 37 && comProgresso?.contagem?.xeques === 9 && comProgresso?.contagem?.ascensoes === 4 && Number.isInteger(comProgresso?.contagem?.convites), JSON.stringify(comProgresso))
  const menor = (await progresso(ana.token, { ...contada, peoes: 5, torres: 20 })).json?.contagem
  conferir('um aparelho com menos partidas não apaga o que já foi contado', menor?.peoes === 37 && menor?.torres === 20, JSON.stringify(menor))
  for (const [nome, contagem] of [
    ['medida inventada', { ...contada, dragoes: 1 }],
    ['faltando medida', { peoes: 1 }],
    ['negativo', { ...contada, peoes: -1 }],
    ['quebrado', { ...contada, peoes: 1.5 }],
    ['gigante', { ...contada, peoes: 1e9 }],
    ['convites, que o servidor conta', { ...contada, convites: 3 }],
    ['texto', 'muito'],
    ['lista', [1, 2]],
  ]) {
    conferir(`progresso recusado: ${nome}`, (await progresso(ana.token, contagem)).status === 422)
  }
  conferir('sem sessão não guarda progresso', (await progresso(undefined, contada)).status === 401)
  conferir('quem não é amigo não vê as conquistas', (await api('GET', `/amigos/${idAna}`, { token: tokenCaio })).status === 403)

  // =================== salas ===================
  conferir('sem sessão não cria sala', (await api('POST', '/salas', { corpo: { cor: 'w', amigo: idBia } })).status === 401)
  conferir('cor inválida recusada', (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'x', amigo: idBia } })).status === 422)
  conferir('sala sem amigo escolhido recusada', (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'w' } })).json?.erro === 'nao-e-amigo')
  conferir('não chama quem não é amigo', (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'w', amigo: idCaio } })).json?.erro === 'nao-e-amigo')
  const sala = await api('POST', '/salas', { token: ana.token, corpo: { cor: 'w', amigo: idBia } })
  const codigo = sala.json?.codigo
  conferir('cria a sala', sala.status === 201 && /^[A-Z2-9]{8}$/.test(codigo ?? ''), codigo)
  conferir('sala que não existe', (await api('POST', '/salas/AAAAAAAA/entrar', { token: bia.token })).status === 404)
  conferir('chamar de novo volta pra mesma partida', (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'b', amigo: idBia } })).json?.codigo === codigo)
  const chamada = (await meusAmigos(bia.token)).partidasRecebidas
  conferir('o amigo recebe a partida amistosa', chamada.length === 1 && chamada[0].codigo === codigo && chamada[0].nome === nomeAna && chamada[0].minhaCor === 'b', JSON.stringify(chamada))
  conferir('quem chamou não recebe a própria partida', (await meusAmigos(ana.token)).partidasRecebidas.length === 0)
  conferir('antes de aceitar, a partida não entra em Minhas partidas do amigo', !(await api('GET', '/salas', { token: bia.token })).json?.salas?.some((s) => s.codigo === codigo))
  conferir('na lista de quem chamou ela aparece', (await api('GET', '/salas', { token: ana.token })).json?.salas?.some((s) => s.codigo === codigo && s.status === 'aguardando'))

  const wsSemSessao = await conectar(codigo, 'inventado')
  conferir('sem sessão válida não abre a conexão ao vivo', !wsSemSessao.aberto)
  const wsDeFora = await conectar(codigo, ana.token, 'https://site-malicioso.example')
  conferir('site de fora não abre a conexão, mesmo com sessão', !wsDeFora.aberto)
  const wsSemLugar = await conectar(codigo, tokenCaio)
  conferir('quem não está na sala não conecta', !wsSemLugar.aberto)

  const brancas = await conectar(codigo, ana.token)
  conferir('a criadora conecta', brancas.aberto)
  const inicio = await brancas.esperar((m) => m.t === 'estado')
  conferir('recebe a sala aguardando, jogando de brancas, já com o nome do amigo', inicio.status === 'aguardando' && inicio.minhaCor === 'w' && inicio.pretas === nomeBia)
  brancas.enviar(lance('e2', 'e4', 0))
  await brancas.esperar((m) => m.t === 'estado' && m.lances.length === 0)
  conferir('sem adversário o lance não entra', true)

  conferir('entrar sem ter sido chamado é recusado', (await api('POST', `/salas/${codigo}/entrar`, { token: tokenCaio })).json?.erro === 'sala-cheia')
  const entrou = await api('POST', `/salas/${codigo}/entrar`, { token: bia.token })
  conferir('o amigo aceita e senta com a outra cor', entrou.status === 200 && entrou.json?.cor === 'b', JSON.stringify(entrou.json))
  conferir('terceira pessoa não entra', (await api('POST', `/salas/${codigo}/entrar`, { token: tokenCaio })).json?.erro === 'sala-cheia')
  conferir('entrar de novo mantém o lugar', (await api('POST', `/salas/${codigo}/entrar`, { token: bia.token })).json?.cor === 'b')
  conferir('depois de aceitar, a partida sai das recebidas', (await meusAmigos(bia.token)).partidasRecebidas.length === 0)
  const andamento = await brancas.esperar((m) => m.t === 'estado' && m.status === 'andamento')
  conferir('a criadora vê a partida começar, com o nome do outro', andamento.pretas === nomeBia, andamento.pretas)

  const pretas = await conectar(codigo, bia.token)
  conferir('o convidado conecta', pretas.aberto)
  await pretas.esperar((m) => m.t === 'estado' && m.minhaCor === 'b')
  await brancas.esperar((m) => m.t === 'presenca' && m.adversarioConectado)
  conferir('um vê o outro conectado', true)

  pretas.enviar(lance('e7', 'e5', 0))
  await pretas.esperar((m) => m.t === 'estado' && m.lances.length === 0)
  conferir('fora da vez o lance é recusado', true)
  pretas.enviar(lance('e2', 'e4', 0))
  await pretas.esperar((m) => m.t === 'estado' && m.lances.length === 0)
  conferir('mexer a peça do outro é recusado', true)
  brancas.enviar(lance('e2', 'e5', 0))
  await brancas.esperar((m) => m.t === 'estado' && m.lances.length === 0)
  conferir('lance ilegal é recusado', true)
  brancas.enviar(lance('zz', 'e5', 0))
  await brancas.esperar((m) => m.t === 'estado' && m.lances.length === 0)
  conferir('casa inexistente é recusada', true)

  brancas.enviar(lance('f2', 'f3', 0))
  const viu = await pretas.esperar((m) => m.t === 'lance')
  conferir('o lance chega ao adversário', viu.san === 'f3' && viu.de === 'f2' && viu.para === 'f3', viu.san)
  await brancas.esperar((m) => m.t === 'lance')
  brancas.enviar(lance('g2', 'g4', 1))
  await brancas.esperar((m) => m.t === 'estado' && m.lances.length === 1)
  conferir('dois lances seguidos da mesma pessoa: o segundo é recusado', true)

  pretas.enviar(lance('e7', 'e5', 1))
  await brancas.esperar((m) => m.t === 'lance' && m.n === 1)
  await pretas.esperar((m) => m.t === 'lance' && m.n === 1)

  pretas.fechar()
  await brancas.esperar((m) => m.t === 'presenca' && !m.adversarioConectado)
  conferir('quando um cai, o outro é avisado', true)
  const voltou = await conectar(codigo, bia.token)
  const retomada = await voltou.esperar((m) => m.t === 'estado')
  conferir('quem volta recebe a partida inteira', retomada.lances.join(' ') === 'f3 e5', retomada.lances.join(' '))

  brancas.enviar(lance('g2', 'g4', 2))
  await voltou.esperar((m) => m.t === 'lance' && m.n === 2)
  voltou.enviar(lance('d8', 'h4', 3))
  const fim = await brancas.esperar((m) => m.t === 'fim')
  conferir('xeque-mate encerra a partida', fim.resultado === 'pretas' && fim.motivo === 'xeque-mate', JSON.stringify(fim))
  await voltou.esperar((m) => m.t === 'fim')
  brancas.enviar(lance('a2', 'a3', 4))
  await brancas.esperar((m) => m.t === 'estado')
  conferir('depois do fim não entra mais lance', true)
  const lista = await api('GET', '/salas', { token: bia.token })
  const naLista = lista.json?.salas?.find((s) => s.codigo === codigo)
  conferir('a partida aparece na lista de quem jogou, com o resultado', naLista?.status === 'fim' && naLista.resultado === 'pretas' && naLista.minhaCor === 'b', JSON.stringify(naLista))
  conferir('e não aparece pra quem não jogou', !(await api('GET', '/salas', { token: tokenCaio })).json?.salas?.some((s) => s.codigo === codigo))
  conferir('nenhum identificador interno sai pro cliente', !JSON.stringify(retomada).includes(ana.usuario.id) && !JSON.stringify(retomada).includes(bia.usuario.id))
  // o replay (12/12): os lances da partida terminada, só pra quem jogou
  const replay = await api('GET', `/salas/${codigo}/replay`, { token: bia.token })
  conferir('o replay traz os lances, a cor de quem pede e o resultado', replay.status === 200 && replay.json?.lances?.join(' ') === 'f3 e5 g4 Qh4#' && replay.json.minhaCor === 'b' && replay.json.resultado === 'pretas' && replay.json.brancas === ana.usuario.nome, JSON.stringify(replay.json))
  conferir('o replay não tem identificador interno', !JSON.stringify(replay.json).includes(ana.usuario.id) && !JSON.stringify(replay.json).includes(bia.usuario.id))
  conferir('o replay não sai pra quem não jogou', (await api('GET', `/salas/${codigo}/replay`, { token: tokenCaio })).status === 404)
  conferir('nem sem sessão', (await api('GET', `/salas/${codigo}/replay`)).status === 401)
  brancas.fechar()
  voltou.fechar()
  conferir('sala encerrada não aceita gente nova', (await api('POST', `/salas/${codigo}/entrar`, { token: tokenCaio })).status === 409)

  // recusar e cancelar a partida amistosa
  const chamadaRecusada = (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'w', amigo: idBia } })).json
  const esperando = await conectar(chamadaRecusada.codigo, ana.token)
  await esperando.esperar((m) => m.t === 'estado')
  await api('POST', `/salas/${chamadaRecusada.codigo}/recusar`, { token: tokenCaio })
  conferir('quem não foi chamado não recusa pelos outros', (await meusAmigos(bia.token)).partidasRecebidas.length === 1)
  await api('POST', `/salas/${chamadaRecusada.codigo}/recusar`, { token: bia.token })
  const avisada = await esperando.esperar((m) => m.t === 'estado' && m.status === 'recusada')
  conferir('recusar avisa na hora quem chamou', !!avisada)
  conferir('e a partida some das recebidas', (await meusAmigos(bia.token)).partidasRecebidas.length === 0)
  conferir('partida recusada não pode ser aceita depois', (await api('POST', `/salas/${chamadaRecusada.codigo}/entrar`, { token: bia.token })).json?.erro === 'sala-encerrada')
  esperando.fechar()
  const chamadaCancelada = (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'b', amigo: idBia } })).json
  conferir('depois de recusada, dá pra chamar de novo', chamadaCancelada.codigo !== chamadaRecusada.codigo && chamadaCancelada.cor === 'b')
  await api('POST', `/salas/${chamadaCancelada.codigo}/recusar`, { token: ana.token })
  conferir('quem chamou pode cancelar', (await meusAmigos(bia.token)).partidasRecebidas.length === 0)

  // partida aberta de quem deixou de ser amigo
  await convidar(tokenCaio, idAna)
  await convidar(ana.token, idCaio)
  const deExAmigo = (await api('POST', '/salas', { token: tokenCaio, corpo: { cor: 'w', amigo: idAna } })).json
  conferir('a nova amiga recebe a chamada', (await meusAmigos(ana.token)).partidasRecebidas.some((p) => p.codigo === deExAmigo.codigo))
  await api('POST', `/amigos/${idCaio}/remover`, { token: ana.token })
  const semLigacao = await meusAmigos(ana.token)
  conferir('remover um amigo tira a amizade e as chamadas dele', semLigacao.amigos.every((a) => a.idJogador !== idCaio) && !semLigacao.partidasRecebidas.some((p) => p.codigo === deExAmigo.codigo))
  await api('POST', `/salas/${deExAmigo.codigo}/recusar`, { token: tokenCaio })

  // desistência e sorteio de cor
  const sala2 = (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'sorteio', amigo: idBia } })).json
  conferir('sorteio dá uma cor', sala2.cor === 'w' || sala2.cor === 'b', sala2.cor)
  await api('POST', `/salas/${sala2.codigo}/entrar`, { token: bia.token })
  const a = await conectar(sala2.codigo, ana.token)
  const b = await conectar(sala2.codigo, bia.token)
  await a.esperar((m) => m.t === 'estado')
  await b.esperar((m) => m.t === 'estado')
  a.enviar({ t: 'desistir' })
  const fimDesistencia = await b.esperar((m) => m.t === 'fim')
  conferir('desistir dá a vitória ao outro', fimDesistencia.motivo === 'desistencia' && fimDesistencia.resultado === (sala2.cor === 'w' ? 'pretas' : 'brancas'), JSON.stringify(fimDesistencia))
  a.fechar()
  b.fechar()

  // pedido de empate
  const salaEmpate = (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'w', amigo: idBia } })).json
  await api('POST', `/salas/${salaEmpate.codigo}/entrar`, { token: bia.token })
  const deBrancas = await conectar(salaEmpate.codigo, ana.token)
  const dePretas = await conectar(salaEmpate.codigo, bia.token)
  await deBrancas.esperar((m) => m.t === 'estado')
  await dePretas.esperar((m) => m.t === 'estado')
  const nada = (conexao, tipo) => new Promise((ok) => setTimeout(() => ok(!conexao.mensagens.some((m) => m.t === tipo)), 800))
  deBrancas.enviar({ t: 'empate' })
  conferir('o pedido de empate chega ao outro', (await dePretas.esperar((m) => m.t === 'empate')).de === 'w')
  await deBrancas.esperar((m) => m.t === 'empate')
  deBrancas.enviar({ t: 'responderEmpate', aceito: true })
  conferir('quem pediu não aceita o próprio pedido', await nada(deBrancas, 'fim'))
  dePretas.enviar({ t: 'responderEmpate', aceito: false })
  conferir('o outro pode recusar', (await deBrancas.esperar((m) => m.t === 'empateRecusado')).de === 'w')
  await dePretas.esperar((m) => m.t === 'empateRecusado')
  deBrancas.enviar({ t: 'empate' })
  conferir('no mesmo lance, não dá pra pedir de novo', await nada(dePretas, 'empate'))
  deBrancas.enviar(lance('e2', 'e4', 0))
  await dePretas.esperar((m) => m.t === 'lance')
  dePretas.enviar({ t: 'empate' })
  await deBrancas.esperar((m) => m.t === 'empate' && m.de === 'b')
  dePretas.enviar(lance('e7', 'e5', 1))
  await deBrancas.esperar((m) => m.t === 'lance' && m.n === 1)
  deBrancas.enviar({ t: 'responderEmpate', aceito: true })
  conferir('jogar em vez de responder recusa o pedido', await nada(deBrancas, 'fim'))
  deBrancas.enviar({ t: 'empate' })
  await dePretas.esperar((m) => m.t === 'empate' && m.de === 'w')
  const dePretasDeNovo = await conectar(salaEmpate.codigo, bia.token)
  conferir('quem volta à partida vê o pedido esperando', (await dePretasDeNovo.esperar((m) => m.t === 'estado')).empate === 'w')
  dePretasDeNovo.fechar()
  dePretas.enviar({ t: 'responderEmpate', aceito: true })
  const fimPorAcordo = await deBrancas.esperar((m) => m.t === 'fim')
  conferir('aceito, a partida acaba empatada por acordo', fimPorAcordo.resultado === 'empate' && fimPorAcordo.motivo === 'acordo', JSON.stringify(fimPorAcordo))
  const empateNaLista = (await api('GET', '/salas', { token: ana.token })).json.salas.find((s) => s.codigo === salaEmpate.codigo)
  conferir('e fica gravada assim', empateNaLista?.status === 'fim' && empateNaLista?.resultado === 'empate' && empateNaLista?.motivo === 'acordo', JSON.stringify(empateNaLista))
  deBrancas.fechar()
  dePretas.fechar()

  // repetição: cavalos indo e voltando empatam na terceira vez
  const sala3 = (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'w', amigo: idBia } })).json
  await api('POST', `/salas/${sala3.codigo}/entrar`, { token: bia.token })
  const c = await conectar(sala3.codigo, ana.token)
  const d = await conectar(sala3.codigo, bia.token)
  await c.esperar((m) => m.t === 'estado')
  await d.esperar((m) => m.t === 'estado')
  const giro = [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8'], ['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']]
  for (const [n, [de, para]] of giro.entries()) {
    ;(n % 2 === 0 ? c : d).enviar(lance(de, para, n))
    await c.esperar((m) => m.t === 'lance' && m.n === n)
    await d.esperar((m) => m.t === 'lance' && m.n === n)
  }
  const empate = await c.esperar((m) => m.t === 'fim')
  conferir('repetição de posição empata', empate.resultado === 'empate' && empate.motivo === 'repeticao', JSON.stringify(empate))
  c.fechar()
  d.fechar()

  // promoção: o peão escolhe a peça e o servidor confere
  const sala4 = (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'w', amigo: idBia } })).json
  await api('POST', `/salas/${sala4.codigo}/entrar`, { token: bia.token })
  const e = await conectar(sala4.codigo, ana.token)
  const f = await conectar(sala4.codigo, bia.token)
  await e.esperar((m) => m.t === 'estado')
  await f.esperar((m) => m.t === 'estado')
  const caminho = [['h2', 'h4'], ['g7', 'g5'], ['h4', 'g5'], ['h7', 'h6'], ['g5', 'h6'], ['g8', 'f6'], ['h6', 'h7'], ['f6', 'g8']]
  for (const [n, [de, para]] of caminho.entries()) {
    ;(n % 2 === 0 ? e : f).enviar(lance(de, para, n))
    await e.esperar((m) => m.t === 'lance' && m.n === n)
    await f.esperar((m) => m.t === 'lance' && m.n === n)
  }
  e.enviar(lance('h7', 'g8', 8))
  await e.esperar((m) => m.t === 'estado' && m.lances.length === 8)
  conferir('promoção sem dizer a peça é recusada', true)
  e.enviar(lance('h7', 'g8', 8, 'k'))
  await e.esperar((m) => m.t === 'estado' && m.lances.length === 8)
  conferir('promoção pra rei é recusada', true)
  e.enviar(lance('h7', 'g8', 8, 'n'))
  const promovido = await f.esperar((m) => m.t === 'lance' && m.n === 8)
  conferir('promoção à escolha chega ao adversário', promovido.promocao === 'n' && promovido.san.includes('=N'), promovido.san)
  e.enviar({ t: 'desistir' })
  await f.esperar((m) => m.t === 'fim')

  // "Novo jogo" numa partida amistosa chama o mesmo amigo
  conferir('quem não jogou a partida não pede outra', (await api('POST', `/salas/${sala4.codigo}/revanche`, { token: tokenCaio, corpo: { cor: 'w' } })).status === 403)
  conferir('cor inválida na revanche recusada', (await api('POST', `/salas/${sala4.codigo}/revanche`, { token: ana.token, corpo: { cor: 'x' } })).status === 422)
  const revanche = await api('POST', `/salas/${sala4.codigo}/revanche`, { token: ana.token, corpo: { cor: 'b' } })
  conferir('pede outra partida com o mesmo amigo', revanche.status === 201 && revanche.json?.cor === 'b' && revanche.json.codigo !== sala4.codigo, JSON.stringify(revanche.json))
  const avisoDaRevanche = await f.esperar((m) => m.t === 'revanche')
  conferir('o amigo fica sabendo na hora, pela partida aberta', avisoDaRevanche.codigo === revanche.json.codigo)
  await espera(300)
  conferir('quem pediu não recebe o próprio aviso', !e.mensagens.some((m) => m.t === 'revanche'))
  const aoMesmoTempo = await api('POST', `/salas/${sala4.codigo}/revanche`, { token: bia.token, corpo: { cor: 'b' } })
  conferir('se o outro pede também, entra na partida já aberta', aoMesmoTempo.json?.codigo === revanche.json.codigo && aoMesmoTempo.json?.cor === 'w', JSON.stringify(aoMesmoTempo.json))
  const g = await conectar(revanche.json.codigo, ana.token)
  conferir('a nova partida já começou', (await g.esperar((m) => m.t === 'estado')).status === 'andamento')
  g.enviar({ t: 'desistir' })
  await g.esperar((m) => m.t === 'fim')
  g.fechar()
  e.fechar()
  f.fechar()

  // a Ana levou mate, desistiu três vezes e empatou duas (uma por repetição, outra por acordo)
  const perfilAna = (await api('GET', `/amigos/${idAna}`, { token: bia.token })).json
  const esperadoAna = { partidas: 6, vitorias: 0, derrotas: 4, empates: 2 }
  conferir('o perfil mostra o retrospecto do amigo', JSON.stringify(perfilAna.geral) === JSON.stringify(esperadoAna), JSON.stringify(perfilAna.geral))
  conferir('e o placar entre vocês', JSON.stringify(perfilAna.entreVoces) === JSON.stringify(esperadoAna), JSON.stringify(perfilAna.entreVoces))
  conferir('o perfil mostra nome, ID e data da conta', perfilAna.nome === nomeAna && perfilAna.idJogador === idAna && perfilAna.desde > 0)
  conferir('e o rating (as amistosas não contam)', JSON.stringify(perfilAna.rating) === '{"valor":1200,"partidas":0}', JSON.stringify(perfilAna.rating))
  const perfilBia = (await api('GET', `/amigos/${idBia}`, { token: ana.token })).json
  conferir('o outro lado vê o placar invertido', perfilBia.entreVoces.vitorias === 4 && perfilBia.entreVoces.derrotas === 0, JSON.stringify(perfilBia.entreVoces))
  conferir('o perfil não entrega dados internos', !JSON.stringify(perfilAna).includes(ana.usuario.id) && !JSON.stringify(perfilAna).includes('hash'))

  // =================== perfil próprio ===================
  conferir('sem sessão não vê o perfil', (await api('GET', '/perfil')).status === 401)
  const meuPerfil = (await api('GET', '/perfil', { token: ana.token })).json
  conferir('o perfil traz nome, ID, data e o retrospecto', meuPerfil.nome === nomeAna && meuPerfil.idJogador === idAna && meuPerfil.desde > 0 && meuPerfil.geral.partidas === 6, JSON.stringify(meuPerfil.geral))
  conferir('conta nova não tem foto nem moldura', meuPerfil.avatar === null && meuPerfil.moldura === null)
  conferir('o perfil não entrega dados internos', !JSON.stringify(meuPerfil).includes(ana.usuario.id) && !JSON.stringify(meuPerfil).includes('hash'))

  const aparencia = (corpo, token = ana.token) => api('POST', '/perfil/aparencia', { token, corpo })
  conferir('sem sessão não muda a aparência', (await api('POST', '/perfil/aparencia', { corpo: { moldura: 'ouro' } })).status === 401)
  for (const avatar of ['inventado', '../../segredo', 'foto:123', '', 7]) conferir(`avatar fora da lista recusado: ${avatar}`, (await aparencia({ avatar })).status === 422)
  conferir('moldura fora da lista recusada', (await aparencia({ moldura: 'diamante-pago' })).status === 422)
  conferir('conta comum não tem tudo liberado', meuPerfil.tudoLiberado === false)
  const trancada = await aparencia({ avatar: 'rei-pretas', moldura: 'ouro' })
  conferir('molduras estão trancadas pra conta comum, mesmo chamando o servidor direto', trancada.status === 403 && trancada.json?.erro === 'moldura-bloqueada', String(trancada.status))
  conferir('e nada da mudança entra', (await api('GET', '/perfil', { token: ana.token })).json?.avatar === null)
  conferir('tirar a moldura qualquer um pode', (await aparencia({ moldura: 'nenhuma' })).status === 200)
  liberarTudo(nomeAna)
  conferir('ligada no banco, a conta passa a ter tudo liberado', (await api('GET', '/perfil', { token: ana.token })).json?.tudoLiberado === true)
  conferir('e aí escolhe avatar do jogo e moldura', (await aparencia({ avatar: 'rei-pretas', moldura: 'ouro' })).status === 200)
  conferir('a liberação é só dela', (await aparencia({ moldura: 'ouro' }, bia.token)).status === 403)
  const comAparencia = (await api('GET', '/perfil', { token: ana.token })).json
  conferir('fica salvo', comAparencia.avatar === 'rei-pretas' && comAparencia.moldura === 'ouro')
  conferir('o amigo vê na lista', (await meusAmigos(bia.token)).amigos.some((a) => a.idJogador === idAna && a.avatar === 'rei-pretas' && a.moldura === 'ouro'))
  const perfilComAparencia = (await api('GET', `/amigos/${idAna}`, { token: bia.token })).json
  conferir('e no perfil', perfilComAparencia.avatar === 'rei-pretas' && perfilComAparencia.moldura === 'ouro')

  const verFoto = (id) => fetch(`${API}/fotos/${id}`, { headers: { Origin: ORIGEM } })
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), crypto.randomBytes(600)])
  const mandarFoto = (foto, token = ana.token) => api('POST', '/perfil/foto', { token, corpo: { foto } })
  conferir('sem foto, o endereço dá 404', (await verFoto(idAna)).status === 404)
  conferir('sem sessão não envia foto', (await api('POST', '/perfil/foto', { corpo: { foto: jpeg.toString('base64') } })).status === 401)
  const naoFoto = {
    svg: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>').toString('base64'),
    png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]).toString('base64'),
    'endereço de dados': `data:image/svg+xml;base64,${jpeg.toString('base64')}`,
    'caracteres inválidos': `/9j/<script>alert(1)</script>`,
    'grande demais': Buffer.concat([jpeg, Buffer.alloc(50000, 7)]).toString('base64'),
    número: 123,
  }
  for (const [nome, foto] of Object.entries(naoFoto)) conferir(`foto recusada: ${nome}`, (await mandarFoto(foto)).status === 422)
  const enviou = await mandarFoto(jpeg.toString('base64'))
  conferir('aceita o JPEG e passa a usar a foto', enviou.status === 200 && /^foto:\d+$/.test(enviou.json?.avatar ?? ''), enviou.json?.avatar)
  const servida = await verFoto(idAna)
  const bytes = Buffer.from(await servida.arrayBuffer())
  conferir('a foto volta igual, como imagem', servida.status === 200 && servida.headers.get('Content-Type') === 'image/jpeg' && bytes.equals(jpeg))
  conferir('e o navegador não pode tratar como outra coisa', servida.headers.get('X-Content-Type-Options') === 'nosniff')
  conferir('o amigo recebe a versão nova da foto', (await meusAmigos(bia.token)).amigos.some((a) => a.idJogador === idAna && a.avatar === enviou.json.avatar))
  conferir('ID que não existe não tem foto', (await verFoto('AAAAAAAA')).status === 404)
  await aparencia({ avatar: 'peao-brancas' })
  conferir('voltar pra um avatar do jogo apaga a foto', (await verFoto(idAna)).status === 404)
  await aparencia({ moldura: 'nenhuma' })

  // =================== personalização das peças ===================
  const personalizar = (corpo, token = ana.token) => api('POST', '/perfil/personalizacao', { token, corpo })
  conferir('conta liberada começa sem personalização', JSON.stringify((await api('GET', '/perfil', { token: ana.token })).json?.personalizacao) === '{}')
  const vestiu = await personalizar({ peca: 'p', parte: 'cabeca', opcao: 'elmo' })
  conferir('escolhe uma parte da peça', vestiu.status === 200 && vestiu.json?.personalizacao?.p?.cabeca === 'elmo', JSON.stringify(vestiu.json))
  await personalizar({ peca: 'p', parte: 'arma', opcao: 'espada' })
  await personalizar({ peca: 'n', parte: 'botas', opcao: 'ferro' })
  await personalizar({ peca: 'k', parte: 'arma', opcao: 'cetro' })
  const guardada = (await api('GET', '/perfil', { token: ana.token })).json?.personalizacao
  conferir('guarda cada peça e soma as escolhas', guardada?.p?.cabeca === 'elmo' && guardada?.p?.arma === 'espada' && guardada?.n?.botas === 'ferro' && guardada?.k?.arma === 'cetro', JSON.stringify(guardada))
  for (const [nome, corpo] of [
    ['a lua no rei', { peca: 'k', parte: 'arma', opcao: 'lua' }],
    ['o cetro na rainha', { peca: 'q', parte: 'arma', opcao: 'cetro' }],
    ['a lua no bispo', { peca: 'b', parte: 'arma', opcao: 'lua' }],
    ['o cetro no bispo', { peca: 'b', parte: 'arma', opcao: 'cetro' }],
    ['o cajado na rainha', { peca: 'q', parte: 'arma', opcao: 'cajado' }],
    ['o cajado no rei', { peca: 'k', parte: 'arma', opcao: 'cajado' }],
    ['o cristal no bispo', { peca: 'b', parte: 'arma', opcao: 'cristal' }],
    ['o cristal no rei', { peca: 'k', parte: 'arma', opcao: 'cristal' }],
    ['o livro na rainha', { peca: 'q', parte: 'arma', opcao: 'livro' }],
  ]) {
    conferir(`cada arma na sua peça: ${nome} não`, (await personalizar(corpo)).status === 422)
  }
  conferir('a lança vai no cavalo', (await personalizar({ peca: 'n', parte: 'arma', opcao: 'lanca' })).status === 200)
  conferir('o livro de magia vai no bispo', (await personalizar({ peca: 'b', parte: 'arma', opcao: 'livro' })).status === 200)
  conferir('o cristal vai na rainha', (await personalizar({ peca: 'q', parte: 'arma', opcao: 'cristal' })).status === 200)
  const habilidade = await personalizar({ peca: 'p', parte: 'golpe', opcao: 'retalhamento' })
  conferir('o peão equipa a habilidade especial', habilidade.status === 200 && habilidade.json?.personalizacao?.p?.golpe === 'retalhamento', JSON.stringify(habilidade.json))
  conferir('a torre não tem o retalhamento', (await personalizar({ peca: 'r', parte: 'golpe', opcao: 'retalhamento' })).status === 422)
  conferir('a rainha equipa o Puxão Divino', (await personalizar({ peca: 'q', parte: 'golpe', opcao: 'puxao' })).json?.personalizacao?.q?.golpe === 'puxao')
  conferir('o Puxão é só da rainha', (await personalizar({ peca: 'k', parte: 'golpe', opcao: 'puxao' })).status === 422 && (await personalizar({ peca: 'p', parte: 'golpe', opcao: 'puxao' })).status === 422)
  conferir('o peão equipa o Oito Encadeado', (await personalizar({ peca: 'p', parte: 'golpe', opcao: 'dempsey' })).json?.personalizacao?.p?.golpe === 'dempsey')
  conferir('o Oito Encadeado é só do peão', (await personalizar({ peca: 'q', parte: 'golpe', opcao: 'dempsey' })).status === 422)
  conferir('o peão equipa o Espiral Absoluto', (await personalizar({ peca: 'p', parte: 'golpe', opcao: 'espiral' })).json?.personalizacao?.p?.golpe === 'espiral')
  conferir('o Espiral Absoluto é só do peão', (await personalizar({ peca: 'r', parte: 'golpe', opcao: 'espiral' })).status === 422)
  conferir('o cavalo equipa o Trovão Divino', (await personalizar({ peca: 'n', parte: 'golpe', opcao: 'trovao' })).json?.personalizacao?.n?.golpe === 'trovao')
  conferir('o Trovão Divino é só do cavalo', (await personalizar({ peca: 'b', parte: 'golpe', opcao: 'trovao' })).status === 422)
  conferir('o rei equipa a Presença do Rei', (await personalizar({ peca: 'k', parte: 'golpe', opcao: 'presenca' })).json?.personalizacao?.k?.golpe === 'presenca')
  conferir('a Presença do Rei é só do rei', (await personalizar({ peca: 'q', parte: 'golpe', opcao: 'presenca' })).status === 422)
  conferir('com três habilidades, o peão usa o 3º bloco', (await personalizar({ peca: 'p', parte: 'golpe3', opcao: 'retalhamento' })).json?.personalizacao?.p?.golpe3 === 'retalhamento')
  conferir('habilidade inventada não entra', (await personalizar({ peca: 'p', parte: 'golpe', opcao: 'voo' })).status === 422)
  // os blocos de habilidade: com tudo liberado, o peão leva as duas; a mesma não fica em dois blocos
  await personalizar({ peca: 'p', parte: 'golpe', opcao: 'retalhamento' })
  const doisBlocos = (await personalizar({ peca: 'p', parte: 'golpe2', opcao: 'dempsey' })).json?.personalizacao?.p
  conferir('o peão leva duas habilidades, uma em cada bloco', doisBlocos?.golpe === 'retalhamento' && doisBlocos?.golpe2 === 'dempsey', JSON.stringify(doisBlocos))
  const mudouDeBloco = (await personalizar({ peca: 'p', parte: 'golpe', opcao: 'dempsey' })).json?.personalizacao?.p
  conferir('a mesma habilidade escolhida noutro bloco muda de bloco', mudouDeBloco?.golpe === 'dempsey' && mudouDeBloco?.golpe2 === undefined, JSON.stringify(mudouDeBloco))
  conferir('o bloco 4 não existe', (await personalizar({ peca: 'p', parte: 'golpe4', opcao: 'dempsey' })).status === 422)
  const semElmo = (await personalizar({ peca: 'p', parte: 'cabeca', opcao: 'padrao' })).json?.personalizacao
  conferir('voltar ao padrão apaga a escolha e mantém as outras', semElmo?.p?.cabeca === undefined && semElmo?.p?.arma === 'espada', JSON.stringify(semElmo))
  // brancas e pretas em blocos separados (pedido do usuário, 13/12): com a cor, a escolha vale só pra ela; sem a cor (o
  // site antigo), pras duas, como acima
  const soPretas = (await personalizar({ peca: 'r', parte: 'arma', opcao: 'machado', cor: 'b' })).json?.personalizacaoPorCor
  conferir('a escolha das pretas não vale pras brancas', soPretas?.b?.r?.arma === 'machado' && soPretas?.w?.r?.arma === undefined && soPretas?.b?.p?.arma === 'espada', JSON.stringify(soPretas))
  const soBrancas = (await personalizar({ peca: 'r', parte: 'arma', opcao: 'maca', cor: 'w' })).json?.personalizacaoPorCor
  conferir('e a das brancas não muda as pretas', soBrancas?.w?.r?.arma === 'maca' && soBrancas?.b?.r?.arma === 'machado', JSON.stringify(soBrancas))
  const perfilPorCor = (await api('GET', '/perfil', { token: ana.token })).json
  conferir('o perfil traz os dois blocos', perfilPorCor?.personalizacaoPorCor?.w?.r?.arma === 'maca' && perfilPorCor?.personalizacaoPorCor?.b?.r?.arma === 'machado' && perfilPorCor?.personalizacao?.r?.arma === 'maca', JSON.stringify(perfilPorCor?.personalizacaoPorCor))
  conferir('cor inventada não entra', (await personalizar({ peca: 'r', parte: 'arma', opcao: 'maca', cor: 'x' })).status === 422)
  // a personalização de antes, de um bloco só, vale pras duas cores
  noBanco(`UPDATE usuarios SET personalizacao = '{"p":{"cabeca":"elmo"}}' WHERE id_jogador = '${idBia}'`)
  const antiga = (await api('GET', '/perfil', { token: bia.token })).json?.personalizacaoPorCor
  conferir('a personalização antiga vale pras brancas e pras pretas', antiga?.w?.p?.cabeca === 'elmo' && antiga?.b?.p?.cabeca === 'elmo', JSON.stringify(antiga))
  noBanco(`UPDATE usuarios SET personalizacao = NULL WHERE id_jogador = '${idBia}'`)
  const invalidas = [
    ['peça que não existe', { peca: 'x', parte: 'cabeca', opcao: 'elmo' }],
    ['sela fora do cavalo', { peca: 'p', parte: 'sela', opcao: 'guerra' }],
    ['opção que saiu do catálogo', { peca: 'p', parte: 'cabeca', opcao: 'chifres' }],
    ['arma no cavalo', { peca: 'n', parte: 'arma', opcao: 'espada' }],
    ['arma de outra peça', { peca: 'p', parte: 'arma', opcao: 'machado' }],
    ['opção inventada', { peca: 'p', parte: 'cabeca', opcao: 'coroa-de-diamante' }],
    ['parte com nome de mentira', { peca: 'p', parte: '__proto__', opcao: 'elmo' }],
    ['opção que não é texto', { peca: 'p', parte: 'cabeca', opcao: 1 }],
  ]
  for (const [nome, corpo] of invalidas) conferir(`personalização recusada: ${nome}`, (await personalizar(corpo)).status === 422)
  conferir('sem sessão não personaliza', (await api('POST', '/perfil/personalizacao', { corpo: { peca: 'p', parte: 'cabeca', opcao: 'elmo' } })).status === 401)
  const comum = await personalizar({ peca: 'p', parte: 'cabeca', opcao: 'padrao' }, bia.token)
  conferir('conta comum veste o básico', comum.status === 200 && (await personalizar({ peca: 'p', parte: 'arma', opcao: 'nenhuma' }, bia.token)).status === 200, String(comum.status))
  const fora = await personalizar({ peca: 'p', parte: 'cabeca', opcao: 'elmo' }, bia.token)
  conferir('o resto fica trancado até a conquista ou a compra, mesmo chamando o servidor direto', fora.status === 403 && fora.json?.erro === 'item-bloqueado')
  conferir('a peça começa sem arma: a katana também fica trancada', (await personalizar({ peca: 'p', parte: 'arma', opcao: 'katana' }, bia.token)).status === 403)
  conferir('e o cajado do bispo', (await personalizar({ peca: 'b', parte: 'arma', opcao: 'cajado' }, bia.token)).status === 403)
  conferir('o retalhamento só se equipa comprado', (await personalizar({ peca: 'p', parte: 'golpe', opcao: 'retalhamento' }, bia.token)).status === 403)
  conferir('e o Puxão Divino também', (await personalizar({ peca: 'q', parte: 'golpe', opcao: 'puxao' }, bia.token)).status === 403)
  conferir('tirar a habilidade qualquer um pode', (await personalizar({ peca: 'p', parte: 'golpe', opcao: 'nenhuma' }, bia.token)).status === 200)

  // =================== o adversário vê o que a pessoa comprou ===================
  // a Ana tem o Oito Encadeado no peão; a Bia, nada. Cada uma recebe o que a outra veste, e a habilidade escolhida na
  // captura vai junto com o lance, conferida pelo servidor (pedido do usuário: quem não comprou também vê o golpe)
  const salaVestida = (await api('POST', '/salas', { token: ana.token, corpo: { cor: 'w', amigo: idBia } })).json
  await api('POST', `/salas/${salaVestida.codigo}/entrar`, { token: bia.token })
  const anaVestida = await conectar(salaVestida.codigo, ana.token)
  const biaVendo = await conectar(salaVestida.codigo, bia.token)
  const estadoDaBia = await biaVendo.esperar((m) => m.t === 'estado')
  conferir('a Bia recebe o que as peças da Ana vestem', estadoDaBia.vestimentaDoAdversario?.p?.golpe === 'dempsey' && estadoDaBia.vestimentaDoAdversario?.p?.arma === 'espada', JSON.stringify(estadoDaBia.vestimentaDoAdversario))
  conferir('a Ana veste o bloco das brancas, a cor em que joga', estadoDaBia.vestimentaDoAdversario?.r?.arma === 'maca', JSON.stringify(estadoDaBia.vestimentaDoAdversario?.r))
  const estadoDaAna = await anaVestida.esperar((m) => m.t === 'estado')
  conferir('a Ana não recebe a própria vestimenta como se fosse da Bia', !estadoDaAna.vestimentaDoAdversario?.p?.golpe, JSON.stringify(estadoDaAna.vestimentaDoAdversario))
  anaVestida.enviar(lance('e2', 'e4', 0))
  await biaVendo.esperar((m) => m.t === 'lance' && m.n === 0)
  biaVendo.enviar(lance('d7', 'd5', 1))
  await anaVestida.esperar((m) => m.t === 'lance' && m.n === 1)
  anaVestida.enviar({ ...lance('e4', 'd5', 2), habilidade: 'dempsey' })
  const capturaVista = await biaVendo.esperar((m) => m.t === 'lance' && m.n === 2)
  conferir('a Bia vê o Oito Encadeado da Ana na captura', capturaVista.habilidade === 'dempsey', JSON.stringify(capturaVista))
  biaVendo.enviar({ ...lance('d8', 'd5', 3), habilidade: 'puxao' })
  const semComprar = await anaVestida.esperar((m) => m.t === 'lance' && m.n === 3)
  conferir('habilidade que a peça não tem equipada não passa, mesmo chamando o servidor direto', semComprar.habilidade === null, JSON.stringify(semComprar))
  conferir('a partida em andamento não tem replay', (await api('GET', `/salas/${salaVestida.codigo}/replay`, { token: bia.token })).status === 409)
  anaVestida.enviar({ t: 'desistir' })
  await biaVendo.esperar((m) => m.t === 'fim')
  const replayVestido = (await api('GET', `/salas/${salaVestida.codigo}/replay`, { token: bia.token })).json
  conferir(
    'o replay guarda o golpe conferido de cada captura e o que as peças vestiam',
    replayVestido?.golpes?.['2'] === 'dempsey' && replayVestido.golpes['3'] === undefined && replayVestido.vestimentas?.w?.p?.golpe === 'dempsey' && replayVestido.lances?.join(' ') === 'e4 d5 exd5 Qxd5',
    JSON.stringify(replayVestido),
  )
  anaVestida.fechar()
  biaVendo.fechar()

  // =================== os avisos com o jogo fechado (Web Push) ===================
  // no simulador não há chaves do VAPID: a inscrição é guardada, mas nenhum aviso sai (ver testes/testar-push.mjs)
  const chaveDoAparelho = 'B' + 'A'.repeat(86)
  const inscricaoValida = { endpoint: 'https://fcm.googleapis.com/fcm/send/teste-do-servidor', p256dh: Buffer.from([4, ...Array(64).fill(7)]).toString('base64url'), auth: Buffer.alloc(16, 9).toString('base64url'), idioma: 'en' }
  conferir('sem as chaves do VAPID, o servidor diz que não há chave de avisos', (await api('GET', '/push/chave')).json?.chave === null)
  conferir('sem sessão não liga os avisos', (await api('POST', '/push', { corpo: inscricaoValida })).status === 401)
  conferir('liga os avisos de um aparelho', (await api('POST', '/push', { token: ana.token, corpo: inscricaoValida })).status === 200)
  conferir('a inscrição fica guardada, no idioma do aparelho', consultarBanco("SELECT idioma FROM inscricoes_push WHERE endpoint = 'https://fcm.googleapis.com/fcm/send/teste-do-servidor'")[0]?.idioma === 'en')
  for (const [nome, corpo] of [
    ['endereço que não é de um serviço de push', { ...inscricaoValida, endpoint: 'https://site-malicioso.example/coleta' }],
    ['endereço sem https', { ...inscricaoValida, endpoint: 'http://fcm.googleapis.com/fcm/send/x' }],
    ['chave do aparelho com tamanho errado', { ...inscricaoValida, p256dh: chaveDoAparelho.slice(0, 20) }],
    ['segredo com tamanho errado', { ...inscricaoValida, auth: 'AAAA' }],
  ]) {
    conferir(`avisos recusados: ${nome}`, (await api('POST', '/push', { token: ana.token, corpo })).status === 422)
  }
  // o lembrete pra jogar (worker/src/chamados.ts): o fuso do aparelho e se a pessoa quer o lembrete nele
  const doAparelho = () => consultarBanco("SELECT fuso, lembretes FROM inscricoes_push WHERE endpoint = 'https://fcm.googleapis.com/fcm/send/teste-do-servidor'")[0]
  conferir('o site antigo (sem o fuso) fica com os lembretes ligados e o fuso vazio', doAparelho()?.fuso === null && doAparelho()?.lembretes === 1, JSON.stringify(doAparelho()))
  await api('POST', '/push', { token: ana.token, corpo: { ...inscricaoValida, fuso: 180, lembretes: false } })
  conferir('guarda o fuso e os lembretes desligados', doAparelho()?.fuso === 180 && doAparelho()?.lembretes === 0, JSON.stringify(doAparelho()))
  await api('POST', '/push', { token: ana.token, corpo: { ...inscricaoValida, fuso: 99999, lembretes: true } })
  conferir('o fuso fora do mundo fica vazio, e os lembretes voltam', doAparelho()?.fuso === null && doAparelho()?.lembretes === 1, JSON.stringify(doAparelho()))
  const testeDeOutro = await api('POST', '/push/teste', { token: bia.token, corpo: { endpoint: inscricaoValida.endpoint } })
  conferir('o aviso de teste só vai pro aparelho da própria conta', testeDeOutro.status === 404, String(testeDeOutro.status))
  const testeSemChaves = await api('POST', '/push/teste', { token: ana.token, corpo: { endpoint: inscricaoValida.endpoint } })
  conferir('sem as chaves do VAPID, o aviso de teste não sai', testeSemChaves.status === 200 && testeSemChaves.json?.ok === false && testeSemChaves.json?.resultado === 'sem-chaves', JSON.stringify(testeSemChaves.json))
  const geral = await api('POST', '/chamados/geral')
  conferir('sem as chaves do VAPID, o chamado geral não manda nada', geral.status === 200 && geral.json?.chamados === 0, JSON.stringify(geral.json))
  await api('POST', '/presenca', { token: ana.token })
  await api('POST', '/presenca/sair', { corpo: { token: ana.token } })
  const ultimaAbertura = consultarBanco(`SELECT visto_em, aberto_em FROM usuarios WHERE nome = 'Ana ${sufixo}'`)[0]
  conferir('a presença guarda a última abertura, que fica depois de sair', ultimaAbertura?.visto_em === 0 && ultimaAbertura?.aberto_em > Date.now() - 10 * 60 * 1000, JSON.stringify(ultimaAbertura))
  conferir('desliga os avisos do aparelho', (await api('POST', '/push/sair', { token: ana.token, corpo: { endpoint: inscricaoValida.endpoint } })).status === 200)
  conferir('desligado, o aparelho sai da lista', consultarBanco("SELECT COUNT(*) AS n FROM inscricoes_push WHERE endpoint = 'https://fcm.googleapis.com/fcm/send/teste-do-servidor'")[0]?.n === 0)

  // =================== pacotes de óticoins (worker/src/pagamentos.ts) ===================
  // O simulador não tem o MERCADO_PAGO_TOKEN: os pacotes aparecem desligados, e nada fala com o Mercado Pago. O caminho
  // inteiro (a preferência, o aviso, o crédito uma vez só, a devolução) foi conferido fora do CI, com um Mercado Pago falso.
  const pacotesSemConta = await api('GET', '/oticoins/pacotes')
  conferir('sem o token, os pacotes vêm desligados', pacotesSemConta.status === 200 && pacotesSemConta.json?.ligado === false && Array.isArray(pacotesSemConta.json?.jaComprados), JSON.stringify(pacotesSemConta.json))
  const pacotesDaAna = await api('GET', '/oticoins/pacotes', { token: ana.token })
  conferir('com a conta também, sem nenhum comprado', pacotesDaAna.status === 200 && pacotesDaAna.json?.ligado === false && pacotesDaAna.json?.jaComprados.length === 0, JSON.stringify(pacotesDaAna.json))
  conferir('comprar pede a conta', (await api('POST', '/oticoins/comprar', { corpo: { pacote: 'saco', voltar: `${ORIGEM}/xadrez-caotico/` } })).status === 401)
  const compraDesligada = await api('POST', '/oticoins/comprar', { token: ana.token, corpo: { pacote: 'saco', voltar: `${ORIGEM}/xadrez-caotico/` } })
  conferir('sem o token, comprar avisa que está desligado', compraDesligada.status === 503 && compraDesligada.json?.erro === 'pagamentos-desligados', JSON.stringify(compraDesligada.json))
  const compraQueNaoExiste = await api('GET', '/oticoins/compras/0123456789abcdef01234567', { token: ana.token })
  conferir('a compra que não existe dá 404', compraQueNaoExiste.status === 404 && compraQueNaoExiste.json?.erro === 'compra-nao-encontrada', JSON.stringify(compraQueNaoExiste.json))
  const avisoDoMP = await api('POST', '/pagamentos/aviso?type=payment&data.id=123', { corpo: { type: 'payment', data: { id: '123' } }, origem: null })
  conferir('o aviso do Mercado Pago, desligado, responde 200 sem fazer nada', avisoDoMP.status === 200 && avisoDoMP.json?.ok === true, JSON.stringify(avisoDoMP.json))
  conferir('e não cria compra nenhuma', consultarBanco('SELECT COUNT(*) AS n FROM compras_de_oticoins')[0]?.n === 0)

  // =================== conquistas e óticoins ===================
  const receber = (ids, token = ana.token) => api('POST', '/conquistas/receber', { token, corpo: { ids } })
  conferir('sem sessão não vê conquistas', (await api('GET', '/conquistas')).status === 401)
  const comeco = (await api('GET', '/conquistas', { token: ana.token })).json
  conferir('conta começa sem óticoins e sem conquistas', comeco.oticoins === 0 && comeco.recebidas.length === 0, JSON.stringify(comeco))
  conferir('o servidor conta os amigos que a pessoa convidou e aceitaram', comeco.convites >= 1, String(comeco.convites))
  const primeira = (await receber(['peoes-50', 'roque-1'])).json
  conferir('recebe as óticoins das conquistas alcançadas', primeira.oticoins === 10 && primeira.novas.length === 2, JSON.stringify(primeira))
  const deNovo = (await receber(['peoes-50', 'roque-1', 'peoes-50'])).json
  conferir('a mesma conquista não paga duas vezes', deNovo.oticoins === 10 && deNovo.novas.length === 0, JSON.stringify(deNovo))
  const pedidosJuntos = await Promise.all([receber(['torres-30']), receber(['torres-30']), receber(['torres-30'])])
  conferir('nem pedindo várias vezes ao mesmo tempo', pedidosJuntos.filter((r) => r.json?.novas?.length === 1).length === 1 && (await api('GET', '/conquistas', { token: ana.token })).json.oticoins === 16)
  conferir('convite confirmado pelo servidor paga', (await receber(['convite-1'])).json?.novas?.includes('convite-1'))
  const semConvites = (await receber(['convites-10'])).json
  conferir('convites que não aconteceram não pagam', semConvites.novas.length === 0 && semConvites.oticoins === 26, JSON.stringify(semConvites))
  for (const [nome, ids] of [['inventada', ['inventada']], ['lista vazia', []], ['sem lista', 'peoes-50'], ['número', [7]]]) {
    conferir(`pedido de conquista recusado: ${nome}`, (await receber(ids)).status === 422)
  }
  const pagas = (await api('GET', '/conquistas', { token: ana.token })).json
  conferir('a lista mostra o que já foi pago', ['peoes-50', 'roque-1', 'torres-30', 'convite-1'].every((id) => pagas.recebidas.includes(id)) && pagas.oticoins === 26)
  conferir('cada conta tem o seu saldo', (await api('GET', '/conquistas', { token: bia.token })).json?.oticoins === 0)

  // =================== títulos (com o Caio, que não entra nas contas de óticoins daqui pra frente) ===================
  const titulo = (valor, token = tokenCaio) => api('POST', '/perfil/titulo', { token, corpo: { titulo: valor } })
  conferir('sem sessão não escolhe título', (await api('POST', '/perfil/titulo', { corpo: { titulo: 'metamorfo' } })).status === 401)
  conferir('título que não existe é recusado', (await titulo('inventado')).status === 422)
  const bloqueado = await titulo('metamorfo')
  conferir('o Metamorfo fica trancado sem as três conquistas de ascensões', bloqueado.status === 403 && bloqueado.json?.erro === 'titulo-bloqueado', JSON.stringify(bloqueado.json))
  await receber(['ascensoes-50', 'ascensoes-200'], tokenCaio)
  conferir('com duas das três, continua trancado', (await titulo('metamorfo')).status === 403)
  const terceira = (await receber(['ascensoes-500'], tokenCaio)).json
  conferir('a de 500 ascensões paga 250', terceira?.novas?.includes('ascensoes-500') && terceira.oticoins === 375, JSON.stringify(terceira))
  conferir('com as três, o título é aceito', (await titulo('metamorfo')).json?.titulo === 'metamorfo')
  conferir('e volta no perfil', (await api('GET', '/perfil', { token: tokenCaio })).json?.titulo === 'metamorfo')
  conferir('tirar o título também vale', (await titulo(null)).json?.titulo === null && (await api('GET', '/perfil', { token: tokenCaio })).json?.titulo === null)
  // o desafio por dificuldade (pedido do usuário, 13/12): o Caçador de Mestres pede as três vitórias contra o Mestre
  await receber(['mestre-1', 'mestre-5'], tokenCaio)
  conferir('o Caçador de Mestres fica trancado sem as três do Mestre', (await titulo('cacador-de-mestres')).status === 403)
  const doMestre = (await receber(['mestre-20'], tokenCaio)).json
  conferir('vencer o Mestre 20 vezes paga 250', doMestre?.novas?.includes('mestre-20') && doMestre.oticoins === 375 + 30 + 80 + 250, JSON.stringify(doMestre))
  conferir('com as três, o título é aceito', (await titulo('cacador-de-mestres')).json?.titulo === 'cacador-de-mestres')
  await titulo(null)

  // =================== vitórias contra a máquina pagam óticoins ===================
  const partidaSalva = (id, extra) => ({ id, jogador: nomeAna, corJogador: 'w', pgn: '', status: 'FINALIZADA', criadaEm: Date.now(), atualizadaEm: Date.now(), ...extra })
  const salvarPartidas = (partidas) => api('POST', '/registros', { token: ana.token, corpo: { registros: partidas.map((dados) => ({ store: 'xadrezPartidas', dados })) } })
  await salvarPartidas([
    partidaSalva('vitoria-facil', { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' }),
    partidaSalva('vitoria-dificil', { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'dificil' }),
    partidaSalva('derrota-media', { resultado: 'A máquina venceu (xeque-mate)', dificuldade: 'intermediario' }),
    partidaSalva('vitoria-antiga', { resultado: 'Você venceu (xeque-mate)' }),
    partidaSalva('vitoria-em-andamento', { status: 'EM_ANDAMENTO', resultado: 'Você venceu (xeque-mate)', dificuldade: 'dificil' }),
  ])
  // os bilhetes do começo de cada partida, de 10 minutos atrás
  bilhetesAntigos(nomeAna, [
    { id: 'vitoria-facil', dificuldade: 'facil' },
    { id: 'vitoria-dificil', dificuldade: 'dificil' },
    { id: 'vitoria-em-andamento', dificuldade: 'dificil' },
  ])
  const receberVitorias = (partidas, token = ana.token) => api('POST', '/vitorias/receber', { token, corpo: { partidas } })
  const saldoDaAna = async () => (await api('GET', '/conquistas', { token: ana.token })).json.oticoins
  const antesDasVitorias = await saldoDaAna()
  const facil = (await receberVitorias(['vitoria-facil'])).json
  conferir('vitória no fácil paga 1 óticoin', facil?.pagas?.length === 1 && facil.oticoins === antesDasVitorias + 1, JSON.stringify(facil))
  const deNovoFacil = (await receberVitorias(['vitoria-facil'])).json
  conferir('a mesma vitória não paga duas vezes', deNovoFacil?.pagas?.length === 0 && deNovoFacil.jaPagas.includes('vitoria-facil') && deNovoFacil.oticoins === antesDasVitorias + 1)
  const varias = (await receberVitorias(['vitoria-dificil', 'derrota-media', 'vitoria-antiga', 'vitoria-em-andamento', 'nao-existe'])).json
  conferir(
    'vitória no difícil paga 5; derrota, partida sem dificuldade, em andamento ou que não existe não pagam',
    varias?.pagas?.length === 1 && varias.pagas[0].id === 'vitoria-dificil' && varias.pagas[0].oticoins === 5 && varias.oticoins === antesDasVitorias + 6,
    JSON.stringify(varias),
  )
  conferir('a vitória de outra conta não paga', (await receberVitorias(['vitoria-facil'], bia.token)).json?.pagas?.length === 0)
  for (const [nome, partidas] of [['lista vazia', []], ['sem lista', 'vitoria-facil'], ['número', [7]], ['vinte e uma', Array.from({ length: 21 }, (_, i) => `p${i}`)]]) {
    conferir(`pedido de vitórias recusado: ${nome}`, (await receberVitorias(partidas)).status === 422)
  }
  conferir('sem sessão não recebe vitórias', (await api('POST', '/vitorias/receber', { corpo: { partidas: ['vitoria-facil'] } })).status === 401)

  // o bônus das aulas da entrada: 20 óticoins, uma vez por conta (fora do teto de 3 recompensas por hora)
  const antesDoBonus = await saldoDaAna()
  const bonus = (await api('POST', '/tutorial/concluir', { token: ana.token, corpo: {} })).json
  conferir('terminar o tutorial paga 20 óticoins', bonus?.pago === 20 && bonus.oticoins === antesDoBonus + 20, JSON.stringify(bonus))
  const bonusDeNovo = (await api('POST', '/tutorial/concluir', { token: ana.token, corpo: {} })).json
  conferir('o bônus do tutorial não paga duas vezes', bonusDeNovo?.pago === 0 && bonusDeNovo.oticoins === antesDoBonus + 20, JSON.stringify(bonusDeNovo))
  conferir('sem sessão não recebe o bônus do tutorial', (await api('POST', '/tutorial/concluir', { corpo: {} })).status === 401)

  // no máximo 3 recompensas por hora, em qualquer modo: a Ana já recebeu 2 (fácil e difícil)
  await salvarPartidas([
    partidaSalva('vitoria-blitz', { ...TEMPO_DA_MAQUINA, resultado: 'Você venceu (tempo)', dificuldade: 'intermediario', relogio: { ritmo: '3+2', w: 1200, b: 0 } }),
    partidaSalva('vitoria-4', { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'dificil' }),
    partidaSalva('vitoria-5', { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' }),
  ])
  bilhetesAntigos(nomeAna, [
    { id: 'vitoria-blitz', dificuldade: 'intermediario', ritmo: '3+2' },
    { id: 'vitoria-4', dificuldade: 'dificil' },
    { id: 'vitoria-5', dificuldade: 'facil' },
  ])
  const antesDoLimite = await saldoDaAna()
  const noLimite = (await receberVitorias(['vitoria-blitz', 'vitoria-4', 'vitoria-5'])).json
  conferir(
    'a terceira recompensa da hora paga (a blitz paga como o modo normal); as outras ficam sem prêmio',
    noLimite?.pagas?.length === 1 && noLimite.pagas[0].id === 'vitoria-blitz' && noLimite.pagas[0].oticoins === 2 && noLimite.semPremio?.length === 2 && noLimite.oticoins === antesDoLimite + 2,
    JSON.stringify(noLimite),
  )
  conferir('a resposta traz as 3 recompensas da hora', noLimite?.recompensas?.limite === 3 && noLimite.recompensas.recebidas?.length === 3, JSON.stringify(noLimite?.recompensas))
  const semPremioDeNovo = (await receberVitorias(['vitoria-4', 'vitoria-5'])).json
  conferir('a vitória que ficou sem prêmio não paga depois', semPremioDeNovo?.pagas?.length === 0 && semPremioDeNovo.jaPagas.length === 2 && semPremioDeNovo.oticoins === antesDoLimite + 2, JSON.stringify(semPremioDeNovo))
  const daHora = (await api('GET', '/vitorias/recompensas', { token: ana.token })).json
  conferir('o servidor diz quantas recompensas a conta recebeu na última hora', daHora?.limite === 3 && daHora.recebidas?.length === 3 && typeof daHora.agora === 'number', JSON.stringify(daHora))
  conferir('sem sessão não lê as recompensas', (await api('GET', '/vitorias/recompensas')).status === 401)
  // cinco vitórias pedidas ao mesmo tempo, cada uma num pedido: só 3 pagam
  await api('POST', '/registros', {
    token: impostor.token,
    corpo: { registros: [1, 2, 3, 4, 5].map((i) => ({ store: 'xadrezPartidas', dados: partidaSalva(`juntas-${i}`, { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' }) })) },
  })
  bilhetesAntigos(idBia, [1, 2, 3, 4, 5].map((i) => ({ id: `juntas-${i}`, dificuldade: 'facil' })))
  const juntasVitorias = await Promise.all([1, 2, 3, 4, 5].map((i) => receberVitorias([`juntas-${i}`], impostor.token)))
  const pagasJuntas = juntasVitorias.reduce((soma, r) => soma + (r.json?.pagas?.length ?? 0), 0)
  const semPremioJuntas = juntasVitorias.reduce((soma, r) => soma + (r.json?.semPremio?.length ?? 0), 0)
  conferir('cinco vitórias pedidas ao mesmo tempo: 3 pagam e 2 ficam sem prêmio', pagasJuntas === 3 && semPremioJuntas === 2, `${pagasJuntas} pagas, ${semPremioJuntas} sem prêmio`)
  conferir('e o saldo tem só as 3', (await api('GET', '/conquistas', { token: impostor.token })).json?.oticoins === 3)

  // =================== o bilhete de cada partida contra a máquina ===================
  // numa conta só destas conferências: as óticoins dela não mexem nas outras
  const nomeCleo = `Cleo ${sufixo}`
  const cleo = await novaConta(nomeCleo)
  const bilhete = (corpo, token = cleo.token) => api('POST', '/partidas/bilhete', { token, corpo })
  conferir('sem sessão não pede bilhete', (await api('POST', '/partidas/bilhete', { corpo: { partida: 'x', dificuldade: 'facil', lances: 0 } })).status === 401)
  for (const [nome, corpo] of [
    ['sem partida', { dificuldade: 'facil', lances: 0 }],
    ['dificuldade inventada', { partida: 'b1', dificuldade: 'impossivel', lances: 0 }],
    ['ritmo inventado', { partida: 'b1', dificuldade: 'facil', ritmo: '1+0', lances: 0 }],
    ['no meio da partida', { partida: 'b1', dificuldade: 'facil', lances: 3 }],
  ]) {
    conferir(`bilhete recusado: ${nome}`, (await bilhete(corpo)).status === 422)
  }
  conferir('o bilhete do começo é aceito', (await bilhete({ partida: 'rapida', dificuldade: 'facil', lances: 0 })).status === 200)
  conferir('e no 2º lance também (quem começou sem internet)', (await bilhete({ partida: 'atrasada', dificuldade: 'facil', ritmo: '3+2', lances: 2 })).status === 200)
  const salvarDaCleo = (partidas) => api('POST', '/registros', { token: cleo.token, corpo: { registros: partidas.map((dados) => ({ store: 'xadrezPartidas', dados: { ...dados, jogador: nomeCleo } })) } })
  await salvarDaCleo([
    partidaSalva('sem-bilhete', { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' }),
    partidaSalva('rapida', { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' }),
    partidaSalva('dificuldade-trocada', { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'dificil' }),
    partidaSalva('mate-falso', { ...TEMPO_DA_MAQUINA, resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' }),
    partidaSalva('lances-a-mais', { ...MATE, pgn: '1. f3 e5 2. g4 Qh4# 3. a3 a6', resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' }),
    partidaSalva('sem-posicao', { pgn: MATE.pgn, corJogador: 'b', resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' }),
    partidaSalva('tempo-curto', { ...TEMPO_DA_MAQUINA, resultado: 'Você venceu (tempo)', dificuldade: 'facil', relogio: { ritmo: '3+2', w: 1200, b: 0 } }),
    partidaSalva('tempo-sobrando', { ...TEMPO_DA_MAQUINA, resultado: 'Você venceu (tempo)', dificuldade: 'facil', relogio: { ritmo: '3+2', w: 1200, b: 5000 } }),
    partidaSalva('vitoria-da-cleo', { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' }),
  ])
  bilhetesAntigos(nomeCleo, [
    { id: 'dificuldade-trocada', dificuldade: 'facil' },
    { id: 'mate-falso', dificuldade: 'facil' },
    { id: 'lances-a-mais', dificuldade: 'facil' },
    { id: 'sem-posicao', dificuldade: 'facil' },
    { id: 'tempo-curto', dificuldade: 'facil', ritmo: '3+2', minutos: 2 },
    { id: 'tempo-sobrando', dificuldade: 'facil', ritmo: '3+2' },
    { id: 'vitoria-da-cleo', dificuldade: 'facil' },
  ])
  const saldoDaCleo = async () => (await api('GET', '/conquistas', { token: cleo.token })).json.oticoins
  const antesDaCleo = await saldoDaCleo()
  const falsas = ['sem-bilhete', 'rapida', 'dificuldade-trocada', 'mate-falso', 'lances-a-mais', 'sem-posicao', 'tempo-curto', 'tempo-sobrando']
  const conferidas = (await receberVitorias([...falsas, 'vitoria-da-cleo'], cleo.token)).json
  for (const id of falsas) conferir(`vitória que não confere não paga: ${id}`, conferidas?.invalidas?.includes(id) && !conferidas.pagas.some((p) => p.id === id), JSON.stringify(conferidas?.invalidas))
  conferir('a que confere paga', conferidas?.pagas?.length === 1 && conferidas.pagas[0].id === 'vitoria-da-cleo' && conferidas.oticoins === antesDaCleo + 1, JSON.stringify(conferidas?.pagas))
  conferir('as que não conferem ficam registradas e não voltam', falsas.every((id) => conferidas?.jaPagas?.includes(id)))
  const deNovoFalsas = (await receberVitorias(falsas, cleo.token)).json
  conferir('pedindo de novo, nada paga', deNovoFalsas?.pagas?.length === 0 && (await saldoDaCleo()) === antesDaCleo + 1)
  // o bilhete pedido de novo não reinicia a hora: a partida antiga continua com o bilhete antigo
  await bilhete({ partida: 'vitoria-da-cleo', dificuldade: 'facil', lances: 0 })
  bilhetesAntigos(nomeCleo, [{ id: 'vitoria-da-cleo-2', dificuldade: 'facil' }])
  await bilhete({ partida: 'vitoria-da-cleo-2', dificuldade: 'facil', lances: 0 })
  await salvarDaCleo([partidaSalva('vitoria-da-cleo-2', { ...MATE, resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil' })])
  conferir('pedir o bilhete de novo não reinicia a hora da partida', (await receberVitorias(['vitoria-da-cleo-2'], cleo.token)).json?.pagas?.length === 1)

  // =================== bilhetes de reserva: a vitória jogada sem internet (4/12) ===================
  // numa conta só destes testes. Os bilhetes nascem antes das partidas: os do teste são envelhecidos 2 dias
  const nomeDuda = `Duda ${sufixo}`
  const duda = await novaConta(nomeDuda)
  const reservas = (corpo = {}, token = duda.token) => api('POST', '/bilhetes/reserva', { token, corpo })
  const salvarDaDuda = (partidas) => api('POST', '/registros', { token: duda.token, corpo: { registros: partidas.map((dados) => ({ store: 'xadrezPartidas', dados: { jogador: nomeDuda, ...dados } })) } })
  const HORA = 3_600_000
  const semInternet = (id, reserva, inicio, dura = 60_000) => ({ id, ...MATE, status: 'FINALIZADA', resultado: 'Você venceu (xeque-mate)', dificuldade: 'facil', bilheteReserva: reserva, criadaEm: inicio, atualizadaEm: inicio + dura })
  conferir('sem sessão não pede bilhetes de reserva', (await api('POST', '/bilhetes/reserva', { corpo: {} })).status === 401)
  conferir('descartar com a lista estragada é recusado', (await reservas({ descartar: 'x' })).status === 422)
  const primeiras = (await reservas()).json
  conferir('a conta recebe 6 bilhetes de reserva, com a hora do servidor', primeiras?.reservas?.length === 6 && typeof primeiras.agora === 'number', JSON.stringify(primeiras))
  conferir('pedir de novo devolve os mesmos 6', (await reservas()).json?.reservas?.map((r) => r.id).join() === primeiras.reservas.map((r) => r.id).join())
  const [ra, rb, rc, rd, re, rf] = primeiras.reservas.map((r) => r.id)
  const daCleo = (await reservas({}, cleo.token)).json.reservas[0].id
  reservasAntigas(nomeDuda, { envelhecer: 2 })
  const agoraReserva = Date.now()
  const antesDaDuda = (await api('GET', '/conquistas', { token: duda.token })).json.oticoins
  await salvarDaDuda([
    semInternet('off-1', ra, agoraReserva - 5 * HORA),
    semInternet('off-2', rb, agoraReserva - 3 * HORA),
    semInternet('off-curta', rc, agoraReserva - 2 * HORA, 5000),
    semInternet('off-reuso', ra, agoraReserva - 4 * HORA),
    semInternet('off-inventada', 'nao-existe', agoraReserva - 4 * HORA),
    semInternet('off-da-cleo', daCleo, agoraReserva - 4 * HORA),
    semInternet('off-sem-reserva', undefined, agoraReserva - 4 * HORA),
  ])
  const offline = (await receberVitorias(['off-1', 'off-2', 'off-curta', 'off-reuso', 'off-inventada', 'off-da-cleo', 'off-sem-reserva'], duda.token)).json
  conferir('as vitórias jogadas sem internet, com bilhete de reserva, pagam quando ela volta', offline?.pagas?.map((p) => p.id).join() === 'off-1,off-2' && offline.oticoins === antesDaDuda + 2, JSON.stringify(offline))
  for (const id of ['off-curta', 'off-reuso', 'off-inventada', 'off-da-cleo', 'off-sem-reserva']) {
    conferir(`vitória sem internet que não confere não paga: ${id}`, offline?.invalidas?.includes(id), JSON.stringify(offline?.invalidas))
  }
  conferir('elas contam no teto pela hora em que terminaram, não na de agora', (await api('GET', '/vitorias/recompensas', { token: duda.token })).json?.recebidas?.length === 0)
  const completadas = (await reservas()).json.reservas
  conferir('os usados saem dos livres e o servidor completa os 6', completadas.length === 6 && !completadas.some((r) => r.id === ra || r.id === rb), JSON.stringify(completadas))
  // quatro jogadas sem internet na mesma hora, 10 horas atrás: 3 pagam
  await salvarDaDuda([0, 1, 2, 3].map((i) => semInternet(`hora-${i}`, [rc, rd, re, rf][i], agoraReserva - 10 * HORA + i * 600_000)))
  const naHora = (await receberVitorias(['hora-0', 'hora-1', 'hora-2', 'hora-3'], duda.token)).json
  conferir('quatro vitórias sem internet na mesma hora: 3 pagam, a quarta fica sem prêmio', naHora?.pagas?.length === 3 && naHora.semPremio?.join() === 'hora-3', JSON.stringify(naHora))
  // o mesmo bilhete em duas partidas, e o descarte de quem perdeu
  const [livre, descartado] = (await reservas()).json.reservas.map((r) => r.id)
  reservasAntigas(nomeDuda, { envelhecer: 2 })
  await salvarDaDuda([semInternet('dupla-1', livre, agoraReserva - 20 * HORA), semInternet('dupla-2', livre, agoraReserva - 19 * HORA)])
  const dupla = (await receberVitorias(['dupla-1', 'dupla-2'], duda.token)).json
  conferir('o mesmo bilhete em duas partidas: só a primeira paga', dupla?.pagas?.map((p) => p.id).join() === 'dupla-1' && dupla.invalidas?.includes('dupla-2'), JSON.stringify(dupla))
  const depoisDoDescarte = (await reservas({ descartar: [descartado, daCleo] })).json.reservas
  conferir('o bilhete descartado sai dos livres e entra outro no lugar', depoisDoDescarte.length === 6 && !depoisDoDescarte.some((r) => r.id === descartado))
  conferir('descartar o bilhete de outra conta não mexe nele', (await reservas({}, cleo.token)).json.reservas.some((r) => r.id === daCleo))
  await salvarDaDuda([semInternet('com-descartado', descartado, agoraReserva - 30 * HORA)])
  conferir('e o descartado não paga', (await receberVitorias(['com-descartado'], duda.token)).json?.invalidas?.includes('com-descartado'))
  // o de 8 dias não aparece como livre, mas a vitória jogada com ele antes ainda paga; o de 31 dias, não
  reservasAntigas(nomeDuda, { inventados: [{ id: `velho-8-${sufixo}`, dias: 8 }, { id: `velho-31-${sufixo}`, dias: 31 }] })
  conferir('o bilhete de mais de 7 dias não aparece entre os livres', !(await reservas()).json.reservas.some((r) => r.id === `velho-8-${sufixo}`))
  await salvarDaDuda([semInternet('com-8-dias', `velho-8-${sufixo}`, agoraReserva - 7.5 * 24 * HORA), semInternet('com-31-dias', `velho-31-${sufixo}`, agoraReserva - 30.5 * 24 * HORA)])
  const velhos = (await receberVitorias(['com-8-dias', 'com-31-dias'], duda.token)).json
  conferir('a vitória com o bilhete de 8 dias paga; com o de 31, não', velhos?.pagas?.map((p) => p.id).join() === 'com-8-dias' && velhos.invalidas?.includes('com-31-dias'), JSON.stringify(velhos))

  // =================== loja e equipamentos liberados ===================
  const comprar = (item, token = bia.token) => api('POST', '/loja/comprar', { token, corpo: { item } })
  conferir('sem óticoins não compra', (await comprar('todas:ombros:placas')).status === 402)
  for (const [nome, item] of [
    ['item inventado', 'p:cabeca:coroa'],
    ['item sem a peça', 'cabeca:elmo'],
    ['peça que não existe', 'x:cabeca:elmo'],
    ['a opção padrão', 'p:cabeca:padrao'],
    ['arma de outra peça', 'b:arma:lua'],
    ['o cetro na rainha', 'q:arma:cetro'],
    // o cajado ficou só do bispo e o cristal só da rainha (30/11)
    ['o cajado na rainha', 'q:arma:cajado'],
    ['o cajado no rei', 'k:arma:cajado'],
    ['o cristal no bispo', 'b:arma:cristal'],
    ['o cristal no rei', 'k:arma:cristal'],
    ['arma que não existe', 'n:arma:espada'],
    ['opção que saiu do catálogo', 'p:cabeca:chifres'],
    ['sela fora do cavalo', 'p:sela:guerra'],
    // as armaduras se compram pras seis peças (15/12): a compra de uma peça só saiu da Loja
    ['armadura de uma peça só', 'p:ombros:placas'],
    ['armadura inventada pra todas', 'todas:cabeca:coroa'],
    ['arma pra todas as peças', 'todas:arma:katana'],
    ['montaria pra todas as peças', 'todas:sela:guerra'],
    ['habilidade pra todas as peças', 'todas:golpe:retalhamento'],
    ['bloco pra todas as peças', 'todas:bloco:2'],
  ]) {
    conferir(`fora da loja: ${nome}`, (await comprar(item)).status === 422)
  }
  // as 100 torres pagam 50: as manoplas, pras seis peças, custam 50 e gastam tudo, pra Loja ficar sem saldo
  await receber(['torres-100'], bia.token)
  const compra = await comprar('todas:maos:manoplas')
  conferir('compra as manoplas pra todas as peças pelo preço da tabela', compra.status === 200 && compra.json?.oticoins === 0 && compra.json?.itens?.includes('todas:maos:manoplas'), JSON.stringify(compra.json))
  // o preço pago fica guardado (pedido do usuário, 30/11: a Loja continua mostrando o preço depois da compra)
  conferir('a compra guarda o preço pago', compra.json?.pagos?.['todas:maos:manoplas'] === 50, JSON.stringify(compra.json?.pagos))
  conferir('e o perfil traz o preço pago', (await api('GET', '/perfil', { token: bia.token })).json?.pagos?.['todas:maos:manoplas'] === 50)
  const nasSeis = await Promise.all(['p', 'r', 'n', 'b', 'q', 'k'].map((peca) => personalizar({ peca, parte: 'maos', opcao: 'manoplas' }, bia.token)))
  conferir('comprada uma vez, a armadura se veste nas seis peças', nasSeis.every((r) => r.status === 200), JSON.stringify(nasSeis.map((r) => r.status)))
  conferir('não compra duas vezes', (await comprar('todas:maos:manoplas')).status === 409)
  conferir('as outras armaduras só se vestem compradas', (await personalizar({ peca: 'r', parte: 'ombros', opcao: 'placas' }, bia.token)).status === 403)
  conferir('sem saldo, o elmo pra todas não sai', (await comprar('todas:cabeca:elmo')).status === 402)
  // a compra de antes de 15/12, de uma peça só, continua valendo nela (a migração 0025 deu a de todas a quem já tinha)
  noBanco(`INSERT INTO itens (usuario_id, item, comprado_em, preco) VALUES (${contaPeloId(idBia)}, 'b:peito:brasao', ${Date.now()}, 55)`)
  conferir('a armadura comprada antes pra uma peça continua valendo nela', (await personalizar({ peca: 'b', parte: 'peito', opcao: 'brasao' }, bia.token)).status === 200)
  conferir('e só nela', (await personalizar({ peca: 'q', parte: 'peito', opcao: 'brasao' }, bia.token)).status === 403)
  // nenhuma arma sai por conquista (pedido do usuário, 27/11): só pela Loja. Com o Caio, pra não mexer no saldo da Bia
  await receber(['peoes-50', 'peoes-400', 'rainhas-25', 'rainhas-70', 'rainhas-200'], tokenCaio)
  conferir('a conquista dos 50 peões não libera a katana', (await personalizar({ peca: 'p', parte: 'arma', opcao: 'katana' }, tokenCaio)).status === 403)
  conferir('nem a dos 400, a espada', (await personalizar({ peca: 'p', parte: 'arma', opcao: 'espada' }, tokenCaio)).status === 403)
  conferir('nem as 200 rainhas, a lua', (await personalizar({ peca: 'q', parte: 'arma', opcao: 'lua' }, tokenCaio)).status === 403)
  conferir('a conquista que saiu do catálogo não é aceita', (await receber(['rainhas-50'], tokenCaio)).status === 422)
  await receber(['torres-30', 'torres-100'], bia.token)
  conferir('nem as 30 torres liberam a marreta', (await personalizar({ peca: 'r', parte: 'arma', opcao: 'marreta' }, bia.token)).status === 403)
  conferir('nem as 100 torres, o machado', (await personalizar({ peca: 'r', parte: 'arma', opcao: 'machado' }, bia.token)).status === 403)
  conferir('a sela de guerra só se veste comprada', (await personalizar({ peca: 'n', parte: 'sela', opcao: 'guerra' }, bia.token)).status === 403)
  conferir('o cabresto de guerra está à venda pelo preço da tabela', (await comprar('n:cabresto:guerra')).status === 402)
  conferir('as armas estão à venda: a lança do cavalo', (await comprar('n:arma:lanca')).status === 402)
  conferir('e o livro de magia do bispo', (await comprar('b:arma:livro')).status === 402)
  conferir('e o retalhamento', (await comprar('p:golpe:retalhamento')).status === 402)
  const semSaldoProPuxao = await comprar('q:golpe:puxao')
  conferir('o Puxão Divino está à venda (sem saldo, não compra)', semSaldoProPuxao.status === 402, JSON.stringify(semSaldoProPuxao.json))
  conferir('a Expansão Divina também (sem saldo, não compra)', (await comprar('q:golpe:empurrao')).status === 402)
  conferir('a Expansão é só da rainha', (await personalizar({ peca: 'p', parte: 'golpe', opcao: 'empurrao' }, bia.token)).status === 422)
  conferir('a marreta continua à venda depois da conquista (sem saldo, não compra)', (await comprar('r:arma:marreta')).status === 402)
  conferir('a katana está à venda (sem saldo, não compra)', (await comprar('p:arma:katana')).status === 402)
  conferir('e a espada também', (await comprar('p:arma:espada')).status === 402)
  // os da cabeça de 6/12: o chapéu de palha, a máscara da serpente e o capacete da lua, à venda pra todas as peças
  conferir('o chapéu de palha, a máscara e o capacete da lua estão à venda (sem saldo, não compra)', (await Promise.all(['todas:cabeca:palha', 'todas:cabeca:serpente', 'todas:cabeca:lunar'].map((item) => comprar(item)))).every((c) => c.status === 402))
  conferir('e só se vestem comprados', (await personalizar({ peca: 'n', parte: 'cabeca', opcao: 'lunar' }, bia.token)).status === 403)
  conferir('o 2º bloco de habilidade do peão está à venda (sem saldo, não compra)', (await comprar('p:bloco:2')).status === 402)
  // com o Espiral Absoluto o peão tem três habilidades: o 3º bloco dele está à venda, mas pede o 2º antes
  const terceiroDoPeao = await comprar('p:bloco:3')
  conferir('o 3º bloco do peão é vendido, mas pede o 2º antes', terceiroDoPeao.status === 409 && terceiroDoPeao.json?.erro === 'falta-o-bloco-anterior', JSON.stringify(terceiroDoPeao.json))
  // toda peça com alguma habilidade tem os três blocos, como o peão (29/11); a que não tivesse nenhuma, nenhum
  const terceiroDaRainha = await comprar('q:bloco:3')
  conferir('a rainha também tem o 3º bloco à venda (pede o 2º antes)', terceiroDaRainha.status === 409 && terceiroDaRainha.json?.erro === 'falta-o-bloco-anterior', JSON.stringify(terceiroDaRainha.json))
  conferir('o 2º bloco da rainha é vendido', (await comprar('q:bloco:2')).status === 402)
  conferir('com uma habilidade só, o bispo também tem o 2º bloco à venda', (await comprar('b:bloco:2')).status === 402)
  conferir('com o Trovão Divino, o cavalo também tem o 2º bloco à venda', (await comprar('n:bloco:2')).status === 402)
  conferir('com a Presença do Rei, o rei também tem o 2º bloco à venda', (await comprar('k:bloco:2')).status === 402)
  // o Coliseu (9/12): agora toda peça tem alguma habilidade, e a torre também tem os blocos à venda
  conferir('com o Coliseu, a torre também tem o 2º bloco à venda', (await comprar('r:bloco:2')).status === 402)
  conferir('o Coliseu está à venda (sem saldo, não compra)', (await comprar('r:golpe:coliseu')).status === 402)
  conferir('o Coliseu é só da torre', (await personalizar({ peca: 'q', parte: 'golpe', opcao: 'coliseu' }, bia.token)).status === 422)
  conferir('o 2º bloco só se usa comprado', (await personalizar({ peca: 'p', parte: 'golpe2', opcao: 'dempsey' }, bia.token)).status === 403)
  const doPerfil = (await api('GET', '/perfil', { token: bia.token })).json
  conferir('o perfil traz os itens comprados e as conquistas', doPerfil.itens?.includes('todas:maos:manoplas') && doPerfil.conquistas?.includes('torres-30'), JSON.stringify({ itens: doPerfil.itens, conquistas: doPerfil.conquistas }))
  // o cabresto de guerra (15), o mais barato, cabe no saldo da Ana
  const saldoAntes = (await api('GET', '/conquistas', { token: ana.token })).json.oticoins
  const juntas = await Promise.all([comprar('n:cabresto:guerra', ana.token), comprar('n:cabresto:guerra', ana.token), comprar('n:cabresto:guerra', ana.token)])
  const saldoDepois = (await api('GET', '/conquistas', { token: ana.token })).json.oticoins
  conferir('três compras do mesmo item ao mesmo tempo cobram uma vez só', juntas.filter((r) => r.status === 200).length === 1 && saldoDepois === saldoAntes - 15, `${saldoAntes} → ${saldoDepois}`)

  let limitouFoto = false
  for (let i = 0; i < 25 && !limitouFoto; i++) limitouFoto = (await mandarFoto(jpeg.toString('base64'), bia.token)).status === 429
  conferir('fotos demais numa hora são barradas', limitouFoto)

  // =================== blitz entre amigos: o relógio mora no servidor ===================
  // o simulador roda o relógio 30 vezes mais depressa (ACELERAR_RELOGIO=30 em worker/.dev.vars): 3 min viram 6 s
  const ESCALA = 30
  const nomeDavi = `Davi ${sufixo}`
  const nomeEva = `Eva ${sufixo}`
  const davi = await novaConta(nomeDavi)
  const eva = await novaConta(nomeEva)
  const idDavi = (await meusAmigos(davi.token)).meuId
  const idEva = (await meusAmigos(eva.token)).meuId
  await convidar(davi.token, idEva)
  await convidar(eva.token, idDavi)
  conferir('ritmo inventado recusado', (await api('POST', '/salas', { token: davi.token, corpo: { cor: 'w', amigo: idEva, ritmo: '1+0' } })).status === 422)
  const blitz = (await api('POST', '/salas', { token: davi.token, corpo: { cor: 'w', amigo: idEva, ritmo: '3+2' } })).json
  conferir('cria a partida blitz entre amigos', /^[A-Z2-9]{8}$/.test(blitz?.codigo ?? ''), JSON.stringify(blitz))
  conferir('o amigo vê o ritmo no convite', (await meusAmigos(eva.token)).partidasRecebidas.some((p) => p.codigo === blitz.codigo && p.ritmo === '3+2'))
  conferir('chamar sem ritmo é outra partida', (await api('POST', '/salas', { token: davi.token, corpo: { cor: 'w', amigo: idEva } })).json?.codigo !== blitz.codigo)
  await api('POST', `/salas/${blitz.codigo}/entrar`, { token: eva.token })
  const daviNaBlitz = await conectar(blitz.codigo, davi.token)
  const evaNaBlitz = await conectar(blitz.codigo, eva.token)
  const comecoDaBlitz = await daviNaBlitz.esperar((m) => m.t === 'estado' && m.status === 'andamento')
  const base = 180000 / ESCALA
  const acrescimo = 2000 / ESCALA
  conferir('a sala começa com o ritmo e o tempo cheio dos dois', comecoDaBlitz.ritmo === '3+2' && comecoDaBlitz.relogio?.restante.w === base && comecoDaBlitz.relogio.restante.b === base && comecoDaBlitz.relogio.desde === null, JSON.stringify(comecoDaBlitz.relogio))
  await evaNaBlitz.esperar((m) => m.t === 'estado')
  daviNaBlitz.enviar(lance('e2', 'e4', 0))
  const primeiro = await evaNaBlitz.esperar((m) => m.t === 'lance' && m.n === 0)
  conferir('o primeiro lance não gasta tempo', primeiro.relogio?.restante.w === base && primeiro.relogio.desde === null, JSON.stringify(primeiro.relogio))
  evaNaBlitz.enviar(lance('e7', 'e5', 1))
  const segundo = await daviNaBlitz.esperar((m) => m.t === 'lance' && m.n === 1)
  conferir('depois do primeiro lance de cada um, o relógio das brancas começa', segundo.relogio?.restante.b === base && typeof segundo.relogio.desde === 'number', JSON.stringify(segundo.relogio))
  await espera(600)
  daviNaBlitz.enviar(lance('g1', 'f3', 2))
  const terceiro = await evaNaBlitz.esperar((m) => m.t === 'lance' && m.n === 2)
  const gasto = base + acrescimo - terceiro.relogio.restante.w
  conferir('o lance desconta o tempo de quem jogou e soma o acréscimo', gasto >= 550 && gasto < 2500, `gastou ${Math.round(gasto)} ms`)
  // as pretas não jogam: o tempo delas acaba e o servidor encerra sozinho, pelo alarme
  const fimNoTempo = await daviNaBlitz.esperar((m) => m.t === 'fim', 20000)
  conferir('o tempo das pretas acabou: as brancas vencem no tempo', fimNoTempo.resultado === 'brancas' && fimNoTempo.motivo === 'tempo' && fimNoTempo.relogio?.restante.b === 0, JSON.stringify(fimNoTempo))
  evaNaBlitz.enviar(lance('b8', 'c6', 3))
  const depoisDoFim = await evaNaBlitz.esperar((m) => m.t === 'estado', 5000)
  conferir('lance depois do fim não entra', depoisDoFim.lances.length === 3 && depoisDoFim.status === 'fim')
  daviNaBlitz.fechar()
  evaNaBlitz.fechar()
  const revancheBlitz = (await api('POST', `/salas/${blitz.codigo}/revanche`, { token: eva.token, corpo: { cor: 'b' } })).json
  conferir('a revanche é no mesmo ritmo', (await meusAmigos(davi.token)).partidasRecebidas.some((p) => p.codigo === revancheBlitz?.codigo && p.ritmo === '3+2'))
  await api('POST', `/salas/${revancheBlitz.codigo}/entrar`, { token: davi.token })
  const parada = await conectar(revancheBlitz.codigo, davi.token)
  const fimDoPrimeiro = await parada.esperar((m) => m.t === 'fim', 20000)
  conferir('as brancas não fazem o primeiro lance a tempo: perdem no tempo', fimDoPrimeiro.resultado === 'pretas' && fimDoPrimeiro.motivo === 'tempo', JSON.stringify(fimDoPrimeiro))
  parada.fechar()

  // =================== adversário automático ===================
  const nomeFabi = `Fabi ${sufixo}`
  const nomeGui = `Gui ${sufixo}`
  const fabi = await novaConta(nomeFabi)
  const gui = await novaConta(nomeGui)
  const fila = (token, corpo) => (corpo === undefined ? api('GET', '/fila', { token }) : api('POST', '/fila', { token, corpo }))
  conferir('sem sessão não entra na fila', (await api('POST', '/fila', { corpo: { ritmo: '5+0' } })).status === 401)
  conferir('ritmo inventado não entra na fila', (await fila(fabi.token, { ritmo: '1+0' })).status === 422)
  const sozinha = (await fila(fabi.token, { ritmo: '5+0' })).json
  conferir('sozinha na fila, procura', sozinha?.estado === 'procurando', JSON.stringify(sozinha))
  conferir('outro ritmo não junta', (await fila(davi.token, { ritmo: '3+2' })).json?.estado === 'procurando')
  const achou = (await fila(gui.token, { ritmo: '5+0' })).json
  conferir('quem chega no mesmo ritmo acha na hora', achou?.estado === 'achou' && /^[A-Z2-9]{8}$/.test(achou.codigo ?? ''), JSON.stringify(achou))
  const achouTambem = (await fila(fabi.token)).json
  conferir('e quem esperava acha a mesma partida, com a outra cor', achouTambem?.estado === 'achou' && achouTambem.codigo === achou?.codigo && achouTambem.cor !== achou?.cor, JSON.stringify(achouTambem))
  const salaAutomatica = await conectar(achou.codigo, gui.token)
  const estadoAutomatico = await salaAutomatica.esperar((m) => m.t === 'estado')
  conferir(
    'a partida já começa, em blitz, sem precisarem ser amigos',
    estadoAutomatico.status === 'andamento' && estadoAutomatico.automatica === true && estadoAutomatico.ritmo === '5+0',
    JSON.stringify(estadoAutomatico),
  )
  conferir('o nome do outro aparece, o ID não', [estadoAutomatico.brancas, estadoAutomatico.pretas].includes(nomeFabi) && !JSON.stringify(estadoAutomatico).includes(fabi.usuario.id))
  salaAutomatica.fechar()
  conferir('a revanche entre desconhecidos precisa de amizade', (await api('POST', `/salas/${achou.codigo}/revanche`, { token: gui.token, corpo: { cor: 'w' } })).status === 403)
  conferir('sair da fila depois de achar não desfaz a partida', (await api('POST', '/fila/sair', { token: fabi.token })).status === 200 && (await fila(fabi.token)).json?.codigo === achou.codigo)
  await api('POST', '/fila/sair', { token: davi.token })
  conferir('quem sai da fila procurando fica de fora', (await fila(davi.token)).json?.estado === 'fora')

  // a ranqueada vale rating; a clássica (sem `ranqueada`, como o site antigo) não, e as duas filas não se misturam
  const ratingDe = async (token) => (await api('GET', '/perfil', { token })).json?.rating
  conferir('o rating começa em 1200, sem partidas', JSON.stringify(await ratingDe(davi.token)) === '{"valor":1200,"partidas":0}', JSON.stringify(await ratingDe(davi.token)))
  conferir('na ranqueada, procura', (await fila(davi.token, { ritmo: '3+2', ranqueada: true })).json?.estado === 'procurando')
  conferir('quem está na clássica não acha quem está na ranqueada', (await fila(eva.token, { ritmo: '3+2' })).json?.estado === 'procurando')
  const ranqueada = (await fila(eva.token, { ritmo: '3+2', ranqueada: true })).json
  conferir('duas pessoas na ranqueada se acham', ranqueada?.estado === 'achou', JSON.stringify(ranqueada))
  /** Joga os lances (alternados, a partir das brancas) e quem tem `desiste` desiste; devolve o fim. */
  async function jogarRanqueada(achada, quem, lances, desiste) {
    const [daBrancas, daPretas] = achada.cor === 'w' ? [quem, quem === eva ? davi : eva] : [quem === eva ? davi : eva, quem]
    const w = await conectar(achada.codigo, daBrancas.token)
    const b = await conectar(achada.codigo, daPretas.token)
    const estado = await w.esperar((m) => m.t === 'estado')
    await b.esperar((m) => m.t === 'estado')
    for (let n = 0; n < lances.length; n++) {
      ;(n % 2 === 0 ? w : b).enviar(lance(lances[n].slice(0, 2), lances[n].slice(2), n))
      await w.esperar((m) => m.t === 'lance' && m.n === n)
      await b.esperar((m) => m.t === 'lance' && m.n === n)
    }
    ;(desiste === 'w' ? w : b).enviar({ t: 'desistir' })
    const fim = await w.esperar((m) => m.t === 'fim')
    w.fechar()
    b.fechar()
    return { estado, fim, daBrancas, daPretas }
  }
  const r1 = await jogarRanqueada(ranqueada, eva, ['e2e4', 'e7e5', 'g1f3'], 'b')
  conferir('a sala diz que é ranqueada, com o rating dos dois', r1.estado.ranqueada === true && r1.estado.ratings?.w?.valor === 1200 && r1.estado.ratings?.b?.valor === 1200, JSON.stringify(r1.estado.ratings))
  conferir('o fim traz quanto cada um ganhou e perdeu', r1.fim.rating?.contou === true && r1.fim.rating.variacao?.w === 20 && r1.fim.rating.variacao?.b === -20, JSON.stringify(r1.fim.rating))
  conferir('o rating de quem ganhou sobe', JSON.stringify(await ratingDe(r1.daBrancas.token)) === '{"valor":1220,"partidas":1}', JSON.stringify(await ratingDe(r1.daBrancas.token)))
  conferir('e o de quem perdeu desce', JSON.stringify(await ratingDe(r1.daPretas.token)) === '{"valor":1180,"partidas":1}')
  const ranqueadaNaLista = (await api('GET', '/salas', { token: r1.daPretas.token })).json?.salas?.find((s) => s.codigo === ranqueada.codigo)
  conferir('a lista das partidas diz que foi ranqueada e quanto mudou', ranqueadaNaLista?.ranqueada === true && ranqueadaNaLista.minhaVariacao === -20, JSON.stringify(ranqueadaNaLista))
  await fila(davi.token, { ritmo: '3+2', ranqueada: true })
  const abandonada = (await fila(eva.token, { ritmo: '3+2', ranqueada: true })).json
  const r2 = await jogarRanqueada(abandonada, eva, ['e2e4'], 'b')
  conferir('a abandonada antes de cada um jogar não conta', r2.fim.rating?.contou === false && r2.fim.rating.porque === 'poucos-lances', JSON.stringify(r2.fim.rating))
  conferir('e o rating fica', (await ratingDe(r1.daBrancas.token))?.valor === 1220)

  // denunciar e bloquear
  const denunciar = (token, motivo, codigoDaSala = achou.codigo) => api('POST', `/salas/${codigoDaSala}/denunciar`, { token, corpo: { motivo } })
  conferir('denúncia sem motivo válido é recusada', (await denunciar(gui.token, 'xingou')).status === 422)
  conferir('quem não jogou a partida não denuncia', (await denunciar(davi.token, 'nome')).status === 404)
  conferir('denuncia o adversário', (await denunciar(gui.token, 'nome')).status === 200)
  await denunciar(gui.token, 'foto')
  const denuncias = consultarBanco(`SELECT motivo, denunciado_id FROM denuncias WHERE sala_codigo = '${achou.codigo}'`)
  conferir('uma denúncia por pessoa em cada partida, contra quem jogou', denuncias.length === 1 && denuncias[0].motivo === 'nome' && denuncias[0].denunciado_id === fabi.usuario.id, JSON.stringify(denuncias))
  conferir('bloqueia o adversário', (await api('POST', `/salas/${achou.codigo}/bloquear`, { token: gui.token })).status === 200)
  conferir('quem foi bloqueado aparece na lista de bloqueados', (await meusAmigos(gui.token)).bloqueados?.some((j) => j.nome === nomeFabi))
  conferir('a outra pessoa não fica sabendo', !(await meusAmigos(fabi.token)).bloqueados?.length)
  await fila(fabi.token, { ritmo: '5+3' })
  conferir('bloqueados não se encontram no adversário automático', (await fila(gui.token, { ritmo: '5+3' })).json?.estado === 'procurando' && (await fila(fabi.token)).json?.estado === 'procurando')
  conferir('nem pelo convite de amizade (responde como se não existisse)', (await convidar(fabi.token, nomeGui)).status === 404)
  conferir('e de quem bloqueou também não', (await convidar(gui.token, nomeFabi)).status === 404)
  const idFabi = (await meusAmigos(fabi.token)).meuId
  conferir('desbloqueia', (await api('POST', `/bloqueios/${idFabi}/remover`, { token: gui.token })).status === 200)
  const depoisDeDesbloquear = (await fila(gui.token)).json
  conferir('desbloqueados, se encontram de novo', depoisDeDesbloquear?.estado === 'achou', JSON.stringify(depoisDeDesbloquear))
  // bloquear um amigo desfaz a amizade
  const salaDosAmigos = (await api('POST', '/salas', { token: davi.token, corpo: { cor: 'w', amigo: idEva } })).json
  await api('POST', `/salas/${salaDosAmigos.codigo}/bloquear`, { token: eva.token })
  conferir('bloquear um amigo desfaz a amizade', !(await meusAmigos(davi.token)).amigos.some((a) => a.idJogador === idEva))

  // limite de convites por hora
  let limitou = false
  for (let i = 0; i < 40 && !limitou; i++) limitou = (await convidar(impostor.token, `Ninguem ${i}`)).status === 429
  conferir('convites demais numa hora são barrados', limitou)

  // apagar a conta
  await convidar(tokenCaio, idBia)
  await convidar(bia.token, idCaio)
  conferir('amizade feita pra testar a exclusão', (await meusAmigos(bia.token)).amigos.some((a) => a.idJogador === idCaio))
  await mandarFoto(jpeg.toString('base64'), tokenCaio)
  conferir('foto feita pra testar a exclusão', (await verFoto(idCaio)).status === 200)
  const tchau = await api('POST', '/contas/excluir', { token: tokenCaio, corpo: { chave: derivar(nomeCaio, 'errada') } })
  conferir('excluir a conta exige a senha', tchau.status === 401)
  const excluiu = await api('POST', '/contas/excluir', { token: tokenCaio, corpo: { chave: derivar(nomeCaio, 'nova-senha') } })
  conferir('a pessoa pode excluir a própria conta', excluiu.status === 200)
  await espera(50)
  conferir('a sessão morre junto', (await api('GET', '/eu', { token: tokenCaio })).status === 401)
  conferir('a foto some junto', (await verFoto(idCaio)).status === 404)
  conferir('quem saiu some da lista dos amigos', !(await meusAmigos(bia.token)).amigos.some((a) => a.idJogador === idCaio))
} catch (erro) {
  falhas++
  console.log('FALHOU (parou):', erro.message)
}

console.log(falhas ? `\n${falhas} FALHA(S), ${certos} certos` : `\nTUDO OK (${certos} verificações)`)
process.exit(falhas ? 1 : 0)
