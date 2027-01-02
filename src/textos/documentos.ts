// O que os documentos do jogo (os termos de uso, a privacidade e os créditos) dividem: o formato, o contato e os nomes
// das abas, nos três idiomas. A tela (telas/PainelDocumentos.tsx) e as páginas do site (termos.html, privacidade.html)
// mostram os mesmos textos.

import type { Idioma } from './idiomas'
import { comMaiusculas } from './maiusculas'
import { EMAIL_DO_JOGO, PAGINA_DO_PROJETO } from './responsavel'

export interface SecaoDoTexto {
  titulo: string
  paragrafos: string[]
}

export interface Documento {
  atualizado: string
  introducao: string
  secoes: SecaoDoTexto[]
}

/** Com a maiúscula no começo de cada texto e de cada frase, como todo texto do jogo. */
export function comoNoJogo(texto: Documento): Documento {
  return {
    atualizado: comMaiusculas(texto.atualizado),
    introducao: comMaiusculas(texto.introducao),
    secoes: texto.secoes.map((secao) => ({ titulo: comMaiusculas(secao.titulo), paragrafos: secao.paragrafos.map(comMaiusculas) })),
  }
}

export type AbaDosDocumentos = 'termos' | 'privacidade' | 'creditos'

export const ABAS_DOS_DOCUMENTOS: Record<Idioma, Record<AbaDosDocumentos, string>> = {
  'pt-BR': { termos: 'Termos de uso', privacidade: 'Privacidade', creditos: 'Créditos e licenças' },
  en: { termos: 'Terms of use', privacidade: 'Privacy', creditos: 'Credits and licenses' },
  es: { termos: 'Términos de uso', privacidade: 'Privacidad', creditos: 'Créditos y licencias' },
}

/** O contato no fim dos termos e da privacidade: o e-mail do jogo, quando houver, ou a página do projeto. */
export interface Contato {
  texto: string
  link: string
  endereco: string
}

const PELA_PAGINA: Record<Idioma, Omit<Contato, 'endereco'>> = {
  'pt-BR': {
    texto: 'Dúvidas e pedidos sobre a conta e os dados: abra um pedido na página do projeto. A página é pública: não escreva senha, código de recuperação nem dados pessoais lá.',
    link: 'Página do projeto',
  },
  en: {
    texto: 'Questions and requests about your account and data: open an issue on the project page. The page is public: do not write your password, recovery code or personal data there.',
    link: 'Project page',
  },
  es: {
    texto: 'Dudas y pedidos sobre la cuenta y los datos: abre una solicitud en la página del proyecto. La página es pública: no escribas tu contraseña, tu código de recuperación ni datos personales allí.',
    link: 'Página del proyecto',
  },
}

const POR_EMAIL: Record<Idioma, string> = {
  'pt-BR': 'Dúvidas e pedidos sobre a conta e os dados: escreva para o e-mail do jogo. Nunca mande a senha nem o código de recuperação.',
  en: 'Questions and requests about your account and data: write to the game’s email. Never send your password or recovery code.',
  es: 'Dudas y pedidos sobre la cuenta y los datos: escribe al correo del juego. Nunca envíes tu contraseña ni tu código de recuperación.',
}

export function contatoDosDocumentos(idioma: Idioma): Contato {
  if (EMAIL_DO_JOGO) return { texto: comMaiusculas(POR_EMAIL[idioma]), link: EMAIL_DO_JOGO, endereco: `mailto:${EMAIL_DO_JOGO}` }
  const pagina = PELA_PAGINA[idioma]
  return { texto: comMaiusculas(pagina.texto), link: comMaiusculas(pagina.link), endereco: PAGINA_DO_PROJETO }
}
