// Rodar: node lib/linguagem.check.ts
import assert from 'node:assert'
import { interpretar, proximaData, descreverRepeticao } from './linguagem.ts'

const SEXTA_1420 = new Date('2026-12-04T17:20:00Z') // sexta, 4/12/2026, 14:20 em São Paulo
const ok = (texto: string, esperado: Record<string, unknown>, agora = SEXTA_1420) => {
  const r = interpretar(texto, agora)
  for (const [k, v] of Object.entries(esperado)) assert.deepEqual(r[k as keyof typeof r], v, `"${texto}" → ${k}: ${JSON.stringify(r[k as keyof typeof r])} (esperado ${JSON.stringify(v)})`)
}

ok('dentista sexta 15h', { titulo: 'Dentista', data: '2026-12-04', hora: 900, tipo: 'evento' })
ok('dentista sexta 15h', { data: '2026-12-11' }, new Date('2026-12-04T19:00:00Z')) // 16h: a sexta de hoje já passou
ok('dentista sexta 13h', { data: '2026-12-11' }) // 13h de hoje já passou
ok('próxima sexta reunião', { titulo: 'Reunião', data: '2026-12-11', tipo: 'tarefa' })
ok('Pagar a luz amanhã', { titulo: 'Pagar a luz', data: '2026-12-05', hora: null, tipo: 'tarefa' })
ok('pagar a luz amanhã', { data: '2026-12-05' }, new Date('2026-12-05T02:30:00Z')) // 23:30 de sexta em SP; em UTC já é sábado
ok('Reunião no condomínio dia 10 às 9h30', { titulo: 'Reunião no condomínio', data: '2026-12-10', hora: 570 })
ok('dia 2 consulta', { data: '2027-01-02' }) // dia 2 deste mês já passou
ok('ceia 24/12 20:00', { titulo: 'Ceia', data: '2026-12-24', hora: 1200 })
ok('viagem 15 de janeiro', { titulo: 'Viagem', data: '2027-01-15' })
ok('academia toda segunda 7h', { titulo: 'Academia', repeticao: 'FREQ=WEEKLY;BYDAY=MO', data: '2026-12-07', hora: 420 })
ok('inglês todas as terças e quintas às 19h', { titulo: 'Inglês', repeticao: 'FREQ=WEEKLY;BYDAY=TU,TH', data: '2026-12-08', hora: 1140 })
ok('regar plantas todo dia', { titulo: 'Regar plantas', repeticao: 'FREQ=DAILY', data: '2026-12-04' })
ok('remédio a cada 2 semanas', { repeticao: 'FREQ=WEEKLY;INTERVAL=2' })
ok('comprar pilha #casa !', { titulo: 'Comprar pilha', lista: 'casa', importante: true })
ok('ligar pro banco 3 da tarde', { titulo: 'Ligar pro banco', hora: 900, data: '2026-12-04' })
ok('jantar às 8 da noite', { titulo: 'Jantar', hora: 1200 })
ok('almoço meio-dia', { titulo: 'Almoço', hora: 720, data: '2026-12-05' }) // meio-dia de hoje já passou
ok('levar o carro na oficina semana que vem', { titulo: 'Levar o carro na oficina', data: '2026-12-07' })
ok('renovar CNH', { titulo: 'Renovar CNH', data: null, hora: null })

assert.equal(proximaData('2026-12-07', 'FREQ=WEEKLY;BYDAY=MO'), '2026-12-14')
assert.equal(proximaData('2026-12-08', 'FREQ=WEEKLY;BYDAY=TU,TH'), '2026-12-10')
assert.equal(proximaData('2026-01-31', 'FREQ=MONTHLY'), '2026-02-28')
assert.equal(proximaData('2026-12-04', 'FREQ=DAILY;INTERVAL=3'), '2026-12-07')
assert.equal(proximaData('2026-12-04', 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'), '2026-12-07')
assert.equal(descreverRepeticao('FREQ=WEEKLY;BYDAY=TU,TH'), 'Toda terça, quinta')
console.log('linguagem ok')
