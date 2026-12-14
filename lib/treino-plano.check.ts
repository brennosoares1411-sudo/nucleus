// node lib/treino-plano.check.ts
import assert from 'node:assert/strict'
import { adivinharLetras, aparelhoDe, avisosMetas, comTrocas, disponivel, equipDe, letraDoTitulo, lerRotinaHevy, progressao, proximosTreinos, rotinaParaHevy, substitutos, validarRotina, METAS_PADRAO, APARELHOS } from './treino-plano.ts'

// Letras
assert.equal(letraDoTitulo('Treino A · Peito, ombro e tríceps'), 'A')
assert.equal(letraDoTitulo('B - Costas'), 'B')
assert.equal(letraDoTitulo('(C) Perna'), 'C')
assert.equal(letraDoTitulo('Dia c: perna'), 'C')
assert.equal(letraDoTitulo('Abdômen e cardio'), null)
assert.equal(letraDoTitulo('Peito a fundo'), null)
const rots = [{ id: 'r1', titulo: 'Treino A · Peito' }, { id: 'r2', titulo: 'Treino B · Costas' }, { id: 'r3', titulo: 'Treino C · Perna' }]
const letras = adivinharLetras(rots)
assert.deepEqual(letras, { A: 'r1', B: 'r2', C: 'r3' })

// Plano: 2026-12-14 é segunda. Dias seg, ter, qui, sex.
const plano = { dias: [1, 2, 4, 5], letras, hora: null }
let p = proximosTreinos('2026-12-14', plano, rots, [{ dia: '2026-12-11', titulo: 'Treino B · Costas' }], 7)
assert.deepEqual(p.map(x => `${x.data}${x.letra}`), ['2026-12-14C', '2026-12-15A', '2026-12-17B', '2026-12-18C'])
// Feito hoje: hoje aparece feito e a sequência segue amanhã.
p = proximosTreinos('2026-12-14', plano, rots, [{ dia: '2026-12-14', titulo: 'Treino C · Perna' }], 7)
assert.deepEqual(p.map(x => `${x.data}${x.letra}${x.feito ? '✓' : ''}`), ['2026-12-14C✓', '2026-12-15A', '2026-12-17B', '2026-12-18C'])
// Sem histórico começa no A; sem letras, nada.
assert.equal(proximosTreinos('2026-12-14', plano, rots, [], 3)[0].letra, 'A')
assert.deepEqual(proximosTreinos('2026-12-14', { ...plano, letras: {} }, rots, []), [])

// Rotina: ida e volta do Hevy
const r = lerRotinaHevy({ id: 'h1', title: 'Treino A', folder_id: 7, exercises: [
  { index: 1, title: 'Triceps Pushdown (Cable)', exercise_template_id: 't2', rest_seconds: 60, sets: [{ type: 'normal', weight_kg: 25, reps: 12 }] },
  { index: 0, title: 'Bench Press (Barbell)', exercise_template_id: 't1', rest_seconds: 120, sets: [{ type: 'warmup', weight_kg: 20, reps: 15 }, { type: 'normal', weight_kg: 60, rep_range: { start: 8, end: 10 } }] },
] }, new Map([[7, 'Nucleus']]))
assert.equal(r.pasta, 'Nucleus'); assert.equal(r.exercicios[0].nome, 'Bench Press (Barbell)'); assert.equal(r.exercicios[0].series[1].reps, 10); assert.equal(r.exercicios[0].series[1].reps_max, 10)
const corpo = rotinaParaHevy(r) as { routine: { exercises: { sets: { rep_range?: unknown; type: string }[] }[] } }
assert.deepEqual(corpo.routine.exercises[0].sets[1].rep_range, { start: 8, end: 10 }); assert.equal(corpo.routine.exercises[0].sets[0].rep_range, undefined)
const v = validarRotina({ titulo: '  ', exercicios: [{ template_id: 't1', nome: 'X', series: [{ tipo: 'hack', peso_kg: 9999, reps: -3 }] }, { template_id: '', series: [{}] }] })
assert.equal(v.titulo, 'Rotina'); assert.equal(v.exercicios.length, 1); assert.deepEqual(v.exercicios[0].series[0], { tipo: 'normal', peso_kg: 700, reps: 0 })

