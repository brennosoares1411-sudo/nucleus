// Rodar: node lib/tempo.check.ts
import assert from 'node:assert'
import { agoraSP } from './tempo.ts'

const t = agoraSP(new Date('2026-12-03T17:20:00Z')) // 14:20 em São Paulo (UTC-3)
assert.equal(t.hhmm, '14:20')
assert.equal(t.data, 'Quinta-feira, 3 de dezembro')
assert.equal(t.saudacao, 'Boa tarde')
assert.equal(agoraSP(new Date('2026-12-03T02:30:00Z')).saudacao, 'Boa noite') // 23:30 da véspera
assert.equal(agoraSP(new Date('2026-12-03T10:00:00Z')).saudacao, 'Bom dia')
console.log('tempo ok')
