'use client'
// Sala de teclado · tira as notas de um áudio no próprio aparelho com o Basic Pitch (Spotify, Apache-2.0).
// O modelo (~900 KB) fica em /basic-pitch e só carrega aqui. O áudio não sai do aparelho.

export type NotaOuvida = { t: number; d: number; n: number; a: number }

/** Áudio (arquivo ou gravação) → notas com tempo em segundos. `aoProgresso` de 0 a 1. */
export async function transcrever(audio: Blob, aoProgresso: (p: number) => void, maxSeg = 60): Promise<NotaOuvida[]> {
  const ctx = new AudioContext()
  const buf = await ctx.decodeAudioData(await audio.arrayBuffer()).finally(() => void ctx.close())
  const seg = Math.min(buf.duration, maxSeg), taxa = 22050
  const off = new OfflineAudioContext(1, Math.ceil(seg * taxa), taxa)
  const src = off.createBufferSource()
  src.buffer = buf; src.connect(off.destination); src.start(0, 0, seg)
  const mono = (await off.startRendering()).getChannelData(0)
  const { BasicPitch, addPitchBendsToNoteEvents, noteFramesToTime, outputToNotesPoly } = await import('@spotify/basic-pitch')
  const bp = new BasicPitch('/basic-pitch/model.json')
  const frames: number[][] = [], onsets: number[][] = [], contornos: number[][] = []
  await bp.evaluateModel(mono, (f, o, c) => { frames.push(...f); onsets.push(...o); contornos.push(...c) }, p => aoProgresso(p))
  return noteFramesToTime(addPitchBendsToNoteEvents(contornos, outputToNotesPoly(frames, onsets, 0.5, 0.3, 5)))
    .map(x => ({ t: x.startTimeSeconds, d: x.durationSeconds, n: x.pitchMidi, a: x.amplitude }))
}

/** Grava o microfone por `seg` segundos (a música tocando perto do aparelho). */
export async function gravarMic(seg: number, aoTique: (resta: number) => void): Promise<Blob> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } })
  const rec = new MediaRecorder(stream), partes: Blob[] = []
  rec.ondataavailable = e => { if (e.data.size) partes.push(e.data) }
  const fim = new Promise<Blob>(ok => { rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); ok(new Blob(partes, { type: rec.mimeType })) } })
  rec.start(1000)
  const t0 = Date.now()
  const id = setInterval(() => { const r = Math.max(0, seg - Math.floor((Date.now() - t0) / 1000)); aoTique(r); if (r <= 0) { clearInterval(id); rec.stop() } }, 250)
  return fim
}
