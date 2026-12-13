/**
 * O que está pronto mas ainda não é pra todos: a busca de adversário online (a ranqueada e a clássica). Pedido do
 * usuário (26/11, e de novo em 13/12): fica à vista na escolha do novo jogo, trancada com um cadeado, e só abre com
 * `?avancado=1` no endereço, que é o que os testes usam. Pra abrir a todos, é só esta função devolver true.
 */
export const modoAvancado = () => new URLSearchParams(location.search).has('avancado')
