import assert from 'node:assert/strict'
import { gastoPorOcasiao, ocasioesProximas, prateleiras, proxima, sortearAmigo, sugerirPessoa, type PresenteL } from './presentes.ts'

assert.equal(proxima('1990-12-20', '2026-12-17'), '2026-12-20')
assert.equal(proxima('1990-03-01', '2026-12-17'), '2027-03-01')
assert.equal(proxima('2000-02-29', '2027-01-10'), '2027-02-28')
assert.equal(proxima('12-17', '2026-12-17'), '2026-12-17')

const pessoas = [{ id: 'a', nome: 'Ana', aniversario: '1990-12-20' }, { id: 'b', nome: 'Bia', aniversario: '1992-01-30' }, { id: 'c', nome: 'Caio', aniversario: '1991-06-01' }, { id: 'd', nome: 'Davi', aniversario: null }]
const prox = ocasioesProximas(pessoas, '2026-12-17')
assert.deepEqual(prox.map(o => o.titulo), ['Ana', 'Natal', 'Bia'])
assert.equal(prox[1].faltam, 8)

const pr = (o: Partial<PresenteL>): PresenteL => ({ id: Math.random().toString(), pessoa_id: 'a', nome: 'x', status: 'ideia', ocasiao: 'Aniversário', para_data: null, dado_em: null, preco: null, direcao: 'dei', agradeci: false, ...o })
assert.equal(sugerirPessoa(prox, []), 'a')
assert.equal(sugerirPessoa(prox, [pr({ status: 'comprado', para_data: '2026-12-20' })]), 'b') // Ana já tem comprado
assert.equal(sugerirPessoa(prox, [pr({ status: 'ideia', para_data: '2026-12-20' })]), 'a') // só ideia: continua sugerindo

const g = gastoPorOcasiao([
  pr({ status: 'comprado', preco: 100, para_data: '2026-12-20' }),
  pr({ status: 'entregue', preco: 50, dado_em: '2026-03-01', ocasiao: 'Natal' }),
  pr({ status: 'ideia', preco: 999, para_data: '2026-12-20' }),
  pr({ status: 'entregue', preco: 80, para_data: '2026-05-01', direcao: 'recebi' }),
  pr({ status: 'comprado', preco: 30, para_data: '2025-12-20' }),
], 2026)
assert.deepEqual([...g], [['Aniversário', 100], ['Natal', 50]])

const p = prateleiras([pr({ para_data: '2026-12-20' }), pr({ para_data: '2027-03-02' }), pr({}), pr({ dado_em: '2026-01-10' }), pr({ pessoa_id: 'b' })], '2026-12-17', x => x.pessoa_id === 'b' ? '1992-01-30' : null)
assert.equal(p.meses.length, 12); assert.equal(p.meses[0].mes, '2026-12'); assert.equal(p.meses[11].mes, '2027-11')
assert.equal(p.meses[0].caixas.length, 1); assert.equal(p.meses[1].caixas.length, 1); assert.equal(p.meses[3].caixas.length, 1)
assert.equal(p.sem.length, 1) // o sem data; o entregue em janeiro já passou e sai do armário

for (let k = 0; k < 200; k++) {
  const ids = ['a', 'b', 'c', 'd', 'e'].slice(0, 3 + (k % 3))
  const s = sortearAmigo(ids)
  assert.equal(s.size, ids.length)
  assert.deepEqual([...s.values()].sort(), [...ids].sort())
  for (const [x, y] of s) { assert.notEqual(x, y); if (ids.length > 2) assert.notEqual(s.get(y), x) }
  let n = 0, at = ids[0]; do { at = s.get(at)!; n++ } while (at !== ids[0]); assert.equal(n, ids.length) // um ciclo só
}
assert.throws(() => sortearAmigo(['a', 'b']))
assert.throws(() => sortearAmigo(['a', 'a', 'b']))
console.log('presentes ok')
