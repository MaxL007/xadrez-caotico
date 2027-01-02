// Servidor público do Xadrez Caótico, na Cloudflare: contas, partidas salvas de cada pessoa e as salas
// de partida entre duas pessoas (ver sala.ts). O site fica no GitHub Pages e fala com este endereço.

import {
  chaveValida,
  codigoNormalizado,
  conferirSemConta,
  criarSessao,
  deBase64,
  encerrarSessao,
  limpezaDiaria,
  nomeExato,
  nomeNovoValido,
  nomeParecido,
  nomeValido,
  novoCodigoDeRecuperacao,
  PEDIDO_DE_AMIZADE_VALE_MS,
  protegerSegredo,
  segredoConfere,
  somarTentativa,
  tentativasFeitas,
  usuarioDoToken,
  type Usuario,
} from './conta'
import type { Sala } from './sala'
import { Chess } from 'chess.js'
import { ehRitmo, semMaterialParaMate, temposDoRitmo, type Ritmo } from '../../src/jogo/relogio'
import aparencia from '../../src/catalogos/aparencia.json'
import personalizacao from '../../src/catalogos/personalizacao.json'
import conquistas from '../../src/catalogos/conquistas.json'
import { TITULOS, tituloValido } from './titulos'
import { gravarPersonalizacao, lerPersonalizacao, type Cor, type PersonalizacaoPorCor } from './vestimentas'

export { Sala } from './sala'
import { avisar, avisoDe, deBase64Url, enderecoDePushValido, enviarAviso, idiomaValido, type Acontecimento } from './push'
import { chamadoGeral, chamarPraJogar } from './chamados'

export interface Ambiente {
  DB: D1Database
  SALAS: DurableObjectNamespace<Sala>
  PIMENTA: string
  ORIGENS: string
  /** Só no simulador (.dev.vars): os testes criam mais contas que uma pessoa criaria. */
  LIMITE_CONTAS?: string
  /** Só no simulador (.dev.vars): o relógio da blitz entre pessoas anda tantas vezes mais depressa, pros testes. */
  ACELERAR_RELOGIO?: string
  /** As chaves das notificações com o jogo fechado (VAPID): a pública em base64url, a privada em JWK. Sem elas (o
   * simulador), os avisos não saem. */
  VAPID_PUBLICA?: string
  VAPID_PRIVADA?: string
}

const LIMITE_CORPO = 256 * 1024
const STORES = ['xadrezPartidas', 'xadrezAprendizado']
const MAXIMO_NO_LOTE = 200
const MAXIMO_POR_REGISTRO = 16 * 1024
const MAXIMO_REGISTROS_POR_PESSOA = 20000
const REGISTROS_POR_PAGINA = 1000
const CONVITES_ABERTOS_POR_PESSOA = 10
const SALAS_NA_LISTA = 30
const MAXIMO_DE_AMIGOS = 200
const LIGACOES_NA_LISTA = 300
const PARTIDAS_RECEBIDAS_NA_LISTA = 20
const CONVITES_DE_AMIZADE_POR_HORA = 30
const MAXIMO_FOTO_BASE64 = 60 * 1024
const FOTOS_POR_HORA = 20
const FOTO_NO_CACHE_S = 7 * 24 * 60 * 60
const RECEBIMENTOS_POR_HORA = 30
const ALFABETO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const TAMANHO_CODIGO = 8
/** O código do convite por link: secreto, então mais longo que o ID (31^12, uns 59 bits). */
const TAMANHO_CONVITE = 12
const CONSULTAS_DE_CONVITE_POR_HORA = 60
/** Trocar o link de convite (o antigo deixa de valer): de vez em quando, não em laço. */
const TROCAS_DE_CONVITE_POR_HORA = 5
/** O aceite novo vira aviso na tela inicial de quem convidou durante uma semana (quem fica dias sem abrir o jogo ainda vê). */
const ACEITE_AVISADO_POR_MS = 7 * 24 * 60 * 60 * 1000
/** O aparelho avisa a cada minuto; sem aviso há dois minutos e meio, o amigo está fora. */
const ONLINE_MS = 150 * 1000
/** O cron da limpeza diária (wrangler.toml); o outro é o do chamado pra jogar. */
const CRON_DA_LIMPEZA = '0 6 * * *'
/** Grava a presença no máximo a cada 45 s, pra cada aviso custar no máximo uma escrita. */
const PRESENCA_GRAVA_MS = 45 * 1000
const MAXIMO_NA_CONTAGEM = 10_000_000

const QUINZE_MINUTOS = 15 * 60 * 1000
const UMA_HORA = 60 * 60 * 1000
const ERROS_POR_ENDERECO = 20
const ERROS_POR_CONTA = 10
const CONTAS_POR_ENDERECO = 5
const RECUPERACOES_POR_ENDERECO = 5

class Falha extends Error {
  status: number
  constructor(status: number, codigo: string) {
    super(codigo)
    this.status = status
  }
}

function origemPermitida(pedido: Request, env: Ambiente): string | null {
  const origem = pedido.headers.get('Origin')
  return origem && env.ORIGENS.split(',').includes(origem) ? origem : null
}

function responder(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
}

function comCors(resposta: Response, origem: string | null): Response {
  if (!origem || resposta.status === 101) return resposta
  const nova = new Response(resposta.body, resposta)
  nova.headers.set('Access-Control-Allow-Origin', origem)
  nova.headers.set('Vary', 'Origin')
  return nova
}

async function lerCorpo<T>(pedido: Request): Promise<T> {
  const texto = await pedido.text()
  if (texto.length > LIMITE_CORPO) throw new Falha(413, 'grande-demais')
  try {
    return JSON.parse(texto) as T
  } catch {
    throw new Falha(400, 'json-invalido')
  }
}

const tokenDoCabecalho = (pedido: Request) => pedido.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1] ?? null

async function exigirUsuario(pedido: Request, env: Ambiente): Promise<Usuario> {
  const usuario = await usuarioDoToken(env, tokenDoCabecalho(pedido))
  if (!usuario) throw new Falha(401, 'sessao')
  return usuario
}

const enderecoDe = (pedido: Request) => pedido.headers.get('CF-Connecting-IP') ?? 'local'

/** Código das salas, ID público dos jogadores e código de convite: sem letras que se confundem. */
function novoCodigo(tamanho = TAMANHO_CODIGO): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(tamanho)), (b) => ALFABETO_CODIGO[b % ALFABETO_CODIGO.length]).join('')
}

const FORMATO_CONVITE = new RegExp(`^[${ALFABETO_CODIGO}]{${TAMANHO_CONVITE}}$`)
const conviteValido = (codigo: unknown): codigo is string => typeof codigo === 'string' && FORMATO_CONVITE.test(codigo)

// --- contas ------------------------------------------------------------------------------
/**
 * A versão dos termos de uso e da privacidade que a conta aceitou: a data dos textos (VERSAO_DOS_TERMOS, em
 * src/textos/responsavel.ts), que muda quando algo importante muda. Só a forma é conferida (e nada de data que ainda
 * não chegou): o texto de cada versão mora no histórico do repositório.
 */
function versaoDosTermos(versao: unknown): string | null {
  if (typeof versao !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(versao)) return null
  const data = Date.parse(`${versao}T00:00:00Z`)
  return Number.isFinite(data) && data <= Date.now() + 24 * 60 * 60 * 1000 ? versao : null
}

/** A conta que já existe aceita os termos de novo (o aviso da tela inicial, quando a versão muda). */
async function aceitarTermos(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { versao } = await lerCorpo<{ versao?: unknown }>(pedido)
  const valida = versaoDosTermos(versao)
  if (!valida) throw new Falha(422, 'versao-invalida')
  await env.DB.prepare('UPDATE usuarios SET termos_versao = ?1, termos_aceitos_em = ?2 WHERE id = ?3').bind(valida, Date.now(), usuario.id).run()
  return responder({ termos: valida })
}

async function criarConta(pedido: Request, env: Ambiente) {
  const { nome, chave, termos } = await lerCorpo<{ nome?: unknown; chave?: unknown; termos?: unknown }>(pedido)
  if (!nomeNovoValido(nome)) throw new Falha(422, 'nome-invalido')
  if (!chaveValida(chave)) throw new Falha(422, 'chave-invalida')
  const limiteDeContas = Number(env.LIMITE_CONTAS ?? CONTAS_POR_ENDERECO)
  if ((await somarTentativa(env, `conta:${enderecoDe(pedido)}`, UMA_HORA)) > limiteDeContas) throw new Falha(429, 'muitas-tentativas')

  const id = crypto.randomUUID()
  const senha = await protegerSegredo(env, chave)
  const codigoRecuperacao = novoCodigoDeRecuperacao()
  const recuperacao = await protegerSegredo(env, codigoNormalizado(codigoRecuperacao))
  const versaoAceita = versaoDosTermos(termos)
  const agora = Date.now()
  try {
    // o nome exato é que é único (nome_busca); o parecido fica ao lado, pra achar a conta
    await env.DB.prepare(
      'INSERT INTO usuarios (id, id_jogador, nome, nome_busca, nome_parecido, sal, hash, sal_recuperacao, hash_recuperacao, criado_em, termos_versao, termos_aceitos_em) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)',
    )
      // o aceite vai junto (a tela de criar a conta mostra os termos e a privacidade); o site antigo não manda a versão
      .bind(id, novoCodigo(), nomeExato(nome), nomeExato(nome), nomeParecido(nome), senha.sal, senha.hash, recuperacao.sal, recuperacao.hash, agora, versaoAceita, versaoAceita ? agora : null)
      .run()
  } catch (erro) {
    if (String(erro).includes('UNIQUE')) throw new Falha(409, 'nome-em-uso')
    throw erro
  }
  return responder({ token: await criarSessao(env, id), usuario: { id, nome: nomeExato(nome) }, codigoRecuperacao }, 201)
}

/**
 * A conta de um nome: a do nome exato; sem ela, a do nome parecido, se só uma conta tiver esse nome parecido (quem
 * escreve "ana" entra na "Ana" enquanto não houver outra "ana"). Com duas ou mais parecidas, só o nome exato acha.
 */
async function contaPeloNome<T>(env: Ambiente, nome: string, colunas: string): Promise<T | null> {
  const exata = await env.DB.prepare(`SELECT ${colunas} FROM usuarios WHERE nome_busca = ?1`).bind(nomeExato(nome)).first<T>()
  if (exata) return exata
  const { results } = await env.DB.prepare(`SELECT ${colunas} FROM usuarios WHERE nome_parecido = ?1 LIMIT 2`).bind(nomeParecido(nome)).all<T>()
  return results.length === 1 ? results[0] : null
}

async function entrarNaConta(pedido: Request, env: Ambiente) {
  const { nome, chave } = await lerCorpo<{ nome?: unknown; chave?: unknown }>(pedido)
  if (!nomeValido(nome) || !chaveValida(chave)) throw new Falha(401, 'credenciais')

  const porEndereco = `erro:${enderecoDe(pedido)}`
  // as tentativas contam pelo nome parecido: mudar maiúsculas ou acentos não abre mais chances
  const porConta = `erro-conta:${nomeParecido(nome)}`
  if ((await tentativasFeitas(env, porEndereco)) >= ERROS_POR_ENDERECO || (await tentativasFeitas(env, porConta)) >= ERROS_POR_CONTA) {
    throw new Falha(429, 'muitas-tentativas')
  }

  const conta = await contaPeloNome<{ id: string; nome: string; sal: string; hash: string }>(env, nome, 'id, nome, sal, hash')
  if (!conta) await conferirSemConta(env, chave)
  if (!conta || !(await segredoConfere(env, chave, conta.sal, conta.hash))) {
    await somarTentativa(env, porEndereco, QUINZE_MINUTOS)
    await somarTentativa(env, porConta, QUINZE_MINUTOS)
    throw new Falha(401, 'credenciais')
  }
  return responder({ token: await criarSessao(env, conta.id), usuario: { id: conta.id, nome: conta.nome } })
}

/** Sem e-mail: quem perde a senha usa o código mostrado ao criar a conta, e recebe outro. */
async function recuperarConta(pedido: Request, env: Ambiente) {
  const { nome, codigo, chaveNova } = await lerCorpo<{ nome?: unknown; codigo?: unknown; chaveNova?: unknown }>(pedido)
  if (!nomeValido(nome) || typeof codigo !== 'string' || !chaveValida(chaveNova)) throw new Falha(401, 'credenciais')
  if ((await somarTentativa(env, `recuperar:${enderecoDe(pedido)}`, UMA_HORA)) > RECUPERACOES_POR_ENDERECO) throw new Falha(429, 'muitas-tentativas')

  const conta = await contaPeloNome<{ id: string; nome: string; sal_recuperacao: string; hash_recuperacao: string }>(env, nome, 'id, nome, sal_recuperacao, hash_recuperacao')
  const normalizado = codigoNormalizado(codigo)
  if (!conta) await conferirSemConta(env, normalizado)
  if (!conta || !(await segredoConfere(env, normalizado, conta.sal_recuperacao, conta.hash_recuperacao))) throw new Falha(401, 'credenciais')

  const senha = await protegerSegredo(env, chaveNova)
  const codigoRecuperacao = novoCodigoDeRecuperacao()
  const recuperacao = await protegerSegredo(env, codigoNormalizado(codigoRecuperacao))
  await env.DB.batch([
    env.DB.prepare('UPDATE usuarios SET sal = ?1, hash = ?2, sal_recuperacao = ?3, hash_recuperacao = ?4 WHERE id = ?5').bind(senha.sal, senha.hash, recuperacao.sal, recuperacao.hash, conta.id),
    env.DB.prepare('DELETE FROM sessoes WHERE usuario_id = ?1').bind(conta.id),
  ])
  return responder({ token: await criarSessao(env, conta.id), usuario: { id: conta.id, nome: conta.nome }, codigoRecuperacao })
}

async function excluirConta(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { chave } = await lerCorpo<{ chave?: unknown }>(pedido)
  if (!chaveValida(chave)) throw new Falha(401, 'credenciais')
  const conta = await env.DB.prepare('SELECT sal, hash FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ sal: string; hash: string }>()
  if (!conta || !(await segredoConfere(env, chave, conta.sal, conta.hash))) throw new Falha(401, 'credenciais')
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessoes WHERE usuario_id = ?1').bind(usuario.id),
    env.DB.prepare('DELETE FROM registros WHERE usuario_id = ?1').bind(usuario.id),
    env.DB.prepare('DELETE FROM amizades WHERE solicitante_id = ?1 OR destinatario_id = ?1').bind(usuario.id),
    env.DB.prepare('DELETE FROM fotos WHERE usuario_id = ?1').bind(usuario.id),
    env.DB.prepare('DELETE FROM conquistas WHERE usuario_id = ?1').bind(usuario.id),
    env.DB.prepare('DELETE FROM itens WHERE usuario_id = ?1').bind(usuario.id),
    env.DB.prepare('DELETE FROM vitorias_pagas WHERE usuario_id = ?1').bind(usuario.id),
    // na lista do adversário a partida continua, sem o nome de quem saiu
    env.DB.prepare("UPDATE salas SET brancas_nome = '—', brancas_id = NULL WHERE brancas_id = ?1").bind(usuario.id),
    env.DB.prepare("UPDATE salas SET pretas_nome = '—', pretas_id = NULL WHERE pretas_id = ?1").bind(usuario.id),
    env.DB.prepare('DELETE FROM salas WHERE criador_id = ?1 AND (brancas_id IS NULL OR pretas_id IS NULL)').bind(usuario.id),
    env.DB.prepare('UPDATE salas SET criador_id = COALESCE(brancas_id, pretas_id) WHERE criador_id = ?1').bind(usuario.id),
    env.DB.prepare('DELETE FROM usuarios WHERE id = ?1').bind(usuario.id),
  ])
  return responder({ ok: true })
}

