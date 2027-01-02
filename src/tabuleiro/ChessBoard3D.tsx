import { aquecerMestre } from '../jogo/mestre'
import { carregandoAsPecas, pecasCarregadas } from '../app/carregamento'
import { PROPAGANDA } from '../app/propaganda/ativa'
import type { ControleDaPropaganda, QuadroDaPropaganda } from '../app/propaganda/tipos'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ABRIR_AMIGOS, ouvirAvisosTocados } from '../app/notificacoes'
import { sessaoAtual } from '../dados/servidor'
import * as THREE from 'three'
import { Chess, type Square } from 'chess.js'
import { useFecharComEsc } from '../app/teclaEsc'
import { carregarLivroDeAberturas, type LivroDeAberturas } from '../jogo/pgnBook'
import { lanceDaDica, maquinaAceitaEmpate, pecasEmPerigo } from '../jogo/engine'
import { AULAS, conferirAula, passarAVezDeVolta } from './fluxo/aulas'
import { CartaoDaAula, type EstadoDaAula } from './CartaoDaAula'
import { marcarTutorialConcluido, receberBonusDasAulas } from '../conta/tutorial'
import { PREMIO_DA_VITORIA, recompensaDaVitoria, RECOMPENSAS_POR_HORA, type RecompensaDaVitoria, verificarConquistas } from '../conta/conquistas'
import { type FimDaPartida, IconeDeCompartilhar, ResultadoDaPartida } from './ResultadoDaPartida'
import { fotoDoFim, type FimParaFoto, type TipoDeFoto } from './compartilhar/fotosDoFim'
import { CompartilharPartida } from './compartilhar/CompartilharPartida'
import { type MostradorDoRelogio, RelogioDaPartida } from './RelogioDaPartida'
import { RelogioDeXadrez, type Ritmo } from '../jogo/relogio'
import { PainelDeLances } from './PainelDeLances'
import { atualizarLutas, desfazerPosesDasLutas } from './combate/lutaSemArma'
import { atualizarPuxoes, desfazerPosesDosPuxoes } from './combate/puxaoDivino'
import { atualizarNocautes, desfazerPosesDosNocautes } from './combate/nocaute'
import { atualizarOitos, desfazerPosesDosOitos } from './combate/oitoEncadeado'
import { atualizarEspirais, desfazerPosesDosEspirais } from './combate/espiralAbsoluto'
import { atualizarPrisoes, desfazerPosesDasPrisoes } from './combate/prisaoDeAreia'
import { atualizarTrovoes, desfazerPosesDosTrovoes } from './combate/trovaoDivino'
import { atualizarPalmas, desfazerPosesDasPalmas } from './combate/palmaCelestial'
import { atualizarPresencas, desfazerPosesDasPresencas } from './combate/presencaDoRei'
import { atualizarColiseus, desfazerPosesDosColiseus } from './combate/coliseu'
import { atualizarAses, desfazerPosesDosAses } from './combate/asDoVolei'
import { atualizarExpansoes, desfazerPosesDasExpansoes } from './combate/expansaoDivina'
import { atualizarLancas, desfazerPosesDasLancas } from './combate/lancaDoCavalo'
import { atualizarIaidos, desfazerPosesDosIaidos } from './combate/iaido'
import { atualizarCeifadoras, desfazerPosesDasCeifadoras } from './combate/ceifadora'
import { atualizarNunchakus, desfazerPosesDosNunchakus } from './combate/nunchaku'
import { atualizarTonfas, desfazerPosesDasTonfas } from './combate/tonfas'
import { atualizarArsenal, desfazerPosesDoArsenal } from './combate/arsenal'
import { atualizarDestaquesDasArmas } from './combate/destaqueDaArma'
import { atualizarFoices, desfazerPosesDasFoices } from './combate/foice'
import { atualizarMartelos, desfazerPosesDosMartelos } from './combate/martelosDoJuizo'
import { atualizarDedos } from './pecas/dedos'
import { atualizarCapas } from './pecas/capa'
import { desesmaecer, esmaecer } from './cena/esmaecer'
import { definirMenosMovimento, menosMovimento, type SensacaoDaPartida } from './sensacao/golpeQuePesa'
import { passarQuadro } from './sensacao/relogioDoJogo'
import { criarVigiaDaTela, type Parada } from './fluxo/vigiaDaTela'
import { ultimasEtapas } from './fluxo/etapaDoLance'
import { aplicarInercia, desfazerInercia } from './sensacao/inercia'
import { Vinheta } from './Vinheta'
import { abafarAmbiente, ambienteDoTabuleiro, configurarSom, definirTomDosGolpes, destravarSom, tocarSom } from '../som/sons'
import { aparelhoFraco, leveAutomaticamente, modoDosSimbolos, painelCobreATela, painelDesenhando, passarParaLeveAutomaticamente, type QualidadeXadrez, useConfigXadrez } from '../jogo/configXadrez'
import { definirDensidadeDosEfeitos } from './sensacao/densidade'
import { type ChaveTexto, tradutor, type Traduzir } from '../textos/idiomas'
import { MenuXadrez } from '../telas/MenuXadrez'
import { listPartidas, novaPartida, type PartidaXadrez, resultadoDaPartida, salvarPartida } from '../dados/xadrezRepo'
import { ouvirDados, useResumoDaNuvem } from '../dados/db'
import { CONFERIR_COM_CONVITE_MS, pedirRevanche, recusarSala, useSessao } from '../dados/servidor'
import { type EstadoDaSala, type LanceDaSala, type ResultadoDaSala } from '../dados/salaAoVivo'
import { registrarAprendizadoDaPartida, type ResultadoPartida as ResultadoPartidaXadrez } from '../dados/xadrezAprendizadoRepo'
import { carregarPersonalizacao, ouvirPersonalizacao, personalizacaoAtual } from '../conta/personalizacao'
import { atualizarPosturas, desfazerPosturas } from './animacoes/posturas'
import { moverLivros } from './pecas/livroFlutuante'
import { animarComemoracao, animarGestoAmigavel, animarRecusa, atualizarGestoRPG, POOL_GESTOS, prepararParaVoltar, voltarAoDescanso } from './animacoes/gestos'
import { COR_DESTINO, COR_SELECIONADA, squareToPos, squareToPosPeca } from './casas'
import { atualizarMarretadas } from './combate/marreta'
import { garantirModelosRPG, modelosRPG } from './pecas/modelosRPG'
import { buildPieceMesh } from './pecas/montarPeca'
import { soltarPeca } from './pecas/juntarMalhas'
import { assinaturaDaVestimenta, definirVestimenta, escolhasDaCor, vestimenta } from './pecas/vestimenta'
import { ehGolpeDaCaptura, golpesQuePodem, habilidadesQuePodem, textoDoNome } from '../conta/habilidades'
import { guardarUltimoGolpe, ultimoGolpe } from '../jogo/ultimoGolpe'
import { montarExpositor, montarVitrine } from './pecas/vitrine'
import { agendarRetratos, retratosDoExpositor, retratosGuardados, type ItemDoRetrato } from './pecas/retratoDoExpositor'
import { borraoDaSombra, montarCena, QUALIDADES } from './cena/montarCena'
import { aquecerEfeitos, desmarcarAquecimento, marcarAquecimento } from './cena/aquecerEfeitos'
import { criarSombrasDeContato } from './cena/sombraDeContato'
import { criarPecasCapturadas } from './cena/pecasCapturadas'
import { criarSimbolosDasPecas } from './cena/simbolosDasPecas'
import { criarRitmoDosQuadros } from '../app/ritmoDosQuadros'
import { criarVistaDaCamera } from './cena/vistaDaCamera'
import { andamentoNovo, type PecaPromocao } from './fluxo/andamento'
import { garantirBilhete } from '../conta/bilhete'
import { instalarGanchosDeTeste, vestimentaDeTeste } from './ganchosDeTeste'
import { criarLanceAnimado } from './fluxo/lanceAnimado'
import { cenaDaPrevia, itemDaPrevia, montarACena, vestimentaDaPrevia, vitimaDaPrevia } from './fluxo/previaDaLoja'
import { criarPartidaOnline } from './fluxo/partidaOnline'
import { EscolhaDoNovoJogo } from './EscolhaDoNovoJogo'
import { modoAvancado } from '../app/modoAvancado'
import { ratingNaPartida } from '../jogo/rating'
import { nivelContraMaquina, nivelNoFimDaPartida } from '../jogo/nivelContraMaquina'
import { MenuDoAdversario } from './MenuDoAdversario'
import { type EstadoDoEmpate, useSalaOnline } from './fluxo/useSalaOnline'
import { conferirMeuTitulo, useMeuTitulo } from '../conta/titulos'
import { criarPartidaContraMaquina, PAUSA_MAQUINA_MS } from './fluxo/partidaContraMaquina'
import { criarReplay, type EstadoDoReplay, type Replay } from './fluxo/replay'
import { type ComandosDoReplay, ControlesDoReplay, type EstadoDaAnalise } from './ControlesDoReplay'
import type { PartidaParaAssistir } from '../dados/replay'
import { analisarPartida } from '../jogo/analise'



/** Na escolha da captura, as habilidades e o golpe da arma aparecem como na Loja, no pedestal do expositor
 * (`retratosDoExpositor`); os socos, o chute e as patas, que a Loja não vende, ficam com o sinal daqui. Os sinais das
 * habilidades e da arma só aparecem sem o retrato (sem WebGL, ou nos testes sem desenho). */
const ICONE_DA_HABILIDADE: Record<string, string> = {
  retalhamento: '⚔️',
  puxao: '🌀',
  dempsey: '🥊',
  empurrao: '💨',
  espiral: '🌪️',
  caixao: '⏳',
  trovao: '⚡',
  presenca: '👑',
  normal: '🗡️',
  socos: '👊',
  chute: '🦶',
  patas: '🐎',
}

/** A pergunta "Como capturar?": as opções, a marcada e os retratos da Loja (null enquanto são desenhados). */
interface EscolhaDoGolpe {
  opcoes: string[]
  marcada: string
  retratos: Record<string, string> | null
}

/** O que a Loja mostra de cada opção: a habilidade, o símbolo dela; o golpe normal, a arma na mão. */
function itensDosRetratos(opcoes: string[], peca: string, arma: string, cor: 'w' | 'b'): ItemDoRetrato[] {
  return opcoes.flatMap((id): ItemDoRetrato[] =>
    !ehGolpeDaCaptura(id) ? [{ id, tipo: peca, parte: 'golpe', opcao: id, cor }] : id === 'normal' && arma !== 'nenhuma' ? [{ id, tipo: peca, parte: 'arma', opcao: arma, cor }] : [],
  )
}

/** Os retratos que a escolha do golpe pode pedir nas peças de quem joga: as habilidades equipadas e a arma de cada uma. */
function retratosDaVestimenta(): ItemDoRetrato[] {
  return Object.entries(vestimenta.escolhas).flatMap(([tipo, partes]) => {
    const arma = partes.arma ?? 'nenhuma'
    return itensDosRetratos([...habilidadesQuePodem(partes, tipo, arma), ...golpesQuePodem(tipo, arma)], tipo, arma, vestimenta.cor)
  })
}

/** Nos testes sem placa de vídeo, nada de renderizador à parte: as opções ficam com os sinais. */
const semDesenho3D = () => import.meta.env.DEV && (window as unknown as { __semDesenho?: boolean }).__semDesenho === true

const temRetrato = (id: string) => !ehGolpeDaCaptura(id) || id === 'normal'

/** O símbolo de uma opção da escolha: o retrato da Loja, o lugar dele enquanto é desenhado, ou o sinal. Com algum
 * retrato na pergunta, os sinais ficam no mesmo quadrado, pra os nomes ficarem alinhados. */
function SimboloDoGolpe({ id, escolha }: { id: string; escolha: EscolhaDoGolpe }) {
  const retrato = escolha.retratos?.[id]
  // o fundo é o do cartão da Loja
  const quadro = 'h-14 w-14 rounded-md bg-[radial-gradient(ellipse_at_center,#3a2614_0%,#1c120a_80%)]'
  if (retrato) return <img src={retrato} alt="" aria-hidden className={quadro} draggable={false} data-retrato-do-golpe={id} />
  if (temRetrato(id) && escolha.retratos === null) return <span aria-hidden className={quadro} />
  return (
    <span aria-hidden className={`flex items-center justify-center text-2xl leading-none ${escolha.opcoes.some(temRetrato) ? 'h-14 w-14' : ''}`}>
      {ICONE_DA_HABILIDADE[id] ?? '✨'}
    </span>
  )
}

const PECAS_PROMOCAO: { peca: PecaPromocao; nome: ChaveTexto; branca: string; preta: string }[] = [
  { peca: 'q', nome: 'promocao.rainha', branca: '♕', preta: '♛' },
  { peca: 'r', nome: 'promocao.torre', branca: '♖', preta: '♜' },
  { peca: 'b', nome: 'promocao.bispo', branca: '♗', preta: '♝' },
  { peca: 'n', nome: 'promocao.cavalo', branca: '♘', preta: '♞' },
]

// O que fica por cima da partida segue as cores do jogo (pedido do usuário, 13/12: melhorar a tela da partida), como o
// menu e o novo jogo: o vidro escuro com o fio dourado, os botões com ícone e o dourado cheio pro que segue em frente.
// Cada cor (a borda, o texto, a sombra) vai uma vez só em cada elemento: duas da mesma propriedade, quem ganha é a ordem
// do CSS, não a das classes. Sem `backdrop-blur`: cada camada desfocada por cima do 3D é refeita a cada quadro (com o
// desfoque em todos os botões, o tempo de tela da blitz no CI caiu de uns 2 s pra 0,2 a 1 s em 1,6 s), então o fundo
// é só mais opaco.
const VIDRO_FUNDO = 'bg-[#1c120a]/[0.88]'
const SOMBRA = 'shadow-[0_4px_14px_rgba(0,0,0,0.35)]'
const VIDRO = `border border-[#c9a24a]/45 ${VIDRO_FUNDO} ${SOMBRA} text-[#f5e6c8]`
const FORMA_DO_BOTAO = `inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-semibold transition hover:bg-[#3a2614]/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675] disabled:opacity-60 ${VIDRO_FUNDO} ${SOMBRA}`
const BOTAO_DA_PARTIDA = `${FORMA_DO_BOTAO} border-[#c9a24a]/45 text-[#f5e6c8] hover:border-[#e6c675]`
const BOTAO_DA_DICA = `${FORMA_DO_BOTAO} border-[#c9a24a]/45 text-[#f7e7b8] hover:border-[#e6c675]`
const BOTAO_DOURADO =
  'inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#f0d58a] bg-gradient-to-b from-[#f0d58a] to-[#c9a24a] px-3 py-1.5 text-sm font-bold text-[#1c120a] shadow-[0_4px_14px_rgba(230,198,117,0.3)] transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f7e7b8] disabled:opacity-60'
/** Os avisos de baixo que pedem resposta (o convite, o empate, a revanche). */
const CARTAO_DA_PARTIDA =
  'pointer-events-auto flex w-full max-w-md flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e6c675]/50 bg-gradient-to-b from-[#2b1c10]/95 to-[#130b05]/95 p-3 text-[#f5e6c8] shadow-[0_12px_32px_rgba(0,0,0,0.5)]'

/** Os ícones dos botões da partida (traço, na cor do texto). */
function IconeDaPartida({ nome }: { nome: 'menu' | 'voltar' | 'casa' | 'bandeira' | 'dica' | 'desfazer' | 'novo' }) {
  const tracos: Record<typeof nome, ReactNode> = {
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    casa: <path d="M4 11.5 12 4l8 7.5M6.5 9.5V20h11V9.5M10 20v-5h4v5" />,
    voltar: <path d="M15 5l-7 7 7 7" />,
    bandeira: <path d="M6 21V4m0 0h10l-2 4 2 4H6" />,
    dica: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" />,
    desfazer: <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />,
    novo: <path d="M12 5v14M5 12h14" />,
  }
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {tracos[nome]}
    </svg>
  )
}

/**
 * O Menu da partida (pedido do usuário, 2/1/2027): o botão do canto abre a lista com o Menu inicial (ou a volta pro
 * Perfil), o pedido de empate e a desistência, que antes eram botões soltos em cima do tabuleiro. Tira dois botões de
 * cima das peças no celular e deixa o desistir a um toque a mais (com a confirmação de sempre). Sem empate nem
 * desistência (o replay, a aula, a partida acabada), o botão vai direto, como antes.
 */
