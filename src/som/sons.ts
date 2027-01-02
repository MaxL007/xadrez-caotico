// -----------------------------------------------------------------------
// Sons do xadrez — todos sintetizados na hora com a Web Audio API, sem nenhum
// arquivo de áudio: nada a mais pra baixar e nenhuma gravação de terceiros.
// Cada peça tem o seu passo, a sua "voz" ao ser selecionada e o seu golpe.
//
// O navegador só libera som depois de um clique ou tecla, então o contexto de
// áudio nasce em destravarSom. Até lá, tocarSom simplesmente não faz nada.
// -----------------------------------------------------------------------

type Contexto = BaseAudioContext

/** Onde um som toca: `t` é o instante de começar e `v`, uma variação sorteada de altura — o mesmo
 * som repetido não fica idêntico, como numa gravação em loop. */
export interface Saida {
  ctx: Contexto
  destino: AudioNode
  t: number
  v: number
}

const ruidosPorContexto = new WeakMap<Contexto, AudioBuffer>()

function ruidoBranco(ctx: Contexto): AudioBuffer {
  let buffer = ruidosPorContexto.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const dados = buffer.getChannelData(0)
    for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1
    ruidosPorContexto.set(ctx, buffer)
  }
  return buffer
}

/** Volume que sobe rápido até `pico` e cai até sumir. A rampa exponencial não aceita zero. */
function envelope(ctx: Contexto, t: number, ataque: number, dur: number, pico: number): GainNode {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, pico), t + Math.max(0.001, ataque))
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.001, ataque) + dur)
  return g
}

/** Sobe, segura (descendo do pico até `queda` vezes ele) e só nos últimos 20% apaga: a voz que fala e o som que dura,
 * em vez da batida que cai logo depois do ataque. */
function envelopeSustentado(ctx: Contexto, t: number, ataque: number, dur: number, pico: number, queda = 1): GainNode {
  const g = ctx.createGain()
  const subida = Math.max(0.001, ataque)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, pico), t + subida)
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, pico * queda), t + subida + dur * 0.8)
  g.gain.exponentialRampToValueAtTime(0.0001, t + subida + dur)
  return g
}

interface OpcoesTom {
  tipo?: OscillatorType
  freq: number
  /** Frequência de chegada, se o tom desliza. */
  ate?: number
  inicio?: number
  ataque?: number
  dur: number
  vol: number
  /** Corta os agudos: deixa uma onda dura com som de metal abafado, de voz ou de sopro. */
  corte?: number
}

function tom(s: Saida, o: OpcoesTom) {
  const t = s.t + (o.inicio ?? 0)
  const ataque = o.ataque ?? 0.004
  const osc = s.ctx.createOscillator()
  osc.type = o.tipo ?? 'sine'
  osc.frequency.setValueAtTime(o.freq * s.v, t)
  if (o.ate) osc.frequency.exponentialRampToValueAtTime(o.ate * s.v, t + ataque + o.dur)
  const g = envelope(s.ctx, t, ataque, o.dur, o.vol)
  if (o.corte) {
    const filtro = s.ctx.createBiquadFilter()
    filtro.type = 'lowpass'
    filtro.frequency.value = o.corte
    osc.connect(filtro).connect(g)
  } else {
    osc.connect(g)
  }
  g.connect(s.destino)
  osc.start(t)
  osc.stop(t + ataque + o.dur + 0.02)
}

interface OpcoesSopro {
  inicio?: number
  ataque?: number
  dur: number
  vol: number
  /** Segura o som em vez de cair logo (envelopeSustentado), descendo até `sustenta` vezes o pico. */
  sustenta?: number
  filtro?: BiquadFilterType
  freq: number
  ate?: number
  q?: number
}

/** Ruído filtrado: ar, pano, poeira, estalo — depende do filtro e da duração. */
function sopro(s: Saida, o: OpcoesSopro) {
  const t = s.t + (o.inicio ?? 0)
  const ataque = o.ataque ?? 0.003
  const fonte = s.ctx.createBufferSource()
  fonte.buffer = ruidoBranco(s.ctx)
  fonte.loop = true
  const filtro = s.ctx.createBiquadFilter()
  filtro.type = o.filtro ?? 'bandpass'
  filtro.Q.value = o.q ?? 1
  filtro.frequency.setValueAtTime(o.freq * s.v, t)
  if (o.ate) filtro.frequency.exponentialRampToValueAtTime(o.ate * s.v, t + ataque + o.dur)
  const g = o.sustenta !== undefined ? envelopeSustentado(s.ctx, t, ataque, o.dur, o.vol, o.sustenta) : envelope(s.ctx, t, ataque, o.dur, o.vol)
  fonte.connect(filtro).connect(g).connect(s.destino)
  fonte.start(t, Math.random() * 1.5)
  fonte.stop(t + ataque + o.dur + 0.02)
}

/** Uma voz curta, sintetizada: a corda vocal (uma onda dente de serra deslizando de `f0` a `ate`) passando pelos
 * formantes da boca (filtros em faixa, cada um [frequência, Q]), com um pouco de ar por cima. É o grunhido de esforço de
 * quem golpeia e o gemido de quem apanha. */
function voz(s: Saida, o: { f0: number; ate: number; dur: number; vol: number; formantes: [number, number][]; inicio?: number; ataque?: number }) {
  const t = s.t + (o.inicio ?? 0)
  const ataque = o.ataque ?? 0.02
  const osc = s.ctx.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(o.f0 * s.v, t)
  osc.frequency.exponentialRampToValueAtTime(o.ate * s.v, t + ataque + o.dur)
  const g = envelope(s.ctx, t, ataque, o.dur, o.vol)
  for (const [freq, q] of o.formantes) {
    const filtro = s.ctx.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.frequency.value = freq
    filtro.Q.value = q
    osc.connect(filtro).connect(g)
  }
  g.connect(s.destino)
  osc.start(t)
  osc.stop(t + ataque + o.dur + 0.02)
  sopro(s, { inicio: o.inicio, ataque, dur: o.dur * 0.8, vol: o.vol * 0.12, freq: o.formantes[o.formantes.length - 1][0], q: 2 })
}

/** A voz de cada peça: a altura (Hz) e a boca (formantes). A rainha mais aguda, a torre e o rei graves. */
const VOZES: Record<string, { f0: number; formantes: [number, number][] }> = {
  p: { f0: 205, formantes: [[720, 6], [1180, 8]] },
  r: { f0: 92, formantes: [[560, 5], [980, 7]] },
  n: { f0: 135, formantes: [[650, 6], [1100, 8]] },
  b: { f0: 150, formantes: [[600, 6], [1050, 8]] },
  q: { f0: 255, formantes: [[860, 6], [1350, 8]] },
  k: { f0: 112, formantes: [[600, 5], [1000, 7]] },
}

/** Os grunhidos de esforço (`voz:<peça>`) e os gemidos (`dor:<peça>`) de cada peça. */
function sonsDasVozes(): Record<string, (s: Saida) => number> {
  const sons: Record<string, (s: Saida) => number> = {}
  for (const [peca, { f0, formantes }] of Object.entries(VOZES)) {
    sons[`voz:${peca}`] = (s) => {
      voz(s, { f0: f0 * 1.12, ate: f0 * 0.82, dur: 0.15, vol: 0.62, formantes, ataque: 0.012 })
      return 0.2
    }
    sons[`dor:${peca}`] = (s) => {
      voz(s, { f0: f0 * 1.3, ate: f0 * 0.62, dur: 0.34, vol: 0.5, formantes: formantes.map(([freq, q]): [number, number] => [freq * 0.88, q]), ataque: 0.025 })
      return 0.4
    }
  }
  return sons
}

/** Batida grave que afunda rápido: pé no chão, tambor, pancada. */
function pancada(s: Saida, freq: number, ate: number, dur: number, vol: number, inicio = 0) {
  tom(s, { freq, ate, dur, vol, inicio, ataque: 0.002 })
  sopro(s, { inicio, dur: 0.02, vol: vol * 0.35, filtro: 'lowpass', freq: 1800 })
}

/** Parciais fora de proporção: é o que faz soar metal de sino, não uma nota comum. */
function sino(s: Saida, freq: number, dur: number, vol: number, inicio = 0) {
  const parciais: [number, number, number][] = [
    [1, 1, 1],
    [2.76, 0.5, 0.7],
    [5.4, 0.25, 0.45],
    [8.93, 0.12, 0.3],
  ]
  for (const [multiplo, ganho, duracao] of parciais) tom(s, { freq: freq * multiplo, dur: dur * duracao, vol: vol * ganho, inicio, ataque: 0.002 })
}

/** A corrente: `quantos` elos tilintando, um depois do outro (`passo` s entre eles), em tons que não se repetem. */
function elos(s: Saida, quantos: number, inicio: number, passo: number, vol: number) {
  for (let i = 0; i < quantos; i++) sino(s, 2600 + ((i * 523) % 1400), 0.05, vol * (1 - (0.4 * i) / quantos), inicio + i * passo)
}

/** Corda dedilhada (koto): ataque seco e brilho que some antes do grave. */
function corda(s: Saida, freq: number, dur: number, vol: number, inicio = 0) {
  tom(s, { tipo: 'triangle', freq, dur, vol, inicio, ataque: 0.003 })
  tom(s, { tipo: 'sawtooth', freq: freq * 2, dur: dur * 0.3, vol: vol * 0.16, inicio, ataque: 0.002, corte: 3200 })
  sopro(s, { inicio, dur: 0.012, vol: vol * 0.25, freq: 3000, q: 0.7 })
}

/** Metal de sopro abafado (trompa): serra com os agudos cortados e entrada mais lenta. */
function trompa(s: Saida, freq: number, dur: number, vol: number, inicio = 0) {
  tom(s, { tipo: 'sawtooth', freq, dur, vol, inicio, ataque: 0.05, corte: 900 })
  tom(s, { tipo: 'sawtooth', freq: freq * 1.003, dur, vol: vol * 0.6, inicio, ataque: 0.06, corte: 900 })
}

// --- passos: um pé no chão de cada peça ------------------------------------------------------
function casco(s: Saida, vol: number, inicio = 0) {
  pancada(s, 320, 170, 0.05, vol, inicio)
  sopro(s, { inicio, dur: 0.03, vol: vol * 0.3, freq: 1100, q: 3 })
}

const PASSOS: Record<string, (s: Saida, indice: number) => void> = {
  // leve e rápido, com o tilintar da katana na bainha
  p: (s) => {
    pancada(s, 150, 95, 0.06, 0.2)
    sopro(s, { dur: 0.035, vol: 0.05, filtro: 'highpass', freq: 1500 })
    tom(s, { freq: 2500, dur: 0.03, vol: 0.012, inicio: 0.01 })
  },
  // pedra pesada no chão
  r: (s) => {
    pancada(s, 92, 44, 0.2, 0.55)
    sopro(s, { dur: 0.14, vol: 0.2, filtro: 'lowpass', freq: 320 })
    sopro(s, { dur: 0.06, vol: 0.05, freq: 900, q: 2 })
  },
  // galope: o par de batidas das patas
  n: (s) => {
    casco(s, 0.2)
    casco(s, 0.15, 0.07)
  },
  // manto arrastando e o cajado tocando o chão a cada dois passos
  b: (s, indice) => {
    sopro(s, { ataque: 0.03, dur: 0.14, vol: 0.05, freq: 1400, q: 0.8 })
    pancada(s, 115, 82, 0.07, 0.12)
    if (indice % 2 === 0) tom(s, { freq: 1500, dur: 0.05, vol: 0.02, inicio: 0.02 })
  },
  // salto fino e um brilho discreto
  q: (s) => {
    sopro(s, { dur: 0.03, vol: 0.09, freq: 2600, q: 2.5 })
    pancada(s, 170, 110, 0.05, 0.12)
    tom(s, { freq: 1760, dur: 0.12, vol: 0.01, inicio: 0.01 })
  },
  // bota pesada e cota de malha
  k: (s) => {
    pancada(s, 112, 58, 0.2, 0.42)
    sopro(s, { dur: 0.09, vol: 0.03, filtro: 'highpass', freq: 5200, inicio: 0.02 })
  },
}

/** Tempo entre um passo e outro, em segundos: quem pesa mais anda mais devagar. */
const RITMO_PASSOS: Record<string, number> = { p: 0.27, r: 0.44, n: 0.24, b: 0.38, q: 0.33, k: 0.46 }

/** Segundos entre um passo e outro da peça andando na velocidade normal; correndo, mais curto. */
export const ritmoDosPassos = (tipo: string, correndo = false) => (RITMO_PASSOS[tipo] ?? 0.32) * (correndo ? 0.72 : 1)

function relincho(s: Saida, inicio = 0, vol = 0.2) {
  const t = s.t + inicio
  const osc = s.ctx.createOscillator()
  osc.type = 'sawtooth'
  const pontos: [number, number][] = [
    [0, 620],
    [0.1, 1150],
    [0.32, 1000],
    [0.55, 1080],
    [0.85, 640],
  ]
  osc.frequency.setValueAtTime(pontos[0][1] * s.v, t)
  for (const [quando, freq] of pontos.slice(1)) osc.frequency.linearRampToValueAtTime(freq * s.v, t + quando)
  // o tremor rápido é o que faz soar relincho, não apito
  const tremor = s.ctx.createOscillator()
  tremor.frequency.value = 13
  const forca = s.ctx.createGain()
  forca.gain.value = 70
  tremor.connect(forca).connect(osc.frequency)
  const voz = s.ctx.createBiquadFilter()
  voz.type = 'bandpass'
  voz.frequency.value = 1500
  voz.Q.value = 1.6
  const g = envelope(s.ctx, t, 0.05, 0.8, vol)
  osc.connect(voz).connect(g).connect(s.destino)
  osc.start(t)
  tremor.start(t)
  osc.stop(t + 0.9)
  tremor.stop(t + 0.9)
}

function queda(s: Saida, grave: number, vol: number) {
  pancada(s, grave * 1.5, grave * 0.6, 0.2, vol)
  sopro(s, { dur: 0.16, vol: vol * 0.3, filtro: 'lowpass', freq: 600 })
  pancada(s, grave * 1.2, grave * 0.7, 0.08, vol * 0.4, 0.17)
}

function quedaDe(grave: number, vol: number) {
  return (s: Saida) => {
    queda(s, grave, vol)
    return 0.4
  }
}

function taiko(s: Saida, vol: number, inicio = 0) {
  pancada(s, 135, 56, 0.42, vol, inicio)
  sopro(s, { inicio, dur: 0.05, vol: vol * 0.2, freq: 700, q: 0.8 })
}

/** O timbre do zumbido do Puxão: o volume (dB) de cada harmônico da nota, do 1º (46,6 Hz) ao 24º (1,1 kHz), medido no
 * áudio de referência do usuário (o mais forte é o 2º; os picos em 2-3, 6-7 e 14-15 são a boca de "ô"). */
const HARMONICOS_DO_PUXAO = [-4.4, 0, -2.7, -15.7, -14.3, -9.7, -7.5, -21.7, -26.2, -23, -29.2, -24.1, -27.2, -21, -18.8, -37.6, -42.8, -39.6, -38.7, -37.8, -41, -44, -47, -50]
/** O que o zumbido muda do áudio pro celular (pedido do usuário: ouvir sem aumentar o volume): os harmônicos acima de
 * 300 Hz (do 7º em diante), que o alto-falante toca, sobem `REALCE_NO_CELULAR` dB, e os três primeiros, que ele não
 * toca e que gastariam a folga do limitador, descem `GRAVE_A_MENOS` dB. A nota grave se ouve mesmo assim, pela
 * sequência dos harmônicos. */
const REALCE_NO_CELULAR = 9
const GRAVE_A_MENOS = 6
const ondasDoPuxao = new WeakMap<Contexto, PeriodicWave>()

/** Uma onda com estes harmônicos (amplitude de cada um, do 1º em diante). As fases de Schroeder espalham o pico de cada
 * harmônico pelo período: a onda fica uns 5 dB menos pontuda que a dente de serra filtrada, e o limitador deixa o som
 * mais alto com o mesmo espectro. */
function ondaDeHarmonicos(ctx: Contexto, amplitudes: number[]): PeriodicWave {
  const total = amplitudes.reduce((soma, a) => soma + a * a, 0)
  const real = new Float32Array(amplitudes.length + 1)
  const imag = new Float32Array(amplitudes.length + 1)
  for (let n = 1; n <= amplitudes.length; n++) {
    let fase = 0
    for (let k = 1; k < n; k++) fase -= (2 * Math.PI * (n - k) * amplitudes[k - 1] ** 2) / total
    real[n] = amplitudes[n - 1] * Math.cos(fase)
    imag[n] = amplitudes[n - 1] * Math.sin(fase)
  }
  return ctx.createPeriodicWave(real, imag)
}

function ondaDoPuxao(ctx: Contexto): PeriodicWave {
  let onda = ondasDoPuxao.get(ctx)
  if (!onda) {
    const ajuste = (i: number) => (i >= 6 ? REALCE_NO_CELULAR : i < 3 ? -GRAVE_A_MENOS : 0)
    onda = ondaDeHarmonicos(
      ctx,
      HARMONICOS_DO_PUXAO.map((db, i) => 10 ** ((db + ajuste(i)) / 20)),
    )
    ondasDoPuxao.set(ctx, onda)
  }
  return onda
}

