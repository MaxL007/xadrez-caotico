import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { reflexoDoAmbiente } from './cena/reflexoDoAmbiente'
import type { Traduzir } from '../textos/idiomas'
import { desenhoDosPaineis } from '../jogo/configXadrez'
import { Oticoin } from '../telas/ElementosDoJogador'
import { PARTIDAS_POR_DUPLA_POR_DIA, variacaoNaTela, type RatingNoFim } from '../jogo/rating'
import type { NivelNoFim } from '../jogo/nivelContraMaquina'

// O fim da partida no centro da tela. Na vitória, uma taça 3D com "Vitória" embaixo; na derrota e no empate, só a
// palavra. A taça tem renderizador próprio, na resolução da tela e com fundo transparente: não mexe na qualidade do
// tabuleiro (que pode estar na baixa) e o tabuleiro, com as peças comemorando, continua à vista em volta.

export type FimDaPartida = 'venceu' | 'perdeu' | 'desistiu' | 'empate'

/** O contorno da taça, de baixo pra cima por fora e de volta por dentro, torneado em volta do eixo. */
const CONTORNO_DA_TACA = [
  [0, 0.02],
  [0.07, 0.03],
  [0.16, 0.1],
  [0.25, 0.24],
  [0.3, 0.4],
  [0.32, 0.56],
  [0.335, 0.62],
  [0.31, 0.62],
  [0.295, 0.56],
  [0.275, 0.41],
  [0.22, 0.26],
  [0.14, 0.15],
  [0, 0.12],
].map(([x, y]) => new THREE.Vector2(x, y))

function montarTaca(): { taca: THREE.Group; materiais: THREE.Material[]; geometrias: THREE.BufferGeometry[] } {
  const ouro = new THREE.MeshStandardMaterial({ color: 0xe8b93a, metalness: 1, roughness: 0.22, side: THREE.DoubleSide })
  const ouroEscuro = new THREE.MeshStandardMaterial({ color: 0xb4851f, metalness: 1, roughness: 0.32 })
  const madeira = new THREE.MeshStandardMaterial({ color: 0x3a2414, metalness: 0.05, roughness: 0.6 })
  const geometrias: THREE.BufferGeometry[] = []
  const taca = new THREE.Group()
  const pecaDe = (geometria: THREE.BufferGeometry, material: THREE.Material, y: number) => {
    geometrias.push(geometria)
    const malha = new THREE.Mesh(geometria, material)
    malha.position.y = y
    taca.add(malha)
    return malha
  }
  // o copo
  pecaDe(new THREE.LatheGeometry(CONTORNO_DA_TACA, 64), ouro, 0.18)
  // as alças, uma de cada lado
  for (const lado of [1, -1]) {
    const alca = pecaDe(new THREE.TorusGeometry(0.12, 0.022, 12, 32, Math.PI * 1.15), ouro, 0.6)
    alca.position.x = lado * 0.3
    alca.rotation.z = lado === 1 ? -Math.PI * 0.55 : Math.PI * 0.45
  }
  // haste, nó e base
  pecaDe(new THREE.CylinderGeometry(0.035, 0.055, 0.2, 24), ouro, 0.09)
  pecaDe(new THREE.SphereGeometry(0.06, 24, 16), ouroEscuro, 0.12)
  pecaDe(new THREE.CylinderGeometry(0.16, 0.2, 0.05, 48), ouro, -0.02)
  // o pedestal de madeira, com uma faixa dourada
  pecaDe(new THREE.CylinderGeometry(0.22, 0.24, 0.14, 48), madeira, -0.12)
  pecaDe(new THREE.TorusGeometry(0.232, 0.008, 8, 64), ouroEscuro, -0.12).rotation.x = Math.PI / 2
  return { taca, materiais: [ouro, ouroEscuro, madeira], geometrias }
}

