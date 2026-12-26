// O chamado pra jogar (pedido do usuário, 26/12: "um sistema de notificação que chame o jogador para jogar uma
// partida", no máximo um a cada umas 12 horas). Uma rodada de hora em hora (o cron de wrangler.toml) escolhe quem tem os
// avisos ligados e os lembretes ligados no aparelho, não abre o jogo há umas horas e não foi chamado nas últimas 12, e
// manda o aviso só nos aparelhos em que é dia (das 9h às 22h, no fuso de cada um). Com um amigo online na hora, o aviso
// fala dele; senão, um dos textos de CHAMADOS (push.ts), um de cada vez.
//
// O chamado geral (pedido do usuário, 26/12: "mande uma primeira notificação assim que subir ao GitHub chamando os
// jogadores"): uma linha de `chamados_gerais`, posta por uma migração, chama uma vez todo mundo com os lembretes ligados,
// sem a regra das horas sem jogar nem a das 12 horas, mas só de dia no aparelho. O deploy o aciona logo depois do site
// novo entrar no ar (`POST /chamados/geral`, que só manda o que estiver pendente); quem estava de noite recebe nas
// rodadas da manhã, até `vale_ate`. Quem já foi chamado depois de ele ser criado (`chamado_em`) está feito.

import { avisoDe, enviarAviso, idiomaValido, QUANTOS_CHAMADOS, type AmbienteDoPush, type InscricaoPush } from './push'

const MINUTO = 60 * 1000
const HORA = 60 * MINUTO
const DIA = 24 * HORA

/** No máximo um chamado a cada 12 horas (pedido do usuário). */
export const INTERVALO_DOS_CHAMADOS = 12 * HORA
/** A rodada é de hora em hora e leva uns segundos: sem a folga, o chamado de 12 horas atrás às vezes ficaria pra depois. */
const FOLGA = 5 * MINUTO
/** Quem jogou há pouco não é chamado. */
export const SEM_ABRIR_HA = 3 * HORA
/** Quem sumiu há mais de uma semana é chamado a cada 3 dias, e depois de 30 dias, nunca mais: um aviso que não para
 * faz a pessoa bloquear todos (e perder a vez numa partida e os convites). */
export const SUMIDO = 7 * DIA
export const INTERVALO_DE_QUEM_SUMIU = 3 * DIA
export const DESISTE_DEPOIS = 30 * DIA
/** Só de dia, na hora do aparelho: das 9h às 22h. */
export const ACORDADO_DE = 9
export const ACORDADO_ATE = 22
/** Sem o fuso do aparelho (inscrito antes da migração 0026, até a próxima abertura), o horário de Brasília. */
export const FUSO_PADRAO = 180
/** Quantas pessoas e quantos envios por rodada: cada envio é um pedido pra fora, e o Worker tem um limite deles. */
const PESSOAS_POR_RODADA = 20
const ENVIOS_POR_RODADA = 40
/** Online, como nos Amigos (index.ts). */
const ONLINE_MS = 150 * 1000

export interface Candidato extends InscricaoPush {
  usuario_id: string
  idioma: string
  fuso: number | null
  aberto_em: number | null
  chamado_em: number | null
}

/** A hora no aparelho (0 a 23). `fuso` são os minutos do getTimezoneOffset (180 em Brasília, -60 em Lisboa no verão). */
export function horaNoAparelho(agora: number, fuso: number | null): number {
  const minutos = Math.floor(agora / MINUTO) - (fuso ?? FUSO_PADRAO)
  return Math.floor((((minutos % 1440) + 1440) % 1440) / 60)
}

/** Se já é hora de chamar quem abriu o jogo em `abertoEm` e foi chamado pela última vez em `chamadoEm`. */
export function podeChamar(agora: number, abertoEm: number | null, chamadoEm: number | null): boolean {
  if (!abertoEm) return false
  const longe = agora - abertoEm
  if (longe < SEM_ABRIR_HA || longe > DESISTE_DEPOIS) return false
  const intervalo = longe > SUMIDO ? INTERVALO_DE_QUEM_SUMIU : INTERVALO_DOS_CHAMADOS
  return !chamadoEm || agora - chamadoEm >= intervalo - FOLGA
}

/** Quem chamar nesta rodada, com os aparelhos em que é dia: os nunca chamados primeiro, depois os chamados há mais tempo.
 * `regra` diz quem pode (no chamado geral, todos). */
export function escolherQuemChamar(candidatos: Candidato[], agora: number, regra: (c: Candidato) => boolean = (c) => podeChamar(agora, c.aberto_em, c.chamado_em)): Map<string, Candidato[]> {
  const escolhidos = new Map<string, Candidato[]>()
  let envios = 0
  for (const candidato of candidatos) {
    if (!regra(candidato)) continue
    const hora = horaNoAparelho(agora, candidato.fuso)
    if (hora < ACORDADO_DE || hora >= ACORDADO_ATE) continue
    const aparelhos = escolhidos.get(candidato.usuario_id)
    if (!aparelhos && escolhidos.size >= PESSOAS_POR_RODADA) continue
    if (envios >= ENVIOS_POR_RODADA) break
    envios++
    if (aparelhos) aparelhos.push(candidato)
    else escolhidos.set(candidato.usuario_id, [candidato])
  }
  return escolhidos
}

