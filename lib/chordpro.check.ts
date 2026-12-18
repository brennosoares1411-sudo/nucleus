import assert from 'node:assert/strict'
import { acordesDe, escreverLinha, lerLinha, linhasDe, porAcorde, textoPuro } from './chordpro.ts'

const l = '[Am]A cidade apaga a [F]luz devagar'
assert.deepEqual(lerLinha(l), [{ acorde: 'Am', texto: 'A cidade apaga a ' }, { acorde: 'F', texto: 'luz devagar' }])
assert.deepEqual(lerLinha('e o [C]neon'), [{ acorde: '', texto: 'e o ' }, { acorde: 'C', texto: 'neon' }])
assert.deepEqual(lerLinha('sem cifra'), [{ acorde: '', texto: 'sem cifra' }])
assert.deepEqual(lerLinha(''), [{ acorde: '', texto: '' }])
assert.deepEqual(lerLinha('[Am] [F]'), [{ acorde: 'Am', texto: ' ' }, { acorde: 'F', texto: '' }], 'só acordes')
assert.deepEqual(lerLinha('[Am][G]oi'), [{ acorde: 'Am', texto: '' }, { acorde: 'G', texto: 'oi' }])
assert.equal(textoPuro(l), 'A cidade apaga a luz devagar')
assert.deepEqual(acordesDe(l), ['Am', 'F'])
for (const x of [l, 'e o [C]neon', 'sem cifra', '[Am][G]oi']) assert.equal(escreverLinha(lerLinha(x)), x, 'ida e volta')

// pôr, trocar e tirar acorde na posição do texto sem cifra
assert.equal(porAcorde('A cidade apaga', 2, 'G'), 'A [G]cidade apaga')
assert.equal(porAcorde('[Am]A cidade', 0, 'Dm'), '[Dm]A cidade')
assert.equal(porAcorde('[Am]A [F]cidade', 2, ''), '[Am]A cidade')
assert.equal(porAcorde('oi', 99, 'C'), 'oi[C]', 'posição além do fim vai para o fim')

assert.deepEqual(linhasDe('a  \r\n\nb'), ['a', '', 'b'])
console.log('chordpro: ok')
