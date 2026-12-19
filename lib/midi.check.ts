// node lib/midi.check.ts
import assert from 'node:assert/strict'
import { faixaDaMelodia, lerMidi, melodiaDoMidi, oitavaDoTeclado, skyline } from './midi.ts'

// MIDI formato 1: trilha 1 com nome "Voz" e tempo 120; duas notas (Dó4 uma batida, Mi4 meia batida, com running status)
const vl = (n: number) => { const o = [n & 0x7f]; while ((n >>= 7)) o.unshift((n & 0x7f) | 0x80); return o }
const trilha = (evs: number[]) => [0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, evs.length, ...evs]
const ppq = 480
const t1 = [0, 0xff, 0x03, 3, 86, 111, 122, 0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20,
  0, 0x90, 60, 100, ...vl(ppq), 60, 0, 0, 64, 90, ...vl(ppq / 2), 0x80, 64, 0, 0, 0xff, 0x2f, 0]
const t2 = [0, 0x99, 36, 100, ...vl(ppq), 36, 0, 0, 0xff, 0x2f, 0]
const buf = new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 2, ppq >> 8, ppq & 0xff, ...trilha(t1), ...trilha(t2)])
const m = lerMidi(buf)!
assert.equal(m.bpm, 120); assert.equal(m.faixas.length, 1)
assert.equal(m.faixas[0].nome, 'Voz')
assert.deepEqual(m.faixas[0].notas, [{ b: 0, d: 1, n: 60 }, { b: 1, d: 0.5, n: 64 }])
assert.equal(lerMidi(new Uint8Array([1, 2, 3])), null)

assert.deepEqual(skyline([{ b: 0, d: 2, n: 60 }, { b: 0, d: 2, n: 67 }, { b: 1, d: 1, n: 65 }]), [{ b: 0, d: 1, n: 67 }, { b: 1, d: 1, n: 65 }])
assert.equal(oitavaDoTeclado([43, 45, 48]), 24); assert.equal(oitavaDoTeclado([]), 0)
assert.deepEqual(melodiaDoMidi(m.faixas[0], 4).map(x => [x.b, x.n]), [[4, 60], [5, 64]])
assert.equal(faixaDaMelodia([{ nome: 'Baixo', notas: [{ b: 0, d: 1, n: 36 }] }, { nome: 'Lead', notas: [{ b: 0, d: 1, n: 70 }] }]), 1)
import { faixaDaTranscricao, vozDoCentro } from './midi.ts'
assert.deepEqual(faixaDaTranscricao([{ t: 0, d: 0.5, n: 67, a: 0.9 }, { t: 0.01, d: 0.5, n: 72, a: 0.4 }, { t: 0.5, d: 0.5, n: 40, a: 1 }, { t: 1, d: 1, n: 69, a: 0.1 }], 120, 'P'),
  { nome: 'P', notas: [{ b: 0, d: 1, n: 67 }] })
assert.deepEqual(faixaDaTranscricao([{ t: 0, d: 0.5, n: 57, a: 0.3 }, { t: 0, d: 0.5, n: 69, a: 0.8 }], 120, 'V').notas, [{ b: 0, d: 1, n: 57 }])
assert.deepEqual(vozDoCentro([{ t: 0, d: 1, n: 60, a: 0.5 }, { t: 0, d: 1, n: 64, a: 0.5 }], [{ t: 0.5, d: 1, n: 64, a: 0.4 }, { t: 3, d: 1, n: 60, a: 0.9 }]).map(x => x.n), [60])
console.log('midi ok')
import { sequenciaDoTutorial, notasNoRitmo } from './midi.ts'
// acorde (48+60+67 juntos) vira 67; mão esquerda sozinha (43) sai; nota fraca sai; repetição fica
assert.deepEqual(sequenciaDoTutorial([{ t: 0, d: 0.5, n: 48, a: 0.8 }, { t: 0.02, d: 0.5, n: 67, a: 0.7 }, { t: 0.03, d: 0.5, n: 60, a: 0.6 },
  { t: 1, d: 0.5, n: 43, a: 0.9 }, { t: 1.5, d: 0.3, n: 65, a: 0.7 }, { t: 2, d: 0.3, n: 65, a: 0.7 }, { t: 2.5, d: 0.3, n: 72, a: 0.1 }]), [67, 65, 65])
assert.deepEqual(sequenciaDoTutorial([{ t: 0, d: 0.5, n: 79, a: 0.8 }, { t: 1, d: 0.5, n: 81, a: 0.8 }]), [67, 69])
assert.deepEqual(notasNoRitmo([{ b0: 2, b1: 3 }, { b0: 0, b1: 1 }, { b0: 4, b1: 5 }], [60, 62], 1), { apertos: [{ b0: 0, b1: 1, n: 62 }], pos: 2 })
console.log('tutorial ok')
