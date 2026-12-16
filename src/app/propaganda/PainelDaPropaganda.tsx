import { useEffect, useRef, useState } from 'react'
import { jogoPronto } from '../carregamento'
import { destravarSom } from '../../som/sons'
import { tradutor, type Idioma, type Traduzir } from '../../textos/idiomas'
import { ensaiar, gravar, type Andamento } from './diretor'
import { criarGravador, sabeGravar, type Gravador } from './gravador'
import { emSetecentos, FORMATOS, TEXTOS_DO_VIDEO, TOMADAS, type Formato, type Tomada } from './roteiro'
import { anotarSonsDoVideo } from './somDoVideo'
import type { ControleDaPropaganda } from './tipos'

// no desenvolvimento, os sons ficam anotados pro vídeo gravado quadro a quadro (testes/video-propaganda.mjs)
if (import.meta.env.DEV) anotarSonsDoVideo()

// O painel do vídeo de propaganda (`?propaganda`; pedido do usuário, 16/12): cobre a tela, mostra ao vivo o que está
// sendo gravado e, no fim, os vídeos pra baixar. É uma ferramenta de quem faz o jogo, então fala só português; as
// legendas do vídeo saem no idioma escolhido aqui.

type Escolha = 'os-dois' | Formato['id']
interface VideoPronto {
  formato: Formato['id']
  url: string
  nome: string
  tamanho: number
}

const esperar = (ms: number) => new Promise<void>((pronto) => window.setTimeout(pronto, ms))
/** O endereço do jogo na tela final, sem o `?propaganda` e sem o https:// (no desenvolvimento, o script que grava o
 * vídeo põe o do site publicado, `__enderecoDoVideo`). */
const enderecoDoSite = () =>
  (import.meta.env.DEV ? (window as unknown as { __enderecoDoVideo?: string }).__enderecoDoVideo : undefined) ??
  `${window.location.host}${window.location.pathname}`.replace(/\/$/, '')
/** Só no desenvolvimento: os tempos das capturas já medidos, pra gravar sem o ensaio (testes/video-propaganda.mjs). */
/** Só no desenvolvimento: só estas tomadas, pra gravar o vídeo em partes (testes/video-propaganda.mjs, `TOMADAS`). */
const tomadasDoVideo = (): Tomada[] => {
  const ids = import.meta.env.DEV ? (window as unknown as { __tomadasDaPropaganda?: string[] }).__tomadasDaPropaganda : undefined
  return ids ? TOMADAS.filter((tomada) => ids.includes(tomada.id)) : TOMADAS
}
const ancorasDadas = (): Map<string, number> | null => {
  const dadas = import.meta.env.DEV ? (window as unknown as { __ancorasDaPropaganda?: Record<string, number> }).__ancorasDaPropaganda : undefined
  return dadas ? new Map(Object.entries(dadas)) : null
}

const NOME_DO_FORMATO: Record<Formato['id'], string> = { 'em-pe': 'em pé (9:16)', deitado: 'deitado (16:9)' }
const IDIOMAS: [Idioma, string][] = [
  ['pt-BR', 'Português'],
  ['en', 'Inglês'],
  ['es', 'Espanhol'],
]

const BOTAO = 'rounded-lg border border-[#c9a24a]/60 px-3 py-1.5 text-sm font-semibold transition hover:bg-[#3a2614] disabled:opacity-50'
const ESCOLHIDO = 'rounded-lg border border-[#e6c675] bg-[#c9a24a] px-3 py-1.5 text-sm font-semibold text-[#1c120a] transition'