// --- o tema do jogo ------------------------------------------------------------------------------------------------
// O leitmotif é do usuário (4/12, feito por ele num aplicativo de música): três notas longas e ligadas, a tônica, a
// quarta acima e um tom abaixo dela, sem resolver. No áudio dele é Dó#–Fá#–Mi; aqui vai meio tom acima, em Ré, o tom do
// resto do jogo (o grave do ambiente, o koto, a vitória): Ré–Sol–Fá. A voz é a do áudio, medida: o volume de cada
// harmônico (HARMONICOS_DO_TEMA), o vibrato e o pulsar de volume junto com ele, a entrada lenta da primeira nota e a
// frase que vai diminuindo. Ele volta, variado, nos momentos do jogo: inteiro no começo da partida; rápido e resolvido
// (terminando em Fá#, com os acordes) na vitória; lento e caindo pra tônica na derrota; de vez em quando no koto do
// ambiente; e só o salto de quarta, como assinatura, no xeque e no brilho do começo de toda habilidade.
//
// O tema não leva a variação sorteada de altura (`s.v`) dos outros sons: tem de casar com o Ré do ambiente, e as notas
// de uma frase, entre si.

/** O volume (dB) de cada harmônico da voz do tema, do 1º ao 18º: a média das três notas do áudio do usuário (as três
 * tinham o mesmo perfil por harmônico, então é o timbre do instrumento, não um filtro). */
const HARMONICOS_DO_TEMA = [0, -8, -9, -11, -13, -17, -26, -33, -35, -33, -42, -39, -41, -44, -47, -63, -53, -55]
const ondasDoTema = new WeakMap<Contexto, PeriodicWave>()

function ondaDoTema(ctx: Contexto): PeriodicWave {
  let onda = ondasDoTema.get(ctx)
  if (!onda) {
    onda = ondaDeHarmonicos(
      ctx,
      HARMONICOS_DO_TEMA.map((db) => 10 ** (db / 20)),
    )
    ondasDoTema.set(ctx, onda)
  }
  return onda
}

/** As notas do tema (Hz), em Ré. */
const RE4 = 293.66
const FA4 = 349.23
const FA_SUSTENIDO4 = 369.99
const SOL4 = 392
const LA3 = 220
/** As durações da frase no áudio do usuário (s): cada nota até a seguinte entrar, e a última até apagar. */
const FRASE_DO_TEMA = [1.8, 1.37, 2.3]

interface NotaDoTema {
  freq: number
  inicio: number
  /** Até a nota seguinte entrar (ou até começar a apagar, na última). */
  dur: number
  vol: number
  /** Quanto leva pra crescer (a primeira do áudio entra devagar, em meio segundo). */
  ataque?: number
  /** O quanto ela cai, do pico até o fim da duração (1 = se segura). */
  queda?: number
  /** Quanto leva pra apagar depois da duração: ligada, ela some enquanto a seguinte já soa. */
  solta?: number
}

/** Uma frase na voz do tema: as notas ligadas (cada uma apaga enquanto a seguinte entra, como no áudio), com o vibrato
 * (±5 cents) e o pulsar de volume (±1 dB) que, no áudio, andam juntos a uns 4,3 Hz. */
function vozDoTema(s: Saida, notas: NotaDoTema[], vibrato = 4.3) {
  const { ctx } = s
  const fim = Math.max(...notas.map((n) => n.inicio + n.dur + (n.solta ?? 0.2)))
  // o pulsar: um ganho em série, 1 ± 0,12, pra ele sumir junto com as notas
  const pulso = ctx.createGain()
  pulso.gain.value = 1
  pulso.connect(s.destino)
  const lfo = ctx.createOscillator()
  lfo.frequency.value = vibrato
  const noVolume = ctx.createGain()
  noVolume.gain.value = 0.12
  lfo.connect(noVolume).connect(pulso.gain)
  const naAltura = ctx.createGain()
  naAltura.gain.value = 5
  lfo.connect(naAltura)
  lfo.start(s.t)
  lfo.stop(s.t + fim + 0.05)
  for (const nota of notas) {
    const t = s.t + nota.inicio
    const ataque = Math.max(0.005, nota.ataque ?? 0.08)
    const solta = nota.solta ?? 0.2
    const osc = ctx.createOscillator()
    osc.setPeriodicWave(ondaDoTema(ctx))
    osc.frequency.value = nota.freq
    naAltura.connect(osc.detune)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(nota.vol, t + ataque)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, nota.vol * (nota.queda ?? 0.75)), t + Math.max(ataque + 0.01, nota.dur))
    g.gain.exponentialRampToValueAtTime(0.0001, t + nota.dur + solta)
    osc.connect(g).connect(pulso)
    osc.start(t)
    osc.stop(t + nota.dur + solta + 0.02)
  }
}

/** O tema inteiro, como o usuário o fez: Ré (entrando devagar), Sol e Fá, cada uma mais baixa, a última apagando. */
function temaInteiro(s: Saida, vol: number, inicio = 0) {
  const [primeira, segunda, terceira] = FRASE_DO_TEMA
  vozDoTema(s, [
    { freq: RE4, inicio, dur: primeira, vol, ataque: 0.55, queda: 0.5, solta: 0.15 },
    { freq: SOL4, inicio: inicio + primeira, dur: segunda, vol: vol * 0.6, ataque: 0.06, queda: 0.6, solta: 0.15 },
    { freq: FA4, inicio: inicio + primeira + segunda, dur: terceira - 0.8, vol: vol * 0.55, ataque: 0.1, queda: 0.8, solta: 0.8 },
  ])
  return inicio + primeira + segunda + terceira
}

