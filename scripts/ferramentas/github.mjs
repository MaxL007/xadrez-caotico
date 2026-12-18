// Consulta os testes e a publicação no GitHub Actions deste repositório, sem gh nem curl (o celular não tem).
// O token é lido na hora do lugar onde o git já guarda (git credential fill): não fica em arquivo nem aparece na saída.
//
//   node scripts/ferramentas/github.mjs runs [quantas]         as últimas execuções (padrão 8)
//   node scripts/ferramentas/github.mjs jobs <execução>         as tarefas de uma execução e o passo que falhou
//   node scripts/ferramentas/github.mjs log <tarefa> [linhas]  o fim do log de uma tarefa (padrão 80 linhas)
//   node scripts/ferramentas/github.mjs acompanhar <sha>       espera todas as execuções do commit terminarem
//   node scripts/ferramentas/github.mjs artefatos <execução> [pasta]  baixa os artefatos (zip) de uma execução
//   node scripts/ferramentas/github.mjs cancelar <execução>      cancela uma execução em andamento
import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const REPO = 'MaxL007/xadrez-caotico'
const API = `https://api.github.com/repos/${REPO}`

function token() {
  const saida = execSync('git credential fill', { input: 'protocol=https\nhost=github.com\n\n' }).toString()
  const achado = /^password=(.*)$/m.exec(saida)
  if (!achado) throw new Error('o git não tem credencial guardada para github.com')
  return achado[1]
}
const cabecalhos = { Authorization: `Bearer ${token()}`, Accept: 'application/vnd.github+json', 'User-Agent': 'xadrez-caotico-ferramentas' }

async function pedir(caminho, comoTexto = false) {
  const r = await fetch(caminho.startsWith('http') ? caminho : API + caminho, { headers: cabecalhos })
  if (!r.ok) throw new Error(`${r.status} ${caminho}: ${(await r.text()).slice(0, 200)}`)
  return comoTexto ? r.text() : r.json()
}

const situacao = (x) => (x.status === 'completed' ? x.conclusion : x.status)
const linhaDaExecucao = (e) => `${e.id}  ${situacao(e).padEnd(11)} ${e.head_sha.slice(0, 7)} ${e.head_branch.padEnd(16)} ${e.name}  (${e.created_at.replace('T', ' ').slice(0, 16)})`

const [comando, a, b] = process.argv.slice(2)
if (comando === 'runs') {
  const { workflow_runs } = await pedir(`/actions/runs?per_page=${Number(a) || 8}`)
  for (const e of workflow_runs) console.log(linhaDaExecucao(e))
} else if (comando === 'jobs') {
  const { jobs } = await pedir(`/actions/runs/${a}/jobs?per_page=100`)
  for (const t of jobs) {
    console.log(`${t.id}  ${situacao(t).padEnd(11)} ${t.name}`)
    for (const p of t.steps ?? []) if (p.conclusion === 'failure') console.log(`            falhou no passo: ${p.name}`)
  }
} else if (comando === 'log') {
  const texto = await pedir(`/actions/jobs/${a}/logs`, true)
  console.log(texto.split('\n').slice(-(Number(b) || 80)).join('\n'))
} else if (comando === 'cancelar') {
  const r = await fetch(`${API}/actions/runs/${a}/cancel`, { method: 'POST', headers: cabecalhos })
  console.log(r.status === 202 ? `execução ${a}: cancelamento pedido` : `${r.status}: ${(await r.text()).slice(0, 200)}`)
} else if (comando === 'acompanhar') {
  // o GitHub só acha pelo SHA inteiro: o curto (ou HEAD, ou um ramo) vira o inteiro pelo git
  const sha = execSync(`git rev-parse ${a ?? 'HEAD'}`).toString().trim()
  for (;;) {
    const { workflow_runs } = await pedir(`/actions/runs?head_sha=${sha}&per_page=50`)
    const faltam = workflow_runs.filter((e) => e.status !== 'completed')
    console.log(new Date().toISOString().slice(11, 19), workflow_runs.map((e) => `${e.name}: ${situacao(e)}`).join(' | ') || '(nenhuma ainda)')
    if (workflow_runs.length && !faltam.length) {
      process.exitCode = workflow_runs.every((e) => ['success', 'skipped'].includes(e.conclusion)) ? 0 : 1
      break
    }
    await new Promise((pronto) => setTimeout(pronto, 20000))
  }
} else if (comando === 'artefatos') {
  const pasta = b ?? 'artefatos'
  mkdirSync(pasta, { recursive: true })
  const { artifacts } = await pedir(`/actions/runs/${a}/artifacts`)
  for (const art of artifacts) {
    const r = await fetch(art.archive_download_url, { headers: cabecalhos })
    if (!r.ok) throw new Error(`${r.status} ao baixar ${art.name}`)
    const destino = join(pasta, `${art.name}.zip`)
    writeFileSync(destino, Buffer.from(await r.arrayBuffer()))
    console.log('baixado', destino, art.size_in_bytes, 'bytes')
  }
} else {
  console.log('uso: runs [quantas] | jobs <execução> | log <tarefa> [linhas] | acompanhar <sha> | artefatos <execução> [pasta]')
}
