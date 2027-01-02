// As páginas públicas dos termos de uso e da privacidade (termos.html, privacidade.html): os mesmos textos da tela do
// jogo, sem o jogo em volta, pro endereço que as lojas de aplicativos pedem. O idioma: `?idioma=`, o do jogo neste
// aparelho (`xadrez:config`) ou o do navegador.
import { ABAS_DOS_DOCUMENTOS, contatoDosDocumentos, type Documento } from '../textos/documentos'
import type { Idioma } from '../textos/idiomas'
import { PRIVACIDADE } from '../textos/privacidade'
import { TERMOS } from '../textos/termos'

const IDIOMAS: { id: Idioma; nome: string; jogo: string; voltar: string }[] = [
  { id: 'pt-BR', nome: 'Português', jogo: 'Xadrez Caótico', voltar: 'Jogar' },
  { id: 'en', nome: 'English', jogo: 'Chaotic Chess', voltar: 'Play' },
  { id: 'es', nome: 'Español', jogo: 'Ajedrez Caótico', voltar: 'Jugar' },
]

function escolherIdioma(): Idioma {
  const valido = (x: unknown): x is Idioma => IDIOMAS.some((i) => i.id === x)
  const pedido = new URLSearchParams(location.search).get('idioma')
  if (valido(pedido)) return pedido
  try {
    const doJogo = (JSON.parse(localStorage.getItem('xadrez:config') ?? '{}') as { idioma?: unknown }).idioma
    if (valido(doJogo)) return doJogo
  } catch {
    // sem a configuração do jogo, vale a do navegador
  }
  const doNavegador = navigator.language.toLowerCase()
  return doNavegador.startsWith('es') ? 'es' : doNavegador.startsWith('en') ? 'en' : 'pt-BR'
}

function elemento<K extends keyof HTMLElementTagNameMap>(tag: K, texto?: string, classe?: string): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  if (texto !== undefined) el.textContent = texto
  if (classe) el.className = classe
  return el
}

function link(texto: string, endereco: string, classe?: string): HTMLAnchorElement {
  const a = elemento('a', texto, classe)
  a.href = endereco
  return a
}

const qual = document.body.dataset.documento === 'privacidade' ? 'privacidade' : 'termos'
const outro = qual === 'termos' ? 'privacidade' : 'termos'
const idioma = escolherIdioma()
const dados = IDIOMAS.find((i) => i.id === idioma) ?? IDIOMAS[0]
const texto: Documento = (qual === 'termos' ? TERMOS : PRIVACIDADE)[idioma]
const abas = ABAS_DOS_DOCUMENTOS[idioma]
document.documentElement.lang = idioma
document.title = `${abas[qual]} · ${dados.jogo}`

const raiz = document.getElementById('documento') as HTMLElement
const topo = elemento('nav', undefined, 'topo')
topo.append(link(dados.jogo, './', 'marca'))
const trocas = elemento('span', undefined, 'idiomas')
for (const i of IDIOMAS) trocas.append(i.id === idioma ? elemento('strong', i.nome) : link(i.nome, `?idioma=${i.id}`))
topo.append(trocas)
raiz.append(topo)
raiz.append(elemento('h1', abas[qual]))
raiz.append(elemento('p', texto.atualizado, 'data'))
raiz.append(elemento('p', texto.introducao))
for (const secao of texto.secoes) {
  const bloco = elemento('section')
  bloco.append(elemento('h2', secao.titulo))
  for (const p of secao.paragrafos) bloco.append(elemento('p', p))
  raiz.append(bloco)
}
const contato = contatoDosDocumentos(idioma)
const rodape = elemento('footer')
const paragrafo = elemento('p', `${contato.texto} `)
paragrafo.append(link(contato.link, contato.endereco))
rodape.append(paragrafo)
const mais = elemento('p')
mais.append(link(abas[outro], `${outro}.html?idioma=${idioma}`), ' · ', link(abas.creditos, 'licencas.txt'), ' · ', link(dados.voltar, './'))
rodape.append(mais)
raiz.append(rodape)