/** Cada som do jogo. Devolve quanto tempo dura, em segundos. */
export const SONS: Record<string, (s: Saida) => number> = {
  // --- a voz de cada peça, ao ser selecionada
  'selecionar:p': (s) => {
    sopro(s, { dur: 0.1, vol: 0.2, freq: 4500, ate: 6500, q: 4 })
    tom(s, { freq: 3100, dur: 0.16, vol: 0.05, inicio: 0.06 })
    return 0.3
  },
  'selecionar:r': (s) => {
    pancada(s, 180, 80, 0.12, 0.4)
    sopro(s, { dur: 0.09, vol: 0.1, filtro: 'lowpass', freq: 900 })
    return 0.25
  },
  'selecionar:n': (s) => {
    sopro(s, { ataque: 0.02, dur: 0.22, vol: 0.14, freq: 700, ate: 300, q: 1.5 })
    casco(s, 0.2, 0.05)
    return 0.35
  },
  'selecionar:b': (s) => {
    sino(s, 880, 0.7, 0.09)
    return 0.8
  },
  'selecionar:q': (s) => {
    for (const [i, nota] of [1319, 1760, 2349].entries()) tom(s, { freq: nota, dur: 0.3, vol: 0.05, inicio: i * 0.05 })
    return 0.5
  },
  'selecionar:k': (s) => {
    trompa(s, 147, 0.34, 0.14)
    trompa(s, 220, 0.3, 0.1, 0.05)
    return 0.5
  },
  recusa: (s) => {
    pancada(s, 170, 105, 0.07, 0.2)
    pancada(s, 135, 85, 0.09, 0.2, 0.1)
    return 0.25
  },

  // --- movimento especial
  'salto:n': (s) => {
    relincho(s)
    sopro(s, { inicio: 0.35, ataque: 0.15, dur: 0.4, vol: 0.09, freq: 500, ate: 1400, q: 0.8 })
    return 1
  },
  'pouso:n': (s) => {
    casco(s, 0.3)
    casco(s, 0.26, 0.05)
    pancada(s, 100, 48, 0.22, 0.4, 0.03)
    return 0.35
  },
  roque: (s) => {
    sopro(s, { ataque: 0.15, dur: 0.75, vol: 0.2, filtro: 'lowpass', freq: 240, q: 2 })
    for (let i = 0; i < 6; i++) sopro(s, { inicio: 0.08 + i * 0.1, dur: 0.05, vol: 0.05, freq: 1800, q: 4 })
    pancada(s, 96, 46, 0.3, 0.42, 0.75)
    return 1.15
  },

  // --- golpes: o de cada peça
  // a katana saindo da bainha de madeira: o estalo da guarda, a lâmina correndo fina e aguda e o anel do aço
  'katana:saca': (s) => {
    sopro(s, { dur: 0.012, vol: 0.2, freq: 4200, q: 3 })
    sopro(s, { inicio: 0.015, ataque: 0.01, dur: 0.3, vol: 0.3, freq: 2600, ate: 9500, q: 7 })
    tom(s, { inicio: 0.02, freq: 5200, ate: 7400, ataque: 0.01, dur: 0.28, vol: 0.02 })
    sino(s, 3520, 1.5, 0.09, 0.3)
    sino(s, 5280, 0.9, 0.035, 0.3)
    return 1.8
  },
  // o iaido do retalhamento (combate/iaido.ts): o polegar solta a guarda (o clique da boca da saya) e um palmo da lâmina
  // desliza pra fora, devagar, com um fio de anel
  'iaido:desliza': (s) => {
    sopro(s, { dur: 0.008, vol: 0.16, freq: 3800, q: 4 })
    tom(s, { freq: 2900, dur: 0.05, vol: 0.02 })
    sopro(s, { inicio: 0.09, ataque: 0.1, dur: 0.28, vol: 0.12, freq: 3200, ate: 6400, q: 9 })
    sino(s, 4400, 0.8, 0.025, 0.36)
    return 1.2
  },
  // o ar entrando fundo: um chiado que sobe e cresce
  'iaido:inspira': (s) => {
    sopro(s, { ataque: 0.4, dur: 0.28, vol: 0.1, freq: 650, ate: 1500, q: 1.5 })
    sopro(s, { ataque: 0.35, dur: 0.3, vol: 0.04, freq: 2600, ate: 3500, q: 2.5 })
    return 0.75
  },
  // e saindo pela boca, longo e controlado: mais grave, descendo
  'iaido:expira': (s) => {
    sopro(s, { ataque: 0.12, dur: 0.78, vol: 0.11, freq: 1100, ate: 420, q: 1.1, sustenta: 0.6 })
    sopro(s, { ataque: 0.1, dur: 0.6, vol: 0.03, freq: 2400, ate: 1500, q: 2 })
    return 1
  },
  // a katana girando na mão: o ar cortado pela lâmina, a cada meia volta
  'katana:gira': (s) => {
    sopro(s, { ataque: 0.03, dur: 0.1, vol: 0.2, freq: 900, ate: 2800, q: 2.4 })
    return 0.18
  },
  // a espada larga saindo da bainha de couro: um arrasto mais grave e mais longo e um anel mais baixo
  'espada:saca': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.44, vol: 0.27, freq: 700, ate: 2900, q: 2.2 })
    tom(s, { tipo: 'sawtooth', freq: 170, ate: 250, ataque: 0.06, dur: 0.38, vol: 0.035, corte: 1100 })
    sopro(s, { inicio: 0.42, dur: 0.02, vol: 0.12, freq: 2400, q: 2 })
    sino(s, 1480, 1, 0.08, 0.45)
    return 1.5
  },
  // as duas kunais saindo dos estojos das coxas: dois raspões curtos e agudos, quase juntos, e o tilintar dos anéis
  'kunai:saca': (s) => {
    sopro(s, { ataque: 0.01, dur: 0.12, vol: 0.2, freq: 2600, ate: 5200, q: 3 })
    sopro(s, { inicio: 0.07, ataque: 0.01, dur: 0.11, vol: 0.18, freq: 2900, ate: 5600, q: 3 })
    sino(s, 3300, 0.35, 0.04, 0.12)
    sino(s, 3700, 0.3, 0.03, 0.17)
    return 0.6
  },
  // a kunai arremessada: o assobio curto e agudo cortando o ar; e cravando na peça, o baque seco com o metal vibrando
  'kunai:arremessa': (s) => {
    sopro(s, { ataque: 0.01, dur: 0.16, vol: 0.22, freq: 1800, ate: 4800, q: 2.6 })
    tom(s, { freq: 2400, ate: 1600, ataque: 0.01, dur: 0.14, vol: 0.03 })
    return 0.25
  },
  'kunai:crava': (s) => {
    pancada(s, 210, 120, 0.07, 0.32)
    sopro(s, { dur: 0.04, vol: 0.2, freq: 3200, q: 3 })
    sino(s, 2900, 0.25, 0.03, 0.01)
    return 0.3
  },
  // a Ceifadora (pedido do usuário, 12/12): a corrente tilintando ao sair do cinto e o raspão da foice
  'ceifadora:saca': (s) => {
    sopro(s, { ataque: 0.03, dur: 0.26, vol: 0.2, freq: 1500, ate: 3800, q: 2.4 })
    elos(s, 6, 0.02, 0.045, 0.03)
    sino(s, 2100, 0.3, 0.035, 0.24)
    return 0.6
  },
  // cada meia volta do giro: o vento da foice passando e a corrente chiando
  'ceifadora:gira': (s) => {
    sopro(s, { ataque: 0.09, dur: 0.16, vol: 0.18, freq: 380, ate: 1400, q: 1.6 })
    sopro(s, { inicio: 0.05, ataque: 0.04, dur: 0.12, vol: 0.06, freq: 4200, q: 5 })
    elos(s, 2, 0.06, 0.07, 0.018)
    return 0.32
  },
  // a foice sai: o assobio longo e a corrente desenrolando atrás
  'ceifadora:solta': (s) => {
    sopro(s, { ataque: 0.02, dur: 0.32, vol: 0.24, freq: 900, ate: 3600, q: 2.2 })
    tom(s, { freq: 1900, ate: 1200, ataque: 0.02, dur: 0.28, vol: 0.025 })
    elos(s, 9, 0.03, 0.03, 0.025)
    return 0.45
  },
  // engancha na peça: o baque seco e o metal vibrando
  'ceifadora:crava': (s) => {
    pancada(s, 190, 100, 0.08, 0.36)
    sopro(s, { dur: 0.05, vol: 0.2, freq: 2800, q: 3 })
    sino(s, 1700, 0.35, 0.035, 0.01)
    return 0.4
  },
  // o corte: o chiado da lâmina atravessando e o baque, com o anel do metal
  'ceifadora:corta': (s) => {
    sopro(s, { ataque: 0.01, dur: 0.1, vol: 0.24, freq: 2200, ate: 6200, q: 2 })
    pancada(s, 160, 60, 0.26, 0.5, 0.05)
    sopro(s, { inicio: 0.05, ataque: 0.005, dur: 0.3, vol: 0.18, freq: 3600, ate: 500, q: 4 })
    sino(s, 1240, 0.6, 0.045, 0.05)
    return 0.75
  },
  // a foice cravando no tabuleiro: a pancada na madeira, a lasca e a corrente caindo frouxa
  'ceifadora:chao': (s) => {
    pancada(s, 120, 48, 0.24, 0.55)
    sopro(s, { dur: 0.08, vol: 0.18, filtro: 'lowpass', freq: 1300 })
    sopro(s, { inicio: 0.01, dur: 0.05, vol: 0.12, freq: 3000, q: 2 })
    elos(s, 7, 0.06, 0.035, 0.02)
    return 0.55
  },
  // o puxão da corrente e a foice voltando: o tranco, os elos correndo e o vento
  'ceifadora:recolhe': (s) => {
    pancada(s, 240, 160, 0.05, 0.18)
    sopro(s, { inicio: 0.04, ataque: 0.06, dur: 0.3, vol: 0.16, freq: 1200, ate: 500, q: 1.8 })
    elos(s, 10, 0.03, 0.03, 0.024)
    sino(s, 2300, 0.25, 0.03, 0.4)
    return 0.7
  },
  // o Nunchaku (pedido do usuário, 14/12): sai do cinto com a corrente tilintando e o aço batendo um no outro
  'nunchaku:saca': (s) => {
    sopro(s, { ataque: 0.02, dur: 0.16, vol: 0.16, freq: 1300, ate: 3200, q: 2.2 })
    elos(s, 4, 0.03, 0.04, 0.025)
    pancada(s, 420, 300, 0.04, 0.12, 0.14)
    sino(s, 2500, 0.25, 0.03, 0.15)
    return 0.45
  },
  // cada giro com força: o assobio curto do bastão passando, subindo de tom, e a corrente chiando
  'nunchaku:gira': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.12, vol: 0.2, freq: 700, ate: 2600, q: 1.8 })
    elos(s, 1, 0.04, 0.05, 0.016)
    return 0.22
  },
  // o bastão na costela (ou nas patas do cavalo): o estalo seco do aço e o eco curto
  'nunchaku:golpe': (s) => {
    sopro(s, { ataque: 0.02, dur: 0.06, vol: 0.2, freq: 900, ate: 3400, q: 1.4 })
    pancada(s, 260, 120, 0.22, 0.4, 0.05)
    sopro(s, { inicio: 0.05, dur: 0.03, vol: 0.22, freq: 3000, q: 2 })
    sino(s, 1900, 0.3, 0.03, 0.06)
    return 0.45
  },
  // o da cabeça, o que decide: o assobio descendo e a pancada mais grave, com a corrente estalando
  'nunchaku:final': (s) => {
    tom(s, { freq: 1600, ate: 700, ataque: 0.02, dur: 0.14, vol: 0.035 })
    sopro(s, { ataque: 0.03, dur: 0.12, vol: 0.24, freq: 600, ate: 2800, q: 1.2 })
    pancada(s, 170, 60, 0.42, 0.6, 0.12)
    sopro(s, { inicio: 0.12, dur: 0.04, vol: 0.26, freq: 2600, q: 1.6 })
    elos(s, 3, 0.13, 0.03, 0.02)
    sino(s, 1500, 0.45, 0.035, 0.14)
    return 0.7
  },
  // o cavalo cai de joelhos com o golpe nas patas: o baque grave dos dois joelhos no chão e o relincho de dor
  'nunchaku:ajoelha': (s) => {
    pancada(s, 110, 55, 0.3, 0.5)
    pancada(s, 95, 50, 0.26, 0.4, 0.07)
    relincho(s, 0.05, 0.13)
    return 1
  },
  // o bastão volta pra baixo do braço: a corrente chiando e o aço batendo de leve no outro bastão
  'nunchaku:pega': (s) => {
    sopro(s, { ataque: 0.03, dur: 0.08, vol: 0.12, freq: 800, ate: 1800, q: 1.6 })
    elos(s, 3, 0.04, 0.03, 0.02)
    pancada(s, 520, 380, 0.05, 0.1, 0.1)
    sino(s, 2600, 0.2, 0.025, 0.12)
    return 0.4
  },
  // os Moinhos Gêmeos, as tonfas (pedido do usuário, 14/12): cada volta delas na mão, o vento grave do bastão
  'tonfa:gira': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.14, vol: 0.18, freq: 420, ate: 1700, q: 1.5 })
    return 0.22
  },
  // a ponta curta ou o bastão no corpo: o baque abafado do aço com o tranco
  'tonfa:golpe': (s) => {
    sopro(s, { ataque: 0.02, dur: 0.06, vol: 0.18, freq: 700, ate: 2600, q: 1.2 })
    pancada(s, 200, 80, 0.3, 0.45, 0.05)
    sopro(s, { inicio: 0.05, dur: 0.12, vol: 0.14, filtro: 'lowpass', freq: 1200, ate: 300 })
    sino(s, 1200, 0.25, 0.025, 0.06)
    return 0.5
  },
  // as duas juntas no peito: a pancada dobrada e grave, que joga longe
  'tonfa:final': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.1, vol: 0.26, freq: 420, ate: 2200, q: 1 })
    pancada(s, 120, 40, 0.5, 0.7, 0.08)
    pancada(s, 150, 55, 0.3, 0.5, 0.1)
    sopro(s, { inicio: 0.08, dur: 0.25, vol: 0.2, filtro: 'lowpass', freq: 1400, ate: 200 })
    sino(s, 1100, 0.4, 0.035, 0.09)
    return 0.75
  },
  // o arsenal (pedido do usuário, 27/12: as 15 armas novas, pecas/arsenal). Os sons de todas, presos aos momentos de
  // cada coreografia; o `tom` de cada momento os deixa mais graves ou agudos (o turíbulo, a rapieira, a âncora).
  // A arma sai do lugar: o couro raspando e um anel curto do metal
  'arsenal:saca': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.3, vol: 0.2, freq: 800, ate: 2600, q: 2 })
    sino(s, 1700, 0.5, 0.04, 0.3)
    return 0.9
  },
  // e volta: o arrasto descendo e o estalo da trava
  'arsenal:guarda': (s) => {
    sopro(s, { ataque: 0.03, dur: 0.26, vol: 0.16, freq: 2400, ate: 900, q: 2 })
    sopro(s, { inicio: 0.27, dur: 0.012, vol: 0.14, freq: 3400, q: 3 })
    return 0.5
  },
  // a lâmina cortando o ar e entrando: o chiado subindo e o rasgo curto
  'arsenal:corte': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.12, vol: 0.24, freq: 900, ate: 3600, q: 2.2 })
    sopro(s, { inicio: 0.11, dur: 0.07, vol: 0.18, freq: 2200, ate: 900, q: 1.2 })
    pancada(s, 260, 110, 0.12, 0.2, 0.11)
    return 0.4
  },
  // o vento de um golpe largo ou de um arremesso
  'arsenal:sopro': (s) => {
    sopro(s, { ataque: 0.08, dur: 0.22, vol: 0.2, freq: 380, ate: 1500, q: 1.3 })
    return 0.35
  },
  // a pancada no corpo: o baque grave com o tranco
  'arsenal:pancada': (s) => {
    pancada(s, 160, 50, 0.4, 0.6)
    sopro(s, { dur: 0.18, vol: 0.18, filtro: 'lowpass', freq: 1300, ate: 220 })
    return 0.5
  },
  // metal batendo em metal (o escudo, o colar do tridente, o elmo)
  'arsenal:metal': (s) => {
    pancada(s, 300, 140, 0.12, 0.3)
    sino(s, 1320, 0.6, 0.06)
    sino(s, 1910, 0.4, 0.03, 0.005)
    return 0.7
  },
  // a corrente correndo e tilintando
  'arsenal:corrente': (s) => {
    elos(s, 6, 0, 0.035, 0.035)
    sopro(s, { ataque: 0.04, dur: 0.2, vol: 0.06, freq: 2800, q: 3 })
    return 0.45
  },
  // a ponta entrando: o estalo seco e o rasgo
  'arsenal:crava': (s) => {
    sopro(s, { dur: 0.015, vol: 0.2, freq: 3000, q: 2 })
    pancada(s, 220, 90, 0.16, 0.35, 0.01)
    sopro(s, { inicio: 0.02, dur: 0.1, vol: 0.12, freq: 1400, ate: 500, q: 1 })
    return 0.35
  },
  // a arma no chão: o baque fundo e a poeira
  'arsenal:chao': (s) => {
    pancada(s, 90, 30, 0.6, 0.8)
    sopro(s, { dur: 0.5, vol: 0.18, filtro: 'lowpass', freq: 900, ate: 120 })
    sopro(s, { inicio: 0.03, dur: 0.3, vol: 0.06, freq: 2200, ate: 700, q: 0.8 })
    return 0.9
  },
  // a corda (do arco, das boleadeiras, o couro do chicote) esticando e soltando
  'arsenal:corda': (s) => {
    corda(s, 110, 0.35, 0.16)
    sopro(s, { ataque: 0.02, dur: 0.08, vol: 0.08, freq: 1800, q: 2 })
    return 0.45
  },
  // a flecha de luz saindo: o zunido que vai embora
  'arsenal:flecha': (s) => {
    corda(s, 140, 0.25, 0.14)
    tom(s, { freq: 1900, ate: 900, dur: 0.3, vol: 0.05 })
    sopro(s, { ataque: 0.02, dur: 0.3, vol: 0.12, freq: 2600, ate: 1100, q: 3 })
    return 0.45
  },
  // o estalo do chicote passando do som
  'arsenal:estalo': (s) => {
    sopro(s, { ataque: 0.06, dur: 0.06, vol: 0.12, freq: 1200, ate: 4200, q: 1.5 })
    sopro(s, { inicio: 0.065, dur: 0.01, vol: 0.4, filtro: 'highpass', freq: 1800 })
    pancada(s, 900, 200, 0.03, 0.18, 0.065)
    return 0.3
  },
  // os leques abrindo num estalo (as varetas batendo uma na outra)
  'arsenal:abre': (s) => {
    for (let i = 0; i < 5; i++) sopro(s, { inicio: i * 0.012, dur: 0.008, vol: 0.12, freq: 3200 + i * 300, q: 4 })
    sino(s, 2600, 0.3, 0.025, 0.06)
    return 0.4
  },
  // a arma girando: o ar cortado a cada volta
  'arsenal:gira': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.12, vol: 0.18, freq: 500, ate: 2000, q: 1.8 })
    sopro(s, { inicio: 0.15, ataque: 0.04, dur: 0.1, vol: 0.13, freq: 600, ate: 2200, q: 1.8 })
    return 0.3
  },
  // a fumaça do turíbulo: um sopro macio e a brasa estalando
  'arsenal:fumaca': (s) => {
    sopro(s, { ataque: 0.12, dur: 0.4, vol: 0.1, freq: 700, ate: 400, q: 0.8, sustenta: 0.5 })
    sopro(s, { inicio: 0.08, dur: 0.006, vol: 0.08, freq: 3600, q: 4 })
    sopro(s, { inicio: 0.21, dur: 0.006, vol: 0.06, freq: 4100, q: 4 })
    return 0.6
  },
  // a carga parada: o zumbido grave crescendo
  'arsenal:carga': (s) => {
    tom(s, { tipo: 'sawtooth', freq: 70, ate: 110, ataque: 0.3, dur: 0.25, vol: 0.05, corte: 600 })
    sopro(s, { ataque: 0.3, dur: 0.2, vol: 0.08, freq: 500, ate: 1400, q: 2 })
    return 0.6
  },
  // puxando a peça presa: o arrasto dos pés e o tranco
  'arsenal:puxa': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.35, vol: 0.12, filtro: 'lowpass', freq: 900, ate: 300 })
    pancada(s, 140, 60, 0.2, 0.3, 0.02)
    return 0.45
  },
  // o Arco (pedido do usuário, 2/1/2027): a mão na aljava (o couro e as flechas batendo uma na outra)
  'arco:aljava': (s) => {
    sopro(s, { ataque: 0.03, dur: 0.14, vol: 0.09, filtro: 'lowpass', freq: 900, ate: 500 })
    for (const [i, t] of [0.05, 0.075, 0.115].entries()) sopro(s, { inicio: t, dur: 0.006, vol: 0.09 - i * 0.02, freq: 2100 + i * 380, q: 5 })
    return 0.3
  },
  // a flecha saindo da aljava: a haste raspando na boca e as penas
  'arco:saca': (s) => {
    sopro(s, { ataque: 0.03, dur: 0.13, vol: 0.1, freq: 1700, ate: 3800, q: 3 })
    sopro(s, { inicio: 0.1, ataque: 0.01, dur: 0.05, vol: 0.06, freq: 900, q: 1 })
    return 0.25
  },
  // o encaixe na corda: o estalo seco e o dente da polia
  'arco:encaixa': (s) => {
    sopro(s, { dur: 0.006, vol: 0.16, freq: 3600, q: 6 })
    tom(s, { freq: 2400, dur: 0.03, vol: 0.03 })
    sino(s, 3300, 0.18, 0.02, 0.01)
    return 0.3
  },
  // puxando a corda: os braços rangendo e a catraca das polias, um dente atrás do outro, cada vez mais juntos
  'arco:puxa': (s) => {
    sopro(s, { ataque: 0.25, dur: 0.55, vol: 0.08, filtro: 'lowpass', freq: 420, ate: 260, sustenta: 0.6 })
    tom(s, { tipo: 'sawtooth', freq: 52, ate: 74, ataque: 0.3, dur: 0.45, vol: 0.028, corte: 420 })
    for (let i = 0; i < 8; i++) sopro(s, { inicio: 0.06 + 0.09 * i ** 0.85, dur: 0.005, vol: 0.05, freq: 2900 + (i % 3) * 260, q: 8 })
    return 0.9
  },
  // a flecha rompendo o som: o estalo duplo do ar, o rasgo e o estrondo grave que rola
  'arsenal:estrondo': (s) => {
    sopro(s, { dur: 0.008, vol: 0.42, filtro: 'highpass', freq: 1500 })
    sopro(s, { inicio: 0.014, dur: 0.008, vol: 0.32, filtro: 'highpass', freq: 1500 })
    pancada(s, 64, 26, 0.75, 0.7, 0.01)
    sopro(s, { inicio: 0.01, ataque: 0.01, dur: 0.9, vol: 0.2, filtro: 'lowpass', freq: 700, ate: 90 })
    sopro(s, { ataque: 0.01, dur: 0.2, vol: 0.14, freq: 900, ate: 3400, q: 1.4 })
    tom(s, { freq: 2400, ate: 700, dur: 0.22, vol: 0.03 })
    return 1.1
  },
  // a Espada Antiga (o id continua `montante`): as fivelas do suporte abrindo, a lâmina subindo pelo suporte, a espada
  // grande saindo das costas, o corte que racha a peça, a lâmina no chão, a volta e as fivelas fechando
  'montante:solta': (s) => {
    for (const [i, inicio] of [0, 0.07].entries()) {
      sopro(s, { inicio, dur: 0.012, vol: 0.2, freq: 3000 + i * 500, q: 4 })
      pancada(s, 420, 180, 0.04, 0.12, inicio)
    }
    sopro(s, { inicio: 0.02, ataque: 0.03, dur: 0.18, vol: 0.07, filtro: 'lowpass', freq: 700, ate: 300 })
    return 0.3
  },
  'montante:desliza': (s) => {
    sopro(s, { ataque: 0.03, dur: 0.2, vol: 0.16, freq: 900, ate: 2400, q: 3 })
    tom(s, { tipo: 'sawtooth', freq: 300, ate: 420, ataque: 0.03, dur: 0.18, vol: 0.02, corte: 1400 })
    pancada(s, 160, 80, 0.08, 0.22, 0.18)
    return 0.35
  },
  'montante:prende': (s) => {
    pancada(s, 150, 70, 0.1, 0.24)
    for (const [i, inicio] of [0.12, 0.2].entries()) {
      sopro(s, { inicio, dur: 0.012, vol: 0.18, freq: 3400 - i * 400, q: 4 })
      pancada(s, 460, 200, 0.04, 0.1, inicio)
    }
    return 0.35
  },
  'montante:saca': (s) => {
    sopro(s, { ataque: 0.06, dur: 0.5, vol: 0.26, freq: 600, ate: 2600, q: 2.2 })
    tom(s, { tipo: 'sawtooth', freq: 140, ate: 210, ataque: 0.06, dur: 0.45, vol: 0.035, corte: 1000 })
    sino(s, 1240, 1.2, 0.08, 0.5)
    return 1.6
  },
  'montante:corta': (s) => {
    sopro(s, { ataque: 0.06, dur: 0.14, vol: 0.3, freq: 500, ate: 3000, q: 1.6 })
    pancada(s, 180, 60, 0.3, 0.55, 0.12)
    sopro(s, { inicio: 0.12, dur: 0.16, vol: 0.2, freq: 1800, ate: 500, q: 1 })
    return 0.55
  },
  'montante:crava': (s) => {
    pancada(s, 100, 35, 0.5, 0.7)
    sino(s, 880, 1, 0.05, 0.01)
    sopro(s, { dur: 0.4, vol: 0.16, filtro: 'lowpass', freq: 900, ate: 150 })
    return 1.1
  },
  'montante:guarda': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.45, vol: 0.2, freq: 2600, ate: 700, q: 2 })
    sopro(s, { inicio: 0.48, dur: 0.015, vol: 0.16, freq: 2400, q: 3 })
    pancada(s, 200, 90, 0.1, 0.2, 0.48)
    return 0.7
  },
  // a Foice dos Caminhos (pedido do usuário, 14/12; os cortes de vento, 15/12): erguida, o aço grande raspando e um sino
  // grave, sombrio
  'foice:ergue': (s) => {
    sopro(s, { ataque: 0.08, dur: 0.4, vol: 0.14, freq: 600, ate: 2200, q: 2 })
    sino(s, 220, 1.2, 0.05, 0.1)
    sino(s, 330, 1, 0.03, 0.12)
    return 1.2
  },
  // cada volta do giro por cima da cabeça: o vento longo e grave da lâmina dando a volta
  'foice:gira': (s) => {
    sopro(s, { ataque: 0.12, dur: 0.38, vol: 0.24, freq: 260, ate: 1300, q: 1.3 })
    sopro(s, { inicio: 0.1, ataque: 0.06, dur: 0.26, vol: 0.08, freq: 3800, q: 5 })
    return 0.5
  },
  // o corte de vento maior atravessando a peça: o chiado do corte e o anel do aço
  'foice:corta': (s) => {
    sopro(s, { ataque: 0.01, dur: 0.12, vol: 0.26, freq: 2000, ate: 6400, q: 2 })
    pancada(s, 140, 50, 0.24, 0.5, 0.05)
    sopro(s, { inicio: 0.05, ataque: 0.005, dur: 0.36, vol: 0.18, freq: 3400, ate: 400, q: 4 })
    sino(s, 880, 0.8, 0.045, 0.05)
    return 0.9
  },
  // o golpe soltando o corte de vento: o assobio da lâmina subindo e o chiado do vento indo embora, com um fio de aço
  'foice:vento': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.14, vol: 0.24, freq: 500, ate: 3200, q: 1.4 })
    sopro(s, { inicio: 0.08, ataque: 0.02, dur: 0.42, vol: 0.15, freq: 5200, ate: 1600, q: 3 })
    tom(s, { freq: 1500, ate: 1100, ataque: 0.01, dur: 0.18, vol: 0.02, inicio: 0.08 })
    return 0.6
  },
  // o corte de vento acertando a peça: o estalo do ar cortando e a pancada surda
  'foice:acerta': (s) => {
    sopro(s, { ataque: 0.005, dur: 0.08, vol: 0.26, freq: 2600, ate: 7000, q: 2 })
    pancada(s, 160, 70, 0.16, 0.4, 0.02)
    sopro(s, { inicio: 0.03, ataque: 0.01, dur: 0.25, vol: 0.12, freq: 3000, ate: 900, q: 2.5 })
    return 0.4
  },
  'golpe:p': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.1, vol: 0.2, freq: 900, ate: 3600, q: 1.2 })
    tom(s, { freq: 2600, ate: 1900, dur: 0.22, vol: 0.05, inicio: 0.12 })
    pancada(s, 180, 80, 0.09, 0.28, 0.12)
    return 0.4
  },
  'marreta:ergue': (s) => {
    // a força de levantar e, no fim, o peso descendo: casa com o tempo do golpe (quadroDaMarretada, tocado 0,06 s depois
    // do começo: a arma sai das costas e chega no alto em 0,84 s)
    sopro(s, { inicio: 0.24, ataque: 0.2, dur: 0.22, vol: 0.09, freq: 180, ate: 520, q: 1 })
    tom(s, { tipo: 'sawtooth', freq: 62, ate: 82, inicio: 0.24, ataque: 0.25, dur: 0.25, vol: 0.05, corte: 260 })
    sopro(s, { inicio: 0.78, ataque: 0.1, dur: 0.05, vol: 0.28, freq: 300, ate: 1900, q: 0.9 })
    return 0.95
  },
  // a arma da torre saindo das costas: o estalo da correia de couro e o arrasto pesado do cabo passando pelo ombro
  'marreta:saca': (s) => {
    sopro(s, { dur: 0.03, vol: 0.14, freq: 900, q: 2 })
    sopro(s, { inicio: 0.03, ataque: 0.06, dur: 0.3, vol: 0.17, freq: 380, ate: 1400, q: 1.6 })
    tom(s, { tipo: 'sawtooth', freq: 90, ate: 130, inicio: 0.03, ataque: 0.06, dur: 0.28, vol: 0.03, corte: 600 })
    return 0.5
  },
  // e voltando pras costas: o arrasto descendo e o baque surdo do peso encostando
  'marreta:guarda': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.24, vol: 0.15, freq: 1200, ate: 420, q: 1.6 })
    pancada(s, 120, 70, 0.08, 0.2, 0.02)
    return 0.45
  },
  'marreta:impacto': (s) => {
    pancada(s, 104, 27, 0.7, 0.8)
    sopro(s, { dur: 0.5, vol: 0.38, filtro: 'lowpass', freq: 1900, ate: 130 })
    // a madeira rachando e as lascas caindo
    for (let i = 0; i < 7; i++) {
      sopro(s, { inicio: 0.03 + i * 0.075 + Math.random() * 0.03, dur: 0.018, vol: 0.09 - i * 0.008, freq: 1500 + Math.random() * 2200, q: 5 })
    }
    return 1
  },
  esmagado: (s) => {
    tom(s, { tipo: 'sawtooth', freq: 330, ate: 62, dur: 0.17, vol: 0.13, corte: 900 })
    return 0.25
  },
  'golpe:n': (s) => {
    relincho(s, 0, 0.13)
    pancada(s, 105, 44, 0.32, 0.72)
    casco(s, 0.3, 0.02)
    sopro(s, { inicio: 0.08, ataque: 0.12, dur: 0.55, vol: 0.11, freq: 1000, ate: 300, q: 0.9 })
    return 1
  },
  'magia:b': (s) => {
    tom(s, { freq: 320, ate: 1500, ataque: 0.1, dur: 0.4, vol: 0.08 })
    tom(s, { freq: 480, ate: 2250, ataque: 0.1, dur: 0.4, vol: 0.04 })
    sopro(s, { ataque: 0.1, dur: 0.42, vol: 0.06, freq: 900, ate: 3200, q: 1.5 })
    for (let i = 0; i < 4; i++) tom(s, { freq: 2200 + i * 420, dur: 0.12, vol: 0.016, inicio: 0.1 + i * 0.09 })
    return 0.65
  },
  'explosao:b': (s) => {
    sopro(s, { dur: 0.58, vol: 0.34, filtro: 'lowpass', freq: 3200, ate: 170 })
    pancada(s, 122, 40, 0.42, 0.55)
    sino(s, 1400, 0.65, 0.05)
    return 0.8
  },
  'raio:q': (s) => {
    sopro(s, { dur: 0.04, vol: 0.5, filtro: 'highpass', freq: 2500 })
    sopro(s, { inicio: 0.05, dur: 0.05, vol: 0.32, filtro: 'highpass', freq: 3500 })
    tom(s, { tipo: 'sawtooth', freq: 92, ate: 58, dur: 0.3, vol: 0.13, corte: 2400 })
    // o trovão vem logo atrás
    sopro(s, { inicio: 0.1, ataque: 0.05, dur: 1.3, vol: 0.32, filtro: 'lowpass', freq: 420, ate: 70, q: 0.7 })
    return 1.55
  },
  'onda:k': (s) => {
    pancada(s, 66, 30, 0.8, 0.62)
    sino(s, 98, 2.2, 0.17)
    sopro(s, { ataque: 0.04, dur: 0.75, vol: 0.14, freq: 700, ate: 200, q: 0.8 })
    return 2.3
  },
  // --- os ataques de cada arma
  // retalhamento: cada corte é um assobio do aço cortando o ar
  'retalho:corte': (s) => {
    sopro(s, { ataque: 0.01, dur: 0.11, vol: 0.24, freq: 1400, ate: 7000, q: 4 })
    tom(s, { inicio: 0.06, freq: 4300, ate: 2600, dur: 0.12, vol: 0.03 })
    sopro(s, { inicio: 0.07, dur: 0.02, vol: 0.1, freq: 3000, q: 2 })
    return 0.25
  },
  // e a peça se desfazendo: um baque seco e os pedacinhos batendo e rolando no tabuleiro
  'retalho:pedacos': (s) => {
    pancada(s, 160, 70, 0.14, 0.32)
    for (let i = 0; i < 16; i++) {
      const quando = 0.08 + i * 0.045 + Math.random() * 0.05
      sopro(s, { inicio: quando, dur: 0.012, vol: 0.09 * (1 - i / 18), freq: 1800 + Math.random() * 3500, q: 6 })
      if (i % 3 === 0) tom(s, { inicio: quando, freq: 900 + Math.random() * 700, dur: 0.05, vol: 0.02 })
    }
    return 1
  },
  // machado: o golpe pesado que racha a peça no meio, com a lâmina rasgando
  'machado:corte': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.12, vol: 0.22, freq: 500, ate: 2400, q: 1.2 })
    pancada(s, 150, 55, 0.3, 0.6, 0.1)
    sopro(s, { inicio: 0.1, ataque: 0.005, dur: 0.32, vol: 0.2, freq: 3200, ate: 420, q: 4 })
    sino(s, 820, 0.5, 0.04, 0.1)
    return 0.7
  },
  // os Martelos do Juízo (pedido do usuário, 12/12): os dois saindo das costas, um logo depois do outro, com o anel do aço
  'martelos:saca': (s) => {
    sopro(s, { dur: 0.03, vol: 0.14, freq: 900, q: 2 })
    sopro(s, { inicio: 0.03, ataque: 0.05, dur: 0.22, vol: 0.15, freq: 420, ate: 1500, q: 1.6 })
    sopro(s, { inicio: 0.12, ataque: 0.05, dur: 0.22, vol: 0.13, freq: 480, ate: 1700, q: 1.6 })
    sino(s, 1480, 0.35, 0.03, 0.2)
    sino(s, 1620, 0.35, 0.025, 0.3)
    return 0.7
  },
  // o esquerdo sai da mão por baixo e sobe girando: o vento de cada volta, cada vez mais longe
  'martelos:arremessa': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.18, vol: 0.24, freq: 500, ate: 2600, q: 1.3 })
    for (let i = 0; i < 4; i++) sopro(s, { inicio: 0.16 + i * 0.13, ataque: 0.04, dur: 0.09, vol: 0.12 * (1 - i / 5), freq: 700, ate: 1600, q: 1.8 })
    return 0.75
  },
  // lá no alto, parado, o juízo: a gema acende, um sino grave e o brilho subindo
  'martelos:juizo': (s) => {
    sino(s, 660, 1.1, 0.06)
    sino(s, 990, 0.9, 0.035, 0.05)
    sopro(s, { ataque: 0.25, dur: 0.6, vol: 0.08, freq: 2400, ate: 5200, q: 3 })
    return 1.1
  },
  // a pancada no peito, a única: derruba
  'martelos:peito': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.1, vol: 0.26, freq: 420, ate: 2200, q: 1 })
    pancada(s, 110, 40, 0.38, 0.7, 0.08)
    sopro(s, { inicio: 0.08, dur: 0.25, vol: 0.2, filtro: 'lowpass', freq: 1400, ate: 200 })
    sino(s, 980, 0.45, 0.035, 0.08)
    return 0.7
  },
  // o martelo do alto descendo: o assobio que cai de tom, girando
  'martelos:desce': (s) => {
    tom(s, { freq: 1700, ate: 520, ataque: 0.05, dur: 0.7, vol: 0.04 })
    for (let i = 0; i < 5; i++) sopro(s, { inicio: i * 0.13, ataque: 0.03, dur: 0.08, vol: 0.06 + i * 0.025, freq: 600 + i * 120, ate: 1800, q: 1.8 })
    return 0.75
  },
  // cai no peito: o estrondo, o chão rachando e o aço vibrando muito tempo
  'martelos:esmaga': (s) => {
    sopro(s, { dur: 0.08, vol: 0.5, freq: 2400, q: 0.5 })
    pancada(s, 90, 26, 0.85, 0.8)
    pancada(s, 150, 60, 0.25, 0.35, 0.01)
    for (let i = 0; i < 7; i++) sopro(s, { inicio: 0.03 + i * 0.07 + Math.random() * 0.03, dur: 0.02, vol: 0.12 - i * 0.012, freq: 1500 + Math.random() * 2200, q: 5 })
    sino(s, 720, 1.2, 0.05, 0.02)
    return 1.3
  },
  // o martelo volta pra mão: o tapa do cabo na palma
  'martelos:pega': (s) => {
    pancada(s, 260, 160, 0.05, 0.3)
    sino(s, 1700, 0.3, 0.03, 0.01)
    return 0.35
  },
  // maça: os espinhos entrando, o tranco da peça presa e o chacoalhar até ela soltar
  'maca:espinhos': (s) => {
    pancada(s, 120, 50, 0.35, 0.62)
    sino(s, 1100, 0.35, 0.05)
    sopro(s, { dur: 0.08, vol: 0.18, freq: 1800, q: 3 })
    return 0.6
  },
  'maca:sacode': (s) => {
    for (let i = 0; i < 4; i++) {
      sopro(s, { inicio: i * 0.16, ataque: 0.03, dur: 0.1, vol: 0.14, freq: 400, ate: 1300, q: 1 })
      sopro(s, { inicio: i * 0.16 + 0.07, dur: 0.02, vol: 0.06, freq: 2400, q: 4 })
    }
    return 0.75
  },
  'maca:solta': (s) => {
    sopro(s, { ataque: 0.1, dur: 0.3, vol: 0.12, freq: 1200, ate: 300, q: 1 })
    pancada(s, 140, 60, 0.22, 0.38, 0.32)
    return 0.6
  },
  // cristal: notas de vidro subindo enquanto ele se forma
  // o livro de magia do bispo: a capa batendo ao abrir, as folhas virando depressa e o feitiço saindo, um sino
  // subindo com o sopro
  'livro:abre': (s) => {
    pancada(s, 180, 110, 0.06, 0.22)
    sopro(s, { inicio: 0.01, ataque: 0.04, dur: 0.22, vol: 0.14, freq: 2400, ate: 1400, q: 0.9 })
    return 0.3
  },
  'livro:folheia': (s) => {
    for (let i = 0; i < 5; i++) sopro(s, { inicio: i * 0.11 + Math.random() * 0.02, ataque: 0.01, dur: 0.07, vol: 0.12, freq: 3800 + Math.random() * 1500, ate: 2200, q: 1.2 })
    return 0.65
  },
  'livro:feitico': (s) => {
    sino(s, 880, 0.5, 0.12)
    sino(s, 1320, 0.45, 0.08, 0.06)
    tom(s, { freq: 440, ate: 1320, ataque: 0.02, dur: 0.3, vol: 0.06, tipo: 'triangle' })
    sopro(s, { ataque: 0.03, dur: 0.3, vol: 0.16, freq: 1200, ate: 4200, q: 1.3 })
    return 0.6
  },
  'cristal:convoca': (s) => {
    const notas = [1760, 2093, 2637, 3136, 3520]
    notas.forEach((nota, i) => tom(s, { freq: nota, inicio: i * 0.08, ataque: 0.01, dur: 0.5, vol: 0.03 }))
    sopro(s, { ataque: 0.2, dur: 0.5, vol: 0.05, freq: 5000, ate: 9000, q: 2 })
    sino(s, 2637, 0.9, 0.04, 0.4)
    return 1.3
  },
  // e se partindo na peça: o vidro estourando em estilhaços
  'cristal:quebra': (s) => {
    pancada(s, 210, 90, 0.12, 0.3)
    for (let i = 0; i < 14; i++) {
      sopro(s, { inicio: Math.random() * 0.22, dur: 0.01 + Math.random() * 0.02, vol: 0.12 * (1 - i / 16), freq: 4000 + Math.random() * 5000, q: 8 })
    }
    sino(s, 3136, 0.7, 0.05)
    sino(s, 4699, 0.5, 0.03)
    return 0.9
  },
  // cetro: a pressão crescendo num grave fundo, a madeira estalando e a peça sumindo no chão
  gravidade: (s) => {
    tom(s, { freq: 70, ate: 32, ataque: 0.3, dur: 1.6, vol: 0.32 })
    tom(s, { tipo: 'sawtooth', freq: 48, ate: 30, ataque: 0.4, dur: 1.5, vol: 0.05, corte: 200 })
    sopro(s, { ataque: 0.4, dur: 1.3, vol: 0.14, filtro: 'lowpass', freq: 380, ate: 90, q: 0.8 })
    for (let i = 0; i < 6; i++) sopro(s, { inicio: 0.55 + i * 0.12 + Math.random() * 0.06, dur: 0.02, vol: 0.08, freq: 1300 + Math.random() * 1500, q: 5 })
    pancada(s, 80, 30, 0.5, 0.4, 1.45)
    return 2.1
  },
  // blitz: o coração de quem está ficando sem tempo (tum-tum) e o tique do relógio nos últimos segundos
  coracao: (s) => {
    pancada(s, 58, 38, 0.13, 0.5)
    pancada(s, 52, 36, 0.15, 0.36, 0.17)
    return 0.35
  },
  tique: (s) => {
    tom(s, { tipo: 'square', freq: 1750, dur: 0.018, vol: 0.05, corte: 4200 })
    return 0.05
  },
  // as vozes das peças: o grunhido de quem golpeia e o gemido de quem apanha
  ...sonsDasVozes(),
  // Puxão Divino (habilidade da rainha). A base é o áudio que o usuário mandou (22/11): um zumbido
  // grave e contínuo, numa nota só (46,6 Hz), com a boca de um "ô" (quase nada acima de 900 Hz), que entra instável e
  // firma em 0,45 s e depois cresce devagar, sem parar. O arquivo não entra no jogo (todo som aqui é sintetizado): o
  // zumbido é a mesma nota, com o timbre medido harmônico a harmônico (HARMONICOS_DO_PUXAO) e o mesmo crescendo.
  // Vai do começo do Puxão até a pancada, crescendo, e some com ela; por cima dele só os toques de cada momento (o ar
  // sugado, o tranco da pegada, o vento da hélice e a pancada).
  'puxao:chama': (s) => {
    const t = s.t
    // a pancada (PANCADA_ATE em puxaoDivino.ts): o zumbido cresce até ela e apaga com ela
    const PANCADA = 1.85
    const osc = s.ctx.createOscillator()
    osc.setPeriodicWave(ondaDoPuxao(s.ctx))
    // a nota entra um pouco acima e firma, como no começo do áudio
    osc.frequency.setValueAtTime(52 * s.v, t)
    osc.frequency.exponentialRampToValueAtTime(46.6 * s.v, t + 0.45)
    const g = s.ctx.createGain()
    osc.connect(g)
    // o volume do áudio, medido a cada 50 ms (em relação ao fim): -15 dB em 0,1 s, -10,5 em 0,2, -7 em 0,4, -4,5 em
    // 0,6, -2,8 em 1 s e o máximo na pancada; depois apaga em 0,3 s, pra pancada passar por cima
    const VOL = 0.35
    g.gain.setValueAtTime(0.0001, t)
    for (const [quando, nivel] of [[0.03, 0.0002], [0.1, 0.178], [0.2, 0.3], [0.4, 0.447], [0.6, 0.596], [1, 0.724], [PANCADA, 1]]) {
      g.gain.exponentialRampToValueAtTime(nivel * VOL, t + quando)
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t + PANCADA + 0.3)
    g.connect(s.destino)
    osc.start(t)
    osc.stop(t + PANCADA + 0.35)
    // o começo instável do áudio: um sopro grave, antes de a nota firmar
    sopro(s, { inicio: 0.02, ataque: 0.22, dur: 0.3, vol: 0.3, filtro: 'lowpass', freq: 380, q: 0.8 })
    return PANCADA + 0.3
  },
  // a peça vindo: o ar sugado pra mão, cada vez mais rápido e mais agudo, por cima do zumbido
  'puxao:arrasta': (s) => {
    sopro(s, { ataque: 0.45, dur: 0.25, vol: 0.45, freq: 600, ate: 2400, q: 1.2 })
    sopro(s, { inicio: 0.1, ataque: 0.4, dur: 0.2, vol: 0.18, freq: 1800, ate: 3600, q: 3 })
    return 0.75
  },
  // a ascensão completa: o brilho de anime e um acorde que sobe
  'ascensao:pose': (s) => {
    sino(s, 1568, 0.9, 0.05)
    sino(s, 1976, 0.9, 0.04, 0.05)
    sino(s, 2349, 1.0, 0.04, 0.1)
    sino(s, 3136, 0.7, 0.03, 0.16)
    sopro(s, { ataque: 0.04, dur: 0.4, vol: 0.06, freq: 4000, ate: 8000, q: 2 })
    return 1.1
  },
  // o brilho de anime na palma: um "ti-tiin" agudo e limpo, que sobe uma quarta, como o começo do tema (a assinatura
  // dele no começo de toda habilidade)
  'anime:brilho': (s) => {
    sino(s, RE4 * 8, 0.3, 0.035)
    sino(s, SOL4 * 8, 0.55, 0.05, 0.075)
    sino(s, SOL4 * 12, 0.4, 0.022, 0.085)
    tom(s, { tipo: 'triangle', freq: SOL4 * 4, ate: SOL4 * 8, ataque: 0.005, inicio: 0.075, dur: 0.12, vol: 0.02 })
    return 0.65
  },
  // o impulso (e a pancada, mais grave): o ar estalando com a mão saindo de uma vez
  'anime:estala': (s) => {
    sopro(s, { ataque: 0.01, dur: 0.16, vol: 0.2, freq: 900, ate: 3600, q: 1.2 })
    sopro(s, { inicio: 0.03, dur: 0.03, vol: 0.12, freq: 2600, q: 3 })
    return 0.3
  },
  // o Oito Encadeado: o vento do corpo a cada meia volta do oito, o gancho (seco, mais agudo a cada um) e o gancho final
  'dempsey:balanco': (s) => {
    sopro(s, { ataque: 0.03, dur: 0.11, vol: 0.12, freq: 420, ate: 1100, q: 1.8 })
    return 0.2
  },
  'dempsey:gancho': (s) => {
    pancada(s, 170, 70, 0.11, 0.5)
    sopro(s, { dur: 0.05, vol: 0.16, freq: 1300, q: 1.6 })
    return 0.2
  },
  'dempsey:final': (s) => {
    sopro(s, { ataque: 0.02, dur: 0.12, vol: 0.2, freq: 600, ate: 2600, q: 1.2 })
    pancada(s, 120, 40, 0.3, 0.75, 0.08)
    pancada(s, 70, 32, 0.4, 0.5, 0.1)
    sopro(s, { inicio: 0.08, dur: 0.12, vol: 0.18, freq: 900, q: 1.4 })
    return 0.6
  },
  // o Espiral Absoluto: o chute no queixo (o ar cortado e a pancada seca), o pulo, a pegada no ar, o vento de cada meia
  // volta da espiral (subindo de tom), a pancada no chão (o estrondo e a madeira cedendo) e o pouso do peão
  'espiral:chute': (s) => {
    sopro(s, { ataque: 0.01, dur: 0.1, vol: 0.18, freq: 700, ate: 3000, q: 1.3 })
    pancada(s, 150, 55, 0.2, 0.6, 0.06)
    sopro(s, { inicio: 0.06, dur: 0.06, vol: 0.14, freq: 1500, q: 1.6 })
    return 0.4
  },
  'espiral:salta': (s) => {
    pancada(s, 90, 50, 0.12, 0.3)
    sopro(s, { ataque: 0.03, dur: 0.3, vol: 0.12, freq: 380, ate: 1400, q: 1.4 })
    return 0.4
  },
  'espiral:agarra': (s) => {
    pancada(s, 140, 70, 0.14, 0.38)
    sopro(s, { dur: 0.05, vol: 0.3, freq: 1300, q: 1.5 })
    return 0.25
  },
  // as fitas de luz enrolando a vítima: um chicote de ar subindo de tom
  'espiral:enrola': (s) => {
    sopro(s, { ataque: 0.02, dur: 0.3, vol: 0.22, freq: 900, ate: 3200, q: 2.4 })
    sopro(s, { inicio: 0.12, dur: 0.14, vol: 0.12, freq: 2200, ate: 4200, q: 2 })
    return 0.45
  },
  'espiral:gira': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.15, vol: 0.4, freq: 480, ate: 1600, q: 2.2 })
    return 0.25
  },
  'espiral:colide': (s) => {
    pancada(s, 100, 28, 0.55, 0.55)
    pancada(s, 60, 24, 0.7, 0.35, 0.03)
    sopro(s, { inicio: 0.02, dur: 0.5, vol: 0.18, freq: 700, ate: 180, q: 0.9 })
    sopro(s, { inicio: 0.05, dur: 0.18, vol: 0.12, freq: 2400, q: 2 })
    return 0.9
  },
  'espiral:pouso': (s) => {
    pancada(s, 110, 55, 0.16, 0.35)
    sopro(s, { dur: 0.12, vol: 0.1, freq: 600, q: 1.2 })
    return 0.25
  },
  // a Prisão de Areia (bispo): a areia correndo pelo chão e se juntando (um chiado que cresce), o cristal subindo (um
  // ronco grave), a mão fechando (o tranco), o esmagamento (a areia compactando de uma vez, rangendo) e a areia caindo
  'caixao:junta': (s) => {
    sopro(s, { ataque: 0.5, dur: 1.4, vol: 0.2, freq: 3200, ate: 5200, q: 0.8, sustenta: 0.7 })
    sopro(s, { inicio: 0.2, ataque: 0.6, dur: 1.2, vol: 0.12, freq: 900, ate: 1600, q: 1.1 })
    for (let i = 0; i < 9; i++) sopro(s, { inicio: 0.15 + i * 0.13 + Math.random() * 0.05, dur: 0.05, vol: 0.05, freq: 5000 + Math.random() * 2500, q: 4 })
    return 1.5
  },
  'caixao:sobe': (s) => {
    tom(s, { freq: 70, ate: 95, ataque: 0.15, dur: 0.6, vol: 0.12, tipo: 'sawtooth' })
    sopro(s, { ataque: 0.2, dur: 0.6, vol: 0.14, freq: 420, ate: 800, q: 1.2 })
    return 0.7
  },
  'caixao:aperta': (s) => {
    sopro(s, { ataque: 0.01, dur: 0.12, vol: 0.2, freq: 1800, ate: 900, q: 1.4 })
    pancada(s, 120, 70, 0.1, 0.3)
    return 0.25
  },
  'caixao:esmaga': (s) => {
    pancada(s, 95, 32, 0.5, 0.6)
    sopro(s, { dur: 0.35, vol: 0.4, freq: 2600, ate: 700, q: 0.8 })
    for (let i = 0; i < 8; i++) sopro(s, { inicio: 0.02 + i * 0.05 + Math.random() * 0.02, dur: 0.02, vol: 0.13 - i * 0.012, freq: 1200 + Math.random() * 2600, q: 5 })
    sopro(s, { inicio: 0.08, ataque: 0.05, dur: 0.6, vol: 0.18, freq: 5200, ate: 3000, q: 0.7 })
    return 0.9
  },
  'caixao:desfaz': (s) => {
    sopro(s, { ataque: 0.1, dur: 0.7, vol: 0.16, freq: 4200, ate: 2400, q: 0.7 })
    return 0.8
  },
  // o Trovão Divino (cavalo): o zumbido elétrico subindo no braço erguido; o estalo do raio do céu, o trovão rolando e o
  // relincho do cavalo disparando pra cima; o ronco da nuvem se formando; o estalo da descida; o trovão do esmagamento
  // (o estrondo, a madeira rachando e o ronco que fica); e o estalinho da eletricidade que sobra
  // a Presença do Rei: a gravidade crescendo (um ronco que sobe e aperta, com o ar sendo puxado), a peça tentando
  // reagir (o rangido do corpo fazendo força) e a gravidade aumentando de uma vez (o estrondo, o chão quebrando)
  'presenca:pesa': (s) => {
    tom(s, { freq: 38, ate: 70, ataque: 0.4, dur: 2.9, vol: 0.12 })
    tom(s, { freq: 76, ate: 140, ataque: 0.6, dur: 2.7, vol: 0.05, tipo: 'sawtooth', corte: 420 })
    sopro(s, { ataque: 0.8, dur: 2.6, vol: 0.2, filtro: 'lowpass', freq: 180, ate: 420, q: 0.8, sustenta: 0.9 })
    sopro(s, { inicio: 0.4, ataque: 0.9, dur: 2.2, vol: 0.08, freq: 900, ate: 300, q: 1.5, sustenta: 0.8 })
    return 3
  },
  'presenca:range': (s) => {
    for (let i = 0; i < 6; i++) sopro(s, { inicio: i * 0.035 + Math.random() * 0.02, dur: 0.03, vol: 0.07, freq: 700 + Math.random() * 900, q: 6 })
    tom(s, { freq: 95, ate: 80, ataque: 0.03, dur: 0.3, vol: 0.05, tipo: 'sawtooth', corte: 600 })
    return 0.35
  },
  'presenca:esmaga': (s) => {
    pancada(s, 60, 22, 1, 0.75)
    sopro(s, { dur: 0.1, vol: 0.5, freq: 1800, q: 0.5 })
    for (let i = 0; i < 9; i++) sopro(s, { inicio: 0.02 + i * 0.04 + Math.random() * 0.02, dur: 0.025, vol: 0.15 - i * 0.014, freq: 900 + Math.random() * 2200, q: 5 })
    sopro(s, { inicio: 0.05, ataque: 0.15, dur: 1.6, vol: 0.3, filtro: 'lowpass', freq: 200, ate: 70, q: 0.7, sustenta: 0.5 })
    return 1.8
  },
  'trovao:invoca': (s) => {
    tom(s, { freq: 110, ate: 330, ataque: 0.05, dur: 0.5, vol: 0.07, tipo: 'sawtooth', corte: 1400 })
    sopro(s, { ataque: 0.2, dur: 0.4, vol: 0.08, freq: 5000, ate: 8000, q: 2 })
    return 0.6
  },
  'trovao:sobe': (s) => {
    sopro(s, { dur: 0.09, vol: 0.55, freq: 3200, q: 0.5 })
    sopro(s, { inicio: 0.02, dur: 0.05, vol: 0.3, freq: 6500, q: 1.5 })
    pancada(s, 85, 30, 0.7, 0.45, 0.02)
    sopro(s, { inicio: 0.05, ataque: 0.15, dur: 1.4, vol: 0.28, filtro: 'lowpass', freq: 260, ate: 120, q: 0.7, sustenta: 0.6 })
    sopro(s, { inicio: 0.04, ataque: 0.03, dur: 0.45, vol: 0.18, freq: 700, ate: 3800, q: 1.4 })
    relincho(s, 0.06, 0.16)
    return 1.6
  },
  'trovao:nuvem': (s) => {
    sopro(s, { ataque: 0.6, dur: 2.4, vol: 0.26, filtro: 'lowpass', freq: 170, ate: 240, q: 0.8, sustenta: 0.8 })
    tom(s, { freq: 42, ate: 52, ataque: 0.5, dur: 2.2, vol: 0.09 })
    for (let i = 0; i < 3; i++) sopro(s, { inicio: 0.6 + i * 0.55 + Math.random() * 0.2, ataque: 0.05, dur: 0.5, vol: 0.1, filtro: 'lowpass', freq: 380, q: 0.7 })
    return 2.6
  },
  'trovao:desce': (s) => {
    sopro(s, { dur: 0.06, vol: 0.5, freq: 4200, q: 0.6 })
    sopro(s, { inicio: 0.01, ataque: 0.02, dur: 0.2, vol: 0.3, freq: 4200, ate: 600, q: 1.2 })
    return 0.3
  },
  'trovao:esmaga': (s) => {
    sopro(s, { dur: 0.08, vol: 0.6, freq: 2600, q: 0.45 })
    pancada(s, 75, 24, 0.9, 0.7)
    pancada(s, 140, 60, 0.25, 0.35, 0.01)
    for (let i = 0; i < 7; i++) sopro(s, { inicio: 0.03 + i * 0.045 + Math.random() * 0.02, dur: 0.025, vol: 0.14 - i * 0.015, freq: 1400 + Math.random() * 2400, q: 5 })
    sopro(s, { inicio: 0.06, ataque: 0.2, dur: 1.8, vol: 0.3, filtro: 'lowpass', freq: 220, ate: 90, q: 0.7, sustenta: 0.5 })
    return 2
  },
  'trovao:estala': (s) => {
    for (let i = 0; i < 5; i++) sopro(s, { inicio: i * 0.018 + Math.random() * 0.012, dur: 0.012, vol: 0.05 + Math.random() * 0.03, freq: 3000 + Math.random() * 4500, q: 6 })
    return 0.15
  },
  // a hélice: o vento de cada meia volta, zunindo
  'puxao:gira': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.14, vol: 0.55, freq: 520, ate: 1500, q: 2.2 })
    return 0.25
  },
  // a cabeça batendo na mão: um tranco seco e o estalo; o zumbido do Puxão segue por baixo, crescendo até a pancada
  'puxao:agarra': (s) => {
    pancada(s, 150, 70, 0.18, 0.42)
    sopro(s, { dur: 0.06, vol: 0.45, freq: 1400, q: 1.5 })
    return 0.3
  },
  // a pancada do fim do Puxão: a peça batendo no chão, a madeira rachando e o estrondo do chão cedendo. É do Puxão:
  // soa com o meio do espectro, como o resto dele, e chega quando o zumbido apaga
  'puxao:esmaga': (s) => {
    pancada(s, 110, 30, 0.55, 0.6)
    sopro(s, { dur: 0.3, vol: 0.45, freq: 1100, ate: 420, q: 0.9 })
    for (let i = 0; i < 7; i++) {
      sopro(s, { inicio: 0.03 + i * 0.075 + Math.random() * 0.03, dur: 0.018, vol: 0.14 - i * 0.012, freq: 1500 + Math.random() * 2200, q: 5 })
    }
    sopro(s, { inicio: 0.05, ataque: 0.05, dur: 0.7, vol: 0.3, freq: 620, ate: 300, q: 1, sustenta: 0.4 })
    return 1
  },
  // lua: o vento do tornado subindo, uivando, e o assobio da peça arremessada
  tornado: (s) => {
    sopro(s, { ataque: 0.35, dur: 1.4, vol: 0.26, freq: 280, ate: 900, q: 2.5 })
    sopro(s, { inicio: 0.4, ataque: 0.3, dur: 1.2, vol: 0.12, freq: 1300, ate: 650, q: 4 })
    tom(s, { tipo: 'triangle', freq: 520, ate: 760, inicio: 0.3, ataque: 0.4, dur: 1.1, vol: 0.025 })
    sopro(s, { inicio: 1.3, ataque: 0.05, dur: 0.6, vol: 0.2, freq: 2200, ate: 380, q: 1.5 })
    return 2.2
  },
  // a Expansão Divina: o ar sendo sugado pra bolha entre as palmas, girando e subindo por quase um segundo, com um
  // grave que cresce por baixo
  'empurrao:carrega': (s) => {
    sopro(s, { ataque: 0.7, dur: 0.22, vol: 0.2, freq: 260, ate: 1500, q: 1.6, sustenta: 0.8 })
    sopro(s, { inicio: 0.15, ataque: 0.55, dur: 0.2, vol: 0.09, freq: 2400, ate: 900, q: 4 })
    tom(s, { freq: 62, ate: 118, ataque: 0.7, dur: 0.25, vol: 0.1 })
    tom(s, { tipo: 'triangle', freq: 330, ate: 660, ataque: 0.6, dur: 0.25, vol: 0.018 })
    return 0.95
  },
  // a arena da habilidade (cena/arenaDaHabilidade.ts): a esfera crescendo (o grave subindo, o vento sugado e o brilho)
  // até a passagem (o baque e o ar abrindo); na volta, o contrário, e o baque pequeno do tabuleiro voltando
  'arena:abre': (s) => {
    tom(s, { freq: 48, ate: 92, ataque: 0.75, dur: 0.15, vol: 0.12 })
    sopro(s, { ataque: 0.75, dur: 0.15, vol: 0.2, freq: 280, ate: 2200, q: 1.4, sustenta: 0.8 })
    tom(s, { tipo: 'triangle', freq: 587, ate: 880, ataque: 0.7, dur: 0.2, vol: 0.016 })
    pancada(s, 84, 36, 0.5, 0.42, 0.82)
    sopro(s, { inicio: 0.82, ataque: 0.01, dur: 0.5, vol: 0.18, filtro: 'lowpass', freq: 2400, ate: 300, q: 0.7 })
    return 1.4
  },
  'arena:fecha': (s) => {
    sopro(s, { ataque: 0.35, dur: 0.1, vol: 0.16, freq: 2200, ate: 320, q: 1.4 })
    tom(s, { freq: 92, ate: 46, ataque: 0.3, dur: 0.15, vol: 0.1 })
    pancada(s, 70, 34, 0.3, 0.26, 0.42)
    sopro(s, { inicio: 0.45, ataque: 0.2, dur: 0.45, vol: 0.12, freq: 900, ate: 260, q: 1 })
    return 1.1
  },
  // o Coliseu (torre): o impulso do pulo; o martelo pesado cortando o ar por baixo; o acerto no peito (o tranco do
  // ferro e o ar saindo); a torre pousando com o martelo no chão; a muralha subindo (a pedra roçando e a multidão que
  // cresce); as colunas subindo (o ronco da pedra) e assentando; as correntes (o tilintar dos elos, o arrancar do chão e
  // o estalo de esticar); o rangido da pedra a cada puxão; o tombo (a pedra cedendo); o esmagamento (o estrondo, a pedra
  // quebrando, o chão cedendo e a multidão) e as colunas afundando
  'coliseu:salta': (s) => {
    pancada(s, 130, 60, 0.12, 0.3)
    sopro(s, { inicio: 0.02, ataque: 0.05, dur: 0.3, vol: 0.2, freq: 400, ate: 1500, q: 1.2 })
    return 0.4
  },
  'coliseu:balanca': (s) => {
    sopro(s, { ataque: 0.12, dur: 0.16, vol: 0.34, freq: 240, ate: 900, q: 1.6 })
    tom(s, { tipo: 'sawtooth', freq: 70, ate: 110, ataque: 0.1, dur: 0.18, vol: 0.05, corte: 380 })
    return 0.35
  },
  'coliseu:acerta': (s) => {
    pancada(s, 120, 38, 0.45, 0.7)
    sino(s, 820, 0.5, 0.05, 0.01)
    sopro(s, { dur: 0.06, vol: 0.4, freq: 1600, q: 0.6 })
    sopro(s, { inicio: 0.03, ataque: 0.03, dur: 0.5, vol: 0.22, freq: 1800, ate: 420, q: 1.2 })
    return 0.9
  },
  'coliseu:pousa': (s) => {
    pancada(s, 90, 34, 0.4, 0.6)
    pancada(s, 160, 80, 0.12, 0.3, 0.02)
    sopro(s, { inicio: 0.02, ataque: 0.02, dur: 0.6, vol: 0.2, filtro: 'lowpass', freq: 1300, ate: 220, q: 0.7 })
    for (let i = 0; i < 5; i++) sopro(s, { inicio: 0.04 + i * 0.05 + Math.random() * 0.02, dur: 0.02, vol: 0.08 - i * 0.01, freq: 1400 + Math.random() * 1800, q: 5 })
    return 0.8
  },
  'coliseu:muralha': (s) => {
    sopro(s, { ataque: 0.5, dur: 1.4, vol: 0.22, filtro: 'lowpass', freq: 160, ate: 260, q: 0.8, sustenta: 0.8 })
    tom(s, { freq: 40, ate: 52, ataque: 0.4, dur: 1.5, vol: 0.08 })
    // a multidão: o murmúrio largo que cresce até o grito
    sopro(s, { inicio: 0.4, ataque: 0.9, dur: 1.3, vol: 0.12, freq: 900, ate: 1300, q: 0.9, sustenta: 0.8 })
    sopro(s, { inicio: 0.6, ataque: 0.8, dur: 1.1, vol: 0.06, freq: 2300, ate: 2800, q: 1.4, sustenta: 0.7 })
    return 2.4
  },
  'coliseu:ergue': (s) => {
    sopro(s, { ataque: 0.15, dur: 1.1, vol: 0.26, filtro: 'lowpass', freq: 240, ate: 340, q: 0.9, sustenta: 0.8 })
    tom(s, { tipo: 'sawtooth', freq: 46, ate: 58, ataque: 0.15, dur: 1.1, vol: 0.06, corte: 260 })
    for (let i = 0; i < 10; i++) sopro(s, { inicio: 0.05 + i * 0.1 + Math.random() * 0.05, dur: 0.04, vol: 0.05, freq: 900 + Math.random() * 1500, q: 4 })
    return 1.3
  },
  'coliseu:assenta': (s) => {
    pancada(s, 70, 30, 0.5, 0.55)
    sopro(s, { inicio: 0.01, ataque: 0.02, dur: 0.5, vol: 0.16, filtro: 'lowpass', freq: 900, ate: 200, q: 0.7 })
    return 0.7
  },
  'coliseu:corrente': (s) => {
    for (let i = 0; i < 9; i++) sino(s, 2600 + Math.random() * 2400, 0.08, 0.025, i * 0.035 + Math.random() * 0.02)
    sopro(s, { dur: 0.3, vol: 0.06, freq: 4200, q: 2 })
    return 0.45
  },
  'coliseu:arranca': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.55, vol: 0.22, freq: 600, ate: 1700, q: 0.9 })
    for (let i = 0; i < 12; i++) sino(s, 2400 + Math.random() * 2600, 0.06, 0.022, i * 0.045 + Math.random() * 0.02)
    for (let i = 0; i < 6; i++) sopro(s, { inicio: i * 0.08 + Math.random() * 0.03, dur: 0.03, vol: 0.08, freq: 700 + Math.random() * 900, q: 3 })
    return 0.7
  },
  'coliseu:estica': (s) => {
    pancada(s, 210, 140, 0.06, 0.3)
    sino(s, 1240, 0.6, 0.06, 0.005)
    sino(s, 1870, 0.4, 0.04, 0.005)
    for (let i = 0; i < 5; i++) sino(s, 3000 + Math.random() * 2000, 0.05, 0.02, 0.01 + i * 0.02)
    return 0.7
  },
  'coliseu:range': (s) => {
    tom(s, { tipo: 'sawtooth', freq: 62, ate: 48, ataque: 0.05, dur: 0.45, vol: 0.08, corte: 480 })
    for (let i = 0; i < 7; i++) sopro(s, { inicio: i * 0.05 + Math.random() * 0.02, dur: 0.035, vol: 0.06, freq: 500 + Math.random() * 700, q: 6 })
    sopro(s, { ataque: 0.06, dur: 0.4, vol: 0.12, filtro: 'lowpass', freq: 300, q: 0.8 })
    return 0.55
  },
  'coliseu:tomba': (s) => {
    for (let i = 0; i < 6; i++) sopro(s, { inicio: i * 0.04 + Math.random() * 0.02, dur: 0.03, vol: 0.14, freq: 600 + Math.random() * 1400, q: 5 })
    tom(s, { tipo: 'sawtooth', freq: 70, ate: 40, ataque: 0.05, dur: 0.6, vol: 0.09, corte: 420 })
    // o ar empurrado pelas duas colunas, cada vez mais rápido
    sopro(s, { inicio: 0.15, ataque: 0.45, dur: 0.12, vol: 0.28, freq: 220, ate: 900, q: 1.3 })
    return 0.8
  },
  'coliseu:esmaga': (s) => {
    pancada(s, 55, 20, 1.1, 0.85)
    pancada(s, 100, 40, 0.4, 0.45, 0.04)
    sopro(s, { dur: 0.1, vol: 0.55, freq: 1500, q: 0.45 })
    for (let i = 0; i < 12; i++) sopro(s, { inicio: 0.02 + i * 0.04 + Math.random() * 0.03, dur: 0.03, vol: 0.16 - i * 0.011, freq: 700 + Math.random() * 2400, q: 5 })
    sopro(s, { inicio: 0.05, ataque: 0.2, dur: 2, vol: 0.32, filtro: 'lowpass', freq: 220, ate: 70, q: 0.7, sustenta: 0.5 })
    // a multidão explode
    sopro(s, { inicio: 0.3, ataque: 0.25, dur: 1.6, vol: 0.14, freq: 1000, ate: 1400, q: 0.9, sustenta: 0.7 })
    sopro(s, { inicio: 0.35, ataque: 0.25, dur: 1.4, vol: 0.07, freq: 2500, ate: 3000, q: 1.4, sustenta: 0.6 })
    return 2.3
  },
  'coliseu:afunda': (s) => {
    sopro(s, { ataque: 0.2, dur: 0.9, vol: 0.22, filtro: 'lowpass', freq: 300, ate: 120, q: 0.8, sustenta: 0.6 })
    tom(s, { freq: 52, ate: 36, ataque: 0.2, dur: 0.9, vol: 0.07 })
    return 1.1
  },
  // a Palma Celestial: a saudação (o sino do templo e o zumbido grave), as peças afundando, as nuvens se juntando (o vento
  // crescendo), o salto, o céu se abrindo (o coro de luz), a palma se formando (o brilho subindo), a descida (o ar
  // rasgando), o esmagamento (o baque mais grave, com o sino), a palma se desfazendo em luz e a marca fechando
  'palma:saudacao': (s) => {
    sino(s, 196, 2.6, 0.16)
    sino(s, 392, 1.4, 0.06, 0.01)
    tom(s, { freq: 98, ataque: 0.3, dur: 1.6, vol: 0.06 })
    return 2.7
  },
  'palma:afundam': (s) => {
    sopro(s, { ataque: 0.2, dur: 0.9, vol: 0.2, filtro: 'lowpass', freq: 300, ate: 120, q: 0.8, sustenta: 0.6 })
    tom(s, { freq: 52, ate: 36, ataque: 0.2, dur: 0.9, vol: 0.06 })
    return 1.1
  },
  'palma:nuvens': (s) => {
    sopro(s, { ataque: 0.7, dur: 2.2, vol: 0.22, filtro: 'lowpass', freq: 260, ate: 520, q: 0.8, sustenta: 0.8 })
    sopro(s, { inicio: 0.4, ataque: 0.8, dur: 1.8, vol: 0.06, freq: 1400, ate: 2200, q: 1.2, sustenta: 0.7 })
    return 2.6
  },
  'palma:salta': (s) => {
    pancada(s, 80, 30, 0.5, 0.5)
    sopro(s, { dur: 0.08, vol: 0.45, freq: 2400, q: 0.5 })
    sopro(s, { inicio: 0.03, ataque: 0.04, dur: 0.6, vol: 0.22, freq: 500, ate: 4200, q: 1.3 })
    return 0.8
  },
  'palma:ceu': (s) => {
    // o coro de luz: um acorde maior em quatro vozes, entrando devagar, com os sinos por cima
    for (const [i, freq] of [220, 277.2, 329.6, 440].entries()) {
      tom(s, { tipo: 'sawtooth', freq, ataque: 0.7, dur: 2.2, vol: 0.035, corte: 1200, inicio: i * 0.08 })
      tom(s, { tipo: 'triangle', freq: freq * 1.004, ataque: 0.8, dur: 2.1, vol: 0.04, inicio: i * 0.08 })
    }
    for (let i = 0; i < 6; i++) sino(s, 1320 + i * 220, 0.9, 0.025, 0.5 + i * 0.22)
    sopro(s, { ataque: 0.6, dur: 2, vol: 0.08, freq: 3000, ate: 5200, q: 0.8, sustenta: 0.7 })
    return 3
  },
  'palma:forma': (s) => {
    tom(s, { tipo: 'triangle', freq: 330, ate: 990, ataque: 0.5, dur: 0.6, vol: 0.05 })
    sopro(s, { ataque: 0.5, dur: 0.6, vol: 0.1, freq: 2500, ate: 6500, q: 1.5 })
    return 1.2
  },
  'palma:desce': (s) => {
    sopro(s, { dur: 0.07, vol: 0.5, freq: 3600, q: 0.6 })
    sopro(s, { inicio: 0.02, ataque: 0.32, dur: 0.15, vol: 0.4, freq: 300, ate: 2600, q: 1.1 })
    tom(s, { tipo: 'sawtooth', freq: 60, ate: 90, ataque: 0.35, dur: 0.12, vol: 0.09, corte: 500 })
    return 0.55
  },
  'palma:esmaga': (s) => {
    sopro(s, { dur: 0.1, vol: 0.65, freq: 1800, q: 0.45 })
    pancada(s, 50, 18, 1.4, 1)
    pancada(s, 95, 34, 0.5, 0.5, 0.02)
    for (let i = 0; i < 14; i++) sopro(s, { inicio: 0.02 + i * 0.035 + Math.random() * 0.03, dur: 0.03, vol: 0.16 - i * 0.01, freq: 700 + Math.random() * 2600, q: 5 })
    sopro(s, { inicio: 0.05, ataque: 0.25, dur: 2.4, vol: 0.34, filtro: 'lowpass', freq: 230, ate: 60, q: 0.7, sustenta: 0.5 })
    sino(s, 98, 3.2, 0.14, 0.05)
    return 3.3
  },
  'palma:desfaz': (s) => {
    for (let i = 0; i < 8; i++) sino(s, 2600 - i * 180, 0.5, 0.025, i * 0.07)
    sopro(s, { ataque: 0.3, dur: 0.9, vol: 0.08, freq: 4000, ate: 1800, q: 1 })
    return 1.3
  },
  'palma:fecha': (s) => {
    sopro(s, { ataque: 0.15, dur: 0.7, vol: 0.2, filtro: 'lowpass', freq: 320, ate: 140, q: 0.8, sustenta: 0.6 })
    pancada(s, 70, 40, 0.35, 0.3, 0.55)
    return 1
  },
  // o Ás (vôlei): o apito; a quadra subindo do chão (a rede e a torcida chegando); o toque da bola pro alto; o saque
  // forte e a bola zunindo; a manchete (o antebraço, seco) e o mergulho no chão; o levantamento (as pontas dos dedos);
  // o pulo; o bloqueio; o corte (o estalo da palma, o mais forte); a bola acertando a peça (o golpe que decide, com a
  // torcida explodindo); o grito do time e a festa; a quadra descendo
  'as:apito': (s) => {
    for (let i = 0; i < 9; i++) tom(s, { freq: i % 2 ? 2950 : 3250, dur: 0.035, vol: 0.07, inicio: i * 0.04, ataque: 0.004 })
    sopro(s, { ataque: 0.01, dur: 0.38, vol: 0.06, freq: 3100, q: 6 })
    return 0.5
  },
  'as:quadra': (s) => {
    sopro(s, { ataque: 0.25, dur: 1, vol: 0.2, filtro: 'lowpass', freq: 180, ate: 300, q: 0.8, sustenta: 0.7 })
    tom(s, { freq: 46, ate: 60, ataque: 0.2, dur: 1, vol: 0.07 })
    // a torcida chegando
    sopro(s, { inicio: 0.3, ataque: 0.7, dur: 1.2, vol: 0.1, freq: 950, ate: 1250, q: 0.9, sustenta: 0.8 })
    sopro(s, { inicio: 0.45, ataque: 0.6, dur: 1, vol: 0.05, freq: 2400, ate: 2800, q: 1.4, sustenta: 0.7 })
    return 1.8
  },
  'as:lanca': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.2, vol: 0.08, freq: 700, ate: 1500, q: 1.2 })
    pancada(s, 420, 300, 0.03, 0.06)
    return 0.3
  },
  'as:saque': (s) => {
    sopro(s, { dur: 0.03, vol: 0.55, freq: 2400, q: 0.5 })
    pancada(s, 260, 120, 0.08, 0.32)
    sopro(s, { inicio: 0.02, ataque: 0.03, dur: 0.45, vol: 0.18, freq: 2000, ate: 700, q: 1.4 })
    return 0.6
  },
  'as:zune': (s) => {
    sopro(s, { ataque: 0.08, dur: 0.25, vol: 0.14, freq: 600, ate: 2200, q: 1.6 })
    return 0.4
  },
  'as:manchete': (s) => {
    pancada(s, 190, 90, 0.1, 0.42)
    sopro(s, { dur: 0.03, vol: 0.28, freq: 1200, q: 0.6 })
    return 0.3
  },
  // a bola quicando no chão depois da cara, cada quique mais fraco e mais curto
  'as:quica': (s) => {
    pancada(s, 170, 80, 0.09, 0.32)
    return 0.22
  },
  'as:quica2': (s) => {
    pancada(s, 180, 85, 0.075, 0.22)
    return 0.18
  },
  'as:quica3': (s) => {
    pancada(s, 190, 95, 0.06, 0.14)
    return 0.14
  },
  'as:quica4': (s) => {
    pancada(s, 200, 105, 0.045, 0.08)
    return 0.1
  },
  'as:mergulho': (s) => {
    pancada(s, 95, 45, 0.18, 0.3, 0.02)
    sopro(s, { inicio: 0.03, ataque: 0.03, dur: 0.35, vol: 0.13, filtro: 'lowpass', freq: 1100, ate: 300, q: 0.7 })
    return 0.5
  },
  'as:levanta': (s) => {
    sopro(s, { dur: 0.02, vol: 0.2, freq: 1700, q: 0.8 })
    tom(s, { freq: 440, ate: 380, dur: 0.05, vol: 0.05 })
    return 0.2
  },
  'as:salta': (s) => {
    pancada(s, 140, 70, 0.1, 0.26)
    sopro(s, { inicio: 0.02, ataque: 0.04, dur: 0.22, vol: 0.12, freq: 450, ate: 1400, q: 1.2 })
    return 0.35
  },
  'as:bloqueio': (s) => {
    pancada(s, 120, 60, 0.1, 0.22)
    pancada(s, 135, 65, 0.1, 0.2, 0.06)
    sopro(s, { inicio: 0.04, ataque: 0.05, dur: 0.25, vol: 0.1, freq: 500, ate: 1300, q: 1.2 })
    return 0.4
  },
  'as:corte': (s) => {
    sopro(s, { dur: 0.04, vol: 0.75, freq: 2200, q: 0.45 })
    pancada(s, 310, 90, 0.1, 0.5)
    sino(s, 1300, 0.12, 0.03, 0.005)
    sopro(s, { inicio: 0.02, ataque: 0.02, dur: 0.32, vol: 0.3, freq: 2600, ate: 520, q: 1.2 })
    return 0.6
  },
  'as:acerta': (s) => {
    pancada(s, 110, 38, 0.45, 0.75)
    sopro(s, { dur: 0.07, vol: 0.5, freq: 1500, q: 0.5 })
    sopro(s, { inicio: 0.03, ataque: 0.03, dur: 0.5, vol: 0.2, freq: 1700, ate: 400, q: 1.2 })
    // a torcida explode
    sopro(s, { inicio: 0.2, ataque: 0.2, dur: 1.8, vol: 0.15, freq: 1000, ate: 1400, q: 0.9, sustenta: 0.7 })
    sopro(s, { inicio: 0.25, ataque: 0.2, dur: 1.6, vol: 0.08, freq: 2500, ate: 3000, q: 1.4, sustenta: 0.6 })
    return 2.2
  },
  'as:grito': (s) => {
    for (const [f0, inicio] of [
      [190, 0],
      [235, 0.02],
      [165, 0.035],
    ] as const)
      voz(s, { f0, ate: f0 * 1.15, dur: 0.32, vol: 0.06, inicio, ataque: 0.03, formantes: [[620, 5], [1750, 7], [2500, 9]] })
    return 0.5
  },
  'as:festa': (s) => {
    sopro(s, { ataque: 0.15, dur: 1.6, vol: 0.12, freq: 1050, ate: 1300, q: 0.9, sustenta: 0.7 })
    sopro(s, { ataque: 0.15, dur: 1.4, vol: 0.06, freq: 2600, ate: 2900, q: 1.4, sustenta: 0.6 })
    // as palmas da torcida
    for (let i = 0; i < 14; i++) sopro(s, { inicio: 0.05 + i * 0.1 + Math.random() * 0.05, dur: 0.02, vol: 0.07, freq: 1300 + Math.random() * 1200, q: 1.5 })
    return 1.9
  },
  'as:desce': (s) => {
    sopro(s, { ataque: 0.15, dur: 0.8, vol: 0.16, filtro: 'lowpass', freq: 280, ate: 120, q: 0.8, sustenta: 0.6 })
    tom(s, { freq: 55, ate: 38, ataque: 0.15, dur: 0.8, vol: 0.06 })
    return 1
  },
  // as palmas saindo: o ar inteiro empurrado de uma vez
  'empurrao:solta': (s) => {
    sopro(s, { ataque: 0.015, dur: 0.22, vol: 0.5, freq: 520, ate: 2600, q: 1 })
    tom(s, { freq: 140, ate: 60, ataque: 0.005, dur: 0.2, vol: 0.34 })
    return 0.3
  },
  // a bolha estourando no peito: o estrondo grave, o vento abrindo e o assobio da peça indo embora
  'empurrao:estouro': (s) => {
    pancada(s, 96, 34, 0.42, 0.6)
    sopro(s, { dur: 0.05, vol: 0.16, freq: 2200, q: 2 })
    sopro(s, { inicio: 0.02, ataque: 0.02, dur: 0.5, vol: 0.24, filtro: 'lowpass', freq: 1400, ate: 260, q: 0.8 })
    sopro(s, { inicio: 0.15, ataque: 0.1, dur: 0.7, vol: 0.1, freq: 1500, ate: 420, q: 1.4 })
    return 0.9
  },
  // a lança entrando no peito: o tranco seco e o rasgo curto
  'lanca:perfura': (s) => {
    pancada(s, 180, 70, 0.12, 0.55)
    sopro(s, { dur: 0.08, vol: 0.3, freq: 950, ate: 600, q: 3 })
    return 0.2
  },
  // a lança saindo: um arrasto que desce
  'lanca:puxa': (s) => {
    sopro(s, { ataque: 0.02, dur: 0.16, vol: 0.55, freq: 1300, ate: 500, q: 2.2 })
    tom(s, { freq: 210, ate: 120, ataque: 0.01, dur: 0.12, vol: 0.16 })
    return 0.25
  },
  // lança: o tranco do cavaleiro e o estalo da madeira da lança
  'golpe:lanca': (s) => {
    sopro(s, { ataque: 0.04, dur: 0.18, vol: 0.18, freq: 700, ate: 2600, q: 1.4 })
    pancada(s, 130, 50, 0.25, 0.5, 0.12)
    sopro(s, { inicio: 0.12, dur: 0.03, vol: 0.12, freq: 1600, q: 3 })
    return 0.5
  },
  // o cavalo largado pela maça: relincha e sai a galope, cada vez mais longe
  'fuga:n': (s) => {
    relincho(s, 0, 0.17)
    for (let i = 0; i < 7; i++) {
      const longe = 1 - i / 8
      casco(s, 0.24 * longe, 0.22 + i * 0.19)
      casco(s, 0.17 * longe, 0.29 + i * 0.19)
    }
    return 1.7
  },
  // --- a luta sem arma
  // o direto: o ar mais grosso e o punho batendo seco e pesado
  soco: (s) => {
    sopro(s, { ataque: 0.02, dur: 0.09, vol: 0.18, freq: 650, ate: 2300, q: 1 })
    pancada(s, 160, 62, 0.13, 0.52, 0.06)
    sopro(s, { inicio: 0.06, dur: 0.05, vol: 0.12, filtro: 'lowpass', freq: 1500 })
    return 0.35
  },
  // o pulo do fim da corrida, no soco e na voadora: um arrasto de pano no ar
  'chute:ar': (s) => {
    sopro(s, { ataque: 0.05, dur: 0.12, vol: 0.16, freq: 420, ate: 1700, q: 0.9 })
    return 0.2
  },
  // o pé batendo de chapa: mais grave e mais cheio que o soco
  chute: (s) => {
    pancada(s, 125, 46, 0.18, 0.62)
    sopro(s, { dur: 0.07, vol: 0.15, filtro: 'lowpass', freq: 1100 })
    sopro(s, { inicio: 0.02, dur: 0.03, vol: 0.07, freq: 1800, q: 2 })
    return 0.45
  },
  // a queda da vítima: quanto maior a peça, mais grave
  'queda:p': quedaDe(150, 0.25),
  'queda:n': quedaDe(120, 0.3),
  'queda:b': quedaDe(125, 0.28),
  'queda:r': quedaDe(85, 0.4),
  'queda:q': quedaDe(110, 0.32),
  'voo:vitima': (s) => {
    sopro(s, { ataque: 0.2, dur: 0.6, vol: 0.17, freq: 1300, ate: 380, q: 1 })
    return 0.85
  },

  // --- efeitos especiais
  promocao: (s) => {
    const notas = [294, 440, 587, 740, 880, 1175]
    notas.forEach((nota, i) => {
      tom(s, { freq: nota, inicio: i * 0.13, ataque: 0.02, dur: 1, vol: 0.075 })
      tom(s, { tipo: 'triangle', freq: nota * 2, inicio: i * 0.13, ataque: 0.02, dur: 0.6, vol: 0.022 })
    })
    sino(s, 1175, 1.5, 0.08, 0.8)
    sopro(s, { ataque: 0.7, dur: 0.9, vol: 0.05, freq: 2500, ate: 6000, q: 0.7 })
    return 2.3
  },
  // os equipamentos da peça promovida surgindo em volta dela: um brilho de vidro subindo
  'equipamento:surge': (s) => {
    for (const [i, nota] of [1568, 2093, 2637].entries()) tom(s, { freq: nota, ate: nota * 1.06, inicio: i * 0.06, ataque: 0.04, dur: 0.5, vol: 0.035 })
    sopro(s, { ataque: 0.15, dur: 0.45, vol: 0.06, freq: 3000, ate: 7500, q: 1.5 })
    return 0.8
  },
  // e cada um se prendendo no lugar: o estalo do metal travando e um anel curto
  encaixe: (s) => {
    pancada(s, 420, 240, 0.05, 0.24)
    sopro(s, { dur: 0.018, vol: 0.14, freq: 3200, q: 3 })
    sino(s, 1760, 0.35, 0.045, 0.01)
    return 0.4
  },
  // o cavalo da promoção chegando a galope: as batidas em três tempos, cada vez mais perto, e o relincho ao parar
  'cavalo:chega': (s) => {
    for (let i = 0; i < 9; i++) {
      const perto = 0.35 + 0.65 * (i / 8)
      const quando = i * 0.17
      casco(s, 0.26 * perto, quando)
      casco(s, 0.2 * perto, quando + 0.045)
      casco(s, 0.17 * perto, quando + 0.09)
    }
    sopro(s, { ataque: 0.8, dur: 0.9, vol: 0.06, filtro: 'lowpass', freq: 600, ate: 300 })
    relincho(s, 1.55, 0.17)
    return 2.5
  },
  // o peão montando: o couro da sela rangendo no impulso e o peso assentando nela
  montar: (s) => {
    sopro(s, { ataque: 0.06, dur: 0.22, vol: 0.12, freq: 900, ate: 2200, q: 1.2 })
    tom(s, { tipo: 'sawtooth', freq: 140, ate: 95, inicio: 0.05, ataque: 0.04, dur: 0.22, vol: 0.05, corte: 700 })
    pancada(s, 150, 70, 0.16, 0.42, 0.7)
    sopro(s, { inicio: 0.7, dur: 0.1, vol: 0.1, filtro: 'lowpass', freq: 900 })
    return 1
  },
  // o alarme das trompas, com o salto de quarta do tema por cima de cada batida (Lá, depois Ré)
  xeque: (s) => {
    trompa(s, 110, 0.32, 0.19)
    trompa(s, 116.5, 0.32, 0.19)
    taiko(s, 0.42)
    trompa(s, 110, 0.5, 0.19, 0.36)
    trompa(s, 123.5, 0.5, 0.19, 0.36)
    taiko(s, 0.5, 0.36)
    vozDoTema(s, [
      { freq: LA3 * 2, inicio: 0, dur: 0.3, vol: 0.1, ataque: 0.02, queda: 0.7, solta: 0.08 },
      { freq: RE4 * 2, inicio: 0.36, dur: 0.42, vol: 0.12, ataque: 0.02, queda: 0.6, solta: 0.25 },
    ])
    return 1.05
  },
  // a vitória: o tema rápido e resolvido, no agudo (Ré, Sol e Fá# em vez de Fá), por cima dos acordes de Ré, Sol e Ré
  vitoria: (s) => {
    ;[0, 0.17, 0.34, 0.51].forEach((inicio, i) => taiko(s, 0.3 + i * 0.09, inicio))
    // as notas casam com a melodia: sem a variação de altura dos outros sons
    const afinado = { ...s, v: 1 }
    const acordes: [number, number[]][] = [
      [0.68, [294, 370, 440]],
      [1.04, [392, 494, 587]],
      [1.4, [294, 440, 587]],
    ]
    for (const [inicio, notas] of acordes) for (const nota of notas) trompa(afinado, nota, inicio > 1.3 ? 1.35 : 0.34, 0.075, inicio)
    vozDoTema(s, [
      { freq: RE4 * 2, inicio: 0.68, dur: 0.36, vol: 0.11, ataque: 0.03, queda: 0.8, solta: 0.06 },
      { freq: SOL4 * 2, inicio: 1.04, dur: 0.36, vol: 0.11, ataque: 0.03, queda: 0.8, solta: 0.06 },
      { freq: FA_SUSTENIDO4 * 2, inicio: 1.4, dur: 1.2, vol: 0.12, ataque: 0.03, queda: 0.7, solta: 0.6 },
    ])
    sino(afinado, RE4 * 4, 1.8, 0.06, 1.4)
    return 3.2
  },
  // a derrota: o tema lento, e depois do Fá ele cai pra tônica, em vez de ficar suspenso
  derrota: (s) => {
    taiko(s, 0.45)
    vozDoTema(
      s,
      [
        { freq: RE4, inicio: 0.25, dur: 0.75, vol: 0.12, ataque: 0.12, queda: 0.7, solta: 0.15 },
        { freq: SOL4, inicio: 1, dur: 0.65, vol: 0.1, ataque: 0.08, queda: 0.7, solta: 0.15 },
        { freq: FA4, inicio: 1.65, dur: 0.65, vol: 0.09, ataque: 0.08, queda: 0.7, solta: 0.15 },
        { freq: RE4, inicio: 2.3, dur: 0.6, vol: 0.09, ataque: 0.1, queda: 0.6, solta: 1 },
      ],
      3.4,
    )
    tom({ ...s, v: 1 }, { freq: 73.4, inicio: 0.25, ataque: 0.5, dur: 3, vol: 0.14 })
    return 3.9
  },
  empate: (s) => {
    sino(s, 440, 1.4, 0.09)
    sino(s, 440, 1.4, 0.07, 0.5)
    return 2
  },
  giro: (s) => {
    sopro(s, { ataque: 0.6, dur: 0.75, vol: 0.14, freq: 280, ate: 150, q: 0.9 })
    sopro(s, { ataque: 0.55, dur: 0.7, vol: 0.06, freq: 1100, ate: 700, q: 1.2 })
    return 1.4
  },
  // a tela final do vídeo de propaganda: as duas batidas e as trompas do começo da partida, sem o tema (que passaria
  // do fim do vídeo)
  'propaganda:fim': (s) => {
    taiko(s, 0.5)
    taiko(s, 0.38, 0.24)
    const afinado = { ...s, v: 1 }
    trompa(afinado, RE4 / 2, 1.3, 0.1, 0.42)
    trompa(afinado, LA3, 1.3, 0.08, 0.42)
    return 1.8
  },
  // o começo da partida: as duas batidas e o tema inteiro, como o usuário o fez, entrando por baixo delas
  inicio: (s) => {
    taiko(s, 0.45)
    taiko(s, 0.34, 0.24)
    const afinado = { ...s, v: 1 }
    trompa(afinado, RE4 / 2, 0.75, 0.09, 0.42)
    trompa(afinado, LA3, 0.75, 0.07, 0.42)
    return temaInteiro(s, 0.14, 0.2)
  },
}

