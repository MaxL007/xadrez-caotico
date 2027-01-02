// O pacote do código-fonte pro registro de programa de computador no INPI, e o resumo digital (hash) dele.
//
//   node scripts/registro/resumo-do-codigo.mjs [pasta de saída]     (sem pasta: ../registro-do-codigo, fora do repositório)
//
// Empacota, com o `git archive`, tudo o que está no commit de agora (sem o que é de terceiros: o Stockfish de
// public/motor), grava o pacote, o SHA-512 (o resumo que o formulário do INPI pede) e o SHA-256 dele, e uma ficha com o
// commit, a data e as linhas de código por linguagem. O INPI não recebe o código, só o resumo: quem registra guarda o
// pacote, sem mudar um byte, pra provar depois que o código registrado é aquele. Mudanças no código depois do registro
// não pedem outro registro (a proteção é do programa), mas uma versão nova pode ser registrada de novo, se quiserem.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const saida = resolve(process.argv[2] ?? join(raiz, '..', 'registro-do-codigo'))
const git = (...args) => execFileSync('git', args, { cwd: raiz, maxBuffer: 1 << 30 })

const sujo = git('status', '--porcelain', '--untracked-files=no').toString().trim()
if (sujo) {
  console.error('Há mudanças sem commit. O pacote sai do último commit: faça o commit antes, pra o registro ser do código de agora.')
  process.exit(1)
}
const commit = git('rev-parse', 'HEAD').toString().trim()
const dataDoCommit = git('show', '-s', '--format=%cI', 'HEAD').toString().trim()
const primeiroCommit = git('log', '--reverse', '--format=%cI').toString().split('\n')[0].trim()
const versao = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf8')).version
/** O que é de terceiros fica fora: não é de vocês, e tem a licença própria. */
const FORA = ['public/motor']
const arquivos = git('ls-files', '--', '.', ...FORA.map((p) => `:(exclude)${p}`)).toString().split('\n').filter(Boolean)

const nome = `xadrez-caotico-${versao}-${commit.slice(0, 10)}.tar`
mkdirSync(saida, { recursive: true })
const pacote = git('archive', '--format=tar', `--prefix=xadrez-caotico/`, 'HEAD', '--', '.', ...FORA.map((p) => `:(exclude)${p}`))
writeFileSync(join(saida, nome), pacote)
const sha512 = createHash('sha512').update(pacote).digest('hex')
const sha256 = createHash('sha256').update(pacote).digest('hex')

// as linhas de código por linguagem (o formulário pergunta a linguagem)
const LINGUAGENS = { '.ts': 'TypeScript', '.tsx': 'TypeScript (React)', '.js': 'JavaScript', '.mjs': 'JavaScript', '.css': 'CSS', '.html': 'HTML', '.sql': 'SQL', '.py': 'Python' }
const linhas = {}
for (const arquivo of arquivos) {
  const extensao = arquivo.slice(arquivo.lastIndexOf('.'))
  const linguagem = LINGUAGENS[extensao]
  if (!linguagem) continue
  const texto = git('show', `HEAD:${arquivo}`).toString()
  linhas[linguagem] = (linhas[linguagem] ?? 0) + texto.split('\n').length
}

const ficha = [
  'Registro de programa de computador: o resumo do código',
  '',
  `Programa: Xadrez Caótico, versão ${versao}`,
  `Arquivo guardado: ${nome} (${pacote.length} bytes, ${arquivos.length} arquivos)`,
  `Resumo digital SHA-512: ${sha512}`,
  `Resumo digital SHA-256: ${sha256}`,
  `Commit: ${commit}, de ${dataDoCommit}`,
  `Primeiro commit deste repositório: ${primeiroCommit}`,
  '',
  'Linguagens (linhas):',
  ...Object.entries(linhas)
    .sort((a, b) => b[1] - a[1])
    .map(([linguagem, n]) => `  ${linguagem}: ${n}`),
  '',
  'Fora do pacote (de terceiros, com a licença de cada um): ' + FORA.join(', '),
  '',
  'Guarde o arquivo .tar sem mudar nada (nem o nome importa, mas o conteúdo sim): o resumo só confere com ele.',
  'Pra conferir depois: sha512sum ' + nome,
].join('\n')
writeFileSync(join(saida, 'resumo.txt'), ficha + '\n')
console.log(ficha)
console.log(`\nGravado em ${saida}`)
