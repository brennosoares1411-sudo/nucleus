import assert from 'node:assert/strict'
import { arquivoCertificado, concluidoEm, conquistas, horasPorSemana, marcos, nomeCertificado, rodada, semanaDe, sequenciaMaxima } from './estudos-tempo.ts'

assert.equal(semanaDe('2026-12-17'), '2026-12-14') // quinta → segunda
assert.equal(semanaDe('2026-12-14'), '2026-12-14')
assert.equal(semanaDe('2026-12-20'), '2026-12-14') // domingo fecha a semana

// Horas por semana: 12 semanas, a atual por último; o horário é o de São Paulo.
const f = (iso: string, h: number) => ({ concluida_em: iso, segundos: h * 3600, curso_id: 'c' })
const sem = horasPorSemana([f('2026-12-15T15:00:00Z', 1), f('2026-12-16T02:00:00Z', 1), f('2026-12-01T12:00:00Z', 2), f('2025-01-01T12:00:00Z', 9)], '2026-12-17')
assert.equal(sem.length, 12)
assert.equal(sem.at(-1)!.semana, '2026-12-14')
assert.equal(sem.at(-1)!.segundos, 2 * 3600)
assert.equal(sem.at(-1)!.aulas, 2)
assert.equal(sem.find(s => s.semana === '2026-11-30')!.segundos, 2 * 3600)
assert.equal(sem.reduce((t, s) => t + s.segundos, 0), 4 * 3600) // a de 2025 fica fora
// 2026-12-15T02:00Z ainda é dia 14 em São Paulo.
assert.equal(horasPorSemana([f('2026-12-14T02:00:00Z', 1)], '2026-12-17').at(-1)!.segundos, 0)

assert.equal(sequenciaMaxima(['2026-12-01T15:00:00Z', '2026-12-02T15:00:00Z', '2026-12-03T15:00:00Z', '2026-12-10T15:00:00Z', '2026-12-02T18:00:00Z']), 3)
assert.equal(sequenciaMaxima([]), 0)

// Marcos: primeira aula, horas, curso concluído; mais recente primeiro.
const ms = marcos([f('2026-01-01T15:00:00Z', 0.5), f('2026-01-02T15:00:00Z', 0.6)], [{ titulo: 'Python', em: '2026-02-01T15:00:00Z' }])
assert.deepEqual(ms.map(m => m.texto), ['Curso concluído: Python', '1 hora de estudo', 'Primeira aula concluída'])
assert.equal(ms[1].data, '2026-01-02')

assert.equal(concluidoEm([{ concluida_em: '2026-01-01' }, { concluida_em: '2026-02-01' }]), '2026-02-01')
assert.equal(concluidoEm([{ concluida_em: '2026-01-01' }, { concluida_em: null }]), null)
assert.equal(concluidoEm([]), null)

const cq = conquistas({ aulas: 120, segundos: 11 * 3600, sequenciaMax: 3, cursos: 0, notas: 0, palavras: 0, grifos: 0, simulados: 1 })
assert.ok(cq.find(c => c.id === 'cem')!.feita)
assert.ok(cq.find(c => c.id === 'h10')!.feita)
assert.equal(cq.find(c => c.id === 'seq7')!.falta, '4 dias')
assert.ok(cq.find(c => c.id === 'simulado')!.feita)

// Treino: as mais erradas primeiro; estável pela semente.
const ps = ['a', 'b', 'c', 'd'].map(id => ({ id }))
const r = rodada(ps, 3, { c: 2, d: 1 }, 7)
assert.deepEqual(r.slice(0, 2).map(x => x.id), ['c', 'd'])
assert.equal(r.length, 3)
assert.deepEqual(rodada(ps, 4, {}, 9), rodada(ps, 4, {}, 9))

assert.equal(nomeCertificado('u/certificados/1734-python-basico.pdf'), 'python basico')
assert.equal(arquivoCertificado('Certificação Ágil (final).PDF', 5), '5-Certificacao-Agil-final.pdf')
console.log('estudos-tempo ok')