// --- ao vivo -----------------------------------------------------------------------------------
const VOLUME_DO_AMBIENTE = 0.34
const FOLGA_DE_AGENDA_S = 0.02

let contexto: AudioContext | null = null
let geral: GainNode | null = null
let efeitos: GainNode | null = null
let passos: GainNode | null = null
let trilha: GainNode | null = null
/** O fim da cadeia, o que vai pro alto-falante: a gravação do vídeo de propaganda tira uma cópia dali. */
let fimDaCadeia: AudioNode | null = null
let somLigado = true
let ambienteLigado = true
let volumeGeral = 0.6
let volumes: VolumesPorCategoria = { efeitos: 1, passos: 1, ambiente: 1 }
let querAmbiente = false
let pararAmbienteAtual: (() => void) | null = null

// só nos testes: o que tocou, na ordem
const tocados: string[] = []
if (import.meta.env.DEV) (window as unknown as { __sonsTocados?: string[] }).__sonsTocados = tocados

/** Quanto os sons do jogo sobem por cima do volume escolhido: os efeitos, o ambiente e o ganho depois do limitador.
 * O limitador segura os picos, então o som fica mais alto sem estourar (medido: ver testes/medir-som.mjs). */
const REFORCO_DOS_EFEITOS = 1.5
const REFORCO_DO_AMBIENTE = 1.6
const GANHO_DEPOIS_DO_LIMITE = 1.12

