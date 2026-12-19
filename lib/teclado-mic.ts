// Sala de teclado · T7: microfone, sem pacote extra. YIN para uma nota (voz, afinador), cromas para o acorde do
// teclado (aula pelo mic), extensão da voz e o tom fácil para cantar, nota da voz na melodia com compensação de atraso.
// Puro: roda em `node lib/teclado-mic.check.ts`.
import { fft } from './tom.ts'

export const rms = (b: ArrayLike<number>) => { let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i]; return Math.sqrt(s / Math.max(1, b.length)) }

/** YIN: frequência fundamental (60–1500 Hz) e a clareza (1 = nota limpa). */
export function yin(b: ArrayLike<number>, taxa: number, limiar = 0.15): { freq: number; clareza: number } | null {
  const meio = Math.floor(b.length / 2), tMin = Math.max(2, Math.floor(taxa / 1500)), tMax = Math.min(meio - 1, Math.ceil(taxa / 60))
  if (tMax <= tMin + 2) return null
  const d = new Float64Array(tMax + 2)
  for (let t = 1; t <= tMax + 1; t++) { let s = 0; for (let i = 0; i < meio; i++) { const x = b[i] - b[i + t]; s += x * x } d[t] = s }
  const cm = new Float64Array(tMax + 2); cm[0] = 1
  let soma = 0
  for (let t = 1; t <= tMax + 1; t++) { soma += d[t]; cm[t] = soma ? d[t] * t / soma : 1 }
  let tau = -1
  for (let t = tMin; t <= tMax; t++) if (cm[t] < limiar) { while (t + 1 <= tMax && cm[t + 1] < cm[t]) t++; tau = t; break }
  if (tau < 0) return null
  const a = cm[tau - 1], c = cm[tau], e = cm[tau + 1], den = a + e - 2 * c
  const fino = den ? tau + (a - e) / (2 * den) : tau
  return { freq: taxa / fino, clareza: Math.max(0, Math.min(1, 1 - c)) }
}

export const midiDe = (freq: number) => { const x = 69 + 12 * Math.log2(freq / 440), n = Math.round(x); return { n, cents: Math.round((x - n) * 100) } }

/** Classes de nota (0–11) que soam no quadro, pelas cromas do espectro (80–2000 Hz). Vazio se baixo demais. */
export function classesNoQuadro(b: ArrayLike<number>, taxa: number, minRms = 0.01): number[] {
  if (rms(b) < minRms) return []
  let n = 1; while (n < b.length) n <<= 1
  const re = new Float64Array(n), im = new Float64Array(n)
  for (let i = 0; i < b.length; i++) re[i] = b[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (b.length - 1)))
  fft(re, im)
  const cr = new Array(12).fill(0)
  for (let k = 1; k < n / 2; k++) {
    const f = k * taxa / n
    if (f < 80 || f > 2000) continue
    const m = Math.hypot(re[k], im[k]), x = 69 + 12 * Math.log2(f / 440)
    if (Math.abs(x - Math.round(x)) < 0.35) cr[((Math.round(x) % 12) + 12) % 12] += m * m
  }
  const max = Math.max(...cr)
  if (!max) return []
  return cr.map((v, pc) => ({ v, pc })).filter(x => x.v >= max * 0.35).sort((x, y) => y.v - x.v).slice(0, 4).map(x => x.pc)
}

/** Mediana das últimas leituras: tira o pula-pula. */
export const mediana = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }

export type Faixa = { min: number; max: number }
/** Extensão confortável: do 10º ao 90º percentil das notas cantadas (pelo menos 12 leituras). */
export function faixaDe(notas: number[]): Faixa | null {
  if (notas.length < 12) return null
  const s = [...notas].sort((a, b) => a - b), p = (q: number) => s[Math.min(s.length - 1, Math.floor(q * s.length))]
  return { min: p(0.1), max: p(0.9) }
}
export const faixaValida = (v: unknown): Faixa | null => {
  const f = v as Faixa
  return f && Number.isInteger(f.min) && Number.isInteger(f.max) && f.min >= 28 && f.max <= 96 && f.min < f.max ? { min: f.min, max: f.max } : null
}

/** Meio-tom (−6 a +6) que põe a melodia na voz: menos notas fora, depois o menor salto. A voz pode cantar uma oitava abaixo. */
export function tomFacil(mel: number[], f: Faixa): { transp: number; fora: number } {
  if (!mel.length) return { transp: 0, fora: 0 }
  let melhor = { transp: 0, fora: Infinity, custo: Infinity }
  for (let s = -6; s <= 6; s++) {
    let fora = Infinity
    for (const oit of [-24, -12, 0, 12]) fora = Math.min(fora, mel.filter(n => n + s + oit < f.min || n + s + oit > f.max).length)
    const custo = fora * 10 + Math.abs(s)
    if (custo < melhor.custo) melhor = { transp: s, fora, custo }
  }
  return { transp: melhor.transp, fora: melhor.fora }
}

export type Amostra = { b: number; n: number }
/** Notas da melodia que a voz acertou (classe da nota, oitava livre): pelo menos 40% das leituras dentro da nota,
 * já descontado o atraso (latência do microfone + reação), em batidas. */
export function notasCantadas(alvos: { b: number; d: number; n: number }[], amostras: Amostra[], atraso: number): { certas: number; total: number; ok: boolean[] } {
  const ok = alvos.map(a => {
    const dentro = amostras.filter(s => s.b - atraso >= a.b && s.b - atraso < a.b + a.d)
    if (!dentro.length) return false
    return dentro.filter(s => ((s.n - a.n) % 12 + 12) % 12 === 0).length / dentro.length >= 0.4
  })
  return { certas: ok.filter(Boolean).length, total: alvos.length, ok }
}

/** Voz cantada → notas: grade de quarto de batida (já sem o atraso), mediana de cada casa (pelo menos 2 leituras),
 * casas iguais seguidas (ou com um buraco de uma casa) viram uma nota; sai na oitava do teclado. */
export function melodiaDaVoz(amostras: Amostra[], ini: number, fim: number, atraso: number): { b: number; d: number; n: number }[] {
  const casas = new Map<number, number[]>()
  for (const s of amostras) {
    const b = Math.floor((s.b - atraso) * 4) / 4
    if (b < ini || b >= fim) continue
    const c = casas.get(b) ?? []; c.push(s.n); casas.set(b, c)
  }
  const pontos = [...casas].filter(([, ns]) => ns.length >= 2).map(([b, ns]) => ({ b, n: mediana(ns)! })).sort((a, b) => a.b - b.b)
  const out: { b: number; d: number; n: number }[] = []
  for (const p of pontos) {
    const u = out[out.length - 1]
    if (u && u.n === p.n && p.b - (u.b + u.d) <= 0.26) u.d = p.b + 0.25 - u.b // buraco de uma casa: a mesma nota continua
    else out.push({ b: p.b, d: 0.25, n: p.n })
  }
  if (!out.length) return out
  const s = out.map(x => x.n).sort((a, b) => a - b), o = Math.round((67 - s[Math.floor(s.length / 2)]) / 12) * 12
  return out.map(x => ({ ...x, n: x.n + o }))
}
