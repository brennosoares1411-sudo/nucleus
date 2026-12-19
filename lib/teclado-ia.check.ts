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

import { lerCandidatas, lerCompletaIA, pedidoCompleta, pedidoIdentificar } from './teclado-ia.ts'
assert.match(pedidoIdentificar('cecilia anavitoria'), /"cecilia anavitoria"/)
assert.match(pedidoCompleta('Cecília', 'Anavitória'), /"Cecília" de Anavitória/)
assert.deepEqual(lerCandidatas({ musicas: [{ titulo: 'Cecília', artista: 'Anavitória', ano: 2021 }, { titulo: 'X' }, { titulo: 'Y', artista: 'Z', ano: 'a' }] }),
  [{ titulo: 'Cecília', artista: 'Anavitória', ano: 2021 }, { titulo: 'Y', artista: 'Z', ano: null }])
assert.deepEqual(lerCandidatas(null), [])
const c = lerCompletaIA({ tom: 'D', bpm: 80, compasso: 3, secoes: [{ nome: 'Verso', linhas: ['[D]Hoje eu [Xyz]a[A]cordei', '  ', 7] }, { nome: 'Intro', linhas: ['[G] [A]'] }, { nome: 'Vazia', linhas: [] }] })!
assert.equal(c.letra, '# Verso\n[D]Hoje eu a[A]cordei\n# Intro\n[G] [A]')
assert.equal(c.acordes, 4); assert.equal(c.compasso, 3); assert.equal(c.tom, 'D'); assert.equal(c.comLetra, false)
assert.equal(lerCompletaIA({ secoes: [{ linhas: ['só letra'] }] }), null)
assert.equal(lerCompletaIA({ compasso: 5, secoes: [{ linhas: ['[C]uma linha', '[G]outra linha'] }] })!.comLetra, true)
console.log('ia completa ok')