/** O volume de cada categoria, de 0 (mudo) a 1, por cima do volume geral. */
export interface VolumesPorCategoria {
  /** Golpes, armas, avisos e a cerimônia da promoção. */
  efeitos: number
  /** Os passos das peças andando. */
  passos: number
  /** O mar e as notas de fundo. */
  ambiente: number
}

const ganhoDaCategoria = {
  efeitos: (v: number) => REFORCO_DOS_EFEITOS * v,
  passos: (v: number) => REFORCO_DOS_EFEITOS * v,
  ambiente: (v: number) => VOLUME_DO_AMBIENTE * REFORCO_DO_AMBIENTE * v,
}

/** A cadeia de saída: efeitos, passos e ambiente (cada um com o seu volume) → volume geral → limitador → reforço →
 * alto-falante. */
export function cadeiaDeSaida(ctx: BaseAudioContext, volume: number, porCategoria: VolumesPorCategoria = { efeitos: 1, passos: 1, ambiente: 1 }) {
  const geralDaCadeia = ctx.createGain()
  geralDaCadeia.gain.value = volume
  const limite = ctx.createDynamicsCompressor()
  limite.threshold.value = -12
  limite.knee.value = 4
  limite.ratio.value = 14
  limite.attack.value = 0.001
  limite.release.value = 0.18
  const reforco = ctx.createGain()
  reforco.gain.value = GANHO_DEPOIS_DO_LIMITE
  geralDaCadeia.connect(limite).connect(reforco).connect(ctx.destination)
  const efeitosDaCadeia = ctx.createGain()
  efeitosDaCadeia.gain.value = ganhoDaCategoria.efeitos(porCategoria.efeitos)
  efeitosDaCadeia.connect(geralDaCadeia)
  const passosDaCadeia = ctx.createGain()
  passosDaCadeia.gain.value = ganhoDaCategoria.passos(porCategoria.passos)
  passosDaCadeia.connect(geralDaCadeia)
  const trilhaDaCadeia = ctx.createGain()
  trilhaDaCadeia.gain.value = ganhoDaCategoria.ambiente(porCategoria.ambiente)
  trilhaDaCadeia.connect(geralDaCadeia)
  return { geral: geralDaCadeia, efeitos: efeitosDaCadeia, passos: passosDaCadeia, trilha: trilhaDaCadeia, fim: reforco }
}

