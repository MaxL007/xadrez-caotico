// Em que etapa o lance está, pra achar o lance que não termina (visto no CI, 26/12: o mate com a Expansão, desenhado no
// processador, às vezes ficava andando pra sempre, sem erro nenhum). Cada passo do lance anota aqui; o teste que espera
// o lance e a vigia da tela (o "lance preso" do registro de erros) mostram as últimas. Sem dependências: as habilidades
// e o nocaute também anotam.

const ULTIMAS = 10
const etapas: string[] = []

/** Anota a etapa de agora, com o tempo (em s) desde que a página abriu. */
export function marcarEtapa(etapa: string) {
  etapas.push(`${(performance.now() / 1000).toFixed(1)} ${etapa}`)
  if (etapas.length > ULTIMAS) etapas.shift()
}

/** As últimas etapas, da mais antiga pra mais nova. */
export const ultimasEtapas = () => etapas.join(' > ')
