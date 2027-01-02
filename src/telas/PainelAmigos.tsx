import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { ChaveTexto, Idioma, Traduzir } from '../textos/idiomas'
import { convidarAmigo, criarSala, desbloquear, entrarEmSala, ErroDoServidor, listarSalas, recusarSala, removerAmigo, trocarConvite, useSessao, verPerfil, type Amigos, type Jogador, type Perfil, type SalaNaLista } from '../dados/servidor'
import { Avatar, MeuId, Placar, RatingDoJogador } from './ElementosDoJogador'
import { PainelConta } from './PainelConta'
import { LeitorDeQrCode, QrCode } from './QrCode'
import { linkDoConvite, receberConviteLido, type ResultadoDoConvite } from '../conta/conviteDeAmizade'
import { PainelConquistas } from './PainelConquistas'
import { PainelDocumentos } from './PainelDocumentos'
import { RITMOS, type Ritmo } from '../jogo/relogio'
import { ratingNaTela, type RatingNaConta } from '../jogo/rating'
import { CONQUISTAS, type Contagem } from '../conta/conquistas'

// Amigos, em duas abas (pedido do usuário, 14/12: melhorar a tela). Em Amigos, o que espera resposta (pedidos de
// amizade e partidas recebidas), as partidas abertas e a lista, com quem está online primeiro, o título e o rating de
// cada um, e o Desafiar que abre a partida amistosa ali mesmo. Em Adicionar, o convite por link e QR Code, a câmera, o
// convite pelo nome ou ID, o ID de quem joga e os convites enviados.

type Amigo = Amigos['amigos'][number]
type Aba = 'amigos' | 'adicionar'

/** Quem ainda não tem ninguém (nem amigo, nem pedido, nem partida chamada, nem bloqueado) começa em Adicionar. */
const abaInicial = (amigos: Amigos | null): Aba =>
  amigos && !amigos.amigos.length && !amigos.convitesRecebidos.length && !amigos.partidasRecebidas.length && !amigos.bloqueados?.length ? 'adicionar' : 'amigos'

/** As conquistas que o amigo já recebeu ou alcançou. */
const conquistasFeitas = ({ conquistas }: Perfil) =>
  CONQUISTAS.filter((c) => conquistas.recebidas.includes(c.id) || (conquistas.contagem[c.medida] ?? 0) >= c.meta).length

/** Acesa e verde: o amigo está com o jogo aberto agora. Só o contorno: está fora. */
function BolinhaOnline({ t, online, tamanho = 10 }: { t: Traduzir; online?: boolean; tamanho?: number }) {
  const rotulo = t(online ? 'amigos.online' : 'amigos.offline')
  return (
    <span
      role="img"
      aria-label={rotulo}
      title={rotulo}
      style={{ width: tamanho, height: tamanho }}
      className={`block shrink-0 rounded-full ${online ? 'bg-[#3fd36b] shadow-[0_0_6px_rgba(63,211,107,0.9)]' : 'border border-[#8f7a58] bg-[#1c120a]'}`}
      data-online={online ? 'sim' : 'nao'}
    />
  )
}

/** O avatar com a bolinha de online no canto, como nos aplicativos de conversa. */
function AvatarComStatus({ t, jogador, tamanho, online }: { t: Traduzir; jogador: Jogador; tamanho: number; online?: boolean }) {
  return (
    <span className="relative block shrink-0" style={{ width: tamanho, height: tamanho }}>
      <Avatar jogador={jogador} tamanho={tamanho} />
      <span className="absolute bottom-0 right-0 rounded-full bg-[#1c120a] p-[2px]">
        <BolinhaOnline t={t} online={online} tamanho={Math.max(10, Math.round(tamanho * 0.22))} />
      </span>
    </span>
  )
}

/** O rating das ranqueadas, pequeno, ao lado do nome: só de quem já jogou alguma. */
function SeloDoRating({ t, rating }: { t: Traduzir; rating?: RatingNaConta }) {
  if (!rating || rating.partidas === 0) return null
  const valor = ratingNaTela(rating.valor, rating.partidas)
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#c9a24a]/40 px-1.5 text-[0.65rem] font-semibold text-[#e6c675]" title={t('perfil.rating', { rating: valor })} data-rating-do-amigo={valor}>
      <IconeTaca className="h-3 w-3" />
      {valor}
    </span>
  )
}

// --- ícones (traço na cor do texto) ---
const traco = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const IconeTaca = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={className} {...traco}>
    <path d="M7 3.5h10v5a5 5 0 0 1-10 0v-5Z" />
    <path d="M7 5.5H4v1.5a3.5 3.5 0 0 0 3.6 3.5M17 5.5h3v1.5a3.5 3.5 0 0 1-3.6 3.5M12 13.5v3.5m-4 3.5h8l-1-3.5H9l-1 3.5Z" />
  </svg>
)
const IconeEspadas = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={className} {...traco}>
    <path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />
    <path d="M9.5 6.5 13 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" />
  </svg>
)
const IconePessoas = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={className} {...traco}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8" />
  </svg>
)
const IconeAdicionar = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={className} {...traco}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6" />
  </svg>
)
const IconeLupa = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={className} {...traco}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </svg>
)
const IconeElo = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={className} {...traco}>
    <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4L11.8 5.8" />
    <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" />
  </svg>
)
const IconeCamera = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={className} {...traco}>
    <path d="M4 8h3l2-2.5h6L17 8h3v11H4Z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
)