// --- partidas salvas ---------------------------------------------------------------------
async function listarRegistros(pedido: Request, env: Ambiente, url: URL) {
  const usuario = await exigirUsuario(pedido, env)
  const desde = Number(url.searchParams.get('desde') ?? 0) || 0
  const { results } = await env.DB.prepare('SELECT store, dados, atualizado_em FROM registros WHERE usuario_id = ?1 AND atualizado_em > ?2 ORDER BY atualizado_em LIMIT ?3')
    .bind(usuario.id, desde, REGISTROS_POR_PAGINA)
    .all<{ store: string; dados: string; atualizado_em: number }>()
  return responder({
    registros: results.map((r) => ({ store: r.store, dados: JSON.parse(r.dados), atualizadoEm: r.atualizado_em })),
    fim: results.length < REGISTROS_POR_PAGINA,
  })
}

async function gravarRegistros(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { registros } = await lerCorpo<{ registros?: { store?: unknown; dados?: { id?: unknown } }[] }>(pedido)
  if (!Array.isArray(registros) || registros.length > MAXIMO_NO_LOTE) throw new Falha(422, 'lote-invalido')

  const agora = Date.now()
  const instrucoes = registros.map(({ store, dados }) => {
    const id = dados?.id
    const texto = JSON.stringify(dados)
    if (typeof store !== 'string' || !STORES.includes(store) || typeof id !== 'string' || !id || id.length > 200 || texto.length > MAXIMO_POR_REGISTRO) {
      throw new Falha(422, 'lote-invalido')
    }
    return env.DB.prepare(
      `INSERT INTO registros (usuario_id, store, id, dados, atualizado_em) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT(usuario_id, store, id) DO UPDATE SET dados = excluded.dados, atualizado_em = excluded.atualizado_em`,
    ).bind(usuario.id, store, id, texto, agora)
  })

  // contar custa uma leitura por registro: confere de vez em quando, o que basta pra segurar abuso
  if (Math.random() < 0.05) {
    const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM registros WHERE usuario_id = ?1').bind(usuario.id).first<{ n: number }>()
    if ((total?.n ?? 0) > MAXIMO_REGISTROS_POR_PESSOA) throw new Falha(507, 'limite-de-dados')
  }
  if (instrucoes.length > 0) await env.DB.batch(instrucoes)
  return responder({ gravados: instrucoes.length, atualizadoEm: agora })
}

// --- amigos ------------------------------------------------------------------------------
interface LinhaDeJogador {
  id_jogador: string
  nome: string
  avatar: string | null
  moldura: string | null
}

const jogadorPublico = (linha: LinhaDeJogador) => ({ idJogador: linha.id_jogador, nome: linha.nome, avatar: linha.avatar, moldura: linha.moldura })
const estaOnline = (vistoEm: number | null) => (vistoEm ?? 0) > Date.now() - ONLINE_MS

async function listarAmigos(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const [eu, ligacoes, chamadas, bloqueados] = await Promise.all([
    env.DB.prepare('SELECT id_jogador, codigo_convite FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ id_jogador: string; codigo_convite: string | null }>(),
    env.DB.prepare(
      `SELECT u.id, u.id_jogador, u.nome, u.avatar, u.moldura, u.visto_em, u.titulo, u.rating, u.partidas_ranqueadas, a.solicitante_id, a.status, a.criada_em, a.aceita_em, a.aceita_por
       FROM amizades a JOIN usuarios u ON u.id = CASE a.solicitante_id WHEN ?1 THEN a.destinatario_id ELSE a.solicitante_id END
       WHERE (a.solicitante_id = ?1 OR a.destinatario_id = ?1) AND (a.status = 'aceita' OR a.criada_em >= ?3)
       ORDER BY a.status = 'aceita' DESC, u.nome_parecido, u.nome LIMIT ?2`,
    )
      .bind(usuario.id, LIGACOES_NA_LISTA, Date.now() - PEDIDO_DE_AMIZADE_VALE_MS)
      .all<LinhaDeJogador & ComRating & { id: string; visto_em: number | null; titulo: string | null; solicitante_id: string; status: string; criada_em: number; aceita_em: number | null; aceita_por: string | null }>(),
    env.DB.prepare(
      `SELECT codigo, criador_id, brancas_id, ritmo FROM salas
       WHERE (brancas_id = ?1 OR pretas_id = ?1) AND status = 'aguardando' AND criador_id <> ?1 ORDER BY criada_em DESC LIMIT ?2`,
    )
      .bind(usuario.id, PARTIDAS_RECEBIDAS_NA_LISTA)
      .all<{ codigo: string; criador_id: string; brancas_id: string; ritmo: string | null }>(),
    env.DB.prepare(
      `SELECT u.id_jogador, u.nome, u.avatar, u.moldura FROM bloqueios b JOIN usuarios u ON u.id = b.bloqueado_id
       WHERE b.usuario_id = ?1 ORDER BY b.criado_em DESC LIMIT ?2`,
    )
      .bind(usuario.id, LIGACOES_NA_LISTA)
      .all<LinhaDeJogador>(),
  ])
  const amigos = ligacoes.results.filter((l) => l.status === 'aceita')
  const pendentes = ligacoes.results.filter((l) => l.status === 'pendente')
  // o pedido mostra até quando vale, pros dois lados
  const pedidoAberto = (l: (typeof pendentes)[number]) => ({ ...jogadorPublico(l), expiraEm: l.criada_em + PEDIDO_DE_AMIZADE_VALE_MS })
  return responder({
    meuId: eu?.id_jogador,
    meuConvite: eu?.codigo_convite ?? (await sortearConvite(env, usuario.id)),
    // só amigo aceito vê se a pessoa está com o jogo aberto, o título em uso e o rating das ranqueadas. `aceitouEm`: a
    // amizade que o outro fez valer na última semana (confirmou o meu pedido ou abriu o meu link), pra tela inicial avisar
    amigos: amigos.map((amigo) => ({
      ...jogadorPublico(amigo),
      online: estaOnline(amigo.visto_em),
      titulo: tituloValido(amigo.titulo),
      rating: ratingPublico(amigo),
      ...(amigo.aceita_em && amigo.aceita_em > Date.now() - ACEITE_AVISADO_POR_MS && amigo.aceita_por !== usuario.id ? { aceitouEm: amigo.aceita_em } : {}),
    })),
    convitesRecebidos: pendentes.filter((l) => l.solicitante_id !== usuario.id).map(pedidoAberto),
    convitesEnviados: pendentes.filter((l) => l.solicitante_id === usuario.id).map(pedidoAberto),
    // quem deixou de ser amigo não chama mais: a sala fica lá até expirar
    partidasRecebidas: chamadas.results.flatMap((s) => {
      const amigo = amigos.find((a) => a.id === s.criador_id)
      return amigo ? [{ ...jogadorPublico(amigo), codigo: s.codigo, minhaCor: s.brancas_id === usuario.id ? 'w' : 'b', ritmo: s.ritmo }] : []
    }),
    // quem a pessoa bloqueou: dá pra desbloquear na aba Amigos
    bloqueados: bloqueados.results.map(jogadorPublico),
  })
}

async function convidarAmigo(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { busca } = await lerCorpo<{ busca?: unknown }>(pedido)
  if (typeof busca !== 'string' || busca.length > 40) throw new Falha(422, 'busca-invalida')
  if ((await somarTentativa(env, `amigo:${usuario.id}`, UMA_HORA)) > CONVITES_DE_AMIZADE_POR_HORA) throw new Falha(429, 'muitas-tentativas')

  // pelo ID ou pelo nome, que precisa ser inteiro, pra busca não servir de lista de jogadores; um nome igual ao ID de
  // alguém perde pro ID. O nome vale exato ou, se só uma conta tiver aquele nome parecido, parecido (contaPeloNome)
  const colunas = 'id, id_jogador, nome, avatar, moldura'
  const alvo =
    (await env.DB.prepare(`SELECT ${colunas} FROM usuarios WHERE id_jogador = ?1`).bind(codigoNormalizado(busca)).first<LinhaDeJogador & { id: string }>()) ??
    (busca.trim() ? await contaPeloNome<LinhaDeJogador & { id: string }>(env, busca, colunas) : null)
  if (!alvo) throw new Falha(404, 'jogador-nao-encontrado')
  if (alvo.id === usuario.id) throw new Falha(422, 'voce-mesmo')
  // bloqueado (de qualquer lado): responde como se a pessoa não existisse, pra ninguém saber que foi bloqueado
  if (await bloqueadosEntreSi(env, usuario.id, alvo.id)) throw new Falha(404, 'jogador-nao-encontrado')

  const ligacao = await ligacaoEntre(env, usuario.id, alvo.id)
  if (ligacao?.status === 'aceita') throw new Falha(409, 'ja-amigos')
  if (ligacao?.solicitante_id === usuario.id) return responder({ ...jogadorPublico(alvo), status: 'pendente' })
  await exigirVaga(env, usuario.id)

  // o outro já tinha convidado: os dois querem, então aceitar é convidar de volta; quem convidou fica sabendo
  if (ligacao) {
    await aceitar(env, alvo.id, usuario.id, usuario.id)
    await avisarSemDemora(env, alvo.id, { tipo: 'amizade-aceita', amigo: usuario.nome })
    return responder({ ...jogadorPublico(alvo), status: 'aceita' })
  }
  await env.DB.prepare("INSERT INTO amizades (solicitante_id, destinatario_id, status, criada_em) VALUES (?1, ?2, 'pendente', ?3) ON CONFLICT DO NOTHING").bind(usuario.id, alvo.id, Date.now()).run()
  await avisarSemDemora(env, alvo.id, { tipo: 'pedido-amizade', amigo: usuario.nome })
  return responder({ ...jogadorPublico(alvo), status: 'pendente' }, 201)
}

/** A ligação entre os dois. O pedido vencido (30 dias sem resposta) que a limpeza diária ainda não apagou sai aqui, pra
 * um pedido novo poder entrar no lugar. */
async function ligacaoEntre(env: Ambiente, um: string, outro: string) {
  const ligacao = await env.DB.prepare(
    'SELECT solicitante_id, destinatario_id, status, criada_em FROM amizades WHERE (solicitante_id = ?1 AND destinatario_id = ?2) OR (solicitante_id = ?2 AND destinatario_id = ?1)',
  )
    .bind(um, outro)
    .first<{ solicitante_id: string; destinatario_id: string; status: string; criada_em: number }>()
  if (ligacao?.status !== 'pendente' || ligacao.criada_em >= Date.now() - PEDIDO_DE_AMIZADE_VALE_MS) return ligacao
  await env.DB.prepare("DELETE FROM amizades WHERE status = 'pendente' AND solicitante_id = ?1 AND destinatario_id = ?2").bind(ligacao.solicitante_id, ligacao.destinatario_id).run()
  return null
}

/** O pedido de `solicitante` pra `destinatario` vira amizade. `quemAceitou` fez valer: o outro é que recebe o aviso. */
const aceitar = (env: Ambiente, solicitante: string, destinatario: string, quemAceitou: string) =>
  env.DB.prepare("UPDATE amizades SET status = 'aceita', aceita_em = ?3, aceita_por = ?4 WHERE solicitante_id = ?1 AND destinatario_id = ?2")
    .bind(solicitante, destinatario, Date.now(), quemAceitou)
    .run()

/** Convites recebidos não contam: senão daria pra encher a lista de alguém e travar a conta dessa pessoa. Nem os
 * enviados vencidos, que a limpeza diária ainda vai apagar. */
async function exigirVaga(env: Ambiente, usuarioId: string) {
  const ocupados = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM amizades WHERE (solicitante_id = ?1 AND (status = 'aceita' OR criada_em >= ?2)) OR (destinatario_id = ?1 AND status = 'aceita')",
  )
    .bind(usuarioId, Date.now() - PEDIDO_DE_AMIZADE_VALE_MS)
    .first<{ n: number }>()
  if ((ocupados?.n ?? 0) >= MAXIMO_DE_AMIGOS) throw new Falha(409, 'muitos-amigos')
}

// --- convite por link e QR Code ------------------------------------------------------------
/** Sorteado na primeira vez que a pessoa abre a aba Amigos; se dois pedidos sortearem juntos, vale o que gravou primeiro. */
async function sortearConvite(env: Ambiente, usuarioId: string): Promise<string> {
  const [, lido] = await env.DB.batch([
    env.DB.prepare('UPDATE usuarios SET codigo_convite = ?1 WHERE id = ?2 AND codigo_convite IS NULL').bind(novoCodigo(TAMANHO_CONVITE), usuarioId),
    env.DB.prepare('SELECT codigo_convite FROM usuarios WHERE id = ?1').bind(usuarioId),
  ])
  return (lido.results[0] as { codigo_convite: string }).codigo_convite
}

const donoDoConvite = (env: Ambiente, codigo: string) =>
  env.DB.prepare('SELECT id, id_jogador, nome, avatar, moldura FROM usuarios WHERE codigo_convite = ?1').bind(codigo).first<LinhaDeJogador & { id: string }>()

/** Quem convidou, pra tela mostrar o nome antes de a pessoa entrar na conta. */
async function verConvite(pedido: Request, env: Ambiente, codigo: string) {
  if ((await somarTentativa(env, `convite:${enderecoDe(pedido)}`, UMA_HORA)) > CONSULTAS_DE_CONVITE_POR_HORA) throw new Falha(429, 'muitas-tentativas')
  const dono = await donoDoConvite(env, codigo)
  if (!dono) throw new Falha(404, 'convite-nao-encontrado')
  return responder(jogadorPublico(dono))
}

/**
 * Quem abriu o link (ou leu o QR Code) recebe o pedido de amizade do dono do código, e confirma ou recusa na aba
 * Amigos. Se essa pessoa já tinha convidado o dono, os dois querem: a amizade fica aceita na hora.
 */
