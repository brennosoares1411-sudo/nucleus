// Leitor mínimo de .zip (para o arquivo do Letterboxd): lê o diretório central e descomprime com o DecompressionStream do navegador.
// Sem imports: roda no aparelho e no teste. ponytail: sem zip64 e sem senha; o arquivo do Letterboxd não usa.

export async function lerZip(buf: ArrayBuffer): Promise<Record<string, Uint8Array>> {
  const v = new DataView(buf), u8 = new Uint8Array(buf)
  let fim = -1
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { fim = i; break }
  if (fim < 0) throw new Error('Isto não parece um arquivo .zip.')
  const n = v.getUint16(fim + 10, true)
  let p = v.getUint32(fim + 16, true)
  const saida: Record<string, Uint8Array> = {}
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Zip com diretório quebrado.')
    const metodo = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true)
    const nomeLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), comLen = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true)
    const nome = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nomeLen))
    p += 46 + nomeLen + extraLen + comLen
    if (nome.endsWith('/')) continue
    const dados = u8.subarray(local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true))
    const bruto = dados.subarray(0, tam)
    if (metodo === 0) saida[nome] = bruto.slice()
    else if (metodo === 8) saida[nome] = new Uint8Array(await new Response(new Blob([bruto]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
    else throw new Error(`Zip com compressão que não sei abrir (${metodo}).`)
  }
  return saida
}