/** Monta o contexto no primeiro gesto da pessoa: antes disso o navegador recusaria o som. Um limitador
 * no fim da cadeia segura vários sons juntos sem estourar. */
export function destravarSom() {
  if (!contexto) {
    contexto = new AudioContext()
    const cadeia = cadeiaDeSaida(contexto, somLigado ? volumeGeral : 0, volumes)
    geral = cadeia.geral
    efeitos = cadeia.efeitos
    passos = cadeia.passos
    trilha = cadeia.trilha
    fimDaCadeia = cadeia.fim
  }
  if (contexto.state === 'suspended') void contexto.resume()
  atualizarAmbiente()
}

/** Uma cópia do som do jogo pra gravar (o vídeo de propaganda), com um volume próprio, o das entradas e saídas dos
 * cortes. Só depois de destravar o som (o primeiro toque). */
export function somParaGravar(): { trilha: MediaStreamTrack; volume: GainNode; contexto: AudioContext } | null {
  if (!contexto || !fimDaCadeia) return null
  const volume = contexto.createGain()
  const destino = contexto.createMediaStreamDestination()
  fimDaCadeia.connect(volume).connect(destino)
  const [trilhaDoSom] = destino.stream.getAudioTracks()
  return trilhaDoSom ? { trilha: trilhaDoSom, volume, contexto } : null
}

