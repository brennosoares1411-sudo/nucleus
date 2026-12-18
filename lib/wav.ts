// Estúdio · WAV para levar a fita ao FL Studio: PCM 16 bits, gerado no aparelho. Puro (testa em node).

/** Corta os canais entre `ini` e `fim` segundos (o aparado; o original não muda). */
export function cortar(canais: Float32Array[], taxa: number, ini = 0, fim = Infinity) {
  const n = canais[0]?.length ?? 0
  const a = Math.max(0, Math.min(n, Math.floor(ini * taxa))), b = Math.max(a, Math.min(n, Math.ceil(fim * taxa)))
  return canais.map(c => c.subarray(a, b))
}

/** Arquivo WAV (RIFF, PCM 16 bits, canais intercalados). */
export function codificarWav(canais: Float32Array[], taxa: number): Uint8Array {
  const nc = Math.max(1, canais.length), n = canais[0]?.length ?? 0, bytes = n * nc * 2
  const buf = new ArrayBuffer(44 + bytes), v = new DataView(buf)
  const txt = (p: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)) }
  txt(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); txt(8, 'WAVE')
  txt(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true)
  v.setUint32(24, Math.round(taxa), true); v.setUint32(28, Math.round(taxa) * nc * 2, true); v.setUint16(32, nc * 2, true); v.setUint16(34, 16, true)
  txt(36, 'data'); v.setUint32(40, bytes, true)
  let p = 44
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) {
    const s = Math.max(-1, Math.min(1, canais[c]?.[i] ?? 0))
    v.setInt16(p, s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff), true); p += 2
  }
  return new Uint8Array(buf)
}
