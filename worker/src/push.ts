// As notificações com o jogo fechado (Web Push): o aparelho se inscreve no serviço de push do navegador (o do Chrome, o
// da Apple, o do Firefox), e o servidor manda o aviso pra esse endereço quando algo acontece longe da tela: o adversário
// jogou, a partida acabou, chegou um convite. O navegador mostra o aviso mesmo com o jogo em segundo plano ou fechado.
//
// Tudo com a WebCrypto, sem biblioteca:
// - a mensagem vai cifrada pro aparelho (RFC 8291, "aes128gcm"): só ele lê, o serviço de push não;
// - o servidor se identifica com um JWT assinado (VAPID, RFC 8292). A chave privada fica no segredo VAPID_PRIVADA (JWK)
//   e a pública em VAPID_PUBLICA (base64url, 65 bytes). Sem as duas (o simulador dos testes), nada é enviado.

import { comMaiusculas } from '../../src/textos/maiusculas'

export interface InscricaoPush {
  endpoint: string
  /** A chave pública do aparelho (base64url, 65 bytes) e o segredo de autenticação (base64url, 16 bytes). */
  p256dh: string
  auth: string
}

export interface AvisoPush {
  titulo: string
  texto: string
  /** O que abre ao tocar no aviso (relativo ao site). */
  url: string
  /** Avisos com a mesma etiqueta se substituem (a vez numa partida, por exemplo). */
  etiqueta: string
  /** Os botões do aviso (o Android mostra até dois): cada um abre o seu endereço, relativo ao site. */
  acoes?: { acao: string; titulo: string; url: string }[]
  /** A figura grande do aviso, relativa ao site (o retrato de uma peça, em public/avatares). */
  icone?: string
  /** O jeito de chamar atenção no service worker: 'urgente' (a vez, o convite), 'calmo' (o lembrete) ou o de sempre. */
  tom?: 'urgente' | 'calmo'
  /** Mostra mesmo com o jogo aberto e à vista (o aviso de teste das Configurações). */
  mostrarSempre?: boolean
}

/** Quanto tempo o serviço de push guarda o aviso esperando o aparelho ligar, e a pressa dele. */
export interface Entrega {
  ttl: number
  urgencia: 'very-low' | 'low' | 'normal' | 'high'
}
const ENTREGA_URGENTE: Entrega = { ttl: 24 * 60 * 60, urgencia: 'high' }

/** Os serviços de push conhecidos: o servidor só manda pra eles (e não pra um endereço qualquer que alguém inscreva). */
const SERVICOS_DE_PUSH = [/\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^push\.services\.mozilla\.com$/]

export function enderecoDePushValido(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 1024) return false
  try {
    const url = new URL(endpoint)
    return url.protocol === 'https:' && SERVICOS_DE_PUSH.some((servico) => servico.test(url.hostname))
  } catch {
    return false
  }
}

const texto = new TextEncoder()

export function paraBase64Url(bytes: Uint8Array): string {
  let binario = ''
  for (const b of bytes) binario += String.fromCharCode(b)
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function deBase64Url(valor: string): Uint8Array {
  const base64 = valor.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (valor.length % 4)) % 4)
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
}

function juntar(...partes: Uint8Array[]): Uint8Array {
  const total = new Uint8Array(partes.reduce((s, p) => s + p.length, 0))
  let i = 0
  for (const p of partes) {
    total.set(p, i)
    i += p.length
  }
  return total
}

async function hmac(chave: Uint8Array, dados: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', chave, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, dados))
}

/** O HKDF de um bloco só (até 32 bytes), como a RFC 8291 usa: extrai com o sal e expande com a informação. */
async function hkdf(sal: Uint8Array, ikm: Uint8Array, info: Uint8Array, tamanho: number): Promise<Uint8Array> {
  const prk = await hmac(sal, ikm)
  return (await hmac(prk, juntar(info, new Uint8Array([1])))).slice(0, tamanho)
}

/**
 * Cifra a mensagem pro aparelho (RFC 8291). `chaveDoServidor` e `sal` só se passam nos testes (pra conferir com os
 * valores do exemplo da RFC); no envio de verdade são sorteados.
 */
