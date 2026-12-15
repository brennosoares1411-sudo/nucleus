import assert from 'node:assert/strict'
import { PREF_VAZIA, type Plano } from './treino-ia.ts'
import { MODELOS, lerMontar, letras, minutosDe, moverEx, paraPref } from './treino-montar.ts'

const m = lerMontar({ semana: { dias: MODELOS[0].dias, cardio: [true, false, false, false, false, false, false] }, musculos: { ombros: 'priorizar', peito: 'poupar', quadriceps: 'dor', xx: 'dor' }, gosta: ['Supino', 'Supino'], nao_gosta: ['Burpee'], cardioMin: 15 })
assert.deepEqual(letras(m.semana).map(l => l.letra + l.bloco.id), ['Apeito', 'Bcostas', 'Cpernas'])
assert.equal(Object.keys(m.musculos).length, 3)
const p = paraPref(m, { ...PREF_VAZIA, lesoes: 'joelho esquerdo' })
assert.equal(p.dias, '5')
assert.equal(p.divisao, 'A: peito, ombro e tríceps · B: costas, bíceps e ombro posterior · C: perna completa e abdômen')
assert.equal(p.cardio, '15 min de cardio em: Seg')
assert.equal(p.prioridade, 'priorizar ombros; poupar peito')
assert.equal(p.lesoes, 'Dor ou desconforto em: quadríceps. joelho esquerdo')
assert.equal(paraPref(m, p).lesoes, p.lesoes) // não repete
assert.equal(p.gosta, 'Supino'); assert.equal(p.nao_gosta, 'Burpee')
assert.deepEqual(lerMontar(null).semana.dias, MODELOS[0].dias)

const ex = (nome: string) => ({ template_id: nome, nome, series: 3, reps: 10, peso_kg: null, minutos: null, descanso_s: 80, nota: '' })
const plano: Plano = { resumo: '', rotinas: [{ titulo: 'A', exercicios: [ex('a1'), ex('a2'), ex('a3')] }, { titulo: 'B', exercicios: [ex('b1')] }] }
assert.deepEqual(moverEx(plano, { r: 0, i: 0 }, { r: 0, i: 3 }).rotinas[0].exercicios.map(e => e.nome), ['a2', 'a3', 'a1'])
assert.deepEqual(moverEx(plano, { r: 0, i: 2 }, { r: 0, i: 0 }).rotinas[0].exercicios.map(e => e.nome), ['a3', 'a1', 'a2'])
const mv = moverEx(plano, { r: 0, i: 1 }, { r: 1, i: 1 })
assert.deepEqual([mv.rotinas[0].exercicios.map(e => e.nome), mv.rotinas[1].exercicios.map(e => e.nome)], [['a1', 'a3'], ['b1', 'a2']])
assert.equal(minutosDe(plano.rotinas[0]), 18)
console.log('treino-montar ok')
