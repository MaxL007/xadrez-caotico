// Empacota o servidor (worker/src/index.ts) num index.js só, do jeito que vai para a Cloudflare, sem wrangler (o
// workerd não roda no Android e o esbuild nativo dá EACCES aqui; o esbuild-wasm roda). Serve para publicar pelo MCP da
// Cloudflare enquanto a publicação pelo GitHub não estiver ligada, e para conferir o que está publicado.
//
//   node scripts/ferramentas/empacotar-servidor.mjs [pasta]      (padrão: $TMPDIR/servidor-empacotado)
//
// Grava na pasta:
//   index.js        o pacote (ESM, cloudflare:* de fora, minificado com os nomes mantidos)
//   partes/NN.txt   o pacote em gzip + base64, em partes de 6000 caracteres (cabem numa chamada do MCP)
//   manifesto.json  o tamanho e o SHA-256 do pacote, do gzip e de cada parte, para conferir do outro lado
//
// O esbuild-wasm não é dependência do projeto: na primeira vez ele é instalado em ~/.cache/xadrez-ferramentas.
import { createHash } from 'node:crypto'
import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const VERSAO_DO_ESBUILD = '0.24.0'
const TAMANHO_DA_PARTE = 6000
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const pasta = process.argv[2] ?? join(process.env.TMPDIR ?? tmpdir(), 'servidor-empacotado')

const cache = join(homedir(), '.cache', 'xadrez-ferramentas')
if (!existsSync(join(cache, 'node_modules', 'esbuild-wasm'))) {
  mkdirSync(cache, { recursive: true })
  console.log(`instalando esbuild-wasm@${VERSAO_DO_ESBUILD} em ${cache}…`)
  execSync(`npm install --prefix "${cache}" --no-save --no-audit --no-fund esbuild-wasm@${VERSAO_DO_ESBUILD}`, { stdio: 'inherit' })
}
const esbuild = createRequire(join(cache, 'package.json'))('esbuild-wasm')

const sha = (dados) => createHash('sha256').update(dados).digest('hex')
const resultado = await esbuild.build({
  entryPoints: [join(raiz, 'worker', 'src', 'index.ts')],
  absWorkingDir: join(raiz, 'worker'),
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'neutral',
  mainFields: ['module', 'main'],
  conditions: ['workerd', 'worker', 'import'],
  external: ['cloudflare:*'],
  minify: true,
  keepNames: true,
  target: 'es2022',
  logLevel: 'warning',
})
const codigo = Buffer.from(resultado.outputFiles[0].contents)
const gz = gzipSync(codigo, { level: 9 })
const base64 = gz.toString('base64')

rmSync(pasta, { recursive: true, force: true })
mkdirSync(join(pasta, 'partes'), { recursive: true })
writeFileSync(join(pasta, 'index.js'), codigo)
const partes = []
for (let i = 0; i * TAMANHO_DA_PARTE < base64.length; i++) {
  const parte = base64.slice(i * TAMANHO_DA_PARTE, (i + 1) * TAMANHO_DA_PARTE)
  writeFileSync(join(pasta, 'partes', `${String(i).padStart(2, '0')}.txt`), parte)
  partes.push({ numero: i, tamanho: parte.length, sha256: sha(parte) })
}
const manifesto = { pacote: { tamanho: codigo.length, sha256: sha(codigo) }, gzip: { tamanho: gz.length, sha256: sha(gz) }, base64: base64.length, partes }
writeFileSync(join(pasta, 'manifesto.json'), JSON.stringify(manifesto, null, 2))
console.log(`pacote ${codigo.length} bytes, sha256 ${manifesto.pacote.sha256}`)
console.log(`${partes.length} partes em ${join(pasta, 'partes')}`)
await esbuild.stop?.()
