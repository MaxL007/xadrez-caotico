import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { derivarChave } from '../conta/senha'
import type { RatingNaConta } from '../jogo/rating'
import type { Ritmo } from '../jogo/relogio'

// Conversa com o servidor público do jogo, na Cloudflare. Quem não entrou numa conta joga contra a
// máquina do mesmo jeito, salvando só neste aparelho.

const API = (import.meta.env.VITE_API_URL as string | undefined) ?? ''
const CHAVE_SESSAO = 'xadrezCaotico:sessao'
const TEMPO_LIMITE_MS = 8000
const CONFERIR_AMIGOS_MS = 15000
/** Com um convite de partida novo esperando resposta, confere bem mais depressa (pedido do usuário, 28/11): o
 * cancelamento de quem chamou aparece aqui quase junto. Só nos primeiros minutos de cada convite, pra um convite
 * esquecido não gastar os pedidos do dia. Quem cancela espera o mesmo tanto antes de sair (`ESPERA_DO_CANCELAMENTO_MS`). */
export const CONFERIR_COM_CONVITE_MS = 2000
const CONVITE_NOVO_MS = 3 * 60 * 1000

export interface Usuario {
  id: string
  nome: string
}

interface Sessao {
  token: string
  usuario: Usuario
}

export class ErroDoServidor extends Error {
  status: number
  constructor(status: number, codigo: string) {
    super(codigo)
    this.status = status
  }
}

function lerSessao(): Sessao | null {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_SESSAO) ?? 'null') as Sessao | null
  } catch {
    return null
  }
}

let sessao = lerSessao()
const ouvintes = new Set<() => void>()