async function receberConvite(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { codigo } = await lerCorpo<{ codigo?: unknown }>(pedido)
  if (!conviteValido(codigo)) throw new Falha(422, 'convite-invalido')
  if ((await somarTentativa(env, `amigo:${usuario.id}`, UMA_HORA)) > CONVITES_DE_AMIZADE_POR_HORA) throw new Falha(429, 'muitas-tentativas')
  const dono = await donoDoConvite(env, codigo)
  if (!dono) throw new Falha(404, 'convite-nao-encontrado')
  if (dono.id === usuario.id) throw new Falha(422, 'voce-mesmo')
  if (await bloqueadosEntreSi(env, usuario.id, dono.id)) throw new Falha(404, 'convite-nao-encontrado')

  const ligacao = await ligacaoEntre(env, usuario.id, dono.id)
  if (ligacao?.status === 'aceita') throw new Falha(409, 'ja-amigos')
  // quem abriu o link já tinha convidado o dono: vira amizade, e o dono fica sabendo
  if (ligacao?.solicitante_id === usuario.id) {
    await aceitar(env, usuario.id, dono.id, usuario.id)
    await avisarSemDemora(env, dono.id, { tipo: 'amizade-aceita', amigo: usuario.nome })
    return responder({ ...jogadorPublico(dono), status: 'aceita' })
  }
  if (ligacao) return responder({ ...jogadorPublico(dono), status: 'pendente' })
  // o pedido sai em nome do dono do link: conta na lista dele
  await exigirVaga(env, dono.id)
  await env.DB.prepare("INSERT INTO amizades (solicitante_id, destinatario_id, status, criada_em) VALUES (?1, ?2, 'pendente', ?3) ON CONFLICT DO NOTHING").bind(dono.id, usuario.id, Date.now()).run()
  return responder({ ...jogadorPublico(dono), status: 'pendente' }, 201)
}

/**
 * Um link novo no lugar do de agora (pedido do usuário, 5/12: o link que vaza, num grupo grande, deixa qualquer um virar
 * amigo só confirmando). O antigo e o QR Code dele deixam de valer na hora; os pedidos que ele já fez continuam, e dá
 * pra cancelar cada um em Convites enviados.
 */
async function trocarConvite(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  if ((await somarTentativa(env, `troca-convite:${usuario.id}`, UMA_HORA)) > TROCAS_DE_CONVITE_POR_HORA) throw new Falha(429, 'muitas-tentativas')
  const codigo = novoCodigo(TAMANHO_CONVITE)
  await env.DB.prepare('UPDATE usuarios SET codigo_convite = ?1 WHERE id = ?2').bind(codigo, usuario.id).run()
  return responder({ meuConvite: codigo })
}

/** Remover um amigo, recusar um convite recebido e cancelar um enviado são a mesma coisa: a ligação some. */
async function removerAmigo(pedido: Request, env: Ambiente, idJogador: string) {
  const usuario = await exigirUsuario(pedido, env)
  await env.DB.prepare(
    `DELETE FROM amizades WHERE (solicitante_id = ?1 AND destinatario_id = (SELECT id FROM usuarios WHERE id_jogador = ?2))
       OR (destinatario_id = ?1 AND solicitante_id = (SELECT id FROM usuarios WHERE id_jogador = ?2))`,
  )
    .bind(usuario.id, idJogador)
    .run()
  return responder({ ok: true })
}

/** Só amizade aceita chega aqui: é o que protege o perfil e as partidas amistosas. */
function amigoPeloId(env: Ambiente, usuarioId: string, idJogador: string) {
  return env.DB.prepare(
    `SELECT u.id, u.id_jogador, u.nome, u.avatar, u.moldura, u.criado_em, u.visto_em, u.progresso, u.titulo, u.rating, u.partidas_ranqueadas FROM usuarios u
     JOIN amizades a ON a.status = 'aceita' AND ((a.solicitante_id = ?1 AND a.destinatario_id = u.id) OR (a.destinatario_id = ?1 AND a.solicitante_id = u.id))
     WHERE u.id_jogador = ?2`,
  )
    .bind(usuarioId, idJogador)
    .first<LinhaDeJogador & { id: string; criado_em: number; visto_em: number | null; progresso: string | null; titulo: string | null } & ComRating>()
}

/** O rating da conta (o de começo, sem partida ranqueada) e quantas ranqueadas ela jogou. */
type ComRating = { rating: number; partidas_ranqueadas: number }
const ratingPublico = (linha: ComRating) => ({ valor: linha.rating, partidas: linha.partidas_ranqueadas })

const RETROSPECTO = `SELECT COUNT(*) AS partidas, COALESCE(SUM(resultado = 'empate'), 0) AS empates,
  COALESCE(SUM((resultado = 'brancas' AND brancas_id = ?1) OR (resultado = 'pretas' AND pretas_id = ?1)), 0) AS vitorias
  FROM salas WHERE status = 'fim' AND (brancas_id = ?1 OR pretas_id = ?1)`

type Retrospecto = { partidas: number; empates: number; vitorias: number }
const comDerrotas = (r: Retrospecto | null) => {
  const { partidas, empates, vitorias } = r ?? { partidas: 0, empates: 0, vitorias: 0 }
  return { partidas, vitorias, derrotas: partidas - vitorias - empates, empates }
}

async function verPerfil(pedido: Request, env: Ambiente, idJogador: string) {
  const usuario = await exigirUsuario(pedido, env)
  const amigo = await amigoPeloId(env, usuario.id, idJogador)
  if (!amigo) throw new Falha(403, 'nao-e-amigo')
  const [geral, entreVoces, recebidas, convites] = await Promise.all([
    env.DB.prepare(RETROSPECTO).bind(amigo.id).first<Retrospecto>(),
    env.DB.prepare(`${RETROSPECTO} AND (brancas_id = ?2 OR pretas_id = ?2)`).bind(amigo.id, usuario.id).first<Retrospecto>(),
    env.DB.prepare('SELECT conquista FROM conquistas WHERE usuario_id = ?1').bind(amigo.id).all<{ conquista: string }>(),
    convitesAceitos(env, amigo.id),
  ])
  return responder({
    ...jogadorPublico(amigo),
    online: estaOnline(amigo.visto_em),
    titulo: tituloValido(amigo.titulo),
    desde: amigo.criado_em,
    geral: comDerrotas(geral),
    entreVoces: comDerrotas(entreVoces),
    conquistas: { recebidas: recebidas.results.map((r) => r.conquista), contagem: { ...lerProgresso(amigo.progresso), convites } },
    rating: ratingPublico(amigo),
  })
}

// --- presença ----------------------------------------------------------------------------
/** O jogo está aberto e à vista nesse aparelho. */
async function marcarPresenca(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const agora = Date.now()
  // `aberto_em` fica (o `visto_em` volta a 0 ao sair): é por ele que o chamado pra jogar sabe há quanto tempo (chamados.ts)
  await env.DB.prepare('UPDATE usuarios SET visto_em = ?1, aberto_em = ?1 WHERE id = ?2 AND (visto_em IS NULL OR visto_em < ?3)').bind(agora, usuario.id, agora - PRESENCA_GRAVA_MS).run()
  return responder({ ok: true })
}

/** O aparelho saiu do jogo. Vem pelo sendBeacon, que não manda cabeçalho: o token vem no corpo. */
async function sairDaPresenca(pedido: Request, env: Ambiente) {
  const { token } = await lerCorpo<{ token?: unknown }>(pedido)
  const usuario = await usuarioDoToken(env, typeof token === 'string' ? token : null)
  if (!usuario) throw new Falha(401, 'sessao')
  await env.DB.prepare('UPDATE usuarios SET visto_em = 0, aberto_em = ?2 WHERE id = ?1').bind(usuario.id, Date.now()).run()
  return responder({ ok: true })
}

// --- perfil ------------------------------------------------------------------------------
async function lerMeuPerfil(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const [eu, geral, itens, recebidas] = await Promise.all([
    env.DB.prepare('SELECT id_jogador, nome, avatar, moldura, criado_em, tudo_liberado, personalizacao, titulo, rating, partidas_ranqueadas, termos_versao FROM usuarios WHERE id = ?1')
      .bind(usuario.id)
      .first<LinhaDeJogador & { criado_em: number; tudo_liberado: number; personalizacao: string | null; titulo: string | null; termos_versao: string | null } & ComRating>(),
    env.DB.prepare(RETROSPECTO).bind(usuario.id).first<Retrospecto>(),
    env.DB.prepare('SELECT item, preco FROM itens WHERE usuario_id = ?1').bind(usuario.id).all<ItemComprado>(),
    env.DB.prepare('SELECT conquista FROM conquistas WHERE usuario_id = ?1').bind(usuario.id).all<{ conquista: string }>(),
  ])
  if (!eu) throw new Falha(401, 'sessao')
  return responder({
    ...jogadorPublico(eu),
    desde: eu.criado_em,
    geral: comDerrotas(geral),
    tudoLiberado: eu.tudo_liberado === 1,
    // `personalizacao`, a das brancas, fica pro site antigo que ainda estiver aberto, de um bloco só
    ...personalizacaoNaResposta(lerPersonalizacao(eu.personalizacao)),
    ...itensComprados(itens.results),
    conquistas: recebidas.results.map((c) => c.conquista),
    titulo: tituloValido(eu.titulo),
    rating: ratingPublico(eu),
    // a versão dos termos que a conta aceitou (null: nunca, a conta é de antes): a tela inicial avisa quando é outra
    termos: eu.termos_versao,
  })
}

// --- personalização das peças ------------------------------------------------------------
// brancas e pretas em blocos separados: vestimentas.ts

/** O que a parte aceita naquela peça; a primeira opção é a de sempre. Só o cavalo tem montaria, e só quem tem
 * habilidade especial tem a parte 'golpe'. */
function opcoesDaParte(peca: string, parte: string): string[] | undefined {
  if (!personalizacao.pecas.includes(peca)) return undefined
  if (Object.hasOwn(personalizacao.corpo, parte)) return personalizacao.corpo[parte as keyof typeof personalizacao.corpo]
  if (parte === 'arma' && Object.hasOwn(personalizacao.armas, peca)) return personalizacao.armas[peca as keyof typeof personalizacao.armas]
  // os três blocos de habilidade têm as mesmas opções
  if (/^golpe[23]?$/.test(parte) && Object.hasOwn(personalizacao.habilidades, peca)) return personalizacao.habilidades[peca as keyof typeof personalizacao.habilidades]
  if (peca === 'n' && Object.hasOwn(personalizacao.montaria, parte)) return personalizacao.montaria[parte as keyof typeof personalizacao.montaria]
  return undefined
}

/** Equipamentos que saem por conquista: valem pra toda peça que usa aquela parte. */
const POR_CONQUISTA = personalizacao.itens as Record<string, { conquista: string; antigas?: string[] }>
/** As conquistas que liberam o item: a de agora e as que saíram do catálogo (quem as recebeu continua com ele). */
const conquistasDoItem = (item: string): string[] => (Object.hasOwn(POR_CONQUISTA, item) ? [POR_CONQUISTA[item].conquista, ...(POR_CONQUISTA[item].antigas ?? [])] : [])
/** Recebeu alguma das conquistas. */
const temAlguma = (env: Ambiente, usuarioId: string, conquistas: string[]) =>
  env.DB.prepare(`SELECT 1 AS sim FROM conquistas WHERE usuario_id = ?1 AND conquista IN (${conquistas.map((_, i) => `?${i + 2}`).join(', ')})`)
    .bind(usuarioId, ...conquistas)
    .first()
/** O que cada peça compra na Loja, com o preço em óticoins: a compra vale só pra aquela peça (as armas, as habilidades
 * e a montaria). O que não está nem aqui, nem em ARMADURAS, nem em POR_CONQUISTA é livre. */
const NA_LOJA = personalizacao.loja as Record<string, Record<string, number>>
/** As armaduras (cabeça, ombros, mãos, peito, calça e botas): uma compra vale pras seis peças (pedido do usuário, 15/12),
 * item 'todas:parte:opção'. A compra antiga, de uma peça só ('p:cabeca:elmo'), continua valendo: a migração 0025 a
 * estendeu às seis. */
const ARMADURAS = personalizacao.armaduras as Record<string, number>
/** As habilidades de qualquer peça (o Ás, pedido do usuário, 18/12): como as armaduras, uma compra vale pras seis, item
 * 'todas:golpe:opção'. */
const HABILIDADES_DE_TODAS = personalizacao.habilidadesDeTodas as Record<string, number>
/** O que se compra uma vez pras seis peças, pela parte do catálogo ('cabeca:elmo', 'golpe:as'). */
function precoPraTodas(doCatalogo: string): number | undefined {
  if (Object.hasOwn(ARMADURAS, doCatalogo)) return ARMADURAS[doCatalogo]
  const [parte, opcao] = doCatalogo.split(':')
  return parte === 'golpe' && Object.hasOwn(HABILIDADES_DE_TODAS, opcao) ? HABILIDADES_DE_TODAS[opcao] : undefined
}

/** Os blocos de habilidade (o 1º é grátis): o 2º e o 3º se compram uma vez por peça, em toda peça que tem alguma habilidade
 * (pedido do usuário, 29/11: os três blocos do peão nas outras peças). Antes, só quando ela tinha habilidades pra eles. */
const PRECO_DO_BLOCO = personalizacao.blocosDeHabilidade as Record<string, number>

function precoNaLoja(peca: string, parte: string, opcao: string): number | undefined {
  if (peca === 'todas') return precoPraTodas(`${parte}:${opcao}`)
  if (parte === 'bloco') {
    const habilidades = Object.hasOwn(personalizacao.habilidades, peca) ? personalizacao.habilidades[peca as keyof typeof personalizacao.habilidades] : []
    const quantas = habilidades.filter((id) => id !== 'nenhuma').length
    return Object.hasOwn(PRECO_DO_BLOCO, opcao) && quantas > 0 ? PRECO_DO_BLOCO[opcao] : undefined
  }
  const daPeca = Object.hasOwn(NA_LOJA, peca) ? NA_LOJA[peca] : undefined
  return daPeca && Object.hasOwn(daPeca, `${parte}:${opcao}`) ? daPeca[`${parte}:${opcao}`] : undefined
}

const personalizacaoNaResposta = (porCor: PersonalizacaoPorCor) => ({ personalizacao: porCor.w, personalizacaoPorCor: porCor })

/** Livre, liberado pela conquista ou comprado; a conta com tudo liberado usa tudo. Guarda só o que foge do padrão. A
 * escolha vale pra cor pedida (`cor`); sem ela (o site antigo, de um bloco só), pras duas. */
