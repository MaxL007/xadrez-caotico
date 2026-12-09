import { registrarErro } from '../../app/registroDeErros'

// A imagem parada (bug visto pelo usuário, 8/12: numa blitz contra a máquina a tela travou e o relógio continuou
// contando). Nada deu erro no jogo: o relógio contava pelo relógio do aparelho, e a imagem pode parar sem o resto da
// página parar (a placa de vídeo do celular engasgada, o contexto gráfico perdido e não devolvido). Por isso:
// - o tempo de tela é a soma dos quadros desenhados de verdade, e o relógio de quem joga anda por ele: com a imagem
//   parada, o tempo dele não corre. Um quadro que levou mais de `QUADRO_PARADO_MS` não conta (a imagem ficou parada
//   esse tempo todo), nem os desenhados com o contexto perdido (o three.js não desenha nada);
// - a vigia, a cada segundo com a página à vista, olha a imagem parada há mais de `IMAGEM_PARADA_MS`, o contexto perdido
//   há esse tempo e o lance que não termina há `LANCE_PRESO_MS`. O tabuleiro mostra o aviso com o Recarregar (a
//   partida e o relógio estão salvos), e cada caso vai uma vez pro registro de erros, pra se saber o que foi.

export const QUADRO_PARADO_MS = 1000
export const IMAGEM_PARADA_MS = 3000
/** Nenhum lance de verdade passa disso (a ascensão com o cavalo, a mais longa, leva uns 10 s). */
export const LANCE_PRESO_MS = 30_000

/** O que está parado: a imagem (sem quadros), a placa (contexto perdido) ou um lance que não termina. */
export type Parada = 'imagem' | 'placa' | 'lance'
const NOME_DA_PARADA: Record<Parada, string> = { imagem: 'imagem parada', placa: 'placa de vídeo perdida', lance: 'lance preso' }

export interface VigiaDaTela {
  /** O tempo de tela, em ms: só cresce. */
  tempoDeTela: () => number
  /** Um quadro desenhado, `intervalo` ms depois do anterior. */
  quadro: (intervalo: number) => void
  perdeuAPlaca: () => void
  voltouAPlaca: () => void
  /** A página voltou a ficar à vista: a imagem parada conta daqui (escondida, ela para mesmo). */
  ficouVisivel: () => void
  /** A cada segundo: o que está parado agora (null se nada). `detalhes` vai pro registro, na primeira vez de cada caso. */
  vigiar: (visivel: boolean, lancesEmAndamento: number, detalhes: () => string) => Parada | null
}

export function criarVigiaDaTela(relogio: () => number = () => performance.now()): VigiaDaTela {
  let tempo = 0
  let ultimoQuadro = relogio()
  let visivelDesde = relogio()
  let placaPerdidaDesde: number | null = null
  let ultimaVigia = relogio()
  let lancePresoMs = 0
  const registrados = new Set<Parada>()
  return {
    tempoDeTela: () => tempo,
    quadro(intervalo) {
      if (placaPerdidaDesde === null && intervalo > 0 && intervalo <= QUADRO_PARADO_MS) tempo += intervalo
      ultimoQuadro = relogio()
    },
    perdeuAPlaca() {
      placaPerdidaDesde ??= relogio()
    },
    voltouAPlaca() {
      placaPerdidaDesde = null
    },
    ficouVisivel() {
      visivelDesde = relogio()
    },
    vigiar(visivel, lancesEmAndamento, detalhes) {
      const agora = relogio()
      // a vigia também pode atrasar (a página travada): no máximo 2 s por vez
      const passou = Math.min(2000, Math.max(0, agora - ultimaVigia))
      ultimaVigia = agora
      if (!visivel) return null
      // o lance só conta o tempo à vista: escondida a página, a animação para junto
      lancePresoMs = lancesEmAndamento > 0 ? lancePresoMs + passou : 0
      const desde = Math.max(visivelDesde, placaPerdidaDesde ?? -Infinity)
      const parada: Parada | null =
        placaPerdidaDesde !== null && agora - desde > IMAGEM_PARADA_MS
          ? 'placa'
          : agora - Math.max(ultimoQuadro, visivelDesde) > IMAGEM_PARADA_MS
            ? 'imagem'
            : lancePresoMs > LANCE_PRESO_MS
              ? 'lance'
              : null
      if (parada && !registrados.has(parada)) {
        registrados.add(parada)
        const quanto = parada === 'lance' ? lancePresoMs : parada === 'placa' ? agora - desde : agora - Math.max(ultimoQuadro, visivelDesde)
        registrarErro(new Error(`${NOME_DA_PARADA[parada]} há ${Math.round(quanto / 1000)} s (${detalhes()})`), 'vigia da tela')
      }
      return parada
    },
  }
}
