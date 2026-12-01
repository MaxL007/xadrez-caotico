import { useEffect, useRef, useState, type PointerEvent } from 'react'
import * as THREE from 'three'
import { reflexoDoAmbiente } from '../tabuleiro/cena/reflexoDoAmbiente'
import type { ChaveTexto, Traduzir } from '../textos/idiomas'
import { desenhoDosPaineis, ritmoDoPainel } from '../jogo/configXadrez'
import type { VitrineDaPeca } from '../tabuleiro/pecas/equipamentos'
import { CONQUISTAS } from '../conta/conquistas'
import { acessoDaOpcao, blocoLiberado, escolhaDaParte, escolherOpcao, opcaoLiberada, partesDaPeca, PECAS, usePersonalizacao, type ParteDaPeca, type Peca } from '../conta/personalizacao'
import { nomeDaConquista } from './PainelConquistas'
import { BLOCOS_DE_HABILIDADE, HABILIDADES, habilidadesDaPeca, numeroDoBloco, PRECO_DO_BLOCO, textoDoQueFaz } from '../conta/habilidades'
import { criarExpositor, desenharNoExpositor, giroDaCaixa, noSuporte } from '../tabuleiro/pecas/expositor'
import { useCorDaVitrine, type CorDaVitrine } from './corDaVitrine'
import { SeletorDeCor } from './SeletorDeCor'

// Personalização, como no desenho do peão: a peça no meio e, dos lados, um quadrado por parte, ligado a ela por um
// traço. O quadrado é um expositor: o equipamento daquela parte sozinho, girando sobre um pedestal, ou vazio. Na peça
// do meio dá pra ver como ele fica vestido. Tocar num quadrado abre as opções da parte embaixo; o que ainda não foi
// liberado mostra a conquista que libera e o preço na Loja.

const ALTURA_MINIMA = 340
const ALTURA_POR_QUADRADO = 78
const LADO_DO_QUADRADO = 58
const GIRO_INICIAL = 0.55

/** Osso que o traço do quadrado aponta na peça. */
function ossoDaParte(peca: Peca, parte: string): string {
  if (parte === 'arma') return peca === 'b' ? 'mixamorigLeftHand' : 'mixamorigRightHand'
  // a habilidade especial sai do braço da arma
  if (parte === 'golpe') return 'mixamorigRightForeArm'
  const ossos: Record<string, string> = {
    cabeca: 'mixamorigHead',
    ombros: 'mixamorigLeftArm',
    maos: 'mixamorigLeftHand',
    peito: 'mixamorigSpine2',
    calca: 'mixamorigLeftLeg',
    botas: 'mixamorigLeftFoot',
    cavalo: 'Cavalo',
    sela: 'mixamorigHips',
    cabresto: 'Pescoco',
  }
  return ossos[parte]
}

type MontarExpositor = (tipo: string, parte: string, opcao: string, cor?: CorDaVitrine) => THREE.Object3D | null
type MontarVitrine = (tipo: string, escolhas: Record<string, string>, cor?: CorDaVitrine) => VitrineDaPeca | null

// a arma de cada peça se chama só "Arma" (pedido do usuário, 1/12: com o livro no bispo, "Cajado" não batia)
const rotuloDaParte = (t: Traduzir, _peca: Peca, parte: string) => t(`personalizacao.parte.${parte}` as ChaveTexto)
/** Embaixo do quadrado cabe pouco: a habilidade especial vira só "Habilidade". */
const rotuloDoQuadrado = (t: Traduzir, peca: Peca, parte: string) => (parte === 'golpe' ? t('personalizacao.parte.golpeCurto') : rotuloDaParte(t, peca, parte))

/** O corpo de cima vai à esquerda; o de baixo e a arma ou a montaria, à direita. */
const ladoDoQuadrado = (indice: number) => (indice < 4 ? 'esquerda' : 'direita')

/** Alta o bastante pra coluna mais cheia de quadrados. */
const alturaDaVitrine = (peca: Peca) => {
  const partes = partesDaPeca(peca).length
  return Math.max(ALTURA_MINIMA, Math.max(4, partes - 4) * ALTURA_POR_QUADRADO + 22)
}

