import { tocarSom } from '../../som/sons'
import { ouvirImpactos } from '../../tabuleiro/sensacao/golpeQuePesa'
import type { Gravador, Legenda } from './gravador'
import type { Tomada } from './roteiro'
import type { ControleDaPropaganda } from './tipos'

// O diretor do vídeo de propaganda: ensaia as tomadas e depois grava cada uma no tabuleiro de verdade.
//
// A janela de cada captura é em volta do golpe que decide, e ele só se sabe quando acontece: o ensaio roda cada
// captura inteira, sem gravar, e mede quanto depois do começo do lance cai o último impacto (o relógio do jogo anda
// no tempo de verdade, então a mesma captura cai no mesmo instante da próxima vez). O ensaio também prepara o que cada
// habilidade desenha pela primeira vez, pra gravação não engasgar.

const esperar = (ms: number) => new Promise<void>((pronto) => window.setTimeout(pronto, Math.max(0, ms)))

/** O tempo máximo de uma captura no ensaio (o Coliseu, o mais longo, leva uns 20 s). */
const LIMITE_DA_CENA_MS = 45_000
/** O tempo máximo pro lance começar depois de montar a cena (a câmera gira até o lado dela antes). */
const LIMITE_PRA_COMECAR_MS = 15_000

/** Só no desenvolvimento: onde o diretor está, pro script que fotografa o vídeo (testes/fotos-propaganda.mjs). */
interface EstadoParaOsTestes {
  etapa: 'ensaio' | 'gravando' | 'entre'
  tomada: number
  id: string
  /** Gravando: o começo e o fim da janela (performance.now). */
  comeco: number
  fim: number
  ancoras: Record<string, number>
}
function marcar(estado: Partial<EstadoParaOsTestes>) {
  if (!import.meta.env.DEV) return
  const w = window as unknown as { __propagandaEstado?: EstadoParaOsTestes }
  w.__propagandaEstado = { ...(w.__propagandaEstado ?? { etapa: 'entre', tomada: -1, id: '', comeco: 0, fim: 0, ancoras: {} }), ...estado }
}

export interface Andamento {
  etapa: 'ensaio' | 'gravando'
  tomada: number
  total: number
}

/** Monta a cena e espera o lance (ou o foco) começar: o instante do começo, ou null se não começou. */
function comecarCena(controle: ControleDaPropaganda, tomada: Tomada, aoTerminar: () => void = () => {}): Promise<number | null> {
  return new Promise((pronto) => {
    const limite = window.setTimeout(() => pronto(null), LIMITE_PRA_COMECAR_MS)
    controle.cena(
      tomada.cena,
      () => {
        window.clearTimeout(limite)
        pronto(performance.now())
      },
      aoTerminar,
    )
  })
}

/** O ensaio: cada tomada inteira, sem gravar. Devolve, pra cada captura, quantos ms depois do começo cai o último
 * impacto. */
export async function ensaiar(controle: ControleDaPropaganda, tomadas: Tomada[], aoAndar: (andamento: Andamento) => void, cancelado: () => boolean): Promise<Map<string, number>> {
  const ancoras = new Map<string, number>()
  for (const [i, tomada] of tomadas.entries()) {
    if (cancelado()) break
    aoAndar({ etapa: 'ensaio', tomada: i, total: tomadas.length })
    marcar({ etapa: 'ensaio', tomada: i, id: tomada.id })
    const impactos: number[] = []
    let fim: number | null = null
    let terminou: () => void = () => {}
    const acabou = new Promise<void>((pronto) => (terminou = pronto))
    ouvirImpactos(() => impactos.push(performance.now()))
    const inicio = await comecarCena(controle, tomada, () => {
      fim = performance.now()
      terminou()
    })
    if (inicio !== null) {
      // a tomada do começo do lance só precisa da janela; a da captura, até o fim (o último impacto só se sabe no fim)
      const ate = tomada.janela.ancora === 'inicio' ? esperar(tomada.janela.ate + 300) : Promise.race([acabou, esperar(LIMITE_DA_CENA_MS)])
      await ate
    }
    ouvirImpactos(null)
    controle.encerrar(false)
    if (inicio !== null && tomada.janela.ancora === 'impacto') {
      const depois = impactos.filter((t) => t >= inicio)
      const ultimo = depois[depois.length - 1]
      // sem impacto medido (não devia acontecer), um pouco antes do fim do lance
      ancoras.set(tomada.id, ultimo !== undefined ? ultimo - inicio : ((fim ?? inicio + 6000) as number) - inicio - 600)
      marcar({ ancoras: Object.fromEntries(ancoras) })
    }
    await esperar(300)
  }
  return ancoras
}

/** Grava as tomadas, uma depois da outra, com a gravação pausada entre elas. Devolve o vídeo. */
export async function gravar(
  controle: ControleDaPropaganda,
  gravador: Gravador,
  tomadas: Tomada[],
  ancoras: Map<string, number>,
  legendaDa: (tomada: Tomada) => Legenda,
  aoAndar: (andamento: Andamento) => void,
  cancelado: () => boolean,
): Promise<{ video: Blob; extensao: 'mp4' | 'webm' } | null> {
  let gravouAlguma = false
  for (const [i, tomada] of tomadas.entries()) {
    if (cancelado()) break
    aoAndar({ etapa: 'gravando', tomada: i, total: tomadas.length })
    const ancora = tomada.janela.ancora === 'impacto' ? (ancoras.get(tomada.id) ?? null) : 0
    if (ancora === null) continue
    const de = tomada.janela.ancora === 'impacto' ? ancora - tomada.janela.de : tomada.janela.de
    const ate = tomada.janela.ancora === 'impacto' ? ancora + tomada.janela.ate : tomada.janela.ate
    const inicio = await comecarCena(controle, tomada)
    if (inicio === null) {
      controle.encerrar(false)
      continue
    }
    await esperar(inicio + de - performance.now())
    if (cancelado()) break
    gravador.legenda(legendaDa(tomada))
    const comeco = performance.now()
    gravador.telaFinal(tomada.telaFinal !== undefined ? comeco + tomada.telaFinal : null)
    // a tela final entra com as batidas e as trompas do começo da partida
    const somDoFim = tomada.telaFinal !== undefined ? window.setTimeout(() => tocarSom('propaganda:fim'), tomada.telaFinal) : undefined
    gravador.continuar()
    gravouAlguma = true
    marcar({ etapa: 'gravando', tomada: i, id: tomada.id, comeco, fim: inicio + ate })
    await esperar(inicio + ate - performance.now())
    window.clearTimeout(somDoFim)
    await gravador.pausar()
    marcar({ etapa: 'entre' })
    controle.encerrar(false)
    await esperar(250)
  }
  gravador.legenda(null)
  gravador.telaFinal(null)
  if (!gravouAlguma || cancelado()) return null
  return gravador.terminar()
}