const botaoCor = 'rounded-lg border border-[#c9a24a]/40 px-3 py-2 text-sm font-semibold text-[#f5e6c8] transition hover:bg-[#3a2614] disabled:opacity-50'
const botaoPequeno = 'rounded-lg border border-[#c9a24a]/40 px-2.5 py-1.5 text-xs font-semibold text-[#f5e6c8] transition hover:bg-[#3a2614] disabled:opacity-50'
const botaoDourado =
  'rounded-lg border border-[#f3d98b] bg-gradient-to-b from-[#ecd08a] to-[#b8892f] px-3 py-2 text-sm font-semibold text-[#1c120a] transition hover:from-[#f5dc9c] hover:to-[#c99a3c] disabled:opacity-50'
const botaoLink = 'text-xs font-semibold text-[#c9b48a] underline-offset-2 hover:underline disabled:opacity-50'
const cartao = 'rounded-xl border border-[#c9a24a]/30 bg-[#2a1c10]/80 p-3'
const tituloDaSecao = 'flex items-center gap-2 text-sm font-semibold text-[#f5e6c8]'
const escolha = (marcado: boolean) =>
  `rounded-lg border px-1 py-1.5 text-xs font-semibold transition ${marcado ? 'border-[#e6c675] bg-[#c9a24a] text-[#1c120a]' : 'border-[#c9a24a]/40 text-[#f5e6c8] hover:bg-[#3a2614]'}`

const mensagemDeErro = (erro: unknown): ChaveTexto => {
  const codigo = erro instanceof ErroDoServidor ? erro.message : ''
  if (codigo === 'jogador-nao-encontrado') return 'amigos.erroNaoEncontrado'
  if (codigo === 'voce-mesmo') return 'amigos.erroVoceMesmo'
  if (codigo === 'ja-amigos') return 'amigos.erroJaAmigos'
  if (codigo === 'muitos-amigos') return 'amigos.erroMuitosAmigos'
  if (codigo === 'nao-e-amigo') return 'amigos.erroNaoEAmigo'
  if (codigo === 'sala-encerrada') return 'amigos.erroPartidaVencida'
  if (codigo === 'muitos-convites') return 'online.erroMuitosConvites'
  if (codigo === 'muitas-tentativas') return 'conta.erroTentativas'
  return 'conta.erroConexao'
}

function ConvidarAmigos({ t, onConvidou }: { t: Traduzir; onConvidou: () => Promise<void> }) {
  const [busca, setBusca] = useState('')
  const [aviso, setAviso] = useState('')
  const [erro, setErro] = useState<ChaveTexto | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setErro(null)
    setAviso('')
    try {
      const { nome, status } = await convidarAmigo(busca.trim())
      setAviso(t(status === 'aceita' ? 'amigos.aceitou' : 'amigos.convidou', { nome }))
      setBusca('')
      await onConvidou()
    } catch (falha) {
      setErro(mensagemDeErro(falha))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form className={`${cartao} space-y-2`} onSubmit={enviar} data-convidar-pelo-nome>
      <label className="block">
        <span className={`${tituloDaSecao} mb-1.5`}>
          <IconeLupa className="h-4 w-4 text-[#e6c675]" />
          {t('amigos.convidarTitulo')}
        </span>
        <span className="flex gap-2">
          <input
            className="min-w-0 flex-1 rounded-lg border border-[#c9a24a]/40 bg-[#1c120a] px-3 py-2 text-sm text-[#f5e6c8] outline-none placeholder:text-[#8f7a58] focus:border-[#e6c675]"
            placeholder={t('amigos.convidarCampo')}
            maxLength={40}
            autoComplete="off"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <button type="submit" className={`${botaoDourado} shrink-0`} disabled={enviando || !busca.trim()}>
            {t('amigos.convidar')}
          </button>
        </span>
      </label>
      {aviso && (
        <p role="status" className="text-xs font-medium text-[#c9b48a]">
          {aviso}
        </p>
      )}
      {erro && (
        <p role="alert" className="text-xs font-medium text-[#ffb4a8]">
          {t(erro)}
        </p>
      )}
    </form>
  )
}

const mensagemDoConvite = (t: Traduzir, resultado: ResultadoDoConvite) => {
  if (resultado.tipo === 'pedido') return t('amigos.conviteLido', { nome: resultado.de.nome })
  if (resultado.tipo === 'amigos') return t('convite.viraramAmigos', { nome: resultado.de.nome })
  if (resultado.tipo === 'jaAmigos') return t('convite.jaAmigos')
  if (resultado.tipo === 'proprio') return t('convite.proprio')
  if (resultado.tipo === 'invalido') return t('convite.invalido')
  return t('conta.erroConexao')
}

const UM_DIA_MS = 24 * 60 * 60 * 1000

