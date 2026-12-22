// node lib/receitas-lidas.check.ts
import assert from 'node:assert/strict'
import { receitasLidas } from './receitas.ts'

const a = { nome: 'Ovo no molho', ingredientes: ['2 ovos', ''], passos: ['Aqueça o molho.'] }, b = { nome: 'Crepioca', ingredientes: ['1 ovo'], passos: [] }
const n = (x: unknown) => receitasLidas(x).map(r => r.nome)
assert.deepEqual(n({ receitas: [a, b] }), ['Ovo no molho', 'Crepioca'])
assert.deepEqual(n([a, b]), ['Ovo no molho', 'Crepioca'])
assert.deepEqual(n({ receita: true, ...a }), ['Ovo no molho'])
assert.deepEqual(n({ receitas: [a, { ...a }, null, { nome: ' ' }] }), ['Ovo no molho'])
for (const vazio of [{ receitas: [] }, { receita: false }, {}, null]) assert.deepEqual(n(vazio), [])
assert.deepEqual(receitasLidas(a)[0].ingredientes, ['2 ovos'])
assert.deepEqual(receitasLidas({ receitas: [{ nome: 'X' }] })[0].passos, [])
console.log('ok')