export function somDestravado(): boolean {
  return contexto !== null
}

export function ambienteTocando(): boolean {
  return pararAmbienteAtual !== null
}

export function configurarSom(c: { ligado: boolean; ambiente: boolean; volume: number; porCategoria?: VolumesPorCategoria }) {
  somLigado = c.ligado
  ambienteLigado = c.ambiente
  volumeGeral = c.volume
  if (c.porCategoria) volumes = c.porCategoria
  if (contexto && geral) {
    const agora = contexto.currentTime
    geral.gain.setTargetAtTime(somLigado ? volumeGeral : 0, agora, 0.03)
    efeitos?.gain.setTargetAtTime(ganhoDaCategoria.efeitos(volumes.efeitos), agora, 0.03)
    passos?.gain.setTargetAtTime(ganhoDaCategoria.passos(volumes.passos), agora, 0.03)
    trilha?.gain.setTargetAtTime(ganhoDoAmbienteAgora(), agora, 0.03)
  }
  atualizarAmbiente()
}

// --- o som acompanhando o momento ("o golpe que pesa") -------------------------------------------------------------
/** Abafado, o ambiente cai pra isto do volume dele: a luta e o xeque ficam em primeiro plano. */
const AMBIENTE_ABAFADO = 0.3
const abafamentos = new Set<string>()
/** O tom dos efeitos durante a captura: nas trocas seguidas, cada uma soa um semitom acima da anterior. */
let tomDosGolpes = 1

function ganhoDoAmbienteAgora(): number {
  return ganhoDaCategoria.ambiente(volumes.ambiente) * (abafamentos.size > 0 ? AMBIENTE_ABAFADO : 1)
}

/** Abaixa (ou devolve) o mar e a música por um motivo ('luta', 'xeque'); com qualquer motivo de pé, fica abafado. */
export function abafarAmbiente(motivo: string, abafar: boolean) {
  const antes = abafamentos.size > 0
  if (abafar) abafamentos.add(motivo)
  else abafamentos.delete(motivo)
  if (antes === abafamentos.size > 0 || !contexto || !trilha) return
  // abafa rápido e volta devagar
  trilha.gain.setTargetAtTime(ganhoDoAmbienteAgora(), contexto.currentTime, abafar ? 0.12 : 0.6)
}