async function mudarPersonalizacao(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { peca, parte, opcao, cor } = await lerCorpo<{ peca?: unknown; parte?: unknown; opcao?: unknown; cor?: unknown }>(pedido)
  const opcoes = typeof peca === 'string' && typeof parte === 'string' ? opcoesDaParte(peca, parte) : undefined
  if (!opcoes || typeof opcao !== 'string' || !opcoes.includes(opcao)) throw new Falha(422, 'opcao-invalida')
  if (cor !== undefined && cor !== 'w' && cor !== 'b') throw new Falha(422, 'opcao-invalida')
  const conta = await env.DB.prepare('SELECT tudo_liberado, personalizacao FROM usuarios WHERE id = ?1')
    .bind(usuario.id)
    .first<{ tudo_liberado: number; personalizacao: string | null }>()
  if (!conta) throw new Falha(401, 'sessao')
  // os blocos de habilidade: a habilidade é a mesma em qualquer bloco, e o 2º e o 3º só pra quem comprou o bloco
  const bloco = /^golpe([23])$/.exec(parte as string)?.[1]
  if (conta.tudo_liberado !== 1 && bloco && opcao !== opcoes[0]) {
    const temOBloco = await env.DB.prepare('SELECT 1 AS sim FROM itens WHERE usuario_id = ?1 AND item = ?2').bind(usuario.id, `${peca}:bloco:${bloco}`).first()
    if (!temOBloco) throw new Falha(403, 'bloco-bloqueado')
  }
  if (conta.tudo_liberado !== 1) {
    const doCatalogo = `${bloco ? 'golpe' : parte}:${opcao}`
    // a armadura e a habilidade de qualquer peça (o Ás) se compram pras seis
    const praTodas = precoPraTodas(doCatalogo) !== undefined
    // a habilidade num bloco é a da parte 'golpe' (antes, no 2º e no 3º bloco, a habilidade não era conferida)
    const vendida = praTodas || precoNaLoja(peca as string, bloco ? 'golpe' : (parte as string), opcao) !== undefined
    const conquistas = conquistasDoItem(doCatalogo)
    // vale a compra pras seis ('todas:') ou, na armadura de antes da 0025, a só desta peça
    const compras = praTodas ? [`todas:${doCatalogo}`, `${peca}:${doCatalogo}`] : [`${peca}:${doCatalogo}`]
    // a arma vendida na Loja também sai pela conquista dela: vale qualquer um dos dois
    if (vendida || conquistas.length) {
      const [comprada, pelaConquista] = await Promise.all([
        vendida
          ? env.DB.prepare(`SELECT 1 AS sim FROM itens WHERE usuario_id = ?1 AND item IN (${compras.map((_, i) => `?${i + 2}`).join(', ')})`)
              .bind(usuario.id, ...compras)
              .first()
          : null,
        conquistas.length ? temAlguma(env, usuario.id, conquistas) : null,
      ])
      if (!comprada && !pelaConquista) throw new Falha(403, 'item-bloqueado')
    }
  }

  const porCor = lerPersonalizacao(conta.personalizacao)
  const cores: Cor[] = cor === 'w' || cor === 'b' ? [cor] : ['w', 'b']
  for (const daCor of cores) {
    const atual = porCor[daCor]
    const daPeca = { ...atual[peca as string] }
    if (opcao === opcoes[0]) delete daPeca[parte as string]
    else daPeca[parte as string] = opcao
    // a habilidade escolhida num bloco sai do outro em que estava: a mesma não fica em dois
    if (/^golpe[23]?$/.test(parte as string) && opcao !== opcoes[0]) {
      for (const outro of ['golpe', 'golpe2', 'golpe3']) if (outro !== parte && daPeca[outro] === opcao) delete daPeca[outro]
    }
    if (Object.keys(daPeca).length > 0) atual[peca as string] = daPeca
    else delete atual[peca as string]
  }
  await env.DB.prepare('UPDATE usuarios SET personalizacao = ?1 WHERE id = ?2').bind(gravarPersonalizacao(porCor), usuario.id).run()
  return responder(personalizacaoNaResposta(porCor))
}

/** Escolher um avatar do jogo apaga a foto: ela não fica guardada à toa. As molduras, por enquanto, só pra conta com
 * tudo liberado; tirar a moldura qualquer um pode. */
