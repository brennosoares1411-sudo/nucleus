import assert from 'node:assert/strict'
import { diffPalavras, resumoDiff } from './diff-palavras.ts'

const d = diffPalavras('o neon pinta o chão', 'o neon pinta a calçada')
assert.equal(d[0].tipo, 'igual'); assert.equal(d[0].texto, 'o neon pinta ')
assert.equal(d.filter(p => p.tipo === 'saiu').map(p => p.texto.trim()).join('|'), 'o chão', 'o que saiu fica junto')
assert.equal(d.filter(p => p.tipo === 'entrou').map(p => p.texto.trim()).join('|'), 'a calçada')
assert.deepEqual(resumoDiff(d), { saiu: 2, entrou: 2 })
// junta o que é vizinho e do mesmo tipo; reconstrói os dois lados
const a = 'eu guardei teu nome\npra não acordar', b = 'eu guardei o teu nome\npra não esquecer'
const p = diffPalavras(a, b)
const sóPalavras = (s: string) => s.split(/\s+/).join(' ')
assert.equal(sóPalavras(p.filter(x => x.tipo !== 'entrou').map(x => x.texto).join('')), sóPalavras(a))
assert.equal(p.filter(x => x.tipo !== 'saiu').map(x => x.texto).join(''), b)
assert.deepEqual(resumoDiff(p), { saiu: 1, entrou: 2 })
assert.deepEqual(diffPalavras('igual', 'igual'), [{ tipo: 'igual', texto: 'igual' }])
assert.deepEqual(diffPalavras('', 'novo'), [{ tipo: 'entrou', texto: 'novo' }])
assert.deepEqual(diffPalavras('velho', ''), [{ tipo: 'saiu', texto: 'velho' }])
console.log('diff-palavras: ok')
