// node lib/teclado-mic.check.ts
import assert from 'node:assert/strict'
import { classesNoQuadro, faixaDe, faixaValida, mediana, midiDe, notasCantadas, rms, tomFacil, yin } from './teclado-mic.ts'

const taxa = 44100
const onda = (fs: number[], n = 2048) => Float32Array.from({ length: n }, (_, i) => fs.reduce((s, f) => s + 0.3 * Math.sin(2 * Math.PI * f * i / taxa), 0))
const r = yin(onda([220]), taxa)!
assert.ok(Math.abs(r.freq - 220) < 1.5, String(r.freq)); assert.ok(r.clareza > 0.9)
assert.equal(midiDe(r.freq).n, 57)
assert.equal(yin(new Float32Array(2048), taxa), null)
assert.deepEqual(midiDe(440), { n: 69, cents: 0 })
assert.ok(rms(onda([440])) > 0.1)
const cl = classesNoQuadro(onda([261.63, 329.63, 392], 4096), taxa)
assert.deepEqual([...cl].sort((a, b) => a - b), [0, 4, 7])
assert.deepEqual(classesNoQuadro(new Float32Array(4096), taxa), [])
assert.equal(mediana([3, 1, 2]), 2); assert.equal(mediana([]), null)

assert.equal(faixaDe([50, 51]), null)
assert.deepEqual(faixaDe(Array.from({ length: 20 }, (_, i) => 45 + i)), { min: 47, max: 63 })
assert.equal(faixaValida({ min: 50, max: 40 }), null); assert.deepEqual(faixaValida({ min: 45, max: 64 }), { min: 45, max: 64 })
assert.deepEqual(tomFacil([60, 64, 67], { min: 55, max: 70 }), { transp: 0, fora: 0 })
const tf = tomFacil([60, 62, 64, 65, 67, 69, 71, 72], { min: 48, max: 60 })
assert.equal(tf.fora, 0); assert.ok(Math.abs(tf.transp) <= 2)

const alvos = [{ b: 0, d: 1, n: 60 }, { b: 1, d: 1, n: 62 }]
const am = [{ b: 0.3, n: 48 }, { b: 0.6, n: 48 }, { b: 1.3, n: 61 }, { b: 1.6, n: 61 }]
assert.deepEqual(notasCantadas(alvos, am, 0.2), { certas: 1, total: 2, ok: [true, false] })
console.log('mic ok')

import { melodiaDaVoz } from './teclado-mic.ts'
// cantou Dó3 por uma batida e Ré3 por meia (uma oitava abaixo do teclado), com 0,1 de atraso
const voz = [0.1, 0.2, 0.35, 0.45, 0.6, 0.7, 0.85, 0.95, 1.1, 1.2, 1.35, 1.45].map((b, i) => ({ b, n: i < 8 ? 48 : 50 }))
assert.deepEqual(melodiaDaVoz(voz, 0, 4, 0.1), [{ b: 0, d: 1, n: 60 }, { b: 1, d: 0.5, n: 62 }])
assert.deepEqual(melodiaDaVoz([{ b: 0.1, n: 60 }], 0, 4, 0), [])
console.log('voz ok')