async function mudarAparencia(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { avatar, moldura } = await lerCorpo<{ avatar?: unknown; moldura?: unknown }>(pedido)
  if (avatar !== undefined && !aparencia.avatares.includes(avatar as string)) throw new Falha(422, 'avatar-invalido')
  if (moldura !== undefined && !aparencia.molduras.includes(moldura as string)) throw new Falha(422, 'moldura-invalida')
  if (moldura !== undefined && moldura !== 'nenhuma') {
    const conta = await env.DB.prepare('SELECT tudo_liberado FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ tudo_liberado: number }>()
    if (conta?.tudo_liberado !== 1) throw new Falha(403, 'moldura-bloqueada')
  }
  const instrucoes = []
  if (moldura !== undefined) instrucoes.push(env.DB.prepare('UPDATE usuarios SET moldura = ?1 WHERE id = ?2').bind(moldura, usuario.id))
  if (avatar !== undefined) {
    instrucoes.push(env.DB.prepare('UPDATE usuarios SET avatar = ?1 WHERE id = ?2').bind(avatar, usuario.id))
    instrucoes.push(env.DB.prepare('DELETE FROM fotos WHERE usuario_id = ?1').bind(usuario.id))
  }
  if (instrucoes.length > 0) await env.DB.batch(instrucoes)
  return responder({ ok: true })
}

// --- títulos ------------------------------------------------------------------------------
// (o catálogo e a conferência ficam em titulos.ts, que a sala também usa)
async function mudarTitulo(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { titulo } = await lerCorpo<{ titulo?: unknown }>(pedido)
  if (titulo !== null && (typeof titulo !== 'string' || !TITULOS.has(titulo))) throw new Falha(422, 'titulo-invalido')
  if (titulo !== null) {
    const pedidas = TITULOS.get(titulo) ?? []
    const [conta, recebidas] = await Promise.all([
      env.DB.prepare('SELECT tudo_liberado FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ tudo_liberado: number }>(),
      env.DB.prepare('SELECT conquista FROM conquistas WHERE usuario_id = ?1').bind(usuario.id).all<{ conquista: string }>(),
    ])
    const tem = new Set(recebidas.results.map((r) => r.conquista))
    if (conta?.tudo_liberado !== 1 && !pedidas.every((c) => tem.has(c))) throw new Falha(403, 'titulo-bloqueado')
  }
  await env.DB.prepare('UPDATE usuarios SET titulo = ?1 WHERE id = ?2').bind(titulo, usuario.id).run()
  return responder({ titulo })
}

/** O site reduz a foto e manda só JPEG (`/9j/` é como o início do arquivo sai em base64): fora isso nada é aceito. */
async function enviarFoto(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { foto } = await lerCorpo<{ foto?: unknown }>(pedido)
  if (typeof foto !== 'string' || foto.length > MAXIMO_FOTO_BASE64 || !foto.startsWith('/9j/') || !/^[A-Za-z0-9+/]+={0,2}$/.test(foto)) throw new Falha(422, 'foto-invalida')
  if ((await somarTentativa(env, `foto:${usuario.id}`, UMA_HORA)) > FOTOS_POR_HORA) throw new Falha(429, 'muitas-tentativas')

  const agora = Date.now()
  const avatar = `foto:${agora}`
  await env.DB.batch([
    env.DB.prepare('INSERT INTO fotos (usuario_id, dados, atualizada_em) VALUES (?1, ?2, ?3) ON CONFLICT(usuario_id) DO UPDATE SET dados = excluded.dados, atualizada_em = excluded.atualizada_em').bind(usuario.id, foto, agora),
    env.DB.prepare('UPDATE usuarios SET avatar = ?1 WHERE id = ?2').bind(avatar, usuario.id),
  ])
  return responder({ avatar })
}

/** Uma `<img>` não manda sessão: a foto é aberta pra quem tem o ID. A versão na URL é que vence o cache. */
async function verFoto(env: Ambiente, idJogador: string) {
  const foto = await env.DB.prepare('SELECT f.dados FROM fotos f JOIN usuarios u ON u.id = f.usuario_id WHERE u.id_jogador = ?1').bind(idJogador).first<{ dados: string }>()
  if (!foto) throw new Falha(404, 'sem-foto')
  return new Response(deBase64(foto.dados), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': `public, max-age=${FOTO_NO_CACHE_S}`, 'X-Content-Type-Options': 'nosniff' },
  })
}

// --- loja ---------------------------------------------------------------------------------
interface ItemComprado {
  item: string
  preco: number | null
}

/** Os itens comprados e o preço pago em cada um (pedido do usuário, 30/11: ver o preço depois de comprar). As compras de
 * antes da migração 0018 não têm o preço guardado: ficam de fora de `pagos`, e o aparelho mostra o preço de hoje. */
function itensComprados(linhas: ItemComprado[]) {
  const pagos: Record<string, number> = {}
  for (const { item, preco } of linhas) if (typeof preco === 'number') pagos[item] = preco
  return { itens: linhas.map((i) => i.item), pagos }
}

/** Compra um equipamento com óticoins: o item é 'peça:parte:opção', como 'p:arma:katana', ou, nas armaduras, que valem
 * pras seis peças, 'todas:parte:opção', como 'todas:cabeca:elmo'. Quem já tem não paga de novo. */
async function comprarItem(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { item } = await lerCorpo<{ item?: unknown }>(pedido)
  const [peca, parte, opcao] = typeof item === 'string' ? item.split(':') : []
  const preco = peca && parte && opcao && item === `${peca}:${parte}:${opcao}` ? precoNaLoja(peca, parte, opcao) : undefined
  if (preco === undefined) throw new Falha(422, 'item-invalido')
  const jaTem = async () => Boolean(await env.DB.prepare('SELECT 1 AS sim FROM itens WHERE usuario_id = ?1 AND item = ?2').bind(usuario.id, item).first())
  if (await jaTem()) throw new Falha(409, 'ja-tem')
  // o 3º bloco de habilidade pede o 2º antes
  if (parte === 'bloco' && Number(opcao) > 2 && !(await env.DB.prepare('SELECT 1 AS sim FROM itens WHERE usuario_id = ?1 AND item = ?2').bind(usuario.id, `${peca}:bloco:${Number(opcao) - 1}`).first())) {
    throw new Falha(409, 'falta-o-bloco-anterior')
  }
  // a arma que já saiu pela conquista não precisa ser comprada
  const conquistas = conquistasDoItem(`${parte}:${opcao}`)
  if (conquistas.length && (await temAlguma(env, usuario.id, conquistas))) {
    throw new Falha(409, 'ja-tem')
  }

  // o item só entra se havia saldo, e a moeda só sai se o item entrou: as duas coisas na mesma transação
  const [entrada] = await env.DB.batch([
    env.DB.prepare('INSERT INTO itens (usuario_id, item, comprado_em, preco) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT oticoins FROM usuarios WHERE id = ?1) >= ?4 ON CONFLICT DO NOTHING').bind(
      usuario.id,
      item,
      Date.now(),
      preco,
    ),
    env.DB.prepare('UPDATE usuarios SET oticoins = oticoins - ?1 * changes() WHERE id = ?2').bind(preco, usuario.id),
  ])
  if (!entrada.meta.changes) {
    // ou faltou saldo, ou outro pedido comprou o mesmo item no meio tempo
    const tem = await jaTem()
    throw new Falha(tem ? 409 : 402, tem ? 'ja-tem' : 'saldo-insuficiente')
  }
  const [conta, itens] = await Promise.all([
    env.DB.prepare('SELECT oticoins FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ oticoins: number }>(),
    env.DB.prepare('SELECT item, preco FROM itens WHERE usuario_id = ?1').bind(usuario.id).all<ItemComprado>(),
  ])
  return responder({ oticoins: conta?.oticoins ?? 0, ...itensComprados(itens.results) })
}

// --- conquistas e óticoins --------------------------------------------------------------
const CONQUISTAS_POR_ID = new Map(conquistas.conquistas.map((c) => [c.id, c]))

/** Amigos que a pessoa convidou e que aceitaram: é o que vale nas conquistas de convite. */
const convitesAceitos = async (env: Ambiente, usuarioId: string) =>
  (await env.DB.prepare("SELECT COUNT(*) AS n FROM amizades WHERE solicitante_id = ?1 AND status = 'aceita'").bind(usuarioId).first<{ n: number }>())?.n ?? 0

/** O que o aparelho conta nas partidas; os convites aceitos, o servidor conta. */
const MEDIDAS_DO_APARELHO = [...new Set(conquistas.conquistas.map((c) => c.medida))].filter((medida) => medida !== 'convites')

function lerProgresso(texto: string | null): Record<string, number> {
  let lido: Record<string, unknown> = {}
  try {
    lido = JSON.parse(texto ?? '{}') as Record<string, unknown>
  } catch {
    // progresso estragado vale zero
  }
  return Object.fromEntries(MEDIDAS_DO_APARELHO.map((medida) => [medida, Number.isInteger(lido[medida]) ? (lido[medida] as number) : 0]))
}

/**
 * O progresso contado no aparelho, pros amigos verem no perfil. Fica sempre o maior de cada medida: um aparelho novo
 * que ainda não baixou todas as partidas não apaga o que já foi contado. Só grava quando muda.
 */
async function guardarProgresso(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { contagem } = await lerCorpo<{ contagem?: unknown }>(pedido)
  if (!contagem || typeof contagem !== 'object' || Array.isArray(contagem)) throw new Falha(422, 'progresso-invalido')
  const enviada = contagem as Record<string, unknown>
  const valida = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= MAXIMO_NA_CONTAGEM
  if (Object.keys(enviada).length !== MEDIDAS_DO_APARELHO.length || !MEDIDAS_DO_APARELHO.every((medida) => valida(enviada[medida]))) throw new Falha(422, 'progresso-invalido')

  const conta = await env.DB.prepare('SELECT progresso FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ progresso: string | null }>()
  const antes = lerProgresso(conta?.progresso ?? null)
  const depois = Object.fromEntries(MEDIDAS_DO_APARELHO.map((medida) => [medida, Math.max(antes[medida], enviada[medida] as number)]))
  const texto = JSON.stringify(depois)
  if (texto !== conta?.progresso) await env.DB.prepare('UPDATE usuarios SET progresso = ?1 WHERE id = ?2').bind(texto, usuario.id).run()
  return responder({ contagem: depois })
}

/** Vitória contra a máquina paga pela dificuldade em que foi jogada (no modo normal e na blitz, igual). */
const PREMIO_DA_VITORIA: Record<string, number> = { facil: 1, intermediario: 2, dificil: 5, mestre: 7 }
/** Recompensas de óticoins por vitória que uma conta recebe em 60 minutos, somando todos os modos. */
const RECOMPENSAS_POR_HORA = 3
const VITORIAS_POR_PEDIDO = 20

/** Quando entraram as recompensas pagas na última hora (as vitórias sem prêmio, de valor 0, não contam). */
async function recompensasNaHora(env: Ambiente, usuarioId: string, agora: number): Promise<number[]> {
  const linhas = await env.DB.prepare('SELECT paga_em FROM vitorias_pagas WHERE usuario_id = ?1 AND paga_em > ?2 AND oticoins > 0 ORDER BY paga_em')
    .bind(usuarioId, agora - UMA_HORA)
    .all<{ paga_em: number }>()
  return linhas.results.map((l) => l.paga_em)
}

/**
 * Paga as vitórias contra a máquina que o aparelho manda, cada partida uma vez só. O servidor confere a partida salva
 * na conta: terminada, vencida por quem joga e com a dificuldade dela. Como nas conquistas, confia no que o aparelho
 * salvou (refazer a partida não cabe nos 10 ms).
 *
 * No máximo 3 recompensas por hora, em qualquer modo: a vitória que chega com as 3 vagas da hora já usadas fica
 * registrada sem prêmio (valor 0) e não paga depois. A hora que conta é a da vitória (`paga_em`): a de agora, e na que
 * começou sem internet (com bilhete de reserva, `conferirReserva`), a hora em que ela terminou. Assim as vitórias
 * jogadas sem conexão em horas diferentes, que chegam juntas quando a internet volta, pagam como pagariam online; a vaga
 * é conferida na hora anterior e na seguinte à dela. Cada vitória vai num lote só, que é uma transação: o recibo pago
 * só entra se a conta ainda tem vaga (contada dentro do próprio lote, então dois pedidos juntos não passam do teto), a
 * moeda só entra se o recibo entrou, e o recibo sem prêmio só entra se o pago não entrou.
 */
async function receberVitorias(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { partidas } = await lerCorpo<{ partidas?: unknown }>(pedido)
  if (!Array.isArray(partidas) || partidas.length === 0 || partidas.length > VITORIAS_POR_PEDIDO || !partidas.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 64)) {
    throw new Falha(422, 'partidas-invalidas')
  }
  const ids = [...new Set(partidas as string[])]
  const lista = ids.map((_, i) => `?${i + 2}`).join(', ')
  const salvas = await env.DB.prepare(
    `SELECT r.id, r.dados, b.criado_em, b.dificuldade AS bilhete_dificuldade, b.ritmo AS bilhete_ritmo FROM registros r
     LEFT JOIN bilhetes b ON b.usuario_id = r.usuario_id AND b.partida_id = r.id
     WHERE r.usuario_id = ?1 AND r.store = 'xadrezPartidas' AND r.id IN (${lista})`,
  )
    .bind(usuario.id, ...ids)
    .all<{ id: string; dados: string; criado_em: number | null; bilhete_dificuldade: string | null; bilhete_ritmo: string | null }>()
  const agora = Date.now()
  /** `quando`: a hora em que a vitória conta no teto da hora. */
  const candidatas: { id: string; dificuldade: string; valor: number; quando: number }[] = []
  // ganhas, mas que não conferem com o bilhete e a posição final: ficam com recibo sem prêmio e não voltam
  const invalidas: { id: string; dificuldade: string }[] = []
  for (const salva of salvas.results) {
    let partida: PartidaGravada
    try {
      partida = JSON.parse(salva.dados)
    } catch {
      continue
    }
    const venceu = partida.status === 'FINALIZADA' && typeof partida.resultado === 'string' && partida.resultado.startsWith('Você venceu') && !partida.demonstracao
    const dificuldade = typeof partida.dificuldade === 'string' && Object.hasOwn(PREMIO_DA_VITORIA, partida.dificuldade) ? partida.dificuldade : null
    if (!venceu || !dificuldade) continue
    const bilhete = salva.criado_em !== null && salva.bilhete_dificuldade ? { criado_em: salva.criado_em, dificuldade: salva.bilhete_dificuldade, ritmo: salva.bilhete_ritmo } : null
    // sem o bilhete do começo: a partida começou sem internet e pode ter usado um bilhete de reserva
    const quando = bilhete ? (vitoriaConfere(partida, bilhete, agora) ? agora : null) : await conferirReserva(env, usuario.id, salva.id, partida, agora)
    if (quando !== null) candidatas.push({ id: salva.id, dificuldade, valor: PREMIO_DA_VITORIA[dificuldade], quando })
    else invalidas.push({ id: salva.id, dificuldade })
  }
  if (invalidas.length) {
    await env.DB.batch(
      invalidas.map(({ id, dificuldade }) =>
        env.DB.prepare('INSERT INTO vitorias_pagas (usuario_id, partida_id, dificuldade, oticoins, paga_em) VALUES (?1, ?2, ?3, 0, ?4) ON CONFLICT DO NOTHING').bind(usuario.id, id, dificuldade, agora),
      ),
    )
  }
  // na ordem em que o aparelho mandou (a mais antiga primeiro): é ela que fica com a vaga da hora
  candidatas.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
  const pagas: { id: string; oticoins: number }[] = []
  const semPremio: string[] = []
  if (candidatas.length) {
    const resultados = await env.DB.batch(
      candidatas.flatMap(({ id, dificuldade, valor, quando }) => [
        // a vaga: menos de 3 recompensas na hora antes da vitória e na hora depois dela (as que vieram sem internet
        // entram no passado, no meio das outras)
        env.DB.prepare(
          `INSERT INTO vitorias_pagas (usuario_id, partida_id, dificuldade, oticoins, paga_em)
           SELECT ?1, ?2, ?3, ?4, ?5
           WHERE (SELECT COUNT(*) FROM vitorias_pagas WHERE usuario_id = ?1 AND paga_em > ?5 - ?6 AND paga_em <= ?5 AND oticoins > 0) < ?7
             AND (SELECT COUNT(*) FROM vitorias_pagas WHERE usuario_id = ?1 AND paga_em >= ?5 AND paga_em < ?5 + ?6 AND oticoins > 0) < ?7
           ON CONFLICT DO NOTHING`,
        ).bind(usuario.id, id, dificuldade, valor, quando, UMA_HORA, RECOMPENSAS_POR_HORA),
        // a moeda só entra se o recibo entrou
        env.DB.prepare('UPDATE usuarios SET oticoins = oticoins + ?1 * changes() WHERE id = ?2').bind(valor, usuario.id),
        // sem vaga na hora: fica o recibo sem prêmio (se a vitória já tinha recibo, pago ou não, nada muda)
        env.DB.prepare('INSERT INTO vitorias_pagas (usuario_id, partida_id, dificuldade, oticoins, paga_em) VALUES (?1, ?2, ?3, 0, ?4) ON CONFLICT DO NOTHING').bind(usuario.id, id, dificuldade, quando),
      ]),
    )
    candidatas.forEach(({ id, valor }, i) => {
      if (resultados[i * 3].meta.changes) pagas.push({ id, oticoins: valor })
      else if (resultados[i * 3 + 2].meta.changes) semPremio.push(id)
    })
  }
  const [conta, jaPagas, recebidas] = await Promise.all([
    env.DB.prepare('SELECT oticoins FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ oticoins: number }>(),
    env.DB.prepare(`SELECT partida_id FROM vitorias_pagas WHERE usuario_id = ?1 AND partida_id IN (${lista})`).bind(usuario.id, ...ids).all<{ partida_id: string }>(),
    recompensasNaHora(env, usuario.id, agora),
  ])
  return responder({
    oticoins: conta?.oticoins ?? 0,
    pagas,
    semPremio,
    invalidas: invalidas.map((v) => v.id),
    jaPagas: jaPagas.results.map((p) => p.partida_id),
    recompensas: { limite: RECOMPENSAS_POR_HORA, recebidas, agora },
  })
}

/**
 * A vitória que começou sem internet (sem o bilhete do começo): vale se usou um bilhete de reserva desta conta, de no
 * máximo 30 dias, que nenhuma outra partida usou; se durou o bastante pelas horas dela (as duas do relógio do aparelho,
 * então a diferença entre os relógios some) e se a posição final é de verdade, como as outras. A reserva fica marcada
 * com a partida numa vez só: outra partida com o mesmo bilhete não paga. Devolve a hora em que a vitória conta no teto
 * da hora (quando terminou, entre a hora do bilhete e agora), ou null se não vale.
 */
async function conferirReserva(env: Ambiente, usuarioId: string, partidaId: string, partida: PartidaGravada, agora: number): Promise<number | null> {
  const { bilheteReserva: reserva, criadaEm, atualizadaEm } = partida
  if (typeof reserva !== 'string' || !reserva || reserva.length > 64) return null
  if (typeof criadaEm !== 'number' || typeof atualizadaEm !== 'number' || !Number.isFinite(criadaEm) || !Number.isFinite(atualizadaEm)) return null
  const dificuldade = typeof partida.dificuldade === 'string' ? partida.dificuldade : ''
  const ritmo = typeof partida.relogio?.ritmo === 'string' ? partida.relogio.ritmo : null
  if (!vitoriaConfere(partida, { criado_em: criadaEm, dificuldade, ritmo }, atualizadaEm)) return null
  const marcada = await env.DB.prepare(
    'UPDATE bilhetes_reserva SET partida_id = ?1 WHERE id = ?2 AND usuario_id = ?3 AND (partida_id IS NULL OR partida_id = ?1) AND criado_em > ?4 RETURNING criado_em',
  )
    .bind(partidaId, reserva, usuarioId, agora - RESERVA_VALE_MS)
    .first<{ criado_em: number }>()
  if (!marcada) return null
  return Math.min(agora, Math.max(marcada.criado_em, atualizadaEm))
}

/** Quantas recompensas a conta já recebeu na última hora: o aparelho mostra na tela de vitória se a próxima paga. */
async function lerRecompensas(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const agora = Date.now()
  return responder({ limite: RECOMPENSAS_POR_HORA, recebidas: await recompensasNaHora(env, usuario.id, agora), agora })
}

async function lerConquistas(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const [conta, recebidas, convites] = await Promise.all([
    env.DB.prepare('SELECT oticoins FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ oticoins: number }>(),
    env.DB.prepare('SELECT conquista FROM conquistas WHERE usuario_id = ?1').bind(usuario.id).all<{ conquista: string }>(),
    convitesAceitos(env, usuario.id),
  ])
  return responder({ oticoins: conta?.oticoins ?? 0, recebidas: recebidas.results.map((r) => r.conquista), convites })
}

/**
 * O aparelho diz o que alcançou: capturas, xeques, roques e vitórias saem das partidas contra a máquina, jogadas nele,
 * e refazer todas aqui não cabe no limite de processamento. Por isso cada conquista paga uma vez só: o máximo que uma
 * conta junta é a soma do catálogo. Os convites, o servidor confere.
 */
async function receberConquistas(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { ids } = await lerCorpo<{ ids?: unknown }>(pedido)
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > CONQUISTAS_POR_ID.size) throw new Falha(422, 'conquistas-invalidas')
  const pedidas = [...new Set(ids)].map((id) => (typeof id === 'string' ? CONQUISTAS_POR_ID.get(id) : undefined))
  if (pedidas.some((c) => !c)) throw new Falha(422, 'conquistas-invalidas')
  if ((await somarTentativa(env, `conquistas:${usuario.id}`, UMA_HORA)) > RECEBIMENTOS_POR_HORA) throw new Falha(429, 'muitas-tentativas')

  const convites = await convitesAceitos(env, usuario.id)
  const valem = pedidas.filter((c) => c && (c.medida !== 'convites' || convites >= c.meta)) as (typeof conquistas.conquistas)[number][]
  let novas: string[] = []
  if (valem.length > 0) {
    const agora = Date.now()
    // a moeda só entra se o recibo entrou: changes() é o que a instrução anterior gravou, na mesma transação
    const resultados = await env.DB.batch(
      valem.flatMap((c) => [
        env.DB.prepare('INSERT INTO conquistas (usuario_id, conquista, recebida_em) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(usuario.id, c.id, agora),
        env.DB.prepare('UPDATE usuarios SET oticoins = oticoins + ?1 * changes() WHERE id = ?2').bind(c.oticoins, usuario.id),
      ]),
    )
    novas = valem.filter((_, i) => (resultados[i * 2].meta.changes ?? 0) > 0).map((c) => c.id)
  }
  // a lista inteira do que já foi pago: outro pedido pode ter pago alguma no meio tempo
  const [conta, recebidas] = await Promise.all([
    env.DB.prepare('SELECT oticoins FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ oticoins: number }>(),
    env.DB.prepare('SELECT conquista FROM conquistas WHERE usuario_id = ?1').bind(usuario.id).all<{ conquista: string }>(),
  ])
  return responder({ oticoins: conta?.oticoins ?? 0, novas, recebidas: recebidas.results.map((r) => r.conquista) })
}

/** O bônus das aulas da entrada (pedido do usuário, 9/12): quem termina o tutorial recebe isso, uma vez por conta. */
const BONUS_DO_TUTORIAL = 20

/** Quem terminou as aulas recebe o bônus, uma vez só: a hora do pagamento fica na conta, e a moeda entra no mesmo
 * comando que a grava. Quem jogou as aulas sem conta manda ao entrar. */
async function receberBonusDoTutorial(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const pago = await env.DB.prepare('UPDATE usuarios SET oticoins = oticoins + ?1, tutorial_pago_em = ?2 WHERE id = ?3 AND tutorial_pago_em IS NULL')
    .bind(BONUS_DO_TUTORIAL, Date.now(), usuario.id)
    .run()
  const conta = await env.DB.prepare('SELECT oticoins FROM usuarios WHERE id = ?1').bind(usuario.id).first<{ oticoins: number }>()
  return responder({ pago: (pago.meta.changes ?? 0) > 0 ? BONUS_DO_TUTORIAL : 0, oticoins: conta?.oticoins ?? 0 })
}

// --- salas -------------------------------------------------------------------------------
const stubDaSala = (env: Ambiente, codigo: string) => env.SALAS.get(env.SALAS.idFromName(codigo))
const codigoDeSalaValido = (codigo: string) => /^[A-Z2-9]{8}$/.test(codigo)

type CorPedida = 'w' | 'b' | 'sorteio'
const corValida = (cor: unknown): cor is CorPedida => cor === 'w' || cor === 'b' || cor === 'sorteio'

async function criarSala(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { cor, amigo, ritmo } = await lerCorpo<{ cor?: unknown; amigo?: unknown; ritmo?: unknown }>(pedido)
  if (!corValida(cor)) throw new Falha(422, 'cor-invalida')
  // sem ritmo, a partida é sem relógio (7 dias para cada lance); com ritmo, é blitz com o relógio aqui no servidor
  if (ritmo !== undefined && ritmo !== null && !ehRitmo(ritmo)) throw new Falha(422, 'ritmo-invalido')
  const linhaDoAmigo = typeof amigo === 'string' ? await amigoPeloId(env, usuario.id, amigo) : null
  if (!linhaDoAmigo) throw new Falha(403, 'nao-e-amigo')
  const sala = await abrirPartidaAmistosa(env, usuario, { id: linhaDoAmigo.id, nome: linhaDoAmigo.nome }, cor, ritmo ?? null)
  return responder({ codigo: sala.codigo, cor: sala.cor }, sala.nova ? 201 : 200)
}

/** "Novo jogo" no fim de uma partida amistosa chama o mesmo amigo, e ele fica sabendo pela partida aberta na tela. */
async function pedirRevanche(pedido: Request, env: Ambiente, codigo: string) {
  const usuario = await exigirUsuario(pedido, env)
  const { cor } = await lerCorpo<{ cor?: unknown }>(pedido)
  if (!corValida(cor)) throw new Falha(422, 'cor-invalida')
  const sala = codigoDeSalaValido(codigo)
    ? await env.DB.prepare('SELECT brancas_id, pretas_id, ritmo FROM salas WHERE codigo = ?1').bind(codigo).first<{ brancas_id: string | null; pretas_id: string | null; ritmo: string | null }>()
    : null
  const outroId = sala?.brancas_id === usuario.id ? sala.pretas_id : sala?.pretas_id === usuario.id ? sala.brancas_id : null
  const outro = outroId ? await env.DB.prepare('SELECT id_jogador FROM usuarios WHERE id = ?1').bind(outroId).first<{ id_jogador: string }>() : null
  // a revanche é no mesmo ritmo da partida
  const ritmo = ehRitmo(sala?.ritmo) ? sala.ritmo : null
  const amigo = outro ? await amigoPeloId(env, usuario.id, outro.id_jogador) : null
  if (!amigo) throw new Falha(403, 'nao-e-amigo')

  // os dois pediram ao mesmo tempo: quem chega depois entra na partida que o outro já abriu
  // (só a do mesmo ritmo: um convite sem relógio aberto antes não vira a revanche da blitz)
  const doOutro = await env.DB.prepare(
    "SELECT codigo FROM salas WHERE criador_id = ?1 AND status = 'aguardando' AND (brancas_id = ?2 OR pretas_id = ?2) AND IFNULL(ritmo, '') = ?3",
  )
    .bind(amigo.id, usuario.id, ritmo ?? '')
    .first<{ codigo: string }>()
  if (doOutro) {
    const entrou = await stubDaSala(env, doOutro.codigo).entrar(usuario)
    if (entrou.ok) return responder({ codigo: doOutro.codigo, cor: entrou.cor })
  }

  const nova = await abrirPartidaAmistosa(env, usuario, { id: amigo.id, nome: amigo.nome }, cor, ritmo)
  await stubDaSala(env, codigo).avisarRevanche(usuario.id, nova.codigo)
  return responder({ codigo: nova.codigo, cor: nova.cor }, nova.nova ? 201 : 200)
}

async function abrirPartidaAmistosa(
  env: Ambiente,
  usuario: Usuario,
  convidado: Usuario,
  cor: CorPedida,
  ritmo: Ritmo | null = null,
): Promise<{ codigo: string; cor: 'w' | 'b'; nova: boolean }> {
  // chamar de novo quem ainda não respondeu (no mesmo ritmo) volta pra mesma partida
  const aberta = await env.DB.prepare(
    "SELECT codigo, brancas_id FROM salas WHERE criador_id = ?1 AND status = 'aguardando' AND (brancas_id = ?2 OR pretas_id = ?2) AND IFNULL(ritmo, '') = ?3",
  )
    .bind(usuario.id, convidado.id, ritmo ?? '')
    .first<{ codigo: string; brancas_id: string }>()
  if (aberta) return { codigo: aberta.codigo, cor: aberta.brancas_id === usuario.id ? 'w' : 'b', nova: false }

  const abertos = await env.DB.prepare("SELECT COUNT(*) AS n FROM salas WHERE criador_id = ?1 AND status = 'aguardando'").bind(usuario.id).first<{ n: number }>()
  if ((abertos?.n ?? 0) >= CONVITES_ABERTOS_POR_PESSOA) throw new Falha(429, 'muitos-convites')

  const minhaCor = cor === 'sorteio' ? (crypto.getRandomValues(new Uint8Array(1))[0] % 2 === 0 ? 'w' : 'b') : cor
  const [brancas, pretas] = minhaCor === 'w' ? [usuario, convidado] : [convidado, usuario]
  const codigo = novoCodigo()
  const agora = Date.now()
  await env.DB.prepare(
    `INSERT INTO salas (codigo, criador_id, brancas_id, pretas_id, brancas_nome, pretas_nome, status, ritmo, criada_em, atualizada_em)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'aguardando', ?7, ?8, ?8)`,
  )
    .bind(codigo, usuario.id, brancas.id, pretas.id, brancas.nome, pretas.nome, ritmo, agora)
    .run()
  await stubDaSala(env, codigo).criar(codigo, brancas, pretas, minhaCor, { ritmo })
  await avisarSemDemora(env, convidado.id, { tipo: 'convite-partida', codigo, amigo: usuario.nome })
  return { codigo, cor: minhaCor, nova: true }
}

async function entrarNaSala(pedido: Request, env: Ambiente, codigo: string) {
  const usuario = await exigirUsuario(pedido, env)
  if (!codigoDeSalaValido(codigo)) throw new Falha(404, 'sala-nao-existe')
  if ((await somarTentativa(env, `sala:${usuario.id}`, UMA_HORA)) > 60) throw new Falha(429, 'muitas-tentativas')
  const resultado = await stubDaSala(env, codigo).entrar(usuario)
  if (!resultado.ok) throw new Falha(resultado.erro === 'sala-nao-existe' ? 404 : 409, resultado.erro)
  return responder({ codigo, cor: resultado.cor })
}

async function recusarSala(pedido: Request, env: Ambiente, codigo: string) {
  const usuario = await exigirUsuario(pedido, env)
  if (codigoDeSalaValido(codigo)) await stubDaSala(env, codigo).recusar(usuario.id)
  return responder({ ok: true })
}

/** Partida que o amigo chamou e ainda não foi aceita fica de fora: ela aparece em `partidasRecebidas`. */
async function listarSalas(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { results } = await env.DB.prepare(
    `SELECT codigo, brancas_id, brancas_nome, pretas_nome, status, resultado, motivo, ritmo, automatica, ranqueada, variacao_brancas, variacao_pretas, atualizada_em FROM salas
     WHERE (brancas_id = ?1 OR pretas_id = ?1) AND (status <> 'aguardando' OR criador_id = ?1) ORDER BY atualizada_em DESC LIMIT ?2`,
  )
    .bind(usuario.id, SALAS_NA_LISTA)
    .all<{
      codigo: string
      brancas_id: string | null
      brancas_nome: string | null
      pretas_nome: string | null
      status: string
      resultado: string | null
      motivo: string | null
      ritmo: string | null
      automatica: number
      ranqueada: number
      variacao_brancas: number | null
      variacao_pretas: number | null
      atualizada_em: number
    }>()
  return responder({
    salas: results.map((s) => ({
      codigo: s.codigo,
      minhaCor: s.brancas_id === usuario.id ? 'w' : 'b',
      brancas: s.brancas_nome,
      pretas: s.pretas_nome,
      status: s.status,
      resultado: s.resultado,
      motivo: s.motivo,
      ritmo: s.ritmo,
      automatica: !!s.automatica,
      ranqueada: !!s.ranqueada,
      // o quanto o rating de quem pergunta mudou (nulo: não é ranqueada, não acabou ou não contou)
      minhaVariacao: (s.brancas_id === usuario.id ? s.variacao_brancas : s.variacao_pretas) ?? null,
      atualizadaEm: s.atualizada_em,
    })),
  })
}

/** Um JSON guardado no banco, ou `padrao` se não tem ou não lê. */
function jsonDoBanco<T>(texto: string | null, padrao: T): T {
  if (!texto) return padrao
  try {
    return JSON.parse(texto) as T
  } catch {
    return padrao
  }
}

/** O replay de uma partida terminada com um amigo (pedido do usuário, 12/12): os lances, o golpe de cada captura e o que
 * as peças de cada cor vestiam (o que cada um já viu do outro durante a partida). Só pra quem jogou. */
async function verReplayDaSala(pedido: Request, env: Ambiente, codigo: string) {
  const usuario = await exigirUsuario(pedido, env)
  const linha = await env.DB.prepare('SELECT brancas_id, pretas_id, brancas_nome, pretas_nome, status, resultado, motivo, lances, golpes, vestimentas FROM salas WHERE codigo = ?1')
    .bind(codigo)
    .first<{ brancas_id: string | null; pretas_id: string | null; brancas_nome: string | null; pretas_nome: string | null; status: string; resultado: string | null; motivo: string | null; lances: string | null; golpes: string | null; vestimentas: string | null }>()
  if (!linha || (linha.brancas_id !== usuario.id && linha.pretas_id !== usuario.id)) throw new Falha(404, 'sala-nao-encontrada')
  if (linha.status !== 'fim') throw new Falha(409, 'partida-nao-terminou')
  return responder({
    minhaCor: linha.brancas_id === usuario.id ? 'w' : 'b',
    brancas: linha.brancas_nome,
    pretas: linha.pretas_nome,
    resultado: linha.resultado,
    motivo: linha.motivo,
    lances: jsonDoBanco<string[]>(linha.lances, []),
    golpes: jsonDoBanco<Record<string, string>>(linha.golpes, {}),
    vestimentas: jsonDoBanco<Record<string, unknown>>(linha.vestimentas, {}),
  })
}

/** O navegador não deixa pôr cabeçalho em WebSocket: o token vem como subprotocolo, fora da URL e dos registros de acesso. */
async function conectarNaSala(pedido: Request, env: Ambiente, codigo: string) {
  if (pedido.headers.get('Upgrade')?.toLowerCase() !== 'websocket') throw new Falha(426, 'precisa-websocket')
  const origem = pedido.headers.get('Origin')
  if (!origem || !env.ORIGENS.split(',').includes(origem)) throw new Falha(403, 'origem-nao-permitida')
  const [protocolo, token] = (pedido.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map((p) => p.trim())
  if (protocolo !== 'xadrez') throw new Falha(401, 'sessao')
  const usuario = await usuarioDoToken(env, token ?? null)
  if (!usuario) throw new Falha(401, 'sessao')
  if (!codigoDeSalaValido(codigo)) throw new Falha(404, 'sala-nao-existe')

  const repasse = new Request(pedido)
  repasse.headers.set('X-Usuario-Id', usuario.id)
  repasse.headers.delete('Sec-WebSocket-Protocol')
  return stubDaSala(env, codigo).fetch(repasse)
}

// --- bilhete das partidas contra a máquina --------------------------------------------------
const BILHETES_POR_HORA = 60
/** Uma partida de verdade leva pelo menos isso: 10 s mais 1 s por lance (a animação de cada lance já passa disso). */
const DURACAO_MINIMA_MS = 10_000
const DURACAO_POR_LANCE_MS = 1000
/** O bilhete é do começo da partida: até o 2º lance (quem começou sem internet pede de novo no lance seguinte). */
const LANCES_ATE_O_BILHETE = 2
/** Os bilhetes de reserva (ver a migração 0020): quantos a conta tem livres de uma vez, até quando o aparelho usa um
 * (os mais velhos não contam como livres, e o servidor emite outros) e até quando a vitória que usou um ainda é aceita
 * (a folga pra quem ficou dias sem internet). */
const RESERVAS_LIVRES = 6
const RESERVA_USO_MS = 7 * 24 * 60 * 60 * 1000
const RESERVA_VALE_MS = 30 * 24 * 60 * 60 * 1000
const RESERVA_PEDIDOS_POR_HORA = 30

/** O aparelho avisa que uma partida contra a máquina começou. O primeiro bilhete vale: pedir de novo não muda a hora. */
async function pedirBilhete(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { partida, dificuldade, ritmo, lances } = await lerCorpo<{ partida?: unknown; dificuldade?: unknown; ritmo?: unknown; lances?: unknown }>(pedido)
  if (typeof partida !== 'string' || !partida || partida.length > 64) throw new Falha(422, 'partida-invalida')
  if (typeof dificuldade !== 'string' || !Object.hasOwn(PREMIO_DA_VITORIA, dificuldade)) throw new Falha(422, 'dificuldade-invalida')
  if (ritmo !== undefined && ritmo !== null && !ehRitmo(ritmo)) throw new Falha(422, 'ritmo-invalido')
  if (typeof lances !== 'number' || !Number.isInteger(lances) || lances < 0 || lances > LANCES_ATE_O_BILHETE) throw new Falha(422, 'tarde-demais')
  if ((await somarTentativa(env, `bilhete:${usuario.id}`, UMA_HORA)) > BILHETES_POR_HORA) throw new Falha(429, 'muitas-tentativas')
  await env.DB.prepare('INSERT INTO bilhetes (usuario_id, partida_id, dificuldade, ritmo, criado_em) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING')
    .bind(usuario.id, partida, dificuldade, ritmo ?? null, Date.now())
    .run()
  return responder({ ok: true })
}

/**
 * Os bilhetes de reserva do aparelho (pedido do usuário, 4/12): descarta os que ele usou em partidas que não venceu e
 * completa os livres até `RESERVAS_LIVRES`. Devolve os livres, com a hora (no relógio do servidor) em que cada um
 * nasceu, e a hora de agora, pro aparelho acertar o relógio dele. A partida que começa sem internet usa um deles; a
 * vitória dela paga quando chega (`receberVitorias`).
 */
async function pedirReservas(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { descartar } = await lerCorpo<{ descartar?: unknown }>(pedido)
  if (descartar !== undefined && (!Array.isArray(descartar) || descartar.length > 50 || !descartar.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 64))) {
    throw new Falha(422, 'reservas-invalidas')
  }
  if ((await somarTentativa(env, `reserva:${usuario.id}`, UMA_HORA)) > RESERVA_PEDIDOS_POR_HORA) throw new Falha(429, 'muitas-tentativas')
  const agora = Date.now()
  // o descartado fica marcado com a partida vazia: não volta a ser livre nem paga
  if (Array.isArray(descartar) && descartar.length) {
    await env.DB.batch(
      (descartar as string[]).map((id) => env.DB.prepare("UPDATE bilhetes_reserva SET partida_id = '' WHERE id = ?1 AND usuario_id = ?2 AND partida_id IS NULL").bind(id, usuario.id)),
    )
  }
  const livres = async () =>
    (
      await env.DB.prepare('SELECT id, criado_em FROM bilhetes_reserva WHERE usuario_id = ?1 AND partida_id IS NULL AND criado_em > ?2 ORDER BY criado_em')
        .bind(usuario.id, agora - RESERVA_USO_MS)
        .all<{ id: string; criado_em: number }>()
    ).results
  let lista = await livres()
  if (lista.length < RESERVAS_LIVRES) {
    await env.DB.batch(
      Array.from({ length: RESERVAS_LIVRES - lista.length }, () =>
        env.DB.prepare('INSERT INTO bilhetes_reserva (id, usuario_id, criado_em) VALUES (?1, ?2, ?3)').bind(crypto.randomUUID(), usuario.id, agora),
      ),
    )
    lista = await livres()
  }
  return responder({ reservas: lista.map((r) => ({ id: r.id, criadoEm: r.criado_em })), agora })
}

/** Quantos lances tem o PGN, sem os cabeçalhos, os comentários, os números dos lances e o resultado. */
function lancesDoPgn(pgn: string): number {
  return pgn
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ')
    .split(/\s+/)
    .filter((lance) => lance && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(lance)).length
}

interface PartidaGravada {
  status?: unknown
  resultado?: unknown
  dificuldade?: unknown
  demonstracao?: unknown
  pgn?: unknown
  fen?: unknown
  corJogador?: unknown
  relogio?: { ritmo?: unknown; w?: unknown; b?: unknown }
  /** As horas do começo e do último lance, no relógio do aparelho. */
  criadaEm?: unknown
  atualizadaEm?: unknown
  /** A partida começou sem internet e usou um bilhete de reserva (`pedirReservas`). */
  bilheteReserva?: unknown
}

interface Bilhete {
  criado_em: number
  dificuldade: string
  ritmo: string | null
}

/**
 * A vitória confere: tem o bilhete do começo (da mesma dificuldade), durou o bastante para os lances dela, e a posição
 * final é de verdade — a vez é da máquina, o número do lance bate com o PGN, e é mate (ou, na blitz, o tempo da máquina
 * zerou, a partida durou pelo menos o tempo dela, e quem joga tinha peças para dar mate). Só a posição final é
 * conferida: refazer a partida inteira passaria do tempo de processamento que o servidor tem.
 */
function vitoriaConfere(partida: PartidaGravada, bilhete: Bilhete | null, agora: number): boolean {
  if (!bilhete || bilhete.dificuldade !== partida.dificuldade) return false
  if (typeof partida.pgn !== 'string' || typeof partida.fen !== 'string') return false
  const lances = lancesDoPgn(partida.pgn)
  const durou = agora - bilhete.criado_em
  if (durou < DURACAO_MINIMA_MS + lances * DURACAO_POR_LANCE_MS) return false
  let chess: Chess
  try {
    chess = new Chess(partida.fen)
  } catch {
    return false
  }
  const [, vez, , , , numero] = partida.fen.split(' ')
  if ((Number(numero) - 1) * 2 + (vez === 'b' ? 1 : 0) !== lances) return false
  const corDoJogador = partida.corJogador === 'w' || partida.corJogador === 'b' ? partida.corJogador : null
  if (!corDoJogador || chess.turn() === corDoJogador) return false
  if (partida.resultado === 'Você venceu (xeque-mate)') return chess.isCheckmate()
  if (partida.resultado === 'Você venceu (tempo)') {
    const relogio = partida.relogio
    const corDaMaquina = chess.turn()
    if (!bilhete.ritmo || !ehRitmo(bilhete.ritmo) || !relogio || relogio.ritmo !== bilhete.ritmo) return false
    if (typeof relogio[corDaMaquina] !== 'number' || (relogio[corDaMaquina] as number) > 0) return false
    return durou >= temposDoRitmo(bilhete.ritmo).baseMs && !semMaterialParaMate(chess, corDoJogador)
  }
  return false
}

// --- adversário automático ----------------------------------------------------------------
/** Quem não pergunta há 30 s saiu da fila (fechou o jogo, perdeu a conexão). */
const NA_FILA_MS = 30 * 1000
/** Grava "ainda estou aqui" no máximo a cada 10 s: cada pergunta custa no máximo uma escrita. */
const FILA_GRAVA_MS = 10 * 1000
const ENTRADAS_NA_FILA_POR_HORA = 60

/** Na ranqueada, a fila junta quem tem rating parecido: a diferença aceita começa aqui e alarga a cada 10 s de
 * espera, até qualquer um (com pouca gente jogando, ninguém fica esperando pra sempre). */
const FAIXA_DO_RATING = 150
const FAIXA_ALARGA_POR_10_S = 100
const FAIXA_LIVRE_DEPOIS_MS = 60 * 1000

type LinhaDaFila = {
  ritmo: string
  ranqueada: number
  entrou_em: number
  visto_em: number
  rating: number
  partidas_ranqueadas: number
  sala_codigo: string | null
  cor: 'w' | 'b' | null
}

/** Onde a pessoa está na fila: procurando (em que modo, desde quando e com que rating), ou já com a sala (e a cor) da
 * partida que achou. */
async function situacaoNaFila(env: Ambiente, usuarioId: string) {
  return env.DB.prepare(
    `SELECT f.ritmo, f.ranqueada, f.entrou_em, f.visto_em, u.rating, u.partidas_ranqueadas, s.codigo AS sala_codigo,
       CASE WHEN s.brancas_id = ?1 THEN 'w' WHEN s.pretas_id = ?1 THEN 'b' END AS cor
     FROM fila f JOIN usuarios u ON u.id = f.usuario_id LEFT JOIN salas s ON s.codigo = f.sala_codigo WHERE f.usuario_id = ?1`,
  )
    .bind(usuarioId)
    .first<LinhaDaFila>()
}

/** A diferença de rating aceita depois de esperar `esperaMs`. */
function faixaDoRating(esperaMs: number): number {
  if (esperaMs >= FAIXA_LIVRE_DEPOIS_MS) return 1_000_000
  return FAIXA_DO_RATING + Math.floor(esperaMs / 10000) * FAIXA_ALARGA_POR_10_S
}

/**
 * Procura alguém do mesmo ritmo e do mesmo modo (ranqueada ou clássica) que ainda está na fila (e que nenhum dos dois
 * bloqueou); na ranqueada, o de rating mais perto, dentro da faixa da espera. Os dois lugares são reservados juntos, numa
 * transação só: se outra pessoa reservou um deles no meio, nada muda e a próxima pergunta tenta de novo. A sala nasce
 * antes de a reserva aparecer na fila, então quem pergunta só vê a sala quando ela já existe.
 */
async function procurarAdversario(env: Ambiente, usuario: Usuario, ritmo: Ritmo, eu: LinhaDaFila): Promise<void> {
  const agora = Date.now()
  const ranqueada = eu.ranqueada === 1 ? 1 : 0
  const outro = await env.DB.prepare(
    `SELECT u.id, u.nome, u.rating, u.partidas_ranqueadas FROM fila f JOIN usuarios u ON u.id = f.usuario_id
     WHERE f.ritmo = ?1 AND f.ranqueada = ?4 AND f.sala_codigo IS NULL AND f.usuario_id <> ?2 AND f.visto_em > ?3
       AND (?4 = 0 OR ABS(u.rating - ?5) <= ?6)
       AND NOT EXISTS (SELECT 1 FROM bloqueios b WHERE (b.usuario_id = ?2 AND b.bloqueado_id = f.usuario_id) OR (b.usuario_id = f.usuario_id AND b.bloqueado_id = ?2))
     ORDER BY CASE WHEN ?4 = 1 THEN ABS(u.rating - ?5) ELSE 0 END, f.entrou_em LIMIT 1`,
  )
    .bind(ritmo, usuario.id, agora - NA_FILA_MS, ranqueada, eu.rating, faixaDoRating(agora - eu.entrou_em))
    .first<{ id: string; nome: string; rating: number; partidas_ranqueadas: number }>()
  if (!outro) return
  const codigo = novoCodigo()
  const reserva = `reservando:${codigo}`
  const [doOutro, meu] = await env.DB.batch([
    env.DB.prepare('UPDATE fila SET sala_codigo = ?1 WHERE usuario_id = ?2 AND sala_codigo IS NULL AND EXISTS (SELECT 1 FROM fila WHERE usuario_id = ?3 AND sala_codigo IS NULL)').bind(
      reserva,
      outro.id,
      usuario.id,
    ),
    env.DB.prepare('UPDATE fila SET sala_codigo = ?1 WHERE usuario_id = ?2 AND sala_codigo IS NULL AND EXISTS (SELECT 1 FROM fila WHERE usuario_id = ?3 AND sala_codigo = ?1)').bind(
      reserva,
      usuario.id,
      outro.id,
    ),
  ])
  if (!doOutro.meta.changes || !meu.meta.changes) return
  // as cores são sorteadas; na ranqueada, a sala guarda o rating de cada um no começo (o que aparece na partida)
  const comigo = { id: usuario.id, nome: usuario.nome, rating: eu.rating, partidas_ranqueadas: eu.partidas_ranqueadas }
  const [brancas, pretas] = crypto.getRandomValues(new Uint8Array(1))[0] % 2 === 0 ? [comigo, outro] : [outro, comigo]
  const ratings = ranqueada ? { w: { valor: brancas.rating, partidas: brancas.partidas_ranqueadas }, b: { valor: pretas.rating, partidas: pretas.partidas_ranqueadas } } : undefined
  try {
    await stubDaSala(env, codigo).criar(codigo, { id: brancas.id, nome: brancas.nome }, { id: pretas.id, nome: pretas.nome }, usuario.id === brancas.id ? 'w' : 'b', {
      ritmo,
      automatica: true,
      ratings,
    })
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO salas (codigo, criador_id, brancas_id, pretas_id, brancas_nome, pretas_nome, status, ritmo, automatica, ranqueada, rating_brancas, rating_pretas, criada_em, atualizada_em)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'andamento', ?7, 1, ?9, ?10, ?11, ?8, ?8)`,
      ).bind(codigo, usuario.id, brancas.id, pretas.id, brancas.nome, pretas.nome, ritmo, agora, ranqueada, ratings?.w.valor ?? null, ratings?.b.valor ?? null),
      env.DB.prepare('UPDATE fila SET sala_codigo = ?1 WHERE sala_codigo = ?2').bind(codigo, reserva),
    ])
    // quem esperava na fila pode ter saído do jogo: fica sabendo que a partida começou
    await avisarSemDemora(env, outro.id, { tipo: 'adversario-achado', codigo, adversario: usuario.nome })
  } catch (erro) {
    // a sala não nasceu: os dois voltam a procurar
    await env.DB.prepare('UPDATE fila SET sala_codigo = NULL WHERE sala_codigo = ?1').bind(reserva).run()
    throw erro
  }
}

const respostaDaFila = (linha: LinhaDaFila | null) =>
  linha?.sala_codigo && linha.cor ? { estado: 'achou', codigo: linha.sala_codigo, cor: linha.cor } : { estado: linha ? 'procurando' : 'fora' }

/** Entra na fila do adversário automático no ritmo e no modo escolhidos (`ranqueada`: vale rating; sem ela, a
 * clássica, como era antes). Se já estava, recomeça a procura. */
async function entrarNaFila(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { ritmo, ranqueada } = await lerCorpo<{ ritmo?: unknown; ranqueada?: unknown }>(pedido)
  if (!ehRitmo(ritmo)) throw new Falha(422, 'ritmo-invalido')
  if ((await somarTentativa(env, `fila:${usuario.id}`, UMA_HORA)) > ENTRADAS_NA_FILA_POR_HORA) throw new Falha(429, 'muitas-tentativas')
  const agora = Date.now()
  await env.DB.prepare(
    `INSERT INTO fila (usuario_id, ritmo, ranqueada, entrou_em, visto_em, sala_codigo) VALUES (?1, ?2, ?4, ?3, ?3, NULL)
     ON CONFLICT(usuario_id) DO UPDATE SET ritmo = ?2, ranqueada = ?4, entrou_em = ?3, visto_em = ?3, sala_codigo = NULL`,
  )
    .bind(usuario.id, ritmo, agora, ranqueada === true ? 1 : 0)
    .run()
  const eu = await situacaoNaFila(env, usuario.id)
  if (eu) await procurarAdversario(env, usuario, ritmo, eu)
  return responder(respostaDaFila(await situacaoNaFila(env, usuario.id)))
}

/** O aparelho pergunta a cada poucos segundos: continua na fila, procura de novo e diz se achou. */
async function verFila(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  let linha = await situacaoNaFila(env, usuario.id)
  if (linha && !linha.sala_codigo && ehRitmo(linha.ritmo)) {
    const agora = Date.now()
    if (agora - linha.visto_em > FILA_GRAVA_MS) await env.DB.prepare('UPDATE fila SET visto_em = ?1 WHERE usuario_id = ?2').bind(agora, usuario.id).run()
    await procurarAdversario(env, usuario, linha.ritmo, linha)
    linha = await situacaoNaFila(env, usuario.id)
  }
  return responder(respostaDaFila(linha))
}

async function sairDaFila(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  // quem já foi pareado não sai: a partida já existe
  await env.DB.prepare('DELETE FROM fila WHERE usuario_id = ?1 AND sala_codigo IS NULL').bind(usuario.id).run()
  return responder({ ok: true })
}

// --- bloquear e denunciar -------------------------------------------------------------------
const DENUNCIAS_POR_HORA = 10
const MOTIVOS_DE_DENUNCIA = ['nome', 'foto', 'trapaca', 'comportamento']

/** O outro jogador de uma sala de que a pessoa participou. O id dele não sai do servidor. */
async function adversarioDaSala(env: Ambiente, usuarioId: string, codigo: string): Promise<string> {
  const sala = codigoDeSalaValido(codigo)
    ? await env.DB.prepare('SELECT brancas_id, pretas_id FROM salas WHERE codigo = ?1').bind(codigo).first<{ brancas_id: string | null; pretas_id: string | null }>()
    : null
  const outro = sala?.brancas_id === usuarioId ? sala.pretas_id : sala?.pretas_id === usuarioId ? sala.brancas_id : null
  if (!outro) throw new Falha(404, 'sala-nao-existe')
  return outro
}

/** Bloqueia quem jogou contra a pessoa: não se encontram mais no adversário automático, deixam de ser amigos e não
 * recebem convites um do outro. */
async function bloquear(env: Ambiente, usuarioId: string, outroId: string) {
  await env.DB.batch([
    env.DB.prepare('INSERT INTO bloqueios (usuario_id, bloqueado_id, criado_em) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING').bind(usuarioId, outroId, Date.now()),
    env.DB.prepare('DELETE FROM amizades WHERE (solicitante_id = ?1 AND destinatario_id = ?2) OR (solicitante_id = ?2 AND destinatario_id = ?1)').bind(usuarioId, outroId),
  ])
}

async function bloquearNaSala(pedido: Request, env: Ambiente, codigo: string) {
  const usuario = await exigirUsuario(pedido, env)
  await bloquear(env, usuario.id, await adversarioDaSala(env, usuario.id, codigo))
  return responder({ ok: true })
}

async function denunciarNaSala(pedido: Request, env: Ambiente, codigo: string) {
  const usuario = await exigirUsuario(pedido, env)
  const { motivo } = await lerCorpo<{ motivo?: unknown }>(pedido)
  if (typeof motivo !== 'string' || !MOTIVOS_DE_DENUNCIA.includes(motivo)) throw new Falha(422, 'motivo-invalido')
  const outro = await adversarioDaSala(env, usuario.id, codigo)
  if ((await somarTentativa(env, `denuncia:${usuario.id}`, UMA_HORA)) > DENUNCIAS_POR_HORA) throw new Falha(429, 'muitas-tentativas')
  await env.DB.prepare('INSERT INTO denuncias (denunciante_id, denunciado_id, sala_codigo, motivo, criada_em) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING')
    .bind(usuario.id, outro, codigo, motivo, Date.now())
    .run()
  return responder({ ok: true })
}

async function desbloquear(pedido: Request, env: Ambiente, idJogador: string) {
  const usuario = await exigirUsuario(pedido, env)
  await env.DB.prepare('DELETE FROM bloqueios WHERE usuario_id = ?1 AND bloqueado_id = (SELECT id FROM usuarios WHERE id_jogador = ?2)').bind(usuario.id, idJogador).run()
  return responder({ ok: true })
}

/** Algum dos dois bloqueou o outro? */
async function bloqueadosEntreSi(env: Ambiente, um: string, outro: string): Promise<boolean> {
  const linha = await env.DB.prepare('SELECT 1 AS sim FROM bloqueios WHERE (usuario_id = ?1 AND bloqueado_id = ?2) OR (usuario_id = ?2 AND bloqueado_id = ?1) LIMIT 1')
    .bind(um, outro)
    .first<{ sim: number }>()
  return !!linha
}

// --- registro de erros ---------------------------------------------------------------------
const RELATORIOS_DE_ERRO_POR_ENDERECO = 30
const LIMITES_DO_RELATORIO = { mensagem: 500, pilha: 2000, onde: 120, versao: 40, navegador: 80 } as const

/** Texto curto e sem nada que pareça um código secreto (tokens, chaves): o relatório não pode carregar dado de ninguém. */
function textoDoRelatorio(valor: unknown, limite: number): string | null {
  if (typeof valor !== 'string') return null
  const limpo = valor
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ')
    .replace(/[A-Za-z0-9+/=_-]{32,}/g, '…')
    .trim()
    .slice(0, limite)
  return limpo || null
}

/** Um erro que quebrou o jogo no aparelho de alguém. Não pede conta e não guarda quem mandou: nem nome, nem ID, nem IP
 * (o IP só conta as tentativas por uma hora, como nas outras rotas). O mesmo erro só soma em `vezes`. */
async function receberErro(pedido: Request, env: Ambiente) {
  if (!origemPermitida(pedido, env)) throw new Falha(403, 'origem-nao-permitida')
  if ((await somarTentativa(env, `relatorio:${enderecoDe(pedido)}`, UMA_HORA)) > RELATORIOS_DE_ERRO_POR_ENDERECO) throw new Falha(429, 'muitas-tentativas')
  const corpo = await lerCorpo<Record<string, unknown>>(pedido)
  const mensagem = textoDoRelatorio(corpo.mensagem, LIMITES_DO_RELATORIO.mensagem)
  if (!mensagem) throw new Falha(400, 'sem-mensagem')
  const pilha = textoDoRelatorio(corpo.pilha, LIMITES_DO_RELATORIO.pilha)
  const onde = textoDoRelatorio(corpo.onde, LIMITES_DO_RELATORIO.onde)
  const versao = textoDoRelatorio(corpo.versao, LIMITES_DO_RELATORIO.versao)
  const navegador = textoDoRelatorio(corpo.navegador, LIMITES_DO_RELATORIO.navegador)
  const resumo = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${mensagem}\n${onde ?? ''}\n${versao ?? ''}`))
  const assinatura = Array.from(new Uint8Array(resumo).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('')
  const agora = Date.now()
  await env.DB.prepare(
    `INSERT INTO erros (assinatura, mensagem, pilha, onde, versao, navegador, vezes, primeiro_em, visto_em)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7, ?7)
     ON CONFLICT(assinatura) DO UPDATE SET vezes = MIN(vezes + 1, ${MAXIMO_NA_CONTAGEM}), visto_em = ?7, navegador = ?6`,
  )
    .bind(assinatura, mensagem, pilha, onde, versao, navegador, agora)
    .run()
  return responder({ ok: true })
}

// --- notificações com o jogo fechado (ver push.ts) -----------------------------------------
/** Os aparelhos com avisos de uma pessoa (o celular, o computador, o tablet). */
const APARELHOS_COM_AVISO_POR_PESSOA = 10
/** O quanto um aviso pode segurar a resposta: o serviço de push lento não trava o convite. */
const AVISO_ESPERA_MS = 1500

/** Manda o aviso sem deixar a rota esperar mais que AVISO_ESPERA_MS (e sem nunca falhar por causa dele). */
async function avisarSemDemora(env: Ambiente, usuarioId: string, acontecimento: Acontecimento) {
  await Promise.race([avisar(env, usuarioId, acontecimento), new Promise((pronto) => setTimeout(pronto, AVISO_ESPERA_MS))])
}

/** Liga os avisos neste aparelho: guarda o endereço do serviço de push e as chaves dele (as de outra conta, que usava o
 * mesmo aparelho, passam pra esta). */
async function inscreverNoPush(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { endpoint, p256dh, auth, idioma, fuso, lembretes } = await lerCorpo<{ endpoint?: unknown; p256dh?: unknown; auth?: unknown; idioma?: unknown; fuso?: unknown; lembretes?: unknown }>(pedido)
  if (!enderecoDePushValido(endpoint)) throw new Falha(422, 'endereco-invalido')
  const chaveValida = (valor: unknown, tamanho: number): valor is string => {
    if (typeof valor !== 'string' || valor.length > 200 || !/^[A-Za-z0-9_-]+$/.test(valor)) return false
    try {
      const bytes = deBase64Url(valor)
      return bytes.length === tamanho && (tamanho !== 65 || bytes[0] === 4)
    } catch {
      return false
    }
  }
  if (!chaveValida(p256dh, 65) || !chaveValida(auth, 16)) throw new Falha(422, 'chaves-invalidas')
  await env.DB.prepare(
    `INSERT INTO inscricoes_push (endpoint, usuario_id, p256dh, auth, idioma, criada_em, fuso, lembretes) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
     ON CONFLICT(endpoint) DO UPDATE SET usuario_id = ?2, p256dh = ?3, auth = ?4, idioma = ?5, fuso = ?7, lembretes = ?8`,
  )
    // o fuso do aparelho (os minutos do getTimezoneOffset), pro lembrete pra jogar sair de dia; sem ele (o site antigo),
    // o de Brasília. Os lembretes vêm ligados, a não ser que a pessoa os desligue nas Configurações
    .bind(endpoint, usuario.id, p256dh, auth, idiomaValido(idioma), Date.now(), fusoValido(fuso), lembretes === false ? 0 : 1)
    .run()
  // no máximo uns aparelhos por pessoa: os mais antigos saem
  await env.DB.prepare(
    `DELETE FROM inscricoes_push WHERE usuario_id = ?1 AND endpoint NOT IN
       (SELECT endpoint FROM inscricoes_push WHERE usuario_id = ?1 ORDER BY criada_em DESC LIMIT ?2)`,
  )
    .bind(usuario.id, APARELHOS_COM_AVISO_POR_PESSOA)
    .run()
  return responder({ ok: true })
}

const fusoValido = (fuso: unknown) => (typeof fuso === 'number' && Number.isInteger(fuso) && fuso >= -840 && fuso <= 720 ? fuso : null)

/** O aviso de teste das Configurações, só pro aparelho que pediu (e dele mesmo): uns por minuto. */
async function testarOPush(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { endpoint } = await lerCorpo<{ endpoint?: unknown }>(pedido)
  if (typeof endpoint !== 'string') throw new Falha(422, 'endereco-invalido')
  if ((await somarTentativa(env, `push-teste:${usuario.id}`, 60 * 1000)) > 3) throw new Falha(429, 'muitas-tentativas')
  const inscricao = await env.DB.prepare('SELECT endpoint, p256dh, auth, idioma FROM inscricoes_push WHERE endpoint = ?1 AND usuario_id = ?2')
    .bind(endpoint, usuario.id)
    .first<{ endpoint: string; p256dh: string; auth: string; idioma: string }>()
  if (!inscricao) throw new Falha(404, 'sem-inscricao')
  const resultado = await enviarAviso(inscricao, avisoDe({ tipo: 'teste' }, idiomaValido(inscricao.idioma)), env)
  if (resultado === 'expirou') await env.DB.prepare('DELETE FROM inscricoes_push WHERE endpoint = ?1').bind(endpoint).run()
  return responder({ ok: resultado === 'ok', resultado })
}

/**
 * Manda o chamado geral pendente pra quem é dia agora (o deploy chama logo depois do site novo entrar no ar, até devolver
 * 0). Sem sessão: só manda o que uma migração deixou pendente, uma vez por pessoa, então chamar de novo não faz nada além
 * disso; mesmo assim, uns por minuto.
 */
async function mandarChamadoGeral(env: Ambiente) {
  if ((await somarTentativa(env, 'chamado-geral', 10 * 60 * 1000)) > 60) throw new Falha(429, 'muitas-tentativas')
  return responder({ chamados: await chamadoGeral(env) })
}

/** Desliga os avisos neste aparelho (também ao sair da conta). */
async function sairDoPush(pedido: Request, env: Ambiente) {
  const usuario = await exigirUsuario(pedido, env)
  const { endpoint } = await lerCorpo<{ endpoint?: unknown }>(pedido)
  if (typeof endpoint === 'string') await env.DB.prepare('DELETE FROM inscricoes_push WHERE endpoint = ?1 AND usuario_id = ?2').bind(endpoint, usuario.id).run()
  return responder({ ok: true })
}

// --- rotas -------------------------------------------------------------------------------
async function rotear(pedido: Request, env: Ambiente, url: URL): Promise<Response> {
  const { pathname: caminho } = url
  const metodo = pedido.method
  const sala = caminho.match(/^\/salas\/([^/]+)(\/entrar|\/recusar|\/revanche|\/bloquear|\/denunciar|\/ws|\/replay)?$/)
  const desbloqueio = caminho.match(/^\/bloqueios\/([A-Z2-9]{8})\/remover$/)
  const amigo = caminho.match(/^\/amigos\/([A-Z2-9]{8})(\/remover)?$/)
  const foto = caminho.match(/^\/fotos\/([A-Z2-9]{8})$/)
  const convite = caminho.match(/^\/convites\/([A-Z2-9]{12})$/)

  if (metodo === 'GET' && caminho === '/saude') return responder({ ok: true, jogo: 'xadrez-caotico' })
  if (metodo === 'POST' && caminho === '/erros') return receberErro(pedido, env)
  if (metodo === 'POST' && caminho === '/contas') return criarConta(pedido, env)
  if (metodo === 'POST' && caminho === '/contas/recuperar') return recuperarConta(pedido, env)
  if (metodo === 'POST' && caminho === '/contas/excluir') return excluirConta(pedido, env)
  if (metodo === 'POST' && caminho === '/sessoes') return entrarNaConta(pedido, env)
  if (metodo === 'POST' && caminho === '/sessoes/sair') {
    const token = tokenDoCabecalho(pedido)
    if (token) await encerrarSessao(env, token)
    return responder({ ok: true })
  }
  if (metodo === 'GET' && caminho === '/eu') return responder({ usuario: await exigirUsuario(pedido, env) })
  if (metodo === 'GET' && caminho === '/registros') return listarRegistros(pedido, env, url)
  if (metodo === 'POST' && caminho === '/registros') return gravarRegistros(pedido, env)
  if (metodo === 'GET' && caminho === '/perfil') return lerMeuPerfil(pedido, env)
  if (metodo === 'POST' && caminho === '/termos/aceitar') return aceitarTermos(pedido, env)
  if (metodo === 'POST' && caminho === '/perfil/aparencia') return mudarAparencia(pedido, env)
  if (metodo === 'POST' && caminho === '/perfil/foto') return enviarFoto(pedido, env)
  if (metodo === 'POST' && caminho === '/perfil/titulo') return mudarTitulo(pedido, env)
  if (metodo === 'POST' && caminho === '/perfil/personalizacao') return mudarPersonalizacao(pedido, env)
  if (foto && metodo === 'GET') return verFoto(env, foto[1])
  if (metodo === 'POST' && caminho === '/loja/comprar') return comprarItem(pedido, env)
  if (metodo === 'GET' && caminho === '/conquistas') return lerConquistas(pedido, env)
  if (metodo === 'POST' && caminho === '/conquistas/receber') return receberConquistas(pedido, env)
  if (metodo === 'POST' && caminho === '/conquistas/progresso') return guardarProgresso(pedido, env)
  if (metodo === 'POST' && caminho === '/partidas/bilhete') return pedirBilhete(pedido, env)
  if (metodo === 'POST' && caminho === '/bilhetes/reserva') return pedirReservas(pedido, env)
  if (metodo === 'POST' && caminho === '/vitorias/receber') return receberVitorias(pedido, env)
  if (metodo === 'POST' && caminho === '/tutorial/concluir') return receberBonusDoTutorial(pedido, env)
  if (metodo === 'GET' && caminho === '/vitorias/recompensas') return lerRecompensas(pedido, env)
  if (metodo === 'POST' && caminho === '/presenca') return marcarPresenca(pedido, env)
  if (metodo === 'POST' && caminho === '/presenca/sair') return sairDaPresenca(pedido, env)
  if (metodo === 'GET' && caminho === '/amigos') return listarAmigos(pedido, env)
  if (metodo === 'POST' && caminho === '/amigos') return convidarAmigo(pedido, env)
  if (metodo === 'POST' && caminho === '/amigos/convite') return receberConvite(pedido, env)
  if (metodo === 'POST' && caminho === '/amigos/convite/novo') return trocarConvite(pedido, env)
  if (convite && metodo === 'GET') return verConvite(pedido, env, convite[1])
  if (amigo && metodo === 'GET' && !amigo[2]) return verPerfil(pedido, env, amigo[1])
  if (amigo && metodo === 'POST' && amigo[2]) return removerAmigo(pedido, env, amigo[1])
  if (metodo === 'GET' && caminho === '/push/chave') return responder({ chave: env.VAPID_PUBLICA ?? null })
  if (metodo === 'POST' && caminho === '/push') return inscreverNoPush(pedido, env)
  if (metodo === 'POST' && caminho === '/push/sair') return sairDoPush(pedido, env)
  if (metodo === 'POST' && caminho === '/push/teste') return testarOPush(pedido, env)
  if (metodo === 'POST' && caminho === '/chamados/geral') return mandarChamadoGeral(env)
  if (metodo === 'POST' && caminho === '/fila') return entrarNaFila(pedido, env)
  if (metodo === 'GET' && caminho === '/fila') return verFila(pedido, env)
  if (metodo === 'POST' && caminho === '/fila/sair') return sairDaFila(pedido, env)
  if (desbloqueio && metodo === 'POST') return desbloquear(pedido, env, desbloqueio[1])
  if (metodo === 'GET' && caminho === '/salas') return listarSalas(pedido, env)
  if (metodo === 'POST' && caminho === '/salas') return criarSala(pedido, env)
  if (sala && metodo === 'POST' && sala[2] === '/entrar') return entrarNaSala(pedido, env, sala[1])
  if (sala && metodo === 'POST' && sala[2] === '/recusar') return recusarSala(pedido, env, sala[1])
  if (sala && metodo === 'POST' && sala[2] === '/revanche') return pedirRevanche(pedido, env, sala[1])
  if (sala && metodo === 'POST' && sala[2] === '/bloquear') return bloquearNaSala(pedido, env, sala[1])
  if (sala && metodo === 'POST' && sala[2] === '/denunciar') return denunciarNaSala(pedido, env, sala[1])
  if (sala && metodo === 'GET' && sala[2] === '/ws') return conectarNaSala(pedido, env, sala[1])
  if (sala && metodo === 'GET' && sala[2] === '/replay') return verReplayDaSala(pedido, env, sala[1])
  throw new Falha(404, 'nao-encontrado')
}

export default {
  async fetch(pedido: Request, env: Ambiente): Promise<Response> {
    const origem = origemPermitida(pedido, env)
    if (pedido.method === 'OPTIONS') {
      if (!origem) return new Response(null, { status: 403 })
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origem,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
          'Access-Control-Max-Age': '600',
          Vary: 'Origin',
        },
      })
    }
    try {
      return comCors(await rotear(pedido, env, new URL(pedido.url)), origem)
    } catch (erro) {
      if (erro instanceof Falha) return comCors(responder({ erro: erro.message }, erro.status), origem)
      console.error(erro)
      return comCors(responder({ erro: 'erro-interno' }, 500), origem)
    }
  },

  // os dois crons de wrangler.toml: a limpeza uma vez por dia e o chamado pra jogar de hora em hora
  async scheduled(evento: ScheduledController, env: Ambiente) {
    if (evento.cron === CRON_DA_LIMPEZA) await limpezaDiaria(env)
    // o chamado geral pendente primeiro; saindo algum, a rodada comum fica pra próxima hora (o limite de pedidos pra fora)
    else if ((await chamadoGeral(env)) === 0) await chamarPraJogar(env)
  },
} satisfies ExportedHandler<Ambiente>
