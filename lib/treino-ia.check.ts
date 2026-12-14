// node lib/treino-ia.check.ts
import assert from 'node:assert/strict'
import { lerPlano, montarPrompt, PREF_VAZIA, rotinaHevy } from './treino-ia.ts'

const cat = [
  { template_id: 'A1', nome: 'Supino reto', tipo: 'weight_reps', musculo: 'chest' },
  { template_id: 'C1', nome: 'Esteira', tipo: 'duration', musculo: 'cardio' },
]
// Texto com JSON no meio; exercício fora do catálogo some; rotina que fica vazia some; números são limitados
const p = lerPlano(`Claro! {"resumo": "ok", "rotinas": [
  {"titulo": "Treino A", "exercicios": [{"template_id": "A1", "series": 40, "reps": 10, "peso_kg": 60}, {"template_id": "XX", "series": 3}]},
  {"titulo": "Vazio", "exercicios": [{"template_id": "ZZ"}]},
  {"exercicios": [{"template_id": "C1", "series": 1, "minutos": 20, "reps": null}]}]} fim`, cat)
assert.equal(p.rotinas.length, 2)
assert.deepEqual(p.rotinas[0].exercicios.map(e => [e.template_id, e.series, e.nome]), [['A1', 10, 'Supino reto']])
assert.equal(p.rotinas[1].titulo, 'Treino C') // sem título: letra pela posição original
assert.throws(() => lerPlano({ rotinas: [{ exercicios: [{ template_id: 'nada' }] }] }, cat))
assert.throws(() => lerPlano('sem json', cat))

// Hevy: peso e reps para musculação; só duração para cardio
const tipos = new Map(cat.map(m => [m.template_id, m.tipo]))
const a = rotinaHevy(p.rotinas[0], tipos, 7).routine
assert.equal(a.folder_id, 7); assert.equal(a.exercises[0].sets.length, 10)
assert.deepEqual([a.exercises[0].sets[0].weight_kg, a.exercises[0].sets[0].reps, a.exercises[0].sets[0].duration_seconds], [60, 10, null])
const c = rotinaHevy(p.rotinas[1], tipos, null).routine.exercises[0].sets[0]
assert.deepEqual([c.weight_kg, c.reps, c.duration_seconds], [null, null, 1200])

// Prompt: campo vazio não aparece; catálogo vai com o id
const t = montarPrompt({ ...PREF_VAZIA, nao_gosta: 'leg press' }, [], {}, cat)
assert.ok(t.includes('NÃO gosto (nunca use): leg press')); assert.ok(!t.includes('Lesões')); assert.ok(t.includes('A1 | Supino reto'))
// Divisão ABC: uma rotina por letra, aparelhos no pedido; sem divisão, uma por dia
const abc = montarPrompt(PREF_VAZIA, [], {}, cat, ['Supino', 'Leg press'])
assert.ok(abc.includes('Divisão: A: peito') && abc.includes('uma por dia') && abc.includes('Aparelhos que a academia tem: Supino, Leg press'))
assert.ok(montarPrompt({ ...PREF_VAZIA, divisao: '' }, [], {}, cat).includes('Uma rotina por dia de treino'))
console.log('treino-ia.check: ok')
