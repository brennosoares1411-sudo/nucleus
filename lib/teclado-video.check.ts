// node lib/teclado-video.check.ts
import assert from 'node:assert/strict'
import { idsYoutube, lerMelodiaIA, pedidoMelodiaVideo, pedidoTutoriais } from './teclado-video.ts'

assert.match(pedidoTutoriais('Caju', 'Liniker'), /"Caju" de Liniker/)
assert.deepEqual(idsYoutube('1. https://www.youtube.com/watch?v=dQw4w9WgXcQ\n2. https://youtu.be/abcdefghijk?t=3 e de novo https://www.youtube.com/watch?list=x&v=dQw4w9WgXcQ shorts: youtube.com/shorts/ZZZZZZZZZZZ'),
  ['dQw4w9WgXcQ', 'abcdefghijk', 'ZZZZZZZZZZZ'])
assert.match(pedidoMelodiaVideo('Caju', null, 90, 4, ['C', 'G']), /90 BPM, 4 tempos.*C G/s)
assert.deepEqual(lerMelodiaIA({ inicio: 10, notas: [{ t: 9, d: 1, n: 60 }, { t: 10, d: 0.5, n: 67 }, { t: 11, d: 0.1, n: 69 }, { t: 12, d: 1, n: 200 }] }, 120),
  [{ b: 0, d: 1, n: 67 }, { b: 2, d: 0.25, n: 69 }])
assert.deepEqual(lerMelodiaIA(null, 90), [])
console.log('vídeo ok')
