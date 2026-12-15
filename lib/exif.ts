// Lê a posição (GPS) gravada numa foto JPEG. Devolve null quando a foto não tem.
export async function lerGps(arq: Blob): Promise<[number, number] | null> {
  try {
    const v = new DataView(await arq.slice(0, 131072).arrayBuffer())
    if (v.getUint16(0) !== 0xffd8) return null
    let p = 2
    while (p + 4 < v.byteLength) {
      const m = v.getUint16(p), len = v.getUint16(p + 2)
      if (m === 0xffe1 && v.getUint32(p + 4) === 0x45786966) return gps(v, p + 10)
      if ((m & 0xff00) !== 0xff00) return null
      p += 2 + len
    }
  } catch { /* sem EXIF legível */ }
  return null
}

function gps(v: DataView, t: number): [number, number] | null {
  const le = v.getUint16(t) === 0x4949
  const u16 = (o: number) => v.getUint16(t + o, le), u32 = (o: number) => v.getUint32(t + o, le)
  const entradas = (o: number) => Array.from({ length: u16(o) }, (_, i) => o + 2 + i * 12)
  const ifd0 = entradas(u32(4)).find(e => u16(e) === 0x8825)
  if (ifd0 == null) return null
  const g = new Map(entradas(u32(ifd0 + 8)).map(e => [u16(e), e]))
  const ascii = (e?: number) => e == null ? '' : String.fromCharCode(v.getUint8(t + e + 8))
  const grau = (e?: number) => {
    if (e == null) return null
    const o = u32(e + 8), r = (i: number) => u32(o + i * 8) / (u32(o + i * 8 + 4) || 1)
    return r(0) + r(1) / 60 + r(2) / 3600
  }
  const la = grau(g.get(2)), lo = grau(g.get(4))
  if (la == null || lo == null || (!la && !lo)) return null
  return [(ascii(g.get(1)) === 'S' ? -1 : 1) * +la.toFixed(5), (ascii(g.get(3)) === 'W' ? -1 : 1) * +lo.toFixed(5)]
}
