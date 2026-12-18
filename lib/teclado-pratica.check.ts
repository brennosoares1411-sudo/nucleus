// node lib/teclado-pratica.check.ts
import assert from 'node:assert/strict'
import { classeDia, diasDesde, relogioNovo, sequencia, somarNoDia, sugestaoDoDia, tique, ultimosDias, vida } from './teclado-pratica.ts'

// cronômetro
let r = relogioNovo(0)
r = tique(r, 1, false); assert.equal(r.contado, 0, 'parado desde o começo não conta')
for (let t = 2; t <= 61; t++) r = tique(r, t, true)
assert.equal(r.contado, 60, 'tocando conta')
for (let t = 62; t <= 300; t++) r = tique(r, t, false)
assert.equal(r.contado, 60 + 120, 'parou: conta só mais 2 min')
r = vida(r, 300); r = tique(r, 301, false); assert.equal(r.contado, 181, 'um toque na tela reanima')
r = tique(r, 1000, true); assert.equal(r.contado, 186, 'aba dormindo conta no máximo 5 s')

// dias
assert.deepEqual(['', 'pouco', 'meta', 'bom'], [0, 60, 600, 1500].map(classeDia))
const dias = [{ dia: '2026-12-15', segundos: 700 }, { dia: '2026-12-16', segundos: 900 }, { dia: '2026-12-17', segundos: 1600 }, { dia: '2026-12-18', segundos: 100 }]
assert.equal(sequencia(dias, '2026-12-18'), 3, 'hoje ainda não bateu: conta até ontem')
assert.equal(sequencia([...dias.slice(0, 3), { dia: '2026-12-18', segundos: 600 }], '2026-12-18'), 4)
assert.equal(sequencia(dias, '2026-12-20'), 0)
assert.deepEqual(ultimosDias(dias, '2026-12-18', 3).map(d => d.segundos), [900, 1600, 100])
assert.equal(ultimosDias([], '2026-03-01', 2)[0].dia, '2026-02-28')
assert.equal(diasDesde('2026-12-12T10:00:00Z', '2026-12-18'), 6)

// sugestão
const ms = [
  { id: 'a', titulo: 'Brilha', estado: 1, mexida_em: '2026-12-18T10:00:00Z', trechos: ['Parte A', 'Parte B'], progresso: { 'Parte A': { melhor: 0.9, voltas: 3, em: '' }, 'Parte B': { melhor: 0.6, voltas: 2, em: '' } } },
  { id: 'b', titulo: 'Cecília', estado: 0, mexida_em: '2026-12-12T10:00:00Z', trechos: ['Inteira'], progresso: {} },
  { id: 'c', titulo: 'Dominada', estado: 3, mexida_em: '2026-11-01T10:00:00Z', trechos: ['Inteira'], progresso: {} },
]
const s = sugestaoDoDia(ms, '2026-12-18')
assert.equal(s[0].trecho, 'Parte B')
assert.match(s[0].detalhe, /60%/)
assert.deepEqual([s[1].id, s[1].detalhe], ['b', 'não toca há 6 dias'])
assert.deepEqual(sugestaoDoDia([], '2026-12-18'), [])

// registro
assert.deepEqual(somarNoDia({ segundos: 100, musicas: { a: 50 } }, 'a', 30.4), { segundos: 130, musicas: { a: 80 } })
assert.deepEqual(somarNoDia({ segundos: 0, musicas: {} }, null, 9999), { segundos: 3600, musicas: {} })

console.log('prática ok')
