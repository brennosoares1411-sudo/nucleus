// Estúdio · som do tocador da Harmonia. O Tone.js só é baixado no primeiro toque (fica fora do resto da página).
// Piano: amostras do Salamander em public/estudio/piano (CC BY 3.0). Pad, baixo, batida e metrônomo são sintetizados.
import { type Voicing } from '@/lib/teoria'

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

export async function parar() {
  if (!kit) return
  const k = await kit
  const tr = k.T.getTransport()
  tr.stop(); tr.cancel(0)
  k.pad.releaseAll(); k.piano.releaseAll()
}
