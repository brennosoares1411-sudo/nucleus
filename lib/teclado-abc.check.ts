// node lib/teclado-abc.check.ts
import assert from 'node:assert/strict'
import { abcDe, abcNota, armadura, eventos, grafia, partes, voz } from './teclado-abc.ts'
import type { Toque } from './teclado.ts'

assert.equal(armadura('G').k, 'G'); assert.equal(armadura('G').mapa.F, 1)
assert.equal(armadura('C', 3).k, 'Eb'); assert.equal(armadura('Dm').mapa.B, -1); assert.equal(armadura('Am').k, 'Am')
assert.equal(armadura(null).k, 'C')
assert.deepEqual(grafia(66, armadura('G')), { l: 'F', alt: 1, oit: 4 })
assert.deepEqual(grafia(70, armadura('F')), { l: 'B', alt: -1, oit: 4 })
assert.deepEqual(grafia(66, armadura('F')), { l: 'G', alt: -1, oit: 4 })
assert.deepEqual(partes(5), [4, 1]); assert.deepEqual(partes(20), [16, 4]); assert.deepEqual(partes(6), [6])

const t = (b: number, d: number, n: number, mao: 'd' | 'e' = 'd'): Toque => ({ b, d, n, mao, v: 0.8 })
const ev = eventos([t(0, 1, 60), t(0, 1, 64), t(1, 4, 67)])
assert.deepEqual(ev[0], { u0: 0, u1: 4, ns: [60, 64] })
const c = armadura('C')
// mínima atravessando o compasso de 4: liga
assert.deepEqual(voz(eventos([t(0, 3, 60), t(3, 2, 62)]), 0, 32, 4, c), ['C12 D4-', 'D4 z12'])
// acidente: Fá# no compasso, depois Fá natural
assert.deepEqual(voz(eventos([t(0, 1, 66), t(1, 1, 65)]), 0, 16, 4, c), ['^F4 =F4 z8'])
// cifra corta a nota e liga
assert.deepEqual(voz(eventos([t(0, 4, 72)]), 0, 16, 4, c, new Map([[0, 'C'], [8, 'G']])), ['"C"c8- "G"c8'])
assert.deepEqual(voz([], 0, 8, 4, c), ['z8'])

const abc = abcDe({ toques: [t(0, 4, 60), t(0, 4, 48, 'e')], acordes: [{ b: 0, nome: 'C' }], ini: 0, fim: 4, porCompasso: 4, bpm: 90, tom: 'C', transp: 0 })
assert.match(abc, /%%score \{1 2\}/); assert.match(abc, /\[V:1\] "C"C16 \|\]/); assert.match(abc, /\[V:2\] C,16 \|\]/)
assert.doesNotMatch(abcDe({ toques: [t(0, 4, 60)], acordes: [], ini: 0, fim: 4, porCompasso: 4, bpm: 90, tom: null, transp: 0 }), /V:2/)
assert.match(abcNota(43, 'fa'), /clef=bass\nG,,4/)
console.log('abc ok')
