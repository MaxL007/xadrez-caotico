/** O erro que vira resposta: o código HTTP e o código do erro, que o aparelho traduz. */
export class Falha extends Error {
  status: number
  constructor(status: number, codigo: string) {
    super(codigo)
    this.status = status
  }
}
