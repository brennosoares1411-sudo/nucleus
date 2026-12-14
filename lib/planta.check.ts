import assert from 'node:assert/strict'
import { area, pegada, plantaPadrao, salaDe, validarPlanta, encaixar } from './planta.ts'

const p = plantaPadrao([{ id: '11111111-1111-1111-1111-111111111111', nome: 'Sala' }, { id: '22222222-2222-2222-2222-222222222222', nome: 'Quarto do casal' }])
assert.equal(p.salas.find(s => s.chave === 'sala')!.id, '11111111-1111-1111-1111-111111111111')
assert.equal(p.salas.find(s => s.chave === 'quarto')!.nome, 'Quarto do casal')
assert.equal(p.salas.find(s => s.chave === 'escrit')!.id, 'escrit')
const a = area(p); assert.ok(a >= 44 && a <= 49, `área ${a}`)
// Cada móvel padrão cai dentro de um cômodo, e o guarda-roupa no escritório.
for (const m of p.moveis) assert.ok(salaDe(p, m.x, m.y), `${m.nome} fora da planta`)
assert.equal(salaDe(p, ...([p.moveis.find(m => m.tipo === 'guarda-roupa')!].map(m => [m.x, m.y])[0] as [number, number]))!.chave, 'escrit')
assert.equal(salaDe(p, 6, .4)!.chave, 'cozinha')
assert.deepEqual(pegada({ w: 2, d: .9, rot: 90 }), { w: .9, d: 2 })
assert.equal(encaixar(1.234), 1.25)
// Validação: números fora do intervalo, tipos e cores desconhecidas, rotação fora de 90.
const v = validarPlanta({ salas: [{ nome: 'X', x: -3, y: 2, w: 100, h: 'a', parede: 'red' }], moveis: [{ tipo: 'nave', x: 1, y: 1, rot: 100, abre: 'hack', desejo_id: 'x' }], aberturas: [{ tipo: 'buraco', rot: 270 }] })
assert.deepEqual([v.salas[0].x, v.salas[0].w, v.salas[0].h, v.salas[0].parede], [0, 30, 3, '#f0ede6'])
assert.deepEqual([v.moveis[0].tipo, v.moveis[0].rot, v.moveis[0].abre, v.moveis[0].desejo_id], ['outro', 90, null, null])
assert.deepEqual([v.aberturas[0].tipo, v.aberturas[0].rot], ['porta', 90])
console.log('planta.check ok', a, 'm²')