function mudarSessao(nova: Sessao | null) {
  sessao = nova
  try {
    if (nova) localStorage.setItem(CHAVE_SESSAO, JSON.stringify(nova))
    else localStorage.removeItem(CHAVE_SESSAO)
  } catch {
    // sem localStorage a sessão vale só até fechar a página
  }
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function ouvirSessao(ouvinte: () => void) {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

export const sessaoAtual = () => sessao

export function useSessao() {
  return useSyncExternalStore(ouvirSessao, sessaoAtual)
}

/** A sessão venceu ou foi derrubada: volta a ser convidado, sem perder o que está neste aparelho. */
export function esquecerSessao() {
  mudarSessao(null)
}

async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const controle = new AbortController()
  const prazo = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS)
  let resposta: Response
  try {
    resposta = await fetch(`${API}${caminho}`, {
      method: metodo,
      signal: controle.signal,
      headers: {
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(sessao ? { Authorization: `Bearer ${sessao.token}` } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    })
  } catch {
    throw new ErroDoServidor(0, 'sem-conexao')
  } finally {
    clearTimeout(prazo)
  }
  if (!resposta.ok) {
    const erro = (await resposta.json().catch(() => ({}))) as { erro?: string }
    throw new ErroDoServidor(resposta.status, erro.erro ?? 'erro')
  }
  return resposta.json() as Promise<T>
}

// --- conta -------------------------------------------------------------------------------
export async function criarConta(nome: string, senha: string): Promise<string> {
  const r = await pedir<Sessao & { codigoRecuperacao: string }>('POST', '/contas', { nome, chave: await derivarChave(nome, senha) })
  mudarSessao({ token: r.token, usuario: r.usuario })
  return r.codigoRecuperacao
}

export async function entrarNaConta(nome: string, senha: string): Promise<void> {
  const r = await pedir<Sessao>('POST', '/sessoes', { nome, chave: await derivarChave(nome, senha) })
  mudarSessao({ token: r.token, usuario: r.usuario })
}

export async function recuperarConta(nome: string, codigo: string, senhaNova: string): Promise<string> {
  const r = await pedir<Sessao & { codigoRecuperacao: string }>('POST', '/contas/recuperar', { nome, codigo, chaveNova: await derivarChave(nome, senhaNova) })
  mudarSessao({ token: r.token, usuario: r.usuario })
  return r.codigoRecuperacao
}

// os avisos com o jogo fechado (ver src/app/notificacoes.ts e worker/src/push.ts)
export const chaveDosAvisos = () => pedir<{ chave: string | null }>('GET', '/push/chave')
/** `fuso` são os minutos do getTimezoneOffset (o lembrete pra jogar sai de dia) e `lembretes`, se a pessoa quer o lembrete
 * neste aparelho. */
export const inscreverAvisos = (inscricao: { endpoint: string; p256dh: string; auth: string; idioma: string; fuso: number; lembretes: boolean }) => pedir('POST', '/push', inscricao)
export const sairDosAvisos = (endpoint: string) => pedir('POST', '/push/sair', { endpoint })
/** O aviso de teste das Configurações, pra este aparelho. */
export const testarOsAvisos = (endpoint: string) => pedir<{ ok: boolean; resultado: string }>('POST', '/push/teste', { endpoint })

export async function sairDaConta() {
  // a bolinha verde apaga antes de a sessão acabar
  if (sessao) await pedir('POST', '/presenca/sair', { token: sessao.token }).catch(() => undefined)
  // os avisos desta conta não chegam mais neste aparelho (pra quem entrar depois nele)
  if (sessao && 'serviceWorker' in navigator) {
    const inscricao = await navigator.serviceWorker
      .getRegistration()
      .then((registro) => registro?.pushManager?.getSubscription())
      .catch(() => null)
    if (inscricao) await sairDosAvisos(inscricao.endpoint).catch(() => undefined)
  }
  await pedir('POST', '/sessoes/sair').catch(() => {
    // sem conexão: a sessão vence sozinha no servidor
  })
  mudarSessao(null)
}

export async function excluirConta(senha: string) {
  if (!sessao) return
  await pedir('POST', '/contas/excluir', { chave: await derivarChave(sessao.usuario.nome, senha) })
  mudarSessao(null)
}

// --- partidas salvas ---------------------------------------------------------------------
export interface RegistroRemoto {
  store: string
  dados: { id: string; atualizadaEm?: number }
  atualizadoEm: number
}

export function listarRegistrosDesde(desde: number) {
  return pedir<{ registros: RegistroRemoto[]; fim: boolean }>('GET', `/registros?desde=${desde}`)
}

export async function enviarLote(registros: { store: string; dados: unknown }[]) {
  await pedir('POST', '/registros', { registros })
}

// --- amigos ------------------------------------------------------------------------------
export interface Jogador {
  idJogador: string
  nome: string
  /** Sugestão do jogo ('peao-brancas') ou foto própria ('foto:<versão>'). */
  avatar: string | null
  moldura: string | null
  /** Só nos amigos aceitos: está com o jogo aberto agora. */
  online?: boolean
}

export interface Amigos {
  meuId: string
  /** O código do convite por link e QR Code: só quem recebe o link conhece. Fica o mesmo até a pessoa gerar outro. */
  meuConvite: string
  /** `aceitouEm`: o amigo fez a amizade valer na última semana (confirmou o meu pedido ou abriu o meu link). O título em
   * uso e o rating das ranqueadas (o servidor de antes não manda). */
  amigos: (Jogador & { aceitouEm?: number; titulo?: string | null; rating?: RatingNaConta })[]
  /** `expiraEm`: o pedido sem resposta some nessa hora (30 dias depois de feito). */
  convitesRecebidos: (Jogador & { expiraEm?: number })[]
  convitesEnviados: (Jogador & { expiraEm?: number })[]
  partidasRecebidas: (Jogador & { codigo: string; minhaCor: 'w' | 'b'; ritmo?: Ritmo | null })[]
  /** Quem a pessoa bloqueou. */
  bloqueados?: Jogador[]
}

export interface Retrospecto {
  partidas: number
  vitorias: number
  derrotas: number
  empates: number
}

export interface Perfil extends Jogador {
  /** O título em uso (o servidor de antes não manda). */
  titulo?: string | null
  desde: number
  geral: Retrospecto
  entreVoces: Retrospecto
  /** As conquistas do amigo: as recebidas e quanto ele já contou de cada medida. */
  conquistas: { recebidas: string[]; contagem: Record<string, number> }
  /** O rating das ranqueadas (o servidor de antes não manda). */
  rating?: RatingNaConta
}

export const listarAmigos = () => pedir<Amigos>('GET', '/amigos')
/** Aceitar um convite recebido é convidar de volta. */
export const convidarAmigo = (busca: string) => pedir<Jogador & { status: 'pendente' | 'aceita' }>('POST', '/amigos', { busca })
/** Serve também pra recusar um convite recebido e cancelar um enviado. */
export const removerAmigo = (idJogador: string) => pedir('POST', `/amigos/${idJogador}/remover`)
export const verPerfil = (idJogador: string) => pedir<Perfil>('GET', `/amigos/${idJogador}`)
/** Quem mandou o convite do link: não precisa de conta. */
export const verConvite = (codigo: string) => pedir<Jogador>('GET', `/convites/${codigo}`)
/** O pedido de amizade do dono do link chega pra conta aberta; 'aceita' quando ela já tinha convidado o dono. */
export const receberConvite = (codigo: string) => pedir<Jogador & { status: 'pendente' | 'aceita' }>('POST', '/amigos/convite', { codigo })
/** Um link de convite novo: o de agora e o QR Code dele deixam de valer. */
export const trocarConvite = () => pedir<{ meuConvite: string }>('POST', '/amigos/convite/novo')

/** O que cada peça veste: `{ p: { cabeca: 'elmo' } }`, só o que foge do padrão. */
export type EscolhasDasPecas = Record<string, Record<string, string>>
/** Brancas e pretas se vestem separadas (pedido do usuário, 13/12). */
export type EscolhasPorCor = Record<'w' | 'b', EscolhasDasPecas>

type MeuPerfil = Omit<Perfil, 'entreVoces'> & { tudoLiberado: boolean; personalizacao: EscolhasDasPecas; personalizacaoPorCor?: EscolhasPorCor; itens: string[]; pagos?: Record<string, number>; conquistas: string[]; titulo: string | null }
let perfilEmCurso: Promise<MeuPerfil> | null = null
/** `tudoLiberado`: a conta pode usar o que ainda não está aberto pra todos, como as molduras e a personalização. Quem
 * pede enquanto um pedido está a caminho recebe a mesma resposta: ao abrir o jogo, o que as peças vestem e o título
 * pediam o perfil juntos, duas vezes (pedido do usuário, 11/12: aliviar o servidor). */
export function lerMeuPerfil(): Promise<MeuPerfil> {
  perfilEmCurso ??= pedir<MeuPerfil>('GET', '/perfil').finally(() => {
    perfilEmCurso = null
  })
  return perfilEmCurso
}
/** Compra um equipamento com óticoins; devolve o saldo e os itens comprados. */
export const comprarNaLoja = (item: string) => pedir<{ oticoins: number; itens: string[]; pagos?: Record<string, number> }>('POST', '/loja/comprar', { item })
/** A escolha vale só pra cor pedida: brancas e pretas se vestem separadas. */
// --- pacotes de óticoins (Mercado Pago, worker/src/pagamentos.ts) ------------------------------------
export type StatusDaCompra = 'aberta' | 'paga' | 'devolvida'
export interface SituacaoDaCompra {
  status: StatusDaCompra
  /** O que o Mercado Pago disse por último (pending, rejected…), enquanto a compra está aberta. */
  situacao: string | null
  pacote: string
  oticoins: number
  saldo: number
}
export const lerPacotes = () => pedir<{ ligado: boolean; jaComprados: string[] }>('GET', '/oticoins/pacotes')
export const comprarPacote = (pacote: string, voltar: string) => pedir<{ compra: string; endereco: string }>('POST', '/oticoins/comprar', { pacote, voltar })
export const verCompra = (id: string) => pedir<SituacaoDaCompra>('GET', `/oticoins/compras/${id}`)

export const salvarEscolhaDaPeca = (cor: 'w' | 'b', peca: string, parte: string, opcao: string) =>
  pedir<{ personalizacaoPorCor: EscolhasPorCor }>('POST', '/perfil/personalizacao', { peca, parte, opcao, cor })
export const mudarAparencia = (aparencia: { avatar?: string; moldura?: string }) => pedir('POST', '/perfil/aparencia', aparencia)
/** O título embaixo do nome na partida (null tira); o servidor confere as conquistas. */
export const mudarTitulo = (titulo: string | null) => pedir<{ titulo: string | null }>('POST', '/perfil/titulo', { titulo })
export const enviarFoto = (foto: string) => pedir<{ avatar: string }>('POST', '/perfil/foto', { foto })
export const lerConquistas = () => pedir<{ oticoins: number; recebidas: string[]; convites: number }>('GET', '/conquistas')
/** As recompensas por vitória da última hora: `recebidas` são as horas em que entraram, no relógio do servidor (`agora`). */
export interface RecompensasDaHora {
  limite: number
  recebidas: number[]
  agora: number
}
/** Paga as vitórias contra a máquina; `jaPagas` são as que o servidor já registrou, agora ou antes (pagas ou sem prêmio,
 * por terem chegado com as vagas da hora usadas: essas vêm em `semPremio`). */
export const receberVitorias = (partidas: string[]) =>
  pedir<{ oticoins: number; pagas: { id: string; oticoins: number }[]; semPremio?: string[]; invalidas?: string[]; jaPagas: string[]; recompensas?: RecompensasDaHora }>('POST', '/vitorias/receber', {
    partidas,
  })
export const lerRecompensas = () => pedir<RecompensasDaHora>('GET', '/vitorias/recompensas')
/** Avisa o servidor que uma partida contra a máquina começou: sem esse bilhete, a vitória dela não paga óticoins. */
export const pedirBilhete = (partida: string, dificuldade: string, ritmo: Ritmo | null, lances: number) =>
  pedir('POST', '/partidas/bilhete', { partida, dificuldade, ritmo, lances })
/** Os bilhetes de reserva (pras partidas que começam sem internet): descarta os que o aparelho usou em partidas que não
 * venceu e devolve os livres, completados até 6, com a hora em que cada um nasceu e a de agora (no relógio do servidor). */
export const pedirReservas = (descartar: string[]) =>
  pedir<{ reservas: { id: string; criadoEm: number }[]; agora: number }>('POST', '/bilhetes/reserva', { descartar })
/** O progresso contado neste aparelho, pros amigos verem no perfil. */
export const guardarProgresso = (contagem: Record<string, number>) => pedir('POST', '/conquistas/progresso', { contagem })
/** O jogo está aberto e à vista: os amigos veem a bolinha verde. */
export const marcarPresenca = () => pedir('POST', '/presenca')
/** Saiu do jogo. O sendBeacon chega mesmo com a página fechando, mas não manda cabeçalho: o token vai no corpo. */
export function avisarQueSaiu() {
  if (sessao && typeof navigator.sendBeacon === 'function') navigator.sendBeacon(`${API}/presenca/sair`, JSON.stringify({ token: sessao.token }))
}
/** O bônus das aulas da entrada: `pago` é o que entrou agora (0 se a conta já tinha recebido). */
export const receberBonusDoTutorial = () => pedir<{ pago: number; oticoins: number }>('POST', '/tutorial/concluir', {})

export const receberConquistas = (ids: string[]) => pedir<{ oticoins: number; novas: string[]; recebidas: string[] }>('POST', '/conquistas/receber', { ids })
export const enderecoDaFoto = (idJogador: string, versao: string) => `${API}/fotos/${idJogador}?v=${versao}`

/** Quando este aparelho viu cada convite de partida pela primeira vez (o `codigo` da sala). */
const convitesVistos = new Map<string, number>()

/** O convite sumiu (aceito noutro aparelho, recusado ou cancelado por quem chamou): o aviso dele sai da bandeja também. */
function fecharAvisoDoConvite(codigo: string) {
  if (!('serviceWorker' in navigator)) return
  void navigator.serviceWorker.getRegistration().then((registro) =>
    registro?.getNotifications({ tag: `convite-${codigo}` }).then((avisos) => avisos.forEach((aviso) => aviso.close())),
  ).catch(() => undefined)
}

/** Confere de tempos em tempos, enquanto a aba está à vista: convites chegam sem precisar recarregar a página. Com um
 * convite de partida novo, bem mais depressa; e na volta pro jogo, na hora. */
export function useAmigos() {
  const token = useSessao()?.token
  const [lido, setLido] = useState<{ token: string; amigos: Amigos } | null>(null)

  const atualizar = useCallback(async () => {
    if (!token) return
    try {
      const amigos = await listarAmigos()
      const agora = Date.now()
      const codigos = new Set(amigos.partidasRecebidas.map((p) => p.codigo))
      for (const codigo of codigos) if (!convitesVistos.has(codigo)) convitesVistos.set(codigo, agora)
      for (const codigo of [...convitesVistos.keys()])
        if (!codigos.has(codigo)) {
          convitesVistos.delete(codigo)
          fecharAvisoDoConvite(codigo)
        }
      setLido({ token, amigos })
    } catch (erro) {
      if (erro instanceof ErroDoServidor && erro.status === 401) esquecerSessao()
    }
  }, [token])

  useEffect(() => {
    if (!token) return
    void atualizar()
    let ultima = Date.now()
    // o relógio anda a cada 2 s, mas só pede ao servidor no ritmo de agora: 2 s com um convite novo, senão 15 s
    const relogio = setInterval(() => {
      if (document.hidden) return
      const agora = Date.now()
      const temConviteNovo = [...convitesVistos.values()].some((visto) => agora - visto < CONVITE_NOVO_MS)
      if (agora - ultima < (temConviteNovo ? CONFERIR_COM_CONVITE_MS : CONFERIR_AMIGOS_MS) - 100) return
      ultima = agora
      void atualizar()
    }, CONFERIR_COM_CONVITE_MS)
    // de volta pro jogo: confere na hora (com ele escondido, nada foi conferido)
    const aoVoltar = () => {
      if (document.hidden) return
      ultima = Date.now()
      void atualizar()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      clearInterval(relogio)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [token, atualizar])

  return { amigos: lido && lido.token === token ? lido.amigos : null, atualizar }
}

// --- salas -------------------------------------------------------------------------------
export interface SalaNaLista {
  codigo: string
  minhaCor: 'w' | 'b'
  brancas: string | null
  pretas: string | null
  status: 'aguardando' | 'andamento' | 'fim' | 'expirada' | 'recusada'
  resultado: 'brancas' | 'pretas' | 'empate' | null
  motivo: string | null
  /** Blitz: o ritmo, com o relógio no servidor. */
  ritmo?: Ritmo | null
  /** Partida do adversário automático. */
  automatica?: boolean
  /** Partida ranqueada (vale rating) e quanto o meu mudou nela (null: não contou). */
  ranqueada?: boolean
  minhaVariacao?: number | null
  atualizadaEm: number
}

export const criarSala = (cor: 'w' | 'b' | 'sorteio', amigo: string, ritmo: Ritmo | null = null) => pedir<{ codigo: string; cor: 'w' | 'b' }>('POST', '/salas', { cor, amigo, ritmo })
export const entrarEmSala = (codigo: string) => pedir<{ codigo: string; cor: 'w' | 'b' }>('POST', `/salas/${codigo}/entrar`)
export const recusarSala = (codigo: string) => pedir('POST', `/salas/${codigo}/recusar`)
/** Outra partida com quem jogou a sala `codigo`. Se ele já tinha chamado, entra nessa. */
export const pedirRevanche = (codigo: string, cor: 'w' | 'b') => pedir<{ codigo: string; cor: 'w' | 'b' }>('POST', `/salas/${codigo}/revanche`, { cor })
export const listarSalas = () => pedir<{ salas: SalaNaLista[] }>('GET', '/salas')
/** O replay de uma partida terminada com um amigo: os lances, o golpe de cada captura e o que as peças vestiam (as de
 * antes do replay vêm sem os golpes e as vestimentas). */
export interface ReplayDaSala {
  minhaCor: 'w' | 'b'
  brancas: string | null
  pretas: string | null
  resultado: 'brancas' | 'pretas' | 'empate' | null
  motivo: string | null
  lances: string[]
  golpes: Record<string, string>
  vestimentas: Partial<Record<'w' | 'b', Record<string, Record<string, string>>>>
}
export const lerReplayDaSala = (codigo: string) => pedir<ReplayDaSala>('GET', `/salas/${codigo}/replay`)
export const enderecoDaSala = (codigo: string) => `${API.replace(/^http/, 'ws')}/salas/${codigo}/ws`

// --- adversário automático, bloquear e denunciar ---------------------------------------------
export type SituacaoNaFila = { estado: 'procurando' | 'fora' } | { estado: 'achou'; codigo: string; cor: 'w' | 'b' }
/** Entra na fila do adversário automático (blitz no ritmo escolhido): a ranqueada vale rating, a clássica não. */
export const entrarNaFila = (ritmo: Ritmo, ranqueada: boolean) => pedir<SituacaoNaFila>('POST', '/fila', { ritmo, ranqueada })
/** Continua na fila e diz se já achou alguém. */
export const verFila = () => pedir<SituacaoNaFila>('GET', '/fila')
export const sairDaFila = () => pedir('POST', '/fila/sair')
export type MotivoDaDenuncia = 'nome' | 'foto' | 'trapaca' | 'comportamento'
export const MOTIVOS_DA_DENUNCIA: MotivoDaDenuncia[] = ['nome', 'foto', 'trapaca', 'comportamento']
/** Bloqueia quem jogou a sala `codigo` com a pessoa. */
export const bloquearNaSala = (codigo: string) => pedir('POST', `/salas/${codigo}/bloquear`)
export const denunciarNaSala = (codigo: string, motivo: MotivoDaDenuncia) => pedir('POST', `/salas/${codigo}/denunciar`, { motivo })
export const desbloquear = (idJogador: string) => pedir('POST', `/bloqueios/${idJogador}/remover`)
