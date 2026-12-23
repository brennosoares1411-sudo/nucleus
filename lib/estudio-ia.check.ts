// node lib/estudio-ia.check.ts
import assert from 'node:assert/strict'
import { lerRimasIA, pedidoRimas, podeIrAoGemini, trechosSeguros } from './estudio-ia.ts'

for (const o of ['letra', 'acordes', 'titulo', 'palavra', 'fita', 'whats']) assert.ok(podeIrAoGemini(o), o)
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

// transcrição (S7)
import { lerTranscricao, mimeParaGemini, pedidoTranscricao } from './estudio-ia.ts'
assert.throws(() => pedidoTranscricao('mix'))
assert.throws(() => pedidoTranscricao('diario'))
assert.match(pedidoTranscricao('fita'), /CANTADO/)
assert.equal(lerTranscricao({ letra: 'a <b>\r\n\n\n\nc' }), 'a b\n\nc')
assert.equal(lerTranscricao('lixo'), '')
assert.equal(lerTranscricao({ letra: 'x'.repeat(5000) }).length, 4000)
assert.equal(mimeParaGemini('audio/mp4;codecs=mp4a'), 'audio/mp4')
assert.equal(mimeParaGemini('audio/webm;codecs=opus'), 'video/webm')
assert.equal(mimeParaGemini('audio/ogg'), 'audio/ogg')
assert.equal(mimeParaGemini('audio/mpeg'), 'audio/mp3')
console.log('estudio-ia transcrição: ok')
