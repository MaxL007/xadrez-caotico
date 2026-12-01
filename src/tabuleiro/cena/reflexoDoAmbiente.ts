import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

// O reflexo do ambiente (um "estúdio" gerado na hora, sem imagem externa) de um renderizador à parte: o da Loja, o da
// Personalização e o da taça do resultado. É ele que faz o metal, o ouro e o verniz brilharem. Ele mora na placa de
// vídeo: quando o celular devolve o contexto gráfico (a aba voltou do segundo plano), o three.js reenvia as texturas
// sozinho, mas o reflexo tem de ser feito de novo. Sem isso, a Loja e a Personalização voltavam com as cores erradas
// (bug visto pelo usuário, 1/12; o tabuleiro já refazia o dele, em montarCena.ts).

export interface ReflexoDoAmbiente {
  /** A textura de agora (muda quando o contexto volta). */
  textura: THREE.Texture
  /** As cenas que usam o reflexo: recebem o novo quando ele é refeito. */
  cenas: Set<THREE.Scene>
  desligar: () => void
}

export function reflexoDoAmbiente(renderer: THREE.WebGLRenderer, ...cenas: THREE.Scene[]): ReflexoDoAmbiente {
  let alvo: THREE.WebGLRenderTarget | null = null
  const gerar = () => {
    const gerador = new THREE.PMREMGenerator(renderer)
    alvo?.dispose()
    alvo = gerador.fromScene(new RoomEnvironment(), 0.04)
    gerador.dispose()
    reflexo.textura = alvo.texture
    for (const cena of reflexo.cenas) cena.environment = alvo.texture
  }
  const reflexo: ReflexoDoAmbiente = {
    textura: new THREE.Texture(),
    cenas: new Set(cenas),
    desligar: () => {
      renderer.domElement.removeEventListener('webglcontextrestored', gerar)
      alvo?.dispose()
    },
  }
  gerar()
  renderer.domElement.addEventListener('webglcontextrestored', gerar)
  return reflexo
}
