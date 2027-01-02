import { useState } from 'react'
import { CREDITOS, textoDosCreditos } from '../textos/creditos'
import { ABAS_DOS_DOCUMENTOS, contatoDosDocumentos, type AbaDosDocumentos, type Documento } from '../textos/documentos'
import type { Idioma } from '../textos/idiomas'
import { PRIVACIDADE } from '../textos/privacidade'
import { TERMOS } from '../textos/termos'

const ABAS: AbaDosDocumentos[] = ['termos', 'privacidade', 'creditos']
const LINK = 'font-semibold text-[#e6c675] underline underline-offset-2'

/** Os termos de uso, a privacidade e os créditos e licenças, em três abas, no idioma do jogo. */
export function PainelDocumentos({ idioma, abaInicial = 'termos' }: { idioma: Idioma; abaInicial?: AbaDosDocumentos }) {
  const [aba, setAba] = useState<AbaDosDocumentos>(abaInicial)
  const nomes = ABAS_DOS_DOCUMENTOS[idioma]
  return (
    <div className="space-y-4" data-documentos={aba}>
      <div role="tablist" aria-label={nomes[aba]} className="grid grid-cols-3 gap-1 rounded-xl border border-[#c9a24a]/30 bg-[#2a1c10]/70 p-1">
        {ABAS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`aba-doc-${id}`}
            aria-selected={aba === id}
            aria-controls={`painel-doc-${id}`}
            onClick={() => setAba(id)}
            className={`rounded-lg px-1.5 py-2 text-xs font-semibold leading-tight transition sm:text-sm ${aba === id ? 'bg-[#c9a24a] text-[#1c120a]' : 'text-[#f5e6c8] hover:bg-[#3a2614]'}`}
            data-aba-documento={id}
          >
            {nomes[id]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`painel-doc-${aba}`} aria-labelledby={`aba-doc-${aba}`}>
        {aba === 'creditos' ? <Creditos idioma={idioma} /> : <TextoDoDocumento texto={(aba === 'termos' ? TERMOS : PRIVACIDADE)[idioma]} idioma={idioma} marca={aba} />}
      </div>
    </div>
  )
}

function TextoDoDocumento({ texto, idioma, marca }: { texto: Documento; idioma: Idioma; marca: AbaDosDocumentos }) {
  const contato = contatoDosDocumentos(idioma)
  return (
    <div className="space-y-4 text-sm leading-relaxed" data-privacidade={marca === 'privacidade' ? '' : undefined} data-termos={marca === 'termos' ? '' : undefined}>
      <p className="text-xs text-[#c9b48a]">{texto.atualizado}</p>
      <p>{texto.introducao}</p>
      {texto.secoes.map((secao) => (
        <section key={secao.titulo} className="space-y-1.5 border-t border-[#c9a24a]/20 pt-3">
          <h4 className="font-display font-semibold text-[#e6c675]">{secao.titulo}</h4>
          {secao.paragrafos.map((p) => (
            <p key={p} className="text-[#f0e0bf]">
              {p}
            </p>
          ))}
        </section>
      ))}
      <p className="border-t border-[#c9a24a]/20 pt-3 text-xs text-[#c9b48a]" data-contato>
        {contato.texto}{' '}
        <a href={contato.endereco} target="_blank" rel="noopener noreferrer" className={LINK}>
          {contato.link}
        </a>
      </p>
    </div>
  )
}

function Creditos({ idioma }: { idioma: Idioma }) {
  const texto = textoDosCreditos(idioma)
  const base = import.meta.env.BASE_URL
  return (
    <div className="space-y-4 text-sm leading-relaxed" data-creditos>
      <p>{texto.introducao}</p>
      <ul className="space-y-2">
        {CREDITOS.map((c) => (
          <li key={c.nome} className="border-t border-[#c9a24a]/20 pt-2" data-credito={c.pacote ?? c.nome}>
            <p className="font-display font-semibold text-[#e6c675]">
              {c.endereco ? (
                <a href={c.endereco} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                  {c.nome}
                </a>
              ) : (
                c.nome
              )}{' '}
              <span className="text-xs font-normal text-[#c9b48a]">{c.licenca}</span>
            </p>
            <p className="text-[#f0e0bf]">{c.para[idioma].charAt(0).toUpperCase() + c.para[idioma].slice(1)}</p>
          </li>
        ))}
      </ul>
      <p className="border-t border-[#c9a24a]/20 pt-3 text-xs text-[#c9b48a]">
        {texto.codigoDoMotor}{' '}
        <a href={`${base}motor/LEIA-ME.txt`} target="_blank" rel="noopener noreferrer" className={LINK}>
          LEIA-ME.txt
        </a>
        {' · '}
        <a href={`${base}motor/COPYING.txt`} target="_blank" rel="noopener noreferrer" className={LINK}>
          COPYING.txt
        </a>
      </p>
      <p className="text-xs">
        <a href={`${base}licencas.txt`} target="_blank" rel="noopener noreferrer" className={LINK} data-licencas>
          {texto.licencas}
        </a>
      </p>
    </div>
  )
}
