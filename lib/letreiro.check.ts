import assert from 'node:assert/strict'
import { corDaPessoa, corpo, placaDe, tomDe } from './letreiro.ts'

assert.ok(corpo('Bia') > corpo('Pedro Henrique'))
assert.ok(corpo('Pedro Henrique Vasconcelos do Amaral') >= 7)
// A palavra mais longa cabe na largura: nunca quebra no meio.
assert.ok('SALVADORENHAS'.length * .485 * corpo('Salvadorenhas') <= 90)
assert.equal(corpo(''), 60)
assert.deepEqual(corDaPessoa('a1'), corDaPessoa('a1'))
assert.equal(placaDe('utensils'), 'toldo')
assert.equal(placaDe('icone-que-nao-existe'), 'turismo')
assert.notDeepEqual(tomDe('x', 'turismo', 'trees'), tomDe('x', 'turismo', 'landmark'))
console.log('letreiro ok')
