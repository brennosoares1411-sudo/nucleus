// node lib/wav.check.ts
import assert from 'node:assert/strict'
import { codificarWav, cortar } from './wav.ts'

const taxa = 44100
const a = new Float32Array([0, 1, -1, 0.5, 2, -2]), b = new Float32Array([0.25, 0, 0, 0, 0, 0])
const w = codificarWav([a, b], taxa), v = new DataView(w.buffer)
const txt = (p: number, n: number) => String.fromCharCode(...w.slice(p, p + n))
assert.equal(txt(0, 4), 'RIFF'); assert.equal(txt(8, 4), 'WAVE'); assert.equal(txt(12, 4), 'fmt '); assert.equal(txt(36, 4), 'data')
assert.equal(w.length, 44 + 6 * 2 * 2)
assert.equal(v.getUint32(4, true), w.length - 8)
assert.equal(v.getUint16(20, true), 1) // PCM
assert.equal(v.getUint16(22, true), 2) // estéreo
assert.equal(v.getUint32(24, true), taxa)
assert.equal(v.getUint32(28, true), taxa * 4) // bytes por segundo
assert.equal(v.getUint16(32, true), 4); assert.equal(v.getUint16(34, true), 16)
assert.equal(v.getUint32(40, true), 24)
// amostras intercaladas: a0 b0 a1 b1 …, com o volume limitado a ±1
assert.equal(v.getInt16(44, true), 0); assert.equal(v.getInt16(46, true), Math.round(0.25 * 0x7fff))
assert.equal(v.getInt16(48, true), 0x7fff); assert.equal(v.getInt16(52, true), -0x8000)
assert.equal(v.getInt16(60, true), 0x7fff); assert.equal(v.getInt16(64, true), -0x8000)
// mono e vazio
assert.equal(new DataView(codificarWav([new Float32Array(10)], 8000).buffer).getUint16(22, true), 1)
assert.equal(codificarWav([], 8000).length, 44)
// aparar: 1 s de 10 Hz → de 0,2 a 0,5 s dá 3 amostras
const um = new Float32Array(10).map((_, i) => i)
assert.deepEqual([...cortar([um], 10, 0.2, 0.5)[0]], [2, 3, 4])
assert.equal(cortar([um], 10, 0, Infinity)[0].length, 10)
assert.equal(cortar([um], 10, 5, 9)[0].length, 0)
console.log('wav: ok')