// Aparelhos e equipamento
assert.equal(aparelhoDe('Leg Press (Machine)'), 'legpress'); assert.equal(aparelhoDe('Lat Pulldown (Cable)'), 'puxador'); assert.equal(aparelhoDe('Bench Press (Dumbbell)'), 'halteres')
assert.equal(aparelhoDe('Bench Press (Barbell)'), 'supino'); assert.equal(aparelhoDe('Squat (Smith Machine)'), 'smith'); assert.equal(aparelhoDe('Squat (Barbell)'), 'rack')
assert.equal(aparelhoDe('Seated Cable Row - V Grip (Cable)'), 'remada'); assert.equal(aparelhoDe('Triceps Pushdown'), 'polia'); assert.equal(aparelhoDe('Pull Up'), 'barra-fixa')
assert.equal(equipDe({ nome: 'Bicep Curl (Dumbbell)' }), 'dumbbell'); assert.equal(equipDe({ nome: 'Push Up' }), 'bodyweight'); assert.equal(equipDe({ nome: 'X', equipamento: 'machine' }), 'machine')
const tudo = new Set(APARELHOS.map(a => a.key))
const semLeg = new Set([...tudo].filter(k => k !== 'legpress'))
assert.equal(disponivel({ nome: 'Leg Press (Machine)' }, semLeg), false); assert.equal(disponivel({ nome: 'Push Up' }, new Set()), true)

// Substitutos: mesmo músculo, disponível, os já feitos primeiro
const cat = [
  { template_id: 'a', nome: 'Bench Press (Barbell)', musculo: 'chest' }, { template_id: 'b', nome: 'Bench Press (Dumbbell)', musculo: 'chest' },
  { template_id: 'c', nome: 'Chest Fly (Machine)', musculo: 'chest' }, { template_id: 'd', nome: 'Leg Press (Machine)', musculo: 'quadriceps' }, { template_id: 'e', nome: 'Cable Fly Crossovers', musculo: 'chest' },
]
const feitos = new Map([['Chest Fly (Machine)', { vezes: 5, ultima: { peso_kg: 45, reps: 12 } }]])
const subs = substitutos(cat[0], cat, feitos, new Set([...tudo].filter(k => k !== 'polia')))
assert.deepEqual(subs.map(s => s.template_id), ['c', 'b']); assert.equal(subs[0].ultima!.peso_kg, 45)

// Progressão
assert.equal(progressao([{ peso_kg: 60, reps: 10 }, { peso_kg: 60, reps: 10 }, { peso_kg: 60, reps: 11 }], { reps: 8, reps_max: 10 }, 'barbell').kg, 62.5)
assert.equal(progressao([{ peso_kg: 20, reps: 12 }, { peso_kg: 20, reps: 12 }], { reps: 12 }, 'dumbbell').kg, 22)
const fica = progressao([{ peso_kg: 60, reps: 10 }, { peso_kg: 60, reps: 7 }], { reps: 10 }, 'barbell'); assert.equal(fica.kg, 60); assert.equal(fica.sobe, false)
assert.equal(progressao(null, { reps: 10 }, 'machine').kg, null)
assert.equal(progressao([{ peso_kg: 0, reps: 12 }], { reps: 12 }, 'bodyweight').reps, 14)

// Metas
const zonas = { peito: 12, costas: 4, ombros: 12, biceps: 8, triceps: 8, abdomen: 6, quadriceps: 10, posteriores: 8, gluteos: 6, panturrilha: 0 }
const av = avisosMetas(zonas, { panturrilha: 0 })
assert.deepEqual(av.map(a => `${a.zona}${a.falta}`), ['costas10']); assert.equal(METAS_PADRAO.costas, 14)

// Troca só hoje
const exs = r.exercicios
const t = comTrocas(exs, [{ data: '2026-12-14', de: 't1', para: { template_id: 'b', nome: 'Bench Press (Dumbbell)' } }, { data: '2026-12-13', de: 't2', para: { template_id: 'z', nome: 'Z' } }], '2026-12-14')
assert.equal(t[0].nome, 'Bench Press (Dumbbell)'); assert.equal(t[0].trocadoDe, 'Bench Press (Barbell)'); assert.equal(t[1].nome, 'Triceps Pushdown (Cable)')
console.log('treino-plano.check ok')