function MenuDaPartida({
  t,
  voltarAoPerfil,
  podeEmpatar,
  podeDesistir,
  confirmandoDesistencia,
  onConfirmandoDesistencia,
  onMenuInicial,
  onEmpate,
  onDesistir,
}: {
  t: Traduzir
  voltarAoPerfil: boolean
  podeEmpatar: boolean
  podeDesistir: boolean
  confirmandoDesistencia: boolean
  onConfirmandoDesistencia: (v: boolean) => void
  onMenuInicial: () => void
  onEmpate: () => void
  onDesistir: () => void
}) {
  const [aberto, setAberto] = useState(false)
  const comLista = podeEmpatar || podeDesistir
  useFecharComEsc(() => setAberto(false), aberto && comLista)
  useEffect(() => {
    if (!comLista) setAberto(false)
  }, [comLista])
  useEffect(() => {
    if (!aberto) onConfirmandoDesistencia(false)
  }, [aberto, onConfirmandoDesistencia])
  const escolher = (acao: () => void) => () => {
    setAberto(false)
    acao()
  }
  if (!comLista)
    return (
      <button type="button" onClick={onMenuInicial} data-voltar-ao-perfil={voltarAoPerfil || undefined} className={`${BOTAO_DA_PARTIDA} shrink-0`}>
        <IconeDaPartida nome={voltarAoPerfil ? 'voltar' : 'menu'} />
        {t(voltarAoPerfil ? 'menu.voltar' : 'menu.menu')}
      </button>
    )
  const item = 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold transition hover:bg-[#3a2614] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675]'
  return (
    <div className="relative shrink-0" data-menu-da-partida={aberto ? 'aberto' : 'fechado'}>
      <button type="button" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto((a) => !a)} className={BOTAO_DA_PARTIDA}>
        <IconeDaPartida nome="menu" />
        {t('menu.menu')}
      </button>
      {aberto && (
        <>
          {/* tocar fora fecha */}
          <div aria-hidden className="fixed inset-0 z-0" onClick={() => setAberto(false)} />
          <div role="menu" aria-label={t('menu.menu')} className={`absolute left-0 top-full z-10 mt-1.5 flex w-max min-w-[12rem] max-w-[min(20rem,85vw)] flex-col gap-0.5 rounded-xl p-1.5 ${VIDRO}`}>
            <button type="button" role="menuitem" className={item} onClick={escolher(onMenuInicial)} data-ir-ao-menu data-voltar-ao-perfil={voltarAoPerfil || undefined}>
              <IconeDaPartida nome={voltarAoPerfil ? 'voltar' : 'casa'} />
              {t(voltarAoPerfil ? 'menu.voltarAoPerfil' : 'menu.menuInicial')}
            </button>
            {podeEmpatar && (
              <button type="button" role="menuitem" className={item} onClick={escolher(onEmpate)} data-pedir-empate>
                <span aria-hidden className="w-4 text-center font-display text-base leading-none text-[#e6c675]">
                  ½
                </span>
                {t('empate.pedir')}
              </button>
            )}
            {podeDesistir &&
              (confirmandoDesistencia ? (
                <div role="group" aria-label={t('desistir.pergunta')} className="space-y-1.5 rounded-lg border border-rose-400/50 p-2">
                  <p className="text-sm font-medium">{t('desistir.pergunta')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={escolher(onDesistir)} className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-500">
                      {t('desistir.sim')}
                    </button>
                    <button type="button" onClick={() => onConfirmandoDesistencia(false)} className="rounded-lg px-2 py-1.5 text-sm font-medium text-[#c9b48a] hover:text-[#f5e6c8]">
                      {t('desistir.nao')}
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" role="menuitem" className={`${item} text-rose-200`} onClick={() => onConfirmandoDesistencia(true)} data-desistir>
                  <IconeDaPartida nome="bandeira" />
                  {t('desistir.botao')}
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  )
}

/** Como fica gravada a partida contra a máquina que terminou em empate combinado. */
const EMPATE_POR_ACORDO = 'Empate por acordo'
/** O fim da blitz no relógio: "Você venceu (tempo)", "A máquina venceu (tempo)" ou este empate. */
const TEMPO = '(tempo'

/** O pedido de empate na tela: a máquina pensando, a recusa, o pedido enviado ao amigo ou o pedido dele. */

/** As ajudas da vez (ver `atualizarStatusTexto`): os botões Dica e Desfazer e quantas peças estão em perigo. */
const SEM_AJUDAS = { dica: false, desfazer: false, perigo: 0 }

/** O painel do vídeo de propaganda (`?propaganda`): baixado só com o modo ligado. */
const PainelDaPropaganda = PROPAGANDA ? lazy(() => import('../app/propaganda/PainelDaPropaganda').then((m) => ({ default: m.PainelDaPropaganda }))) : null

export function ChessBoard3D() {
  const containerRef = useRef<HTMLDivElement>(null)
  const chessRef = useRef(new Chess())
  const livroRef = useRef<LivroDeAberturas>(new Map())
  const partidaAtualRef = useRef<PartidaXadrez | null>(null)
  const corHumanoRef = useRef<'w' | 'b'>('w')
  const acoesRef = useRef<{
    carregarPgn: (pgn: string, corHumano: 'w' | 'b') => void
    mostrarMenu: () => void
    desistir: () => void
    pedirEmpate: () => void
    atualizarTextos: () => void
    aplicarQualidade: (qualidade: QualidadeXadrez) => void
    aplicarTelaMovel: () => void
    /** A personalização mudou: refaz só as peças cuja roupa mudou. */
    revestir: () => void
    carregarSala: () => void
    receberEstadoDaSala: (estado: EstadoDaSala) => void
    receberLanceDaSala: (lance: LanceDaSala) => void
    receberFimDaSala: (resultado: ResultadoDaSala, motivo: string) => void
    /** Partida blitz: desconta o tempo de quem tem a vez e devolve o que o relógio mostra (null sem relógio). */
    andarRelogio: () => MostradorDoRelogio | null
    /** A prévia da Loja: a captura com a arma ou a habilidade, no tabuleiro da tela inicial (ver fluxo/previaDaLoja.ts). */
    verEmAcao: (item: string) => void
    pularPrevia: () => void
    /** A imagem parada (fluxo/vigiaDaTela.ts): grava o tempo da blitz e recarrega a página; a partida volta pelo Continuar. */
    recarregar: () => void
    /** As aulas de quem está começando (fluxo/aulas.ts): abre a aula `indice` no tabuleiro. */
    comecarAula: (indice: number) => void
    /** As ajudas contra a máquina: o melhor lance marcado no tabuleiro, e voltar o seu último lance e o da máquina. */
    darDica: () => void
    desfazer: () => void
    /** O replay (fluxo/replay.ts): a partida terminada, lance a lance, sem salvar nada nem a máquina jogar. */
    assistir: (partida: PartidaParaAssistir) => void
    replay: Replay
    /** O vídeo de propaganda (app/propaganda): as cenas, o tamanho do desenho e a cópia de cada quadro. */
    propaganda: ControleDaPropaganda
    /** A imagem do fim da partida pra compartilhar (compartilhar/fotosDoFim.ts), em JPEG pequeno; null sem o que mostrar. */
    fotoDoFim: (tipo: TipoDeFoto, fim: FimDaPartida, textos: FimParaFoto['textos']) => Promise<Blob | null>
  } | null>(null)
  // a aula aberta no tabuleiro (null fora delas); o tabuleiro lê a ref nos lances
  const [aula, setAula] = useState<EstadoDaAula | null>(null)
  const aulaRef = useRef<EstadoDaAula | null>(null)
  // as ajudas de quem está aprendendo (pedido do usuário, 9/12), só contra a máquina e com elas ligadas
  const [ajudas, setAjudas] = useState(SEM_AJUDAS)
  const [dicaNaTela, setDicaNaTela] = useState<'pensando' | 'marcada' | null>(null)
  // o relógio da partida blitz contra a máquina; null nas partidas sem relógio
  const relogioRef = useRef<RelogioDeXadrez | null>(null)
  const [ritmoNaTela, setRitmoNaTela] = useState<Ritmo | null>(null)
  /** O que está parado agora, pela vigia da tela (a imagem, a placa de vídeo ou um lance); null com tudo andando. */
  const [paradaNaTela, setParadaNaTela] = useState<Parada | null>(null)
  const andarRelogio = useCallback(() => acoesRef.current?.andarRelogio() ?? null, [])

  const [config, mudarConfig] = useConfigXadrez()
  // o tabuleiro lê as configurações e os textos fora do React, nas animações
  const configRef = useRef(config)
  configRef.current = config
  const t = useMemo(() => tradutor(config.idioma), [config.idioma])
  const tRef = useRef(t)
  tRef.current = t
  const sessao = useSessao()
  const jogador = sessao?.usuario.nome ?? t('conta.convidado')
  // o título escolhido no Perfil (pedido do usuário): aparece embaixo do nome na partida. O aparelho confere com o
  // servidor uma vez por visita, porque a escolha pode ter sido feita noutro aparelho
  const meuTitulo = useMeuTitulo()
  useEffect(() => {
    if (sessao) conferirMeuTitulo()
  }, [sessao])
  const [revancheFalhou, setRevancheFalhou] = useState(false)
  // a tela inicial por cima do tabuleiro, ou a partida
  const [tela, setTela] = useState<'menu' | 'jogo'>('menu')
  // a partida aberta pelo Perfil (pedido do usuário): o botão Menu vira Voltar, e o menu reabre no Perfil como estava.
  // Vale até o menu aparecer de novo; qualquer outra partida aberta desliga
  const [voltarAoPerfil, setVoltarAoPerfil] = useState(false)
  useEffect(() => {
    if (tela === 'menu') setVoltarAoPerfil(false)
  }, [tela])
  /** O item da Loja em prévia no tabuleiro (o menu fica escondido enquanto isso). */
  const [previa, setPrevia] = useState<string | null>(null)
  /** O replay de uma partida terminada (pedido do usuário, 12/12), aberto pelo Assistir do Perfil; null fora dele. */
  const [replay, setReplay] = useState<EstadoDoReplay | null>(null)
  /** A análise do replay com o Stockfish; null antes de pedir. Cada partida assistida começa sem. */
  const [analise, setAnalise] = useState<EstadoDaAnalise | null>(null)
  const analiseVigente = useRef(0)
  /** Os botões do replay falam com a cena pela ponte de sempre (acoesRef). */
  const comandosDoReplay = useMemo<ComandosDoReplay>(
    () => ({
      tocar: () => acoesRef.current?.replay.tocar(),
      pausar: () => acoesRef.current?.replay.pausar(),
      proximo: () => acoesRef.current?.replay.proximo(),
      anterior: () => acoesRef.current?.replay.anterior(),
      irPara: (n) => acoesRef.current?.replay.irPara(n),
      pularLuta: () => acoesRef.current?.replay.pularLuta(),
      mudarRapido: (rapido) => acoesRef.current?.replay.mudarRapido(rapido),
      mudarSoCapturas: (soCapturas) => acoesRef.current?.replay.mudarSoCapturas(soCapturas),
    }),
    [],
  )
  const assistindo = replay?.partida ?? null
  useEffect(() => {
    analiseVigente.current++
    setAnalise(null)
  }, [assistindo])
  const [statusTexto, setStatusTexto] = useState('')
  const [historico, setHistorico] = useState<string[]>([])
  const [partidasEmAndamento, setPartidasEmAndamento] = useState<PartidaXadrez[]>([])
  const [partidasFinalizadas, setPartidasFinalizadas] = useState<PartidaXadrez[]>([])
  // true quando ainda não há partida em andamento e o jogador precisa escolher a cor antes de
  // começar (tanto na primeira vez quanto em "Novo jogo")
  const [escolhendoCor, setEscolhendoCor] = useState(false)
  useEffect(() => {
    configurarSom({
      ligado: config.som,
      ambiente: config.ambiente,
      volume: config.volume,
      porCategoria: { efeitos: config.volumeEfeitos, passos: config.volumePassos, ambiente: config.volumeAmbiente },
    })
  }, [config.som, config.ambiente, config.volume, config.volumeEfeitos, config.volumePassos, config.volumeAmbiente])
  useEffect(() => acoesRef.current?.atualizarTextos(), [config.idioma])
  useEffect(() => acoesRef.current?.aplicarQualidade(config.qualidade), [config.qualidade])
  useEffect(() => acoesRef.current?.aplicarTelaMovel(), [config.telaMovel])
  // o navegador só libera som depois de um gesto: quem chegou clicando no menu já fez o seu
  useEffect(() => {
    if (navigator.userActivation?.hasBeenActive) destravarSom()
    window.addEventListener('pointerdown', destravarSom)
    window.addEventListener('keydown', destravarSom)
    const desligarAmbiente = ambienteDoTabuleiro()
    return () => {
      window.removeEventListener('pointerdown', destravarSom)
      window.removeEventListener('keydown', destravarSom)
      desligarAmbiente()
    }
  }, [])
  // cor do peão que está promovendo, enquanto a pessoa escolhe a peça
  const [promocaoPendente, setPromocaoPendente] = useState<'w' | 'b' | null>(null)
  const resolverPromocaoRef = useRef<((peca: PecaPromocao | null) => void) | null>(null)
  useFecharComEsc(() => resolverPromocaoRef.current?.(null), promocaoPendente !== null)
  // a captura: quem joga escolhe o golpe (as habilidades equipadas e os golpes de sempre), com o último daquela peça
  // marcado; com a escolha desligada nas Configurações, só quando há duas habilidades ou mais (os blocos de habilidade)
  // `retratos`: o desenho da Loja de cada opção que tem um (null enquanto é desenhado)
  const [habilidadesNaEscolha, setHabilidadesNaEscolha] = useState<EscolhaDoGolpe | null>(null)
  const resolverHabilidadeRef = useRef<((id: string | null) => void) | null>(null)
  useFecharComEsc(() => resolverHabilidadeRef.current?.(null), habilidadesNaEscolha !== null)
  const [resultadoOverlay, setResultadoOverlay] = useState<FimDaPartida | null>(null)
  // o fim da partida que dá pra compartilhar (compartilhar/): fica depois de fechar o resultado, até o tabuleiro mudar
  const [fimParaCompartilhar, setFimParaCompartilhar] = useState<FimDaPartida | null>(null)
  const [compartilhando, setCompartilhando] = useState(false)
  useEffect(() => {
    if (resultadoOverlay) setFimParaCompartilhar(resultadoOverlay)
  }, [resultadoOverlay])
  // a vitória contra a máquina paga, ou não (3 recompensas por hora): a taça só diz depois de perguntar ao servidor
  const [recompensa, setRecompensa] = useState<RecompensaDaVitoria | null>(null)
  // partida do jogador em andamento (dá pra desistir) — atualizado a cada lance
  const [podeDesistir, setPodeDesistir] = useState(false)
  // dá pra pedir empate: partida em andamento, um pedido por lance, e contra a máquina só na sua vez
  const [podeEmpatar, setPodeEmpatar] = useState(false)
  const [empate, setEmpate] = useState<EstadoDoEmpate>(null)
  // partida contra outra pessoa (ver fluxo/useSalaOnline.ts)
  const { salaRef, sala, conectadoNaSala, revanche, fecharSala, abrirSala, aceitarRevanche: handleAceitarRevanche, recusarRevanche: handleRecusarRevanche } = useSalaOnline({
    acoesRef,
    partidaAtualRef,
    jogador,
    setEmpate,
    aoRecusada: () => handleMenu(),
  })
  // tocar no aviso de uma partida (com o jogo fechado ou em segundo plano) abre o jogo em ?sala=<código>: entra direto
  // nela; o lembrete pra jogar (?jogar=1) abre a escolha do novo jogo. Com o jogo já aberto, o service worker manda o
  // endereço do aviso e a tela vai pra lá
  const abrirSalaRef = useRef(abrirSala)
  abrirSalaRef.current = abrirSala
  const telaDoAvisoRef = useRef(tela)
  telaDoAvisoRef.current = tela
  const novoJogoDoAvisoRef = useRef(handleNovoJogo)
  novoJogoDoAvisoRef.current = handleNovoJogo
  useEffect(() => {
    const abrirDoAviso = (endereco: URL) => {
      const codigo = endereco.searchParams.get('sala')
      if (codigo && /^[A-Z0-9]{8}$/.test(codigo) && sessaoAtual()) abrirSalaRef.current(codigo)
      const noMenu = telaDoAvisoRef.current === 'menu'
      // o ?amigos= é do menu (a aba Amigos): com ele à vista, vai na hora; no meio de uma partida, fica pra volta
      if (endereco.searchParams.has('amigos')) {
        if (noMenu) window.dispatchEvent(new Event(ABRIR_AMIGOS))
        else history.replaceState(history.state, '', `${location.pathname}?amigos=1`)
      }
      // no meio de uma partida, o lembrete não a larga
      if (endereco.searchParams.has('jogar') && noMenu) novoJogoDoAvisoRef.current()
    }
    const aberto = new URL(location.href)
    if (aberto.searchParams.has('sala') || aberto.searchParams.has('jogar')) {
      // o endereço fica limpo (recarregar a página não volta pra partida do aviso)
      const limpo = new URL(aberto.href)
      limpo.searchParams.delete('sala')
      limpo.searchParams.delete('jogar')
      history.replaceState(history.state, '', limpo.href)
      abrirDoAviso(aberto)
    }
    return ouvirAvisosTocados(abrirDoAviso)
  }, [])
  // a recusa some sozinha depois de um tempo
  useEffect(() => {
    if (empate?.tipo !== 'recusado') return
    const prazo = window.setTimeout(() => setEmpate(null), 6000)
    return () => window.clearTimeout(prazo)
  }, [empate])
  // a cor de quem joga, pra aba de lances dizer quem fez cada lance
  const [corDoJogador, setCorDoJogador] = useState<'w' | 'b'>('w')
  // "o golpe que pesa": a borda escurece na luta (o peso dela, de 0 a 1) e pulsa com o rei de quem joga em xeque
  const [vinhetaDaLuta, setVinhetaDaLuta] = useState<number | null>(null)
  // o vídeo de propaganda junta a vinheta (que é do React) ao quadro
  const vinhetaRef = useRef(vinhetaDaLuta)
  vinhetaRef.current = vinhetaDaLuta
  const [emXeque, setEmXeque] = useState(false)
  /** De quem é a vez, na partida em andamento: a sua (o aviso dourado embaixo e a placa acesa) ou a do outro. */
  const [vez, setVez] = useState<{ minha: boolean; cor: 'w' | 'b' } | null>(null)
  useEffect(() => definirMenosMovimento(config.menosMovimento), [config.menosMovimento])
  // no xeque, o vento e a música abaixam
  useEffect(() => {
    abafarAmbiente('xeque', emXeque)
    return () => abafarAmbiente('xeque', false)
  }, [emXeque])
  const [confirmandoDesistencia, setConfirmandoDesistencia] = useState(false)
  // tabuleiro ocupando a tela toda (e a tela cheia do navegador, se der)
  // a tela inicial sempre ocupa a página inteira
  const ocupaATela = true
  // as conquistas contam as partidas contra a máquina, terminadas ou não; as com amigos ficam de fora
  const partidasContraMaquina = useMemo(() => [...partidasEmAndamento, ...partidasFinalizadas], [partidasEmAndamento, partidasFinalizadas])
  const partidasContraMaquinaRef = useRef(partidasContraMaquina)
  partidasContraMaquinaRef.current = partidasContraMaquina
  // o nível contra a máquina (jogo/nivelContraMaquina.ts), refeito das partidas: o do novo jogo e o da taça
  const nivelContraAMaquina = useMemo(() => nivelContraMaquina(partidasContraMaquina), [partidasContraMaquina])
  // a taça contra a máquina: o nível antes e depois da partida aberta. Refeito quando a lista ganha a partida terminada
  // (a taça pode aparecer antes de ela ser gravada como terminada)
  const nivelNoFim = useMemo(
    () => (resultadoOverlay && !sala && partidaAtualRef.current ? nivelNoFimDaPartida(partidasContraMaquina, partidaAtualRef.current) : null),
    [resultadoOverlay, sala, partidasContraMaquina],
  )
  // a internet voltou no meio da partida (pedido do usuário, 4/12): com as partidas já na nuvem, recebe sozinho as
  // vitórias e as conquistas de quando estava sem conexão e avisa. No menu, quem recebe é ele (e avisa do jeito dele)
  const nuvem = useResumoDaNuvem()
  const sincronizado = nuvem.estado === 'conectado' && nuvem.pendentes === 0
  const esteveSemConexao = useRef(false)
  const [avisoDoRecebimento, setAvisoDoRecebimento] = useState<string | null>(null)
  useEffect(() => {
    if (nuvem.estado === 'sem-conexao') esteveSemConexao.current = true
    if (!sincronizado || !esteveSemConexao.current || tela === 'menu' || !sessao) return
    esteveSemConexao.current = false
    let cancelado = false
    void verificarConquistas(partidasContraMaquinaRef.current)
      .then((situacao) => {
        const total = situacao.premioDasVitorias + situacao.novas.reduce((soma, c) => soma + c.oticoins, 0)
        if (!cancelado && total > 0) setAvisoDoRecebimento(t('recebimento.aoReconectar', { n: total }))
      })
      .catch(() => undefined)
    return () => {
      cancelado = true
    }
  }, [nuvem.estado, sincronizado, tela, sessao, t])
  useEffect(() => {
    if (!avisoDoRecebimento) return
    const prazo = window.setTimeout(() => setAvisoDoRecebimento(null), 7000)
    return () => window.clearTimeout(prazo)
  }, [avisoDoRecebimento])
  // a vitória contra a máquina, com conta, paga pela dificuldade, mas só 3 por hora: a taça confere antes de prometer
  useEffect(() => {
    setRecompensa(null)
    const partida = partidaAtualRef.current
    if (resultadoOverlay !== 'venceu' || sala || !sessao || !partida?.dificuldade) return
    let cancelado = false
    void recompensaDaVitoria(partidasContraMaquinaRef.current, partida.id).then((r) => {
      if (!cancelado) setRecompensa(r)
    })
    return () => {
      cancelado = true
    }
  }, [resultadoOverlay, sala, sessao])
  const tabuleiroRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    carregarLivroDeAberturas().then((livro) => {
      livroRef.current = livro
    })
  }, [])

  // a partida em andamento fica à espera do botão "Continuar partida" da tela inicial
  const atualizarListaDePartidas = useCallback(() => {
    listPartidas()
      .then((partidas) => {
        setPartidasEmAndamento(partidas.filter((p) => p.status === 'EM_ANDAMENTO'))
        setPartidasFinalizadas(partidas.filter((p) => p.status === 'FINALIZADA'))
      })
      .catch(() => {
        // a tela inicial abre do mesmo jeito, só sem o "Continuar partida"
      })
  }, [])

  useEffect(() => {
    atualizarListaDePartidas()
    return ouvirDados(atualizarListaDePartidas)
  }, [atualizarListaDePartidas])

  // as peças de quem joga vestem o que a pessoa escolheu: a escolha vem da conta e muda pela aba Personalização
  useEffect(() => ouvirPersonalizacao(() => acoesRef.current?.revestir()), [])
  useEffect(() => {
    void carregarPersonalizacao()
  }, [sessao?.token])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const selecionadaRef: { current: Square | null } = { current: null }
    const destinosRef: { current: Square[] } = { current: [] }
    const vezDaMaquinaRef: { current: boolean } = { current: false }
    const pieceMeshBySquare = new Map<string, THREE.Group>()
    // geração do tabuleiro, lances rodando, fila da sala, comemoração e empate (ver fluxo/andamento.ts)
    const andamento = andamentoNovo()
    // o tempo em que a imagem esteve à vista de verdade e a vigia da imagem parada (ver fluxo/vigiaDaTela.ts)
    const vigia = criarVigiaDaTela()
    /** Na prévia da Loja, o que as peças vestem (o item no lugar); fora dela, null. */
    let escolhasDaPrevia: Record<string, Record<string, string>> | null = null
    /** Na prévia, o que as pretas vestem: na da Loja, o mesmo da tela inicial; nas cenas do vídeo de propaganda, o que a
     * cena manda. */
    let adversarioDaPrevia: Record<string, Record<string, string>> | null = null
    /** Na prévia da Loja, só a peça que ataca veste o item (a casa dela, ao montar a cena; depois, nenhuma): as outras
     * peças do mesmo tipo seguem com a roupa da tela inicial, sem ser montadas de novo. Fora da prévia, null. */
    let vesteNaPrevia: Square | 'nenhuma' | null = null
    /** O vídeo de propaganda: quem copia cada quadro, o tamanho do desenho (o do vídeo) e a peça em foco. */
    let desenhoDaPropaganda: ((quadro: QuadroDaPropaganda) => void) | null = null
    let tamanhoDaPropaganda: { largura: number; altura: number } | null = null
    let focoDaPropaganda = false
    /** O replay (criado mais abaixo): com uma partida passando, as peças vestem o que vestiam nela. */
    let replay: Replay | null = null
    /** A resolução dinâmica da qualidade baixa (ver medirQuadro): o fator sobre a resolução e a janela de quadros medida. */
    const FATOR_MINIMO = 0.7
    const QUADRO_LENTO_MS = 1000 / 24
    const QUADRO_FOLGADO_MS = 1000 / 29
    let fatorDinamico = 1
    definirDensidadeDosEfeitos(QUALIDADES[configRef.current.qualidade].densidade)
    let janela = { quadros: 0, tempo: 0 }
    let janelasFolgadas = 0
    function mudarAula(nova: EstadoDaAula | null) {
      aulaRef.current = nova
      setAula(nova)
    }
    function novoTabuleiro() {
      // outra posição no tabuleiro: a aula que estava aberta acabou
      mudarAula(null)
      setDicaNaTela(null)
      resolverPromocaoRef.current?.(null)
      resolverHabilidadeRef.current?.(null)
      andamento.geracao++
      andamento.lancesEmAndamento = 0
      andamento.filaDaSala = []
      andamento.habilidadesDaSala.clear()
      andamento.animandoDaSala = false
      andamento.ultimoPedidoDeEmpate = -1
      andamento.capturasSeguidas = 0
      setEmpate(null)
      sensacao.terminarLuta()
      cenasSemSimbolos.clear()
    }

    const cena = montarCena(container, configRef.current.qualidade)
    const vista = criarVistaDaCamera(cena, {
      container: () => containerRef.current,
      telaMovel: () => configRef.current.telaMovel,
      resolucao: (largura, altura) => resolucaoDoJogo(largura, altura),
    })
    const { scene, camera, renderer, controls, dirLight, squareMeshes, piecesGroup, highlightGroup, xequeMesh, xequeMat, gerarReflexoDoAmbiente } = cena
    // as peças capturadas, menores, em fila na mesa do lado de quem capturou, com o +N do material (cena/pecasCapturadas.ts)
    const pecasCapturadas = criarPecasCapturadas(scene, camera, (tipo, cor) => buildPieceMesh(tipo, cor), (tipo, cor) =>
      modelosRPG[tipo] ? `rpg:${assinaturaDaVestimenta(tipo, cor)}` : 'geometrica',
    )
    // as peças em perigo de quem joga, com as ajudas ligadas: um anel vermelho na casa
    const grupoDoPerigo = new THREE.Group()
    scene.add(grupoDoPerigo)
    const anelDoPerigo = new THREE.RingGeometry(0.3, 0.4, 32)
    const corDoPerigo = new THREE.MeshBasicMaterial({ color: 0xd9412b, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    function marcarPerigo(casas: Square[]) {
      grupoDoPerigo.clear()
      for (const casa of casas) {
        const anel = new THREE.Mesh(anelDoPerigo, corDoPerigo)
        anel.rotation.x = -Math.PI / 2
        const { x, z } = squareToPos(casa)
        anel.position.set(x, 0.018, z)
        grupoDoPerigo.add(anel)
      }
    }
    /** O que tira os símbolos de cima das peças enquanto dura: a luta da captura e a ascensão da promoção. */
    const cenasSemSimbolos = new Set<'luta' | 'ascensao'>()
    // "o golpe que pesa": durante a captura a câmera chega perto, a borda escurece, o ambiente abaixa e os golpes saem
    // no tom da troca (ver sensacao/golpeQuePesa.ts)
    const sensacao: SensacaoDaPartida = {
      comecarLuta: (area, peso, tom) => {
        // o golpe inteiro à vista: a câmera olha de lado pras duas peças, e as outras que ainda ficarem no caminho
        // esmaecem até a luta acabar
        esmaecer(vista.enquadrarLuta(area.pontos, area.rumo, piecesGroup.children.filter((peca) => peca.visible && !area.envolvidas.includes(peca)), area.comeco))
        abafarAmbiente('luta', true)
        definirTomDosGolpes(tom)
        setVinhetaDaLuta(peso)
        cenasSemSimbolos.add('luta')
      },
      acompanharVoo: (voo) => vista.acompanharVoo(voo.pouso, voo.progresso, voo.foraDoTabuleiro),
      terminarLuta: () => {
        desesmaecer()
        vista.voltarDaLuta()
        abafarAmbiente('luta', false)
        definirTomDosGolpes(1)
        setVinhetaDaLuta(null)
        cenasSemSimbolos.delete('luta')
      },
      linhasDeFoco: (ponto, ms) => {
        const naTela = ponto.clone().project(camera)
        foco = { x: (naTela.x + 1) / 2, y: (1 - naTela.y) / 2, inicio: performance.now(), ms, desenho: -1 }
      },
      quadroDeImpacto: (ms) => {
        if (menosMovimento()) return
        renderer.domElement.style.filter = 'invert(1) grayscale(1) contrast(2.2)'
        window.setTimeout(() => (renderer.domElement.style.filter = ''), ms)
      },
      socoNaCamera: (graus, ms) => vista.socoNaCamera(graus, ms),
      focarNaAscensao: (ponto) => {
        vista.focarNaPeca(ponto)
        abafarAmbiente('ascensao', true)
        setVinhetaDaLuta(0.55)
        cenasSemSimbolos.add('ascensao')
      },
      soltarFoco: () => {
        vista.voltarDaLuta()
        abafarAmbiente('ascensao', false)
        setVinhetaDaLuta(null)
        cenasSemSimbolos.delete('ascensao')
      },
      rumoDaCamera: (ponto) => Math.atan2(camera.position.x - ponto.x, camera.position.z - ponto.z),
      enquadrar: (pontos, rumo) => {
        vista.enquadrarLuta(pontos, rumo, [])
      },
    }
    // as linhas de foco do anime: riscos escuros vindo das bordas da tela pro ponto do golpe, redesenhados em dois (a cada
    // 83 ms, outros riscos), sumindo no fim
    const telaDeFoco = document.createElement('canvas')
    Object.assign(telaDeFoco.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' })
    container.appendChild(telaDeFoco)
    let foco: { x: number; y: number; inicio: number; ms: number; desenho: number } | null = null
    function desenharFoco(agora: number) {
      if (!foco) return
      const u = (agora - foco.inicio) / foco.ms
      const ctx = telaDeFoco.getContext('2d')
      if (!ctx) return
      if (u >= 1) {
        ctx.clearRect(0, 0, telaDeFoco.width, telaDeFoco.height)
        foco = null
        return
      }
      const desenho = Math.floor((agora - foco.inicio) / (1000 / 12))
      if (desenho === foco.desenho) return
      foco.desenho = desenho
      const densidade = Math.min(2, window.devicePixelRatio || 1)
      const largura = Math.round(telaDeFoco.clientWidth * densidade)
      const altura = Math.round(telaDeFoco.clientHeight * densidade)
      if (telaDeFoco.width !== largura || telaDeFoco.height !== altura) {
        telaDeFoco.width = largura
        telaDeFoco.height = altura
      }
      ctx.clearRect(0, 0, largura, altura)
      const cx = foco.x * largura
      const cy = foco.y * altura
      const longe = Math.hypot(largura, altura)
      const livre = Math.min(largura, altura) * 0.2
      ctx.fillStyle = `rgba(18, 10, 6, ${0.5 * (1 - u * u)})`
      for (let i = 0; i < 90; i++) {
        const angulo = Math.random() * Math.PI * 2
        const grossura = (2 + Math.random() * 9) * densidade
        const ponta = livre * (1 + Math.random() * 0.9)
        const dx = Math.cos(angulo)
        const dy = Math.sin(angulo)
        ctx.beginPath()
        ctx.moveTo(cx + dx * longe - dy * grossura, cy + dy * longe + dx * grossura)
        ctx.lineTo(cx + dx * ponta, cy + dy * ponta)
        ctx.lineTo(cx + dx * longe + dy * grossura, cy + dy * longe - dx * grossura)
        ctx.closePath()
        ctx.fill()
      }
    }
    function marcarXeque() {
      const chess = chessRef.current
      const rei = chess.isCheck() ? chess.board().flat().find((c) => c && c.type === 'k' && c.color === chess.turn()) : undefined
      if (!rei) {
        xequeMesh.visible = false
        return
      }
      // o mate tem o som dele; aqui é só xeque novo, não a mesma tela sendo redesenhada
      if (!chess.isCheckmate() && (!xequeMesh.visible || xequeMesh.userData.casa !== rei.square)) {
        tocarSom('xeque')
        if (rei.color === corHumanoRef.current) {
          const { x, z } = squareToPos(rei.square)
          vista.encostarNoRei(new THREE.Vector3(x, 0, z))
        }
      }
      const { x, z } = squareToPos(rei.square)
      xequeMesh.position.set(x, 0.006, z)
      xequeMesh.userData.casa = rei.square
      xequeMesh.visible = true
    }

    function descartarFilhos(grupo: THREE.Group) {
      for (const filho of grupo.children) {
        filho.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose()
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
            for (const mat of mats) mat.dispose()
          }
        })
      }
      grupo.clear()
    }

    // as peças usam geometria/material compartilhados (cache por tipo/cor), então aqui só
    // desmonta o grupo — nunca chama dispose(), senão quebraria as peças que ainda usam o cache
    /** A peça que pode continuar na casa quando a prévia começa ou acaba: no grupo e à vista, no chão da casa, de pé,
     * inteira (sem achatar) e sem habilidade nem queda em cima. */
    function pecaLimpa(peca: THREE.Object3D, casa: Square) {
      const { x, z } = squareToPosPeca(casa)
      const e = peca.scale
      return (
        peca.parent === piecesGroup &&
        peca.visible &&
        !peca.userData.poseDeHabilidade &&
        !peca.userData.foraDoColiseu &&
        !peca.userData.imovel &&
        Math.hypot(peca.position.x - x, peca.position.z - z) < 0.08 &&
        Math.abs(peca.position.y - 0.05) < 0.02 &&
        Math.abs(peca.rotation.x) < 0.02 &&
        Math.abs(peca.rotation.z) < 0.02 &&
        Math.abs(e.x - e.y) < 1e-4 &&
        Math.abs(e.x - e.z) < 1e-4
      )
    }

    /**
     * O armário: as peças que saem quando o tabuleiro é montado de novo (entrar e sair da partida, a partida nova, o
     * replay) ficam guardadas pra voltar, pela chave do tipo, da cor e da vestimenta. Antes, cada entrada e cada saída
     * jogavam fora as 32 peças e vestiam tudo de novo (uns 100 ms por peça de armadura pesada): a troca da tela
     * inicial pra partida demorava (pedido do usuário, 2/1/2027: "carregamento mais rápido"). Só a peça inteira, parada
     * na casa, entra; passando de `LUGARES_NO_ARMARIO`, as mais antigas saem de vez (`soltarPeca`).
     */
    const LUGARES_NO_ARMARIO = 32
    const armario = new Map<string, THREE.Group[]>()
    const ordemNoArmario: THREE.Group[] = []
    const chaveDoArmario = (tipo: string, cor: string, vestimentaDaPeca: string) => `${tipo}|${cor}|${vestimentaDaPeca}`
    function guardarNoArmario(peca: THREE.Object3D, casa: Square): boolean {
      if (!(peca instanceof THREE.Group) || !peca.userData.acoesRPG || typeof peca.userData.vestimenta !== 'string') return false
      if (peca.userData.capturada) return false
      voltarAoDescanso(peca)
      if (!pecaLimpa(peca, casa)) return false
      prepararParaVoltar(peca)
      peca.removeFromParent()
      const chave = chaveDoArmario(peca.userData.tipo, peca.userData.cor, peca.userData.vestimenta)
      armario.set(chave, [...(armario.get(chave) ?? []), peca])
      ordemNoArmario.push(peca)
      while (ordemNoArmario.length > LUGARES_NO_ARMARIO) {
        const velha = ordemNoArmario.shift() as THREE.Group
        const daChave = chaveDoArmario(velha.userData.tipo, velha.userData.cor, velha.userData.vestimenta)
        armario.set(daChave, (armario.get(daChave) ?? []).filter((p) => p !== velha))
        soltarPeca(velha)
      }
      return true
    }
    /** Uma peça guardada com o tipo, a cor e a vestimenta de agora, pronta pra pôr numa casa. */
    function tirarDoArmario(tipo: string, cor: 'w' | 'b'): THREE.Group | null {
      if (!modelosRPG[tipo]) return null
      const chave = chaveDoArmario(tipo, cor, assinaturaDaVestimenta(tipo, cor))
      const peca = armario.get(chave)?.pop()
      if (!peca) return null
      ordemNoArmario.splice(ordemNoArmario.indexOf(peca), 1)
      peca.rotation.set(0, cor === 'w' ? Math.PI : 0, 0)
      return peca
    }
    function esvaziarArmario() {
      for (const peca of ordemNoArmario) soltarPeca(peca)
      ordemNoArmario.length = 0
      armario.clear()
    }

    /** `porParteEm`: a peça nova dessa casa sai com cada equipamento numa malha própria (a da promoção, que recebe
     * os equipamentos voando). `soLimpas`: a prévia da Loja começando ou acabando; a peça que segue na casa só fica se
     * estiver limpa (`pecaLimpa`), e volta pro descanso da casa. */
    function sincronizarPecas(recriar = false, porParteEm?: string, soLimpas = false) {
      // na partida contra outra pessoa, as peças dela vestem o que ela comprou e equipou (o servidor manda); contra a
      // máquina, o que foi sorteado pra ela no começo da partida. Na prévia da Loja, o mesmo da tela inicial
      // (`adversarioDaPrevia`; no menu e na prévia não há partida aberta: partidaAtualRef fica vazia)
      const contraAMaquina = salaRef.current ? undefined : partidaAtualRef.current?.vestimentaDaMaquina
      // no replay, o que as peças vestiam na partida (a cor que ficou sem: quem joga, o de agora; o outro, nada)
      const doReplay = replay?.vestimentas() ?? null
      // brancas e pretas se vestem separadas: quem joga veste o bloco da cor dele. Na tela inicial, as duas cores vestem
      // o que a pessoa escolheu pra cada uma (pedido do usuário, 13/12: a tela inicial mais viva)
      const minhas = personalizacaoAtual().porCor
      const outra = corHumanoRef.current === 'w' ? 'b' : 'w'
      const naTelaInicial = !partidaAtualRef.current && !salaRef.current && !doReplay && !escolhasDaPrevia && !aulaRef.current && !vestimentaDeTeste
      const adversario = escolhasDaPrevia
        ? (adversarioDaPrevia ?? {})
        : doReplay
          ? (doReplay[outra] ?? {})
          : naTelaInicial
            ? minhas[outra]
            : (salaRef.current?.estado?.vestimentaDoAdversario ?? contraAMaquina ?? {})
      definirVestimenta({ cor: corHumanoRef.current, escolhas: escolhasDaPrevia ?? doReplay?.[corHumanoRef.current] ?? vestimentaDeTeste ?? minhas[corHumanoRef.current], adversario })
      // os símbolos da escolha do golpe ficam prontos antes da primeira captura (desenhados com o jogo parado)
      if (!semDesenho3D()) agendarRetratos(retratosDaVestimenta())
      if (recriar) {
        // as paradas nas casas vão pro armário (voltam já vestidas); as outras, inclusive as que estavam caindo ou
        // sumindo de uma captura em andamento, saem com o que é só de cada uma (`soltarPeca`: a geometria vestida
        // ficava presa na placa de vídeo a cada tabuleiro novo)
        const guardadas = new Set<THREE.Object3D>()
        for (const [casa, peca] of pieceMeshBySquare) if (guardarNoArmario(peca, casa as Square)) guardadas.add(peca)
        for (const filho of [...piecesGroup.children]) if (!guardadas.has(filho)) soltarPeca(filho)
        piecesGroup.clear()
        pieceMeshBySquare.clear()
      }
      // ajusta o tabuleiro ao estado do motor reaproveitando a peça que continua na mesma casa
      // (mesmo tipo e cor, e o mesmo tipo de modelo — geométrica ou RPG) — inclusive a que acabou de
      // andar (o lance atualiza o mapa casa → peça quando ela chega). Antes o tabuleiro inteiro era
      // recriado a cada lance: todas as peças voltavam de repente pra pose parada (cortando gestos,
      // comemorações, a virada pra outra peça…) e o quadro engasgava recriando 32 personagens. Só
      // cria peça nova quando muda de verdade (promoção, novo jogo, modelos RPG que acabaram de
      // carregar).
      const meshesAntigos = new Map(pieceMeshBySquare)
      // na prévia, a peça no meio de um gesto volta pro lugar antes de ser conferida
      if (soLimpas) for (const peca of meshesAntigos.values()) voltarAoDescanso(peca)
      pieceMeshBySquare.clear()
      for (const linha of chessRef.current.board()) {
        for (const casa of linha) {
          if (!casa) continue
          const existente = meshesAntigos.get(casa.square)
          if (
            existente &&
            existente.userData.tipo === casa.type &&
            existente.userData.cor === casa.color &&
            Boolean(existente.userData.acoesRPG) === Boolean(modelosRPG[casa.type]) &&
            (!modelosRPG[casa.type] ||
              existente.userData.vestimenta === assinaturaDaVestimenta(casa.type, casa.color) ||
              (vesteNaPrevia !== null && casa.square !== vesteNaPrevia)) &&
            (!soLimpas || pecaLimpa(existente, casa.square))
          ) {
            // a peça continua na casa: viva (uma captura cortada no meio não a deixa parada)
            delete existente.userData.imovel
            delete existente.userData.capturada
            if (soLimpas) existente.rotation.y = casa.color === 'w' ? Math.PI : 0
            pieceMeshBySquare.set(casa.square, existente)
            meshesAntigos.delete(casa.square)
            continue
          }
          const mesh = (casa.square !== porParteEm && tirarDoArmario(casa.type, casa.color)) || buildPieceMesh(casa.type, casa.color, { porParte: casa.square === porParteEm })
          const { x, z } = squareToPosPeca(casa.square)
          mesh.position.set(x, 0.05, z)
          piecesGroup.add(mesh)
          pieceMeshBySquare.set(casa.square, mesh)
        }
      }
      // a que está presa noutro lugar (na maça, voando) termina a animação dela e fica como antes
      for (const [, meshVelho] of meshesAntigos) {
        if (meshVelho.parent === piecesGroup) soltarPeca(meshVelho)
      }
      // na prévia, o que sobrou no grupo de uma luta cortada (a vítima ainda voando, as cópias do Ás) sai, como saía
      // com o tabuleiro montado de novo
      if (soLimpas) {
        const nasCasas = new Set<THREE.Object3D>(pieceMeshBySquare.values())
        for (const filho of [...piecesGroup.children]) if (!nasCasas.has(filho)) soltarPeca(filho)
      }
      // as capturadas na mesa: sobem, afundam e deslizam com o lance; o tabuleiro montado de novo as põe na hora. Fora
      // da prévia da Loja e da propaganda, e o +N fora das aulas (a posição delas não tem rei nem o material de sempre)
      pecasCapturadas.sincronizar(chessRef.current, { mostrar: !escolhasDaPrevia, animar: !recriar, comMaterial: !aulaRef.current })
    }

    /** A sincronização que vem de fora do lance (a personalização mudou, os modelos das peças chegaram) espera o lance
     * terminar: o fim dele sincroniza, e o laço confere a marca. No meio do lance o motor já tem a peça na casa nova: a
     * sincronização criava outra ali e tirava da cena a que lutava e a vítima, e a habilidade, sem elas, parava sem
     * avisar o lance, que ficava andando pra sempre (o celular lento, com os modelos chegando no meio da primeira
     * captura; ver etapaDoLance.ts). */
    let sincronizarNoFimDoLance = false
    function sincronizarForaDoLance() {
      if (andamento.lancesEmAndamento > 0 || andamento.animandoDaSala) {
        sincronizarNoFimDoLance = true
        return
      }
      sincronizarPecas()
    }

    /** Peças aliadas (mesma cor) a até `raio` casas de distância de `square`, sem incluir ela mesma. */
    function pecasAliadasProximas(square: Square, cor: 'w' | 'b', raio: number): { square: Square; mesh: THREE.Group }[] {
      const origem = squareToPos(square)
      const resultado: { square: Square; mesh: THREE.Group }[] = []
      for (const linha of chessRef.current.board()) {
        for (const casa of linha) {
          if (!casa || casa.color !== cor || casa.square === square) continue
          const mesh = pieceMeshBySquare.get(casa.square)
          if (!mesh) continue
          const pos = squareToPos(casa.square)
          if (Math.hypot(pos.x - origem.x, pos.z - origem.z) <= raio) {
            resultado.push({ square: casa.square as Square, mesh })
          }
        }
      }
      return resultado
    }

    // true enquanto a aura pulsante da peça selecionada (abaixo) deve continuar rodando — vira
    // false assim que os destaques são limpos, pra parar o loop de animação na próxima checagem
    let auraSelecaoAtiva = false

    function limparDestaques() {
      auraSelecaoAtiva = false
      descartarFilhos(highlightGroup)
      setDicaNaTela(null)
    }

    function destacarSelecao(square: Square, destinos: Square[]) {
      limparDestaques()
      const posSel = squareToPos(square)

      // anel na casa atual (de onde a peça está saindo)
      const selMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.28, 0.38, 32),
        new THREE.MeshBasicMaterial({ color: COR_SELECIONADA, side: THREE.DoubleSide }),
      )
      selMesh.rotation.x = -Math.PI / 2
      selMesh.position.set(posSel.x, 0.02, posSel.z)
      highlightGroup.add(selMesh)

      // círculos nas casas de destino (pra onde a peça pode ir)
      const destGeo = new THREE.CircleGeometry(0.14, 24)
      const destMat = new THREE.MeshBasicMaterial({ color: COR_DESTINO })
      for (const dest of destinos) {
        const destMesh = new THREE.Mesh(destGeo, destMat)
        destMesh.rotation.x = -Math.PI / 2
        const pos = squareToPos(dest)
        destMesh.position.set(pos.x, 0.02, pos.z)
        highlightGroup.add(destMesh)
      }

      // aura pulsante bem junto da própria peça — destaca a peça selecionada em si, não só a casa
      const auraGeo = new THREE.RingGeometry(0.15, 0.2, 28)
      const auraMat = new THREE.MeshBasicMaterial({ color: COR_SELECIONADA, side: THREE.DoubleSide, transparent: true })
      const auraMesh = new THREE.Mesh(auraGeo, auraMat)
      auraMesh.rotation.x = -Math.PI / 2
      auraMesh.position.set(posSel.x, 0.045, posSel.z)
      highlightGroup.add(auraMesh)

      auraSelecaoAtiva = true
      const inicioAura = performance.now()
      function pulsar(agora: number) {
        if (!auraSelecaoAtiva) return
        const onda = (Math.sin(((agora - inicioAura) / 850) * Math.PI * 2) + 1) / 2
        auraMesh.scale.setScalar(1 + onda * 0.22)
        auraMat.opacity = 0.5 + onda * 0.5
        requestAnimationFrame(pulsar)
      }
      requestAnimationFrame(pulsar)
    }

    // BRANCAS/PRETAS venceram, ou EMPATE — só chamar quando chess.isGameOver() for true
    function resultadoAtual(chess: Chess): ResultadoPartidaXadrez {
      if (chess.isCheckmate()) return chess.turn() === 'w' ? 'PRETAS' : 'BRANCAS'
      return 'EMPATE'
    }

    // salva o progresso da partida atual (PGN + status) depois de cada lance — assim o jogo
    // nunca se perde, mesmo fechando a aba no meio de uma partida. Quando a partida termina,
    // também alimenta o aprendizado da máquina com o que ela jogou nessa partida.
    function salvarProgresso() {
      const partida = partidaAtualRef.current
      // a partida contra outra pessoa fica guardada no servidor, lance a lance
      if (!partida || salaRef.current) return
      const chess = chessRef.current
      partida.pgn = chess.pgn()
      partida.fen = chess.fen()
      partida.atualizadaEm = Date.now()
      if (relogioRef.current) partida.relogio = relogioRef.current.salvo()
      // pro replay: o que as peças de quem joga vestem (dados/replay.ts)
      if (vestimenta.cor === corHumanoRef.current) partida.vestimentaDoJogador = vestimenta.escolhas
      // começou sem conexão: pede o bilhete de novo (até o 2º lance)
      garantirBilhete(partida, chess.history().length)
      if (chess.isCheckmate()) {
        partida.status = 'FINALIZADA'
        partida.resultado =
          chess.turn() === corHumanoRef.current ? 'A máquina venceu (xeque-mate)' : 'Você venceu (xeque-mate)'
      } else if (chess.isStalemate()) {
        partida.status = 'FINALIZADA'
        partida.resultado = 'Empate por afogamento'
      } else if (chess.isDraw()) {
        partida.status = 'FINALIZADA'
        partida.resultado = 'Empate'
      }
      const finalizouAgora = partida.status === 'FINALIZADA'
      salvarPartida(partida)
        .then(() => {
          if (finalizouAgora) {
            setPartidasEmAndamento((prev) => prev.filter((p) => p.id !== partida.id))
            setPartidasFinalizadas((prev) => [partida, ...prev])
          }
        })
        .catch(() => {
          // sem servidor no momento — a partida segue salva só localmente até o próximo lance
        })
      // só o difícil ensina a máquina: os descuidos de propósito dos outros níveis a ensinariam a jogar mal
      if (finalizouAgora && (partida.dificuldade ?? 'dificil') === 'dificil') {
        const corMaquina: 'w' | 'b' = corHumanoRef.current === 'w' ? 'b' : 'w'
        registrarAprendizadoDaPartida(chess.history({ verbose: true }), resultadoAtual(chess), [corMaquina])
      }
    }

    // xeque-mate: faz as peças do lado vencedor comemorarem (pulando, com os braços erguidos) e
    // mostra "Você venceu"/"Você perdeu" em destaque — só uma vez por mate (andamento.comemoracaoDisparada
    // só volta a false quando uma partida nova é carregada, em carregarPgn)
    function dispararComemoracaoDeXequeMate(chess: Chess) {
      if (andamento.comemoracaoDisparada) return
      andamento.comemoracaoDisparada = true

      const corVencedora: 'w' | 'b' = chess.turn() === 'w' ? 'b' : 'w'
      let atraso = 0
      for (const linha of chess.board()) {
        for (const casa of linha) {
          if (!casa || casa.color !== corVencedora) continue
          const mesh = pieceMeshBySquare.get(casa.square)
          if (mesh) animarComemoracao(mesh, atraso)
          atraso += 60
        }
      }
      const venceu = corVencedora === corHumanoRef.current
      tocarSom(venceu ? 'vitoria' : 'derrota')
      setResultadoOverlay(venceu ? 'venceu' : 'perdeu')
    }

    /** Desistência ou tempo na partida contra outra pessoa: o tabuleiro não mostra quem ganhou. */
    function comemorarFimDaSala(corVencedora: 'w' | 'b', motivo: string) {
      if (andamento.comemoracaoDisparada) return
      andamento.comemoracaoDisparada = true
      const chess = chessRef.current
      let atraso = 0
      for (const linha of chess.board()) {
        for (const casa of linha) {
          if (!casa || casa.color !== corVencedora) continue
          const mesh = pieceMeshBySquare.get(casa.square)
          if (mesh) animarComemoracao(mesh, atraso)
          atraso += 60
        }
      }
      const venceu = corVencedora === corHumanoRef.current
      tocarSom(venceu ? 'vitoria' : 'derrota')
      setResultadoOverlay(venceu ? 'venceu' : motivo === 'desistencia' ? 'desistiu' : 'perdeu')
    }

    function tocarEmpateUmaVez() {
      if (andamento.comemoracaoDisparada) return
      andamento.comemoracaoDisparada = true
      tocarSom('empate')
      setResultadoOverlay('empate')
    }

    function atualizarStatusTexto() {
      const chess = chessRef.current
      setHistorico(chess.history())
      marcarXeque()
      const partidaDoJogador = partidaAtualRef.current
      const salaAtual = salaRef.current?.estado ?? null
      const adversario = (salaAtual?.minhaCor === 'w' ? salaAtual.pretas : salaAtual?.brancas) ?? ''
      const jogando = !!partidaDoJogador && partidaDoJogador.status !== 'FINALIZADA' && !chess.isGameOver() && (!salaAtual || salaAtual.status === 'andamento')
      const corHumano = corHumanoRef.current
      setPodeDesistir(jogando)
      setEmXeque(jogando && chess.isCheck() && chess.turn() === corHumano)
      setVez((antes) => {
        const agora = jogando ? { minha: chess.turn() === corHumano, cor: chess.turn() } : null
        return antes?.minha === agora?.minha && antes?.cor === agora?.cor ? antes : agora
      })
      setPodeEmpatar(
        jogando && andamento.ultimoPedidoDeEmpate !== chess.history().length && (salaAtual ? !salaAtual.empate : chess.turn() === corHumano && !vezDaMaquinaRef.current),
      )
      // as ajudas: a peça em perigo em qualquer partida contra a máquina; a Dica e o Desfazer só no Fácil e no
      // Intermediário sem relógio (a vitória paga óticoins: no Difícil e no Mestre, quem ganha ganhou sozinho)
      const ajudando = jogando && !salaAtual && configRef.current.ajudas && chess.turn() === corHumano && !vezDaMaquinaRef.current
      const emPerigo = ajudando ? pecasEmPerigo(chess, corHumano) : []
      marcarPerigo(emPerigo)
      const comBotoes = ajudando && ajudaPossivel()
      setAjudas(ajudando ? { dica: comBotoes, desfazer: comBotoes && chess.history().length >= 2, perigo: emPerigo.length } : SEM_AJUDAS)
      // a partida acabou com um lance que ainda está andando (a captura com a habilidade): o resultado, o som e a
      // comemoração esperam a animação, que chama isto de novo no fim. Na partida entre amigos o fim do servidor chega
      // logo depois do lance, e o resultado aparecia no meio da habilidade (bug visto pelo usuário, 26/12)
      const lanceAndando = andamento.lancesEmAndamento > 0 || andamento.animandoDaSala || andamento.filaDaSala.length > 0
      const acabou = chess.isGameOver() || salaAtual?.status === 'fim' || partidaDoJogador?.status === 'FINALIZADA'
      if (partidaDoJogador && lanceAndando && acabou) return
      const t = tRef.current
      const nomeCor = (c: 'w' | 'b') => t(c === 'w' ? 'status.brancas' : 'status.pretas')
      const venciASala = !!salaAtual?.resultado && (salaAtual.resultado === 'brancas') === (salaAtual.minhaCor === 'w')
      if (salaAtual?.status === 'aguardando') {
        setStatusTexto(t('online.aguardando', { nome: adversario }))
      } else if (salaAtual?.status === 'expirada') {
        setStatusTexto(t('online.expirou'))
      } else if (salaAtual?.status === 'recusada') {
        setStatusTexto(t('online.recusou', { nome: adversario }))
      } else if (salaAtual?.motivo === 'desistencia') {
        setStatusTexto(t(venciASala ? 'online.adversarioDesistiu' : 'online.voceDesistiu', { nome: adversario }))
      } else if (salaAtual?.motivo === 'tempo' && salaAtual.ritmo) {
        // blitz: o relógio de alguém zerou
        const empatou = salaAtual.resultado === 'empate'
        setStatusTexto(t(empatou ? 'online.empateNoRelogio' : venciASala ? 'online.venceuNoRelogio' : 'online.perdeuNoRelogio', { nome: adversario }))
        if (empatou) tocarEmpateUmaVez()
      } else if (salaAtual?.motivo === 'tempo') {
        setStatusTexto(t(venciASala ? 'online.venceuTempo' : 'online.perdeuTempo', { nome: adversario }))
      } else if (salaAtual?.motivo === 'acordo') {
        setStatusTexto(t('online.empateAcordo', { nome: adversario }))
        tocarEmpateUmaVez()
      } else if (partidaDoJogador?.status === 'FINALIZADA' && partidaDoJogador.resultado?.includes('desistiu')) {
        setStatusTexto(t('status.desistiu'))
      } else if (partidaDoJogador?.status === 'FINALIZADA' && partidaDoJogador.resultado === EMPATE_POR_ACORDO) {
        setStatusTexto(t('status.empateAcordo'))
        tocarEmpateUmaVez()
      } else if (partidaDoJogador?.status === 'FINALIZADA' && partidaDoJogador.resultado?.includes(TEMPO)) {
        const fim = resultadoDaPartida(partidaDoJogador)
        setStatusTexto(t(fim === 'venceu' ? 'blitz.tempoDaMaquina' : fim === 'perdeu' ? 'blitz.seuTempo' : 'blitz.tempoSemMate'))
      } else if (!partidaAtualRef.current) {
        setStatusTexto('')
      } else if (chess.isCheckmate()) {
        setStatusTexto(
          chess.turn() === corHumano
            ? salaAtual
              ? t('online.adversarioVenceu', { nome: adversario, cor: nomeCor(corHumano === 'w' ? 'b' : 'w') })
              : t('status.maquinaVenceu', { cor: nomeCor(corHumano === 'w' ? 'b' : 'w') })
            : t('status.voceVenceu', { cor: nomeCor(corHumano) }),
        )
        dispararComemoracaoDeXequeMate(chess)
      } else if (chess.isStalemate()) {
        setStatusTexto(t('status.afogamento'))
        tocarEmpateUmaVez()
      } else if (chess.isDraw()) {
        setStatusTexto(t('status.empate'))
        tocarEmpateUmaVez()
      } else if (chess.turn() !== corHumano) {
        if (salaAtual) setStatusTexto(t(chess.isCheck() ? 'online.xequeVezDoAdversario' : 'online.vezDoAdversario', { nome: adversario }))
        else setStatusTexto(t(chess.isCheck() ? 'status.xequePensando' : 'status.pensando'))
      } else {
        setStatusTexto(chess.isCheck() ? t('status.xequeSuaVez', { cor: nomeCor(corHumano) }) : t('status.suaVez', { cor: nomeCor(corHumano) }))
      }
    }

    const executarLanceComAnimacao = criarLanceAnimado({
      cena,
      pieceMeshBySquare,
      chessRef,
      partidaAtualRef,
      relogioRef,
      andamento,
      sincronizarPecas,
      salvarProgresso,
      pecasAliadasProximas,
      andarRelogioDaPartida: () => maquina.andarRelogioDaPartida(),
      setHistorico,
      sensacao,
      // pro replay: o golpe de cada captura, guardado na partida contra a máquina (a online, o servidor guarda)
      anotarGolpe: (indice, golpe) => {
        const partida = partidaAtualRef.current
        if (!partida || salaRef.current) return
        partida.golpes = { ...partida.golpes, [indice]: golpe }
        salvarPartida(partida).catch(() => undefined)
      },
    })

    const maquina = criarPartidaContraMaquina({
      chessRef,
      livroRef,
      partidaAtualRef,
      corHumanoRef,
      relogioRef,
      salaRef,
      resolverPromocaoRef,
      selecionadaRef,
      destinosRef,
      vezDaMaquinaRef,
      andamento,
      executarLanceComAnimacao,
      limparDestaques,
      atualizarStatusTexto,
      tocarEmpateUmaVez,
      comemorarFimDaSala,
      setPartidasEmAndamento,
      setPartidasFinalizadas,
      tempoDeTela: vigia.tempoDeTela,
    })

    const online = criarPartidaOnline({
      salaRef,
      chessRef,
      partidaAtualRef,
      relogioRef,
      corHumanoRef,
      selecionadaRef,
      destinosRef,
      vezDaMaquinaRef,
      andamento,
      vista,
      setRitmoNaTela,
      setTela,
      // o tabuleiro novo da sala também esquece o fim da partida de antes (o compartilhar)
      setResultadoOverlay: (fim: FimDaPartida | null) => {
        setResultadoOverlay(fim)
        if (!fim) setFimParaCompartilhar(null)
      },
      setCorDoJogador,
      novoTabuleiro,
      sincronizarPecas,
      limparDestaques,
      atualizarStatusTexto,
      comemorarFimDaSala,
      executarLanceComAnimacao,
    })

    replay = criarReplay({
      chessRef,
      andamento,
      pieceMeshBySquare,
      novoTabuleiro,
      sincronizarPecas,
      limparDestaques,
      atualizarStatusTexto,
      executarLanceComAnimacao,
      mudar: setReplay,
    })
    const replayDaCena = replay

    /** Retorno ao tocar numa peça: som e, no celular, uma vibração curta. */
    function tocarToque(som: string) {
      if (!configRef.current.toque) return
      tocarSom(som)
      navigator.vibrate?.(12)
    }

    function tentarSelecionar(square: Square) {
      // na aula não há partida, e a posição sem rei conta como fim de jogo pro chess.js (material insuficiente)
      const naAula = aulaRef.current
      if (naAula ? naAula.situacao !== 'jogando' : !partidaAtualRef.current || maquina.partidaDesistida()) return
      const salaSemJogo = salaRef.current && salaRef.current.estado?.status !== 'andamento'
      if (salaSemJogo) return
      const chess = chessRef.current
      if (!naAula && chess.isGameOver()) return
      if (chess.turn() !== corHumanoRef.current || vezDaMaquinaRef.current) {
        // clicou numa peça do próprio time fora da vez — ela reage em vez de simplesmente ignorar. Com um lance andando,
        // não: a recusa mexe no lugar e no giro da peça, e a que corre pra capturar (ou a capturada) saía distorcida
        const pecaClicada = chess.get(square)
        const mesh = pieceMeshBySquare.get(square)
        if (pecaClicada && pecaClicada.color === corHumanoRef.current && mesh && andamento.lancesEmAndamento === 0) {
          const dx = camera.position.x - mesh.position.x
          const dz = camera.position.z - mesh.position.z
          const dist = Math.hypot(dx, dz) || 1
          tocarToque('recusa')
          animarRecusa(mesh, { x: dx / dist, z: dz / dist })
        }
        return
      }
      const peca = chess.get(square)
      if (!peca || peca.color !== corHumanoRef.current) {
        selecionadaRef.current = null
        limparDestaques()
        return
      }
      const jogadas = chess.moves({ square, verbose: true })
      const destinos = jogadas.map((j) => j.to as Square)
      selecionadaRef.current = square
      destinosRef.current = destinos
      destacarSelecao(square, destinos)

      tocarToque(`selecionar:${peca.type}`)
      // peças aliadas por perto reagem (gesto sorteado) na direção da peça que acabou de ser
      // selecionada, cada uma com um pequeno atraso pra não ficarem todas sincronizadas
      const posSel = squareToPos(square)
      let atrasoReacao = 0
      for (const aliada of pecasAliadasProximas(square, peca.color, 2.2)) {
        const pos = squareToPos(aliada.square)
        animarGestoAmigavel(aliada.mesh, { x: posSel.x - pos.x, z: posSel.z - pos.z }, undefined, atrasoReacao)
        atrasoReacao += 120
      }
    }

    /** `semPerguntarGolpe`: os ganchos de teste jogam como com a escolha do golpe desligada, a não ser que peçam. */
    function tentarMover(destino: Square, { semPerguntarGolpe = false } = {}) {
      const chess = chessRef.current
      const origem = selecionadaRef.current
      if (!origem) return
      if (!destinosRef.current.includes(destino)) {
        selecionadaRef.current = null
        limparDestaques()
        tentarSelecionar(destino)
        return
      }
      selecionadaRef.current = null
      destinosRef.current = []
      limparDestaques()
      const jogar = (promotion?: PecaPromocao, habilidade?: string) => {
        const conexaoDaSala = salaRef.current?.conexao
        const numeroDoLance = chess.history().length
        // as ajudas eram da posição de antes
        marcarPerigo([])
        setAjudas(SEM_AJUDAS)
        executarLanceComAnimacao({ from: origem, to: destino, promotion, habilidade }, () => {
          atualizarStatusTexto()
          if (aulaRef.current) seguirAula()
          else if (salaRef.current) online.processarFilaDaSala()
          else if (!chess.isGameOver()) maquina.jogarLanceDaMaquina()
        })
        conexaoDaSala?.enviarLance(numeroDoLance, origem, destino, promotion, habilidade)
      }
      // a captura: o lance só sai depois de escolher o golpe (pedido do usuário, 5/12: em toda captura, com as
      // habilidades, o golpe da arma, os socos e o chute; o cavalo, as patas), com o último daquela peça marcado.
      // Desligado nas Configurações, como antes: só pergunta com duas habilidades ou mais. Cancelando, a peça fica onde
      // está e a vez continua de quem ia jogar. Na partida contra outra pessoa a escolha vai junto com o lance, e o
      // adversário vê o mesmo golpe (as peças desta conta estão vestidas na tela dele)
      const escolherHabilidadeEJogar = (promotion?: PecaPromocao) => {
        const lance = chess.moves({ square: origem, verbose: true }).find((m) => m.to === destino)
        const mesh = pieceMeshBySquare.get(origem)
        const minha = Boolean(lance?.captured && mesh?.userData.acoesRPG && lance.color === vestimenta.cor)
        const peca = lance?.piece ?? 'p'
        const arma = (mesh?.userData.arma as string | undefined) ?? 'nenhuma'
        const habilidades = minha ? habilidadesQuePodem(vestimenta.escolhas[peca] ?? {}, peca, arma) : []
        // nas aulas, a peça escolhe o golpe sozinha: quem está aprendendo xadrez não precisa de mais uma pergunta
        const perguntar = minha && configRef.current.escolherGolpe && !semPerguntarGolpe && !aulaRef.current
        const opcoes = perguntar ? [...habilidades, ...golpesQuePodem(peca, arma)] : habilidades
        if (opcoes.length < 2) {
          // com uma só, ela vai no lance do mesmo jeito: o adversário vê a habilidade mesmo que esta conta a tenha
          // equipado depois de entrar na partida
          jogar(promotion, opcoes[0])
          return
        }
        const itens = itensDosRetratos(opcoes, peca, arma, vestimenta.cor)
        const guardados = retratosGuardados(itens)
        const falta = !semDesenho3D() && itens.some((item) => !guardados[item.id])
        const ultimo = perguntar ? ultimoGolpe(peca) : undefined
        const escolha: EscolhaDoGolpe = { opcoes, marcada: ultimo && opcoes.includes(ultimo) ? ultimo : opcoes[0], retratos: falta ? null : guardados }
        resolverHabilidadeRef.current = (id) => {
          resolverHabilidadeRef.current = null
          setHabilidadesNaEscolha(null)
          if (!id) return
          if (perguntar) guardarUltimoGolpe(peca, id)
          jogar(promotion, id)
        }
        setHabilidadesNaEscolha(escolha)
        // os retratos que faltam saem depois de a pergunta aparecer: o primeiro monta um renderizador à parte (no
        // celular, uma fração de segundo), e depois ficam guardados. Respondida antes, a pergunta não desenha
        if (falta)
          requestAnimationFrame(() =>
            window.setTimeout(() => {
              const resolver = resolverHabilidadeRef.current
              if (!resolver) return
              const retratos = retratosDoExpositor(itens)
              if (resolverHabilidadeRef.current === resolver) setHabilidadesNaEscolha((atual) => (atual && atual.opcoes === opcoes ? { ...atual, retratos } : atual))
            }, 0),
          )
      }
      if (!chess.moves({ square: origem, verbose: true }).some((m) => m.to === destino && m.promotion)) {
        escolherHabilidadeEJogar()
        return
      }
      // o peão chegou ao outro lado: o lance só sai depois de escolher a peça. Cancelando, ele fica
      // onde está e a vez continua de quem ia jogar
      resolverPromocaoRef.current = (peca) => {
        resolverPromocaoRef.current = null
        setPromocaoPendente(null)
        if (peca) escolherHabilidadeEJogar(peca)
      }
      setPromocaoPendente(chess.turn())
    }

    /** A Dica e o Desfazer valem agora: a vez de quem joga, contra a máquina, no Fácil ou no Intermediário, sem relógio e
     * sem lance andando. */
    function ajudaPossivel(): boolean {
      const partida = partidaAtualRef.current
      const chess = chessRef.current
      return (
        !!partida &&
        configRef.current.ajudas &&
        (partida.dificuldade === 'facil' || partida.dificuldade === 'intermediario') &&
        !salaRef.current &&
        !relogioRef.current &&
        partida.status !== 'FINALIZADA' &&
        !chess.isGameOver() &&
        chess.turn() === corHumanoRef.current &&
        !vezDaMaquinaRef.current &&
        andamento.lancesEmAndamento === 0
      )
    }

    /** O lance da aula terminou: confere o objetivo. Sem ele, a vez volta pras brancas, ou a aula falhou (acabaram os
     * lances); cumprido, as brancas comemoram, e a última aula paga o bônus. */
    function seguirAula() {
      const atual = aulaRef.current
      const chess = chessRef.current
      const feitosNoMotor = chess.history({ verbose: true })
      const lance = feitosNoMotor[feitosNoMotor.length - 1]
      if (!atual || !lance) return
      const feitos = atual.feitos + 1
      const resultado = conferirAula(AULAS[atual.indice], chess, lance, feitos)
      if (resultado === 'continua') {
        passarAVezDeVolta(chess)
        sincronizarPecas()
        mudarAula({ ...atual, feitos })
        return
      }
      if (resultado === 'falhou') {
        tocarSom('recusa')
        mudarAula({ ...atual, feitos, situacao: 'falhou' })
        return
      }
      let atraso = 0
      for (const linha of chess.board()) {
        for (const casa of linha) {
          const mesh = casa?.color === 'w' ? pieceMeshBySquare.get(casa.square) : undefined
          if (!mesh) continue
          animarComemoracao(mesh, atraso)
          atraso += 60
        }
      }
      tocarSom('vitoria')
      const ultima = atual.indice === AULAS.length - 1
      mudarAula({ ...atual, feitos, situacao: 'concluida', ...(ultima ? { bonus: null } : {}) })
      if (!ultima) return
      marcarTutorialConcluido()
      const geracao = andamento.geracao
      void receberBonusDasAulas().then((bonus) => {
        if (geracao === andamento.geracao && aulaRef.current) mudarAula({ ...aulaRef.current, bonus })
      })
    }

    function onClick(event: MouseEvent) {
      const rect = renderer.domElement.getBoundingClientRect()
      const mouse = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      )
      const raycaster = new THREE.Raycaster()
      raycaster.setFromCamera(mouse, camera)
      const hits = raycaster.intersectObjects(squareMeshes)
      if (hits.length === 0) return

      const square = hits[0].object.userData.square as Square
      if (selecionadaRef.current) {
        tentarMover(square)
      } else {
        tentarSelecionar(square)
      }
    }
    renderer.domElement.addEventListener('click', onClick)

    /** A prévia acabou (ou foi pulada): o tabuleiro volta pra posição de início e a câmera pra tela inicial.
     *
     * A Loja volta na hora (pedido do usuário, 2/1: demorava pra voltar, no fim e no Pular). Antes, o tabuleiro inteiro
     * era montado e vestido de novo (as 32 peças, cada uma com a armadura juntada) e só depois a Loja aparecia: no
     * celular, segundos. Agora as peças que seguem na casa de início, limpas, ficam; só são montadas a que atacou, as que
     * andaram e as que a luta deixou fora do lugar. Isso espera dois quadros: a habilidade cortada no meio (o Coliseu,
     * o Ás, a Palma) devolve as peças dela no laço. O vídeo de propaganda (`deUmaVez`) monta tudo na hora, como antes. */
    function encerrarPrevia(deUmaVez = false) {
      if (!escolhasDaPrevia) return
      escolhasDaPrevia = null
      adversarioDaPrevia = null
      vesteNaPrevia = null
      if (focoDaPropaganda) sensacao.soltarFoco()
      focoDaPropaganda = false
      setPrevia(null)
      chessRef.current.reset()
      novoTabuleiro()
      limparDestaques()
      setHistorico([])
      vista.irParaVistaDoMenu()
      if (deUmaVez) {
        sincronizarPecas(true)
        return
      }
      const geracao = andamento.geracao
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (geracao === andamento.geracao && !escolhasDaPrevia) sincronizarPecas(false, undefined, true)
        }),
      )
    }

    acoesRef.current = {
      // carrega uma partida salva (PGN) ou começa uma nova (pgn vazio) — usado tanto pra
      // retomar a partida em andamento ao abrir quanto pra começar uma partida nova depois
      carregarPgn(pgn: string, corHumano: 'w' | 'b') {
        replayDaCena.encerrar()
        setTela('jogo')
        andamento.comemoracaoDisparada = false
        setResultadoOverlay(null)
        setFimParaCompartilhar(null)
        // a blitz volta com o tempo que restava no último lance (o tempo fora da partida não conta)
        const relogioSalvo = partidaAtualRef.current?.relogio
        relogioRef.current = relogioSalvo ? new RelogioDeXadrez(relogioSalvo) : null
        setRitmoNaTela(relogioSalvo?.ritmo ?? null)
        const chess = chessRef.current
        corHumanoRef.current = corHumano
        setCorDoJogador(corHumano)
        vista.virarCameraPara(corHumano === 'w' ? 1 : -1)
        if (pgn) {
          try {
            chess.loadPgn(pgn)
          } catch {
            chess.reset()
          }
        } else {
          chess.reset()
          tocarSom('inicio')
        }
        selecionadaRef.current = null
        destinosRef.current = []
        vezDaMaquinaRef.current = false
        novoTabuleiro()
        sincronizarPecas(true)
        limparDestaques()
        atualizarStatusTexto()
        // a blitz começa a contar já (28/11): antes contava só a partir do primeiro tique do mostrador na tela, e com a
        // página ocupada (logo depois de entrar na conta) a máquina chegava a jogar antes dele, sem gastar tempo nenhum
        if (relogioRef.current) maquina.andarRelogioDaPartida()
        if (!chess.isGameOver() && chess.turn() !== corHumanoRef.current) maquina.jogarLanceDaMaquina()
      },
      verEmAcao(item) {
        if (!cenaDaPrevia(item) || andamento.lancesEmAndamento > 0) return
        // o Ás sai numa peça sorteada, na cena dela; a Loja volta pro cartão de onde saiu (`previa`). A peça que leva o
        // golpe também é sorteada (`vitimaDaPrevia`)
        const jogado = itemDaPrevia(item)
        const cenaDaLoja = vitimaDaPrevia(cenaDaPrevia(jogado) ?? cenaDaPrevia(item)!)
        replayDaCena.encerrar()
        setPrevia(item)
        const minhas = personalizacaoAtual().porCor
        escolhasDaPrevia = vestimentaDaPrevia(jogado, minhas.w)
        // as pretas vestem o mesmo da tela inicial: seguem as mesmas peças, sem montar de novo
        adversarioDaPrevia = minhas.b
        montarACena(chessRef.current, cenaDaLoja)
        partidaAtualRef.current = null
        corHumanoRef.current = 'w'
        selecionadaRef.current = null
        destinosRef.current = []
        novoTabuleiro()
        // só a peça que ataca veste o item e é montada de novo (com as que a cena tira do lugar); as outras seguem as
        // da tela inicial (antes, as 32 eram montadas e vestidas de novo)
        vesteNaPrevia = cenaDaLoja.de
        sincronizarPecas(false, undefined, true)
        vesteNaPrevia = 'nenhuma'
        limparDestaques()
        const geracao = andamento.geracao
        // a câmera vai pra vista de jogo do lado da cena, e a peça ataca com a câmera da luta de sempre; no fim, um
        // instante pra ver a peça vitoriosa e volta pra Loja
        const chega = vista.irParaAcao(THREE.MathUtils.degToRad(cenaDaLoja.lado))
        window.setTimeout(() => {
          if (geracao !== andamento.geracao) return
          executarLanceComAnimacao({ from: cenaDaLoja.de, to: cenaDaLoja.para }, () => {
            window.setTimeout(() => geracao === andamento.geracao && encerrarPrevia(), 300)
          })
        }, chega + 150)
      },
      pularPrevia: () => encerrarPrevia(),
      propaganda: {
        tamanho(tamanho) {
          tamanhoDaPropaganda = tamanho
          // a caixa do tabuleiro com a metade do tamanho do vídeo (o desenho tem o dobro de pixels): fica atrás do painel
          // do vídeo, que mostra o que é gravado
          const caixa = tabuleiroRef.current
          if (caixa) {
            Object.assign(
              caixa.style,
              tamanho ? { inset: 'auto', left: '0px', top: '0px', width: `${tamanho.largura / 2}px`, height: `${tamanho.altura / 2}px` } : { inset: '', left: '', top: '', width: '', height: '' },
            )
          }
          vista.onResize()
        },
        aoDesenhar(desenhar) {
          desenhoDaPropaganda = desenhar
        },
        cena(cena, aoComecar, aoTerminar) {
          replayDaCena.encerrar()
          if (focoDaPropaganda) sensacao.soltarFoco()
          focoDaPropaganda = false
          escolhasDaPrevia = cena.vestir.w
          adversarioDaPrevia = cena.vestir.b
          const chess = chessRef.current
          try {
            if (cena.fen) chess.load(cena.fen)
            else if (cena.pgn) chess.loadPgn(cena.pgn)
            else chess.reset()
          } catch {
            chess.reset()
          }
          partidaAtualRef.current = null
          corHumanoRef.current = 'w'
          selecionadaRef.current = null
          destinosRef.current = []
          novoTabuleiro()
          sincronizarPecas(true)
          limparDestaques()
          setHistorico([])
          const geracao = andamento.geracao
          if (!cena.lance && !cena.foco) {
            // a tela inicial, com a volta lenta da câmera
            vista.irParaVistaDoMenu(true)
            aoComecar()
            return
          }
          const chega = vista.irParaAcao(THREE.MathUtils.degToRad(cena.lado))
          window.setTimeout(() => {
            if (geracao !== andamento.geracao) return
            if (cena.lance) {
              aoComecar()
              executarLanceComAnimacao({ from: cena.lance.de, to: cena.lance.para, habilidade: cena.lance.habilidade }, () => {
                if (geracao === andamento.geracao) aoTerminar()
              })
              return
            }
            const foco = cena.foco!
            // o foco no meio das casas (a fileira inteira centrada na tela, não só a peça da casa)
            const casas = foco.comemoram?.length ? foco.comemoram : [foco.casa]
            const meio = new THREE.Vector3(0, 0.75, 0)
            for (const casa of casas) {
              const { x, z } = squareToPosPeca(casa)
              meio.x += x / casas.length
              meio.z += z / casas.length
            }
            focoDaPropaganda = true
            sensacao.focarNaAscensao(meio)
            ;(foco.comemoram ?? []).forEach((casa, i) => {
              const peca = pieceMeshBySquare.get(casa)
              if (peca) animarComemoracao(peca, 350 + i * 160)
            })
            aoComecar()
          }, chega + 150)
        },
        encerrar(voltarAoMenu) {
          if (voltarAoMenu) {
            encerrarPrevia(true)
            return
          }
          if (focoDaPropaganda) sensacao.soltarFoco()
          focoDaPropaganda = false
          novoTabuleiro()
        },
      },
      // o replay: sem partida aberta (nada salvo, a máquina e o relógio parados, o fim sem a taça), com quem jogou
      // embaixo, como na partida
      assistir(partida) {
        relogioRef.current = null
        setRitmoNaTela(null)
        partidaAtualRef.current = null
        corHumanoRef.current = partida.corJogador
        setCorDoJogador(partida.corJogador)
        andamento.comemoracaoDisparada = false
        setResultadoOverlay(null)
        setFimParaCompartilhar(null)
        setTela('jogo')
        selecionadaRef.current = null
        destinosRef.current = []
        vezDaMaquinaRef.current = false
        vista.virarCameraPara(partida.corJogador === 'w' ? 1 : -1)
        replayDaCena.comecar(partida)
      },
      replay: replayDaCena,
      comecarAula(indice) {
        const definicao = AULAS[indice]
        if (!definicao) return
        replayDaCena.encerrar()
        relogioRef.current = null
        setRitmoNaTela(null)
        partidaAtualRef.current = null
        corHumanoRef.current = 'w'
        setCorDoJogador('w')
        andamento.comemoracaoDisparada = false
        setResultadoOverlay(null)
        setFimParaCompartilhar(null)
        setTela('jogo')
        // a posição da aula pode não ter rei: o chess.js aceita assim, e os lances valem do mesmo jeito
        chessRef.current.load(definicao.fen, { skipValidation: true })
        selecionadaRef.current = null
        destinosRef.current = []
        vezDaMaquinaRef.current = false
        novoTabuleiro()
        sincronizarPecas(true)
        limparDestaques()
        atualizarStatusTexto()
        vista.virarCameraPara(1)
        tocarSom('inicio')
        mudarAula({ indice, feitos: 0, situacao: 'jogando' })
      },
      darDica() {
        if (!ajudaPossivel()) return
        const chess = chessRef.current
        const geracao = andamento.geracao
        const noLance = chess.history().length
        setDicaNaTela('pensando')
        // um instante pro "pensando" aparecer: a busca segura a tela por quase um segundo
        window.setTimeout(() => {
          const lance = geracao === andamento.geracao && chess.history().length === noLance && ajudaPossivel() ? lanceDaDica(chess) : null
          const jogada = lance ? chess.moves({ verbose: true }).find((m) => m.san === lance) : undefined
          if (!jogada) {
            setDicaNaTela(null)
            return
          }
          // com a dica, a partida não conta no nível contra a máquina (gravado com o próximo lance)
          if (partidaAtualRef.current) partidaAtualRef.current.usouAjuda = true
          // a peça da dica fica escolhida, com só a casa da dica marcada; tocar em outra peça escolhe a outra
          selecionadaRef.current = jogada.from
          destinosRef.current = [jogada.to]
          destacarSelecao(jogada.from, [jogada.to])
          setDicaNaTela('marcada')
        }, 60)
      },
      fotoDoFim(tipo, fim, textos) {
        const corHumano = corHumanoRef.current
        const vencedor = fim === 'venceu' ? corHumano : fim === 'empate' ? null : corHumano === 'w' ? 'b' : 'w'
        return fotoDoFim(
          tipo,
          {
            renderer,
            scene,
            camera,
            pecas: piecesGroup,
            esconder: () => [highlightGroup, xequeMesh, ...['simbolos-das-pecas', 'pecas-capturadas'].flatMap((nome) => scene.getObjectByName(nome) ?? [])],
            luz: dirLight,
            // as manchas de contato (sem a sombra de verdade) só debaixo das cópias; depois, como o laço as põe
            manchas: (copias) => {
              sombrasDeContato.atualizar(copias, !dirLight.castShadow)
              return () => sombrasDeContato.atualizar(piecesGroup.children, !dirLight.castShadow, pecasCapturadas.pecas)
            },
            redesenhar: () => renderer.render(scene, camera),
          },
          { chess: chessRef.current, vencedor, corHumano, escolhas: escolhasDaCor, textos },
        )
      },
      desfazer() {
        const chess = chessRef.current
        if (!ajudaPossivel() || chess.history().length < 2) return
        // o lance da máquina e o seu antes dele: a vez volta pra quem joga
        chess.undo()
        chess.undo()
        // os golpes dos lances desfeitos saem: o replay mostraria a captura nova com o golpe da antiga
        const partida = partidaAtualRef.current
        // desfeita, a partida não conta no nível contra a máquina
        if (partida) partida.usouAjuda = true
        if (partida?.golpes) partida.golpes = Object.fromEntries(Object.entries(partida.golpes).filter(([indice]) => Number(indice) < chess.history().length))
        andamento.capturasSeguidas = 0
        selecionadaRef.current = null
        destinosRef.current = []
        novoTabuleiro()
        sincronizarPecas()
        limparDestaques()
        salvarProgresso()
        atualizarStatusTexto()
        tocarSom('giro')
      },
      recarregar() {
        void maquina.guardarRelogio().finally(() => location.reload())
      },
      carregarSala: () => {
        replayDaCena.encerrar()
        online.carregarSala()
      },
      receberEstadoDaSala: (estado) => online.receberEstadoDaSala(estado),
      receberLanceDaSala: (lance) => online.receberLanceDaSala(lance),
      receberFimDaSala: (resultado, motivo) => online.receberFimDaSala(resultado, motivo),
      // volta pra tela inicial: as peças na posição de início, vistas de lado. A partida que estava
      // aberta continua salva, a cada lance, e volta pelo "Continuar partida"
      mostrarMenu() {
        replayDaCena.encerrar()
        // a blitz em andamento guarda o tempo de agora: o relógio para fora da partida e volta daqui no "Continuar"
        maquina.guardarRelogio()
        relogioRef.current = null
        setRitmoNaTela(null)
        partidaAtualRef.current = null
        corHumanoRef.current = 'w'
        andamento.comemoracaoDisparada = false
        setResultadoOverlay(null)
        setFimParaCompartilhar(null)
        setTela('menu')
        chessRef.current.reset()
        selecionadaRef.current = null
        destinosRef.current = []
        vezDaMaquinaRef.current = false
        novoTabuleiro()
        sincronizarPecas(true)
        limparDestaques()
        atualizarStatusTexto()
        vista.irParaVistaDoMenu()
      },
      // o jogador desiste: a partida termina como vitória da máquina (conta como derrota), vai pras
      // finalizadas, as peças da máquina comemoram e o tabuleiro fica parado na posição
      desistir() {
        if (salaRef.current) {
          // quem decide é o servidor: a partida termina quando ele avisar os dois
          salaRef.current.conexao.desistir()
          return
        }
        const partida = partidaAtualRef.current
        const chess = chessRef.current
        if (!partida || partida.status === 'FINALIZADA' || chess.isGameOver()) return
        partida.status = 'FINALIZADA'
        partida.resultado = 'A máquina venceu (você desistiu)'
        partida.pgn = chess.pgn()
        partida.atualizadaEm = Date.now()
        selecionadaRef.current = null
        destinosRef.current = []
        limparDestaques()
        salvarPartida(partida)
          .then(() => {
            setPartidasEmAndamento((prev) => prev.filter((p) => p.id !== partida.id))
            setPartidasFinalizadas((prev) => [partida, ...prev.filter((p) => p.id !== partida.id)])
          })
          .catch(() => {
            // sem servidor no momento — fica marcada aqui e vai no próximo salvamento
          })
        const corMaquina: 'w' | 'b' = corHumanoRef.current === 'w' ? 'b' : 'w'
        if ((partida.dificuldade ?? 'dificil') === 'dificil') registrarAprendizadoDaPartida(chess.history({ verbose: true }), corMaquina === 'w' ? 'BRANCAS' : 'PRETAS', [corMaquina])
        if (!andamento.comemoracaoDisparada) {
          andamento.comemoracaoDisparada = true
          let atraso = 0
          for (const linha of chess.board()) {
            for (const casa of linha) {
              if (!casa || casa.color !== corMaquina) continue
              const mesh = pieceMeshBySquare.get(casa.square)
              if (mesh) animarComemoracao(mesh, atraso)
              atraso += 60
            }
          }
        }
        tocarSom('derrota')
        setResultadoOverlay('desistiu')
        atualizarStatusTexto()
      },
      // pedido de empate: contra a máquina, ela pensa um instante e aceita se não estiver bem na frente; contra outra
      // pessoa, o pedido vai pela partida ao vivo e quem decide é ela
      pedirEmpate() {
        const chess = chessRef.current
        const partida = partidaAtualRef.current
        const noLance = chess.history().length
        if (!partida || partida.status === 'FINALIZADA' || chess.isGameOver() || andamento.ultimoPedidoDeEmpate === noLance) return
        if (salaRef.current) {
          andamento.ultimoPedidoDeEmpate = noLance
          salaRef.current.conexao.pedirEmpate()
          atualizarStatusTexto()
          return
        }
        if (chess.turn() !== corHumanoRef.current || vezDaMaquinaRef.current) return
        andamento.ultimoPedidoDeEmpate = noLance
        setEmpate({ tipo: 'pensando' })
        atualizarStatusTexto()
        const minhaGeracao = andamento.geracao
        window.setTimeout(() => {
          // outra partida entrou, ou a pessoa jogou enquanto a máquina pensava: o pedido era de outra posição
          if (minhaGeracao !== andamento.geracao || partida.status === 'FINALIZADA' || chess.history().length !== noLance) {
            if (minhaGeracao === andamento.geracao) setEmpate(null)
            return
          }
          const corMaquina: 'w' | 'b' = corHumanoRef.current === 'w' ? 'b' : 'w'
          if (!maquinaAceitaEmpate(chess, corMaquina, partida.dificuldade ?? 'dificil')) {
            setEmpate({ tipo: 'recusado', por: 'maquina' })
            atualizarStatusTexto()
            return
          }
          setEmpate(null)
          partida.status = 'FINALIZADA'
          partida.resultado = EMPATE_POR_ACORDO
          partida.pgn = chess.pgn()
          partida.atualizadaEm = Date.now()
          selecionadaRef.current = null
          destinosRef.current = []
          limparDestaques()
          salvarPartida(partida)
            .then(() => {
              setPartidasEmAndamento((prev) => prev.filter((p) => p.id !== partida.id))
              setPartidasFinalizadas((prev) => [partida, ...prev.filter((p) => p.id !== partida.id)])
            })
            .catch(() => {
              // sem servidor no momento — fica marcada aqui e vai no próximo salvamento
            })
          if ((partida.dificuldade ?? 'dificil') === 'dificil') registrarAprendizadoDaPartida(chess.history({ verbose: true }), 'EMPATE', [corMaquina])
          atualizarStatusTexto()
        }, PAUSA_MAQUINA_MS)
      },
      atualizarTextos: atualizarStatusTexto,
      aplicarQualidade,
      aplicarTelaMovel: vista.liberarCamera,
      revestir: () => sincronizarForaDoLance(),
      // a blitz entre pessoas mostra o relógio do servidor; contra a máquina, o deste aparelho
      andarRelogio: () => online.mostradorDaSala() ?? maquina.andarRelogioDaPartida(),
    }

    sincronizarPecas()
    atualizarStatusTexto()

    // os modelos RPG das peças carregam em segundo plano — quando (e se) chegarem, re-sincroniza
    // pra trocar as peças já desenhadas (geométricas) pelos modelos novos, sem recarregar a página
    let montado = true
    // os programas dos efeitos prontos antes da primeira luta (no celular fraco, a primeira vez de cada efeito travava a
    // tela): depois que as peças de verdade chegam, e de novo se a placa de vídeo for perdida e devolvida
    marcarAquecimento(renderer, scene, camera, 4000)
    const aquecerDeNovo = () => void aquecerEfeitos(renderer, scene, camera)
    renderer.domElement.addEventListener('webglcontextrestored', aquecerDeNovo)
    carregandoAsPecas()
    garantirModelosRPG(() => {
      if (!montado) return
      sincronizarForaDoLance()
      marcarAquecimento(renderer, scene, camera, 600)
      pecasCarregadas()
    })

    // a resolução dinâmica (qualidade baixa): a cada janela de quadros, se o aparelho não segura ~24 por segundo a
    // resolução desce um degrau (até 70%); com folga por várias janelas seguidas, sobe de volta. Assim o celular fraco
    // fica nítido quando dá e fluido quando aperta (uma luta com muitos efeitos), sem a pessoa mexer em nada
    // (o fator e as janelas ficam no começo do efeito: a vista pode pedir a resolução a qualquer momento)
    function medirQuadro(intervalo: number) {
      if (!QUALIDADES[configRef.current.qualidade].resolucaoDinamica) {
        vigiarQualidadeAutomatica(intervalo)
        return
      }
      // a aba em segundo plano (ou a página travada um instante) não conta
      if (intervalo <= 0 || intervalo > 250) return
      janela.quadros++
      janela.tempo += intervalo
      if (janela.quadros < 45) return
      const media = janela.tempo / janela.quadros
      janela = { quadros: 0, tempo: 0 }
      let novo = fatorDinamico
      if (media > QUADRO_LENTO_MS) {
        janelasFolgadas = 0
        novo = Math.max(FATOR_MINIMO, fatorDinamico - 0.1)
      } else if (media < QUADRO_FOLGADO_MS && ++janelasFolgadas >= 3) {
        janelasFolgadas = 0
        novo = Math.min(1, fatorDinamico + 0.1)
      }
      if (Math.abs(novo - fatorDinamico) < 0.001) return
      fatorDinamico = novo
      // só a resolução: o onResize da vista também reenquadra a câmera, o que não cabe no meio da partida
      const el = containerRef.current
      if (!el || !el.clientWidth || !el.clientHeight) return
      renderer.setPixelRatio(resolucaoDoJogo(el.clientWidth, el.clientHeight))
      renderer.setSize(el.clientWidth, el.clientHeight, false)
    }

    // a qualidade automática (pedido do usuário, 4/12): com o padrão (quem nunca escolheu a qualidade), se a média ou a
    // alta não segura ~24 quadros por segundo por 3 janelas seguidas (uns 6 a 8 s), o jogo passa sozinho pra leve, que
    // desliga as sombras (fica a sombra de contato), segura 30 por segundo, ajusta a resolução e alivia os efeitos; o
    // aparelho lembra disso (configXadrez.ts). O começo, com os modelos chegando e os programas sendo montados, não conta
    const comecouEm = performance.now()
    let janelaDaAutomatica = { quadros: 0, tempo: 0 }
    let janelasLentas = 0
    function vigiarQualidadeAutomatica(intervalo: number) {
      if (configRef.current.qualidadeEscolhida || leveAutomaticamente()) return
      if (intervalo <= 0 || intervalo > 250 || performance.now() - comecouEm < 12000) return
      janelaDaAutomatica.quadros++
      janelaDaAutomatica.tempo += intervalo
      if (janelaDaAutomatica.quadros < 45) return
      const media = janelaDaAutomatica.tempo / janelaDaAutomatica.quadros
      janelaDaAutomatica = { quadros: 0, tempo: 0 }
      janelasLentas = media > QUADRO_LENTO_MS ? janelasLentas + 1 : 0
      if (janelasLentas >= 3) passarParaLeveAutomaticamente()
    }

    /** Resolução que vale agora, pela qualidade escolhida (e, na baixa, o ajuste dinâmico ao aparelho). */
    function resolucaoDoJogo(largura: number, altura: number): number {
      // gravando o vídeo, o desenho tem o tamanho dele
      if (tamanhoDaPropaganda) return tamanhoDaPropaganda.largura / largura
      const qualidade = QUALIDADES[configRef.current.qualidade]
      return qualidade.resolucao(largura, altura) * (qualidade.resolucaoDinamica ? fatorDinamico : 1)
    }

    function aplicarQualidade(qualidade: QualidadeXadrez) {
      // na leve, os efeitos de muitas partículas saem com cerca de metade delas (sensacao/densidade.ts)
      definirDensidadeDosEfeitos(QUALIDADES[qualidade].densidade)
      fatorDinamico = 1
      janela = { quadros: 0, tempo: 0 }
      janelasFolgadas = 0
      const { sombras } = QUALIDADES[qualidade]
      dirLight.castShadow = sombras > 0
      if (sombras > 0 && dirLight.shadow.mapSize.x !== sombras) {
        dirLight.shadow.mapSize.set(sombras, sombras)
        borraoDaSombra(dirLight.shadow, sombras)
        dirLight.shadow.map?.dispose()
        dirLight.shadow.map = null
      }
      vista.onResize()
    }

    // sem a sombra de verdade (a qualidade leve), uma mancha suave sob cada peça, num desenho só; com ela, a sombra é
    // refeita a cada dois quadros quando sobra tempo (pedido do usuário, 4/12: o celular fraco sem perder o visual)
    const sombrasDeContato = criarSombrasDeContato(scene)
    // o símbolo de cada peça sobre a cabeça dela (ver cena/simbolosDasPecas.ts)
    const simbolosDasPecas = criarSimbolosDasPecas(scene)
    renderer.shadowMap.autoUpdate = false
    let quadroDaSombra = 0
    /** As peças se mexendo (um lance, uma luta, a promoção, a câmera indo pra outro lugar), pela conta do ritmo. */
    let pecasSeMexendo = true
    const SOMBRA_DO_FRACO = aparelhoFraco()

    // o ritmo dos quadros (pedido do usuário, 14/12: o celular esquentava jogando). Antes, na média e na alta, o jogo
    // desenhava a cada atualização da tela, 120 vezes por segundo numa tela de 120 Hz, o tempo todo. Agora:
    // - com algo se mexendo (um lance, uma luta, a câmera indo de um lugar pra outro) ou o dedo na tela, o teto da
    //   qualidade (60; 30 na leve) e mais 2 s depois, pra a câmera frear e o realce da escolha;
    // - parado (esperando o lance, as peças só respirando) e na tela inicial, 30;
    // - com a Loja ou a Personalização desenhando por cima, 20 (a placa de vídeo fica pro painel); com um painel
    //   cobrindo a tela inicial do celular, 10.
    // O tempo que passou entra todo no quadro seguinte, então as animações andam no mesmo ritmo.
    const RITMO_DE_DESCANSO = 30
    const RITMO_ATRAS_DO_PAINEL = 20
    const RITMO_COM_O_PAINEL_COBRINDO = 10
    const ATIVO_DEPOIS_MS = 2000
    const ritmoDosQuadros = criarRitmoDosQuadros()
    let ultimoToque = -Infinity
    let ultimoMovimento = -Infinity
    const tocou = () => {
      ultimoToque = performance.now()
    }
    const EVENTOS_DE_TOQUE = ['pointerdown', 'pointermove', 'wheel', 'keydown'] as const
    for (const evento of EVENTOS_DE_TOQUE) window.addEventListener(evento, tocou, { passive: true })
    function tetoDoQuadro(agora: number): number {
      const cheio = QUALIDADES[configRef.current.qualidade].quadrosPorSegundo
      // gravado quadro a quadro (o vídeo da habilidade, testes/video-habilidade.mjs), desenha a cada chamada
      if (!PROPAGANDA && import.meta.env.DEV && (window as unknown as { __quadroAQuadro?: boolean }).__quadroAQuadro) return 0
      // o vídeo de propaganda grava no ritmo cheio o tempo todo; gravado quadro a quadro (testes/video-propaganda.mjs,
      // com o relógio da página parado), desenha a cada chamada
      if (PROPAGANDA) return import.meta.env.DEV && (window as unknown as { __quadroAQuadro?: boolean }).__quadroAQuadro ? 0 : cheio
      if (andamento.lancesEmAndamento > 0 || cenasSemSimbolos.size > 0 || vista.emTransicao() || pecasCapturadas.animando()) ultimoMovimento = agora
      const noMenu = vista.emMenu()
      // na tela inicial, o toque é nos botões, não no tabuleiro
      pecasSeMexendo = agora - ultimoMovimento < ATIVO_DEPOIS_MS
      const ativo = pecasSeMexendo || (!noMenu && agora - ultimoToque < ATIVO_DEPOIS_MS)
      let teto = ativo ? cheio : Math.min(cheio || RITMO_DE_DESCANSO, RITMO_DE_DESCANSO)
      if (painelDesenhando()) teto = Math.min(teto || RITMO_ATRAS_DO_PAINEL, RITMO_ATRAS_DO_PAINEL)
      if (noMenu && painelCobreATela()) teto = Math.min(teto || RITMO_COM_O_PAINEL_COBRINDO, RITMO_COM_O_PAINEL_COBRINDO)
      return teto
    }

    const relogio = new THREE.Clock()
    let frameId = 0
    let ultimoQuadro = 0
    function animate() {
      frameId = requestAnimationFrame(animate)
      const agoraDoQuadro = performance.now()
      const teto = tetoDoQuadro(agoraDoQuadro)
      if (!ritmoDosQuadros.desenha(agoraDoQuadro, teto)) return
      // o ritmo reduzido de propósito (abaixo do de descanso) não conta como aparelho lento
      const intervalo = agoraDoQuadro - ultimoQuadro
      if (!teto || teto >= RITMO_DE_DESCANSO) medirQuadro(intervalo)
      ultimoQuadro = agoraDoQuadro
      // a sombra de verdade: a cada quadro quando o jogo está apertado (abaixo de ~40 por segundo, senão ela ficaria
      // atrasada atrás da peça que anda); com folga, a cada dois, sem diferença à vista
      if (dirLight.castShadow) {
        // parado (as peças só respirando, a câmera girando com o dedo: a sombra não depende da câmera), a cada quatro;
        // no celular de 4 GB, a cada dois mesmo apertado (refazer a sombra é desenhar as peças de novo)
        const cada = !pecasSeMexendo ? 4 : intervalo > 25 && !SOMBRA_DO_FRACO ? 1 : 2
        quadroDaSombra = (quadroDaSombra + 1) % 4
        if (quadroDaSombra % cada === 0) renderer.shadowMap.needsUpdate = true
      }
      const delta = relogio.getDelta()
      const agora = performance.now()
      // o relógio do corpo das peças para no congelamento do impacto ("o golpe que pesa"): os clipes não andam, e a
      // luta, a marreta e o puxão ficam no quadro do acerto
      const { agora: agoraDoCorpo, congelado } = passarQuadro(agora)
      // o que mudou de fora durante o lance (sincronizarForaDoLance), com ele já terminado
      if (sincronizarNoFimDoLance && andamento.lancesEmAndamento === 0 && !andamento.animandoDaSala) {
        sincronizarNoFimDoLance = false
        sincronizarPecas()
      }
      // as poses saem na ordem contrária à que entraram (a última posta é a primeira tirada)
      desfazerInercia()
      desfazerPosturas()
      desfazerPosesDosMartelos()
      desfazerPosesDasCeifadoras()
      desfazerPosesDosNunchakus()
      desfazerPosesDasTonfas()
      desfazerPosesDoArsenal()
      desfazerPosesDasFoices()
      desfazerPosesDosIaidos()
      desfazerPosesDosNocautes()
      desfazerPosesDosColiseus()
      desfazerPosesDasPalmas()
      desfazerPosesDosAses()
      desfazerPosesDasPresencas()
      desfazerPosesDosTrovoes()
      desfazerPosesDasPrisoes()
      desfazerPosesDosEspirais()
      desfazerPosesDasExpansoes()
      desfazerPosesDasLancas()
      desfazerPosesDosPuxoes()
      desfazerPosesDosOitos()
      desfazerPosesDasLutas()
      for (const peca of piecesGroup.children) {
        // a peça derrotada não respira nem gesticula: só a pose da habilidade (ou do voo) mexe nela (imobilizar)
        if (peca.userData.imovel) continue
        if (!congelado) (peca.userData.mixer as THREE.AnimationMixer | undefined)?.update(delta)
        atualizarGestoRPG(peca, agora)
      }
      atualizarMarretadas(agoraDoCorpo)
      atualizarLutas(agoraDoCorpo)
      atualizarOitos(agoraDoCorpo)
      atualizarPuxoes(agoraDoCorpo)
      atualizarLancas(agoraDoCorpo)
      atualizarExpansoes(agoraDoCorpo)
      atualizarEspirais(agoraDoCorpo)
      atualizarPrisoes(agoraDoCorpo)
      atualizarTrovoes(agoraDoCorpo)
      atualizarPresencas(agoraDoCorpo)
      // a câmera diz que parte da muralha do Coliseu esmaece (a que fica na frente da luta)
      atualizarColiseus(agoraDoCorpo, camera)
      atualizarAses(agoraDoCorpo)
      atualizarPalmas(agoraDoCorpo, camera)
      atualizarNocautes(agoraDoCorpo)
      atualizarIaidos(agoraDoCorpo)
      atualizarCeifadoras(agoraDoCorpo)
      atualizarNunchakus(agoraDoCorpo)
      atualizarTonfas(agoraDoCorpo)
      atualizarArsenal(agoraDoCorpo)
      atualizarFoices(agoraDoCorpo)
      atualizarDestaquesDasArmas(agoraDoCorpo)
      atualizarMartelos(agoraDoCorpo)
      atualizarPosturas(agora)
      // os dedos, depois de tudo que pede uma pose da mão neste quadro (no congelamento, ficam onde estão)
      atualizarDedos(piecesGroup.children, congelado ? 0 : delta)
      // a inércia é a última pose: o tronco inclinando ao andar e balançando ao parar
      aplicarInercia(piecesGroup.children, congelado ? 0 : delta)
      // a capa de pano segue o corpo já posto (no congelamento, fica onde está)
      atualizarCapas(piecesGroup.children, congelado ? 0 : delta, agora)
      // o livro de magia dos bispos que o têm, flutuando ao lado deles
      moverLivros(piecesGroup.children, agora)
      pecasCapturadas.quadro(agora)
      sombrasDeContato.atualizar(piecesGroup.children, !dirLight.castShadow, pecasCapturadas.pecas)
      vista.atualizarGiroCamera(agora)
      vista.atualizarVoltaDoMenu(agora)
      vista.atualizarAproximacao(agora)
      desenharFoco(agora)
      if (xequeMesh.visible) xequeMat.opacity = 0.45 + 0.25 * ((Math.sin(agora / 260) + 1) / 2)
      controls.update()
      // os símbolos depois da câmera do quadro, pra virarem pra ela; só com partida, aula ou replay à vista (a tela
      // inicial e a prévia da Loja ficam sem eles) e fora das lutas e da promoção
      simbolosDasPecas.atualizar({
        pecas: piecesGroup.children,
        escolhida: selecionadaRef.current ? (pieceMeshBySquare.get(selecionadaRef.current) ?? null) : null,
        modo: modoDosSimbolos(configRef.current),
        emCena: !cenasSemSimbolos.size && !escolhasDaPrevia && Boolean(partidaAtualRef.current || salaRef.current || replay || aulaRef.current),
        camera,
        delta,
      })
      // nos testes com dois jogadores ao mesmo tempo, sem placa de vídeo, é o desenho que trava. O clique
      // nas casas depende das matrizes que o desenho atualizaria
      if (import.meta.env.DEV && (window as unknown as { __semDesenho?: boolean }).__semDesenho) {
        scene.updateMatrixWorld()
        camera.updateMatrixWorld()
      } else {
        renderer.render(scene, camera)
        desenhoDaPropaganda?.({ tela: renderer.domElement, foco: telaDeFoco, filtro: renderer.domElement.style.filter, vinheta: vinhetaRef.current })
      }
      vigia.quadro(intervalo)
    }
    animate()

    // a vigia da imagem parada: a placa de vídeo perdida (e devolvida), a página voltando à vista e, a cada segundo, o
    // que está parado (a imagem, a placa ou um lance), pro aviso com o Recarregar
    const perdeuAPlaca = () => vigia.perdeuAPlaca()
    const voltouAPlaca = () => vigia.voltouAPlaca()
    const voltouAVista = () => document.visibilityState === 'visible' && vigia.ficouVisivel()
    renderer.domElement.addEventListener('webglcontextlost', perdeuAPlaca)
    renderer.domElement.addEventListener('webglcontextrestored', voltouAPlaca)
    document.addEventListener('visibilitychange', voltouAVista)
    const detalhesDaParada = () => {
      const chess = chessRef.current
      const partida = partidaAtualRef.current
      return [
        partida ? `${partida.dificuldade ?? 'dificil'}${partida.relogio ? ` ${partida.relogio.ritmo}` : ''}` : salaRef.current ? 'sala' : 'sem partida',
        `lance ${chess.history().length}: ${chess.history().slice(-1)[0] ?? '-'}`,
        `${andamento.lancesEmAndamento} andando`,
        vezDaMaquinaRef.current ? 'vez da máquina' : `vez ${chess.turn()}`,
        `qualidade ${configRef.current.qualidade}`,
        `etapas: ${ultimasEtapas() || '-'}`,
      ].join(', ')
    }
    // o navegador automático dos testes não tem a vigia (a não ser com `window.__comVigiaDaTela`): sem placa de vídeo,
    // e com o relógio da página parado nas fotos, a imagem fica segundos sem quadro e o aviso cobriria a tela
    const semVigia = navigator.webdriver && !(window as unknown as { __comVigiaDaTela?: boolean }).__comVigiaDaTela
    const vigiaDaTela = window.setInterval(() => {
      if (semVigia) return
      const parada = vigia.vigiar(document.visibilityState === 'visible', andamento.lancesEmAndamento, detalhesDaParada)
      setParadaNaTela((antes) => (antes === parada ? antes : parada))
    }, 1000)

    window.addEventListener('resize', vista.onResize)
    // só no desenvolvimento: os testes conferem o que está dentro do desenho 3D (casa em xeque, câmera)
    if (import.meta.env.DEV) {
      instalarGanchosDeTeste({
        cena,
        vista,
        pieceMeshBySquare,
        andamento,
        chessRef,
        livroRef,
        partidaAtualRef,
        corHumanoRef,
        relogioRef,
        vezDaMaquinaRef,
        salaRef,
        resolverPromocaoRef,
        resolverHabilidadeRef,
        carregarPgn: (pgn, cor) => acoesRef.current?.carregarPgn(pgn, cor),
        sincronizarPecas: () => sincronizarPecas(),
        sincronizarForaDoLance: () => sincronizarForaDoLance(),
        tentarSelecionar,
        tentarMover,
      })
    }
    // o espaço do tabuleiro também muda sem a janela mudar — recolher/abrir o menu, tela cheia
    const observador = new ResizeObserver(() => vista.onResize())
    observador.observe(container)
    vista.onResize()
    vista.irParaVistaDoMenu(true)

    // interações casuais entre peças aliadas — de vez em quando (não depende de nenhuma ação do
    // jogador), duas peças do mesmo time que estejam próximas viram uma pra outra e acenam, só pra
    // dar uma sensação de vida no tabuleiro enquanto esperam a vez. Roda tanto na tela inicial quanto
    // numa partida de verdade.
    let interacaoTimeoutId: number | undefined
    function agendarProximaInteracaoAmigavel() {
      interacaoTimeoutId = window.setTimeout(tentarInteracaoAmigavel, 6000 + Math.random() * 7000)
    }
    function tentarInteracaoAmigavel() {
      // no meio de um lance, não: o gesto começa outra sequência na peça, e quem estava indo capturar perdia o golpe
      // (a captura nunca terminava e o jogo travava)
      if (andamento.lancesEmAndamento > 0) {
        agendarProximaInteracaoAmigavel()
        return
      }
      const casasComPeca: { square: Square; color: 'w' | 'b' }[] = []
      for (const linha of chessRef.current.board()) {
        for (const casa of linha) {
          if (casa) casasComPeca.push({ square: casa.square as Square, color: casa.color })
        }
      }
      const origem = casasComPeca[Math.floor(Math.random() * casasComPeca.length)]
      const meshOrigem = origem ? pieceMeshBySquare.get(origem.square) : undefined
      if (origem && meshOrigem) {
        const aliadas = pecasAliadasProximas(origem.square, origem.color, 1.6)
        if (aliadas.length > 0) {
          const alvo = aliadas[Math.floor(Math.random() * aliadas.length)]
          const posOrigem = squareToPos(origem.square)
          const posAlvo = squareToPos(alvo.square)
          // as duas fazem o mesmo gesto sorteado, uma respondendo a outra com um pequeno atraso —
          // fica mais com cara de "interação" do que dois gestos aleatórios sem relação
          const gesto = POOL_GESTOS[Math.floor(Math.random() * POOL_GESTOS.length)]
          animarGestoAmigavel(meshOrigem, { x: posAlvo.x - posOrigem.x, z: posAlvo.z - posOrigem.z }, gesto)
          animarGestoAmigavel(alvo.mesh, { x: posOrigem.x - posAlvo.x, z: posOrigem.z - posAlvo.z }, gesto, 400)
        }
      }
      agendarProximaInteracaoAmigavel()
    }
    agendarProximaInteracaoAmigavel()

    return () => {
      montado = false
      window.clearTimeout(interacaoTimeoutId)
      window.removeEventListener('resize', vista.onResize)
      document.removeEventListener('visibilitychange', maquina.aoMudarVisibilidade)
      observador.disconnect()
      renderer.domElement.removeEventListener('click', onClick)
      replayDaCena.encerrar()
      renderer.domElement.removeEventListener('webglcontextrestored', gerarReflexoDoAmbiente)
      renderer.domElement.removeEventListener('webglcontextrestored', aquecerDeNovo)
      desmarcarAquecimento()
      window.clearInterval(vigiaDaTela)
      renderer.domElement.removeEventListener('webglcontextlost', perdeuAPlaca)
      renderer.domElement.removeEventListener('webglcontextrestored', voltouAPlaca)
      document.removeEventListener('visibilitychange', voltouAVista)
      cancelAnimationFrame(frameId)
      for (const evento of EVENTOS_DE_TOQUE) window.removeEventListener(evento, tocou)
      anelDoPerigo.dispose()
      corDoPerigo.dispose()
      controls.dispose()
      sombrasDeContato.descartar()
      esvaziarArmario()
      pecasCapturadas.descartar()
      simbolosDasPecas.descartar()
      cena.descartarReflexo()
      renderer.dispose()
      container.removeChild(renderer.domElement)
      container.removeChild(telaDeFoco)
    }
    // a ref da sala vem do useSalaOnline: é a mesma em todas as renderizações, então o efeito roda uma vez só
  }, [salaRef])


  // espera o servidor: a lista de partidas do menu não pode trazer de volta o convite cancelado. Depois, espera o tempo
  // em que o amigo confere os convites (`CONFERIR_COM_CONVITE_MS`): o convite some pros dois quase juntos (pedido do
  // usuário, 28/11: pra quem cancelava sumia na hora, e pro amigo só na conferência seguinte, até 15 s depois)
  const [cancelandoConvite, setCancelandoConvite] = useState(false)
  async function handleCancelarConvite() {
    if (cancelandoConvite) return
    setCancelandoConvite(true)
    try {
      if (sala) await recusarSala(sala.codigo).catch(() => {})
      await new Promise((pronto) => window.setTimeout(pronto, CONFERIR_COM_CONVITE_MS))
    } finally {
      setCancelandoConvite(false)
    }
    handleMenu()
  }

  /** Os textos das imagens do fim, no idioma do jogo (compartilhar/fotosDoFim.ts). */
  function textosDaFoto(fim: FimDaPartida): FimParaFoto['textos'] {
    const dificuldade = partidaAtualRef.current?.dificuldade
    return {
      titulo: t(fim === 'venceu' ? 'resultado.vitoria' : fim === 'empate' ? 'resultado.empate' : 'resultado.derrota'),
      detalhe: statusTexto,
      jogo: 'Xadrez Caótico',
      endereco: `${window.location.host}${window.location.pathname}`.replace(/\/$/, ''),
      jogue: t('foto.jogue'),
      // o lance em palavras, não na notação (o "Rd1#" se lia como rei, e era a torre)
      descreverLance: (lance, numero) => {
        const captura = lance.captured && lance.captured !== 'k' ? t(`foto.capturando.${lance.captured}`) : ''
        const roque = /[kq]/.test(lance.flags) ? t('foto.roque') : ''
        const extra = captura + roque + (lance.promotion ? t('foto.promocao') : '')
        return t('foto.lance', { n: numero, peca: t(`foto.peca.${lance.color}${lance.piece}`), de: lance.from, para: lance.to, extra })
      },
      seusLances: t('foto.seusLances'),
      lancesNaPartida: t('foto.lancesNaPartida'),
      pecasCapturadas: t('foto.pecasCapturadas'),
      placarDeCapturas: (eu, ele) => t('foto.placarDeCapturas', { eu, ele }),
      contra: t('foto.contra'),
      adversario: sala ? adversarioDaSala || '' : dificuldade ? t('foto.maquina', { nivel: t(`dificuldade.${dificuldade}`) }) : t('foto.maquinaSo'),
    }
  }

  function handleNovoJogo() {
    setRevancheFalhou(false)
    // o resultado da partida (a taça) fica por cima da escolha de cor: sai antes
    setResultadoOverlay(null)
    setEscolhendoCor(true)
  }


  function handleMenu() {
    fecharSala()
    setConfirmandoDesistencia(false)
    setEscolhendoCor(false)
    acoesRef.current?.mostrarMenu()
  }

  /** O "Continuar" (a mais recente) ou a partida escolhida entre as em andamento. */
  function handleContinuar(partida: PartidaXadrez | undefined = partidasEmAndamento[0]) {
    if (partida) handleRetomarPartida(partida)
  }

  // não existe tela normal: o jogo ocupa sempre a página inteira. A tela cheia do navegador não é pedida: o Chrome do
  // celular põe embaixo, toda vez que ela entra, o aviso "Para sair da tela cheia, arraste…", e nenhuma página consegue
  // tirar. Instalado, o jogo já abre sem barras (`display: fullscreen` no manifest), sem esse aviso

  // tabuleiro em tela cheia: a página de trás não rola junto
  useEffect(() => {
    if (!ocupaATela) return
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = anterior
    }
  }, [ocupaATela])

  function handleDesistir() {
    setConfirmandoDesistencia(false)
    acoesRef.current?.desistir()
  }

  async function handleEscolherCor(cor: 'w' | 'b') {
    // uma partida nova não é mais a do Perfil: o botão volta a ser Menu
    setVoltarAoPerfil(false)
    // numa partida amistosa, "Novo jogo" chama o mesmo amigo de novo, não a máquina
    if (sala) {
      try {
        const nova = await pedirRevanche(sala.codigo, cor)
        setEscolhendoCor(false)
        abrirSala(nova.codigo)
      } catch {
        setRevancheFalhou(true)
      }
      return
    }
    fecharSala()
    setEscolhendoCor(false)
    const nova = novaPartida(jogador, cor, config.dificuldade, config.modo === 'blitz' ? config.ritmo : undefined)
    try {
      await salvarPartida(nova)
    } catch {
      // sem servidor — segue mesmo assim, só não fica persistido até a conexão voltar
    }
    partidaAtualRef.current = nova
    // o Mestre (o Stockfish) desce e carrega enquanto a pessoa pensa no primeiro lance
    if (nova.dificuldade === 'mestre') aquecerMestre()
    // o servidor anota o começo da partida: é o que deixa a vitória pagar óticoins
    garantirBilhete(nova, 0)
    setPartidasEmAndamento((prev) => [nova, ...prev])
    acoesRef.current?.carregarPgn('', cor)
  }

  // serve também pra rever uma partida terminada: como não sobra lance legal pro chess.js aceitar, o
  // tabuleiro fica naturalmente travado, sem precisar de nenhuma trava extra
  function handleRetomarPartida(partida: PartidaXadrez) {
    fecharSala()
    partidaAtualRef.current = partida
    if (partida.dificuldade === 'mestre' && partida.status !== 'FINALIZADA') aquecerMestre()
    acoesRef.current?.carregarPgn(partida.pgn, partida.corJogador)
  }

  const adversarioDaSala = sala && (sala.minhaCor === 'w' ? sala.pretas : sala.brancas)
  /** Quem joga de cada cor, pra aba de lances: você, a máquina ou o amigo. */
  const nomeDoLado = (cor: 'w' | 'b') =>
    cor === corDoJogador ? t('lances.voce') : replay ? (replay.partida.adversario ?? t('lances.maquina')) : sala ? ((cor === 'w' ? sala.brancas : sala.pretas) ?? '…') : t('lances.maquina')

  /** A análise do replay com o Stockfish (jogo/analise.ts): as posições uma a uma, com o andamento na tela. Sair do
   * replay ou trocar de partida a cancela. */
  function handleAnalisar() {
    if (!replay) return
    const vez = ++analiseVigente.current
    const vigente = () => analiseVigente.current === vez
    setAnalise({ feitas: 0, total: replay.lances.length + 1, lances: null, falhou: false })
    void analisarPartida(
      replay.lances,
      (feitas, total) => vigente() && setAnalise({ feitas, total, lances: null, falhou: false }),
      () => !vigente(),
    ).then((lances) => {
      if (vigente()) setAnalise((antes) => antes && { ...antes, lances, falhou: !lances })
    })
  }
  const avisoDoEmpate =
    empate?.tipo === 'pensando'
      ? t('empate.pensando')
      : empate?.tipo === 'recusado'
        ? empate.por === 'maquina'
          ? t('empate.maquinaRecusou')
          : t('empate.adversarioRecusou', { nome: adversarioDaSala ?? '' })
        : empate?.tipo === 'enviado'
          ? t('empate.enviado', { nome: adversarioDaSala ?? '' })
          : null

  function handlePedirEmpate() {
    acoesRef.current?.pedirEmpate()
  }

  function handleResponderEmpate(aceito: boolean) {
    salaRef.current?.conexao.responderEmpate(aceito)
    setEmpate(null)
  }

  return (
    <div className="space-y-3">
      <div
        ref={tabuleiroRef}
        className={ocupaATela ? `fixed inset-0 z-[65] ${tela === 'menu' ? 'bg-[#1c120a]' : 'bg-[#f5f0e6]'}` : 'relative'}
        aria-label={t('menu.tabuleiroCheio')}
      >
        <div
          ref={containerRef}
          className={ocupaATela ? 'relative h-full w-full touch-none' : 'relative w-full aspect-[4/3] sm:aspect-video rounded-xl overflow-hidden border border-ink-100 touch-none'}
        />

        {tela === 'menu' && previa && (
          // a prévia da Loja: o que está passando e o botão de pular
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
            <p className="rounded-lg bg-[#1c120a]/85 px-3 py-1.5 text-sm font-semibold text-[#f5e6c8] shadow" data-previa={previa}>
              ▶ {t('loja.previa')} · {t(`personalizacao.opcao.${previa.split(':')[2]}` as ChaveTexto)}
            </p>
            <button type="button" onClick={() => acoesRef.current?.pularPrevia()} className="pointer-events-auto rounded-lg bg-white/90 px-3 py-1.5 text-sm font-semibold text-[#3a2a1a] shadow">
              {t('loja.pular')}
            </button>
          </div>
        )}
        {tela === 'menu' && previa && <Vinheta luta={vinhetaDaLuta} xeque={false} calma={config.menosMovimento || menosMovimento()} />}

        {tela === 'menu' && (
          <MenuXadrez
            escondido={previa !== null || PROPAGANDA}
            onVerEmAcao={(item) => acoesRef.current?.verEmAcao(item)}
            t={t}
            config={config}
            onConfig={mudarConfig}
            partidasEmAndamento={partidasEmAndamento}
            partidasTerminadas={partidasFinalizadas}
            partidasContraMaquina={partidasContraMaquina}
            onVerDoPerfil={(partida) => {
              setVoltarAoPerfil(true)
              handleRetomarPartida(partida)
            }}
            onAbrirSalaDoPerfil={(codigo) => {
              setVoltarAoPerfil(true)
              abrirSala(codigo)
            }}
            onAssistirDoPerfil={(partida) => {
              setVoltarAoPerfil(true)
              fecharSala()
              acoesRef.current?.assistir(partida)
            }}
            voltandoAoPerfil={voltarAoPerfil}
            onContinuar={(partida) => {
              setVoltarAoPerfil(false)
              handleContinuar(partida)
            }}
            onNovoJogo={handleNovoJogo}
            onAbrirSala={(codigo) => {
              setVoltarAoPerfil(false)
              abrirSala(codigo)
            }}
            montarVitrine={montarVitrine}
            montarExpositor={montarExpositor}
            onImportou={atualizarListaDePartidas}
            onAulas={() => acoesRef.current?.comecarAula(0)}
          />
        )}

        {PainelDaPropaganda && (
          <Suspense fallback={null}>
            <PainelDaPropaganda controle={() => acoesRef.current?.propaganda ?? null} t={t} idioma={config.idioma} />
          </Suspense>
        )}

        {tela === 'jogo' && <Vinheta luta={vinhetaDaLuta} xeque={emXeque} calma={config.menosMovimento || menosMovimento()} />}
        {tela === 'jogo' && (config.registro || replay) && !aula && (
          // no replay, a partida inteira, com o lance de agora marcado; tocar num lance leva até ele
          <PainelDeLances
            t={t}
            lances={replay ? replay.lances : historico}
            brancas={nomeDoLado('w')}
            pretas={nomeDoLado('b')}
            atual={replay ? replay.lance - 1 : undefined}
            onEscolher={replay ? (indice) => comandosDoReplay.irPara(indice + 1) : undefined}
            marcas={replay ? analise?.lances : undefined}
          />
        )}

        {tela === 'jogo' && (
          // por cima do tabuleiro, no alto: o menu no canto, com as ações da partida logo abaixo. A situação da partida
          // fica embaixo, longe das peças
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col gap-2 p-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
            {/* uma sombra leve no alto, pra os botões se lerem em cima de qualquer parte do tabuleiro */}
            <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-28 bg-gradient-to-b from-black/35 to-transparent" />
            <div className="pointer-events-auto flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                <MenuDaPartida
                  t={t}
                  voltarAoPerfil={voltarAoPerfil}
                  podeEmpatar={podeEmpatar}
                  podeDesistir={podeDesistir}
                  confirmandoDesistencia={confirmandoDesistencia}
                  onConfirmandoDesistencia={setConfirmandoDesistencia}
                  onMenuInicial={handleMenu}
                  onEmpate={handlePedirEmpate}
                  onDesistir={handleDesistir}
                />
                {/* quem joga, com a cor e o título embaixo do nome (na partida online, o que a sala diz; senão, o do Perfil) */}
                {sessao && (
                  <PlacaDoJogador
                    nome={sessao.usuario.nome}
                    cor={corDoJogador}
                    suaVez={!!vez?.minha}
                    titulo={sala ? (sala.titulos?.[sala.minhaCor] ?? null) : meuTitulo}
                    rating={sala ? ratingNaPartida(sala, sala.minhaCor) : null}
                    t={t}
                  />
                )}
              </div>
              {/* a blitz: o relógio no canto de cima, o da máquina em cima e o seu embaixo */}
              {ritmoNaTela && <RelogioDaPartida t={t} ritmo={ritmoNaTela} corDoJogador={corDoJogador} andar={andarRelogio} adversario={adversarioDaSala} />}
            </div>
            <div className="pointer-events-auto flex flex-wrap items-center gap-2">
              {ajudas.dica && (
                <button type="button" onClick={() => acoesRef.current?.darDica()} disabled={dicaNaTela === 'pensando'} className={BOTAO_DA_DICA} data-dica>
                  <IconeDaPartida nome="dica" />
                  {t('ajuda.dica')}
                </button>
              )}
              {ajudas.desfazer && (
                <button type="button" onClick={() => acoesRef.current?.desfazer()} className={BOTAO_DA_PARTIDA} data-desfazer>
                  <IconeDaPartida nome="desfazer" />
                  {t('ajuda.desfazer')}
                </button>
              )}
              {/* o resultado fechado: as imagens do fim continuam a um toque */}
              {fimParaCompartilhar && !resultadoOverlay && !aula && !replay && (
                <button type="button" onClick={() => setCompartilhando(true)} className={BOTAO_DA_PARTIDA} data-compartilhar-fim>
                  <IconeDeCompartilhar />
                  {t('compartilhar.botao')}
                </button>
              )}
              {!podeDesistir && !resultadoOverlay && !aula && !replay && sala?.status !== 'aguardando' && (
                <button type="button" onClick={handleNovoJogo} className={BOTAO_DOURADO}>
                  <IconeDaPartida nome="novo" />
                  {t('menu.novoJogo')}
                </button>
              )}
            </div>
          </div>
        )}

        {tela === 'jogo' && paradaNaTela && (
          // o jogo travado (fluxo/vigiaDaTela.ts): na blitz contra a máquina o seu relógio já parou junto; entre pessoas o
          // relógio é o do servidor. Recarregar traz a partida de volta
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center p-4">
            <div className="pointer-events-auto max-w-sm rounded-xl border border-[#c9a24a]/60 bg-[#1c120a]/95 p-4 text-center shadow-lg" role="alert" data-imagem-parada={paradaNaTela}>
              <p className="text-sm font-semibold text-[#f2c94c]">{t('tela.parada')}</p>
              <p className="mt-1 text-xs text-[#e8dcc4]">{t(sala ? 'tela.paradaDicaOnline' : ritmoNaTela ? 'tela.paradaDicaBlitz' : 'tela.paradaDica')}</p>
              <button type="button" onClick={() => acoesRef.current?.recarregar()} className="mt-3 rounded-lg bg-[#c9a24a] px-4 py-2 text-sm font-bold text-[#1c120a] shadow" data-recarregar>
                {t('tela.recarregar')}
              </button>
            </div>
          </div>
        )}

        {tela === 'jogo' && (
          // embaixo: o convite esperando o amigo, o pedido de empate, a revanche e a situação da partida
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 p-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
            <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-28 bg-gradient-to-t from-black/30 to-transparent" />
            {replay && <ControlesDoReplay t={t} replay={replay} comandos={comandosDoReplay} analise={analise} onAnalisar={handleAnalisar} />}
            {aula && (
              <CartaoDaAula
                t={t}
                aula={aula}
                onRecomecar={() => acoesRef.current?.comecarAula(aula.indice)}
                onProxima={() => acoesRef.current?.comecarAula(aula.indice + 1)}
                onJogar={handleNovoJogo}
                onMenu={handleMenu}
              />
            )}
            {!resultadoOverlay && (dicaNaTela || ajudas.perigo > 0) && (
              <p className="pointer-events-auto max-w-md rounded-lg bg-[#1c120a]/85 px-3 py-1 text-center text-xs font-medium text-[#f5e6c8] shadow" role="status" data-aviso-ajuda>
                {dicaNaTela
                  ? t(dicaNaTela === 'pensando' ? 'ajuda.pensando' : 'ajuda.dicaMarcada')
                  : t(ajudas.perigo === 1 ? 'ajuda.perigoUma' : 'ajuda.perigoVarias', { n: ajudas.perigo })}
              </p>
            )}
            {avisoDoRecebimento && (
              <div className="pointer-events-auto max-w-md rounded-xl border border-[#c9a24a]/60 bg-[#1c120a]/90 px-4 py-2 text-center text-sm font-semibold text-[#f2c94c] shadow-lg" role="status" data-aviso-reconexao>
                {avisoDoRecebimento}
              </div>
            )}
            {sala?.status === 'aguardando' && (
              <div className={CARTAO_DA_PARTIDA} role="status" data-convite>
                <p className="flex items-center gap-2 text-xs text-[#c9b48a]">
                  <span aria-hidden className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-[#e6c675]" />
                  {t('online.esperaDica')}
                </p>
                <button type="button" className={BOTAO_DA_PARTIDA} onClick={handleCancelarConvite} disabled={cancelandoConvite}>
                  {t(cancelandoConvite ? 'online.cancelandoConvite' : 'online.cancelarConvite')}
                </button>
              </div>
            )}
            {empate?.tipo === 'recebido' && (
              <div className={CARTAO_DA_PARTIDA} role="alertdialog" data-pedido-empate>
                <p className="text-sm font-medium">{t('empate.recebido', { nome: adversarioDaSala ?? '' })}</p>
                <span className="flex gap-2">
                  <button type="button" className={BOTAO_DOURADO} onClick={() => handleResponderEmpate(true)}>
                    {t('empate.aceitar')}
                  </button>
                  <button type="button" className={BOTAO_DA_PARTIDA} onClick={() => handleResponderEmpate(false)}>
                    {t('empate.recusar')}
                  </button>
                </span>
              </div>
            )}
            {revanche && (
              <div className={CARTAO_DA_PARTIDA} role="status" data-revanche>
                <p className="text-sm font-medium">{t(revanche.vencida ? 'amigos.erroPartidaVencida' : 'online.revancheRecebida', { nome: adversarioDaSala ?? '' })}</p>
                <span className="flex gap-2">
                  {!revanche.vencida && (
                    <button type="button" className={BOTAO_DOURADO} onClick={() => void handleAceitarRevanche()}>
                      {t('amigos.jogar')}
                    </button>
                  )}
                  <button type="button" className={BOTAO_DA_PARTIDA} onClick={handleRecusarRevanche}>
                    {t(revanche.vencida ? 'resultado.fechar' : 'amigos.recusar')}
                  </button>
                </span>
              </div>
            )}
            {!resultadoOverlay && (statusTexto || avisoDoEmpate) && (
              <div className="pointer-events-auto flex max-w-full flex-col items-center gap-1" data-status-partida>
                {/* a situação, com a vez em destaque (pedido do usuário, 26/12): na sua vez, o dourado cheio, maior e
                    brilhando devagar; na do outro, o vidro. A bolinha é a cor de quem joga agora. No xeque, vermelho */}
                {statusTexto && (
                  <p
                    className={`flex items-center gap-2 rounded-full border text-center ${
                      emXeque
                        ? `${VIDRO_FUNDO} border-rose-400/80 px-4 py-1.5 text-sm font-semibold text-rose-100 shadow-[0_0_18px_rgba(244,63,94,0.35)]`
                        : vez?.minha
                          ? `border-[#f0d58a] bg-gradient-to-b from-[#f0d58a] to-[#c9a24a] px-5 py-2 text-base font-bold text-[#1c120a] ${config.menosMovimento || menosMovimento() ? 'shadow-[0_0_22px_rgba(230,198,117,0.55)]' : 'brilho-da-vez shadow-[0_0_14px_rgba(230,198,117,0.35)]'}`
                          : `${VIDRO_FUNDO} border-[#c9a24a]/45 px-4 py-1.5 text-sm font-semibold text-[#f5e6c8] ${SOMBRA}`
                    }`}
                    data-vez={vez ? (vez.minha ? 'minha' : 'outro') : undefined}
                  >
                    {vez && (
                      <span
                        aria-hidden
                        className={`h-3.5 w-3.5 shrink-0 rounded-full border ${vez.cor === 'w' ? 'border-[#9c9384] bg-[#f7f1e4]' : 'border-[#b8975a] bg-[#0d0b09]'}`}
                      />
                    )}
                    {statusTexto}
                  </p>
                )}
                {/* na partida com um amigo, contra quem é (ficava na barra da tela normal, que não existe mais) */}
                {adversarioDaSala && sala && (
                  <div className="flex flex-col items-center gap-1">
                    <span className="flex items-center gap-1.5">
                      <p className={`${VIDRO} rounded-lg px-2.5 py-0.5 text-center text-xs font-medium`} data-adversario>
                        {t('online.contra', { nome: adversarioDaSala })}
                        {/* na ranqueada, o rating dele ao lado do nome */}
                        {ratingNaPartida(sala, sala.minhaCor === 'w' ? 'b' : 'w') && (
                          <span className="ml-1.5 font-mono text-[0.7rem] font-bold text-[#e6c675]" title={t('rating.titulo')} data-rating-do-adversario>
                            {ratingNaPartida(sala, sala.minhaCor === 'w' ? 'b' : 'w')}
                          </span>
                        )}
                        {/* o título do amigo, embaixo do nome dele */}
                        {sala.titulos?.[sala.minhaCor === 'w' ? 'b' : 'w'] && (
                          <span className="block text-[0.6rem] font-bold tracking-[0.2em] text-[#e6c675]" data-titulo-do-adversario>
                            {t(`titulo.${sala.titulos[sala.minhaCor === 'w' ? 'b' : 'w']}` as ChaveTexto)}
                          </span>
                        )}
                      </p>
                      {/* bloquear e denunciar: some com o convite ainda esperando resposta */}
                      {sala.status !== 'aguardando' && <MenuDoAdversario key={sala.codigo} t={t} codigo={sala.codigo} nome={adversarioDaSala} />}
                    </span>
                  </div>
                )}
                {avisoDoEmpate && (
                  <p className="rounded-lg bg-[#1c120a]/85 px-3 py-1 text-center text-xs font-medium text-[#f5e6c8] shadow" data-aviso-empate>
                    {avisoDoEmpate}
                  </p>
                )}
                {sala && !conectadoNaSala && <p className="rounded-lg bg-rose-700/90 px-3 py-1 text-xs font-medium text-white shadow">{t('online.reconectando')}</p>}
                {sala?.status === 'andamento' && conectadoNaSala && !sala.adversarioConectado && adversarioDaSala && (
                  <p className="rounded-lg bg-[#1c120a]/85 px-3 py-1 text-xs font-medium text-[#f5e6c8] shadow">{t('online.adversarioAusente', { nome: adversarioDaSala })}</p>
                )}
              </div>
            )}
          </div>
        )}

        {resultadoOverlay && tela === 'jogo' && (
          <ResultadoDaPartida
            t={t}
            fim={resultadoOverlay}
            detalhe={statusTexto}
            // contra a máquina, com conta, a vitória paga óticoins pela dificuldade (o servidor paga ao voltar ao menu), no
            // máximo 3 por hora: sem vaga, a taça diz a que horas volta a pagar
            premio={recompensa?.paga && partidaAtualRef.current?.dificuldade ? PREMIO_DA_VITORIA[partidaAtualRef.current.dificuldade] : 0}
            // sem internet, o prêmio fica "a receber" (com o bilhete de reserva, entra quando ela voltar)
            aReceber={recompensa?.paga === true && !!recompensa.aReceber}
            semPremio={recompensa && !recompensa.paga ? ('semBilhete' in recompensa ? { semBilhete: true } : { limite: RECOMPENSAS_POR_HORA, liberaEm: recompensa.liberaEm }) : null}
            rating={sala?.rating ? { fim: sala.rating, cor: sala.minhaCor } : null}
            nivel={nivelNoFim}
            onNovoJogo={handleNovoJogo}
            onFechar={() => setResultadoOverlay(null)}
            onCompartilhar={() => setCompartilhando(true)}
          />
        )}

        {compartilhando && fimParaCompartilhar && tela === 'jogo' && (
          <CompartilharPartida
            t={t}
            fim={fimParaCompartilhar}
            gerar={(tipo) => acoesRef.current?.fotoDoFim(tipo, fimParaCompartilhar, textosDaFoto(fimParaCompartilhar)) ?? Promise.resolve(null)}
            onFechar={() => setCompartilhando(false)}
          />
        )}

        {promocaoPendente && (
          <div
            role="dialog"
            aria-label={t('promocao.rotulo')}
            className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 backdrop-blur-sm rounded-xl p-4"
          >
            <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#e6c675]/45 bg-gradient-to-b from-[#2b1c10] via-[#1c120a] to-[#130b05] p-4 text-center text-[#f5e6c8] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
              <h3 className="mb-1 font-display text-base font-semibold text-[#e6c675]">{t('promocao.titulo')}</h3>
              <p className="mb-4 text-xs text-[#c9b48a]">{t('promocao.texto')}</p>
              <div className="grid grid-cols-4 gap-2">
                {PECAS_PROMOCAO.map(({ peca, nome, branca, preta }, i) => (
                  <button
                    key={peca}
                    type="button"
                    autoFocus={i === 0}
                    onClick={() => resolverPromocaoRef.current?.(peca)}
                    className="flex flex-col items-center gap-1 rounded-xl border border-[#c9a24a]/30 bg-[#24170d]/70 py-3 transition hover:border-[#e6c675] hover:bg-[#3a2614] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675]"
                  >
                    <span aria-hidden className="text-3xl leading-none text-[#f7e7b8] drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]">
                      {promocaoPendente === 'w' ? branca : preta}
                    </span>
                    <span className="text-xs font-medium">{t(nome)}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => resolverPromocaoRef.current?.(null)}
                className="mt-4 text-xs text-[#c9b48a] underline hover:text-[#f5e6c8]"
              >
                {t('promocao.voltar')}
              </button>
            </div>
          </div>
        )}

        {habilidadesNaEscolha && (
          <div role="dialog" aria-label={t('habilidade.escolher')} className="absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-black/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-xl bg-[#1c120a] p-4 text-center text-[#f5e6c8] shadow-xl ring-1 ring-[#c9a24a]/60" data-escolha-de-habilidade>
              <h3 className="mb-1 font-display text-base font-semibold">{t('habilidade.escolher')}</h3>
              <p className="mb-4 text-xs text-[#c9b48a]">{t('habilidade.escolherTexto')}</p>
              <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(habilidadesNaEscolha.opcoes.length, 3)}, minmax(0, 1fr))` }}>
                {habilidadesNaEscolha.opcoes.map((id, i) => {
                  const golpe = ehGolpeDaCaptura(id)
                  const marcada = id === habilidadesNaEscolha.marcada
                  return (
                    <button
                      key={id}
                      type="button"
                      autoFocus={marcada}
                      onClick={() => resolverHabilidadeRef.current?.(id)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 transition hover:bg-[#3a2614] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675] ${marcada ? 'border-[#e6c675] bg-[#3a2614]' : 'border-[#c9a24a]/60'}`}
                      data-escolher-habilidade={id}
                      data-marcada={marcada || undefined}
                    >
                      <SimboloDoGolpe id={id} escolha={habilidadesNaEscolha} />
                      <span className="text-xs font-semibold">{t(golpe ? `golpe.${id}` : textoDoNome(id))}</span>
                      <span className="text-[0.6rem] text-[#c9b48a]">
                        {golpe ? t(`golpe.${id}Dica`) : t('habilidade.bloco', { n: i + 1 })}
                      </span>
                    </button>
                  )
                })}
              </div>
              <button type="button" onClick={() => resolverHabilidadeRef.current?.(null)} className="mt-4 text-xs text-[#c9b48a] underline hover:text-[#f5e6c8]">
                {t('promocao.voltar')}
              </button>
            </div>
          </div>
        )}

        {escolhendoCor && (
          <EscolhaDoNovoJogo
            t={t}
            config={config}
            mudarConfig={mudarConfig}
            adversario={sala ? (adversarioDaSala ?? '') : null}
            revancheFalhou={revancheFalhou}
            emPartida={tela === 'jogo'}
            onlineLiberado={modoAvancado()}
            meuNivel={nivelContraAMaquina}
            logado={!!sessao}
            onIniciar={(cor) => handleEscolherCor(cor)}
            onAbrirSala={(codigo) => {
              // a busca online achou alguém: a partida nova não é a do Perfil
              setVoltarAoPerfil(false)
              setEscolhendoCor(false)
              abrirSala(codigo)
            }}
            onVoltar={() => setEscolhendoCor(false)}
          />
        )}
      </div>

    </div>
  )
}

/** O nome de quem joga, no alto da partida, com a cor dele ao lado e o título escolhido embaixo. */
function PlacaDoJogador({
  nome,
  cor,
  suaVez,
  titulo,
  rating,
  t,
}: {
  nome: string
  cor: 'w' | 'b'
  /** A placa acende (a borda e o brilho dourados) na vez de quem joga. */
  suaVez: boolean
  titulo: string | null
  rating: string | null
  t: (chave: ChaveTexto) => string
}) {
  return (
    <div
      className={`pointer-events-none flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-1 leading-tight text-[#f5e6c8] transition-shadow ${VIDRO_FUNDO} ${suaVez ? 'border-[#f0d58a] shadow-[0_0_16px_rgba(230,198,117,0.5)]' : `border-[#c9a24a]/45 ${SOMBRA}`}`}
      data-placa-do-jogador
      data-sua-vez={suaVez || undefined}
    >
      <span
        aria-hidden
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-base leading-none ${cor === 'w' ? 'border-[#9c9384] bg-[#f7f1e4] text-[#3a2a1a]' : 'border-[#b8975a] bg-[#0d0b09] text-[#e6c675]'}`}
      >
        ♟
      </span>
      <span className="min-w-0">
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className="truncate text-sm font-semibold text-[#f5e6c8]">{nome}</span>
          {/* na ranqueada, o rating (com o "?" enquanto é provisório) */}
          {rating && (
            <span className="shrink-0 font-mono text-[0.7rem] font-bold text-[#e6c675]" title={t('rating.titulo')} data-meu-rating-na-partida={rating}>
              {rating}
            </span>
          )}
        </span>
      {titulo && (
        <span className="block truncate font-display text-[0.65rem] font-bold tracking-[0.25em] text-[#e6c675]" data-titulo-na-partida={titulo}>
          {t(`titulo.${titulo}` as ChaveTexto)}
        </span>
      )}
      </span>
    </div>
  )
}