/** A taça girando devagar, num canvas transparente do tamanho dado. */
function Taca3D({ tamanho }: { tamanho: number }) {
  const caixaRef = useRef<HTMLDivElement>(null)
  const [semWebgl, setSemWebgl] = useState(false)

  useEffect(() => {
    const caixa = caixaRef.current
    if (!caixa) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: desenhoDosPaineis().antialias, alpha: true })
    } catch {
      setSemWebgl(true)
      return
    }
    // a resolução da tela (até 2x): a taça fica nítida mesmo com o tabuleiro na qualidade baixa
    renderer.setPixelRatio(desenhoDosPaineis().resolucao)
    renderer.setSize(tamanho, tamanho)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.setClearColor(0x000000, 0)
    caixa.append(renderer.domElement)

    const cena = new THREE.Scene()
    // o reflexo é refeito quando o celular devolve o contexto gráfico (reflexoDoAmbiente.ts)
    const reflexo = reflexoDoAmbiente(renderer, cena)
    cena.environmentIntensity = 0.9
    cena.add(new THREE.HemisphereLight(0xfff6e6, 0x3a2a1a, 0.8))
    const luz = new THREE.DirectionalLight(0xfff1dc, 2.6)
    luz.position.set(1.5, 2.5, 2.5)
    cena.add(luz)
    const contraluz = new THREE.DirectionalLight(0xffd27a, 1.4)
    contraluz.position.set(-2, 1, -2)
    cena.add(contraluz)

    const { taca, materiais, geometrias } = montarTaca()
    cena.add(taca)
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20)
    camera.position.set(0, 0.62, 2.55)
    camera.lookAt(0, 0.3, 0)

    const inicio = performance.now()
    let quadro = 0
    const animar = () => {
      quadro = requestAnimationFrame(animar)
      const segundos = (performance.now() - inicio) / 1000
      // entra crescendo, depois gira devagar e flutua de leve
      const entrada = Math.min(1, segundos / 0.6)
      taca.scale.setScalar(1 - (1 - entrada) ** 3)
      taca.rotation.y = segundos * 0.8
      taca.position.y = Math.sin(segundos * 1.6) * 0.015
      renderer.render(cena, camera)
    }
    animar()

    return () => {
      cancelAnimationFrame(quadro)
      geometrias.forEach((g) => g.dispose())
      materiais.forEach((m) => m.dispose())
      reflexo.desligar()
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }
  }, [tamanho])

  return (
    <div ref={caixaRef} style={{ width: tamanho, height: tamanho }} className="flex items-center justify-center" data-taca>
      {semWebgl && (
        <span aria-hidden className="text-7xl">
          🏆
        </span>
      )}
    </div>
  )
}

/** Nos testes sem desenho 3D, a taça vira o emoji: o que importa ali é a lógica. */
const semDesenho = () => import.meta.env.DEV && (window as unknown as { __semDesenho?: boolean }).__semDesenho === true

