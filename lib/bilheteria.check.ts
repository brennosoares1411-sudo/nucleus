import assert from 'node:assert/strict'
import { artistasDaMusica, contagem, dataFm, gastoNoAno, jeitoDoCanhoto, lerSetlist, noBrasil, noLetreiro, passados, proximos, rota, setlistDoFm, turnesDoBandsintown } from './bilheteria.ts'

type E = { id: string; status: 'quero' | 'comprado' | 'fui' | 'perdi'; data: string | null; hora: string | null; preco: number | null }
const ev = (id: string, status: E['status'], data: string | null, hora: string | null = null, preco: number | null = null): E => ({ id, status, data, hora, preco })
const evs = [ev('a', 'quero', null), ev('b', 'comprado', '2026-12-20', '21:00', 300), ev('c', 'quero', '2026-12-18'), ev('d', 'fui', '2026-11-01', null, 120), ev('e', 'comprado', '2026-12-10'), ev('f', 'comprado', '2026-12-20', '19:00')]
assert.deepEqual(proximos(evs, '2026-12-17').map(e => e.id), ['c', 'f', 'b', 'a'])
assert.equal(noLetreiro(evs, '2026-12-17')?.id, 'f')
assert.equal(noLetreiro([ev('c', 'quero', '2026-12-18'), ev('a', 'quero', null)], '2026-12-17')?.id, 'c')
assert.equal(noLetreiro([ev('a', 'quero', null)], '2026-12-17'), null)
assert.deepEqual(passados(evs, '2026-12-17').map(e => e.id), ['e'])
assert.equal(gastoNoAno(evs, '2026'), 420)

assert.equal(contagem('2026-12-17', '2026-12-17'), 'hoje'); assert.equal(contagem('2026-12-18', '2026-12-17'), 'amanhã')
assert.equal(contagem('2026-12-22', '2026-12-17'), 'em 5 dias'); assert.equal(contagem('2027-01-07', '2026-12-17'), 'em 3 semanas')
assert.equal(contagem('2027-03-17', '2026-12-17'), 'em 3 meses'); assert.equal(contagem('2026-12-16', '2026-12-17'), 'ontem'); assert.equal(contagem('2026-12-10', '2026-12-17'), 'há 7 dias')

assert.deepEqual(lerSetlist('1. Intro\n2) Faroeste\n\n- Tempo Perdido\n• Bis'), ['Intro', 'Faroeste', 'Tempo Perdido', 'Bis'])
assert.equal(dataFm('2026-03-05'), '05-03-2026')
const fm = { setlist: [{ sets: { set: [] } }, { url: 'https://setlist.fm/x', venue: { name: 'Allianz Parque', city: { name: 'São Paulo' } }, sets: { set: [{ song: [{ name: 'Yellow' }, { name: '' }] }, { encore: 1, song: [{ name: 'Fix You' }] }] } }] }
assert.deepEqual(setlistDoFm(fm), { musicas: ['Yellow', 'Fix You'], local: 'Allianz Parque, São Paulo', url: 'https://setlist.fm/x' })
assert.equal(setlistDoFm({}), null)

const bit = [
  { datetime: '2027-02-01T20:00:00', url: 'u1', venue: { name: 'O2', city: 'London', country: 'United Kingdom' } },
  { datetime: '2027-03-10T21:00:00', offers: [{ url: 'o2' }], venue: { name: 'Allianz', city: 'São Paulo', country: 'Brazil' } },
  { datetime: '2026-01-01T21:00:00', venue: { name: 'Velho', city: 'X', country: 'Brazil' } },
]
const t = turnesDoBandsintown(bit, '2026-12-17')
assert.deepEqual(t.map(x => x.cidade), ['São Paulo', 'London']); assert.equal(t[0].link, 'o2'); assert.equal(t[0].data, '2027-03-10T21:00')
assert.equal(noBrasil(t).length, 1); assert.deepEqual(turnesDoBandsintown({ error: 'x' }, '2026-12-17'), [])

assert.deepEqual(artistasDaMusica(['Caetano Veloso, Gilberto Gil', 'caetano veloso', 'Anitta feat. Pedro Sampaio', 'A']), ['Anitta', 'Caetano Veloso', 'Gilberto Gil', 'Pedro Sampaio'])
const j = jeitoDoCanhoto('abc'); assert.deepEqual(j, jeitoDoCanhoto('abc')); assert.ok(Math.abs(j.giro) <= 5 && Math.abs(j.sobe) <= 7 && j.furo >= 20 && j.furo <= 80)
assert.equal(rota({ lat: -23.5, lng: -46.6 }, 'x'), 'https://www.google.com/maps/dir/?api=1&destination=-23.5,-46.6')
assert.equal(rota(null, 'Teatro Municipal'), 'https://www.google.com/maps/dir/?api=1&destination=Teatro%20Municipal'); assert.equal(rota(null, null), null)
console.log('bilheteria ok')
