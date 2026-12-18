// node lib/palco.check.ts
import assert from 'node:assert/strict'
import { duracaoTotal, inicioDoCompasso, linhaDoTempo, posicao, tempoDe } from './palco.ts'

// 120 BPM, 4/4: um compasso = 2 s; 8 compassos = 16 s
const ts = linhaDoTempo([
  { id: 'v', compassos: 8, batidas: 4, bpm: null },
  { id: 'r', compassos: 4, batidas: 4, bpm: null },
  { id: 'r2', compassos: 4, batidas: 4, bpm: null }, // repete o refrão: conta o próprio tempo
  { id: 'p', compassos: 2, batidas: 3, bpm: 60 },     // ponte em 3/4 a 60: 6 s
], 120)
assert.deepEqual(ts.map(t => [t.ini, t.dur]), [[0, 16], [16, 8], [24, 8], [32, 6]])
assert.equal(duracaoTotal(ts), 38)
// no meio de um bloco
const p = posicao(ts, 20)
assert.equal(p.indice, 1); assert.equal(p.fracao, 0.5); assert.equal(p.batida, 8); assert.equal(p.compasso, 2); assert.equal(p.tempoNoCompasso, 0)
assert.equal(posicao(ts, 25).indice, 2)
// troca de BPM na ponte
const q = posicao(ts, 35)
assert.equal(q.indice, 3); assert.equal(q.batida, 3); assert.equal(q.compasso, 1); assert.equal(q.tempoNoCompasso, 0)
assert.equal(posicao(ts, 0).batida, 0); assert.ok(posicao(ts, 99).fim); assert.ok(posicao([], 0).fim)
// inverso
assert.equal(tempoDe(ts, 1, 0.5), 20); assert.equal(tempoDe(ts, 9, 2), 38); assert.equal(tempoDe(ts, 3, 0), 32)
assert.equal(inicioDoCompasso(ts, 21.3), 20); assert.equal(inicioDoCompasso(ts, 36), 35)
// sem BPM: usa 80
assert.equal(linhaDoTempo([{ id: 'a', compassos: 4, batidas: 4, bpm: null }], null)[0].dur, 12)
console.log('palco: ok')