export function ResultadoDaPartida({
  t,
  fim,
  detalhe,
  premio = 0,
  aReceber = false,
  semPremio = null,
  rating = null,
  nivel = null,
  onNovoJogo,
  onFechar,
  onCompartilhar,
}: {
  t: Traduzir
  fim: FimDaPartida
  detalhe: string
  /** Óticoins da vitória contra a máquina (pela dificuldade); 0 nas outras. */
  premio?: number
  /** Sem internet agora: o prêmio entra quando ela voltar. */
  aReceber?: boolean
  /** A vitória não paga: as recompensas da hora já foram usadas, e voltam a pagar em `liberaEm` (hora deste aparelho);
   * ou a partida começou sem o servidor saber (`semBilhete`). */
  semPremio?: { limite: number; liberaEm: number } | { semBilhete: true } | null
  /** Na partida ranqueada, o que ela fez com o rating de quem joga (a cor dele). */
  rating?: { fim: RatingNoFim; cor: 'w' | 'b' } | null
  /** Contra a máquina, o que a partida fez com o nível contra ela (ou que não contou, com a Dica ou o Desfazer). */
  nivel?: NivelNoFim | null
  onNovoJogo: () => void
  onFechar: () => void
  /** As imagens do fim pra compartilhar (compartilhar/CompartilharPartida.tsx). */
  onCompartilhar?: () => void
}) {
  const venceu = fim === 'venceu'
  // a taça cabe no meio da tela sem cobrir o tabuleiro inteiro
  const [tamanho] = useState(() => Math.round(Math.min(240, Math.max(150, Math.min(window.innerWidth, window.innerHeight) * 0.42))))
  const titulo = t(venceu ? 'resultado.vitoria' : fim === 'empate' ? 'resultado.empate' : 'resultado.derrota')
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center p-4" role="status" data-resultado={fim}>
      <div className="pointer-events-auto relative flex flex-col items-center">
        {/* um brilho suave atrás, pra taça e a palavra se lerem sobre o tabuleiro */}
        <div aria-hidden className="absolute inset-[-12%] -z-10 rounded-full bg-[radial-gradient(circle,rgba(28,18,10,0.78)_0%,rgba(28,18,10,0.45)_45%,rgba(28,18,10,0)_72%)]" />
        <button
          type="button"
          aria-label={t('resultado.fechar')}
          onClick={onFechar}
          className="absolute right-0 top-0 rounded-full bg-[#1c120a]/80 px-2.5 py-1 text-sm font-semibold text-[#f5e6c8] hover:bg-[#3a2614]"
        >
          ✕
        </button>
        {venceu &&
          (semDesenho() ? (
            <span aria-hidden className="text-7xl" data-taca>
              🏆
            </span>
          ) : (
            <Taca3D tamanho={tamanho} />
          ))}
        <p
          className={`font-display font-extrabold tracking-wide [text-shadow:0_3px_12px_rgba(0,0,0,0.85)] ${
            venceu ? '-mt-2 text-5xl text-[#f2c94c]' : 'text-4xl text-[#f5e6c8]'
          }`}
        >
          {titulo}
        </p>
        {premio > 0 && (
          <p className="mt-1 flex items-center gap-1.5 rounded-full bg-[#1c120a]/80 px-3 py-1 text-sm font-bold text-[#f2c94c] shadow" data-premio>
            <Oticoin tamanho={22} girando />
            {t(aReceber ? 'resultado.premioAReceber' : 'resultado.premio', { n: premio })}
          </p>
        )}
        {semPremio && (
          <p className="mt-1 max-w-[18rem] rounded-xl bg-[#1c120a]/80 px-3 py-1 text-center text-xs font-semibold text-[#e6c675] shadow" data-sem-premio>
            {'semBilhete' in semPremio
              ? t('resultado.semBilhete')
              : t('resultado.semPremio', {
                  limite: semPremio.limite,
                  hora: new Date(semPremio.liberaEm).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                })}
          </p>
        )}
        {rating && <RatingNoResultado t={t} fim={rating.fim} cor={rating.cor} />}
        {nivel && <NivelNoResultado t={t} nivel={nivel} />}
        <p className="mt-1 max-w-[18rem] text-center text-xs font-medium text-[#f5e6c8] [text-shadow:0_2px_8px_rgba(0,0,0,0.9)]">{detalhe}</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={onNovoJogo}
            className="rounded-xl border border-[#e6c675] bg-[#c9a24a] px-5 py-2 font-display text-sm font-semibold text-[#1c120a] shadow-lg transition hover:bg-[#e6c675]"
          >
            {t('menu.novoJogo')}
          </button>
          {onCompartilhar && (
            <button
              type="button"
              onClick={onCompartilhar}
              className="flex items-center gap-1.5 rounded-xl border border-[#e6c675] bg-[#1c120a]/85 px-4 py-2 font-display text-sm font-semibold text-[#e6c675] shadow-lg transition hover:bg-[#3a2614]"
              data-compartilhar
            >
              <IconeDeCompartilhar />
              {t('compartilhar.botao')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** O ícone de compartilhar: três pontos ligados. */
export function IconeDeCompartilhar() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="2.6" />
      <circle cx="6" cy="12" r="2.6" />
      <circle cx="18" cy="19" r="2.6" />
      <path d="M8.3 10.8l7.4-4.4M8.3 13.2l7.4 4.4" />
    </svg>
  )
}

/** O rating depois da ranqueada: de quanto a quanto (verde se subiu, vermelho se desceu), ou por que não contou. */
function RatingNoResultado({ t, fim, cor }: { t: Traduzir; fim: RatingNoFim; cor: 'w' | 'b' }) {
  const variacao = fim.contou ? fim.variacao[cor] : 0
  const tom = !fim.contou || variacao === 0 ? 'text-[#e6c675]' : variacao > 0 ? 'text-emerald-300' : 'text-rose-300'
  return (
    <p
      className={`mt-1 max-w-[18rem] rounded-xl bg-[#1c120a]/80 px-3 py-1 text-center text-xs font-bold shadow ${tom}`}
      data-rating-no-fim={fim.contou ? variacaoNaTela(variacao) : fim.porque}
    >
      {fim.contou
        ? t('rating.mudou', { antes: fim.antes[cor], depois: fim.antes[cor] + variacao, variacao: variacaoNaTela(variacao) })
        : fim.porque === 'poucos-lances'
          ? t('rating.poucosLances')
          : t('rating.mesmaDupla', { n: PARTIDAS_POR_DUPLA_POR_DIA })}
    </p>
  )
}

/** O nível contra a máquina depois da partida: de quanto a quanto (verde se subiu, vermelho se desceu), ou que a
 * partida com a Dica ou o Desfazer não conta. */
function NivelNoResultado({ t, nivel }: { t: Traduzir; nivel: NivelNoFim }) {
  if ('naoConta' in nivel) {
    return (
      <p className="mt-1 max-w-[18rem] rounded-xl bg-[#1c120a]/80 px-3 py-1 text-center text-xs font-semibold text-[#c9b48a] shadow" data-nivel-no-fim="ajuda">
        {t('nivelMaquina.comAjuda')}
      </p>
    )
  }
  const variacao = nivel.depois - nivel.antes
  const tom = variacao > 0 ? 'text-emerald-300' : variacao < 0 ? 'text-rose-300' : 'text-[#e6c675]'
  return (
    <p className={`mt-1 max-w-[18rem] rounded-xl bg-[#1c120a]/80 px-3 py-1 text-center text-xs font-bold shadow ${tom}`} data-nivel-no-fim={variacaoNaTela(variacao)}>
      {t('nivelMaquina.mudou', { antes: nivel.antes, depois: nivel.depois, variacao: variacaoNaTela(variacao) })}
    </p>
  )
}
