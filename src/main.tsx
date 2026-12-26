import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { iniciarAplicativo } from './app/aplicativo'
import { carregandoOTabuleiro } from './app/carregamento'
import { iniciarConvites } from './conta/conviteDeAmizade'
import { iniciarPresenca } from './conta/presenca'
import { iniciarRegistroDeErros } from './app/registroDeErros'
import './index.css'

iniciarRegistroDeErros()
// os pedidos de óticoins anotados no aparelho, do tempo em que a Loja vendia pelo Mercado Pago (saiu em 26/12)
try {
  localStorage.removeItem('xadrez:comprasPendentes')
} catch {
  // sem localStorage, não há o que apagar
}
carregandoOTabuleiro()
iniciarAplicativo()
iniciarConvites()
iniciarPresenca()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
