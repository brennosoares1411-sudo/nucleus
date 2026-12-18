import assert from 'node:assert/strict'
import { iniciosDosBlocos, papelValido, posicaoNaTroca } from './estudio-ab.ts'

assert.equal(posicaoNaTroca(42.3, 180), 42.3)
assert.equal(posicaoNaTroca(200, 180), 179.95)
assert.equal(posicaoNaTroca(-1, 180), 0)
assert.equal(posicaoNaTroca(10, NaN), 10)
const b = (id: string, compassos: number, bpm: number | null = null) => ({ id, nome: id, compassos, batidas: 4, bpm })
// 120 BPM, 4/4: 8 compassos = 16 s
assert.deepEqual(iniciosDosBlocos([b('intro', 4), b('verso', 8), b('refrao', 8)], 120).map(x => x.ini), [0, 8, 24])
assert.deepEqual(iniciosDosBlocos([b('intro', 4), b('verso', 8)], 120, 1.5).map(x => x.ini), [1.5, 9.5])
assert.deepEqual(iniciosDosBlocos([b('intro', 4), b('ponte', 4, 60), b('fim', 2)], 120).map(x => x.ini), [0, 8, 24])
assert.deepEqual(iniciosDosBlocos([b('intro', 4)], null), [])
assert.equal(papelValido('mix'), 'mix')
assert.equal(papelValido('x'), null)
console.log('estudio-ab: ok')
