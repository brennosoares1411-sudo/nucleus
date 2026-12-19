'use client'
// Sala de teclado · tira as notas de um áudio no próprio aparelho com o Basic Pitch (Spotify, Apache-2.0).
// O modelo (~900 KB) fica em /basic-pitch e só carrega aqui. O áudio não sai do aparelho.

export type NotaOuvida = { t: number; d: number; n: number; a: number }

/** Áudio (arquivo ou gravação) → notas com tempo em segundos, do canal do meio (E+D) e, se estéreo, dos lados (E−D),
 *  para separar a voz (centro). `aoProgresso` de 0 a 1. */
export async function transcrever(audio: Blob, aoProgresso: (p: number) => void, maxSeg = 60, limiares: [number, number] = [0.3, 0.2]): Promise<{ meio: NotaOuvida[]; lados: NotaOuvida[] | null }> {
  const ctx = new AudioContext()
  const buf = await ctx.decodeAudioData(await audio.arrayBuffer()).finally(() => void ctx.close())
  const seg = Math.min(buf.duration, maxSeg), taxa = 22050
  const off = new OfflineAudioContext(2, Math.ceil(seg * taxa), taxa)
  const src = off.createBufferSource()
  src.buffer = buf; src.connect(off.destination); src.start(0, 0, seg)
  const r = await off.startRendering()
  const e = r.getChannelData(0), d = buf.numberOfChannels > 1 ? r.getChannelData(1) : null
  const meio = d ? e.map((x, i) => (x + d[i]) / 2) : e
  const lados = d ? e.map((x, i) => (x - d[i]) / 2) : null
  const { BasicPitch, addPitchBendsToNoteEvents, noteFramesToTime, outputToNotesPoly } = await import('@spotify/basic-pitch')
  const bp = new BasicPitch('/basic-pitch/model.json')
  const ouvir = async (x: Float32Array, de: number, peso: number) => {
    const frames: number[][] = [], onsets: number[][] = [], contornos: number[][] = []
    await bp.evaluateModel(x, (f, o, c) => { frames.push(...f); onsets.push(...o); contornos.push(...c) }, p => aoProgresso(de + p * peso))
    // por padrão limiares mais baixos que os do Basic Pitch (0,5/0,3): numa música mixada a voz sai mais fraca
    return noteFramesToTime(addPitchBendsToNoteEvents(contornos, outputToNotesPoly(frames, onsets, limiares[0], limiares[1], 5)))
      .map(n => ({ t: n.startTimeSeconds, d: n.durationSeconds, n: n.pitchMidi, a: n.amplitude }))
  }
  let m = await ouvir(meio, 0, lados ? 0.5 : 1)
  // No iPhone o WebGL pode calcular com pouca precisão e o modelo não acha nada: refaz pelo processador (mais lento)
  const tf = await import('@tensorflow/tfjs')
  if (!m.length && tf.getBackend() !== 'cpu') { await tf.setBackend('cpu'); aoProgresso(0); m = await ouvir(meio, 0, lados ? 0.5 : 1) }
  return { meio: m, lados: lados ? await ouvir(lados, 0.5, 0.5) : null }
}

/** Grava o microfone por `seg` segundos (a música tocando perto do aparelho). */
export async function gravarMic(seg: number, aoTique: (resta: number) => void, parar?: { current: boolean }): Promise<Blob> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } })
  const rec = new MediaRecorder(stream), partes: Blob[] = []
  rec.ondataavailable = e => { if (e.data.size) partes.push(e.data) }
  const fim = new Promise<Blob>(ok => { rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); ok(new Blob(partes, { type: rec.mimeType })) } })
  rec.start(1000)
  const t0 = Date.now()
  const id = setInterval(() => { const r = Math.max(0, seg - Math.floor((Date.now() - t0) / 1000)); aoTique(r); if (r <= 0 || parar?.current) { clearInterval(id); rec.stop() } }, 250)
  return fim
}
