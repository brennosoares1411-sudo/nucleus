// Estúdio · som do tocador da Harmonia. O Tone.js só é baixado no primeiro toque (fica fora do resto da página).
// Piano: amostras do Salamander em public/estudio/piano (CC BY 3.0). Pad, baixo, batida e metrônomo são sintetizados.
import { notaTone, type Voicing } from '@/lib/teoria'

type Tone = typeof import('tone')
type Kit = {
  T: Tone
  piano: import('tone').Sampler
  pad: import('tone').PolySynth
  baixo: import('tone').MonoSynth
  bumbo: import('tone').MembraneSynth
  caixa: import('tone').NoiseSynth
  clique: import('tone').Synth
}

export type Opcoes = { piano: 'bloco' | 'arpejo' | 'nao'; pad: boolean; baixo: boolean; batida: boolean; metronomo: boolean }
export type Passo = { v: Voicing | null; batidas: number }

let kit: Promise<Kit> | null = null
const NOTAS = ['A1', 'C2', 'Ds2', 'Fs2', 'A2', 'C3', 'Ds3', 'Fs3', 'A3', 'C4', 'Ds4', 'Fs4', 'A4', 'C5', 'Ds5', 'Fs5', 'A5']

/** Carrega o Tone.js e os instrumentos (uma vez). Precisa vir de um toque do usuário. */
export function preparar(): Promise<Kit> {
  if (!kit) kit = (async () => {
    const T = await import('tone')
    await T.start()
    const urls = Object.fromEntries(NOTAS.map(n => [n.replace('s', '#'), `${n}.mp3`]))
    const piano = new T.Sampler({ urls, baseUrl: '/estudio/piano/', release: 1.2 }).toDestination()
    piano.volume.value = -4
    const filtro = new T.Filter(1400, 'lowpass').toDestination()
    const pad = new T.PolySynth(T.Synth, { oscillator: { type: 'fattriangle', count: 3, spread: 24 }, envelope: { attack: 0.6, decay: 0.3, sustain: 0.8, release: 1.6 } }).connect(filtro)
    pad.volume.value = -20
    const baixo = new T.MonoSynth({ oscillator: { type: 'triangle' }, envelope: { attack: 0.01, decay: 0.3, sustain: 0.6, release: 0.4 }, filterEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.4, baseFrequency: 200, octaves: 2 } }).toDestination()
    baixo.volume.value = -8
    const bumbo = new T.MembraneSynth({ pitchDecay: 0.03, octaves: 6 }).toDestination()
    bumbo.volume.value = -6
    const caixa = new T.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.15, sustain: 0 } }).connect(new T.Filter(1800, 'highpass').toDestination())
    caixa.volume.value = -14
    const clique = new T.Synth({ oscillator: { type: 'square' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 } }).toDestination()
    clique.volume.value = -16
    await T.loaded()
    return { T, piano, pad, baixo, bumbo, caixa, clique }
  })().catch(e => { kit = null; throw e })
  return kit
}

/** Toca um acorde uma vez (tocar no campo ou na progressão). */
export async function tocarAcorde(v: Voicing) {
  const k = await preparar()
  const agora = k.T.now()
  k.piano.triggerAttackRelease(v.mao.map(notaTone), 1.6, agora, 0.7)
  k.piano.triggerAttackRelease(notaTone(v.baixo), 1.6, agora, 0.6)
}

/** Laço da progressão no BPM. `opcoes` é lido a cada tempo, então dá para ligar e desligar tocando. */
export async function tocarLaco(passos: Passo[], bpm: number, porCompasso: number, opcoes: { current: Opcoes }, aoMudar: (i: number, tempo: number) => void) {
  const k = await preparar()
  const { T } = k
  const tr = T.getTransport()
  tr.stop(); tr.cancel(0)
  tr.bpm.value = bpm
  const total = passos.reduce((s, p) => s + p.batidas, 0)
  if (!total) return
  let batida = 0
  tr.scheduleRepeat(tempo => {
    const b = batida % total
    let i = 0, ini = 0
    while (i < passos.length - 1 && b >= ini + passos[i].batidas) { ini += passos[i].batidas; i++ }
    const p = passos[i], o = opcoes.current, noCompasso = batida % porCompasso
    const dur = T.Time('4n').toSeconds()
    if (p.v) {
      if (b === ini) {
        if (o.piano === 'bloco') k.piano.triggerAttackRelease(p.v.mao.map(notaTone), dur * p.batidas * 0.95, tempo, 0.6)
        if (o.pad) k.pad.triggerAttackRelease(p.v.mao.map(n => notaTone(n - 12)), dur * p.batidas, tempo)
      }
      if (o.piano === 'arpejo') {
        const ns = [...p.v.mao, p.v.mao[1] ?? p.v.mao[0]]
        const j = (b - ini) * 2
        k.piano.triggerAttackRelease(notaTone(ns[j % ns.length]), dur, tempo, 0.55)
        k.piano.triggerAttackRelease(notaTone(ns[(j + 1) % ns.length]), dur / 2, tempo + dur / 2, 0.45)
      }
      if (o.baixo && (b === ini || noCompasso === Math.floor(porCompasso / 2))) k.baixo.triggerAttackRelease(notaTone(p.v.baixo), dur * 0.9, tempo)
    }
    if (o.batida) {
      if (noCompasso === 0 || (porCompasso === 4 && noCompasso === 2)) k.bumbo.triggerAttackRelease('C1', '8n', tempo)
      if (porCompasso >= 4 ? noCompasso % 2 === 1 : noCompasso === porCompasso - 1) k.caixa.triggerAttackRelease('16n', tempo)
    }
    if (o.metronomo) k.clique.triggerAttackRelease(noCompasso === 0 ? 'C6' : 'C5', '32n', tempo)
    T.getDraw().schedule(() => aoMudar(i, b), tempo)
    batida++
  }, '4n')
  tr.start('+0.1')
}

export async function parar() {
  if (!kit) return
  const k = await kit
  const tr = k.T.getTransport()
  tr.stop(); tr.cancel(0)
  k.pad.releaseAll(); k.piano.releaseAll()
}