/** O tom dos efeitos da captura em andamento (1 = o normal). */
export function definirTomDosGolpes(tom: number) {
  tomDosGolpes = tom
}

/** Só nos testes: o ambiente está abafado, e em que tom estão os golpes. */
export const estadoDoClimaDoSom = () => ({ abafado: abafamentos.size > 0, tomDosGolpes })

/** Um som que o jogo pediu, anotado pro vídeo de propaganda gravado quadro a quadro (`somDoTrecho`). */
export interface EventoDeSom {
  /** performance.now() do pedido. */
  quando: number
  tipo: 'som' | 'passos' | 'passo'
  /** O nome do som, ou o tipo da peça nos passos. */
  nome: string
  atraso: number
  tom: number
  duracao: number
  correndo: boolean
}
let ouvinteDeSons: ((evento: EventoDeSom) => void) | null = null
/** Anota cada som pedido (o vídeo de propaganda gravado quadro a quadro); null para de anotar. */
export function ouvirSons(ouvinte: ((evento: EventoDeSom) => void) | null) {
  ouvinteDeSons = ouvinte
}
function anotar(tipo: EventoDeSom['tipo'], nome: string, atraso: number, tom: number, duracao = 0, correndo = false) {
  if (ouvinteDeSons && somLigado) ouvinteDeSons({ quando: performance.now(), tipo, nome, atraso, tom, duracao, correndo })
}

function saidaAoVivo(atraso = 0, destino: GainNode | null = efeitos, tom = 1): Saida | null {
  if (!contexto || !destino || !somLigado || contexto.state !== 'running') return null
  return { ctx: contexto, destino, t: contexto.currentTime + FOLGA_DE_AGENDA_S + atraso, v: (1 + (Math.random() - 0.5) * 0.07) * tom }
}

/** Toca um som; `tom` muda a altura (1 = a de sempre). Durante uma captura, os efeitos saem no tom das trocas. */
export function tocarSom(nome: string, atraso = 0, tom = 1) {
  anotar('som', nome, atraso, tom * tomDosGolpes)
  const s = saidaAoVivo(atraso, efeitos, tom * tomDosGolpes)
  const som = SONS[nome]
  if (!s || !som) return
  if (import.meta.env.DEV) tocados.push(nome)
  som(s)
}

/** Os passos de uma caminhada de `duracao` segundos; correndo, o ritmo aperta. */
export function tocarPassos(tipo: string, duracao: number, correndo = false) {
  anotar('passos', tipo, 0, 1, duracao, correndo)
  const passo = PASSOS[tipo]
  const s = saidaAoVivo(0, passos)
  if (!passo || !s) return
  if (import.meta.env.DEV) tocados.push(`passos:${tipo}`)
  const ritmo = (RITMO_PASSOS[tipo] ?? 0.32) * (correndo ? 0.72 : 1)
  const quantos = Math.max(1, Math.round(duracao / ritmo))
  for (let i = 0; i < quantos; i++) passo({ ...s, t: s.t + i * ritmo + (Math.random() - 0.5) * 0.012, v: 1 + (Math.random() - 0.5) * 0.09 }, i)
}

/** Um passo só, agora: a peça avisa quando o pé encosta no chão, então o som cai junto do passo que se vê. */
export function tocarUmPasso(tipo: string, correndo = false) {
  anotar('passo', tipo, 0, 1, 0, correndo)
  const passo = PASSOS[tipo]
  const s = saidaAoVivo(0, passos)
  if (!passo || !s) return
  if (import.meta.env.DEV) tocados.push(`passo:${tipo}`)
  // correndo, a pisada é mais forte e mais curta
  passo({ ...s, t: s.t + (Math.random() - 0.5) * 0.006, v: (correndo ? 1.08 : 1) + (Math.random() - 0.5) * 0.09 }, 0)
}

/** Um passo solto, só pra medir nos testes. */
export function passoDe(tipo: string, s: Saida) {
  PASSOS[tipo](s, 0)
}

// --- som ambiente: o mar calmo, um grave de fundo bem baixo e, de vez em quando, notas soltas de koto na escala
// japonesa "in", como o cenário do samurai (o mar entrou no lugar do vento a pedido do usuário, 4/12) -----------------

/** O mar calmo: uma onda a cada `INTERVALO_DAS_ONDAS` segundos (sorteado), cada uma com a sua força. */
const INTERVALO_DAS_ONDAS: [number, number] = [7, 11]
/** Quanto o resto de uma onda leva pra sumir, por baixo da seguinte (s). */
const RESTO_DA_ONDA = 1.5
/** Quanto adiante as ondas são marcadas no relógio do áudio (s): com a aba escondida o relógio para, e não junta onda. */
const ONDAS_ADIANTE = 12

/**
 * Uma onda chegando na praia, a partir de `t`: o corpo dela (o rumor grave) cresce enquanto ela vem, abrindo o
 * filtro; ela quebra, e a espuma (o chiado agudo) espalha e vai sumindo enquanto a água volta, com o filtro descendo.
 * `forca` (0 a 1) muda o volume e o quanto o rumor abre. As fontes ficam em `fontes` pra parar tudo de uma vez.
 */
function ondaDoMar(ctx: Contexto, destino: AudioNode, t: number, forca: number, fontes: Set<AudioScheduledSourceNode>) {
  const vem = 2.6 + Math.random() * 1.2
  const quebra = t + vem
  const fim = quebra + 3.2 + Math.random() * 1.6
  const ruido = (de: number, ate: number) => {
    const fonte = ctx.createBufferSource()
    fonte.buffer = ruidoBranco(ctx)
    fonte.loop = true
    fonte.start(de, Math.random() * 1.5)
    fonte.stop(ate)
    fontes.add(fonte)
    fonte.onended = () => fontes.delete(fonte)
    return fonte
  }
  // o volume de cada parte: entra já audível (a onda se ouve vindo, não só no fim), cresce até a quebra, cai até um
  // resto e esse resto some por baixo da onda seguinte
  const subirEDescer = (g: GainNode, de: number, pico: number, ateOPico: number) => {
    g.gain.setValueAtTime(0.0001, de)
    g.gain.linearRampToValueAtTime(pico * 0.22, de + 0.7)
    g.gain.exponentialRampToValueAtTime(pico, ateOPico)
    g.gain.exponentialRampToValueAtTime(pico * 0.12, fim)
    g.gain.exponentialRampToValueAtTime(0.0001, fim + RESTO_DA_ONDA)
  }
  // o corpo: o rumor da água vindo, abrindo o filtro (na faixa que o alto-falante do celular toca)
  const corpo = ctx.createBiquadFilter()
  corpo.type = 'lowpass'
  corpo.Q.value = 0.7
  corpo.frequency.setValueAtTime(420, t)
  corpo.frequency.exponentialRampToValueAtTime(900 + 500 * forca, quebra)
  corpo.frequency.exponentialRampToValueAtTime(380, fim)
  const volumeDoCorpo = ctx.createGain()
  subirEDescer(volumeDoCorpo, t, 0.13 * forca, quebra)
  ruido(t, fim + RESTO_DA_ONDA + 0.05).connect(corpo).connect(volumeDoCorpo).connect(destino)
  // a espuma: o chiado da quebra, espalhando na areia e sumindo com a água que volta
  const espuma = ctx.createBiquadFilter()
  espuma.type = 'bandpass'
  espuma.Q.value = 0.6
  espuma.frequency.setValueAtTime(3600, quebra - 1)
  espuma.frequency.exponentialRampToValueAtTime(1300, fim)
  const volumeDaEspuma = ctx.createGain()
  subirEDescer(volumeDaEspuma, quebra - 1, 0.075 * forca, quebra + 0.3)
  ruido(quebra - 1, fim + RESTO_DA_ONDA + 0.05).connect(espuma).connect(volumeDaEspuma).connect(destino)
}

/** O mar ao longe, entre as ondas: um murmúrio baixo e constante. */
function fundoDoMar(ctx: Contexto, destino: AudioNode): AudioBufferSourceNode {
  const fonte = ctx.createBufferSource()
  fonte.buffer = ruidoBranco(ctx)
  fonte.loop = true
  const filtro = ctx.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.frequency.value = 520
  filtro.Q.value = 0.5
  const volume = ctx.createGain()
  volume.gain.value = 0.05
  fonte.connect(filtro).connect(volume).connect(destino)
  return fonte
}

const ESCALA_IN = [294, 311, 392, 440, 466, 587, 622, 784]
/** A chance de uma frase do koto ser o tema (as frases vêm a cada 3,5 a 10 s: o tema, mais ou menos uma vez por minuto). */
const TEMA_NO_KOTO = 0.15
/** O koto toca a frase do tema nesta fração das durações do áudio. */
const RITMO_DO_TEMA_NO_KOTO = 0.34

function iniciarAmbiente(ctx: AudioContext, destino: GainNode): () => void {
  const volume = ctx.createGain()
  volume.gain.setValueAtTime(0.0001, ctx.currentTime)
  volume.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 3)
  volume.connect(destino)

  // a nota dedilhada volta num eco curto, como em campo aberto
  const eco = ctx.createDelay(1)
  eco.delayTime.value = 0.42
  const retorno = ctx.createGain()
  retorno.gain.value = 0.36
  eco.connect(retorno).connect(eco)
  eco.connect(volume)

  // o mar: o murmúrio de fundo e as ondas, marcadas no relógio do áudio um pouco adiante
  const fundo = fundoDoMar(ctx, volume)
  const ondas = new Set<AudioScheduledSourceNode>()
  let proximaOnda = ctx.currentTime + 0.5
  let temporizadorDoMar: number | undefined
  function marcarOndas() {
    // a página travada por mais tempo que o adiantado: a onda que passou não toca atrasada (juntaria ondas)
    if (proximaOnda < ctx.currentTime) proximaOnda = ctx.currentTime + 0.1
    while (proximaOnda < ctx.currentTime + ONDAS_ADIANTE) {
      ondaDoMar(ctx, volume, proximaOnda, 0.6 + Math.random() * 0.4, ondas)
      proximaOnda += INTERVALO_DAS_ONDAS[0] + Math.random() * (INTERVALO_DAS_ONDAS[1] - INTERVALO_DAS_ONDAS[0])
    }
    temporizadorDoMar = window.setTimeout(marcarOndas, 4000)
  }
  marcarOndas()

  const graves = [73.4, 110].map((freq) => {
    const osc = ctx.createOscillator()
    osc.frequency.value = freq
    const g = ctx.createGain()
    g.gain.value = freq < 100 ? 0.06 : 0.025
    osc.connect(g).connect(volume)
    osc.start()
    return osc
  })
  fundo.start()

  let temporizador: number | undefined
  function proximaFrase() {
    temporizador = window.setTimeout(() => {
      const s: Saida = { ctx, destino: eco, t: ctx.currentTime + 0.05, v: 1 }
      if (Math.random() < TEMA_NO_KOTO) {
        // o tema, dedilhado: as três notas no ritmo da frase do usuário, encurtada, e a última soando mais
        let inicioDaNota = 0
        ;[RE4, SOL4, FA4].forEach((nota, i) => {
          const dur = i === 2 ? 2.4 : 1.6
          corda({ ...s, destino: volume }, nota, dur, 0.11, inicioDaNota)
          corda(s, nota, dur, 0.07, inicioDaNota)
          inicioDaNota += FRASE_DO_TEMA[i] * RITMO_DO_TEMA_NO_KOTO
        })
      } else {
        const inicio = Math.floor(Math.random() * ESCALA_IN.length)
        const notas = 1 + Math.floor(Math.random() * 3)
        for (let i = 0; i < notas; i++) {
          const nota = ESCALA_IN[Math.min(ESCALA_IN.length - 1, Math.max(0, inicio + (i === 0 ? 0 : Math.floor(Math.random() * 5) - 2)))]
          corda({ ...s, destino: volume }, nota, 1.6, 0.11, i * 0.42)
          corda(s, nota, 1.6, 0.07, i * 0.42)
        }
      }
      // de vez em quando, um sino distante
      if (Math.random() < 0.14) sino({ ...s, destino: eco }, 147, 3.5, 0.05, 1)
      proximaFrase()
    }, 3500 + Math.random() * 6500)
  }
  proximaFrase()

  return () => {
    window.clearTimeout(temporizador)
    window.clearTimeout(temporizadorDoMar)
    const agora = ctx.currentTime
    volume.gain.cancelScheduledValues(agora)
    volume.gain.setValueAtTime(Math.max(0.0001, volume.gain.value), agora)
    volume.gain.exponentialRampToValueAtTime(0.0001, agora + 0.7)
    window.setTimeout(() => {
      for (const fonte of [fundo, ...ondas, ...graves]) fonte.stop()
      volume.disconnect()
      eco.disconnect()
      retorno.disconnect()
    }, 800)
  }
}

/** Toca de novo um som anotado, em `s`. */
function tocarDeNovo(evento: EventoDeSom, s: Saida) {
  if (evento.tipo === 'som') {
    SONS[evento.nome]?.(s)
    return
  }
  const passo = PASSOS[evento.nome]
  if (!passo) return
  if (evento.tipo === 'passo') {
    passo({ ...s, v: (evento.correndo ? 1.08 : 1) + (Math.random() - 0.5) * 0.09 }, 0)
    return
  }
  const ritmo = (RITMO_PASSOS[evento.nome] ?? 0.32) * (evento.correndo ? 0.72 : 1)
  const quantos = Math.max(1, Math.round(evento.duracao / ritmo))
  for (let i = 0; i < quantos; i++) passo({ ...s, t: s.t + i * ritmo + (Math.random() - 0.5) * 0.012, v: 1 + (Math.random() - 0.5) * 0.09 }, i)
}

/** Quanto antes do trecho os sons ainda entram (com o que sobra deles): o mais longo, a multidão do Coliseu. */
const ANTES_DO_TRECHO_S = 12

/**
 * O som de um trecho do vídeo de propaganda gravado quadro a quadro (sem placa de vídeo, cada quadro leva mais que o
 * tempo dele, e o som ao vivo sairia descolado): os sons anotados (`ouvirSons`) tocados de novo num contexto fora do
 * tempo, com a mesma cadeia de saída e o volume de agora, de `de` a `ate` (performance.now). Por baixo, o mar e os
 * graves do ambiente, abafados como na luta (sem as notas soltas do koto, sorteadas).
 */
export async function somDoTrecho(eventos: EventoDeSom[], de: number, ate: number, taxa = 48000): Promise<AudioBuffer> {
  const duracao = ANTES_DO_TRECHO_S + Math.max(0, ate - de) / 1000
  const ctx = new OfflineAudioContext(2, Math.ceil(duracao * taxa), taxa)
  const cadeia = cadeiaDeSaida(ctx, somLigado ? volumeGeral : 0, volumes)
  if (ambienteLigado) {
    cadeia.trilha.gain.value *= AMBIENTE_ABAFADO
    fundoDoMar(ctx, cadeia.trilha).start(0)
    for (const freq of [73.4, 110]) {
      const osc = ctx.createOscillator()
      osc.frequency.value = freq
      const g = ctx.createGain()
      g.gain.value = freq < 100 ? 0.06 : 0.025
      osc.connect(g).connect(cadeia.trilha)
      osc.start(0)
    }
    const ondas = new Set<AudioScheduledSourceNode>()
    for (let t = 0.5 + Math.random() * 3; t < duracao; t += INTERVALO_DAS_ONDAS[0] + Math.random() * (INTERVALO_DAS_ONDAS[1] - INTERVALO_DAS_ONDAS[0])) {
      ondaDoMar(ctx, cadeia.trilha, t, 0.6 + Math.random() * 0.4, ondas)
    }
  }
  for (const evento of eventos) {
    const t = ANTES_DO_TRECHO_S + (evento.quando - de) / 1000 + FOLGA_DE_AGENDA_S + evento.atraso
    if (t < 0 || t >= duracao) continue
    const destino = evento.tipo === 'som' ? cadeia.efeitos : cadeia.passos
    tocarDeNovo(evento, { ctx, destino, t, v: (1 + (Math.random() - 0.5) * 0.07) * evento.tom })
  }
  const tudo = await ctx.startRendering()
  const inicio = Math.round(ANTES_DO_TRECHO_S * taxa)
  const trecho = new AudioBuffer({ numberOfChannels: 2, length: Math.max(1, tudo.length - inicio), sampleRate: taxa })
  for (let canal = 0; canal < 2; canal++) trecho.copyToChannel(tudo.getChannelData(canal).subarray(inicio), canal)
  return trecho
}

function atualizarAmbiente() {
  const deveTocar = querAmbiente && somLigado && ambienteLigado && contexto !== null && trilha !== null
  if (deveTocar && !pararAmbienteAtual && contexto && trilha) pararAmbienteAtual = iniciarAmbiente(contexto, trilha)
  else if (!deveTocar && pararAmbienteAtual) {
    pararAmbienteAtual()
    pararAmbienteAtual = null
  }
}

/** Com a aba do navegador escondida, tudo para: ninguém quer som de um jogo que não está vendo. */
function aoMudarVisibilidade() {
  if (!contexto) return
  if (document.hidden) void contexto.suspend()
  else void contexto.resume()
}

/** Liga o som ambiente enquanto o tabuleiro está na tela; devolve a função que desliga. */
export function ambienteDoTabuleiro(): () => void {
  querAmbiente = true
  atualizarAmbiente()
  document.addEventListener('visibilitychange', aoMudarVisibilidade)
  return () => {
    querAmbiente = false
    atualizarAmbiente()
    document.removeEventListener('visibilitychange', aoMudarVisibilidade)
  }
}
