// Estúdio · BPM de uma fita, detectado no aparelho (sem pacote extra), e o "toque no ritmo".
// Envelope de ataques (quanto a energia sobe de um quadro para o outro) → autocorrelação entre 60 e 200 BPM,
// com preferência leve por andamentos comuns (~100). A segunda opção é a metade ou o dobro.
// Puro: roda em `node lib/bpm.check.ts`.
import { reduzir } from './tom.ts'

export const BPM_MIN = 60, BPM_MAX = 200

/** Envelope de ataques, um valor a cada `passo` amostras. */
export function ataques(dados: ArrayLike<number>, taxa: number, maxSeg = 90) {
  const r = reduzir(dados, taxa), passo = 128, N = 512
  const fim = Math.min(r.dados.length, Math.floor(maxSeg * r.taxa))
  const env: number[] = []
  let antes = 0
  for (let ini = 0; ini + N <= fim; ini += passo) {
    let e = 0
    for (let i = 0; i < N; i++) e += r.dados[ini + i] ** 2
    const agora = Math.log1p(1000 * e / N)
    env.push(Math.max(0, agora - antes))
    antes = agora
  }
  return { env, porSeg: r.taxa / passo }
}

export type PalpiteBpm = { bpm: number; alt: number | null; forca: number }

/** null quando não há pulso claro (fala, ideia rubato). */
export function bpmDoEnvelope(env: number[], porSeg: number): PalpiteBpm | null {
  const n = env.length
  if (n < porSeg * 4) return null
  const media = env.reduce((s, x) => s + x, 0) / n
  const x = env.map(v => v - media)
  const zero = x.reduce((s, v) => s + v * v, 0)
  if (zero < 1e-9) return null
  const acf = (lag: number) => { let s = 0; for (let i = 0; i + lag < n; i++) s += x[i] * x[i + lag]; return s / zero }
  const lagMin = Math.floor(porSeg * 60 / BPM_MAX), lagMax = Math.ceil(porSeg * 60 / BPM_MIN)
  const v: number[] = []
  for (let lag = 0; lag <= lagMax + 1; lag++) v.push(lag >= lagMin - 1 ? acf(lag) : 0)
  // Pontuação: a autocorrelação no período mais a do dobro do período (o pulso se repete), com o peso do andamento.
  const peso = (bpm: number) => Math.exp(-0.5 * (Math.log2(bpm / 100) / 0.9) ** 2)
  let melhor = -Infinity, lagBom = 0
  for (let lag = lagMin; lag <= lagMax; lag++) {
    if (!(v[lag] >= v[lag - 1] && v[lag] >= v[lag + 1])) continue
    const s = (v[lag] + 0.5 * (2 * lag <= lagMax + 1 ? acf(2 * lag) : 0)) * peso(60 * porSeg / lag)
    if (s > melhor) { melhor = s; lagBom = lag }
  }
  if (!lagBom || v[lagBom] < 0.08) return null
  // refino entre as amostras (parábola nos três pontos)
  const a = v[lagBom - 1], b = v[lagBom], c = v[lagBom + 1], d = a - 2 * b + c
  const lagFino = lagBom + (d ? 0.5 * (a - c) / d : 0)
  const bpm = Math.round(60 * porSeg / lagFino * 10) / 10
  return { bpm: arredondar(bpm), alt: metadeOuDobro(bpm), forca: Math.round(v[lagBom] * 100) / 100 }
}

/** Arredonda para o inteiro quando está perto (quase todo beat é inteiro). */
const arredondar = (b: number) => Math.abs(b - Math.round(b)) < 0.35 ? Math.round(b) : b

/** A outra leitura provável: o dobro se está lento, a metade se está rápido. */
export function metadeOuDobro(bpm: number): number | null {
  const dobro = bpm * 2, metade = bpm / 2
  const alt = bpm < 95 && dobro <= BPM_MAX + 40 ? dobro : metade >= BPM_MIN - 20 ? metade : null
  return alt == null ? null : arredondar(Math.round(alt * 10) / 10)
}

export function detectarBpm(dados: ArrayLike<number>, taxa: number) {
  const { env, porSeg } = ataques(dados, taxa)
  return bpmDoEnvelope(env, porSeg)
}

/** Toque no ritmo: a mediana dos intervalos dos últimos toques (ms). Pausa de mais de 2 s recomeça. */
export function tapTempo(toques: number[]): number | null {
  let t = toques.slice(-9)
  const corte = t.findLastIndex((x, i) => i > 0 && x - t[i - 1] > 2000)
  if (corte > 0) t = t.slice(corte)
  if (t.length < 3) return null
  const iv = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b)
  const med = iv[Math.floor(iv.length / 2)]
  const bpm = 60000 / med
  return bpm >= 20 && bpm <= 300 ? arredondar(Math.round(bpm * 10) / 10) : null
}
