// As licenças do que é de terceiros, no site publicado (`licencas.txt`): o motor do Mestre, as fontes, o Mixamo e as
// bibliotecas que vão no site (as dependências de produção do package-lock, com o texto inteiro da licença de cada
// uma). Roda no build, depois do `vite build`; a tela Créditos e licenças (src/textos/creditos.ts) aponta pra ele.
//
//   node scripts/gerar-licencas.mjs [arquivo]     (sem arquivo: dist/licencas.txt)
//
// Falha se uma dependência do package.json não estiver nos créditos da tela: biblioteca nova entra nos dois.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const destino = resolve(process.argv[2] ?? join(raiz, 'dist', 'licencas.txt'))
const lerJson = (arquivo) => JSON.parse(readFileSync(arquivo, 'utf8'))

const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`

/** O texto da licença de um pacote: o arquivo dele ou, sem arquivo, o aviso do começo do código com o texto do MIT. */
function textoDaLicenca(pasta, pacote) {
  const arquivo = readdirSync(pasta).find((nome) => /^(licen[cs]e|copying)(\.|$)/i.test(nome))
  if (arquivo) return readFileSync(join(pasta, arquivo), 'utf8').trim()
  const principal = [pacote.main, 'dist/index.js', `dist/${pacote.name}.js`].find((c) => c && existsSync(join(pasta, c)))
  const cabecalho = principal
    ? readFileSync(join(pasta, principal), 'utf8')
        .split('\n')
        .slice(0, 30)
        .filter((linha) => linha.startsWith('//'))
        .map((linha) => linha.replace(/^\/\/ ?/, ''))
        .join('\n')
        .trim()
    : ''
  if (!cabecalho.includes('Copyright')) throw new Error(`Sem o texto da licença de ${pacote.name}: acrescente à mão em gerar-licencas.mjs`)
  return pacote.license === 'MIT' ? `${cabecalho}\n\n${MIT}` : cabecalho
}

const trava = lerJson(join(raiz, 'package-lock.json'))
const bibliotecas = Object.entries(trava.packages)
  .filter(([caminho, p]) => caminho.startsWith('node_modules/') && !p.dev && !p.devOptional)
  .map(([caminho]) => {
    const pasta = join(raiz, caminho)
    const pacote = lerJson(join(pasta, 'package.json'))
    return { nome: pacote.name, versao: pacote.version, licenca: pacote.license, texto: textoDaLicenca(pasta, pacote) }
  })
  .sort((a, b) => a.nome.localeCompare(b.nome))

// a tela de créditos nomeia cada dependência direta
const creditos = readFileSync(join(raiz, 'src', 'textos', 'creditos.ts'), 'utf8')
const faltam = Object.keys(lerJson(join(raiz, 'package.json')).dependencies).filter((nome) => !creditos.includes(`'${nome}'`))
if (faltam.length) throw new Error(`Faltam nos créditos (src/textos/creditos.ts): ${faltam.join(', ')}`)

const linha = '='.repeat(100)
const partes = [
  'Xadrez Caótico: as licenças do que é de terceiros / third-party licenses',
  '',
  'O jogo é dos autores do Xadrez Caótico, com todos os direitos reservados. Ele usa os componentes abaixo, cada um sob',
  'a licença dele. / The game belongs to its authors, all rights reserved. It uses the components below, each under',
  'its own license.',
  '',
  linha,
  'Stockfish 19 (Stockfish.js 19.0.1), o motor da dificuldade Mestre / the engine of the Master difficulty',
  'GNU General Public License v3. O texto inteiro: motor/COPYING.txt. O código-fonte / source code:',
  '  https://github.com/nmrugg/stockfish.js/tree/v19.0.1',
  '  https://github.com/official-stockfish/Stockfish',
  'O jogo roda o motor sem mudanças, como um programa à parte (um Web Worker), e conversa com ele pelo protocolo UCI.',
  '',
  linha,
  'Fontes / fonts: Sora, Inter e IBM Plex Mono, pelo Google Fonts',
  'SIL Open Font License 1.1: https://openfontlicense.org',
  '',
  linha,
  'Mixamo (Adobe): o esqueleto e as animações de base das peças / the skeleton and base animations of the pieces',
  'Usados nos termos do Mixamo, dentro do jogo. / Used under the Mixamo terms, as part of the game.',
  '',
  ...bibliotecas.flatMap((b) => [linha, `${b.nome} ${b.versao} (${b.licenca})`, '', b.texto, '']),
]
writeFileSync(destino, partes.join('\n'))
console.log(`licenças: ${bibliotecas.length} bibliotecas em ${destino}`)
