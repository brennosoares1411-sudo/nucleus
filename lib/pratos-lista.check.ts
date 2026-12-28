// node lib/pratos-lista.check.ts
import assert from 'node:assert/strict'
import { pratosDaLista } from './receitas.ts'

const r = pratosDaLista('- Pão com ovo\n2) Frango grelhado\n\n• pao com ovo\nArroz, feijão e bife; Omelete\n3 ovos mexidos', ['Omelete'])
assert.deepEqual(r.novos, ['Pão com ovo', 'Frango grelhado', 'Arroz, feijão e bife', '3 ovos mexidos'])
assert.deepEqual(r.jaTem, ['Omelete'])
assert.deepEqual(pratosDaLista(' \n '), { novos: [], jaTem: [] })
console.log('ok')