/** O texto da vez: muda a cada 12 horas e não é o mesmo pra todo mundo na mesma rodada. */
export function textoDaVez(usuarioId: string, agora: number): number {
  let mistura = 0
  for (const letra of usuarioId) mistura = (mistura * 31 + letra.charCodeAt(0)) >>> 0
  return (Math.floor(agora / INTERVALO_DOS_CHAMADOS) + mistura) % QUANTOS_CHAMADOS
}

/** A rodada: devolve quantas pessoas foram chamadas. Sem as chaves do VAPID (o simulador), não faz nada. */
export async function chamarPraJogar(env: AmbienteDoPush, agora = Date.now()): Promise<number> {
  if (!env.VAPID_PUBLICA || !env.VAPID_PRIVADA) return 0
  const { results } = await env.DB.prepare(
    `SELECT i.usuario_id, i.endpoint, i.p256dh, i.auth, i.idioma, i.fuso, u.aberto_em, u.chamado_em
     FROM inscricoes_push i JOIN usuarios u ON u.id = i.usuario_id
     WHERE i.lembretes = 1 AND u.aberto_em BETWEEN ?1 AND ?2 AND (u.chamado_em IS NULL OR u.chamado_em <= ?3)
     ORDER BY u.chamado_em IS NOT NULL, u.chamado_em, u.id LIMIT 500`,
  )
    .bind(agora - DESISTE_DEPOIS, agora - SEM_ABRIR_HA, agora - INTERVALO_DOS_CHAMADOS + FOLGA)
    .all<Candidato>()
  return mandarChamados(env, escolherQuemChamar(results, agora), agora)
}

/** O chamado geral pendente (o mais antigo ainda valendo), pra quem é dia agora. Devolve quantas pessoas foram chamadas. */
export async function chamadoGeral(env: AmbienteDoPush, agora = Date.now()): Promise<number> {
  if (!env.VAPID_PUBLICA || !env.VAPID_PRIVADA) return 0
  const geral = await env.DB.prepare('SELECT id, criado_em FROM chamados_gerais WHERE vale_ate > ?1 ORDER BY criado_em LIMIT 1').bind(agora).first<{ id: string; criado_em: number }>()
  if (!geral) return 0
  const { results } = await env.DB.prepare(
    `SELECT i.usuario_id, i.endpoint, i.p256dh, i.auth, i.idioma, i.fuso, u.aberto_em, u.chamado_em
     FROM inscricoes_push i JOIN usuarios u ON u.id = i.usuario_id
     WHERE i.lembretes = 1 AND (u.chamado_em IS NULL OR u.chamado_em < ?1)
     ORDER BY u.id LIMIT 500`,
  )
    .bind(geral.criado_em)
    .all<Candidato>()
  return mandarChamados(env, escolherQuemChamar(results, agora, () => true), agora, geral.id)
}

/** Marca e manda o chamado pra cada escolhido, em cada aparelho dele em que é dia. */
async function mandarChamados(env: AmbienteDoPush, escolhidos: Map<string, Candidato[]>, agora: number, geral?: string): Promise<number> {
  if (escolhidos.size === 0) return 0
  const ids = JSON.stringify([...escolhidos.keys()])
  // marca antes de mandar: uma rodada que cair no meio não chama ninguém duas vezes
  await env.DB.prepare('UPDATE usuarios SET chamado_em = ?1 WHERE id IN (SELECT value FROM json_each(?2))').bind(agora, ids).run()
  // um amigo online agora, de cada um (o primeiro que aparecer)
  const online = await env.DB.prepare(
    `SELECT c.value AS usuario_id, u.nome, u.avatar FROM json_each(?1) c
     JOIN amizades a ON a.status = 'aceita' AND (a.solicitante_id = c.value OR a.destinatario_id = c.value)
     JOIN usuarios u ON u.id = CASE WHEN a.solicitante_id = c.value THEN a.destinatario_id ELSE a.solicitante_id END
     WHERE u.visto_em > ?2`,
  )
    .bind(ids, agora - ONLINE_MS)
    .all<{ usuario_id: string; nome: string; avatar: string | null }>()
  const amigoOnline = new Map<string, { nome: string; avatar: string | null }>()
  for (const linha of online.results) if (!amigoOnline.has(linha.usuario_id)) amigoOnline.set(linha.usuario_id, { nome: linha.nome, avatar: linha.avatar })
  await Promise.all(
    [...escolhidos].flatMap(([usuarioId, aparelhos]) =>
      aparelhos.map(async (aparelho) => {
        const aviso = avisoDe({ tipo: 'chamar-pra-jogar', vez: textoDaVez(usuarioId, agora), amigoOnline: amigoOnline.get(usuarioId), geral }, idiomaValido(aparelho.idioma))
        // umas horas no serviço de push, sem pressa: chegar de noite ou no dia seguinte não faz sentido
        const resultado = await enviarAviso(aparelho, aviso, env, { ttl: 3 * 60 * 60, urgencia: 'normal' })
        if (resultado === 'expirou') await env.DB.prepare('DELETE FROM inscricoes_push WHERE endpoint = ?1').bind(aparelho.endpoint).run()
      }),
    ),
  )
  return escolhidos.size
}
