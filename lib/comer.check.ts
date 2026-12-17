import assert from 'node:assert/strict'
import { abertoAgora, chaveNome, ehComer, fmtDist, gastosPorLugar, lerHorario, metros, ondeComerAgora, ranking, type Prato } from './comer.ts'

// Horário
const h = lerHorario('Mo-Fr 11:00-15:00,18:00-23:00; Sa,Su 12:00-16:00')!
assert.deepEqual(abertoAgora(h, 0, 12 * 60), { aberto: true, ate: 15 * 60 })
assert.deepEqual(abertoAgora(h, 0, 16 * 60), { aberto: false, abre: 18 * 60 })
assert.equal(abertoAgora(h, 5, 17 * 60)!.aberto, false)
const noite = lerHorario('Tu-Su 18:00-02:00; Mo off')!
assert.deepEqual(abertoAgora(noite, 2, 60), { aberto: true, ate: 120 }) // quarta 1h, faixa de terça
assert.equal(abertoAgora(noite, 0, 20 * 60)!.aberto, false)
assert.equal(abertoAgora(lerHorario('24/7'), 3, 300)!.aberto, true)
assert.equal(lerHorario('abre quando quer'), null)
assert.equal(abertoAgora(null, 0, 0), null)
assert.equal(lerHorario('Mo-Su 11:00-23:00; PH off')!.size, 7)

// Distância
const paulista = { lat: -23.5614, lng: -46.6559 }, masp = { lat: -23.5614, lng: -46.6565 }
assert.ok(Math.abs(metros(paulista, masp) - 61) < 5)
assert.equal(fmtDist(61), '50 m'); assert.equal(fmtDist(2450), '2,5 km')

// Onde comer agora
const ls = [
  { id: 'a', nome: 'Ramen Kazu', tipo: 'Restaurante', lat: -23.5614, lng: -46.6565, preco: 2, talheres: 3, cozinha: 'Japonesa', horario: 'Mo-Su 11:00-23:00', ocasioes: ['Sozinho'] },
  { id: 'b', nome: 'Bar do Zé', tipo: 'Bar', lat: -23.60, lng: -46.70, preco: 1, talheres: 2, cozinha: null, horario: 'Mo-Su 18:00-02:00', ocasioes: ['Grupo'] },
  { id: 'c', nome: 'Pastel da Feira', tipo: 'Restaurante', lat: null, lng: null, preco: 1, talheres: 1, cozinha: 'Pastel', horario: null, ocasioes: [] },
]
const r1 = ondeComerAgora(ls, { aberto: true }, 0, 12 * 60)
assert.deepEqual(r1.map(x => x.l.id), ['a', 'c']) // bar fechado ao meio-dia; pastel sem horário fica
assert.deepEqual(ondeComerAgora(ls, { perto: paulista, raio: 1000 }, 0, 12 * 60).map(x => x.l.id), ['a'])
assert.deepEqual(ondeComerAgora(ls, { vontade: 'japon' }, 0, 0).map(x => x.l.id), ['a'])
assert.deepEqual(ondeComerAgora(ls, { vontade: 'gyoza' }, 0, 0, new Map(), new Map([['c', ['gyoza']]])).map(x => x.l.id), ['c'])
assert.deepEqual(ondeComerAgora(ls, { ocasiao: 'Grupo' }, 0, 0).map(x => x.l.id), ['b'])
assert.deepEqual(ondeComerAgora(ls, { precoMax: 1 }, 0, 0).map(x => x.l.id).sort(), ['b', 'c'])

// Ranking
const p = (id: string, categoria: string | null, nota: number | null, veredito: Prato['veredito'] = 'bom'): Prato => ({ id, lugar_id: 'a', nome: id, categoria, nota, veredito, preco: null, notas: null })
const rk = ranking([p('x', 'Hambúrguer', 4), p('y', 'hambúrguer', 4, 'sempre'), p('z', 'Hambúrguer', 5, 'nunca'), p('w', null, 5), p('v', 'Pastel', 3)])
assert.equal(rk[0].categoria, 'hambúrguer'); assert.deepEqual(rk[0].pratos.map(x => x.id), ['y', 'x']); assert.equal(rk.length, 2)

// Gastos
assert.equal(chaveNome('Bar do Zé'), null) // "ze" é curto demais
assert.equal(chaveNome('Ramen Kazu'), 'ramen kazu')
const g = gastosPorLugar([{ id: 'a', nome: 'Ramen Kazu' }, { id: 'p', nome: 'Padaria Real' }], [
  { descricao: 'RAMEN KAZU LTDA', valor: -80, data: '2026-12-01' },
  { descricao: 'Ifood *RamenKazu', valor: -60, data: '2026-12-10' },
  { descricao: 'PADARIA REAL', valor: -20, data: '2026-12-02' },
  { descricao: 'Estorno Ramen Kazu', valor: 80, data: '2026-12-03' },
])
assert.deepEqual(g.get('a'), { total: 140, n: 2, medio: 70, ultima: '2026-12-10' })
assert.equal(g.get('p')!.n, 1)

// Quem é de comer
assert.ok(ehComer({ tipo: 'Bar' })); assert.ok(!ehComer({ tipo: 'Parque' })); assert.ok(!ehComer({ tipo: 'Restaurante', pessoa_id: 'x' }))
assert.ok(ehComer({ tipo: 'Japa' }, new Map([['Japa', 'utensils']])))
console.log('comer ok')
