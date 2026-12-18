// node lib/estudio-ia.check.ts
import assert from 'node:assert/strict'
import { lerRimasIA, pedidoRimas, podeIrAoGemini, trechosSeguros } from './estudio-ia.ts'

for (const o of ['letra', 'acordes', 'titulo', 'palavra', 'fita']) assert.ok(podeIrAoGemini(o), o)
for (const o of ['pessoa', 'diario', 'financas', 'mix', 'master', 'mural', 'anotacao', 'documento', '']) assert.ok(!podeIrAoGemini(o), o)
for (const o of ['pessoa', 'diario', 'financas', 'mix', 'master', 'mural']) {
  assert.throws(() => trechosSeguros([{ origem: 'letra', texto: 'a' }, { origem: o, texto: 'segredo' }]), /não vai para a IA/)
  assert.throws(() => pedidoRimas('mar', [{ origem: o, texto: 'segredo' }]), /não vai para a IA/)
}
assert.equal(trechosSeguros([{ origem: 'letra', texto: 'x'.repeat(20000) }])[0].texto.length, 12000)
assert.deepEqual(trechosSeguros([{ origem: 'letra', texto: '  ' }]), [])
const p = pedidoRimas('mar', [{ origem: 'letra', texto: 'A cidade apaga a luz devagar' }])
assert.ok(p.includes('"mar"') && p.includes('A cidade apaga') && p.includes('[letra]'))

const r = lerRimasIA('mar', { rimas: [{ palavra: 'luar', porque: 'noite' }, { palavra: 'Mar', porque: 'x' }, { palavra: 'paz', porque: 'toante' }, { palavra: 'vento', porque: 'não rima' }, { palavra: 42 }, { palavra: 'devagar', porque: 'x' }] })
assert.deepEqual(r.map(x => [x.palavra, x.tipo]), [['luar', 'perfeita'], ['devagar', 'perfeita'], ['paz', 'toante'], ['vento', null], ['42', null]].filter(x => x[0] !== '42'))
assert.deepEqual(lerRimasIA('mar', 'lixo'), [])
console.log('estudio-ia: ok')
