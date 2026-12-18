// Estúdio · tom de uma fita, detectado no aparelho, sem IA e sem pacote extra.
// Cromas (energia de cada uma das 12 notas, somada nos quadros) comparadas aos perfis de Krumhansl-Kessler
// dos 24 tons. Devolve o melhor e uma segunda opção (muitas vezes o relativo: Am ↔ C).
// Puro: roda em `node lib/tom.check.ts`.

const NOTAS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
export const PERFIL_MAIOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]
export const PERFIL_MENOR = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17]
export const nomeDoTom = (raiz: number, menor: boolean) => NOTAS[((raiz % 12) + 12) % 12] + (menor ? 'm' : '')

/** FFT radix-2 no lugar (re, im com tamanho potência de 2). */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let b = n >> 1
    for (; j & b; b >>= 1) j ^= b
    j ^= b
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] }
  }
  for (let tam = 2; tam <= n; tam <<= 1) {
    const ang = -2 * Math.PI / tam, wr = Math.cos(ang), wi = Math.sin(ang)
    for (let i = 0; i < n; i += tam) {
      let cr = 1, ci = 0
      for (let k = 0; k < tam / 2; k++) {
        const a = i + k, b = a + tam / 2
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr
      }
    }
  }
}

/** Reduz a taxa (média de cada grupo) para ~11 kHz: o tom mora abaixo de 2 kHz. */
export function reduzir(dados: ArrayLike<number>, taxa: number, alvo = 11025) {
  const f = Math.max(1, Math.floor(taxa / alvo)), n = Math.floor(dados.length / f), out = new Float32Array(n)
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < f; j++) s += dados[i * f + j]; out[i] = s / f }
  return { dados: out, taxa: taxa / f }
}

/** Energia das 12 notas (Dó = 0) nos primeiros `maxSeg` segundos. */
export function cromas(dados: ArrayLike<number>, taxa: number, maxSeg = 90): number[] {
  const r = reduzir(dados, taxa)
  const N = 4096, passo = 2048, fim = Math.min(r.dados.length, Math.floor(maxSeg * r.taxa))
  const janela = new Float64Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)))
  // cada faixa de frequência (65 Hz a 2 kHz) vai para a nota mais próxima
  const nota = new Int8Array(N / 2).fill(-1)
  for (let k = 1; k < N / 2; k++) {
    const hz = k * r.taxa / N
    if (hz >= 65 && hz <= 2000) nota[k] = ((Math.round(69 + 12 * Math.log2(hz / 440)) % 12) + 12) % 12
  }
  const c = new Array(12).fill(0), re = new Float64Array(N), im = new Float64Array(N)
  for (let ini = 0; ini + N <= fim; ini += passo) {
    for (let i = 0; i < N; i++) { re[i] = r.dados[ini + i] * janela[i]; im[i] = 0 }
    fft(re, im)
    const q = new Array(12).fill(0)
    let tot = 0
    for (let k = 1; k < N / 2; k++) if (nota[k] >= 0) { const m = Math.sqrt(re[k] * re[k] + im[k] * im[k]); q[nota[k]] += m; tot += m }
    if (tot > 1e-6) for (let p = 0; p < 12; p++) c[p] += q[p] / tot // cada quadro pesa igual (o volume não manda)
  }
  return c
}

function correlacao(a: number[], b: number[]) {
  const ma = a.reduce((s, x) => s + x, 0) / a.length, mb = b.reduce((s, x) => s + x, 0) / b.length
  let num = 0, da = 0, db = 0
  for (let i = 0; i < a.length; i++) { num += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2 }
  return da && db ? num / Math.sqrt(da * db) : 0
}

export type PalpiteTom = { tom: string; alt: string; nota: number; notaAlt: number }

/** Os 24 tons em ordem de semelhança com as cromas. null quando quase não há som. */
export function tomDasCromas(c: number[]): PalpiteTom | null {
  if (c.reduce((s, x) => s + x, 0) < 1e-6) return null
  const lista: { tom: string; r: number }[] = []
  for (let raiz = 0; raiz < 12; raiz++) {
    const rot = c.slice(raiz).concat(c.slice(0, raiz))
    lista.push({ tom: nomeDoTom(raiz, false), r: correlacao(rot, PERFIL_MAIOR) }, { tom: nomeDoTom(raiz, true), r: correlacao(rot, PERFIL_MENOR) })
  }
  lista.sort((a, b) => b.r - a.r)
  return { tom: lista[0].tom, alt: lista[1].tom, nota: lista[0].r, notaAlt: lista[1].r }
}

export const detectarTom = (dados: ArrayLike<number>, taxa: number) => tomDasCromas(cromas(dados, taxa))
