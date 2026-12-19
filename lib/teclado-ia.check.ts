// node lib/teclado-ia.check.ts
import assert from 'node:assert/strict'
import { lerAcordesIA, pedidoAcordes } from './teclado-ia.ts'

assert.match(pedidoAcordes('Brilha', 'Tradicional', 'C'), /"Brilha" de Tradicional, no tom C/)
assert.doesNotMatch(pedidoAcordes('X', null, null), /"X" de/)
assert.equal(lerAcordesIA(null, 4), null); assert.equal(lerAcordesIA({ secoes: [] }, 4), null)
const r = lerAcordesIA({ tom: 'G', bpm: 100, secoes: [{ nome: 'Verso', compassos: ['G', 'D Em', 'xyz', 'C'] }, { nome: '', compassos: ['Am'] }] }, 4)!
assert.equal(r.letra, '# Verso\n[G]  [D] [Em]  [C]\n# Parte\n[Am]')
assert.deepEqual(r.duracoes, [4, 2, 2, 4, 4]); assert.equal(r.tom, 'G'); assert.equal(r.bpm, 100); assert.equal(r.acordes, 5)
assert.equal(lerAcordesIA({ tom: 'H', bpm: 999, secoes: [{ compassos: ['C'] }] }, 3)!.bpm, null)
console.log('ia ok')

import { lerCandidatas, pedidoIdentificar } from './teclado-ia.ts'
assert.match(pedidoIdentificar('cecilia anavitoria'), /"cecilia anavitoria"/)
assert.deepEqual(lerCandidatas({ musicas: [{ titulo: 'Cecília', artista: 'Anavitória', ano: 2021 }, { titulo: 'X' }, { titulo: 'Y', artista: 'Z', ano: 'a' }] }),
  [{ titulo: 'Cecília', artista: 'Anavitória', ano: 2021 }, { titulo: 'Y', artista: 'Z', ano: null }])
assert.deepEqual(lerCandidatas(null), [])
console.log('ia completa ok')