export function PainelDaPropaganda({ controle, idioma }: { controle: () => ControleDaPropaganda | null; t: Traduzir; idioma: Idioma }) {
  const [fase, setFase] = useState<'carregando' | 'pronto' | 'gravando' | 'feito' | 'falhou'>('carregando')
  const [escolha, setEscolha] = useState<Escolha>('os-dois')
  const [idiomaDoVideo, setIdiomaDoVideo] = useState<Idioma>(idioma)
  const [leve, setLeve] = useState(false)
  const [andamento, setAndamento] = useState('')
  const [formatoNaTela, setFormatoNaTela] = useState<Formato>(FORMATOS['em-pe'])
  const [videos, setVideos] = useState<VideoPronto[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const palcoRef = useRef<HTMLDivElement>(null)
  const canceladoRef = useRef(false)
  const gravadorRef = useRef<Gravador | null>(null)
  const moedaRef = useRef<HTMLImageElement | null>(null)
  const urlsRef = useRef<string[]>([])
  const podeGravar = sabeGravar()

  useEffect(() => {
    let vivo = true
    const moeda = new Image()
    moeda.src = `${import.meta.env.BASE_URL}oticoin/giro.webp`
    moedaRef.current = moeda
    // o jogo pronto (os modelos e a preparação dos efeitos) e a letra das legendas carregada
    void Promise.race([jogoPronto, esperar(60_000)])
      .then(() => document.fonts?.load('800 80px Sora').catch(() => undefined))
      .then(() => vivo && setFase('pronto'))
    const urls = urlsRef.current
    return () => {
      vivo = false
      canceladoRef.current = true
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [])

  function mostrar(tela: HTMLCanvasElement) {
    Object.assign(tela.style, { width: '100%', height: '100%', display: 'block' })
    palcoRef.current?.replaceChildren(tela)
  }

  function contar(a: Andamento, formato: Formato['id']) {
    const cena = `cena ${a.tomada + 1} de ${a.total}`
    setAndamento(a.etapa === 'ensaio' ? `Ensaio, sem gravar: ${cena}` : `Gravando ${NOME_DO_FORMATO[formato]}: ${cena}`)
  }

  async function gravarOsVideos() {
    const ctrl = controle()
    if (!ctrl) return
    destravarSom()
    canceladoRef.current = false
    setErro(null)
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    urlsRef.current = []
    setVideos([])
    setFase('gravando')
    const lista = escolha === 'os-dois' ? [FORMATOS['em-pe'], FORMATOS.deitado] : [FORMATOS[escolha]]
    const doVideo = tradutor(idiomaDoVideo)
    const textos = TEXTOS_DO_VIDEO[idiomaDoVideo]
    const telaFinal = { titulo: doVideo('titulo'), chamada: textos.jogueGratis, endereco: enderecoDoSite() }
    const legendaDa = (tomada: Tomada) => ({ texto: textos[tomada.legenda], nome: tomada.nome ? doVideo(tomada.nome) : undefined })
    const cancelado = () => canceladoRef.current
    try {
      let ancoras: Map<string, number> | null = ancorasDadas()
      const tomadas = tomadasDoVideo()
      for (const base of lista) {
        const formato = leve ? emSetecentos(base) : base
        setFormatoNaTela(formato)
        ctrl.tamanho(formato)
        await esperar(500)
        const gravador = criarGravador(formato, telaFinal, moedaRef.current)
        gravadorRef.current = gravador
        mostrar(gravador.tela)
        ctrl.aoDesenhar((quadro) => gravador.quadro(quadro))
        // o ensaio uma vez só, no primeiro formato: os tempos das capturas são os mesmos nos dois
        ancoras ??= await ensaiar(ctrl, tomadas, (a) => contar(a, base.id), cancelado)
        if (cancelado()) break
        const feito = await gravar(ctrl, gravador, tomadas, ancoras, legendaDa, (a) => contar(a, base.id), cancelado)
        ctrl.aoDesenhar(null)
        gravador.descartar()
        gravadorRef.current = null
        if (feito) {
          const url = URL.createObjectURL(feito.video)
          urlsRef.current.push(url)
          const nome = `xadrez-caotico-${base.id === 'em-pe' ? '9x16' : '16x9'}-${idiomaDoVideo}.${feito.extensao}`
          setVideos((antes) => [...antes, { formato: base.id, url, nome, tamanho: feito.video.size }])
        }
      }
      setFase(cancelado() ? 'pronto' : 'feito')
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : String(falha))
      setFase('falhou')
    } finally {
      ctrl.aoDesenhar(null)
      gravadorRef.current?.descartar()
      gravadorRef.current = null
      ctrl.tamanho(null)
      ctrl.encerrar(true)
      setAndamento('')
    }
  }

  const trabalhando = fase === 'gravando'
  return (
    <div className="fixed inset-0 z-[300] overflow-y-auto bg-[#120b06] text-[#f5e6c8]" data-propaganda={fase}>
      <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center gap-4 p-4">
        <header className="w-full text-center">
          <h1 className="font-display text-xl font-bold">Vídeo de propaganda</h1>
          <p className="mt-1 text-sm text-[#c9b48a]">
            Só imagens do jogo, com as legendas, o som do jogo e a tela final. São uns 27 s, em pé (Reels, TikTok, Shorts) e deitado (YouTube,
            Google Play).
          </p>
        </header>

        <div
          ref={palcoRef}
          className="flex items-center justify-center overflow-hidden rounded-xl border border-[#c9a24a]/50 bg-black"
          style={{ aspectRatio: `${formatoNaTela.largura} / ${formatoNaTela.altura}`, height: formatoNaTela.altura > formatoNaTela.largura ? 'min(56vh, 640px)' : undefined, width: formatoNaTela.altura > formatoNaTela.largura ? undefined : 'min(100%, 640px)' }}
        >
          <p className="p-4 text-center text-sm text-[#c9b48a]">{fase === 'carregando' ? 'Carregando o jogo…' : 'A gravação aparece aqui.'}</p>
        </div>

        {andamento && (
          <p className="text-sm font-semibold" role="status" data-andamento>
            {andamento}
          </p>
        )}
        {trabalhando && <p className="text-xs text-[#c9b48a]">Deixe esta aba à vista até terminar: escondida, o navegador para de desenhar.</p>}

        {!podeGravar && <p className="text-sm text-[#ffb4a8]">Este navegador não grava vídeo. Abra no Chrome, de preferência no computador.</p>}

        {!trabalhando && podeGravar && (
          <div className="flex w-full flex-col items-center gap-3">
            <div className="flex flex-wrap justify-center gap-2" role="radiogroup" aria-label="Formato">
              {(['os-dois', 'em-pe', 'deitado'] as Escolha[]).map((opcao) => (
                <button key={opcao} type="button" role="radio" aria-checked={escolha === opcao} className={escolha === opcao ? ESCOLHIDO : BOTAO} onClick={() => setEscolha(opcao)}>
                  {opcao === 'os-dois' ? 'Os dois' : opcao === 'em-pe' ? 'Em pé (9:16)' : 'Deitado (16:9)'}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2" role="radiogroup" aria-label="Idioma das legendas">
              {IDIOMAS.map(([id, nome]) => (
                <button key={id} type="button" role="radio" aria-checked={idiomaDoVideo === id} className={idiomaDoVideo === id ? ESCOLHIDO : BOTAO} onClick={() => setIdiomaDoVideo(id)}>
                  {nome}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={leve} onChange={(e) => setLeve(e.target.checked)} />
              Em 720 (pro celular que engasga no 1080)
            </label>
            <button
              type="button"
              disabled={fase === 'carregando'}
              onClick={() => void gravarOsVideos()}
              className="rounded-xl border border-[#e6c675] bg-[#c9a24a] px-6 py-2.5 text-base font-bold text-[#1c120a] shadow transition hover:bg-[#e6c675] disabled:opacity-50"
              data-gravar
            >
              {fase === 'carregando' ? 'Carregando…' : videos.length ? 'Gravar de novo' : 'Gravar'}
            </button>
            <p className="max-w-md text-center text-xs text-[#c9b48a]">
              Primeiro um ensaio sem gravar (mede onde cai cada golpe), depois a gravação. Os dois formatos levam uns 4 minutos. No computador o
              vídeo sai mais liso.
            </p>
          </div>
        )}
        {trabalhando && (
          <button type="button" className={BOTAO} onClick={() => (canceladoRef.current = true)}>
            Parar
          </button>
        )}

        {erro && (
          <p role="alert" className="text-sm text-[#ffb4a8]">
            A gravação falhou: {erro}
          </p>
        )}

        {videos.length > 0 && (
          <div className="flex w-full flex-wrap justify-center gap-4" data-videos>
            {videos.map((video) => (
              <div key={video.url} className="flex flex-col items-center gap-2">
                <video src={video.url} controls playsInline className={`rounded-lg border border-[#c9a24a]/50 ${video.formato === 'em-pe' ? 'h-80' : 'w-80'}`} />
                <a href={video.url} download={video.nome} className={ESCOLHIDO} data-baixar={video.formato}>
                  Baixar {NOME_DO_FORMATO[video.formato]} · {(video.tamanho / 1_000_000).toFixed(1)} MB
                </a>
              </div>
            ))}
          </div>
        )}

        <a href={window.location.pathname} className="text-xs text-[#c9b48a] underline">
          Sair do modo de propaganda
        </a>
      </div>
    </div>
  )
}
