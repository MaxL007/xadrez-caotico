// Os créditos e as licenças do que é de terceiros, na aba Créditos e licenças (telas/PainelDocumentos.tsx). O texto
// inteiro de cada licença sai no build, em licencas.txt (scripts/gerar-licencas.mjs, que falha se uma dependência do
// package.json não estiver aqui pelo nome do pacote, entre aspas simples).

import type { Idioma } from './idiomas'
import { comMaiusculas } from './maiusculas'

export interface Credito {
  /** O pacote do npm (o que o gerar-licencas confere); sem ele, o que não é biblioteca. */
  pacote?: string
  nome: string
  licenca: string
  /** Onde fica o código ou a licença. */
  endereco?: string
  para: Record<Idioma, string>
}

export const CREDITOS: Credito[] = [
  {
    nome: 'Stockfish 19',
    licenca: 'GNU GPL v3',
    endereco: 'https://github.com/official-stockfish/Stockfish',
    para: { 'pt-BR': 'o motor da dificuldade Mestre, sem mudanças', en: 'the engine of the Master difficulty, unchanged', es: 'el motor de la dificultad Maestro, sin cambios' },
  },
  { pacote: 'three', nome: 'three.js', licenca: 'MIT', endereco: 'https://github.com/mrdoob/three.js', para: { 'pt-BR': 'o desenho em 3D', en: '3D rendering', es: 'el dibujo en 3D' } },
  { pacote: 'react', nome: 'React', licenca: 'MIT', endereco: 'https://github.com/facebook/react', para: { 'pt-BR': 'as telas', en: 'the screens', es: 'las pantallas' } },
  { pacote: 'react-dom', nome: 'React DOM', licenca: 'MIT', endereco: 'https://github.com/facebook/react', para: { 'pt-BR': 'as telas', en: 'the screens', es: 'las pantallas' } },
  { pacote: 'chess.js', nome: 'chess.js', licenca: 'BSD-2-Clause', endereco: 'https://github.com/jhlywa/chess.js', para: { 'pt-BR': 'as regras do xadrez', en: 'the chess rules', es: 'las reglas del ajedrez' } },
  { pacote: 'jsqr', nome: 'jsQR', licenca: 'Apache-2.0', endereco: 'https://github.com/cozmo/jsQR', para: { 'pt-BR': 'a leitura do QR Code pela câmera', en: 'reading QR codes with the camera', es: 'la lectura del código QR con la cámara' } },
  { pacote: 'qrcode-generator', nome: 'QR Code Generator', licenca: 'MIT', endereco: 'https://github.com/kazuhikoarase/qrcode-generator', para: { 'pt-BR': 'o QR Code do convite', en: 'the invite QR code', es: 'el código QR de la invitación' } },
  {
    nome: 'Sora, Inter, IBM Plex Mono',
    licenca: 'SIL Open Font License 1.1',
    endereco: 'https://fonts.google.com',
    para: { 'pt-BR': 'as letras, pelo Google Fonts', en: 'the fonts, from Google Fonts', es: 'las letras, por Google Fonts' },
  },
  {
    nome: 'Mixamo',
    licenca: 'Adobe',
    endereco: 'https://www.mixamo.com',
    para: { 'pt-BR': 'o esqueleto e as animações de base das peças', en: 'the skeleton and base animations of the pieces', es: 'el esqueleto y las animaciones base de las piezas' },
  },
]

export interface TextoDosCreditos {
  introducao: string
  licencas: string
  codigoDoMotor: string
}

const TEXTOS: Record<Idioma, TextoDosCreditos> = {
  'pt-BR': {
    introducao: 'O Xadrez Caótico é dos autores do jogo, com todos os direitos reservados: as peças, as armaduras, as armas, as habilidades, os símbolos e os sons foram feitos para ele. O jogo usa também estes trabalhos de terceiros, cada um sob a licença dele:',
    licencas: 'O texto inteiro das licenças',
    codigoDoMotor: 'O motor roda como um programa à parte. A licença dele e os endereços do código-fonte:',
  },
  en: {
    introducao: 'Chaotic Chess belongs to the authors of the game, all rights reserved: the pieces, armor, weapons, abilities, symbols and sounds were made for it. The game also uses these third-party works, each under its own license:',
    licencas: 'The full text of the licenses',
    codigoDoMotor: 'The engine runs as a separate program. Its license and the source code addresses:',
  },
  es: {
    introducao: 'Ajedrez Caótico es de los autores del juego, con todos los derechos reservados: las piezas, las armaduras, las armas, las habilidades, los símbolos y los sonidos se hicieron para él. El juego también usa estos trabajos de terceros, cada uno bajo su licencia:',
    licencas: 'El texto completo de las licencias',
    codigoDoMotor: 'El motor funciona como un programa aparte. Su licencia y las direcciones del código fuente:',
  },
}

export function textoDosCreditos(idioma: Idioma): TextoDosCreditos {
  const t = TEXTOS[idioma]
  return { introducao: comMaiusculas(t.introducao), licencas: comMaiusculas(t.licencas), codigoDoMotor: comMaiusculas(t.codigoDoMotor) }
}
