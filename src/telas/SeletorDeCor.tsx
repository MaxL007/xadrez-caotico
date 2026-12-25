import type { ChaveTexto, Traduzir } from '../textos/idiomas'
import { escolherCorDaVitrine, useCorDaVitrine, type CorDaVitrine } from './corDaVitrine'

/** Brancas ou pretas: a cor das peças e dos equipamentos na Personalização e na Loja. `compacto`: sem o rótulo à vista
 * (o grupo continua com o nome, pro leitor de tela), na linha do aviso da Personalização. */
export function SeletorDeCor({ t, compacto = false }: { t: Traduzir; compacto?: boolean }) {
  const cor = useCorDaVitrine()
  const opcoes: [CorDaVitrine, string, ChaveTexto][] = [
    ['w', '♔', 'cor.brancas'],
    ['b', '♚', 'cor.pretas'],
  ]
  return (
    <div role="radiogroup" aria-label={t('vitrine.cor')} className="flex items-center justify-end gap-1.5" data-cor-da-vitrine={cor}>
      {!compacto && <span className="mr-1 text-[0.7rem] text-[#c9b48a]">{t('vitrine.cor')}</span>}
      {opcoes.map(([valor, simbolo, nome]) => (
        <button
          key={valor}
          type="button"
          role="radio"
          aria-checked={cor === valor}
          onClick={() => escolherCorDaVitrine(valor)}
          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[0.7rem] font-semibold transition ${
            cor === valor ? 'border-[#e6c675] bg-[#c9a24a] text-[#1c120a]' : 'border-[#c9a24a]/40 text-[#f5e6c8] hover:bg-[#3a2614]'
          }`}
        >
          <span aria-hidden="true">{simbolo}</span>
          {t(nome)}
        </button>
      ))}
    </div>
  )
}
