import assert from 'node:assert/strict'
import { comAcordes, porAcorde, semAcordes } from './letra-acordes.ts'

const a = '[Am]A cidade [F]apaga\n[C]A luz'
assert.equal(semAcordes(a), 'A cidade apaga\nA luz')
assert.equal(comAcordes(a, 'A cidade apaga\nA luz'), a)
assert.equal(comAcordes(a, 'A cidade apaga\nA luz devagar'), '[Am]A cidade [F]apaga\n[C]A luz devagar')
assert.equal(comAcordes(a, 'Na cidade apaga\nA luz').includes('[F]apaga'), true)
assert.equal(comAcordes(a, 'A cidade não apaga\nA luz'), '[Am]A cidade não [F]apaga\n[C]A luz')
assert.equal(comAcordes(a, 'A cidade \nA luz'), '[Am]A cidade \n[C]A luz')
assert.equal(comAcordes(a, ''), '')
assert.equal(comAcordes('oi', 'oi tudo'), 'oi tudo')
assert.equal(porAcorde('A luz', 2, 'G'), 'A [G]luz')
assert.equal(porAcorde('A [G]luz', 2, 'Em'), 'A [Em]luz')
assert.equal(porAcorde('A [G]luz', 2, ''), 'A luz')
assert.equal(porAcorde('[Am]A luz', 5, 'F'), '[Am]A luz[F]')
assert.equal(porAcorde('', 0, 'C'), '[C]')
console.log('letra-acordes ok')
