// node lib/bpm.check.ts
import assert from 'node:assert/strict'
import { detectarBpm, metadeOuDobro, tapTempo } from './bpm.ts'

const taxa = 44100
let semente = 7
const ruido = () => ((semente = (semente * 16807) % 2147483647) / 2147483647) * 2 - 1
/** Batida sintética: bumbo nos tempos e chimbal nos contratempos, por `seg` segundos. */
function batida(bpm: number, seg = 20, chimbal = true) {
  const out = new Float32Array(seg * taxa), periodo = 60 / bpm
  for (let t = 0; t < seg; t += periodo) {
    const i0 = Math.round(t * taxa)
    for (let i = 0; i < 0.12 * taxa && i0 + i < out.length; i++) out[i0 + i] += 0.8 * Math.sin(2 * Math.PI * 60 * i / taxa) * Math.exp(-i / (0.03 * taxa))
    if (chimbal) { const j0 = Math.round((t + periodo / 2) * taxa); for (let i = 0; i < 0.03 * taxa && j0 + i < out.length; i++) out[j0 + i] += 0.25 * ruido() * Math.exp(-i / (0.005 * taxa)) }
  }
  return out
}
const perto = (a: number | null | undefined, b: number, tol = 1.5) => a != null && Math.abs(a - b) <= tol

for (const alvo of [72, 90, 100, 120, 128, 140, 174]) {
  const r = detectarBpm(batida(alvo), taxa)
  assert.ok(r, `${alvo}: sem palpite`)
  const ok = perto(r.bpm, alvo) || perto(r.alt, alvo)
  assert.ok(ok, `${alvo}: deu ${r.bpm} (alt ${r.alt})`)
  console.log(`  ${alvo} → ${r.bpm} (alt ${r.alt}, força ${r.forca})`)
}
assert.ok(perto(detectarBpm(batida(96, 20, false), taxa)!.bpm, 96), 'só bumbo')
assert.equal(detectarBpm(new Float32Array(taxa * 10), taxa), null, 'silêncio')
assert.equal(detectarBpm(new Float32Array(taxa * 10).map(() => 0.3 * ruido()), taxa), null, 'chiado sem pulso')
assert.equal(detectarBpm(batida(120, 2), taxa), null, 'curto demais')

// metade e dobro
assert.equal(metadeOuDobro(80), 160); assert.equal(metadeOuDobro(140), 70); assert.equal(metadeOuDobro(90), 180)

// toque no ritmo
const toques = (bpm: number, n: number, ini = 0) => Array.from({ length: n }, (_, i) => ini + i * 60000 / bpm)
assert.equal(tapTempo(toques(120, 2)), null)
assert.equal(tapTempo(toques(120, 6)), 120)
assert.equal(tapTempo(toques(93, 8)), 93)
assert.equal(tapTempo([0, 500, 1010, 1500, 2000, 2520]), 120) // a mediana ignora o toque torto
assert.equal(tapTempo([...toques(60, 4), ...toques(140, 5, 10000)]), 140) // pausa longa recomeça
console.log('bpm: ok')
