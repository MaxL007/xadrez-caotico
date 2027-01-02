import type { PartidaParaAssistir } from '../dados/replay'
import { useEffect, useId, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { leveAutomaticamente, marcarPainelAberto, MODOS_DOS_SIMBOLOS, modoDosSimbolos, NIVEIS, PADROES_DO_NIVEL, type ConfigXadrez, type ModoDosSimbolos, type Nivel, type QualidadeXadrez } from '../jogo/configXadrez'
import { IDIOMAS, type ChaveTexto, type Idioma, type Traduzir } from '../textos/idiomas'
import { useResumoDaNuvem } from '../dados/db'
import { sessaoAtual, useAmigos, useSessao } from '../dados/servidor'
import { importarPartidas, type PartidaXadrez } from '../dados/xadrezRepo'
import { useFecharComEsc } from '../app/teclaEsc'
import { PainelAmigos } from './PainelAmigos'
import { PainelConta } from './PainelConta'
import { PainelPerfil } from './PainelPerfil'
import { PainelPersonalizacao } from './PainelPersonalizacao'
import { nomeDaConquista, PainelConquistas } from './PainelConquistas'
import { Avatar, Oticoin } from './ElementosDoJogador'
import { useMeuTitulo } from '../conta/titulos'
import { aceitarOsTermosNovos, useTermosPendentes } from '../conta/termos'
import { useMinhaAparencia } from '../conta/minhaAparencia'
import { RECOMPENSAS_POR_HORA, verificarConquistas, type Conquista, type SituacaoDasConquistas } from '../conta/conquistas'
import { carregarPersonalizacao, type Peca } from '../conta/personalizacao'
import { PainelLoja } from './PainelLoja'
import type { AbaDosDocumentos } from '../textos/documentos'
import { PainelDocumentos } from './PainelDocumentos'
import { marcarPasseioVisto, PasseioInicial, passeioJaVisto, passeioNaAutomacao } from './PasseioInicial'
import { BONUS_DO_TUTORIAL, receberBonusDasAulas } from '../conta/tutorial'
import { instalarAplicativo, useAplicativo } from '../app/aplicativo'
import { ABRIR_AMIGOS, avisosJaPerguntados, avisosSuportados, desligarAvisos, lembretesLigados, ligarAvisos, manterAvisos, marcarAvisosPerguntados, mudarLembretes, situacaoDosAvisos, testarAviso, type SituacaoDosAvisos } from '../app/notificacoes'
import { aceitesAvisados, dispensarAvisoDoConvite, guardarAceitesAvisados, guardarPedidosAvisados, marcaDoAceite, pedidosAvisados, useConviteDeAmizade } from '../conta/conviteDeAmizade'
import type { VitrineDaPeca } from '../tabuleiro/pecas/equipamentos'
import type * as THREE from 'three'

// -----------------------------------------------------------------------
// Tela inicial do jogo: fica por cima do próprio tabuleiro 3D, que a câmera
// rodeia devagar (brancas de um lado, pretas do outro). Em cima, o cartão de
// quem joga; embaixo, o botão grande de jogar e a barra de atalhos (pedido do
// usuário, 5/12). As cores são fixas, de madeira e ouro: o fundo é sempre o
// tabuleiro, então não muda com o tema claro/escuro do site.
// -----------------------------------------------------------------------

const botaoJogar =
  'flex min-w-[13rem] flex-col items-center rounded-2xl border-2 border-[#f3d98b] bg-gradient-to-b from-[#ecd08a] to-[#b8892f] px-8 py-2.5 font-display text-[#1c120a] shadow-[0_6px_24px_rgba(0,0,0,0.6)] transition hover:from-[#f5dc9c] hover:to-[#c99a3c] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#f5e6c8]/70 [@media(max-height:520px)]:min-w-[11rem] [@media(max-height:520px)]:py-1.5'
const botaoSecundario =
  'rounded-xl border border-[#c9a24a]/70 bg-[#1c120a]/85 px-5 py-1.5 font-display text-sm font-semibold text-[#f5e6c8] shadow-lg transition hover:border-[#e6c675] hover:bg-[#3a2614] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675]'
const avisoFlutuante = 'flex items-center gap-2 rounded-xl border border-[#e6c675] bg-[#1c120a]/95 text-sm font-semibold text-[#f5e6c8] shadow-xl'
const painelMenu =
  'w-full max-w-md max-h-full overflow-y-auto rounded-2xl border border-[#c9a24a]/60 bg-[#1c120a]/95 p-4 text-[#f5e6c8] sm:p-5 shadow-2xl max-sm:fixed max-sm:inset-2 max-sm:z-20 max-sm:max-h-none max-sm:w-auto max-sm:max-w-none max-sm:bg-[#1c120a]'

/**
 * Uma linha das Configurações: o título (e a dica) e o controle. O controle fica do lado enquanto o título tem ao menos
 * 10rem; na tela estreita, desce pra baixo dele, à direita (antes o controle não encolhia e o título, espremido, quebrava
 * palavra por palavra: pedido do usuário, 2/1/2027). `embaixo`: o controle vai sempre embaixo (as opções compridas).
 */
function Linha({ titulo, dica, embaixo, children }: { titulo: string; dica?: string; embaixo?: boolean; children: ReactNode }) {
  return (
    <div className={`${embaixo ? 'block' : 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2'} border-t border-[#c9a24a]/20 py-2.5`}>
      <div className={embaixo ? '' : 'min-w-[10rem] flex-1'}>
        <p className="break-words text-sm font-medium">{titulo}</p>
        {dica && <p className="break-words text-xs text-[#c9b48a]">{dica}</p>}
      </div>
      <div className={embaixo ? 'mt-2' : 'ml-auto max-w-full'}>{children}</div>
    </div>
  )
}

/** Um grupo das Configurações: o nome e as linhas num cartão (a primeira sem o fio de cima). */
function SecaoDasConfiguracoes({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="pt-4 first:pt-0" data-secao-config>
      <h4 className="pb-1.5 pl-1 text-xs font-semibold text-[#e6c675]">{titulo}</h4>
      <div className="rounded-xl border border-[#c9a24a]/25 bg-[#2a1c10]/50 px-3 [&>*:first-child]:border-t-0">{children}</div>
    </section>
  )
}

function Alternador({ rotulo, ligado, onMudar }: { rotulo: string; ligado: boolean; onMudar: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      onClick={() => onMudar(!ligado)}
      className={`relative h-6 w-11 rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675] ${ligado ? 'bg-[#c9a24a]' : 'bg-[#5a4630]'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#fff8e8] shadow transition-all ${ligado ? 'left-[1.375rem]' : 'left-0.5'}`} />
    </button>
  )
}

function Opcoes<T extends string>({
  rotulo,
  valor,
  opcoes,
  noInicio,
  onMudar,
}: {
  rotulo: string
  /** Alinhadas à esquerda (embaixo do título), não à direita. */
  noInicio?: boolean
  /** Null: nenhuma marcada (o nível de quem jogava antes da pergunta existir). */
  valor: T | null
  opcoes: { id: T; nome: string }[]
  onMudar: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className={`flex flex-wrap ${noInicio ? 'justify-start' : 'justify-end'} gap-1`}>
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={valor === o.id}
          onClick={() => onMudar(o.id)}
          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675] ${
            valor === o.id ? 'border-[#e6c675] bg-[#c9a24a] text-[#1c120a]' : 'border-[#c9a24a]/40 text-[#f5e6c8] hover:bg-[#3a2614]'
          }`}
        >
          {o.nome}
        </button>
      ))}
    </div>
  )
}

function Volume({ rotulo, valor, minimo = 0, desligado, onMudar }: { rotulo: string; valor: number; minimo?: number; desligado: boolean; onMudar: (v: number) => void }) {
  return (
    <input
      type="range"
      aria-label={rotulo}
      aria-valuetext={`${Math.round(valor * 100)}%`}
      min={minimo}
      max={1}
      step={0.05}
      value={valor}
      disabled={desligado}
      onChange={(e) => onMudar(Number(e.target.value))}
      className="w-32 accent-[#c9a24a] disabled:opacity-40"
    />
  )
}

/** Só aparece abrindo o jogo com ?importar=1: serve pra trazer partidas de um arquivo uma única vez. */
function ImportarPartidas({ t, onImportou }: { t: Traduzir; onImportou: () => void }) {
  const sessao = useSessao()
  const { pendentes } = useResumoDaNuvem()
  const entrada = useRef<HTMLInputElement>(null)
  const [aviso, setAviso] = useState('')

  async function aoEscolher(e: ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0]
    if (!arquivo || !sessao) return
    try {
      setAviso(t('importar.ok', { n: await importarPartidas(await arquivo.text(), sessao.usuario.nome) }))
      onImportou()
    } catch {
      setAviso(t('importar.erro'))
    }
  }

  return (
    <Linha titulo={t('importar.titulo')} dica={aviso || (pendentes > 0 ? t('conta.nuvemPendentes', { n: pendentes }) : t('importar.dica'))}>
      <input ref={entrada} type="file" accept=".json,application/json" className="text-xs" disabled={!sessao} onChange={aoEscolher} aria-label={t('importar.titulo')} />
    </Linha>
  )
}

const botaoPequeno = 'rounded-lg border border-[#c9a24a]/50 px-3 py-1 text-xs font-semibold hover:bg-[#3a2614]'

/** Os avisos com o jogo fechado (a vez numa partida online, convites, o fim da partida, o lembrete pra jogar): ligar pede a
 * permissão do aparelho e precisa da conta. Só aparece onde o navegador sabe mostrá-los (o site publicado, com service
 * worker). Ligados, aparecem embaixo o lembrete pra jogar (dá pra desligar só ele) e o aviso de teste. */
function AvisosComOJogoFechado({ t, idioma }: { t: Traduzir; idioma: Idioma }) {
  const sessao = useSessao()
  const [situacao, setSituacao] = useState<SituacaoDosAvisos | null>(null)
  const [mudando, setMudando] = useState(false)
  const [lembretes, setLembretes] = useState(lembretesLigados)
  const [teste, setTeste] = useState<'mandando' | 'enviado' | 'falhou' | null>(null)
  useEffect(() => {
    let vivo = true
    void situacaoDosAvisos().then((s) => vivo && setSituacao(s))
    return () => {
      vivo = false
    }
  }, [sessao?.usuario.id])
  if (!avisosSuportados() || !situacao || situacao === 'sem-suporte') return null
  const dica = !sessao ? t('config.avisosSemConta') : situacao === 'bloqueados' ? t('config.avisosBloqueados') : t('config.avisosDica')
  const ligados = situacao === 'ligados' && !!sessao
  return (
    <>
      <Linha titulo={t('config.avisos')} dica={dica}>
        <Alternador
          rotulo={t('config.avisos')}
          ligado={situacao === 'ligados'}
          onMudar={(ligar) => {
            if (mudando || !sessao || situacao === 'bloqueados') return
            marcarAvisosPerguntados(sessao.usuario.id)
            setMudando(true)
            setTeste(null)
            void (ligar ? ligarAvisos(idioma) : desligarAvisos())
              .then(setSituacao)
              .catch(() => situacaoDosAvisos().then(setSituacao))
              .finally(() => setMudando(false))
          }}
        />
      </Linha>
      {ligados && (
        <div className="mb-1 ml-1 border-l-2 border-[#c9a24a]/40 pl-3" data-avisos-ligados>
          <Linha titulo={t('config.lembretes')} dica={t('config.lembretesDica')}>
            <Alternador
              rotulo={t('config.lembretes')}
              ligado={lembretes}
              onMudar={(ligar) => {
                if (mudando) return
                setMudando(true)
                setLembretes(ligar)
                void mudarLembretes(ligar, idioma)
                  .then(setLembretes)
                  .finally(() => setMudando(false))
              }}
            />
          </Linha>
          <Linha
            titulo={t('config.testarAvisoTitulo')}
            dica={teste === 'enviado' ? t('config.testeEnviado') : teste === 'falhou' ? t('config.testeFalhou') : t('config.testarAvisoDica')}
          >
            <button
              type="button"
              className={`${botaoPequeno} disabled:opacity-60`}
              disabled={teste === 'mandando'}
              data-testar-aviso={teste ?? ''}
              onClick={() => {
                setTeste('mandando')
                void testarAviso().then((ok) => setTeste(ok ? 'enviado' : 'falhou'))
              }}
            >
              {t('config.testarAviso')}
            </button>
          </Linha>
        </div>
      )}
    </>
  )
}

/** O sino dourado da pergunta dos avisos, balançando uma vez ao aparecer (parado com "Menos movimento"). */
function SinoDosAvisos() {
  return (
    <span className="sino-dos-avisos flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e6c675]/70 bg-[#3a2614] text-[#e6c675]" aria-hidden>
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
        <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
      </svg>
    </span>
  )
}

/** Como o aviso chega: um aviso de mentira, no feitio do Android (o retrato da peça, o título, o texto e o botão). */
function PreviaDoAviso({ t }: { t: Traduzir }) {
  const base = import.meta.env.BASE_URL
  return (
    <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#c9a24a]/35 bg-[#2a1b0e] p-2.5 shadow-inner" aria-hidden data-previa-do-aviso>
      <img src={`${base}icones/insignia-96.png`} alt="" className="mt-0.5 h-4 w-4 opacity-80" />
      <div className="min-w-0 flex-1">
        <p className="text-[0.65rem] text-[#c9b48a]">{t('avisos.exemploDe')}</p>
        <p className="text-sm font-semibold leading-tight">{t('avisos.exemploTitulo')}</p>
        <p className="text-xs text-[#e8d7b4]">{t('avisos.exemploTexto')}</p>
        <span className="mt-1.5 inline-block rounded-md border border-[#c9a24a]/50 px-2 py-0.5 text-[0.65rem] font-semibold text-[#e6c675]">{t('avisos.exemploBotao')}</span>
      </div>
      <img src={`${base}avatares/cavalo-brancas.webp`} alt="" className="h-11 w-11 shrink-0 rounded-lg border border-[#c9a24a]/30 object-cover" />
    </div>
  )
}

/** Uma linha do que chega, com o ícone em dourado. */
function ItemDosAvisos({ icone, children }: { icone: 'peca' | 'amigos' | 'relogio'; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#c9a24a]/15 text-[#e6c675]" aria-hidden>
        {icone === 'peca' ? (
          <span className="text-[0.8rem] leading-none">♞</span>
        ) : (
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            {icone === 'amigos' ? (
              <>
                <circle cx="9" cy="8" r="3.2" />
                <path d="M3 19a6 6 0 0 1 12 0" />
                <circle cx="17" cy="9" r="2.5" />
                <path d="M16 14.2A5 5 0 0 1 21 19" />
              </>
            ) : (
              <>
                <circle cx="12" cy="12" r="8" />
                <path d="M12 7.5V12l3 2" />
              </>
            )}
          </svg>
        )}
      </span>
      <span>{children}</span>
    </li>
  )
}

/**
 * A pergunta dos avisos, logo depois de entrar na conta (pedido do usuário, 27/11): uma vez só por conta neste aparelho,
 * e só onde o aparelho sabe mostrar os avisos e eles ainda estão desligados. Ativar pede a permissão do aparelho (no
 * toque, como o navegador exige); depois, só nas Configurações.
 */
function PerguntaDosAvisos({ t, idioma }: { t: Traduzir; idioma: Idioma }) {
  const sessao = useSessao()
  const usuario = sessao?.usuario.id
  const [perguntar, setPerguntar] = useState(false)
  const [ativando, setAtivando] = useState(false)
  useEffect(() => {
    setPerguntar(false)
    // os testes automáticos não veem a pergunta (cobriria os botões), como o passeio
    if (!usuario || !avisosSuportados() || avisosJaPerguntados(usuario) || navigator.webdriver) return
    let vivo = true
    void situacaoDosAvisos().then((s) => {
      if (!vivo) return
      // já ligados ou bloqueados no aparelho: não há o que perguntar
      if (s === 'desligados') setPerguntar(true)
      else marcarAvisosPerguntados(usuario)
    })
    return () => {
      vivo = false
    }
  }, [usuario])
  if (!perguntar || !usuario) return null
  const responder = (ativar: boolean) => {
    marcarAvisosPerguntados(usuario)
    if (!ativar) {
      setPerguntar(false)
      return
    }
    setAtivando(true)
    void ligarAvisos(idioma)
      .catch(() => undefined)
      .finally(() => setPerguntar(false))
  }
  return (
    <div role="dialog" aria-label={t('avisos.pergunta')} className="absolute left-1/2 top-[5.5rem] z-20 w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 rounded-xl border border-[#c9a24a]/60 bg-[#1c120a]/95 p-4 text-[#f5e6c8] shadow-xl" data-pergunta-avisos>
      <p className="flex items-center gap-2 font-display text-base font-semibold">
        <SinoDosAvisos />
        {t('avisos.pergunta')}
      </p>
      <PreviaDoAviso t={t} />
      <ul className="mt-3 space-y-1.5 text-xs text-[#e8d7b4]">
        <ItemDosAvisos icone="peca">{t('avisos.itemPartidas')}</ItemDosAvisos>
        <ItemDosAvisos icone="amigos">{t('avisos.itemAmigos')}</ItemDosAvisos>
        <ItemDosAvisos icone="relogio">{t('avisos.itemLembrete')}</ItemDosAvisos>
      </ul>
      <p className="mt-2.5 text-[0.7rem] text-[#c9b48a]/80">{t('avisos.depois')}</p>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className={botaoPequeno} disabled={ativando} onClick={() => responder(false)}>
          {t('avisos.agoraNao')}
        </button>
        <button type="button" disabled={ativando} onClick={() => responder(true)} className="rounded-lg border border-[#e6c675] bg-[#c9a24a] px-3 py-1 text-xs font-semibold text-[#1c120a] hover:bg-[#e6c675] disabled:opacity-60">
          {t('avisos.ativar')}
        </button>
      </div>
    </div>
  )
}

/** Os testes automáticos não veem a pergunta do nível (o navegador deles avisa que é automático), a não ser que peçam. */
const perguntaNaAutomacao = () => !navigator.webdriver || !!(window as unknown as { __comPerguntaDoNivel?: boolean }).__comPerguntaDoNivel

/** A pergunta da primeira vez (pedido do usuário, 9/12): quanto a pessoa sabe de xadrez. Vem antes do passeio. */
function PerguntaDoNivel({ t, onEscolher }: { t: Traduzir; onEscolher: (nivel: Nivel) => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(10,6,3,0.72)] p-4" role="dialog" aria-modal="true" aria-labelledby="pergunta-do-nivel" data-pergunta-do-nivel>
      <div className="w-full max-w-sm rounded-2xl border border-[#e6c675] bg-[#1c120a] p-5 text-[#f5e6c8] shadow-2xl">
        <h3 id="pergunta-do-nivel" className="font-display text-lg font-semibold text-[#e6c675]">
          {t('nivel.titulo')}
        </h3>
        <p className="mt-1 text-sm text-[#c9b48a]">{t('nivel.texto')}</p>
        <div className="mt-4 flex flex-col gap-2">
          {NIVEIS.map((nivel, i) => (
            <button
              key={nivel}
              type="button"
              autoFocus={i === 0}
              onClick={() => onEscolher(nivel)}
              className="rounded-xl border border-[#c9a24a]/60 px-4 py-2.5 text-left transition hover:border-[#e6c675] hover:bg-[#3a2614] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675]"
              data-escolher-nivel={nivel}
            >
              <span className="block font-display text-base font-semibold">{t(`nivel.${nivel}`)}</span>
              <span className="block text-xs text-[#c9b48a]">{t(`nivel.${nivel}Dica`)}</span>
              {nivel === 'iniciante' && (
                <span className="mt-1 flex items-center gap-1 text-xs font-semibold text-[#e6c675]">
                  <Oticoin tamanho={14} />
                  {t('nivel.bonus', { n: BONUS_DO_TUTORIAL })}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function Configuracoes({
  t,
  config,
  onConfig,
  onImportou,
  onPrivacidade,
  onPasseio,
  onAulas,
  onConta,
}: {
  t: Traduzir
  config: ConfigXadrez
  onConfig: (m: Partial<ConfigXadrez>) => void
  onImportou: () => void
  onPrivacidade: (aba: AbaDosDocumentos) => void
  onPasseio: () => void
  onAulas: () => void
  /** A conta: entrar, ou sair, trocar a senha e excluir (antes era o botão do nome, no canto da tela inicial). */
  onConta: () => void
}) {
  const sessao = useSessao()
  const qualidades: { id: QualidadeXadrez; nome: string }[] = [
    { id: 'baixa', nome: t('config.qualidadeBaixa') },
    { id: 'media', nome: t('config.qualidadeMedia') },
    { id: 'alta', nome: t('config.qualidadeAlta') },
  ]
  return (
    <>
      <SecaoDasConfiguracoes titulo={t('config.secao.conta')}>
        <Linha titulo={t('conta.titulo')} dica={sessao ? `${t('conta.logado')} ${sessao.usuario.nome}` : t('conta.convidado')}>
          <button type="button" className={botaoPequeno} onClick={onConta} data-abrir-conta>
            {t(sessao ? 'menu.gerenciar' : 'menu.entrar')}
          </button>
        </Linha>
        <AvisosComOJogoFechado t={t} idioma={config.idioma} />
      </SecaoDasConfiguracoes>
      <SecaoDasConfiguracoes titulo={t('config.secao.jogo')}>
        <Linha titulo={t('config.idioma')}>
          <Opcoes<Idioma> rotulo={t('config.idioma')} valor={config.idioma} opcoes={IDIOMAS} onMudar={(idioma) => onConfig({ idioma })} />
        </Linha>
        <Linha titulo={t('nivel.config')} dica={t('nivel.configDica')}>
          <Opcoes<Nivel>
            rotulo={t('nivel.config')}
            valor={config.nivel ?? null}
            opcoes={NIVEIS.map((id) => ({ id, nome: t(`nivel.${id}`) }))}
            onMudar={(nivel) => onConfig({ nivel, ...PADROES_DO_NIVEL[nivel] })}
          />
        </Linha>
        <Linha titulo={t('ajudas.titulo')} dica={t('ajudas.configDica')}>
          <Alternador rotulo={t('ajudas.titulo')} ligado={config.ajudas} onMudar={(ajudas) => onConfig({ ajudas })} />
        </Linha>
        <Linha titulo={t('simbolos.titulo')} dica={t('simbolos.dica')} embaixo>
          <Opcoes<ModoDosSimbolos>
            rotulo={t('simbolos.titulo')}
            valor={modoDosSimbolos(config)}
            opcoes={MODOS_DOS_SIMBOLOS.map((id) => ({ id, nome: t(`simbolos.${id}`) }))}
            noInicio
            onMudar={(simbolos) => onConfig({ simbolos })}
          />
        </Linha>
        <Linha titulo={t('config.escolherGolpe')} dica={t('config.escolherGolpeDica')}>
          <Alternador rotulo={t('config.escolherGolpe')} ligado={config.escolherGolpe} onMudar={(escolherGolpe) => onConfig({ escolherGolpe })} />
        </Linha>
        <Linha titulo={t('config.registro')} dica={t('config.registroDica')}>
          <Alternador rotulo={t('config.registro')} ligado={config.registro} onMudar={(registro) => onConfig({ registro })} />
        </Linha>
      </SecaoDasConfiguracoes>
      <SecaoDasConfiguracoes titulo={t('config.secao.som')}>
        <Linha titulo={t('config.som')}>
          <Alternador rotulo={t('config.som')} ligado={config.som} onMudar={(som) => onConfig({ som })} />
        </Linha>
        <Linha titulo={t('config.volume')}>
          <Volume rotulo={t('config.volume')} valor={config.volume} minimo={0.05} desligado={!config.som} onMudar={(volume) => onConfig({ volume })} />
        </Linha>
        {/* cada categoria por cima do volume geral; no zero, aquela categoria fica muda */}
        <div data-volumes className="space-y-1.5 border-t border-[#c9a24a]/20 py-2.5 pl-3">
          {(
            [
              ['volumeEfeitos', 'config.volumeEfeitos'],
              ['volumePassos', 'config.volumePassos'],
              ['volumeAmbiente', 'config.volumeAmbiente'],
            ] as const
          ).map(([campo, chave]) => (
            <div key={campo} className="flex items-center justify-between gap-4">
              <p className="text-xs text-[#e9d7b0]">{t(chave)}</p>
              <Volume
                rotulo={t(chave)}
                valor={config[campo]}
                desligado={!config.som || (campo === 'volumeAmbiente' && !config.ambiente)}
                onMudar={(v) => onConfig({ [campo]: v } as Partial<ConfigXadrez>)}
              />
            </div>
          ))}
        </div>
        <Linha titulo={t('config.ambiente')}>
          <Alternador rotulo={t('config.ambiente')} ligado={config.ambiente} onMudar={(ambiente) => onConfig({ ambiente })} />
        </Linha>
        <Linha titulo={t('config.toque')} dica={t('config.toqueDica')}>
          <Alternador rotulo={t('config.toque')} ligado={config.toque} onMudar={(toque) => onConfig({ toque })} />
        </Linha>
      </SecaoDasConfiguracoes>
      <SecaoDasConfiguracoes titulo={t('config.secao.tela')}>
        <Linha titulo={t('config.qualidade')} dica={!config.qualidadeEscolhida && leveAutomaticamente() ? t('config.qualidadeAutomatica') : t(`config.qualidadeDica.${config.qualidade}`)}>
          <Opcoes rotulo={t('config.qualidade')} valor={config.qualidade} opcoes={qualidades} onMudar={(qualidade) => onConfig({ qualidade })} />
        </Linha>
        <Linha titulo={t('config.tela')} dica={t('config.telaDica')}>
          <Opcoes
            rotulo={t('config.tela')}
            valor={config.telaMovel ? 'movel' : 'fixa'}
            opcoes={[
              { id: 'fixa', nome: t('config.telaEstatica') },
              { id: 'movel', nome: t('config.telaMovel') },
            ]}
            onMudar={(v) => onConfig({ telaMovel: v === 'movel' })}
          />
        </Linha>
        <Linha titulo={t('config.menosMovimento')} dica={t('config.menosMovimentoDica')}>
          <Alternador rotulo={t('config.menosMovimento')} ligado={config.menosMovimento} onMudar={(menosMovimento) => onConfig({ menosMovimento })} />
        </Linha>
      </SecaoDasConfiguracoes>
      <SecaoDasConfiguracoes titulo={t('config.secao.ajuda')}>
        <Linha titulo={t('passeio.rever')}>
          <button type="button" className={botaoPequeno} onClick={onPasseio} data-rever-passeio>
            {t('passeio.ver')}
          </button>
        </Linha>
        <Linha titulo={t('aulas.rever')}>
          <button type="button" className={botaoPequeno} onClick={onAulas} data-rever-aulas>
            {t('aulas.ver')}
          </button>
        </Linha>
        <Linha titulo={t('privacidade.titulo')}>
          <div className="flex flex-wrap justify-end gap-1.5">
            <button type="button" className={botaoPequeno} onClick={() => onPrivacidade('termos')} data-abrir-termos>
              {t('privacidade.termos')}
            </button>
            <button type="button" className={botaoPequeno} onClick={() => onPrivacidade('privacidade')} data-abrir-privacidade>
              {t('privacidade.privacidade')}
            </button>
          </div>
        </Linha>
        <Linha titulo={t('privacidade.creditos')}>
          <button type="button" className={botaoPequeno} onClick={() => onPrivacidade('creditos')} data-abrir-creditos>
            {t('privacidade.ver')}
          </button>
        </Linha>
      </SecaoDasConfiguracoes>
      {new URLSearchParams(location.search).has('importar') && <ImportarPartidas t={t} onImportou={onImportou} />}
    </>
  )
}

type Painel = 'inicio' | 'loja' | 'personalizacao' | 'conta' | 'amigos' | 'perfil' | 'privacidade' | 'conquistas' | 'configuracoes' | 'partidas'

const TITULOS: Record<Exclude<Painel, 'inicio'>, ChaveTexto> = {
  loja: 'menu.loja',
  personalizacao: 'menu.personalizacao',
  conta: 'conta.titulo',
  amigos: 'menu.amigos',
  perfil: 'menu.perfil',
  privacidade: 'privacidade.titulo',
  conquistas: 'menu.conquistas',
  configuracoes: 'menu.configuracoes',
  partidas: 'menu.partidasEmAndamento',
}

/** O lance em que a partida está: o da posição guardada, ou contado no PGN nas partidas de antes dela. */
function lanceDaPartida(partida: PartidaXadrez): number {
  const daPosicao = Number(partida.fen?.split(' ')[5])
  if (Number.isInteger(daPosicao) && daPosicao > 0) return daPosicao
  const meiosLances = partida.pgn
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .split(/\s+/)
    .filter((parte) => parte && !/^\d+\.+$/.test(parte) && !['1-0', '0-1', '1/2-1/2', '*'].includes(parte)).length
  return Math.floor(meiosLances / 2) + 1
}

/** Há quanto tempo a partida foi jogada pela última vez ("há 3 horas"), no idioma do jogo. */
function haQuanto(idioma: Idioma, quando: number): string {
  const formato = new Intl.RelativeTimeFormat(idioma, { numeric: 'auto' })
  const minutos = Math.round((quando - Date.now()) / 60000)
  if (Math.abs(minutos) < 60) return formato.format(minutos, 'minute')
  const horas = Math.round(minutos / 60)
  if (Math.abs(horas) < 24) return formato.format(horas, 'hour')
  const dias = Math.round(horas / 24)
  if (Math.abs(dias) < 30) return formato.format(dias, 'day')
  return new Date(quando).toLocaleDateString(idioma)
}

/** A escolha da partida pra retomar (pedido do usuário, 2/1/2027: com mais de um jogo começado, qual continuar). Cada
 * linha: a cor de quem joga, o lance, a máquina (ou o ritmo) e quando foi jogada; a mais recente em cima. */
function EscolhaDaPartida({ t, idioma, partidas, onContinuar }: { t: Traduzir; idioma: Idioma; partidas: PartidaXadrez[]; onContinuar: (partida: PartidaXadrez) => void }) {
  return (
    <ul className="space-y-2" data-partidas-em-andamento>
      {partidas.map((partida) => (
        <li key={partida.id}>
          <button
            type="button"
            onClick={() => onContinuar(partida)}
            className="flex w-full items-center gap-3 rounded-xl border border-[#c9a24a]/40 bg-[#2a1c10] p-3 text-left transition hover:border-[#e6c675]"
            data-partida-em-andamento={partida.id}
          >
            <span
              aria-hidden
              className={`h-7 w-7 shrink-0 rounded-full border-2 border-[#c9a24a] ${partida.corJogador === 'w' ? 'bg-[#f5e6c8]' : 'bg-[#1c120a]'}`}
            />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-semibold">{resumoDaPartida(t, partida)}</span>
              <span className="block break-words text-xs text-[#c9b48a]">
                {t(partida.corJogador === 'w' ? 'menu.voceDeBrancas' : 'menu.voceDePretas')} · {haQuanto(idioma, partida.atualizadaEm)}
              </span>
            </span>
            <span className="shrink-0 text-xs font-semibold text-[#e6c675]">{t('menu.continuarCurto')} ▸</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Embaixo do "Continuar": em que lance a partida está, e contra que máquina (ou em que ritmo, na blitz). */
const resumoDaPartida = (t: Traduzir, partida: PartidaXadrez) =>
  `${t('menu.lance', { n: lanceDaPartida(partida) })} · ${partida.relogio ? t('blitz.titulo', { ritmo: partida.relogio.ritmo }) : t(`dificuldade.${partida.dificuldade ?? 'dificil'}` as ChaveTexto)}`

type Atalho = 'amigos' | 'loja' | 'personalizacao' | 'conquistas' | 'configuracoes'

/** Os ícones da barra de atalhos, no traço dourado do menu. */
const ICONES: Record<Atalho, ReactNode> = {
  amigos: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19.5c0-3.4 2.7-5.8 6-5.8s6 2.4 6 5.8" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M15.8 13.9a5 5 0 0 1 1.2-.1c2.6 0 4.5 2 4.5 4.7" />
    </>
  ),
  loja: (
    <>
      <path d="M5 8h14l-1.1 11.1a1.6 1.6 0 0 1-1.6 1.4H7.7a1.6 1.6 0 0 1-1.6-1.4Z" />
      <path d="M9 10.5V6.8a3 3 0 0 1 6 0v3.7" />
    </>
  ),
  // um peão, com o brilho de quem acabou de se vestir
  personalizacao: (
    <>
      <circle cx="11" cy="6.6" r="2.6" />
      <path d="M9.3 9.6 8 16h6l-1.3-6.4" />
      <path d="M6 20.5h10l-1-4.5H7Z" />
      <path d="M19 2.5v4M17 4.5h4" />
    </>
  ),
  conquistas: (
    <>
      <path d="M8 3.5h8v5.5a4 4 0 0 1-8 0Z" />
      <path d="M8 5.5H5a3.2 3.2 0 0 0 3.3 4.4M16 5.5h3a3.2 3.2 0 0 1-3.3 4.4" />
      <path d="M12 13v3.5M8.5 20.5h7M9.5 16.5h5v4h-5Z" />
    </>
  ),
  // uma engrenagem de 8 dentes
  configuracoes: (
    <>
      <path d="M11.1 2.4h1.8l1.2 2.6 1.3.6 2.7-1 1.3 1.3-1 2.7.6 1.3 2.6 1.2v1.8L19 14.1l-.6 1.3 1 2.7-1.3 1.3-2.7-1-1.3.6-1.2 2.6h-1.8L9.9 19l-1.3-.6-2.7 1-1.3-1.3 1-2.7-.6-1.3-2.6-1.2v-1.8L5 9.9l.6-1.3-1-2.7 1.3-1.3 2.7 1 1.3-.6Z" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
}

/** Um atalho da barra de baixo: o ícone com o nome embaixo. `selo` são as novidades (os pedidos e os convites de
 * partida) e `online` os amigos com o jogo aberto, só nos Amigos. */
function BotaoDaBarra({
  atalho,
  rotulo,
  descricao,
  onClick,
  passeio,
  selo = 0,
  online = 0,
}: {
  atalho: Atalho
  rotulo: string
  /** O nome inteiro, quando o botão mostra mais que o rótulo (os números dos Amigos). */
  descricao?: string
  onClick: () => void
  passeio?: string
  selo?: number
  online?: number
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={descricao}
      data-passeio={passeio}
      data-atalho={atalho}
      className="flex min-w-0 flex-auto flex-col items-center gap-0.5 rounded-xl px-1.5 pb-1 pt-1.5 text-[#f5e6c8] transition hover:bg-[#3a2614] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675]"
    >
      <span className="relative">
        <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6 text-[#e6c675]" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
          {ICONES[atalho]}
        </svg>
        {selo > 0 && (
          <span aria-hidden className="absolute -right-2.5 -top-1.5 min-w-[1.1rem] rounded-full bg-[#c9a24a] px-1 text-center text-[0.65rem] font-bold leading-[1.1rem] text-[#1c120a]" data-selo>
            {selo}
          </span>
        )}
        {online > 0 && (
          <span aria-hidden className="absolute -left-3.5 -top-1.5 flex items-center gap-0.5 rounded-full bg-[#143a1d] px-1 text-[0.6rem] font-bold leading-4 text-[#9af0ae]" data-online>
            <span className="h-1.5 w-1.5 rounded-full bg-[#4ade80]" />
            {online}
          </span>
        )}
      </span>
      <span className="whitespace-nowrap text-[0.68rem] font-semibold leading-tight">{rotulo}</span>
    </button>
  )
}

/** O cartão de quem joga, no alto da tela inicial: o avatar com a moldura, o nome, o título escolhido e o saldo. Tocar
 * abre o Perfil. Sem conta, é o Convidado. */
function CartaoDoJogador({ t, conquistas, onAbrir }: { t: Traduzir; conquistas: SituacaoDasConquistas | null; onAbrir: () => void }) {
  const sessao = useSessao()
  const aparencia = useMinhaAparencia()
  const titulo = useMeuTitulo()
  const idDoResumo = useId()
  return (
    <button
      type="button"
      onClick={onAbrir}
      aria-label={t('menu.perfil')}
      aria-describedby={idDoResumo}
      data-passeio="perfil"
      data-cartao-do-jogador
      className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-[#c9a24a]/60 bg-[#1c120a]/85 py-1.5 pl-1.5 pr-4 text-left text-[#f5e6c8] shadow-xl transition hover:border-[#e6c675] hover:bg-[#3a2614] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c675]"
    >
      {/* antes da primeira resposta do servidor, o avatar padrão */}
      <Avatar jogador={aparencia ?? { idJogador: '', avatar: null, moldura: null }} tamanho={46} />
      <span id={idDoResumo} className="flex min-w-0 flex-col">
        <span className="truncate font-display text-base font-semibold leading-tight">{sessao ? sessao.usuario.nome : t('conta.convidado')}</span>
        {sessao && titulo && <span className="truncate text-[0.68rem] font-semibold text-[#e6c675]" data-titulo-do-cartao>{t(`titulo.${titulo}` as ChaveTexto)}</span>}
        {conquistas?.oticoins != null ? (
          <span className="flex items-center gap-1 text-xs font-semibold" data-saldo-menu>
            <Oticoin tamanho={16} />
            {conquistas.oticoins}
            {conquistas.aReceber > 0 && (
              <span className="ml-1 truncate text-[0.65rem] font-medium text-[#c9b48a]" data-a-receber>
                {t('saldo.aReceber', { n: conquistas.aReceber })}
              </span>
            )}
          </span>
        ) : (
          !sessao && <span className="truncate text-[0.68rem] text-[#c9b48a]">{t('menu.entreParaGanhar')}</span>
        )}
      </span>
    </button>
  )
}

export function MenuXadrez({
  t,
  config,
  onConfig,
  partidasEmAndamento,
  partidasTerminadas,
  partidasContraMaquina,
  onContinuar,
  onNovoJogo,
  onAbrirSala,
  montarVitrine,
  montarExpositor,
  onImportou,
  escondido = false,
  onVerEmAcao,
  voltandoAoPerfil = false,
  onVerDoPerfil,
  onAbrirSalaDoPerfil,
  onAssistirDoPerfil,
  onAulas,
}: {
  t: Traduzir
  config: ConfigXadrez
  onConfig: (m: Partial<ConfigXadrez>) => void
  /** As partidas contra a máquina em andamento, a mais recente primeiro: o "Continuar" retoma a primeira, e com duas
   * ou mais aparece a escolha (pedido do usuário, 2/1/2027). */
  partidasEmAndamento: PartidaXadrez[]
  partidasTerminadas: PartidaXadrez[]
  /** Todas as partidas contra a máquina, também as em andamento: é delas que saem as conquistas. */
  partidasContraMaquina: PartidaXadrez[]
  onContinuar: (partida: PartidaXadrez) => void
  onNovoJogo: () => void
  onAbrirSala: (codigo: string) => void
  /** A peça vestida, sozinha, pra vitrine da Personalização. */
  montarVitrine: (tipo: string, escolhas: Record<string, string>, cor?: 'w' | 'b') => VitrineDaPeca | null
  /** O equipamento sozinho, pro expositor de cada quadrado da Personalização. */
  montarExpositor: (tipo: string, parte: string, opcao: string, cor?: 'w' | 'b') => THREE.Object3D | null
  onImportou: () => void
  /** A prévia da Loja está passando no tabuleiro: o menu some, sem perder onde estava (a Loja reabre no item). */
  escondido?: boolean
  /** "Ver em ação": a prévia do item da Loja no tabuleiro. */
  onVerEmAcao: (item: string) => void
  /** De volta de uma partida aberta pelo Perfil: o menu abre no Perfil, como estava. */
  voltandoAoPerfil?: boolean
  /** A partida aberta pelo Perfil: o botão de cima dela vira "Voltar", que volta pra cá. */
  onVerDoPerfil: (partida: PartidaXadrez) => void
  onAbrirSalaDoPerfil: (codigo: string) => void
  /** O Assistir do histórico do Perfil: o replay da partida no tabuleiro. */
  onAssistirDoPerfil: (partida: PartidaParaAssistir) => void
  /** As aulas no tabuleiro (a primeira, ou a escolhida). */
  onAulas: () => void
}) {
  const sessao = useSessao()
  const { amigos, atualizar: atualizarAmigos } = useAmigos()
  const novidades = (amigos?.convitesRecebidos.length ?? 0) + (amigos?.partidasRecebidas.length ?? 0)
  const amigosOnline = amigos?.amigos.filter((a) => a.online).length ?? 0
  const partidaEmAndamento = partidasEmAndamento[0] ?? null
  const temPartida = partidaEmAndamento !== null
  const idDoResumoDaPartida = useId()
  const [painel, setPainel] = useState<Painel>(voltandoAoPerfil ? 'perfil' : 'inicio')
  const aplicativo = useAplicativo()
  const podeInstalar = !aplicativo.instalado && (aplicativo.pedido !== null || aplicativo.noIphone)
  const [dicaDoIphone, setDicaDoIphone] = useState(false)
  const [conquistas, setConquistas] = useState<SituacaoDasConquistas | null>(null)
  const [conquistasNovas, setConquistasNovas] = useState<Conquista[]>([])
  // óticoins das vitórias contra a máquina que o servidor acabou de pagar, e as que chegaram sem vaga na hora
  const [premioDasVitorias, setPremioDasVitorias] = useState(0)
  const [vitoriasSemPremio, setVitoriasSemPremio] = useState(0)

  // ao abrir o menu, confere as conquistas e recebe as óticoins do que foi alcançado desde a última vez; e de novo quando
  // a internet volta e as partidas jogadas sem ela terminam de subir pra nuvem (pedido do usuário, 4/12)
  const nuvem = useResumoDaNuvem()
  const sincronizado = nuvem.estado === 'conectado' && nuvem.pendentes === 0
  useEffect(() => {
    let cancelado = false
    verificarConquistas(partidasContraMaquina)
      .then((situacao) => {
        // o aviso vale mesmo se a lista de partidas mudou no meio: a conquista já foi paga e não volta a aparecer
        if (situacao.premioDasVitorias > 0) setPremioDasVitorias(situacao.premioDasVitorias)
        if (situacao.vitoriasSemPremio > 0) setVitoriasSemPremio(situacao.vitoriasSemPremio)
        if (situacao.novas.length > 0) {
          setConquistasNovas(situacao.novas)
          // conquista nova pode liberar equipamento na Personalização
          void carregarPersonalizacao()
        }
        if (!cancelado) setConquistas(situacao)
      })
      .catch(() => {
        // sem conexão: confere na próxima vez
      })
    return () => {
      cancelado = true
    }
  }, [partidasContraMaquina, sessao?.token, sincronizado])

  useEffect(() => {
    if (conquistasNovas.length === 0) return
    const prazo = window.setTimeout(() => setConquistasNovas([]), 7000)
    return () => window.clearTimeout(prazo)
  }, [conquistasNovas])
  useEffect(() => {
    if (premioDasVitorias === 0) return
    const prazo = window.setTimeout(() => setPremioDasVitorias(0), 7000)
    return () => window.clearTimeout(prazo)
  }, [premioDasVitorias])
  useEffect(() => {
    if (vitoriasSemPremio === 0) return
    const prazo = window.setTimeout(() => setVitoriasSemPremio(0), 9000)
    return () => window.clearTimeout(prazo)
  }, [vitoriasSemPremio])
  // pedidos de amizade: a tela inicial avisa cada um uma vez; tocar abre a aba Amigos, onde se confirma ou recusa
  const [avisados, setAvisados] = useState<{ usuario: string; ids: string[] } | null>(null)
  const idsAvisados = sessao ? (avisados?.usuario === sessao.usuario.id ? avisados.ids : pedidosAvisados(sessao.usuario.id)) : []
  const pedidoNovo = sessao && amigos ? amigos.convitesRecebidos.find((j) => !idsAvisados.includes(j.idJogador)) : undefined
  function marcarAvisados(ids: string[]) {
    if (!sessao || !amigos) return
    // fica só o que ainda está aberto, pra lista não crescer pra sempre
    const abertos = new Set(amigos.convitesRecebidos.map((j) => j.idJogador))
    const novos = [...new Set([...idsAvisados, ...ids])].filter((id) => abertos.has(id))
    guardarPedidosAvisados(sessao.usuario.id, novos)
    setAvisados({ usuario: sessao.usuario.id, ids: novos })
  }
  // o aceite (pedido do usuário, 5/12): quem convidou fica sabendo quando o amigo confirma, uma vez por aceite
  const [aceitesVistos, setAceitesVistos] = useState<{ usuario: string; marcas: string[] } | null>(null)
  const marcasVistas = sessao ? (aceitesVistos?.usuario === sessao.usuario.id ? aceitesVistos.marcas : aceitesAvisados(sessao.usuario.id)) : []
  const aceiteNovo = sessao && amigos ? amigos.amigos.find((a) => a.aceitouEm && !marcasVistas.includes(marcaDoAceite(a))) : undefined
  function marcarAceitesVistos(marcas: string[]) {
    if (!sessao || !amigos) return
    // fica só o que o servidor ainda manda (os aceites da última semana)
    const recentes = new Set(amigos.amigos.filter((a) => a.aceitouEm).map(marcaDoAceite))
    const novas = [...new Set([...marcasVistas, ...marcas])].filter((marca) => recentes.has(marca))
    guardarAceitesAvisados(sessao.usuario.id, novas)
    setAceitesVistos({ usuario: sessao.usuario.id, marcas: novas })
  }
  function abrirAmigos() {
    marcarAvisados(amigos?.convitesRecebidos.map((j) => j.idJogador) ?? [])
    marcarAceitesVistos(amigos?.amigos.filter((a) => a.aceitouEm).map(marcaDoAceite) ?? [])
    setPainel('amigos')
  }
  // os avisos com o jogo fechado: a inscrição fica em dia a cada abertura (o navegador pode trocá-la, o idioma pode mudar)
  useEffect(() => {
    if (sessao) void manterAvisos(config.idioma)
  }, [sessao, config.idioma])
  // tocar no aviso de convite ou de pedido de amizade abre o jogo em ?amigos=1: vai direto pros Amigos. Com o menu já à
  // vista, o ChessBoard3D avisa pelo evento
  useEffect(() => {
    const endereco = new URL(location.href)
    if (endereco.searchParams.has('amigos')) {
      endereco.searchParams.delete('amigos')
      history.replaceState(history.state, '', endereco.href)
      if (sessao) setPainel('amigos')
    }
    const abrir = () => {
      if (sessaoAtual()) setPainel('amigos')
    }
    window.addEventListener(ABRIR_AMIGOS, abrir)
    return () => window.removeEventListener(ABRIR_AMIGOS, abrir)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na abertura
  }, [])

  // o convite do link: o pedido que chegou entra na lista na hora (e vira o aviso de cima); o resto avisa aqui
  const avisoDoLink = useConviteDeAmizade().aviso
  useEffect(() => {
    if (avisoDoLink?.tipo === 'pedido' || avisoDoLink?.tipo === 'amigos') void atualizarAmigos()
    if (avisoDoLink?.tipo === 'pedido' || avisoDoLink?.tipo === 'semConexao') dispensarAvisoDoConvite()
  }, [avisoDoLink, atualizarAmigos])
  useEffect(() => {
    // quem ainda não entrou na conta precisa do aviso até entrar
    if (!avisoDoLink || avisoDoLink.tipo === 'semConta') return
    const prazo = window.setTimeout(dispensarAvisoDoConvite, 10000)
    return () => window.clearTimeout(prazo)
  }, [avisoDoLink])
  const textoDoLink =
    avisoDoLink?.tipo === 'semConta'
      ? t('convite.semConta', { nome: avisoDoLink.de.nome })
      : avisoDoLink?.tipo === 'amigos'
        ? t('convite.viraramAmigos', { nome: avisoDoLink.de.nome })
        : avisoDoLink?.tipo === 'jaAmigos'
          ? t('convite.jaAmigos')
          : avisoDoLink?.tipo === 'proprio'
            ? t('convite.proprio')
            : avisoDoLink?.tipo === 'invalido'
              ? t('convite.invalido')
              : null

  // o passeio da primeira vez: espera o menu aparecer, e quem já jogou não vê (pode rever nas Configurações)
  // Antes do passeio, a pergunta do nível (só pra quem ainda não respondeu); quem escolhe Iniciante vai direto pras
  // aulas, e o passeio aparece na volta pro menu
  const [passeio, setPasseio] = useState(false)
  const [perguntandoNivel, setPerguntandoNivel] = useState(false)
  const jaJogou = temPartida || partidasTerminadas.length > 0 || partidasContraMaquina.length > 0
  useEffect(() => {
    if (passeioJaVisto()) return
    const perguntar = !config.nivel && perguntaNaAutomacao()
    if (!perguntar && !passeioNaAutomacao()) return
    const prazo = window.setTimeout(() => {
      if (passeioJaVisto()) return
      if (perguntar) setPerguntandoNivel(true)
      else setPasseio(true)
    }, 1200)
    return () => window.clearTimeout(prazo)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só na abertura do menu
  }, [])
  useEffect(() => {
    if (jaJogou && !passeioJaVisto()) {
      marcarPasseioVisto()
      setPasseio(false)
      setPerguntandoNivel(false)
    }
  }, [jaJogou])
  function escolherNivel(nivel: Nivel) {
    onConfig({ nivel, ...PADROES_DO_NIVEL[nivel] })
    setPerguntandoNivel(false)
    if (nivel === 'iniciante') onAulas()
    else if (passeioNaAutomacao()) setPasseio(true)
  }

  // o bônus das aulas (pedido do usuário, 9/12): quem concluiu sem conta, ou sem internet, recebe aqui quando der
  const [bonusDasAulas, setBonusDasAulas] = useState(0)
  useEffect(() => {
    if (!sessao) return
    let cancelado = false
    void receberBonusDasAulas().then((bonus) => {
      if (cancelado || bonus?.tipo !== 'pago') return
      setBonusDasAulas(BONUS_DO_TUTORIAL)
      setConquistas((atual) => atual && { ...atual, oticoins: bonus.oticoins })
    })
    return () => {
      cancelado = true
    }
  }, [sessao, sincronizado])
  useEffect(() => {
    if (bonusDasAulas === 0) return
    const prazo = window.setTimeout(() => setBonusDasAulas(0), 7000)
    return () => window.clearTimeout(prazo)
  }, [bonusDasAulas])

  // o código de recuperação só aparece uma vez: nem Esc nem Voltar fecham essa tela sem querer
  const [mostrandoCodigo, setMostrandoCodigo] = useState(false)
  // a privacidade, a conta e as conquistas voltam pra tela de onde foram abertas (as Configurações, o Perfil ou a tela
  // inicial)
  const [voltarPara, setVoltarPara] = useState<Painel>('inicio')
  // a aba em que os documentos abrem (os termos, a privacidade ou os créditos)
  const [abaDosDocumentos, setAbaDosDocumentos] = useState<AbaDosDocumentos>('termos')
  // os termos que mudaram depois que a conta os aceitou: o aviso na tela inicial, com Ler e Aceito
  const termosPendentes = useTermosPendentes()
  const [aceitandoTermos, setAceitandoTermos] = useState(false)
  // a Loja aberta por uma coleção da Personalização ("Comprar na Loja"): começa nela, e o Voltar volta pra
  // Personalização, na mesma peça e com a coleção aberta
  const [lojaDaColecao, setLojaDaColecao] = useState<{ peca: Peca; colecao: string } | null>(null)
  // o tabuleiro de fundo desenha menos com um painel cobrindo a tela (ver o ritmo dos quadros no ChessBoard3D)
  useEffect(() => {
    marcarPainelAberto(painel !== 'inicio')
    return () => marcarPainelAberto(false)
  }, [painel])
  function abrirPorCima(destino: 'privacidade' | 'conta' | 'conquistas') {
    setVoltarPara(painel)
    setPainel(destino)
  }
  const voltar = () => setPainel(painel === 'privacidade' || painel === 'conta' || painel === 'conquistas' ? voltarPara : painel === 'loja' && lojaDaColecao ? 'personalizacao' : 'inicio')
  const configuracoes = (
    <Configuracoes
      t={t}
      config={config}
      onConfig={onConfig}
      onImportou={onImportou}
      onPrivacidade={(aba) => {
        setAbaDosDocumentos(aba)
        abrirPorCima('privacidade')
      }}
      onConta={() => abrirPorCima('conta')}
      onPasseio={() => {
        setPainel('inicio')
        setPasseio(true)
      }}
      onAulas={onAulas}
    />
  )
  useFecharComEsc(voltar, painel !== 'inicio' && !mostrandoCodigo)

  // a tela inicial escurece só as beiradas, onde ficam o cartão e os botões: o meio é do tabuleiro
  const fundo =
    painel === 'inicio'
      ? 'bg-[linear-gradient(to_bottom,rgba(10,6,3,0.62)_0%,rgba(10,6,3,0)_24%,rgba(10,6,3,0)_58%,rgba(10,6,3,0.72)_100%)]'
      : 'bg-[radial-gradient(ellipse_at_center,rgba(10,6,3,0.72)_0%,rgba(10,6,3,0.28)_42%,rgba(10,6,3,0)_70%)]'

  return (
    <div className={`absolute inset-0 z-10 items-center justify-center overflow-hidden ${fundo} p-4 ${escondido ? 'hidden' : 'flex'}`}>
      {painel === 'inicio' && (
        // em cima o cartão de quem joga (e o instalar/atualizar no outro canto), no meio o tabuleiro, embaixo o botão de
        // jogar e a barra de atalhos. No celular em pé o tabuleiro fica numa faixa no meio, e o título logo acima dele;
        // na tela muito baixa (o celular deitado), o título vai pro alto e o botão de jogar pro lado da barra
        <div
          className="absolute inset-0 flex flex-col items-center justify-between gap-2 p-3"
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))', paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          data-tela-inicial
        >
          <div className="flex w-full items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <CartaoDoJogador t={t} conquistas={conquistas} onAbrir={() => setPainel('perfil')} />
              {!sessao && (
                <button
                  type="button"
                  onClick={() => abrirPorCima('conta')}
                  className="shrink-0 rounded-lg border border-[#e6c675] bg-[#c9a24a] px-3 py-1.5 text-xs font-semibold text-[#1c120a] shadow-lg transition hover:bg-[#e6c675]"
                >
                  {t('menu.entrar')}
                </button>
              )}
            </div>
            {(podeInstalar || aplicativo.versaoNova) && (
              <div className="flex max-w-[40%] shrink-0 flex-col items-end gap-1.5">
                {aplicativo.versaoNova && (
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="max-w-full truncate rounded-lg border border-[#e6c675] bg-[#c9a24a] px-3 py-1.5 text-xs font-semibold text-[#1c120a] transition hover:bg-[#e6c675]"
                    data-versao-nova
                  >
                    ↻ {t('app.atualizar')}
                  </button>
                )}
                {podeInstalar && (
                  <button
                    type="button"
                    onClick={() => (aplicativo.pedido ? void instalarAplicativo() : setDicaDoIphone((aberta) => !aberta))}
                    className="max-w-full truncate rounded-lg border border-[#c9a24a]/60 bg-[#1c120a]/80 px-3 py-1.5 text-xs font-semibold text-[#f5e6c8] transition hover:bg-[#3a2614]"
                    data-instalar
                  >
                    ⬇ {t('app.instalar')}
                  </button>
                )}
                {dicaDoIphone && (
                  <p role="status" className="rounded-lg border border-[#c9a24a]/60 bg-[#1c120a]/95 px-3 py-2 text-[0.7rem] leading-snug text-[#f5e6c8] shadow-xl">
                    {t('app.dicaIphone')}
                  </p>
                )}
              </div>
            )}
          </div>

          <h2 className="flex items-center justify-center gap-2 whitespace-nowrap font-display text-4xl font-bold tracking-wide text-[#f5e6c8] [text-shadow:0_2px_10px_rgba(0,0,0,0.8)] max-sm:absolute max-sm:bottom-[calc(50%+22vw)] max-sm:left-1/2 max-sm:-translate-x-1/2 max-sm:text-3xl sm:text-5xl [@media(max-height:520px)]:!absolute [@media(max-height:520px)]:!bottom-auto [@media(max-height:520px)]:!left-1/2 [@media(max-height:520px)]:!top-4 [@media(max-height:520px)]:!-translate-x-1/2 [@media(max-height:520px)]:!text-xl">
            {/* a óticoin é a logo do jogo */}
            <img src={`${import.meta.env.BASE_URL}icones/icone-192.png`} alt="" aria-hidden className="h-[1.15em] w-[1.15em] shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]" data-logo />
            {t('titulo')}
          </h2>

          {/* o meio fica livre: é onde o tabuleiro aparece */}
          <div className="flex-1" />

          <div className="flex w-full flex-col items-center gap-3 [@media(max-height:520px)]:flex-row-reverse [@media(max-height:520px)]:items-end [@media(max-height:520px)]:justify-between">
            <div className="flex flex-col items-center gap-2">
              {partidaEmAndamento ? (
                <button type="button" className={botaoJogar} onClick={() => onContinuar(partidaEmAndamento)} aria-label={t('menu.continuar')} aria-describedby={idDoResumoDaPartida} data-jogar>
                  <span className="flex items-center gap-2 text-2xl font-bold leading-tight [@media(max-height:520px)]:text-xl">
                    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                      <path d="M7 4.5v15l12-7.5Z" />
                    </svg>
                    {t('menu.continuarCurto')}
                  </span>
                  <span id={idDoResumoDaPartida} className="text-xs font-semibold text-[#3a2614]" data-resumo-da-partida>
                    {resumoDaPartida(t, partidaEmAndamento)}
                  </span>
                </button>
              ) : (
                <button type="button" className={botaoJogar} onClick={onNovoJogo} data-jogar data-novo-jogo data-passeio="novoJogo">
                  <span className="flex items-center gap-2 py-1 text-2xl font-bold leading-tight [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-xl">
                    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                      <path d="M7 4.5v15l12-7.5Z" />
                    </svg>
                    {t('menu.jogar')}
                  </span>
                </button>
              )}
              {temPartida && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button type="button" className={botaoSecundario} onClick={onNovoJogo} data-novo-jogo data-passeio="novoJogo">
                    {t('menu.novoJogo')}
                  </button>
                  {partidasEmAndamento.length > 1 && (
                    <button type="button" className={botaoSecundario} onClick={() => setPainel('partidas')} data-outras-partidas>
                      {t('menu.outrasPartidas', { n: partidasEmAndamento.length })}
                    </button>
                  )}
                </div>
              )}
            </div>

            <nav aria-label={t('menu.atalhos')} className="flex w-full max-w-md items-stretch gap-0.5 rounded-2xl border border-[#c9a24a]/50 bg-[#1c120a]/85 p-1 shadow-xl [@media(max-height:520px)]:w-auto" data-barra-do-menu>
              <BotaoDaBarra
                atalho="amigos"
                rotulo={t('menu.amigos')}
                descricao={[
                  t('menu.amigos'),
                  novidades > 0 ? t('menu.amigosNovidades', { n: novidades }) : '',
                  amigosOnline > 0 ? t('menu.amigosOnline', { n: amigosOnline }) : '',
                ]
                  .filter(Boolean)
                  .join(', ')}
                onClick={abrirAmigos}
                passeio="amigos"
                selo={novidades}
                online={amigosOnline}
              />
              <BotaoDaBarra
                atalho="loja"
                rotulo={t('menu.loja')}
                onClick={() => {
                  setLojaDaColecao(null)
                  setPainel('loja')
                }}
                passeio="loja"
              />
              <BotaoDaBarra
                atalho="personalizacao"
                rotulo={t('menu.personalizacao')}
                onClick={() => {
                  setLojaDaColecao(null)
                  setPainel('personalizacao')
                }}
              />
              <BotaoDaBarra atalho="conquistas" rotulo={t('menu.conquistas')} onClick={() => abrirPorCima('conquistas')} />
              <BotaoDaBarra atalho="configuracoes" rotulo={t('menu.configuracoes')} onClick={() => setPainel('configuracoes')} />
            </nav>
          </div>
        </div>
      )}


      {painel === 'inicio' && (termosPendentes || conquistasNovas.length > 0 || bonusDasAulas > 0 || premioDasVitorias > 0 || vitoriasSemPremio > 0 || pedidoNovo || aceiteNovo || textoDoLink) && (
        <div className="absolute left-1/2 top-[5.5rem] z-20 flex w-max max-w-[90%] -translate-x-1/2 flex-col items-center gap-2">
          {termosPendentes && (
            <div role="status" className={avisoFlutuante} data-aviso-termos>
              <div className="flex max-w-xs flex-col gap-1 px-4 py-3 text-left">
                <span>{t('privacidade.mudaram')}</span>
                <span className="text-xs font-normal text-[#c9b48a]">{t('privacidade.mudaramTexto')}</span>
                <span className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAbaDosDocumentos('termos')
                      abrirPorCima('privacidade')
                    }}
                    className="rounded-lg border border-[#c9a24a]/60 px-3 py-1 text-[#e6c675]"
                    data-ler-termos
                  >
                    {t('privacidade.ler')}
                  </button>
                  <button
                    type="button"
                    disabled={aceitandoTermos}
                    onClick={() => {
                      setAceitandoTermos(true)
                      aceitarOsTermosNovos()
                        .catch(() => {
                          // sem internet: o aviso fica e volta na próxima visita
                        })
                        .finally(() => setAceitandoTermos(false))
                    }}
                    className="rounded-lg bg-[#e6c675] px-3 py-1 text-[#1c120a] disabled:opacity-60"
                    data-aceitar-termos
                  >
                    {t('privacidade.aceitar')}
                  </button>
                </span>
              </div>
            </div>
          )}
          {bonusDasAulas > 0 && (
            <div role="status" className={`${avisoFlutuante} px-4 py-2`} data-aviso-bonus-das-aulas>
              <Oticoin tamanho={34} girando />
              <span>{t('aula.bonusMenu', { n: bonusDasAulas })}</span>
            </div>
          )}
          {premioDasVitorias > 0 && (
            <div role="status" className={`${avisoFlutuante} px-4 py-2`} data-aviso-vitoria>
              <Oticoin tamanho={34} girando />
              <span>{t('conquistas.vitoriasPagas', { n: premioDasVitorias })}</span>
            </div>
          )}
          {vitoriasSemPremio > 0 && (
            <div role="status" className={`${avisoFlutuante} px-4 py-2`} data-aviso-sem-premio>
              <span>{t(vitoriasSemPremio === 1 ? 'recompensa.semPremioUma' : 'recompensa.semPremioVarias', { n: vitoriasSemPremio, limite: RECOMPENSAS_POR_HORA })}</span>
            </div>
          )}
          {conquistasNovas.length > 0 && (
            <div role="status" className={`${avisoFlutuante} px-4 py-2`} data-aviso-conquista>
              <Oticoin tamanho={34} girando />
              <span>
                {t('conquistas.nova', { nome: nomeDaConquista(t, conquistasNovas[0]), n: conquistasNovas[0].oticoins })}
                {conquistasNovas.length > 1 ? ` ${t('conquistas.maisNovas', { n: conquistasNovas.length - 1 })}` : ''}
              </span>
            </div>
          )}
          {pedidoNovo && (
            <div role="status" className={avisoFlutuante} data-aviso-amizade={pedidoNovo.idJogador}>
              <button type="button" onClick={abrirAmigos} className="flex min-w-0 items-center gap-2 py-2 pl-3 text-left">
                <Avatar jogador={pedidoNovo} tamanho={30} />
                <span>{t('convite.pedido', { nome: pedidoNovo.nome })}</span>
              </button>
              <button type="button" aria-label={t('convite.fechar')} onClick={() => marcarAvisados([pedidoNovo.idJogador])} className="self-stretch px-3 text-[#c9b48a] hover:text-[#f5e6c8]">
                ✕
              </button>
            </div>
          )}
          {aceiteNovo && (
            <div role="status" className={avisoFlutuante} data-aviso-aceite={aceiteNovo.idJogador}>
              <button type="button" onClick={abrirAmigos} className="flex min-w-0 items-center gap-2 py-2 pl-3 text-left">
                <Avatar jogador={aceiteNovo} tamanho={30} />
                <span>{t('convite.aceito', { nome: aceiteNovo.nome })}</span>
              </button>
              <button type="button" aria-label={t('convite.fechar')} onClick={() => marcarAceitesVistos([marcaDoAceite(aceiteNovo)])} className="self-stretch px-3 text-[#c9b48a] hover:text-[#f5e6c8]">
                ✕
              </button>
            </div>
          )}
          {textoDoLink && (
            <div role="status" className={avisoFlutuante} data-aviso-link={avisoDoLink?.tipo}>
              {avisoDoLink?.tipo === 'semConta' || avisoDoLink?.tipo === 'amigos' ? (
                <button
                  type="button"
                  onClick={() => {
                    dispensarAvisoDoConvite()
                    abrirAmigos()
                  }}
                  className="flex min-w-0 items-center gap-2 py-2 pl-3 text-left"
                >
                  <Avatar jogador={avisoDoLink.de} tamanho={30} />
                  <span>{textoDoLink}</span>
                </button>
              ) : (
                <span className="py-2 pl-4">{textoDoLink}</span>
              )}
              <button type="button" aria-label={t('convite.fechar')} onClick={dispensarAvisoDoConvite} className="self-stretch px-3 text-[#c9b48a] hover:text-[#f5e6c8]">
                ✕
              </button>
            </div>
          )}
        </div>
      )}

      {painel === 'inicio' && perguntandoNivel && <PerguntaDoNivel t={t} onEscolher={escolherNivel} />}
      {painel === 'inicio' && passeio && <PasseioInicial t={t} onFim={() => setPasseio(false)} />}
      {/* depois de entrar na conta: ativar os avisos? (uma vez só; não por cima do passeio nem da pergunta do nível) */}
      {painel === 'inicio' && !passeio && !perguntandoNivel && !mostrandoCodigo && <PerguntaDosAvisos t={t} idioma={config.idioma} />}

      {painel !== 'inicio' && (
        <section role="dialog" aria-label={t(TITULOS[painel])} className={painelMenu}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="font-display text-lg font-semibold">{t(TITULOS[painel])}</h3>
            {!mostrandoCodigo && (
              <button type="button" onClick={voltar} className={botaoPequeno}>
                {t('menu.voltar')}
              </button>
            )}
          </div>
          {painel === 'partidas' && (
            <EscolhaDaPartida
              t={t}
              idioma={config.idioma}
              partidas={partidasEmAndamento}
              onContinuar={(partida) => {
                setPainel('inicio')
                onContinuar(partida)
              }}
            />
          )}
          {painel === 'loja' && (
            <PainelLoja
              t={t}
              saldo={conquistas?.oticoins ?? null}
              onSaldo={(oticoins) => setConquistas((atual) => atual && { ...atual, oticoins })}
              montarExpositor={montarExpositor}
              montarVitrine={montarVitrine}
              situacao={conquistas}
              onVerEmAcao={onVerEmAcao}
              colecaoInicial={lojaDaColecao}
            />
          )}
          {painel === 'personalizacao' && (
            <PainelPersonalizacao
              t={t}
              montarVitrine={montarVitrine}
              montarExpositor={montarExpositor}
              inicial={lojaDaColecao}
              onComprarColecao={(peca, colecao) => {
                setLojaDaColecao({ peca, colecao })
                setPainel('loja')
              }}
            />
          )}
          {painel === 'conta' && <PainelConta t={t} onConcluir={() => setPainel('inicio')} onCodigoNaTela={setMostrandoCodigo} documentos={(aba) => <PainelDocumentos idioma={config.idioma} abaInicial={aba} />} />}
          {painel === 'privacidade' && <PainelDocumentos key={abaDosDocumentos} idioma={config.idioma} abaInicial={abaDosDocumentos} />}
          {painel === 'perfil' && (
            <PainelPerfil
              t={t}
              idioma={config.idioma}
              partidas={partidasTerminadas}
              onVerPartida={onVerDoPerfil}
              onAbrirSala={onAbrirSalaDoPerfil}
              onAssistir={onAssistirDoPerfil}
              voltandoDaPartida={voltandoAoPerfil}
              onEntrar={() => abrirPorCima('conta')}
              onVerConquistas={() => abrirPorCima('conquistas')}
              conquistas={conquistas}
            />
          )}
          {painel === 'configuracoes' && <div data-configuracoes>{configuracoes}</div>}
          {painel === 'conquistas' && <PainelConquistas t={t} situacao={conquistas} />}
          {painel === 'amigos' && <PainelAmigos t={t} idioma={config.idioma} amigos={amigos} onAtualizar={atualizarAmigos} onAbrirSala={onAbrirSala} onCodigoNaTela={setMostrandoCodigo} />}
        </section>
      )}
    </div>
  )
}
