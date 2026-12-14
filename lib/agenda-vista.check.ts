// Rodar: node lib/agenda-vista.check.ts
import assert from 'node:assert'
import { domingo, faixaCarregada, nDias, passo, precisa } from './agenda-vista.ts'

// 14/12/2026 é segunda: a semana começa no domingo, 13.
assert.equal(domingo('2026-12-14'), '2026-12-13')
assert.equal(domingo('2026-12-13'), '2026-12-13')
assert.equal(domingo('2026-12-19'), '2026-12-13') // sábado
assert.deepEqual(precisa('semana', '2026-12-14'), ['2026-12-13', '2026-12-19'])
// Mês: 6 semanas a partir do domingo antes do dia 1 (1/12/2026 é terça).
assert.deepEqual(precisa('mes', '2026-12-20'), ['2026-11-29', '2027-01-09'])
assert.deepEqual(precisa('4dias', '2026-12-30'), ['2026-12-30', '2027-01-02'])
assert.deepEqual(precisa('4dias', '2026-12-30', true), ['2026-12-30', '2027-01-01'])
assert.equal(nDias('4dias', true), 3)
// O que a página carrega cobre todas as visões do foco.
const [de, ate] = faixaCarregada('2026-12-14')
for (const v of ['dia', '4dias', 'semana', 'mes', 'prog'] as const) { const [a, b] = precisa(v, '2026-12-14'); assert.ok(a >= de && b <= ate, v) }
assert.equal(de, '2026-11-29')
// Passos
assert.equal(passo('mes', '2026-12-14', 1), '2027-01-01')
assert.equal(passo('mes', '2027-01-31', -1), '2026-12-01')
assert.equal(passo('semana', '2026-12-14', -1), '2026-12-07')
assert.equal(passo('4dias', '2026-12-14', 1, true), '2026-12-17')
console.log('agenda-vista ok')