/** O expositor fica vazio quando a parte está no padrão (e a arma, quando a peça está sem arma). */
const temAlgoVestido = (parte: ParteDaPeca, escolha: string) => escolha !== parte.opcoes[0]

interface PropsDaVitrine {
  t: Traduzir
  peca: Peca
  escolhas: Record<string, string>
  selecionada: string
  onSelecionar: (parte: string) => void
  montarVitrine: MontarVitrine
  montarExpositor: MontarExpositor
  /** A cor das peças e dos equipamentos (as brancas ou as pretas). */
  cor: CorDaVitrine
}

function Vitrine({ t, peca, escolhas, selecionada, onSelecionar, montarVitrine, montarExpositor, cor }: PropsDaVitrine) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const quadradosRef = useRef<(HTMLButtonElement | null)[]>([])
  const tracosRef = useRef<SVGSVGElement>(null)
  const cenaRef = useRef<{ trocar: (vitrine: VitrineDaPeca, tipo: Peca, expositores: (THREE.Object3D | null)[]) => void } | null>(null)
  const giroRef = useRef(GIRO_INICIAL)
  const arrasteRef = useRef<number | null>(null)
  const [carregando, setCarregando] = useState(true)
  const partes = partesDaPeca(peca)

  // a cena da vitrine: um renderizador só dela, que desenha a peça vestida e, em cada quadrado, o expositor
  useEffect(() => {
    const caixa = caixaRef.current
    if (!caixa) return
    const renderer = new THREE.WebGLRenderer({ antialias: desenhoDosPaineis().antialias, alpha: true })
    renderer.setPixelRatio(desenhoDosPaineis().resolucao)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', touchAction: 'none' })
    caixa.prepend(renderer.domElement)
    const cena = new THREE.Scene()
    // o reflexo é refeito quando o celular devolve o contexto gráfico (reflexoDoAmbiente.ts)
    const reflexo = reflexoDoAmbiente(renderer, cena)
    cena.environmentIntensity = 0.55
    cena.add(new THREE.HemisphereLight(0xfff6e6, 0x3a2a1a, 0.6))
    const luz = new THREE.DirectionalLight(0xfff1dc, 2.6)
    luz.position.set(2, 4, 5)
    cena.add(luz)
    const contorno = new THREE.DirectionalLight(0xffe2b8, 1.4)
    contorno.position.set(-3, 3, -4)
    cena.add(contorno)
    const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 50)
    const centro = new THREE.Vector3()
    let vitrine: VitrineDaPeca | null = null
    let ossos: (THREE.Object3D | undefined)[] = []

    // o expositor: uma cena à parte, com o pedestal, onde só o equipamento do quadrado aparece
    const expositor = criarExpositor(reflexo.textura)
    reflexo.cenas.add(expositor.cena)
    let expositores: (THREE.Group | null)[] = []

    function enquadrar() {
      if (!vitrine) return
      const caixaDaPeca = new THREE.Box3().setFromObject(vitrine.grupo)
      const tamanho = caixaDaPeca.getSize(new THREE.Vector3())
      // a peça gira em volta do próprio eixo (a origem dela): a câmera mira o eixo, não o meio da caixa, que a arma na
      // mão, o livro do lado do bispo ou o corpo comprido do cavalo puxam pro lado (bug visto pelo usuário, 1/12: peças
      // fora do meio); a largura é a do giro inteiro
      const { raio, eixo } = giroDaCaixa(caixaDaPeca, vitrine.grupo)
      centro.set(eixo.x, (caixaDaPeca.min.y + caixaDaPeca.max.y) / 2, eixo.z)
      // a peça fica no meio, entre as duas colunas de quadrados
      const largura = caixa!.clientWidth - 2 * (LADO_DO_QUADRADO + 24)
      const proporcao = Math.max(largura, 60) / caixa!.clientHeight
      const visivel = Math.max(tamanho.y, (2 * raio) / proporcao) * 1.15
      const distancia = visivel / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
      camera.position.set(centro.x, centro.y + tamanho.y * 0.06, centro.z + distancia)
      camera.lookAt(centro)
    }

    function medir() {
      const largura = caixa!.clientWidth
      renderer.setSize(largura, caixa!.clientHeight, false)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = `${caixa!.clientHeight}px`
      camera.aspect = largura / caixa!.clientHeight
      camera.updateProjectionMatrix()
      enquadrar()
    }
    const observador = new ResizeObserver(medir)
    observador.observe(caixa)

    cenaRef.current = {
      trocar(nova, tipo, equipamentos) {
        if (vitrine) cena.remove(vitrine.grupo)
        vitrine = nova
        nova.atualizar(0)
        cena.add(nova.grupo)
        enquadrar()
        ossos = partesDaPeca(tipo).map(({ parte }) => nova.grupo.getObjectByName(ossoDaParte(tipo, parte)))
        for (const antigo of expositores) if (antigo) expositor.cena.remove(antigo)
        expositores = equipamentos.map((equipamento) => (equipamento ? noSuporte(equipamento) : null))
        for (const novo of expositores) if (novo) expositor.cena.add(novo)
      },
    }

    const relogio = new THREE.Clock()
    const ponto = new THREE.Vector3()
    const naTela = new THREE.Vector3()
    const desenhaAgora = ritmoDoPainel()
    let quadro = 0
    function animar() {
      quadro = requestAnimationFrame(animar)
      if (!vitrine || !desenhaAgora(caixa!)) return
      vitrine.atualizar(Math.min(relogio.getDelta(), 0.1))
      vitrine.grupo.rotation.y = giroRef.current
      const largura = caixa!.clientWidth
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, largura, caixa!.clientHeight)
      renderer.setClearColor(0x000000, 0)
      renderer.render(cena, camera)

      // os traços saem da parte e chegam no quadrado; dentro do quadrado, o equipamento sozinho, girando
      renderer.setScissorTest(true)
      renderer.setClearColor(0x2a1c10, 1)
      const tracos = tracosRef.current?.children
      const giroDoExpositor = performance.now() / 1400
      ossos.forEach((osso, i) => {
        const quadrado = quadradosRef.current[i]
        if (!quadrado || !osso) return
        osso.getWorldPosition(ponto)
        naTela.copy(ponto).project(camera)
        const traco = tracos?.[i] as SVGLineElement | undefined
        if (traco) {
          const naEsquerda = quadrado.offsetLeft < largura / 2
          traco.setAttribute('x1', String(naEsquerda ? quadrado.offsetLeft + quadrado.offsetWidth : quadrado.offsetLeft))
          traco.setAttribute('y1', String(quadrado.offsetTop + LADO_DO_QUADRADO / 2))
          traco.setAttribute('x2', String(((naTela.x + 1) / 2) * largura))
          traco.setAttribute('y2', String(((1 - naTela.y) / 2) * caixa!.clientHeight))
        }
        const equipamento = expositores[i]
        if (!equipamento) return
        const x = quadrado.offsetLeft + (quadrado.offsetWidth - LADO_DO_QUADRADO) / 2 + 2
        const y = caixa!.clientHeight - quadrado.offsetTop - LADO_DO_QUADRADO + 2
        const lado = LADO_DO_QUADRADO - 4
        equipamento.rotation.y = giroDoExpositor
        desenharNoExpositor(renderer, expositor, equipamento, expositores.filter((e): e is THREE.Group => e !== null), [x, y, lado, lado])
      })
      renderer.setScissorTest(false)
    }
    animar()

    return () => {
      cancelAnimationFrame(quadro)
      observador.disconnect()
      cenaRef.current = null
      reflexo.desligar()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [])

  // troca a peça quando muda a escolha; enquanto os modelos não chegam, tenta de novo
  const assinatura = JSON.stringify(escolhas)
  useEffect(() => {
    let tentativa = 0
    function montar() {
      const vestido = JSON.parse(assinatura) as Record<string, string>
      const vitrine = montarVitrine(peca, vestido, cor)
      if (!vitrine) {
        tentativa = window.setTimeout(montar, 400)
        return
      }
      const equipamentos = partesDaPeca(peca).map((parte) => {
        const escolha = vestido[parte.parte] ?? parte.opcoes[0]
        return temAlgoVestido(parte, escolha) ? montarExpositor(peca, parte.parte, escolha, cor) : null
      })
      cenaRef.current?.trocar(vitrine, peca, equipamentos)
      setCarregando(false)
    }
    montar()
    return () => window.clearTimeout(tentativa)
  }, [peca, assinatura, montarVitrine, montarExpositor, cor])

  function arrastar(e: PointerEvent<HTMLDivElement>) {
    if (arrasteRef.current === null) return
    giroRef.current += (e.clientX - arrasteRef.current) * 0.012
    arrasteRef.current = e.clientX
  }

  const naColuna = (lado: 'esquerda' | 'direita') => partes.filter((_, i) => ladoDoQuadrado(i) === lado)
  const posicao = (indice: number) => {
    const lado = ladoDoQuadrado(indice)
    const coluna = naColuna(lado)
    const espaco = (alturaDaVitrine(peca) - 22) / coluna.length
    return { top: 6 + espaco * coluna.indexOf(partes[indice]) + (espaco - LADO_DO_QUADRADO - 14) / 2, [lado === 'esquerda' ? 'left' : 'right']: 6 }
  }

  return (
    <div
      ref={caixaRef}
      className="relative cursor-grab overflow-hidden rounded-xl bg-[radial-gradient(ellipse_at_center,#3a2614_0%,#1c120a_75%)] active:cursor-grabbing"
      style={{ height: alturaDaVitrine(peca) }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return
        arrasteRef.current = e.clientX
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={arrastar}
      onPointerUp={() => (arrasteRef.current = null)}
      onPointerCancel={() => (arrasteRef.current = null)}
      data-vitrine={peca}
    >
      <svg ref={tracosRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
        {partes.map(({ parte }) => (
          <line key={parte} stroke={parte === selecionada ? '#e6c675' : '#c9a24a'} strokeOpacity={parte === selecionada ? 0.95 : 0.55} strokeWidth={parte === selecionada ? 1.6 : 1} />
        ))}
      </svg>
      {partes.map((parte, i) => {
        const escolha = escolhas[parte.parte] ?? parte.opcoes[0]
        const vestido = temAlgoVestido(parte, escolha)
        return (
          <button
            key={parte.parte}
            ref={(el) => {
              quadradosRef.current[i] = el
            }}
            type="button"
            onClick={() => onSelecionar(parte.parte)}
            aria-pressed={parte.parte === selecionada}
            aria-label={`${rotuloDaParte(t, peca, parte.parte)}: ${vestido ? t(`personalizacao.opcao.${escolha}` as ChaveTexto) : t('personalizacao.vazio')}`}
            className="absolute flex w-[4.5rem] flex-col items-center"
            style={posicao(i)}
            data-caixa={parte.parte}
          >
            <span
              className={`flex items-center justify-center rounded-md border-2 ${parte.parte === selecionada ? 'border-[#e6c675]' : 'border-[#c9a24a]/60'} ${vestido ? '' : 'bg-[#1c120a]/80'}`}
              style={{ width: LADO_DO_QUADRADO, height: LADO_DO_QUADRADO }}
            >
              {!vestido && <span className="text-[0.6rem] text-[#8f7a58]">{t('personalizacao.vazio')}</span>}
            </span>
            <span className="mt-0.5 max-w-full truncate text-[0.6rem] font-semibold text-[#c9b48a]">{rotuloDoQuadrado(t, peca, parte.parte)}</span>
          </button>
        )
      })}
      {carregando && <p className="absolute inset-0 flex items-center justify-center text-xs text-[#c9b48a]">{t('personalizacao.carregando')}</p>}
      <p className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center text-[0.6rem] text-[#c9b48a]">{t('personalizacao.girar')}</p>
    </div>
  )
}

export function PainelPersonalizacao({
  t,
  montarVitrine,
  montarExpositor,
}: {
  t: Traduzir
  montarVitrine: MontarVitrine
  /** O equipamento sozinho, fora da peça, pro expositor de cada quadrado. */
  montarExpositor: MontarExpositor
}) {
  const personalizacao = usePersonalizacao()
  const corDaVitrine = useCorDaVitrine()
  const [peca, setPeca] = useState<Peca>('p')
  const [selecionada, setSelecionada] = useState('cabeca')
  const [erro, setErro] = useState(false)
  const parte = partesDaPeca(peca).find((p) => p.parte === selecionada) ?? partesDaPeca(peca)[0]
  const atual = escolhaDaParte(personalizacao.escolhas, peca, parte)
  const parteDaArma = partesDaPeca(peca).find((p) => p.parte === 'arma')
  // a habilidade da peça (a equipada, ou a primeira à venda) e, se ela pede uma arma, se essa arma está na mão
  const habilidadeMostrada = parte.parte === 'golpe' ? (atual !== 'nenhuma' ? atual : parte.opcoes.find((opcao) => opcao !== 'nenhuma')) : undefined
  const armaDaHabilidade = habilidadeMostrada ? HABILIDADES[habilidadeMostrada]?.arma : undefined
  const faltaAArma = atual !== 'nenhuma' && !!armaDaHabilidade && (!parteDaArma || escolhaDaParte(personalizacao.escolhas, peca, parteDaArma) !== armaDaHabilidade.opcao)
  const ehHabilidade = parte.parte === 'golpe'
  /** Os botões das opções de uma parte (um bloco de habilidade é uma parte). */
  const opcoesDaParte = (daParte: ParteDaPeca) => {
    const escolhida = escolhaDaParte(personalizacao.escolhas, peca, daParte)
    return daParte.opcoes.map((opcao) => {
      const liberada = opcaoLiberada(personalizacao, peca, daParte.parte, opcao)
      const acesso = acessoDaOpcao(peca, daParte.parte, opcao)
      const conquista = acesso.tipo !== 'livre' && acesso.conquista ? CONQUISTAS.find((c) => c.id === acesso.conquista) : undefined
      // a habilidade que já está noutro bloco: escolher aqui muda ela de bloco
      const emOutroBloco =
        numeroDoBloco(daParte.parte) > 0 && opcao !== 'nenhuma'
          ? BLOCOS_DE_HABILIDADE.find((outro) => outro !== daParte.parte && personalizacao.escolhas[peca]?.[outro] === opcao)
          : undefined
      return (
        <button
          key={opcao}
          type="button"
          role="radio"
          aria-checked={escolhida === opcao}
          disabled={!liberada}
          onClick={() => {
            setErro(false)
            escolherOpcao(peca, daParte, opcao).catch(() => setErro(true))
          }}
          className={`rounded-lg border px-2.5 py-2 text-left transition disabled:cursor-not-allowed ${
            escolhida === opcao ? 'border-[#e6c675] bg-[#c9a24a] text-[#1c120a]' : 'border-[#c9a24a]/40 text-[#f5e6c8] enabled:hover:bg-[#3a2614]'
          }`}
        >
          <span className={`block text-xs font-semibold ${liberada ? '' : 'opacity-60'}`}>
            {liberada ? '' : '🔒 '}
            {t(`personalizacao.opcao.${opcao}` as ChaveTexto)}
          </span>
          {emOutroBloco && <span className="mt-0.5 block text-[0.6rem] leading-snug opacity-80">{t('personalizacao.noBloco', { n: numeroDoBloco(emOutroBloco) })}</span>}
          {!liberada && personalizacao.conta && acesso.tipo !== 'livre' && (
            <span className="mt-0.5 block text-[0.6rem] leading-snug text-[#c9b48a]">
              {acesso.tipo === 'loja'
                ? conquista
                  ? t('personalizacao.naLojaOuConquista', { preco: acesso.preco, conquista: nomeDaConquista(t, conquista) })
                  : t('personalizacao.naLoja', { preco: acesso.preco })
                : conquista && t('personalizacao.pelaConquista', { conquista: nomeDaConquista(t, conquista) })}
            </span>
          )}
        </button>
      )
    })
  }
  // quantas habilidades a peça leva pra captura: com duas ou mais, quem joga escolhe na hora
  const equipadas = new Set(BLOCOS_DE_HABILIDADE.map((bloco) => personalizacao.escolhas[peca]?.[bloco]).filter((id) => id && id !== 'nenhuma')).size

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label={t('menu.personalizacao')} className="grid grid-cols-6 gap-1">
        {PECAS.map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={peca === p}
            onClick={() => setPeca(p)}
            className={`truncate rounded-lg border px-1 py-1.5 text-[0.7rem] font-semibold transition ${peca === p ? 'border-[#e6c675] bg-[#c9a24a] text-[#1c120a]' : 'border-[#c9a24a]/40 text-[#f5e6c8] hover:bg-[#3a2614]'}`}
          >
            {t(`personalizacao.peca.${p}` as ChaveTexto)}
          </button>
        ))}
      </div>

      <SeletorDeCor t={t} />

      <Vitrine
        t={t}
        peca={peca}
        escolhas={personalizacao.escolhas[peca] ?? {}}
        selecionada={parte.parte}
        onSelecionar={setSelecionada}
        montarVitrine={montarVitrine}
        montarExpositor={montarExpositor}
        cor={corDaVitrine}
      />

      {!personalizacao.conta && <p className="text-xs text-[#c9b48a]">🔒 {t('personalizacao.entrar')}</p>}
      {erro && (
        <p role="alert" className="text-xs font-medium text-[#ffb4a8]">
          {t('conta.erroConexao')}
        </p>
      )}

      {!ehHabilidade && (
        <div className="space-y-2" data-opcoes={parte.parte}>
          <p className="text-sm font-medium">{rotuloDaParte(t, peca, parte.parte)}</p>
          <div role="radiogroup" aria-label={rotuloDaParte(t, peca, parte.parte)} className="grid grid-cols-2 gap-2">
            {opcoesDaParte(parte)}
          </div>
        </div>
      )}
      {ehHabilidade && (
        // os três blocos de habilidade: o 1º grátis, o 2º e o 3º liberados na Loja (só existem se a peça tiver
        // habilidades pra eles). Com duas ou mais equipadas, quem joga escolhe qual usar na hora da captura
        <div className="space-y-2" data-blocos-de-habilidade>
          <p className="text-sm font-medium">{rotuloDaParte(t, peca, parte.parte)}</p>
          {BLOCOS_DE_HABILIDADE.map((bloco, i) => {
            const numero = i + 1
            const daParte: ParteDaPeca = { parte: bloco, opcoes: parte.opcoes }
            const existe = numero <= Math.max(1, habilidadesDaPeca(peca).length)
            const aberto = existe && blocoLiberado(personalizacao, peca, numero)
            return (
              <div key={bloco} className="space-y-1.5 rounded-lg border border-[#c9a24a]/30 bg-[#2a1c10]/60 p-2" data-bloco={numero} data-opcoes={bloco}>
                <p className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span>
                    {aberto ? '' : '🔒 '}
                    {t('personalizacao.bloco', { n: numero })}
                  </span>
                  {numero === 1 && <span className="text-[0.65rem] font-normal text-[#9fe0a8]">{t('personalizacao.blocoGratis')}</span>}
                </p>
                {aberto ? (
                  <div role="radiogroup" aria-label={t('personalizacao.bloco', { n: numero })} className="grid grid-cols-2 gap-2">
                    {opcoesDaParte(daParte)}
                  </div>
                ) : (
                  <p className="text-[0.65rem] leading-snug text-[#c9b48a]" data-bloco-trancado>
                    {existe ? t('personalizacao.blocoNaLoja', { preco: PRECO_DO_BLOCO[numero] }) : t('personalizacao.blocoEmBreve', { n: numero })}
                  </p>
                )}
              </div>
            )
          })}
          {equipadas > 1 && <p className="text-[0.65rem] leading-snug text-[#9fe0a8]">{t('personalizacao.escolheNaCaptura')}</p>}
        </div>
      )}
      <div className="space-y-2">
        {ehHabilidade && (
          // o que a habilidade da peça faz. O retalhamento é da katana: sem ela na mão, a habilidade fica guardada
          <p className="text-[0.65rem] leading-snug text-[#c9b48a]" data-dica-habilidade>
            {habilidadeMostrada && t(textoDoQueFaz(habilidadeMostrada))}
            {faltaAArma && armaDaHabilidade && (
              <span className="mt-0.5 block font-semibold text-[#ffcf8a]">⚠ {t(armaDaHabilidade.aviso)}</span>
            )}
          </p>
        )}
      </div>
    </div>
  )
}