/** Até quando o pedido sem resposta vale (some 30 dias depois de feito). */
function PrazoDoPedido({ t, expiraEm }: { t: Traduzir; expiraEm?: number }) {
  if (!expiraEm) return null
  const dias = Math.ceil((expiraEm - Date.now()) / UM_DIA_MS)
  return (
    <span className="block text-[0.7rem] font-normal text-[#8f7a58]" data-prazo-do-pedido={dias}>
      {dias <= 0 ? t('amigos.expiraHoje') : dias === 1 ? t('amigos.expiraUmDia') : t('amigos.expiraEm', { n: dias })}
    </span>
  )
}

/** O convite de quem joga: o link pra mandar, o QR Code pra mostrar e a câmera pra ler o de um amigo. O link fica o
 * mesmo até a pessoa gerar outro (o antigo deixa de valer). */
function ConvitePorLink({
  t,
  codigo,
  onAtualizar,
  onConviteLido,
}: {
  t: Traduzir
  codigo: string
  onAtualizar: () => Promise<void>
  /** O QR Code lido virou um pedido pra confirmar (ou a amizade): o aviso vai pra aba Amigos, onde ele está. */
  onConviteLido: (aviso: string) => void
}) {
  // o link novo vale na hora, antes de a lista de amigos voltar com ele (e mesmo se ela não voltar)
  const [trocado, setTrocado] = useState<{ de: string; para: string } | null>(null)
  const link = linkDoConvite(trocado?.de === codigo ? trocado.para : codigo)
  const [copiado, setCopiado] = useState(false)
  const [mostrandoQr, setMostrandoQr] = useState(false)
  const [lendo, setLendo] = useState(false)
  const [aviso, setAviso] = useState('')
  const [trocando, setTrocando] = useState<'pergunta' | 'enviando' | null>(null)
  const lidoRef = useRef('')
  const podeCompartilhar = typeof navigator.share === 'function'

  async function gerarOutro() {
    setTrocando('enviando')
    try {
      const { meuConvite } = await trocarConvite()
      setTrocado({ de: codigo, para: meuConvite })
      setCopiado(false)
      setAviso(t('amigos.novoLinkPronto'))
      await onAtualizar()
    } catch (falha) {
      setAviso(t(mensagemDeErro(falha)))
    } finally {
      setTrocando(null)
    }
  }

  async function aoLer(texto: string) {
    // a câmera lê o mesmo código várias vezes por segundo: cada leitura vale uma vez
    if (texto === lidoRef.current) return
    lidoRef.current = texto
    const resultado = await receberConviteLido(texto)
    if (!resultado) {
      setAviso(t('amigos.qrNaoEConvite'))
      return
    }
    setLendo(false)
    await onAtualizar()
    if (resultado.tipo === 'pedido' || resultado.tipo === 'amigos') onConviteLido(mensagemDoConvite(t, resultado))
    else setAviso(mensagemDoConvite(t, resultado))
  }

  return (
    <>
      <div className={`${cartao} space-y-2.5`} data-convite-link>
        <div>
          <p className={tituloDaSecao}>
            <IconeElo className="h-4 w-4 text-[#e6c675]" />
            {t('amigos.conviteTitulo')}
          </p>
          <p className="mt-0.5 text-xs text-[#c9b48a]">{t('amigos.conviteDica')}</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-[#c9a24a]/30 bg-[#1c120a] py-1.5 pl-2.5 pr-1.5">
          <p className="min-w-0 flex-1 select-all truncate font-mono text-[0.7rem] text-[#f5e6c8]" title={link} data-meu-link>
            {link}
          </p>
          <button type="button" className={`${botaoPequeno} shrink-0`} onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopiado(true))}>
            {t(copiado ? 'amigos.linkCopiado' : 'amigos.copiarLink')}
          </button>
        </div>
        <div className={`grid gap-2 ${podeCompartilhar ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {podeCompartilhar && (
            <button type="button" className={botaoDourado} onClick={() => void navigator.share({ title: t('titulo'), text: t('amigos.textoDoConvite'), url: link }).catch(() => undefined)}>
              {t('amigos.compartilhar')}
            </button>
          )}
          <button type="button" className={botaoCor} aria-expanded={mostrandoQr} onClick={() => setMostrandoQr((aberto) => !aberto)}>
            {t(mostrandoQr ? 'amigos.esconderQr' : 'amigos.mostrarQr')}
          </button>
        </div>
        {mostrandoQr && (
          <div className="flex justify-center rounded-lg bg-[#1c120a] py-3">
            <QrCode texto={link} tamanho={208} rotulo={t('amigos.mostrarQr')} />
          </div>
        )}
        {trocando ? (
          <div className="space-y-1.5 rounded-lg border border-[#c9a24a]/30 px-2.5 py-2" data-troca-do-link>
            <p className="text-xs text-[#c9b48a]">{t('amigos.novoLinkPergunta')}</p>
            <div className="flex gap-1.5">
              <button type="button" className={botaoPequeno} disabled={trocando === 'enviando'} onClick={() => void gerarOutro()}>
                {t('amigos.novoLinkConfirmar')}
              </button>
              <button type="button" className={botaoPequeno} disabled={trocando === 'enviando'} onClick={() => setTrocando(null)}>
                {t('amigos.cancelar')}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={botaoLink}
            onClick={() => {
              setAviso('')
              setTrocando('pergunta')
            }}
          >
            {t('amigos.novoLink')}
          </button>
        )}
      </div>
      <div className={`${cartao} space-y-2`}>
        <button
          type="button"
          className={`${botaoCor} flex w-full items-center justify-center gap-2`}
          aria-expanded={lendo}
          onClick={() => {
            lidoRef.current = ''
            setAviso('')
            setLendo((aberto) => !aberto)
          }}
        >
          {!lendo && <IconeCamera className="h-4 w-4 text-[#e6c675]" />}
          {t(lendo ? 'amigos.fecharCamera' : 'amigos.lerQr')}
        </button>
        {lendo && <LeitorDeQrCode t={t} onLido={(texto) => void aoLer(texto)} />}
        {aviso && (
          <p role="status" className="text-xs font-medium text-[#c9b48a]" data-aviso-convite>
            {aviso}
          </p>
        )}
      </div>
    </>
  )
}

/** Quem joga contra o amigo: o placar das partidas entre os dois, você de um lado e ele do outro. */
function PlacarEntreVoces({ t, amigo, perfil }: { t: Traduzir; amigo: Jogador; perfil: Perfil }) {
  // o retrospecto é do amigo: as vitórias dele são as minhas derrotas
  const { vitorias: deles, derrotas: minhas, empates } = perfil.entreVoces
  const lado = (nome: string, valor: number, ganhando: boolean) => (
    <div className="min-w-0 text-center">
      <p className={`font-display text-3xl font-bold leading-none ${ganhando ? 'text-[#e6c675]' : 'text-[#f5e6c8]'}`}>{valor}</p>
      <p className="mt-1 truncate text-xs text-[#c9b48a]">{nome}</p>
    </div>
  )
  return (
    <div className={cartao} data-entre-voces={`${minhas}-${deles}-${empates}`}>
      <p className="mb-2 text-center text-xs font-semibold text-[#c9b48a]">{t('amigos.entreVoces')}</p>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {lado(t('amigos.voce'), minhas, minhas > deles)}
        <p className="text-center text-xs text-[#8f7a58]">{t('amigos.empates', { n: empates })}</p>
        {lado(amigo.nome, deles, deles > minhas)}
      </div>
    </div>
  )
}

function PerfilDoAmigo({
  t,
  idioma,
  amigo,
  enviando,
  onVoltar,
  onPartida,
  onRemover,
}: {
  t: Traduzir
  idioma: Idioma
  amigo: Amigo
  enviando: boolean
  onVoltar: () => void
  onPartida: () => void
  onRemover: () => void
}) {
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [aba, setAba] = useState<'perfil' | 'conquistas'>('perfil')

  useEffect(() => {
    let cancelado = false
    verPerfil(amigo.idJogador)
      .then((p) => {
        if (!cancelado) setPerfil(p)
      })
      .catch(() => {
        if (!cancelado) setFalhou(true)
      })
    return () => {
      cancelado = true
    }
  }, [amigo.idJogador])

  const online = perfil?.online ?? amigo.online
  const titulo = perfil?.titulo ?? amigo.titulo

  return (
    <div className="space-y-3" data-perfil>
      <button type="button" className={botaoLink} onClick={onVoltar}>
        <span aria-hidden>← </span>
        {t('amigos.voltarLista')}
      </button>
      <div className={`${cartao} flex items-center gap-4`}>
        <AvatarComStatus t={t} jogador={amigo} tamanho={76} online={online} />
        <div className="min-w-0 space-y-0.5">
          <p className="truncate font-display text-lg font-semibold leading-tight">{amigo.nome}</p>
          {titulo && (
            <p className="truncate text-xs font-semibold text-[#e6c675]" data-titulo-do-amigo>
              {t(`titulo.${titulo}` as ChaveTexto)}
            </p>
          )}
          <p className={`text-xs font-medium ${online ? 'text-[#7ee29b]' : 'text-[#8f7a58]'}`}>{t(online ? 'amigos.online' : 'amigos.offline')}</p>
          <p className="font-mono text-[0.7rem] text-[#c9b48a]">{t('amigos.perfilId', { id: amigo.idJogador })}</p>
          {perfil && <p className="text-[0.7rem] text-[#c9b48a]">{t('amigos.perfilDesde', { data: new Date(perfil.desde).toLocaleDateString(idioma) })}</p>}
        </div>
      </div>
      <button type="button" className={`${botaoDourado} flex w-full items-center justify-center gap-2`} disabled={enviando} onClick={onPartida}>
        <IconeEspadas className="h-4 w-4" />
        {t('amigos.partidaAmistosa')}
      </button>
      {falhou && <p className="text-xs font-medium text-[#ffb4a8]">{t('conta.erroConexao')}</p>}
      {perfil && (
        <>
          <div role="tablist" aria-label={amigo.nome} className="grid grid-cols-2 gap-1">
            {(
              [
                ['perfil', t('menu.perfil')],
                ['conquistas', t('perfil.abaConquistas', { feitas: conquistasFeitas(perfil), total: CONQUISTAS.length })],
              ] as const
            ).map(([id, nome]) => (
              <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)} className={`truncate ${escolha(aba === id)}`}>
                {nome}
              </button>
            ))}
          </div>
          {aba === 'perfil' ? (
            <>
              <PlacarEntreVoces t={t} amigo={amigo} perfil={perfil} />
              <div>
                <p className="mb-1 text-sm font-medium">{t('amigos.perfilAmistosas')}</p>
                <Placar t={t} retrospecto={perfil.geral} />
              </div>
              <RatingDoJogador t={t} rating={perfil.rating} />
            </>
          ) : (
            // o progresso que o aparelho do amigo contou nas partidas dele contra a máquina
            <PainelConquistas t={t} doAmigo situacao={{ contagem: perfil.conquistas.contagem as Contagem, oticoins: null, recebidas: perfil.conquistas.recebidas }} />
          )}
        </>
      )}
      <div className="border-t border-[#c9a24a]/20 pt-3 text-center">
        <button
          type="button"
          className={`text-xs font-semibold underline-offset-2 hover:underline disabled:opacity-50 ${confirmando ? 'text-[#ffb4a8]' : 'text-[#c9b48a]'}`}
          disabled={enviando}
          onClick={() => (confirmando ? onRemover() : setConfirmando(true))}
        >
          {t(confirmando ? 'amigos.removerConfirmar' : 'amigos.remover')}
        </button>
      </div>
    </div>
  )
}

/** A partida amistosa com o amigo, aberta embaixo dele: o relógio e a cor. */
function EscolhaDaAmistosa({
  t,
  amigo,
  enviando,
  onCriar,
  onCancelar,
}: {
  t: Traduzir
  amigo: Jogador
  enviando: boolean
  onCriar: (cor: 'w' | 'b' | 'sorteio', ritmo: Ritmo | null) => void
  onCancelar: () => void
}) {
  // sem relógio (null) ou blitz num dos ritmos, com o relógio no servidor
  const [ritmo, setRitmo] = useState<Ritmo | null>(null)
  const pecaDaCor = { w: 'bg-[#f5e6c8]', b: 'bg-[#1c120a] border border-[#c9a24a]/60', sorteio: 'bg-gradient-to-r from-[#f5e6c8] from-50% to-[#1c120a] to-50% border border-[#c9a24a]/60' }
  return (
    <div className="space-y-2 border-t border-[#c9a24a]/25 px-3 pb-3 pt-2.5" data-escolha-da-amistosa>
      <p className="text-xs font-semibold text-[#e6c675]">{t('amigos.partidaCom', { nome: amigo.nome })}</p>
      <p className="text-xs text-[#c9b48a]">{t('amigos.relogio')}</p>
      <div role="radiogroup" aria-label={t('amigos.relogio')} className="grid grid-cols-4 gap-1.5" data-ritmo-amistosa>
        {([null, ...RITMOS] as const).map((r) => (
          <button key={r ?? 'normal'} type="button" role="radio" aria-checked={ritmo === r} onClick={() => setRitmo(r)} className={escolha(ritmo === r)} data-ritmo={r ?? 'normal'}>
            {r ?? t('amigos.semRelogio')}
          </button>
        ))}
      </div>
      <p className="text-xs text-[#c9b48a]">{t('amigos.voceJogaDe')}</p>
      <div className="grid grid-cols-3 gap-2">
        {(['w', 'b', 'sorteio'] as const).map((cor) => (
          <button key={cor} type="button" className={`${botaoCor} flex items-center justify-center gap-1.5 px-1`} disabled={enviando} onClick={() => onCriar(cor, ritmo)}>
            <span aria-hidden className={`h-3.5 w-3.5 shrink-0 rounded-full ${pecaDaCor[cor]}`} />
            {t(cor === 'w' ? 'cor.brancas' : cor === 'b' ? 'cor.pretas' : 'online.sorteio')}
          </button>
        ))}
      </div>
      <button type="button" className={botaoLink} onClick={onCancelar}>
        {t('amigos.cancelar')}
      </button>
    </div>
  )
}

/** Um amigo na lista: tocar no nome abre o perfil; o Desafiar abre a partida amistosa embaixo. */
function LinhaDoAmigo({ t, amigo, aberto, onPerfil, onDesafiar, children }: { t: Traduzir; amigo: Amigo; aberto: boolean; onPerfil: () => void; onDesafiar: () => void; children: ReactNode }) {
  return (
    <li className={`rounded-xl border transition ${aberto ? 'border-[#e6c675]/70 bg-[#2a1c10]' : 'border-[#c9a24a]/15 bg-[#2a1c10]/50'}`} data-amigo={amigo.idJogador}>
      <div className="flex items-center gap-2 p-2">
        <button type="button" onClick={onPerfil} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-0.5 text-left transition hover:bg-[#3a2614]/60" aria-label={t('amigos.verPerfilDe', { nome: amigo.nome })}>
          <AvatarComStatus t={t} jogador={amigo} tamanho={44} online={amigo.online} />
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate text-sm font-semibold">{amigo.nome}</span>
              {amigo.aceitouEm && <span className="shrink-0 rounded-full bg-[#c9a24a] px-1.5 text-[0.6rem] font-bold text-[#1c120a]">{t('amigos.novo')}</span>}
              <SeloDoRating t={t} rating={amigo.rating} />
            </span>
            <span className="block truncate text-xs">
              {amigo.titulo && <span className="font-semibold text-[#e6c675]">{t(`titulo.${amigo.titulo}` as ChaveTexto)} · </span>}
              <span className={amigo.online ? 'text-[#7ee29b]' : 'text-[#8f7a58]'}>{t(amigo.online ? 'amigos.online' : 'amigos.offline')}</span>
            </span>
          </span>
        </button>
        <button type="button" className={`${aberto ? botaoCor : botaoDourado} flex shrink-0 items-center gap-1.5 px-2.5`} aria-expanded={aberto} onClick={onDesafiar} data-desafiar>
          <IconeEspadas className="h-4 w-4" />
          {t('amigos.desafiar')}
        </button>
      </div>
      {aberto && children}
    </li>
  )
}

export function PainelAmigos({
  t,
  idioma,
  amigos,
  onAtualizar,
  onAbrirSala,
  onCodigoNaTela,
}: {
  t: Traduzir
  idioma: Idioma
  amigos: Amigos | null
  onAtualizar: () => Promise<void>
  onAbrirSala: (codigo: string) => void
  onCodigoNaTela: (naTela: boolean) => void
}) {
  const sessao = useSessao()
  const [erro, setErro] = useState<ChaveTexto | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [salas, setSalas] = useState<SalaNaLista[]>([])
  const [perfilDe, setPerfilDe] = useState<Amigo | null>(null)
  const [desafiando, setDesafiando] = useState<string | null>(null)
  // o convite lido pela câmera, avisado no alto da aba Amigos
  const [avisoDoConvite, setAvisoDoConvite] = useState('')
  const [busca, setBusca] = useState('')
  // a aba fica onde a pessoa mexeu (tocou na aba ou em algo dentro dela): a lista que volta a cada 15 s, ou o amigo
  // que entrou pelo QR Code, não troca a aba no meio do que ela está fazendo. Antes disso, segue a lista: Adicionar pra
  // quem ainda não tem ninguém, e Amigos quando chega o primeiro pedido.
  const [abaEscolhida, setAbaEscolhida] = useState<Aba | null>(null)
  // quem cria a conta aqui precisa ver o código de recuperação antes de seguir
  const [naTelaDaConta, setNaTelaDaConta] = useState(!sessao)
  const logado = !!sessao && !naTelaDaConta

  // a lista do menu pode ter até 15 s: ao abrir, o painel pede a de agora (quem está online, o bloqueio que acabou de
  // ser feito na partida)
  useEffect(() => {
    if (logado) void onAtualizar()
  }, [logado, onAtualizar])

  useEffect(() => {
    if (!logado) return
    let cancelado = false
    listarSalas()
      .then((r) => {
        if (!cancelado) setSalas(r.salas)
      })
      .catch(() => {
        // sem conexão: o painel abre só com os amigos
      })
    return () => {
      cancelado = true
    }
  }, [logado])

  async function abrirPartida(acao: () => Promise<{ codigo: string }>) {
    setEnviando(true)
    setErro(null)
    try {
      onAbrirSala((await acao()).codigo)
    } catch (falha) {
      setErro(mensagemDeErro(falha))
      setEnviando(false)
      void onAtualizar()
    }
  }

  async function mudar(acao: () => Promise<unknown>) {
    setEnviando(true)
    setErro(null)
    try {
      await acao()
      await onAtualizar()
    } catch (falha) {
      setErro(mensagemDeErro(falha))
    } finally {
      setEnviando(false)
    }
  }

  if (!logado) {
    return (
      <div className="space-y-3">
        <p className="text-sm font-medium">{t('amigos.precisaConta')}</p>
        <PainelConta t={t} onConcluir={() => setNaTelaDaConta(false)} onCodigoNaTela={onCodigoNaTela} documentos={(aba) => <PainelDocumentos idioma={idioma} abaInicial={aba} />} />
      </div>
    )
  }

  const avisoDeErro = erro && (
    <p role="alert" className="text-xs font-medium text-[#ffb4a8]">
      {t(erro)}
    </p>
  )

  if (perfilDe) {
    return (
      <>
        <PerfilDoAmigo
          t={t}
          idioma={idioma}
          amigo={perfilDe}
          enviando={enviando}
          onVoltar={() => setPerfilDe(null)}
          onPartida={() => {
            setPerfilDe(null)
            setAbaEscolhida('amigos')
            setBusca('')
            setDesafiando(perfilDe.idJogador)
          }}
          onRemover={() => {
            void mudar(() => removerAmigo(perfilDe.idJogador)).then(() => setPerfilDe(null))
          }}
        />
        {avisoDeErro}
      </>
    )
  }

  const lista = amigos?.amigos ?? []
  const recebidos = amigos?.convitesRecebidos ?? []
  const partidasRecebidas = amigos?.partidasRecebidas ?? []
  const bloqueados = amigos?.bloqueados ?? []
  const abertas = salas.filter((s) => s.status === 'andamento' || s.status === 'aguardando')
  const esperando = recebidos.length + partidasRecebidas.length
  const aba: Aba = abaEscolhida ?? abaInicial(amigos)
  const online = lista.filter((a) => a.online).length
  // quem está online primeiro; depois, pelo nome
  const termo = busca.trim().toLocaleLowerCase(idioma)
  const aVista = lista
    .filter((a) => !termo || a.nome.toLocaleLowerCase(idioma).includes(termo) || a.idJogador.toLowerCase().includes(termo))
    .sort((a, b) => Number(!!b.online) - Number(!!a.online) || a.nome.localeCompare(b.nome, idioma))

  const abas: [Aba, string, (p: { className: string }) => ReactNode, number][] = [
    ['amigos', t('menu.amigos'), IconePessoas, esperando],
    ['adicionar', t('amigos.abaAdicionar'), IconeAdicionar, 0],
  ]

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={t('menu.amigos')} className="grid grid-cols-2 gap-1 rounded-xl border border-[#c9a24a]/30 bg-[#2a1c10]/70 p-1">
        {abas.map(([id, nome, Icone, novidades]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`aba-${id}`}
            aria-selected={aba === id}
            aria-controls={`painel-${id}`}
            onClick={() => {
              setAbaEscolhida(id)
              setAvisoDoConvite('')
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold transition ${aba === id ? 'bg-[#c9a24a] text-[#1c120a]' : 'text-[#f5e6c8] hover:bg-[#3a2614]'}`}
            data-aba-amigos={id}
          >
            <Icone className="h-4 w-4" />
            {nome}
            {id === 'amigos' && lista.length > 0 && <span className={`text-xs ${aba === id ? 'text-[#1c120a]/70' : 'text-[#c9b48a]'}`}>{lista.length}</span>}
            {novidades > 0 && aba !== id && <span className="rounded-full bg-[#e04b3a] px-1.5 text-[0.65rem] font-bold leading-4 text-white">{novidades}</span>}
          </button>
        ))}
      </div>
      {avisoDeErro}

      {aba === 'amigos' ? (
        <div role="tabpanel" id="painel-amigos" aria-labelledby="aba-amigos" className="space-y-4" onPointerDown={() => setAbaEscolhida('amigos')} onFocus={() => setAbaEscolhida('amigos')}>
          {avisoDoConvite && (
            <p role="status" className="rounded-xl border border-[#3fd36b]/50 bg-[#2a1c10] px-3 py-2 text-xs font-medium text-[#f5e6c8]" data-aviso-convite>
              {avisoDoConvite}
            </p>
          )}
          {esperando > 0 && (
            <section className="space-y-3 rounded-xl border border-[#e6c675]/60 bg-[#2a1c10] p-3" data-pedidos>
              <h4 className={tituloDaSecao}>
                {t('amigos.esperandoVoce')}
                <span className="rounded-full bg-[#e04b3a] px-1.5 text-[0.65rem] font-bold leading-4 text-white">{esperando}</span>
              </h4>
              {recebidos.map((j) => (
                <div key={j.idJogador} className="space-y-2" data-pedido={j.idJogador}>
                  <p className="flex items-center gap-2.5 text-sm">
                    <Avatar jogador={j} tamanho={40} />
                    <span className="min-w-0">
                      {t('amigos.querSerAmigo', { nome: j.nome })}
                      <PrazoDoPedido t={t} expiraEm={j.expiraEm} />
                    </span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={botaoDourado} disabled={enviando} onClick={() => void mudar(() => convidarAmigo(j.idJogador))}>
                      {t('amigos.aceitar')}
                    </button>
                    <button type="button" className={botaoCor} disabled={enviando} onClick={() => void mudar(() => removerAmigo(j.idJogador))}>
                      {t('amigos.recusar')}
                    </button>
                  </div>
                </div>
              ))}
              {partidasRecebidas.map((p) => (
                <div key={p.codigo} className="space-y-2" data-partida-recebida={p.codigo}>
                  <p className="flex items-center gap-2.5 text-sm">
                    <Avatar jogador={p} tamanho={40} />
                    <span className="min-w-0">
                      {t('amigos.chamou', { nome: p.nome })}
                      {p.ritmo && <span className="ml-1.5 font-mono text-xs font-bold text-[#e6c675]">{t('blitz.titulo', { ritmo: p.ritmo })}</span>}
                    </span>
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" className={botaoDourado} disabled={enviando} onClick={() => void abrirPartida(() => entrarEmSala(p.codigo))}>
                      {t('amigos.jogar')}
                    </button>
                    <button type="button" className={botaoCor} disabled={enviando} onClick={() => void mudar(() => recusarSala(p.codigo))}>
                      {t('amigos.recusar')}
                    </button>
                  </div>
                </div>
              ))}
            </section>
          )}

          {abertas.length > 0 && (
            <section className="space-y-1.5" data-partidas-abertas>
              <h4 className={tituloDaSecao}>{t('online.minhas')}</h4>
              {abertas.map((s) => (
                <button
                  key={s.codigo}
                  type="button"
                  onClick={() => onAbrirSala(s.codigo)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#c9a24a]/30 bg-[#2a1c10]/80 px-3 py-2 text-left text-sm transition hover:border-[#e6c675]/70"
                >
                  <span className="min-w-0 truncate font-semibold">
                    {s.brancas ?? '…'} <span className="text-[#8f7a58]">×</span> {s.pretas ?? '…'}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-[#c9b48a]">
                    {s.ritmo && <span className="font-mono font-bold text-[#e6c675]">{s.ritmo}</span>}
                    {t(s.status === 'aguardando' ? 'online.listaAguardando' : 'online.listaAndamento')}
                    <span aria-hidden className="text-[#e6c675]">›</span>
                  </span>
                </button>
              ))}
            </section>
          )}

          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className={tituloDaSecao}>{t('amigos.lista')}</h4>
              {lista.length > 0 && (
                <span className="flex items-center gap-1.5 text-xs text-[#c9b48a]" data-quantos-online={online}>
                  <BolinhaOnline t={t} online={online > 0} tamanho={8} />
                  {t('amigos.quantosOnline', { n: online })}
                </span>
              )}
            </div>
            {lista.length > 6 && (
              <label className="flex items-center gap-2 rounded-lg border border-[#c9a24a]/30 bg-[#1c120a] px-2.5 py-1.5 focus-within:border-[#e6c675]">
                <IconeLupa className="h-4 w-4 shrink-0 text-[#8f7a58]" />
                <input
                  type="search"
                  className="min-w-0 flex-1 bg-transparent text-sm text-[#f5e6c8] outline-none placeholder:text-[#8f7a58]"
                  placeholder={t('amigos.procurar')}
                  aria-label={t('amigos.procurar')}
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
              </label>
            )}
            {lista.length === 0 ? (
              <div className={`${cartao} space-y-2 text-center`}>
                <p className="text-xs text-[#c9b48a]">{t('amigos.vazio')}</p>
                <button type="button" className={`${botaoDourado} inline-flex items-center gap-2`} onClick={() => setAbaEscolhida('adicionar')}>
                  <IconeAdicionar className="h-4 w-4" />
                  {t('amigos.adicionarAmigos')}
                </button>
              </div>
            ) : aVista.length === 0 ? (
              <p className="text-center text-xs text-[#c9b48a]">{t('amigos.ninguemAchado')}</p>
            ) : (
              <ul className="space-y-1.5">
                {aVista.map((amigo) => (
                  <LinhaDoAmigo
                    key={amigo.idJogador}
                    t={t}
                    amigo={amigo}
                    aberto={desafiando === amigo.idJogador}
                    onPerfil={() => setPerfilDe(amigo)}
                    onDesafiar={() => setDesafiando((atual) => (atual === amigo.idJogador ? null : amigo.idJogador))}
                  >
                    <EscolhaDaAmistosa
                      t={t}
                      amigo={amigo}
                      enviando={enviando}
                      onCriar={(cor, ritmo) => void abrirPartida(() => criarSala(cor, amigo.idJogador, ritmo))}
                      onCancelar={() => setDesafiando(null)}
                    />
                  </LinhaDoAmigo>
                ))}
              </ul>
            )}
          </section>

          {bloqueados.length > 0 && (
            <section className="space-y-1.5 border-t border-[#c9a24a]/20 pt-3" data-bloqueados>
              <h4 className={tituloDaSecao}>{t('amigos.bloqueados')}</h4>
              {bloqueados.map((j) => (
                <div key={j.idJogador} className="flex items-center justify-between gap-2 py-0.5">
                  <p className="flex min-w-0 items-center gap-2 text-sm">
                    <Avatar jogador={j} tamanho={28} />
                    <span className="truncate text-[#c9b48a]">{j.nome}</span>
                  </p>
                  <button type="button" className={botaoPequeno} disabled={enviando} onClick={() => void mudar(() => desbloquear(j.idJogador))} data-desbloquear={j.idJogador}>
                    {t('amigos.desbloquear')}
                  </button>
                </div>
              ))}
            </section>
          )}
        </div>
      ) : (
        <div role="tabpanel" id="painel-adicionar" aria-labelledby="aba-adicionar" className="space-y-3" onPointerDown={() => setAbaEscolhida('adicionar')} onFocus={() => setAbaEscolhida('adicionar')}>
          {amigos && lista.length === 0 && <p className="text-xs text-[#c9b48a]">{t('amigos.vazio')}</p>}
          {amigos && (
            <ConvitePorLink
              t={t}
              codigo={amigos.meuConvite}
              onAtualizar={onAtualizar}
              onConviteLido={(aviso) => {
                setAvisoDoConvite(aviso)
                setAbaEscolhida('amigos')
              }}
            />
          )}
          <ConvidarAmigos t={t} onConvidou={onAtualizar} />
          {amigos && <MeuId t={t} id={amigos.meuId} />}
          {!!amigos?.convitesEnviados.length && (
            <section className="space-y-1.5 border-t border-[#c9a24a]/20 pt-3">
              <h4 className={tituloDaSecao}>{t('amigos.convitesEnviados')}</h4>
              {amigos.convitesEnviados.map((j) => (
                <div key={j.idJogador} className="flex items-center justify-between gap-2 py-0.5" data-enviado={j.idJogador}>
                  <p className="flex min-w-0 items-center gap-2 text-sm">
                    <Avatar jogador={j} tamanho={32} />
                    <span className="min-w-0">
                      <span className="block truncate">{j.nome}</span>
                      <PrazoDoPedido t={t} expiraEm={j.expiraEm} />
                    </span>
                  </p>
                  <button type="button" className={botaoPequeno} disabled={enviando} onClick={() => void mudar(() => removerAmigo(j.idJogador))}>
                    {t('amigos.cancelar')}
                  </button>
                </div>
              ))}
            </section>
          )}
        </div>
      )}
    </div>
  )
}
