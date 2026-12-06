// node lib/treino.check.ts
import assert from 'node:assert/strict'
import { evolucao, lerEventosHevy, lerTreinoHevy, recordes, segunda, seriesPorZona, umRm, volume, volumePorSemana, zonaDe } from './treino.ts'

assert.equal(zonaDe('lats'), 'costas'); assert.equal(zonaDe('hamstrings'), 'posteriores'); assert.equal(zonaDe('cardio'), null); assert.equal(zonaDe(null), null)

const s = (exercicio: string, musculo: string, peso_kg: number | null, reps: number | null, o: object = {}) => ({ exercicio, musculo, tipo: 'normal', peso_kg, reps, ...o })
const sem = [
  s('Supino', 'chest', 80, 8, { secundarios: ['triceps', 'shoulders'] }), s('Supino', 'chest', 80, 8, { secundarios: ['triceps', 'shoulders'] }),
  s('Supino', 'chest', 40, 10, { tipo: 'warmup', secundarios: ['triceps'] }), // aquecimento não conta
  s('Remada', 'upper_back', 60, 10, { secundarios: ['biceps'] }), s('Prancha', 'abdominals', null, null),
]
// peito 2; tríceps 2×0,5=1; ombros 1; costas 1; bíceps 0,5 → 1 (arredonda para cima); abdômen 1
assert.deepEqual(seriesPorZona(sem), { peito: 2, ombros: 1, biceps: 1, triceps: 1, abdomen: 1, quadriceps: 0, panturrilha: 0, costas: 1, gluteos: 0, posteriores: 0 })
assert.equal(volume(sem), 80 * 8 * 2 + 60 * 10) // sem o aquecimento
assert.equal(umRm(100, 1), 100); assert.equal(umRm(100, 5), 116.7)

const hist = [
  { ...s('Supino', 'chest', 85, 6), data: '2026-11-25' }, { ...s('Supino', 'chest', 90, 5), data: '2026-12-02' }, { ...s('Supino', 'chest', 90, 6), data: '2026-12-09' },
  { ...s('Supino', 'chest', 120, 3, { tipo: 'warmup' }), data: '2026-12-09' }, { ...s('Agachamento', 'quadriceps', 120, 5), data: '2026-12-01' }, { ...s('Agachamento', 'quadriceps', 120, 5), data: '2026-11-20' },
]
assert.deepEqual(recordes(hist), [
  { exercicio: 'Agachamento', peso_kg: 120, reps: 5, data: '2026-11-20', rm: 140 }, // empate: vale o mais antigo
  { exercicio: 'Supino', peso_kg: 90, reps: 6, data: '2026-12-09', rm: 108 }])
assert.equal(segunda('2026-12-09'), '2026-12-07'); assert.equal(segunda('2026-12-13'), '2026-12-07'); assert.equal(segunda('2026-12-14'), '2026-12-14')
assert.deepEqual(evolucao(hist, 'Supino'), [{ semana: '2026-11-23', peso_kg: 85 }, { semana: '2026-11-30', peso_kg: 90 }, { semana: '2026-12-07', peso_kg: 90 }])
const v = volumePorSemana([{ data: '2026-12-08', volume: 100 }, { data: '2026-12-09', volume: 50 }, { data: '2026-11-30', volume: 70 }], '2026-12-09', 3)
assert.deepEqual(v, [{ semana: '2026-11-23', volume: 0 }, { semana: '2026-11-30', volume: 70 }, { semana: '2026-12-07', volume: 150 }])

// Hevy
const w = { id: 'w1', title: ' Pernas ', start_time: '2026-12-08T10:00:00Z', end_time: '2026-12-08T11:00:00Z', exercises: [{ index: 0, title: 'Agachamento', exercise_template_id: 't1', sets: [{ index: 0, type: 'warmup', weight_kg: 60, reps: 10 }, { index: 1, weight_kg: 100, reps: 5 }] }] }
const l = lerTreinoHevy(w)
assert.equal(l.treino.titulo, 'Pernas'); assert.equal(l.series.length, 2); assert.deepEqual([l.series[1].tipo, l.series[1].peso_kg, l.series[1].template_id], ['normal', 100, 't1'])
// Eventos (novo → antigo): treino atualizado, depois apagado; outro só atualizado duas vezes
const ev = lerEventosHevy([{ type: 'updated', workout: { ...w, id: 'b', title: 'novo' } }, { type: 'deleted', id: 'a' }, { type: 'updated', workout: { ...w, id: 'a' } }, { type: 'updated', workout: { ...w, id: 'b', title: 'velho' } }])
assert.deepEqual(ev.apagar, ['a']); assert.deepEqual(ev.atualizar.map(x => [x.id, x.title]), [['b', 'novo']])
console.log('treino.check: ok')
