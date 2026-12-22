// Teclado · "Ouvir com precisão" (só no PC): grava o som desta aba enquanto o vídeo toca a parte e tira as notas no próprio
// aparelho com o Basic Pitch (Spotify, Apache 2.0; modelo em public/estudio/ouvido). O som não sai do computador nem é guardado.
import type { NotaOuvida } from '@/lib/aula'

export const podeOuvir = () => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getDisplayMedia) && matchMedia('(pointer: fine)').matches

export type Video = { tocar: (s: number, vel: number) => void; parar: () => void; agora: () => number | null }
const espera = (ms: number) => new Promise(r => setTimeout(r, ms))

export async function ouvirParte(v: Video, t0: number, t1: number, avisar: (t: string) => void, cancelou: () => boolean): Promise<NotaOuvida[] | null> {
  let tela: MediaStream
  try { tela = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, preferCurrentTab: true } as DisplayMediaStreamOptions) } catch { return null }
  try {
    const som = tela.getAudioTracks()
    if (!som.length) throw new Error('Veio sem som. Escolha esta aba e marque "Compartilhar também o áudio da guia".')
    avisar('Abrindo o vídeo')
    v.tocar(Math.max(0, t0 - .5), 1)
    for (let i = 0; v.agora() == null; i++) { if (i > 100 || cancelou()) { if (cancelou()) return null; throw new Error('O vídeo não começou. Toque nele uma vez e tente de novo.') } await espera(100) }
    const g = new MediaRecorder(new MediaStream(som)), partes: Blob[] = []
    g.ondataavailable = e => { if (e.data.size) partes.push(e.data) }
    const comeco = new Promise<number>(r => { g.onstart = () => r(v.agora() ?? t0) }), fim = new Promise<void>(r => { g.onstop = () => r() })
    g.start(); const v0 = await comeco, limite = performance.now() + (t1 - t0 + 30) * 1000
    for (;;) {
      await espera(200)
      const t = v.agora()
      if (cancelou()) { g.stop(); return null }
      if (t != null) avisar(`Ouvindo, faltam ${Math.max(0, Math.ceil(t1 - t))} s`)
      if (t != null && t >= t1 || som[0].readyState === 'ended' || performance.now() > limite) break
    }
    if (g.state !== 'inactive') g.stop()
    await fim; v.parar(); tela.getTracks().forEach(x => x.stop())
    avisar('Achando as notas')
    const ctx = new OfflineAudioContext(1, 1, 22050), bruto = await ctx.decodeAudioData(await new Blob(partes).arrayBuffer())
    // em mono e a 22050 Hz, como o modelo pede
    const mono = new OfflineAudioContext(1, Math.max(1, Math.ceil(bruto.duration * 22050)), 22050), fonte = mono.createBufferSource()
    fonte.buffer = bruto; fonte.connect(mono.destination); fonte.start()
    const pronto = await mono.startRendering()
    if (pronto.getChannelData(0).every(x => Math.abs(x) < .001)) throw new Error('Não veio som do vídeo. Veja se ele não está mudo.')
    const B = await import('@spotify/basic-pitch'), frames: number[][] = [], onsets: number[][] = []
    await new B.BasicPitch('/estudio/ouvido/model.json').evaluateModel(pronto, (f, o) => { frames.push(...f); onsets.push(...o) }, p => avisar(`Achando as notas, ${Math.round(p * 100)}%`))
    if (cancelou()) return null
    return B.noteFramesToTime(B.outputToNotesPoly(frames, onsets, .5, .3, 6)).map(n => ({ t: v0 + n.startTimeSeconds, d: n.durationSeconds, n: n.pitchMidi, v: n.amplitude }))
  } finally { v.parar(); tela.getTracks().forEach(x => x.stop()) }
}
