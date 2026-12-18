// node lib/teclado-gravacao.check.ts
import assert from 'node:assert/strict'
import { faltaGravar, mesDe, nomeMes, parAB, pontoNaTroca, porMes, tituloGravacao, type Gravacao } from './teclado-gravacao.ts'

assert.equal(mesDe('2026-12-18'), '2026-12-01')
assert.equal(nomeMes('2026-12-01'), 'dez/2026')
assert.equal(tituloGravacao('Brilha', '2026-01-01'), 'Teclado · Brilha · jan/2026')
const g = (id: string, mes: string, criada_em: string): Gravacao => ({ id, fita_id: 'f' + id, mes, duracao: 40, nota: null, criada_em })
const gs = [g('1', '2026-10-01', '2026-10-05'), g('2', '2026-11-01', '2026-11-02'), g('3', '2026-11-01', '2026-11-20'), g('4', '2026-12-01', '2026-12-18')]
assert.deepEqual(porMes(gs).map(x => x.id), ['1', '3', '4'], 'a mais nova do mês vale')
assert.equal(faltaGravar(gs, '2026-12-30'), false)
assert.equal(faltaGravar(gs.slice(0, 3), '2026-12-30'), true)
assert.deepEqual(parAB(gs)!.map(x => x.id), ['1', '4'])
assert.equal(parAB(gs.slice(0, 1)), null)
assert.equal(pontoNaTroca(30, 52), 30)
assert.equal(pontoNaTroca(60, 41), 40.95)
assert.equal(pontoNaTroca(12, null), 12)

console.log('gravação ok')