export async function cifrar(
  mensagem: Uint8Array,
  inscricao: Pick<InscricaoPush, 'p256dh' | 'auth'>,
  teste: { chaveDoServidor?: CryptoKeyPair; sal?: Uint8Array } = {},
): Promise<Uint8Array> {
  const publicaDoAparelho = deBase64Url(inscricao.p256dh)
  const segredoDoAparelho = deBase64Url(inscricao.auth)
  const doServidor = teste.chaveDoServidor ?? ((await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair)
  const publicaDoServidor = new Uint8Array((await crypto.subtle.exportKey('raw', doServidor.publicKey)) as ArrayBuffer)
  const aparelho = await crypto.subtle.importKey('raw', publicaDoAparelho, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  // os tipos da Cloudflare chamam o campo de `$public`; o runtime (e o padrão da WebCrypto) usa `public`
  const troca = { name: 'ECDH', public: aparelho } as unknown as SubtleCryptoDeriveKeyAlgorithm
  const segredoEcdh = new Uint8Array(await crypto.subtle.deriveBits(troca, doServidor.privateKey, 256))
  // a chave de entrada amarra o segredo do aparelho, a troca de chaves e as duas chaves públicas
  const ikm = await hkdf(segredoDoAparelho, segredoEcdh, juntar(texto.encode('WebPush: info\0'), publicaDoAparelho, publicaDoServidor), 32)
  const sal = teste.sal ?? crypto.getRandomValues(new Uint8Array(16))
  const chaveDoConteudo = await hkdf(sal, ikm, texto.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(sal, ikm, texto.encode('Content-Encoding: nonce\0'), 12)
  // um registro só: a mensagem e o delimitador do último registro (2)
  const aes = await crypto.subtle.importKey('raw', chaveDoConteudo, { name: 'AES-GCM' }, false, ['encrypt'])
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, juntar(mensagem, new Uint8Array([2]))))
  // o cabeçalho: o sal, o tamanho do registro (4096), o tamanho da chave e a chave pública do servidor
  const cabecalho = new Uint8Array(16 + 4 + 1 + publicaDoServidor.length)
  cabecalho.set(sal, 0)
  new DataView(cabecalho.buffer).setUint32(16, 4096)
  cabecalho[20] = publicaDoServidor.length
  cabecalho.set(publicaDoServidor, 21)
  return juntar(cabecalho, cifrado)
}

/** O JWT do VAPID (RFC 8292): diz ao serviço de push quem manda, assinado com a chave privada do servidor. */
export async function jwtDoVapid(endpoint: string, chavePrivadaJwk: string, assunto: string, agora = Date.now()): Promise<string> {
  const jwk = JSON.parse(chavePrivadaJwk) as JsonWebKey
  const chave = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const parte = (objeto: unknown) => paraBase64Url(texto.encode(JSON.stringify(objeto)))
  const corpo = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 60 * 60, sub: assunto })}`
  // a WebCrypto já devolve a assinatura no formato do JWS (r e s, 32 bytes cada)
  const assinatura = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, texto.encode(corpo)))
  return `${corpo}.${paraBase64Url(assinatura)}`
}

export interface ChavesDoVapid {
  VAPID_PUBLICA?: string
  VAPID_PRIVADA?: string
}

/** Quem manda os avisos, pro serviço de push: o endereço do jogo (sem e-mail de ninguém). */
const ASSUNTO = 'https://maxl007.github.io/xadrez-caotico/'

/**
 * Manda um aviso pra uma inscrição. Devolve 'ok', 'expirou' (o serviço diz que o aparelho saiu: apaga-se a inscrição)
 * ou 'falhou' (tenta-se de novo no próximo aviso).
 */
export async function enviarAviso(inscricao: InscricaoPush, aviso: AvisoPush, chaves: ChavesDoVapid, entrega: Entrega = ENTREGA_URGENTE): Promise<'ok' | 'expirou' | 'falhou' | 'sem-chaves'> {
  if (!chaves.VAPID_PUBLICA || !chaves.VAPID_PRIVADA) return 'sem-chaves'
  if (!enderecoDePushValido(inscricao.endpoint)) return 'expirou'
  try {
    const corpo = await cifrar(texto.encode(JSON.stringify(aviso)), inscricao)
    const jwt = await jwtDoVapid(inscricao.endpoint, chaves.VAPID_PRIVADA, ASSUNTO)
    const resposta = await fetch(inscricao.endpoint, {
      method: 'POST',
      headers: {
        Authorization: `vapid t=${jwt}, k=${chaves.VAPID_PUBLICA}`,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        // a vez numa partida: um dia no serviço de push, esperando o aparelho ligar, e urgente. O lembrete pra jogar:
        // umas horas, sem pressa (chegar de madrugada ou no dia seguinte não faz sentido)
        TTL: String(entrega.ttl),
        Urgency: entrega.urgencia,
        Topic: aviso.etiqueta.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) || 'aviso',
      },
      body: corpo,
    })
    if (resposta.status === 404 || resposta.status === 410) return 'expirou'
    return resposta.ok ? 'ok' : 'falhou'
  } catch {
    return 'falhou'
  }
}

// --- os avisos de cada coisa, nos três idiomas do jogo -----------------------------------------------------------------

type Idioma = 'pt-BR' | 'en' | 'es'
export const IDIOMAS_DO_AVISO: Idioma[] = ['pt-BR', 'en', 'es']
const idiomaValido = (valor: unknown): Idioma => (IDIOMAS_DO_AVISO.includes(valor as Idioma) ? (valor as Idioma) : 'pt-BR')

/** Os acontecimentos que viram aviso, com o que cada um precisa dizer. */
export type Acontecimento =
  | { tipo: 'vez'; codigo: string; adversario: string; lance: string }
  | { tipo: 'fim'; codigo: string; adversario: string; resultado: 'venceu' | 'perdeu' | 'empate'; motivo: string }
  | { tipo: 'convite-partida'; codigo: string; amigo: string }
  | { tipo: 'pedido-amizade'; amigo: string }
  | { tipo: 'amizade-aceita'; amigo: string }
  | { tipo: 'adversario-achado'; codigo: string; adversario: string }
  /** O lembrete pra jogar (chamados.ts): `vez` escolhe o texto (eles vão variando); com um amigo online, fala dele. No
   * chamado geral, `geral` é o id dele, com o texto próprio em CHAMADOS_GERAIS. */
  | { tipo: 'chamar-pra-jogar'; vez: number; amigoOnline?: { nome: string; avatar: string | null }; geral?: string }
  /** O aviso de teste das Configurações. */
  | { tipo: 'teste' }

/** O retrato de uma peça (public/avatares) como figura do aviso; a foto de alguém não serve (mora no servidor). */
const retrato = (avatar: string | null | undefined) => (avatar && /^(peao|torre|cavalo|bispo|dama|rei)-(brancas|pretas)$/.test(avatar) ? `avatares/${avatar}.webp` : undefined)

/** Os textos do lembrete, um de cada vez: o título, o texto e a peça do retrato. Sem prometer o que o jogo não dá. */
const CHAMADOS: { 'pt-BR': [string, string]; en: [string, string]; es: [string, string]; peca: string }[] = [
  {
    'pt-BR': ['As peças estão prontas', 'O tabuleiro está montado esperando por você. Bora uma partida?'],
    en: ['Your pieces are ready', 'The board is set and waiting for you. Up for a game?'],
    es: ['Tus piezas están listas', 'El tablero está listo y te espera. ¿Una partida?'],
    peca: 'peao-brancas',
  },
  {
    'pt-BR': ['O rei chamou você', 'A corte está reunida no tabuleiro. Venha jogar uma partida'],
    en: ['The king summons you', 'The court has gathered on the board. Come play a game'],
    es: ['El rey te llama', 'La corte está reunida en el tablero. Ven a jugar una partida'],
    peca: 'rei-brancas',
  },
  {
    'pt-BR': ['Hora do xeque-mate?', 'Uma vitória contra a máquina rende óticoins pra Loja'],
    en: ['Checkmate time?', 'A win against the machine earns óticoins for the Shop'],
    es: ['¿Hora del jaque mate?', 'Una victoria contra la máquina da óticoins para la Tienda'],
    peca: 'dama-pretas',
  },
  {
    'pt-BR': ['Tem cinco minutos?', 'Uma blitz contra a máquina cabe em qualquer intervalo'],
    en: ['Got five minutes?', 'A blitz game against the machine fits any break'],
    es: ['¿Tienes cinco minutos?', 'Una partida blitz contra la máquina cabe en cualquier pausa'],
    peca: 'cavalo-brancas',
  },
  {
    'pt-BR': ['As peças sentiram sua falta', 'Escolha a cor e mostre quem manda no tabuleiro'],
    en: ['Your pieces missed you', 'Pick a color and show who rules the board'],
    es: ['Tus piezas te extrañaron', 'Elige el color y muestra quién manda en el tablero'],
    peca: 'torre-pretas',
  },
  {
    'pt-BR': ['Suas habilidades esperam', 'Cada captura vira uma luta. Venha ver a próxima'],
    en: ['Your skills are waiting', 'Every capture becomes a fight. Come see the next one'],
    es: ['Tus habilidades te esperan', 'Cada captura se convierte en una pelea. Ven a ver la próxima'],
    peca: 'bispo-brancas',
  },
]
export const QUANTOS_CHAMADOS = CHAMADOS.length

/** Os textos dos chamados gerais (chamados.ts), pelo id da linha de `chamados_gerais`. */
const CHAMADOS_GERAIS: Record<string, (typeof CHAMADOS)[number]> = {
  // o primeiro, logo depois de os lembretes entrarem no jogo (26/12)
  estreia: {
    'pt-BR': ['Bora jogar uma partida?', 'O tabuleiro está montado e as peças esperam por você. Toque pra começar'],
    en: ['Up for a game?', 'The board is set and your pieces are waiting. Tap to start'],
    es: ['¿Jugamos una partida?', 'El tablero está listo y tus piezas te esperan. Toca para empezar'],
    peca: 'rei-brancas',
  },
}

/** Os botões dos avisos, nos três idiomas. */
const BOTOES = {
  jogar: { 'pt-BR': 'Jogar agora', en: 'Play now', es: 'Jugar ahora' },
  desafiar: { 'pt-BR': 'Desafiar', en: 'Challenge', es: 'Desafiar' },
  lance: { 'pt-BR': 'Jogar o lance', en: 'Make your move', es: 'Hacer tu jugada' },
  convite: { 'pt-BR': 'Ver convite', en: 'View invite', es: 'Ver invitación' },
  responder: { 'pt-BR': 'Responder', en: 'Respond', es: 'Responder' },
  partida: { 'pt-BR': 'Abrir partida', en: 'Open game', es: 'Abrir partida' },
} satisfies Record<string, Record<Idioma, string>>
const botao = (qual: keyof typeof BOTOES, idioma: Idioma, url: string) => ({ acao: qual, titulo: BOTOES[qual][idioma], url })

const MOTIVOS: Record<Idioma, Record<string, string>> = {
  'pt-BR': { 'xeque-mate': 'xeque-mate', tempo: 'no tempo', desistencia: 'por desistência', afogamento: 'afogamento', repeticao: 'repetição', material: 'falta de material', 'cinquenta-lances': '50 lances', acordo: 'acordo' },
  en: { 'xeque-mate': 'checkmate', tempo: 'on time', desistencia: 'by resignation', afogamento: 'stalemate', repeticao: 'repetition', material: 'insufficient material', 'cinquenta-lances': '50 moves', acordo: 'agreement' },
  es: { 'xeque-mate': 'jaque mate', tempo: 'por tiempo', desistencia: 'por abandono', afogamento: 'ahogado', repeticao: 'repetición', material: 'material insuficiente', 'cinquenta-lances': '50 jugadas', acordo: 'acuerdo' },
}

/** O texto com a maiúscula no começo e em cada frase, como todo texto do jogo; o que entra (os nomes) fica como veio. */
function m(partes: TemplateStringsArray, ...valores: unknown[]): string {
  // as partes juntas, com uma marca no lugar dos valores: "{nome} chamou você" não ganha maiúscula no "chamou"
  const pronto = comMaiusculas(partes.join('\u0000')).split('\u0000')
  return pronto.reduce((texto, parte, i) => texto + parte + (i < valores.length ? String(valores[i]) : ''), '')
}

/** O texto do aviso no idioma do aparelho. `url` é relativa ao site do jogo. */
export function avisoDe(acontecimento: Acontecimento, idioma: Idioma): AvisoPush {
  const pt = idioma === 'pt-BR'
  const en = idioma === 'en'
  const motivo = (qual: string) => comMaiusculas(MOTIVOS[idioma][qual] ?? qual)
  switch (acontecimento.tipo) {
    case 'vez': {
      const { adversario, lance } = acontecimento
      return {
        titulo: pt ? m`Sua vez` : en ? m`Your move` : m`Tu turno`,
        texto: pt ? m`${adversario} jogou ${lance}` : en ? m`${adversario} played ${lance}` : m`${adversario} jugó ${lance}`,
        url: `?sala=${acontecimento.codigo}`,
        etiqueta: `sala-${acontecimento.codigo}`,
        acoes: [botao('lance', idioma, `?sala=${acontecimento.codigo}`)],
        icone: retrato('cavalo-brancas'),
        tom: 'urgente',
      }
    }
    case 'fim': {
      const { resultado: r, adversario } = acontecimento
      const titulo = r === 'venceu' ? (pt ? m`Você venceu!` : en ? m`You won!` : m`¡Ganaste!`) : r === 'perdeu' ? (pt ? m`Você perdeu` : en ? m`You lost` : m`Perdiste`) : pt ? m`Empate` : en ? m`Draw` : m`Empate`
      const contra = pt ? m`contra ${adversario}` : en ? m`against ${adversario}` : m`contra ${adversario}`
      const icone = retrato(r === 'venceu' ? 'rei-brancas' : r === 'perdeu' ? 'rei-pretas' : 'torre-brancas')
      return { titulo, texto: `${contra} · ${motivo(acontecimento.motivo)}`, url: `?sala=${acontecimento.codigo}`, etiqueta: `sala-${acontecimento.codigo}`, icone }
    }
    case 'convite-partida': {
      const { amigo } = acontecimento
      return {
        titulo: pt ? m`Convite pra jogar` : en ? m`Game invite` : m`Invitación a jugar`,
        texto: pt ? m`${amigo} chamou você pra uma partida` : en ? m`${amigo} invited you to a game` : m`${amigo} te invitó a una partida`,
        url: '?amigos=1',
        etiqueta: `convite-${acontecimento.codigo}`,
        acoes: [botao('convite', idioma, '?amigos=1')],
        icone: retrato('dama-brancas'),
        tom: 'urgente',
      }
    }
    case 'pedido-amizade': {
      const { amigo } = acontecimento
      return {
        titulo: pt ? m`Pedido de amizade` : en ? m`Friend request` : m`Solicitud de amistad`,
        texto: pt ? m`${amigo} quer ser seu amigo no Xadrez Caótico` : en ? m`${amigo} wants to be your friend in Xadrez Caótico` : m`${amigo} quiere ser tu amigo en Xadrez Caótico`,
        url: '?amigos=1',
        etiqueta: 'amizade',
        acoes: [botao('responder', idioma, '?amigos=1')],
        icone: retrato('peao-brancas'),
      }
    }
    case 'amizade-aceita': {
      const { amigo } = acontecimento
      return {
        titulo: pt ? m`Pedido aceito` : en ? m`Request accepted` : m`Solicitud aceptada`,
        texto: pt ? m`${amigo} aceitou seu convite. Agora vocês são amigos` : en ? m`${amigo} accepted your invitation. You are now friends` : m`${amigo} aceptó tu invitación. Ahora son amigos`,
        url: '?amigos=1',
        etiqueta: 'amizade-aceita',
        acoes: [botao('desafiar', idioma, '?amigos=1')],
        icone: retrato('peao-pretas'),
      }
    }
    case 'adversario-achado': {
      const { adversario } = acontecimento
      return {
        titulo: pt ? m`Adversário encontrado` : en ? m`Opponent found` : m`Rival encontrado`,
        texto: pt ? m`Sua partida contra ${adversario} começou` : en ? m`Your game against ${adversario} has started` : m`Tu partida contra ${adversario} empezó`,
        url: `?sala=${acontecimento.codigo}`,
        etiqueta: `sala-${acontecimento.codigo}`,
        acoes: [botao('partida', idioma, `?sala=${acontecimento.codigo}`)],
        icone: retrato('torre-brancas'),
        tom: 'urgente',
      }
    }
    case 'chamar-pra-jogar': {
      const { amigoOnline } = acontecimento
      // o mesmo lembrete substitui o anterior que ainda estiver na bandeja
      const etiqueta = 'chamar'
      if (amigoOnline) {
        const { nome } = amigoOnline
        return {
          titulo: pt ? m`${nome} está online` : en ? m`${nome} is online` : m`${nome} está en línea`,
          texto: pt ? m`Aproveite e chame pra uma partida amistosa` : en ? m`Challenge your friend to a friendly game` : m`Aprovecha para jugar una partida amistosa`,
          url: '?amigos=1',
          etiqueta,
          acoes: [botao('desafiar', idioma, '?amigos=1'), botao('jogar', idioma, '?jogar=1')],
          icone: retrato(amigoOnline.avatar) ?? retrato('peao-brancas'),
          tom: 'calmo',
        }
      }
      const chamado = (acontecimento.geral && CHAMADOS_GERAIS[acontecimento.geral]) || CHAMADOS[((acontecimento.vez % CHAMADOS.length) + CHAMADOS.length) % CHAMADOS.length]
      const [titulo, texto] = chamado[idioma]
      return { titulo: comMaiusculas(titulo), texto: comMaiusculas(texto), url: '?jogar=1', etiqueta, acoes: [botao('jogar', idioma, '?jogar=1')], icone: retrato(chamado.peca), tom: 'calmo' }
    }
    case 'teste':
      return {
        titulo: pt ? m`Os avisos estão ligados` : en ? m`Notifications are on` : m`Los avisos están activados`,
        texto: pt ? m`É assim que o Xadrez Caótico chama você com o jogo fechado` : en ? m`This is how Xadrez Caótico calls you when the game is closed` : m`Así te llama Xadrez Caótico con el juego cerrado`,
        url: '',
        etiqueta: 'teste',
        acoes: [botao('jogar', idioma, '?jogar=1')],
        icone: retrato('rei-brancas'),
        mostrarSempre: true,
      }
  }
}

export interface AmbienteDoPush extends ChavesDoVapid {
  DB: D1Database
}

/**
 * Avisa a pessoa em todos os aparelhos em que ela ligou os avisos, cada um no idioma dele. Nunca falha pra quem chamou
 * (o aviso é um extra): o que der errado fica de fora. A inscrição que o serviço diz ter expirado é apagada.
 */
export async function avisar(env: AmbienteDoPush, usuarioId: string, acontecimento: Acontecimento): Promise<void> {
  if (!env.VAPID_PUBLICA || !env.VAPID_PRIVADA) return
  try {
    const { results } = await env.DB.prepare('SELECT endpoint, p256dh, auth, idioma FROM inscricoes_push WHERE usuario_id = ?1 LIMIT 10')
      .bind(usuarioId)
      .all<InscricaoPush & { idioma: string }>()
    await Promise.all(
      results.map(async (inscricao) => {
        const resultado = await enviarAviso(inscricao, avisoDe(acontecimento, idiomaValido(inscricao.idioma)), env)
        if (resultado === 'expirou') await env.DB.prepare('DELETE FROM inscricoes_push WHERE endpoint = ?1').bind(inscricao.endpoint).run()
      }),
    )
  } catch {
    // sem a tabela (o banco ainda sem a migração) ou sem banco no momento: fica sem aviso
  }
}

export { idiomaValido }
